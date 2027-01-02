<script setup lang="ts">
// La fiche d'un groupe : les armées choisies ensemble, ce que fait chacune, et leurs ordres communs. Pour les envoyer
// quelque part, on touche la carte, comme pour une seule ; toucher une autre armée l'ajoute, une du groupe l'en retire.
import { computed } from 'vue'
import { armySize, getArmy, getHeroDef, soloDragon, type GameState, type Target } from '../game/rules'
import { plural } from '../game/words'
import { formatAmount } from './format'
import { armyName, type Refusal } from './group'
import { armyIcon, armyStatusText } from './world'
import { useSpeech } from './speech'

const say = useSpeech()

const props = defineProps<{
  state: GameState
  ids: number[]
  /** On prépare un plan commun : toucher la carte ajoute une étape à chaque armée. */
  planning: boolean
  /** Celles qui n'ont pas suivi le dernier ordre commun. */
  refusals: Refusal[]
}>()
const emit = defineEmits<{
  order: [target: Target]
  planning: [on: boolean]
  clear: []
  toggle: [army: number]
  show: [army: number]
}>()

const CITY: Target = { type: 'city' }

const armies = computed(() =>
  props.ids.flatMap((id) => {
    const army = getArmy(props.state, id)
    if (!army) return []
    return [
      {
        id,
        name: armyName(army),
        icon: soloDragon(army) ? '🐉' : army.hero === null ? '🚩' : getHeroDef(army.hero).icon,
        size: armySize(army.troops),
        status: armyStatusText(props.state, army),
        statusIcon: armyIcon(army),
        steps: army.plan.length,
        refusal: props.refusals.find((one) => one.army === id)?.reason ?? null,
        // Un retour à la cité ne la dégagerait pas : sa fiche seule le fait.
        held: army.status === 'fighting' || army.war !== null || army.post !== null || army.rally !== null,
        returning: army.order?.type === 'city',
      },
    ]
  }),
)
const total = computed(() => armies.value.reduce((sum, army) => sum + army.size, 0))
const planned = computed(() => armies.value.some((army) => army.steps > 0))
/** Les autres armées dehors, à ajouter d'ici même quand la carte ne les montre pas. */
const others = computed(() =>
  props.state.armies
    .filter((army) => !props.ids.includes(army.id))
    .map((army) => ({ id: army.id, name: armyName(army), size: armySize(army.troops) })),
)
const canReturn = computed(() => armies.value.some((army) => !army.held && !army.returning))
</script>

<template>
  <article class="plaque" aria-labelledby="group-title">
    <header class="plaque-head">
      <span class="plaque-icon" aria-hidden="true">🚩</span>
      <div>
        <h2 id="group-title" class="plaque-name">{{ plural(armies.length, 'armée') }}</h2>
        <p class="plaque-level">{{ formatAmount(total) }} troupes en tout</p>
      </div>
    </header>

    <ul class="members">
      <li v-for="army in armies" :key="army.id" class="member">
        <button class="show" type="button" :aria-label="`${army.name} : ouvrir sa fiche`" @click="emit('show', army.id)">
          <span class="hero" aria-hidden="true">{{ army.icon }}</span>
          <span class="text">
            <strong>{{ army.name }}</strong><template v-if="army.size > 0"> · {{ formatAmount(army.size) }}</template>
            <span class="status">
              <span aria-hidden="true">{{ army.statusIcon }}</span> {{ army.status }}
              <template v-if="army.steps"> (+ {{ plural(army.steps, 'étape') }})</template>
            </span>
            <span v-if="army.refusal" class="refusal">N’a pas suivi : {{ say(army.refusal) }}.</span>
          </span>
        </button>
        <button class="remove" type="button" :aria-label="`Retirer du groupe : ${army.name}`" @click="emit('toggle', army.id)">✕</button>
      </li>
    </ul>
    <ul v-if="others.length" class="chips">
      <li v-for="army in others" :key="army.id">
        <button class="chip" type="button" :aria-label="`Ajouter au groupe : ${army.name}`" @click="emit('toggle', army.id)">
          <span aria-hidden="true">＋</span> {{ army.name }}<template v-if="army.size > 0"> · {{ formatAmount(army.size) }}</template>
        </button>
      </li>
    </ul>

    <p v-if="planning" class="hint" role="status">
      Touche tes cibles dans l’ordre : chaque toucher ajoute une étape au plan de toutes ces armées.
    </p>
    <p v-else class="hint">Touche la carte : elles y vont toutes. Un camp ou une bande : elles l’attaquent ensemble.</p>
    <p class="muted">
      Toucher une armée sur la carte l’ajoute au groupe, ou l’en retire. Chacune marche à son allure : la plus proche arrive la première. Un
      gisement ne reçoit qu’une armée. Celles qui se battent, qui marchent sur un autre joueur ou qui tiennent garnison ne suivent pas.
    </p>

    <div class="buttons">
      <button class="btn" type="button" :aria-pressed="planning" @click="emit('planning', !planning)">
        {{ planning ? 'Plan terminé' : 'Préparer un plan commun' }}
      </button>
      <button v-if="planning" class="btn-quiet" type="button" @click="emit('order', CITY)">Finir par le retour à la cité</button>
      <button v-if="planned" class="btn-quiet" type="button" @click="emit('clear')">Effacer leurs plans</button>
    </div>

    <div v-if="!planning" class="action-bar">
      <button class="btn" type="button" :disabled="!canReturn" @click="emit('order', CITY)">Rentrer à la cité</button>
    </div>
  </article>
</template>

<style scoped>
.members {
  list-style: none;
  margin: 0;
  padding: 0;
}

.member {
  display: flex;
  align-items: center;
  border-bottom: 1px solid var(--seam);
}

.show {
  flex: 1;
  min-width: 0;
  min-height: var(--touch);
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.4rem 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.hero {
  flex: none;
  font-size: 1.4rem;
}

.text {
  min-width: 0;
}

.status,
.refusal {
  display: block;
  font-size: 0.85rem;
  color: var(--faded);
}

.refusal {
  color: var(--ember);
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
