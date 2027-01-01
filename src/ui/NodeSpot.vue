<script lang="ts">
import type { ResourceId } from '../game/config'
import type { Target } from '../game/rules'

/** Un gisement de ressources, tel que la grande carte le montre (voir `nodes`, dans WorldMap). */
export interface NodeMark {
  key: string
  target: Target
  x: number
  y: number
  name: string
  resource: ResourceId
  level: number
  /** Ce qu'il reste à récolter, en peu de chiffres. */
  remaining: string
  /** Une de tes armées le récolte, ou celle d'un autre joueur, dont voici le nom. */
  busy: boolean
  takenBy: string | null
  selected: boolean
}
</script>

<script setup lang="ts">
import MapButton from './MapButton.vue'
import MapEmoji from './MapEmoji'
import MapPicture, { NODES } from './MapPicture'
import type { Lod } from './maps'
import type { Selection } from './world'

// Un gisement sur la grande carte : le toucher ouvre sa fiche (ou y envoie l'armée choisie, pour le récolter).
defineProps<{ node: NodeMark; lod: Lod }>()
const emit = defineEmits<{ select: [selection: Selection] }>()
</script>

<template>
  <MapButton
    class="spot node"
    :class="{ selected: node.selected, taken: node.takenBy }"
    :transform="`translate(${node.x} ${node.y})`"
    :aria-label="`${node.name}, niveau ${node.level}, ${node.remaining} à récolter${node.takenBy ? `, pris par ${node.takenBy}` : ''}`"
    :aria-pressed="node.selected"
    :data-target="JSON.stringify(node.target)"
    @press="emit('select', { kind: 'target', target: node.target })"
  >
    <ellipse class="spot-ring" rx="56" ry="27" cy="22" />
    <MapPicture :picture="NODES[node.resource]" :size="112" :y="22" />
    <g transform="translate(42 -32)">
      <circle r="14" class="badge" />
      <text class="badge-text">{{ node.level }}</text>
    </g>
    <MapEmoji v-if="node.busy || node.takenBy" class="emoji" icon="⛏️" :size="24" :x="-42" :y="-32" />
    <!-- D'assez loin, plus de noms sous les camps, les gisements et les bandes : on ne les lirait plus -->
    <template v-if="lod !== 'mid'">
      <text class="map-label" y="58">{{ node.name }}</text>
      <text class="map-sublabel" y="80">{{ node.takenBy ? `Pris : ${node.takenBy}` : node.remaining }}</text>
    </template>
  </MapButton>
</template>

<style scoped>
/* Un autre joueur le récolte : il est pris, on le voit moins. */
.taken image {
  opacity: 0.6;
}
</style>
