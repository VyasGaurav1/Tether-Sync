/**
 * Unified Playback Service
 * Coordinates playback across all providers (local, Spotify, YouTube)
 * Implements drift correction for synchronized playback
 * 
 * ARCHITECTURE:
 * - This service is the ONLY place that controls actual playback
 * - UI components interact through this controlled interface only
 * - Persists independently of UI navigation
 * 
 * LEGAL COMPLIANCE:
 * - All playback uses official SDKs only
 * - No audio extraction, caching, or redistribution
 * - Each provider plays through its own official mechanism
 */

import { ref, computed } from 'vue'
import { syncService } from './SyncService'
import { spotify } from './SpotifyService'
import { youtube } from './YouTubeService'
import { oauth } from './OAuthService'
import { backgroundAudio } from './BackgroundAudioService'

// Playback providers
const PROVIDERS = {
  LOCAL: 'local',
  SPOTIFY: 'spotify',
  YOUTUBE: 'youtube'
}

class PlaybackService {
  constructor() {
    // Current provider
    this.provider = ref(null)
    
    // Playback state
    this.isPlaying = ref(false)
    this.position = ref(0)
    this.duration = ref(0)
    this.volume = ref(80)
    this.isMuted = ref(false)
    
    // Current track metadata (NOT audio data)
    this.currentTrack = ref(null)
    
    // Local audio engine (for local files only)
    this.localAudioContext = null
    this.localAudioSource = null
    this.localAudioBuffer = null
    this.localStartTime = 0
    this.localPausedAt = 0
    
    // Drift correction
    this.driftCheckInterval = null
    this.maxDriftMs = 50 // Maximum allowed drift before correction
    this.majorDriftMs = 500 // Drift threshold for immediate seek
    
    // Position tracking
    this.positionInterval = null
    
    // Sync mode
    this.isSyncMode = ref(false)
    this.isHost = ref(false)
    this.expectedPosition = 0
    this.lastSyncTimestamp = 0
    
    // Initialize
    this.setupSyncHandlers()
    this.setupProviderCallbacks()
  }

  // ================================================================
  // INITIALIZATION
  // ================================================================

  /**
   * Initialize local audio context (for local files)
   */
  async initializeLocalAudio() {
    if (this.localAudioContext) return

    this.localAudioContext = new (window.AudioContext || window.webkitAudioContext)()
    
    if (this.localAudioContext.state === 'suspended') {
      await this.localAudioContext.resume()
    }
    
    console.log('[Playback] Local audio initialized')
  }

  /**
   * Initialize Spotify (requires OAuth)
   */
  async initializeSpotify() {
    if (!oauth.isAuthenticated('spotify')) {
      throw new Error('Please login to Spotify first')
    }
    await spotify.initialize()
  }

  /**
   * Initialize YouTube
   */
  async initializeYouTube() {
    await youtube.initialize()
  }

  // ================================================================
  // SYNC INTEGRATION
  // ================================================================

  /**
   * Setup sync service event handlers
   */
  setupSyncHandlers() {
    // Handle incoming playback state from host
    syncService.on('playback_state', (data) => {
      if (this.isHost.value) return // Host ignores their own broadcasts
      this.handleRemotePlaybackState(data.playbackState, data.serverTime)
    })

    // Handle seek command
    syncService.on('seek', (data) => {
      if (this.isHost.value) return
      this.handleRemoteSeek(data.position, data.serverTime)
    })

    // Handle room joined (get initial state)
    syncService.on('room_joined', (data) => {
      this.isSyncMode.value = true
      this.isHost.value = false
      if (data.playbackState) {
        this.handleRemotePlaybackState(data.playbackState, Date.now())
      }
    })

    // Handle room created (become host)
    syncService.on('room_created', () => {
      this.isSyncMode.value = true
      this.isHost.value = true
    })

    // Handle room left/closed
    syncService.on('room_left', () => this.resetSyncMode())
    syncService.on('room_closed', () => this.resetSyncMode())
  }

  /**
   * Reset sync mode
   */
  resetSyncMode() {
    this.isSyncMode.value = false
    this.isHost.value = false
    this.stopDriftCorrection()
  }

  /**
   * Setup provider state callbacks
   */
  setupProviderCallbacks() {
    // Spotify state changes
    spotify.onStateChange((state) => {
      if (this.provider.value === PROVIDERS.SPOTIFY) {
        this.updateFromSpotifyState(state)
      }
    })

    // YouTube state changes
    youtube.onStateChange((state) => {
      if (this.provider.value === PROVIDERS.YOUTUBE) {
        this.updateFromYouTubeState(state)
      }
    })
  }

