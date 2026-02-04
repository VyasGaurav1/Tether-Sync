/**
 * WebSocket Sync Service
 * Handles real-time communication with the TetherSync backend server
 * 
 * RESPONSIBILITIES:
 * - WebSocket connection management
 * - Server time synchronization (Cristian's algorithm)
 * - Room state synchronization
 * - Playback metadata coordination
 * 
 * NEVER HANDLES:
 * - Audio data transmission
 * - User credentials
 * - OAuth tokens
 */

const DEFAULT_SERVER_URL = import.meta.env.VITE_SYNC_SERVER_URL || 'ws://localhost:3001'

class SyncService {
  constructor() {
    this.ws = null
    this.serverUrl = DEFAULT_SERVER_URL
    this.clientId = null
    this.isConnected = false
    this.reconnectAttempts = 0
    this.maxReconnectAttempts = 10
    this.reconnectDelay = 1000
    this.reconnectTimer = null
    
    // Room state
    this.roomId = null
    this.roomCode = null
    this.isHost = false
    this.clients = []
    this.playbackState = null
    
    // Time sync (Cristian's algorithm)
    this.serverTimeOffset = 0 // Local time + offset = server time
    this.syncHistory = []
    this.maxSyncHistory = 10
    this.timeSyncInterval = null
    this.lastRTT = 0
    
    // Event callbacks
    this.eventHandlers = new Map()
    
    // Message queue for offline buffering
    this.messageQueue = []
  }

  /**
   * Connect to sync server
   */
  async connect(serverUrl = null) {
    if (serverUrl) {
      this.serverUrl = serverUrl
    }

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      console.log('[Sync] Already connected')
      return Promise.resolve()
    }

