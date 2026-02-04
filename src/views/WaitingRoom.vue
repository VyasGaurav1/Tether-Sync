<template>
  <div class="waiting-room">
    <div class="container">
      <!-- Header -->
      <div class="header">
        <button class="back-btn" @click="handleBack">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>
        <div class="header-content">
          <h2 class="room-title">{{ isHost ? 'HOSTING' : 'CONNECTED' }}</h2>
        </div>
        <!-- Compact session badge for host -->
        <div v-if="isHost" class="session-badge">
          <span class="badge-icon">📡</span>
          <span class="badge-code">{{ sessionCode }}</span>
        </div>
      </div>

      <!-- Host View - Show connected devices and current music -->
      <template v-if="isHost">
        <!-- Connected Devices -->
        <div class="devices-section">
          <div class="section-header">
            <h3 class="section-title">
              <span class="count-badge">{{ deviceCount + 1 }}</span>
              Devices
            </h3>
            <span class="ready-count" v-if="readyDeviceCount > 0">{{ readyDeviceCount + 1 }}/{{ deviceCount + 1 }} ready</span>
          </div>
          
          <div class="devices-list">
            <!-- Host Device -->
            <div class="device-item host-device">
              <div class="device-icon host-icon">👑</div>
              <div class="device-info">
                <div class="device-name">{{ myDeviceName }}</div>
                <div class="device-role">Host</div>
              </div>
              <div class="status-badge ready">✓</div>
            </div>

            <!-- Client Devices -->
            <div
              v-for="device in devices"
              :key="device.id"
              class="device-item"
              :class="{ 'device-ready': device.state === 'ready' }"
            >
              <div class="device-icon" :class="{ 'icon-ready': device.state === 'ready' }">
                {{ device.state === 'ready' ? '✅' : '📱' }}
              </div>
              <div class="device-info">
                <div class="device-name">{{ device.name || device.id }}</div>
                <div class="device-status" :class="`status-${device.state}`">
                  <span class="status-indicator"></span>
                  {{ formatDeviceState(device.state) }}
                </div>
              </div>
              <div 
                class="status-badge"
                :class="{
                  'ready': device.state === 'ready',
                  'syncing': device.state === 'buffering',
                  'waiting': device.state === 'connected'
                }"
              >
                <template v-if="device.state === 'ready'">✓</template>
                <template v-else-if="device.state === 'buffering'">⟳</template>
                <template v-else>●</template>
              </div>
            </div>

            <!-- No clients yet -->
            <div v-if="deviceCount === 0" class="waiting-hint">
              <div class="waiting-hint-icon">👆</div>
              <p>Waiting for others to join</p>
              <p class="hint-small">They can find you in JOIN → Available Hosts</p>
            </div>
          </div>
        </div>

        <!-- Currently Playing Section (if music is playing) -->
        <div v-if="currentTrack" class="now-playing-section">
          <div class="section-header">
            <h3 class="section-title">
              <span class="music-icon">🎵</span>
              Now Playing
            </h3>
          </div>
          
          <div class="now-playing-card" @click="goToNowPlaying">
            <div class="track-artwork">
              <span class="artwork-emoji">🎵</span>
              <div v-if="isPlaying" class="playing-indicator">
                <span class="bar"></span>
                <span class="bar"></span>
                <span class="bar"></span>
              </div>
            </div>
            <div class="track-details">
              <div class="track-name">{{ truncateTrackName(currentTrack.name) }}</div>
              <div class="track-artist">{{ currentTrack.artist || 'Unknown Artist' }}</div>
              <div class="track-status">
                <span v-if="isPlaying" class="status-playing">▶ Playing</span>
                <span v-else class="status-paused">⏸ Paused</span>
                <span class="track-time">{{ formatTime(playbackPosition) }} / {{ formatDuration(currentTrack.duration) }}</span>
              </div>
            </div>
            <div class="track-chevron">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </div>
          </div>
          
          <!-- Sync Status for clients -->
          <div v-if="deviceCount > 0" class="sync-status-info">
            <span v-if="allDevicesReady" class="sync-ready">✓ All devices synced</span>
            <span v-else class="sync-pending">⟳ Syncing with devices...</span>
          </div>
        </div>

        <!-- Host Instructions / Actions -->
        <div class="host-actions">
          <div v-if="!currentTrack" class="instruction-card">
            <div class="instruction-icon">🎵</div>
            <div class="instruction-text">
              <h4>Ready to Play</h4>
              <p>Select a song from your library to start synced playback with all connected devices.</p>
            </div>
          </div>
          
          <button class="btn btn-primary start-btn" @click="goToLibrary">
            {{ currentTrack ? '🎵 Change Music' : '🎵 Go to Library' }}
          </button>
          <p class="action-hint">{{ currentTrack ? 'Select different music from your library' : 'Select music from your library to start synced playback' }}</p>
        </div>
      </template>

      <!-- Client View - Simplified: Just show connected status -->
      <template v-else>
        <!-- Connected Status -->
        <div class="session-info-client">
          <div class="connected-icon-large">✓</div>
          <h2 class="connected-title">Connected!</h2>
          <p class="connection-status-text">You're synced with the host</p>
        </div>

        <!-- Current Status -->
        <div class="client-status-section">
          <!-- Waiting for track -->
          <div v-if="!currentTrack" class="status-card waiting">
            <div class="pulse-animation"></div>
            <p class="status-text">Waiting for host to play music...</p>
          </div>

          <!-- Receiving track -->
          <div v-else-if="isBuffering" class="status-card receiving">
            <div class="spinner"></div>
            <p class="status-text">Receiving: {{ truncateTrackName(currentTrack.name) }}</p>
          </div>

          <!-- Ready -->
          <div v-else-if="isReady" class="status-card ready">
            <div class="ready-icon">🎵</div>
            <p class="status-text">Ready: {{ truncateTrackName(currentTrack.name) }}</p>
            <p class="status-hint">Waiting for host to start...</p>
          </div>

          <!-- Playing (will auto-navigate) -->
          <div v-else-if="isPlaying" class="status-card playing">
            <div class="playing-icon">▶</div>
            <p class="status-text">Playing...</p>
          </div>
        </div>

        <!-- Client Notice -->
        <div class="client-notice">
          <p>🎵 The host controls the music</p>
          <p>🔊 Your device syncs automatically</p>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '@/stores/sessionStore'

