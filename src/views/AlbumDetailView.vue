<template>
  <div class="album-detail-view">
    <!-- Header -->
    <div class="album-header">
      <button class="back-btn" @click="goBack">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
      </button>
      <div class="header-content">
        <h1>{{ albumName }}</h1>
        <span class="track-count">{{ tracks.length }} songs</span>
      </div>
    </div>

    <!-- Album Art & Actions -->
    <div class="album-info-section">
      <div class="album-art-large">
        <span>💿</span>
      </div>
      
      <div class="album-meta">
        <div class="album-title">{{ albumName }}</div>
        <div class="album-artist" @click="openArtist">{{ artistName }}</div>
      </div>
      
      <div class="album-actions" v-if="tracks.length > 0">
        <button class="action-btn play-all" @click="playAllTracks">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
            <polygon points="5 3 19 12 5 21 5 3"/>
          </svg>
          Play All
        </button>
        <button class="action-btn shuffle" @click="shuffleTracks">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="16 3 21 3 21 8"/>
            <line x1="4" y1="20" x2="21" y2="3"/>
            <polyline points="21 16 21 21 16 21"/>
            <line x1="15" y1="15" x2="21" y2="21"/>
            <line x1="4" y1="4" x2="9" y2="9"/>
          </svg>
          Shuffle
        </button>
      </div>
    </div>

    <!-- Song List -->
    <div class="song-list">
      <div 
        v-for="(track, index) in tracks" 
        :key="track.id" 
        class="song-item"
        :class="{ 'is-playing': isCurrentlyPlaying(track) }"
        @click="playTrack(track, index)"
      >
        <div class="song-index">{{ index + 1 }}</div>
        <div class="song-art">
          <span>🎵</span>
          <div class="play-icon" v-if="isCurrentlyPlaying(track)">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="4" width="4" height="16"/>
              <rect x="14" y="4" width="4" height="16"/>
            </svg>
          </div>
        </div>
        <div class="song-info">
          <div class="song-title">{{ truncateText(track.name, 30) }}</div>
          <div class="song-duration">{{ formatDuration(track.duration) }}</div>
        </div>
        <button class="song-menu" @click.stop="openTrackMenu(track, index)">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="12" cy="5" r="1.5"/>
            <circle cx="12" cy="12" r="1.5"/>
            <circle cx="12" cy="19" r="1.5"/>
          </svg>
        </button>
      </div>
    </div>

    <!-- Track Menu Modal -->
    <transition name="slide-up">
      <div v-if="selectedTrack" class="menu-overlay" @click="selectedTrack = null">
        <div class="menu-content" @click.stop>
          <div class="menu-header">
            <div class="menu-art">🎵</div>
            <div class="menu-info">
              <div class="menu-title">{{ truncateText(selectedTrack.name, 25) }}</div>
              <div class="menu-artist">{{ selectedTrack.artist || 'Unknown' }}</div>
            </div>
          </div>
          <div class="menu-options">
            <button class="menu-option" @click="playTrackNow">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5 3 19 12 5 21 5 3"/>
              </svg>
              Play Now
            </button>
            <button class="menu-option" @click="addToQueue">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="8" y1="6" x2="21" y2="6"/>
                <line x1="8" y1="12" x2="21" y2="12"/>
                <line x1="8" y1="18" x2="21" y2="18"/>
                <line x1="3" y1="6" x2="3.01" y2="6"/>
                <line x1="3" y1="12" x2="3.01" y2="12"/>
                <line x1="3" y1="18" x2="3.01" y2="18"/>
              </svg>
              Add to Queue
            </button>
            <button class="menu-option" @click="toggleFavorite">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" :fill="isTrackFavorite ? '#00ff88' : 'none'" :stroke="isTrackFavorite ? '#00ff88' : 'currentColor'" stroke-width="2">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
              </svg>
              {{ isTrackFavorite ? 'Remove from Favorites' : 'Add to Favorites' }}
            </button>
            <button class="menu-option" @click="showAddToPlaylist = true">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="12" y1="5" x2="12" y2="19"/>
                <line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
              Add to Playlist
            </button>
          </div>
        </div>
      </div>
    </transition>

    <!-- Add to Playlist Modal -->
    <transition name="fade">
      <div v-if="showAddToPlaylist" class="modal-overlay" @click="showAddToPlaylist = false">
        <div class="modal-content playlist-modal" @click.stop>
          <h3>Add to Playlist</h3>
          <div class="playlist-list" v-if="playlists.length > 0">
            <div 
              v-for="playlist in playlists" 
              :key="playlist.id" 
              class="playlist-option"
              @click="addToPlaylist(playlist)"
            >
              <div class="playlist-icon">📋</div>
              <div class="playlist-name">{{ playlist.name }}</div>
            </div>
          </div>
          <div class="empty-playlists" v-else>
            <p>No playlists yet</p>
          </div>
          <button class="cancel-btn" @click="showAddToPlaylist = false">Cancel</button>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useSessionStore } from '@/stores/sessionStore'

