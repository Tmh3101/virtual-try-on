<script setup>
/**
 * DebugPanel.vue - Debug information panel
 * 
 * Shows:
 * - FPS counter
 * - Detection status
 * - Debug mode toggle
 * - Bone detection info
 */

import { ref, computed } from 'vue';

const props = defineProps({
  fps: {
    type: Number,
    default: 0
  },
  isDetecting: {
    type: Boolean,
    default: false
  },
  modelLoaded: {
    type: Boolean,
    default: false
  },
  boneCount: {
    type: Number,
    default: 0
  },
  debugMode: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['toggle-debug']);

const isExpanded = ref(true);

const statusClass = computed(() => {
  if (!props.isDetecting) return 'loading';
  return props.fps > 15 ? 'active' : 'inactive';
});

const statusText = computed(() => {
  if (!props.isDetecting) return 'Initializing...';
  return `Running (${props.fps} FPS)`;
});

function toggleDebug() {
  emit('toggle-debug', !props.debugMode);
}

function toggleExpanded() {
  isExpanded.value = !isExpanded.value;
}
</script>

<template>
  <div class="ui-panel debug-panel">
    <!-- Header -->
    <div class="flex items-center justify-between cursor-pointer" @click="toggleExpanded">
      <h3 class="text-sm font-semibold text-white/90 flex items-center gap-2">
        <span class="text-base">🔧</span>
        Debug Panel
      </h3>
      <span class="text-white/50 text-xs">
        {{ isExpanded ? '▼' : '▶' }}
      </span>
    </div>
    
    <!-- Content -->
    <div v-if="isExpanded" class="mt-3 space-y-3">
      <!-- Detection Status -->
      <div class="flex items-center justify-between">
        <span class="text-xs text-white/60">Pose Detection</span>
        <div class="flex items-center gap-2">
          <span :class="['status-dot', statusClass]"></span>
          <span class="text-xs text-white/80">{{ statusText }}</span>
        </div>
      </div>
      
      <!-- Model Status -->
      <div class="flex items-center justify-between">
        <span class="text-xs text-white/60">3D Model</span>
        <div class="flex items-center gap-2">
          <span :class="['status-dot', modelLoaded ? 'active' : 'inactive']"></span>
          <span class="text-xs text-white/80">
            {{ modelLoaded ? `Loaded (${boneCount} bones)` : 'Not loaded' }}
          </span>
        </div>
      </div>
      
      <!-- FPS Counter -->
      <div class="flex items-center justify-between">
        <span class="text-xs text-white/60">Frame Rate</span>
        <span 
          class="text-xs font-mono"
          :class="{
            'text-green-400': fps >= 25,
            'text-yellow-400': fps >= 15 && fps < 25,
            'text-red-400': fps < 15
          }"
        >
          {{ fps }} FPS
        </span>
      </div>
      
      <!-- Divider -->
      <div class="border-t border-white/10 my-2"></div>
      
      <!-- Debug Mode Toggle -->
      <div class="flex items-center justify-between">
        <span class="text-xs text-white/60">Show Skeleton</span>
        <div 
          :class="['toggle-switch', { active: debugMode }]"
          @click.stop="toggleDebug"
        />
      </div>
      
      <!-- Help text -->
      <p class="text-xs text-white/40 leading-relaxed">
        Enable debug mode to see the video feed and MediaPipe skeleton overlay.
      </p>
    </div>
  </div>
</template>

<style scoped>
.debug-panel {
  position: fixed;
  top: 16px;
  right: 16px;
  min-width: 220px;
  z-index: 1000;
}
</style>
