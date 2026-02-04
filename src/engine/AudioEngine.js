/**
 * Audio Synchronization Engine
 * Handles precise synchronized playback using Web Audio API
 * Implements timestamp-based scheduling with drift correction
 * 
 * SINGLETON PATTERN: Only one audio source can play at a time system-wide
 */

// Global singleton instance tracker
let globalAudioInstance = null

export class AudioEngine {
  constructor(clockSync) {
    this.clockSync = clockSync
    this.audioContext = null
    this.audioBuffer = null
    this.audioSource = null
    this.gainNode = null
    
    this.isPlaying = false
    this.isPendingStart = false // True if playback is scheduled but hasn't started yet
    this.scheduledStartTime = null // Host timestamp when playback should start
    this.actualStartTime = null // AudioContext time when playback started
    this.pausedAt = 0 // Track position when paused
    
    // Drift correction
    this.driftCheckInterval = null
    this.maxDriftMs = 20 // Maximum allowed drift before correction
    
    // Metadata
    this.currentTrack = null
    
    // Register as the global instance and stop any previous one
    if (globalAudioInstance && globalAudioInstance !== this) {
      console.log('[AudioEngine] Stopping previous global instance')
      globalAudioInstance.forceStop()
    }
    globalAudioInstance = this
  }
  
  /**
   * Static method to stop any playing audio globally
   */
  static stopAll() {
    if (globalAudioInstance) {
      console.log('[AudioEngine] Stopping all audio globally')
      globalAudioInstance.forceStop()
    }
  }

  /**
   * Initialize audio context
   */
  async initialize() {
    // Stop any other playing audio first
    AudioEngine.stopAll()
    
    if (this.audioContext) return

    this.audioContext = new (window.AudioContext || window.webkitAudioContext)()
    this.gainNode = this.audioContext.createGain()
    this.gainNode.connect(this.audioContext.destination)

    // Resume context if suspended (required by mobile browsers)
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume()
    }

