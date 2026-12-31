<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import type { Moment } from './moments'

// Les moments forts, un à la fois, au milieu de la carte : une bannière qui s'ouvre, brille, puis s'efface
// (pistes D7 et D8). Elle ne prend aucun toucher : on continue de jouer dessous.
// Le parent ajoute des moments à la file (`queue`) ; la bannière les montre dans l'ordre, puis les retire.
const props = defineProps<{ queue: Moment[] }>()
const emit = defineEmits<{ shown: [key: string] }>()

/** Combien de temps reste une bannière (l'animation de style.css dure autant). */
const SHOW_MS = 2600

const current = ref<Moment | null>(null)
let timer: number | undefined

function next() {
  if (current.value || props.queue.length === 0) return
  current.value = props.queue[0]
  timer = window.setTimeout(() => {
    const done = current.value
    current.value = null
    if (done) emit('shown', done.key)
  }, SHOW_MS)
}

watch(() => props.queue.length, next, { immediate: true })
watch(current, (moment) => {
  if (!moment) next()
})
onBeforeUnmount(() => window.clearTimeout(timer))
</script>

<template>
  <div class="moment-layer" aria-live="polite">
    <div v-if="current" :key="current.key" class="moment" :class="current.tone" role="status">
      <span class="moment-icon" aria-hidden="true">{{ current.icon }}</span>
      <p class="moment-title">{{ current.title }}</p>
      <p class="moment-subtitle">{{ current.subtitle }}</p>
      <span class="moment-shine" aria-hidden="true"></span>
    </div>
  </div>
</template>

<style scoped>
.moment-layer {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  pointer-events: none;
  z-index: 6;
}

.moment {
  position: relative;
  overflow: hidden;
  display: grid;
  justify-items: center;
  gap: 0.1rem;
  min-width: min(20rem, 80vw);
  max-width: 90vw;
  padding: 0.9rem 2.4rem 1rem;
  text-align: center;
  color: var(--parchment);
  background: linear-gradient(180deg, rgb(35 42 61 / 0.96), rgb(20 24 36 / 0.96));
  border: 2px solid var(--gilt);
  border-radius: 0.4rem;
  box-shadow:
    0 0 0 4px rgb(0 0 0 / 0.35),
    0 0 2.5rem rgb(224 172 69 / 0.45);
  /* Une bannière qui s'ouvre comme un parchemin, reste, puis s'efface : même durée que SHOW_MS. */
  animation: moment-life 2.6s ease-out both;
}

.moment.red {
  border-color: var(--ember);
  box-shadow:
    0 0 0 4px rgb(0 0 0 / 0.35),
    0 0 2.5rem rgb(240 139 112 / 0.4);
}

.moment.story {
  border-color: #8fa6d8;
  background: linear-gradient(180deg, rgb(28 34 60 / 0.97), rgb(14 17 32 / 0.97));
  box-shadow:
    0 0 0 4px rgb(0 0 0 / 0.35),
    0 0 2.5rem rgb(143 166 216 / 0.4);
}

.moment-icon {
  font-size: 2.2rem;
  line-height: 1;
  animation: moment-pop 0.6s 0.15s ease-out both;
}

.moment-title {
  font: 700 clamp(1.8rem, 5vw, 2.6rem) / 1.05 var(--font-display);
  color: var(--gilt);
  text-shadow: 0 2px 0 rgb(0 0 0 / 0.5);
}

.red .moment-title {
  color: var(--ember);
}

.story .moment-title {
  color: #c9d6f5;
}

.moment-subtitle {
  font-size: 0.95rem;
  color: var(--faded);
}

/* Un éclat qui traverse la bannière une fois, comme la lumière sur une dorure. */
.moment-shine {
  position: absolute;
  inset: 0;
  background: linear-gradient(105deg, transparent 35%, rgb(255 240 200 / 0.35) 50%, transparent 65%);
  transform: translateX(-120%);
  animation: moment-shine 1.1s 0.35s ease-in-out both;
}

.red .moment-shine {
  display: none;
}

@keyframes moment-life {
  0% {
    opacity: 0;
    transform: scaleX(0.2) scaleY(0.6);
  }
  12% {
    opacity: 1;
    transform: scaleX(1.04) scaleY(1);
  }
  18%,
  82% {
    opacity: 1;
    transform: none;
  }
  100% {
    opacity: 0;
    transform: translateY(-0.6rem);
  }
}

@keyframes moment-pop {
  0% {
    transform: scale(0.3);
  }
  70% {
    transform: scale(1.25);
  }
  100% {
    transform: scale(1);
  }
}

@keyframes moment-shine {
  to {
    transform: translateX(120%);
  }
}

/*
 * Sans animation : la bannière se montre, immobile, le même temps. Tout le sélecteur tient dans :global() : ce qui le
 * suivrait serait oublié, et la règle vaudrait pour la page entière (elle cachait tout le jeu).
 */
:global(html[data-motion='none'] .moment),
:global(html[data-motion='none'] .moment-icon) {
  animation: none;
}

:global(html[data-motion='none'] .moment-shine) {
  display: none;
}
</style>
