<template>
  <div class="home-view">
    <!-- Header -->
    <div class="home-header">
      <div class="greeting">
        <h1>{{ greeting }}</h1>
        <p class="subtitle">{{ t('whatToListen') }}</p>
      </div>
      <button class="notification-btn" @click="showNotifications">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
        </svg>
      </button>
    </div>

    <!-- Quick Actions -->
    <div class="quick-actions">
      <button class="quick-action" @click="shuffleAll">
        <div class="quick-icon shuffle">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="16 3 21 3 21 8"/>
            <line x1="4" y1="20" x2="21" y2="3"/>
            <polyline points="21 16 21 21 16 21"/>
            <line x1="15" y1="15" x2="21" y2="21"/>
            <line x1="4" y1="4" x2="9" y2="9"/>
          </svg>
        </div>
        <span>{{ t('shuffleAll') }}</span>
      </button>
      
      <button class="quick-action" @click="goToSync">
        <div class="quick-icon sync">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M17 1l4 4-4 4"/>
            <path d="M3 11V9a4 4 0 0 1 4-4h14"/>
            <path d="M7 23l-4-4 4-4"/>
            <path d="M21 13v2a4 4 0 0 1-4 4H3"/>
          </svg>
        </div>
        <span>{{ t('syncMusic') }}</span>
      </button>
    </div>

    <!-- Recently Played -->
    <section class="section" v-if="recentlyPlayed.length > 0">
      <div class="section-header">
        <h2>{{ t('recentlyPlayed') }}</h2>
        <button class="see-all" @click="showAllRecent = !showAllRecent">
          {{ showAllRecent ? t('less') : t('seeAll') }}
        </button>
      </div>
      <div class="recent-grid">
        <div 
          v-for="track in displayedRecent" 
          :key="track.id" 
          class="recent-card"
          @click="playTrack(track)"
        >
          <div class="recent-art">
            <div class="art-placeholder">🎵</div>
            <div class="play-overlay">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5 3 19 12 5 21 5 3"/>
              </svg>
            </div>
          </div>
          <div class="recent-info">
            <div class="recent-title">{{ truncateText(track.name, 20) }}</div>
            <div class="recent-artist">{{ track.artist || t('unknown') }}</div>
          </div>
        </div>
      </div>
    </section>

    <!-- Favorites -->
    <section class="section" v-if="favorites.length > 0">
      <div class="section-header">
        <h2>{{ t('yourFavorites') }}</h2>
        <button class="see-all" @click="goToLibrary('favorites')">{{ t('seeAll') }}</button>
      </div>
      <div class="track-list">
        <div 
          v-for="(track, index) in favorites.slice(0, 5)" 
          :key="track.id" 
          class="track-item"
          @click="playTrack(track)"
        >
          <div class="track-index">{{ index + 1 }}</div>
          <div class="track-art">🎵</div>
          <div class="track-info">
            <div class="track-title">{{ truncateText(track.name, 25) }}</div>
            <div class="track-artist">{{ track.artist || t('unknownArtist') }}</div>
          </div>
          <button class="track-action" @click.stop="toggleFavorite(track)">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#00ff88" stroke="#00ff88" stroke-width="2">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </svg>
          </button>
        </div>
      </div>
    </section>

    <!-- Browse Your Music -->
    <section class="section">
      <div class="section-header">
        <h2>{{ t('browseMusic') }}</h2>
      </div>
      <div class="browse-grid">
        <div class="browse-card" @click="goToLibrary('songs')">
          <div class="browse-icon songs">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M9 18V5l12-2v13"/>
              <circle cx="6" cy="18" r="3"/>
              <circle cx="18" cy="16" r="3"/>
            </svg>
          </div>
          <div class="browse-info">
            <div class="browse-title">{{ t('allSongs') }}</div>
            <div class="browse-count">{{ library.length }} {{ t('songs') }}</div>
          </div>
        </div>
        
        <div class="browse-card" @click="goToLibrary('artists')">
          <div class="browse-icon artists">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
          </div>
          <div class="browse-info">
            <div class="browse-title">{{ t('artists') }}</div>
            <div class="browse-count">{{ artistCount }} {{ t('artists').toLowerCase() }}</div>
          </div>
        </div>
        
        <div class="browse-card" @click="goToLibrary('albums')">
          <div class="browse-icon albums">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
              <circle cx="12" cy="12" r="5"/>
              <circle cx="12" cy="12" r="1"/>
            </svg>
          </div>
          <div class="browse-info">
            <div class="browse-title">{{ t('albums') }}</div>
            <div class="browse-count">{{ albumCount }} {{ t('albums').toLowerCase() }}</div>
          </div>
        </div>
        
        <div class="browse-card" @click="goToLibrary('playlists')">
          <div class="browse-icon playlists">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="8" y1="6" x2="21" y2="6"/>
              <line x1="8" y1="12" x2="21" y2="12"/>
              <line x1="8" y1="18" x2="21" y2="18"/>
              <line x1="3" y1="6" x2="3.01" y2="6"/>
              <line x1="3" y1="12" x2="3.01" y2="12"/>
              <line x1="3" y1="18" x2="3.01" y2="18"/>
            </svg>
          </div>
          <div class="browse-info">
            <div class="browse-title">{{ t('playlists') }}</div>
            <div class="browse-count">{{ playlists.length }} {{ t('playlists').toLowerCase() }}</div>
          </div>
        </div>
      </div>
    </section>

    <!-- Empty State -->
    <section class="empty-state" v-if="library.length === 0 && !libraryLoaded">
      <div class="empty-icon">🎵</div>
      <h3>{{ t('loadingMusic') }}</h3>
      <p>{{ t('scanningDevice') }}</p>
      <div class="loading-spinner"></div>
    </section>

    <section class="empty-state" v-else-if="library.length === 0 && libraryLoaded">
      <div class="empty-icon">📱</div>
      <h3>{{ t('noMusicFound') }}</h3>
      <p>{{ t('addMusicPrompt') }}</p>
      <button class="refresh-btn" @click="refreshLibrary">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="23 4 23 10 17 10"/>
          <polyline points="1 20 1 14 7 14"/>
          <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
        </svg>
        {{ t('refreshLibrary') }}
      </button>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '@/stores/sessionStore'
