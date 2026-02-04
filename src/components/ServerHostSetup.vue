<template>
  <div class="server-host-setup">
    <div class="container">
      <!-- Header -->
      <div class="header">
        <button class="back-btn" @click="$emit('back')">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>
        <h1 class="title">HOST ONLINE SESSION</h1>
      </div>

      <!-- Content -->
      <div class="setup-content">
        <!-- Step 1: Select Music Source -->
        <div v-if="step === 'source'" class="step-section">
          <h2 class="section-title">Select Music Source</h2>
          <p class="section-desc">Choose where you want to play music from</p>
          
          <SourceSelector 
            @select="handleSourceSelect"
          />
        </div>

        <!-- Step 2: Create Room -->
        <div v-else-if="step === 'connect'" class="step-section">
          <h2 class="section-title">Creating Room...</h2>
          
          <div class="loading-state">
            <div class="spinner"></div>
            <p>{{ statusMessage }}</p>
          </div>
        </div>

        <!-- Step 3: Room Ready -->
        <div v-else-if="step === 'ready'" class="step-section">
          <div class="success-card">
            <div class="success-header">
              <div class="success-icon-wrapper">
                <div class="success-icon">📡</div>
                <div class="success-pulse"></div>
              </div>
              <h2>Session Active!</h2>
            </div>
            
            <div class="session-code-card">
              <span class="code-label">ROOM CODE</span>
              <div class="code-value">{{ roomCode }}</div>
              <span class="code-hint">Share this code with others to join</span>
            </div>
            
            <div class="source-indicator">
              <span class="source-label">Playing from:</span>
              <span class="source-value">{{ sourceLabel }}</span>
            </div>
            
            <SyncStatusDisplay :show-metrics="true" />
            
            <div class="next-steps">
              <div class="next-step-item">
                <span class="step-num">1</span>
                <span>Share the room code with friends</span>
              </div>
              <div class="next-step-item">
                <span class="step-num">2</span>
                <span>Wait for them to join</span>
              </div>
              <div class="next-step-item">
                <span class="step-num">3</span>
                <span>Select music and start playing!</span>
              </div>
            </div>
            
            <button class="btn-continue" @click="goToWaitingRoom">
              <span>Continue to Waiting Room</span>
              <span class="btn-arrow">→</span>
            </button>
          </div>
        </div>

        <!-- Error State -->
        <div v-else-if="step === 'error'" class="step-section">
          <div class="error-card">
            <div class="error-header">
              <span class="error-emoji">⚠️</span>
              <h3>Connection Failed</h3>
            </div>
            <p class="error-message">{{ errorMessage }}</p>
            <div class="error-buttons">
              <button class="btn-retry" @click="retry">
                🔄 Retry
              </button>
              <button class="btn-help" @click="$emit('back')">
                ← Go Back
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useMusicSessionStore } from '@/stores/musicSessionStore'
import SourceSelector from '@/components/SourceSelector.vue'
import SyncStatusDisplay from '@/components/SyncStatusDisplay.vue'

const emit = defineEmits(['back'])

const router = useRouter()
const musicSession = useMusicSessionStore()

const step = ref('source')
const selectedSource = ref(null)
const statusMessage = ref('')
const errorMessage = ref('')
const roomCode = computed(() => musicSession.roomId)

const sourceLabel = computed(() => {
  switch (selectedSource.value) {
    case 'local': return 'Local Files'
    case 'spotify': return 'Spotify'
    case 'youtube': return 'YouTube'
    default: return 'Unknown'
  }
})

async function handleSourceSelect(source) {
  selectedSource.value = source
  step.value = 'connect'
  statusMessage.value = 'Connecting to sync server...'
  
  try {
    // Initialize music session if needed
    await musicSession.initialize()
    
    statusMessage.value = 'Creating room...'
    
    // Create room
    await musicSession.createRoom(source)
    
    step.value = 'ready'
  } catch (err) {
    console.error('[ServerHostSetup] Error:', err)
    errorMessage.value = err.message || 'Failed to create room'
    step.value = 'error'
  }
}

