<template>
  <div class="search-view">
    <!-- Search Header -->
    <div class="search-header">
      <div class="search-bar">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="8"/>
          <line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <input 
          type="text" 
          v-model="searchQuery" 
          placeholder="Search songs, artists, albums..."
          @input="handleSearch"
          ref="searchInput"
        />
        <button v-if="searchQuery" class="clear-btn" @click="clearSearch">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"/>
            <line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>
    </div>

    <!-- Recent Searches -->
    <div v-if="!searchQuery && recentSearches.length > 0" class="recent-section">
      <div class="section-header">
        <h3>Recent Searches</h3>
        <button class="clear-all" @click="clearRecentSearches">Clear All</button>
      </div>
      <div class="recent-list">
        <div 
          v-for="(search, index) in recentSearches" 
          :key="index" 
          class="recent-item"
          @click="applyRecentSearch(search)"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 6 12 12 16 14"/>
          </svg>
          <span>{{ search }}</span>
          <button class="remove-btn" @click.stop="removeRecentSearch(index)">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
      </div>
    </div>

    <!-- Browse Categories (When no search) -->
    <div v-if="!searchQuery" class="browse-section">
      <h3>Browse All</h3>
      <div class="category-grid">
        <div class="category-card rock" @click="searchByGenre('Rock')">
          <span class="category-name">Rock</span>
        </div>
        <div class="category-card pop" @click="searchByGenre('Pop')">
          <span class="category-name">Pop</span>
        </div>
        <div class="category-card hiphop" @click="searchByGenre('Hip-Hop')">
          <span class="category-name">Hip-Hop</span>
        </div>
        <div class="category-card electronic" @click="searchByGenre('Electronic')">
          <span class="category-name">Electronic</span>
        </div>
        <div class="category-card jazz" @click="searchByGenre('Jazz')">
          <span class="category-name">Jazz</span>
        </div>
        <div class="category-card classical" @click="searchByGenre('Classical')">
          <span class="category-name">Classical</span>
        </div>
      </div>
    </div>

    <!-- Search Results -->
    <div v-if="searchQuery" class="results-section">
      <!-- Songs Results -->
      <div v-if="songResults.length > 0" class="result-group">
        <h3>Songs</h3>
        <div class="song-results">
          <div 
            v-for="track in songResults.slice(0, showAllSongs ? undefined : 5)" 
            :key="track.id" 
            class="result-item"
            @click="playTrack(track)"
          >
            <div class="result-art">🎵</div>
            <div class="result-info">
              <div class="result-title" v-html="highlightMatch(track.name, searchQuery)"></div>
              <div class="result-subtitle">{{ track.artist || 'Unknown Artist' }}</div>
            </div>
            <button class="result-action" @click.stop="openMenu(track)">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                <circle cx="12" cy="5" r="1.5"/>
                <circle cx="12" cy="12" r="1.5"/>
                <circle cx="12" cy="19" r="1.5"/>
              </svg>
            </button>
          </div>
          <button 
            v-if="songResults.length > 5" 
            class="see-more"
            @click="showAllSongs = !showAllSongs"
          >
            {{ showAllSongs ? 'Show Less' : `See All ${songResults.length} Songs` }}
          </button>
        </div>
      </div>

      <!-- Artists Results -->
      <div v-if="artistResults.length > 0" class="result-group">
        <h3>Artists</h3>
        <div class="artist-results">
          <div 
            v-for="artist in artistResults.slice(0, 4)" 
            :key="artist.name" 
            class="artist-result"
            @click="openArtist(artist)"
          >
            <div class="artist-avatar">
              {{ artist.name[0]?.toUpperCase() || '?' }}
            </div>
            <div class="artist-info">
              <div class="artist-name" v-html="highlightMatch(artist.name, searchQuery)"></div>
              <div class="artist-count">{{ artist.trackCount }} songs</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Albums Results -->
      <div v-if="albumResults.length > 0" class="result-group">
        <h3>Albums</h3>
        <div class="album-results">
          <div 
            v-for="album in albumResults.slice(0, 4)" 
            :key="album.name" 
            class="album-result"
            @click="openAlbum(album)"
          >
            <div class="album-art">💿</div>
            <div class="album-info">
              <div class="album-name" v-html="highlightMatch(album.name, searchQuery)"></div>
              <div class="album-artist">{{ album.artist || 'Various' }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- No Results -->
      <div v-if="noResults" class="no-results">
        <div class="no-results-icon">🔍</div>
        <h3>No results found</h3>
        <p>Try different keywords or check the spelling</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '@/stores/sessionStore'

const router = useRouter()
const sessionStore = useSessionStore()

const searchQuery = ref('')
const searchInput = ref(null)
const recentSearches = ref([])
const showAllSongs = ref(false)

const library = computed(() => sessionStore.library)

const songResults = computed(() => {
  if (!searchQuery.value) return []
  const q = searchQuery.value.toLowerCase()
  return library.value.filter(track => 
    (track.name || '').toLowerCase().includes(q) ||
    (track.artist || '').toLowerCase().includes(q) ||
    (track.album || '').toLowerCase().includes(q)
  )
})

const artistResults = computed(() => {
  if (!searchQuery.value) return []
  const q = searchQuery.value.toLowerCase()
  const artistMap = new Map()
  
  library.value.forEach(track => {
    const name = track.artist || 'Unknown Artist'
    if (name.toLowerCase().includes(q)) {
      if (artistMap.has(name)) {
        artistMap.get(name).trackCount++
      } else {
        artistMap.set(name, { name, trackCount: 1 })
      }
    }
  })
  
  return Array.from(artistMap.values())
})

const albumResults = computed(() => {
  if (!searchQuery.value) return []
  const q = searchQuery.value.toLowerCase()
  const albumMap = new Map()
  
  library.value.forEach(track => {
    const name = track.album || 'Unknown Album'
    if (name.toLowerCase().includes(q)) {
      if (!albumMap.has(name)) {
        albumMap.set(name, { name, artist: track.artist || 'Unknown' })
      }
    }
  })
  
  return Array.from(albumMap.values())
})

const noResults = computed(() => {
  return searchQuery.value && 
         songResults.value.length === 0 && 
         artistResults.value.length === 0 &&
         albumResults.value.length === 0
})

onMounted(() => {
  // Load recent searches from localStorage
  const saved = localStorage.getItem('recentSearches')
  if (saved) {
    recentSearches.value = JSON.parse(saved)
  }
  
  // Focus search input
  setTimeout(() => {
    searchInput.value?.focus()
  }, 300)
})

function handleSearch() {
  showAllSongs.value = false
}

function clearSearch() {
  searchQuery.value = ''
  searchInput.value?.focus()
}

function applyRecentSearch(search) {
  searchQuery.value = search
}

function removeRecentSearch(index) {
  recentSearches.value.splice(index, 1)
  saveRecentSearches()
}

function clearRecentSearches() {
  recentSearches.value = []
  saveRecentSearches()
}

function saveRecentSearches() {
  localStorage.setItem('recentSearches', JSON.stringify(recentSearches.value))
}

function addToRecentSearches(query) {
  if (!query.trim()) return
  recentSearches.value = recentSearches.value.filter(s => s !== query)
  recentSearches.value.unshift(query)
  if (recentSearches.value.length > 10) {
    recentSearches.value = recentSearches.value.slice(0, 10)
  }
  saveRecentSearches()
}

async function playTrack(track) {
  addToRecentSearches(searchQuery.value)
  await sessionStore.playTrackFromLibrary(track)
}

function openArtist(artist) {
  addToRecentSearches(searchQuery.value)
  router.push({ path: '/library/artist', query: { name: artist.name } })
}

function openAlbum(album) {
  addToRecentSearches(searchQuery.value)
  router.push({ path: '/library/album', query: { name: album.name } })
}

function openMenu(track) {
  // TODO: implement menu
}

function searchByGenre(genre) {
  searchQuery.value = genre
}

function highlightMatch(text, query) {
  if (!text || !query) return text
  const baseName = text.replace(/\.[^/.]+$/, '')
  const regex = new RegExp(`(${query})`, 'gi')
  return baseName.replace(regex, '<span class="highlight">$1</span>')
}
</script>

<style scoped>
.search-view {
  padding: 16px;
  padding-top: calc(16px + env(safe-area-inset-top, 0));
  color: #fff;
}

/* Search Header */
.search-header {
  margin-bottom: 24px;
}

.search-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 18px;
  background: #1a1a1a;
  border-radius: 14px;
  border: 1px solid #333;
}

