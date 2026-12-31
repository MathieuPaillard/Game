<script setup lang="ts">
import type { Film } from './MapPicture'

// Un film de la grande carte. C'est une image large, dont on ne voit qu'une case à la fois : une règle de style la fait
// glisser d'une case, sans que Vue redessine rien. Quand les animations sont réglées sur « Économes » ou « Aucune », il
// reste sur sa première case.
withDefaults(
  defineProps<{
    film: Film
    /** Le côté d'une case, en unités de la carte. */
    size: number
    /** Le coin en haut à gauche de la case. */
    x: number
    y: number
    /** La durée d'un tour, en part de sa durée ordinaire. */
    pace?: number
    /** Son décalage, en part d'un tour : deux voisins ne bougent pas ensemble. */
    offset?: number
  }>(),
  { pace: 1, offset: 0 },
)
</script>

<template>
  <svg :x="x" :y="y" :width="size" :height="size" viewBox="0 0 100 100">
    <image
      :key="film.href"
      class="film"
      :href="film.href"
      :width="film.frames * 100"
      height="100"
      preserveAspectRatio="none"
      :style="{
        animationDuration: `${film.seconds * pace}s`,
        animationTimingFunction: `steps(${film.frames})`,
        animationDelay: `${-offset * film.seconds}s`,
      }"
    />
  </svg>
</template>
