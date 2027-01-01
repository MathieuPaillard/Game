<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { MANA_MAX, MANA_PER_ROUND, MANA_REFILL_SECONDS, STAFF_ATTACK, UNITS, type LineId } from '../game/config'
import { unitPicture } from './unitPictures'
import { unitDescriptionOf } from '../game/peoples'
import { checkTraining, getRace, getUnit, lineTraining, maxTrainingBatch, rankNumeral, rankOpen, type GameState } from '../game/rules'
import CountPicker from './CountPicker.vue'
import ManaList from './ManaList.vue'
import { forgedText } from './forge'
import { formatAmount, formatClock, formatDuration } from './format'
import { castRhythm, restingMana, tired } from './mana'
import { statLines } from './stats'
import { affordable } from './training'
import { useRace, useSpeech } from './speech'

const say = useSpeech()
const race = useRace()

// Une troupe de la Caserne, sur une ligne : son nom, qui ouvre ses détails (ses rangs, ses caractéristiques), puis
// son curseur, le temps qu'il reste à son entraînement, ou ce qui manque pour l'entraîner.
const props = defineProps<{ line: LineId; state: GameState; now: number }>()
/** Combien en entraîner, et le rang choisi : la liste les garde, pour lancer toutes les troupes d'un seul bouton. */
const count = defineModel<number>('count', { required: true })
const rank = defineModel<number>('rank', { required: true })

const ranks = computed(() => UNITS.filter((unit) => unit.line === props.line))
/** Un rang qu'on peut entraîner : ouvert par sa grande recherche, et à la portée de la Caserne. */
const trainable = (rank: number) => rankOpen(props.state, rank) && props.state.levels.barracks >= ranks.value[rank - 1].barracksLevel
/** Le rang le plus haut qu'on peut entraîner. */
const best = computed(() => Math.max(1, ...ranks.value.filter((unit) => trainable(unit.rank)).map((unit) => unit.rank)))
/** Les rangs montrés : ceux qu'on peut entraîner, et le suivant, pour donner envie (rien de plus tant que le rang I attend la Caserne). */
const shown = computed(() => ranks.value.filter((unit) => unit.rank <= (trainable(1) ? best.value + 1 : 1)))

const open = ref(false)
// Le rang que montrent les détails : on peut regarder un rang encore fermé, sans changer celui qu'on entraîne.
const viewed = ref(rank.value)
watch([rank, open], () => (viewed.value = rank.value))
function choose(chosen: number) {
  if (trainable(chosen)) rank.value = chosen
  viewed.value = chosen
}
/** La troupe des détails, et celle qu'on entraîne. */
const unit = computed(() => ranks.value[viewed.value - 1])
const trained = computed(() => ranks.value[rank.value - 1])
/** Ce que les armes et les armures de la Forge lui donnent. */
const forged = computed(() => forgedText(props.state, unit.value.family))

// L'entraînement en cours pour cette troupe, quel que soit son rang.
const training = computed(() => lineTraining(props.state, props.line) ?? null)
const progress = computed(() => {
  const t = training.value
  if (!t) return 0
  return Math.min(1, Math.max(0, (props.now - t.startedAt) / (t.endsAt - t.startedAt)))
})

