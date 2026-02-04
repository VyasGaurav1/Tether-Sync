<template>
  <div class="library-view">
    <!-- Header -->
    <div class="library-header">
      <h1>Your Library</h1>
    </div>

    <!-- Tab Navigation -->
    <div class="tab-nav">
      <button 
        v-for="tab in tabs" 
        :key="tab.id"
        class="tab-btn"
        :class="{ active: activeTab === tab.id }"
        @click="activeTab = tab.id"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- Songs Tab -->
    <div v-if="activeTab === 'songs'" class="tab-content">
      <div class="content-header">
        <span class="track-count">{{ library.length }} songs</span>
        <button class="sort-btn" @click="toggleSort">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="4" y1="6" x2="20" y2="6"/>
            <line x1="4" y1="12" x2="16" y2="12"/>
            <line x1="4" y1="18" x2="12" y2="18"/>
          </svg>
          {{ sortLabel }}
        </button>
      </div>
      
      <div class="song-list">
        <div 
          v-for="track in sortedLibrary" 
          :key="track.id" 
          class="song-item"
          @click="playTrack(track)"
        >
          <div class="song-art">
            <span>🎵</span>
            <div class="play-icon">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5 3 19 12 5 21 5 3"/>
              </svg>
            </div>
          </div>
          <div class="song-info">
            <div class="song-title">{{ truncateText(track.name, 30) }}</div>
            <div class="song-artist">{{ track.artist || 'Unknown Artist' }}</div>
          </div>
          <button class="song-menu" @click.stop="openMenu(track)">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="12" cy="5" r="1.5"/>
              <circle cx="12" cy="12" r="1.5"/>
              <circle cx="12" cy="19" r="1.5"/>
            </svg>
          </button>
        </div>
      </div>
    </div>

    <!-- Artists Tab -->
    <div v-if="activeTab === 'artists'" class="tab-content">
      <div class="artist-grid">
        <div 
          v-for="artist in artists" 
          :key="artist.name" 
          class="artist-card"
          @click="openArtist(artist)"
        >
          <div class="artist-avatar">
            <span>{{ artist.name[0]?.toUpperCase() || '?' }}</span>
          </div>
          <div class="artist-name">{{ truncateText(artist.name, 15) }}</div>
          <div class="artist-count">{{ artist.trackCount }} songs</div>
        </div>
      </div>
    </div>

    <!-- Albums Tab -->
    <div v-if="activeTab === 'albums'" class="tab-content">
      <div class="album-grid">
        <div 
          v-for="album in albums" 
          :key="album.name" 
          class="album-card"
          @click="openAlbum(album)"
        >
          <div class="album-art">
            <span>💿</span>
          </div>
          <div class="album-title">{{ truncateText(album.name, 18) }}</div>
          <div class="album-artist">{{ album.artist || 'Various' }}</div>
        </div>
      </div>
    </div>

    <!-- Playlists Tab -->
    <div v-if="activeTab === 'playlists'" class="tab-content">
      <button class="create-playlist-btn" @click="showCreatePlaylist = true">
        <div class="create-icon">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
        </div>
        <span>Create New Playlist</span>
      </button>

      <div class="playlist-list" v-if="playlists.length > 0">
        <div 
          v-for="playlist in playlists" 
          :key="playlist.id" 
          class="playlist-item"
          @click="openPlaylist(playlist)"
        >
          <div class="playlist-art">
            <span>📋</span>
          </div>
          <div class="playlist-info">
            <div class="playlist-name">{{ playlist.name }}</div>
            <div class="playlist-count">{{ playlist.tracks?.length || 0 }} songs</div>
          </div>
          <button class="playlist-menu" @click.stop="openPlaylistMenu(playlist)">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="12" cy="5" r="1.5"/>
              <circle cx="12" cy="12" r="1.5"/>
              <circle cx="12" cy="19" r="1.5"/>
            </svg>
          </button>
        </div>
      </div>

      <div class="empty-playlists" v-else>
        <p>No playlists yet</p>
        <p class="hint">Create your first playlist to organize your music</p>
      </div>
    </div>

    <!-- Favorites Tab -->
    <div v-if="activeTab === 'favorites'" class="tab-content">
      <div class="favorites-header" v-if="favorites.length > 0">
        <button class="play-all-btn" @click="playAllFavorites">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
            <polygon points="5 3 19 12 5 21 5 3"/>
          </svg>
          Play All
        </button>
        <button class="shuffle-btn" @click="shuffleFavorites">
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

      <div class="song-list" v-if="favorites.length > 0">
        <div 
          v-for="track in favorites" 
          :key="track.id" 
          class="song-item"
          @click="playTrack(track)"
        >
          <div class="song-art">
            <span>🎵</span>
          </div>
          <div class="song-info">
            <div class="song-title">{{ truncateText(track.name, 30) }}</div>
            <div class="song-artist">{{ track.artist || 'Unknown Artist' }}</div>
          </div>
          <button class="favorite-btn active" @click.stop="toggleFavorite(track)">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#00ff88" stroke="#00ff88" stroke-width="2">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </svg>
          </button>
        </div>
      </div>

      <div class="empty-favorites" v-else>
        <div class="empty-icon">❤️</div>
        <p>No favorites yet</p>
        <p class="hint">Tap the heart icon on any song to add it here</p>
      </div>
    </div>

    <!-- Create Playlist Modal -->
    <transition name="fade">
      <div v-if="showCreatePlaylist" class="modal-overlay" @click="showCreatePlaylist = false">
        <div class="modal-content" @click.stop>
          <h3>Create Playlist</h3>
          <input 
            type="text" 
            v-model="newPlaylistName" 
            placeholder="Playlist name"
            class="playlist-input"
          />
          <div class="modal-actions">
            <button class="cancel-btn" @click="showCreatePlaylist = false">Cancel</button>
            <button class="create-btn" @click="createPlaylist" :disabled="!newPlaylistName.trim()">Create</button>
          </div>
        </div>
      </div>
    </transition>

    <!-- Song Menu Modal -->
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
            <button class="menu-option" @click="addToQueue(selectedTrack)">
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
            <button class="menu-option" @click="toggleFavoriteFromMenu">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" :fill="isFavorite(selectedTrack) ? '#00ff88' : 'none'" :stroke="isFavorite(selectedTrack) ? '#00ff88' : 'currentColor'" stroke-width="2">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
              </svg>
              {{ isFavorite(selectedTrack) ? 'Remove from Favorites' : 'Add to Favorites' }}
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
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useSessionStore } from '@/stores/sessionStore'

