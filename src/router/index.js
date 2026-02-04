import { createRouter, createWebHistory } from 'vue-router'

// Main layout with bottom navigation
import MainLayout from '@/layouts/MainLayout.vue'

// Main tab views
import HomeView from '@/views/HomeView.vue'
import LibraryView from '@/views/LibraryView.vue'
import SearchView from '@/views/SearchView.vue'
import SyncView from '@/views/SyncView.vue'
import SettingsView from '@/views/SettingsView.vue'

// Full screen views
import NowPlayingView from '@/views/NowPlayingView.vue'
import PlaylistDetailView from '@/views/PlaylistDetailView.vue'
import ArtistDetailView from '@/views/ArtistDetailView.vue'
import AlbumDetailView from '@/views/AlbumDetailView.vue'
import SplashScreen from '@/views/SplashScreen.vue'

// Sync flow views (existing)
import HostSetup from '@/views/HostSetup.vue'
import JoinSession from '@/views/JoinSession.vue'
import WaitingRoom from '@/views/WaitingRoom.vue'
import Player from '@/views/Player.vue'

// OAuth callback view
import OAuthCallback from '@/views/OAuthCallback.vue'

/**
 * Route Configuration
 * 
 * CRITICAL: Routes are configured to preserve playback and sync state.
 * - MainLayout children use keep-alive for state preservation
 * - Navigation does NOT dispose services
 * - Full-screen routes maintain global state
 */
const routes = [
  // Splash screen - initial route
  {
    path: '/splash',
    name: 'Splash',
    component: SplashScreen,
    meta: { fullScreen: true, hideMiniPlayer: true }
  },
  
  // Main app with bottom navigation
  {
    path: '/',
    component: MainLayout,
    children: [
      {
        path: '',
        name: 'Home',
        component: HomeView,
        meta: { keepAlive: true, tabIndex: 0 }
      },
      {
        path: 'home',
        redirect: '/'
      },
      {
        path: 'library',
        name: 'Library',
        component: LibraryView,
        meta: { keepAlive: true, tabIndex: 1 }
      },
      {
        path: 'search',
        name: 'Search',
        component: SearchView,
        meta: { keepAlive: true, tabIndex: 2 }
      },
      {
        path: 'sync',
        name: 'Sync',
        component: SyncView,
        meta: { keepAlive: true, tabIndex: 3 }
      },
      {
        path: 'settings',
        name: 'Settings',
        component: SettingsView,
        meta: { keepAlive: true, tabIndex: 4 }
      }
    ]
  },
  
  // Playlist Detail View
  {
    path: '/library/playlist',
    name: 'PlaylistDetail',
    component: PlaylistDetailView,
    meta: { fullScreen: true }
  },
  
  // Artist Detail View
  {
    path: '/library/artist',
    name: 'ArtistDetail',
    component: ArtistDetailView,
    meta: { fullScreen: true }
  },
  
  // Album Detail View
  {
    path: '/library/album',
    name: 'AlbumDetail',
    component: AlbumDetailView,
    meta: { fullScreen: true }
  },
  
  // Full screen Now Playing - does NOT affect playback/sync
  {
    path: '/now-playing',
    name: 'NowPlaying',
    component: NowPlayingView,
    meta: { fullScreen: true }
  },
  
  // Sync flow routes (existing functionality preserved)
  {
    path: '/host-setup',
    name: 'HostSetup',
    component: HostSetup,
    meta: { syncFlow: true }
  },
  {
    path: '/join-session',
    name: 'JoinSession',
    component: JoinSession,
    meta: { syncFlow: true }
  },
  {
    path: '/waiting-room',
    name: 'WaitingRoom',
    component: WaitingRoom,
    meta: { syncFlow: true }
  },
  {
    path: '/player',
    name: 'Player',
    component: Player,
    meta: { fullScreen: true }
  },
  
  // Legacy redirects for backward compatibility
  {
    path: '/host',
    redirect: '/host-setup'
  },
  {
    path: '/join',
    redirect: '/join-session'
  },
  {
    path: '/waiting',
    redirect: '/waiting-room'
  },
  
  // OAuth callback routes
  {
    path: '/callback/spotify',
    name: 'SpotifyCallback',
    component: OAuthCallback,
    meta: { fullScreen: true, provider: 'spotify' }
  },
  {
    path: '/callback/youtube',
    name: 'YouTubeCallback',
    component: OAuthCallback,
    meta: { fullScreen: true, provider: 'youtube' }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  // Preserve scroll position on navigation
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition
    }
    // Don't scroll for tab changes
    if (to.meta.keepAlive && from.meta.keepAlive) {
      return false
    }
    return { top: 0 }
  }
})

// Track if this is the first navigation (initial app load)
let isFirstNavigation = true

/**
 * Navigation guards
 * CRITICAL: Do NOT dispose services on navigation
 */
router.beforeEach((to, from, next) => {
  // Log navigation for debugging
  console.log(`[Router] ${from.path} → ${to.path}`)
  
  // On first app load, redirect to splash screen
  if (isFirstNavigation && to.path !== '/splash') {
    isFirstNavigation = false
    console.log(`[Router] First load - showing splash screen`)
    next('/splash')
    return
  }
  
  isFirstNavigation = false
  
  // Allow all navigation - services are global singletons
  next()
})

export default router