/** Pourquoi on ne peut pas en entraîner une seule : la Caserne trop petite, ou les réserves vides. */
const check = computed(() => checkTraining(props.state, trained.value.id, 1))
const max = computed(() => affordable(trained.value, props.state.resources, maxTrainingBatch(props.state)))
/** Les troupes de tous les rangs dans la cité. */
const atHome = computed(() => ranks.value.reduce((sum, rank) => sum + props.state.troops[rank.id], 0))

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
  <li class="troop" :class="{ open }">
    <div class="troop-row">
      <button type="button" class="who" :aria-expanded="open" :aria-controls="`unit-${line}`" @click="open = !open">
        <img class="who-icon" :src="unitPicture(trained.id, race())" alt="" />
        <span class="who-text">
          <span class="who-name">{{ say(trained.name) }}</span>
          <span class="who-count">
            {{ formatAmount(atHome) }} ici<template v-if="trained.rank > 1"> · {{ rankNumeral(trained.rank) }}</template>
            <span class="sr-only">, voir ses détails</span>
          </span>
        </span>
      </button>

      <div v-if="training" class="works busy">
        <div class="progress"><span class="progress-fill" :style="{ width: `${progress * 100}%` }"></span></div>
        <p class="works-label">+{{ formatAmount(training.count) }} · ⏱ {{ formatClock(training.endsAt - now) }}</p>
      </div>
      <p v-else-if="!check.ok" class="closed"><span aria-hidden="true">🔒</span> {{ say(check.reason) }}</p>
      <CountPicker v-else :id="`train-${line}`" v-model="count" class="count" :max="max" :label="`${say(trained.name)} à entraîner`" />
    </div>

    <div v-if="open" :id="`unit-${line}`" class="more">
      <ul v-if="shown.length > 1" class="chips ranks" aria-label="Rang">
        <li v-for="one in shown" :key="one.id">
          <button
            type="button"
            class="chip"
            :class="{ closed: !trainable(one.rank) }"
            :aria-pressed="viewed === one.rank"
            :title="say(one.name)"
            @click="choose(one.rank)"
          >
            {{ rankNumeral(one.rank) }}
            <span v-if="!trainable(one.rank)" aria-hidden="true">🔒</span>
            <span v-else-if="state.troops[one.id] > 0" class="chip-tag">{{ state.troops[one.id] }}</span>
          </button>
        </li>
      </ul>
      <p v-if="unit.id !== trained.id" class="muted">
        <strong>{{ say(unit.name) }}</strong> : {{ say('Caserne') }} niveau {{ unit.barracksLevel }}, après la grande recherche du rang
        {{ rankNumeral(unit.rank) }}.
      </p>
      <!-- Le rang regardé : son image, l'essentiel, puis ses caractéristiques -->
      <div class="viewed">
        <img class="portrait" :src="unitPicture(unit.id, race())" alt="" />
        <div>
          <p class="summary">
            <template v-if="unit.heal"
              >soigne <strong>{{ unit.heal }}</strong> par sort ·
            </template>
            attaque <strong>{{ unit.attack }}</strong> · vie <strong>{{ unit.health }}</strong> · forts contre les
            <strong>{{ getUnit(unit.strongAgainst).name.toLowerCase() }}</strong> · mangent {{ unit.upkeepPerHour }}
            <span aria-hidden="true">🌾</span><span class="sr-only">de nourriture</span>/h
          </p>
          <p v-if="unit.race" class="race-unit">
            Troupe propre aux {{ getRace(unit.race).name }} · se bat comme les {{ say(getUnit(unit.family).name) }}
          </p>
          <p class="muted">{{ unitDescriptionOf(race(), unit) }}</p>
        </div>
      </div>
      <p class="muted">
        {{ state.troops[unit.id] }} dans la cité<template v-if="atHome > state.troops[unit.id]"> (tous rangs : {{ atHome }})</template
        ><template v-if="spell && !spell.healer"> · son bâton frappe à {{ Math.round(unit.attack * STAFF_ATTACK * 10) / 10 }}</template
        ><template v-if="spell"> · son sort coûte {{ spell.cost }} de mana sur {{ MANA_MAX }}</template>
      </p>
      <ul class="stats combat" aria-label="Caractéristiques de combat">
        <li v-for="stat in statLines(unit)" :key="stat">{{ stat }}</li>
      </ul>
      <p v-if="forged"><span aria-hidden="true">⚒️</span> {{ say('Forge') }} : {{ forged }}</p>
      <p v-if="spell" class="spell">
        <span aria-hidden="true">✨</span>
        <template v-if="spell.healer">
          Il soigne en lançant son sort, quand ses troupes sont blessées. Frais, il soigne {{ spell.inARow }} manches de suite, puis une sur
          {{ spell.every }} :
        </template>
        <template v-else>
          Frais, il lance {{ spell.inARow }} sorts de suite, puis un toutes les {{ spell.every }} manches ; le reste du temps, il frappe de
          son bâton ({{ staffPercent }} % de son attaque) :
        </template>
        il récupère {{ MANA_PER_ROUND }} de mana par manche. Hors combat, il retrouve tout son mana en {{ refill }} : deux batailles
        d’affilée l’épuisent.
      </p>
      <ManaList v-if="homeMana.length" :casters="homeMana" label="Mana de ceux de la cité" />
    </div>
  </li>
</template>

<style scoped>
.troop {
  border-bottom: 1px solid var(--seam);
}

.troop:last-child {
  border-bottom: 0;
}

.troop-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 3rem;
}

/* Le nom de la troupe : toutes ont la même largeur, pour que les curseurs s'alignent les uns sous les autres. */
.who {
  flex: none;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  width: 7.2rem;
  min-height: var(--touch);
  padding: 0;
  border: 0;
  background: none;
  color: var(--parchment);
  font: 700 0.85rem/1.15 var(--font-body);
  text-align: left;
  cursor: pointer;
}

.who-icon {
  flex: none;
  width: 3.15rem;
  height: 4rem;
  margin: -0.4rem 0;
}

.viewed {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.viewed p {
  margin: 0 0 0.35rem;
}

.portrait {
  flex: none;
  width: 6.3rem;
  height: 8rem;
  margin-top: -1.2rem;
}

.who-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.who-count {
  color: var(--faded);
  font-size: 0.75rem;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}

.who-count::after {
  content: ' ▸';
}

.open .who-count::after {
  content: ' ▾';
}

.count,
.busy,
.closed {
  flex: 1;
  min-width: 0;
}

.count {
  gap: 0.45rem;
}

.closed {
  color: var(--faded);
  font-size: 0.85rem;
}

.more {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 0.2rem 0 0.7rem;
}

.race-unit {
  color: var(--gilt);
  font-weight: 700;
}

.spell {
  font-size: 0.9rem;
  color: var(--mana);
}

.summary strong {
  color: var(--parchment);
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
  min-width: var(--touch);
  justify-content: center;
  font-family: var(--font-display);
}

/* Un rang encore fermé : on peut le regarder, pas l'entraîner. */
.ranks .chip.closed {
  color: var(--faded);
  border-style: dashed;
}
</style>
