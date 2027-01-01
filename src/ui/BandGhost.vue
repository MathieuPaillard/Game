<script lang="ts">
import type { MonsterId } from '../game/config'

/** Une bande qui vient de quitter la partie, le temps de montrer comment (voir bandFates.ts). */
export interface GhostMark {
  key: string
  fate: 'fallen' | 'fled' | 'gone'
  x: number
  y: number
  group: MonsterId[]
  /** De quel côté elle regarde : l'ennemi qu'elle affrontait, ou, en fuite, l'autre côté. */
  leftward: boolean
}
</script>

<script setup lang="ts">
import { computed } from 'vue'
import MapPuff from './MapPuff.vue'
import MonsterFigure from './MonsterFigure.vue'
import { bandFigures, MONSTER_FILMS } from './monsterPictures'
import type { Lod } from './maps'

// Ses monstres tombent et s'effacent, détalent en se retournant vers leur salut, ou s'évanouissent dans la poussière.
const props = defineProps<{ ghost: GhostMark; lod: Lod }>()
const FEET = 24
const figures = computed(() => bandFigures(props.ghost.group))
const near = computed(() => props.lod === 'near')
const mirrored = computed(() => props.ghost.leftward && near.value && figures.value.some((f) => MONSTER_FILMS[f.id]))
</script>

<template>
  <g :transform="`translate(${ghost.x} ${ghost.y})`" class="band-ghost" aria-hidden="true">
    <g :class="ghost.fate" :style="{ '--away': `${ghost.leftward ? -230 : 230}px` }">
      <g class="walker" :class="{ running: ghost.fate === 'fled' }">
        <g :transform="mirrored ? 'scale(-1 1)' : undefined">
          <g :class="{ lean: ghost.fate === 'fled' }">
            <MonsterFigure
              v-for="(f, i) in figures"
              :key="i"
              :figure="f"
              :y="FEET"
              :near="near"
              :move="ghost.fate === 'fallen' ? 'death' : ghost.fate === 'fled' ? 'walk' : 'idle'"
              :hurry="ghost.fate === 'fled'"
              :rank="i"
            />
          </g>
        </g>
      </g>
    </g>
    <MapPuff v-if="ghost.fate === 'gone'" />
  </g>
</template>

<style scoped>
.band-ghost {
  pointer-events: none;
}

.fallen {
  animation: ghost-fallen 2.6s linear forwards;
}

.fled {
  animation: ghost-fled 2.4s ease-in forwards;
}

.gone {
  transform-origin: 0 24px;
  animation: ghost-gone 0.5s ease-in forwards;
}

@keyframes ghost-fallen {
  0%,
  70% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

@keyframes ghost-fled {
  0%,
  60% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(var(--away), 24px);
  }
}

@keyframes ghost-gone {
  to {
    opacity: 0;
    transform: scale(0.5);
  }
}
</style>
