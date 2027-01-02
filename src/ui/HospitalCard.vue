<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { HEAL_COST_SHARE, HEAL_RESERVES, UNIT_IDS, type Army } from '../game/config'
import {
  armySize,
  bedsTaken,
  careEndsAt,
  carePause,
  careReserve,
  checkAutoHealing,
  checkHealing,
  emptyArmy,
  freeBeds,
  getUnit,
  healingCost,
  healingDuration,
  hospitalBeds,
  inBeds,
  nextToHeal,
  workInProgress,
  type GameState,
} from '../game/rules'
import { plural } from '../game/words'
import CountPicker from './CountPicker.vue'
import { formatAmount, formatArmy, formatDuration } from './format'
import CostList from './CostList.vue'
import { useSpeech } from './speech'

const say = useSpeech()

// L'hôpital, sous sa fiche : ses lits, les soins automatiques et leur réserve, les blessés qui attendent, et leurs soins.
const props = defineProps<{ state: GameState; now: number }>()
const emit = defineEmits<{ heal: [troops: Army]; autoHeal: [on: boolean, reserve: number] }>()

const beds = computed(() => hospitalBeds(props.state))
const occupied = computed(() => bedsTaken(props.state))
const free = computed(() => freeBeds(props.state))
const woundedIds = computed(() => UNIT_IDS.filter((id) => props.state.wounded[id] > 0))
const waiting = computed(() => armySize(props.state.wounded))
const costPercent = Math.round(HEAL_COST_SHARE * 100)

// Les soins automatiques : l'interrupteur, ce qu'ils gardent de côté, et pourquoi ils attendent.
const auto = computed(() => props.state.autoHealing)
const canSet = computed(() => checkAutoHealing(props.state).ok)
const reserves = computed(() =>
  HEAL_RESERVES.map((share) => ({
    share,
    name: share === 0 ? 'Rien' : `${share * 100} %`,
    amount: careReserve(props.state, share),
  })),
)
const kept = computed(() => careReserve(props.state))
const pause = computed(() => {
  const found = carePause(props.state)
  return found && { reason: found.reason, left: found.resumesAt === null ? null : Math.max(0, found.resumesAt - props.now) }
})

// Les blessés à soigner : par défaut, autant qu'il y a de lits libres. Le choix n'y revient que si les blessés ou les lits changent.
const chosen = reactive<Army>(emptyArmy())
watch(
  () => [free.value, ...UNIT_IDS.map((id) => props.state.wounded[id])].join(','),
  () => void Object.assign(chosen, nextToHeal(props.state)),
  { immediate: true },
)
const selection = computed<Army>(() => {
  const army = emptyArmy()
  for (const id of UNIT_IDS) army[id] = Math.min(chosen[id], props.state.wounded[id])
  return army
})
const count = computed(() => armySize(selection.value))
const check = computed(() => checkHealing(props.state, selection.value))
const cost = computed(() => healingCost(selection.value))
const duration = computed(() => healingDuration(props.state, selection.value))

// Ceux qui ne sont pas encore là : avec les armées dehors, ou ramenés d'une armée entièrement vaincue.
const withArmies = computed(() => props.state.armies.reduce((sum, army) => sum + armySize(army.wounded), 0))
const carried = computed(() =>
  props.state.stretchers.map((group) => ({ count: armySize(group.troops), left: Math.max(0, group.arriveAt - props.now) })),
)

// Ceux des lits, et le temps avant que tout le monde soit guéri (avec les soins automatiques, ceux qui attendent aussi).
const healing = computed(() => {
  const care = workInProgress(props.state, { kind: 'healing' }, props.now)
  if (!care) return null
  const span = Math.max(1, care.endsAt - care.startedAt)
  return {
    troops: say(formatArmy(inBeds(props.state))),
    progress: Math.min(1, Math.max(0, (props.now - care.startedAt) / span)),
  }
})
const left = computed(() => {
  const endsAt = careEndsAt(props.state)
  return endsAt === null ? null : Math.max(0, endsAt - props.now)
})

function heal() {
  if (check.value.ok) emit('heal', { ...selection.value })
}
</script>

