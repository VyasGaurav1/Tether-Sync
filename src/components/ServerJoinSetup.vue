<template>
  <div class="server-join-setup">
    <div class="container">
      <!-- Header -->
      <div class="header">
        <button class="back-btn" @click="$emit('back')">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>
        <h1 class="title">JOIN ONLINE SESSION</h1>
      </div>

      <!-- Content -->
      <div class="setup-content">
        <!-- Step 1: Enter Code -->
        <div v-if="step === 'code'" class="step-section">
          <h2 class="section-title">Enter Room Code</h2>
          <p class="section-desc">Get the code from the session host</p>
          
          <div class="code-input-group">
            <input
              v-model="roomCode"
              type="text"
              class="code-input"
              placeholder="XXXXXX"
              maxlength="6"
              @input="formatCode"
              @keyup.enter="joinRoom"
            />
            <p class="input-hint">6-character code</p>
          </div>
          
          <button 
            class="btn-join" 
            :disabled="!isCodeValid || isJoining"
            @click="joinRoom"
          >
            <span v-if="isJoining" class="spinner-small"></span>
            <span v-else>Join Session</span>
          </button>
          
          <div v-if="errorMessage" class="inline-error">
            {{ errorMessage }}
          </div>
        </div>

        <!-- Step 2: Connected -->
        <div v-else-if="step === 'connected'" class="step-section">
          <div class="success-card">
            <div class="success-header">
              <div class="success-icon-wrapper">
                <div class="success-icon">🔗</div>
                <div class="success-pulse"></div>
              </div>
              <h2>Connected!</h2>
            </div>
            
            <div class="session-info">
              <div class="info-row">
                <span class="info-label">Room</span>
                <span class="info-value">{{ roomCode }}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Host</span>
                <span class="info-value">{{ hostName }}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Source</span>
                <span class="info-value">{{ sourceLabel }}</span>
              </div>
            </div>
            
            <SyncStatusDisplay :show-metrics="true" />
            
            <div class="notice-box">
              <p>
                <strong>Note:</strong> Playback will be synced to the host's timing.
                Make sure you're using the same music source as the host.
              </p>
            </div>
            
            <button class="btn-continue" @click="goToPlayer">
              <span>Continue to Player</span>
              <span class="btn-arrow">→</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useMusicSessionStore } from '@/stores/musicSessionStore'
import SyncStatusDisplay from '@/components/SyncStatusDisplay.vue'

const emit = defineEmits(['back'])

const router = useRouter()
const musicSession = useMusicSessionStore()

const step = ref('code')
const roomCode = ref('')
const isJoining = ref(false)
const errorMessage = ref('')
const hostName = ref('Host')
const roomSource = ref('')

const isCodeValid = computed(() => roomCode.value.length === 6)

const sourceLabel = computed(() => {
  switch (roomSource.value) {
    case 'LOCAL': return 'Local Files'
    case 'SPOTIFY': return 'Spotify'
    case 'YOUTUBE': return 'YouTube'
    default: return 'Unknown'
  }
})

function formatCode(e) {
  // Uppercase and remove non-alphanumeric
  roomCode.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

async function joinRoom() {
  if (!isCodeValid.value || isJoining.value) return
  
  isJoining.value = true
  errorMessage.value = ''
  
  try {
    // Initialize music session if needed
    await musicSession.initialize()
    
    // Join the room
    const roomInfo = await musicSession.joinRoom(roomCode.value)
    
    if (roomInfo) {
      hostName.value = roomInfo.hostName || 'Host'
      roomSource.value = roomInfo.source || 'LOCAL'
    }
    
    step.value = 'connected'
  } catch (err) {
    console.error('[ServerJoinSetup] Error:', err)
    errorMessage.value = err.message || 'Failed to join room'
  } finally {
    isJoining.value = false
  }
}

function goToPlayer() {
  router.push('/now-playing')
}
</script>

<style scoped>
.server-join-setup {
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
  margin: 0 0 32px;
}

/* Code Input */
.code-input-group {
  margin-bottom: 24px;
}

.code-input {
  width: 100%;
  padding: 20px;
  font-size: 32px;
  font-weight: 700;
  text-align: center;
  letter-spacing: 8px;
  font-family: monospace;
  background: rgba(255, 255, 255, 0.05);
  border: 2px solid rgba(255, 255, 255, 0.1);
  border-radius: 16px;
  color: #fff;
  outline: none;
  transition: border-color 0.2s;
}

.code-input:focus {
  border-color: #6366f1;
}

.code-input::placeholder {
  color: #444;
  letter-spacing: 8px;
}

.input-hint {
  font-size: 12px;
  color: #666;
  text-align: center;
  margin: 8px 0 0;
}

.btn-join {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px 24px;
  background: linear-gradient(135deg, #6366f1, #8b5cf6);
  border: none;
  border-radius: 16px;
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  transition: opacity 0.2s;
}

.btn-join:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.spinner-small {
  width: 20px;
  height: 20px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.inline-error {
  margin-top: 16px;
  padding: 12px;
  background: rgba(255, 68, 68, 0.1);
  border: 1px solid rgba(255, 68, 68, 0.3);
  border-radius: 12px;
  color: #ff6666;
  font-size: 14px;
  text-align: center;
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
  border: 2px solid #6366f1;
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

.session-info {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 16px;
  padding: 16px;
  margin-bottom: 20px;
}

.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}

.info-row:last-child {
  border-bottom: none;
}

.info-label {
  font-size: 14px;
  color: #888;
}

.info-value {
  font-size: 14px;
  font-weight: 600;
  color: #fff;
}

.notice-box {
  background: rgba(255, 187, 0, 0.1);
  border: 1px solid rgba(255, 187, 0, 0.3);
  border-radius: 12px;
  padding: 12px 16px;
  margin: 20px 0;
  text-align: left;
}

.notice-box p {
  font-size: 13px;
  color: #ccc;
  margin: 0;
  line-height: 1.5;
}

.notice-box strong {
  color: #ffbb00;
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
</style>
