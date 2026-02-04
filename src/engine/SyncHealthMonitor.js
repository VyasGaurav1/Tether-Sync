/**
 * Sync Health Monitor
 * Monitors synchronization quality, detects drift, and handles reconnections
 */

export class SyncHealthMonitor {
  constructor(sessionStore) {
    this.session = sessionStore
    this.healthCheckInterval = null
    this.reconnectAttempts = 0
    this.maxReconnectAttempts = 5
    
    // Metrics
    this.metrics = {
      driftHistory: [],
      latencyHistory: [],
      packetLoss: 0,
      lastHealthCheck: 0
    }

    // Thresholds
    this.thresholds = {
      maxDriftMs: 20,
      maxLatencyMs: 100,
      maxPacketLoss: 0.05,
      healthCheckInterval: 2000
    }

    // Status
    this.currentStatus = 'unknown'
    this.isMonitoring = false
  }

  /**
   * Start health monitoring
   */
  start() {
    if (this.isMonitoring) return

    this.isMonitoring = true
    this.healthCheckInterval = setInterval(() => {
      this.performHealthCheck()
    }, this.thresholds.healthCheckInterval)

    console.log('[SyncHealth] Monitoring started')
  }

  /**
   * Perform health check
   */
  performHealthCheck() {
    const now = Date.now()
    this.metrics.lastHealthCheck = now

    // Check drift
    const driftStatus = this.checkDrift()
    
    // Check latency
    const latencyStatus = this.checkLatency()
    
    // Check connection quality
    const connectionStatus = this.checkConnection()

    // Determine overall health
    const overallStatus = this.calculateOverallHealth(
      driftStatus,
      latencyStatus,
      connectionStatus
    )

    this.currentStatus = overallStatus

    // Take action if needed
    this.handleHealthStatus(overallStatus)

    console.log(`[SyncHealth] Status: ${overallStatus}, Drift: ${driftStatus}, Latency: ${latencyStatus}`)
  }

  /**
   * Check drift levels
   */
  checkDrift() {
    // Get current drift from audio engine
    const audioEngine = this.session.audioEngine
    if (!audioEngine || !audioEngine.isPlaying) {
      return 'ok'
    }

    // Calculate drift based on expected vs actual position
    const expectedPosition = audioEngine.getCurrentPosition()
    const actualPosition = audioEngine.pausedAt + 
      (audioEngine.audioContext.currentTime - audioEngine.actualStartTime)

    const driftMs = Math.abs(expectedPosition - actualPosition) * 1000

    // Add to history
    this.metrics.driftHistory.push({
      timestamp: Date.now(),
      drift: driftMs
    })

    // Keep only recent measurements
    if (this.metrics.driftHistory.length > 30) {
      this.metrics.driftHistory.shift()
    }

    // Evaluate drift
    if (driftMs < 5) {
      return 'perfect'
    } else if (driftMs < this.thresholds.maxDriftMs) {
      return 'good'
    } else if (driftMs < this.thresholds.maxDriftMs * 2) {
      return 'warning'
    } else {
      return 'critical'
    }
  }

  /**
   * Check network latency
   */
  checkLatency() {
    const clockSync = this.session.clockSync
    if (!clockSync || clockSync.syncHistory.length === 0) {
      return 'unknown'
    }

    const recentSync = clockSync.syncHistory[clockSync.syncHistory.length - 1]
    const latency = recentSync.rtt

    // Add to history
    this.metrics.latencyHistory.push({
      timestamp: Date.now(),
      latency: latency
    })

    // Keep only recent measurements
    if (this.metrics.latencyHistory.length > 30) {
      this.metrics.latencyHistory.shift()
    }

    // Evaluate latency
    if (latency < 20) {
      return 'excellent'
    } else if (latency < this.thresholds.maxLatencyMs) {
      return 'good'
    } else if (latency < this.thresholds.maxLatencyMs * 2) {
      return 'poor'
    } else {
      return 'critical'
    }
  }

  /**
   * Check connection quality
   */
  checkConnection() {
    const networkEngine = this.session.networkEngine
    if (!networkEngine || !networkEngine.isConnected) {
      return 'disconnected'
    }

    // Check if we're receiving regular updates
    const timeSinceLastUpdate = Date.now() - this.metrics.lastHealthCheck
    if (timeSinceLastUpdate > 10000) {
      return 'stale'
    }

    return 'connected'
  }

  /**
   * Calculate overall health status
   */
  calculateOverallHealth(driftStatus, latencyStatus, connectionStatus) {
    // Connection issues take priority
    if (connectionStatus === 'disconnected') {
      return 'disconnected'
    }

    if (connectionStatus === 'stale') {
      return 'stale'
    }

    // Critical drift requires immediate action
    if (driftStatus === 'critical') {
      return 'critical'
    }

    // Combine drift and latency status
    if (driftStatus === 'perfect' && latencyStatus === 'excellent') {
      return 'perfect'
    }

    if (driftStatus === 'good' || driftStatus === 'perfect') {
      if (latencyStatus === 'good' || latencyStatus === 'excellent') {
        return 'good'
      }
    }

    if (driftStatus === 'warning' || latencyStatus === 'poor') {
      return 'warning'
    }

    return 'poor'
  }

