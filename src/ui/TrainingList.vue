<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { COUNTER_BONUS, RANK_STEP, UNITS, type LineId, type UnitId } from '../game/config'
import {
  checkCost,
  feastedDuration,
  lineTraining,
  maxTrainingBatch,
  rankOpen,
  trainingDuration,
  unitPower,
  type GameState,
} from '../game/rules'
import CostList from './CostList.vue'
import CountPicker from './CountPicker.vue'
import UnitCard from './UnitCard.vue'
import { formatAmount } from './format'
import { evenShare, totalCost } from './training'
import { useSpeech } from './speech'

const say = useSpeech()

// Les troupes que la Caserne peut entraîner : celles des quatre familles, et celles qui sont propres à ta race (sa
// troupe de combat et ses soigneurs), une ligne et un curseur chacune. Le curseur général, au-dessus, les règle toutes
// à la fois. Un seul bouton, en bas du panneau, lance tout ce qui est réglé.
const props = defineProps<{ state: GameState; now: number }>()
const emit = defineEmits<{ train: [unit: UnitId, count: number] }>()

const batch = computed(() => maxTrainingBatch(props.state))

/** Ce que le joueur a réglé : combien de chaque troupe, et le rang choisi (sinon, le meilleur rang ouvert). */
const counts = reactive<Partial<Record<LineId, number>>>({})
const ranks = reactive<Partial<Record<LineId, number>>>({})

const lines = computed(() =>
  UNITS.filter((unit) => unit.rank === 1 && (!unit.race || unit.race === props.state.race)).map(({ line }) => {
    const all = UNITS.filter((unit) => unit.line === line)
    const open = all.filter((unit) => rankOpen(props.state, unit.rank) && props.state.levels.barracks >= unit.barracksLevel)
    const best = open[open.length - 1] ?? all[0]
    return {
      line,
      unit: open.find((unit) => unit.rank === ranks[line]) ?? best,
      best,
      training: lineTraining(props.state, line) !== undefined,
      locked: open.length === 0,
    }
  }),
)
/** Les troupes qu'on peut régler : ni fermées, ni déjà à l'entraînement. */
const ready = computed(() => lines.value.filter((line) => !line.locked && !line.training))

// Quand un nouveau rang s'ouvre, on le choisit ; quand un entraînement part, le curseur de sa troupe revient à zéro.
watch(
  () => lines.value.map((line) => line.best.rank).join(),
  () => {
    for (const { line } of lines.value) delete ranks[line]
  },
)
watch(
  () => lines.value.map((line) => line.training).join(),
  () => {
    for (const { line, training } of lines.value) if (training) counts[line] = 0
  },
)

/** Ce que le bouton va lancer. Une case vide, ou un nombre à virgule, compte pour zéro. */
const orders = computed(() =>
  ready.value.map(({ line, unit }) => ({ unit, count: counts[line] ?? 0 })).filter(({ count }) => Number.isInteger(count) && count > 0),
)

/** Le même nombre de chaque troupe, tant que les réserves paient. */
const share = (each: number) =>
  evenShare(
    ready.value.map((line) => line.unit),
    props.state.resources,
    each,
  )
const most = computed(() => Math.max(0, ...share(batch.value)))
/** Le curseur général montre le plus grand des nombres réglés : « jusqu'à tant de chaque ». */
const general = computed({
  get: () => Math.max(0, ...orders.value.map((order) => order.count)),
  set(each: number) {
    const shares = share(Math.min(batch.value, Number(each) || 0))
    ready.value.forEach(({ line }, i) => (counts[line] = shares[i]))
  },
})
/** Les raccourcis : 10, 25 et 50 quand on peut aller jusque-là, et le plus possible. */
const shortcuts = computed(() => [10, 25, 50].filter((n) => n < most.value))

const total = computed(() => orders.value.reduce((sum, order) => sum + order.count, 0))
const cost = computed(() => totalCost(orders.value))
/** Les troupes s'entraînent en même temps : tout est prêt quand le plus long entraînement finit. */
const duration = computed(() =>
  // (Pendant le Festin de guerre, l'entraînement va plus vite.)
  Math.max(
    0,
    ...orders.value.map(({ unit, count }) => feastedDuration(props.state, trainingDuration(props.state, unit, count), props.now)),
  ),
)
/** Ce que toutes ces troupes, entraînées, ajouteront à la puissance. */
const power = computed(() => orders.value.reduce((sum, { unit, count }) => sum + unitPower(unit) * count, 0))
const reason = computed(() => {
  if (orders.value.length === 0) return 'Règle combien de troupes entraîner'
  const over = orders.value.find((order) => order.count > batch.value)
  if (over) return `${over.unit.name} : ${batch.value} au maximum à la fois`
  const pay = checkCost(props.state.resources, cost.value)
  return pay.ok ? null : pay.reason
})

