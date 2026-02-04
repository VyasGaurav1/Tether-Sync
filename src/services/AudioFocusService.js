/**
 * Audio Focus Service
 * Handles audio interruptions (calls, other apps, headphone disconnect)
 */

import { Capacitor } from '@capacitor/core'

class AudioFocusService {
  constructor() {
    this.isInitialized = false
    this.hadFocus = true
    this.wasPlayingBeforeInterruption = false
    
    this.callbacks = {
      onFocusLost: null,      // Called when we lose audio focus
      onFocusGained: null,    // Called when we regain audio focus
      onDuck: null,           // Called when we should lower volume temporarily
      onUnduck: null          // Called when we should restore volume
    }
  }

  /**
   * Initialize audio focus handling
   */
  async initialize() {
    if (this.isInitialized) return

    // Handle page visibility (tab switching, app backgrounding)
    this.setupVisibilityHandler()
    
    // Handle audio output changes (headphone disconnect)
    this.setupAudioOutputHandler()
    
    // Handle phone calls and other interruptions (web Audio API)
    this.setupAudioInterruptionHandler()
    
    this.isInitialized = true
    console.log('[AudioFocus] Initialized')
  }

  /**
   * Handle page visibility changes
   */
  setupVisibilityHandler() {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        console.log('[AudioFocus] App went to background')
        // Note: We don't pause here - that's handled by audio focus loss
        // Background playback should continue if supported
      } else {
        console.log('[AudioFocus] App came to foreground')
        // Check if we need to resume
        if (this.callbacks.onFocusGained && this.wasPlayingBeforeInterruption) {
          // Don't auto-resume - let user decide
        }
      }
    })
  }

  /**
   * Handle audio output device changes (headphone disconnect, Bluetooth)
   */
  setupAudioOutputHandler() {
    if (!navigator.mediaDevices) return

    navigator.mediaDevices.addEventListener('devicechange', async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices()
        const audioOutputs = devices.filter(d => d.kind === 'audiooutput')
        
        // Check if we lost our audio output
        // This happens when headphones are disconnected
        console.log('[AudioFocus] Audio devices changed:', audioOutputs.length)
        
        // Pause playback on headphone disconnect for safety
        // Most users don't want music blasting from speakers unexpectedly
        if (this.callbacks.onFocusLost) {
          this.callbacks.onFocusLost('device_change')
        }
      } catch (error) {
        console.warn('[AudioFocus] Failed to enumerate devices:', error)
      }
    })

    // Also handle the 'ended' event on audio tracks
    // This can indicate bluetooth disconnection
  }

  /**
   * Setup audio interruption handler using AudioContext state
   */
  setupAudioInterruptionHandler() {
    // Web Audio API doesn't have direct interruption events
    // but we can monitor AudioContext state changes
    
    // For mobile browsers, we can listen for the 'audioprocess' 
    // or monitor when context gets suspended
    
    // iOS Safari fires 'interrupt' event (non-standard)
    if (Capacitor.getPlatform() === 'ios') {
      window.addEventListener('interrupt', (event) => {
        if (event.type === 'began') {
          console.log('[AudioFocus] Audio interrupted (iOS)')
          this.hadFocus = false
          if (this.callbacks.onFocusLost) {
            this.callbacks.onFocusLost('interruption')
          }
        } else if (event.type === 'ended') {
          console.log('[AudioFocus] Audio interruption ended (iOS)')
          this.hadFocus = true
          if (this.callbacks.onFocusGained) {
            this.callbacks.onFocusGained()
          }
        }
      })
    }

    // Handle audio session interruptions via pagehide/pageshow
    window.addEventListener('pagehide', () => {
      console.log('[AudioFocus] Page hide - potential interruption')
    })

    window.addEventListener('pageshow', (event) => {
      if (event.persisted) {
        console.log('[AudioFocus] Page restored from bfcache')
        if (this.callbacks.onFocusGained) {
          this.callbacks.onFocusGained()
        }
      }
    })

    // Handle beforeunload - save state
    window.addEventListener('beforeunload', () => {
      console.log('[AudioFocus] Page unloading')
    })
  }

  /**
   * Called when playback starts - record state for interruption handling
   */
  onPlaybackStarted() {
    this.wasPlayingBeforeInterruption = true
  }

  /**
   * Called when playback stops/pauses - update state
   */
  onPlaybackStopped() {
    this.wasPlayingBeforeInterruption = false
  }

  /**
   * Register callback for focus loss
   */
  onFocusLost(callback) {
    this.callbacks.onFocusLost = callback
  }

  /**
   * Register callback for focus gain
   */
  onFocusGained(callback) {
    this.callbacks.onFocusGained = callback
  }

  /**
   * Register callback for ducking (lower volume)
   */
  onDuck(callback) {
    this.callbacks.onDuck = callback
  }

  /**
   * Register callback for un-ducking (restore volume)
   */
  onUnduck(callback) {
    this.callbacks.onUnduck = callback
  }

  /**
   * Check if we currently have audio focus
   */
  hasFocus() {
    return this.hadFocus
  }

  /**
   * Cleanup
   */
  cleanup() {
    this.callbacks = {
      onFocusLost: null,
      onFocusGained: null,
      onDuck: null,
      onUnduck: null
    }
    this.isInitialized = false
    console.log('[AudioFocus] Cleaned up')
  }
}

// Export singleton instance
export const audioFocus = new AudioFocusService()
