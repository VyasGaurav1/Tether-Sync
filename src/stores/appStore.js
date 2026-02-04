import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useAppStore = defineStore('app', () => {
  const wakeLock = ref(null)
  const isInitialized = ref(false)

  async function initialize() {
    console.log('[App] Initializing TetherSync')
    isInitialized.value = true
  }

  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator) {
        wakeLock.value = await navigator.wakeLock.request('screen')
        console.log('[App] Wake lock acquired')
        
        wakeLock.value.addEventListener('release', () => {
          console.log('[App] Wake lock released')
        })
      }
    } catch (error) {
      console.error('[App] Wake lock failed:', error)
    }
  }

  async function releaseWakeLock() {
    if (wakeLock.value) {
      await wakeLock.value.release()
      wakeLock.value = null
    }
  }

  function cleanup() {
    releaseWakeLock()
    console.log('[App] Cleanup complete')
  }

  return {
    isInitialized,
    initialize,
    requestWakeLock,
    releaseWakeLock,
    cleanup
  }
})