<template>
  <section class="plaque" aria-labelledby="hospital-title">
    <h3 id="hospital-title" class="plaque-name">Blessés et soins</h3>
    <p class="muted">
      Personne ne meurt au combat : les troupes tombées sont blessées. Elles suivent leur armée, et attendent ici un lit une fois rentrées.
      Chaque lit soigne un blessé à la fois : plus il y a de lits, plus tout le monde guérit vite. Soigner une troupe coûte
      {{ costPercent }} % de son entraînement, payés quand elle entre dans un lit.
    </p>

    <div class="beds">
      <p>
        <span aria-hidden="true">🛏️</span> Lits occupés : <strong>{{ formatAmount(occupied) }} / {{ formatAmount(beds) }}</strong>
        <span class="muted"> · {{ formatAmount(free) }} {{ free > 1 ? 'libres' : 'libre' }}</span>
      </p>
      <div class="progress" aria-hidden="true">
        <span class="progress-fill" :style="{ width: `${beds ? Math.min(1, occupied / beds) * 100 : 0}%` }"></span>
      </div>
    </div>
    <p v-if="withArmies > 0" class="hint">
      🩹 {{ plural(withArmies, 'blessé') }} avec tes armées dehors : ils seront soignés à leur retour.
    </p>
    <p v-for="(group, i) in carried" :key="i" class="hint">
      🩹 {{ plural(group.count, 'blessé') }} d’une armée vaincue {{ group.count > 1 ? 'arrivent' : 'arrive' }} dans
      {{ formatDuration(group.left) }}.
    </p>

    <div v-if="canSet" class="auto">
      <button
        type="button"
        class="switch"
        role="switch"
        :aria-checked="auto.on"
        aria-describedby="auto-heal-help"
        @click="emit('autoHeal', !auto.on, auto.reserve)"
      >
        <span>Soins automatiques</span>
        <span class="track" aria-hidden="true"><span class="thumb"></span></span>
      </button>
      <p id="auto-heal-help" class="muted">
        {{
          auto.on
            ? 'Les lits libres prennent d’eux-mêmes les blessés suivants, même en ton absence : les plus vite guéris d’abord.'
            : 'Éteints : tu choisis qui soigner. Allumés, les lits libres prennent d’eux-mêmes les blessés suivants, même en ton absence.'
        }}
      </p>
      <fieldset class="reserve">
        <legend>Réserve à ne pas toucher</legend>
        <ul class="chips">
          <li v-for="choice in reserves" :key="choice.share">
            <button
              type="button"
              class="chip"
              :aria-pressed="auto.reserve === choice.share"
              @click="emit('autoHeal', auto.on, choice.share)"
            >
              {{ choice.name }}
            </button>
          </li>
        </ul>
        <p class="muted">
          <template v-if="kept > 0">
            Les soins automatiques laissent au moins {{ formatAmount(kept) }} de chaque ressource ({{ auto.reserve * 100 }} % de ce que
            {{ say('l’Entrepôt') }} met à l’abri des pillards).
          </template>
          <template v-else>
            Les soins automatiques peuvent tout dépenser. Tu peux garder une part de ce que {{ say('l’Entrepôt') }} met à l’abri des
            pillards.
          </template>
        </p>
      </fieldset>
    </div>

    <p v-if="pause" class="paused" role="status">
      <span aria-hidden="true">⏸️</span> Soins automatiques en pause. {{ pause.reason }} pour le prochain blessé<template v-if="kept > 0">
        (sans toucher à ta réserve)</template
      >.
      <template v-if="pause.left !== null"> Reprise dans {{ formatDuration(pause.left) }}.</template>
    </p>

    <div v-if="healing" class="works">
      <div class="progress" aria-hidden="true">
        <span class="progress-fill" :style="{ width: `${healing.progress * 100}%` }"></span>
      </div>
      <p class="works-label">Dans les lits : {{ healing.troops }}</p>
    </div>
    <p v-if="left !== null" class="works-label">
      <span aria-hidden="true">⏱</span>
      {{ auto.on || waiting === 0 ? 'Tout le monde sera guéri dans' : 'Ceux des lits seront guéris dans' }}
      <strong>{{ formatDuration(left) }}</strong>{{ pause ? ', une fois les ressources réunies' : '' }}.
    </p>

    <template v-if="auto.on">
      <p v-if="waiting > 0">Blessés qui attendent un lit : {{ say(formatArmy(state.wounded)) }}.</p>
    </template>
    <form v-else-if="woundedIds.length" id="heal-form" class="heal-form" @submit.prevent="heal">
      <h4 class="group-title">Blessés qui attendent</h4>
      <div v-for="id in woundedIds" :key="id" class="pick">
        <label :for="`heal-${id}`">
          {{ getUnit(id).icon }} {{ say(getUnit(id).name) }}
          <span class="muted">({{ plural(state.wounded[id], 'blessé') }})</span>
        </label>
        <CountPicker :id="`heal-${id}`" v-model="chosen[id]" :max="state.wounded[id]" :label="`${say(getUnit(id).name)} à soigner`" />
      </div>
    </form>
    <p v-if="!healing && waiting === 0" class="muted">Aucun blessé pour l’instant.</p>

    <!-- Les soins : leur coût et leur bouton, collés en bas du panneau -->
    <div v-if="!auto.on && woundedIds.length" class="action-bar">
      <div class="action-info">
        <CostList v-if="count > 0" :cost="cost" :reserves="state.resources" :duration="duration" label="Coût des soins" />
        <p v-if="!check.ok" class="reason">{{ say(check.reason) }}</p>
      </div>
      <button class="btn" type="submit" form="heal-form" :disabled="!check.ok">
        Soigner{{ count > 0 ? ` ${plural(count, 'blessé')}` : '' }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.beds,
.auto {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-variant-numeric: tabular-nums;
}

/* L'interrupteur : toute la ligne se touche. */
.switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  min-height: var(--touch);
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: 700 1rem/1.3 var(--font-body);
  text-align: left;
  cursor: pointer;
}

.track {
  flex: none;
  width: 3rem;
  height: 1.6rem;
  padding: 0.15rem;
  border: 1px solid var(--faded);
  border-radius: 999px;
  background: var(--night);
}

.thumb {
  display: block;
  width: 1.2rem;
  height: 100%;
  border-radius: 50%;
  background: var(--faded);
  transition: transform 0.15s;
}

.switch[aria-checked='true'] .track {
  border-color: var(--heal);
}

.switch[aria-checked='true'] .thumb {
  background: var(--heal);
  transform: translateX(1.4rem);
}

.reserve {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  margin: 0.3rem 0 0;
  padding: 0;
  border: 0;
}

.reserve legend {
  padding: 0;
}

.paused {
  color: var(--ember);
}

.heal-form {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.group-title {
  margin: 0.2rem 0 0;
  font: 700 1rem/1.3 var(--font-body);
}
</style>
