/**
 * TetherSync Synchronization Server
 * 
 * CRITICAL: This server handles ONLY the following:
 * - Room creation and management
 * - Host/listener role assignment
 * - Playback metadata broadcasting
 * - Server time synchronization
 * 
 * This server NEVER:
 * - Streams audio content
 * - Caches audio data
 * - Proxies media streams
 * - Stores user credentials
 * - Handles OAuth tokens
 */

import { WebSocketServer, WebSocket } from 'ws'
import { v4 as uuidv4 } from 'uuid'
import http from 'http'

const PORT = process.env.PORT || 3001
const PING_INTERVAL = 30000 // 30 seconds
const ROOM_CLEANUP_INTERVAL = 60000 // 1 minute

// ============================================================================
// DATA STRUCTURES
// ============================================================================

/**
 * Room structure:
 * {
 *   id: string,
 *   code: string (6-char join code),
 *   hostId: string,
 *   createdAt: number,
 *   playbackState: PlaybackState | null,
 *   clients: Map<clientId, ClientInfo>
 * }
 * 
 * PlaybackState structure (metadata only - NO audio data):
 * {
 *   provider: 'local' | 'spotify' | 'youtube',
 *   trackId: string (file hash for local, URI for Spotify, videoId for YouTube),
 *   trackName: string,
 *   trackArtist: string,
 *   trackDuration: number (ms),
 *   position: number (ms),
 *   isPlaying: boolean,
 *   timestamp: number (server time when state was set),
 *   hostTimestamp: number (host's local time)
 * }
 * 
 * ClientInfo structure:
 * {
 *   id: string,
 *   ws: WebSocket,
 *   role: 'host' | 'listener',
 *   deviceName: string,
 *   isReady: boolean,
 *   lastPing: number,
 *   provider: string | null (which provider client is authenticated with)
 * }
 */

const rooms = new Map()
const clientToRoom = new Map() // clientId -> roomId for quick lookup

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // Omit ambiguous chars
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

function getServerTime() {
  return Date.now()
}

function broadcast(room, message, excludeClientId = null) {
  const msgString = JSON.stringify(message)
  room.clients.forEach((client, clientId) => {
    if (clientId !== excludeClientId && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(msgString)
    }
  })
}

function sendToClient(ws, message) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(message))
  }
}

function getClientList(room) {
  return Array.from(room.clients.values()).map(c => ({
    id: c.id,
    deviceName: c.deviceName,
    role: c.role,
    isReady: c.isReady,
    provider: c.provider
  }))
}

// ============================================================================
// MESSAGE HANDLERS
// ============================================================================