.search-bar:focus-within {
  border-color: #00ff88;
}

.search-bar svg {
  width: 20px;
  height: 20px;
  color: #666;
  flex-shrink: 0;
}

.search-bar input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  color: #fff;
  font-size: 16px;
}

.search-bar input::placeholder {
  color: #666;
}

.clear-btn {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #333;
  border-radius: 50%;
  color: #888;
}

.clear-btn svg {
  width: 14px;
  height: 14px;
}

/* Recent Section */
.recent-section {
  margin-bottom: 32px;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.section-header h3 {
  font-size: 18px;
  font-weight: 700;
  margin: 0;
}

.clear-all {
  font-size: 13px;
  color: #888;
}

.recent-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.recent-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px;
  border-radius: 10px;
  transition: background 0.15s ease;
}

.recent-item:active {
  background: rgba(255, 255, 255, 0.05);
}

.recent-item svg {
  width: 20px;
  height: 20px;
  color: #666;
}

.recent-item span {
  flex: 1;
  font-size: 15px;
  color: #fff;
}

.remove-btn {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
}

.remove-btn svg {
  width: 16px;
  height: 16px;
}

/* Browse Section */
.browse-section {
  margin-bottom: 32px;
}

.browse-section h3 {
  font-size: 18px;
  font-weight: 700;
  margin: 0 0 16px;
}

