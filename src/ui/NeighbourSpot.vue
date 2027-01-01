<script lang="ts">
import type { RaceId } from '../game/config'
import type { GuildBadge } from '../game/views'

/** La cité d'un autre joueur, telle que la grande carte la montre (voir `neighbourCities`, dans WorldMap). */
export interface NeighbourMark {
  /** Le compte de son joueur. */
  key: number
  x: number
  y: number
  name: string
  castle: number
  /** Le peuple de son joueur : son Château a le dessin de ce peuple. */
  race: RaceId
  /** La part de sa puissance que tous voient (0 : inconnue). */
  power: number
  guild: GuildBadge | null
  /** Une cité de la guilde du joueur. */
  allied: boolean
  selected: boolean
}
</script>

<script setup lang="ts">
import { inWordsOf } from '../game/peoples'
import { of } from '../game/words'
import MapButton from './MapButton.vue'
import MapEmoji from './MapEmoji'
import MapPicture, { castlePicture } from './MapPicture'
import PowerMark from './PowerMark.vue'
import { formatAmount } from './format'
import type { Lod } from './maps'
import type { Selection } from './world'

// La cité d'un autre joueur sur la grande carte, avec sa puissance au-dessus : la toucher ouvre sa fiche (son joueur, sa guilde ; l'espionner ou
// l'attaquer).
defineProps<{ city: NeighbourMark; lod: Lod }>()
const emit = defineEmits<{ select: [selection: Selection] }>()
</script>

<template>
  <MapButton
    class="spot neighbour"
    :class="{ selected: city.selected, allied: city.allied }"
    :transform="`translate(${city.x} ${city.y})`"
    :aria-label="`Cité ${of(city.name)}${city.guild ? `, guilde ${city.guild.name}` : ''}, ${inWordsOf(city.race, 'Château')} niveau ${city.castle}${city.power ? `, puissance ${formatAmount(city.power)}` : ''}`"
    :aria-pressed="city.selected"
    :data-selection="JSON.stringify({ kind: 'neighbour', id: city.key })"
    @press="emit('select', { kind: 'neighbour', id: city.key })"
  >
    <ellipse class="spot-base neighbour-base" rx="60" ry="23" cy="34" />
    <ellipse class="spot-ring" rx="72" ry="30" cy="34" />
    <MapPicture :picture="castlePicture(city.race)" :size="118" :y="24" />
    <g transform="translate(40 -30)">
      <circle r="15" class="badge neighbour-badge" />
      <text class="badge-text">{{ city.castle }}</text>
    </g>
    <MapEmoji v-if="city.guild" class="emoji" :icon="city.guild.emblem" :size="26" :x="-40" :y="-30" />
    <PowerMark v-if="lod === 'near' && city.power" :power="city.power" :y="-84" />
    <text v-if="lod === 'near'" class="map-label neighbour-name" y="74">
      <tspan v-if="city.guild" class="neighbour-tag">[{{ city.guild.tag }}] </tspan>{{ city.name }}
    </text>
  </MapButton>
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
