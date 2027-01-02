<script setup lang="ts">
// Le plan de marche d'une armée : son ordre en cours, puis ses étapes suivantes, que l'on ajoute en touchant la carte
// (`planning`, tenu par GameScreen) et que l'on retire d'ici.
import { computed } from 'vue'
import { PLAN_MAX_STEPS } from '../game/config'
import { soloDragon, targetPosition, type FieldArmy, type GameState, type Target } from '../game/rules'
import { plural } from '../game/words'
import { orderText } from './world'

const props = defineProps<{ state: GameState; army: FieldArmy; planning: boolean }>()
const emit = defineEmits<{ planning: [on: boolean]; plan: [steps: Target[]] }>()

const steps = computed(() =>
  props.army.plan.map((step, i) => ({
    text: orderText(props.state, step),
    number: i + (props.army.order ? 2 : 1),
    gone: targetPosition(props.state, step) === null,
  })),
)
const full = computed(() => props.army.plan.length >= PLAN_MAX_STEPS)
/** Le retour à la cité termine le plan. */
const returns = computed(() => props.army.plan.at(-1)?.type === 'city')

function remove(index: number) {
  emit(
    'plan',
    props.army.plan.filter((_, i) => i !== index),
  )
}
</script>

<template>
  <section class="march-plan" aria-labelledby="plan-title">
    <h3 id="plan-title" class="sub-title">Plan de marche</h3>
    <ol v-if="steps.length" class="steps">
      <li v-if="army.order" class="step">
        <span class="number" aria-hidden="true">1</span>
        <span class="text">{{ orderText(state, army.order) }} <span class="muted">(en cours)</span></span>
      </li>
      <li v-for="(step, i) in steps" :key="`${step.number}-${step.text}`" class="step">
        <span class="number" aria-hidden="true">{{ step.number }}</span>
        <span class="text" :class="{ muted: step.gone }">{{ step.text }}<template v-if="step.gone"> : sera sautée</template></span>
        <button class="remove" type="button" :aria-label="`Retirer l’étape ${step.number} : ${step.text}`" @click="remove(i)">✕</button>
      </li>
    </ol>
    <p v-if="planning" class="hint" role="status">
      <template v-if="full">Le plan est plein : {{ plural(PLAN_MAX_STEPS, 'étape') }} au plus.</template>
      <template v-else-if="returns">Le retour à la cité termine le plan. Retire-le pour ajouter d’autres étapes.</template>
      <template v-else>Touche sur la carte, dans l’ordre, les bandes, les camps, les gisements ou les endroits où aller.</template>
    </p>
    <p v-else-if="!steps.length" class="muted">
      Donne plusieurs ordres à la suite : {{ soloDragon(army) ? 'ton dragon' : 'ton armée' }} passe au suivant après une victoire, une
      récolte ou une arrivée.
    </p>
    <p v-if="steps.length" class="muted">
      Une cible disparue est sautée. Un nouvel ordre, une retraite, une déroute ou un combat sans vainqueur effacent le plan.
    </p>
    <div class="buttons">
      <button class="btn" type="button" :aria-pressed="planning" @click="emit('planning', !planning)">
        {{ planning ? 'Plan terminé' : steps.length ? 'Ajouter des étapes' : 'Préparer un plan' }}
      </button>
      <button v-if="planning && !returns && !full" class="btn-quiet" type="button" @click="emit('plan', [...army.plan, { type: 'city' }])">
        Finir par le retour à la cité
      </button>
      <button v-if="steps.length" class="btn-quiet" type="button" @click="emit('plan', [])">Tout effacer</button>
    </div>
  </section>
</template>

<style scoped>
.march-plan {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.75rem 0;
  border-block: 1px solid var(--seam);
}

.sub-title {
  font: 700 1rem/1.2 var(--font-body);
}

.steps {
  list-style: none;
  margin: 0;
  padding: 0;
}

.step {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: var(--touch);
}

.step .text {
  flex: 1;
  min-width: 0;
}

.number {
  flex: none;
  display: grid;
  place-items: center;
  width: 1.6rem;
  height: 1.6rem;
  border: 2px solid var(--gilt);
  border-radius: 50%;
  color: var(--gilt);
  font: 700 0.85rem/1 var(--font-body);
}

.remove {
  flex: none;
  width: var(--touch);
  height: var(--touch);
  border: 0;
  background: none;
  color: var(--faded);
  font-size: 1rem;
  cursor: pointer;
}

.remove:hover {
  color: var(--ember);
}

.hint {
  color: var(--gilt);
}

.buttons {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 1rem;
}
</style>
