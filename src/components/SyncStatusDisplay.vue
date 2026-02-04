<template>
  <div class="sync-status-display" :class="statusClass">
    <div class="sync-indicator">
      <div class="pulse-ring" v-if="isActive"></div>
      <div class="status-dot"></div>
    </div>
    
    <div class="sync-info">
      <span class="status-label">{{ statusLabel }}</span>
      <span class="status-detail" v-if="showDetail">{{ statusDetail }}</span>
    </div>

    <div class="sync-metrics" v-if="showMetrics">
      <div class="metric" v-if="drift !== null">
        <span class="metric-label">Drift</span>
        <span class="metric-value" :class="driftClass">{{ formatDrift }}</span>
      </div>
      <div class="metric" v-if="latency !== null">
        <span class="metric-label">Latency</span>
        <span class="metric-value">{{ latency }}ms</span>
      </div>
      <div class="metric" v-if="peerCount !== null">
        <span class="metric-label">Peers</span>
        <span class="metric-value">{{ peerCount }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useMusicSessionStore } from '@/stores/musicSessionStore'

const props = defineProps({
  showMetrics: {
    type: Boolean,
    default: true
  },
  showDetail: {
    type: Boolean,
    default: true
  },
  compact: {
    type: Boolean,
    default: false
  }
})

const musicSession = useMusicSessionStore()

const isConnected = computed(() => musicSession.isConnected)
const isHost = computed(() => musicSession.isHost)
const roomId = computed(() => musicSession.roomId)
const drift = computed(() => musicSession.currentDrift)
const latency = computed(() => musicSession.networkLatency)
const peerCount = computed(() => musicSession.peerCount)
const syncHealth = computed(() => musicSession.syncHealth)

const isActive = computed(() => isConnected.value && roomId.value)

const statusClass = computed(() => {
  if (!isConnected.value) return 'disconnected'
  if (!roomId.value) return 'idle'
  if (syncHealth.value === 'good') return 'synced'
  if (syncHealth.value === 'warning') return 'drifting'
  return 'poor'
})

const statusLabel = computed(() => {
  if (!isConnected.value) return 'Disconnected'
  if (!roomId.value) return 'Not in session'
  if (isHost.value) return 'Hosting'
  return 'Connected'
})

const statusDetail = computed(() => {
  if (!isConnected.value) return 'Connect to sync server'
  if (!roomId.value) return 'Create or join a room'
  if (isHost.value) return `Room: ${roomId.value}`
  return `Room: ${roomId.value}`
})

const formatDrift = computed(() => {
  if (drift.value === null) return '--'
  const ms = Math.abs(drift.value)
  if (ms < 1) return '<1ms'
  return `${Math.round(ms)}ms`
})

const driftClass = computed(() => {
  if (drift.value === null) return ''
  const ms = Math.abs(drift.value)
  if (ms < 30) return 'good'
  if (ms < 100) return 'warning'
  return 'poor'
})
</script>

<style scoped>
.sync-status-display {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.sync-indicator {
  position: relative;
  width: 12px;
  height: 12px;
}

.status-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: currentColor;
}

.pulse-ring {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid currentColor;
  transform: translate(-50%, -50%);
  opacity: 0;
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% {
    transform: translate(-50%, -50%) scale(0.5);
    opacity: 0.8;
  }
  100% {
    transform: translate(-50%, -50%) scale(1.2);
    opacity: 0;
  }
}

/* Status colors */
.sync-status-display.disconnected {
  color: #ff4444;
}

.sync-status-display.idle {
  color: #888;
}

.sync-status-display.synced {
  color: #00ff88;
}

.sync-status-display.drifting {
  color: #ffbb00;
}

.sync-status-display.poor {
  color: #ff6b00;
}

.sync-info {
  flex: 1;
  min-width: 0;
}

.status-label {
  display: block;
  font-size: 14px;
  font-weight: 600;
  color: #fff;
}

.status-detail {
  display: block;
  font-size: 12px;
  color: #888;
  margin-top: 2px;
}

.sync-metrics {
  display: flex;
  gap: 16px;
}

.metric {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.metric-label {
  font-size: 10px;
  color: #666;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.metric-value {
  font-size: 12px;
  font-weight: 600;
  color: #fff;
  font-variant-numeric: tabular-nums;
}

.metric-value.good {
  color: #00ff88;
}

.metric-value.warning {
  color: #ffbb00;
}

.metric-value.poor {
  color: #ff6b00;
}
</style>
