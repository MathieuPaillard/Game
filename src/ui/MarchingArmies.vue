<script setup lang="ts">
// Tes armées qui marchent déjà sur une cité ou sur un poste (`aims` : la marche de guerre qui y va), et quand elles
// arriveront : à leur arrivée, la bataille se joue.
import { computed } from 'vue'
import { armySize, type GameState, type WarMarch } from '../game/rules'
import { formatAmount, formatDuration } from './format'

const props = defineProps<{ state: GameState; now: number; aims: (war: WarMarch) => boolean }>()

const marching = computed(() =>
  props.state.armies
    .filter((army) => army.war !== null && props.aims(army.war))
    .map((army) => ({ id: army.id, size: armySize(army.troops), left: Math.max(0, army.war!.arriveAt - props.now) })),
)
</script>

<template>
  <p v-for="army in marching" :key="army.id" class="warning" role="status">
    ⚔️ Ton armée de {{ formatAmount(army.size) }} troupes
    <template v-if="army.left > 0"
      >y arrive dans <strong>{{ formatDuration(army.left) }}</strong>.</template
    >
    <template v-else>est à ses portes : la bataille se joue.</template>
  </p>
</template>

<style scoped>
.warning {
  font-size: 0.9rem;
  color: var(--ember);
}
</style>