const router = useRouter()
const route = useRoute()
const sessionStore = useSessionStore()

const activeTab = ref('songs')
const sortBy = ref('title')
const showCreatePlaylist = ref(false)
const newPlaylistName = ref('')
const selectedTrack = ref(null)
const showAddToPlaylist = ref(false)

// Handle tab from route query
onMounted(() => {
  if (route.query.tab) {
    activeTab.value = route.query.tab
  }
})

watch(() => route.query.tab, (newTab) => {
  if (newTab) {
    activeTab.value = newTab
  }
})

const tabs = [
  { id: 'songs', label: 'Songs' },
  { id: 'artists', label: 'Artists' },
  { id: 'albums', label: 'Albums' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'favorites', label: 'Favorites' }
]

const library = computed(() => sessionStore.library)
const playlists = computed(() => sessionStore.playlists || [])
const favorites = computed(() => sessionStore.favorites || [])

const sortLabel = computed(() => {
  const labels = { title: 'A-Z', artist: 'Artist', recent: 'Recent' }
  return labels[sortBy.value]
})

const sortedLibrary = computed(() => {
  const tracks = [...library.value]
  if (sortBy.value === 'title') {
    return tracks.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
  }
  if (sortBy.value === 'artist') {
    return tracks.sort((a, b) => (a.artist || 'Unknown').localeCompare(b.artist || 'Unknown'))
  }
  return tracks
})

const artists = computed(() => {
  const artistMap = new Map()
  library.value.forEach(track => {
    const name = track.artist || 'Unknown Artist'
    if (artistMap.has(name)) {
      artistMap.get(name).trackCount++
    } else {
      artistMap.set(name, { name, trackCount: 1 })
    }
  })
  return Array.from(artistMap.values()).sort((a, b) => a.name.localeCompare(b.name))
})

const albums = computed(() => {
  const albumMap = new Map()
  library.value.forEach(track => {
    const name = track.album || 'Unknown Album'
    if (!albumMap.has(name)) {
      albumMap.set(name, { name, artist: track.artist || 'Unknown' })
    }
  })
  return Array.from(albumMap.values()).sort((a, b) => a.name.localeCompare(b.name))
})