const router = useRouter()
const sessionStore = useSessionStore()

// Computed
const isHost = computed(() => sessionStore.isHost)
const isClient = computed(() => sessionStore.isClient)
const sessionCode = computed(() => sessionStore.sessionCode || 'LOADING')
const devices = computed(() => sessionStore.devices)
const deviceCount = computed(() => sessionStore.deviceCount)
const readyDeviceCount = computed(() => sessionStore.devices?.filter(d => d.state === 'ready').length || 0)
const currentTrack = computed(() => sessionStore.currentTrack)
const isBuffering = computed(() => sessionStore.isBuffering)
const isReady = computed(() => sessionStore.isReady)
const isPlaying = computed(() => sessionStore.isPlaying)
const myDeviceName = computed(() => sessionStore.deviceName || 'My Device')
const playbackPosition = computed(() => sessionStore.playbackPosition || 0)
const allDevicesReady = computed(() => {
  if (deviceCount.value === 0) return false
  return devices.value.every(d => d.state === 'ready')
})

// Watch for playback start (client-side) - auto-navigate to player
let playbackCheckInterval = null

onMounted(async () => {
  // For clients: Auto-initialize audio engine (no user interaction required on most modern browsers)
  if (sessionStore.isClient) {
    console.log('[WaitingRoom] Client: Auto-initializing audio engine...')
    try {
      await sessionStore.initializeAudioEngine()
      console.log('[WaitingRoom] Audio engine initialized successfully')
    } catch (error) {
      console.warn('[WaitingRoom] Audio engine init warning:', error)
      // Continue anyway - will try again when track arrives
    }
    
    // Check if playback started - auto-navigate to player
    playbackCheckInterval = setInterval(() => {
      if (sessionStore.isPlaying) {
        router.push('/player')
      }
    }, 500)
  }
  
  // Handle visibility change (phone calls, app switching)
  // This ensures UI doesn't reset when coming back from a call
  document.addEventListener('visibilitychange', handleVisibilityChange)
})

