<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  MANA_MAX,
  MANA_PER_ROUND,
  MANA_REFILL_SECONDS,
  RESOURCES,
  RESOURCE_IDS,
  STAFF_ATTACK,
  UNITS,
  type LineId,
  type UnitId,
} from '../game/config'
import {
  checkTraining,
  getRace,
  getUnit,
  lineTraining,
  maxTrainingBatch,
  rankNumeral,
  rankOpen,
  trainingCost,
  trainingDuration,
  type GameState,
} from '../game/rules'
import CountPicker from './CountPicker.vue'
import ManaList from './ManaList.vue'
import { formatAmount, formatDuration } from './format'
import { castRhythm, restingMana, tired } from './mana'
import { statLines } from './stats'

// Une troupe de la Caserne, avec ses rangs : on choisit lequel entraîner, et combien (des raccourcis, une réglette).
// Son coût et le bouton « Entraîner » sont dans la barre d'action, collée en bas du panneau.
const props = defineProps<{ line: LineId; state: GameState; now: number }>()
const emit = defineEmits<{ train: [unit: UnitId, count: number] }>()

const ranks = computed(() => UNITS.filter((unit) => unit.line === props.line))
/** Un rang qu'on peut entraîner : ouvert par sa grande recherche, et à la portée de la Caserne. */
const trainable = (rank: number) => {
  const unit = ranks.value[rank - 1]
  return rankOpen(props.state, rank) && props.state.levels.barracks >= unit.barracksLevel
}
/** Le rang le plus haut qu'on peut entraîner. */
const best = computed(() => Math.max(1, ...ranks.value.filter((unit) => trainable(unit.rank)).map((unit) => unit.rank)))
/** Les rangs montrés : ceux qu'on peut entraîner, et le suivant, pour donner envie (rien de plus tant que le rang I attend la Caserne). */
const shown = computed(() => ranks.value.filter((unit) => unit.rank <= (trainable(1) ? best.value + 1 : 1)))

// Par défaut, le meilleur rang ; quand un nouveau rang s'ouvre, on le choisit.
const chosen = ref(best.value)
watch(best, (rank) => (chosen.value = rank))
const unit = computed(() => ranks.value[chosen.value - 1])

const count = ref(10)
// Tant que le champ est vide ou faux, on affiche le coût de zéro troupe.
const amount = computed(() => (Number.isInteger(count.value) && count.value > 0 ? count.value : 0))
const locked = computed(() => !trainable(unit.value.rank))

// L'entraînement en cours pour cette troupe, quel que soit son rang.
const training = computed(() => lineTraining(props.state, props.line) ?? null)
const progress = computed(() => {
  const t = training.value
  if (!t) return 0
  return Math.min(1, Math.max(0, (props.now - t.startedAt) / (t.endsAt - t.startedAt)))
})

const check = computed(() => checkTraining(props.state, unit.value.id, count.value))
const reason = computed(() => (check.value.ok ? null : check.value.reason))
const cost = computed(() => {
  const c = trainingCost(unit.value, amount.value)
  return RESOURCE_IDS.filter((id) => c[id]).map((id) => ({ id, amount: c[id] ?? 0 }))
})
const duration = computed(() => trainingDuration(props.state, unit.value, amount.value))
/** Les troupes de tous les rangs dans la cité. */
const atHome = computed(() => ranks.value.reduce((sum, rank) => sum + props.state.troops[rank.id], 0))

/** Le plus grand nombre qu'on peut entraîner d'un coup : la limite de la Caserne, et ce que les réserves paient. */
const most = computed(() => {
  const one = trainingCost(unit.value, 1)
  const affordable = RESOURCE_IDS.filter((id) => (one[id] ?? 0) > 0).map((id) => Math.floor(props.state.resources[id] / (one[id] ?? 1)))
  return Math.max(1, Math.min(maxTrainingBatch(props.state), ...affordable))
})
/** Les raccourcis : 10, 25 et 50 quand la Caserne le permet, et le plus possible. */
const shortcuts = computed(() => [10, 25, 50].filter((n) => n < most.value))

// Un lanceur de sorts : son sort, son rythme, et le mana de ceux de la cité qui ne l'ont pas tout retrouvé.
const staffPercent = Math.round(STAFF_ATTACK * 100)
const refill = formatDuration(MANA_REFILL_SECONDS * 1000)
const spell = computed(() => {
  const cost = unit.value.spellCost
  if (cost === undefined) return null
  return { cost, ...castRhythm(cost), healer: unit.value.heal !== undefined }
})
const homeMana = computed(() =>
  tired(restingMana(props.state.troops, props.state.garrisonMana, props.now)).filter((caster) =>
    ranks.value.some((rank) => rank.id === caster.key),
  ),
)
</script>

