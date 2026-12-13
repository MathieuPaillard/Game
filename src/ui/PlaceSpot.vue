<script lang="ts">
import type { Place } from '../game/geography'
import type { Target } from '../game/rules'
import type { HolyView } from '../game/views'

/** Un lieu saint, tel que la grande carte le montre (voir `places`, dans WorldMap). */
export interface PlaceMark extends Place {
  target: Target
  /** La guilde qui le tient (null : ses gardiens). */
  holder: HolyView['holder']
  /** Il est à la guilde du joueur. */
  ours: boolean
  /** Les armées de sa garnison. */
  garrison: number
  /** La couleur de la guilde qui le tient : celle de son territoire. */
  colour: string | null
  selected: boolean
  /** Le cône du dragon vient de toucher ses gardiens : la manche où il les a touchés, sinon null. */
  flames: number | null
}
</script>

<script setup lang="ts">
import { plural } from '../game/words'
import MapEmoji from './MapEmoji'
import type { Lod } from './maps'
import type { Selection } from './world'

// Un lieu saint sur la grande carte : le toucher ouvre sa fiche, d'où l'on attaque ses gardiens. Celui que tient une
// guilde porte son blason, et se cerne de sa couleur (verte pour la sienne).
defineProps<{ place: PlaceMark; lod: Lod }>()
const emit = defineEmits<{ select: [selection: Selection] }>()
</script>

<template>
  <g
    :transform="`translate(${place.position.x} ${place.position.y})`"
    class="spot place"
    :class="{ selected: place.selected }"
    role="button"
    tabindex="0"
    :aria-label="`${place.name} : un lieu saint${place.holder ? `, tenu par ${place.holder.name}` : ', tenu par ses gardiens'}${place.garrison ? `, gardé par ${plural(place.garrison, 'armée')}` : ''}`"
    :aria-pressed="place.selected"
    :data-target="JSON.stringify(place.target)"
    @click.stop="emit('select', { kind: 'target', target: place.target })"
    @keydown.enter.prevent="emit('select', { kind: 'target', target: place.target })"
    @keydown.space.prevent="emit('select', { kind: 'target', target: place.target })"
  >
    <g class="far-scale steady">
      <ellipse class="place-base" rx="70" ry="26" cy="30" />
      <ellipse v-if="place.colour" class="place-holder" rx="78" ry="30" cy="30" :style="{ stroke: place.colour }" />
      <ellipse class="spot-ring" rx="88" ry="36" cy="30" />
      <MapEmoji class="emoji" :icon="place.icon" :size="place.kind === 'shrine' ? 64 : 84" />
      <MapEmoji v-if="place.holder" class="emoji" :icon="place.holder.emblem" :size="32" :x="54" :y="-34" />
      <MapEmoji v-if="place.flames !== null" :key="`place-burned-${place.flames}`" class="emoji flame-burst" icon="🔥" :size="56" />
      <!-- Sa garnison : le nombre de ses armées -->
      <g v-if="place.garrison > 0" transform="translate(-56 -34)">
        <circle r="17" class="badge garrison-badge" />
        <text class="badge-text">{{ place.garrison }}</text>
      </g>
      <template v-if="lod === 'near'">
        <text class="map-label" y="74">{{ place.name }}</text>
        <text v-if="place.holder" class="map-sublabel place-holder-name" :class="{ allied: place.ours }" y="98">
          [{{ place.holder.tag }}] {{ place.holder.name }}
        </text>
      </template>
    </g>
  </g>
</template>

<style scoped>
/* Les lieux saints : un parvis clair sous leur temple, cerné de la couleur de la guilde qui le tient. */
.place-base {
  fill: var(--map-place);
  opacity: 0.35;
}

.place-holder {
  fill: none;
  stroke-width: 6;
  opacity: 0.9;
}

.place-holder-name.allied {
  fill: var(--heal);
}
</style>