  /**
   * Handle health status and take corrective actions
   */
  handleHealthStatus(status) {
    switch (status) {
      case 'critical':
        this.handleCriticalStatus()
        break
      
      case 'warning':
        this.handleWarningStatus()
        break
      
      case 'disconnected':
        this.handleDisconnect()
        break
      
      case 'stale':
        this.handleStaleConnection()
        break
    }
  }

  /**
   * Handle critical sync issues
   */
  handleCriticalStatus() {
    console.warn('[SyncHealth] Critical sync issue detected, requesting resync')
    
    // If we're a client, request resync from host
    if (this.session.isClient) {
      this.session.networkEngine.sendMessage({
        type: 'resync_request',
        reason: 'critical_drift'
      })
    }

    // If we're host, pause and resync all clients
    if (this.session.isHost) {
      this.performGlobalResync()
    }
  }

  /**
   * Handle warning status
   */
  handleWarningStatus() {
    console.warn('[SyncHealth] Sync quality degraded')
    
    // Apply micro-corrections without disrupting playback
    const audioEngine = this.session.audioEngine
    if (audioEngine && audioEngine.isPlaying) {
      audioEngine.checkAndCorrectDrift()
    }
  }

  /**
   * Handle disconnect
   */
  handleDisconnect() {
    console.error('[SyncHealth] Connection lost, attempting reconnect')
    
    // Pause playback
    if (this.session.isPlaying) {
      this.session.pausePlayback()
    }

    // Attempt reconnection
    this.attemptReconnect()
  }

  /**
   * Handle stale connection
   */
  handleStaleConnection() {
    console.warn('[SyncHealth] Connection stale, refreshing')
    
    // Refresh clock sync
    if (this.session.clockSync) {
      this.session.clockSync.performSync()
    }
  }

  /**
   * Perform global resync (host only)
   */
  performGlobalResync() {
    if (!this.session.isHost) return

    console.log('[SyncHealth] Performing global resync')

    // Pause all playback
    this.session.pausePlayback()

    // Wait a moment for everything to settle
    setTimeout(() => {
      // Schedule new synchronized start
      const newStartTime = performance.now() + 2000

      this.session.networkEngine.broadcast({
        type: 'global_resync',
        startTimestamp: newStartTime
      })

      // Restart playback
      this.session.audioEngine.schedulePlayback(newStartTime)
      this.session.isPlaying = true

    }, 500)
  }

  /**
   * Attempt reconnection
   */
  async attemptReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('[SyncHealth] Max reconnect attempts reached')
      this.session.leaveSession()
      return
    }

    this.reconnectAttempts++
    console.log(`[SyncHealth] Reconnect attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}`)

    try {
      // Attempt to reconnect
      if (this.session.isClient) {
        await this.session.networkEngine.connectToHost(this.session.hostAddress)
        
        // Restart clock sync
        this.session.clockSync.startSync()
        
        // Reset reconnect counter on success
        this.reconnectAttempts = 0
      }
    } catch (error) {
      console.error('[SyncHealth] Reconnect failed:', error)
      
      // Retry after delay
      setTimeout(() => {
        this.attemptReconnect()
      }, 2000 * this.reconnectAttempts)
    }
  }

  /**
   * Get current health metrics
   */
  getMetrics() {
    const avgDrift = this.metrics.driftHistory.length > 0
      ? this.metrics.driftHistory.reduce((sum, m) => sum + m.drift, 0) / this.metrics.driftHistory.length
      : 0

    const avgLatency = this.metrics.latencyHistory.length > 0
      ? this.metrics.latencyHistory.reduce((sum, m) => sum + m.latency, 0) / this.metrics.latencyHistory.length
      : 0

    return {
      status: this.currentStatus,
      averageDrift: avgDrift,
      averageLatency: avgLatency,
      driftHistory: this.metrics.driftHistory,
      latencyHistory: this.metrics.latencyHistory
    }
  }

  /**
   * Get status color for UI
   */
  getStatusColor() {
    const colorMap = {
      'perfect': '#10b981',
      'good': '#10b981',
      'warning': '#f59e0b',
      'poor': '#f59e0b',
      'critical': '#ef4444',
      'disconnected': '#ef4444',
      'stale': '#f59e0b',
      'unknown': '#666666'
    }
    return colorMap[this.currentStatus] || '#666666'
  }

  /**
   * Stop monitoring
   */
  stop() {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval)
      this.healthCheckInterval = null
    }

    this.isMonitoring = false
    this.reconnectAttempts = 0
    
    console.log('[SyncHealth] Monitoring stopped')
  }

  /**
   * Reset all metrics
   */
  reset() {
    this.stop()
    this.metrics = {
      driftHistory: [],
      latencyHistory: [],
      packetLoss: 0,
      lastHealthCheck: 0
    }
    this.currentStatus = 'unknown'
  }
}