function truncateText(text, maxLength) {
  if (!text) return ''
  const baseName = text.replace(/\.[^/.]+$/, '')
  return baseName.length > maxLength ? baseName.substring(0, maxLength - 3) + '...' : baseName
}

function toggleSort() {
  const sorts = ['title', 'artist', 'recent']
  const idx = sorts.indexOf(sortBy.value)
  sortBy.value = sorts[(idx + 1) % sorts.length]
}

async function playTrack(track) {
  await sessionStore.playTrackFromLibrary(track)
  
  // Navigate to player if we're in a sync session (host or client)
  if (sessionStore.isHost || sessionStore.isClient) {
    router.push('/player')
  }
}

function openMenu(track) {
  selectedTrack.value = track
}

function openArtist(artist) {
  router.push({ path: '/library/artist', query: { name: artist.name } })
}

function openAlbum(album) {
  router.push({ path: '/library/album', query: { name: album.name } })
}

function openPlaylist(playlist) {
  router.push({ path: '/library/playlist', query: { id: playlist.id } })
}

function openPlaylistMenu(playlist) {
  // TODO: playlist menu
}

function createPlaylist() {
  if (newPlaylistName.value.trim()) {
    sessionStore.createPlaylist(newPlaylistName.value.trim())
    newPlaylistName.value = ''
    showCreatePlaylist.value = false
  }
}

function toggleFavorite(track) {
  sessionStore.toggleFavorite(track)
}

function isFavorite(track) {
  return favorites.value.some(f => f.id === track.id)
}

function toggleFavoriteFromMenu() {
  if (selectedTrack.value) {
    sessionStore.toggleFavorite(selectedTrack.value)
    selectedTrack.value = null
  }
}

async function addToQueue(track) {
  await sessionStore.addLibraryTrackToQueue(track)
  selectedTrack.value = null
}

async function playAllFavorites() {
  if (favorites.value.length > 0) {
    await sessionStore.playTrackFromLibrary(favorites.value[0])
  }
}

async function shuffleFavorites() {
  if (favorites.value.length > 0) {
    const randomTrack = favorites.value[Math.floor(Math.random() * favorites.value.length)]
    sessionStore.shuffleMode = true
    await sessionStore.playTrackFromLibrary(randomTrack)
  }
}
</script>

<style scoped>
.library-view {
  padding: 16px;
  padding-top: calc(16px + env(safe-area-inset-top, 0));
  color: #fff;
}

.library-header {
  margin-bottom: 20px;
}

.library-header h1 {
  font-size: 28px;
  font-weight: 700;
  margin: 0;
}

/* Tab Navigation */
.tab-nav {
  display: flex;
  gap: 8px;
  margin-bottom: 20px;
  overflow-x: auto;
  padding-bottom: 8px;
  -webkit-overflow-scrolling: touch;
}

.tab-btn {
  padding: 10px 18px;
  background: #1a1a1a;
  border-radius: 20px;
  font-size: 13px;
  font-weight: 600;
  color: #888;
  white-space: nowrap;
  transition: all 0.2s ease;
}

.tab-btn.active {
  background: #00ff88;
  color: #000;
}

/* Content Header */
.content-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.track-count {
  font-size: 14px;
  color: #888;
}

.sort-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  background: #1a1a1a;
  border-radius: 8px;
  font-size: 12px;
  color: #888;
}

.sort-btn svg {
  width: 14px;
  height: 14px;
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
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  border-radius: 8px;
  transition: opacity 0.2s ease;
}

.song-item:active .play-icon {
  opacity: 1;
}

