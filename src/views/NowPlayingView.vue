<template>
  <div class="now-playing">
    <!-- Header -->
    <div class="np-header">
      <button class="close-btn" @click="goBack">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>
      
      <div class="np-header-info">
        <span class="playing-from">{{ playingFrom }}</span>
      </div>
      
      <button class="menu-btn" @click="showMenu = true">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="5" r="2"/>
          <circle cx="12" cy="12" r="2"/>
          <circle cx="12" cy="19" r="2"/>
        </svg>
      </button>
    </div>

    <!-- Album Art -->
    <div class="album-art-container">
      <div class="album-art" :class="{ 'is-playing': isPlaying }">
        <div class="art-gradient"></div>
        <div class="art-content">
          <span>🎵</span>
        </div>
      </div>
    </div>

    <!-- Track Info -->
    <div class="track-info">
      <div class="track-details">
        <h1 class="track-title">{{ currentTrackName }}</h1>
        <p class="track-artist">{{ currentTrackArtist }}</p>
      </div>
      <button 
        class="favorite-btn" 
        :class="{ 'is-favorite': isFavorite }"
        @click="toggleFavorite"
      >
        <svg v-if="isFavorite" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
        </svg>
        <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
        </svg>
      </button>
    </div>

    <!-- Progress Bar -->
    <div class="progress-section">
      <div 
        class="progress-bar" 
        ref="progressBar"
        @click="seekTo"
        @touchstart="startSeek"
        @touchmove="onSeek"
        @touchend="endSeek"
      >
        <div class="progress-fill" :style="{ width: `${progress}%` }"></div>
        <div class="progress-thumb" :style="{ left: `${progress}%` }"></div>
      </div>
      <div class="progress-times">
        <span>{{ formatTime(currentPosition) }}</span>
        <span>{{ formatTime(totalDuration) }}</span>
      </div>
    </div>

    <!-- Playback Controls -->
    <div class="playback-controls" :class="{ 'controls-disabled': isClient }">
      <button 
        class="control-btn mode-btn" 
        :class="{ 'active': shuffleMode, 'disabled': isClient }"
        :disabled="isClient"
        @click="toggleShuffle"
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="16 3 21 3 21 8"/>
          <line x1="4" y1="20" x2="21" y2="3"/>
          <polyline points="21 16 21 21 16 21"/>
          <line x1="15" y1="15" x2="21" y2="21"/>
          <line x1="4" y1="4" x2="9" y2="9"/>
        </svg>
      </button>

      <button class="control-btn nav-btn" :class="{ 'disabled': isClient }" :disabled="isClient" @click="playPrevious">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
          <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/>
        </svg>
      </button>

      <button class="control-btn play-btn" :class="{ 'disabled': isClient }" :disabled="isClient" @click="togglePlayPause">
        <svg v-if="!isPlaying" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
          <polygon points="5 3 19 12 5 21 5 3"/>
        </svg>
        <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
          <rect x="6" y="4" width="4" height="16"/>
          <rect x="14" y="4" width="4" height="16"/>
        </svg>
      </button>

      <button class="control-btn nav-btn" :class="{ 'disabled': isClient }" :disabled="isClient" @click="playNext">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
          <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/>
        </svg>
      </button>

      <button 
        class="control-btn mode-btn" 
        :class="{ 'active': repeatMode !== 'off', 'disabled': isClient }"
        :disabled="isClient"
        @click="toggleRepeat"
      >
        <svg v-if="repeatMode === 'one'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="17 1 21 5 17 9"/>
          <path d="M3 11V9a4 4 0 0 1 4-4h14"/>
          <polyline points="7 23 3 19 7 15"/>
          <path d="M21 13v2a4 4 0 0 1-4 4H3"/>
          <text x="12" y="14" font-size="7" fill="currentColor" stroke="none" text-anchor="middle">1</text>
        </svg>
        <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="17 1 21 5 17 9"/>
          <path d="M3 11V9a4 4 0 0 1 4-4h14"/>
          <polyline points="7 23 3 19 7 15"/>
          <path d="M21 13v2a4 4 0 0 1-4 4H3"/>
        </svg>
      </button>
    </div>

    <!-- Client Notice -->
    <div v-if="isClient" class="client-notice">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="10"/>
        <line x1="12" y1="16" x2="12" y2="12"/>
        <line x1="12" y1="8" x2="12.01" y2="8"/>
      </svg>
      <span>Host controls playback</span>
    </div>

    <!-- Extra Controls -->
    <div class="extra-controls">
      <button class="extra-btn" @click="showLyrics = true">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M9 18V5l12-2v13"/>
          <circle cx="6" cy="18" r="3"/>
          <circle cx="18" cy="16" r="3"/>
        </svg>
        <span>Lyrics</span>
      </button>

      <button class="extra-btn" @click="showQueue = true">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="8" y1="6" x2="21" y2="6"/>
          <line x1="8" y1="12" x2="21" y2="12"/>
          <line x1="8" y1="18" x2="21" y2="18"/>
          <line x1="3" y1="6" x2="3.01" y2="6"/>
          <line x1="3" y1="12" x2="3.01" y2="12"/>
          <line x1="3" y1="18" x2="3.01" y2="18"/>
        </svg>
        <span>Queue</span>
        <span v-if="queueLength > 0" class="badge">{{ queueLength }}</span>
      </button>

      <button v-if="isSyncing" class="extra-btn sync-btn">
        <div class="sync-pulse"></div>
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
          <circle cx="12" cy="12" r="3"/>
        </svg>
        <span>{{ syncDeviceCount }} Synced</span>
      </button>
    </div>

    <!-- Queue Panel Component -->
    <QueuePanel :isOpen="showQueue" @close="showQueue = false" />

    <!-- Track Menu -->
    <Teleport to="body">
      <transition name="fade">
        <div v-if="showMenu" class="menu-overlay" @click.self="showMenu = false">
          <div class="menu-panel">
            <div class="menu-track">
              <div class="menu-art">🎵</div>
              <div class="menu-info">
                <span class="menu-name">{{ currentTrackName }}</span>
                <span class="menu-artist">{{ currentTrackArtist }}</span>
              </div>
            </div>
            <div class="menu-options">
              <button class="menu-option" @click="addToPlaylist">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="12" y1="5" x2="12" y2="19"/>
                  <line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                <span>Add to Playlist</span>
              </button>
              <button class="menu-option" @click="goToArtist">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                  <circle cx="12" cy="7" r="4"/>
                </svg>
                <span>Go to Artist</span>
              </button>
              <button class="menu-option" @click="goToAlbum">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10"/>
                  <circle cx="12" cy="12" r="3"/>
                </svg>
                <span>Go to Album</span>
              </button>
              <button class="menu-option" @click="shareTrack">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="18" cy="5" r="3"/>
                  <circle cx="6" cy="12" r="3"/>
                  <circle cx="18" cy="19" r="3"/>
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/>
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
                </svg>
                <span>Share</span>
              </button>
            </div>
            <button class="menu-close" @click="showMenu = false">Cancel</button>
          </div>
        </div>
      </transition>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '@/stores/sessionStore'
