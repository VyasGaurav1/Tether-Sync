<template>
  <div class="host-setup">
    <div class="container">
      <!-- Header -->
      <div class="header">
        <button class="back-btn" @click="handleBack">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>
        <h1 class="title">HOST SESSION</h1>
      </div>

      <!-- Pre-requisite Warning -->
      <div v-if="showPreReqWarning" class="prereq-section">
        <div class="prereq-card">
          <div class="prereq-header">
            <div class="prereq-icon">📋</div>
            <h3>Quick Checklist</h3>
          </div>
          <div class="checklist">
            <div class="checklist-item">
              <div class="check-box">1</div>
              <div class="check-text">
                <span class="check-label">Regular Hotspot</span>
                <span class="check-value off">Must be OFF</span>
              </div>
            </div>
            <div class="checklist-item">
              <div class="check-box">2</div>
              <div class="check-text">
                <span class="check-label">WiFi</span>
                <span class="check-value on">Turn ON</span>
              </div>
            </div>
            <div class="checklist-item">
              <div class="check-box">3</div>
              <div class="check-text">
                <span class="check-label">Location</span>
                <span class="check-value on">Turn ON</span>
              </div>
            </div>
          </div>
        </div>
        
        <button class="btn-start" @click="startSetup">
          <span class="btn-text">Create Session</span>
          <span class="btn-arrow">→</span>
        </button>
      </div>

      <!-- Setup In Progress -->
      <div v-else class="setup-content">
        <!-- Progress Steps (Compact) -->
        <div class="progress-bar">
          <div class="progress-fill" :style="{ width: progressPercent + '%' }"></div>
        </div>
        <div class="progress-steps">
          <div class="progress-step" :class="{ 'done': currentStep > 1, 'active': currentStep === 1 }">
            <span class="step-dot"></span>
            <span class="step-label">Permissions</span>
          </div>
          <div class="progress-step" :class="{ 'done': currentStep > 2, 'active': currentStep === 2, 'error': step2Error }">
            <span class="step-dot"></span>
            <span class="step-label">Hotspot</span>
          </div>
          <div class="progress-step" :class="{ 'done': currentStep > 3, 'active': currentStep === 3 }">
            <span class="step-dot"></span>
            <span class="step-label">Ready</span>
          </div>
        </div>

        <!-- Error State -->
        <div v-if="error" class="error-card">
          <div class="error-header">
            <span class="error-emoji">⚠️</span>
            <h3>{{ error }}</h3>
          </div>
          <p class="error-message">{{ errorHint }}</p>
          <div class="error-buttons">
            <button class="btn-retry" @click="forceResetAndRetry">
              🔄 Force Reset & Retry
            </button>
            <button class="btn-help" @click="showPreReqs">
              📋 Check Requirements
            </button>
          </div>
        </div>

        <!-- Loading State -->
        <div v-else-if="isLoading" class="loading-card">
          <div class="loading-spinner"></div>
          <p class="loading-text">{{ loadingMessage }}</p>
          <p v-if="retryCount > 0" class="retry-badge">Attempt {{ retryCount }}/{{ MAX_RETRIES }}</p>
        </div>

        <!-- Success State -->
        <div v-else-if="isReady" class="success-card">
          <div class="success-header">
            <div class="success-icon-wrapper">
              <div class="success-icon">📡</div>
              <div class="success-pulse"></div>
            </div>
            <h2>Session Active!</h2>
          </div>
          
          <div class="session-code-card">
            <span class="code-label">YOUR SESSION CODE</span>
            <div class="code-value">{{ sessionCode }}</div>
            <span class="code-hint">Others will see your device in Available Hosts</span>
          </div>
          
          <div class="next-steps">
            <div class="next-step-item">
              <span class="step-num">1</span>
              <span>Others tap JOIN on their device</span>
            </div>
            <div class="next-step-item">
              <span class="step-num">2</span>
              <span>They select your device from the list</span>
            </div>
            <div class="next-step-item">
              <span class="step-num">3</span>
              <span>You pick the music to play!</span>
            </div>
          </div>
          
          <button class="btn-continue" @click="goToWaiting">
            <span>Continue to Waiting Room</span>
            <span class="btn-arrow">→</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '@/stores/sessionStore'
