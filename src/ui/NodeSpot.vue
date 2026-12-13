<script lang="ts">
import type { Target } from '../game/rules'

/** Un gisement de ressources, tel que la grande carte le montre (voir `nodes`, dans WorldMap). */
export interface NodeMark {
  key: string
  target: Target
  x: number
  y: number
  name: string
  icon: string
  level: number
  /** Ce qu'il reste à récolter, en peu de chiffres. */
  remaining: string
  /** Une de tes armées le récolte. */
  busy: boolean
  selected: boolean
}
</script>

<script setup lang="ts">
import MapEmoji from './MapEmoji'
import type { Lod } from './maps'
import type { Selection } from './world'

// Un gisement sur la grande carte : le toucher ouvre sa fiche (ou y envoie l'armée choisie, pour le récolter).
defineProps<{ node: NodeMark; lod: Lod }>()
const emit = defineEmits<{ select: [selection: Selection] }>()
</script>

<template>
  <g
    class="spot node"
    :class="{ selected: node.selected }"
    :transform="`translate(${node.x} ${node.y})`"
    role="button"
    tabindex="0"
    :aria-label="`${node.name}, niveau ${node.level}, ${node.remaining} à récolter`"
    :aria-pressed="node.selected"
    :data-target="JSON.stringify(node.target)"
    @click.stop="emit('select', { kind: 'target', target: node.target })"
    @keydown.enter.prevent="emit('select', { kind: 'target', target: node.target })"
    @keydown.space.prevent="emit('select', { kind: 'target', target: node.target })"
  >
    <ellipse class="spot-base node-base" rx="38" ry="15" cy="22" />
    <ellipse class="spot-ring" rx="48" ry="21" cy="22" />
    <MapEmoji class="emoji" :icon="node.icon" :size="44" />
    <g transform="translate(28 -24)">
      <circle r="14" class="badge" />
      <text class="badge-text">{{ node.level }}</text>
    </g>
    <MapEmoji v-if="node.busy" class="emoji" icon="⛏️" :size="24" :x="-30" :y="-24" />
    <!-- D'assez loin, plus de noms sous les camps, les gisements et les bandes : on ne les lirait plus -->
    <template v-if="lod !== 'mid'">
      <text class="map-label" y="52">{{ node.name }}</text>
      <text class="map-sublabel" y="74">{{ node.remaining }}</text>
    </template>
  </g>
</template>

<style scoped>
.node-base {
  fill: var(--map-camp);
  opacity: 0.85;
}
</style>
