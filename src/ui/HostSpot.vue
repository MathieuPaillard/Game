<script lang="ts">
import type { RaceId } from '../game/config'
/** L'armée d'un ralliement, telle que la grande carte la montre (voir `rallyMarks`, dans WorldMap). */
export interface HostMark {
  key: string
  x: number
  y: number
  groups: RaceId[]
  name: string
  /** Sous son nom : combien de troupes, ou quand elle arrive. */
  detail: string
  label: string
  walking: boolean
  /** Avec une de tes armées (or), de ta guilde (vert), ou à d'autres (bleu). */
  side: 'mine' | 'allied' | 'foreign'
  selected: boolean
  /** La fiche qu'ouvre un appui : celle d'une de ses armées. */
  opens: Selection
}
</script>

<script setup lang="ts">
import { computed } from 'vue'
import HostFigure from './HostFigure.vue'
import MapButton from './MapButton.vue'
import MapEmoji from './MapEmoji'
import { useHeading } from './heading'
import type { Lod } from './maps'
import type { Selection } from './world'

// Toutes les armées d'un ralliement en une seule troupe : les soldats de chaque peuple, autour du char qui porte le cor.
const props = defineProps<{ host: HostMark; lod: Lod }>()
const emit = defineEmits<{ select: [selection: Selection] }>()
const { leftward, away } = useHeading(() => props.host)
const move = computed(() => (!props.host.walking ? 'idle' : away.value ? 'walkBack' : 'walk'))
/** Plus il y a de groupes, plus elle prend de place. */
const wide = computed(() => 74 + 9 * Math.min(10, props.host.groups.length))
</script>

<template>
  <MapButton
    class="mover spot host"
    :class="[host.side, { selected: host.selected }]"
    :style="{ transform: `translate(${host.x}px, ${host.y}px)` }"
    :aria-label="host.label"
    :aria-pressed="host.selected"
    @press="emit('select', host.opens)"
  >
    <g class="far-scale steady">
      <template v-if="lod === 'far'">
        <circle r="30" class="host-dot" />
        <MapEmoji class="emoji" icon="📯" :size="32" />
      </template>
      <template v-else>
        <ellipse :rx="wide" :ry="wide * 0.46" cy="20" class="host-base" />
        <ellipse :rx="wide + 5" :ry="wide * 0.46 + 4" cy="20" class="spot-ring" />
        <ellipse :rx="wide * 0.9" ry="72" cy="-14" fill="transparent" />
        <HostFigure :groups="host.groups" :move="move" :mirrored="host.walking && leftward" :lod="lod" />
        <text class="map-label host-name" y="-122">{{ host.name }}</text>
        <text v-if="host.detail" class="map-sublabel" :y="wide * 0.46 + 52">{{ host.detail }}</text>
      </template>
    </g>
  </MapButton>
</template>

<style scoped>
/* Les mêmes couleurs que les armées : l'or pour toi, vert pour ta guilde, bleu pour les autres. */
.host {
  --side: #9ec0e6;
  --ground: #3f5f95;
}

.host.mine {
  --side: var(--gilt);
  --ground: #8a6a24;
}

.host.allied {
  --side: var(--heal);
  --ground: #3c7a50;
}

.host-base {
  fill: var(--ground);
  stroke: var(--side);
  stroke-width: 3;
  opacity: 0.55;
}

.host-dot {
  fill: var(--ground);
  stroke: var(--side);
  stroke-width: 4;
}

.host-name {
  fill: var(--side);
}
</style>
