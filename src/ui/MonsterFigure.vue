<script setup lang="ts">
import { computed, watch } from 'vue'
import MapFilm from './MapFilm.vue'
import MapPicture from './MapPicture'
import { MONSTER_FILMS, preloadFilms, type Figure, type Move } from './monsterPictures'

// Un monstre d'une bande : de près, le film de ce qu'il fait ; sinon, son image, qui bouge tout entière (un pas balancé,
// un élan, une chute). Un coup se joue une fois à chaque manche (`round`) ; une chute, une fois, et il reste à terre.
const props = defineProps<{
  figure: Figure
  y: number
  near: boolean
  move: Move
  back?: boolean
  hurry?: boolean
  rank: number
  round?: number
}>()
const films = computed(() => (props.near ? MONSTER_FILMS[props.figure.id] : undefined))
watch(films, (set) => set && preloadFilms(set), { immediate: true })
const film = computed(() => {
  const set = films.value
  if (!set) return undefined
  return (props.back && (props.move === 'walk' ? set.walkBack : props.move === 'idle' ? set.idleBack : undefined)) || set[props.move]
})
/** Le côté d'une case : plus grand que l'image, pour un geste qui en déborde. */
const size = computed(() => props.figure.size * (film.value?.scale ?? 1))
const once = computed(() => (props.move === 'attack' ? 'back' : props.move === 'death' ? 'stay' : undefined))
</script>

<template>
  <MapFilm
    v-if="film"
    :key="`${move}-${round ?? 0}`"
    :film="film"
    :size="size"
    :x="figure.x - size / 2"
    :y="y + figure.y - size * (film.ground ?? figure.picture.ground)"
    :pace="hurry ? 0.6 : 1"
    :offset="once ? 0 : 0.37 * rank"
    :delay="once ? 0.13 * rank : 0"
    :once="once"
    :still="move === 'attack' && !round"
  />
  <g v-else :key="`still-${move}-${round ?? 0}`" class="figure-still" :class="[move, { hurry }]">
    <MapPicture :picture="figure.picture" :size="figure.size" :x="figure.x" :y="y + figure.y" />
  </g>
</template>

<style scoped>
.figure-still {
  transform-box: fill-box;
  transform-origin: 50% 85%;
}

/* Sans film, l'image entière fait le geste. */
.figure-still.attack {
  animation: still-attack 0.5s ease-out;
}

.figure-still.victory {
  animation: still-victory 0.5s ease-in-out infinite;
}

.figure-still.death {
  animation: still-death 0.7s ease-in forwards;
}

@keyframes still-attack {
  30% {
    transform: translateX(-7px);
  }
  55% {
    transform: translateX(16px) rotate(6deg);
  }
}

@keyframes still-victory {
  50% {
    transform: translateY(-9px);
  }
}

@keyframes still-death {
  to {
    transform: rotate(-82deg);
  }
}
</style>
