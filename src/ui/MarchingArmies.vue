<script setup lang="ts">
// Tes armées qui marchent déjà sur une cité, sur un poste ou sur une armée (`aims` : la marche de guerre qui y va), et quand elles
// arriveront : à leur arrivée, la bataille se joue.
import { computed } from 'vue'
import { armySize, soloDragon, type GameState, type WarMarch } from '../game/rules'
import { formatAmount, formatDuration } from './format'

const props = defineProps<{ state: GameState; now: number; aims: (war: WarMarch) => boolean; hunt?: boolean }>()

const marching = computed(() =>
  props.state.armies
    .filter((army) => army.war !== null && props.aims(army.war))
    .map((army) => ({
      id: army.id,
      name: soloDragon(army) ? 'Ton dragon' : `Ton armée de ${formatAmount(armySize(army.troops))} troupes`,
      left: Math.max(0, army.war!.arriveAt - props.now),
    })),
)
</script>

<template>
  <!-- (Une poursuite, `hunt` : la proie bouge, l'heure n'est qu'une estimation.) -->
  <p v-for="army in marching" :key="army.id" class="warning" role="status">
    ⚔️ {{ army.name }}
    <template v-if="army.left > 0"
      >{{ hunt ? 'la rattrape dans environ' : 'y arrive dans' }} <strong>{{ formatDuration(army.left) }}</strong>.</template
    >
    <template v-else>{{
      hunt ? 'l’a rejointe : la bataille commence dès qu’elle est libre.' : 'est à ses portes : la bataille se joue.'
    }}</template>
  </p>
</template>

<style scoped>
.warning {
  font-size: 0.9rem;
  color: var(--ember);
}
</style>
