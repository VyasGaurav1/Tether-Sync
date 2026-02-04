<template>
  <div class="playlist-detail-view">
    <!-- Header -->
    <div class="playlist-header">
      <button class="back-btn" @click="goBack">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
      </button>
      <div class="header-content">
        <h1>{{ playlist?.name || 'Playlist' }}</h1>
        <span class="track-count">{{ playlist?.tracks?.length || 0 }} songs</span>
      </div>
      <button class="menu-btn" @click="showPlaylistMenu = true">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="5" r="1.5"/>
          <circle cx="12" cy="12" r="1.5"/>
          <circle cx="12" cy="19" r="1.5"/>
        </svg>
      </button>
    </div>

    <!-- Playlist Art & Actions -->
    <div class="playlist-info-section">
      <div class="playlist-art">
        <div class="art-grid" v-if="playlist?.tracks?.length >= 4">
          <div class="art-tile" v-for="i in 4" :key="i">🎵</div>
        </div>
        <div class="art-single" v-else>
          <span>📋</span>
        </div>
      </div>
      
      <div class="playlist-actions" v-if="playlist?.tracks?.length > 0">
        <button class="action-btn play-all" @click="playAllTracks">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
            <polygon points="5 3 19 12 5 21 5 3"/>
          </svg>
          Play All
        </button>
        <button class="action-btn shuffle" @click="shufflePlaylist">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="16 3 21 3 21 8"/>
            <line x1="4" y1="20" x2="21" y2="3"/>
            <polyline points="21 16 21 21 16 21"/>
            <line x1="15" y1="15" x2="21" y2="21"/>
            <line x1="4" y1="4" x2="9" y2="9"/>
          </svg>
          Shuffle
        </button>
        <button class="action-btn add-songs" @click="showAddSongsModal = true">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Add Songs
        </button>
      </div>
    </div>

    <!-- Empty State -->
    <div class="empty-state" v-if="!playlist?.tracks?.length">
      <div class="empty-icon">🎶</div>
      <h3>This playlist is empty</h3>
      <p>Add some songs to get started</p>
      <button class="add-songs-btn" @click="showAddSongsModal = true">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="12" y1="5" x2="12" y2="19"/>
          <line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
        Add Songs
      </button>
    </div>

    <!-- Song List -->
    <div class="song-list" v-if="playlist?.tracks?.length > 0">
      <div 
        v-for="(track, index) in playlist.tracks" 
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
          <div class="song-artist">{{ track.artist || 'Unknown Artist' }}</div>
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
            <button class="menu-option danger" @click="removeFromPlaylist">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
              Remove from Playlist
            </button>
          </div>
        </div>
      </div>
    </transition>

    <!-- Playlist Menu Modal -->
    <transition name="slide-up">
      <div v-if="showPlaylistMenu" class="menu-overlay" @click="showPlaylistMenu = false">
        <div class="menu-content" @click.stop>
          <div class="menu-header">
            <div class="menu-art">📋</div>
            <div class="menu-info">
              <div class="menu-title">{{ playlist?.name }}</div>
              <div class="menu-artist">{{ playlist?.tracks?.length || 0 }} songs</div>
            </div>
          </div>
          <div class="menu-options">
            <button class="menu-option" @click="showRenameModal = true; showPlaylistMenu = false">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
              </svg>
              Rename Playlist
            </button>
            <button class="menu-option danger" @click="confirmDeletePlaylist">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
              Delete Playlist
            </button>
          </div>
        </div>
      </div>
    </transition>

    <!-- Rename Modal -->
    <transition name="fade">
      <div v-if="showRenameModal" class="modal-overlay" @click="showRenameModal = false">
        <div class="modal-content" @click.stop>
          <h3>Rename Playlist</h3>
          <input 
            type="text" 
            v-model="newPlaylistName" 
            placeholder="Playlist name"
            class="playlist-input"
            @keyup.enter="renamePlaylist"
          />
          <div class="modal-actions">
            <button class="cancel-btn" @click="showRenameModal = false">Cancel</button>
            <button class="create-btn" @click="renamePlaylist" :disabled="!newPlaylistName.trim()">Save</button>
          </div>
        </div>
      </div>
    </transition>

    <!-- Delete Confirmation Modal -->
    <transition name="fade">
      <div v-if="showDeleteConfirm" class="modal-overlay" @click="showDeleteConfirm = false">
        <div class="modal-content" @click.stop>
          <h3>Delete Playlist?</h3>
          <p class="delete-warning">Are you sure you want to delete "{{ playlist?.name }}"? This action cannot be undone.</p>
          <div class="modal-actions">
            <button class="cancel-btn" @click="showDeleteConfirm = false">Cancel</button>
            <button class="delete-btn" @click="deletePlaylist">Delete</button>
          </div>
        </div>
      </div>
    </transition>

    <!-- Add Songs Modal -->
    <transition name="fade">
      <div v-if="showAddSongsModal" class="modal-overlay add-songs-overlay" @click="showAddSongsModal = false">
        <div class="add-songs-modal" @click.stop>
          <div class="add-songs-header">
            <h3>Add Songs</h3>
            <button class="close-modal-btn" @click="showAddSongsModal = false">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
          
          <div class="search-box">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8"/>
              <line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input 
              type="text" 
              v-model="searchQuery" 
              placeholder="Search your library..."
              @input="filterLibrary"
            />
          </div>

          <div class="library-list">
            <div 
              v-for="track in filteredLibrary" 
              :key="track.id" 
              class="library-item"
              :class="{ 'already-added': isTrackInPlaylist(track), 'selected': selectedSongs.includes(track.id) }"
              @click="toggleSongSelection(track)"
            >
              <div class="check-indicator">
                <svg v-if="selectedSongs.includes(track.id)" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                </svg>
                <svg v-else-if="isTrackInPlaylist(track)" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                </svg>
              </div>
              <div class="library-item-art">🎵</div>
              <div class="library-item-info">
                <div class="library-item-title">{{ truncateText(track.name, 28) }}</div>
                <div class="library-item-artist">{{ track.artist || 'Unknown Artist' }}</div>
              </div>
              <span class="added-badge" v-if="isTrackInPlaylist(track)">Added</span>
            </div>
          </div>

          <div class="add-songs-footer" v-if="selectedSongs.length > 0">
            <button class="add-selected-btn" @click="addSelectedSongs">
              Add {{ selectedSongs.length }} Song{{ selectedSongs.length > 1 ? 's' : '' }}
            </button>
          </div>
        </div>
      </div>
    </transition>

    <!-- Toast Notification -->
    <transition name="toast">
      <div v-if="toastMessage" class="toast">
        {{ toastMessage }}
      </div>
    </transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useSessionStore } from '@/stores/sessionStore'

