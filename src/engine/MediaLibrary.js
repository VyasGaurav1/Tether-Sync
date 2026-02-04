/**
 * Media Library Bridge
 * Provides access to device music files on Android
 */

import { Capacitor } from '@capacitor/core'
import { registerPlugin } from '@capacitor/core'

const MediaScanner = registerPlugin('MediaScanner')

export class MediaLibrary {
  constructor() {
    this.tracks = []
    this.isLoaded = false
    this.isNative = Capacitor.isNativePlatform()
  }

  /**
   * Request permissions and scan for music files
   */
  async loadLibrary() {
    if (this.isNative) {
      return await this.loadNativeLibrary()
    } else {
      // Web fallback - return empty, user must manually select files
      console.log('[MediaLibrary] Web platform - manual file selection required')
      this.isLoaded = true
      return this.tracks
    }
  }

  /**
   * Load music from device using native plugin
   */
  async loadNativeLibrary() {
    try {
      console.log('[MediaLibrary] Requesting permissions...')
      const permResult = await MediaScanner.requestPermissions()
      
      if (!permResult.granted) {
        console.warn('[MediaLibrary] Storage permission not granted, waiting for user...')
        // Wait a bit and try again - permission dialog may be showing
        await new Promise(resolve => setTimeout(resolve, 2000))
        
        // Check again
        const retryPerm = await MediaScanner.requestPermissions()
        if (!retryPerm.granted) {
          console.warn('[MediaLibrary] Permission still not granted')
          this.isLoaded = true
          return []
        }
      }

      console.log('[MediaLibrary] Permission granted, scanning for music files...')
      const result = await MediaScanner.scanMusic()
      
      console.log('[MediaLibrary] Scan result:', result)
      
      this.tracks = (result.tracks || []).map(track => ({
        id: track.id || `${track.path}_${Date.now()}`,
        name: track.title || track.name || this.extractFileName(track.path),
        artist: track.artist || 'Unknown Artist',
        album: track.album || 'Unknown Album',
        duration: track.duration || 0,
        size: track.size || 0, // File size in bytes
        path: track.path,
        albumArt: track.albumArt || null
      }))

      this.isLoaded = true
      console.log('[MediaLibrary] Loaded', this.tracks.length, 'tracks')
      return this.tracks
    } catch (error) {
      console.error('[MediaLibrary] Failed to load library:', error)
      this.isLoaded = true
      return []
    }
  }

  /**
   * Get a track's audio data as base64
   */
  async getTrackData(trackPath) {
    if (!this.isNative) {
      throw new Error('getTrackData only available on native platform')
    }

    try {
      const result = await MediaScanner.readAudioFile({ path: trackPath })
      return result.audioBase64
    } catch (error) {
      console.error('[MediaLibrary] Failed to read track:', error)
      throw error
    }
  }

  /**
   * Get a random track from the library
   */
  getRandomTrack(excludeIds = []) {
    const available = this.tracks.filter(t => !excludeIds.includes(t.id))
    if (available.length === 0) return null
    const index = Math.floor(Math.random() * available.length)
    return available[index]
  }

  /**
   * Search tracks by name/artist/album
   */
  searchTracks(query) {
    const q = query.toLowerCase()
    return this.tracks.filter(t => 
      t.name.toLowerCase().includes(q) ||
      t.artist.toLowerCase().includes(q) ||
      t.album.toLowerCase().includes(q)
    )
  }

  /**
   * Extract filename from path
   */
  extractFileName(path) {
    if (!path) return 'Unknown'
    const parts = path.split('/')
    const filename = parts[parts.length - 1]
    return filename.replace(/\.[^/.]+$/, '') // Remove extension
  }

  /**
   * Get all tracks
   */
  getAllTracks() {
    return this.tracks
  }

  /**
   * Get track by ID
   */
  getTrackById(id) {
    return this.tracks.find(t => t.id === id)
  }
}

// Singleton instance
export const mediaLibrary = new MediaLibrary()
