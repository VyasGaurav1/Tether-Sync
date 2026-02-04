<template>
  <div class="app">
    <router-view v-slot="{ Component }">
      <transition name="fade" mode="out-in">
        <component :is="Component" />
      </transition>
    </router-view>
    
    <!-- Global Connection Status Indicator -->
    <ConnectionStatus />
    
    <!-- Global Toast Notifications -->
    <ToastContainer />
  </div>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue'
import { useAppStore } from '@/stores/appStore'
import ToastContainer from '@/components/ToastContainer.vue'
import ConnectionStatus from '@/components/ConnectionStatus.vue'

const appStore = useAppStore()

onMounted(() => {
  appStore.initialize()
  
  // Prevent screen sleep during playback
  if ('wakeLock' in navigator) {
    appStore.requestWakeLock()
  }
})

onUnmounted(() => {
  appStore.cleanup()
})
</script>

<style scoped>
.app {
  width: 100%;
  height: 100%;
  position: relative;
  background: #0a0a0a;
  color: #ffffff;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
