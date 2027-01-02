<script setup lang="ts">
import { computed } from 'vue'
import { NATURAL_REPAIR_PER_HOUR } from '../game/config'
import { checkRepair, INTACT, repairCost, repairDuration, type ConditionId, type GameState } from '../game/rules'
import CostList from './CostList.vue'
import { conditionEffect, conditionName, damagedOf, damageOf, STAGE_NAMES } from './damage'
import { formatDuration } from './format'
import { useSpeech } from './speech'

const say = useSpeech()

// L'état d'un bâtiment ou de la garnison, en tête de sa fiche : ce qu'il change, et sa réparation. `all` y ajoute tout ce qui
// est abîmé dans la cité, et « Tout réparer ».
const props = defineProps<{ state: GameState; now: number; id: ConditionId; all?: boolean }>()
const emit = defineEmits<{ repair: [target: ConditionId | 'all'] }>()

const view = computed(() => damageOf(props.state, props.id, props.now))
const effect = computed(() => conditionEffect(props.id, view.value.condition))
const check = computed(() => checkRepair(props.state, props.id))

const others = computed(() => (props.all ? damagedOf(props.state, props.now).filter((one) => one.id !== props.id) : []))
/** Ce que paierait « Tout réparer » : tout ce qui est abîmé, sauf ce qu'on répare déjà. */
const waiting = computed(() => damagedOf(props.state, props.now).filter((one) => !one.repair))
const allCheck = computed(() => checkRepair(props.state, 'all'))
const ids = computed(() => waiting.value.map((one) => one.id))
/** Tout réparer dure ce que dure la plus longue réparation : elles se font ensemble. */
const longest = computed(() => Math.max(0, ...ids.value.map((id) => repairDuration(props.state, id))))
</script>

<template>
  <section class="condition" :class="view.stage" aria-label="État">
    <p>
      État : <strong>{{ view.percent }} %</strong> <span class="muted">· {{ STAGE_NAMES[view.stage] }}</span>
    </p>
    <p v-if="effect" class="muted">{{ say(effect) }}</p>

    <div v-if="view.repair" class="works" role="status">
      <div class="progress"><span class="progress-fill" :style="{ width: `${view.repair.progress * 100}%` }"></span></div>
      <p class="works-label">En réparation · {{ formatDuration(view.repair.left) }}</p>
    </div>
    <template v-else-if="view.condition < INTACT">
      <div class="repair">
        <CostList
          :cost="repairCost(state, [id])"
          :reserves="state.resources"
          :duration="repairDuration(state, id)"
          label="Prix de la réparation"
        />
        <button class="btn btn-small" type="button" :disabled="!check.ok" @click="emit('repair', id)">Réparer</button>
      </div>
      <p v-if="!check.ok" class="reason">{{ check.reason }}</p>
      <p class="muted">
        Sans rien payer, l’état remonte tout seul : {{ NATURAL_REPAIR_PER_HOUR.toLocaleString('fr-FR') }} % par heure. Une réparation ne
        prend pas de chantier.
      </p>
    </template>

    <template v-if="others.length">
      <h4 class="group-title">Abîmés aussi</h4>
      <ul class="others">
        <li v-for="one in others" :key="one.id">
          {{ conditionName(state.race, one.id) }} : <strong>{{ one.percent }} %</strong>
          <span v-if="one.repair" class="muted"> · en réparation, {{ formatDuration(one.repair.left) }}</span>
        </li>
      </ul>
      <div v-if="ids.length > 0" class="repair">
        <CostList :cost="repairCost(state, ids)" :reserves="state.resources" :duration="longest" label="Prix de toutes les réparations" />
        <button class="btn btn-small" type="button" :disabled="!allCheck.ok" @click="emit('repair', 'all')">Tout réparer</button>
      </div>
      <p v-if="ids.length > 0 && !allCheck.ok" class="reason">{{ allCheck.reason }}</p>
    </template>
  </section>
</template>

<style scoped>
.condition {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding-left: 0.7rem;
  border-left: 3px solid var(--map-wall);
  font-variant-numeric: tabular-nums;
}

.condition.worn {
  border-left-color: var(--gilt);
}

.condition.ruined {
  border-left-color: var(--ember);
}

.repair {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.others {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem 1rem;
}
</style>
