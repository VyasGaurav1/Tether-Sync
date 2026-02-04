<template>
  <div class="sync-view">
    <!-- Header -->
    <div class="sync-header">
      <h1>Sync</h1>
      <p class="subtitle">Play music together with friends</p>
    </div>

    <!-- Status Section (when syncing is active) -->
    <div v-if="isSyncing" class="active-sync-card">
      <div class="sync-status">
        <div class="status-icon">
          <div class="pulse-ring"></div>
          <span>📡</span>
        </div>
        <div class="status-info">
          <span class="status-label">{{ isHost ? 'Hosting Session' : 'Connected' }}</span>
          <span class="status-details">{{ deviceCount + 1 }} devices • {{ sessionCode }}</span>
        </div>
      </div>
      <div class="session-actions">
        <button class="manage-btn" @click="goToWaitingRoom">
          Manage
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="9 18 15 12 9 6"/>
          </svg>
        </button>
        <button class="end-btn" @click="endSession">End</button>
      </div>
    </div>

    <!-- Main Options -->
    <div class="sync-options">
      <!-- Host Session -->
      <div class="option-card host-card" :class="{ disabled: isSyncing }" @click="startHosting">
        <div class="option-icon">
          <span>📡</span>
        </div>
        <div class="option-content">
          <h3>Start Session</h3>
          <p v-if="!isSyncing">Host a listening party and control the music</p>
          <p v-else class="disabled-text">End current session first</p>
        </div>
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="arrow">
          <polyline points="9 18 15 12 9 6"/>
        </svg>
      </div>

      <!-- Join Session -->
      <div class="option-card join-card" :class="{ disabled: isSyncing }" @click="joinSession">
        <div class="option-icon">
          <span>🔗</span>
        </div>
        <div class="option-content">
          <h3>Join Session</h3>
          <p v-if="!isSyncing">Connect to a friend's music session</p>
          <p v-else class="disabled-text">End current session first</p>
        </div>
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="arrow">
          <polyline points="9 18 15 12 9 6"/>
        </svg>
      </div>
    </div>

    <!-- How It Works -->
    <div class="info-section">
      <h3>How Sync Works</h3>
      <div class="steps">
        <div class="step">
          <div class="step-num">1</div>
          <div class="step-text">
            <h4>Connect</h4>
            <p>Devices connect via Wi-Fi Direct - no internet needed</p>
          </div>
        </div>
        <div class="step">
          <div class="step-num">2</div>
          <div class="step-text">
            <h4>Select</h4>
            <p>Host picks the music from their library</p>
          </div>
        </div>
        <div class="step">
          <div class="step-num">3</div>
          <div class="step-text">
            <h4>Play</h4>
            <p>Everyone plays in perfect sync</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Features -->
    <div class="features-section">
      <div class="feature">
        <span class="feature-icon">⚡</span>
        <span class="feature-text">Sub-millisecond sync precision</span>
      </div>
      <div class="feature">
        <span class="feature-icon">📶</span>
        <span class="feature-text">Works without internet</span>
      </div>
      <div class="feature">
        <span class="feature-icon">🔋</span>
        <span class="feature-text">Battery efficient</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '@/stores/sessionStore'
import { useMusicSessionStore } from '@/stores/musicSessionStore'
import SyncStatusDisplay from '@/components/SyncStatusDisplay.vue'

const router = useRouter()
const sessionStore = useSessionStore()
const musicSession = useMusicSessionStore()

// For backward compat with P2P mode
const isHost = computed(() => sessionStore.isHost || musicSession.isHost)
const isSyncing = computed(() => 
  sessionStore.connectionState === 'connected' || 
  sessionStore.isHost ||
  musicSession.isConnected
)
const sessionCode = computed(() => sessionStore.sessionCode || musicSession.roomId || 'N/A')
const deviceCount = computed(() => sessionStore.connectedDevices?.length || musicSession.peerCount || 0)

// Mode selection
const syncMode = ref('wifi') // 'wifi' or 'server'

function startHosting() {
  if (isSyncing.value) return
  router.push('/host-setup')
}

function joinSession() {
  if (isSyncing.value) return
  router.push('/join-session')
}

function goToWaitingRoom() {
  router.push('/waiting-room')
}

