/**
 * Wi-Fi Direct Plugin Bridge
 * Provides JavaScript interface to native Android Wi-Fi Direct functionality
 */

import { registerPlugin } from '@capacitor/core'

const WifiDirect = registerPlugin('WifiDirect')

export class WifiDirectBridge {
  constructor() {
    this.isHost = false
    this.sessionCode = null
    this.isConnected = false
    this.peers = []
    this.messageHandlers = new Map()
    this.eventHandlers = new Map()
    this.listenerHandles = []
    this.listenersReady = false
  }

  /**
   * Initialize the bridge - must be called before using
   */
  async init() {
    if (this.listenersReady) return
    await this.setupListeners()
    this.listenersReady = true
  }

  /**
   * Setup native event listeners
   */
  async setupListeners() {
    try {
      // Listen for peer discovery
      const peersHandle = await WifiDirect.addListener('peersDiscovered', (data) => {
        this.peers = data.peers || []
        this.triggerEvent('peersDiscovered', this.peers)
        console.log('[WifiDirect] Peers discovered:', this.peers.length)
      })
      this.listenerHandles.push(peersHandle)

      // Listen for connection changes
      const connHandle = await WifiDirect.addListener('connectionChanged', (data) => {
        this.isConnected = data.connected
        if (data.connected) {
          this.triggerEvent('connected', data)
        } else {
          this.triggerEvent('disconnected', data)
        }
        console.log('[WifiDirect] Connection changed:', data.connected)
      })
      this.listenerHandles.push(connHandle)

      // Listen for socket events
      const socketHandle = await WifiDirect.addListener('socketEvent', (data) => {
        if (data.type === 'clientConnected') {
          // Pass clientId and count from native
          this.triggerEvent('peerConnected', { 
            peerId: data.clientId || 'client_' + Date.now(),
            clientCount: data.clientCount || 1
          })
        } else if (data.type === 'clientDisconnected') {
          this.triggerEvent('peerDisconnected', {
            peerId: data.clientId,
            clientCount: data.clientCount || 0
          })
        } else if (data.type === 'connectedToHost') {
          this.triggerEvent('connectedToHost', {})
        } else if (data.type === 'disconnected') {
          this.isConnected = false
          this.triggerEvent('disconnected', {})
        } else if (data.type === 'serverError' || data.type === 'connectionError') {
          this.triggerEvent('error', { message: data.error })
        }
        console.log('[WifiDirect] Socket event:', data.type, data)
      })
      this.listenerHandles.push(socketHandle)

      // Listen for messages from peer
      const msgHandle = await WifiDirect.addListener('messageReceived', (data) => {
        const type = data.type
        const messageData = this.parseMessageData(data.data)
        
        // Include clientId from Android in the message data
        if (data.clientId) {
          messageData.clientId = data.clientId
        }
        
        this.triggerHandler(type, messageData)
        console.log('[WifiDirect] Message received:', type, 'from:', data.clientId || 'unknown')
      })
      this.listenerHandles.push(msgHandle)

      // Listen for Wi-Fi P2P state changes
      const stateHandle = await WifiDirect.addListener('wifiP2pStateChanged', (data) => {
        this.triggerEvent('wifiStateChanged', data)
        console.log('[WifiDirect] Wi-Fi P2P enabled:', data.enabled)
      })
      this.listenerHandles.push(stateHandle)
      
    } catch (error) {
      console.error('[WifiDirect] Failed to setup listeners:', error)
    }
  }

  /**
   * Check and request permissions
   */
  async requestPermissions() {
    try {
      const status = await WifiDirect.checkPermissions()
      console.log('[WifiDirect] Check permissions result:', status)
      
      // Check if all required permissions are granted
      if (!status.allGranted) {
        console.log('[WifiDirect] Requesting permissions...')
        const requestResult = await WifiDirect.requestPermissions()
        console.log('[WifiDirect] Permission request result:', requestResult)
        
        if (!requestResult.allGranted) {
          throw new Error('Required permissions not granted. Please enable location/nearby permissions in settings.')
        }
        return requestResult
      }
      return status
    } catch (error) {
      console.error('[WifiDirect] Permission error:', error)
      throw error
    }
  }

  /**
   * Reset Wi-Fi Direct state before creating new session
   */
  async reset() {
    try {
      console.log('[WifiDirect] Resetting Wi-Fi Direct state...')
      await WifiDirect.resetWifiDirect()
      this.isHost = false
      this.isConnected = false
      this.sessionCode = null
      console.log('[WifiDirect] Reset complete')
    } catch (error) {
      console.warn('[WifiDirect] Reset failed (may be ok):', error)
    }
  }

