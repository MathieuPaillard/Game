<script setup lang="ts">
import { computed } from 'vue'
import type { RaceId } from '../game/config'
import MapFilm from './MapFilm.vue'
import MapPicture, { ARMY_GROUND, armyFilm, armyPicture, WAGON, wagonFilm, type HostMove } from './MapPicture'
import { HOST_SLOTS } from './hosts'
import type { Lod } from './maps'

// L'armée d'un ralliement : des groupes de soldats de chaque peuple, autour du char qui porte le cor. Ceux du fond d'abord.
const props = defineProps<{ groups: RaceId[]; move: HostMove; mirrored: boolean; lod: Lod }>()

const SIZE = 108
const WAGON_SIZE = 138
const figures = computed(() =>
  [
    { key: 'wagon', race: null, x: 0, y: 0, size: WAGON_SIZE, offset: 0 },
    ...props.groups
      .slice(0, HOST_SLOTS.length)
      .map((race, i) => ({ key: `${i}-${race}`, race, ...HOST_SLOTS[i], size: SIZE, offset: (i * 0.37) % 1 })),
  ].sort((a, b) => a.y - b.y),
)
</script>

<template>
  <g :transform="mirrored ? 'scale(-1 1)' : undefined" pointer-events="none">
    <g v-for="figure in figures" :key="figure.key" :transform="`translate(${figure.x} ${figure.y})`">
      <MapFilm
        v-if="lod === 'near'"
        :film="figure.race ? armyFilm(figure.race, move) : wagonFilm(move)"
        :size="figure.size"
        :x="-figure.size / 2"
        :y="26 - figure.size * ARMY_GROUND"
        :offset="figure.offset"
      />
      <MapPicture v-else :picture="figure.race ? armyPicture(figure.race) : WAGON" :size="figure.size" :y="26" />
    </g>
  </g>
</template>