const router = useRouter()
const route = useRoute()
const sessionStore = useSessionStore()

// State
const playlist = ref(null)
const selectedTrack = ref(null)
const selectedTrackIndex = ref(-1)
const showPlaylistMenu = ref(false)
const showRenameModal = ref(false)
const showDeleteConfirm = ref(false)
const showAddSongsModal = ref(false)
const newPlaylistName = ref('')
const searchQuery = ref('')
const filteredLibrary = ref([])
const selectedSongs = ref([])
const toastMessage = ref('')

// Computed
const library = computed(() => sessionStore.library)
const favorites = computed(() => sessionStore.favorites)
const currentTrack = computed(() => sessionStore.currentTrack)
const isPlaying = computed(() => sessionStore.isPlaying)

const isTrackFavorite = computed(() => {
  if (!selectedTrack.value) return false
  return favorites.value.some(f => f.id === selectedTrack.value.id)
})

// Methods
function goBack() {
  router.push({ path: '/library', query: { tab: 'playlists' } })
}

function loadPlaylist() {
  const playlistId = route.query.id
  if (playlistId) {
    const found = sessionStore.playlists.find(p => p.id === playlistId)
    if (found) {
      playlist.value = found
      newPlaylistName.value = found.name
    } else {
      showToast('Playlist not found')
      setTimeout(() => goBack(), 1500)
    }
  }
}