const router = useRouter()
const route = useRoute()
const sessionStore = useSessionStore()

const selectedTrack = ref(null)
const selectedIndex = ref(0)
const showAddToPlaylist = ref(false)

const albumName = computed(() => route.query.name || 'Unknown Album')

const tracks = computed(() => {
  return sessionStore.library.filter(track => 
    (track.album || 'Unknown Album') === albumName.value
  ).sort((a, b) => (a.trackNumber || 0) - (b.trackNumber || 0) || (a.name || '').localeCompare(b.name || ''))
})

const artistName = computed(() => {
  // Get the primary artist for this album (first track's artist)
  if (tracks.value.length > 0) {
    return tracks.value[0].artist || 'Unknown Artist'
  }
  return 'Unknown Artist'
})

const playlists = computed(() => sessionStore.playlists || [])
const favorites = computed(() => sessionStore.favorites || [])

const isTrackFavorite = computed(() => {
  if (!selectedTrack.value) return false
  return favorites.value.some(f => f.id === selectedTrack.value.id)
})

function goBack() {
  router.push({ path: '/library', query: { tab: 'albums' } })
}

function truncateText(text, maxLength) {
  if (!text) return ''
  const baseName = text.replace(/\.[^/.]+$/, '')
  return baseName.length > maxLength ? baseName.substring(0, maxLength - 3) + '...' : baseName
}

