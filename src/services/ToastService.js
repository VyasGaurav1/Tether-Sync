/**
 * Toast Notification Service
 * Provides global toast notifications for the app
 */

import { ref, reactive } from 'vue'

// Toast state - reactive for Vue components
const toasts = ref([])
let toastId = 0

// Toast types with icons
const TOAST_ICONS = {
  success: '✓',
  error: '✕',
  warning: '⚠',
  info: 'ℹ',
  sync: '🔄',
  connection: '📡',
  music: '🎵'
}

// Toast durations
const DURATIONS = {
  short: 2000,
  normal: 3500,
  long: 5000,
  persistent: 0 // Won't auto-dismiss
}

/**
 * Show a toast notification
 * @param {string} message - The message to display
 * @param {object} options - Toast options
 * @returns {number|string} Toast ID for manual dismissal
 */
function show(message, options = {}) {
  // If a custom ID is provided, check for existing toast with same ID
  if (options.id) {
    const existingIndex = toasts.value.findIndex(t => t.customId === options.id)
    if (existingIndex !== -1) {
      // Update existing toast instead of creating duplicate
      const existing = toasts.value[existingIndex]
      existing.message = message
      existing.createdAt = Date.now()
      return existing.customId
    }
  }
  
  const id = ++toastId
  
  const toast = {
    id,
    customId: options.id || null, // Store custom ID separately
    message,
    type: options.type || 'info',
    icon: options.icon || TOAST_ICONS[options.type] || TOAST_ICONS.info,
    duration: options.duration ?? DURATIONS.normal,
    action: options.action || null, // { label: 'Retry', callback: () => {} }
    dismissible: options.dismissible !== false,
    progress: options.progress || null, // For progress toasts
    createdAt: Date.now()
  }
  
  toasts.value.push(toast)
  
  // Auto-dismiss after duration (unless persistent)
  if (toast.duration > 0) {
    setTimeout(() => {
      dismiss(options.id || id)
    }, toast.duration)
  }
  
  // Limit max toasts on screen
  if (toasts.value.length > 5) {
    toasts.value.shift()
  }
  
  return options.id || id
}

/**
 * Dismiss a toast by ID (supports both numeric ID and custom string ID)
 */
function dismiss(id) {
  // First try to find by custom ID, then by numeric ID
  let index = toasts.value.findIndex(t => t.customId === id)
  if (index === -1) {
    index = toasts.value.findIndex(t => t.id === id)
  }
  if (index !== -1) {
    toasts.value.splice(index, 1)
  }
}

/**
 * Dismiss all toasts
 */
function dismissAll() {
  toasts.value = []
}

/**
 * Update a toast (for progress updates)
 */
function update(id, updates) {
  const toast = toasts.value.find(t => t.id === id)
  if (toast) {
    Object.assign(toast, updates)
  }
}

// Convenience methods
function success(message, options = {}) {
  return show(message, { ...options, type: 'success' })
}

function error(message, options = {}) {
  return show(message, { ...options, type: 'error', duration: options.duration ?? DURATIONS.long })
}

function warning(message, options = {}) {
  return show(message, { ...options, type: 'warning' })
}

function info(message, options = {}) {
  return show(message, { ...options, type: 'info' })
}

function sync(message, options = {}) {
  return show(message, { ...options, type: 'sync', icon: '🔄' })
}

function connection(message, options = {}) {
  return show(message, { ...options, type: 'connection', icon: '📡' })
}

function music(message, options = {}) {
  return show(message, { ...options, type: 'music', icon: '🎵' })
}

/**
 * Show a loading toast that can be updated
 */
function loading(message, options = {}) {
  return show(message, { 
    ...options, 
    type: 'info',
    icon: '⏳',
    duration: DURATIONS.persistent,
    dismissible: false
  })
}

// Export composable for Vue components
export function useToast() {
  return {
    toasts,
    show,
    dismiss,
    dismissAll,
    update,
    success,
    error,
    warning,
    info,
    sync,
    connection,
    music,
    loading,
    DURATIONS
  }
}

// Export singleton for use outside Vue components
export const toast = {
  show,
  dismiss,
  dismissAll,
  update,
  success,
  error,
  warning,
  info,
  sync,
  connection,
  music,
  loading,
  DURATIONS
}

export default toast
