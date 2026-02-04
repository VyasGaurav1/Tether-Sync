/**
 * Connection Manager Service
 * Handles connection state, reconnection logic, and session persistence
 */

import { ref, computed } from 'vue'
import { toast } from './ToastService'

// Connection states
export const ConnectionState = {
  DISCONNECTED: 'disconnected',
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  RECONNECTING: 'reconnecting',
  ERROR: 'error'
}

// Singleton state
const state = ref(ConnectionState.DISCONNECTED)
const reconnectAttempts = ref(0)
const maxReconnectAttempts = 5
const reconnectDelays = [1000, 2000, 4000, 8000, 15000] // Exponential backoff
let reconnectTimer = null
let sessionStore = null
let lastSessionInfo = null

// Computed
const isConnected = computed(() => state.value === ConnectionState.CONNECTED)
const isReconnecting = computed(() => state.value === ConnectionState.RECONNECTING)

/**
 * Initialize the connection manager with the session store
 */
function initialize(store) {
  sessionStore = store
  
  // Load saved session info for reconnection
  loadSessionInfo()
  
  // Listen for online/offline events
  window.addEventListener('online', handleOnline)
  window.addEventListener('offline', handleOffline)
  
  // Listen for visibility changes (app coming to foreground)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  
  console.log('[ConnectionManager] Initialized')
}

/**
 * Save session info for reconnection
 */
function saveSessionInfo(info) {
  lastSessionInfo = {
    mode: info.mode,
    sessionCode: info.sessionCode,
    timestamp: Date.now()
  }
  
  try {
    localStorage.setItem('tethersync_session', JSON.stringify(lastSessionInfo))
    console.log('[ConnectionManager] Session info saved')
  } catch (e) {
    console.warn('[ConnectionManager] Failed to save session info:', e)
  }
}

/**
 * Load saved session info
 */
function loadSessionInfo() {
  try {
    const saved = localStorage.getItem('tethersync_session')
    if (saved) {
      lastSessionInfo = JSON.parse(saved)
      
      // Check if session is still valid (within 30 minutes)
      const age = Date.now() - lastSessionInfo.timestamp
      if (age > 30 * 60 * 1000) {
        clearSessionInfo()
        return null
      }
      
      return lastSessionInfo
    }
  } catch (e) {
    console.warn('[ConnectionManager] Failed to load session info:', e)
  }
  return null
}

/**
 * Clear saved session info
 */
function clearSessionInfo() {
  lastSessionInfo = null
  localStorage.removeItem('tethersync_session')
  console.log('[ConnectionManager] Session info cleared')
}

/**
 * Handle connection established
 */
function onConnected(sessionInfo) {
  state.value = ConnectionState.CONNECTED
  reconnectAttempts.value = 0
  clearReconnectTimer()
  
  saveSessionInfo(sessionInfo)
  
  if (state.value === ConnectionState.RECONNECTING) {
    toast.success('Reconnected to session!', { icon: '📡' })
  }
}

/**
 * Handle disconnection
 */
function onDisconnected(reason = 'unknown') {
  const wasConnected = state.value === ConnectionState.CONNECTED
  
  console.log('[ConnectionManager] Disconnected, reason:', reason)
  
  // Don't auto-reconnect if user manually left
  if (reason === 'user_left' || reason === 'session_ended') {
    state.value = ConnectionState.DISCONNECTED
    clearSessionInfo()
    return
  }
  
  // If we were connected, try to reconnect
  if (wasConnected && lastSessionInfo) {
    state.value = ConnectionState.RECONNECTING
    toast.warning('Connection lost. Reconnecting...', { 
      icon: '📡',
      duration: 3000 
    })
    attemptReconnect()
  } else {
    state.value = ConnectionState.DISCONNECTED
  }
}

/**
 * Handle connection error
 */
function onError(error) {
  console.error('[ConnectionManager] Connection error:', error)
  
  if (state.value === ConnectionState.RECONNECTING) {
    // Continue reconnect attempts
    attemptReconnect()
  } else {
    state.value = ConnectionState.ERROR
    toast.error('Connection error. Please try again.', {
      action: {
        label: 'Retry',
        callback: () => attemptReconnect()
      }
    })
  }
}

/**
 * Attempt to reconnect
 */
