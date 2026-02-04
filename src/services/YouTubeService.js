/**
 * YouTube Playback Service
 * Uses official YouTube IFrame Player API for playback control
 * 
 * LEGAL COMPLIANCE:
 * - Uses only official YouTube IFrame Player API
 * - Playback occurs entirely through official YouTube player
 * - Does NOT extract, cache, or redistribute video/audio
 * - Complies with YouTube Terms of Service
 * - Each device authenticates independently (for personalized content)
 */

import { oauth } from './OAuthService'

const YOUTUBE_API_URL = 'https://www.youtube.com/iframe_api'

class YouTubeService {
  constructor() {
    this.player = null
    this.playerId = 'youtube-player-container'
    this.isReady = false
    this.isPlaying = false
    this.currentVideo = null
    this.position = 0
    this.duration = 0
    
    this.stateCallbacks = new Set()
    this.apiLoaded = false
    this.apiLoadPromise = null
    
    this.positionInterval = null
  }

  /**
   * Load YouTube IFrame API
   */
  loadAPI() {
    if (this.apiLoadPromise) return this.apiLoadPromise
    if (window.YT && window.YT.Player) {
      this.apiLoaded = true
      return Promise.resolve()
    }

    this.apiLoadPromise = new Promise((resolve, reject) => {
      window.onYouTubeIframeAPIReady = () => {
        this.apiLoaded = true
        console.log('[YouTube] API loaded')
        resolve()
      }

      const script = document.createElement('script')
      script.src = YOUTUBE_API_URL
      script.onerror = () => reject(new Error('Failed to load YouTube API'))
      document.body.appendChild(script)

      // Timeout fallback
      setTimeout(() => {
        if (!this.apiLoaded) {
          reject(new Error('YouTube API load timeout'))
        }
      }, 10000)
    })

    return this.apiLoadPromise
  }

