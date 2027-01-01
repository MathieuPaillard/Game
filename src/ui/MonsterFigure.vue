<script setup lang="ts">
import { computed } from 'vue'
import MapFilm from './MapFilm.vue'
import MapPicture from './MapPicture'
import { MONSTER_FILMS, type Figure } from './monsterPictures'

// Un monstre d'une bande : son image, ou de près, son film (la marche, ou le souffle sur place).
const props = defineProps<{ figure: Figure; y: number; animated: boolean; walking: boolean; back: boolean; hurry: boolean; rank: number }>()
const film = computed(() => {
  if (!props.animated) return undefined
  const move = props.walking ? 'walk' : 'idle'
  return MONSTER_FILMS[props.figure.id]?.[props.back ? (`${move}Back` as const) : move]
})
</script>

<template>
  <MapFilm
    v-if="film"
    :film="film"
    :size="figure.size"
    :x="figure.x - figure.size / 2"
    :y="y + figure.y - figure.size * figure.picture.ground"
    :pace="hurry ? 0.7 : 1"
    :offset="0.37 * rank"
  />
  <MapPicture v-else :picture="figure.picture" :size="figure.size" :x="figure.x" :y="y + figure.y" />
</template>
