<script setup>
/**
 * App.vue - Main application component
 * 
 * Orchestrates:
 * - Video input and Three.js canvas layers
 * - Debug panel and mode
 * - Component communication
 */

import { ref, computed } from 'vue';
import VideoInput from './components/VideoInput.vue';
import VirtualMirror from './components/VirtualMirror.vue';
import DebugPanel from './components/DebugPanel.vue';

// Refs
const videoInputRef = ref(null);
const videoElement = ref(null);
const videoWidth = ref(640);
const videoHeight = ref(480);

// State
const debugMode = ref(false);
const fps = ref(0);
const isDetecting = ref(false);
const modelLoaded = ref(false);
const boneCount = ref(0);
const cameraError = ref(null);

// Model path - place your .glb file here
const modelPath = '/models/shirt.glb';

/**
 * Handle video ready event
 */
function onVideoReady(video) {
  videoElement.value = video;
  console.log('[App] Video ready');
}

/**
 * Handle video dimensions
 */
function onVideoDimensions(dimensions) {
  videoWidth.value = dimensions.width;
  videoHeight.value = dimensions.height;
}

/**
 * Handle camera error
 */
function onCameraError(error) {
  cameraError.value = error;
}

/**
 * Handle pose update
 */
function onPoseUpdate(data) {
  fps.value = data.fps || 0;
  isDetecting.value = !!data.landmarks;
}

/**
 * Handle model loaded
 */
function onModelLoaded(bones) {
  modelLoaded.value = true;
  boneCount.value = bones.length;
  console.log('[App] Model loaded with bones:', bones);
}

/**
 * Handle model error
 */
function onModelError(error) {
  modelLoaded.value = false;
  console.warn('[App] Model error:', error);
}

/**
 * Toggle debug mode
 */
function toggleDebugMode(enabled) {
  debugMode.value = enabled;
}

// Container dimensions - responsive to viewport
const containerStyle = computed(() => {
  // Calculate max size that fits in viewport while maintaining aspect ratio
  const maxWidth = window.innerWidth;
  const maxHeight = window.innerHeight;
  const aspectRatio = videoWidth.value / videoHeight.value;
  
  let width = maxWidth;
  let height = width / aspectRatio;
  
  if (height > maxHeight) {
    height = maxHeight;
    width = height * aspectRatio;
  }
  
  return {
    width: width + 'px',
    height: height + 'px'
  };
});
</script>

<template>
  <div id="app">
    <!-- Main Canvas Stack -->
    <div class="canvas-container">
      <div class="canvas-stack" :style="containerStyle">
        <!-- Video Input Layer (bottom) -->
        <VideoInput
          ref="videoInputRef"
          :debug-mode="debugMode"
          @ready="onVideoReady"
          @dimensions="onVideoDimensions"
          @error="onCameraError"
        />
        
        <!-- Three.js / Virtual Mirror Layer (top) -->
        <VirtualMirror
          v-if="videoElement"
          :video-element="videoElement"
          :video-width="videoWidth"
          :video-height="videoHeight"
          :debug-mode="debugMode"
          :model-path="modelPath"
          @pose-update="onPoseUpdate"
          @model-loaded="onModelLoaded"
          @model-error="onModelError"
        />
      </div>
      
      <!-- App Title -->
      <div class="title-container">
        <h1 class="app-title">Virtual Try-On</h1>
        <p class="app-subtitle">Move in front of your camera</p>
      </div>
      
      <!-- Model not loaded warning -->
      <div v-if="!modelLoaded && videoElement" class="model-warning ui-panel">
        <p class="text-sm text-yellow-400 flex items-center gap-2">
          <span>⚠️</span>
          <span>No 3D model loaded. Place a <code>.glb</code> file at <code>/public/models/shirt.glb</code></span>
        </p>
      </div>
    </div>
    
    <!-- Debug Panel -->
    <DebugPanel
      :fps="fps"
      :is-detecting="isDetecting"
      :model-loaded="modelLoaded"
      :bone-count="boneCount"
      :debug-mode="debugMode"
      @toggle-debug="toggleDebugMode"
    />
    
    <!-- Instructions Panel -->
    <div class="ui-panel instructions-panel">
      <h3 class="text-sm font-semibold text-white/90 mb-2">📋 Instructions</h3>
      <ul class="text-xs text-white/60 space-y-1">
        <li>• Allow camera access when prompted</li>
        <li>• Stand back so your upper body is visible</li>
        <li>• Move slowly for best tracking</li>
        <li>• Enable Debug Mode to see skeleton</li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.canvas-container {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%);
}

.canvas-stack {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  max-width: 100vw;
  max-height: 100vh;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
}

.title-container {
  position: absolute;
  bottom: 32px;
  left: 50%;
  transform: translateX(-50%);
  text-align: center;
}

.app-title {
  font-size: 2rem;
  font-weight: 700;
  background: linear-gradient(135deg, #6366f1, #a855f7, #ec4899);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  margin-bottom: 4px;
}

.app-subtitle {
  color: rgba(255, 255, 255, 0.6);
  font-size: 0.875rem;
}

.instructions-panel {
  position: fixed;
  bottom: 16px;
  left: 16px;
  max-width: 250px;
}

.model-warning {
  position: absolute;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
}

code {
  background: rgba(255, 255, 255, 0.1);
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 0.75rem;
}
</style>
