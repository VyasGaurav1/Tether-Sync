<template>
  <transition name="slide-up">
    <div v-if="currentTrack && !isFullScreen" class="mini-player" @click="openFullPlayer">
      <div class="mini-progress">
        <div class="mini-progress-fill" :style="{ width: playbackProgress + '%' }"></div>
      </div>
      
      <div class="mini-content">
        <div class="mini-artwork">
          <div class="artwork-placeholder">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M9 18V5l12-2v13"/>
              <circle cx="6" cy="18" r="3"/>
              <circle cx="18" cy="16" r="3"/>
            </svg>
          </div>
        </div>
        
        <div class="mini-info">
          <div class="mini-title">{{ truncateText(currentTrack.name, 30) }}</div>
          <div class="mini-artist">{{ currentTrack.artist || 'Unknown Artist' }}</div>
        </div>
        
        <div class="mini-controls" @click.stop>
          <button class="mini-btn" @click="handlePrevious" :disabled="isClient" :class="{ disabled: isClient }">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/>
            </svg>
          </button>
          
          <button class="mini-btn play-btn" @click="handlePlayPause" :disabled="isClient" :class="{ disabled: isClient }">
            <svg v-if="!isPlaying" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3"/>
            </svg>
            <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="4" width="4" height="16"/>
              <rect x="14" y="4" width="4" height="16"/>
            </svg>
          </button>
          
          <button class="mini-btn" @click="handleNext" :disabled="isClient" :class="{ disabled: isClient }">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/>
            </svg>
          </button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '@/stores/sessionStore'

const router = useRouter()
const sessionStore = useSessionStore()

const props = defineProps({
  isFullScreen: {
    type: Boolean,
    default: false
  }
})

const currentTrack = computed(() => sessionStore.currentTrack)
const isPlaying = computed(() => sessionStore.isPlaying)
const playbackProgress = computed(() => sessionStore.playbackProgress)
const isClient = computed(() => sessionStore.isClient)

function truncateText(text, maxLength) {
  if (!text) return ''
  const baseName = text.replace(/\.[^/.]+$/, '')
  return baseName.length > maxLength ? baseName.substring(0, maxLength - 3) + '...' : baseName
}

function openFullPlayer() {
  router.push('/now-playing')
}

function handlePlayPause() {
  if (isPlaying.value) {
    sessionStore.pausePlayback()
  } else {
    sessionStore.resumePlayback()
  }
}

function handlePrevious() {
  sessionStore.playPrevious()
}

function handleNext() {
  sessionStore.playNext()
}
</script>

<style scoped>
.mini-player {
  position: fixed;
  bottom: 80px;
  left: 8px;
  right: 8px;
  background: linear-gradient(145deg, #1a1a1a 0%, #252525 100%);
  border-radius: 16px;
  overflow: hidden;
  z-index: 100;
  box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.4);
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.mini-progress {
  height: 3px;
  background: #333;
  width: 100%;
}

.mini-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #00ff88 0%, #00cc6a 100%);
  transition: width 0.1s linear;
}

.mini-content {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
}

.mini-artwork {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  overflow: hidden;
  flex-shrink: 0;
  background: linear-gradient(135deg, #2a2a2a 0%, #1a1a1a 100%);
  display: flex;
  align-items: center;
  justify-content: center;
}

.artwork-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.artwork-placeholder svg {
  width: 24px;
  height: 24px;
  stroke: #00ff88;
}

.mini-info {
  flex: 1;
  min-width: 0;
}

.mini-title {
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mini-artist {
  font-size: 12px;
  color: #888;
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mini-controls {
  display: flex;
  align-items: center;
  gap: 4px;
}

.mini-btn {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border-radius: 50%;
  color: #fff;
  transition: all 0.15s ease;
}

.mini-btn:active {
  background: rgba(255, 255, 255, 0.1);
  transform: scale(0.95);
}

.mini-btn svg {
  width: 20px;
  height: 20px;
}

.mini-btn.play-btn {
  width: 44px;
  height: 44px;
  background: #00ff88;
  color: #000;
}

.mini-btn.play-btn:active {
  background: #00cc6a;
}

.mini-btn.play-btn svg {
  width: 22px;
  height: 22px;
}

/* Disabled state for client/joiner */
.mini-btn.disabled,
.mini-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.mini-btn.play-btn.disabled,
.mini-btn.play-btn:disabled {
  background: #555;
  opacity: 0.5;
}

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
