<template>
  <div class="join-session">
    <div class="container">
      <!-- Header -->
      <div class="header">
        <button class="back-btn" @click="handleBack">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>
        <h1 class="title">Join Session</h1>
      </div>

      <!-- WiFi Check -->
      <div v-if="showWifiPrompt" class="wifi-prompt">
        <div class="wifi-icon">📶</div>
        <h3>Wi-Fi Required</h3>
        <p>Please turn on Wi-Fi to find nearby hosts</p>
        <button class="btn btn-primary" @click="checkWifiAndContinue">
          Check Again
        </button>
      </div>

      <!-- Search State -->
      <div v-else-if="isSearching" class="search-state">
        <div class="search-animation">
          <div class="radar">
            <div class="radar-wave"></div>
            <div class="radar-wave"></div>
            <div class="radar-wave"></div>
          </div>
        </div>
        <h3>Searching for Hosts...</h3>
        <p>Make sure a host has started a session nearby</p>
      </div>

      <!-- Available Hosts List -->
      <div v-else-if="!isConnecting" class="hosts-section">
        <div class="section-header">
          <h3>Available Hosts</h3>
          <button class="refresh-btn" @click="refreshHosts" :disabled="isRefreshing">
            <span :class="{ 'spinning': isRefreshing }">🔄</span>
          </button>
        </div>

        <div v-if="discoveredHosts.length === 0" class="no-hosts">
          <div class="empty-icon">📡</div>
          <p>No hosts found nearby</p>
          <p class="hint">Make sure a device is hosting a session</p>
          <button class="btn btn-secondary" @click="refreshHosts">
            Search Again
          </button>
        </div>

        <div v-else class="hosts-list">
          <button
            v-for="host in discoveredHosts"
            :key="host.deviceAddress"
            class="host-item"
            @click="connectToHost(host)"
          >
            <div class="host-icon">📡</div>
            <div class="host-info">
              <div class="host-name">{{ host.deviceName || 'TetherSync Host' }}</div>
              <div class="host-status">{{ host.status || 'Available' }}</div>
            </div>
            <div class="host-arrow">→</div>
          </button>
        </div>
      </div>

      <!-- Connecting State -->
      <div v-else class="connecting-state">
        <div class="spinner-large"></div>
        <h3>Connecting...</h3>
        <p>{{ connectionStatus }}</p>
      </div>

      <!-- Web Fallback: Manual Code Entry -->
      <div v-if="!isNative && !isConnecting" class="code-entry">
        <div class="divider">
          <span>or enter code manually</span>
        </div>
        <div class="code-input-wrapper">
          <input
            v-model="manualCode"
            type="text"
            placeholder="ENTER CODE"
            class="code-input"
            maxlength="6"
            @input="manualCode = manualCode.toUpperCase()"
          />
          <button 
            class="btn btn-primary"
            :disabled="manualCode.length !== 6"
            @click="connectWithCode"
          >
            Join
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '@/stores/sessionStore'
import { Capacitor } from '@capacitor/core'
import { registerPlugin } from '@capacitor/core'

const WifiDirect = registerPlugin('WifiDirect')

const router = useRouter()
const sessionStore = useSessionStore()

const isNative = Capacitor.isNativePlatform()
const showWifiPrompt = ref(false)
const isSearching = ref(false)
const isRefreshing = ref(false)
const isConnecting = ref(false)
const connectionStatus = ref('')
const discoveredHosts = ref([])
const manualCode = ref('')

let discoveryInterval = null

onMounted(async () => {
  if (isNative) {
    await checkWifiAndContinue()
  } else {
    // Web mode - no discovery needed
    isSearching.value = false
  }
})

onUnmounted(() => {
  if (discoveryInterval) {
    clearInterval(discoveryInterval)
  }
  stopDiscovery()
})

