<template>
  <div class="queue-panel" :class="{ 'open': isOpen }">
    <!-- Panel Header -->
    <div class="panel-header" @click="$emit('close')">
      <div class="drag-handle"></div>
      <h3 class="panel-title">{{ t('queue.title') }}</h3>
      <span class="track-count">{{ queue.length }} {{ t('queue.tracks') }}</span>
    </div>

    <!-- Queue Content -->
    <div class="queue-content">
      <!-- Now Playing -->
      <div v-if="currentTrack" class="now-playing-section">
        <div class="section-label">{{ t('queue.nowPlaying') }}</div>
        <div class="queue-item current">
          <div class="item-number">
            <span class="playing-indicator">
              <span class="bar"></span>
              <span class="bar"></span>
              <span class="bar"></span>
            </span>
          </div>
          <div class="item-info">
            <div class="item-title">{{ currentTrack.title || currentTrack.name }}</div>
            <div class="item-artist">{{ currentTrack.artist || 'Unknown Artist' }}</div>
          </div>
          <div class="item-duration">{{ formatDuration(currentTrack.duration) }}</div>
        </div>
      </div>

      <!-- Up Next -->
      <div v-if="upNext.length > 0" class="up-next-section">
        <div class="section-label">{{ t('queue.upNext') }}</div>
        <TransitionGroup name="queue-item" tag="div" class="queue-list">
          <div 
            v-for="(track, index) in upNext" 
            :key="track.id || index"
            class="queue-item"
            :class="{ 'dragging': dragIndex === index }"
            draggable="true"
            @dragstart="onDragStart(index, $event)"
            @dragover.prevent="onDragOver(index)"
            @dragend="onDragEnd"
            @click="playTrackAt(currentQueueIndex + 1 + index)"
          >
            <div class="item-number">{{ index + 1 }}</div>
            <div class="item-info">
              <div class="item-title">{{ track.title || track.name }}</div>
              <div class="item-artist">{{ track.artist || 'Unknown Artist' }}</div>
            </div>
            <div class="item-actions">
              <span class="item-duration">{{ formatDuration(track.duration) }}</span>
              <button 
                class="remove-btn" 
                @click.stop="removeFromQueue(currentQueueIndex + 1 + index)"
                :aria-label="t('queue.remove')"
              >
                ×
              </button>
            </div>
          </div>
        </TransitionGroup>
      </div>

      <!-- Empty State -->
      <div v-if="queue.length === 0" class="empty-state">
        <div class="empty-icon">🎵</div>
        <div class="empty-text">{{ t('queue.empty') }}</div>
        <div class="empty-hint">{{ t('queue.addHint') }}</div>
      </div>

      <!-- Clear Queue Button -->
      <button 
        v-if="upNext.length > 0 && isHost"
        class="clear-queue-btn"
        @click="clearQueue"
      >
        {{ t('queue.clear') }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useSessionStore } from '@/stores/sessionStore'
import { useI18n } from '@/services/i18n'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false
  }
})

defineEmits(['close'])

const { t } = useI18n()
const session = useSessionStore()

const dragIndex = ref(null)
const dragOverIndex = ref(null)

const queue = computed(() => session.queue || [])
const currentQueueIndex = computed(() => session.currentQueueIndex)
const currentTrack = computed(() => session.currentTrack)
const isHost = computed(() => session.isHost)

const upNext = computed(() => {
  if (currentQueueIndex.value < 0 || currentQueueIndex.value >= queue.value.length - 1) {
    return []
  }
  return queue.value.slice(currentQueueIndex.value + 1)
})

