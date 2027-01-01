<script setup lang="ts">
import { computed } from 'vue'
import MapPicture from './MapPicture'
import { MONSTER_FILMS, type Figure } from './monsterPictures'

// Un monstre d'une bande : son image, ou de près, son film (la marche, ou le souffle sur place). Le film est une
// image large, dont on ne voit qu'une case à la fois : une règle de style la fait glisser d'une case, sans que Vue
// redessine rien. Quand les animations sont réglées sur « Économes » ou « Aucune », il reste sur sa première case.
const props = defineProps<{ figure: Figure; y: number; animated: boolean; walking: boolean; back: boolean; hurry: boolean; rank: number }>()
const film = computed(() => {
  if (!props.animated) return undefined
  const move = props.walking ? 'walk' : 'idle'
  return MONSTER_FILMS[props.figure.id]?.[props.back ? (`${move}Back` as const) : move]
})
</script>

<template>
  <svg
    v-if="film"
    :x="figure.x - figure.size / 2"
    :y="y + figure.y - figure.size * figure.picture.ground"
    :width="figure.size"
    :height="figure.size"
    viewBox="0 0 100 100"
  >
    <image
      :key="film.href"
      class="film"
      :href="film.href"
      :width="film.frames * 100"
      height="100"
      preserveAspectRatio="none"
      :style="{
        animationDuration: `${film.seconds * (hurry ? 0.7 : 1)}s`,
        animationTimingFunction: `steps(${film.frames})`,
        animationDelay: `${-0.37 * film.seconds * rank}s`,
      }"
    />
  </svg>
  <MapPicture v-else :picture="figure.picture" :size="figure.size" :x="figure.x" :y="y + figure.y" />
</template>