const messageHandlers = {
  /**
   * Create a new room (host only)
   */
  create_room(ws, data, clientId) {
    // Check if client is already in a room
    if (clientToRoom.has(clientId)) {
      sendToClient(ws, {
        type: 'error',
        code: 'ALREADY_IN_ROOM',
        message: 'Leave current room before creating a new one'
      })
      return
    }

    const roomId = uuidv4()
    let code = generateRoomCode()
    
    // Ensure unique code
    while ([...rooms.values()].some(r => r.code === code)) {
      code = generateRoomCode()
    }

    const room = {
      id: roomId,
      code: code,
      hostId: clientId,
      createdAt: getServerTime(),
      playbackState: null,
      clients: new Map()
    }

    room.clients.set(clientId, {
      id: clientId,
      ws: ws,
      role: 'host',
      deviceName: data.deviceName || 'Host Device',
      isReady: true,
      lastPing: getServerTime(),
      provider: null
    })

    rooms.set(roomId, room)
    clientToRoom.set(clientId, roomId)

    console.log(`[Room] Created room ${code} by ${data.deviceName}`)

    sendToClient(ws, {
      type: 'room_created',
      roomId: roomId,
      code: code,
      serverTime: getServerTime()
    })
  },

  /**
   * Join an existing room (listener)
   */
  join_room(ws, data, clientId) {
    const code = data.code?.toUpperCase()
    
    if (!code) {
      sendToClient(ws, {
        type: 'error',
        code: 'INVALID_CODE',
        message: 'Room code is required'
      })
      return
    }

    // Find room by code
    const room = [...rooms.values()].find(r => r.code === code)
    
    if (!room) {
      sendToClient(ws, {
        type: 'error',
        code: 'ROOM_NOT_FOUND',
        message: 'Room not found'
      })
      return
    }

    // Check if already in this room
    if (room.clients.has(clientId)) {
      sendToClient(ws, {
        type: 'error',
        code: 'ALREADY_IN_ROOM',
        message: 'Already in this room'
      })
      return
    }

    // Leave any existing room
    if (clientToRoom.has(clientId)) {
      handleLeaveRoom(clientId)
    }

    // Add to room as listener
    room.clients.set(clientId, {
      id: clientId,
      ws: ws,
      role: 'listener',
      deviceName: data.deviceName || 'Device',
      isReady: false,
      lastPing: getServerTime(),
      provider: null
    })

    clientToRoom.set(clientId, room.id)

    console.log(`[Room] ${data.deviceName} joined room ${code}`)

    // Send room state to new client
    sendToClient(ws, {
      type: 'room_joined',
      roomId: room.id,
      code: room.code,
      playbackState: room.playbackState,
      clients: getClientList(room),
      serverTime: getServerTime()
    })

    // Notify other clients
    broadcast(room, {
      type: 'client_joined',
      client: {
        id: clientId,
        deviceName: data.deviceName || 'Device',
        role: 'listener',
        isReady: false
      },
      clients: getClientList(room)
    }, clientId)
  },

  /**
   * Leave current room
   */
  leave_room(ws, data, clientId) {
    handleLeaveRoom(clientId)
    sendToClient(ws, { type: 'room_left' })
  },

  /**
   * Update client ready status
   */
  client_ready(ws, data, clientId) {
    const roomId = clientToRoom.get(clientId)
    if (!roomId) return

    const room = rooms.get(roomId)
    if (!room) return

    const client = room.clients.get(clientId)
    if (!client) return

    client.isReady = data.isReady !== false
    client.provider = data.provider || null

    broadcast(room, {
      type: 'client_updated',
      clientId: clientId,
      isReady: client.isReady,
      provider: client.provider,
      clients: getClientList(room)
    })
  },

  /**
   * Update playback state (host only)
   * CRITICAL: This only stores metadata, NEVER audio data
   */
  playback_update(ws, data, clientId) {
    const roomId = clientToRoom.get(clientId)
    if (!roomId) return

    const room = rooms.get(roomId)
    if (!room) return

    // Only host can update playback
    if (room.hostId !== clientId) {
      sendToClient(ws, {
        type: 'error',
        code: 'NOT_HOST',
        message: 'Only the host can control playback'
      })
      return
    }

    // Validate and sanitize playback state (metadata only)
    const playbackState = {
      provider: data.provider, // 'local' | 'spotify' | 'youtube'
      trackId: data.trackId,   // Identifier only, NOT audio data
      trackName: data.trackName || 'Unknown Track',
      trackArtist: data.trackArtist || 'Unknown Artist',
      trackDuration: data.trackDuration || 0,
      position: data.position || 0,
      isPlaying: data.isPlaying === true,
      timestamp: getServerTime(),
      hostTimestamp: data.hostTimestamp || Date.now()
    }

    room.playbackState = playbackState

    console.log(`[Playback] ${room.code}: ${playbackState.trackName} - ${playbackState.isPlaying ? 'playing' : 'paused'} at ${playbackState.position}ms`)

    // Broadcast to all listeners
    broadcast(room, {
      type: 'playback_state',
      playbackState: playbackState,
      serverTime: getServerTime()
    }, clientId)
  },

  /**
   * Seek command (host only)
   */
  seek(ws, data, clientId) {
    const roomId = clientToRoom.get(clientId)
    if (!roomId) return

    const room = rooms.get(roomId)
    if (!room) return

    if (room.hostId !== clientId) {
      sendToClient(ws, {
        type: 'error',
        code: 'NOT_HOST',
        message: 'Only the host can seek'
      })
      return
    }

    if (room.playbackState) {
      room.playbackState.position = data.position || 0
      room.playbackState.timestamp = getServerTime()
      room.playbackState.hostTimestamp = data.hostTimestamp || Date.now()
    }

    broadcast(room, {
      type: 'seek',
      position: data.position,
      serverTime: getServerTime()
    }, clientId)
  },

  /**
   * Time sync request - returns server timestamp
   */
  time_sync(ws, data, clientId) {
    sendToClient(ws, {
      type: 'time_sync_response',
      clientTimestamp: data.clientTimestamp,
      serverTimestamp: getServerTime(),
      serverTime: getServerTime()
    })
  },

  /**
   * Ping/heartbeat
   */
  ping(ws, data, clientId) {
    const roomId = clientToRoom.get(clientId)
    if (roomId) {
      const room = rooms.get(roomId)
      if (room) {
        const client = room.clients.get(clientId)
        if (client) {
          client.lastPing = getServerTime()
        }
      }
    }
    
    sendToClient(ws, {
      type: 'pong',
      serverTime: getServerTime()
    })
  }
}

