<script setup lang="ts">
// Un nuage de poussière qui s'ouvre et se dissipe, une seule fois : une bande arrive, ou s'en va.
const CLOUDS = [
  { x: -30, y: 14, r: 17 },
  { x: 28, y: 16, r: 18 },
  { x: -12, y: 2, r: 21 },
  { x: 14, y: -4, r: 19 },
  { x: 0, y: 20, r: 20 },
]
</script>

<template>
  <g class="map-puff" aria-hidden="true">
    <circle
      v-for="(cloud, i) in CLOUDS"
      :key="i"
      :cx="cloud.x"
      :cy="cloud.y"
      :r="cloud.r"
      :style="{ '--dx': `${cloud.x * 0.9}px`, '--dy': `${-12 - 4 * i}px`, animationDelay: `${i * 0.05}s` }"
    />
  </g>
</template>

<style scoped>
.map-puff {
  pointer-events: none;
}

circle {
  fill: #cfc3a4;
  opacity: 0;
  transform-box: fill-box;
  transform-origin: center;
  animation: map-puff 0.9s ease-out;
}

@keyframes map-puff {
  0% {
    opacity: 0;
    transform: scale(0.2);
  }
  25% {
    opacity: 0.85;
    transform: scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(var(--dx), var(--dy)) scale(1.5);
  }
}
</style>
