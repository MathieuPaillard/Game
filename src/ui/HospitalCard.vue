<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { HEAL_COST_SHARE, HEAL_TIME_SHARE, UNIT_IDS, type Army } from '../game/config'
import {
  armySize,
  checkHealing,
  emptyArmy,
  getUnit,
  healingCost,
  healingDuration,
  hospitalBeds,
  nextToHeal,
  type GameState,
} from '../game/rules'
import { plural } from '../game/words'
import CountPicker from './CountPicker.vue'
import { formatArmy, formatDuration } from './format'
import CostList from './CostList.vue'
import { useSpeech } from './speech'

const say = useSpeech()

// L'hôpital, sous sa fiche : ses lits, les blessés qui attendent, et leurs soins.
const props = defineProps<{ state: GameState; now: number }>()
const emit = defineEmits<{ heal: [troops: Army] }>()

const beds = computed(() => hospitalBeds(props.state))
const occupied = computed(() => (props.state.healing ? armySize(props.state.healing.troops) : 0))
const woundedIds = computed(() => UNIT_IDS.filter((id) => props.state.wounded[id] > 0))
const costPercent = Math.round(HEAL_COST_SHARE * 100)
const timePercent = Math.round(HEAL_TIME_SHARE * 100)

// Les blessés à soigner : par défaut, autant qu'il y a de lits. Le choix n'y revient que si les blessés changent.
const chosen = reactive<Army>(emptyArmy())
watch(
  () => [beds.value, ...UNIT_IDS.map((id) => props.state.wounded[id])].join(','),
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

// Les blessés en soins, et le temps qu'il leur reste.
const healing = computed(() => {
  const h = props.state.healing
  if (!h) return null
  const span = Math.max(1, h.endsAt - h.startedAt)
  return {
    troops: say(formatArmy(h.troops)),
    left: Math.max(0, h.endsAt - props.now),
    progress: Math.min(1, Math.max(0, (props.now - h.startedAt) / span)),
  }
})

function heal() {
  if (check.value.ok) emit('heal', { ...selection.value })
}
</script>

<template>
  <section class="plaque" aria-labelledby="hospital-title">
    <h3 id="hospital-title" class="plaque-name">Blessés et soins</h3>
    <p class="muted">
      Personne ne meurt au combat : les troupes tombées sont blessées. Elles suivent leur armée, et attendent ici qu’on les soigne une fois
      rentrées. Les soigner coûte {{ costPercent }} % de leur entraînement et prend {{ timePercent }} % de son temps.
    </p>

    <div class="beds">
      <p>
        <span aria-hidden="true">🛏️</span> Lits occupés : <strong>{{ occupied }} / {{ beds }}</strong>
      </p>
      <div class="progress" aria-hidden="true">
        <span class="progress-fill" :style="{ width: `${beds ? (occupied / beds) * 100 : 0}%` }"></span>
      </div>
    </div>
    <p v-if="withArmies > 0" class="hint">
      🩹 {{ plural(withArmies, 'blessé') }} avec tes armées dehors : ils seront soignés à leur retour.
    </p>
    <p v-for="(group, i) in carried" :key="i" class="hint">
      🩹 {{ plural(group.count, 'blessé') }} d’une armée vaincue {{ group.count > 1 ? 'arrivent' : 'arrive' }} dans
      {{ formatDuration(group.left) }}.
    </p>

    <div v-if="healing" class="works" role="status">
      <div class="progress"><span class="progress-fill" :style="{ width: `${healing.progress * 100}%` }"></span></div>
      <p class="works-label">En soins : {{ healing.troops }} · {{ formatDuration(healing.left) }}</p>
    </div>

    <form v-if="woundedIds.length" id="heal-form" class="heal-form" @submit.prevent="heal">
      <h4 class="group-title">Blessés qui attendent</h4>
      <div v-for="id in woundedIds" :key="id" class="pick">
        <label :for="`heal-${id}`">
          {{ getUnit(id).icon }} {{ say(getUnit(id).name) }}
          <span class="muted">({{ plural(state.wounded[id], 'blessé') }})</span>
        </label>
        <CountPicker :id="`heal-${id}`" v-model="chosen[id]" :max="state.wounded[id]" :label="`${say(getUnit(id).name)} à soigner`" />
      </div>
    </form>
    <p v-else-if="!healing" class="muted">Aucun blessé pour l’instant.</p>

    <!-- Les soins : leur coût et leur bouton, collés en bas du panneau -->
    <div v-if="woundedIds.length" class="action-bar">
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
.beds {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-variant-numeric: tabular-nums;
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
