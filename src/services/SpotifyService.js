/**
 * Spotify Playback Service
 * Uses official Spotify Web Playback SDK for playback control
 * 
 * LEGAL COMPLIANCE:
 * - Uses only official Spotify SDK
 * - Playback occurs entirely on user's device
 * - Does NOT extract, cache, or redistribute audio
 * - Requires user to have Spotify Premium account
 * - Each device authenticates independently
 */

import { oauth } from './OAuthService'

const SPOTIFY_SDK_URL = 'https://sdk.scdn.co/spotify-player.js'

class SpotifyService {
  constructor() {
    this.player = null
    this.deviceId = null
    this.isReady = false
    this.isPlaying = false
    this.currentTrack = null
    this.position = 0
    this.duration = 0
    
    this.stateCallbacks = new Set()
    this.sdkLoaded = false
    this.sdkLoadPromise = null
  }

  /**
   * Load Spotify SDK script
   */
  loadSDK() {
    if (this.sdkLoadPromise) return this.sdkLoadPromise
    if (window.Spotify) {
      this.sdkLoaded = true
      return Promise.resolve()
    }

    this.sdkLoadPromise = new Promise((resolve, reject) => {
      window.onSpotifyWebPlaybackSDKReady = () => {
        this.sdkLoaded = true
        console.log('[Spotify] SDK loaded')
        resolve()
      }

      const script = document.createElement('script')
      script.src = SPOTIFY_SDK_URL
      script.onerror = () => reject(new Error('Failed to load Spotify SDK'))
      document.body.appendChild(script)
    })

    return this.sdkLoadPromise
  }

  /**
   * Initialize Spotify player
   */
  async initialize() {
    // Check if authenticated
    const token = await oauth.getValidToken('spotify')
    if (!token) {
      throw new Error('Not authenticated with Spotify')
    }

    // Load SDK
    await this.loadSDK()

    // Create player
    this.player = new window.Spotify.Player({
      name: 'TetherSync',
      getOAuthToken: async (cb) => {
        const validToken = await oauth.getValidToken('spotify')
        cb(validToken?.accessToken || '')
      },
      volume: 0.5,
      enableMediaSession: true // Enable Media Session API for OS controls
    })

    // Setup event listeners
    this.setupEventListeners()

    // Connect to Spotify
    const connected = await this.player.connect()
    if (!connected) {
      throw new Error('Failed to connect to Spotify')
    }

    console.log('[Spotify] Player initialized')
    return true
  }

  /**
   * Setup Spotify player event listeners
   */
  setupEventListeners() {
    if (!this.player) return

    // Ready
    this.player.addListener('ready', ({ device_id }) => {
      this.deviceId = device_id
      this.isReady = true
      console.log('[Spotify] Ready with Device ID:', device_id)
      this.notifyStateChange()
    })

    // Not Ready
    this.player.addListener('not_ready', ({ device_id }) => {
      this.isReady = false
      console.log('[Spotify] Device went offline:', device_id)
      this.notifyStateChange()
    })

    // State changes
    this.player.addListener('player_state_changed', (state) => {
      if (!state) return

      this.isPlaying = !state.paused
      this.position = state.position
      this.duration = state.duration

      const track = state.track_window?.current_track
      if (track) {
        this.currentTrack = {
          id: track.id,
          uri: track.uri,
          name: track.name,
          artist: track.artists.map(a => a.name).join(', '),
          album: track.album.name,
          albumArt: track.album.images[0]?.url,
          duration: state.duration
        }
      }

      this.notifyStateChange()
    })

    // Errors
    this.player.addListener('initialization_error', ({ message }) => {
      console.error('[Spotify] Initialization error:', message)
    })

    this.player.addListener('authentication_error', ({ message }) => {
      console.error('[Spotify] Authentication error:', message)
    })

    this.player.addListener('account_error', ({ message }) => {
      console.error('[Spotify] Account error (Premium required):', message)
    })

    this.player.addListener('playback_error', ({ message }) => {
      console.error('[Spotify] Playback error:', message)
    })

    // Autoplay blocked by browser
    this.player.addListener('autoplay_failed', () => {
      console.warn('[Spotify] Autoplay blocked by browser. User interaction required.')
      this.notifyStateChange()
    })
  }

