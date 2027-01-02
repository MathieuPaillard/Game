<script lang="ts">
import type { DragonNature, RaceId } from '../game/config'

/** Une de tes armées qui vient de quitter la carte, le temps de montrer comment (voir armyFates.ts). */
export interface ArmyGhostMark {
  key: string
  race: RaceId
  /** C'était le dragon, parti seul. */
  dragon: { nature: DragonNature; level: number } | null
  fate: 'fallen' | 'gone'
  x: number
  y: number
  /** Son adversaire était à sa gauche. */
  leftward: boolean
}
</script>

<script setup lang="ts">
import { computed } from 'vue'
import DragonFigure from './DragonFigure.vue'
import { dragonSize } from './dragonPictures'
import MapFilm from './MapFilm.vue'
import MapPicture, { ARMY_GROUND, armyFilm, armyPicture } from './MapPicture'
import MapPuff from './MapPuff.vue'
import type { Lod } from './maps'

// Vaincue, ses soldats tombent et sa bannière s'abat ; rentrée, elle s'évanouit dans la poussière.
const props = defineProps<{ ghost: ArmyGhostMark; lod: Lod }>()
const SIZE = 150
const FEET = 30
const film = computed(() => (props.lod === 'near' ? armyFilm(props.ghost.race, props.ghost.fate === 'fallen' ? 'death' : 'idle') : null))
const size = computed(() => SIZE * (film.value?.scale ?? 1))
</script>

<template>
  <g :transform="`translate(${ghost.x} ${ghost.y})`" class="army-ghost" aria-hidden="true">
    <g :class="ghost.fate">
      <g v-if="ghost.dragon" transform="translate(0 24)">
        <DragonFigure
          v-bind="ghost.dragon"
          :move="ghost.fate === 'fallen' ? 'fallen' : 'idle'"
          :size="dragonSize(ghost.dragon.level)"
          :mirrored="ghost.leftward"
          :near="lod === 'near'"
        />
      </g>
      <g v-else :transform="ghost.leftward && film ? 'scale(-1 1)' : undefined">
        <MapFilm
          v-if="film"
          :film="film"
          :size="size"
          :x="-size / 2"
          :y="FEET - size * (film.ground ?? ARMY_GROUND)"
          :once="ghost.fate === 'fallen' ? 'stay' : undefined"
        />
        <MapPicture v-else :picture="armyPicture(ghost.race)" :size="SIZE" :y="FEET" />
      </g>
    </g>
    <MapPuff v-if="ghost.fate === 'gone'" />
  </g>
</template>

<style scoped>
.army-ghost {
  pointer-events: none;
}

.fallen {
  animation: army-fallen 2.6s linear forwards;
}

.gone {
  transform-origin: 0 30px;
  animation: army-gone 0.5s ease-in forwards;
}

@keyframes army-fallen {
  0%,
  70% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

@keyframes army-gone {
  to {
    opacity: 0;
    transform: scale(0.5);
  }
}
</style>