async function retry() {
  if (selectedSource.value) {
    await handleSourceSelect(selectedSource.value)
  } else {
    step.value = 'source'
  }
}

function goToWaitingRoom() {
  router.push('/waiting-room')
}

onUnmounted(() => {
  // Don't clean up - session should persist
})
</script>

<style scoped>
.server-host-setup {
  min-height: 100vh;
  background: linear-gradient(135deg, #0f0f0f 0%, #1a1a2e 100%);
  color: #fff;
}

.container {
  padding: 16px;
  padding-top: calc(16px + env(safe-area-inset-top, 0));
  max-width: 500px;
  margin: 0 auto;
}

/* Header */
.header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 24px;
}

.back-btn {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 12px;
  color: #fff;
}

.back-btn svg {
  width: 24px;
  height: 24px;
}

.title {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 1px;
  margin: 0;
}

/* Step Section */
.step-section {
  padding: 16px 0;
}

.section-title {
  font-size: 20px;
  font-weight: 600;
  margin: 0 0 8px;
}

.section-desc {
  font-size: 14px;
  color: #888;
  margin: 0 0 24px;
}

/* Loading State */
.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 48px 0;
}

.spinner {
  width: 48px;
  height: 48px;
  border: 3px solid rgba(255, 255, 255, 0.1);
  border-top-color: #00ff88;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.loading-state p {
  font-size: 14px;
  color: #888;
}

/* Success Card */
.success-card {
  text-align: center;
}

.success-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}

.success-icon-wrapper {
  position: relative;
  width: 80px;
  height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.success-icon {
  font-size: 40px;
  z-index: 1;
}

.success-pulse {
  position: absolute;
  inset: 0;
  border: 2px solid #00ff88;
  border-radius: 50%;
  animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.3; transform: scale(1.2); }
}

.success-header h2 {
  font-size: 24px;
  font-weight: 700;
  margin: 0;
  color: #00ff88;
}

.session-code-card {
  background: rgba(0, 255, 136, 0.1);
  border: 1px solid rgba(0, 255, 136, 0.3);
  border-radius: 16px;
  padding: 20px;
  margin-bottom: 20px;
}

.code-label {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 2px;
  color: #888;
  display: block;
  margin-bottom: 8px;
}

.code-value {
  font-size: 36px;
  font-weight: 800;
  letter-spacing: 6px;
  color: #00ff88;
  font-family: monospace;
}

.code-hint {
  font-size: 12px;
  color: #666;
  display: block;
  margin-top: 8px;
}

.source-indicator {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-bottom: 20px;
  padding: 12px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 12px;
}

.source-label {
  font-size: 14px;
  color: #888;
}

.source-value {
  font-size: 14px;
  font-weight: 600;
  color: #fff;
}

.next-steps {
  text-align: left;
  margin: 24px 0;
}

.next-step-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}

.next-step-item:last-child {
  border-bottom: none;
}

.step-num {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 255, 136, 0.2);
  border-radius: 50%;
  font-size: 14px;
  font-weight: 600;
  color: #00ff88;
}

.btn-continue {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px 24px;
  background: linear-gradient(135deg, #00ff88, #00cc6a);
  border: none;
  border-radius: 16px;
  color: #000;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  margin-top: 16px;
}

.btn-arrow {
  font-size: 20px;
}

/* Error Card */
.error-card {
  text-align: center;
  padding: 32px 16px;
  background: rgba(255, 68, 68, 0.1);
  border: 1px solid rgba(255, 68, 68, 0.3);
  border-radius: 16px;
}

.error-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.error-emoji {
  font-size: 48px;
}

.error-header h3 {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
  color: #ff6666;
}

.error-message {
  font-size: 14px;
  color: #888;
  margin: 0 0 24px;
  white-space: pre-line;
}

.error-buttons {
  display: flex;
  gap: 12px;
  justify-content: center;
}

.btn-retry, .btn-help {
  padding: 12px 24px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.btn-retry {
  background: rgba(255, 68, 68, 0.2);
  color: #ff6666;
}

.btn-help {
  background: rgba(255, 255, 255, 0.1);
  color: #888;
}
</style>
