<template>
  <div class="splash-screen" :class="{ 'fade-out': isExiting }">
    <!-- Animated background -->
    <div class="background-gradient"></div>
    <div class="background-glow"></div>
    <div class="background-particles">
      <div class="particle" v-for="i in 20" :key="i" :style="getParticleStyle(i)"></div>
    </div>
    
    <!-- Main logo container -->
    <div class="logo-container" :class="{ 'animate-in': showLogo }">
      <!-- App name with enhanced letter animation -->
      <div class="app-name">
        <span class="letter" v-for="(letter, index) in appNameLetters" :key="index" :style="{ animationDelay: `${0.3 + index * 0.06}s` }">
          {{ letter }}
        </span>
      </div>
      
      <!-- Tagline -->
      <div class="tagline" :class="{ 'show': showTagline }">
        <span class="tagline-icon">♪</span>
        Music in Perfect Sync
        <span class="tagline-icon">♪</span>
      </div>
    </div>
    
    <!-- Loading indicator -->
    <div class="loading-section" :class="{ 'show': showLoading }">
      <div class="loading-bar">
        <div class="loading-progress" :style="{ width: `${loadingProgress}%` }">
          <div class="loading-shimmer"></div>
        </div>
      </div>
      <span class="loading-text">{{ loadingText }}</span>
    </div>
    
    <!-- Version info -->
    <div class="version-info" :class="{ 'show': showVersion }">
      <span>v1.0.0</span>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '@/stores/sessionStore'

const router = useRouter()
const sessionStore = useSessionStore()

const showLogo = ref(false)
const showTagline = ref(false)
const showLoading = ref(false)
const showVersion = ref(false)
const isExiting = ref(false)
const loadingProgress = ref(0)
const loadingText = ref('Starting up...')

const appNameLetters = computed(() => 'TetherSync'.split(''))

function getParticleStyle(index) {
  const angle = (index / 20) * 360
  const delay = Math.random() * 2
  const duration = 4 + Math.random() * 3
  const distance = 80 + Math.random() * 80
  const size = 2 + Math.random() * 4
  
  return {
    '--angle': `${angle}deg`,
    '--delay': `${delay}s`,
    '--duration': `${duration}s`,
    '--distance': `${distance}px`,
    '--size': `${size}px`,
    '--opacity': `${0.3 + Math.random() * 0.5}`
  }
}

async function initializeApp() {
  // Stage 1: Show logo immediately
  setTimeout(() => {
    showLogo.value = true
  }, 50)
  
  // Stage 2: Show tagline
  setTimeout(() => {
    showTagline.value = true
  }, 800)
  
  // Stage 3: Show loading
  setTimeout(() => {
    showLoading.value = true
    showVersion.value = true
  }, 1200)
  
  // Stage 4: Real initialization with progress
  await performInitialization()
  
  // Stage 5: Exit animation
  setTimeout(() => {
    isExiting.value = true
  }, 2500)
  
  // Stage 6: Navigate to home
  setTimeout(() => {
    router.replace('/')
  }, 3000)
}

async function performInitialization() {
  const stages = [
    { progress: 15, text: 'Loading preferences...', action: () => sessionStore.loadUserProfile() },
    { progress: 35, text: 'Preparing audio engine...', action: null },
    { progress: 55, text: 'Scanning music library...', action: async () => {
      try {
        await sessionStore.loadMusicLibrary()
      } catch (e) {
        console.log('[Splash] Library load deferred')
      }
    }},
    { progress: 75, text: 'Setting up sync...', action: null },
    { progress: 90, text: 'Almost ready...', action: null },
    { progress: 100, text: 'Welcome!', action: null }
  ]
  
  for (const stage of stages) {
    await new Promise(resolve => setTimeout(resolve, 180))
    loadingProgress.value = stage.progress
    loadingText.value = stage.text
    if (stage.action) {
      try {
        await stage.action()
      } catch (e) {
        console.log('[Splash] Stage action failed:', e)
      }
    }
  }
}