function train() {
  if (reason.value) return
  // Une copie : chaque ordre change la partie, et donc la liste.
  for (const { unit, count } of [...orders.value]) emit('train', unit.id, count)
}

const counterPercent = Math.round((COUNTER_BONUS - 1) * 100)
</script>

<template>
  <section class="training" aria-label="Entraîner des troupes">
    <div v-if="ready.length > 1" class="general">
      <div class="general-row">
        <p class="general-name">
          Toutes <span class="general-each">jusqu’à {{ formatAmount(general) }} de chaque</span>
        </p>
        <CountPicker id="train-all" v-model="general" class="general-count" :max="most" label="De chaque troupe à entraîner" />
      </div>
      <ul class="chips" aria-label="Combien de chaque">
        <li v-for="n in shortcuts" :key="n">
          <button type="button" class="chip" :aria-pressed="general === n" @click="general = n">{{ n }}</button>
        </li>
        <li v-if="most > 0">
          <button type="button" class="chip" :aria-pressed="general === most" @click="general = most">Max {{ most }}</button>
        </li>
      </ul>
    </div>

    <ul class="units" aria-label="Troupes">
      <UnitCard
        v-for="{ line, unit } in lines"
        :key="line"
        :line="line"
        :state="state"
        :now="now"
        :count="counts[line] ?? 0"
        :rank="unit.rank"
        @update:count="(count) => (counts[line] = count)"
        @update:rank="(rank) => (ranks[line] = rank)"
      />
    </ul>

    <details class="about">
      <summary>À savoir</summary>
      <p class="muted">
        Le curseur général met le même nombre de chaque troupe. Quand une ressource manque, la troupe qui en a besoin s’arrête et les autres
        continuent : l’ensemble reste toujours payable. Les troupes s’entraînent toutes en même temps (la durée affichée est celle de la
        plus longue), un rang à la fois, jusqu’à
        {{ batch }} troupes à la fois. Touche son nom pour voir ses rangs et ses forces : elle inflige {{ counterPercent }} % de dégâts en
        plus à la famille qu’elle domine. Tous les {{ RANK_STEP }} {{ say('niveaux de Caserne') }}, un nouveau rang s’ouvre, après sa grande
        recherche {{ say('à l’Académie') }} (qui demande aussi {{ say('la Forge') }} au même niveau) : deux fois plus fort.
      </p>
    </details>

    <!-- Le coût de tout ce qui est réglé et son bouton, collés en bas du panneau -->
    <div v-if="ready.length" class="action-bar">
      <div class="action-info">
        <CostList v-if="total > 0" :cost="cost" :reserves="state.resources" :duration="duration" :power="power" label="Coût total" />
        <p v-if="reason" class="reason">{{ say(reason) }}</p>
      </div>
      <button class="btn" type="button" :disabled="reason !== null" @click="train">
        Entraîner {{ total > 0 ? formatAmount(total) : '' }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.training {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

/* Le curseur général : dans un cadre doré, au-dessus de ceux qu'il commande. Son cadre déborde de sa marge, pour que
   sa réglette reste alignée sur les leurs. */
.general {
  margin: 0 -0.5rem;
  padding: 0.3rem calc(0.5rem - 1px);
  border: 1px solid var(--gilt);
  border-radius: var(--radius);
  background: var(--stone);
}

.general-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.general-name {
  flex: none;
  width: 7.2rem;
  font-weight: 700;
  line-height: 1.2;
}

.general-each {
  display: block;
  color: var(--faded);
  font-size: 0.75rem;
  font-weight: 400;
}

.general-count {
  flex: 1;
  min-width: 0;
  gap: 0.45rem;
}

/* Un téléphone couché a peu de hauteur : la réglette suffit, et les curseurs des troupes remontent. */
@media (max-height: 480px) {
  .general .chips {
    display: none;
  }
}

/* Le coût passe sur deux lignes à côté du bouton, plutôt que de le repousser dessous. */
.action-bar {
  flex-wrap: nowrap;
}

.action-info {
  flex: 1;
}

.action-bar .btn {
  flex: none;
}

.general .chip {
  min-width: 3rem;
  justify-content: center;
}

.units {
  list-style: none;
  margin: 0;
  padding: 0;
}

/* Les cases un peu plus étroites : la place va aux réglettes. */
.training :deep(.number) {
  width: 3.9rem;
}

.about summary {
  cursor: pointer;
  color: var(--faded);
  font-weight: 700;
}
</style>