.category-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.category-card {
  aspect-ratio: 1.6;
  border-radius: 12px;
  display: flex;
  align-items: flex-end;
  padding: 14px;
  position: relative;
  overflow: hidden;
}

.category-name {
  font-size: 16px;
  font-weight: 700;
  color: #fff;
  position: relative;
  z-index: 1;
}

.category-card.rock { background: linear-gradient(135deg, #ef4444 0%, #b91c1c 100%); }
.category-card.pop { background: linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%); }
.category-card.hiphop { background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); }
.category-card.electronic { background: linear-gradient(135deg, #06b6d4 0%, #0891b2 100%); }
.category-card.jazz { background: linear-gradient(135deg, #10b981 0%, #059669 100%); }
.category-card.classical { background: linear-gradient(135deg, #ec4899 0%, #db2777 100%); }

/* Results Section */
.results-section {
  display: flex;
  flex-direction: column;
  gap: 32px;
}

.result-group h3 {
  font-size: 18px;
  font-weight: 700;
  margin: 0 0 16px;
}

/* Song Results */
.song-results {
  display: flex;
  flex-direction: column;
}

.result-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 8px;
  border-radius: 10px;
  transition: background 0.15s ease;
}

.result-item:active {
  background: rgba(255, 255, 255, 0.05);
}

.result-art {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  background: linear-gradient(135deg, #333 0%, #222 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  flex-shrink: 0;
}

.result-info {
  flex: 1;
  min-width: 0;
}

.result-title {
  font-size: 14px;
  font-weight: 500;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.result-title :deep(.highlight) {
  color: #00ff88;
}

.result-subtitle {
  font-size: 12px;
  color: #888;
  margin-top: 3px;
}

.result-action {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
}

.result-action svg {
  width: 18px;
  height: 18px;
}

.see-more {
  padding: 14px;
  text-align: center;
  font-size: 14px;
  font-weight: 600;
  color: #00ff88;
}

/* Artist Results */
.artist-results {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.artist-result {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 8px;
  border-radius: 10px;
}

.artist-result:active {
  background: rgba(255, 255, 255, 0.05);
}

.artist-avatar {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: 700;
  color: #fff;
}

.artist-info {
  flex: 1;
}

.artist-name {
  font-size: 15px;
  font-weight: 600;
  color: #fff;
}

.artist-name :deep(.highlight) {
  color: #00ff88;
}

.artist-count {
  font-size: 12px;
  color: #888;
  margin-top: 2px;
}

/* Album Results */
.album-results {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.album-result {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 8px;
  border-radius: 10px;
}

.album-result:active {
  background: rgba(255, 255, 255, 0.05);
}

.album-art {
  width: 52px;
  height: 52px;
  border-radius: 8px;
  background: linear-gradient(135deg, #ec4899 0%, #db2777 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.album-info {
  flex: 1;
}

.album-name {
  font-size: 15px;
  font-weight: 600;
  color: #fff;
}

.album-name :deep(.highlight) {
  color: #00ff88;
}

.album-artist {
  font-size: 12px;
  color: #888;
  margin-top: 2px;
}

/* No Results */
.no-results {
  text-align: center;
  padding: 48px 24px;
}

.no-results-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.no-results h3 {
  font-size: 18px;
  font-weight: 600;
  margin: 0 0 8px;
}

.no-results p {
  font-size: 14px;
  color: #888;
  margin: 0;
}
</style>