async function checkWifiAndContinue() {
  showWifiPrompt.value = false
  
  if (isNative) {
    try {
      // Request permissions first
      const permResult = await WifiDirect.requestPermissions()
      if (!permResult.allGranted) {
        showWifiPrompt.value = true
        return
      }
      
      // Start discovery
      await startDiscovery()
    } catch (err) {
      console.error('WiFi check failed:', err)
      showWifiPrompt.value = true
    }
  }
}

async function startDiscovery() {
  isSearching.value = true
  discoveredHosts.value = []
  
  try {
    // Setup listener for discovered peers
    sessionStore.onPeersDiscovered((peers) => {
      discoveredHosts.value = peers
      if (peers.length > 0) {
        isSearching.value = false
      }
    })
    
    // Start peer discovery
    await sessionStore.startPeerDiscovery()
    
    // After initial search, show results (even if empty)
    setTimeout(() => {
      isSearching.value = false
    }, 5000)
    
    // Keep refreshing periodically
    discoveryInterval = setInterval(async () => {
      if (!isConnecting.value) {
        try {
          await sessionStore.startPeerDiscovery()
        } catch (e) {
          // Ignore refresh errors
        }
      }
    }, 10000)
    
  } catch (err) {
    console.error('Discovery failed:', err)
    isSearching.value = false
  }
}

async function stopDiscovery() {
  if (discoveryInterval) {
    clearInterval(discoveryInterval)
    discoveryInterval = null
  }
  
  if (isNative) {
    try {
      await WifiDirect.stopPeerDiscovery()
    } catch (e) {
      // Ignore
    }
  }
}

async function refreshHosts() {
  isRefreshing.value = true
  discoveredHosts.value = []
  
  try {
    await sessionStore.startPeerDiscovery()
  } catch (err) {
    console.error('Refresh failed:', err)
  }
  
  setTimeout(() => {
    isRefreshing.value = false
  }, 2000)
}

async function connectToHost(host) {
  isConnecting.value = true
  connectionStatus.value = `Connecting to ${host.deviceName || 'host'}...`
  
  try {
    await sessionStore.connectToPeer(host.deviceAddress)
    connectionStatus.value = 'Connected! Entering waiting room...'
    
    setTimeout(() => {
      router.push('/waiting-room')
    }, 500)
  } catch (err) {
    console.error('Connection failed:', err)
    connectionStatus.value = 'Connection failed: ' + (err.message || err)
    
    setTimeout(() => {
      isConnecting.value = false
    }, 2000)
  }
}

async function connectWithCode() {
  if (manualCode.value.length !== 6) return
  
  isConnecting.value = true
  connectionStatus.value = 'Connecting to session...'
  
  try {
    await sessionStore.initializeAsClient(manualCode.value)
    connectionStatus.value = 'Connected!'
    
    setTimeout(() => {
      router.push('/waiting-room')
    }, 500)
  } catch (err) {
    console.error('Connection failed:', err)
    connectionStatus.value = 'Connection failed: ' + (err.message || err)
    
    setTimeout(() => {
      isConnecting.value = false
    }, 2000)
  }
}

function handleBack() {
  stopDiscovery()
  router.push('/sync')
}
</script>

<style scoped>
.join-session {
  width: 100%;
  height: 100%;
  background: linear-gradient(180deg, #0a0a0a 0%, #1a1a1a 100%);
  color: #ffffff;
}

.container {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 24px;
  padding-top: calc(24px + env(safe-area-inset-top, 0));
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
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 1px;
}

/* WiFi Prompt */
.wifi-prompt {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  text-align: center;
}

.wifi-icon {
  font-size: 64px;
}

.wifi-prompt h3 {
  font-size: 24px;
  font-weight: 600;
}

.wifi-prompt p {
  font-size: 14px;
  color: #888;
}

/* Search State */
.search-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24px;
  text-align: center;
}

.search-animation {
  width: 150px;
  height: 150px;
  position: relative;
}