function truncateText(text, maxLength) {
  if (!text) return ''
  const baseName = text.replace(/\.[^/.]+$/, '')
  return baseName.length > maxLength ? baseName.substring(0, maxLength - 3) + '...' : baseName
}

function isCurrentlyPlaying(track) {
  return currentTrack.value?.id === track.id && isPlaying.value
}

function isTrackInPlaylist(track) {
  return playlist.value?.tracks?.some(t => t.id === track.id) || false
}

async function playTrack(track, index) {
  try {
    await sessionStore.playTrackFromLibrary(track)
    showToast(`Playing: ${truncateText(track.name, 20)}`)
  } catch (error) {
    showToast('Failed to play track')
  }
}

async function playAllTracks() {
  if (playlist.value?.tracks?.length > 0) {
    await playTrack(playlist.value.tracks[0], 0)
  }
}

async function shufflePlaylist() {
  if (playlist.value?.tracks?.length > 0) {
    const randomIndex = Math.floor(Math.random() * playlist.value.tracks.length)
    sessionStore.shuffleMode = true
    await playTrack(playlist.value.tracks[randomIndex], randomIndex)
  }
}

function openTrackMenu(track, index) {
  selectedTrack.value = track
  selectedTrackIndex.value = index
}

async function playTrackNow() {
  if (selectedTrack.value) {
    await playTrack(selectedTrack.value, selectedTrackIndex.value)
    selectedTrack.value = null
  }
}

async function addToQueue() {
  if (selectedTrack.value) {
    await sessionStore.addLibraryTrackToQueue(selectedTrack.value)
    showToast('Added to queue')
    selectedTrack.value = null
  }
}

function toggleFavorite() {
  if (selectedTrack.value) {
    sessionStore.toggleFavorite(selectedTrack.value)
    showToast(isTrackFavorite.value ? 'Removed from favorites' : 'Added to favorites')
    selectedTrack.value = null
  }
}

function removeFromPlaylist() {
  if (selectedTrack.value && playlist.value) {
    sessionStore.removeFromPlaylist(playlist.value.id, selectedTrack.value.id)
    showToast('Removed from playlist')
    selectedTrack.value = null
    loadPlaylist() // Refresh playlist data
  }
}

function confirmDeletePlaylist() {
  showPlaylistMenu.value = false
  showDeleteConfirm.value = true
}

function deletePlaylist() {
  if (playlist.value) {
    sessionStore.deletePlaylist(playlist.value.id)
    showToast('Playlist deleted')
    goBack()
  }
}

function renamePlaylist() {
  if (playlist.value && newPlaylistName.value.trim()) {
    const success = sessionStore.renamePlaylist(playlist.value.id, newPlaylistName.value.trim())
    if (success) {
      playlist.value.name = newPlaylistName.value.trim()
      showToast('Playlist renamed')
    }
    showRenameModal.value = false
  }
}

function filterLibrary() {
  const query = searchQuery.value.toLowerCase()
  if (!query) {
    filteredLibrary.value = library.value.slice(0, 100)
  } else {
    filteredLibrary.value = library.value.filter(track => 
      track.name?.toLowerCase().includes(query) ||
      track.artist?.toLowerCase().includes(query)
    ).slice(0, 100)
  }
}

function toggleSongSelection(track) {
  if (isTrackInPlaylist(track)) return
  
  const index = selectedSongs.value.indexOf(track.id)
  if (index === -1) {
    selectedSongs.value.push(track.id)
  } else {
    selectedSongs.value.splice(index, 1)
  }
}

function addSelectedSongs() {
  if (playlist.value && selectedSongs.value.length > 0) {
    const tracksToAdd = library.value.filter(t => selectedSongs.value.includes(t.id))
    tracksToAdd.forEach(track => {
      sessionStore.addToPlaylist(playlist.value.id, track)
    })
    showToast(`Added ${tracksToAdd.length} song${tracksToAdd.length > 1 ? 's' : ''}`)
    selectedSongs.value = []
    showAddSongsModal.value = false
    loadPlaylist() // Refresh playlist data
  }
}

