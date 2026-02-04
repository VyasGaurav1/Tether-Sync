/**
 * Peer-to-Peer Connection Manager
 * Handles device-to-device communication for synchronized music playback
 * Uses Wi-Fi Direct on Android for true offline P2P
 */

import { Capacitor } from '@capacitor/core'
import { WifiDirectBridge } from './WifiDirectBridge'

export class P2PConnection {
  constructor() {
    this.isHost = false
    this.peers = new Map()
    this.messageHandlers = new Map()
    this.eventHandlers = new Map()
    this.sessionCode = null
    this.isNative = Capacitor.isNativePlatform()
    
    // Use Wi-Fi Direct on native, BroadcastChannel for web dev
    this.wifiDirect = null
    this.localChannel = null
    
    console.log('[P2P] Platform:', this.isNative ? 'Native (Wi-Fi Direct)' : 'Web (BroadcastChannel)')
  }

  /**
   * Initialize as host
   */
  async initializeAsHost() {
    this.isHost = true
    
    if (this.isNative) {
      // Native: Use Wi-Fi Direct
      this.wifiDirect = new WifiDirectBridge()
      this.setupWifiDirectHandlers()
      this.sessionCode = await this.wifiDirect.initializeAsHost()
    } else {
      // Web fallback: Use BroadcastChannel
      this.sessionCode = this.generateSessionCode()
      this.setupLocalChannel()
    }
    
    console.log('[P2P] Initialized as HOST, session code:', this.sessionCode)
    return this.sessionCode
  }

  /**
   * Initialize as client and connect to host
   */
  async initializeAsClient(sessionCode) {
    this.isHost = false
    this.sessionCode = sessionCode
    
    if (this.isNative) {
      // Native: Use Wi-Fi Direct
      this.wifiDirect = new WifiDirectBridge()
      this.setupWifiDirectHandlers()
      
      // Start peer discovery
      await this.wifiDirect.discoverPeers()
    } else {
      // Web fallback: Use BroadcastChannel
      this.setupLocalChannel()
      
      // Send join request with device name
      this.sendViaLocalChannel({
        type: 'join_request',
        peerId: this.getPeerId(),
        deviceName: this.getDeviceName(),
        timestamp: Date.now()
      })
    }
    
    console.log('[P2P] Initialized as CLIENT, joining session:', sessionCode)
  }

