<script setup lang="ts">
// La petite fenêtre qui s'ouvre quand on a tiré une armée hors de la cité (WorldMap, `sortie`) : le héros à sa tête, ses
// troupes, et elle part. Contrairement aux fiches, elle se pose sur la carte sans la rétrécir : on voit toujours où l'on
// va. Ses troupes sont déjà choisies (newArmy.ts) : le plus souvent, un héros et « Partir » suffisent.
import { computed, onMounted, ref } from 'vue'
import type { Army, HeroId } from '../game/config'
import {
  bandsNearPath,
  checkMarch,
  marchDuration,
  targetPosition,
  checkPacked,
  type GameState,
  type Target,
  type Supplies,
} from '../game/rules'
import { agree } from '../game/words'
import NewArmyPicks from './NewArmyPicks.vue'
import { formatAmount, formatDuration } from './format'
import { useNewArmy } from './newArmy'
import { bandName, orderText } from './world'
import { useSpeech } from './speech'

const say = useSpeech()

const props = defineProps<{ state: GameState; now: number; target: Target }>()
const emit = defineEmits<{
  march: [troops: Army, hero: HeroId | null, dragon: boolean, supplies: Supplies]
  /** Voir la fiche de la cible : ses monstres, son butin. */
  details: []
  close: []
}>()

const newArmy = useNewArmy(props, props.target.type === 'node')
// Vers un simple endroit, rien ne dit qu'on se battra : le dragon reste défendre la cité, sauf si on l'emmène.
if (props.target.type === 'point') newArmy.withDragon = false

const place = computed(() => targetPosition(props.state, props.target, props.now))
const march = computed(() => (place.value ? marchDuration(props.state, props.state.city, place.value, newArmy.hero) : 0))
const dangers = computed(() => (place.value ? bandsNearPath(props.state, props.state.city, place.value, props.target).map(bandName) : []))
const check = computed(() => {
  const troops = { ...newArmy.selection }
  const march = checkMarch(props.state, props.target, troops, newArmy.hero, newArmy.takeDragon)
  return checkPacked(march, props.state, troops, newArmy.supplies)
})

function send() {
  if (check.value.ok) emit('march', { ...newArmy.selection }, newArmy.hero, newArmy.takeDragon, newArmy.supplies)
}

// Au clavier, et pour un lecteur d'écran, on arrive dans la fenêtre dès qu'elle s'ouvre.
const root = ref<HTMLElement | null>(null)
onMounted(() => root.value?.focus({ preventScroll: true }))
</script>

<template>
  <section ref="root" class="sortie" role="dialog" aria-labelledby="sortie-title" tabindex="-1">
    <header class="sortie-head">
      <div class="sortie-goal">
        <h2 id="sortie-title" class="sortie-title">Sortir une armée</h2>
        <p class="muted">{{ orderText(state, target) }} · {{ formatDuration(march) }} de marche</p>
      </div>
      <button class="sortie-close" type="button" aria-label="Renoncer à sortir une armée" @click="emit('close')">✕</button>
    </header>

    <form id="sortie-form" class="sortie-body" @submit.prevent="send">
      <NewArmyPicks :state="state" :army="newArmy" form-id="sortie" :march="march" compact />
      <p v-if="dangers.length" class="warning">Des monstres rôdent près du chemin : {{ dangers.join(', ') }}.</p>
      <button v-if="target.type !== 'point'" class="btn btn-quiet btn-small" type="button" @click="emit('details')">Voir la cible</button>
    </form>

    <footer class="sortie-foot">
      <p class="reason">{{ check.ok ? `${formatAmount(newArmy.sentCount)} ${agree(newArmy.sentCount, 'troupe')}` : say(check.reason) }}</p>
      <button class="btn" type="submit" form="sortie-form" :disabled="!check.ok">Partir</button>
    </footer>
  </section>
</template>

<style scoped>
.sortie {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--stone);
  border: 1px solid var(--gilt);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}

.sortie:focus {
  outline: none;
}

.sortie-head,
.sortie-foot {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  padding: 0.4rem 0.8rem;
  background: var(--stone-raised);
}

.sortie-head {
  padding-right: 0.3rem;
  border-bottom: 1px solid var(--seam);
}

.sortie-foot {
  border-top: 1px solid var(--seam);
}

.sortie-foot .btn {
  flex: none;
}

.sortie-goal {
  min-width: 0;
}

.sortie-title {
  font: 700 1.2rem/1.15 var(--font-display);
}

.sortie-close {
  flex: none;
  width: var(--touch);
  height: var(--touch);
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--parchment);
  font: 700 1.1rem/1 var(--font-body);
  cursor: pointer;
}

.sortie-close:hover {
  background: var(--seam);
}

.sortie-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  /* Les textes cachés aux yeux restent dans la fenêtre (voir SidePanel). */
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  padding: 0.7rem 0.8rem;
}

.warning {
  font-size: 0.9rem;
  color: var(--ember);
}
</style>