  /**
   * Initialize as host - creates a Wi-Fi Direct group
   */
  async initializeAsHost() {
    try {
      // Ensure listeners are set up
      await this.init()
      console.log('[WifiDirect] Listeners initialized')
      
      // Request permissions first
      const permStatus = await this.requestPermissions()
      console.log('[WifiDirect] Permissions granted:', permStatus)
      
      // Reset any existing state
      await this.reset()
      
      console.log('[WifiDirect] Creating Wi-Fi Direct group...')
      const result = await WifiDirect.createGroup()
      this.isHost = true
      this.sessionCode = result.sessionCode
      console.log('[WifiDirect] Group created, session code:', this.sessionCode)
      return this.sessionCode
    } catch (error) {
      console.error('[WifiDirect] Failed to create group:', error)
      throw error
    }
  }

  /**
   * Start discovering nearby devices
   */
  async discoverPeers() {
    try {
      // Ensure listeners are set up
      await this.init()
      
      await this.requestPermissions()
      await WifiDirect.discoverPeers()
      console.log('[WifiDirect] Peer discovery started')
    } catch (error) {
      console.error('[WifiDirect] Failed to discover peers:', error)
      throw error
    }
  }

  /**
   * Stop peer discovery
   */
  async stopDiscovery() {
    try {
      await WifiDirect.stopPeerDiscovery()
    } catch (error) {
      console.warn('[WifiDirect] Failed to stop discovery:', error)
    }
  }

  /**
   * Connect to a peer device
   */
  async connectToPeer(deviceAddress) {
    try {
      this.isHost = false
      await WifiDirect.connectToPeer({ deviceAddress })
      console.log('[WifiDirect] Connecting to peer:', deviceAddress)
    } catch (error) {
      console.error('[WifiDirect] Failed to connect to peer:', error)
      throw error
    }
  }

  /**
   * Send a message to connected peer
   */
  async sendMessage(type, data) {
    try {
      const message = typeof data === 'string' ? data : JSON.stringify(data)
      await WifiDirect.sendMessage({ type, message })
    } catch (error) {
      console.error('[WifiDirect] Failed to send message:', error)
      throw error
    }
  }

  /**
   * Broadcast message (host only) - same as sendMessage for P2P
   */
  async broadcast(data) {
    if (!this.isHost) return
    await this.sendMessage(data.type, data)
  }

  /**
   * Disconnect from peer
   */
  async disconnect() {
    try {
      await WifiDirect.disconnect()
      this.isConnected = false
      this.isHost = false
      console.log('[WifiDirect] Disconnected')
    } catch (error) {
      console.error('[WifiDirect] Failed to disconnect:', error)
      throw error
    }
  }

  /**
   * Get current connection info
   */
  async getConnectionInfo() {
    try {
      return await WifiDirect.getConnectionInfo()
    } catch (error) {
      console.error('[WifiDirect] Failed to get connection info:', error)
      return { isConnected: false, isHost: false }
    }
  }

  /**
   * Get discovered peers
   */
  getPeers() {
    return this.peers
  }
  
  /**
   * Refresh peers list from native
   */
  async refreshPeers() {
    try {
      const result = await WifiDirect.getPeers()
      this.peers = result.peers || []
      return this.peers
    } catch (error) {
      console.error('[WifiDirect] Failed to get peers:', error)
      return []
    }
  }

  /**
   * Get session code
   */
  getSessionCode() {
    return this.sessionCode
  }

  /**
   * Parse message data from string
   */
  parseMessageData(data) {
    if (!data) return {}
    try {
      return JSON.parse(data)
    } catch {
      return { raw: data }
    }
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
      handler(message)
    } else {
      console.warn('[WifiDirect] No handler for message type:', type)
    }
  }

  /**
   * Trigger event handlers
   */
  triggerEvent(eventType, data) {
    const handlers = this.eventHandlers.get(eventType) || []
    handlers.forEach(handler => handler(data))
  }

  /**
   * Cleanup
   */
  async cleanup() {
    try {
      await this.disconnect()
    } catch (e) {
      // Ignore disconnect errors during cleanup
    }
    
    // Remove all listeners
    for (const handle of this.listenerHandles) {
      try {
        await handle.remove()
      } catch (e) {
        // Ignore listener removal errors
      }
    }
    this.listenerHandles = []
    
    this.messageHandlers.clear()
    this.eventHandlers.clear()
    this.peers = []
    this.isConnected = false
    this.isHost = false
  }
}

export { WifiDirect }
