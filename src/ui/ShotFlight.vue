<script setup lang="ts">
import { computed } from 'vue'
import { shot as shotPath, type Shot } from './melee'

// Les coups qui volent à chaque manche, d'un combattant vers un autre : des flèches pour les archers, des traînées pour
// une charge de cavaliers, un éclair pour les mages, des étincelles pour les guerriers ; dorés pour les tiens, rouges
// pour les monstres.
const props = defineProps<{ shot: Shot }>()

/** Leur trajet, de celui qui frappe jusqu'à sa cible : ce que suit leur animation. */
const flight = computed(() => shotPath(props.shot.from, props.shot.to))
</script>

<template>
  <g class="battle" aria-hidden="true">
    <g :key="`shot-${shot.round}`" :transform="`translate(${shot.from.x} ${shot.from.y})`" :class="shot.side">
      <!-- Des flèches -->
      <template v-if="shot.family === 'archer'">
        <g v-for="i in 3" :key="i" class="shot-flight" :style="{ ...flight, animationDelay: `${(i - 1) * 0.12}s` }">
          <g :transform="`rotate(${shot.angle}) translate(0 ${(i - 2) * 7})`">
            <path class="arrow" d="M-13 0 H9 M9 0 L3 -4 M9 0 L3 4" />
          </g>
        </g>
      </template>
      <!-- Une charge : des traînées qui filent vers la cible -->
      <g v-else-if="shot.family === 'rider'" class="shot-flight charge" :style="flight">
        <g :transform="`rotate(${shot.angle})`">
          <line class="streak" x1="-30" y1="-6" x2="0" y2="-6" />
          <line class="streak" x1="-38" y1="5" x2="-6" y2="5" />
        </g>
      </g>
      <!-- Un éclair de magie -->
      <g v-else-if="shot.family === 'mage'" class="shot-flight" :style="flight">
        <circle r="11" class="bolt-halo" />
        <circle r="5" class="bolt-core" />
      </g>
      <!-- Des étincelles -->
      <template v-else>
        <circle r="6" class="spark" :style="flight" />
        <circle r="4" class="spark" :style="{ ...flight, animationDelay: '0.15s' }" />
      </template>
    </g>
  </g>
</template>

<style scoped>
.battle {
  pointer-events: none;
}
</style>
