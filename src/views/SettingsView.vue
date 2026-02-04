<template>
  <div class="settings-view">
    <!-- Header -->
    <div class="settings-header">
      <h1>{{ t('settings') }}</h1>
    </div>

    <!-- Profile Section -->
    <div class="profile-section">
      <div class="profile-avatar">
        <span>{{ deviceName?.[0]?.toUpperCase() || '?' }}</span>
      </div>
      <div class="profile-info">
        <h3>{{ deviceName || 'My Device' }}</h3>
        <p>{{ t('tetherSyncUser') }}</p>
      </div>
      <button class="edit-btn" @click="editDeviceName">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
        </svg>
      </button>
    </div>

    <!-- Settings Groups -->
    <div class="settings-groups">
      <!-- Playback Settings -->
      <div class="settings-group">
        <div class="group-header" @click="toggleSection('playback')">
          <div class="group-header-left">
            <span class="group-icon">🎵</span>
            <span class="group-title">{{ t('playback') }}</span>
          </div>
          <svg class="expand-icon" :class="{ expanded: expandedSections.playback }" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </div>
        <transition name="expand">
          <div v-show="expandedSections.playback" class="group-content">
            <div class="setting-item">
              <div class="setting-info">
                <span class="setting-icon">🔀</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('shuffle') }}</span>
                  <span class="setting-desc">{{ t('shuffleDesc') }}</span>
                </div>
              </div>
              <label class="toggle" @click.stop>
                <input type="checkbox" v-model="settings.shuffle" @change="updateShuffle" />
                <span class="slider"></span>
              </label>
            </div>

            <div class="setting-item" @click="cycleRepeat">
              <div class="setting-info">
                <span class="setting-icon">🔁</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('repeat') }}</span>
                  <span class="setting-desc">{{ repeatLabel }}</span>
                </div>
              </div>
              <span class="setting-value">{{ settings.repeatMode === 'off' ? t('off') : settings.repeatMode === 'all' ? t('repeatAll') : t('repeatOne') }}</span>
            </div>

            <div class="setting-item" @click="showCrossfadeModal = true">
              <div class="setting-info">
                <span class="setting-icon">🎚️</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('crossfade') }}</span>
                  <span class="setting-desc">{{ t('crossfadeDesc') }}</span>
                </div>
              </div>
              <span class="setting-value">{{ settings.crossfade === 0 ? t('off') : settings.crossfade + 's' }}</span>
            </div>
          </div>
        </transition>
      </div>

      <!-- Audio Quality -->
      <div class="settings-group">
        <div class="group-header" @click="toggleSection('audio')">
          <div class="group-header-left">
            <span class="group-icon">🔊</span>
            <span class="group-title">{{ t('audioQuality') }}</span>
          </div>
          <svg class="expand-icon" :class="{ expanded: expandedSections.audio }" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </div>
        <transition name="expand">
          <div v-show="expandedSections.audio" class="group-content">
            <div class="setting-item" @click="showQualityModal = true">
              <div class="setting-info">
                <span class="setting-icon">🎵</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('streamingQuality') }}</span>
                  <span class="setting-desc">{{ t(settings.streamingQuality) }}</span>
                </div>
              </div>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="chevron">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </div>

            <div class="setting-item">
              <div class="setting-info">
                <span class="setting-icon">📊</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('normalizeVolume') }}</span>
                  <span class="setting-desc">{{ t('normalizeDesc') }}</span>
                </div>
              </div>
              <label class="toggle" @click.stop>
                <input type="checkbox" v-model="settings.normalizeVolume" @change="saveSettings" />
                <span class="slider"></span>
              </label>
            </div>
          </div>
        </transition>
      </div>

      <!-- Storage & Data -->
      <div class="settings-group">
        <div class="group-header" @click="toggleSection('storage')">
          <div class="group-header-left">
            <span class="group-icon">💾</span>
            <span class="group-title">{{ t('storageData') }}</span>
          </div>
          <svg class="expand-icon" :class="{ expanded: expandedSections.storage }" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </div>
        <transition name="expand">
          <div v-show="expandedSections.storage" class="group-content">
            <div class="setting-item">
              <div class="setting-info">
                <span class="setting-icon">🗂️</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('cacheSize') }}</span>
                  <span class="setting-desc">{{ cacheSize }} {{ t('used') }}</span>
                </div>
              </div>
              <button class="action-btn" @click.stop="clearCache">{{ t('clear') }}</button>
            </div>

            <div class="setting-item">
              <div class="setting-info">
                <span class="setting-icon">📥</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('dataSaver') }}</span>
                  <span class="setting-desc">{{ t('dataSaverDesc') }}</span>
                </div>
              </div>
              <label class="toggle" @click.stop>
                <input type="checkbox" v-model="settings.dataSaver" @change="saveSettings" />
                <span class="slider"></span>
              </label>
            </div>

            <div class="setting-item" @click="rescanLibrary">
              <div class="setting-info">
                <span class="setting-icon">🔄</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('rescanLibrary') }}</span>
                  <span class="setting-desc">{{ libraryCount }} {{ t('songs') }}</span>
                </div>
              </div>
              <svg v-if="!scanning" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="chevron">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
              <div v-else class="scanning-indicator"></div>
            </div>
          </div>
        </transition>
      </div>

      <!-- Library Filters -->
      <div class="settings-group">
        <div class="group-header" @click="toggleSection('filters')">
          <div class="group-header-left">
            <span class="group-icon">🎯</span>
            <span class="group-title">{{ t('libraryFilters') }}</span>
          </div>
          <svg class="expand-icon" :class="{ expanded: expandedSections.filters }" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </div>
        <transition name="expand">
          <div v-show="expandedSections.filters" class="group-content">
            <div class="filter-info-banner">
              <span>📋</span>
              <span>{{ t('filterInfo') }}</span>
            </div>

            <!-- Duration Filter Toggle -->
            <div class="setting-item">
              <div class="setting-info">
                <span class="setting-icon">⏱️</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('enableDurationFilter') }}</span>
                  <span class="setting-desc">{{ t('enableDurationDesc') }}</span>
                </div>
              </div>
              <label class="toggle" @click.stop>
                <input type="checkbox" v-model="libraryFilters.durationFilterEnabled" @change="toggleDurationFilter" />
                <span class="slider"></span>
              </label>
            </div>

            <!-- Min Duration Setting (only show when enabled) -->
            <div v-if="libraryFilters.durationFilterEnabled" class="setting-item sub-setting" @click="showMinDurationModal = true">
              <div class="setting-info">
                <span class="setting-icon">↳</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('minDuration') }}</span>
                  <span class="setting-desc">{{ t('minDurationDesc') }}</span>
                </div>
              </div>
              <span class="setting-value">{{ formatDuration(libraryFilters.minDuration) }}</span>
            </div>

            <!-- Size Filter Toggle -->
            <div class="setting-item">
              <div class="setting-info">
                <span class="setting-icon">📦</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('enableSizeFilter') }}</span>
                  <span class="setting-desc">{{ t('enableSizeDesc') }}</span>
                </div>
              </div>
              <label class="toggle" @click.stop>
                <input type="checkbox" v-model="libraryFilters.sizeFilterEnabled" @change="toggleSizeFilter" />
                <span class="slider"></span>
              </label>
            </div>

            <!-- Min Size Setting (only show when enabled) -->
            <div v-if="libraryFilters.sizeFilterEnabled" class="setting-item sub-setting" @click="showMinSizeModal = true">
              <div class="setting-info">
                <span class="setting-icon">↳</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('minFileSize') }}</span>
                  <span class="setting-desc">{{ t('minFileSizeDesc') }}</span>
                </div>
              </div>
              <span class="setting-value">{{ formatSize(libraryFilters.minFileSize) }}</span>
            </div>

            <div class="filter-note">
              <span>💡 {{ t('filterNote') }}</span>
            </div>
          </div>
        </transition>
      </div>

      <!-- Notifications -->
      <div class="settings-group">
        <div class="group-header" @click="toggleSection('notifications')">
          <div class="group-header-left">
            <span class="group-icon">🔔</span>
            <span class="group-title">{{ t('notifications') }}</span>
          </div>
          <svg class="expand-icon" :class="{ expanded: expandedSections.notifications }" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </div>
        <transition name="expand">
          <div v-show="expandedSections.notifications" class="group-content">
            <div class="setting-item">
              <div class="setting-info">
                <span class="setting-icon">📡</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('syncAlerts') }}</span>
                  <span class="setting-desc">{{ t('syncAlertsDesc') }}</span>
                </div>
              </div>
              <label class="toggle" @click.stop>
                <input type="checkbox" v-model="settings.syncAlerts" @change="saveSettings" />
                <span class="slider"></span>
              </label>
            </div>

            <div class="setting-item">
              <div class="setting-info">
                <span class="setting-icon">📳</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('vibration') }}</span>
                  <span class="setting-desc">{{ t('vibrationDesc') }}</span>
                </div>
              </div>
              <label class="toggle" @click.stop>
                <input type="checkbox" v-model="settings.vibration" @change="saveSettings" />
                <span class="slider"></span>
              </label>
            </div>
          </div>
        </transition>
      </div>

      <!-- Privacy & Social -->
      <div class="settings-group">
        <div class="group-header" @click="toggleSection('privacy')">
          <div class="group-header-left">
            <span class="group-icon">🔒</span>
            <span class="group-title">{{ t('privacySocial') }}</span>
          </div>
          <svg class="expand-icon" :class="{ expanded: expandedSections.privacy }" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </div>
        <transition name="expand">
          <div v-show="expandedSections.privacy" class="group-content">
            <div class="setting-item">
              <div class="setting-info">
                <span class="setting-icon">👁️</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('showNowPlaying') }}</span>
                  <span class="setting-desc">{{ t('showNowPlayingDesc') }}</span>
                </div>
              </div>
              <label class="toggle" @click.stop>
                <input type="checkbox" v-model="settings.showNowPlaying" @change="saveSettings" />
                <span class="slider"></span>
              </label>
            </div>

            <div class="setting-item">
              <div class="setting-info">
                <span class="setting-icon">📍</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('discoverable') }}</span>
                  <span class="setting-desc">{{ t('discoverableDesc') }}</span>
                </div>
              </div>
              <label class="toggle" @click.stop>
                <input type="checkbox" v-model="settings.discoverable" @change="saveSettings" />
                <span class="slider"></span>
              </label>
            </div>
          </div>
        </transition>
      </div>

      <!-- Language & Region -->
      <div class="settings-group">
        <div class="group-header" @click="toggleSection('language')">
          <div class="group-header-left">
            <span class="group-icon">🌐</span>
            <span class="group-title">{{ t('languageRegion') }}</span>
          </div>
          <svg class="expand-icon" :class="{ expanded: expandedSections.language }" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </div>
        <transition name="expand">
          <div v-show="expandedSections.language" class="group-content">
            <div class="setting-item" @click="showLanguageModal = true">
              <div class="setting-info">
                <span class="setting-icon">{{ languageFlags[currentLanguage] }}</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('language') }}</span>
                  <span class="setting-desc">{{ languageNames[currentLanguage] }}</span>
                </div>
              </div>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="chevron">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </div>
          </div>
        </transition>
      </div>

      <!-- About -->
      <div class="settings-group">
        <div class="group-header" @click="toggleSection('about')">
          <div class="group-header-left">
            <span class="group-icon">ℹ️</span>
            <span class="group-title">{{ t('about') }}</span>
          </div>
          <svg class="expand-icon" :class="{ expanded: expandedSections.about }" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </div>
        <transition name="expand">
          <div v-show="expandedSections.about" class="group-content">
            <div class="setting-item">
              <div class="setting-info">
                <span class="setting-icon">📱</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('version') }}</span>
                  <span class="setting-desc">TetherSync</span>
                </div>
              </div>
              <span class="setting-value">1.0.0</span>
            </div>

            <div class="setting-item" @click="checkForUpdates">
              <div class="setting-info">
                <span class="setting-icon">⬆️</span>
                <div class="setting-text">
                  <span class="setting-label">{{ t('checkUpdates') }}</span>
                  <span class="setting-desc">{{ updateStatus }}</span>
                </div>
              </div>
              <svg v-if="!checkingUpdates" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="chevron">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
              <div v-else class="scanning-indicator"></div>
            </div>
          </div>
        </transition>
      </div>
    </div>

    <!-- Device Name Modal -->
    <Teleport to="body">
      <div v-if="showNameModal" class="modal-overlay" @click.self="showNameModal = false">
        <div class="modal">
          <h3>{{ t('deviceName') }}</h3>
          <input 
            type="text" 
            v-model="newDeviceName" 
            :placeholder="t('enterDeviceName')"
            maxlength="20"
          />
          <div class="modal-actions">
            <button class="btn-cancel" @click="showNameModal = false">{{ t('cancel') }}</button>
            <button class="btn-save" @click="saveDeviceName">{{ t('save') }}</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Crossfade Modal -->
    <Teleport to="body">
      <div v-if="showCrossfadeModal" class="modal-overlay" @click.self="showCrossfadeModal = false">
        <div class="modal">
          <h3>{{ t('crossfadeDuration') }}</h3>
          <p class="modal-desc">{{ t('crossfadeInfo') }}</p>
          <div class="option-grid">
            <button 
              v-for="sec in [0, 2, 4, 6, 8, 10]" 
              :key="sec" 
              class="option-btn"
              :class="{ active: settings.crossfade === sec }"
              @click="setCrossfade(sec)"
            >
              {{ sec === 0 ? t('off') : sec + 's' }}
            </button>
          </div>
          <button class="btn-done" @click="showCrossfadeModal = false">{{ t('done') }}</button>
        </div>
      </div>
    </Teleport>

    <!-- Quality Modal -->
    <Teleport to="body">
      <div v-if="showQualityModal" class="modal-overlay" @click.self="showQualityModal = false">
        <div class="modal">
          <h3>{{ t('streamingQuality') }}</h3>
          <p class="modal-desc">{{ t('crossfadeInfo') }}</p>
          <div class="quality-options">
            <button 
              v-for="(key) in ['low', 'normal', 'high', 'veryHigh']" 
              :key="key" 
              class="quality-option"
              :class="{ active: settings.streamingQuality === key }"
              @click="setQuality(key)"
            >
              <span class="quality-name">{{ t(key) }}</span>
              <span class="quality-detail">{{ t(key + 'Detail') }}</span>
            </button>
          </div>
          <button class="btn-done" @click="showQualityModal = false">{{ t('done') }}</button>
        </div>
      </div>
    </Teleport>

    <!-- Language Modal -->
    <Teleport to="body">
      <div v-if="showLanguageModal" class="modal-overlay" @click.self="showLanguageModal = false">
        <div class="modal">
          <h3>{{ t('selectLanguage') }}</h3>
          <div class="language-options">
            <button 
              v-for="(name, key) in languageNames" 
              :key="key" 
              class="language-option"
              :class="{ active: currentLanguage === key }"
              @click="changeLanguage(key)"
            >
              <span class="lang-flag">{{ languageFlags[key] }}</span>
              <span class="lang-name">{{ name }}</span>
              <span v-if="currentLanguage === key" class="check-mark">✓</span>
            </button>
          </div>
          <button class="btn-done" @click="showLanguageModal = false">{{ t('done') }}</button>
        </div>
      </div>
    </Teleport>

    <!-- Minimum Duration Modal -->
    <Teleport to="body">
      <div v-if="showMinDurationModal" class="modal-overlay" @click.self="showMinDurationModal = false">
        <div class="modal">
          <h3>{{ t('minDurationTitle') }}</h3>
          <p class="modal-desc">{{ t('minDurationInfo') }}</p>
          <div class="option-grid">
            <button 
              v-for="sec in [30, 60, 90, 120, 180, 300]" 
              :key="sec" 
              class="option-btn"
              :class="{ active: libraryFilters.minDuration === sec }"
              @click="setMinDuration(sec)"
            >
              {{ formatDuration(sec) }}
            </button>
          </div>
          <button class="btn-done" @click="showMinDurationModal = false">{{ t('done') }}</button>
        </div>
      </div>
    </Teleport>

    <!-- Minimum File Size Modal -->
    <Teleport to="body">
      <div v-if="showMinSizeModal" class="modal-overlay" @click.self="showMinSizeModal = false">
        <div class="modal">
          <h3>{{ t('minSizeTitle') }}</h3>
          <p class="modal-desc">{{ t('minSizeInfo') }}</p>
          <div class="option-grid">
            <button 
              v-for="kb in [50, 100, 200, 500, 1000, 2000]" 
              :key="kb" 
              class="option-btn"
              :class="{ active: libraryFilters.minFileSize === kb }"
              @click="setMinFileSize(kb)"
            >
              {{ formatSize(kb) }}
            </button>
          </div>
          <button class="btn-done" @click="showMinSizeModal = false">{{ t('done') }}</button>
        </div>
      </div>
    </Teleport>

    <!-- Toast Notification -->
    <Teleport to="body">
      <transition name="toast">
        <div v-if="toastMessage" class="toast">
          {{ toastMessage }}
        </div>
      </transition>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useSessionStore } from '@/stores/sessionStore'
