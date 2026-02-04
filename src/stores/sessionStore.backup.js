/**
 * Session Store - Refactored to use Global Services
 * 
 * This store now acts as a bridge layer that:
 * - Delegates ALL playback to GlobalPlayerService (singleton)
 * - Delegates ALL sync coordination to SyncCoordinator
 * - Maintains backwards compatibility with existing components
 * 
 * Architecture:
 * - GlobalPlayerService: ONLY source of audio playback
 * - SyncCoordinator: Manages device sync WITHOUT playback authority
 * - sessionStore: Bridge for Vue components
 */

import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { globalPlayer } from '@/services/GlobalPlayerService'
import { syncCoordinator } from '@/services/SyncCoordinator'
import { mediaLibrary } from '@/engine/MediaLibrary'
import { toast } from '@/services/ToastService'
import { connectionManager } from '@/services/ConnectionManager'
import { backgroundAudio } from '@/services/BackgroundAudioService'
import { audioFocus } from '@/services/AudioFocusService'

export const useSessionStore = defineStore('session', () => {
  // ================================================================
  // SESSION STATE (local to store - sync coordination)
  // ================================================================
  const mode = ref(null) // 'host' | 'client'
  const sessionCode = ref(null)
  const isConnected = ref(false)
  const connectionState = ref('disconnected')
  const devices = ref([])

  // ================================================================
  // CLIENT STATE (local to store)
  // ================================================================
  const isBuffering = ref(false)
  const isReady = ref(false)

  // ================================================================
  // SYNC STATE
  // ================================================================
  const syncStatus = ref('unknown')
  const syncQuality = ref(0)

  // ================================================================
  // LIBRARY STATE (local to store)
  // ================================================================
  const library = ref([])
  const libraryLoaded = ref(false)

  // ================================================================
  // USER PREFERENCES (local to store)
  // ================================================================
  const favorites = ref([])
  const playlists = ref([])
  const recentlyPlayed = ref([])

  // ================================================================
  // USER PROFILE (local to store)
  // ================================================================
  const userProfile = ref({
    deviceName: 'My Device',
    displayName: ''
  })

  // ================================================================
  // COMPUTED - Bridge to GlobalPlayerService
  // ================================================================
  // These computed properties read from the global player to maintain
  // backwards compatibility with existing components
  const currentTrack = computed(() => globalPlayer.currentTrack.value)
  const isPlaying = computed(() => globalPlayer.isPlaying.value)
  const playbackPosition = computed(() => globalPlayer.playbackPosition.value)
  const playbackProgress = computed(() => globalPlayer.playbackProgress.value)
  const queue = computed(() => globalPlayer.queue.value)
  const currentQueueIndex = computed(() => globalPlayer.currentQueueIndex.value)
  const shuffleMode = computed(() => globalPlayer.shuffleMode.value)
  const repeatMode = computed(() => globalPlayer.repeatMode.value)
  const trackDuration = computed(() => globalPlayer.trackDuration.value)

  // Session computed
  const isHost = computed(() => mode.value === 'host')
  const isClient = computed(() => mode.value === 'client')
  const isSyncing = computed(() => isConnected.value && (isHost.value || isClient.value))
  const deviceCount = computed(() => devices.value.length)
  const deviceName = computed(() => userProfile.value.deviceName || 'My Device')
  const connectedDevices = computed(() => devices.value)
  const allDevicesReady = computed(() => {
    if (devices.value.length === 0) return true
    return devices.value.every(d => d.state === 'ready')
  })

  // ================================================================
  // POSITION TRACKING
  // ================================================================
  let positionInterval = null
  let mediaPositionUpdateCounter = 0
  
  function startPositionTracking() {
    stopPositionTracking()
    positionInterval = setInterval(() => {
      if (audioEngine.value) {
        playbackPosition.value = audioEngine.value.getCurrentPosition()
        playbackProgress.value = audioEngine.value.getProgress()
        
        // Update media session position less frequently (every ~1 second)
        mediaPositionUpdateCounter++
        if (mediaPositionUpdateCounter >= 10) {
          mediaPositionUpdateCounter = 0
          const duration = currentTrack.value?.duration || 0
          backgroundAudio.updatePosition(playbackPosition.value, duration)
        }
      }
    }, 100)
  }

  function stopPositionTracking() {
    if (positionInterval) {
      clearInterval(positionInterval)
      positionInterval = null
    }
  }

  // ================================================================
  // HOST INITIALIZATION
  // ================================================================
  async function initializeAsHost() {
    try {
      mode.value = 'host'
      connectionState.value = 'connecting'
      
      // Initialize audio engine
      audioEngine.value = new AudioEngine(clockSync)
      await audioEngine.value.initialize()
      
      // Setup track end handler
      audioEngine.value.setOnTrackEnd(() => handleTrackEnd())

      // Initialize P2P as host
      sessionCode.value = await p2p.initializeAsHost()
      isConnected.value = true
      connectionState.value = 'connected'

      // Setup host event handlers
      setupHostEventHandlers()
      
      // Notify connection manager
      connectionManager.onConnected({ mode: 'host', sessionCode: sessionCode.value })
      
      toast.success('Session created!', { icon: '📡' })
      console.log('[Session] Initialized as HOST, code:', sessionCode.value)
      return sessionCode.value
    } catch (error) {
      console.error('[Session] Failed to initialize as host:', error)
      connectionState.value = 'error'
      toast.error('Failed to create session. Please try again.')
      throw error
    }
  }

  function setupHostEventHandlers() {
    p2p.onEvent('peer_connected', ({ peerId, clientCount, deviceName }) => {
      console.log('[Session] Client connected:', peerId, 'Name:', deviceName)
      
      const exists = devices.value.find(d => d.id === peerId)
      if (!exists) {
        const name = deviceName || `Device ${devices.value.length + 1}`
        devices.value.push({
          id: peerId,
          name: name,
          state: 'connected',
          clockOffset: 0,
          latency: 0
        })
        
        toast.connection(`${name} joined`, { duration: 2500 })
      }

      // Send current track to new client
      if (currentTrack.value && audioDataBase64.value) {
        setTimeout(() => {
          const device = devices.value.find(d => d.id === peerId)
          if (device) device.state = 'buffering'
          
          p2p.broadcast({ type: 'audio_metadata', track: currentTrack.value })
          p2p.broadcast({ type: 'audio_data', audioBase64: audioDataBase64.value })
          
          // If we're already playing, also send current playback state after a delay
          // to give client time to load the audio
          if (isPlaying.value) {
            setTimeout(() => {
              const currentPosition = audioEngine.value?.getCurrentPosition() || 0
              console.log('[Session] Syncing new client to current playback position:', currentPosition)
              p2p.broadcast({
                type: 'playback_start',
                syncTime: clockSync.now() + 300, // Start in 300ms
                position: currentPosition
              })
            }, 1000) // Wait for client to load audio
          }
        }, 500)
      }
    })
    
    // Handle join_request from clients (for native WiFi Direct - to get device name)
    p2p.on('join_request', (message) => {
      const peerId = message.peerId || message.clientId
      const deviceName = message.deviceName
      console.log('[Session] Join request with device name:', peerId, deviceName, 'Current devices:', devices.value.map(d => ({ id: d.id, name: d.name, state: d.state })))
      
      // Update the device name if we already have this peer
      let device = devices.value.find(d => d.id === peerId)
      if (!device) {
        // Try to find by matching clientId from native side
        if (message.clientId) {
          device = devices.value.find(d => d.id === message.clientId)
        }
      }
      if (!device) {
        // Try to find the most recently added device with a generic name
        device = devices.value.find(d => d.name.startsWith('Device '))
      }
      
      if (device && deviceName) {
        console.log('[Session] Updating device name from', device.name, 'to', deviceName)
        const oldName = device.name
        device.name = deviceName
        // Also update the ID if different (for future message matching)
        if (peerId && device.id !== peerId) {
          console.log('[Session] Updating device ID from', device.id, 'to', peerId)
          device.id = peerId
        }
        if (oldName.startsWith('Device ')) {
          // Re-show toast with proper name
          toast.connection(`${deviceName} joined`, { duration: 2500, id: 'device-join' })
        }
      } else {
        console.log('[Session] Could not find device to update. Device:', device, 'Name:', deviceName)
      }
    })
    
    p2p.onEvent('peer_disconnected', ({ peerId }) => {
      console.log('[Session] Client disconnected:', peerId)
      const index = devices.value.findIndex(d => d.id === peerId)
      if (index !== -1) {
        const deviceName = devices.value[index].name || `Device ${index + 1}`
        devices.value.splice(index, 1)
        toast.warning(`${deviceName} disconnected`, { duration: 2500 })
      }
    })

    p2p.onEvent('peer_ready', ({ peerId }) => {
      console.log('[Session] Client ready:', peerId)
      const device = devices.value.find(d => d.id === peerId)
      if (device) device.state = 'ready'
    })

    p2p.on('client_ready', (message) => {
      const peerId = message.peerId || message.clientId
      let device = devices.value.find(d => d.id === peerId)
      if (!device) device = devices.value.find(d => d.state === 'buffering')
      if (!device) device = devices.value.find(d => d.state !== 'ready')
      if (device) device.state = 'ready'
    })
  }

  // ================================================================
  // CLIENT INITIALIZATION
  // ================================================================
  async function initializeAsClient(code) {
    try {
      mode.value = 'client'
      sessionCode.value = code.toUpperCase()
      connectionState.value = 'connecting'
      
      toast.loading('Connecting to session...', { duration: 0, id: 'connecting' })
      
      // Initialize audio engine
      audioEngine.value = new AudioEngine(clockSync)
      await audioEngine.value.initialize()

      // Setup message handlers BEFORE connecting
      setupClientMessageHandlers()

      // Connect to host
      await p2p.initializeAsClient(sessionCode.value)
      isConnected.value = true
      connectionState.value = 'connected'

      // Start clock sync
      clockSync.startSync()
      
      // Notify connection manager
      connectionManager.onConnected({ mode: 'client', sessionCode: sessionCode.value })
      
      // Dismiss loading and show success
      toast.dismiss('connecting')
      toast.success('Connected to session!', { icon: '🔗' })

      console.log('[Session] Initialized as CLIENT, joined:', sessionCode.value)
      return true
    } catch (error) {
      console.error('[Session] Failed to initialize as client:', error)
      connectionState.value = 'error'
      toast.dismiss('connecting')
      toast.error('Failed to connect. Check the session code and try again.')
      throw error
    }
  }

  function setupClientMessageHandlers() {
    p2p.on('audio_metadata', async (message) => {
      console.log('[Session] Received audio metadata:', message.track)
      
      // CRITICAL: Stop ALL audio globally when receiving new track
      AudioEngine.stopAll()
      if (isPlaying.value) {
        audioEngine.value?.forceStop()
        isPlaying.value = false
        stopPositionTracking()
      }
      
      // Reset position for new track
      if (audioEngine.value) {
        audioEngine.value.pausedAt = 0
      }
      playbackPosition.value = 0
      playbackProgress.value = 0
      
      // Reset ready state - we need to receive new audio data
      isReady.value = false
      currentTrack.value = message.track
      isBuffering.value = true
      toast.sync('Receiving track...', { duration: 2000, id: 'track-sync' })
    })

    p2p.on('audio_data', async (message) => {
      console.log('[Session] Received audio data')
      try {
        if (!audioEngine.value.audioContext) {
          await audioEngine.value.initialize()
        }
        if (audioEngine.value.audioContext.state === 'suspended') {
          await audioEngine.value.audioContext.resume()
        }
        
        // Decode base64 to ArrayBuffer
        const binaryString = atob(message.audioBase64)
        const bytes = new Uint8Array(binaryString.length)
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i)
        }
        
        await audioEngine.value.loadAudioBuffer(bytes.buffer, currentTrack.value)
        
        isBuffering.value = false
        
        // Only show ready toast if we weren't already ready (prevents spam)
        if (!isReady.value) {
          isReady.value = true
          p2p.sendMessage({ type: 'client_ready', peerId: p2p.getPeerId() })
          toast.dismiss('track-sync')
          toast.music(`Ready: ${currentTrack.value?.title || currentTrack.value?.name || 'Track loaded'}`, { id: 'track-ready' })
        }
        
        // Execute pending playback if host already started
        if (pendingPlayback.value) {
          console.log('[Session] Executing pending playback')
          const pending = pendingPlayback.value
          pendingPlayback.value = null
          audioEngine.value.pausedAt = pending.position || 0
          audioEngine.value.playNow()
          isPlaying.value = true
          startPositionTracking()
        }
      } catch (error) {
        console.error('[Session] Failed to load audio:', error)
        isBuffering.value = false
        toast.error('Failed to load audio track')
      }
    })

    p2p.on('playback_start', async (message) => {
      console.log('[Session] Received playback_start, isReady:', isReady.value, 'hasBuffer:', !!audioEngine.value?.audioBuffer, 'syncTime:', message.syncTime)
      
      // Stop any currently playing audio first
      if (isPlaying.value || audioEngine.value?.sourceNode) {
        console.log('[Session] Stopping current playback before starting new')
        audioEngine.value?.forceStop()
        isPlaying.value = false
      }
      
      // Try to resume audio context
      if (audioEngine.value?.audioContext?.state === 'suspended') {
        try {
          await audioEngine.value.audioContext.resume()
        } catch (e) {
          console.warn('[Session] Failed to resume context:', e)
        }
      }
      
      // If no audio buffer yet, store as pending playback
      if (!audioEngine.value?.audioBuffer) {
        console.log('[Session] No audio buffer yet, storing pending playback')
        pendingPlayback.value = message
        return
      }
      
      // Clear any pending
      pendingPlayback.value = null
      
      // If syncTime is provided, wait until that time to start
      if (message.syncTime) {
        const now = clockSync.now()
        const delay = message.syncTime - now
        console.log('[Session] Scheduling playback in', delay, 'ms')
        
        if (delay > 0) {
          setTimeout(() => {
            audioEngine.value.pausedAt = message.position || 0
            audioEngine.value.playNow()
            isPlaying.value = true
            startPositionTracking()
            console.log('[Session] Client playback started (synchronized)')
          }, delay)
        } else {
          // If we're late, start immediately at the adjusted position
          const adjustedPosition = (message.position || 0) + Math.abs(delay) / 1000
          audioEngine.value.pausedAt = adjustedPosition
          audioEngine.value.playNow()
          isPlaying.value = true
          startPositionTracking()
          console.log('[Session] Client playback started (late sync, adjusted to', adjustedPosition, ')')
        }
      } else {
        // No sync time, start immediately
        audioEngine.value.pausedAt = message.position || 0
        audioEngine.value.playNow()
        isPlaying.value = true
        startPositionTracking()
      }
    })

    p2p.on('playback_pause', (message) => {
      console.log('[Session] Received pause')
      if (audioEngine.value) {
        audioEngine.value.forceStop()
        if (typeof message?.position === 'number') {
          audioEngine.value.pausedAt = message.position
        }
      }
      isPlaying.value = false
      stopPositionTracking()
    })

    p2p.on('playback_stop', () => {
      console.log('[Session] Received stop')
      audioEngine.value?.stop()
      isPlaying.value = false
      stopPositionTracking()
    })

    p2p.on('track_change', () => {
      console.log('[Session] Track change signal received - preparing for new track')
      // CRITICAL: Stop ALL audio globally first
      AudioEngine.stopAll()
      // Stop current playback immediately and clear any pending
      if (audioEngine.value) {
        audioEngine.value.forceStop()
        audioEngine.value.audioBuffer = null
        audioEngine.value.pausedAt = 0  // Reset position for new track
        // Also stop any ongoing audioSource
        if (audioEngine.value.audioSource) {
          try {
            audioEngine.value.audioSource.stop()
            audioEngine.value.audioSource.disconnect()
          } catch (e) { /* ignore */ }
          audioEngine.value.audioSource = null
        }
      }
      pendingPlayback.value = null  // Clear any pending playback
      isPlaying.value = false
      isReady.value = false
      isBuffering.value = true
      playbackPosition.value = 0  // Reset UI position
      playbackProgress.value = 0
      stopPositionTracking()
    })

    p2p.on('clock_sync_response', (message) => {
      clockSync.handleSyncResponse(message)
      updateSyncStatus()
    })

    p2p.on('queue_update', (message) => {
      queue.value = message.queue || []
      currentQueueIndex.value = message.currentIndex ?? -1
    })
  }

  // ================================================================
  // AUDIO LOADING
  // ================================================================
  async function loadAudioFile(file) {
    if (!isHost.value && mode.value !== null) return

    // CRITICAL: Stop ALL audio globally before loading new track
    AudioEngine.stopAll()
    if (isPlaying.value || audioEngine.value) {
      console.log('[Session] Stopping current playback before loading new track')
      audioEngine.value?.forceStop()
      isPlaying.value = false
      stopPositionTracking()
    }

    // Reset position for new track
    playbackPosition.value = 0
    playbackProgress.value = 0

    try {
      // Ensure audio engine exists
      if (!audioEngine.value) {
        audioEngine.value = new AudioEngine(clockSync)
        await audioEngine.value.initialize()
        audioEngine.value.setOnTrackEnd(() => handleTrackEnd())
      }

      const track = await audioEngine.value.loadAudioFile(file)
      currentTrack.value = track

      // Convert to base64
      const arrayBuffer = await file.arrayBuffer()
      const bytes = new Uint8Array(arrayBuffer)
      let binary = ''
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i])
      }
      audioDataBase64.value = btoa(binary)
      
      // Add to queue
      const queueTrack = {
        id: Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        name: track.name,
        duration: track.duration,
        audioBase64: audioDataBase64.value
      }
      queue.value.push(queueTrack)
      currentQueueIndex.value = queue.value.length - 1
      
      // Mark devices as buffering and distribute
      if (isHost.value && devices.value.length > 0) {
        devices.value.forEach(d => d.state = 'buffering')
        // First tell clients to stop and prepare for new track
        p2p.broadcast({ type: 'track_change' })
        // Then send new track data
        setTimeout(() => {
          p2p.broadcast({ type: 'audio_metadata', track })
          p2p.broadcast({ type: 'audio_data', audioBase64: audioDataBase64.value })
          p2p.broadcast({
            type: 'queue_update',
            queue: queue.value.map(t => ({ id: t.id, name: t.name, duration: t.duration })),
            currentIndex: currentQueueIndex.value
          })
        }, 100)
      }

      console.log('[Session] Audio loaded:', track.name)
      return track
    } catch (error) {
      console.error('[Session] Failed to load audio:', error)
      throw error
    }
  }

  async function initializeAudioEngine() {
    if (!audioEngine.value) {
      audioEngine.value = new AudioEngine(clockSync)
    }
    await audioEngine.value.initialize()
    if (audioEngine.value.audioContext?.state === 'suspended') {
      await audioEngine.value.audioContext.resume()
    }
    
    // Initialize background audio service and set up media controls
    await backgroundAudio.initialize()
    backgroundAudio.onPlay(() => resumePlayback())
    backgroundAudio.onPause(() => pausePlayback())
    backgroundAudio.onNext(() => playNext())
    backgroundAudio.onPrevious(() => playPrevious())
    backgroundAudio.onStop(() => stopPlayback())
    backgroundAudio.onSeekTo((time) => seekTo(time))
    
    // Initialize audio focus service
    await audioFocus.initialize()
    audioFocus.onFocusLost((reason) => {
      console.log('[Session] Audio focus lost:', reason)
      if (isPlaying.value) {
        pausePlayback()
        toast.info('Playback paused', { duration: 2000 })
      }
    })
    audioFocus.onFocusGained(() => {
      console.log('[Session] Audio focus gained')
      // Don't auto-resume - let user decide
    })
    
    console.log('[Session] Audio engine initialized')
  }

  // ================================================================
  // PLAYBACK CONTROLS
  // ================================================================
  // Wait for all connected clients to signal ready
  function waitForClientsReady() {
    return new Promise((resolve) => {
      const maxWaitTime = 8000 // 8 seconds max wait
      const checkInterval = 200 // Check every 200ms
      let elapsed = 0
      
      const checkReady = () => {
        // Check if all devices are ready
        const allReady = devices.value.length === 0 || 
                         devices.value.every(d => d.state === 'ready')
        
        if (allReady) {
          console.log('[Session] All clients are ready!')
          resolve()
          return
        }
        
        elapsed += checkInterval
        if (elapsed >= maxWaitTime) {
          console.log('[Session] Timeout waiting for clients, starting anyway')
          resolve()
          return
        }
        
        // Continue checking
        setTimeout(checkReady, checkInterval)
      }
      
      // Start checking after a small delay to allow initial messages
      setTimeout(checkReady, 500)
    })
  }
  
  // Start playback synchronized across all devices
  function startSynchronizedPlayback() {
    if (isClient.value) return
    
    // Calculate a sync time in the future (500ms from now)
    const syncTime = clockSync.now() + 500
    
    const startCommand = {
      type: 'playback_start',
      syncTime: syncTime,
      position: 0,
      trackDuration: currentTrack.value?.duration || 0
    }
    
    console.log('[Session] Broadcasting synchronized start at:', syncTime)
    
    if (isHost.value) {
      p2p.broadcast(startCommand)
    }
    
    // Schedule local playback to start at the sync time
    const delay = syncTime - clockSync.now()
    setTimeout(() => {
      audioEngine.value.pausedAt = 0
      audioEngine.value?.playNow()
      isPlaying.value = true
      startPositionTracking()
      audioFocus.onPlaybackStarted()
      backgroundAudio.updateNotification(currentTrack.value, true)
      console.log('[Session] Synchronized playback started!')
    }, Math.max(0, delay))
  }

  function startPlayback() {
    if (isClient.value) return

    const startCommand = {
      type: 'playback_start',
      position: audioEngine.value?.pausedAt || 0,
      trackDuration: currentTrack.value?.duration || 0
    }

    if (isHost.value) {
      p2p.broadcast(startCommand)
    }

    audioEngine.value?.playNow()
    isPlaying.value = true
    startPositionTracking()
    
    // Track for audio focus
    audioFocus.onPlaybackStarted()
    
    // Update media notification
    backgroundAudio.updateNotification(currentTrack.value, true)

    console.log('[Session] Playback started')
  }

  function pausePlayback() {
    if (isClient.value) return

    const currentPos = audioEngine.value?.getCurrentPosition() || 0
    
    audioEngine.value?.forceStop()
    if (audioEngine.value) audioEngine.value.pausedAt = currentPos
    
    // Update media notification
    backgroundAudio.updateNotification(currentTrack.value, false)
    
    if (isHost.value) {
      p2p.broadcast({ type: 'playback_pause', position: currentPos })
    }
    
    isPlaying.value = false
    stopPositionTracking()
    
    // Track for audio focus
    audioFocus.onPlaybackStopped()

    console.log('[Session] Playback paused at:', currentPos)
  }

  function resumePlayback() {
    startPlayback()
  }

  function stopPlayback() {
    if (isClient.value) return

    if (isHost.value) {
      p2p.broadcast({ type: 'playback_stop' })
    }
    audioEngine.value?.stop()
    isPlaying.value = false
    stopPositionTracking()
    
    // Track for audio focus
    audioFocus.onPlaybackStopped()
    
    // Clear media notification
    backgroundAudio.clearNotification()
  }

  function togglePlayback() {
    if (isPlaying.value) {
      pausePlayback()
    } else {
      startPlayback()
    }
  }

  function seekTo(position) {
    if (isClient.value) return
    if (!audioEngine.value) return

    const wasPlaying = isPlaying.value
    if (wasPlaying) {
      audioEngine.value.forceStop()
    }
    
    audioEngine.value.pausedAt = position
    
    if (wasPlaying) {
      audioEngine.value.playNow()
      if (isHost.value) {
        p2p.broadcast({ type: 'playback_start', position })
      }
    }

    playbackPosition.value = position
  }

  // ================================================================
  // QUEUE MANAGEMENT
  // ================================================================
  async function playFromQueue(index) {
    if (isClient.value) return
    if (index < 0 || index >= queue.value.length) return

    const track = queue.value[index]
    if (!track) return

    try {
      if (isPlaying.value) {
        audioEngine.value?.forceStop()
        isPlaying.value = false
        stopPositionTracking()
      }
      
      // Reset position for new track
      playbackPosition.value = 0
      playbackProgress.value = 0

      // Decode and load
      const binaryString = atob(track.audioBase64)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }

      await audioEngine.value.loadAudioBuffer(bytes.buffer, { name: track.name, duration: track.duration })
      
      currentTrack.value = { name: track.name, duration: track.duration }
      currentQueueIndex.value = index
      audioDataBase64.value = track.audioBase64
      
      if (isHost.value && devices.value.length > 0) {
        devices.value.forEach(d => d.state = 'buffering')
        // First tell clients to stop and prepare for new track
        p2p.broadcast({ type: 'track_change' })
        // Then send new track data
        setTimeout(() => {
          p2p.broadcast({ type: 'audio_metadata', track: currentTrack.value })
          p2p.broadcast({ type: 'audio_data', audioBase64: track.audioBase64 })
          p2p.broadcast({
            type: 'queue_update',
            queue: queue.value.map(t => ({ id: t.id, name: t.name, duration: t.duration })),
            currentIndex: currentQueueIndex.value
          })
        }, 100)
      }

      console.log('[Session] Playing from queue:', track.name)
    } catch (error) {
      console.error('[Session] Failed to play from queue:', error)
    }
  }

  async function handleTrackEnd() {
    console.log('[Session] Track ended')
    isPlaying.value = false
    stopPositionTracking()
    
    // Clients should NOT handle track end - they wait for host commands
    if (isClient.value) {
      console.log('[Session] Client waiting for host to send next track')
      return
    }
    
    // Only host handles track transitions
    if (isHost.value) {
      p2p.broadcast({ type: 'playback_stop' })
    }
    
    // Handle repeat
    if (repeatMode.value === 'one') {
      audioEngine.value.pausedAt = 0
      setTimeout(() => startPlayback(), 300)
      return
    }
    
    await playNext()
  }

  async function playNext() {
    if (isClient.value) return
    
    const nextIndex = currentQueueIndex.value + 1
    // Calculate delay based on connected devices
    const startDelay = (isHost.value && devices.value.length > 0) ? 1500 : 500
    
    if (nextIndex < queue.value.length) {
      await playFromQueue(nextIndex)
      setTimeout(() => startPlayback(), startDelay)
      return
    }
    
    // End of queue
    if (repeatMode.value === 'all' && queue.value.length > 0) {
      await playFromQueue(0)
      setTimeout(() => startPlayback(), startDelay)
      return
    }
    
    // Shuffle mode - play random from library
    if (shuffleMode.value && library.value.length > 0) {
      await playRandomFromLibrary()
      return
    }
  }

  async function playPrevious() {
    if (isClient.value) return
    
    // If more than 3 seconds in, restart
    if (playbackPosition.value > 3) {
      seekTo(0)
      return
    }
    
    const prevIndex = currentQueueIndex.value - 1
    const startDelay = (isHost.value && devices.value.length > 0) ? 1500 : 500
    
    if (prevIndex >= 0) {
      await playFromQueue(prevIndex)
      setTimeout(() => startPlayback(), startDelay)
    } else {
      seekTo(0)
    }
  }

  function addToQueue(track) {
    const queueTrack = {
      id: track.id || Date.now() + '_' + Math.random().toString(36).substr(2, 9),
      name: track.name,
      title: track.title || track.name,
      artist: track.artist || 'Unknown Artist',
      duration: track.duration
    }
    queue.value.push(queueTrack)
    
    // Store audio data separately (if provided)
    if (track.audioBase64) {
      queueAudioData.value[queueTrack.id] = track.audioBase64
    }
    
    if (isHost.value) {
      p2p.broadcast({
        type: 'queue_update',
        queue: queue.value.map(t => ({ id: t.id, name: t.name, title: t.title, artist: t.artist, duration: t.duration })),
        currentIndex: currentQueueIndex.value
      })
    }
    
    toast.success(`Added to queue: ${queueTrack.title}`, { duration: 2000 })
  }

  function removeFromQueue(index) {
    if (index < 0 || index >= queue.value.length) return
    queue.value.splice(index, 1)
    
    if (index < currentQueueIndex.value) {
      currentQueueIndex.value--
    } else if (index === currentQueueIndex.value) {
      currentQueueIndex.value = Math.min(currentQueueIndex.value, queue.value.length - 1)
    }
    
    if (isHost.value) {
      p2p.broadcast({
        type: 'queue_update',
        queue: queue.value.map(t => ({ id: t.id, name: t.name, duration: t.duration })),
        currentIndex: currentQueueIndex.value
      })
    }
  }

  function clearQueue() {
    queue.value = []
    currentQueueIndex.value = -1
    if (isHost.value) {
      p2p.broadcast({ type: 'queue_update', queue: [], currentIndex: -1 })
    }
    toast.info('Queue cleared')
  }

  async function playQueueItem(index) {
    if (!isHost.value) return
    if (index < 0 || index >= queue.value.length) return
    
    const track = queue.value[index]
    const audioBase64 = queueAudioData.value[track.id]
    
    if (!audioBase64) {
      toast.error('Track audio not available')
      return
    }
    
    // Reset position for new track
    playbackPosition.value = 0
    playbackProgress.value = 0
    
    try {
      // Convert base64 to array buffer and load
      const binaryString = atob(audioBase64)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }
      
      await audioEngine.value.loadAudioBuffer(bytes.buffer, track)
      currentTrack.value = track
      currentQueueIndex.value = index
      audioDataBase64.value = audioBase64
      
      // First tell clients to stop and prepare for new track
      p2p.broadcast({ type: 'track_change' })
      
      // Then broadcast to clients
      setTimeout(() => {
        p2p.broadcast({ type: 'audio_metadata', track })
        p2p.broadcast({ type: 'audio_data', audioBase64 })
        p2p.broadcast({ 
          type: 'queue_update', 
          queue: queue.value.map(t => ({ id: t.id, name: t.name, title: t.title, artist: t.artist, duration: t.duration })),
          currentIndex: index 
        })
      }, 100)
      
      // Start playback - wait for clients if connected
      const startDelay = devices.value.length > 0 ? 1500 : 300
      setTimeout(() => {
        startPlayback()
        toast.music(`Now playing: ${track.title || track.name}`)
      }, startDelay)
    } catch (error) {
      console.error('[Session] Failed to play queue item:', error)
      toast.error('Failed to play track')
    }
  }

  function reorderQueue(fromIndex, toIndex) {
    if (!isHost.value) return
    if (fromIndex < 0 || fromIndex >= queue.value.length) return
    if (toIndex < 0 || toIndex >= queue.value.length) return
    if (fromIndex === toIndex) return
    
    const [removed] = queue.value.splice(fromIndex, 1)
    queue.value.splice(toIndex, 0, removed)
    
    // Adjust current index if needed
    if (currentQueueIndex.value === fromIndex) {
      currentQueueIndex.value = toIndex
    } else if (fromIndex < currentQueueIndex.value && toIndex >= currentQueueIndex.value) {
      currentQueueIndex.value--
    } else if (fromIndex > currentQueueIndex.value && toIndex <= currentQueueIndex.value) {
      currentQueueIndex.value++
    }
    
    // Broadcast update
    p2p.broadcast({ 
      type: 'queue_update', 
      queue: queue.value.map(t => ({ id: t.id, name: t.name, title: t.title, artist: t.artist, duration: t.duration })),
      currentIndex: currentQueueIndex.value 
    })
  }

  function toggleShuffle() {
    shuffleMode.value = !shuffleMode.value
  }

  function toggleShuffleMode() {
    toggleShuffle()
  }

  function setRepeatMode(newMode) {
    repeatMode.value = newMode
  }

  // ================================================================
  // LIBRARY FILTERS
  // ================================================================
  function getLibraryFilters() {
    const saved = localStorage.getItem('libraryFilters')
    if (saved) {
      return JSON.parse(saved)
    }
    return {
      filterEnabled: true,        // Legacy - true if any filter is on
      durationFilterEnabled: true, // Separate toggle for duration
      sizeFilterEnabled: true,     // Separate toggle for file size
      minFileSize: 100, // KB
      minDuration: 60   // seconds
    }
  }

  function setLibraryFilters(filters) {
    localStorage.setItem('libraryFilters', JSON.stringify(filters))
  }

  function applyLibraryFilters(tracks) {
    const filters = getLibraryFilters()
    
    // Check if all filters are disabled
    const durationEnabled = filters.durationFilterEnabled ?? filters.filterEnabled
    const sizeEnabled = filters.sizeFilterEnabled ?? filters.filterEnabled
    
    if (!durationEnabled && !sizeEnabled) {
      console.log('[Session] All filters disabled, returning all tracks')
      return tracks
    }

    const minSizeBytes = filters.minFileSize * 1024 // Convert KB to bytes
    const minDurationMs = filters.minDuration * 1000 // Convert seconds to ms

    const filtered = tracks.filter(track => {
      // Filter by duration (if enabled and duration is available)
      if (durationEnabled && track.duration && track.duration < minDurationMs) {
        return false
      }
      // Filter by file size (if enabled and size is available)
      if (sizeEnabled && track.size && track.size < minSizeBytes) {
        return false
      }
      return true
    })

    const filterInfo = []
    if (durationEnabled) filterInfo.push(`min ${filters.minDuration}s`)
    if (sizeEnabled) filterInfo.push(`min ${filters.minFileSize}KB`)
    console.log(`[Session] Filtered ${tracks.length} -> ${filtered.length} tracks (${filterInfo.join(', ')})`)
    return filtered
  }

  // ================================================================
  // LIBRARY
  // ================================================================
  async function loadMusicLibrary() {
    try {
      console.log('[Session] Loading music library...')
      const allTracks = await mediaLibrary.loadLibrary()
      const tracks = applyLibraryFilters(allTracks)
      library.value = tracks
      libraryLoaded.value = true
      console.log('[Session] Library loaded:', tracks.length, 'tracks')
      return tracks
    } catch (error) {
      console.error('[Session] Failed to load library:', error)
      libraryLoaded.value = true
      return []
    }
  }

  async function scanMusicLibrary() {
    return await loadMusicLibrary()
  }

  function searchLibrary(query) {
    return mediaLibrary.searchTracks(query)
  }

  async function playTrackFromLibrary(track) {
    try {
      // CRITICAL: Stop ALL audio globally first
      AudioEngine.stopAll()
      if (isPlaying.value) {
        audioEngine.value?.forceStop()
        isPlaying.value = false
        stopPositionTracking()
      }
      
      // Reset position for new track
      playbackPosition.value = 0
      playbackProgress.value = 0

      // Ensure audio engine
      if (!audioEngine.value) {
        audioEngine.value = new AudioEngine(clockSync)
        await audioEngine.value.initialize()
        audioEngine.value.setOnTrackEnd(() => handleTrackEnd())
      }

      const audioBase64 = await mediaLibrary.getTrackData(track.path)
      
      const binaryString = atob(audioBase64)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }

      await audioEngine.value.loadAudioBuffer(bytes.buffer, { name: track.name, duration: track.duration })
      
      currentTrack.value = { 
        id: track.id,
        name: track.name, 
        artist: track.artist,
        duration: track.duration 
      }
      audioDataBase64.value = audioBase64
      
      // Add to recently played
      addToRecentlyPlayed(track)
      
      // Distribute to clients if host
      if (isHost.value && devices.value.length > 0) {
        devices.value.forEach(d => d.state = 'buffering')
        // First tell clients to stop and prepare for new track
        p2p.broadcast({ type: 'track_change' })
        // Then send new track data
        setTimeout(() => {
          p2p.broadcast({ type: 'audio_metadata', track: currentTrack.value })
          p2p.broadcast({ type: 'audio_data', audioBase64 })
        }, 100)
        
        // Wait for all clients to be ready before starting playback
        // Use a timeout as fallback in case some clients don't respond
        waitForClientsReady().then(() => {
          console.log('[Session] All clients ready, starting synchronized playback')
          startSynchronizedPlayback()
        })
      } else {
        // No clients connected, start immediately
        setTimeout(() => startPlayback(), 300)
      }

      console.log('[Session] Playing from library:', track.name)
    } catch (error) {
      console.error('[Session] Failed to play from library:', error)
      throw error
    }
  }

  async function playRandomFromLibrary() {
    if (library.value.length === 0) return

    const availableTracks = library.value.filter(t => !shuffleHistory.value.includes(t.id))
    let track
    
    if (availableTracks.length > 0) {
      track = availableTracks[Math.floor(Math.random() * availableTracks.length)]
    } else {
      shuffleHistory.value = []
      track = library.value[Math.floor(Math.random() * library.value.length)]
    }

    shuffleHistory.value.push(track.id)
    if (shuffleHistory.value.length > Math.min(50, library.value.length * 0.5)) {
      shuffleHistory.value.shift()
    }

    await playTrackFromLibrary(track)
  }

  async function addLibraryTrackToQueue(track) {
    try {
      const audioBase64 = await mediaLibrary.getTrackData(track.path)
      addToQueue({
        id: track.id + '_' + Date.now(),
        name: track.name,
        artist: track.artist,
        duration: track.duration,
        audioBase64
      })
      console.log('[Session] Added to queue:', track.name)
    } catch (error) {
      console.error('[Session] Failed to add to queue:', error)
    }
  }

  // ================================================================
  // SYNC UTILITIES
  // ================================================================
  function updateSyncStatus() {
    const quality = clockSync.getSyncQuality()
    syncStatus.value = quality.status
    syncQuality.value = quality.quality
  }

  function leaveSession() {
    stopPlayback()
    stopPositionTracking()
    
    audioEngine.value?.cleanup()
    audioEngine.value = null

    clockSync.reset()
    p2p.cleanup()
    
    // Notify connection manager
    connectionManager.onDisconnected()

    mode.value = null
    sessionCode.value = null
    isConnected.value = false
    connectionState.value = 'disconnected'
    devices.value = []
    currentTrack.value = null
    isPlaying.value = false
    isReady.value = false
    audioDataBase64.value = null

    toast.info('Session ended', { duration: 2000 })
    console.log('[Session] Left session')
  }

  async function startPeerDiscovery() {
    await p2p.initializeAsClient('')
  }

  async function connectToPeer(deviceAddress) {
    mode.value = 'client'
    
    audioEngine.value = new AudioEngine(clockSync)
    await audioEngine.value.initialize()
    setupClientMessageHandlers()

    await p2p.connectToPeer(deviceAddress)
    isConnected.value = true
    connectionState.value = 'connected'
    clockSync.startSync()
    
    // Send join request with device name so host knows who we are
    setTimeout(() => {
      p2p.sendMessage({
        type: 'join_request',
        peerId: p2p.getPeerId(),
        deviceName: getDeviceName()
      })
    }, 500)

    console.log('[Session] Connected to peer:', deviceAddress)
  }

  const peersDiscoveredCallbacks = []
  function onPeersDiscovered(callback) {
    peersDiscoveredCallbacks.push(callback)
    p2p.onEvent('peers_discovered', ({ peers }) => callback(peers))
  }

  // ================================================================
  // USER PREFERENCES
  // ================================================================
  function loadUserPreferences() {
    try {
      const saved = localStorage.getItem('tethersync_preferences')
      if (saved) {
        const data = JSON.parse(saved)
        favorites.value = data.favorites || []
        playlists.value = data.playlists || []
        recentlyPlayed.value = data.recentlyPlayed || []
      }
    } catch (e) {
      console.warn('[Session] Failed to load preferences:', e)
    }
  }

  function saveUserPreferences() {
    try {
      localStorage.setItem('tethersync_preferences', JSON.stringify({
        favorites: favorites.value,
        playlists: playlists.value,
        recentlyPlayed: recentlyPlayed.value
      }))
    } catch (e) {
      console.warn('[Session] Failed to save preferences:', e)
    }
  }

  // ================================================================
  // USER PROFILE
  // ================================================================
  function loadUserProfile() {
    try {
      const saved = localStorage.getItem('tethersync_user_profile')
      if (saved) {
        const data = JSON.parse(saved)
        userProfile.value = {
          deviceName: data.deviceName || 'My Device',
          displayName: data.displayName || ''
        }
      }
      // Also check legacy deviceName key for backward compatibility
      const legacyName = localStorage.getItem('deviceName')
      if (legacyName && !userProfile.value.deviceName) {
        userProfile.value.deviceName = legacyName
      }
      console.log('[Session] User profile loaded:', userProfile.value.deviceName)
    } catch (e) {
      console.warn('[Session] Failed to load user profile:', e)
    }
  }

  function saveUserProfile() {
    try {
      localStorage.setItem('tethersync_user_profile', JSON.stringify(userProfile.value))
      // Also save to legacy key for backward compatibility
      localStorage.setItem('deviceName', userProfile.value.deviceName)
      console.log('[Session] User profile saved:', userProfile.value.deviceName)
    } catch (e) {
      console.warn('[Session] Failed to save user profile:', e)
    }
  }

  function updateDeviceName(name) {
    if (!name || !name.trim()) {
      return false
    }
    const trimmedName = name.trim().substring(0, 20) // Max 20 chars
    userProfile.value.deviceName = trimmedName
    saveUserProfile()
    return true
  }

  function getDeviceName() {
    return userProfile.value.deviceName || 'My Device'
  }

  function toggleFavorite(track) {
    const index = favorites.value.findIndex(t => t.id === track.id)
    if (index === -1) {
      favorites.value.push({ ...track })
    } else {
      favorites.value.splice(index, 1)
    }
    saveUserPreferences()
  }

  function isFavorite(trackId) {
    return favorites.value.some(t => t.id === trackId)
  }

  function addToRecentlyPlayed(track) {
    const index = recentlyPlayed.value.findIndex(t => t.id === track.id)
    if (index !== -1) {
      recentlyPlayed.value.splice(index, 1)
    }
    recentlyPlayed.value.unshift({ ...track })
    if (recentlyPlayed.value.length > 50) {
      recentlyPlayed.value.pop()
    }
    saveUserPreferences()
  }

  function createPlaylist(name) {
    const playlist = {
      id: Date.now().toString(),
      name,
      tracks: [],
      createdAt: new Date().toISOString()
    }
    playlists.value.push(playlist)
    saveUserPreferences()
    return playlist
  }

  function addToPlaylist(playlistId, track) {
    const playlist = playlists.value.find(p => p.id === playlistId)
    if (playlist && !playlist.tracks.find(t => t.id === track.id)) {
      playlist.tracks.push({ ...track })
      saveUserPreferences()
      return true
    }
    return false
  }

  function removeFromPlaylist(playlistId, trackId) {
    const playlist = playlists.value.find(p => p.id === playlistId)
    if (playlist) {
      playlist.tracks = playlist.tracks.filter(t => t.id !== trackId)
      saveUserPreferences()
    }
  }

  function deletePlaylist(playlistId) {
    playlists.value = playlists.value.filter(p => p.id !== playlistId)
    saveUserPreferences()
  }

  function renamePlaylist(playlistId, newName) {
    const playlist = playlists.value.find(p => p.id === playlistId)
    if (playlist && newName && newName.trim()) {
      playlist.name = newName.trim()
      saveUserPreferences()
      return true
    }
    return false
  }

  // Load preferences on init
  loadUserPreferences()
  loadUserProfile()

  // ================================================================
  // PUBLIC API
  // ================================================================
  return {
    // Playback State
    currentTrack,
    isPlaying,
    playbackPosition,
    playbackProgress,
    trackDuration,
    queue,
    currentQueueIndex,
    shuffleMode,
    repeatMode,
    
    // Sync State
    mode,
    sessionCode,
    isConnected,
    connectionState,
    devices,
    connectedDevices,
    isBuffering,
    isReady,
    syncStatus,
    syncQuality,
    
    // Computed
    isHost,
    isClient,
    isSyncing,
    deviceCount,
    allDevicesReady,
    
    // Library State
    library,
    libraryLoaded,
    
    // User Preferences
    favorites,
    playlists,
    recentlyPlayed,
    
    // Playback Actions
    initializeAudioEngine,
    playTrackFromLibrary,
    startPlayback,
    pausePlayback,
    resumePlayback,
    stopPlayback,
    togglePlayback,
    seekTo,
    playNext,
    playPrevious,
    playFromQueue,
    addToQueue,
    removeFromQueue,
    clearQueue,
    playQueueItem,
    reorderQueue,
    toggleShuffle,
    toggleShuffleMode,
    setRepeatMode,
    loadAudioFile,
    
    // Sync Actions
    initializeAsHost,
    initializeAsClient,
    leaveSession,
    startPeerDiscovery,
    connectToPeer,
    onPeersDiscovered,
    
    // Library Actions
    loadMusicLibrary,
    scanMusicLibrary,
    searchLibrary,
    playRandomFromLibrary,
    addLibraryTrackToQueue,
    getLibraryFilters,
    setLibraryFilters,
    
    // User Preference Actions
    toggleFavorite,
    isFavorite,
    addToRecentlyPlayed,
    createPlaylist,
    addToPlaylist,
    removeFromPlaylist,
    deletePlaylist,
    renamePlaylist,
    
    // User Profile Actions
    deviceName,
    loadUserProfile,
    saveUserProfile,
    updateDeviceName,
    getDeviceName
  }
})
