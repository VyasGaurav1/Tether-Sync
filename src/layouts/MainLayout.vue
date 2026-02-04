<template>
  <div class="main-layout">
    <div class="main-content">
      <!-- Keep-alive ensures components aren't destroyed on navigation -->
      <router-view v-slot="{ Component, route }">
        <keep-alive :include="keepAliveComponents">
          <component :is="Component" :key="route.path" />
        </keep-alive>
      </router-view>
    </div>
    
    <!-- Global Sync Status Indicator -->
    <div v-if="syncActive && !isPlayerRoute" class="global-sync-indicator">
      <div class="sync-pulse"></div>
      <span class="sync-text">{{ syncStatusText }}</span>
    </div>
    
    <!-- Mini Player -->
    <MiniPlayer :isFullScreen="isPlayerRoute" />
    
    <!-- Bottom Navigation -->
    <nav class="bottom-nav" v-if="!isPlayerRoute">
      <router-link 
        v-for="tab in tabs" 
        :key="tab.path" 
        :to="tab.path" 
        class="nav-item"
        :class="{ active: isActiveTab(tab.path) }"
      >
        <div class="nav-icon" v-html="tab.icon"></div>
        <span class="nav-label">{{ tab.label }}</span>
        <div v-if="tab.path === '/sync' && syncActive" class="sync-indicator"></div>
      </router-link>
    </nav>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useSessionStore } from '@/stores/sessionStore'
import { useI18n } from '@/services/i18n'
import MiniPlayer from '@/components/MiniPlayer.vue'

const route = useRoute()
const sessionStore = useSessionStore()
const { t } = useI18n()

// Components to keep alive (preserve state across navigation)
const keepAliveComponents = ['HomeView', 'LibraryView', 'SearchView', 'SyncView', 'SettingsView']

const isPlayerRoute = computed(() => route.path === '/now-playing')
const syncActive = computed(() => sessionStore.isHost || sessionStore.isClient)

const syncStatusText = computed(() => {
  if (sessionStore.isHost) {
    const count = sessionStore.deviceCount + 1
    return `Hosting • ${count} device${count > 1 ? 's' : ''}`
  } else if (sessionStore.isClient) {
    return `Synced • ${sessionStore.syncQuality > 0.7 ? 'Good' : 'Connecting'}`
  }
  return ''
})

const tabs = computed(() => [
  {
    path: '/',
    label: t('home'),
    icon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
      <polyline points="9 22 9 12 15 12 15 22"/>
    </svg>`
  },
  {
    path: '/library',
    label: t('library'),
    icon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M9 18V5l12-2v13"/>
      <circle cx="6" cy="18" r="3"/>
      <circle cx="18" cy="16" r="3"/>
    </svg>`
  },
  {
    path: '/search',
    label: t('search'),
    icon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <circle cx="11" cy="11" r="8"/>
      <line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>`
  },
  {
    path: '/sync',
    label: t('sync'),
    icon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M17 1l4 4-4 4"/>
      <path d="M3 11V9a4 4 0 0 1 4-4h14"/>
      <path d="M7 23l-4-4 4-4"/>
      <path d="M21 13v2a4 4 0 0 1-4 4H3"/>
    </svg>`
  },
  {
    path: '/settings',
    label: t('settings'),
    icon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
    </svg>`
  }
])

function isActiveTab(path) {
  if (path === '/' && (route.path === '/' || route.path === '/home')) return true
  if (path !== '/' && route.path.startsWith(path)) return true
  return false
}
</script>

<style scoped>
.main-layout {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #0a0a0a;
}

.main-content {
  flex: 1;
  overflow-y: auto;
  padding-bottom: 160px;
  /* Safe area is handled by child views */
}

/* Global Sync Status Indicator */
.global-sync-indicator {
  position: fixed;
  top: env(safe-area-inset-top, 12px);
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  background: rgba(0, 255, 136, 0.15);
  border: 1px solid rgba(0, 255, 136, 0.3);
  border-radius: 20px;
  z-index: 300;
  backdrop-filter: blur(10px);
}

.global-sync-indicator .sync-pulse {
  width: 8px;
  height: 8px;
  background: #00ff88;
  border-radius: 50%;
  animation: syncPulse 2s ease-in-out infinite;
}

.global-sync-indicator .sync-text {
  font-size: 11px;
  font-weight: 600;
  color: #00ff88;
}

@keyframes syncPulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.5; transform: scale(1.2); }
}

.bottom-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  height: 72px;
  background: linear-gradient(180deg, rgba(10, 10, 10, 0.95) 0%, #0a0a0a 100%);
  backdrop-filter: blur(20px);
  display: flex;
  align-items: center;
  justify-content: space-around;
  padding: 0 8px;
  padding-bottom: env(safe-area-inset-bottom, 8px);
  border-top: 1px solid rgba(255, 255, 255, 0.05);
  z-index: 200;
}

.nav-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 8px 12px;
  border-radius: 12px;
  transition: all 0.2s ease;
  position: relative;
  text-decoration: none;
  min-width: 60px;
}

.nav-item:active {
  transform: scale(0.95);
}

.nav-icon {
  width: 24px;
  height: 24px;
  margin-bottom: 4px;
  color: #666;
  transition: color 0.2s ease;
}

.nav-icon :deep(svg) {
  width: 100%;
  height: 100%;
}

.nav-label {
  font-size: 10px;
  font-weight: 500;
  color: #666;
  transition: color 0.2s ease;
}

.nav-item.active .nav-icon {
  color: #00ff88;
}

.nav-item.active .nav-label {
  color: #00ff88;
}

.sync-indicator {
  position: absolute;
  top: 6px;
  right: 12px;
  width: 8px;
  height: 8px;
  background: #00ff88;
  border-radius: 50%;
  animation: pulse 2s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.6; transform: scale(1.2); }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.15s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