.play-icon svg {
  width: 20px;
  height: 20px;
  color: #fff;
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

.song-artist {
  font-size: 12px;
  color: #888;
  margin-top: 3px;
}

.song-menu, .favorite-btn {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border-radius: 50%;
  color: #666;
}

.song-menu svg, .favorite-btn svg {
  width: 18px;
  height: 18px;
}

/* Artist Grid */
.artist-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.artist-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.artist-avatar {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  font-weight: 700;
  color: #fff;
  margin-bottom: 10px;
}

.artist-name {
  font-size: 13px;
  font-weight: 600;
  color: #fff;
}

.artist-count {
  font-size: 11px;
  color: #888;
  margin-top: 2px;
}

/* Album Grid */
.album-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.album-card {
  display: flex;
  flex-direction: column;
}

.album-art {
  width: 100%;
  aspect-ratio: 1;
  border-radius: 12px;
  background: linear-gradient(135deg, #ec4899 0%, #db2777 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 48px;
  margin-bottom: 10px;
}

.album-title {
  font-size: 14px;
  font-weight: 600;
  color: #fff;
}

.album-artist {
  font-size: 12px;
  color: #888;
  margin-top: 2px;
}

/* Playlist List */
.create-playlist-btn {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 16px;
  background: linear-gradient(145deg, #1a1a1a 0%, #222 100%);
  border-radius: 12px;
  margin-bottom: 16px;
}

.create-icon {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #000;
}

.create-icon svg {
  width: 24px;
  height: 24px;
}

.create-playlist-btn span {
  font-size: 15px;
  font-weight: 600;
  color: #fff;
}

.playlist-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.playlist-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: #1a1a1a;
  border-radius: 12px;
}

.playlist-art {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
}

.playlist-info {
  flex: 1;
}

.playlist-name {
  font-size: 14px;
  font-weight: 600;
  color: #fff;
}

.playlist-count {
  font-size: 12px;
  color: #888;
  margin-top: 2px;
}

.playlist-menu {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
}

.playlist-menu svg {
  width: 18px;
  height: 18px;
}

/* Favorites Header */
.favorites-header {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
}

.play-all-btn, .shuffle-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  border-radius: 25px;
  font-size: 14px;
  font-weight: 600;
}

.play-all-btn {
  background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
  color: #000;
}

.shuffle-btn {
  background: #1a1a1a;
  color: #fff;
}

.play-all-btn svg, .shuffle-btn svg {
  width: 18px;
  height: 18px;
}

/* Empty States */
.empty-playlists, .empty-favorites {
  text-align: center;
  padding: 40px 20px;
  color: #666;
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.empty-playlists p, .empty-favorites p {
  margin: 0;
}

.hint {
  font-size: 13px;
  color: #555;
  margin-top: 8px !important;
}

/* Modal */
.modal-overlay, .menu-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 300;
  padding: 24px;
}

.menu-overlay {
  align-items: flex-end;
  padding: 0;
}

.modal-content {
  background: #1a1a1a;
  border-radius: 16px;
  padding: 24px;
  width: 100%;
  max-width: 320px;
}

.modal-content h3 {
  font-size: 18px;
  margin: 0 0 20px;
}

.playlist-input {
  width: 100%;
  padding: 14px 16px;
  background: #0a0a0a;
  border: 1px solid #333;
  border-radius: 10px;
  color: #fff;
  font-size: 16px;
  margin-bottom: 20px;
}

.playlist-input:focus {
  border-color: #00ff88;
  outline: none;
}

.modal-actions {
  display: flex;
  gap: 12px;
}

.cancel-btn, .create-btn {
  flex: 1;
  padding: 14px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
}

.cancel-btn {
  background: #333;
  color: #fff;
}

.create-btn {
  background: #00ff88;
  color: #000;
}

.create-btn:disabled {
  opacity: 0.5;
}

/* Menu Content */
.menu-content {
  background: #1a1a1a;
  border-radius: 20px 20px 0 0;
  padding: 20px;
  width: 100%;
  padding-bottom: calc(20px + env(safe-area-inset-bottom, 0));
}

.menu-header {
  display: flex;
  align-items: center;
  gap: 14px;
  padding-bottom: 16px;
  border-bottom: 1px solid #333;
  margin-bottom: 8px;
}

.menu-art {
  width: 56px;
  height: 56px;
  border-radius: 10px;
  background: linear-gradient(135deg, #333 0%, #222 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.menu-info {
  flex: 1;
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
  gap: 14px;
  padding: 16px 8px;
  color: #fff;
  font-size: 15px;
}

.menu-option svg {
  width: 22px;
  height: 22px;
}

/* Transitions */
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from, .fade-leave-to {
  opacity: 0;
}

.slide-up-enter-active, .slide-up-leave-active {
  transition: all 0.3s ease;
}

.slide-up-enter-from, .slide-up-leave-to {
  opacity: 0;
}

.slide-up-enter-from .menu-content,
.slide-up-leave-to .menu-content {
  transform: translateY(100%);
}
</style>
