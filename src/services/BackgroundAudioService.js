/**
 * Background Audio Service
 * Handles background playback with media notifications on Android
 */

import { Capacitor } from '@capacitor/core'

class BackgroundAudioService {
  constructor() {
    this.isInitialized = false
    this.isPlaying = false
    this.currentTrack = null
    this.callbacks = {
      onPlay: null,
      onPause: null,
      onNext: null,
      onPrevious: null,
      onStop: null
    }
  }

  /**
   * Initialize the background audio service
   */
  async initialize() {
    if (this.isInitialized) return

    if (Capacitor.isNativePlatform()) {
      try {
        // Register for native media session events
        this.setupMediaSession()
        this.isInitialized = true
        console.log('[BackgroundAudio] Initialized for native platform')
      } catch (error) {
        console.error('[BackgroundAudio] Failed to initialize:', error)
      }
    } else {
      // Web fallback - use Media Session API
      this.setupWebMediaSession()
      this.isInitialized = true
      console.log('[BackgroundAudio] Initialized for web platform')
    }
  }

  /**
   * Setup Web Media Session API for browser/PWA support
   */
  setupWebMediaSession() {
    if (!('mediaSession' in navigator)) {
      console.log('[BackgroundAudio] Media Session API not supported')
      return
    }

    // Set action handlers
    try {
      navigator.mediaSession.setActionHandler('play', () => {
        if (this.callbacks.onPlay) this.callbacks.onPlay()
      })

      navigator.mediaSession.setActionHandler('pause', () => {
        if (this.callbacks.onPause) this.callbacks.onPause()
      })

      navigator.mediaSession.setActionHandler('previoustrack', () => {
        if (this.callbacks.onPrevious) this.callbacks.onPrevious()
      })

      navigator.mediaSession.setActionHandler('nexttrack', () => {
        if (this.callbacks.onNext) this.callbacks.onNext()
      })

      navigator.mediaSession.setActionHandler('stop', () => {
        if (this.callbacks.onStop) this.callbacks.onStop()
      })

      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (this.callbacks.onSeekTo && details.seekTime !== undefined) {
          this.callbacks.onSeekTo(details.seekTime)
        }
      })

      console.log('[BackgroundAudio] Web Media Session handlers registered')
    } catch (error) {
      console.warn('[BackgroundAudio] Failed to set some media session handlers:', error)
    }
  }

  /**
   * Setup native media session (Android)
   */
  setupMediaSession() {
    // For now, we rely on the Web Media Session API which works in WebView
    // In a more complete implementation, this would communicate with native code
    this.setupWebMediaSession()
  }

  /**
   * Update the media notification with current track info
   */
  updateNotification(track, isPlaying) {
    this.currentTrack = track
    this.isPlaying = isPlaying

    if (!track) {
      this.clearNotification()
      return
    }

    if ('mediaSession' in navigator) {
      // Update metadata
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title || track.name || 'Unknown Track',
        artist: track.artist || 'Unknown Artist',
        album: track.album || 'TetherSync',
        artwork: [
          { src: '/icons/icon-96x96.png', sizes: '96x96', type: 'image/png' },
          { src: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png' }
        ]
      })

      // Update playback state
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused'
      
      console.log('[BackgroundAudio] Notification updated:', track.title || track.name)
    }
  }

  /**
   * Update playback position for seek bar in notification
   */
  updatePosition(position, duration) {
    if ('mediaSession' in navigator && 'setPositionState' in navigator.mediaSession) {
      try {
        if (duration > 0) {
          navigator.mediaSession.setPositionState({
            duration: duration,
            playbackRate: 1,
            position: Math.min(position, duration)
          })
        }
      } catch (error) {
        // Position state might fail if values are invalid
        console.warn('[BackgroundAudio] Failed to update position:', error)
      }
    }
  }

  /**
   * Clear the media notification
   */
  clearNotification() {
    this.currentTrack = null
    this.isPlaying = false

    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = null
      navigator.mediaSession.playbackState = 'none'
    }
  }

  /**
   * Register callbacks for media control actions
   */
  onPlay(callback) {
    this.callbacks.onPlay = callback
  }

  onPause(callback) {
    this.callbacks.onPause = callback
  }

  onNext(callback) {
    this.callbacks.onNext = callback
  }

  onPrevious(callback) {
    this.callbacks.onPrevious = callback
  }

  onStop(callback) {
    this.callbacks.onStop = callback
  }

  onSeekTo(callback) {
    this.callbacks.onSeekTo = callback
  }

  /**
   * Cleanup and release resources
   */
  cleanup() {
    this.clearNotification()
    this.callbacks = {
      onPlay: null,
      onPause: null,
      onNext: null,
      onPrevious: null,
      onStop: null,
      onSeekTo: null
    }
    this.isInitialized = false
    console.log('[BackgroundAudio] Cleaned up')
  }
}

// Export singleton instance
export const backgroundAudio = new BackgroundAudioService()