import { useI18n } from '@/services/i18n'

const sessionStore = useSessionStore()
const { t, setLanguage: setI18nLanguage, currentLang } = useI18n()

const showNameModal = ref(false)
const showCrossfadeModal = ref(false)
const showQualityModal = ref(false)
const showLanguageModal = ref(false)
const showMinDurationModal = ref(false)
const showMinSizeModal = ref(false)
const newDeviceName = ref('')
const scanning = ref(false)
const checkingUpdates = ref(false)
const updateStatus = computed(() => t('upToDate'))
const toastMessage = ref('')
const cacheSize = ref('0 MB')

// Current language from i18n
const currentLanguage = computed(() => currentLang.value)

// Library filter settings with separate toggles
const libraryFilters = ref({
  durationFilterEnabled: true,
  sizeFilterEnabled: true,
  minFileSize: 100,
  minDuration: 60
})

// Language data
const languageNames = {
  en: 'English',
  hi: 'हिन्दी',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  zh: '中文',
  ja: '日本語',
  ko: '한국어'
}

const languageFlags = {
  en: '🇺🇸',
  hi: '🇮🇳',
  es: '🇪🇸',
  fr: '🇫🇷',
  de: '🇩🇪',
  zh: '🇨🇳',
  ja: '🇯🇵',
  ko: '🇰🇷'
}