import QueuePanel from '@/components/QueuePanel.vue'

const router = useRouter()
const sessionStore = useSessionStore()

const showQueue = ref(false)
const showMenu = ref(false)
const showLyrics = ref(false)
const isSeeking = ref(false)
const progressBar = ref(null)

// Computed from store
const isPlaying = computed(() => sessionStore.isPlaying)
const isClient = computed(() => sessionStore.isClient)
const currentTrack = computed(() => sessionStore.currentTrack || sessionStore.queue?.[sessionStore.currentQueueIndex])
const currentTrackName = computed(() => {
  const name = currentTrack.value?.name || 'No Track'
  return name.replace(/\.[^/.]+$/, '')
})
const currentTrackArtist = computed(() => currentTrack.value?.artist || 'Unknown Artist')
const currentPosition = computed(() => sessionStore.playbackPosition || 0)
const totalDuration = computed(() => sessionStore.trackDuration || currentTrack.value?.duration || 0)
const progress = computed(() => totalDuration.value > 0 ? (currentPosition.value / totalDuration.value) * 100 : 0)
const shuffleMode = computed(() => sessionStore.shuffleMode)
const repeatMode = computed(() => sessionStore.repeatMode || 'off')
const queue = computed(() => sessionStore.queue || [])
const currentQueueIndex = computed(() => sessionStore.currentQueueIndex || 0)
const queueLength = computed(() => queue.value.length)
const upNext = computed(() => queue.value.slice(currentQueueIndex.value + 1))
const isSyncing = computed(() => sessionStore.connectionState === 'connected')
const syncDeviceCount = computed(() => (sessionStore.connectedDevices?.length || 0) + 1)
const isFavorite = computed(() => {
  return sessionStore.favorites?.some(f => f.id === currentTrack.value?.id) || false
})

