<script lang="ts">
import type { GuildBadge } from '../game/views'

/** La cité d'un autre joueur, telle que la grande carte la montre (voir `neighbourCities`, dans WorldMap). */
export interface NeighbourMark {
  /** Le compte de son joueur. */
  key: number
  x: number
  y: number
  name: string
  castle: number
  guild: GuildBadge | null
  /** Une cité de la guilde du joueur. */
  allied: boolean
  selected: boolean
}
</script>

<script setup lang="ts">
import { of } from '../game/words'
import MapEmoji from './MapEmoji'
import type { Lod } from './maps'
import type { Selection } from './world'

// La cité d'un autre joueur sur la grande carte : la toucher ouvre sa fiche (son joueur, sa guilde ; l'espionner ou
// l'attaquer).
defineProps<{ city: NeighbourMark; lod: Lod }>()
const emit = defineEmits<{ select: [selection: Selection] }>()
</script>

<template>
  <g
    class="spot neighbour"
    :class="{ selected: city.selected, allied: city.allied }"
    :transform="`translate(${city.x} ${city.y})`"
    role="button"
    tabindex="0"
    :aria-label="`Cité ${of(city.name)}${city.guild ? `, guilde ${city.guild.name}` : ''}, Château niveau ${city.castle}`"
    :aria-pressed="city.selected"
    @click.stop="emit('select', { kind: 'neighbour', id: city.key })"
    @keydown.enter.prevent="emit('select', { kind: 'neighbour', id: city.key })"
    @keydown.space.prevent="emit('select', { kind: 'neighbour', id: city.key })"
  >
    <ellipse class="spot-base neighbour-base" rx="60" ry="23" cy="34" />
    <ellipse class="spot-ring" rx="72" ry="30" cy="34" />
    <MapEmoji class="emoji" icon="🏰" :size="76" />
    <g transform="translate(40 -30)">
      <circle r="15" class="badge neighbour-badge" />
      <text class="badge-text">{{ city.castle }}</text>
    </g>
    <MapEmoji v-if="city.guild" class="emoji" :icon="city.guild.emblem" :size="26" :x="-40" :y="-30" />
    <text v-if="lod === 'near'" class="map-label neighbour-name" y="74">
      <tspan v-if="city.guild" class="neighbour-tag">[{{ city.guild.tag }}] </tspan>{{ city.name }}
    </text>
  </g>
</template>

<style scoped>
/* Les cités des autres joueurs : un parvis bleu nuit ; celles de ta guilde, vert sombre, et leur sigle en vert. */
.neighbour-base {
  fill: #2f3b58;
}

.neighbour.allied .neighbour-base {
  fill: #2c4a37;
}

.neighbour.allied .neighbour-badge {
  stroke: var(--heal);
}

.neighbour-tag {
  fill: #9ec0e6;
}

.neighbour.allied .neighbour-tag {
  fill: var(--heal);
}
</style>