import { useI18n } from '@/services/i18n'

const router = useRouter()
const sessionStore = useSessionStore()
const { t } = useI18n()

const showAllRecent = ref(false)

const library = computed(() => sessionStore.library)
const libraryLoaded = computed(() => sessionStore.libraryLoaded)
const recentlyPlayed = computed(() => sessionStore.recentlyPlayed || [])
const favorites = computed(() => sessionStore.favorites || [])
const playlists = computed(() => sessionStore.playlists || [])

const artistCount = computed(() => {
  const artists = new Set(library.value.map(t => t.artist || 'Unknown'))
  return artists.size
})

const albumCount = computed(() => {
  const albums = new Set(library.value.map(t => t.album || 'Unknown'))
  return albums.size
})

const displayedRecent = computed(() => {
  return showAllRecent.value ? recentlyPlayed.value : recentlyPlayed.value.slice(0, 6)
})

const greeting = computed(() => {
  const hour = new Date().getHours()
  if (hour < 12) return t('goodMorning')
  if (hour < 18) return t('goodAfternoon')
  return t('goodEvening')
})

onMounted(async () => {
  if (!sessionStore.libraryLoaded) {
    await sessionStore.loadMusicLibrary()
  }
})

function truncateText(text, maxLength) {
  if (!text) return ''
  const baseName = text.replace(/\.[^/.]+$/, '')
  return baseName.length > maxLength ? baseName.substring(0, maxLength - 3) + '...' : baseName
}

async function playTrack(track) {
  await sessionStore.playTrackFromLibrary(track)
}

function toggleFavorite(track) {
  sessionStore.toggleFavorite(track)
}

async function shuffleAll() {
  sessionStore.shuffleMode = true
  await sessionStore.playRandomFromLibrary()
}

function goToSync() {
  router.push('/sync')
}

function goToLibrary(tab) {
  router.push({ path: '/library', query: { tab } })
}

function showNotifications() {
  // For now, just show a message - can be expanded later
  alert(t('noNotifications') || 'No new notifications')
}

async function refreshLibrary() {
  sessionStore.libraryLoaded = false
  sessionStore.library = []
  await sessionStore.loadMusicLibrary()
}
</script>

<style scoped>
.home-view {
  padding: 16px;
  padding-top: calc(16px + env(safe-area-inset-top, 0));
  color: #fff;
}

.home-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 24px;
  position: relative;
  z-index: 10;
}