  /**
   * Get device name for display
   * Uses the user's custom device name from localStorage/userProfile
   */
  getDeviceName() {
    // First try to get the user's custom device name
    try {
      const userProfile = localStorage.getItem('tethersync_user_profile')
      if (userProfile) {
        const data = JSON.parse(userProfile)
        if (data.deviceName) return data.deviceName
      }
      // Also check legacy key
      const legacyName = localStorage.getItem('deviceName')
      if (legacyName) return legacyName
    } catch (e) {
      console.warn('[P2P] Could not read device name:', e)
    }
    
    // Fallback to device type detection
    if (typeof navigator !== 'undefined') {
      const ua = navigator.userAgent
      if (ua.includes('Android')) {
        const match = ua.match(/Android[^;]*;\s*([^)]+)/)
        if (match) return match[1].split(' Build')[0].trim()
        return 'Android Device'
      }
      if (ua.includes('iPhone')) return 'iPhone'
      if (ua.includes('iPad')) return 'iPad'
      if (ua.includes('Windows')) return 'Windows PC'
      if (ua.includes('Mac')) return 'Mac'
    }
    return 'Device'
  }

  /**
   * Connect to a discovered peer (native only)
   */
  async connectToPeer(deviceAddress) {
    if (!this.isNative || !this.wifiDirect) {
      console.warn('[P2P] connectToPeer only available on native platform')
      return
    }
    
    await this.wifiDirect.connectToPeer(deviceAddress)
  }

  /**
   * Get discovered peers (native only)
   */
  getDiscoveredPeers() {
    if (this.isNative && this.wifiDirect) {
      return this.wifiDirect.getPeers()
    }
    return []
  }

  /**
   * Setup Wi-Fi Direct event handlers
   */
  setupWifiDirectHandlers() {
    if (!this.wifiDirect) return

    // Forward all message types to registered handlers
    const messageTypes = [
      'track_change',
      'audio_metadata',
      'audio_data',
      'playback_start',
      'playback_schedule',
      'playback_pause',
      'playback_stop',
      'clock_sync_request',
      'clock_sync_response',
      'client_ready',
      'join_request',
      'join_accepted',
      'queue_update'
    ]

    messageTypes.forEach(type => {
      this.wifiDirect.on(type, (data) => {
        if (this.isHost) {
          this.handleHostMessage({ type, ...data })
        } else {
          this.handleClientMessage({ type, ...data })
        }
      })
    })

    // Forward events
    this.wifiDirect.onEvent('peerConnected', (data) => {
      const peerId = data.peerId || 'device_' + Date.now()
      const deviceName = data.deviceName || null // May be null, will get from join_request
      this.triggerEvent('peer_connected', { peerId, clientCount: data.clientCount, deviceName })
    })
    
    this.wifiDirect.onEvent('peerDisconnected', (data) => {
      this.triggerEvent('peer_disconnected', data)
    })

    this.wifiDirect.onEvent('connectedToHost', (data) => {
      this.triggerEvent('connected', data)
    })

    this.wifiDirect.onEvent('disconnected', (data) => {
      this.triggerEvent('disconnected', data)
    })

    this.wifiDirect.onEvent('peersDiscovered', (peers) => {
      this.triggerEvent('peers_discovered', { peers })
    })
  }

  /**
   * Setup BroadcastChannel for web development testing
   */
  setupLocalChannel() {
    const channelName = `tethersync_${this.sessionCode || 'discovery'}`
    
    try {
      this.localChannel = new BroadcastChannel(channelName)
      
      this.localChannel.onmessage = (event) => {
        this.handleLocalMessage(event.data)
      }
      
      console.log('[P2P] BroadcastChannel created:', channelName)
    } catch (error) {
      console.warn('[P2P] BroadcastChannel not supported')
    }
  }

  /**
   * Handle message from local channel
   */
  handleLocalMessage(message) {
    // CRITICAL: Ignore own messages (BroadcastChannel sends to all including sender)
    if (message.senderId === this.getPeerId()) {
      return
    }
    
    console.log('[P2P] Local message received:', message.type, 'from:', message.senderId)
    
    if (this.isHost) {
      this.handleHostMessage(message)
    } else {
      this.handleClientMessage(message)
    }
  }

  /**
   * Handle message as host
   */
  handleHostMessage(message) {
    switch (message.type) {
      case 'join_request':
        this.handleJoinRequest(message)
        break
      case 'client_ready':
        this.handleClientReady(message)
        break
      case 'clock_sync_request':
        this.handleClockSyncRequest(message)
        break
      default:
        this.triggerHandler(message.type, message)
    }
  }

  /**
   * Handle message as client
   */
  handleClientMessage(message) {
    switch (message.type) {
      case 'join_accepted':
        console.log('[P2P] Join accepted by host')
        this.triggerEvent('connected', {})
        break
      case 'session_info':
        this.triggerHandler('session_info', message)
        break
      case 'track_change':
        console.log('[P2P] Track change received')
        this.triggerHandler('track_change', message)
        break
      case 'audio_metadata':
        console.log('[P2P] Audio metadata received')
        this.triggerHandler('audio_metadata', message)
        break
      case 'audio_data':
        console.log('[P2P] Audio data received')
        this.triggerHandler('audio_data', message)
        break
      case 'playback_start':
        this.triggerHandler('playback_start', message)
        break
      case 'playback_schedule':
        this.triggerHandler('playback_schedule', message)
        break
      case 'playback_pause':
        this.triggerHandler('playback_pause', message)
        break
      case 'playback_stop':
        this.triggerHandler('playback_stop', message)
        break
      case 'clock_sync_response':
        this.triggerHandler('clock_sync_response', message)
        break
      case 'queue_update':
        this.triggerHandler('queue_update', message)
        break
      default:
        this.triggerHandler(message.type, message)
    }
  }

  /**
   * Handle join request from client
   */
  handleJoinRequest(message) {
    const peerId = message.peerId || message.clientId
    const deviceName = message.deviceName || 'Device'
    console.log('[P2P] Client join request:', peerId, 'Name:', deviceName)
    
    // Add peer with device name
    this.peers.set(peerId, {
      id: peerId,
      name: deviceName,
      state: 'connected',
      clockOffset: 0,
      latency: 0
    })
    
    // Accept client (for web BroadcastChannel)
    if (!this.isNative) {
      this.sendViaLocalChannel({
        type: 'join_accepted',
        sessionCode: this.sessionCode,
        hostId: this.getPeerId(),
        timestamp: Date.now()
      })
    }
    
    // Always forward to session store handler so it can update device name
    this.triggerHandler('join_request', message)
    
    // Notify app with device name (for web flow only - native already got peer_connected)
    if (!this.isNative) {
      this.triggerEvent('peer_connected', { peerId, deviceName })
    }
  }

  /**
   * Handle client ready message
   */
  handleClientReady(message) {
    const peerId = message.peerId
    console.log('[P2P] Client ready:', peerId)
    
    const peer = this.peers.get(peerId)
    if (peer) {
      peer.state = 'ready'
    }
    
    // Trigger both the event and the message handler
    this.triggerEvent('peer_ready', { peerId })
    this.triggerHandler('client_ready', message)
  }

  /**
   * Handle clock sync request
   */
  handleClockSyncRequest(message) {
    this.sendViaLocalChannel({
      type: 'clock_sync_response',
      clientTimestamp: message.clientTimestamp,
      hostTimestamp: performance.now(),
      serverTime: Date.now()
    })
  }

  /**
   * Send message via local channel
   */
  sendViaLocalChannel(message) {
    message.senderId = this.getPeerId()
    message.sessionCode = this.sessionCode
    
    if (this.localChannel) {
      this.localChannel.postMessage(message)
    }
  }

  /**
   * Send message to host (client-side)
   */
  sendMessage(message) {
    if (this.isNative && this.wifiDirect) {
      this.wifiDirect.sendMessage(message.type, message)
    } else {
      this.sendViaLocalChannel(message)
    }
  }

  /**
   * Broadcast message to all peers (host-side)
   */
  broadcast(message) {
    if (!this.isHost) return
    
    if (this.isNative && this.wifiDirect) {
      this.wifiDirect.sendMessage(message.type, message)
    } else {
      this.sendViaLocalChannel(message)
    }
  }

  /**
   * Send to specific peer
   */
  sendToPeer(peerId, message) {
    message.targetPeerId = peerId
    this.sendViaLocalChannel(message)
  }

  /**
   * Register message handler
   */
  on(messageType, handler) {
    this.messageHandlers.set(messageType, handler)
  }

  /**
   * Register event handler
   */
  onEvent(eventType, handler) {
    if (!this.eventHandlers.has(eventType)) {
      this.eventHandlers.set(eventType, [])
    }
    this.eventHandlers.get(eventType).push(handler)
  }

  /**
   * Trigger message handler
   */
  triggerHandler(type, message) {
    const handler = this.messageHandlers.get(type)
    if (handler) {
      console.log('[P2P] Triggering handler for:', type)
      handler(message)
    } else {
      console.warn('[P2P] No handler registered for message type:', type)
    }
  }

  /**
   * Trigger event
   */
  triggerEvent(eventType, data) {
    const handlers = this.eventHandlers.get(eventType) || []
    handlers.forEach(handler => handler(data))
  }

  /**
   * Get connected peers
   */
  getPeers() {
    return Array.from(this.peers.values())
  }

  /**
   * Get peer ID
   */
  getPeerId() {
    let peerId = sessionStorage.getItem('tethersync_peer_id')
    if (!peerId) {
      peerId = `peer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      sessionStorage.setItem('tethersync_peer_id', peerId)
    }
    return peerId
  }

  /**
   * Generate session code
   */
  generateSessionCode() {
    // Generate a simple 6-character code for easy sharing
    return Math.random().toString(36).substr(2, 6).toUpperCase()
  }

  /**
   * Check if connected
   */
  isConnected() {
    if (this.isNative && this.wifiDirect) {
      return this.wifiDirect.isConnected
    }
    return this.localChannel !== null
  }

  /**
   * Cleanup
   */
  cleanup() {
    if (this.wifiDirect) {
      this.wifiDirect.cleanup()
      this.wifiDirect = null
    }
    
    if (this.localChannel) {
      this.localChannel.close()
      this.localChannel = null
    }
    
    this.peers.clear()
    this.messageHandlers.clear()
    this.eventHandlers.clear()
    
    console.log('[P2P] Cleanup complete')
  }
}