function formatDuration(seconds) {
  if (!seconds || isNaN(seconds)) return '--:--'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function playTrackAt(index) {
  if (!isHost.value) return
  session.playQueueItem(index)
}

function removeFromQueue(index) {
  if (!isHost.value) return
  session.removeFromQueue(index)
}

function clearQueue() {
  if (!isHost.value) return
  session.clearQueue()
}

// Drag and drop
function onDragStart(index, event) {
  if (!isHost.value) return
  dragIndex.value = index
  event.dataTransfer.effectAllowed = 'move'
}

function onDragOver(index) {
  if (!isHost.value || dragIndex.value === null) return
  dragOverIndex.value = index
}

function onDragEnd() {
  if (!isHost.value || dragIndex.value === null || dragOverIndex.value === null) return
  
  if (dragIndex.value !== dragOverIndex.value) {
    const actualFromIndex = currentQueueIndex.value + 1 + dragIndex.value
    const actualToIndex = currentQueueIndex.value + 1 + dragOverIndex.value
    session.reorderQueue(actualFromIndex, actualToIndex)
  }
  
  dragIndex.value = null
  dragOverIndex.value = null
}
</script>

<style scoped>
.queue-panel {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  max-height: 70vh;
  background: var(--surface-elevated, #1a1a1a);
  border-radius: 20px 20px 0 0;
  transform: translateY(100%);
  transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
  z-index: 200;
  display: flex;
  flex-direction: column;
  box-shadow: 0 -5px 30px rgba(0, 0, 0, 0.5);
}

.queue-panel.open {
  transform: translateY(0);
}

.panel-header {
  padding: 16px 20px;
  display: flex;
  align-items: center;
  gap: 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  cursor: pointer;
}

.drag-handle {
  width: 40px;
  height: 4px;
  background: rgba(255, 255, 255, 0.3);
  border-radius: 2px;
  position: absolute;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
}

.panel-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary, #fff);
  margin: 0;
  flex: 1;
}

.track-count {
  font-size: 13px;
  color: var(--text-secondary, rgba(255, 255, 255, 0.6));
}

.queue-content {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  padding-bottom: calc(16px + env(safe-area-inset-bottom, 20px));
}

.section-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary, rgba(255, 255, 255, 0.6));
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 8px;
}

.now-playing-section {
  margin-bottom: 24px;
}

.queue-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.05);
  margin-bottom: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.queue-item:hover {
  background: rgba(255, 255, 255, 0.1);
}

.queue-item.current {
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.2), rgba(139, 92, 246, 0.2));
  border: 1px solid rgba(99, 102, 241, 0.3);
}

.queue-item.dragging {
  opacity: 0.5;
  transform: scale(0.98);
}

.item-number {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: var(--text-secondary, rgba(255, 255, 255, 0.6));
}

.playing-indicator {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: 16px;
}

.playing-indicator .bar {
  width: 3px;
  background: var(--primary, #6366f1);
  border-radius: 2px;
  animation: soundBars 0.8s ease-in-out infinite;
}

.playing-indicator .bar:nth-child(1) {
  height: 60%;
  animation-delay: 0s;
}

.playing-indicator .bar:nth-child(2) {
  height: 100%;
  animation-delay: 0.2s;
}

.playing-indicator .bar:nth-child(3) {
  height: 40%;
  animation-delay: 0.4s;
}

@keyframes soundBars {
  0%, 100% {
    transform: scaleY(1);
  }
  50% {
    transform: scaleY(0.5);
  }
}

.item-info {
  flex: 1;
  min-width: 0;
}

.item-title {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-primary, #fff);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.item-artist {
  font-size: 13px;
  color: var(--text-secondary, rgba(255, 255, 255, 0.6));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.item-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.item-duration {
  font-size: 13px;
  color: var(--text-secondary, rgba(255, 255, 255, 0.6));
}

.remove-btn {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(239, 68, 68, 0.2);
  border: none;
  border-radius: 50%;
  color: #ef4444;
  font-size: 18px;
  cursor: pointer;
  opacity: 0;
  transition: all 0.2s;
}

.queue-item:hover .remove-btn {
  opacity: 1;
}

.remove-btn:active {
  transform: scale(0.9);
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  text-align: center;
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.empty-text {
  font-size: 18px;
  font-weight: 500;
  color: var(--text-primary, #fff);
  margin-bottom: 8px;
}

.empty-hint {
  font-size: 14px;
  color: var(--text-secondary, rgba(255, 255, 255, 0.6));
}

.clear-queue-btn {
  width: 100%;
  padding: 14px;
  margin-top: 16px;
  background: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.3);
  border-radius: 12px;
  color: #ef4444;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.clear-queue-btn:hover {
  background: rgba(239, 68, 68, 0.2);
}

.clear-queue-btn:active {
  transform: scale(0.98);
}

/* Queue item transitions */
.queue-item-enter-active,
.queue-item-leave-active {
  transition: all 0.3s ease;
}

.queue-item-enter-from {
  opacity: 0;
  transform: translateX(-20px);
}

.queue-item-leave-to {
  opacity: 0;
  transform: translateX(20px);
}

.queue-item-move {
  transition: transform 0.3s ease;
}
</style>
