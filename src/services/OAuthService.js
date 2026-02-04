/**
 * OAuth Service
 * Handles secure OAuth 2.0 authentication for third-party music providers
 * 
 * SECURITY REQUIREMENTS:
 * - Uses official OAuth consent screens only
 * - Never collects or stores user credentials
 * - Stores access tokens securely on device only
 * - Never transmits tokens to other devices or users
 * - Each device authenticates independently
 */

import { Capacitor } from '@capacitor/core'

// OAuth Configuration
// IMPORTANT: Replace these with your actual registered app credentials
const OAUTH_CONFIG = {
  spotify: {
    clientId: import.meta.env.VITE_SPOTIFY_CLIENT_ID || 'YOUR_SPOTIFY_CLIENT_ID',
    redirectUri: Capacitor.isNativePlatform() 
      ? 'tethersync://callback/spotify'
      : `${window.location.origin}/callback/spotify`,
    scopes: [
      'user-read-playback-state',
      'user-modify-playback-state',
      'user-read-currently-playing',
      'streaming',
      'user-library-read',
      'playlist-read-private',
      'playlist-read-collaborative'
    ],
    authUrl: 'https://accounts.spotify.com/authorize',
    tokenUrl: 'https://accounts.spotify.com/api/token'
  },
  youtube: {
    clientId: import.meta.env.VITE_YOUTUBE_CLIENT_ID || 'YOUR_YOUTUBE_CLIENT_ID',
    redirectUri: Capacitor.isNativePlatform()
      ? 'tethersync://callback/youtube'
      : `${window.location.origin}/callback/youtube`,
    scopes: [
      'https://www.googleapis.com/auth/youtube.readonly'
    ],
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token'
  }
}

// Secure token storage keys
const TOKEN_KEYS = {
  spotify: 'tethersync_spotify_token',
  youtube: 'tethersync_youtube_token'
}

class OAuthService {
  constructor() {
    this.pendingAuth = null
    this.authCallbackResolver = null
  }

  /**
   * Generate PKCE code verifier and challenge
   * Required for secure OAuth flow without client secret
   */
  generatePKCE() {
    const verifier = this.generateRandomString(128)
    return {
      verifier,
      challenge: this.base64URLEncode(verifier)
    }
  }

  generateRandomString(length) {
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~'
    let text = ''
    for (let i = 0; i < length; i++) {
      text += possible.charAt(Math.floor(Math.random() * possible.length))
    }
    return text
  }

  base64URLEncode(str) {
    // Simple base64url encode for PKCE
    return btoa(str)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
  }

  /**
   * Start OAuth login flow for a provider
   */
  async login(provider) {
    const config = OAUTH_CONFIG[provider]
    if (!config) {
      throw new Error(`Unknown provider: ${provider}`)
    }

    // Generate state for CSRF protection
    const state = this.generateRandomString(32)
    sessionStorage.setItem(`oauth_state_${provider}`, state)

    // Generate PKCE values
    const pkce = this.generatePKCE()
    sessionStorage.setItem(`oauth_verifier_${provider}`, pkce.verifier)

    // Build authorization URL
    const params = new URLSearchParams({
      client_id: config.clientId,
      response_type: 'code',
      redirect_uri: config.redirectUri,
      scope: config.scopes.join(' '),
      state: state,
      code_challenge_method: 'plain', // Use 'S256' for production with proper SHA256
      code_challenge: pkce.challenge
    })

    // Provider-specific params
    if (provider === 'spotify') {
      params.append('show_dialog', 'true')
    } else if (provider === 'youtube') {
      params.append('access_type', 'offline')
      params.append('prompt', 'consent')
    }

    const authUrl = `${config.authUrl}?${params.toString()}`

    console.log(`[OAuth] Starting ${provider} login flow`)

    // Open OAuth consent screen
    if (Capacitor.isNativePlatform()) {
      // Native: Use in-app browser or custom tab
      return this.openNativeAuth(authUrl, provider)
    } else {
      // Web: Open popup or redirect
      return this.openWebAuth(authUrl, provider)
    }
  }

  /**
   * Open OAuth in native browser/custom tab
   */
  async openNativeAuth(url, provider) {
    return new Promise((resolve, reject) => {
      this.authCallbackResolver = { resolve, reject, provider }
      
      // Use Capacitor Browser plugin or App Links
      // For now, open in system browser
      window.open(url, '_system')
      
      // Set timeout
      setTimeout(() => {
        if (this.authCallbackResolver) {
          this.authCallbackResolver = null
          reject(new Error('OAuth timeout'))
        }
      }, 300000) // 5 minute timeout
    })
  }

  /**
   * Open OAuth in web popup
   */
  async openWebAuth(url, provider) {
    return new Promise((resolve, reject) => {
      const width = 500
      const height = 700
      const left = window.screenX + (window.outerWidth - width) / 2
      const top = window.screenY + (window.outerHeight - height) / 2
      
      const popup = window.open(
        url,
        `${provider}_oauth`,
        `width=${width},height=${height},left=${left},top=${top}`
      )

      if (!popup) {
        reject(new Error('Popup blocked'))
        return
      }

      // Poll for popup closure
      const pollInterval = setInterval(() => {
        if (popup.closed) {
          clearInterval(pollInterval)
          const token = this.getStoredToken(provider)
          if (token) {
            resolve(token)
          } else {
            reject(new Error('Auth cancelled'))
          }
        }
      }, 500)

      // Store resolver for callback
      this.authCallbackResolver = { resolve, reject, provider, popup }
    })
  }

