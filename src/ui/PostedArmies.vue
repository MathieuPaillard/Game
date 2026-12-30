<script setup lang="ts">
// Pour sa guilde, ceux qui tiennent la garnison d'un poste (`defenders` : les armées des membres, arrivées ou en
// chemin), puis tes armées qui y tiennent garnison ou s'y rendent.
import { computed } from 'vue'
import { armySize, inGarrison, samePost, type GameState, type Post } from '../game/rules'
import type { Defender } from './api'
import { formatAmount, formatDuration } from './format'

const props = defineProps<{ state: GameState; now: number; post: Post; defenders: Defender[] }>()

const mine = computed(() =>
  props.state.armies
    .filter((army) => army.post && samePost(army.post.post, props.post))
    .map((army) => ({
      id: army.id,
      size: armySize(army.troops),
      left: inGarrison(army, props.now) ? null : Math.max(0, army.post!.arriveAt - props.now),
    })),
)
</script>

<template>
  <ul v-if="defenders.length" class="defenders">
    <li v-for="(defender, i) in defenders" :key="i" :class="{ own: defender.mine }">
      {{ defender.name }} · {{ formatAmount(defender.troops) }} troupes<template v-if="defender.arriving"> · en chemin</template>
    </li>
  </ul>
  <p v-for="army in mine" :key="army.id" class="own">
    Ton armée de {{ formatAmount(army.size) }} troupes
    <template v-if="army.left === null">y tient garnison.</template>
    <template v-else>y arrive dans {{ formatDuration(army.left) }}.</template>
  </p>
</template>

<style scoped>
.own {
  color: var(--heal);
}

.defenders {
  margin: 0;
  padding-left: 1.2rem;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  font-variant-numeric: tabular-nums;
}
</style>