const playingFrom = computed(() => {
  if (isSyncing.value) return sessionStore.isHost ? 'Hosting Session' : 'Synced Session'
  return 'Playing from Library'
})

function goBack() {
  router.back()
}

function togglePlayPause() {
  if (isClient.value) return // Clients cannot control playback
  sessionStore.togglePlayback()
}

function playPrevious() {
  if (isClient.value) return // Clients cannot control playback
  sessionStore.playPrevious()
}

function playNext() {
  if (isClient.value) return // Clients cannot control playback
  sessionStore.playNext()
}

function toggleShuffle() {
  if (isClient.value) return // Clients cannot control playback
  sessionStore.toggleShuffleMode()
}

function toggleRepeat() {
  if (isClient.value) return // Clients cannot control playback
  const modes = ['off', 'all', 'one']
  const idx = modes.indexOf(repeatMode.value)
  const next = modes[(idx + 1) % modes.length]
  if (sessionStore.setRepeatMode) {
    sessionStore.setRepeatMode(next)
  }
}

function toggleFavorite() {
  if (currentTrack.value && sessionStore.toggleFavorite) {
    sessionStore.toggleFavorite(currentTrack.value)
  }
}

function seekTo(event) {
  if (isClient.value) return // Clients cannot seek
  if (!progressBar.value || !totalDuration.value) return
  const rect = progressBar.value.getBoundingClientRect()
  const percent = (event.clientX - rect.left) / rect.width
  const newTime = Math.max(0, Math.min(1, percent)) * totalDuration.value
  sessionStore.seekTo(newTime)
}

function startSeek(event) {
  if (isClient.value) return // Clients cannot seek
  isSeeking.value = true
}

function onSeek(event) {
  if (isClient.value) return // Clients cannot seek
  if (!isSeeking.value || !progressBar.value) return
  const touch = event.touches[0]
  const rect = progressBar.value.getBoundingClientRect()
  const percent = (touch.clientX - rect.left) / rect.width
  // Visual feedback only during drag
}

function endSeek(event) {
  if (isClient.value) return // Clients cannot seek
  if (!isSeeking.value || !progressBar.value) return
  const touch = event.changedTouches[0]
  const rect = progressBar.value.getBoundingClientRect()
  const percent = (touch.clientX - rect.left) / rect.width
  const newTime = Math.max(0, Math.min(1, percent)) * totalDuration.value
  sessionStore.seekTo(newTime)
  isSeeking.value = false
}

function playFromQueue(index) {
  if (isClient.value) return // Clients cannot control playback
  if (sessionStore.playFromQueue) {
    sessionStore.playFromQueue(index)
  }
  showQueue.value = false
}

function removeFromQueue(index) {
  if (isClient.value) return // Clients cannot modify queue
  if (sessionStore.removeFromQueue) {
    sessionStore.removeFromQueue(index)
  }
}

function truncateName(name) {
  if (!name) return ''
  const baseName = name.replace(/\.[^/.]+$/, '')
  return baseName.length > 30 ? baseName.substring(0, 30) + '...' : baseName
}