    return new Promise((resolve, reject) => {
      try {
        console.log(`[Sync] Connecting to ${this.serverUrl}`)
        this.ws = new WebSocket(this.serverUrl)

        const timeout = setTimeout(() => {
          if (this.ws.readyState !== WebSocket.OPEN) {
            this.ws.close()
            reject(new Error('Connection timeout'))
          }
        }, 10000)

        this.ws.onopen = () => {
          clearTimeout(timeout)
          this.isConnected = true
          this.reconnectAttempts = 0
          console.log('[Sync] Connected to server')
          
          // Flush message queue
          this.flushMessageQueue()
          
          // Start time sync
          this.startTimeSync()
          
          this.emit('connected')
          resolve()
        }

        this.ws.onmessage = (event) => {
          this.handleMessage(event.data)
        }

        this.ws.onclose = (event) => {
          clearTimeout(timeout)
          this.isConnected = false
          this.stopTimeSync()
          console.log('[Sync] Disconnected:', event.code, event.reason)
          this.emit('disconnected', { code: event.code, reason: event.reason })
          
          // Attempt reconnect
          if (this.roomId) {
            this.scheduleReconnect()
          }
        }

        this.ws.onerror = (error) => {
          console.error('[Sync] WebSocket error:', error)
          this.emit('error', error)
        }

      } catch (error) {
        reject(error)
      }
    })
  }

  /**
   * Handle incoming WebSocket message
   */
  handleMessage(data) {
    try {
      const message = JSON.parse(data)
      
      switch (message.type) {
        case 'connected':
          this.clientId = message.clientId
          console.log('[Sync] Assigned client ID:', this.clientId)
          break

        case 'room_created':
          this.roomId = message.roomId
          this.roomCode = message.code
          this.isHost = true
          this.emit('room_created', { roomId: this.roomId, code: this.roomCode })
          break

        case 'room_joined':
          this.roomId = message.roomId
          this.roomCode = message.code
          this.isHost = false
          this.clients = message.clients || []
          this.playbackState = message.playbackState
          this.emit('room_joined', {
            roomId: this.roomId,
            code: this.roomCode,
            playbackState: this.playbackState,
            clients: this.clients
          })
          break

        case 'room_left':
          this.resetRoomState()
          this.emit('room_left')
          break

        case 'room_closed':
          this.resetRoomState()
          this.emit('room_closed', { reason: message.reason })
          break

        case 'client_joined':
          this.clients = message.clients || []
          this.emit('client_joined', {
            client: message.client,
            clients: this.clients
          })
          break

        case 'client_left':
          this.clients = message.clients || []
          this.emit('client_left', {
            clientId: message.clientId,
            clients: this.clients
          })
          break

        case 'client_updated':
          this.clients = message.clients || []
          this.emit('client_updated', {
            clientId: message.clientId,
            clients: this.clients
          })
          break

        case 'playback_state':
          this.playbackState = message.playbackState
          this.emit('playback_state', {
            playbackState: this.playbackState,
            serverTime: message.serverTime
          })
          break

        case 'seek':
          this.emit('seek', {
            position: message.position,
            serverTime: message.serverTime
          })
          break

        case 'time_sync_response':
          this.handleTimeSyncResponse(message)
          break

        case 'pong':
          // Heartbeat response
          break

        case 'error':
          console.error('[Sync] Server error:', message.code, message.message)
          this.emit('error', { code: message.code, message: message.message })
          break

        default:
          // Forward unknown messages to handlers
          this.emit(message.type, message)
      }
    } catch (error) {
      console.error('[Sync] Failed to parse message:', error)
    }
  }

  /**
   * Send message to server
   */
  send(message) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message))
    } else {
      // Queue message for later
      this.messageQueue.push(message)
    }
  }

  /**
   * Flush queued messages
   */
  flushMessageQueue() {
    while (this.messageQueue.length > 0 && this.isConnected) {
      const message = this.messageQueue.shift()
      this.send(message)
    }
  }

  // ================================================================
  // ROOM MANAGEMENT
  // ================================================================

  /**
   * Create a new listening room (as host)
   */
  createRoom(deviceName = 'Host Device') {
    this.send({
      type: 'create_room',
      deviceName: deviceName
    })
  }

  /**
   * Join an existing room (as listener)
   */
  joinRoom(code, deviceName = 'Device') {
    this.send({
      type: 'join_room',
      code: code,
      deviceName: deviceName
    })
  }

  /**
   * Leave current room
   */
  leaveRoom() {
    this.send({ type: 'leave_room' })
    this.resetRoomState()
  }

  /**
   * Update client ready status
   */
  setReady(isReady = true, provider = null) {
    this.send({
      type: 'client_ready',
      isReady: isReady,
      provider: provider
    })
  }

  /**
   * Reset room state
   */
  resetRoomState() {
    this.roomId = null
    this.roomCode = null
    this.isHost = false
    this.clients = []
    this.playbackState = null
  }

  // ================================================================
  // PLAYBACK COORDINATION (HOST ONLY)
  // ================================================================

  /**
   * Update playback state (metadata only - host broadcasts to listeners)
   */
  updatePlaybackState(state) {
    if (!this.isHost) {
      console.warn('[Sync] Only host can update playback state')
      return
    }

    this.send({
      type: 'playback_update',
      provider: state.provider,         // 'local' | 'spotify' | 'youtube'
      trackId: state.trackId,           // Identifier only
      trackName: state.trackName,
      trackArtist: state.trackArtist,
      trackDuration: state.trackDuration,
      position: state.position,
      isPlaying: state.isPlaying,
      hostTimestamp: Date.now()
    })
  }

  /**
   * Send seek command (host only)
   */
  sendSeek(position) {
    if (!this.isHost) {
      console.warn('[Sync] Only host can seek')
      return
    }

    this.send({
      type: 'seek',
      position: position,
      hostTimestamp: Date.now()
    })
  }

  // ================================================================
  // TIME SYNCHRONIZATION (Cristian's Algorithm)
  // ================================================================

  /**
   * Start periodic time synchronization
   */
  startTimeSync() {
    this.stopTimeSync()
    
    // Initial sync
    this.performTimeSync()
    
    // Periodic sync every 5 seconds
    this.timeSyncInterval = setInterval(() => {
      this.performTimeSync()
    }, 5000)
    
    console.log('[Sync] Started time synchronization')
  }

  /**
   * Stop time synchronization
   */
  stopTimeSync() {
    if (this.timeSyncInterval) {
      clearInterval(this.timeSyncInterval)
      this.timeSyncInterval = null
    }
  }

  /**
   * Perform single time sync
   */
  performTimeSync() {
    const t0 = performance.now()
    this.send({
      type: 'time_sync',
      clientTimestamp: t0
    })
  }

  /**
   * Handle time sync response (Cristian's algorithm)
   */
  handleTimeSyncResponse(response) {
    const t3 = performance.now()
    const t0 = response.clientTimestamp
    const serverTime = response.serverTimestamp

    // Round-trip time
    const rtt = t3 - t0
    this.lastRTT = rtt

    // Estimated one-way delay (assume symmetric)
    const oneWayDelay = rtt / 2

    // Calculate offset: serverTime + offset = localTime at server
    // Or: localTime + offset = serverTime
    const estimatedServerTimeNow = serverTime + oneWayDelay
    const localTimeNow = (t0 + t3) / 2 // Midpoint approximation
    const offset = estimatedServerTimeNow - localTimeNow

    // Add to history
    this.syncHistory.push({
      offset: offset,
      rtt: rtt,
      timestamp: Date.now()
    })

    // Keep only recent measurements
    while (this.syncHistory.length > this.maxSyncHistory) {
      this.syncHistory.shift()
    }

    // Use median offset for stability
    this.serverTimeOffset = this.calculateMedianOffset()

    console.log(`[Sync] Time offset: ${this.serverTimeOffset.toFixed(2)}ms, RTT: ${rtt.toFixed(2)}ms`)
  }

  /**
   * Calculate median offset from history
   */
  calculateMedianOffset() {
    if (this.syncHistory.length === 0) return 0

    const offsets = this.syncHistory.map(s => s.offset).sort((a, b) => a - b)
    const mid = Math.floor(offsets.length / 2)

    return offsets.length % 2 === 0
      ? (offsets[mid - 1] + offsets[mid]) / 2
      : offsets[mid]
  }

  /**
   * Get current synchronized server time
   */
  getServerTime() {
    return performance.now() + this.serverTimeOffset
  }

  /**
   * Convert server timestamp to local time
   */
  serverTimeToLocal(serverTimestamp) {
    return serverTimestamp - this.serverTimeOffset
  }

  /**
   * Convert local timestamp to server time
   */
  localTimeToServer(localTimestamp) {
    return localTimestamp + this.serverTimeOffset
  }

  /**
   * Get sync quality metrics
   */
  getSyncQuality() {
    if (this.syncHistory.length === 0) {
      return { status: 'unknown', quality: 0, rtt: 0 }
    }

    const avgRTT = this.syncHistory.reduce((sum, s) => sum + s.rtt, 0) / this.syncHistory.length

    if (avgRTT < 50) {
      return { status: 'excellent', quality: 1.0, rtt: avgRTT }
    } else if (avgRTT < 100) {
      return { status: 'good', quality: 0.8, rtt: avgRTT }
    } else if (avgRTT < 200) {
      return { status: 'fair', quality: 0.5, rtt: avgRTT }
    } else {
      return { status: 'poor', quality: 0.2, rtt: avgRTT }
    }
  }

  // ================================================================
  // RECONNECTION LOGIC
  // ================================================================

  /**
   * Schedule reconnection attempt
   */
  scheduleReconnect() {
    if (this.reconnectTimer) return
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log('[Sync] Max reconnection attempts reached')
      this.emit('reconnect_failed')
      return
    }

    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts)
    this.reconnectAttempts++

    console.log(`[Sync] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`)

    this.reconnectTimer = setTimeout(async () => {
      this.reconnectTimer = null
      try {
        await this.connect()
        
        // Rejoin room if we were in one
        if (this.roomCode) {
          // TODO: Implement rejoin logic
        }
      } catch (error) {
        console.error('[Sync] Reconnection failed:', error)
        this.scheduleReconnect()
      }
    }, delay)
  }

  // ================================================================
  // EVENT HANDLING
  // ================================================================

  /**
   * Register event handler
   */
  on(event, handler) {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set())
    }
    this.eventHandlers.get(event).add(handler)
    
    return () => this.off(event, handler)
  }

  /**
   * Remove event handler
   */
  off(event, handler) {
    const handlers = this.eventHandlers.get(event)
    if (handlers) {
      handlers.delete(handler)
    }
  }

  /**
   * Emit event
   */
  emit(event, data = null) {
    const handlers = this.eventHandlers.get(event)
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(data)
        } catch (error) {
          console.error(`[Sync] Event handler error (${event}):`, error)
        }
      })
    }
  }

  // ================================================================
  // CLEANUP
  // ================================================================

  /**
   * Disconnect from server
   */
  disconnect() {
    this.stopTimeSync()
    
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }

    if (this.ws) {
      this.ws.close()
      this.ws = null
    }

    this.isConnected = false
    this.resetRoomState()
    console.log('[Sync] Disconnected')
  }
}

// Singleton instance
export const syncService = new SyncService()