<template>
  <article class="plaque" :class="{ empty: locked, working: training }">
    <header class="unit-head">
      <h3 class="unit-name"><span aria-hidden="true">{{ unit.icon }}</span> {{ unit.name }}</h3>
      <ul v-if="shown.length > 1" class="chips ranks" aria-label="Rang">
        <li v-for="rank in shown" :key="rank.id">
          <button
            type="button"
            class="chip"
            :class="{ closed: !trainable(rank.rank) }"
            :aria-pressed="chosen === rank.rank"
            :title="rank.name"
            @click="chosen = rank.rank"
          >
            {{ rankNumeral(rank.rank) }}
            <span v-if="!trainable(rank.rank)" aria-hidden="true">🔒</span>
            <span v-else-if="state.troops[rank.id] > 0" class="chip-tag">{{ state.troops[rank.id] }}</span>
          </button>
        </li>
      </ul>
    </header>

    <!-- L'essentiel sur une ligne ; le reste se déplie -->
    <p class="summary">
      <template v-if="unit.heal">soigne <strong>{{ unit.heal }}</strong> par sort · </template>
      attaque <strong>{{ unit.attack }}</strong> · vie <strong>{{ unit.health }}</strong> · forts contre les
      <strong>{{ getUnit(unit.strongAgainst).name }}</strong> · mangent {{ unit.upkeepPerHour }}
      <span aria-hidden="true">🌾</span><span class="sr-only">de nourriture</span>/h
    </p>
    <p v-if="unit.race" class="race-unit">
      Troupe propre aux {{ getRace(unit.race).name }} · se bat comme les {{ getUnit(unit.family).name }}
    </p>
    <details class="more">
      <summary>Rang {{ rankNumeral(unit.rank) }} · ses caractéristiques</summary>
      <p class="muted">{{ unit.description }}</p>
      <p class="muted">
        {{ state.troops[unit.id] }} dans la cité<template v-if="atHome > state.troops[unit.id]">
          (tous rangs : {{ atHome }})</template
        ><template v-if="spell && !spell.healer">
          · son bâton frappe à {{ Math.round(unit.attack * STAFF_ATTACK * 10) / 10 }}</template
        ><template v-if="spell"> · son sort coûte {{ spell.cost }} de mana sur {{ MANA_MAX }}</template>
      </p>
      <ul class="stats combat" aria-label="Caractéristiques de combat">
        <li v-for="line in statLines(unit)" :key="line">{{ line }}</li>
      </ul>
      <p v-if="spell" class="spell">
        <span aria-hidden="true">✨</span>
        <template v-if="spell.healer">
          Il soigne en lançant son sort, quand ses troupes sont blessées. Frais, il soigne {{ spell.inARow }} manches de
          suite, puis une sur {{ spell.every }} :
        </template>
        <template v-else>
          Frais, il lance {{ spell.inARow }} sorts de suite, puis un toutes les {{ spell.every }} manches ; le reste du
          temps, il frappe de son bâton ({{ staffPercent }} % de son attaque) :
        </template>
        il récupère {{ MANA_PER_ROUND }} de mana par manche. Hors combat, il retrouve tout son mana en {{ refill }} :
        deux batailles d’affilée l’épuisent.
      </p>
    </details>
    <ManaList v-if="homeMana.length" :casters="homeMana" label="Mana de ceux de la cité" />

    <!-- Combien en entraîner : des raccourcis, la réglette et la case -->
    <template v-if="!training">
      <ul class="chips counts" aria-label="Combien en entraîner">
        <li v-for="n in shortcuts" :key="n">
          <button type="button" class="chip" :aria-pressed="count === n" @click="count = n">{{ n }}</button>
        </li>
        <li>
          <button type="button" class="chip" :aria-pressed="count === most" @click="count = most">Max {{ most }}</button>
        </li>
      </ul>
      <CountPicker
        :id="`train-${line}`"
        v-model="count"
        :min="1"
        :max="maxTrainingBatch(state)"
        :label="`${unit.name} à entraîner`"
      />
    </template>

    <!-- L'entraînement en cours, ou son coût et son bouton, collés en bas du panneau -->
    <div class="action-bar">
      <div v-if="training" class="works" role="status">
        <div class="progress"><span class="progress-fill" :style="{ width: `${progress * 100}%` }"></span></div>
        <p class="works-label">
          {{ training.count }} {{ getUnit(training.unit).name }} en entraînement · {{ formatDuration(training.endsAt - now) }}
        </p>
      </div>

      <template v-else>
        <div class="action-info">
          <ul class="cost" aria-label="Coût">
            <li v-for="item in cost" :key="item.id" :class="{ short: state.resources[item.id] < item.amount }">
              <span aria-hidden="true">{{ RESOURCES[item.id].icon }}</span>
              {{ formatAmount(item.amount) }}
              <span class="sr-only">{{ RESOURCES[item.id].name }}</span>
            </li>
            <li class="muted"><span aria-hidden="true">⏱</span> {{ formatDuration(duration) }}</li>
          </ul>
          <p v-if="reason" class="reason">{{ reason }}</p>
          <p v-else class="reason">après : {{ formatAmount(atHome + amount) }} ici</p>
        </div>
        <button class="btn" type="button" :disabled="!check.ok" @click="emit('train', unit.id, count)">
          Entraîner {{ amount > 0 ? formatAmount(amount) : '' }}
        </button>
      </template>
    </div>
  </article>
</template>

<style scoped>
.race-unit {
  color: var(--gilt);
  font-weight: 700;
}

.spell {
  font-size: 0.9rem;
  color: var(--mana);
}

.unit-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem 0.8rem;
}

.unit-name {
  font: 700 1.3rem/1.1 var(--font-display);
}

.summary strong {
  color: var(--parchment);
}

.more summary {
  cursor: pointer;
  color: var(--faded);
  font-weight: 700;
}

.more[open] {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.counts .chip {
  min-height: 2.4rem;
  min-width: 3rem;
  justify-content: center;
}

.stats {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
}

/* Les caractéristiques de combat, plus discrètes que l'attaque et la vie. */
.stats.combat {
  font-size: 0.88rem;
  color: var(--faded);
}

.ranks .chip {
  min-width: 2.6rem;
  justify-content: center;
  font-family: var(--font-display);
}

/* Un rang encore fermé : on peut le regarder, pas l'entraîner. */
.ranks .chip.closed {
  color: var(--faded);
  border-style: dashed;
}
</style>