function formatTime(seconds) {
  if (!seconds || isNaN(seconds)) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function addToPlaylist() {
  showMenu.value = false
  // TODO: implement
}

function goToArtist() {
  showMenu.value = false
  if (currentTrackArtist.value) {
    router.push({ path: '/library/artist', query: { name: currentTrackArtist.value } })
  }
}

function goToAlbum() {
  showMenu.value = false
  const album = currentTrack.value?.album
  if (album) {
    router.push({ path: '/library/album', query: { name: album } })
  }
}

function shareTrack() {
  showMenu.value = false
  // TODO: implement
}
</script>

<style scoped>
.now-playing {
  min-height: 100vh;
  padding: 16px;
  padding-top: calc(16px + env(safe-area-inset-top, 0));
  padding-bottom: 40px;
  background: linear-gradient(180deg, #1a1a2e 0%, #0a0a0a 100%);
  color: #fff;
  display: flex;
  flex-direction: column;
}

/* Header */
.np-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.close-btn, .menu-btn {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #888;
}

.close-btn svg, .menu-btn svg {
  width: 24px;
  height: 24px;
}

.np-header-info {
  flex: 1;
  text-align: center;
}

.playing-from {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: #888;
}

/* Album Art */
.album-art-container {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px 0;
  min-height: 200px;
  max-height: 340px;
}

.album-art {
  width: 100%;
  max-width: 300px;
  aspect-ratio: 1;
  border-radius: 20px;
  background: linear-gradient(135deg, #2a2a4a 0%, #1a1a2e 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  transition: transform 0.3s ease;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
}

.album-art.is-playing {
  animation: pulse-art 2s ease-in-out infinite;
}

@keyframes pulse-art {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.02); }
}

.art-gradient {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at center, rgba(0, 255, 136, 0.1) 0%, transparent 70%);
}

.art-content {
  font-size: 80px;
  z-index: 1;
}

/* Track Info */
.track-info {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 20px 8px;
}

.track-details {
  flex: 1;
  min-width: 0;
}

.track-title {
  font-size: 22px;
  font-weight: 700;
  margin: 0 0 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.track-artist {
  font-size: 15px;
  color: #888;
  margin: 0;
}

.favorite-btn {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
  transition: color 0.2s ease;
}

.favorite-btn.is-favorite {
  color: #ff4757;
}

.favorite-btn svg {
  width: 24px;
  height: 24px;
}

/* Progress Bar */
.progress-section {
  padding: 0 8px;
  margin-bottom: 20px;
}

.progress-bar {
  height: 6px;
  background: #333;
  border-radius: 3px;
  position: relative;
  cursor: pointer;
}

.progress-fill {
  height: 100%;
  background: #00ff88;
  border-radius: 3px;
  transition: width 0.1s linear;
}

.progress-thumb {
  position: absolute;
  top: 50%;
  width: 14px;
  height: 14px;
  background: #00ff88;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  box-shadow: 0 2px 8px rgba(0, 255, 136, 0.4);
}

.progress-times {
  display: flex;
  justify-content: space-between;
  margin-top: 10px;
  font-size: 12px;
  color: #666;
}

/* Playback Controls */
.playback-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 10px 0;
}

.control-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  transition: all 0.2s ease;
}

.mode-btn {
  width: 44px;
  height: 44px;
  color: #666;
}

.mode-btn.active {
  color: #00ff88;
}

.mode-btn svg {
  width: 22px;
  height: 22px;
}

.nav-btn {
  width: 56px;
  height: 56px;
  color: #fff;
}

.nav-btn svg {
  width: 28px;
  height: 28px;
}

.play-btn {
  width: 72px;
  height: 72px;
  background: #00ff88;
  color: #000;
}

.play-btn:active {
  transform: scale(0.95);
}

.play-btn svg {
  width: 32px;
  height: 32px;
}

/* Disabled state for clients */
.playback-controls.controls-disabled {
  opacity: 0.6;
}

.control-btn.disabled,
.control-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.play-btn.disabled,
.play-btn:disabled {
  background: #555;
  opacity: 0.5;
}

/* Extra Controls */
.extra-controls {
  display: flex;
  justify-content: center;
  gap: 32px;
  padding: 24px 0;
}

.extra-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  color: #666;
  position: relative;
}

.extra-btn svg {
  width: 22px;
  height: 22px;
}

.extra-btn span {
  font-size: 11px;
}

.extra-btn .badge {
  position: absolute;
  top: -6px;
  right: -6px;
  min-width: 18px;
  height: 18px;
  background: #00ff88;
  color: #000;
  font-size: 10px;
  font-weight: 700;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 5px;
}

.sync-btn {
  color: #00ff88;
}

.sync-pulse {
  position: absolute;
  top: -2px;
  left: 50%;
  transform: translateX(-50%);
  width: 8px;
  height: 8px;
  background: #00ff88;
  border-radius: 50%;
  animation: sync-pulse 1.5s ease-in-out infinite;
}

