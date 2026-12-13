<script lang="ts">
import type { Target } from '../game/rules'

/** Un camp de monstres, tel que la grande carte le montre (voir `camps`, dans WorldMap). */
export interface CampMark {
  key: string
  target: Target
  x: number
  y: number
  name: string
  level: number
  icon: string
  selected: boolean
  /** Le cône du dragon vient de toucher ses défenseurs : la manche où il les a touchés, sinon null. */
  flames: number | null
}
</script>

<script setup lang="ts">
import MapEmoji from './MapEmoji'
import type { Lod } from './maps'
import type { Selection } from './world'

// Un camp de monstres sur la grande carte : le toucher ouvre sa fiche (ou y envoie l'armée choisie).
defineProps<{ camp: CampMark; lod: Lod }>()
const emit = defineEmits<{ select: [selection: Selection] }>()
</script>

<template>
  <g
    class="spot camp"
    :class="{ selected: camp.selected }"
    :transform="`translate(${camp.x} ${camp.y})`"
    role="button"
    tabindex="0"
    :aria-label="`${camp.name}, camp de niveau ${camp.level}`"
    :aria-pressed="camp.selected"
    :data-target="JSON.stringify(camp.target)"
    @click.stop="emit('select', { kind: 'target', target: camp.target })"
    @keydown.enter.prevent="emit('select', { kind: 'target', target: camp.target })"
    @keydown.space.prevent="emit('select', { kind: 'target', target: camp.target })"
  >
    <ellipse class="spot-base camp-base" rx="66" ry="26" cy="32" />
    <ellipse class="spot-ring" rx="78" ry="33" cy="32" />
    <!-- Son feu de camp vacille de près ; d'assez loin, il reste immobile (on ne verrait pas la flamme bouger,
         et animer des dizaines de feux occuperait le téléphone sans cesse) -->
    <MapEmoji class="emoji" :class="{ campfire: lod === 'near' }" icon="🔥" :size="26" :x="-58" :y="22" aria-hidden="true" />
    <MapEmoji class="emoji camp-icon" :icon="camp.icon" :size="70" />
    <MapEmoji v-if="camp.flames !== null" :key="`camp-burned-${camp.flames}`" class="emoji flame-burst" icon="🔥" :size="56" />
    <!-- D'assez loin, plus de noms : on ne les lirait plus -->
    <template v-if="lod !== 'mid'">
      <text class="map-label" y="74">{{ camp.name }}</text>
      <text class="map-sublabel" y="98">Niveau {{ camp.level }}</text>
    </template>
  </g>
</template>

<style scoped>
.camp-base {
  fill: var(--map-camp);
}

/* Un feu de camp qui vacille. */
.campfire {
  transform-box: fill-box;
  transform-origin: 50% 90%;
  animation: flicker 0.9s ease-in-out infinite alternate;
}

@keyframes flicker {
  from {
    transform: scale(0.88, 0.8);
    opacity: 0.75;
  }
  to {
    transform: scale(1.05, 1.12);
    opacity: 1;
  }
}
</style>
