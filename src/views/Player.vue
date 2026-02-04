<template>
  <div class="player">
    <!-- Header -->
    <div class="player-header">
      <button class="back-btn" @click="handleBack">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
      </button>
      
      <!-- Sync Status Indicator -->
      <div class="sync-status">
        <div 
          class="sync-indicator"
          :class="{
            'sync-perfect': syncStatus === 'perfect',
            'sync-drift': syncStatus === 'good',
            'sync-error': syncStatus === 'poor' || syncStatus === 'stale'
          }"
        ></div>
        <span class="sync-text">{{ syncStatusText }}</span>
      </div>

      <!-- Library Button in Header (Host only) -->
      <button v-if="isHost" class="header-library-btn" @click="handleOpenLibrary">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M9 18V5l12-2v13"/>
          <circle cx="6" cy="18" r="3"/>
          <circle cx="18" cy="16" r="3"/>
        </svg>
      </button>
    </div>

    <!-- Queue Panel (Slide-in) -->
    <transition name="slide">
      <div v-if="showQueue && isHost" class="queue-panel">
        <div class="queue-header">
          <h3>Up Next</h3>
          <div class="queue-actions">
            <button class="add-music-btn" @click="handleOpenLibrary">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="12" y1="5" x2="12" y2="19"/>
                <line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
              Add
            </button>
            <button v-if="queue.length > 0" class="clear-queue-btn" @click="handleClearQueue">
              Clear
            </button>
          </div>
        </div>
        
        <div class="queue-list" v-if="queue.length > 0">
          <div 
            v-for="(track, index) in queue" 
            :key="track.id"
            class="queue-item"
            :class="{ 'now-playing': index === currentQueueIndex }"
            @click="handlePlayFromQueue(index)"
          >
            <div class="queue-item-index">
              <span v-if="index === currentQueueIndex && isPlaying" class="playing-icon">▶</span>
              <span v-else>{{ index + 1 }}</span>
            </div>
            <div class="queue-item-info">
              <div class="queue-item-name">{{ truncateTrackName(track.name) }}</div>
              <div class="queue-item-duration">{{ formatTime(track.duration) }}</div>
            </div>
            <button class="queue-item-remove" @click.stop="handleRemoveFromQueue(index)">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
        </div>
        
        <div v-else class="queue-empty">
          <p>Queue is empty</p>
          <p class="hint">Tap + to add music</p>
        </div>

        <!-- Hidden file input -->
        <input
          ref="fileInput"
          type="file"
          accept="audio/mp3,audio/aac,audio/wav,audio/*"
          multiple
          @change="handleFileSelect"
          style="display: none"
        />
      </div>
    </transition>

    <!-- Album Art Placeholder -->
    <div class="album-art" :class="{ 'compact': showQueue }">
      <div class="art-placeholder">
        <div class="sound-waves">
          <div class="wave" :style="{ height: isPlaying ? '60%' : '20%' }"></div>
          <div class="wave" :style="{ height: isPlaying ? '80%' : '30%' }"></div>
          <div class="wave" :style="{ height: isPlaying ? '100%' : '40%' }"></div>
          <div class="wave" :style="{ height: isPlaying ? '70%' : '25%' }"></div>
          <div class="wave" :style="{ height: isPlaying ? '90%' : '35%' }"></div>
        </div>
      </div>
    </div>

    <!-- Track Info -->
    <div class="track-info">
      <h1 class="track-title">{{ trackName }}</h1>
      <p class="track-artist">{{ formatTime(trackDuration) }}</p>
      <p v-if="queue.length > 1" class="track-queue-info">{{ currentQueueIndex + 1 }} of {{ queue.length }}</p>
    </div>

    <!-- Progress Bar -->
    <div class="progress-section">
      <div class="progress-bar">
        <div 
          class="progress-fill"
          :style="{ width: `${playbackProgress}%` }"
        ></div>
        <div 
          class="progress-thumb"
          :style="{ left: `${playbackProgress}%` }"
        ></div>
      </div>
      <div class="progress-time">
        <span>{{ formatTime(playbackPosition) }}</span>
        <span>{{ formatTime(trackDuration) }}</span>
      </div>
    </div>

    <!-- Playback Controls (Host Only) -->
    <div class="controls" v-if="isHost">
      <!-- Shuffle Button -->
      <button
        class="control-btn secondary"
        :class="{ 'active-mode': shuffleMode }"
        @click="handleToggleShuffle"
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <polyline points="16 3 21 3 21 8"/>
          <line x1="4" y1="20" x2="21" y2="3"/>
          <polyline points="21 16 21 21 16 21"/>
          <line x1="15" y1="15" x2="21" y2="21"/>
          <line x1="4" y1="4" x2="9" y2="9"/>
        </svg>
      </button>

      <button
        class="control-btn secondary"
        @click="handlePrevious"
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
          <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/>
        </svg>
      </button>

      <button
        class="control-btn primary"
        @click="handlePlayPause"
      >
        <svg v-if="!isPlaying" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
          <polygon points="5 3 19 12 5 21 5 3"/>
        </svg>
        <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
          <rect x="6" y="4" width="4" height="16"/>
          <rect x="14" y="4" width="4" height="16"/>
        </svg>
      </button>

      <button
        class="control-btn secondary"
        @click="handleNext"
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
          <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/>
        </svg>
      </button>

      <!-- Queue Button -->
      <button
        class="control-btn secondary"
        :class="{ 'active-mode': showQueue }"
        @click="showQueue = !showQueue"
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <line x1="8" y1="6" x2="21" y2="6"/>
          <line x1="8" y1="12" x2="21" y2="12"/>
          <line x1="8" y1="18" x2="21" y2="18"/>
          <line x1="3" y1="6" x2="3.01" y2="6"/>
          <line x1="3" y1="12" x2="3.01" y2="12"/>
          <line x1="3" y1="18" x2="3.01" y2="18"/>
        </svg>
        <span v-if="queue.length > 0" class="control-badge">{{ queue.length }}</span>
      </button>
    </div>

    <!-- Client Controls -->
    <div class="controls" v-else>
      <div class="client-playback-indicator">
        <div class="playing-indicator" :class="{ 'active': isPlaying }">
          <span></span>
          <span></span>
          <span></span>
        </div>
        <p v-if="isPlaying">Music is playing</p>
        <p v-else>Waiting for host...</p>
      </div>
    </div>

    <!-- Hidden file input -->
    <input
      ref="fileInputFloating"
      type="file"
      accept="audio/mp3,audio/aac,audio/wav,audio/*"
      multiple
      @change="handleFileSelect"
      style="display: none"
    />

    <!-- Music Library Panel -->
    <transition name="slide-up">
      <div v-if="showLibrary && isHost" class="library-panel">
        <div class="library-header">
          <button class="close-btn" @click="showLibrary = false">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
          <h3>Music Library</h3>
          <span class="track-count">{{ library.length }} tracks</span>
        </div>
        
        <div class="library-search">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"/>
            <line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input 
            type="text" 
            v-model="librarySearch" 
            placeholder="Search music..."
            @input="filterLibrary"
          />
        </div>

        <div class="library-list" v-if="filteredLibrary.length > 0">
          <div 
            v-for="track in filteredLibrary" 
            :key="track.id"
            class="library-item"
            @click="handlePlayFromLibrary(track)"
          >
            <div class="library-item-art">🎵</div>
            <div class="library-item-info">
              <div class="library-item-name">{{ truncateTrackName(track.name) }}</div>
              <div class="library-item-artist">{{ track.artist || 'Unknown Artist' }}</div>
            </div>
            <button class="library-item-add" @click.stop="handleAddToQueue(track)">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="12" y1="5" x2="12" y2="19"/>
                <line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
            </button>
          </div>
        </div>
        
        <div v-else-if="!libraryLoaded" class="library-loading">
          <div class="spinner"></div>
          <p>Loading music library...</p>
        </div>
        
        <div v-else class="library-empty">
          <p>No music found</p>
          <p class="hint">{{ librarySearch ? 'Try a different search' : 'Grant permission and tap refresh' }}</p>
          <button class="refresh-btn" @click="refreshLibrary">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="23 4 23 10 17 10"/>
              <polyline points="1 20 1 14 7 14"/>
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
            </svg>
            Refresh Library
          </button>
        </div>
      </div>
    </transition>

    <!-- Device Count -->
    <div class="device-count">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
        <circle cx="9" cy="7" r="4"/>
        <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
        <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
      </svg>
      <span>{{ deviceCount + 1 }} {{ deviceCount === 0 ? 'device' : 'devices' }} synced</span>
    </div>

    <!-- Client Mode Indicator -->
    <transition name="fade">
      <div v-if="isClient" class="client-notice">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="16" x2="12" y2="12"/>
          <line x1="12" y1="8" x2="12.01" y2="8"/>
        </svg>
        <span>Host controls playback</span>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '@/stores/sessionStore'

