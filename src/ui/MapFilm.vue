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
    /** Joué une seule fois : il revient à sa première case (un coup), ou reste sur la dernière (une chute). */
    once?: 'back' | 'stay'
    /** Ce qu'il attend avant de commencer, en secondes. */
    delay?: number
    /** Arrêté sur sa première case. */
    still?: boolean
    /** Arrêté sur cette case-là (un montage, qui avance avec le jeu). */
    frame?: number
  }>(),
  { pace: 1, offset: 0, delay: 0, once: undefined, frame: undefined },
)
</script>

<template>
  <svg :x="x" :y="y" :width="size" :height="size" viewBox="0 0 100 100">
    <image
      :key="film.href"
      :x="-100 * (frame ?? 0)"
      :class="still || frame !== undefined ? undefined : once ? `film-${once}` : 'film'"
      :href="film.href"
      :width="film.frames * 100"
      height="100"
      preserveAspectRatio="none"
      :style="{
        animationDuration: `${film.seconds * pace}s`,
        animationTimingFunction: `steps(${once === 'stay' ? film.frames - 1 : film.frames})`,
        animationDelay: `${delay - offset * film.seconds}s`,
        '--last': `${(100 / film.frames) * (1 - film.frames)}%`,
      }"
    />
  </svg>
</template>