async function attemptReconnect() {
  if (!sessionStore || !lastSessionInfo) {
    state.value = ConnectionState.DISCONNECTED
    return
  }
  
  if (reconnectAttempts.value >= maxReconnectAttempts) {
    state.value = ConnectionState.ERROR
    toast.error('Failed to reconnect. Session may have ended.', {
      action: {
        label: 'New Session',
        callback: () => {
          clearSessionInfo()
          // Navigate to sync screen would go here
        }
      }
    })
    return
  }
  
  state.value = ConnectionState.RECONNECTING
  reconnectAttempts.value++
  
  const delay = reconnectDelays[Math.min(reconnectAttempts.value - 1, reconnectDelays.length - 1)]
  
  console.log(`[ConnectionManager] Reconnect attempt ${reconnectAttempts.value}/${maxReconnectAttempts} in ${delay}ms`)
  
  clearReconnectTimer()
  reconnectTimer = setTimeout(async () => {
    try {
      if (lastSessionInfo.mode === 'host') {
        // Host: Re-initialize as host
        await sessionStore.initializeAsHost()
      } else {
        // Client: Try to rejoin
        await sessionStore.initializeAsClient(lastSessionInfo.sessionCode)
      }
      
      onConnected(lastSessionInfo)
    } catch (error) {
      console.error('[ConnectionManager] Reconnect failed:', error)
      onError(error)
    }
  }, delay)
}

/**
 * Cancel reconnection attempts
 */
function cancelReconnect() {
  clearReconnectTimer()
  reconnectAttempts.value = 0
  state.value = ConnectionState.DISCONNECTED
  clearSessionInfo()
}

/**
 * Clear reconnect timer
 */
function clearReconnectTimer() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
}

/**
 * Handle device coming online
 */
function handleOnline() {
  console.log('[ConnectionManager] Device online')
  
  if (state.value === ConnectionState.RECONNECTING || 
      (state.value === ConnectionState.ERROR && lastSessionInfo)) {
    toast.info('Back online. Reconnecting...')
    attemptReconnect()
  }
}

/**
 * Handle device going offline
 */
function handleOffline() {
  console.log('[ConnectionManager] Device offline')
  
  if (state.value === ConnectionState.CONNECTED) {
    toast.warning('No internet connection')
  }
}

/**
 * Handle visibility change (app coming to foreground)
 */
function handleVisibilityChange() {
  if (document.visibilityState === 'visible') {
    console.log('[ConnectionManager] App visible')
    
    // Check if we need to reconnect
    if (state.value === ConnectionState.RECONNECTING) {
      attemptReconnect()
    } else if (state.value === ConnectionState.CONNECTED && sessionStore) {
      // Verify connection is still valid
      verifyConnection()
    }
  }
}

/**
 * Verify connection is still active
 */
async function verifyConnection() {
  // This would send a ping to verify the connection
  // For now, we'll just check the P2P connection state
  if (sessionStore && typeof sessionStore.isP2PConnected === 'function') {
    const connected = sessionStore.isP2PConnected()
    if (!connected) {
      onDisconnected('connection_lost')
    }
  }
}

/**
 * Check if we have a session to rejoin
 */
function hasSavedSession() {
  return loadSessionInfo() !== null
}

/**
 * Get saved session info
 */
function getSavedSession() {
  return loadSessionInfo()
}

/**
 * Cleanup
 */
function cleanup() {
  clearReconnectTimer()
  window.removeEventListener('online', handleOnline)
  window.removeEventListener('offline', handleOffline)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
}

// Export composable
export function useConnectionManager() {
  return {
    state,
    isConnected,
    isReconnecting,
    reconnectAttempts,
    initialize,
    onConnected,
    onDisconnected,
    onError,
    attemptReconnect,
    cancelReconnect,
    saveSessionInfo,
    clearSessionInfo,
    hasSavedSession,
    getSavedSession,
    cleanup,
    ConnectionState
  }
}

// Export singleton
export const connectionManager = {
  get state() { return state.value },
  get isConnected() { return isConnected.value },
  get isReconnecting() { return isReconnecting.value },
  initialize,
  onConnected,
  onDisconnected,
  onError,
  attemptReconnect,
  cancelReconnect,
  saveSessionInfo,
  clearSessionInfo,
  hasSavedSession,
  getSavedSession,
  cleanup
}

export default connectionManager