const router = useRouter()
const sessionStore = useSessionStore()

const fileInput = ref(null)
const fileInputFloating = ref(null)
const showQueue = ref(false)
const showLibrary = ref(false)
const librarySearch = ref('')

// Computed
const isHost = computed(() => sessionStore.isHost)
const isClient = computed(() => sessionStore.isClient)
const isPlaying = computed(() => sessionStore.isPlaying)
const playbackPosition = computed(() => sessionStore.playbackPosition)
const playbackProgress = computed(() => sessionStore.playbackProgress)
const deviceCount = computed(() => sessionStore.deviceCount)
const currentTrack = computed(() => sessionStore.currentTrack)
const syncStatus = computed(() => sessionStore.syncStatus)
const queue = computed(() => sessionStore.queue)
const currentQueueIndex = computed(() => sessionStore.currentQueueIndex)

const trackName = computed(() => {
  const name = currentTrack.value?.name || 'Unknown Track'
  return truncateTrackName(name)
})
const trackDuration = computed(() => currentTrack.value?.duration || 0)

const canGoNext = computed(() => currentQueueIndex.value < queue.value.length - 1 || shuffleMode.value)
const canGoPrevious = computed(() => currentQueueIndex.value > 0 || playbackPosition.value > 3)

const shuffleMode = computed(() => sessionStore.shuffleMode)
const library = computed(() => sessionStore.library)
const libraryLoaded = computed(() => sessionStore.libraryLoaded)

