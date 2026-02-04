<template>
  <div 
    v-if="showIndicator"
    class="connection-status"
    :class="[statusClass, { 'expanded': isExpanded }]"
    @click="toggleExpand"
  >
    <div class="status-dot" :class="statusClass"></div>
    <transition name="expand">
      <div v-if="isExpanded" class="status-details">
        <div class="status-text">{{ statusText }}</div>
        <div v-if="showDeviceCount" class="device-count">
          {{ deviceCount }} device{{ deviceCount !== 1 ? 's' : '' }}
        </div>
        <div v-if="showSyncQuality" class="sync-quality">
          Sync: {{ syncQualityText }}
        </div>
        <button 
          v-if="showReconnect" 
          class="reconnect-btn"
          @click.stop="attemptReconnect"
        >
          Reconnect
        </button>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useSessionStore } from '@/stores/sessionStore'
import { connectionManager, ConnectionState } from '@/services/ConnectionManager'

const session = useSessionStore()
const isExpanded = ref(false)

const showIndicator = computed(() => {
  return session.mode !== null
})

const statusClass = computed(() => {
  switch (session.connectionState) {
    case 'connected':
      return 'connected'
    case 'connecting':
      return 'connecting'
    case 'reconnecting':
      return 'reconnecting'
    case 'error':
      return 'error'
    default:
      return 'disconnected'
  }
})

const statusText = computed(() => {
  const modeText = session.mode === 'host' ? 'Host' : 'Client'
  switch (session.connectionState) {
    case 'connected':
      return `${modeText}: Connected`
    case 'connecting':
      return 'Connecting...'
    case 'reconnecting':
      return 'Reconnecting...'
    case 'error':
      return 'Connection Error'
    default:
      return 'Disconnected'
  }
})

const deviceCount = computed(() => session.devices?.length || 0)

const showDeviceCount = computed(() => {
  return session.mode === 'host' && session.connectionState === 'connected'
})

const showSyncQuality = computed(() => {
  return session.connectionState === 'connected' && session.syncStatus
})

const syncQualityText = computed(() => {
  switch (session.syncQuality) {
    case 'excellent':
      return '●●●●'
    case 'good':
      return '●●●○'
    case 'fair':
      return '●●○○'
    case 'poor':
      return '●○○○'
    default:
      return '○○○○'
  }
})

const showReconnect = computed(() => {
  return session.connectionState === 'error' || session.connectionState === 'disconnected'
})

function toggleExpand() {
  isExpanded.value = !isExpanded.value
}

async function attemptReconnect() {
  if (connectionManager.canReconnect()) {
    await connectionManager.reconnect()
  }
}
</script>

<style scoped>
.connection-status {
  position: fixed;
  top: calc(env(safe-area-inset-top, 20px) + 50px);
  right: 12px;
  z-index: 100;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--surface-elevated, rgba(30, 30, 30, 0.95));
  border-radius: 20px;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
}

.connection-status.expanded {
  flex-direction: column;
  align-items: flex-start;
  border-radius: 12px;
  padding: 12px 16px;
}

.status-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.status-dot.connected {
  background: #4ade80;
  box-shadow: 0 0 8px rgba(74, 222, 128, 0.6);
}

.status-dot.connecting,
.status-dot.reconnecting {
  background: #fbbf24;
  animation: pulse 1.5s infinite;
}

.status-dot.error {
  background: #f87171;
  box-shadow: 0 0 8px rgba(248, 113, 113, 0.6);
}

.status-dot.disconnected {
  background: #6b7280;
}

@keyframes pulse {
  0%, 100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.5;
    transform: scale(1.2);
  }
}

.status-details {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.status-text {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary, #fff);
}

.device-count,
.sync-quality {
  font-size: 11px;
  color: var(--text-secondary, rgba(255, 255, 255, 0.7));
}

.sync-quality {
  letter-spacing: 2px;
}

.reconnect-btn {
  margin-top: 8px;
  padding: 6px 12px;
  background: var(--primary, #6366f1);
  color: white;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s;
}

.reconnect-btn:hover {
  background: var(--primary-hover, #4f46e5);
}

.reconnect-btn:active {
  transform: scale(0.98);
}

/* Expand transition */
.expand-enter-active,
.expand-leave-active {
  transition: all 0.3s ease;
}

.expand-enter-from,
.expand-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}
</style>