.greeting h1 {
  font-size: 28px;
  font-weight: 700;
  margin: 0 0 4px;
}

.subtitle {
  font-size: 14px;
  color: #888;
  margin: 0;
}

.notification-btn {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #1a1a1a;
  border-radius: 50%;
  color: #fff;
  cursor: pointer;
  transition: background 0.2s, transform 0.2s;
}

.notification-btn:active {
  background: #333;
  transform: scale(0.95);
}

.notification-btn svg {
  width: 22px;
  height: 22px;
}

/* Quick Actions */
.quick-actions {
  display: flex;
  gap: 12px;
  margin-bottom: 32px;
}

.quick-action {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  background: linear-gradient(145deg, #1a1a1a 0%, #252525 100%);
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.quick-action span {
  font-size: 13px;
  font-weight: 600;
  color: #fff;
}

.quick-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
}

.quick-icon svg {
  width: 20px;
  height: 20px;
}

.quick-icon.shuffle {
  background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
  color: #000;
}

.quick-icon.sync {
  background: linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%);
  color: #fff;
}

/* Sections */
.section {
  margin-bottom: 32px;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.section-header h2 {
  font-size: 20px;
  font-weight: 700;
  margin: 0;
}

.see-all {
  font-size: 13px;
  color: #00ff88;
  font-weight: 600;
}

/* Recent Grid */
.recent-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.recent-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  background: linear-gradient(145deg, #1a1a1a 0%, #222 100%);
  border-radius: 12px;
  overflow: hidden;
}

.recent-art {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  background: linear-gradient(135deg, #333 0%, #222 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  position: relative;
  flex-shrink: 0;
}

.play-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.2s ease;
  border-radius: 8px;
}

.recent-card:active .play-overlay {
  opacity: 1;
}

.play-overlay svg {
  width: 20px;
  height: 20px;
  color: #fff;
}

.recent-info {
  flex: 1;
  min-width: 0;
}

.recent-title {
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.recent-artist {
  font-size: 11px;
  color: #888;
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Track List */
.track-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.track-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  transition: background 0.15s ease;
}

.track-item:active {
  background: rgba(255, 255, 255, 0.05);
}

.track-index {
  width: 24px;
  text-align: center;
  font-size: 14px;
  color: #666;
}

.track-art {
  width: 44px;
  height: 44px;
  border-radius: 8px;
  background: linear-gradient(135deg, #333 0%, #222 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  flex-shrink: 0;
}

.track-info {
  flex: 1;
  min-width: 0;
}

.track-title {
  font-size: 14px;
  font-weight: 500;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.track-artist {
  font-size: 12px;
  color: #888;
  margin-top: 2px;
}

.track-action {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border-radius: 50%;
}

.track-action svg {
  width: 18px;
  height: 18px;
}

/* Browse Grid */
.browse-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.browse-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
  background: linear-gradient(145deg, #1a1a1a 0%, #222 100%);
  border-radius: 14px;
}

.browse-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  flex-shrink: 0;
}

.browse-icon svg {
  width: 24px;
  height: 24px;
}

.browse-icon.songs {
  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
  color: #000;
}

.browse-icon.artists {
  background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%);
  color: #fff;
}

.browse-icon.albums {
  background: linear-gradient(135deg, #ec4899 0%, #db2777 100%);
  color: #fff;
}

.browse-icon.playlists {
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  color: #fff;
}

.browse-info {
  flex: 1;
}

.browse-title {
  font-size: 14px;
  font-weight: 600;
  color: #fff;
}

.browse-count {
  font-size: 12px;
  color: #888;
  margin-top: 2px;
}

/* Empty State */
.empty-state {
  text-align: center;
  padding: 48px 24px;
}

.empty-icon {
  font-size: 64px;
  margin-bottom: 16px;
}

.empty-state h3 {
  font-size: 20px;
  font-weight: 600;
  margin: 0 0 8px;
}

.empty-state p {
  font-size: 14px;
  color: #888;
  margin: 0 0 24px;
}

.loading-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid #333;
  border-top-color: #00ff88;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin: 0 auto;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.refresh-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 14px 24px;
  background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
  color: #000;
  border-radius: 30px;
  font-size: 14px;
  font-weight: 600;
}

.refresh-btn svg {
  width: 18px;
  height: 18px;
}
</style>