// ============================================================================
// ROOM CLEANUP
// ============================================================================

function handleLeaveRoom(clientId) {
  const roomId = clientToRoom.get(clientId)
  if (!roomId) return

  const room = rooms.get(roomId)
  if (!room) return

  const client = room.clients.get(clientId)
  const wasHost = room.hostId === clientId

  room.clients.delete(clientId)
  clientToRoom.delete(clientId)

  console.log(`[Room] ${client?.deviceName || clientId} left room ${room.code}`)

  if (wasHost || room.clients.size === 0) {
    // Room closes when host leaves or room is empty
    room.clients.forEach((c, id) => {
      sendToClient(c.ws, {
        type: 'room_closed',
        reason: wasHost ? 'Host left' : 'Room empty'
      })
      clientToRoom.delete(id)
    })
    rooms.delete(roomId)
    console.log(`[Room] Room ${room.code} closed`)
  } else {
    // Notify remaining clients
    broadcast(room, {
      type: 'client_left',
      clientId: clientId,
      clients: getClientList(room)
    })
  }
}

function cleanupStaleRooms() {
  const now = getServerTime()
  const staleTimeout = 5 * 60 * 1000 // 5 minutes

  rooms.forEach((room, roomId) => {
    // Check for stale clients
    room.clients.forEach((client, clientId) => {
      if (now - client.lastPing > staleTimeout) {
        console.log(`[Cleanup] Removing stale client ${client.deviceName}`)
        handleLeaveRoom(clientId)
      }
    })
  })
}

// ============================================================================
// SERVER SETUP
// ============================================================================

const server = http.createServer((req, res) => {
  // Health check endpoint
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({
      status: 'ok',
      rooms: rooms.size,
      uptime: process.uptime()
    }))
    return
  }
  
  res.writeHead(404)
  res.end()
})

const wss = new WebSocketServer({ server })

wss.on('connection', (ws, req) => {
  const clientId = uuidv4()
  ws.clientId = clientId
  
  console.log(`[WS] Client connected: ${clientId}`)

  // Send welcome message with server time
  sendToClient(ws, {
    type: 'connected',
    clientId: clientId,
    serverTime: getServerTime()
  })

  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data)
      const handler = messageHandlers[message.type]
      
      if (handler) {
        handler(ws, message, clientId)
      } else {
        console.warn(`[WS] Unknown message type: ${message.type}`)
      }
    } catch (error) {
      console.error('[WS] Failed to parse message:', error)
    }
  })

  ws.on('close', () => {
    console.log(`[WS] Client disconnected: ${clientId}`)
    handleLeaveRoom(clientId)
  })

  ws.on('error', (error) => {
    console.error(`[WS] Client error ${clientId}:`, error)
  })

  // Keepalive ping
  const pingInterval = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.ping()
    } else {
      clearInterval(pingInterval)
    }
  }, PING_INTERVAL)
})

// Periodic cleanup
setInterval(cleanupStaleRooms, ROOM_CLEANUP_INTERVAL)

server.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════════╗
║           TetherSync Synchronization Server                   ║
║═══════════════════════════════════════════════════════════════║
║  Port: ${PORT}                                                    ║
║  Status: Running                                              ║
║                                                               ║
║  This server handles ONLY:                                    ║
║  ✓ Room management                                            ║
║  ✓ Playback metadata synchronization                          ║
║  ✓ Time synchronization                                       ║
║                                                               ║
║  This server NEVER handles:                                   ║
║  ✗ Audio streaming                                            ║
║  ✗ Audio caching                                              ║
║  ✗ User credentials                                           ║
║  ✗ OAuth tokens                                               ║
╚═══════════════════════════════════════════════════════════════╝
`)
})
