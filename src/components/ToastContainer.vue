<template>
  <Teleport to="body">
    <div class="toast-container">
      <TransitionGroup name="toast">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          class="toast"
          :class="[`toast-${toast.type}`]"
          @click="toast.dismissible && dismiss(toast.id)"
        >
          <span class="toast-icon">{{ toast.icon }}</span>
          <span class="toast-message">{{ toast.message }}</span>
          
          <!-- Action button -->
          <button 
            v-if="toast.action" 
            class="toast-action"
            @click.stop="handleAction(toast)"
          >
            {{ toast.action.label }}
          </button>
          
          <!-- Progress bar -->
          <div 
            v-if="toast.duration > 0 && !toast.action" 
            class="toast-progress"
            :style="{ animationDuration: toast.duration + 'ms' }"
          />
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup>
import { useToast } from '@/services/ToastService'

const { toasts, dismiss } = useToast()

function handleAction(toast) {
  if (toast.action?.callback) {
    toast.action.callback()
  }
  dismiss(toast.id)
}
</script>

<style scoped>
.toast-container {
  position: fixed;
  bottom: 100px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column-reverse;
  gap: 10px;
  z-index: 9999;
  pointer-events: none;
  width: calc(100% - 32px);
  max-width: 400px;
}

.toast {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 18px;
  background: #1f1f1f;
  border-radius: 14px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
  pointer-events: auto;
  cursor: pointer;
  position: relative;
  overflow: hidden;
  border: 1px solid #333;
}

.toast-icon {
  font-size: 18px;
  flex-shrink: 0;
}

.toast-message {
  flex: 1;
  font-size: 14px;
  font-weight: 500;
  color: #fff;
  line-height: 1.4;
}

.toast-action {
  padding: 6px 14px;
  background: rgba(255, 255, 255, 0.1);
  border: none;
  border-radius: 8px;
  color: #00ff88;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.2s;
}

.toast-action:active {
  background: rgba(255, 255, 255, 0.2);
}

/* Toast types */
.toast-success {
  border-color: #10b981;
  background: linear-gradient(135deg, #1a1a1a 0%, #0d3320 100%);
}

.toast-success .toast-icon {
  color: #10b981;
}

.toast-error {
  border-color: #ef4444;
  background: linear-gradient(135deg, #1a1a1a 0%, #331515 100%);
}

.toast-error .toast-icon {
  color: #ef4444;
}

.toast-warning {
  border-color: #f59e0b;
  background: linear-gradient(135deg, #1a1a1a 0%, #332800 100%);
}

.toast-warning .toast-icon {
  color: #f59e0b;
}

.toast-info {
  border-color: #3b82f6;
  background: linear-gradient(135deg, #1a1a1a 0%, #152033 100%);
}

.toast-info .toast-icon {
  color: #3b82f6;
}

.toast-sync {
  border-color: #00ff88;
  background: linear-gradient(135deg, #1a1a1a 0%, #0a2a1a 100%);
}

.toast-sync .toast-icon {
  color: #00ff88;
  animation: spin 1s linear infinite;
}

.toast-connection {
  border-color: #8b5cf6;
  background: linear-gradient(135deg, #1a1a1a 0%, #1f1533 100%);
}

.toast-connection .toast-icon {
  color: #8b5cf6;
}

.toast-music {
  border-color: #00ff88;
  background: linear-gradient(135deg, #1a1a1a 0%, #0a2a1a 100%);
}

.toast-music .toast-icon {
  color: #00ff88;
}

/* Progress bar */
.toast-progress {
  position: absolute;
  bottom: 0;
  left: 0;
  height: 3px;
  background: linear-gradient(90deg, #00ff88, #00cc6a);
  width: 100%;
  animation: progress linear forwards;
}

@keyframes progress {
  from { width: 100%; }
  to { width: 0%; }
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Transitions */
.toast-enter-active {
  transition: all 0.3s ease-out;
}

.toast-leave-active {
  transition: all 0.2s ease-in;
}

.toast-enter-from {
  opacity: 0;
  transform: translateY(20px) scale(0.9);
}

.toast-leave-to {
  opacity: 0;
  transform: translateX(100px);
}

.toast-move {
  transition: transform 0.3s ease;
}
</style>