onUnmounted(() => {
  if (playbackCheckInterval) {
    clearInterval(playbackCheckInterval)
  }
  document.removeEventListener('visibilitychange', handleVisibilityChange)
})

// Handle visibility changes - maintain state when returning from calls
function handleVisibilityChange() {
  if (!document.hidden) {
    console.log('[WaitingRoom] Visibility restored - maintaining state')
    // Don't change anything - just log for debugging
    // The reactive state from sessionStore will handle the UI
  }
}

// Methods
function truncateTrackName(name) {
  if (!name) return 'Unknown Track'
  // Remove file extension
  const baseName = name.replace(/\.[^/.]+$/, '')
  // Truncate if too long
  if (baseName.length > 30) {
    return baseName.substring(0, 27) + '...'
  }
  return baseName
}

function goToLibrary() {
  router.push('/library')
}

function handleBack() {
  // CRITICAL: Ask user before leaving if sync is active
  if (sessionStore.isHost || sessionStore.isClient) {
    const shouldLeave = confirm('Leave this sync session?')
    if (!shouldLeave) return
    sessionStore.leaveSession()
  }
  router.push('/sync')
}

function formatDuration(seconds) {
  if (!seconds) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function formatTime(seconds) {
  if (!seconds) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function goToNowPlaying() {
  router.push('/player')
}

function formatDeviceState(state) {
  const stateMap = {
    'connected': 'Connected • Waiting for audio',
    'buffering': 'Receiving audio...',
    'ready': 'Ready to play'
  }
  return stateMap[state] || state
}
</script>

<style scoped>
.waiting-room {
  width: 100%;
  height: 100%;
  background: #0a0a0a !important;
  color: #ffffff !important;
}

.container {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow-y: auto;
  padding: 16px;
  padding-top: calc(16px + env(safe-area-inset-top, 0));
}

/* Header */
.header {
  display: flex;
  align-items: center;
  gap: 16px;
}

.back-btn {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #1a1a1a;
  border-radius: 10px;
  transition: all 0.15s ease;
  color: #ffffff;
}

.back-btn:active {
  background: #2a2a2a;
}

.back-btn svg {
  width: 20px;
  height: 20px;
}

.header-content {
  flex: 1;
}

.room-title {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 1px;
  margin-bottom: 0;
  color: #ffffff;
}

/* Session Badge - Compact */
.session-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  background: linear-gradient(135deg, #1a1a1a 0%, #252525 100%);
  border: 1px solid #00ff88;
  border-radius: 20px;
}

.badge-icon {
  font-size: 14px;
}

.badge-code {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 2px;
  color: #00ff88;
  font-family: monospace;
}

/* Section Header */
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.ready-count {
  font-size: 12px;
  color: #10b981;
  font-weight: 500;
}

/* Status Badge */
.status-badge {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-size: 14px;
  flex-shrink: 0;
}

.status-badge.ready {
  background: #10b981;
  color: #fff;
}

.status-badge.syncing {
  background: #f59e0b;
  color: #fff;
  animation: spin 1s linear infinite;
}

.status-badge.waiting {
  background: #404040;
  color: #888;
}

/* Waiting Hint */
.waiting-hint {
  padding: 24px;
  text-align: center;
  color: #666;
}

.waiting-hint-icon {
  font-size: 32px;
  margin-bottom: 12px;
  animation: bounce 2s ease-in-out infinite;
}

@keyframes bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}

.waiting-hint p {
  margin: 0;
  font-size: 14px;
}

.hint-small {
  font-size: 12px !important;
  color: #555 !important;
  margin-top: 4px !important;
}

/* Device Role */
.device-role {
  font-size: 12px;
  color: #888;
}

/* Session Code Display - Keep for reference but make smaller */
.session-code-display {
  padding: 16px;
  margin: 0 24px;
  background: linear-gradient(135deg, #1a1a1a 0%, #2a2a2a 100%);
  border: 1px solid #00ff88;
  border-radius: 12px;
  text-align: center;
}

.code-label {
  font-size: 14px;
  color: #a0a0a0;
  margin-bottom: 16px;
}

.session-code {
  font-size: 48px;
  font-weight: 800;
  letter-spacing: 12px;
  color: #00ff88;
  font-family: monospace;
  text-shadow: 0 0 20px rgba(0, 255, 136, 0.3);
}

.code-hint {
  font-size: 12px;
  color: #666666;
  margin-top: 12px;
}

.session-info-client {
  padding: 16px 24px;
  margin: 0 24px;
  background: #1a1a1a;
  border-radius: 12px;
  text-align: center;
}

.session-label {
  font-size: 12px;
  color: #666666;
  margin-bottom: 8px;
}

.session-code-small {
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 6px;
  color: #ffffff;
  font-family: monospace;
}

/* Upload Section */
.upload-section {
  padding: 0 24px;
}

.upload-zone {
  padding: 48px 24px;
  background: #1a1a1a;
  border: 2px dashed #404040;
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  transition: all 0.3s ease;
  color: #ffffff;
}

.upload-zone:active {
  background: #2a2a2a;
  border-color: #00ff88;
}

.upload-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #00ff88;
  border-radius: 12px;
  color: #000000;
}

.upload-icon svg {
  width: 24px;
  height: 24px;
}

.upload-text {
  font-size: 16px;
  font-weight: 600;
  color: #ffffff;
}

.upload-hint {
  font-size: 12px;
  color: #666666;
}

/* Track Info */
.track-info {
  margin: 0 24px;
  padding: 20px;
  background: #1a1a1a;
  border-radius: 12px;
  display: flex;
  align-items: center;
  gap: 16px;
  border: 1px solid #00ff88;
}

.track-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #00ff88;
  border-radius: 10px;
  flex-shrink: 0;
  color: #000000;
}