.radar {
  width: 100%;
  height: 100%;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.radar::before {
  content: '📡';
  font-size: 48px;
  z-index: 10;
}

.radar-wave {
  position: absolute;
  width: 100%;
  height: 100%;
  border: 2px solid #00ff88;
  border-radius: 50%;
  animation: radar-pulse 2s ease-out infinite;
  opacity: 0;
}

.radar-wave:nth-child(1) { animation-delay: 0s; }
.radar-wave:nth-child(2) { animation-delay: 0.6s; }
.radar-wave:nth-child(3) { animation-delay: 1.2s; }

@keyframes radar-pulse {
  0% {
    transform: scale(0.5);
    opacity: 0.8;
  }
  100% {
    transform: scale(1.5);
    opacity: 0;
  }
}

.search-state h3 {
  font-size: 20px;
  font-weight: 600;
}

.search-state p {
  font-size: 14px;
  color: #888;
}

/* Hosts Section */
.hosts-section {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.section-header h3 {
  font-size: 18px;
  font-weight: 600;
}

.refresh-btn {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #1a1a1a;
  border: 1px solid #333;
  border-radius: 10px;
  font-size: 20px;
  cursor: pointer;
}

.refresh-btn:active {
  background: #2a2a2a;
}

.refresh-btn .spinning {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* No Hosts */
.no-hosts {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  text-align: center;
}

.empty-icon {
  font-size: 64px;
  opacity: 0.5;
}

.no-hosts p {
  font-size: 16px;
  color: #888;
}

.no-hosts .hint {
  font-size: 14px;
  color: #666;
}

/* Hosts List */
.hosts-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.host-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
  background: #1a1a1a;
  border: 1px solid #333;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  color: #fff;
  text-align: left;
}

.host-item:active {
  background: #2a2a2a;
  border-color: #00ff88;
}

.host-icon {
  font-size: 32px;
}

.host-info {
  flex: 1;
}

.host-name {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 4px;
}

.host-status {
  font-size: 14px;
  color: #00ff88;
  text-transform: capitalize;
}

.host-arrow {
  font-size: 24px;
  color: #00ff88;
}

/* Connecting State */
.connecting-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24px;
  text-align: center;
}

.spinner-large {
  width: 60px;
  height: 60px;
  border: 4px solid #333;
  border-top-color: #00ff88;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

.connecting-state h3 {
  font-size: 20px;
  font-weight: 600;
}

.connecting-state p {
  font-size: 14px;
  color: #888;
}

/* Code Entry (Web Fallback) */
.code-entry {
  margin-top: auto;
  padding-top: 24px;
}

.divider {
  text-align: center;
  color: #666;
  font-size: 12px;
  margin-bottom: 16px;
  position: relative;
}

.divider::before,
.divider::after {
  content: '';
  position: absolute;
  top: 50%;
  width: 30%;
  height: 1px;
  background: #333;
}

.divider::before { left: 0; }
.divider::after { right: 0; }

.code-input-wrapper {
  display: flex;
  gap: 12px;
}

.code-input {
  flex: 1;
  padding: 16px;
  background: #1a1a1a;
  border: 1px solid #333;
  border-radius: 12px;
  color: #fff;
  font-size: 20px;
  font-weight: 700;
  text-align: center;
  letter-spacing: 4px;
  text-transform: uppercase;
}

.code-input:focus {
  outline: none;
  border-color: #00ff88;
}

.code-input::placeholder {
  color: #666;
  font-size: 14px;
  letter-spacing: 1px;
}

/* Buttons */
.btn {
  padding: 16px 32px;
  border: none;
  border-radius: 12px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-primary {
  background: #00ff88;
  color: #000;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary:not(:disabled):active {
  background: #00cc6a;
  transform: scale(0.98);
}

.btn-secondary {
  background: #2a2a2a;
  color: #fff;
  border: 1px solid #333;
}

.btn-secondary:active {
  background: #333;
}
</style>