    console.log('[AudioEngine] Initialized, sample rate:', this.audioContext.sampleRate)
  }

  /**
   * Load audio file from local device
   */
  async loadAudioFile(file) {
    try {
      // Stop any currently playing audio before loading new
      this.forceStop()
      
      const arrayBuffer = await file.arrayBuffer()
      this.audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer)
      
      // Reset position to start for new track
      this.pausedAt = 0
      
      this.currentTrack = {
        name: file.name,
        duration: this.audioBuffer.duration,
        sampleRate: this.audioBuffer.sampleRate
      }

      console.log('[AudioEngine] Loaded:', this.currentTrack.name, 
                  `(${this.currentTrack.duration.toFixed(2)}s)`)

      return this.currentTrack
    } catch (error) {
      console.error('[AudioEngine] Failed to load audio:', error)
      throw error
    }
  }

  /**
   * Load audio from buffer (for clients receiving from host)
   */
  async loadAudioBuffer(arrayBuffer, metadata) {
    try {
      // Stop any currently playing audio before loading new
      this.forceStop()
      
      this.audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer)
      this.currentTrack = metadata
      
      // Reset position to start for new track
      this.pausedAt = 0

      console.log('[AudioEngine] Loaded from buffer:', metadata.name)
      return this.currentTrack
    } catch (error) {
      console.error('[AudioEngine] Failed to load audio buffer:', error)
      throw error
    }
  }

  /**
   * Play audio immediately from current position (simple, no sync)
   */
  playNow() {
    if (!this.audioBuffer) {
      console.error('[AudioEngine] No audio buffer loaded')
      return
    }

    // Force stop any current playback
    this.forceStop()

    // Create new source
    this.audioSource = this.audioContext.createBufferSource()
    this.audioSource.buffer = this.audioBuffer
    this.audioSource.connect(this.gainNode)

    // Start immediately from current position
    const startPosition = this.pausedAt || 0
    this.audioSource.start(0, startPosition)

    this.actualStartTime = this.audioContext.currentTime
    this.isPlaying = true
    this.isPendingStart = false

    console.log(`[AudioEngine] Playing now from position: ${startPosition.toFixed(2)}s`)

    // Handle playback end
    this.audioSource.onended = () => {
      if (this.isPlaying) {
        this.handlePlaybackEnd()
      }
    }
  }

  /**
   * Force stop all audio immediately (more aggressive than stop)
   */
  forceStop() {
    // Stop drift monitoring first
    this.stopDriftMonitoring()
    
    if (this.audioSource) {
      try {
        this.audioSource.onended = null // Remove handler to prevent callbacks
        this.audioSource.stop(0) // Stop immediately
        this.audioSource.disconnect()
      } catch (e) {
        // Source may already be stopped
      }
      this.audioSource = null
    }

    this.isPlaying = false
    this.isPendingStart = false
    
    console.log('[AudioEngine] Force stopped')
  }

  /**
   * Schedule playback at specific timestamp (CRITICAL for sync)
   * @param {number} hostTimestamp - Absolute host timestamp when playback should start
   * @param {boolean} isHost - Whether this device is the host (uses simpler timing)
   */
  schedulePlayback(hostTimestamp, isHost = false) {
    if (!this.audioBuffer) {
      console.error('[AudioEngine] No audio buffer loaded')
      return
    }

    // Stop any current playback
    this.stop()

    // Calculate when to start
    let audioTime
    let delayMs
    
    if (isHost) {
      // Host: simple calculation - start at the scheduled time relative to now
      delayMs = hostTimestamp - performance.now()
      audioTime = this.audioContext.currentTime + (delayMs / 1000)
    } else {
      // Client: use clock sync to convert host timestamp
      audioTime = this.clockSync.hostTimeToAudioTime(hostTimestamp, this.audioContext)
      delayMs = (audioTime - this.audioContext.currentTime) * 1000
    }
    
    // If the scheduled time is in the past or very soon, start immediately
    if (delayMs < 50) {
      console.log('[AudioEngine] Scheduled time is past/immediate, starting now')
      audioTime = this.audioContext.currentTime + 0.01 // Small delay to avoid glitches
      delayMs = 10
    }

    console.log(`[AudioEngine] Scheduling playback - delay: ${delayMs.toFixed(0)}ms, isHost: ${isHost}`)

    // Create new source
    this.audioSource = this.audioContext.createBufferSource()
    this.audioSource.buffer = this.audioBuffer
    this.audioSource.connect(this.gainNode)

    // Schedule start at exact time
    this.audioSource.start(audioTime, this.pausedAt)

    this.scheduledStartTime = hostTimestamp
    this.actualStartTime = audioTime
    this.isPlaying = true
    this.isPendingStart = delayMs > 100 // Track if we're waiting to start

    console.log(`[AudioEngine] Scheduled playback at audio time: ${audioTime.toFixed(3)}, ` +
                `current: ${this.audioContext.currentTime.toFixed(3)}, delay: ${delayMs.toFixed(0)}ms`)

    // Start drift monitoring after playback actually begins
    if (this.isPendingStart) {
      setTimeout(() => {
        if (this.isPlaying) {
          this.isPendingStart = false
          this.startDriftMonitoring()
        }
      }, delayMs + 100)
    } else {
      this.startDriftMonitoring()
    }

    // Handle playback end
    this.audioSource.onended = () => {
      if (this.isPlaying) {
        this.handlePlaybackEnd()
      }
    }
  }

  /**
   * Pause playback
   */
  pause() {
    if (!this.isPlaying) return

    // Calculate current position (only if we've actually started playing)
    const elapsed = this.audioContext.currentTime - this.actualStartTime
    if (elapsed > 0) {
      this.pausedAt = Math.min(this.pausedAt + elapsed, this.audioBuffer.duration)
    }
    // If elapsed < 0, we never started, so pausedAt stays at its current value

    this.stop()
    this.isPendingStart = false
    console.log('[AudioEngine] Paused at:', this.pausedAt.toFixed(2))
  }

  /**
   * Stop playback
   */
  stop() {
    if (this.audioSource) {
      try {
        this.audioSource.stop()
      } catch (e) {
        // Source may already be stopped
      }
      this.audioSource.disconnect()
      this.audioSource = null
    }

    this.isPlaying = false
    this.isPendingStart = false
    this.stopDriftMonitoring()
  }

  /**
   * Reset to beginning
   */
  reset() {
    this.stop()
    this.pausedAt = 0
  }

  /**
   * Monitor playback drift and apply micro-corrections
   */
  startDriftMonitoring() {
    this.stopDriftMonitoring()

    this.driftCheckInterval = setInterval(() => {
      this.checkAndCorrectDrift()
    }, 1000) // Check every second
  }

  /**
   * Check for drift and apply correction if needed
   */
  checkAndCorrectDrift() {
    if (!this.isPlaying || !this.scheduledStartTime) return

    // Calculate expected position based on synced time
    const currentSyncedTime = this.clockSync.getSyncedTime()
    const elapsedSinceStart = currentSyncedTime - this.scheduledStartTime
    const expectedPosition = this.pausedAt + (elapsedSinceStart / 1000)

    // Calculate actual position
    const actualElapsed = this.audioContext.currentTime - this.actualStartTime
    const actualPosition = this.pausedAt + actualElapsed

    // Calculate drift
    const driftMs = (actualPosition - expectedPosition) * 1000

    console.log(`[AudioEngine] Drift check: ${driftMs.toFixed(2)}ms`)

    // Apply correction if drift exceeds threshold
    if (Math.abs(driftMs) > this.maxDriftMs) {
      console.warn(`[AudioEngine] Drift exceeded threshold, correcting: ${driftMs.toFixed(2)}ms`)
      this.applyDriftCorrection(expectedPosition)
    }
  }

  /**
   * Apply drift correction by adjusting playback rate
   * Uses subtle rate changes to avoid audible artifacts
   */
  applyDriftCorrection(targetPosition) {
    // For small drifts, adjust playback rate slightly
    // For large drifts, hard resync may be needed
    
    const currentPosition = this.getCurrentPosition()
    const drift = targetPosition - currentPosition

    if (Math.abs(drift) < 0.1) {
      // Small drift: adjust playback rate by ±2%
      const rateAdjustment = drift > 0 ? 1.02 : 0.98
      if (this.audioSource) {
        this.audioSource.playbackRate.setValueAtTime(
          rateAdjustment,
          this.audioContext.currentTime
        )
        
        // Restore normal rate after correction
        setTimeout(() => {
          if (this.audioSource) {
            this.audioSource.playbackRate.setValueAtTime(
              1.0,
              this.audioContext.currentTime
            )
          }
        }, 1000)
      }
    } else {
      // Large drift: hard resync needed
      console.warn('[AudioEngine] Large drift detected, requesting resync')
      // This would trigger a session-wide resync coordinated by host
    }
  }

  /**
   * Get current playback position
   */
  getCurrentPosition() {
    if (!this.isPlaying || !this.actualStartTime) {
      return this.pausedAt
    }

    // If playback hasn't actually started yet (scheduled for future)
    const elapsed = this.audioContext.currentTime - this.actualStartTime
    if (elapsed < 0) {
      return this.pausedAt // Still waiting to start
    }
    
    return Math.min(this.pausedAt + elapsed, this.audioBuffer.duration)
  }

  /**
   * Get current position as percentage
   */
  getProgress() {
    if (!this.audioBuffer) return 0
    return (this.getCurrentPosition() / this.audioBuffer.duration) * 100
  }

  /**
   * Stop drift monitoring
   */
  stopDriftMonitoring() {
    if (this.driftCheckInterval) {
      clearInterval(this.driftCheckInterval)
      this.driftCheckInterval = null
    }
  }

  /**
   * Handle playback end
   */
  handlePlaybackEnd() {
    console.log('[AudioEngine] Playback ended')
    this.isPlaying = false
    this.pausedAt = 0
    this.stopDriftMonitoring()
    
    // Call the onTrackEnd callback if set
    if (this.onTrackEnd) {
      this.onTrackEnd()
    }
  }

  /**
   * Set callback for when track ends
   */
  setOnTrackEnd(callback) {
    this.onTrackEnd = callback
  }

  /**
   * Set volume
   */
  setVolume(volume) {
    if (this.gainNode) {
      this.gainNode.gain.setValueAtTime(volume, this.audioContext.currentTime)
    }
  }

  /**
   * Get audio buffer for distribution (host-side)
   */
  getAudioBuffer() {
    return this.audioBuffer
  }

  /**
   * Get track metadata
   */
  getTrackInfo() {
    return this.currentTrack
  }

  /**
   * Cleanup
   */
  cleanup() {
    this.stop()
    this.stopDriftMonitoring()
    
    if (this.gainNode) {
      this.gainNode.disconnect()
    }

    if (this.audioContext) {
      this.audioContext.close()
      this.audioContext = null
    }

    console.log('[AudioEngine] Cleanup complete')
  }
}