import { Capacitor } from '@capacitor/core'
import { registerPlugin } from '@capacitor/core'

const WifiDirect = registerPlugin('WifiDirect')

const router = useRouter()
const sessionStore = useSessionStore()

const isNative = Capacitor.isNativePlatform()
const currentStep = ref(0)
const isLoading = ref(false)
const isReady = ref(false)
const error = ref(null)
const errorHint = ref('')
const loadingMessage = ref('')
const sessionCode = ref('')

const step1Status = ref('Waiting...')
const step2Status = ref('Waiting...')
const step3Status = ref('Waiting...')

const showPreReqWarning = ref(true)
const step2Error = ref(false)
const retryCount = ref(0)
const MAX_RETRIES = 5

// Computed
const progressPercent = computed(() => {
  if (isReady.value) return 100
  return Math.min((currentStep.value / 3) * 100, 100)
})

onMounted(() => {
  // Don't auto-start - wait for user to acknowledge pre-requisites
})

onUnmounted(() => {
  // Cleanup if user leaves before completion
})

async function startSetup() {
  error.value = null
  step2Error.value = false
  isLoading.value = true
  showPreReqWarning.value = false
  retryCount.value = 0
  
  // Try to reset WiFi Direct state before starting
  if (isNative) {
    try {
      console.log('[HostSetup] Resetting WiFi Direct state before setup...')
      await WifiDirect.resetWifiDirect()
      await delay(1000) // Give system time to clean up
    } catch (e) {
      console.log('[HostSetup] Reset warning (continuing anyway):', e)
    }
  }
  
  await runSetupSteps()
}

async function runSetupSteps() {
  try {
    // Step 1: Request Permissions
    currentStep.value = 1
    step1Status.value = 'Requesting...'
    loadingMessage.value = 'Requesting permissions...'
    
    if (isNative) {
      const permResult = await WifiDirect.requestPermissions()
      if (!permResult.allGranted) {
        throw new Error('Permissions not granted')
      }
    }
    
    step1Status.value = 'Granted ✓'
    await delay(300)
    
    // Step 2: Create WiFi Direct Group
    currentStep.value = 2
    step2Status.value = 'Creating...'
    loadingMessage.value = 'Creating hotspot...'
    
    await createHostSession()
    
    step2Status.value = 'Active ✓'
    await delay(300)
    
    // Step 3: Ready
    currentStep.value = 3
    step3Status.value = 'Complete ✓'
    
    isLoading.value = false
    isReady.value = true
    
  } catch (err) {
    console.error('Setup failed:', err)
    handleSetupError(err)
  }
}

async function createHostSession() {
  if (isNative) {
    // Use native WiFi Direct
    sessionCode.value = await sessionStore.initializeAsHost()
  } else {
    // Web fallback
    sessionCode.value = await sessionStore.initializeAsHost()
  }
}

function handleSetupError(err) {
  isLoading.value = false
  const message = err.message || String(err)
  
  if (message.toLowerCase().includes('busy')) {
    if (retryCount.value < MAX_RETRIES) {
      retryCount.value++
      error.value = null
      step2Error.value = false
      loadingMessage.value = `System busy, retrying... (${retryCount.value}/${MAX_RETRIES})`
      isLoading.value = true
      setTimeout(() => runSetupSteps(), 2000 + (retryCount.value * 500))
      return
    }
    step2Error.value = true
    error.value = 'WiFi Direct System Busy'
    errorHint.value = 'The WiFi system is busy. Please:\n• Make sure regular Hotspot is OFF\n• Turn WiFi OFF then ON again\n• Try Force Reset below'
  } else if (message.toLowerCase().includes('permission')) {
    error.value = 'Permissions Required'
    errorHint.value = 'Please grant location and nearby device permissions in your device settings.'
  } else if (message.toLowerCase().includes('group')) {
    step2Error.value = true
    error.value = 'Group Creation Failed'
    errorHint.value = 'Could not create WiFi Direct group. Try Force Reset.'
  } else {
    error.value = 'Setup Failed'
    errorHint.value = message
  }
}

