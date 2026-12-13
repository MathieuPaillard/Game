<script lang="ts">
/** Un fort ou une tour d'une guilde, tel que la grande carte le montre (voir `structureSpots`, dans WorldMap). */
export interface StructureMark {
  key: number
  x: number
  y: number
  fort: boolean
  icon: string
  name: string
  emblem: string
  tag: string
  guildName: string
  /** Un bâtiment de la guilde du joueur. */
  allied: boolean
  /** Les armées de sa garnison. */
  garrison: number
  /** En chantier, et pour combien de temps encore. */
  building: boolean
  left: number
  selected: boolean
}
</script>

<script setup lang="ts">
import { plural } from '../game/words'
import MapEmoji from './MapEmoji'
import { formatClock } from './format'
import type { Lod } from './maps'
import type { Selection } from './world'

// Un fort ou une tour d'une guilde sur la grande carte : le toucher ouvre sa fiche (sa garnison ; pour les autres
// guildes, l'espionner ou l'attaquer).
defineProps<{ spot: StructureMark; lod: Lod }>()
const emit = defineEmits<{ select: [selection: Selection] }>()
</script>

<template>
  <g
    class="spot structure"
    :class="{ selected: spot.selected, allied: spot.allied, building: spot.building }"
    :transform="`translate(${spot.x} ${spot.y})`"
    role="button"
    tabindex="0"
    :aria-label="`${spot.name}, de la guilde ${spot.guildName}${spot.building ? ', en chantier' : ''}${spot.garrison ? `, gardé par ${plural(spot.garrison, 'armée')}` : ''}`"
    :aria-pressed="spot.selected"
    @click.stop="emit('select', { kind: 'structure', id: spot.key })"
    @keydown.enter.prevent="emit('select', { kind: 'structure', id: spot.key })"
    @keydown.space.prevent="emit('select', { kind: 'structure', id: spot.key })"
  >
    <ellipse class="spot-base structure-base" :rx="spot.fort ? 56 : 40" :ry="spot.fort ? 21 : 15" :cy="spot.fort ? 30 : 22" />
    <ellipse class="spot-ring" :rx="spot.fort ? 68 : 50" :ry="spot.fort ? 28 : 21" :cy="spot.fort ? 30 : 22" />
    <MapEmoji class="emoji structure-icon" :icon="spot.icon" :size="spot.fort ? 72 : 54" />
    <MapEmoji class="emoji" :icon="spot.emblem" :size="24" :x="spot.fort ? 38 : 28" :y="spot.fort ? -30 : -24" />
    <MapEmoji v-if="spot.building" class="emoji" icon="🔨" :size="24" :x="spot.fort ? -38 : -28" :y="spot.fort ? -30 : -24" />
    <!-- Sa garnison : le nombre de ses armées -->
    <g v-else-if="spot.garrison > 0" :transform="`translate(${spot.fort ? -40 : -30} ${spot.fort ? -30 : -24})`">
      <circle r="17" class="badge garrison-badge" />
      <text class="badge-text">{{ spot.garrison }}</text>
    </g>
    <template v-if="lod === 'near'">
      <text class="map-label structure-name" :y="spot.fort ? 66 : 52">
        <tspan class="structure-tag">[{{ spot.tag }}] </tspan>{{ spot.fort ? 'Fort' : 'Tour' }}
      </text>
      <text v-if="spot.building" class="map-sublabel" :y="spot.fort ? 88 : 74">🔨 {{ formatClock(spot.left) }}</text>
    </template>
  </g>
</template>

<style scoped>
/* Les forts et les tours : un parvis de pierre ; en chantier, pâles. */
.structure-base {
  fill: #4a4438;
}

.structure.allied .structure-base {
  fill: #2c4a37;
}

.structure.building .structure-icon {
  opacity: 0.55;
}

.structure-tag {
  fill: #9ec0e6;
}

.structure.allied .structure-tag {
  fill: var(--heal);
}
</style>