@keyframes sync-pulse {
  0%, 100% { opacity: 1; transform: translateX(-50%) scale(1); }
  50% { opacity: 0.5; transform: translateX(-50%) scale(1.5); }
}

/* Queue Panel */
.queue-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  z-index: 1000;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.queue-panel {
  background: #1a1a1a;
  border-radius: 24px 24px 0 0;
  max-height: 70vh;
  display: flex;
  flex-direction: column;
}

.queue-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 20px 16px;
  border-bottom: 1px solid #222;
}

.queue-header h3 {
  font-size: 18px;
  font-weight: 700;
  margin: 0;
}

.close-queue {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #888;
}

.close-queue svg {
  width: 20px;
  height: 20px;
}

.queue-content {
  flex: 1;
  overflow-y: auto;
  padding: 16px 20px 40px;
}

.queue-section {
  margin-bottom: 24px;
}

.queue-section h4 {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: #666;
  margin: 0 0 12px;
}

.queue-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px;
  border-radius: 12px;
  margin-bottom: 4px;
}

.queue-item:active {
  background: rgba(255, 255, 255, 0.05);
}

.queue-item.now-playing {
  background: rgba(0, 255, 136, 0.1);
}

.item-art {
  width: 44px;
  height: 44px;
  background: #333;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
}

.item-info {
  flex: 1;
  min-width: 0;
}

.item-name {
  font-size: 14px;
  font-weight: 500;
  color: #fff;
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.item-artist {
  font-size: 12px;
  color: #666;
  margin-top: 2px;
  display: block;
}

.playing-indicator {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: 16px;
}

.playing-indicator span {
  width: 3px;
  background: #00ff88;
  border-radius: 2px;
  animation: eq 0.8s ease-in-out infinite;
}

.playing-indicator span:nth-child(1) { height: 60%; animation-delay: 0s; }
.playing-indicator span:nth-child(2) { height: 100%; animation-delay: 0.2s; }
.playing-indicator span:nth-child(3) { height: 40%; animation-delay: 0.4s; }

@keyframes eq {
  0%, 100% { height: 30%; }
  50% { height: 100%; }
}

.remove-item {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
}

.remove-item svg {
  width: 16px;
  height: 16px;
}

.queue-empty {
  text-align: center;
  padding: 48px 24px;
  color: #666;
}

.queue-empty span {
  font-size: 48px;
  display: block;
  margin-bottom: 16px;
}

/* Menu Panel */
.menu-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.8);
  z-index: 1000;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.menu-panel {
  background: #1a1a1a;
  border-radius: 24px 24px 0 0;
  padding: 24px 20px 40px;
}

.menu-track {
  display: flex;
  align-items: center;
  gap: 14px;
  padding-bottom: 20px;
  border-bottom: 1px solid #222;
  margin-bottom: 16px;
}

.menu-art {
  width: 56px;
  height: 56px;
  background: #333;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
}

.menu-info {
  flex: 1;
}

.menu-name {
  font-size: 16px;
  font-weight: 600;
  display: block;
  margin-bottom: 4px;
}

.menu-artist {
  font-size: 13px;
  color: #888;
}

.menu-options {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.menu-option {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 12px;
  border-radius: 12px;
  color: #fff;
  font-size: 15px;
}

.menu-option:active {
  background: rgba(255, 255, 255, 0.05);
}

.menu-option svg {
  width: 22px;
  height: 22px;
  color: #888;
}

.menu-close {
  width: 100%;
  padding: 16px;
  margin-top: 16px;
  background: #333;
  border-radius: 14px;
  color: #fff;
  font-size: 15px;
  font-weight: 600;
}

/* Client Notice */
.client-notice {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px 16px;
  margin: 0 20px;
  background: rgba(255, 193, 7, 0.15);
  border: 1px solid rgba(255, 193, 7, 0.3);
  border-radius: 8px;
  color: #ffc107;
  font-size: 13px;
}

.client-notice svg {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

/* Transitions */
.slide-up-enter-active,
.slide-up-leave-active {
  transition: all 0.3s ease;
}

.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
  opacity: 0;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
