<script lang="ts">
import type { CampKindId } from '../game/config'
import type { Target } from '../game/rules'

/** Un camp de monstres, tel que la grande carte le montre (voir `camps`, dans WorldMap). */
export interface CampMark {
  key: string
  target: Target
  x: number
  y: number
  name: string
  level: number
  kind: CampKindId
  selected: boolean
  /** En ligne, le joueur qui s'y bat en ce moment (null : personne). */
  taken: string | null
  /** Le cône du dragon vient de toucher ses défenseurs : la manche où il les a touchés, sinon null. */
  flames: number | null
}
</script>

<script setup lang="ts">
import MapButton from './MapButton.vue'
import MapEmoji from './MapEmoji'
import MapPicture, { CAMPS } from './MapPicture'
import type { Lod } from './maps'
import type { Selection } from './world'

// Un camp de monstres sur la grande carte : le toucher ouvre sa fiche (ou y envoie l'armée choisie).
defineProps<{ camp: CampMark; lod: Lod }>()
const emit = defineEmits<{ select: [selection: Selection] }>()
</script>

<template>
  <MapButton
    class="spot camp"
    :class="{ selected: camp.selected }"
    :transform="`translate(${camp.x} ${camp.y})`"
    :aria-label="`${camp.name}, camp de niveau ${camp.level}${camp.taken ? `, se bat contre ${camp.taken}` : ''}`"
    :aria-pressed="camp.selected"
    :data-target="JSON.stringify(camp.target)"
    @press="emit('select', { kind: 'target', target: camp.target })"
  >
    <ellipse class="spot-ring" rx="78" ry="33" cy="32" />
    <MapPicture class="camp-picture" :picture="CAMPS[camp.kind]" :size="150" :y="34" />
    <MapEmoji v-if="camp.flames !== null" :key="`camp-burned-${camp.flames}`" class="emoji flame-burst" icon="🔥" :size="56" />
    <!-- D'assez loin, plus de noms : on ne les lirait plus -->
    <template v-if="lod !== 'mid'">
      <text class="map-label" y="74">{{ camp.name }}</text>
      <text class="map-sublabel" y="98">{{ camp.taken ? `⚔️ ${camp.taken}` : `Niveau ${camp.level}` }}</text>
    </template>
  </MapButton>
</template>