function showToast(message) {
  toastMessage.value = message
  setTimeout(() => {
    toastMessage.value = ''
  }, 2500)
}

// Lifecycle
onMounted(() => {
  loadPlaylist()
  filteredLibrary.value = library.value.slice(0, 100)
})

// Watch for route changes
watch(() => route.query.id, () => {
  loadPlaylist()
})

// Watch for playlist changes in store
watch(() => sessionStore.playlists, () => {
  loadPlaylist()
}, { deep: true })
</script>

<style scoped>
.playlist-detail-view {
  min-height: 100vh;
  padding: 16px;
  padding-top: calc(16px + env(safe-area-inset-top, 0));
  padding-bottom: calc(100px + env(safe-area-inset-bottom, 0));
  color: #fff;
  background: #0a0a0a;
}

/* Header */
.playlist-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 24px;
}

.back-btn, .menu-btn {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 50%;
  color: #fff;
}

.back-btn svg, .menu-btn svg {
  width: 20px;
  height: 20px;
}

.header-content {
  flex: 1;
}

.header-content h1 {
  font-size: 20px;
  font-weight: 700;
  margin: 0;
}

.track-count {
  font-size: 13px;
  color: #888;
}

/* Playlist Info Section */
.playlist-info-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 24px;
}

.playlist-art {
  width: 180px;
  height: 180px;
  border-radius: 16px;
  overflow: hidden;
  margin-bottom: 20px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
}

.art-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  width: 100%;
  height: 100%;
}

.art-tile {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #333 0%, #222 100%);
  font-size: 32px;
}

.art-single {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%);
  font-size: 64px;
}

.playlist-actions {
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

.action-btn svg {
  width: 18px;
  height: 18px;
}

.action-btn.play-all {
  background: #00ff88;
  color: #000;
}

.action-btn.shuffle {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.action-btn.add-songs {
  background: rgba(139, 92, 246, 0.2);
  color: #a78bfa;
}

/* Empty State */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  text-align: center;
}

.empty-icon {
  font-size: 64px;
  margin-bottom: 20px;
}

.empty-state h3 {
  font-size: 20px;
  font-weight: 600;
  margin: 0 0 8px 0;
}

.empty-state p {
  color: #888;
  margin: 0 0 24px 0;
}

.add-songs-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 28px;
  background: #00ff88;
  color: #000;
  border-radius: 24px;
  font-size: 16px;
  font-weight: 600;
}

.add-songs-btn svg {
  width: 20px;
  height: 20px;
}