// Track which sections are expanded
const expandedSections = reactive({
  playback: false,
  audio: false,
  storage: false,
  filters: false,
  notifications: false,
  privacy: false,
  language: false,
  about: false
})

function toggleSection(section) {
  expandedSections[section] = !expandedSections[section]
}

const settings = ref({
  shuffle: false,
  repeatMode: 'off',
  crossfade: 0,
  streamingQuality: 'high',
  normalizeVolume: false,
  dataSaver: false,
  syncAlerts: true,
  vibration: true,
  showNowPlaying: true,
  discoverable: true
})

const deviceName = computed(() => sessionStore.deviceName || 'My Device')
const libraryCount = computed(() => sessionStore.library?.length || 0)

const repeatLabel = computed(() => {
  switch (settings.value.repeatMode) {
    case 'all': return t('repeatAll')
    case 'one': return t('repeatOne')
    default: return t('repeatOff')
  }
})

// Format helpers
function formatDuration(seconds) {
  if (seconds >= 60) {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`
  }
  return `${seconds}s`
}

function formatSize(kb) {
  if (kb >= 1000) {
    return `${kb / 1000}MB`
  }
  return `${kb}KB`
}

onMounted(() => {
  loadSettings()
  loadLibraryFilters()
  calculateCacheSize()
})

function loadSettings() {
  const saved = localStorage.getItem('appSettings')
  if (saved) {
    settings.value = { ...settings.value, ...JSON.parse(saved) }
  }
  settings.value.shuffle = sessionStore.shuffleMode || false
}

function saveSettings() {
  localStorage.setItem('appSettings', JSON.stringify(settings.value))
}

function loadLibraryFilters() {
  const saved = localStorage.getItem('libraryFilters')
  if (saved) {
    libraryFilters.value = { ...libraryFilters.value, ...JSON.parse(saved) }
  }
}

function saveLibraryFilters() {
  // Convert to format expected by sessionStore
  const storeFilters = {
    filterEnabled: libraryFilters.value.durationFilterEnabled || libraryFilters.value.sizeFilterEnabled,
    durationFilterEnabled: libraryFilters.value.durationFilterEnabled,
    sizeFilterEnabled: libraryFilters.value.sizeFilterEnabled,
    minFileSize: libraryFilters.value.minFileSize,
    minDuration: libraryFilters.value.minDuration
  }
  localStorage.setItem('libraryFilters', JSON.stringify(storeFilters))
  if (sessionStore.setLibraryFilters) {
    sessionStore.setLibraryFilters(storeFilters)
  }
}

function toggleDurationFilter() {
  saveLibraryFilters()
  showToast(libraryFilters.value.durationFilterEnabled ? t('durationFilterEnabled') : t('durationFilterDisabled'))
}

function toggleSizeFilter() {
  saveLibraryFilters()
  showToast(libraryFilters.value.sizeFilterEnabled ? t('sizeFilterEnabled') : t('sizeFilterDisabled'))
}

function setMinDuration(seconds) {
  libraryFilters.value.minDuration = seconds
  saveLibraryFilters()
  showMinDurationModal.value = false
  showToast(`${t('minDuration')}: ${formatDuration(seconds)}`)
}

function setMinFileSize(kb) {
  libraryFilters.value.minFileSize = kb
  saveLibraryFilters()
  showMinSizeModal.value = false
  showToast(`${t('minFileSize')}: ${formatSize(kb)}`)
}

function showToast(message) {
  toastMessage.value = message
  setTimeout(() => {
    toastMessage.value = ''
  }, 2500)
}

function editDeviceName() {
  newDeviceName.value = deviceName.value
  showNameModal.value = true
}

function saveDeviceName() {
  const trimmedName = newDeviceName.value.trim()
  
  // Validate name
  if (!trimmedName) {
    showToast(t('nameCannotBeEmpty') || 'Name cannot be empty')
    return
  }
  
  if (trimmedName.length < 2) {
    showToast(t('nameTooShort') || 'Name is too short')
    return
  }
  
  // Save using store (this persists to localStorage and makes it reactive)
  const success = sessionStore.updateDeviceName(trimmedName)
  
  if (success) {
    showNameModal.value = false
    showToast(t('deviceNameUpdated'))
  } else {
    showToast(t('failedToSaveName') || 'Failed to save name')
  }
}

function updateShuffle() {
  if (sessionStore.toggleShuffleMode) {
    sessionStore.toggleShuffleMode()
  }
  saveSettings()
}

function cycleRepeat() {
  const modes = ['off', 'all', 'one']
  const idx = modes.indexOf(settings.value.repeatMode)
  settings.value.repeatMode = modes[(idx + 1) % modes.length]
  saveSettings()
  
  if (sessionStore.setRepeatMode) {
    sessionStore.setRepeatMode(settings.value.repeatMode)
  }
}

function setCrossfade(seconds) {
  settings.value.crossfade = seconds
  saveSettings()
  showToast(seconds === 0 ? t('crossfadeDisabled') : `${t('crossfadeSet')} ${seconds}s`)
}

function setQuality(quality) {
  settings.value.streamingQuality = quality
  saveSettings()
  showToast(`${t('qualitySet')} ${t(quality)}`)
}

function changeLanguage(lang) {
  setI18nLanguage(lang)
  showToast(`${t('languageChanged')} ${languageNames[lang]}`)
}

async function calculateCacheSize() {
  try {
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      const estimate = await navigator.storage.estimate()
      const usedMB = Math.round((estimate.usage || 0) / (1024 * 1024))
      cacheSize.value = usedMB < 1 ? '< 1 MB' : usedMB + ' MB'
    }
  } catch (e) {
    cacheSize.value = 'Unknown'
  }
}

async function clearCache() {
  try {
    if ('caches' in window) {
      const keys = await caches.keys()
      await Promise.all(keys.map(key => caches.delete(key)))
    }
    localStorage.removeItem('audioCache')
    cacheSize.value = '0 MB'
    showToast(t('cacheCleared'))
  } catch (e) {
    showToast(t('cacheClearFailed'))
  }
}

async function rescanLibrary() {
  if (scanning.value) return
  scanning.value = true
  
  try {
    await sessionStore.scanMusicLibrary()
    showToast(`${t('found')} ${libraryCount.value} ${t('songs')}`)
  } catch (e) {
    showToast(t('scanFailed'))
  } finally {
    scanning.value = false
  }
}

async function checkForUpdates() {
  if (checkingUpdates.value) return
  checkingUpdates.value = true
  
  await new Promise(resolve => setTimeout(resolve, 1500))
  
  checkingUpdates.value = false
  showToast(t('appUpToDate'))
}
</script>

<style scoped>
.settings-view {
  padding: 16px;
  padding-top: calc(16px + env(safe-area-inset-top, 0));
  color: #fff;
}

/* Header */
.settings-header {
  margin-bottom: 20px;
}

.settings-header h1 {
  font-size: 28px;
  font-weight: 700;
  margin: 0;
}

/* Profile Section */
.profile-section {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
  background: #1a1a1a;
  border-radius: 16px;
  margin-bottom: 20px;
}

.profile-avatar {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  font-weight: 700;
  color: #000;
}

.profile-info {
  flex: 1;
}

.profile-info h3 {
  font-size: 17px;
  font-weight: 600;
  margin: 0 0 2px;
}

.profile-info p {
  font-size: 13px;
  color: #888;
  margin: 0;
}

.edit-btn {
  width: 38px;
  height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #333;
  border-radius: 10px;
  color: #888;
}

.edit-btn svg {
  width: 16px;
  height: 16px;
}

/* Settings Groups */
.settings-groups {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.settings-group {
  background: #1a1a1a;
  border-radius: 14px;
  overflow: hidden;
}

/* Group Header - Collapsible */
.group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  cursor: pointer;
  transition: background 0.2s;
}

.group-header:active {
  background: #252525;
}

.group-header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.group-icon {
  font-size: 20px;
}

.group-title {
  font-size: 15px;
  font-weight: 600;
  color: #fff;
}

.expand-icon {
  width: 18px;
  height: 18px;
  color: #666;
  transition: transform 0.3s ease;
}

.expand-icon.expanded {
  transform: rotate(180deg);
}

/* Group Content */
.group-content {
  border-top: 1px solid #252525;
}

/* Expand Animation */
.expand-enter-active,
.expand-leave-active {
  transition: all 0.3s ease;
  overflow: hidden;
}

.expand-enter-from,
.expand-leave-to {
  opacity: 0;
  max-height: 0;
}

.expand-enter-to,
.expand-leave-from {
  opacity: 1;
  max-height: 500px;
}

.setting-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-top: 1px solid #222;
  cursor: pointer;
}

.setting-item:first-child {
  border-top: none;
}

.setting-item.sub-setting {
  background: #151515;
  padding-left: 24px;
}

.setting-info {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
}

.setting-icon {
  font-size: 18px;
}

.setting-text {
  display: flex;
  flex-direction: column;
}

.setting-label {
  font-size: 14px;
  font-weight: 500;
  color: #fff;
}

.setting-desc {
  font-size: 11px;
  color: #666;
  margin-top: 1px;
}

.setting-value {
  font-size: 13px;
  color: #888;
}

.chevron {
  width: 16px;
  height: 16px;
  color: #666;
}

.action-btn {
  padding: 6px 14px;
  background: #333;
  border-radius: 8px;
  color: #00ff88;
  font-size: 12px;
  font-weight: 600;
}

/* Toggle Switch */
.toggle {
  position: relative;
  display: inline-block;
  width: 44px;
  height: 24px;
  flex-shrink: 0;
}

.toggle input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: #333;
  transition: 0.3s;
  border-radius: 24px;
}

.slider:before {
  position: absolute;
  content: "";
  height: 18px;
  width: 18px;
  left: 3px;
  bottom: 3px;
  background-color: #888;
  transition: 0.3s;
  border-radius: 50%;
}

input:checked + .slider {
  background-color: #00ff88;
}

input:checked + .slider:before {
  transform: translateX(20px);
  background-color: #000;
}

/* Scanning Indicator */
.scanning-indicator {
  width: 18px;
  height: 18px;
  border: 2px solid #333;
  border-top-color: #00ff88;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Filter Section Styles */
.filter-info-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  background: rgba(0, 255, 136, 0.08);
  color: #aaa;
  font-size: 12px;
}

.filter-info-banner span:first-child {
  font-size: 16px;
}

.filter-note {
  padding: 10px 16px;
  background: #111;
  color: #666;
  font-size: 11px;
  text-align: center;
  border-top: 1px solid #222;
}

/* Modal */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 24px;
}

.modal {
  width: 100%;
  max-width: 320px;
  background: #1a1a1a;
  border-radius: 20px;
  padding: 24px;
  max-height: 80vh;
  overflow-y: auto;
}

.modal h3 {
  font-size: 18px;
  font-weight: 600;
  margin: 0 0 8px;
  text-align: center;
}

.modal-desc {
  font-size: 13px;
  color: #888;
  text-align: center;
  margin: 0 0 20px;
}

.modal input {
  width: 100%;
  padding: 14px 16px;
  background: #111;
  border: 1px solid #333;
  border-radius: 12px;
  color: #fff;
  font-size: 16px;
  margin-bottom: 20px;
}

.modal input:focus {
  outline: none;
  border-color: #00ff88;
}

.modal-actions {
  display: flex;
  gap: 12px;
}

.btn-cancel, .btn-save, .btn-done {
  flex: 1;
  padding: 14px;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 600;
}

.btn-cancel {
  background: #333;
  color: #fff;
}

.btn-save, .btn-done {
  background: #00ff88;
  color: #000;
}

.option-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  margin-bottom: 20px;
}

.option-btn {
  padding: 14px 10px;
  background: #111;
  border: 1px solid #333;
  border-radius: 12px;
  color: #fff;
  font-size: 14px;
  font-weight: 500;
}

.option-btn.active {
  background: rgba(0, 255, 136, 0.15);
  border-color: #00ff88;
  color: #00ff88;
}

/* Quality Options */
.quality-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 20px;
}

.quality-option {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 14px 16px;
  background: #111;
  border: 1px solid #333;
  border-radius: 12px;
  text-align: left;
}

.quality-option.active {
  background: rgba(0, 255, 136, 0.1);
  border-color: #00ff88;
}

.quality-name {
  font-size: 15px;
  font-weight: 500;
  color: #fff;
}

.quality-option.active .quality-name {
  color: #00ff88;
}

.quality-detail {
  font-size: 12px;
  color: #666;
  margin-top: 2px;
}

/* Language Options */
.language-options {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 20px;
  max-height: 300px;
  overflow-y: auto;
}

.language-option {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  background: #111;
  border: 1px solid #333;
  border-radius: 10px;
}

.language-option.active {
  background: rgba(0, 255, 136, 0.1);
  border-color: #00ff88;
}

.lang-flag {
  font-size: 20px;
}

.lang-name {
  flex: 1;
  font-size: 15px;
  color: #fff;
  text-align: left;
}

.check-mark {
  color: #00ff88;
  font-weight: 600;
}

/* Toast */
.toast {
  position: fixed;
  bottom: 100px;
  left: 50%;
  transform: translateX(-50%);
  background: #333;
  color: #fff;
  padding: 12px 24px;
  border-radius: 25px;
  font-size: 14px;
  font-weight: 500;
  z-index: 2000;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
}

.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(20px);
}
</style>