  // ================================================================
  // PLAYBACK CONTROL (UNIFIED API)
  // ================================================================

  /**
   * Play a track from any provider
   */
  async play(trackInfo) {
    const { provider, trackId, name, artist, duration, position = 0 } = trackInfo

    // Validate provider authentication for online content
    if (provider === PROVIDERS.SPOTIFY && !oauth.isAuthenticated('spotify')) {
      throw new Error('Please login to Spotify to play this track')
    }

    this.provider.value = provider
    this.currentTrack.value = {
      id: trackId,
      name: name,
      artist: artist,
      duration: duration,
      provider: provider
    }
    this.duration.value = duration

    // Start playback on appropriate provider
    switch (provider) {
      case PROVIDERS.LOCAL:
        await this.playLocal(trackId, position)
        break
      case PROVIDERS.SPOTIFY:
        await spotify.play(trackId, position)
        break
      case PROVIDERS.YOUTUBE:
        await youtube.play(trackId, position)
        break
    }

    this.isPlaying.value = true
    this.startPositionTracking()
    
    // Update media session
    backgroundAudio.updateNotification({
      name: name,
      artist: artist,
      duration: duration
    }, true)

    // If host, broadcast state
    if (this.isHost.value) {
      this.broadcastPlaybackState()
    }
  }

  /**
   * Play local audio file
   */
  async playLocal(fileOrHash, position = 0) {
    await this.initializeLocalAudio()
    
    // Stop any current local playback
    this.stopLocalAudio()

    // If fileOrHash is a File object, decode it
    if (fileOrHash instanceof File) {
      const arrayBuffer = await fileOrHash.arrayBuffer()
      this.localAudioBuffer = await this.localAudioContext.decodeAudioData(arrayBuffer)
    } else if (this.localAudioBuffer) {
      // Use existing buffer (for seeking)
    } else {
      throw new Error('No audio buffer available')
    }

    // Create and start source
    this.localAudioSource = this.localAudioContext.createBufferSource()
    this.localAudioSource.buffer = this.localAudioBuffer
    this.localAudioSource.connect(this.localAudioContext.destination)
    
    const startOffset = position / 1000 // Convert ms to seconds
    this.localAudioSource.start(0, startOffset)
    this.localStartTime = this.localAudioContext.currentTime - startOffset
    this.localPausedAt = 0

    // Handle track end
    this.localAudioSource.onended = () => {
      if (!this.localPausedAt) {
        this.handleTrackEnd()
      }
    }
  }

  /**
   * Resume playback
   */
  async resume() {
    switch (this.provider.value) {
      case PROVIDERS.LOCAL:
        await this.resumeLocal()
        break
      case PROVIDERS.SPOTIFY:
        await spotify.resume()
        break
      case PROVIDERS.YOUTUBE:
        await youtube.resume()
        break
    }

    this.isPlaying.value = true
    
    if (this.isHost.value) {
      this.broadcastPlaybackState()
    }
  }

  /**
   * Resume local playback
   */
  async resumeLocal() {
    if (!this.localAudioBuffer || !this.localPausedAt) return

    this.localAudioSource = this.localAudioContext.createBufferSource()
    this.localAudioSource.buffer = this.localAudioBuffer
    this.localAudioSource.connect(this.localAudioContext.destination)
    this.localAudioSource.start(0, this.localPausedAt)
    this.localStartTime = this.localAudioContext.currentTime - this.localPausedAt
    this.localPausedAt = 0

    this.localAudioSource.onended = () => {
      if (!this.localPausedAt) {
        this.handleTrackEnd()
      }
    }
  }

  /**
   * Pause playback
   */
  async pause() {
    switch (this.provider.value) {
      case PROVIDERS.LOCAL:
        this.pauseLocal()
        break
      case PROVIDERS.SPOTIFY:
        await spotify.pause()
        break
      case PROVIDERS.YOUTUBE:
        await youtube.pause()
        break
    }

    this.isPlaying.value = false
    
    if (this.isHost.value) {
      this.broadcastPlaybackState()
    }
  }

  /**
   * Pause local playback
   */
  pauseLocal() {
    if (!this.localAudioSource || !this.localAudioContext) return

    this.localPausedAt = this.localAudioContext.currentTime - this.localStartTime
    this.localAudioSource.stop()
    this.localAudioSource = null
  }