async function endSession() {
  if (confirm('End this sync session?')) {
    sessionStore.leaveSession()
    await musicSession.leaveRoom()
  }
}
</script>

<style scoped>
.sync-view {
  padding: 16px;
  padding-top: calc(16px + env(safe-area-inset-top, 0));
  color: #fff;
}

/* Header */
.sync-header {
  margin-bottom: 24px;
}

.sync-header h1 {
  font-size: 28px;
  font-weight: 700;
  margin: 0 0 4px;
}

.subtitle {
  font-size: 14px;
  color: #888;
  margin: 0;
}

/* Active Sync Card */
.active-sync-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  background: linear-gradient(135deg, rgba(0, 255, 136, 0.15) 0%, rgba(0, 200, 100, 0.1) 100%);
  border: 1px solid rgba(0, 255, 136, 0.3);
  border-radius: 16px;
  margin-bottom: 24px;
}

.sync-status {
  display: flex;
  align-items: center;
  gap: 14px;
}

.status-icon {
  position: relative;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.pulse-ring {
  position: absolute;
  inset: 0;
  border: 2px solid #00ff88;
  border-radius: 50%;
  animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.5; transform: scale(1.1); }
}

.status-info {
  display: flex;
  flex-direction: column;
}

.status-label {
  font-size: 15px;
  font-weight: 600;
  color: #00ff88;
}

.status-details {
  font-size: 12px;
  color: #888;
  margin-top: 2px;
}

.manage-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 10px 16px;
  background: rgba(0, 255, 136, 0.2);
  border-radius: 12px;
  color: #00ff88;
  font-size: 14px;
  font-weight: 600;
}

.manage-btn svg {
  width: 16px;
  height: 16px;
}

.session-actions {
  display: flex;
  gap: 8px;
}

.end-btn {
  padding: 10px 16px;
  background: rgba(255, 68, 68, 0.2);
  border-radius: 12px;
  color: #ff6666;
  font-size: 14px;
  font-weight: 600;
}

/* Sync Options */
.sync-options {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 32px;
}

.option-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
  background: #1a1a1a;
  border: 1px solid #2a2a2a;
  border-radius: 16px;
  transition: all 0.2s ease;
}

.option-card.disabled {
  opacity: 0.5;
  pointer-events: none;
}

.disabled-text {
  color: #ff6666 !important;
  font-style: italic;
}

.option-card:active {
  transform: scale(0.98);
  background: #222;
}

.host-card {
  border-color: rgba(0, 255, 136, 0.3);
}

.host-card:hover {
  border-color: #00ff88;
}

.join-card {
  border-color: rgba(139, 92, 246, 0.3);
}

.join-card:hover {
  border-color: #8b5cf6;
}

.option-icon {
  width: 56px;
  height: 56px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
}

.host-card .option-icon {
  background: linear-gradient(135deg, rgba(0, 255, 136, 0.2) 0%, rgba(0, 200, 100, 0.1) 100%);
}

.join-card .option-icon {
  background: linear-gradient(135deg, rgba(139, 92, 246, 0.2) 0%, rgba(100, 50, 200, 0.1) 100%);
}

.option-content {
  flex: 1;
}

.option-content h3 {
  font-size: 17px;
  font-weight: 600;
  margin: 0 0 4px;
  color: #fff;
}

.option-content p {
  font-size: 13px;
  color: #888;
  margin: 0;
}

.arrow {
  width: 20px;
  height: 20px;
  color: #666;
}

/* Info Section */
.info-section {
  margin-bottom: 32px;
}

.info-section h3 {
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 16px;
  color: #888;
}

.steps {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.step {
  display: flex;
  gap: 14px;
  align-items: flex-start;
}

.step-num {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #222;
  border: 1px solid #333;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
  color: #00ff88;
  flex-shrink: 0;
}

.step-text h4 {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 2px;
  color: #fff;
}

.step-text p {
  font-size: 13px;
  color: #666;
  margin: 0;
}

/* Features Section */
.features-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  background: #111;
  border-radius: 14px;
}

.feature {
  display: flex;
  align-items: center;
  gap: 12px;
}

.feature-icon {
  font-size: 18px;
}

.feature-text {
  font-size: 13px;
  color: #888;
}
</style>