onMounted(() => {
  initializeApp()
})
</script>

<style scoped>
.splash-screen {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: #0a0a0a;
  z-index: 9999;
  overflow: hidden;
  transition: opacity 0.5s ease;
}

.splash-screen.fade-out {
  opacity: 0;
}

/* Background Effects */
.background-gradient {
  position: absolute;
  inset: 0;
  background: 
    radial-gradient(circle at 50% 30%, rgba(0, 255, 136, 0.12) 0%, transparent 50%),
    radial-gradient(circle at 20% 80%, rgba(0, 204, 106, 0.06) 0%, transparent 40%),
    radial-gradient(circle at 80% 70%, rgba(0, 255, 136, 0.04) 0%, transparent 40%);
}

.background-glow {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 300px;
  height: 300px;
  transform: translate(-50%, -50%);
  background: radial-gradient(circle, rgba(0, 255, 136, 0.15) 0%, transparent 70%);
  animation: glow-pulse 3s ease-in-out infinite;
}

@keyframes glow-pulse {
  0%, 100% { opacity: 0.5; transform: translate(-50%, -50%) scale(1); }
  50% { opacity: 0.8; transform: translate(-50%, -50%) scale(1.1); }
}

.background-particles {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.particle {
  position: absolute;
  top: 50%;
  left: 50%;
  width: var(--size);
  height: var(--size);
  background: #00ff88;
  border-radius: 50%;
  opacity: 0;
  animation: particle-float var(--duration) ease-in-out var(--delay) infinite;
  box-shadow: 0 0 6px rgba(0, 255, 136, 0.6);
}

@keyframes particle-float {
  0%, 100% {
    opacity: 0;
    transform: translate(-50%, -50%) rotate(var(--angle)) translateY(0) scale(0);
  }
  20% {
    opacity: var(--opacity);
    transform: translate(-50%, -50%) rotate(var(--angle)) translateY(calc(var(--distance) * -0.3)) scale(1);
  }
  80% {
    opacity: var(--opacity);
    transform: translate(-50%, -50%) rotate(var(--angle)) translateY(calc(var(--distance) * -0.9)) scale(0.8);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -50%) rotate(var(--angle)) translateY(calc(var(--distance) * -1)) scale(0);
  }
}

/* Logo Container */
.logo-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  opacity: 0;
  transform: scale(0.8) translateY(20px);
  transition: all 1s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.logo-container.animate-in {
  opacity: 1;
  transform: scale(1) translateY(0);
}

.logo-wrapper {
  position: relative;
  width: 150px;
  height: 150px;
  margin-bottom: 28px;
}

.logo-glow {
  position: absolute;
  inset: -20px;
  background: radial-gradient(circle, rgba(0, 255, 136, 0.25) 0%, transparent 70%);
  border-radius: 50%;
  animation: logo-glow-pulse 2s ease-in-out infinite;
}

@keyframes logo-glow-pulse {
  0%, 100% { opacity: 0.6; transform: scale(1); }
  50% { opacity: 1; transform: scale(1.05); }
}

.logo-svg {
  position: relative;
  width: 100%;
  height: 100%;
  z-index: 1;
}

/* Logo Animations */
.glow-ring {
  opacity: 0;
  animation: ring-glow 2s ease-in-out infinite 0.5s;
}

@keyframes ring-glow {
  0%, 100% { opacity: 0.3; }
  50% { opacity: 0.6; }
}

.outer-ring {
  stroke-dasharray: 340;
  stroke-dashoffset: 340;
  animation: draw-ring 1.2s ease-out forwards 0.2s;
}

.inner-ring {
  stroke-dasharray: 302;
  stroke-dashoffset: 302;
  animation: draw-ring 1s ease-out forwards 0.4s;
}

@keyframes draw-ring {
  to {
    stroke-dashoffset: 0;
  }
}