  /**
   * Toggle play/pause
   */
  async togglePlay() {
    if (this.isPlaying.value) {
      await this.pause()
    } else {
      await this.resume()
    }
  }

  /**
   * Seek to position (ms)
   */
  async seek(positionMs) {
    switch (this.provider.value) {
      case PROVIDERS.LOCAL:
        await this.seekLocal(positionMs)
        break
      case PROVIDERS.SPOTIFY:
        await spotify.seek(positionMs)
        break
      case PROVIDERS.YOUTUBE:
        await youtube.seek(positionMs)
        break
    }

    this.position.value = positionMs
    
    if (this.isHost.value) {
      syncService.sendSeek(positionMs)
    }
  }

  /**
   * Seek local playback
   */
  async seekLocal(positionMs) {
    if (!this.localAudioBuffer) return

    const wasPlaying = this.isPlaying.value
    
    // Stop current playback
    if (this.localAudioSource) {
      this.localPausedAt = positionMs / 1000
      this.localAudioSource.stop()
      this.localAudioSource = null
    }

    // Resume from new position if was playing
    if (wasPlaying) {
      await this.resumeLocal()
    } else {
      this.localPausedAt = positionMs / 1000
    }
  }

  /**
   * Set volume (0-100)
   */
  async setVolume(volume) {
    this.volume.value = volume
    
    switch (this.provider.value) {
      case PROVIDERS.LOCAL:
        // Local volume control would need gain node
        break
      case PROVIDERS.SPOTIFY:
        await spotify.setVolume(volume / 100)
        break
      case PROVIDERS.YOUTUBE:
        await youtube.setVolume(volume)
        break
    }
  }

  /**
   * Stop playback
   */
  async stop() {
    this.stopLocalAudio()
    this.isPlaying.value = false
    this.position.value = 0
    this.currentTrack.value = null
    this.stopPositionTracking()
    this.stopDriftCorrection()
    
    if (this.isHost.value) {
      this.broadcastPlaybackState()
    }
  }

  /**
   * Stop local audio
   */
  stopLocalAudio() {
    if (this.localAudioSource) {
      try {
        this.localAudioSource.stop()
      } catch (e) {
        // Ignore already stopped
      }
      this.localAudioSource = null
    }
    this.localPausedAt = 0
  }

  // ================================================================
  // POSITION TRACKING
  // ================================================================