const filteredLibrary = computed(() => {
  if (!librarySearch.value) return library.value
  return sessionStore.searchLibrary(librarySearch.value)
})

const syncStatusText = computed(() => {
  const statusMap = {
    'perfect': 'Perfect Sync',
    'good': 'Synced',
    'poor': 'Drift Detected',
    'stale': 'Sync Lost',
    'unknown': 'Syncing...'
  }
  return statusMap[syncStatus.value] || 'Unknown'
})

// Load library on mount (host only)
onMounted(async () => {
  if (sessionStore.isHost && !sessionStore.libraryLoaded) {
    await sessionStore.loadMusicLibrary()
  }
})

// Methods
function truncateTrackName(name) {
  if (!name) return 'Unknown Track'
  // Remove file extension
  const baseName = name.replace(/\.[^/.]+$/, '')
  // Truncate if too long
  if (baseName.length > 25) {
    return baseName.substring(0, 22) + '...'
  }
  return baseName
}

function triggerFileInput() {
  if (showQueue.value) {
    fileInput.value?.click()
  } else {
    fileInputFloating.value?.click()
  }
}

async function handleFileSelect(event) {
  const files = event.target.files
  if (!files || files.length === 0) return

  for (const file of files) {
    try {
      // If no track is playing, load and play immediately
      if (!currentTrack.value) {
        await sessionStore.loadAudioFile(file)
      } else {
        // Add to queue
        await sessionStore.addToQueue(file)
      }
    } catch (error) {
      console.error('Failed to add track:', error)
    }
  }
  
  // Reset file input
  event.target.value = ''
}

function handlePlayPause() {
  if (!isHost.value) return

  if (isPlaying.value) {
    sessionStore.pausePlayback()
  } else {
    sessionStore.startPlayback()
  }
}

