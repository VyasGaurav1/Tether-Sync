/**
 * Clock Synchronization Engine
 * Implements Cristian's algorithm for clock synchronization
 * Maintains accurate time offset between client and host
 */

export class ClockSync {
  constructor(p2pConnection) {
    this.p2p = p2pConnection
    this.clockOffset = 0 // Client clock offset relative to host (ms)
    this.lastSyncTime = 0
    this.syncInterval = null
    this.syncHistory = [] // Store last N sync measurements
    this.maxHistorySize = 10
    this.pendingSyncs = new Map() // Track pending sync requests
    
    // Note: Sync response handler is registered by sessionStore
    // which calls handleSyncResponse directly
  }

  /**
   * Start periodic clock synchronization (client-side)
   */
  startSync() {
    // Initial sync
    this.performSync()

    // Periodic resync every 5 seconds
    this.syncInterval = setInterval(() => {
      this.performSync()
    }, 5000)

    console.log('[ClockSync] Started periodic synchronization')
  }

  /**
   * Perform clock synchronization using Cristian's algorithm
   */
  async performSync() {
    try {
      const t0 = performance.now()
      const syncId = `sync_${t0}`
      
      // Store pending sync for response matching
      this.pendingSyncs.set(syncId, { t0, timestamp: Date.now() })
      
      // Send sync request to host
      const syncRequest = {
        type: 'clock_sync_request',
        syncId: syncId,
        clientTimestamp: t0
      }

      this.p2p.sendMessage(syncRequest)

    } catch (error) {
      console.error('[ClockSync] Sync failed:', error)
    }
  }

  /**
   * Handle sync response from host
   */
  handleSyncResponse(response) {
    const t3 = performance.now() // When we received the response
    const t0 = response.clientTimestamp
    const hostTime = response.hostTimestamp

    // Calculate round-trip time
    const rtt = t3 - t0

    // Estimate one-way delay (assume symmetric)
    const oneWayDelay = rtt / 2

    // Calculate clock offset: offset = hostTime - (clientTime + oneWayDelay)
    const clientTimeAtHost = t0 + oneWayDelay
    const offset = hostTime - clientTimeAtHost

    // Add to history
    this.syncHistory.push({
      offset: offset,
      rtt: rtt,
      timestamp: Date.now()
    })

    // Keep only recent measurements
    if (this.syncHistory.length > this.maxHistorySize) {
      this.syncHistory.shift()
    }

    // Use median of recent measurements to reduce jitter impact
    this.clockOffset = this.calculateMedianOffset()
    this.lastSyncTime = Date.now()

    console.log(`[ClockSync] Offset: ${this.clockOffset.toFixed(2)}ms, RTT: ${rtt.toFixed(2)}ms`)
  }

  /**
   * Calculate median offset from sync history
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
   * Get current synchronized time
   */
  getSyncedTime() {
    return performance.now() + this.clockOffset
  }

  /**
   * Convert host timestamp to local AudioContext time
   */
  hostTimeToAudioTime(hostTimestamp, audioContext) {
    const currentSyncedTime = this.getSyncedTime()
    const deltaMs = hostTimestamp - currentSyncedTime
    const deltaSec = deltaMs / 1000
    
    return audioContext.currentTime + deltaSec
  }

  /**
   * Get sync quality metrics
   */
  getSyncQuality() {
    if (this.syncHistory.length === 0) {
      return { status: 'unknown', quality: 0 }
    }

    const recentSync = this.syncHistory[this.syncHistory.length - 1]
    const timeSinceSync = Date.now() - this.lastSyncTime

    // Check if sync is stale
    if (timeSinceSync > 10000) {
      return { status: 'stale', quality: 0 }
    }

    // Evaluate based on RTT and offset stability
    const avgRTT = this.syncHistory.reduce((sum, s) => sum + s.rtt, 0) / this.syncHistory.length
    
    if (avgRTT < 10 && Math.abs(this.clockOffset) < 5) {
      return { status: 'perfect', quality: 1.0 }
    } else if (avgRTT < 30 && Math.abs(this.clockOffset) < 20) {
      return { status: 'good', quality: 0.8 }
    } else {
      return { status: 'poor', quality: 0.5 }
    }
  }

  /**
   * Stop synchronization
   */
  stop() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval)
      this.syncInterval = null
    }
    console.log('[ClockSync] Stopped')
  }

  /**
   * Reset sync state
   */
  reset() {
    this.stop()
    this.clockOffset = 0
    this.syncHistory = []
    this.lastSyncTime = 0
  }
}
