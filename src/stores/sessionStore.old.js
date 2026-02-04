import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { P2PConnection } from '@/engine/P2PConnection'
import { ClockSync } from '@/engine/ClockSync'
import { AudioEngine } from '@/engine/AudioEngine'
import { mediaLibrary } from '@/engine/MediaLibrary'

export const useSessionStore = defineStore('session', () => {
  // Core engines - P2P instead of WebSocket
  const p2p = new P2PConnection()
  const clockSync = new ClockSync(p2p)
  const audioEngine = ref(null)

  // Session state
  const mode = ref(null) // 'host' | 'client'
  const sessionCode = ref(null) // Simple code for joining
  const isConnected = ref(false)
  const connectionState = ref('disconnected') // 'disconnected' | 'connecting' | 'connected'
  const devices = ref([]) // Connected devices
  const connectedDevices = computed(() => devices.value) // Alias for compatibility

  // Playback state
  const currentTrack = ref(null)
  const isPlaying = ref(false)
  const playbackPosition = ref(0)
  const playbackProgress = ref(0)
  const trackDuration = computed(() => currentTrack.value?.duration || 0)

  // Queue state
  const queue = ref([]) // Array of tracks: { id, name, duration, audioBase64 }
  const currentQueueIndex = ref(-1)

  // Shuffle state
  const shuffleMode = ref(true) // Shuffle enabled by default
  const shuffleHistory = ref([]) // Track IDs that have been played

  // Repeat mode: 'off' | 'all' | 'one'
  const repeatMode = ref('off')

  // Music Library state
  const library = ref([]) // All tracks from device
  const libraryLoaded = ref(false)

  // User Music Features (favorites, playlists, recently played)
  const favorites = ref([])
  const playlists = ref([])
  const recentlyPlayed = ref([])

  // Client state
  const isBuffering = ref(false)
  const isReady = ref(false)

  // Audio data for distribution
  const audioDataBase64 = ref(null)

  // Sync state
  const syncStatus = ref('unknown') // 'perfect' | 'good' | 'poor' | 'error'
  const syncQuality = ref(0)

  // Computed
  const isHost = computed(() => mode.value === 'host')
  const isClient = computed(() => mode.value === 'client')
  const deviceCount = computed(() => devices.value.length)
  const allDevicesReady = computed(() => {
    if (devices.value.length === 0) return true
    return devices.value.every(d => d.state === 'ready')
  })

  /**
   * Initialize as host
   */
  async function initializeAsHost() {
    try {
      mode.value = 'host'
      
      // Initialize audio engine
      audioEngine.value = new AudioEngine(clockSync)
      await audioEngine.value.initialize()
      
      // Setup track end handler for auto-play
      audioEngine.value.setOnTrackEnd(() => {
        handleTrackEnd()
      })

      // Initialize P2P as host
      sessionCode.value = await p2p.initializeAsHost()
      isConnected.value = true

      // Setup event handlers for host
      setupHostEventHandlers()

      console.log('[Session] Initialized as HOST, code:', sessionCode.value)
    } catch (error) {
      console.error('[Session] Failed to initialize as host:', error)
      throw error
    }
  }

  /**
   * Setup host event handlers
   */
  function setupHostEventHandlers() {
    // When client connects
    p2p.onEvent('peer_connected', ({ peerId, clientCount }) => {
      console.log('[Session] Client connected:', peerId, 'Total clients:', clientCount)
      
      // Add to devices list
      const exists = devices.value.find(d => d.id === peerId)
      if (!exists) {
        devices.value.push({
          id: peerId,
          name: `Device ${devices.value.length + 1}`,
          state: 'connected',
          clockOffset: 0,
          latency: 0
        })
      }

      // Send current track info if available
      if (currentTrack.value && audioDataBase64.value) {
        setTimeout(() => {
          console.log('[Session] Sending track to new client...')
          
          // Mark device as buffering since we're sending audio
          const device = devices.value.find(d => d.id === peerId)
          if (device) {
            device.state = 'buffering'
          }
          
          p2p.broadcast({
            type: 'audio_metadata',
            track: currentTrack.value
          })
          
          // Send audio data
          p2p.broadcast({
            type: 'audio_data',
            audioBase64: audioDataBase64.value
          })
        }, 500)
      }
    })
    
    // When client disconnects
    p2p.onEvent('peer_disconnected', ({ peerId }) => {
      console.log('[Session] Client disconnected:', peerId)
      const index = devices.value.findIndex(d => d.id === peerId)
      if (index !== -1) {
        devices.value.splice(index, 1)
      }
    })

    // When client is ready
    p2p.onEvent('peer_ready', ({ peerId }) => {
      console.log('[Session] Client ready:', peerId)
      
      const device = devices.value.find(d => d.id === peerId)
      if (device) {
        device.state = 'ready'
      }
    })

    // Handle client ready message
    p2p.on('client_ready', (message) => {
      const peerId = message.peerId || message.clientId
      console.log('[Session] Client ready via message:', peerId)
      console.log('[Session] Current devices:', devices.value.map(d => ({ id: d.id, state: d.state })))
      
      // Find device by exact peerId match
      let device = devices.value.find(d => d.id === peerId)
      
      // If no exact match, try partial match or find device by state
      if (!device) {
        // First try to find a buffering device (most likely the one that just received audio)
        device = devices.value.find(d => d.state === 'buffering')
        
        // If no buffering device, try connected device
        if (!device) {
          device = devices.value.find(d => d.state === 'connected')
        }
        
        // Last resort: find any device that's not ready yet
        if (!device) {
          device = devices.value.find(d => d.state !== 'ready')
        }
      }
      
      if (device) {
        device.state = 'ready'
        console.log('[Session] Device marked ready:', device.id, device.name, '-> state: ready')
      } else {
        console.warn('[Session] No device found to mark as ready. Devices:', devices.value)
      }
    })
  }

  /**
   * Initialize as client
   */
  async function initializeAsClient(code) {
    try {
      mode.value = 'client'
      sessionCode.value = code.toUpperCase()
      
      // Initialize audio engine
      audioEngine.value = new AudioEngine(clockSync)
      await audioEngine.value.initialize()

      // Setup message handlers BEFORE connecting (critical for sync)
      setupClientMessageHandlers()

      // Connect to host via P2P
      await p2p.initializeAsClient(sessionCode.value)
      isConnected.value = true

      // Start clock synchronization
      clockSync.startSync()

      console.log('[Session] Initialized as CLIENT, joined session:', sessionCode.value)
    } catch (error) {
      console.error('[Session] Failed to initialize as client:', error)
      throw error
    }
  }

  /**
   * Setup client message handlers
   */
  function setupClientMessageHandlers() {
    p2p.on('audio_metadata', async (message) => {
      console.log('[Session] Received audio metadata:', message.track)
      currentTrack.value = message.track
      isBuffering.value = true
    })

    p2p.on('audio_data', async (message) => {
      console.log('[Session] Received audio data, size:', message.audioBase64?.length || 0)
      
      try {
        // Ensure AudioContext is initialized and running
        if (!audioEngine.value.audioContext) {
          await audioEngine.value.initialize()
        }
        
        // CRITICAL: Resume AudioContext if suspended (mobile requirement)
        if (audioEngine.value.audioContext.state === 'suspended') {
          console.log('[Session] Resuming AudioContext before loading audio...')
          await audioEngine.value.audioContext.resume()
        }
        
        // Convert base64 back to ArrayBuffer
        const binaryString = atob(message.audioBase64)
        const bytes = new Uint8Array(binaryString.length)
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i)
        }
        const arrayBuffer = bytes.buffer

        console.log('[Session] Decoding audio buffer, size:', arrayBuffer.byteLength)
        await audioEngine.value.loadAudioBuffer(arrayBuffer, currentTrack.value)
        
        isBuffering.value = false
        isReady.value = true

        // Notify host that we're ready
        const clientPeerId = p2p.getPeerId()
        console.log('[Session] Audio loaded successfully, sending client_ready with peerId:', clientPeerId)
        
        p2p.sendMessage({
          type: 'client_ready',
          peerId: clientPeerId
        })
        
        console.log('[Session] Client ready message sent. Buffer duration:', 
                    audioEngine.value.audioBuffer?.duration || 'unknown')
      } catch (error) {
        console.error('[Session] Failed to load audio:', error)
        isBuffering.value = false
      }
    })

    // Handle immediate playback start
    p2p.on('playback_start', async (message) => {
      console.log('[Session] Received playback_start, position:', message.position)
      
      // CRITICAL: Ensure AudioContext is running on mobile
      if (audioEngine.value && audioEngine.value.audioContext) {
        if (audioEngine.value.audioContext.state === 'suspended') {
          console.log('[Session] Resuming suspended AudioContext...')
          try {
            await audioEngine.value.audioContext.resume()
            console.log('[Session] AudioContext resumed successfully')
          } catch (e) {
            console.error('[Session] Failed to resume AudioContext:', e)
          }
        }
      }
      
      // Check if audio buffer is loaded
      if (!audioEngine.value || !audioEngine.value.audioBuffer) {
        console.error('[Session] No audio buffer loaded on client!')
        return
      }
      
      // Set position and play immediately
      audioEngine.value.pausedAt = message.position || 0
      audioEngine.value.playNow()
      isPlaying.value = true
      
      console.log('[Session] Client playback started immediately')
      
      // Start position tracking
      startPositionTracking()
    })

    // Also keep old handler for backwards compatibility
    p2p.on('playback_schedule', async (message) => {
      console.log('[Session] Received playback_schedule (legacy)')
      // Forward to new handler
      const startMsg = { type: 'playback_start', position: 0 }
      // Trigger the handler directly
      if (audioEngine.value && audioEngine.value.audioBuffer) {
        if (audioEngine.value.audioContext?.state === 'suspended') {
          await audioEngine.value.audioContext.resume()
        }
        audioEngine.value.pausedAt = 0
        audioEngine.value.playNow()
        isPlaying.value = true
        startPositionTracking()
      }
    })

    p2p.on('playback_pause', (message) => {
      console.log('[Session] Received pause command')
      // Immediately stop all audio
      if (audioEngine.value) {
        audioEngine.value.forceStop()
        if (message && typeof message.position === 'number') {
          audioEngine.value.pausedAt = message.position
        }
      }
      isPlaying.value = false
      stopPositionTracking()
      console.log('[Session] Client paused at:', audioEngine.value?.pausedAt)
    })

    p2p.on('playback_stop', () => {
      console.log('[Session] Received stop command')
      audioEngine.value.stop()
      isPlaying.value = false
      stopPositionTracking()
    })

    p2p.on('clock_sync_response', (message) => {
      clockSync.handleSyncResponse(message)
      updateSyncStatus()
    })

    // Handle queue updates from host
    p2p.on('queue_update', (message) => {
      console.log('[Session] Received queue update, length:', message.queue?.length)
      // Clients only need the basic info (no audio data)
      queue.value = message.queue || []
      currentQueueIndex.value = message.currentIndex ?? -1
    })
  }

  /**
   * Load audio file (host only) - plays immediately, also adds to queue
   */
  async function loadAudioFile(file) {
    if (!isHost.value) return

    try {
      const track = await audioEngine.value.loadAudioFile(file)
      currentTrack.value = track

      // Convert to base64 for distribution
      const arrayBuffer = await file.arrayBuffer()
      const bytes = new Uint8Array(arrayBuffer)
      let binary = ''
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i])
      }
      audioDataBase64.value = btoa(binary)
      
      // Add to queue and set as current
      const queueTrack = {
        id: Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        name: track.name,
        duration: track.duration,
        audioBase64: audioDataBase64.value
      }
      queue.value.push(queueTrack)
      currentQueueIndex.value = queue.value.length - 1
      
      // Mark all connected devices as buffering
      devices.value.forEach(device => {
        device.state = 'buffering'
      })

      // Broadcast metadata to all clients
      p2p.broadcast({
        type: 'audio_metadata',
        track: track
      })

      // Broadcast audio data
      p2p.broadcast({
        type: 'audio_data',
        audioBase64: audioDataBase64.value
      })

      // Broadcast queue update
      p2p.broadcast({
        type: 'queue_update',
        queue: queue.value.map(t => ({ id: t.id, name: t.name, duration: t.duration })),
        currentIndex: currentQueueIndex.value
      })

      console.log('[Session] Audio loaded and distributed, queue length:', queue.value.length)
    } catch (error) {
      console.error('[Session] Failed to load audio file:', error)
      throw error
    }
  }

  /**
   * Start playback (host only)
   */
  function startPlayback() {
    if (!isHost.value) return

    // Use simple immediate playback - no complex scheduling
    const startCommand = {
      type: 'playback_start',
      position: audioEngine.value.pausedAt || 0,
      trackDuration: currentTrack.value?.duration || 0
    }

    // Broadcast start command to all clients
    p2p.broadcast(startCommand)

    // Start immediately on host
    audioEngine.value.playNow()
    isPlaying.value = true

    // Start position tracking
    startPositionTracking()

    console.log('[Session] Playback started immediately')
  }

  /**
   * Pause playback (host only)
   */
  function pausePlayback() {
    if (!isHost.value) return

    // Get current position before pausing
    const currentPos = audioEngine.value.getCurrentPosition()
    
    // Stop playback on host first
    audioEngine.value.forceStop()
    audioEngine.value.pausedAt = currentPos
    
    // Broadcast pause with position so clients sync
    p2p.broadcast({ 
      type: 'playback_pause',
      position: currentPos
    })
    
    isPlaying.value = false
    stopPositionTracking()

    console.log('[Session] Playback paused at:', currentPos)
  }

  /**
   * Stop playback (host only)
   */
  function stopPlayback() {
    if (!isHost.value) return

    p2p.broadcast({ type: 'playback_stop' })
    audioEngine.value.stop()
    isPlaying.value = false
    stopPositionTracking()

    console.log('[Session] Playback stopped')
  }

  /**
   * Add track to queue (host only)
   */
  async function addToQueue(file) {
    if (!isHost.value) return

    try {
      // Create a temporary audio context to get duration
      const arrayBuffer = await file.arrayBuffer()
      const tempContext = new (window.AudioContext || window.webkitAudioContext)()
      const audioBuffer = await tempContext.decodeAudioData(arrayBuffer.slice(0))
      
      // Convert to base64 for distribution
      const bytes = new Uint8Array(arrayBuffer)
      let binary = ''
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i])
      }
      const base64Data = btoa(binary)
      
      const track = {
        id: Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        name: file.name,
        duration: audioBuffer.duration,
        audioBase64: base64Data
      }
      
      queue.value.push(track)
      tempContext.close()
      
      console.log('[Session] Track added to queue:', track.name, 'Queue length:', queue.value.length)
      
      // Broadcast queue update to clients
      p2p.broadcast({
        type: 'queue_update',
        queue: queue.value.map(t => ({ id: t.id, name: t.name, duration: t.duration })),
        currentIndex: currentQueueIndex.value
      })
      
      return track
    } catch (error) {
      console.error('[Session] Failed to add track to queue:', error)
      throw error
    }
  }

  /**
   * Play track from queue by index (host only)
   */
  async function playFromQueue(index) {
    if (!isHost.value) return
    if (index < 0 || index >= queue.value.length) return

    const track = queue.value[index]
    if (!track) return

    try {
      // Stop current playback
      if (isPlaying.value) {
        audioEngine.value.forceStop()
        isPlaying.value = false
        stopPositionTracking()
      }

      // Convert base64 back to ArrayBuffer and load
      const binaryString = atob(track.audioBase64)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }
      const arrayBuffer = bytes.buffer

      await audioEngine.value.loadAudioBuffer(arrayBuffer, { name: track.name, duration: track.duration })
      
      currentTrack.value = { name: track.name, duration: track.duration }
      currentQueueIndex.value = index
      audioDataBase64.value = track.audioBase64
      
      // Mark all devices as buffering
      devices.value.forEach(device => {
        device.state = 'buffering'
      })

      // Broadcast to clients
      p2p.broadcast({
        type: 'audio_metadata',
        track: currentTrack.value
      })

      p2p.broadcast({
        type: 'audio_data',
        audioBase64: track.audioBase64
      })

      p2p.broadcast({
        type: 'queue_update',
        queue: queue.value.map(t => ({ id: t.id, name: t.name, duration: t.duration })),
        currentIndex: currentQueueIndex.value
      })

      console.log('[Session] Playing from queue:', track.name, 'Index:', index)
    } catch (error) {
      console.error('[Session] Failed to play from queue:', error)
      throw error
    }
  }

  /**
   * Handle track end - auto-play next track
   */
  async function handleTrackEnd() {
    console.log('[Session] Track ended, checking for next track...')
    
    isPlaying.value = false
    stopPositionTracking()
    
    // Broadcast to clients that playback stopped
    p2p.broadcast({
      type: 'playback_stop'
    })
    
    // Auto-play next track
    await playNext()
  }

  /**
   * Play next track in queue (host only)
   * If shuffle is enabled and queue is empty, plays random from library
   */
  async function playNext() {
    if (!isHost.value) return
    
    // First check if there are more tracks in queue
    const nextIndex = currentQueueIndex.value + 1
    if (nextIndex < queue.value.length) {
      await playFromQueue(nextIndex)
      setTimeout(() => startPlayback(), 500)
      return
    }
    
    // Queue is exhausted - if shuffle mode, play random from library
    if (shuffleMode.value && library.value.length > 0) {
      await playRandomFromLibrary()
      return
    }
    
    console.log('[Session] End of queue, shuffle off or no library')
  }

  /**
   * Play a random track from the library (shuffle mode)
   */
  async function playRandomFromLibrary() {
    if (!isHost.value) return
    if (library.value.length === 0) {
      console.log('[Session] Library is empty')
      return
    }

    // Get random track, avoiding recently played if possible
    const availableTracks = library.value.filter(t => !shuffleHistory.value.includes(t.id))
    let track
    
    if (availableTracks.length > 0) {
      track = availableTracks[Math.floor(Math.random() * availableTracks.length)]
    } else {
      // All tracks played, reset history and pick random
      shuffleHistory.value = []
      track = library.value[Math.floor(Math.random() * library.value.length)]
    }

    // Add to history
    shuffleHistory.value.push(track.id)
    if (shuffleHistory.value.length > Math.min(50, library.value.length * 0.5)) {
      shuffleHistory.value.shift() // Remove oldest
    }

    // Load and play the track
    await playTrackFromLibrary(track)
  }

  /**
   * Play a specific track from the library
   */
  async function playTrackFromLibrary(track) {
    if (!isHost.value && mode.value !== null) return

    // If not in a session, initialize audio engine for standalone playback
    if (!audioEngine.value) {
      audioEngine.value = new AudioEngine(clockSync)
      await audioEngine.value.initialize()
      audioEngine.value.setOnTrackEnd(() => handleTrackEnd())
    }

    try {
      // Stop current playback
      if (isPlaying.value) {
        audioEngine.value.forceStop()
        isPlaying.value = false
        stopPositionTracking()
      }

      // Get audio data from native
      const audioBase64 = await mediaLibrary.getTrackData(track.path)
      
      // Convert base64 to ArrayBuffer
      const binaryString = atob(audioBase64)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }
      const arrayBuffer = bytes.buffer

      await audioEngine.value.loadAudioBuffer(arrayBuffer, { name: track.name, duration: track.duration })
      
      currentTrack.value = { 
        id: track.id,
        name: track.name, 
        artist: track.artist,
        album: track.album,
        duration: track.duration,
        path: track.path
      }
      audioDataBase64.value = audioBase64

      // Add to recently played
      addToRecentlyPlayed(track)
      
      // If in a sync session, mark all devices as buffering and broadcast
      if (isHost.value && devices.value.length > 0) {
        devices.value.forEach(device => {
          device.state = 'buffering'
        })

        // Broadcast to clients
        p2p.broadcast({
          type: 'audio_metadata',
          track: currentTrack.value
        })

        p2p.broadcast({
          type: 'audio_data',
          audioBase64: audioBase64
        })

        // Auto-start playback after clients receive
        setTimeout(() => startPlayback(), 500)
      } else {
        // Standalone playback - start immediately
        audioEngine.value.playNow()
        isPlaying.value = true
        startPositionTracking()
      }

      console.log('[Session] Playing from library:', track.name)
    } catch (error) {
      console.error('[Session] Failed to play from library:', error)
      throw error
    }
  }

  /**
   * Add track from library to queue
   */
  async function addLibraryTrackToQueue(track) {
    if (!isHost.value) return

    try {
      const audioBase64 = await mediaLibrary.getTrackData(track.path)
      
      const queueTrack = {
        id: track.id + '_' + Date.now(),
        name: track.name,
        artist: track.artist,
        duration: track.duration,
        audioBase64: audioBase64
      }
      
      queue.value.push(queueTrack)
      
      // Broadcast queue update
      p2p.broadcast({
        type: 'queue_update',
        queue: queue.value.map(t => ({ id: t.id, name: t.name, duration: t.duration })),
        currentIndex: currentQueueIndex.value
      })
      
      console.log('[Session] Added to queue from library:', track.name)
      return queueTrack
    } catch (error) {
      console.error('[Session] Failed to add library track to queue:', error)
      throw error
    }
  }

  /**
   * Toggle shuffle mode
   */
  function toggleShuffle() {
    shuffleMode.value = !shuffleMode.value
    console.log('[Session] Shuffle mode:', shuffleMode.value ? 'ON' : 'OFF')
  }

  /**
   * Load music library from device
   */
  async function loadMusicLibrary() {
    try {
      console.log('[Session] Loading music library...')
      const tracks = await mediaLibrary.loadLibrary()
      library.value = tracks
      libraryLoaded.value = true
      console.log('[Session] Library loaded:', tracks.length, 'tracks')
      return tracks
    } catch (error) {
      console.error('[Session] Failed to load library:', error)
      libraryLoaded.value = true // Mark as loaded even on error
      return []
    }
  }

  /**
   * Search library
   */
  function searchLibrary(query) {
    return mediaLibrary.searchTracks(query)
  }

  /**
   * Play previous track in queue (host only)
   */
  async function playPrevious() {
    if (!isHost.value) return
    
    // If more than 3 seconds in, restart current track
    if (playbackPosition.value > 3) {
      audioEngine.value.pausedAt = 0
      if (isPlaying.value) {
        audioEngine.value.forceStop()
        audioEngine.value.playNow()
        p2p.broadcast({
          type: 'playback_start',
          position: 0
        })
      }
      return
    }
    
    const prevIndex = currentQueueIndex.value - 1
    if (prevIndex >= 0) {
      await playFromQueue(prevIndex)
      // Auto-start playback
      setTimeout(() => startPlayback(), 500)
    } else {
      // Restart current track
      audioEngine.value.pausedAt = 0
      if (isPlaying.value) {
        audioEngine.value.forceStop()
        audioEngine.value.playNow()
        p2p.broadcast({
          type: 'playback_start',
          position: 0
        })
      }
    }
  }

  /**
   * Remove track from queue (host only)
   */
  function removeFromQueue(index) {
    if (!isHost.value) return
    if (index < 0 || index >= queue.value.length) return
    
    queue.value.splice(index, 1)
    
    // Adjust current index if needed
    if (index < currentQueueIndex.value) {
      currentQueueIndex.value--
    } else if (index === currentQueueIndex.value) {
      // Current track was removed
      currentQueueIndex.value = Math.min(currentQueueIndex.value, queue.value.length - 1)
    }
    
    // Broadcast queue update
    p2p.broadcast({
      type: 'queue_update',
      queue: queue.value.map(t => ({ id: t.id, name: t.name, duration: t.duration })),
      currentIndex: currentQueueIndex.value
    })
    
    console.log('[Session] Track removed from queue, new length:', queue.value.length)
  }

  /**
   * Clear queue (host only)
   */
  function clearQueue() {
    if (!isHost.value) return
    
    queue.value = []
    currentQueueIndex.value = -1
    
    p2p.broadcast({
      type: 'queue_update',
      queue: [],
      currentIndex: -1
    })
    
    console.log('[Session] Queue cleared')
  }

  /**
   * Track playback position
   */
  let positionInterval = null
  function startPositionTracking() {
    stopPositionTracking()
    
    positionInterval = setInterval(() => {
      if (audioEngine.value) {
        playbackPosition.value = audioEngine.value.getCurrentPosition()
        playbackProgress.value = audioEngine.value.getProgress()
      }
    }, 100)
  }

  function stopPositionTracking() {
    if (positionInterval) {
      clearInterval(positionInterval)
      positionInterval = null
    }
  }

  /**
   * Update sync status
   */
  function updateSyncStatus() {
    const quality = clockSync.getSyncQuality()
    syncStatus.value = quality.status
    syncQuality.value = quality.quality
  }

  /**
   * Leave session
   */
  function leaveSession() {
    stopPlayback()
    stopPositionTracking()
    
    if (audioEngine.value) {
      audioEngine.value.cleanup()
      audioEngine.value = null
    }

    clockSync.reset()
    p2p.cleanup()

    mode.value = null
    sessionCode.value = null
    isConnected.value = false
    devices.value = []
    currentTrack.value = null
    isPlaying.value = false
    isReady.value = false
    audioDataBase64.value = null

    console.log('[Session] Left session')
  }

  /**
   * Start peer discovery (for native Wi-Fi Direct)
   */
  async function startPeerDiscovery() {
    await p2p.initializeAsClient('')
    // Discovery starts automatically in initializeAsClient for native
  }

  /**
   * Connect to a discovered peer (for native Wi-Fi Direct)
   */
  async function connectToPeer(deviceAddress) {
    mode.value = 'client'
    
    // Initialize audio engine
    audioEngine.value = new AudioEngine(clockSync)
    await audioEngine.value.initialize()

    // Setup message handlers BEFORE connecting
    setupClientMessageHandlers()

    // Connect to the peer
    await p2p.connectToPeer(deviceAddress)
    isConnected.value = true

    // Start clock synchronization
    clockSync.startSync()

    console.log('[Session] Connected to peer:', deviceAddress)
  }

  /**
   * Initialize/unlock audio engine (for mobile AudioContext unlock)
   * MUST be called from a user interaction (button click)
   */
  async function initializeAudioEngine() {
    console.log('[Session] Initializing audio engine from user interaction...')
    
    if (!audioEngine.value) {
      audioEngine.value = new AudioEngine(clockSync)
    }
    
    await audioEngine.value.initialize()
    
    // Ensure it's running
    if (audioEngine.value.audioContext && audioEngine.value.audioContext.state === 'suspended') {
      console.log('[Session] Resuming suspended AudioContext...')
      await audioEngine.value.audioContext.resume()
    }
    
    console.log('[Session] Audio engine initialized, state:', audioEngine.value.audioContext?.state)
  }

  /**
   * Register callback for peer discovery
   */
  const peersDiscoveredCallbacks = []
  function onPeersDiscovered(callback) {
    peersDiscoveredCallbacks.push(callback)
    
    // Also listen to P2P events
    p2p.onEvent('peers_discovered', ({ peers }) => {
      callback(peers)
    })
  }

  // ============================================================
  // NEW: Music Player Features (Favorites, Playlists, Repeat, etc.)
  // ============================================================

  /**
   * Load user preferences from localStorage
   */
  function loadUserPreferences() {
    try {
      const savedFavorites = localStorage.getItem('favorites')
      if (savedFavorites) favorites.value = JSON.parse(savedFavorites)
      
      const savedPlaylists = localStorage.getItem('playlists')
      if (savedPlaylists) playlists.value = JSON.parse(savedPlaylists)
      
      const savedRecent = localStorage.getItem('recentlyPlayed')
      if (savedRecent) recentlyPlayed.value = JSON.parse(savedRecent)
      
      const savedRepeat = localStorage.getItem('repeatMode')
      if (savedRepeat) repeatMode.value = savedRepeat
    } catch (e) {
      console.error('[Session] Failed to load preferences:', e)
    }
  }

  /**
   * Save user preferences to localStorage
   */
  function saveUserPreferences() {
    try {
      localStorage.setItem('favorites', JSON.stringify(favorites.value))
      localStorage.setItem('playlists', JSON.stringify(playlists.value))
      localStorage.setItem('recentlyPlayed', JSON.stringify(recentlyPlayed.value))
      localStorage.setItem('repeatMode', repeatMode.value)
    } catch (e) {
      console.error('[Session] Failed to save preferences:', e)
    }
  }

  /**
   * Toggle favorite for a track
   */
  function toggleFavorite(track) {
    if (!track) return
    
    const idx = favorites.value.findIndex(f => f.id === track.id || f.path === track.path)
    if (idx !== -1) {
      favorites.value.splice(idx, 1)
    } else {
      favorites.value.unshift({
        id: track.id,
        name: track.name,
        artist: track.artist,
        album: track.album,
        duration: track.duration,
        path: track.path,
        addedAt: Date.now()
      })
    }
    saveUserPreferences()
  }

  /**
   * Check if track is a favorite
   */
  function isFavorite(track) {
    if (!track) return false
    return favorites.value.some(f => f.id === track.id || f.path === track.path)
  }

  /**
   * Add track to recently played
   */
  function addToRecentlyPlayed(track) {
    if (!track) return
    
    // Remove if already exists
    recentlyPlayed.value = recentlyPlayed.value.filter(t => t.id !== track.id && t.path !== track.path)
    
    // Add to front
    recentlyPlayed.value.unshift({
      id: track.id,
      name: track.name,
      artist: track.artist,
      album: track.album,
      duration: track.duration,
      path: track.path,
      playedAt: Date.now()
    })
    
    // Keep max 50
    if (recentlyPlayed.value.length > 50) {
      recentlyPlayed.value = recentlyPlayed.value.slice(0, 50)
    }
    
    saveUserPreferences()
  }

  /**
   * Set repeat mode
   */
  function setRepeatMode(mode) {
    repeatMode.value = mode
    saveUserPreferences()
  }

  /**
   * Toggle shuffle mode (alias for toggleShuffle)
   */
  function toggleShuffleMode() {
    shuffleMode.value = !shuffleMode.value
    console.log('[Session] Shuffle mode:', shuffleMode.value ? 'ON' : 'OFF')
  }

  /**
   * Create a new playlist
   */
  function createPlaylist(name, tracks = []) {
    const playlist = {
      id: Date.now().toString(),
      name,
      tracks: tracks.map(t => ({
        id: t.id,
        name: t.name,
        artist: t.artist,
        album: t.album,
        duration: t.duration,
        path: t.path
      })),
      createdAt: Date.now(),
      updatedAt: Date.now()
    }
    playlists.value.unshift(playlist)
    saveUserPreferences()
    return playlist
  }

  /**
   * Add track to playlist
   */
  function addToPlaylist(playlistId, track) {
    const playlist = playlists.value.find(p => p.id === playlistId)
    if (!playlist || !track) return false
    
    // Don't add duplicates
    if (playlist.tracks.some(t => t.id === track.id || t.path === track.path)) {
      return false
    }
    
    playlist.tracks.push({
      id: track.id,
      name: track.name,
      artist: track.artist,
      album: track.album,
      duration: track.duration,
      path: track.path
    })
    playlist.updatedAt = Date.now()
    saveUserPreferences()
    return true
  }

  /**
   * Remove track from playlist
   */
  function removeFromPlaylist(playlistId, trackId) {
    const playlist = playlists.value.find(p => p.id === playlistId)
    if (!playlist) return false
    
    playlist.tracks = playlist.tracks.filter(t => t.id !== trackId)
    playlist.updatedAt = Date.now()
    saveUserPreferences()
    return true
  }

  /**
   * Delete playlist
   */
  function deletePlaylist(playlistId) {
    playlists.value = playlists.value.filter(p => p.id !== playlistId)
    saveUserPreferences()
  }

  /**
   * Scan music library (calls loadMusicLibrary)
   */
  async function scanMusicLibrary() {
    return await loadMusicLibrary()
  }

  /**
   * Toggle playback (play/pause)
   */
  function togglePlayback() {
    if (isPlaying.value) {
      pausePlayback()
    } else {
      startPlayback()
    }
  }

  /**
   * Seek to position
   */
  function seekTo(position) {
    if (audioEngine.value) {
      const wasPlaying = isPlaying.value
      if (wasPlaying) {
        audioEngine.value.forceStop()
      }
      audioEngine.value.pausedAt = position
      if (wasPlaying) {
        audioEngine.value.playNow()
        if (isHost.value && devices.value.length > 0) {
          p2p.broadcast({
            type: 'playback_start',
            position: position
          })
        }
      }
    }
  }

  // Load preferences on store init
  loadUserPreferences()

  return {
    // State
    mode,
    sessionCode,
    isConnected,
    connectionState,
    devices,
    connectedDevices,
    currentTrack,
    isPlaying,
    playbackPosition,
    playbackProgress,
    trackDuration,
    isBuffering,
    isReady,
    syncStatus,
    syncQuality,

    // Computed
    isHost,
    isClient,
    deviceCount,
    allDevicesReady,

    // Actions
    initializeAsHost,
    initializeAsClient,
    initializeAudioEngine,
    loadAudioFile,
    startPlayback,
    pausePlayback,
    stopPlayback,
    leaveSession,
    startPeerDiscovery,
    connectToPeer,
    onPeersDiscovered,
    
    // Queue actions
    queue,
    currentQueueIndex,
    addToQueue,
    playFromQueue,
    playNext,
    playPrevious,
    removeFromQueue,
    clearQueue,
    
    // Library & Shuffle
    library,
    libraryLoaded,
    shuffleMode,
    loadMusicLibrary,
    scanMusicLibrary,
    searchLibrary,
    playTrackFromLibrary,
    addLibraryTrackToQueue,
    playRandomFromLibrary,
    toggleShuffle,
    toggleShuffleMode,

    // New Music Player Features
    favorites,
    playlists,
    recentlyPlayed,
    repeatMode,
    toggleFavorite,
    isFavorite,
    addToRecentlyPlayed,
    setRepeatMode,
    createPlaylist,
    addToPlaylist,
    removeFromPlaylist,
    deletePlaylist,
    togglePlayback,
    seekTo
  }
})