async function retrySetup() {
  retryCount.value = 0
  currentStep.value = 0
  step1Status.value = 'Waiting...'
  step2Status.value = 'Waiting...'
  step3Status.value = 'Waiting...'
  step2Error.value = false
  isReady.value = false
  
  await delay(500)
  startSetup()
}

async function forceResetAndRetry() {
  isLoading.value = true
  loadingMessage.value = 'Force resetting WiFi Direct...'
  error.value = null
  step2Error.value = false
  
  if (isNative) {
    try {
      // Multiple reset attempts to really clear the state
      console.log('[HostSetup] Force reset: removing any existing group...')
      await WifiDirect.resetWifiDirect()
      await delay(2000)
      
      console.log('[HostSetup] Force reset: second pass...')
      await WifiDirect.resetWifiDirect()
      await delay(1500)
    } catch (e) {
      console.log('[HostSetup] Force reset error (continuing):', e)
    }
  }
  
  await retrySetup()
}

function showPreReqs() {
  showPreReqWarning.value = true
  error.value = null
  step2Error.value = false
  isLoading.value = false
  currentStep.value = 0
  step1Status.value = 'Waiting...'
  step2Status.value = 'Waiting...'
  step3Status.value = 'Waiting...'
}

function goToWaiting() {
  router.push('/waiting-room')
}

function handleBack() {
  // Only leave session if setup was completed
  if (sessionStore.isHost) {
    const shouldLeave = confirm('Cancel this session?')
    if (!shouldLeave) return
    sessionStore.leaveSession()
  }
  router.push('/sync')
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}
</script>

<style scoped>
.host-setup {
  width: 100%;
  height: 100%;
  background: #0a0a0a;
  color: #ffffff;
}

.container {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 24px;
  padding-top: calc(24px + env(safe-area-inset-top, 0));
  overflow-y: auto;
}

/* Header */
.header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
}

.back-btn {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #1a1a1a;
  border: 1px solid #333;
  border-radius: 10px;
  color: #ffffff;
  cursor: pointer;
}

.back-btn:active {
  background: #2a2a2a;
}

.back-btn svg {
  width: 20px;
  height: 20px;
}

.title {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 2px;
}

/* Pre-req Section */
.prereq-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.prereq-card {
  background: #1a1a1a;
  border-radius: 20px;
  padding: 24px;
}

.prereq-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
}

.prereq-icon {
  font-size: 28px;
}

.prereq-header h3 {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
}

.checklist {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.checklist-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: #252525;
  border-radius: 12px;
}

.check-box {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #333;
  border-radius: 8px;
  font-weight: 700;
  font-size: 14px;
  color: #888;
}

.check-text {
  flex: 1;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.check-label {
  font-size: 15px;
  color: #ccc;
}

.check-value {
  font-size: 13px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 6px;
}

.check-value.off {
  background: rgba(255, 68, 68, 0.2);
  color: #ff6666;
}

.check-value.on {
  background: rgba(0, 255, 136, 0.2);
  color: #00ff88;
}

/* Start Button */
.btn-start {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  width: 100%;
  padding: 20px;
  background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
  border: none;
  border-radius: 16px;
  cursor: pointer;
  margin-top: auto;
}

.btn-start:active {
  transform: scale(0.98);
}

.btn-text {
  font-size: 18px;
  font-weight: 700;
  color: #000;
}

.btn-arrow {
  font-size: 20px;
  color: #000;
}

/* Progress Bar */
.progress-bar {
  height: 4px;
  background: #333;
  border-radius: 2px;
  margin-bottom: 16px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #00ff88 0%, #00cc6a 100%);
  border-radius: 2px;
  transition: width 0.5s ease;
}

.progress-steps {
  display: flex;
  justify-content: space-between;
  margin-bottom: 32px;
}

.progress-step {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  opacity: 0.4;
}

.progress-step.active,
.progress-step.done {
  opacity: 1;
}

.step-dot {
  width: 12px;
  height: 12px;
  background: #333;
  border-radius: 50%;
}

.progress-step.active .step-dot {
  background: #00ff88;
  box-shadow: 0 0 12px rgba(0, 255, 136, 0.5);
}

.progress-step.done .step-dot {
  background: #00ff88;
}

.progress-step.error .step-dot {
  background: #ff4444;
}

.step-label {
  font-size: 12px;
  color: #888;
}

.progress-step.active .step-label,
.progress-step.done .step-label {
  color: #fff;
}

/* Loading Card */
.loading-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24px;
  padding: 48px;
  background: #1a1a1a;
  border-radius: 20px;
}

