<script setup lang="ts">
import type { Activity } from './activities'
import MapFilm from './MapFilm.vue'

// Ce qui s'active devant un bâtiment de la cité : chacun à sa place, les pieds au sol.
defineProps<{ activities: Activity[] }>()
</script>

<template>
  <g
    v-for="a in activities"
    :key="a.key"
    :transform="`translate(${a.x} ${a.y}) scale(${(a.mirrored ? -1 : 1) * (a.wide ?? 1)} 1)`"
    aria-hidden="true"
    pointer-events="none"
  >
    <MapFilm :film="a.film" :size="a.size" :x="-a.size / 2" :y="-a.size * (a.film.ground ?? 0.8)" />
  </g>
</template>