/* Song List */
.song-list {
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

.song-index {
  width: 24px;
  text-align: center;
  font-size: 14px;
  color: #666;
}

.song-item.is-playing .song-index {
  color: #00ff88;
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
  background: rgba(0, 255, 136, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
}

.play-icon svg {
  width: 20px;
  height: 20px;
  color: #00ff88;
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

.song-item.is-playing .song-title {
  color: #00ff88;
}

.song-artist {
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
  border-radius: 20px 20px 0 0;
  padding: 20px;
  padding-bottom: calc(20px + env(safe-area-inset-bottom, 0));
}

.menu-header {
  display: flex;
  align-items: center;
  gap: 14px;
  padding-bottom: 16px;
  border-bottom: 1px solid #333;
  margin-bottom: 12px;
}

.menu-art {
  width: 50px;
  height: 50px;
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
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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
  gap: 14px;
  padding: 14px 8px;
  font-size: 15px;
  color: #fff;
  text-align: left;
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

/* Modal */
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
  margin: 0 0 16px 0;
}

.playlist-input {
  width: 100%;
  padding: 14px 16px;
  background: #0a0a0a;
  border: 1px solid #333;
  border-radius: 10px;
  font-size: 16px;
  color: #fff;
  margin-bottom: 20px;
}

.playlist-input:focus {
  outline: none;
  border-color: #00ff88;
}

.delete-warning {
  color: #888;
  font-size: 14px;
  line-height: 1.5;
  margin: 0 0 20px 0;
}

.modal-actions {
  display: flex;
  gap: 12px;
}

.cancel-btn {
  flex: 1;
  padding: 14px;
  background: #333;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  color: #fff;
}

.create-btn {
  flex: 1;
  padding: 14px;
  background: #00ff88;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  color: #000;
}

.create-btn:disabled {
  opacity: 0.5;
}

.delete-btn {
  flex: 1;
  padding: 14px;
  background: #ff4444;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  color: #fff;
}

/* Add Songs Modal */
.add-songs-overlay {
  align-items: flex-end;
}

.add-songs-modal {
  width: 100%;
  max-height: 85vh;
  background: #1a1a1a;
  border-radius: 20px 20px 0 0;
  display: flex;
  flex-direction: column;
}

.add-songs-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px;
  border-bottom: 1px solid #333;
}

.add-songs-header h3 {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
}

.close-modal-btn {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 50%;
  color: #fff;
}

.close-modal-btn svg {
  width: 20px;
  height: 20px;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 16px 20px;
  padding: 12px 16px;
  background: #0a0a0a;
  border-radius: 10px;
}

.search-box svg {
  width: 20px;
  height: 20px;
  color: #666;
}

.search-box input {
  flex: 1;
  background: transparent;
  border: none;
  font-size: 15px;
  color: #fff;
}

.search-box input:focus {
  outline: none;
}

.search-box input::placeholder {
  color: #666;
}

.library-list {
  flex: 1;
  overflow-y: auto;
  padding: 0 20px;
  padding-bottom: 80px;
}

.library-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 8px;
  border-radius: 10px;
  transition: background 0.15s ease;
}

.library-item:active {
  background: rgba(255, 255, 255, 0.05);
}

.library-item.selected {
  background: rgba(0, 255, 136, 0.1);
}

.library-item.already-added {
  opacity: 0.5;
}

.check-indicator {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid #444;
  display: flex;
  align-items: center;
  justify-content: center;
}

.library-item.selected .check-indicator {
  background: #00ff88;
  border-color: #00ff88;
}

.library-item.already-added .check-indicator {
  background: #444;
  border-color: #444;
}

.check-indicator svg {
  width: 16px;
  height: 16px;
  color: #000;
}

.library-item.already-added .check-indicator svg {
  color: #888;
}

.library-item-art {
  width: 44px;
  height: 44px;
  border-radius: 6px;
  background: linear-gradient(135deg, #333 0%, #222 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
}

.library-item-info {
  flex: 1;
  min-width: 0;
}

.library-item-title {
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.library-item-artist {
  font-size: 12px;
  color: #888;
  margin-top: 2px;
}

.added-badge {
  padding: 4px 10px;
  background: #333;
  border-radius: 12px;
  font-size: 11px;
  color: #888;
}

.add-songs-footer {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 16px 20px;
  padding-bottom: calc(16px + env(safe-area-inset-bottom, 0));
  background: linear-gradient(to top, #1a1a1a 80%, transparent);
}

.add-selected-btn {
  width: 100%;
  padding: 16px;
  background: #00ff88;
  border-radius: 12px;
  font-size: 16px;
  font-weight: 600;
  color: #000;
}

/* Toast */
.toast {
  position: fixed;
  bottom: calc(100px + env(safe-area-inset-bottom, 0));
  left: 50%;
  transform: translateX(-50%);
  padding: 12px 24px;
  background: rgba(255, 255, 255, 0.95);
  color: #000;
  border-radius: 24px;
  font-size: 14px;
  font-weight: 500;
  z-index: 2000;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
}

/* Animations */
.slide-up-enter-active,
.slide-up-leave-active {
  transition: transform 0.3s ease;
}

.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
}

.slide-up-enter-active .menu-content,
.slide-up-leave-active .menu-content {
  transition: transform 0.3s ease;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(20px);
}
</style>