  /**
   * Play a track by Spotify URI
   */
  async play(spotifyUri, positionMs = 0) {
    if (!this.isReady || !this.deviceId) {
      throw new Error('Spotify player not ready')
    }

    const token = await oauth.getValidToken('spotify')
    if (!token) {
      throw new Error('Not authenticated with Spotify')
    }

    // Use Spotify Web API to start playback on this device
    const response = await fetch(`https://api.spotify.com/v1/me/player/play?device_id=${this.deviceId}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        uris: [spotifyUri],
        position_ms: positionMs
      })
    })

    if (!response.ok && response.status !== 204) {
      const error = await response.text()
      throw new Error(`Failed to start playback: ${error}`)
    }

    console.log(`[Spotify] Playing: ${spotifyUri} at ${positionMs}ms`)
  }

  /**
   * Play a track from a context (album/playlist)
   */
  async playContext(contextUri, offset = 0, positionMs = 0) {
    if (!this.isReady || !this.deviceId) {
      throw new Error('Spotify player not ready')
    }

    const token = await oauth.getValidToken('spotify')
    if (!token) {
      throw new Error('Not authenticated with Spotify')
    }

    const body = {
      context_uri: contextUri,
      position_ms: positionMs
    }

    if (typeof offset === 'number') {
      body.offset = { position: offset }
    } else if (typeof offset === 'string') {
      body.offset = { uri: offset }
    }

    const response = await fetch(`https://api.spotify.com/v1/me/player/play?device_id=${this.deviceId}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    })

    if (!response.ok && response.status !== 204) {
      const error = await response.text()
      throw new Error(`Failed to start playback: ${error}`)
    }
  }

  /**
   * Resume playback
   */
  async resume() {
    if (this.player) {
      await this.player.resume()
    }
  }

  /**
   * Pause playback
   */
  async pause() {
    if (this.player) {
      await this.player.pause()
    }
  }

  /**
   * Toggle play/pause
   */
  async togglePlay() {
    if (this.player) {
      await this.player.togglePlay()
    }
  }

  /**
   * Seek to position (ms)
   */
  async seek(positionMs) {
    if (this.player) {
      await this.player.seek(positionMs)
    }
  }

  /**
   * Set volume (0-1)
   */
  async setVolume(volume) {
    if (this.player) {
      await this.player.setVolume(Math.max(0, Math.min(1, volume)))
    }
  }

  /**
   * Skip to next track
   */
  async nextTrack() {
    if (this.player) {
      await this.player.nextTrack()
    }
  }

  /**
   * Skip to previous track
   */
  async previousTrack() {
    if (this.player) {
      await this.player.previousTrack()
    }
  }

  /**
   * Get current playback state
   */
  async getState() {
    if (!this.player) return null
    return await this.player.getCurrentState()
  }

  /**
   * Activate element for autoplay support
   * Must be called from a user gesture (click/tap) to enable autoplay
   */
  async activateElement() {
    if (this.player) {
      await this.player.activateElement()
      console.log('[Spotify] Player element activated for autoplay')
    }
  }

  /**
   * Get current position in ms
   */
  getPosition() {
    return this.position
  }

  /**
   * Register state change callback
   */
  onStateChange(callback) {
    this.stateCallbacks.add(callback)
    return () => this.stateCallbacks.delete(callback)
  }

  notifyStateChange() {
    const state = {
      isReady: this.isReady,
      isPlaying: this.isPlaying,
      currentTrack: this.currentTrack,
      position: this.position,
      duration: this.duration
    }
    this.stateCallbacks.forEach(cb => cb(state))
  }

  /**
   * Search for tracks
   */
  async search(query, types = ['track'], limit = 20) {
    const token = await oauth.getValidToken('spotify')
    if (!token) {
      throw new Error('Not authenticated with Spotify')
    }

    const params = new URLSearchParams({
      q: query,
      type: types.join(','),
      limit: limit.toString()
    })

    const response = await fetch(`https://api.spotify.com/v1/search?${params}`, {
      headers: {
        'Authorization': `Bearer ${token.accessToken}`
      }
    })

    if (!response.ok) {
      throw new Error('Search failed')
    }

    return await response.json()
  }

  /**
   * Get user's playlists
   */
  async getUserPlaylists(limit = 50) {
    const token = await oauth.getValidToken('spotify')
    if (!token) {
      throw new Error('Not authenticated with Spotify')
    }

    const response = await fetch(`https://api.spotify.com/v1/me/playlists?limit=${limit}`, {
      headers: {
        'Authorization': `Bearer ${token.accessToken}`
      }
    })

    if (!response.ok) {
      throw new Error('Failed to fetch playlists')
    }

    return await response.json()
  }

  /**
   * Get playlist tracks
   */
  async getPlaylistTracks(playlistId, limit = 100) {
    const token = await oauth.getValidToken('spotify')
    if (!token) {
      throw new Error('Not authenticated with Spotify')
    }

    const response = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}/tracks?limit=${limit}`, {
      headers: {
        'Authorization': `Bearer ${token.accessToken}`
      }
    })

    if (!response.ok) {
      throw new Error('Failed to fetch playlist tracks')
    }

    return await response.json()
  }

  /**
   * Get user's saved tracks (Liked Songs)
   */
  async getLikedSongs(limit = 50) {
    const token = await oauth.getValidToken('spotify')
    if (!token) {
      throw new Error('Not authenticated with Spotify')
    }

    const response = await fetch(`https://api.spotify.com/v1/me/tracks?limit=${limit}`, {
      headers: {
        'Authorization': `Bearer ${token.accessToken}`
      }
    })

    if (!response.ok) {
      throw new Error('Failed to fetch liked songs')
    }

    return await response.json()
  }

  /**
   * Disconnect and cleanup
   */
  disconnect() {
    if (this.player) {
      this.player.disconnect()
      this.player = null
    }
    this.isReady = false
    this.deviceId = null
    this.currentTrack = null
    console.log('[Spotify] Disconnected')
  }
}

// Singleton instance
export const spotify = new SpotifyService()