  /**
   * Handle OAuth callback (called from callback page/deep link)
   */
  async handleCallback(provider, code, state) {
    const config = OAUTH_CONFIG[provider]
    
    // Verify state to prevent CSRF
    const savedState = sessionStorage.getItem(`oauth_state_${provider}`)
    if (state !== savedState) {
      throw new Error('Invalid OAuth state - possible CSRF attack')
    }

    // Get PKCE verifier
    const verifier = sessionStorage.getItem(`oauth_verifier_${provider}`)
    if (!verifier) {
      throw new Error('Missing PKCE verifier')
    }

    // Exchange code for tokens
    const tokenResponse = await this.exchangeCodeForToken(provider, code, verifier)
    
    // Store token securely
    this.storeToken(provider, tokenResponse)

    // Clean up
    sessionStorage.removeItem(`oauth_state_${provider}`)
    sessionStorage.removeItem(`oauth_verifier_${provider}`)

    // Resolve pending auth promise
    if (this.authCallbackResolver?.provider === provider) {
      this.authCallbackResolver.resolve(tokenResponse)
      if (this.authCallbackResolver.popup) {
        this.authCallbackResolver.popup.close()
      }
      this.authCallbackResolver = null
    }

    console.log(`[OAuth] ${provider} login successful`)
    return tokenResponse
  }

  /**
   * Exchange authorization code for access token
   * IMPORTANT: This should ideally be done server-side to protect client secret
   * For mobile apps, use PKCE flow which doesn't require client secret
   */
  async exchangeCodeForToken(provider, code, verifier) {
    const config = OAUTH_CONFIG[provider]

    const params = new URLSearchParams({
      grant_type: 'authorization_code',
      code: code,
      redirect_uri: config.redirectUri,
      client_id: config.clientId,
      code_verifier: verifier
    })

    const response = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: params.toString()
    })

    if (!response.ok) {
      const error = await response.text()
      throw new Error(`Token exchange failed: ${error}`)
    }

    const data = await response.json()
    
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
      expiresAt: Date.now() + (data.expires_in * 1000),
      tokenType: data.token_type,
      scope: data.scope
    }
  }

  /**
   * Refresh expired access token
   */
  async refreshToken(provider) {
    const config = OAUTH_CONFIG[provider]
    const stored = this.getStoredToken(provider)
    
    if (!stored?.refreshToken) {
      throw new Error('No refresh token available')
    }

    const params = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: stored.refreshToken,
      client_id: config.clientId
    })

    const response = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: params.toString()
    })

    if (!response.ok) {
      // Refresh failed - need to re-authenticate
      this.logout(provider)
      throw new Error('Token refresh failed - please login again')
    }

    const data = await response.json()
    
    const newToken = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || stored.refreshToken,
      expiresIn: data.expires_in,
      expiresAt: Date.now() + (data.expires_in * 1000),
      tokenType: data.token_type,
      scope: data.scope || stored.scope
    }

    this.storeToken(provider, newToken)
    return newToken
  }

  /**
   * Get valid access token (refreshes if expired)
   */
  async getValidToken(provider) {
    const stored = this.getStoredToken(provider)
    
    if (!stored) {
      return null
    }

    // Check if token is expired (with 5 minute buffer)
    if (stored.expiresAt && Date.now() > stored.expiresAt - 300000) {
      try {
        return await this.refreshToken(provider)
      } catch (error) {
        console.error(`[OAuth] Failed to refresh ${provider} token:`, error)
        return null
      }
    }

    return stored
  }

  /**
   * Check if user is authenticated with a provider
   */
  isAuthenticated(provider) {
    const token = this.getStoredToken(provider)
    return token?.accessToken != null
  }

  /**
   * Store token securely on device
   */
  storeToken(provider, token) {
    const key = TOKEN_KEYS[provider]
    if (!key) return

    // In production, use secure storage (Keychain on iOS, Keystore on Android)
    // For now, use localStorage with encryption consideration
    try {
      localStorage.setItem(key, JSON.stringify(token))
    } catch (error) {
      console.error(`[OAuth] Failed to store ${provider} token:`, error)
    }
  }

  /**
   * Retrieve stored token
   */
  getStoredToken(provider) {
    const key = TOKEN_KEYS[provider]
    if (!key) return null

    try {
      const stored = localStorage.getItem(key)
      return stored ? JSON.parse(stored) : null
    } catch (error) {
      console.error(`[OAuth] Failed to read ${provider} token:`, error)
      return null
    }
  }

  /**
   * Logout from a provider
   */
  logout(provider) {
    const key = TOKEN_KEYS[provider]
    if (key) {
      localStorage.removeItem(key)
    }
    console.log(`[OAuth] Logged out of ${provider}`)
  }

  /**
   * Logout from all providers
   */
  logoutAll() {
    Object.keys(TOKEN_KEYS).forEach(provider => this.logout(provider))
  }
}

// Singleton instance
export const oauth = new OAuthService()