  /**
   * Initialize YouTube player
   * @param {string} containerId - DOM element ID for player container
   */
  async initialize(containerId = 'youtube-player-container') {
    this.playerId = containerId
    
    // Load API
    await this.loadAPI()

    // Ensure container exists
    let container = document.getElementById(containerId)
    if (!container) {
      container = document.createElement('div')
      container.id = containerId
      container.style.cssText = 'position:fixed;bottom:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none;'
      document.body.appendChild(container)
    }

    return new Promise((resolve, reject) => {
      try {
        this.player = new window.YT.Player(containerId, {
          height: '1',
          width: '1',
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin
          },
          events: {
            onReady: (event) => {
              this.isReady = true
              console.log('[YouTube] Player ready')
              this.startPositionTracking()
              resolve(true)
            },
            onStateChange: (event) => this.handleStateChange(event),
            onError: (event) => this.handleError(event)
          }
        })
      } catch (error) {
        reject(error)
      }
    })
  }

  /**
   * Handle player state changes
   */
  handleStateChange(event) {
    const state = event.data

    switch (state) {
      case window.YT.PlayerState.PLAYING:
        this.isPlaying = true
        break
      case window.YT.PlayerState.PAUSED:
        this.isPlaying = false
        break
      case window.YT.PlayerState.ENDED:
        this.isPlaying = false
        this.position = this.duration
        break
      case window.YT.PlayerState.BUFFERING:
        // Buffering
        break
      case window.YT.PlayerState.CUED:
        // Video cued
        break
    }

    this.updateVideoInfo()
    this.notifyStateChange()
  }

  /**
   * Handle player errors
   */
  handleError(event) {
    const errorCodes = {
      2: 'Invalid video ID',
      5: 'HTML5 player error',
      100: 'Video not found',
      101: 'Embedding not allowed',
      150: 'Embedding not allowed'
    }
    
    console.error('[YouTube] Player error:', errorCodes[event.data] || event.data)
  }

  /**
   * Update current video info
   */
  updateVideoInfo() {
    if (!this.player) return

    try {
      const videoData = this.player.getVideoData()
      if (videoData && videoData.video_id) {
        this.currentVideo = {
          id: videoData.video_id,
          title: videoData.title,
          author: videoData.author,
          duration: (this.player.getDuration() || 0) * 1000 // Convert to ms
        }
        this.duration = this.currentVideo.duration
      }
    } catch (e) {
      // Player might not be ready
    }
  }

  /**
   * Start position tracking interval
   */
  startPositionTracking() {
    this.stopPositionTracking()
    this.positionInterval = setInterval(() => {
      if (this.player && this.isReady) {
        try {
          this.position = (this.player.getCurrentTime() || 0) * 1000 // Convert to ms
          if (this.isPlaying) {
            this.notifyStateChange()
          }
        } catch (e) {
          // Player might not be ready
        }
      }
    }, 250)
  }

  /**
   * Stop position tracking
   */
  stopPositionTracking() {
    if (this.positionInterval) {
      clearInterval(this.positionInterval)
      this.positionInterval = null
    }
  }

  /**
   * Play a video by YouTube video ID
   */
  async play(videoId, positionMs = 0) {
    if (!this.isReady || !this.player) {
      throw new Error('YouTube player not ready')
    }

    const startSeconds = positionMs / 1000

    // Load and play video
    this.player.loadVideoById({
      videoId: videoId,
      startSeconds: startSeconds
    })

    console.log(`[YouTube] Playing: ${videoId} at ${positionMs}ms`)
  }

  /**
   * Cue a video without playing
   */
  async cue(videoId, positionMs = 0) {
    if (!this.isReady || !this.player) {
      throw new Error('YouTube player not ready')
    }

    this.player.cueVideoById({
      videoId: videoId,
      startSeconds: positionMs / 1000
    })
  }

  /**
   * Resume playback
   */
  async resume() {
    if (this.player) {
      this.player.playVideo()
    }
  }

  /**
   * Pause playback
   */
  async pause() {
    if (this.player) {
      this.player.pauseVideo()
    }
  }

  /**
   * Toggle play/pause
   */
  async togglePlay() {
    if (this.isPlaying) {
      await this.pause()
    } else {
      await this.resume()
    }
  }

  /**
   * Seek to position (ms)
   */
  async seek(positionMs) {
    if (this.player) {
      this.player.seekTo(positionMs / 1000, true)
    }
  }

  /**
   * Set volume (0-100)
   */
  async setVolume(volume) {
    if (this.player) {
      this.player.setVolume(Math.max(0, Math.min(100, volume)))
    }
  }

  /**
   * Mute
   */
  async mute() {
    if (this.player) {
      this.player.mute()
    }
  }

  /**
   * Unmute
   */
  async unmute() {
    if (this.player) {
      this.player.unMute()
    }
  }

  /**
   * Get current position in ms
   */
  getPosition() {
    return this.position
  }

  /**
   * Get duration in ms
   */
  getDuration() {
    return this.duration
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
      currentVideo: this.currentVideo,
      position: this.position,
      duration: this.duration
    }
    this.stateCallbacks.forEach(cb => cb(state))
  }

  /**
   * Search YouTube videos (requires authentication)
   */
  async search(query, maxResults = 20) {
    const token = await oauth.getValidToken('youtube')
    if (!token) {
      // Use unauthenticated search (limited)
      return this.searchPublic(query, maxResults)
    }

    const params = new URLSearchParams({
      part: 'snippet',
      q: query,
      type: 'video',
      maxResults: maxResults.toString(),
      videoCategoryId: '10', // Music category
      key: import.meta.env.VITE_YOUTUBE_API_KEY || ''
    })

    const response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`, {
      headers: {
        'Authorization': `Bearer ${token.accessToken}`
      }
    })

    if (!response.ok) {
      throw new Error('YouTube search failed')
    }

    const data = await response.json()
    return this.formatSearchResults(data)
  }

  /**
   * Public search without authentication
   */
  async searchPublic(query, maxResults = 20) {
    const apiKey = import.meta.env.VITE_YOUTUBE_API_KEY
    if (!apiKey) {
      throw new Error('YouTube API key not configured')
    }

    const params = new URLSearchParams({
      part: 'snippet',
      q: query,
      type: 'video',
      maxResults: maxResults.toString(),
      videoCategoryId: '10',
      key: apiKey
    })

    const response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`)

    if (!response.ok) {
      throw new Error('YouTube search failed')
    }

    const data = await response.json()
    return this.formatSearchResults(data)
  }

  /**
   * Format search results for display
   */
  formatSearchResults(data) {
    return (data.items || []).map(item => ({
      id: item.id.videoId,
      title: item.snippet.title,
      artist: item.snippet.channelTitle,
      thumbnail: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url,
      publishedAt: item.snippet.publishedAt
    }))
  }

  /**
   * Get user's playlists (requires authentication)
   */
  async getUserPlaylists(maxResults = 50) {
    const token = await oauth.getValidToken('youtube')
    if (!token) {
      throw new Error('Not authenticated with YouTube')
    }

    const params = new URLSearchParams({
      part: 'snippet,contentDetails',
      mine: 'true',
      maxResults: maxResults.toString()
    })

    const response = await fetch(`https://www.googleapis.com/youtube/v3/playlists?${params}`, {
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
   * Get playlist items
   */
  async getPlaylistItems(playlistId, maxResults = 50) {
    const apiKey = import.meta.env.VITE_YOUTUBE_API_KEY
    const token = await oauth.getValidToken('youtube')

    const params = new URLSearchParams({
      part: 'snippet,contentDetails',
      playlistId: playlistId,
      maxResults: maxResults.toString()
    })

    const headers = {}
    if (token) {
      headers['Authorization'] = `Bearer ${token.accessToken}`
    } else if (apiKey) {
      params.append('key', apiKey)
    }

    const response = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?${params}`, {
      headers
    })

    if (!response.ok) {
      throw new Error('Failed to fetch playlist items')
    }

    return await response.json()
  }

  /**
   * Show player (for visual playback)
   */
  showPlayer(width = 640, height = 360) {
    const container = document.getElementById(this.playerId)
    if (container) {
      container.style.cssText = `position:fixed;bottom:80px;right:20px;width:${width}px;height:${height}px;z-index:1000;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.5);`
      if (this.player && this.player.setSize) {
        this.player.setSize(width, height)
      }
    }
  }

  /**
   * Hide player (audio-only mode)
   */
  hidePlayer() {
    const container = document.getElementById(this.playerId)
    if (container) {
      container.style.cssText = 'position:fixed;bottom:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none;'
      if (this.player && this.player.setSize) {
        this.player.setSize(1, 1)
      }
    }
  }

  /**
   * Disconnect and cleanup
   */
  disconnect() {
    this.stopPositionTracking()
    
    if (this.player) {
      try {
        this.player.destroy()
      } catch (e) {
        // Ignore errors during cleanup
      }
      this.player = null
    }
    
    this.isReady = false
    this.currentVideo = null
    console.log('[YouTube] Disconnected')
  }
}

// Singleton instance
export const youtube = new YouTubeService()
