<script setup lang="ts">
import { computed } from 'vue'
import MapFilm from './MapFilm.vue'
import MapPicture from './MapPicture'
import type { DragonNature } from '../game/config'
import { dragonFilm, dragonPicture, type DragonMove } from './dragonPictures'

// Le dragon, posé à l'origine de son groupe : son film quand on le voit de près, sinon son image.
const props = withDefaults(
  defineProps<{
    nature: DragonNature
    level: number
    move: DragonMove
    /** Le côté de son image. */
    size: number
    /** Tourné vers la gauche. */
    mirrored?: boolean
    near?: boolean
    /** La manche de la bataille : il y rejoue son coup. */
    round?: number
    /** Endormi : couché, sans bouger. */
    asleep?: boolean
  }>(),
  { near: true, round: 0 },
)

const film = computed(() => dragonFilm(props.nature, props.level, props.asleep ? 'fallen' : props.move))
const once = computed(() => (props.move === 'bite' || props.move === 'breath' ? 'back' : props.move === 'fallen' ? 'stay' : undefined))
</script>

<template>
  <g :transform="mirrored ? 'scale(-1 1)' : undefined" pointer-events="none">
    <MapFilm
      v-if="near || asleep || move === 'fallen'"
      :key="`${film.href}-${once ? round : 0}`"
      :film="film"
      :size="size"
      :x="-size / 2"
      :y="-size * (film.ground ?? 0.7)"
      :once="asleep ? undefined : once"
      :frame="asleep ? film.frames - 1 : undefined"
    />
    <MapPicture v-else :picture="dragonPicture(nature, level)" :size="size" :y="0" />
  </g>
</template>
