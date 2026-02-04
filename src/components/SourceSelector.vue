<template>
  <div class="source-selector">
    <h3>Choose Music Source</h3>
    
    <div class="source-options">
      <!-- Local Files -->
      <div class="source-option" @click="selectLocal">
        <div class="source-icon local">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>
          </svg>
        </div>
        <div class="source-info">
          <span class="source-name">Local Files</span>
          <span class="source-desc">Play music from your device</span>
        </div>
        <div class="source-status available">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
          </svg>
        </div>
      </div>

      <!-- Spotify -->
      <div 
        class="source-option" 
        :class="{ authenticated: spotifyAuth }"
        @click="handleSpotify"
      >
        <div class="source-icon spotify">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/>
          </svg>
        </div>
        <div class="source-info">
          <span class="source-name">Spotify</span>
          <span class="source-desc">{{ spotifyAuth ? 'Connected - Premium required' : 'Login to stream' }}</span>
        </div>
        <div class="source-status" :class="spotifyAuth ? 'available' : 'login'">
          <svg v-if="spotifyAuth" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
          </svg>
          <span v-else>Login</span>
        </div>
      </div>

      <!-- YouTube -->
      <div 
        class="source-option"
        :class="{ authenticated: youtubeAuth }"
        @click="handleYouTube"
      >
        <div class="source-icon youtube">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
          </svg>
        </div>
        <div class="source-info">
          <span class="source-name">YouTube</span>
          <span class="source-desc">{{ youtubeAuth ? 'Connected' : 'Search and play videos' }}</span>
        </div>
        <div class="source-status" :class="youtubeAuth ? 'available' : 'login'">
          <svg v-if="youtubeAuth" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
          </svg>
          <span v-else>Login</span>
        </div>
      </div>
    </div>

    <!-- Legal Notice -->
    <div class="legal-notice">
      <p>
        <strong>Music playback is governed by third-party platform policies.</strong>
        Spotify requires a Premium account for playback. YouTube playback uses the official IFrame Player.
        TetherSync does not store, cache, or redistribute any audio content.
      </p>
    </div>

    <!-- Branding -->
    <div class="provider-branding">
      <span class="brand-item" v-if="spotifyAuth">
        <svg viewBox="0 0 24 24" fill="#1DB954" width="16" height="16">
          <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/>
        </svg>
        Spotify
      </span>
      <span class="brand-item" v-if="youtubeAuth">
        <svg viewBox="0 0 24 24" fill="#FF0000" width="16" height="16">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
        </svg>
        YouTube
      </span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useMusicSessionStore } from '@/stores/musicSessionStore'

const emit = defineEmits(['select', 'login-required'])

const musicSession = useMusicSessionStore()

const spotifyAuth = computed(() => musicSession.spotifyAuth)
const youtubeAuth = computed(() => musicSession.youtubeAuth)

function selectLocal() {
  emit('select', 'local')
}

async function handleSpotify() {
  if (spotifyAuth.value) {
    emit('select', 'spotify')
  } else {
    await musicSession.loginSpotify()
  }
}

async function handleYouTube() {
  if (youtubeAuth.value) {
    emit('select', 'youtube')
  } else {
    await musicSession.loginYouTube()
  }
}
</script>

<style scoped>
.source-selector {
  padding: 16px;
}

.source-selector h3 {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 20px;
  color: #fff;
}

.source-options {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.source-option {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  border: 1px solid transparent;
}

.source-option:active {
  transform: scale(0.98);
}

.source-option.authenticated {
  border-color: rgba(0, 255, 136, 0.3);
}

.source-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.source-icon svg {
  width: 28px;
  height: 28px;
}

.source-icon.local {
  background: linear-gradient(135deg, #6366f1, #8b5cf6);
  color: #fff;
}

.source-icon.spotify {
  background: #1DB954;
  color: #fff;
}

.source-icon.youtube {
  background: #FF0000;
  color: #fff;
}

.source-info {
  flex: 1;
  min-width: 0;
}

.source-name {
  display: block;
  font-size: 16px;
  font-weight: 600;
  color: #fff;
}

.source-desc {
  display: block;
  font-size: 13px;
  color: #888;
  margin-top: 2px;
}

.source-status {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px 12px;
  border-radius: 16px;
  font-size: 12px;
  font-weight: 600;
}

.source-status.available {
  background: rgba(0, 255, 136, 0.1);
  color: #00ff88;
}

.source-status.available svg {
  width: 18px;
  height: 18px;
}

.source-status.login {
  background: rgba(255, 255, 255, 0.1);
  color: #888;
}

.legal-notice {
  margin-top: 24px;
  padding: 16px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.legal-notice p {
  font-size: 12px;
  color: #666;
  line-height: 1.5;
  margin: 0;
}

.legal-notice strong {
  color: #888;
}

.provider-branding {
  display: flex;
  gap: 16px;
  justify-content: center;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.05);
}

.brand-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #888;
}
</style>