.wave-bar {
  transform-origin: center bottom;
  animation: wave-pulse 0.8s ease-in-out infinite;
}

.wave-1 { animation-delay: 0s; }
.wave-2 { animation-delay: 0.1s; }
.wave-3 { animation-delay: 0.2s; }
.wave-4 { animation-delay: 0.3s; }
.wave-5 { animation-delay: 0.4s; }

@keyframes wave-pulse {
  0%, 100% {
    transform: scaleY(0.5);
    opacity: 0.7;
  }
  50% {
    transform: scaleY(1);
    opacity: 1;
  }
}

.sync-dot {
  opacity: 0;
  animation: dot-appear 0.4s ease forwards, dot-pulse 1.5s ease-in-out infinite 1s;
}

.dot-1 { animation-delay: 0.8s, 1.2s; }
.dot-2 { animation-delay: 1s, 1.4s; }

@keyframes dot-appear {
  to {
    opacity: 1;
  }
}

@keyframes dot-pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.6; transform: scale(1.3); }
}

.sync-line {
  stroke-dashoffset: 100;
  animation: line-draw 0.6s ease forwards 1.2s, line-flow 2s linear infinite 1.8s;
}

@keyframes line-draw {
  to {
    stroke-dashoffset: 0;
  }
}

@keyframes line-flow {
  0% { stroke-dashoffset: 0; }
  100% { stroke-dashoffset: -20; }
}

/* App Name */
.app-name {
  font-size: 40px;
  font-weight: 800;
  letter-spacing: -1px;
  margin-bottom: 12px;
  display: flex;
}

.letter {
  display: inline-block;
  opacity: 0;
  transform: translateY(30px) rotateX(-90deg);
  animation: letter-appear 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  background: linear-gradient(135deg, #ffffff 30%, #00ff88 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  text-shadow: 0 0 30px rgba(0, 255, 136, 0.3);
}

@keyframes letter-appear {
  to {
    opacity: 1;
    transform: translateY(0) rotateX(0);
  }
}

/* Tagline */
.tagline {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: #888;
  letter-spacing: 3px;
  text-transform: uppercase;
  opacity: 0;
  transform: translateY(15px);
  transition: all 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.tagline.show {
  opacity: 1;
  transform: translateY(0);
}

.tagline-icon {
  color: #00ff88;
  font-size: 10px;
  animation: note-bounce 1s ease-in-out infinite;
}

.tagline-icon:last-child {
  animation-delay: 0.5s;
}

@keyframes note-bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-3px); }
}

/* Loading Section */
.loading-section {
  position: absolute;
  bottom: 120px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  opacity: 0;
  transform: translateY(20px);
  transition: all 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.loading-section.show {
  opacity: 1;
  transform: translateY(0);
}

.loading-bar {
  width: 200px;
  height: 4px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 4px;
  overflow: hidden;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.3);
}

.loading-progress {
  position: relative;
  height: 100%;
  background: linear-gradient(90deg, #00cc6a, #00ff88, #00cc6a);
  background-size: 200% 100%;
  border-radius: 4px;
  transition: width 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  animation: shimmer 2s linear infinite;
  overflow: hidden;
}

.loading-shimmer {
  position: absolute;
  top: 0;
  left: -100%;
  width: 100%;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.3), transparent);
  animation: shimmer-move 1.5s ease-in-out infinite;
}

@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

@keyframes shimmer-move {
  0% { left: -100%; }
  100% { left: 100%; }
}

.loading-text {
  font-size: 12px;
  color: #666;
  letter-spacing: 0.5px;
  transition: color 0.3s ease;
}

/* Version Info */
.version-info {
  position: absolute;
  bottom: 40px;
  font-size: 11px;
  color: #333;
  opacity: 0;
  transition: all 0.4s ease;
  letter-spacing: 1px;
}

.version-info.show {
  opacity: 1;
  color: #444;
}
</style>
