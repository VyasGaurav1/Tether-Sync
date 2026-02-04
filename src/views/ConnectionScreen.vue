<template>
  <div class="connection-screen">
    <div class="container">
      <!-- Logo & Title -->
      <div class="header">
        <div class="logo">
          <div class="logo-icon">
            <div class="wave"></div>
            <div class="wave"></div>
            <div class="wave"></div>
          </div>
        </div>
        <h1 class="title">TETHERSYNC</h1>
        <p class="subtitle">Synchronized Music Playback</p>
      </div>

      <!-- Connection Options -->
      <div class="connection-options">
        <button class="connection-btn host-btn" @click="goToHost">
          <div class="btn-icon">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/>
              <circle cx="12" cy="12" r="3"/>
            </svg>
          </div>
          <div class="btn-content">
            <div class="btn-title">HOST</div>
            <div class="btn-description">Create a session for others to join</div>
          </div>
          <div class="btn-arrow">→</div>
        </button>

        <div class="divider">
          <span>OR</span>
        </div>

        <button class="connection-btn join-btn" @click="goToJoin">
          <div class="btn-icon join-icon">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>
              <polyline points="10 17 15 12 10 7"/>
              <line x1="15" y1="12" x2="3" y2="12"/>
            </svg>
          </div>
          <div class="btn-content">
            <div class="btn-title">JOIN</div>
            <div class="btn-description">Connect to an existing session</div>
          </div>
          <div class="btn-arrow">→</div>
        </button>
      </div>

      <!-- How It Works -->
      <div class="how-it-works">
        <h3>How It Works</h3>
        <div class="steps">
          <div class="step-item">
            <div class="step-number">1</div>
            <div class="step-text">One device hosts the session</div>
          </div>
          <div class="step-item">
            <div class="step-number">2</div>
            <div class="step-text">Other devices join</div>
          </div>
          <div class="step-item">
            <div class="step-number">3</div>
            <div class="step-text">Music plays in perfect sync</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'

const router = useRouter()

function goToHost() {
  router.push('/host')
}

function goToJoin() {
  router.push('/join')
}
</script>

<style scoped>
.connection-screen {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding-top: env(safe-area-inset-top, 0);
  background: linear-gradient(180deg, #0a0a0a 0%, #1a1a1a 100%);
  color: #ffffff;
}

.container {
  max-width: 500px;
  width: 100%;
  padding: 40px 24px;
  display: flex;
  flex-direction: column;
  gap: 48px;
}

/* Header */
.header {
  text-align: center;
}

.logo {
  display: flex;
  justify-content: center;
  margin-bottom: 24px;
}

.logo-icon {
  width: 80px;
  height: 80px;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.wave {
  width: 6px;
  height: 40px;
  background: #00ff88;
  border-radius: 3px;
  animation: wave 1.2s ease-in-out infinite;
}

.wave:nth-child(1) {
  animation-delay: 0s;
}

.wave:nth-child(2) {
  animation-delay: 0.2s;
  height: 60px;
}

.wave:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes wave {
  0%, 100% {
    transform: scaleY(1);
  }
  50% {
    transform: scaleY(0.5);
  }
}

.title {
  font-size: 42px;
  font-weight: 800;
  letter-spacing: 4px;
  background: linear-gradient(135deg, #ffffff 0%, #a0a0a0 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  margin-bottom: 8px;
}

.subtitle {
  font-size: 14px;
  color: #888;
  letter-spacing: 2px;
  text-transform: uppercase;
}

/* Connection Options */
.connection-options {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.connection-btn {
  width: 100%;
  padding: 24px;
  background: #1a1a1a;
  border: 1px solid #333;
  border-radius: 16px;
  display: flex;
  align-items: center;
  gap: 20px;
  transition: all 0.3s ease;
  cursor: pointer;
  color: #ffffff;
}

.connection-btn:active {
  background: #2a2a2a;
  border-color: #00ff88;
  transform: scale(0.98);
}

.btn-icon {
  width: 56px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #00ff88;
  border-radius: 14px;
  flex-shrink: 0;
  color: #000000;
}

.btn-icon svg {
  width: 28px;
  height: 28px;
}

.btn-icon.join-icon {
  background: #0088ff;
}

.btn-content {
  flex: 1;
  text-align: left;
}

.btn-title {
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 2px;
  margin-bottom: 4px;
  color: #ffffff;
}

.btn-description {
  font-size: 13px;
  color: #888;
}

.btn-arrow {
  font-size: 24px;
  color: #555;
  transition: all 0.3s ease;
}

.connection-btn:active .btn-arrow {
  color: #00ff88;
  transform: translateX(4px);
}

.divider {
  position: relative;
  text-align: center;
  color: #555;
  font-size: 12px;
  letter-spacing: 2px;
}

.divider::before,
.divider::after {
  content: '';
  position: absolute;
  top: 50%;
  width: calc(50% - 30px);
  height: 1px;
  background: #333;
}

.divider::before {
  left: 0;
}

.divider::after {
  right: 0;
}

/* How It Works */
.how-it-works {
  text-align: center;
}

.how-it-works h3 {
  font-size: 14px;
  font-weight: 600;
  color: #666;
  text-transform: uppercase;
  letter-spacing: 2px;
  margin-bottom: 20px;
}

.steps {
  display: flex;
  justify-content: center;
  gap: 24px;
}

.step-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.step-number {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #1a1a1a;
  border: 1px solid #333;
  border-radius: 50%;
  font-size: 14px;
  font-weight: 600;
  color: #00ff88;
}

.step-text {
  font-size: 11px;
  color: #666;
  max-width: 80px;
  line-height: 1.4;
}
</style>
