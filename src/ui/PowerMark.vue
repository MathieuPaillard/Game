<script setup lang="ts">
import { formatShort } from './format'

// La puissance d'une cité, au-dessus d'elle sur la grande carte : sur un fond sombre, pour la lire même devant une autre étiquette.
defineProps<{ power: number; y: number }>()
</script>

<template>
  <g :transform="`translate(0 ${y})`" aria-hidden="true">
    <rect class="back" x="-54" y="-16" width="108" height="32" rx="16" />
    <text class="map-label power">⚡ {{ formatShort(power) }}</text>
  </g>
</template>

<style scoped>
.back {
  fill: var(--stone);
  opacity: 0.88;
}

.power {
  fill: var(--gilt);
  stroke: none;
}
</style>
