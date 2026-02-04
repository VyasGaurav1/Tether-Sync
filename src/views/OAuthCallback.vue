<template>
  <div class="oauth-callback">
    <div class="callback-content">
      <div v-if="loading" class="loading-state">
        <div class="spinner"></div>
        <h2>Connecting to {{ providerName }}...</h2>
        <p>Please wait while we complete the authentication</p>
      </div>

      <div v-else-if="error" class="error-state">
        <div class="error-icon">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
          </svg>
        </div>
        <h2>Authentication Failed</h2>
        <p>{{ errorMessage }}</p>
        <button @click="goBack" class="btn-primary">
          Go Back
        </button>
      </div>

      <div v-else class="success-state">
        <div class="success-icon">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
          </svg>
        </div>
        <h2>Connected to {{ providerName }}!</h2>
        <p>You can now access your {{ providerName }} content</p>
      </div>
    </div>

    <!-- Legal Notice -->
    <div class="legal-footer">
      <p v-if="provider === 'spotify'">
        Music playback powered by Spotify. Spotify Premium required for playback.
        Content is governed by <a href="https://www.spotify.com/legal/end-user-agreement/" target="_blank">Spotify Terms of Service</a>.
      </p>
      <p v-else-if="provider === 'youtube'">
        Playback powered by YouTube. Content is governed by 
        <a href="https://www.youtube.com/t/terms" target="_blank">YouTube Terms of Service</a>.
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useMusicSessionStore } from '@/stores/musicSessionStore'
import { oauth } from '@/services/OAuthService'

const route = useRoute()
const router = useRouter()
const musicSession = useMusicSessionStore()

const loading = ref(true)
const error = ref(false)
const errorMessage = ref('')

const provider = computed(() => route.meta.provider || route.query.provider || 'unknown')

const providerName = computed(() => {
  switch (provider.value) {
    case 'spotify': return 'Spotify'
    case 'youtube': return 'YouTube'
    default: return 'Service'
  }
})

onMounted(async () => {
  try {
    // Get the authorization code from URL
    const code = route.query.code
    const state = route.query.state
    const errorParam = route.query.error

    if (errorParam) {
      throw new Error(route.query.error_description || errorParam)
    }

    if (!code) {
      throw new Error('No authorization code received')
    }

    // Handle the OAuth callback
    await oauth.handleCallback(provider.value, code, state)

    // Update store auth state
    if (provider.value === 'spotify') {
      musicSession.spotifyAuth = true
    } else if (provider.value === 'youtube') {
      musicSession.youtubeAuth = true
    }

    loading.value = false

    // Redirect back after success
    setTimeout(() => {
      const returnPath = sessionStorage.getItem('oauthReturnPath') || '/'
      sessionStorage.removeItem('oauthReturnPath')
      router.replace(returnPath)
    }, 1500)
  } catch (err) {
    console.error('[OAuthCallback] Error:', err)
    loading.value = false
    error.value = true
    errorMessage.value = err.message || 'Authentication failed'
  }
})

function goBack() {
  const returnPath = sessionStorage.getItem('oauthReturnPath') || '/'
  sessionStorage.removeItem('oauthReturnPath')
  router.replace(returnPath)
}
</script>

<style scoped>
.oauth-callback {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: linear-gradient(135deg, #0f0f0f 0%, #1a1a2e 100%);
}

.callback-content {
  text-align: center;
  max-width: 400px;
}

/* Loading State */
.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.spinner {
  width: 48px;
  height: 48px;
  border: 3px solid rgba(255, 255, 255, 0.1);
  border-top-color: #00ff88;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.loading-state h2 {
  font-size: 20px;
  font-weight: 600;
  color: #fff;
  margin: 0;
}

.loading-state p {
  font-size: 14px;
  color: #888;
  margin: 0;
}

/* Error State */
.error-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.error-icon {
  width: 64px;
  height: 64px;
  color: #ff4444;
}

.error-icon svg {
  width: 100%;
  height: 100%;
}

.error-state h2 {
  font-size: 20px;
  font-weight: 600;
  color: #fff;
  margin: 0;
}

.error-state p {
  font-size: 14px;
  color: #888;
  margin: 0;
}

.btn-primary {
  margin-top: 8px;
  padding: 12px 32px;
  background: linear-gradient(135deg, #6366f1, #8b5cf6);
  border: none;
  border-radius: 24px;
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.2s, opacity 0.2s;
}

.btn-primary:active {
  transform: scale(0.96);
}

/* Success State */
.success-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.success-icon {
  width: 64px;
  height: 64px;
  background: rgba(0, 255, 136, 0.1);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #00ff88;
  animation: successPop 0.4s ease-out;
}

@keyframes successPop {
  0% { transform: scale(0); opacity: 0; }
  60% { transform: scale(1.1); }
  100% { transform: scale(1); opacity: 1; }
}

.success-icon svg {
  width: 36px;
  height: 36px;
}

.success-state h2 {
  font-size: 20px;
  font-weight: 600;
  color: #fff;
  margin: 0;
}

.success-state p {
  font-size: 14px;
  color: #888;
  margin: 0;
}

/* Legal Footer */
.legal-footer {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 16px 24px;
  background: rgba(0, 0, 0, 0.3);
  backdrop-filter: blur(10px);
}

.legal-footer p {
  font-size: 11px;
  color: #666;
  text-align: center;
  margin: 0;
  line-height: 1.5;
}

.legal-footer a {
  color: #888;
  text-decoration: underline;
}
</style>
