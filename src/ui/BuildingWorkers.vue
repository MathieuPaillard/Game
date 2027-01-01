<script setup lang="ts">
// Les ouvriers d'un chantier : deux clouent sur l'échafaudage, un troisième apporte des planches.
import { computed } from 'vue'
import type { BuildingId } from '../game/config'
import { WORKER_FILMS, workersAt } from './buildingPictures'
import MapFilm from './MapFilm.vue'

const props = defineProps<{ id: BuildingId; stage: number }>()
const workers = computed(() => workersAt(props.id, props.stage))

/** Le côté d'un ouvrier, et où sont ses pieds dans son image. */
const SIZE = 38
const FEET = 0.79
</script>

<template>
  <g aria-hidden="true">
    <!-- Le second regarde vers l'autre, et ne frappe pas en même temps -->
    <g v-for="(at, i) in workers.hammers" :key="i" :transform="`translate(${at.x} ${at.y}) scale(${i ? -1 : 1} 1)`">
      <MapFilm :film="WORKER_FILMS.hammer" :size="SIZE" :x="-SIZE / 2" :y="-SIZE * FEET" :offset="i * 0.4" />
    </g>
    <g :transform="`translate(${workers.carrier.x} ${workers.carrier.y})`">
      <g class="carrier" :style="{ '--way': `${workers.carrier.way}px` }">
        <MapFilm :film="WORKER_FILMS.carry" :size="SIZE" :x="-SIZE / 2" :y="-SIZE * FEET" />
      </g>
    </g>
  </g>
</template>

<style scoped>
/* Il va et vient, et se retourne au bout du chemin. Il avance par petits pas : la carte ne se repeint pas à chaque image. */
.carrier {
  animation: carry 9.6s steps(48) infinite;
}

@keyframes carry {
  0% {
    transform: translateX(0) scaleX(1);
  }
  49.99% {
    transform: translateX(var(--way)) scaleX(1);
  }
  50% {
    transform: translateX(var(--way)) scaleX(-1);
  }
  100% {
    transform: translateX(0) scaleX(-1);
  }
}
</style>