.track-icon svg {
  width: 24px;
  height: 24px;
}

.track-details {
  flex: 1;
  min-width: 0;
}

.track-name {
  font-size: 16px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 4px;
  color: #ffffff;
}

.track-duration {
  font-size: 14px;
  color: #a0a0a0;
}

/* Devices Section */
.devices-section {
  flex: 1;
  padding: 0 24px;
  overflow-y: auto;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #a0a0a0;
  text-transform: uppercase;
  letter-spacing: 1px;
  margin-bottom: 16px;
}

.devices-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.device-item {
  padding: 16px;
  background: #1a1a1a;
  border-radius: 12px;
  display: flex;
  align-items: center;
  gap: 16px;
}

.host-device {
  border: 1px solid #00ff88;
}

.device-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #2a2a2a;
  border-radius: 10px;
  flex-shrink: 0;
  color: #ffffff;
  font-size: 20px;
}

.device-icon svg {
  width: 20px;
  height: 20px;
}

.host-device .device-icon,
.host-icon {
  background: #00ff88;
  color: #000000;
}

.device-info {
  flex: 1;
  min-width: 0;
}

.device-name {
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 4px;
  color: #ffffff;
}

.device-status {
  font-size: 12px;
  color: #a0a0a0;
}

.device-status.connecting {
  color: #f59e0b;
}

.device-status.buffering {
  color: #f59e0b;
}

.device-status.ready {
  color: #10b981;
}

/* Client Status */
.client-status {
  padding: 16px 0;
}

.status-item {
  padding: 20px;
  background: #1a1a1a;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  font-size: 14px;
  color: #a0a0a0;
}

.status-item.ready {
  color: #10b981;
  border: 1px solid #10b981;
}

.status-item svg {
  width: 20px;
  height: 20px;
}

.spinner {
  width: 20px;
  height: 20px;
  border: 2px solid #2a2a2a;
  border-top-color: #00ff88;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Hotspot Status */
.hotspot-status {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}

.hotspot-icon {
  font-size: 32px;
}

.hotspot-label {
  font-size: 14px;
  color: #10b981;
  font-weight: 500;
}

/* Count Badge */
.count-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  background: #00ff88;
  color: #000;
  border-radius: 50%;
  font-size: 12px;
  font-weight: 700;
  margin-right: 8px;
}

/* No Devices */
.no-devices {
  padding: 32px;
  text-align: center;
  color: #666;
}

.no-devices p {
  margin-bottom: 8px;
}

.no-devices .hint {
  font-size: 12px;
  color: #555;
}

/* Change Track Button */
.change-track-btn {
  padding: 8px 16px;
  background: #2a2a2a;
  border: 1px solid #404040;
  border-radius: 8px;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}

.change-track-btn:active {
  background: #333;
}

