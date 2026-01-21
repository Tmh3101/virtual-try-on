/**
 * PoseDetector.js - Singleton service for MediaPipe Pose detection
 * 
 * This service handles:
 * - Initializing MediaPipe Pose
 * - Processing video frames
 * - Emitting pose landmarks to subscribers
 */

import { Pose } from '@mediapipe/pose';

class PoseDetectorService {
    constructor() {
        if (PoseDetectorService.instance) {
            return PoseDetectorService.instance;
        }

        this.pose = null;
        this.videoElement = null;
        this.isRunning = false;
        this.isInitialized = false;
        this.callbacks = new Set();
        this.animationFrameId = null;
        this.lastFrameTime = 0;
        this.fps = 0;

        PoseDetectorService.instance = this;
    }

    /**
     * Initialize MediaPipe Pose with configuration
     */
    async init() {
        if (this.isInitialized) {
            console.log('[PoseDetector] Already initialized');
            return;
        }

        try {
            this.pose = new Pose({
                locateFile: (file) => {
                    return `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`;
                }
            });

            // Configure MediaPipe Pose
            this.pose.setOptions({
                modelComplexity: 1,           // 0: Lite, 1: Full, 2: Heavy
                smoothLandmarks: true,        // Smooth landmarks across frames
                enableSegmentation: false,    // We don't need segmentation
                smoothSegmentation: false,
                minDetectionConfidence: 0.5,
                minTrackingConfidence: 0.5
            });

            // Set up results callback
            this.pose.onResults((results) => {
                this.handleResults(results);
            });

            this.isInitialized = true;
            console.log('[PoseDetector] MediaPipe Pose initialized');
        } catch (error) {
            console.error('[PoseDetector] Failed to initialize:', error);
            throw error;
        }
    }

    /**
     * Handle pose detection results
     */
    handleResults(results) {
        const now = performance.now();
        if (this.lastFrameTime) {
            this.fps = Math.round(1000 / (now - this.lastFrameTime));
        }
        this.lastFrameTime = now;

        // Notify all subscribers
        this.callbacks.forEach(callback => {
            try {
                callback({
                    landmarks: results.poseLandmarks || null,
                    worldLandmarks: results.poseWorldLandmarks || null,
                    segmentationMask: results.segmentationMask || null,
                    image: results.image,
                    fps: this.fps
                });
            } catch (error) {
                console.error('[PoseDetector] Callback error:', error);
            }
        });
    }

    /**
     * Start pose detection on video element
     */
    async start(videoElement) {
        if (!this.isInitialized) {
            await this.init();
        }

        if (!videoElement) {
            throw new Error('[PoseDetector] Video element is required');
        }

        this.videoElement = videoElement;
        this.isRunning = true;

        console.log('[PoseDetector] Starting pose detection');
        this.detectFrame();
    }

    /**
     * Process video frames continuously
     */
    async detectFrame() {
        if (!this.isRunning || !this.videoElement) {
            return;
        }

        try {
            // Only process if video has valid dimensions
            if (this.videoElement.videoWidth > 0 && this.videoElement.videoHeight > 0) {
                await this.pose.send({ image: this.videoElement });
            }
        } catch (error) {
            console.error('[PoseDetector] Frame detection error:', error);
        }

        // Continue detection loop
        this.animationFrameId = requestAnimationFrame(() => this.detectFrame());
    }

    /**
     * Stop pose detection
     */
    stop() {
        this.isRunning = false;
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
        console.log('[PoseDetector] Stopped pose detection');
    }

    /**
     * Subscribe to pose results
     */
    onResults(callback) {
        this.callbacks.add(callback);
        return () => {
            this.callbacks.delete(callback);
        };
    }

    /**
     * Get current FPS
     */
    getFPS() {
        return this.fps;
    }

    /**
     * Check if detector is running
     */
    getIsRunning() {
        return this.isRunning;
    }

    /**
     * Check if detector is initialized
     */
    getIsInitialized() {
        return this.isInitialized;
    }

    /**
     * Cleanup resources
     */
    dispose() {
        this.stop();
        this.callbacks.clear();
        if (this.pose) {
            this.pose.close();
            this.pose = null;
        }
        this.isInitialized = false;
        console.log('[PoseDetector] Disposed');
    }
}

// Export singleton instance
export const poseDetector = new PoseDetectorService();
export default poseDetector;
