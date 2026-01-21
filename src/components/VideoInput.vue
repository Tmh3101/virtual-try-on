<script setup>
/**
 * VideoInput.vue - Webcam stream handler
 * 
 * Handles:
 * - Requesting camera permissions
 * - Managing video stream
 * - Debug mode visibility
 */

import { ref, onMounted, onUnmounted } from 'vue';

const props = defineProps({
  debugMode: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['ready', 'error', 'dimensions']);

const videoRef = ref(null);
const stream = ref(null);
const isReady = ref(false);
const hasError = ref(false);
const errorMessage = ref('');
const videoWidth = ref(640);
const videoHeight = ref(480);

// Video constraints for optimal performance
const constraints = {
  video: {
    width: { ideal: 1280 },
    height: { ideal: 720 },
    facingMode: 'user', // Front camera
    frameRate: { ideal: 30 }
  },
  audio: false
};

/**
 * Initialize webcam stream
 */
async function initCamera() {
  try {
    // Request camera permission
    stream.value = await navigator.mediaDevices.getUserMedia(constraints);
    
    if (videoRef.value) {
      videoRef.value.srcObject = stream.value;
      
      // Wait for video to be ready
      await new Promise((resolve) => {
        videoRef.value.onloadedmetadata = () => {
          videoWidth.value = videoRef.value.videoWidth;
          videoHeight.value = videoRef.value.videoHeight;
          resolve();
        };
      });
      
      await videoRef.value.play();
      
      isReady.value = true;
      hasError.value = false;
      
      emit('ready', videoRef.value);
      emit('dimensions', {
        width: videoWidth.value,
        height: videoHeight.value
      });
      
      console.log(`[VideoInput] Camera ready: ${videoWidth.value}x${videoHeight.value}`);
    }
  } catch (error) {
    hasError.value = true;
    
    if (error.name === 'NotAllowedError') {
      errorMessage.value = 'Camera access was denied. Please allow camera permissions and refresh the page.';
    } else if (error.name === 'NotFoundError') {
      errorMessage.value = 'No camera found. Please connect a webcam and refresh.';
    } else {
      errorMessage.value = `Camera error: ${error.message}`;
    }
    
    console.error('[VideoInput] Camera initialization failed:', error);
    emit('error', errorMessage.value);
  }
}

/**
 * Stop camera stream
 */
function stopCamera() {
  if (stream.value) {
    stream.value.getTracks().forEach(track => track.stop());
    stream.value = null;
  }
  isReady.value = false;
}

/**
 * Get video element reference
 */
function getVideoElement() {
  return videoRef.value;
}

/**
 * Get video dimensions
 */
function getDimensions() {
  return {
    width: videoWidth.value,
    height: videoHeight.value
  };
}

// Lifecycle hooks
onMounted(() => {
  initCamera();
});

onUnmounted(() => {
  stopCamera();
});

// Expose methods for parent component
defineExpose({
  getVideoElement,
  getDimensions,
  stopCamera,
  isReady
});
</script>

<template>
  <div class="video-input-container">
    <!-- Video element (mirrored) - Always visible -->
    <video
      ref="videoRef"
      class="video-layer"
      playsinline
      muted
    />
    
    <!-- Error overlay -->
    <div v-if="hasError" class="permission-overlay">
      <div class="text-4xl mb-4">📷</div>
      <h2>Camera Access Required</h2>
      <p>{{ errorMessage }}</p>
      <button class="btn-glass mt-4" @click="initCamera">
        Try Again
      </button>
    </div>
    
    <!-- Loading indicator -->
    <div v-if="!isReady && !hasError" class="permission-overlay">
      <div class="spinner"></div>
      <p class="mt-4">Initializing camera...</p>
    </div>
  </div>
</template>

<style scoped>
.video-input-container {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1;
}

.video-layer {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scaleX(-1);
}

.permission-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.85);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  z-index: 50;
}
</style>