async function handlePrevious() {
  if (!isHost.value) return
  await sessionStore.playPrevious()
}

async function handleNext() {
  if (!isHost.value) return
  await sessionStore.playNext()
}

async function handlePlayFromQueue(index) {
  if (!isHost.value) return
  await sessionStore.playFromQueue(index)
  // Auto-start playback after a short delay
  setTimeout(() => sessionStore.startPlayback(), 500)
}

function handleRemoveFromQueue(index) {
  if (!isHost.value) return
  sessionStore.removeFromQueue(index)
}

function handleClearQueue() {
  if (!isHost.value) return
  sessionStore.clearQueue()
}

function handleToggleShuffle() {
  sessionStore.toggleShuffle()
}

async function handleOpenLibrary() {
  showLibrary.value = true
  if (!sessionStore.libraryLoaded) {
    await sessionStore.loadMusicLibrary()
  }
}

async function handlePlayFromLibrary(track) {
  showLibrary.value = false
  await sessionStore.playTrackFromLibrary(track)
}

async function handleAddToQueue(track) {
  await sessionStore.addLibraryTrackToQueue(track)
}

function filterLibrary() {
  // This is handled by the computed property
}

async function refreshLibrary() {
  // Force reload the library
  sessionStore.libraryLoaded = false
  sessionStore.library = []
  await sessionStore.loadMusicLibrary()
}

