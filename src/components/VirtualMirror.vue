<script setup>
/**
 * VirtualMirror.vue - Main Three.js scene component
 *
 * Handles:
 * - Three.js canvas overlay
 * - Pose detection integration
 * - Debug skeleton overlay
 */

import { ref, onMounted, onUnmounted, watch, markRaw, shallowRef } from "vue";
import { createThreeScene } from "../services/ThreeScene.js";
import poseDetector from "../services/PoseDetector.js";

const props = defineProps({
  videoElement: {
    type: Object,
    default: null,
  },
  videoWidth: {
    type: Number,
    default: 640,
  },
  videoHeight: {
    type: Number,
    default: 480,
  },
  debugMode: {
    type: Boolean,
    default: false,
  },
  modelPath: {
    type: String,
    default: "/models/outfit.glb",
  },
});

const emit = defineEmits(["poseUpdate", "modelLoaded", "modelError"]);

const containerRef = ref(null);
const debugCanvasRef = ref(null);
// Use shallowRef for complex objects like Three.js scene to prevent proxy wrapping
const threeSceneInstance = shallowRef(null);
const isDetecting = ref(false);
const modelLoaded = ref(false);
const hasBones = ref(false); // Track if model has actual bones for rigging
const currentLandmarks = ref(null);

// MediaPipe Pose landmark connections for debug drawing
const POSE_CONNECTIONS = [
  [11, 12], // Shoulders
  [11, 13],
  [13, 15], // Left arm
  [12, 14],
  [14, 16], // Right arm
  [11, 23],
  [12, 24], // Torso sides
  [23, 24], // Hips
  [23, 25],
  [25, 27], // Left leg
  [24, 26],
  [26, 28], // Right leg
];

/**
 * Initialize Three.js scene
 */
async function initScene() {
  if (!containerRef.value) return;

  // Create scene and mark it as raw to prevent Vue proxy
  const scene = createThreeScene();
  threeSceneInstance.value = markRaw(scene);
  threeSceneInstance.value.init(
    containerRef.value,
    props.videoWidth,
    props.videoHeight,
  );

  // Try to load the model
  try {
    await threeSceneInstance.value.loadModel(props.modelPath);
    const bones = threeSceneInstance.value.getBoneNames();
    modelLoaded.value = true;
    hasBones.value = bones.length > 0; // Only show canvas if we have bones
    emit("modelLoaded", bones);

    // Initialize debug GUI for calibration
    threeSceneInstance.value.initDebugGUI();
  } catch (error) {
    console.warn("[VirtualMirror] Model not found, running without 3D overlay");
    emit("modelError", error.message);
  }

  // Start render loop
  startRenderLoop();
}

/**
 * Start pose detection
 */
async function startPoseDetection() {
  if (!props.videoElement || isDetecting.value) return;

  try {
    await poseDetector.init();

    // Subscribe to pose results
    poseDetector.onResults((results) => {
      currentLandmarks.value = results;

      // Update 3D model pose
      if (threeSceneInstance.value && results.landmarks) {
        threeSceneInstance.value.updatePose(
          results.landmarks,
          results.worldLandmarks,
          props.videoWidth,
          props.videoHeight,
        );
      }

      // Draw debug overlay
      if (props.debugMode && results.landmarks) {
        drawDebugSkeleton(results.landmarks);
      }

      emit("poseUpdate", {
        landmarks: results.landmarks,
        fps: results.fps,
      });
    });

    await poseDetector.start(props.videoElement);
    isDetecting.value = true;
    console.log("[VirtualMirror] Pose detection active");
  } catch (error) {
    console.error("[VirtualMirror] Failed to start pose detection:", error);
  }
}

/**
 * Draw debug skeleton overlay
 */
function drawDebugSkeleton(landmarks) {
  const canvas = debugCanvasRef.value;
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!landmarks || landmarks.length === 0) return;

  // Draw connections
  ctx.strokeStyle = "#22c55e";
  ctx.lineWidth = 3;

  for (const [start, end] of POSE_CONNECTIONS) {
    const startPoint = landmarks[start];
    const endPoint = landmarks[end];

    if (
      startPoint &&
      endPoint &&
      startPoint.visibility > 0.5 &&
      endPoint.visibility > 0.5
    ) {
      ctx.beginPath();
      ctx.moveTo(startPoint.x * canvas.width, startPoint.y * canvas.height);
      ctx.lineTo(endPoint.x * canvas.width, endPoint.y * canvas.height);
      ctx.stroke();
    }
  }

  // Draw landmark points
  ctx.fillStyle = "#6366f1";
  for (const landmark of landmarks) {
    if (landmark.visibility > 0.5) {
      ctx.beginPath();
      ctx.arc(
        landmark.x * canvas.width,
        landmark.y * canvas.height,
        5,
        0,
        2 * Math.PI,
      );
      ctx.fill();
    }
  }
}

/**
 * Render loop
 */
let animationFrameId = null;

function startRenderLoop() {
  function render() {
    if (threeSceneInstance.value) {
      threeSceneInstance.value.render();
    }
    animationFrameId = requestAnimationFrame(render);
  }
  render();
}

function stopRenderLoop() {
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
}

// Watch for video element changes
watch(
  () => props.videoElement,
  (newVideo) => {
    if (newVideo) {
      startPoseDetection();
    }
  },
  { immediate: true },
);

// Watch for dimension changes
watch([() => props.videoWidth, () => props.videoHeight], ([width, height]) => {
  if (threeSceneInstance.value) {
    threeSceneInstance.value.resize(width, height);
  }
});

// Watch for debug mode changes
watch(
  () => props.debugMode,
  (debug) => {
    if (!debug && debugCanvasRef.value) {
      const ctx = debugCanvasRef.value.getContext("2d");
      ctx.clearRect(
        0,
        0,
        debugCanvasRef.value.width,
        debugCanvasRef.value.height,
      );
    }
  },
);

// Lifecycle
onMounted(() => {
  initScene();
});

onUnmounted(() => {
  stopRenderLoop();
  poseDetector.stop();
  if (threeSceneInstance.value) {
    threeSceneInstance.value.dispose();
  }
});
</script>

<template>
  <div class="virtual-mirror-container">
    <!-- Three.js container - visible only when model has bones for rigging -->
    <div
      ref="containerRef"
      class="three-container"
      :class="{ 'has-model': hasBones }"
    />

    <!-- Debug skeleton overlay canvas -->
    <canvas
      v-if="debugMode"
      ref="debugCanvasRef"
      class="debug-overlay"
      :width="videoWidth"
      :height="videoHeight"
    />
  </div>
</template>

<style scoped>
.virtual-mirror-container {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 2;
  background: transparent;
}

.three-container {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: transparent;
  /* Hide Three.js canvas until we have a proper rigged 3D model */
  /* Remove this opacity when you add a real GLB with bones */
  opacity: 0;
}

.three-container.has-model {
  opacity: 1;
}

.three-container :deep(canvas) {
  width: 100% !important;
  height: 100% !important;
  transform: scaleX(-1);
  background: transparent !important;
}

.debug-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 10;
  transform: scaleX(-1);
  background: transparent;
}
</style>