.loading-spinner {
  width: 56px;
  height: 56px;
  border: 4px solid #333;
  border-top-color: #00ff88;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.loading-text {
  font-size: 16px;
  color: #888;
  text-align: center;
}

.retry-badge {
  padding: 6px 16px;
  background: rgba(255, 170, 0, 0.2);
  border-radius: 20px;
  font-size: 13px;
  color: #ffaa00;
  font-weight: 500;
}

/* Error Card */
.error-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 32px;
  background: #1a1a1a;
  border-radius: 20px;
  text-align: center;
}

.error-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.error-emoji {
  font-size: 48px;
}

.error-header h3 {
  font-size: 20px;
  font-weight: 600;
  color: #ff6666;
  margin: 0;
}

.error-message {
  font-size: 14px;
  color: #888;
  line-height: 1.6;
  white-space: pre-line;
}

.error-buttons {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  margin-top: 16px;
}

.btn-retry {
  padding: 16px;
  background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
  border: none;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 600;
  color: #000;
  cursor: pointer;
}

.btn-retry:active {
  transform: scale(0.98);
}

.btn-help {
  padding: 14px;
  background: #252525;
  border: 1px solid #404040;
  border-radius: 12px;
  font-size: 14px;
  color: #ccc;
  cursor: pointer;
}

.btn-help:active {
  background: #333;
}

/* Success Card */
.success-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  padding: 24px;
}

.success-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.success-icon-wrapper {
  position: relative;
}

.success-icon {
  font-size: 64px;
  position: relative;
  z-index: 1;
}

.success-pulse {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 100px;
  height: 100px;
  background: rgba(0, 255, 136, 0.2);
  border-radius: 50%;
  animation: pulse-ring 2s ease-out infinite;
}

@keyframes pulse-ring {
  0% { transform: translate(-50%, -50%) scale(0.8); opacity: 1; }
  100% { transform: translate(-50%, -50%) scale(1.5); opacity: 0; }
}

.success-header h2 {
  font-size: 24px;
  font-weight: 700;
  color: #00ff88;
  margin: 0;
}

/* Session Code Card */
.session-code-card {
  width: 100%;
  padding: 24px;
  background: linear-gradient(135deg, #1a1a1a 0%, #252525 100%);
  border: 2px solid #00ff88;
  border-radius: 20px;
  text-align: center;
}

.code-label {
  font-size: 11px;
  color: #888;
  letter-spacing: 2px;
  margin-bottom: 12px;
  display: block;
}

.code-value {
  font-size: 40px;
  font-weight: 800;
  letter-spacing: 10px;
  color: #00ff88;
  font-family: monospace;
  text-shadow: 0 0 30px rgba(0, 255, 136, 0.4);
}

.code-hint {
  font-size: 12px;
  color: #666;
  margin-top: 12px;
  display: block;
}

/* Next Steps */
.next-steps {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px;
  background: #1a1a1a;
  border-radius: 16px;
}

.next-step-item {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 14px;
  color: #ccc;
}

.step-num {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #333;
  border-radius: 50%;
  font-size: 12px;
  font-weight: 600;
  color: #888;
}

/* Continue Button */
.btn-continue {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  width: 100%;
  padding: 18px;
  background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
  border: none;
  border-radius: 14px;
  font-size: 16px;
  font-weight: 700;
  color: #000;
  cursor: pointer;
  margin-top: auto;
}

.btn-continue:active {
  transform: scale(0.98);
}

.btn-continue .btn-arrow {
  font-size: 18px;
}
</style>