/* Action Section */
.action-section {
  padding: 24px;
}

.action-hint {
  font-size: 12px;
  color: #666;
  text-align: center;
  margin-top: 12px;
}

/* Start Button */
.start-btn {
  width: 100%;
  padding: 20px;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 1px;
  background: #00ff88;
  color: #000000;
  border: none;
  border-radius: 12px;
  cursor: pointer;
}

.start-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Client Waiting */
.client-waiting {
  padding: 24px;
}

.waiting-status {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 48px;
  background: #1a1a1a;
  border-radius: 16px;
}

.pulse-animation {
  width: 64px;
  height: 64px;
  background: #00ff88;
  border-radius: 50%;
  animation: pulse 2s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { transform: scale(1); opacity: 0.5; }
  50% { transform: scale(1.2); opacity: 1; }
}

.waiting-text {
  font-size: 16px;
  color: #fff;
  text-align: center;
}

.waiting-hint {
  font-size: 12px;
  color: #666;
  text-align: center;
}

/* Track Preview */
.track-preview {
  background: #1a1a1a;
  border-radius: 16px;
  padding: 20px;
}

.track-preview .track-info {
  margin: 0;
  padding: 0;
  background: transparent;
  border: none;
}

/* Client Notice */
.client-notice {
  padding: 24px;
  margin: 24px;
  margin-top: auto;
  background: #1a1a1a;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.client-notice p {
  font-size: 14px;
  color: #888;
  text-align: center;
  margin: 0;
}

/* Audio Unlock Section */
.audio-unlock-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 24px;
  text-align: center;
}

.unlock-icon {
  font-size: 64px;
  animation: pulse 2s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.1); }
}

.audio-unlock-section h3 {
  font-size: 24px;
  font-weight: 700;
  color: #fff;
}

.unlock-hint {
  font-size: 14px;
  color: #888;
  max-width: 280px;
}

.unlock-btn {
  margin-top: 16px;
  padding: 18px 48px;
  font-size: 18px;
}

/* Connected Icon */
.connected-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background: #10b981;
  color: #fff;
  border-radius: 50%;
  font-size: 16px;
  margin-bottom: 8px;
}