function handleBack() {
  // Do NOT stop playback when navigating back
  // Playback continues in background via sessionStore
  router.push('/waiting-room')
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

onUnmounted(() => {
  // Do NOT cleanup playback here - sessionStore manages playback
  console.log('[Player] Component unmounted - playback continues')
})
</script>

<style scoped>
.player {
  width: 100%;
  height: 100%;
  background: #0a0a0a !important;
  background: linear-gradient(180deg, #1a1a1a 0%, #0a0a0a 100%) !important;
  color: #ffffff !important;
  display: flex;
  flex-direction: column;
  padding: 24px;
  padding-top: calc(24px + env(safe-area-inset-top, 0));
}

/* Header */
.player-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 32px;
}

.back-btn {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(145deg, #2a2a2a 0%, #1a1a1a 100%);
  border-radius: 50%;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.05);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}

.back-btn:hover {
  background: linear-gradient(145deg, #333333 0%, #222222 100%);
  transform: scale(1.05);
}

.back-btn:active {
  background: linear-gradient(145deg, #222222 0%, #1a1a1a 100%);
  transform: scale(0.95);
}

.back-btn svg {
  width: 20px;
  height: 20px;
}

.sync-status {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  background: linear-gradient(145deg, #2a2a2a 0%, #1a1a1a 100%);
  border-radius: 25px;
  border: 1px solid rgba(255, 255, 255, 0.05);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
}

.sync-text {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: #ffffff;
}

/* Album Art */
.album-art {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 32px;
  max-height: 400px;
}

.art-placeholder {
  width: 100%;
  max-width: 280px;
  aspect-ratio: 1;
  background: linear-gradient(145deg, #222222 0%, #1a1a1a 50%, #151515 100%);
  border-radius: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 
    0 20px 60px rgba(0, 0, 0, 0.5),
    0 0 80px rgba(0, 255, 136, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.03);
}

.sound-waves {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 120px;
}

.wave {
  width: 8px;
  background: #00ff88;
  border-radius: 4px;
  transition: height 0.3s ease;
}

.wave:nth-child(1) { animation-delay: 0s; }
.wave:nth-child(2) { animation-delay: 0.1s; }
.wave:nth-child(3) { animation-delay: 0.2s; }
.wave:nth-child(4) { animation-delay: 0.15s; }
.wave:nth-child(5) { animation-delay: 0.05s; }

/* Track Info */
.track-info {
  text-align: center;
  margin-bottom: 32px;
}

.track-title {
  font-size: 24px;
  font-weight: 700;
  margin-bottom: 8px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: #ffffff;
}

.track-artist {
  font-size: 16px;
  color: #a0a0a0;
}

/* Progress Section */
.progress-section {
  margin-bottom: 32px;
  padding: 0 8px;
}

.progress-bar {
  height: 8px;
  background: linear-gradient(145deg, #1a1a1a 0%, #222222 100%);
  border-radius: 10px;
  position: relative;
  margin-bottom: 12px;
  overflow: visible;
  box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.3);
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #00ff88 0%, #00cc6a 100%);
  border-radius: 10px;
  transition: width 0.1s linear;
  position: relative;
  box-shadow: 0 0 12px rgba(0, 255, 136, 0.4);
}

.progress-thumb {
  width: 18px;
  height: 18px;
  background: linear-gradient(145deg, #ffffff 0%, #e0e0e0 100%);
  border-radius: 50%;
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%);
  box-shadow: 
    0 2px 8px rgba(0, 0, 0, 0.3),
    0 0 12px rgba(0, 255, 136, 0.3);
  transition: left 0.1s linear;
  border: 2px solid #00ff88;
}

.progress-time {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #666666;
}

/* Controls */
.controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
  margin-bottom: 32px;
  padding: 16px 0;
}

.control-btn {
  width: 56px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  color: #ffffff;
  border: none;
  cursor: pointer;
}

.control-btn.primary {
  width: 72px;
  height: 72px;
  background: linear-gradient(135deg, #00ff88 0%, #00cc6a 50%, #00aa55 100%);
  box-shadow: 
    0 4px 20px rgba(0, 255, 136, 0.4),
    0 0 40px rgba(0, 255, 136, 0.2),
    inset 0 1px 0 rgba(255, 255, 255, 0.2);
  color: #000000;
}

.control-btn.primary:hover {
  transform: scale(1.05);
  box-shadow: 
    0 6px 28px rgba(0, 255, 136, 0.5),
    0 0 50px rgba(0, 255, 136, 0.3),
    inset 0 1px 0 rgba(255, 255, 255, 0.2);
}

.control-btn.primary:active {
  background: linear-gradient(135deg, #00cc6a 0%, #00aa55 50%, #008844 100%);
  transform: scale(0.95);
}

.control-btn.primary svg {
  width: 28px;
  height: 28px;
}

.control-btn.secondary {
  background: linear-gradient(145deg, #2a2a2a 0%, #1a1a1a 100%);
  box-shadow: 
    0 4px 12px rgba(0, 0, 0, 0.3),
    inset 0 1px 0 rgba(255, 255, 255, 0.05);
  position: relative;
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.control-btn.secondary:hover {
  background: linear-gradient(145deg, #333333 0%, #222222 100%);
  transform: scale(1.05);
}

.control-btn.secondary:active {
  background: linear-gradient(145deg, #222222 0%, #1a1a1a 100%);
  transform: scale(0.95);
}

.control-btn.secondary svg {
  width: 22px;
  height: 22px;
}

.control-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  transform: none;
}

/* Device Count */
.device-count {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 14px 24px;
  background: linear-gradient(145deg, #2a2a2a 0%, #1a1a1a 100%);
  border-radius: 30px;
  align-self: center;
  font-size: 14px;
  color: #a0a0a0;
  border: 1px solid rgba(255, 255, 255, 0.05);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
}

.device-count svg {
  width: 18px;
  height: 18px;
}

/* Client Notice */
.client-notice {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  background: #2a2a2a;
  border: 1px solid #404040;
  border-radius: 20px;
  font-size: 13px;
  color: #a0a0a0;
}

.client-notice svg {
  width: 16px;
  height: 16px;
}

/* Client Playback Indicator */
.client-playback-indicator {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.client-playback-indicator p {
  font-size: 14px;
  color: #a0a0a0;
}

.playing-indicator {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 24px;
  background: #1a1a1a;
  border-radius: 50%;
  width: 80px;
  height: 80px;
}

.playing-indicator span {
  width: 6px;
  height: 20px;
  background: #404040;
  border-radius: 3px;
  transition: all 0.3s ease;
}

.playing-indicator.active span {
  background: #00ff88;
  animation: soundBar 0.8s ease-in-out infinite;
}

.playing-indicator.active span:nth-child(1) {
  animation-delay: 0s;
}

.playing-indicator.active span:nth-child(2) {
  animation-delay: 0.2s;
}

.playing-indicator.active span:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes soundBar {
  0%, 100% { height: 20px; }
  50% { height: 35px; }
}

/* Queue Toggle Button */
.queue-toggle-btn {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #1a1a1a;
  border-radius: 10px;
  position: relative;
  color: #fff;
}

.queue-toggle-btn svg {
  width: 20px;
  height: 20px;
}

.queue-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  background: #00ff88;
  color: #000;
  font-size: 10px;
  font-weight: 700;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Queue Panel */
.queue-panel {
  position: absolute;
  top: 80px;
  left: 16px;
  right: 16px;
  max-height: 50vh;
  background: #1a1a1a;
  border-radius: 16px;
  z-index: 100;
  display: flex;
  flex-direction: column;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5);
  border: 1px solid #333;
  overflow: hidden;
}

.queue-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  border-bottom: 1px solid #333;
}

.queue-header h3 {
  font-size: 16px;
  font-weight: 700;
  color: #fff;
  margin: 0;
}

.queue-actions {
  display: flex;
  gap: 8px;
}

.add-music-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  background: #00ff88;
  color: #000;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
}

.add-music-btn svg {
  width: 14px;
  height: 14px;
}

.clear-queue-btn {
  padding: 8px 12px;
  background: #333;
  color: #888;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
}

.queue-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
}

.queue-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 10px;
  cursor: pointer;
  transition: background 0.15s ease;
}

.queue-item:active {
  background: #2a2a2a;
}

.queue-item.now-playing {
  background: rgba(0, 255, 136, 0.1);
  border: 1px solid rgba(0, 255, 136, 0.3);
}

.queue-item-index {
  width: 24px;
  text-align: center;
  font-size: 12px;
  color: #666;
  flex-shrink: 0;
}

.queue-item.now-playing .queue-item-index {
  color: #00ff88;
}

.playing-icon {
  color: #00ff88;
  font-size: 10px;
}

.queue-item-info {
  flex: 1;
  min-width: 0;
}

.queue-item-name {
  font-size: 14px;
  font-weight: 500;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.queue-item-duration {
  font-size: 12px;
  color: #666;
  margin-top: 2px;
}

.queue-item-remove {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  color: #666;
  border-radius: 8px;
  flex-shrink: 0;
}

.queue-item-remove:active {
  background: #333;
  color: #ff4444;
}

.queue-item-remove svg {
  width: 16px;
  height: 16px;
}

.queue-empty {
  padding: 32px;
  text-align: center;
  color: #666;
}

.queue-empty .hint {
  font-size: 12px;
  color: #555;
  margin-top: 4px;
}

/* Album Art Compact */
.album-art.compact {
  max-height: 200px;
}

.album-art.compact .art-placeholder {
  max-width: 180px;
}

/* Track Queue Info */
.track-queue-info {
  font-size: 12px;
  color: #00ff88;
  margin-top: 4px;
}

/* Active Mode Styling for Shuffle & Queue buttons */
.control-btn.secondary.active-mode {
  background: linear-gradient(145deg, rgba(0, 255, 136, 0.2) 0%, rgba(0, 200, 100, 0.15) 100%);
  border: 2px solid rgba(0, 255, 136, 0.5);
  box-shadow: 
    0 4px 16px rgba(0, 255, 136, 0.25),
    0 0 20px rgba(0, 255, 136, 0.15),
    inset 0 1px 0 rgba(0, 255, 136, 0.1);
}

.control-btn.secondary.active-mode svg {
  stroke: #00ff88;
  filter: drop-shadow(0 0 4px rgba(0, 255, 136, 0.5));
}

.control-badge {
  position: absolute;
  top: -6px;
  right: -6px;
  background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
  color: #000;
  font-size: 11px;
  font-weight: 700;
  min-width: 20px;
  height: 20px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 5px;
  box-shadow: 0 2px 8px rgba(0, 255, 136, 0.4);
}

/* Header Library Button */
.header-library-btn {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
  border-radius: 50%;
  color: #000;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 
    0 4px 16px rgba(0, 255, 136, 0.3),
    inset 0 1px 0 rgba(255, 255, 255, 0.2);
}

.header-library-btn:hover {
  transform: scale(1.08);
  box-shadow: 
    0 6px 20px rgba(0, 255, 136, 0.4),
    inset 0 1px 0 rgba(255, 255, 255, 0.2);
}

.header-library-btn:active {
  transform: scale(0.95);
  opacity: 0.9;
}

.header-library-btn svg {
  width: 22px;
  height: 22px;
}

/* Floating Actions */
.floating-actions {
  position: fixed;
  bottom: 120px;
  right: 24px;
  z-index: 50;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.floating-btn {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
}

.floating-btn svg {
  width: 22px;
  height: 22px;
}

.floating-btn.library-btn {
  background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
  color: #000;
}

.floating-btn.add-btn {
  background: #2a2a2a;
  color: #fff;
}

/* Library Panel */
.library-panel {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: #0a0a0a;
  z-index: 200;
  display: flex;
  flex-direction: column;
}

.library-header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px 24px;
  border-bottom: 1px solid #222;
}

.library-header h3 {
  flex: 1;
  font-size: 20px;
  font-weight: 700;
  color: #fff;
  margin: 0;
}

.track-count {
  font-size: 12px;
  color: #666;
}

.close-btn {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #1a1a1a;
  border-radius: 10px;
  color: #fff;
}

.close-btn svg {
  width: 20px;
  height: 20px;
}

.library-search {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 16px 24px;
  padding: 12px 16px;
  background: #1a1a1a;
  border-radius: 12px;
}

.library-search svg {
  width: 20px;
  height: 20px;
  stroke: #666;
  flex-shrink: 0;
}

.library-search input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  color: #fff;
  font-size: 16px;
}

.library-search input::placeholder {
  color: #666;
}

.library-list {
  flex: 1;
  overflow-y: auto;
  padding: 0 16px 16px;
}

.library-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
  transition: background 0.15s ease;
}

.library-item:active {
  background: #1a1a1a;
}

.library-item-art {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #333 0%, #222 100%);
  border-radius: 8px;
  font-size: 24px;
  flex-shrink: 0;
}

.library-item-info {
  flex: 1;
  min-width: 0;
}

.library-item-name {
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.library-item-artist {
  font-size: 12px;
  color: #888;
  margin-top: 2px;
}

.library-item-add {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #222;
  border-radius: 50%;
  color: #00ff88;
  flex-shrink: 0;
}

.library-item-add svg {
  width: 18px;
  height: 18px;
}

.library-item-add:active {
  background: #00ff88;
  color: #000;
}

.library-loading,
.library-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  color: #666;
}

.library-empty .hint {
  font-size: 12px;
  color: #555;
  margin-bottom: 8px;
}

.refresh-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 24px;
  background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
  color: #000;
  border-radius: 30px;
  font-size: 14px;
  font-weight: 600;
  transition: all 0.2s ease;
  box-shadow: 0 4px 16px rgba(0, 255, 136, 0.3);
}

.refresh-btn:active {
  transform: scale(0.95);
}

.refresh-btn svg {
  width: 18px;
  height: 18px;
}

.spinner {
  width: 32px;
  height: 32px;
  border: 3px solid #333;
  border-top-color: #00ff88;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Slide Up Transition */
.slide-up-enter-active,
.slide-up-leave-active {
  transition: all 0.3s ease;
}

.slide-up-enter-from,
.slide-up-leave-to {
  opacity: 0;
  transform: translateY(100%);
}

/* Slide Transition */
.slide-enter-active,
.slide-leave-active {
  transition: all 0.3s ease;
}

.slide-enter-from,
.slide-leave-to {
  opacity: 0;
  transform: translateY(-20px);
}

/* Transitions */
.fade-enter-active,
.fade-leave-active {
  transition: all 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translate(-50%, 10px);
}
</style>
