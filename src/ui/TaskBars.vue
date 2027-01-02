<script setup lang="ts">
import { computed } from 'vue'
import MapEmoji from './MapEmoji'
import type { CityTask } from './cityTasks'
import { formatClock } from './format'

// Les barres d'un bâtiment, l'une sous l'autre : ce qui s'y fait, où c'en est, et le temps qui reste.
const props = defineProps<{ tasks: CityTask[] }>()

/** Au-delà, les barres couvriraient le bâtiment d'en dessous : on compte les autres. */
const MOST = 3
const shown = computed(() => props.tasks.slice(0, MOST))
const more = computed(() => props.tasks.length - shown.value.length)

const WIDTH = 108
const STEP = 20
</script>

<template>
  <g v-for="(task, i) in shown" :key="task.key" :class="task.kind" :transform="`translate(${-WIDTH / 2} ${i * STEP})`">
    <rect :width="WIDTH" height="16" rx="8" class="frame" />
    <svg x="2" y="2" :width="WIDTH - 4" height="12">
      <!-- Le bout arrondi garde sa forme : c'est toute la barre qui glisse -->
      <rect :width="WIDTH - 4" height="12" rx="6" class="fill" :style="{ transform: `translateX(${(task.ratio - 1) * (WIDTH - 4)}px)` }" />
    </svg>
    <text :x="WIDTH / 2 + 4" y="12.2" class="left">{{ formatClock(task.left) }}</text>
    <circle cx="2" cy="8" r="11" class="frame" />
    <MapEmoji :icon="task.icon" :size="14" :x="2" :y="8" />
  </g>
  <text v-if="more > 0" :y="shown.length * STEP + 12" class="map-sublabel">+ {{ more }}</text>
</template>

<style scoped>
.frame {
  fill: var(--night);
  stroke: var(--seam);
  stroke-width: 1.5;
}

.fill {
  fill: var(--gilt);
  transition: transform 1s linear;
}

.research .fill {
  fill: var(--mana);
}

.train .fill {
  fill: var(--ember);
}

.craft .fill {
  fill: #e6934a;
}

.heal .fill {
  fill: var(--heal);
}

.spell .fill {
  fill: #b78cf0;
}

.scout .fill {
  fill: var(--regen);
}

.left {
  fill: #fff;
  stroke: var(--night);
  stroke-width: 3px;
  paint-order: stroke;
  text-anchor: middle;
  font-size: 11.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
</style>
