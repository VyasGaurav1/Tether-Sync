/**
 * Session Store - Simplified Sync-Focused Store
 * 
 * This store handles:
 * - Audio playback (local)
 * - P2P sync connections
 * - Music library
 * - User preferences (favorites, playlists)
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { P2PConnection } from '@/engine/P2PConnection'
import { ClockSync } from '@/engine/ClockSync'
import { AudioEngine } from '@/engine/AudioEngine'
import { mediaLibrary } from '@/engine/MediaLibrary'
import { toast } from '@/services/ToastService'
import { connectionManager } from '@/services/ConnectionManager'
import { backgroundAudio } from '@/services/BackgroundAudioService'
import { audioFocus } from '@/services/AudioFocusService'

export const useSessionStore = defineStore('session', () => {
  // ================================================================
  // CORE ENGINES
  // ================================================================
  const p2p = new P2PConnection()
  const clockSync = new ClockSync(p2p)
  const audioEngine = ref(null)

  // ================================================================
  // SESSION STATE
  // ================================================================
  const mode = ref(null) // 'host' | 'client'
  const sessionCode = ref(null)
  const isConnected = ref(false)
  const connectionState = ref('disconnected')
  const devices = ref([])

  // ================================================================
  // PLAYBACK STATE
  // ================================================================
  const currentTrack = ref(null)
  const isPlaying = ref(false)
  const playbackPosition = ref(0)
  const playbackProgress = ref(0)
  const queue = ref([])
  const queueAudioData = ref({})  // Map track.id -> base64 audio data
  const currentQueueIndex = ref(-1)
  const shuffleMode = ref(true)
  const shuffleHistory = ref([])
  const repeatMode = ref('off') // 'off' | 'one' | 'all'

  // ================================================================
  // CLIENT STATE
  // ================================================================
  const isBuffering = ref(false)
  const isReady = ref(false)
  const audioDataBase64 = ref(null)
  const pendingPlayback = ref(null)

  // ================================================================
  // SYNC STATE
  // ================================================================
  const syncStatus = ref('unknown')
  const syncQuality = ref(0)

  // ================================================================
  // LIBRARY STATE
  // ================================================================
  const library = ref([])
  const libraryLoaded = ref(false)

  // ================================================================
  // USER PREFERENCES
  // ================================================================
  const favorites = ref([])
  const playlists = ref([])
  const recentlyPlayed = ref([])

  // ================================================================
  // USER PROFILE
  // ================================================================
  const userProfile = ref({
    deviceName: 'My Device',
    displayName: ''
  })

  // ================================================================
  // COMPUTED
  // ================================================================
  const isHost = computed(() => mode.value === 'host')
  const isClient = computed(() => mode.value === 'client')
  const isSyncing = computed(() => isConnected.value && (isHost.value || isClient.value))
  const deviceCount = computed(() => devices.value.length)
  const deviceName = computed(() => userProfile.value.deviceName || 'My Device')
  const connectedDevices = computed(() => devices.value)
  const trackDuration = computed(() => currentTrack.value?.duration || 0)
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
        
        // Update media session position less frequently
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
    p2p.onEvent('peer_connected', ({ peerId, clientCount, deviceName: clientDeviceName }) => {
      console.log('[Session] Client connected:', peerId, 'Name:', clientDeviceName)
      
      const exists = devices.value.find(d => d.id === peerId)
      if (!exists) {
        const name = clientDeviceName || `Device ${devices.value.length + 1}`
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
          
          // If playing, sync playback
          if (isPlaying.value) {
            setTimeout(() => {
              const currentPosition = audioEngine.value?.getCurrentPosition() || 0
              p2p.broadcast({
                type: 'playback_start',
                syncTime: clockSync.now() + 300,
                position: currentPosition
              })
            }, 1000)
          }
        }, 500)
      }
    })
    
    p2p.onEvent('peer_disconnected', ({ peerId }) => {
      console.log('[Session] Client disconnected:', peerId)
      const device = devices.value.find(d => d.id === peerId)
      if (device) {
        toast.connection(`${device.name} left`, { duration: 2000 })
      }
      const index = devices.value.findIndex(d => d.id === peerId)
      if (index !== -1) devices.value.splice(index, 1)
    })

    p2p.onEvent('peer_ready', ({ peerId }) => {
      console.log('[Session] Client ready:', peerId)
      const device = devices.value.find(d => d.id === peerId)
      if (device) device.state = 'ready'
    })

    p2p.on('join_request', (message) => {
      const peerId = message.peerId
      const clientName = message.deviceName
      const device = devices.value.find(d => d.id === peerId)
      if (device && clientName) {
        device.name = clientName
      }
    })

    p2p.on('client_ready', (message) => {
      const peerId = message.peerId
      const clientName = message.deviceName
      let device = devices.value.find(d => d.id === peerId)
      if (!device) device = devices.value.find(d => d.state === 'buffering')
      if (device) {
        device.state = 'ready'
        if (clientName) device.name = clientName
      }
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
      toast.loading('Connecting to session...', { id: 'connecting' })
      
      // Initialize audio engine
      audioEngine.value = new AudioEngine(clockSync)
      await audioEngine.value.initialize()

      // Setup message handlers BEFORE connecting
      setupClientMessageHandlers()

      // Connect to host
      await p2p.initializeAsClient(sessionCode.value)
      isConnected.value = true
      connectionState.value = 'connected'

      // Send join request with device name
      setTimeout(() => {
        p2p.sendMessage({
          type: 'join_request',
          peerId: p2p.getPeerId(),
          deviceName: getDeviceName()
        })
      }, 500)

      // Start clock sync
      clockSync.startSync()
      
      // Notify connection manager
      connectionManager.onConnected({ mode: 'client', sessionCode: sessionCode.value })
      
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
      
      // Stop any current playback
      AudioEngine.stopAll()
      if (isPlaying.value) {
        audioEngine.value?.forceStop()
        isPlaying.value = false
        stopPositionTracking()
      }
      
      // Reset for new track
      if (audioEngine.value) {
        audioEngine.value.pausedAt = 0
      }
      playbackPosition.value = 0
      playbackProgress.value = 0
      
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
        
        // Decode base64
        const binaryString = atob(message.audioBase64)
        const bytes = new Uint8Array(binaryString.length)
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i)
        }
        
        await audioEngine.value.loadAudioBuffer(bytes.buffer, currentTrack.value)
        
        isBuffering.value = false
        
        if (!isReady.value) {
          isReady.value = true
          p2p.sendMessage({ type: 'client_ready', peerId: p2p.getPeerId() })
          toast.dismiss('track-sync')
          toast.music(`Ready: ${currentTrack.value?.title || currentTrack.value?.name || 'Track loaded'}`, { id: 'track-ready' })
        }
        
        // Execute pending playback
        if (pendingPlayback.value) {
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
      console.log('[Session] Received playback_start')
      
      // Stop current playback first
      if (isPlaying.value || audioEngine.value?.sourceNode) {
        audioEngine.value?.forceStop()
        isPlaying.value = false
      }
      
      if (audioEngine.value?.audioContext?.state === 'suspended') {
        try {
          await audioEngine.value.audioContext.resume()
        } catch (e) { /* ignore */ }
      }
      
      if (!audioEngine.value?.audioBuffer) {
        pendingPlayback.value = message
        return
      }
      
      pendingPlayback.value = null
      
      if (message.syncTime) {
        const now = clockSync.now()
        const delay = message.syncTime - now
        
        if (delay > 0) {
          setTimeout(() => {
            audioEngine.value.pausedAt = message.position || 0
            audioEngine.value.playNow()
            isPlaying.value = true
            startPositionTracking()
          }, delay)
        } else {
          const adjustedPosition = (message.position || 0) + Math.abs(delay) / 1000
          audioEngine.value.pausedAt = adjustedPosition
          audioEngine.value.playNow()
          isPlaying.value = true
          startPositionTracking()
        }
      } else {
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
      console.log('[Session] Track change signal')
      AudioEngine.stopAll()
      if (audioEngine.value) {
        audioEngine.value.forceStop()
        audioEngine.value.audioBuffer = null
        audioEngine.value.pausedAt = 0
      }
      pendingPlayback.value = null
      isPlaying.value = false
      isReady.value = false
      isBuffering.value = true
      playbackPosition.value = 0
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

    // Stop current playback
    AudioEngine.stopAll()
    if (isPlaying.value || audioEngine.value) {
      audioEngine.value?.forceStop()
      isPlaying.value = false
      stopPositionTracking()
    }

    playbackPosition.value = 0
    playbackProgress.value = 0

    try {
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
      
      // Distribute to clients
      if (isHost.value && devices.value.length > 0) {
        devices.value.forEach(d => d.state = 'buffering')
        p2p.broadcast({ type: 'track_change' })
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
    
    // Initialize background audio service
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
    })
    
    console.log('[Session] Audio engine initialized')
  }

  // ================================================================
  // PLAYBACK CONTROLS
  // ================================================================
  function waitForClientsReady() {
    return new Promise((resolve) => {
      const maxWaitTime = 8000
      const checkInterval = 200
      let elapsed = 0
      
      const checkReady = () => {
        const allReady = devices.value.length === 0 || 
                         devices.value.every(d => d.state === 'ready')
        
        if (allReady) {
          resolve()
          return
        }
        
        elapsed += checkInterval
        if (elapsed >= maxWaitTime) {
          resolve()
          return
        }
        
        setTimeout(checkReady, checkInterval)
      }
      
      setTimeout(checkReady, 500)
    })
  }
  
  function startSynchronizedPlayback() {
    if (isClient.value) return
    
    const syncTime = clockSync.now() + 500
    
    const startCommand = {
      type: 'playback_start',
      syncTime: syncTime,
      position: 0,
      trackDuration: currentTrack.value?.duration || 0
    }
    
    if (isHost.value) {
      p2p.broadcast(startCommand)
    }
    
    const delay = syncTime - clockSync.now()
    setTimeout(() => {
      audioEngine.value.pausedAt = 0
      audioEngine.value?.playNow()
      isPlaying.value = true
      startPositionTracking()
      audioFocus.onPlaybackStarted()
      backgroundAudio.updateNotification(currentTrack.value, true)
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
    
    audioFocus.onPlaybackStarted()
    backgroundAudio.updateNotification(currentTrack.value, true)

    console.log('[Session] Playback started')
  }

  function pausePlayback() {
    if (isClient.value) return

    const currentPos = audioEngine.value?.getCurrentPosition() || 0
    
    audioEngine.value?.forceStop()
    if (audioEngine.value) audioEngine.value.pausedAt = currentPos
    
    backgroundAudio.updateNotification(currentTrack.value, false)
    
    if (isHost.value) {
      p2p.broadcast({ type: 'playback_pause', position: currentPos })
    }
    
    isPlaying.value = false
    stopPositionTracking()
    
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
    
    audioFocus.onPlaybackStopped()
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
      
      playbackPosition.value = 0
      playbackProgress.value = 0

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
        p2p.broadcast({ type: 'track_change' })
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
    
    if (isClient.value) {
      return
    }
    
    if (isHost.value) {
      p2p.broadcast({ type: 'playback_stop' })
    }
    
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
    const startDelay = (isHost.value && devices.value.length > 0) ? 1500 : 500
    
    if (nextIndex < queue.value.length) {
      await playFromQueue(nextIndex)
      setTimeout(() => startPlayback(), startDelay)
      return
    }
    
    if (repeatMode.value === 'all' && queue.value.length > 0) {
      await playFromQueue(0)
      setTimeout(() => startPlayback(), startDelay)
      return
    }
    
    if (shuffleMode.value && library.value.length > 0) {
      await playRandomFromLibrary()
      return
    }
  }

  async function playPrevious() {
    if (isClient.value) return
    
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
    
    playbackPosition.value = 0
    playbackProgress.value = 0
    
    try {
      const binaryString = atob(audioBase64)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }
      
      await audioEngine.value.loadAudioBuffer(bytes.buffer, track)
      currentTrack.value = track
      currentQueueIndex.value = index
      audioDataBase64.value = audioBase64
      
      p2p.broadcast({ type: 'track_change' })
      
      setTimeout(() => {
        p2p.broadcast({ type: 'audio_metadata', track })
        p2p.broadcast({ type: 'audio_data', audioBase64 })
        p2p.broadcast({ 
          type: 'queue_update', 
          queue: queue.value.map(t => ({ id: t.id, name: t.name, title: t.title, artist: t.artist, duration: t.duration })),
          currentIndex: index 
        })
      }, 100)
      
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
    
    if (currentQueueIndex.value === fromIndex) {
      currentQueueIndex.value = toIndex
    } else if (fromIndex < currentQueueIndex.value && toIndex >= currentQueueIndex.value) {
      currentQueueIndex.value--
    } else if (fromIndex > currentQueueIndex.value && toIndex <= currentQueueIndex.value) {
      currentQueueIndex.value++
    }
    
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
      filterEnabled: true,
      durationFilterEnabled: true,
      sizeFilterEnabled: true,
      minFileSize: 100,
      minDuration: 60
    }
  }

  function setLibraryFilters(filters) {
    localStorage.setItem('libraryFilters', JSON.stringify(filters))
  }

  function applyLibraryFilters(tracks) {
    const filters = getLibraryFilters()
    
    const durationEnabled = filters.durationFilterEnabled ?? filters.filterEnabled
    const sizeEnabled = filters.sizeFilterEnabled ?? filters.filterEnabled
    
    if (!durationEnabled && !sizeEnabled) {
      return tracks
    }

    const minSizeBytes = filters.minFileSize * 1024
    const minDurationMs = filters.minDuration * 1000

    return tracks.filter(track => {
      if (durationEnabled && track.duration && track.duration < minDurationMs) {
        return false
      }
      if (sizeEnabled && track.size && track.size < minSizeBytes) {
        return false
      }
      return true
    })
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
      AudioEngine.stopAll()
      if (isPlaying.value) {
        audioEngine.value?.forceStop()
        isPlaying.value = false
        stopPositionTracking()
      }
      
      playbackPosition.value = 0
      playbackProgress.value = 0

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
      
      addToRecentlyPlayed(track)
      
      if (isHost.value && devices.value.length > 0) {
        devices.value.forEach(d => d.state = 'buffering')
        p2p.broadcast({ type: 'track_change' })
        setTimeout(() => {
          p2p.broadcast({ type: 'audio_metadata', track: currentTrack.value })
          p2p.broadcast({ type: 'audio_data', audioBase64 })
        }, 100)
        
        waitForClientsReady().then(() => {
          startSynchronizedPlayback()
        })
      } else {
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
      localStorage.setItem('deviceName', userProfile.value.deviceName)
      console.log('[Session] User profile saved:', userProfile.value.deviceName)
    } catch (e) {
      console.warn('[Session] Failed to save user profile:', e)
    }
  }

  function updateDeviceName(name) {
    if (!name || !name.trim()) return false
    const trimmedName = name.trim().substring(0, 20)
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