.session-info-client {
  padding: 40px 24px;
  margin: 0 24px;
  background: linear-gradient(135deg, #1a1a1a 0%, #252525 100%);
  border: 1px solid #10b981;
  border-radius: 20px;
  text-align: center;
}

.connected-icon-large {
  width: 64px;
  height: 64px;
  margin: 0 auto 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #10b981;
  color: #fff;
  border-radius: 50%;
  font-size: 32px;
  font-weight: bold;
}

.connected-title {
  font-size: 28px;
  font-weight: 700;
  color: #10b981;
  margin: 0 0 8px;
}

.connection-status-text {
  font-size: 14px;
  color: #888;
  margin: 0;
}

/* Client Status Section */
.client-status-section {
  padding: 0 24px;
  margin-top: 24px;
}

.status-card {
  padding: 32px 24px;
  background: #1a1a1a;
  border-radius: 16px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.status-card.waiting {
  border: 1px dashed #404040;
}

.status-card.receiving {
  border: 1px solid #f59e0b;
}

.status-card.ready {
  border: 1px solid #10b981;
}

.status-card.playing {
  border: 1px solid #00ff88;
}

.status-text {
  font-size: 16px;
  color: #fff;
  margin: 0;
}

.status-hint {
  font-size: 12px;
  color: #666;
  margin: 0;
}

.ready-icon, .playing-icon {
  font-size: 40px;
}

/* Host Instructions */
.host-instructions {
  padding: 0 24px;
  margin-top: 8px;
}

/* Host Actions */
.host-actions {
  padding: 0 16px;
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.action-hint {
  font-size: 12px;
  color: #666;
  text-align: center;
  margin: 0;
}

/* Now Playing Section */
.now-playing-section {
  padding: 0 16px;
  margin-top: 16px;
}

.now-playing-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: linear-gradient(135deg, #1a2f1a 0%, #1a1a1a 100%);
  border: 1px solid #00ff8833;
  border-radius: 16px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.now-playing-card:active {
  transform: scale(0.98);
  background: linear-gradient(135deg, #1a3f1a 0%, #252525 100%);
}

.track-artwork {
  width: 64px;
  height: 64px;
  background: linear-gradient(135deg, #2a2a2a 0%, #1a1a1a 100%);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  flex-shrink: 0;
}

.artwork-emoji {
  font-size: 28px;
}

.playing-indicator {
  position: absolute;
  bottom: 4px;
  right: 4px;
  display: flex;
  gap: 2px;
  align-items: flex-end;
  height: 12px;
}

.playing-indicator .bar {
  width: 3px;
  background: #00ff88;
  border-radius: 2px;
  animation: soundBar 0.5s ease infinite alternate;
}

.playing-indicator .bar:nth-child(1) { height: 4px; animation-delay: 0s; }
.playing-indicator .bar:nth-child(2) { height: 8px; animation-delay: 0.2s; }
.playing-indicator .bar:nth-child(3) { height: 6px; animation-delay: 0.4s; }

@keyframes soundBar {
  to {
    height: 12px;
  }
}

.track-details {
  flex: 1;
  min-width: 0;
}

.track-name {
  font-size: 15px;
  font-weight: 600;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.track-artist {
  font-size: 13px;
  color: #888;
  margin-top: 2px;
}

.track-status {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 6px;
  font-size: 12px;
}

.status-playing {
  color: #00ff88;
}

.status-paused {
  color: #ffaa00;
}

.track-time {
  color: #666;
}

.track-chevron {
  color: #666;
  flex-shrink: 0;
}

.track-chevron svg {
  width: 20px;
  height: 20px;
}

.sync-status-info {
  text-align: center;
  margin-top: 12px;
  font-size: 13px;
}

.sync-ready {
  color: #00ff88;
}

.sync-pending {
  color: #ffaa00;
}

.instruction-card {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 20px;
  background: linear-gradient(135deg, #1a2f1a 0%, #1a1a1a 100%);
  border: 1px solid #00ff8833;
  border-radius: 16px;
}

.instruction-icon {
  font-size: 32px;
  flex-shrink: 0;
}

.instruction-text h4 {
  font-size: 16px;
  font-weight: 600;
  color: #00ff88;
  margin: 0 0 4px;
}

.instruction-text p {
  font-size: 13px;
  color: #888;
  margin: 0;
  line-height: 1.5;
}

/* Transitions */
.fade-enter-active,
.fade-leave-active {
  transition: all 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

/* Music Section - Improved */
.music-section {
  padding: 0 24px;
  margin-top: 16px;
}

.music-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.music-section .section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
}

.library-toggle-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 16px;
  background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
  color: #000;
  border-radius: 25px;
  font-size: 13px;
  font-weight: 600;
  box-shadow: 0 4px 12px rgba(0, 255, 136, 0.3);
  transition: all 0.2s ease;
}

.library-toggle-btn:active {
  transform: scale(0.95);
}

.library-toggle-btn svg {
  width: 16px;
  height: 16px;
}

.music-icon {
  font-size: 18px;
}

.music-upload-zone {
  padding: 40px 24px;
  background: linear-gradient(135deg, #1a1a1a 0%, #252525 100%);
  border: 2px dashed #404040;
  border-radius: 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  cursor: pointer;
  transition: all 0.3s ease;
}

.music-upload-zone:active {
  background: linear-gradient(135deg, #252525 0%, #303030 100%);
  border-color: #00ff88;
  transform: scale(0.98);
}

.upload-content {
  text-align: center;
}

.upload-icon-large {
  width: 80px;
  height: 80px;
  margin: 0 auto 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
  border-radius: 50%;
  color: #000;
}

.upload-icon-large svg {
  width: 40px;
  height: 40px;
}

.upload-title {
  font-size: 18px;
  font-weight: 600;
  color: #fff;
  margin-bottom: 4px;
}

.upload-subtitle {
  font-size: 14px;
  color: #666;
}

/* Selected Track Card */
.selected-track-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: linear-gradient(135deg, #1a1a1a 0%, #252525 100%);
  border: 2px solid #00ff88;
  border-radius: 16px;
  position: relative;
}

.track-artwork {
  width: 64px;
  height: 64px;
  flex-shrink: 0;
}

.artwork-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
  border-radius: 12px;
  color: #000;
}

.artwork-placeholder svg {
  width: 32px;
  height: 32px;
}

.track-info-card {
  flex: 1;
  min-width: 0;
}

.track-name-large {
  font-size: 16px;
  font-weight: 700;
  color: #fff;
  margin-bottom: 8px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.track-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.track-duration-badge {
  padding: 4px 10px;
  background: #333;
  border-radius: 12px;
  font-size: 12px;
  color: #aaa;
}

.distributing-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: #332800;
  border-radius: 12px;
  font-size: 12px;
  color: #ffaa00;
}

.spinner-small {
  width: 12px;
  height: 12px;
  border: 2px solid #332800;
  border-top-color: #ffaa00;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.ready-badge {
  padding: 4px 10px;
  background: #0a3320;
  border-radius: 12px;
  font-size: 12px;
  color: #00ff88;
}

.change-music-btn {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #333;
  border: none;
  border-radius: 12px;
  color: #fff;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.2s ease;
}

.change-music-btn:active {
  background: #00ff88;
  color: #000;
  transform: scale(0.95);
}

.change-music-btn svg {
  width: 20px;
  height: 20px;
}

/* Client Receiving/Ready Status */
.receiving-status,
.ready-status {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  padding: 32px;
  background: #1a1a1a;
  border-radius: 16px;
}

.track-preview-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: #252525;
  border-radius: 12px;
  width: 100%;
  max-width: 300px;
}

.track-preview-card.ready {
  border: 2px solid #10b981;
  background: linear-gradient(135deg, #0a3320 0%, #1a1a1a 100%);
}

.track-artwork-small {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
  border-radius: 10px;
  flex-shrink: 0;
  color: #000;
}

.track-artwork-small svg {
  width: 24px;
  height: 24px;
}

.track-info-small {
  flex: 1;
  min-width: 0;
}

.track-name-small {
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 4px;
}

.track-duration-small {
  font-size: 12px;
  color: #888;
}

.status-receiving {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 14px;
  color: #f59e0b;
}

.ready-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  background: linear-gradient(135deg, #10b981 0%, #0d9669 100%);
  border-radius: 50%;
  font-size: 32px;
  color: #fff;
  animation: bounce-in 0.5s ease-out;
}

@keyframes bounce-in {
  0% { transform: scale(0); }
  50% { transform: scale(1.2); }
  100% { transform: scale(1); }
}

.ready-title {
  font-size: 24px;
  font-weight: 700;
  color: #10b981;
  margin: 0;
}

.ready-subtitle {
  font-size: 14px;
  color: #888;
  margin: -8px 0 0 0;
}

.ready-hint {
  font-size: 14px;
  color: #666;
  text-align: center;
}

/* Enhanced Device Status Styles */
.device-item.device-ready {
  border: 1px solid #10b981;
  background: linear-gradient(135deg, #0a3320 0%, #1a1a1a 100%);
}

.device-icon.icon-ready {
  background: #10b981;
  color: #fff;
}

.device-status {
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 6px;
}

.device-status .status-indicator {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  display: inline-block;
}

.device-status.status-connected {
  color: #f59e0b;
}

.device-status.status-connected .status-indicator {
  background: #f59e0b;
  animation: pulse-dot 1.5s ease-in-out infinite;
}

.device-status.status-buffering {
  color: #f59e0b;
}

.device-status.status-buffering .status-indicator {
  background: #f59e0b;
  animation: pulse-dot 0.8s ease-in-out infinite;
}

.device-status.status-ready {
  color: #10b981;
}

.device-status.status-ready .status-indicator {
  background: #10b981;
}

@keyframes pulse-dot {
  0%, 100% { opacity: 0.4; transform: scale(0.8); }
  50% { opacity: 1; transform: scale(1.2); }
}

/* Connection Status Text for Client */
.connection-status-text {
  font-size: 12px;
  color: #10b981;
  margin-top: 4px;
}

/* Ready Icon Large */
.ready-icon-large {
  font-size: 64px;
  animation: bounce-in 0.5s ease-out;
}

/* Track Ready Badge */
.track-ready-badge {
  padding: 4px 10px;
  background: #10b981;
  color: #fff;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
  flex-shrink: 0;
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
  border-radius: 50%;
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
</style>