function formatDuration(seconds) {
  if (!seconds) return ''
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function isCurrentlyPlaying(track) {
  return sessionStore.currentTrack?.id === track.id
}

function openArtist() {
  router.push({ path: '/library/artist', query: { name: artistName.value } })
}

async function playAllTracks() {
  if (tracks.value.length > 0) {
    // Set the queue to all tracks in this album
    sessionStore.queue = [...tracks.value]
    sessionStore.queueIndex = 0
    await sessionStore.playTrackFromLibrary(tracks.value[0])
  }
}

async function shuffleTracks() {
  if (tracks.value.length > 0) {
    // Shuffle the tracks
    const shuffled = [...tracks.value].sort(() => Math.random() - 0.5)
    sessionStore.queue = shuffled
    sessionStore.queueIndex = 0
    sessionStore.shuffleMode = true
    await sessionStore.playTrackFromLibrary(shuffled[0])
  }
}

async function playTrack(track, index) {
  // Set queue to album tracks
  sessionStore.queue = [...tracks.value]
  sessionStore.queueIndex = index
  await sessionStore.playTrackFromLibrary(track)
}

function openTrackMenu(track, index) {
  selectedTrack.value = track
  selectedIndex.value = index
}

async function playTrackNow() {
  if (selectedTrack.value) {
    await playTrack(selectedTrack.value, selectedIndex.value)
    selectedTrack.value = null
  }
}

async function addToQueue() {
  if (selectedTrack.value) {
    await sessionStore.addLibraryTrackToQueue(selectedTrack.value)
    selectedTrack.value = null
  }
}

function toggleFavorite() {
  if (selectedTrack.value) {
    sessionStore.toggleFavorite(selectedTrack.value)
    selectedTrack.value = null
  }
}

function addToPlaylist(playlist) {
  if (selectedTrack.value) {
    sessionStore.addToPlaylist(playlist.id, selectedTrack.value)
    showAddToPlaylist.value = false
    selectedTrack.value = null
  }
}
</script>

<style scoped>
.album-detail-view {
  min-height: 100vh;
  background: #000;
  color: #fff;
  padding-bottom: 100px;
}

/* Header */
.album-header {
  display: flex;
  align-items: center;
  padding: 16px;
  padding-top: calc(16px + env(safe-area-inset-top, 0));
  gap: 16px;
}

.back-btn {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 50%;
}

.back-btn svg {
  width: 24px;
  height: 24px;
  color: #fff;
}

.header-content {
  flex: 1;
}

.header-content h1 {
  font-size: 20px;
  font-weight: 600;
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.track-count {
  font-size: 13px;
  color: #888;
}

/* Album Info Section */
.album-info-section {
  padding: 0 16px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.album-art-large {
  width: 200px;
  height: 200px;
  border-radius: 16px;
  background: linear-gradient(135deg, #333 0%, #222 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 80px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
}

.album-meta {
  text-align: center;
}

.album-title {
  font-size: 22px;
  font-weight: 700;
  margin-bottom: 4px;
}

.album-artist {
  font-size: 16px;
  color: #00ff88;
  cursor: pointer;
}

.album-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  justify-content: center;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  border-radius: 24px;
  font-size: 14px;
  font-weight: 600;
  transition: all 0.2s ease;
}

.action-btn.play-all {
  background: #00ff88;
  color: #000;
}

.action-btn.shuffle {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.action-btn svg {
  width: 18px;
  height: 18px;
}

/* Song List */
.song-list {
  padding: 0 16px;
  display: flex;
  flex-direction: column;
}

.song-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 8px;
  border-radius: 10px;
  transition: background 0.15s ease;
}

.song-item:active {
  background: rgba(255, 255, 255, 0.05);
}

.song-item.is-playing {
  background: rgba(0, 255, 136, 0.1);
}

.song-item.is-playing .song-title {
  color: #00ff88;
}

.song-index {
  width: 24px;
  text-align: center;
  font-size: 14px;
  color: #666;
}

.song-art {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  background: linear-gradient(135deg, #333 0%, #222 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  flex-shrink: 0;
  position: relative;
}

.play-icon {
  position: absolute;
  inset: 0;
  background: rgba(0, 255, 136, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
}

.play-icon svg {
  width: 20px;
  height: 20px;
  color: #000;
}

.song-info {
  flex: 1;
  min-width: 0;
}

.song-title {
  font-size: 14px;
  font-weight: 500;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.song-duration {
  font-size: 12px;
  color: #888;
  margin-top: 3px;
}

.song-menu {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border-radius: 50%;
  color: #666;
}

.song-menu svg {
  width: 18px;
  height: 18px;
}

/* Menu Overlay */
.menu-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: flex-end;
  z-index: 1000;
}

.menu-content {
  width: 100%;
  background: #1a1a1a;
  border-radius: 24px 24px 0 0;
  padding: 20px;
  padding-bottom: calc(20px + env(safe-area-inset-bottom, 0));
}

.menu-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 16px;
  border-bottom: 1px solid #333;
  margin-bottom: 8px;
}

.menu-art {
  width: 56px;
  height: 56px;
  border-radius: 8px;
  background: linear-gradient(135deg, #333 0%, #222 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.menu-info {
  flex: 1;
  min-width: 0;
}

.menu-title {
  font-size: 16px;
  font-weight: 600;
  color: #fff;
}

.menu-artist {
  font-size: 13px;
  color: #888;
  margin-top: 2px;
}

.menu-options {
  display: flex;
  flex-direction: column;
}

.menu-option {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px 8px;
  color: #fff;
  font-size: 15px;
}

.menu-option svg {
  width: 22px;
  height: 22px;
  color: #888;
}

.menu-option.danger {
  color: #ff4444;
}

.menu-option.danger svg {
  color: #ff4444;
}

/* Modal Overlay */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 20px;
}

.modal-content {
  width: 100%;
  max-width: 340px;
  background: #1a1a1a;
  border-radius: 16px;
  padding: 24px;
}

.modal-content h3 {
  font-size: 18px;
  font-weight: 600;
  margin: 0 0 20px 0;
  text-align: center;
}

.playlist-modal {
  max-height: 70vh;
  overflow-y: auto;
}

.playlist-option {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 8px;
  margin-bottom: 8px;
  transition: background 0.15s ease;
}

.playlist-option:active {
  background: rgba(255, 255, 255, 0.1);
}

.playlist-icon {
  font-size: 24px;
}

.playlist-name {
  font-size: 15px;
  font-weight: 500;
}

.empty-playlists {
  text-align: center;
  padding: 20px;
  color: #888;
}

.cancel-btn {
  width: 100%;
  padding: 14px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 12px;
  font-size: 15px;
  font-weight: 600;
  color: #888;
  margin-top: 12px;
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
