/**
 * Music Session Store (Unified)
 * 
 * Provides state management for synchronized music playback across devices.
 * This store coordinates:
 * - Local file playback
 * - Spotify playback (via official SDK)
 * - YouTube playback (via IFrame API)
 * - Real-time synchronization (via WebSocket backend)
 * - Offline P2P sync (via WiFi Direct)
 * 
 * ARCHITECTURE:
 * - All playback is controlled through PlaybackService
 * - UI interacts only through this store's actions
 * - Never directly owns playback state
 * 
 * LEGAL COMPLIANCE:
 * - Only uses official SDKs and APIs
 * - No audio extraction, caching, or redistribution
 * - Each device authenticates independently
 */

import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'

// Services
import { syncService } from '@/services/SyncService'
import { playbackService, PROVIDERS } from '@/services/PlaybackService'
import { oauth } from '@/services/OAuthService'
import { spotify } from '@/services/SpotifyService'
import { youtube } from '@/services/YouTubeService'
import { backgroundAudio } from '@/services/BackgroundAudioService'
import { mediaLibrary } from '@/engine/MediaLibrary'
import { toast } from '@/services/ToastService'

export const useMusicSessionStore = defineStore('musicSession', () => {
  // ================================================================
  // CONNECTION STATE
  // ================================================================
  const connectionMode = ref(null) // 'online' | 'offline' (P2P)
  const isConnected = ref(false)
  const roomCode = ref(null)
  const isHost = ref(false)
  const connectedDevices = ref([])
  const connectionStatus = ref('disconnected') // 'connecting' | 'connected' | 'reconnecting' | 'error'

  // ================================================================
  // PLAYBACK STATE (Mirrors PlaybackService)
  // ================================================================
  const currentProvider = ref(null) // 'local' | 'spotify' | 'youtube'
  const currentTrack = ref(null)
  const isPlaying = ref(false)
  const position = ref(0)
  const duration = ref(0)
  const volume = ref(80)
  
  // Queue
  const queue = ref([])
  const queueIndex = ref(-1)
  const shuffleMode = ref(false)
  const repeatMode = ref('off') // 'off' | 'one' | 'all'

  // ================================================================
  // SYNC STATE
  // ================================================================
  const syncQuality = ref({ status: 'unknown', quality: 0 })
  const serverTimeOffset = ref(0)

  // ================================================================
  // LIBRARY STATE (Local files)
  // ================================================================
  const library = ref([])
  const libraryLoaded = ref(false)
  const favorites = ref([])
  const playlists = ref([])

  // ================================================================
  // AUTH STATE
  // ================================================================
  const spotifyAuth = ref(oauth.isAuthenticated('spotify'))
  const youtubeAuth = ref(oauth.isAuthenticated('youtube'))

  // ================================================================
  // USER PROFILE
  // ================================================================
  const userProfile = ref({
    deviceName: localStorage.getItem('tethersync_device_name') || 'My Device'
  })

  // ================================================================
  // COMPUTED
  // ================================================================
  const canControl = computed(() => !isConnected.value || isHost.value)
  const deviceCount = computed(() => connectedDevices.value.length)
  const progress = computed(() => duration.value > 0 ? position.value / duration.value : 0)

  // ================================================================
  // POSITION TRACKING
  // ================================================================
  let positionInterval = null

  function startPositionTracking() {
    stopPositionTracking()
    positionInterval = setInterval(() => {
      position.value = playbackService.getPosition()
      duration.value = playbackService.duration.value
      isPlaying.value = playbackService.isPlaying.value
    }, 100)
  }

  function stopPositionTracking() {
    if (positionInterval) {
      clearInterval(positionInterval)
      positionInterval = null
    }
  }

  // ================================================================
  // INITIALIZATION
  // ================================================================
  async function initialize() {
    console.log('[MusicSession] Initializing...')
    
    // Load saved preferences
    loadPreferences()
    
    // Initialize background audio service
    await backgroundAudio.initialize()
    setupBackgroundAudioCallbacks()
    
    // Load local library
    await loadLibrary()
    
    // Setup playback callbacks
    playbackService.onTrackEnd(() => handleTrackEnd())
    
    // Setup sync service callbacks
    setupSyncCallbacks()
    
    console.log('[MusicSession] Initialized')
  }

  function setupBackgroundAudioCallbacks() {
    backgroundAudio.onPlay(() => resume())
    backgroundAudio.onPause(() => pause())
    backgroundAudio.onNext(() => playNext())
    backgroundAudio.onPrevious(() => playPrevious())
    backgroundAudio.onStop(() => stop())
    backgroundAudio.onSeekTo((time) => seek(time * 1000)) // Convert to ms
  }

  function setupSyncCallbacks() {
    syncService.on('room_created', (data) => {
      roomCode.value = data.code
      isHost.value = true
      isConnected.value = true
      connectionStatus.value = 'connected'
      toast.success(`Room created: ${data.code}`)
    })

    syncService.on('room_joined', (data) => {
      roomCode.value = data.code
      isHost.value = false
      isConnected.value = true
      connectionStatus.value = 'connected'
      connectedDevices.value = data.clients || []
      toast.success('Joined room!')
      
      // If there's playback state, sync to it
      if (data.playbackState) {
        handleRemotePlaybackState(data.playbackState)
      }
    })

    syncService.on('room_left', () => {
      resetConnectionState()
    })

    syncService.on('room_closed', () => {
      resetConnectionState()
      toast.info('Room was closed')
    })

    syncService.on('client_joined', (data) => {
      connectedDevices.value = data.clients
      toast.info(`${data.client.deviceName} joined`)
    })

    syncService.on('client_left', (data) => {
      connectedDevices.value = data.clients
    })

    syncService.on('client_updated', (data) => {
      connectedDevices.value = data.clients
    })

    syncService.on('playback_state', (data) => {
      if (!isHost.value) {
        handleRemotePlaybackState(data.playbackState)
      }
    })

    syncService.on('seek', (data) => {
      if (!isHost.value) {
        handleRemoteSeek(data.position)
      }
    })
  }

  function resetConnectionState() {
    isConnected.value = false
    isHost.value = false
    roomCode.value = null
    connectedDevices.value = []
    connectionStatus.value = 'disconnected'
  }

  // ================================================================
  // AUTHENTICATION
  // ================================================================
  async function loginSpotify() {
    try {
      await oauth.login('spotify')
      spotifyAuth.value = true
      toast.success('Logged in to Spotify')
      return true
    } catch (error) {
      console.error('[MusicSession] Spotify login failed:', error)
      toast.error('Spotify login failed')
      return false
    }
  }

  async function loginYouTube() {
    try {
      await oauth.login('youtube')
      youtubeAuth.value = true
      toast.success('Logged in to YouTube')
      return true
    } catch (error) {
      console.error('[MusicSession] YouTube login failed:', error)
      toast.error('YouTube login failed')
      return false
    }
  }

  function logoutSpotify() {
    oauth.logout('spotify')
    spotify.disconnect()
    spotifyAuth.value = false
    if (currentProvider.value === PROVIDERS.SPOTIFY) {
      stop()
    }
  }

  function logoutYouTube() {
    oauth.logout('youtube')
    youtube.disconnect()
    youtubeAuth.value = false
    if (currentProvider.value === PROVIDERS.YOUTUBE) {
      stop()
    }
  }

  // ================================================================
  // ROOM MANAGEMENT
  // ================================================================
  async function createRoom() {
    try {
      connectionStatus.value = 'connecting'
      await syncService.connect()
      syncService.createRoom(userProfile.value.deviceName)
    } catch (error) {
      console.error('[MusicSession] Failed to create room:', error)
      connectionStatus.value = 'error'
      toast.error('Failed to create room')
    }
  }

  async function joinRoom(code) {
    try {
      connectionStatus.value = 'connecting'
      await syncService.connect()
      syncService.joinRoom(code, userProfile.value.deviceName)
    } catch (error) {
      console.error('[MusicSession] Failed to join room:', error)
      connectionStatus.value = 'error'
      toast.error('Failed to join room')
    }
  }

  function leaveRoom() {
    syncService.leaveRoom()
    resetConnectionState()
  }

  // ================================================================
  // PLAYBACK CONTROL
  // ================================================================
  
  /**
   * Play a local audio file
   */
  async function playLocalFile(file) {
    if (!canControl.value) return

    try {
      const trackInfo = {
        provider: PROVIDERS.LOCAL,
        trackId: file.name, // Use filename as ID for local files
        name: file.name.replace(/\.[^/.]+$/, ''),
        artist: 'Local File',
        duration: 0 // Will be updated after loading
      }

      // Add to queue
      addToQueue(trackInfo)
      queueIndex.value = queue.value.length - 1

      // Play through playback service
      await playbackService.play({
        ...trackInfo,
        file: file // Pass file object for local playback
      })

      currentTrack.value = trackInfo
      currentProvider.value = PROVIDERS.LOCAL
      startPositionTracking()
      
      // Broadcast if host
      broadcastPlaybackState()
      
    } catch (error) {
      console.error('[MusicSession] Failed to play local file:', error)
      toast.error('Failed to play file')
    }
  }

  /**
   * Play a track from library
   */
  async function playFromLibrary(track) {
    if (!canControl.value) return

    try {
      // If track has a file reference, load it
      const file = await mediaLibrary.getTrackFile(track.id)
      if (!file) {
        toast.error('Track not found')
        return
      }

      const trackInfo = {
        provider: PROVIDERS.LOCAL,
        trackId: track.id,
        name: track.name,
        artist: track.artist || 'Unknown Artist',
        duration: track.duration || 0,
        file: file
      }

      await playbackService.play(trackInfo)
      
      currentTrack.value = trackInfo
      currentProvider.value = PROVIDERS.LOCAL
      startPositionTracking()
      
      addToRecentlyPlayed(track)
      broadcastPlaybackState()
      
    } catch (error) {
      console.error('[MusicSession] Failed to play from library:', error)
      toast.error('Failed to play track')
    }
  }

  /**
   * Play a Spotify track
   */
  async function playSpotifyTrack(track) {
    if (!canControl.value) return

    if (!spotifyAuth.value) {
      toast.error('Please login to Spotify first')
      return
    }

    try {
      // Initialize Spotify if needed
      if (!spotify.isReady) {
        await spotify.initialize()
      }

      const trackInfo = {
        provider: PROVIDERS.SPOTIFY,
        trackId: track.uri || `spotify:track:${track.id}`,
        name: track.name,
        artist: track.artist || track.artists?.map(a => a.name).join(', '),
        duration: track.duration_ms || track.duration,
        albumArt: track.album?.images?.[0]?.url
      }

      await playbackService.play(trackInfo)
      
      currentTrack.value = trackInfo
      currentProvider.value = PROVIDERS.SPOTIFY
      startPositionTracking()
      
      broadcastPlaybackState()
      
    } catch (error) {
      console.error('[MusicSession] Failed to play Spotify track:', error)
      toast.error('Failed to play Spotify track')
    }
  }

  /**
   * Play a YouTube video
   */
  async function playYouTubeVideo(video) {
    if (!canControl.value) return

    try {
      // Initialize YouTube if needed
      if (!youtube.isReady) {
        await youtube.initialize()
      }

      const trackInfo = {
        provider: PROVIDERS.YOUTUBE,
        trackId: video.id,
        name: video.title,
        artist: video.artist || video.channelTitle,
        duration: video.duration || 0,
        thumbnail: video.thumbnail
      }

      await playbackService.play(trackInfo)
      
      currentTrack.value = trackInfo
      currentProvider.value = PROVIDERS.YOUTUBE
      startPositionTracking()
      
      broadcastPlaybackState()
      
    } catch (error) {
      console.error('[MusicSession] Failed to play YouTube video:', error)
      toast.error('Failed to play video')
    }
  }

  /**
   * Resume playback
   */
  async function resume() {
    if (!canControl.value) return
    await playbackService.resume()
    broadcastPlaybackState()
  }

  /**
   * Pause playback
   */
  async function pause() {
    if (!canControl.value) return
    await playbackService.pause()
    broadcastPlaybackState()
  }

  /**
   * Toggle play/pause
   */
  async function togglePlay() {
    if (!canControl.value) return
    await playbackService.togglePlay()
    broadcastPlaybackState()
  }

  /**
   * Seek to position (ms)
   */
  async function seek(positionMs) {
    if (!canControl.value) return
    await playbackService.seek(positionMs)
    position.value = positionMs
    
    if (isHost.value && isConnected.value) {
      syncService.sendSeek(positionMs)
    }
  }

  /**
   * Stop playback
   */
  async function stop() {
    await playbackService.stop()
    stopPositionTracking()
    currentTrack.value = null
    position.value = 0
    broadcastPlaybackState()
  }

  /**
   * Set volume (0-100)
   */
  async function setVolume(vol) {
    volume.value = vol
    await playbackService.setVolume(vol)
    savePreferences()
  }

  // ================================================================
  // QUEUE MANAGEMENT
  // ================================================================
  function addToQueue(track) {
    queue.value.push({
      ...track,
      queueId: `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    })
  }

  function removeFromQueue(index) {
    if (index >= 0 && index < queue.value.length) {
      queue.value.splice(index, 1)
      if (queueIndex.value >= index && queueIndex.value > 0) {
        queueIndex.value--
      }
    }
  }

  function clearQueue() {
    queue.value = []
    queueIndex.value = -1
  }

  async function playFromQueue(index) {
    if (!canControl.value) return
    if (index < 0 || index >= queue.value.length) return

    const track = queue.value[index]
    queueIndex.value = index

    switch (track.provider) {
      case PROVIDERS.LOCAL:
        await playFromLibrary(track)
        break
      case PROVIDERS.SPOTIFY:
        await playSpotifyTrack(track)
        break
      case PROVIDERS.YOUTUBE:
        await playYouTubeVideo(track)
        break
    }
  }

  async function playNext() {
    if (!canControl.value) return

    let nextIndex = queueIndex.value + 1

    if (shuffleMode.value && queue.value.length > 1) {
      // Pick random track (not current)
      do {
        nextIndex = Math.floor(Math.random() * queue.value.length)
      } while (nextIndex === queueIndex.value && queue.value.length > 1)
    }

    if (nextIndex >= queue.value.length) {
      if (repeatMode.value === 'all') {
        nextIndex = 0
      } else {
        // End of queue
        stop()
        return
      }
    }

    await playFromQueue(nextIndex)
  }

  async function playPrevious() {
    if (!canControl.value) return

    // If past 3 seconds, restart current track
    if (position.value > 3000) {
      await seek(0)
      return
    }

    const prevIndex = queueIndex.value - 1
    if (prevIndex >= 0) {
      await playFromQueue(prevIndex)
    } else if (repeatMode.value === 'all' && queue.value.length > 0) {
      await playFromQueue(queue.value.length - 1)
    }
  }

  function handleTrackEnd() {
    if (repeatMode.value === 'one') {
      seek(0)
      resume()
    } else {
      playNext()
    }
  }

  function toggleShuffle() {
    shuffleMode.value = !shuffleMode.value
    savePreferences()
  }

  function toggleRepeat() {
    const modes = ['off', 'all', 'one']
    const currentIndex = modes.indexOf(repeatMode.value)
    repeatMode.value = modes[(currentIndex + 1) % modes.length]
    savePreferences()
  }

  // ================================================================
  // SYNC HANDLING (FOR LISTENERS)
  // ================================================================
  async function handleRemotePlaybackState(state) {
    if (isHost.value) return

    console.log('[MusicSession] Remote playback state:', state)

    // Check if we can play this provider
    if (state.provider === PROVIDERS.SPOTIFY && !spotifyAuth.value) {
      toast.error('Login to Spotify to join this session')
      return
    }

    // Let playback service handle the sync
    // It will load the track and sync position
  }

  function handleRemoteSeek(positionMs) {
    if (isHost.value) return
    position.value = positionMs
  }

  function broadcastPlaybackState() {
    if (!isHost.value || !isConnected.value) return

    syncService.updatePlaybackState({
      provider: currentProvider.value,
      trackId: currentTrack.value?.trackId,
      trackName: currentTrack.value?.name,
      trackArtist: currentTrack.value?.artist,
      trackDuration: duration.value,
      position: position.value,
      isPlaying: isPlaying.value
    })
  }

  // ================================================================
  // LIBRARY MANAGEMENT
  // ================================================================
  async function loadLibrary() {
    try {
      library.value = await mediaLibrary.loadLibrary()
      libraryLoaded.value = true
      console.log(`[MusicSession] Loaded ${library.value.length} tracks`)
    } catch (error) {
      console.error('[MusicSession] Failed to load library:', error)
    }
  }

  async function refreshLibrary() {
    libraryLoaded.value = false
    await loadLibrary()
  }

  async function addToLibrary(file) {
    try {
      const track = await mediaLibrary.addTrack(file)
      library.value.push(track)
      return track
    } catch (error) {
      console.error('[MusicSession] Failed to add to library:', error)
      throw error
    }
  }

  // ================================================================
  // FAVORITES & PLAYLISTS
  // ================================================================
  function toggleFavorite(track) {
    const index = favorites.value.findIndex(f => f.id === track.id)
    if (index >= 0) {
      favorites.value.splice(index, 1)
    } else {
      favorites.value.push(track)
    }
    savePreferences()
  }

  function isFavorite(track) {
    return favorites.value.some(f => f.id === track.id)
  }

  function createPlaylist(name) {
    const playlist = {
      id: `playlist_${Date.now()}`,
      name: name,
      tracks: [],
      createdAt: Date.now()
    }
    playlists.value.push(playlist)
    savePreferences()
    return playlist
  }

  function addToPlaylist(playlistId, track) {
    const playlist = playlists.value.find(p => p.id === playlistId)
    if (playlist && !playlist.tracks.some(t => t.id === track.id)) {
      playlist.tracks.push(track)
      savePreferences()
    }
  }

  function removeFromPlaylist(playlistId, trackId) {
    const playlist = playlists.value.find(p => p.id === playlistId)
    if (playlist) {
      const index = playlist.tracks.findIndex(t => t.id === trackId)
      if (index >= 0) {
        playlist.tracks.splice(index, 1)
        savePreferences()
      }
    }
  }

  function deletePlaylist(playlistId) {
    const index = playlists.value.findIndex(p => p.id === playlistId)
    if (index >= 0) {
      playlists.value.splice(index, 1)
      savePreferences()
    }
  }

  // ================================================================
  // RECENTLY PLAYED
  // ================================================================
  const recentlyPlayed = ref([])

  function addToRecentlyPlayed(track) {
    // Remove if already exists
    const index = recentlyPlayed.value.findIndex(t => t.id === track.id)
    if (index >= 0) {
      recentlyPlayed.value.splice(index, 1)
    }
    
    // Add to front
    recentlyPlayed.value.unshift({
      ...track,
      playedAt: Date.now()
    })
    
    // Keep only last 50
    if (recentlyPlayed.value.length > 50) {
      recentlyPlayed.value = recentlyPlayed.value.slice(0, 50)
    }
    
    savePreferences()
  }

  // ================================================================
  // PREFERENCES
  // ================================================================
  function loadPreferences() {
    try {
      const saved = localStorage.getItem('tethersync_preferences')
      if (saved) {
        const prefs = JSON.parse(saved)
        volume.value = prefs.volume ?? 80
        shuffleMode.value = prefs.shuffleMode ?? false
        repeatMode.value = prefs.repeatMode ?? 'off'
        favorites.value = prefs.favorites ?? []
        playlists.value = prefs.playlists ?? []
        recentlyPlayed.value = prefs.recentlyPlayed ?? []
        userProfile.value.deviceName = prefs.deviceName ?? 'My Device'
      }
    } catch (error) {
      console.error('[MusicSession] Failed to load preferences:', error)
    }
  }

  function savePreferences() {
    try {
      const prefs = {
        volume: volume.value,
        shuffleMode: shuffleMode.value,
        repeatMode: repeatMode.value,
        favorites: favorites.value,
        playlists: playlists.value,
        recentlyPlayed: recentlyPlayed.value,
        deviceName: userProfile.value.deviceName
      }
      localStorage.setItem('tethersync_preferences', JSON.stringify(prefs))
    } catch (error) {
      console.error('[MusicSession] Failed to save preferences:', error)
    }
  }

  function setDeviceName(name) {
    userProfile.value.deviceName = name
    localStorage.setItem('tethersync_device_name', name)
    savePreferences()
  }

  // ================================================================
  // CLEANUP
  // ================================================================
  function dispose() {
    stopPositionTracking()
    playbackService.dispose()
    syncService.disconnect()
  }

  // ================================================================
  // RETURN PUBLIC API
  // ================================================================
  return {
    // Connection state
    connectionMode,
    isConnected,
    roomCode,
    isHost,
    connectedDevices,
    connectionStatus,
    
    // Playback state
    currentProvider,
    currentTrack,
    isPlaying,
    position,
    duration,
    volume,
    progress,
    
    // Queue
    queue,
    queueIndex,
    shuffleMode,
    repeatMode,
    
    // Sync
    syncQuality,
    
    // Library
    library,
    libraryLoaded,
    favorites,
    playlists,
    recentlyPlayed,
    
    // Auth
    spotifyAuth,
    youtubeAuth,
    
    // User
    userProfile,
    
    // Computed
    canControl,
    deviceCount,
    
    // Methods - Init
    initialize,
    dispose,
    
    // Methods - Auth
    loginSpotify,
    loginYouTube,
    logoutSpotify,
    logoutYouTube,
    
    // Methods - Room
    createRoom,
    joinRoom,
    leaveRoom,
    
    // Methods - Playback
    playLocalFile,
    playFromLibrary,
    playSpotifyTrack,
    playYouTubeVideo,
    resume,
    pause,
    togglePlay,
    seek,
    stop,
    setVolume,
    
    // Methods - Queue
    addToQueue,
    removeFromQueue,
    clearQueue,
    playFromQueue,
    playNext,
    playPrevious,
    toggleShuffle,
    toggleRepeat,
    
    // Methods - Library
    loadLibrary,
    refreshLibrary,
    addToLibrary,
    
    // Methods - Favorites & Playlists
    toggleFavorite,
    isFavorite,
    createPlaylist,
    addToPlaylist,
    removeFromPlaylist,
    deletePlaylist,
    
    // Methods - User
    setDeviceName
  }
})