  /**
   * Start position tracking
   */
  startPositionTracking() {
    this.stopPositionTracking()
    
    this.positionInterval = setInterval(() => {
      this.updatePosition()
    }, 100)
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
   * Update current position
   */
  updatePosition() {
    let pos = 0
    
    switch (this.provider.value) {
      case PROVIDERS.LOCAL:
        if (this.localAudioContext && this.localStartTime && !this.localPausedAt) {
          pos = (this.localAudioContext.currentTime - this.localStartTime) * 1000
        } else if (this.localPausedAt) {
          pos = this.localPausedAt * 1000
        }
        break
      case PROVIDERS.SPOTIFY:
        pos = spotify.getPosition()
        break
      case PROVIDERS.YOUTUBE:
        pos = youtube.getPosition()
        break
    }

    this.position.value = Math.max(0, pos)
  }

  /**
   * Get current position (ms)
   */
  getPosition() {
    return this.position.value
  }

  // ================================================================
  // SYNC & DRIFT CORRECTION
  // ================================================================

  /**
   * Handle playback state from host (for listeners)
   */
  async handleRemotePlaybackState(state, serverTime) {
    console.log('[Playback] Received remote state:', state)

    // Check if we need to authenticate with the provider
    if (state.provider === PROVIDERS.SPOTIFY && !oauth.isAuthenticated('spotify')) {
      console.warn('[Playback] Not authenticated with Spotify - cannot play')
      // Emit event for UI to show login prompt
      return
    }

    // Calculate expected current position based on timestamp and playback state
    const timeSinceUpdate = syncService.getServerTime() - state.timestamp
    const expectedPosition = state.isPlaying 
      ? state.position + timeSinceUpdate
      : state.position

    this.expectedPosition = expectedPosition
    this.lastSyncTimestamp = serverTime

    // Check if track changed
    const trackChanged = !this.currentTrack.value || 
                         this.currentTrack.value.id !== state.trackId

    if (trackChanged) {
      // Load and play new track
      await this.play({
        provider: state.provider,
        trackId: state.trackId,
        name: state.trackName,
        artist: state.trackArtist,
        duration: state.trackDuration,
        position: expectedPosition
      })
    } else {
      // Same track - sync state
      if (state.isPlaying && !this.isPlaying.value) {
        await this.resume()
      } else if (!state.isPlaying && this.isPlaying.value) {
        await this.pause()
      }

      // Check for drift
      const drift = this.position.value - expectedPosition
      if (Math.abs(drift) > this.majorDriftMs) {
        console.log(`[Playback] Major drift detected: ${drift}ms - seeking`)
        await this.seek(expectedPosition)
      }
    }

    // Start drift correction if playing
    if (state.isPlaying) {
      this.startDriftCorrection()
    } else {
      this.stopDriftCorrection()
    }
  }

  /**
   * Handle seek command from host
   */
  async handleRemoteSeek(position, serverTime) {
    console.log(`[Playback] Remote seek to ${position}ms`)
    
    const timeSinceCommand = syncService.getServerTime() - serverTime
    const adjustedPosition = position + (this.isPlaying.value ? timeSinceCommand : 0)
    
    await this.seek(adjustedPosition)
    this.expectedPosition = adjustedPosition
  }

  /**
   * Start drift correction interval
   */
  startDriftCorrection() {
    this.stopDriftCorrection()
    
    this.driftCheckInterval = setInterval(() => {
      this.checkAndCorrectDrift()
    }, 1000)
  }

  /**
   * Stop drift correction
   */
  stopDriftCorrection() {
    if (this.driftCheckInterval) {
      clearInterval(this.driftCheckInterval)
      this.driftCheckInterval = null
    }
  }

  /**
   * Check for playback drift and correct if needed
   */
  async checkAndCorrectDrift() {
    if (!this.isPlaying.value || this.isHost.value) return

    // Calculate expected position
    const now = syncService.getServerTime()
    const elapsed = now - this.lastSyncTimestamp
    const expectedPosition = this.expectedPosition + elapsed

    // Get actual position
    const actualPosition = this.position.value
    const drift = actualPosition - expectedPosition

    if (Math.abs(drift) > this.maxDriftMs) {
      console.log(`[Playback] Drift correction: ${drift.toFixed(0)}ms`)
      
      if (Math.abs(drift) > this.majorDriftMs) {
        // Major drift - immediate seek
        await this.seek(expectedPosition)
      } else {
        // Minor drift - gradual correction via seek
        await this.seek(expectedPosition)
      }
    }
  }

  // ================================================================
  // HOST BROADCASTING
  // ================================================================

  /**
   * Broadcast current playback state to listeners
   */
  broadcastPlaybackState() {
    if (!this.isHost.value || !this.currentTrack.value) return

    syncService.updatePlaybackState({
      provider: this.provider.value,
      trackId: this.currentTrack.value.id,
      trackName: this.currentTrack.value.name,
      trackArtist: this.currentTrack.value.artist,
      trackDuration: this.duration.value,
      position: this.position.value,
      isPlaying: this.isPlaying.value
    })
  }

  // ================================================================
  // PROVIDER STATE UPDATES
  // ================================================================

  updateFromSpotifyState(state) {
    this.isPlaying.value = state.isPlaying
    this.position.value = state.position
    if (state.currentTrack) {
      this.duration.value = state.duration
    }
  }

  updateFromYouTubeState(state) {
    this.isPlaying.value = state.isPlaying
    this.position.value = state.position
    this.duration.value = state.duration
  }

  // ================================================================
  // TRACK END HANDLING
  // ================================================================

  handleTrackEnd() {
    console.log('[Playback] Track ended')
    this.isPlaying.value = false
    this.position.value = this.duration.value
    this.stopPositionTracking()
    
    // Emit event for UI/queue handling
    if (this._onTrackEndCallback) {
      this._onTrackEndCallback()
    }
  }

  onTrackEnd(callback) {
    this._onTrackEndCallback = callback
  }

  // ================================================================
  // CLEANUP
  // ================================================================

  dispose() {
    this.stopPositionTracking()
    this.stopDriftCorrection()
    this.stopLocalAudio()
    
    if (this.localAudioContext) {
      this.localAudioContext.close()
      this.localAudioContext = null
    }
  }
}

// Singleton instance
export const playbackService = new PlaybackService()

// Export providers enum
export { PROVIDERS }
