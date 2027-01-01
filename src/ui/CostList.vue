<script setup lang="ts">
// Un coût : chaque ressource qu'il demande, avec son icône (en rouge quand les réserves de qui paie ne suffisent pas),
// et sa durée s'il en a une. Les fiches des bâtiments, des recherches, des troupes, des héros, des sorts, des soins, du
// dragon et des bâtiments des guildes le montrent ainsi. Au bout, ce que la dépense ajoute à la puissance, si on le donne.
import { computed } from 'vue'
import { RESOURCES, RESOURCE_IDS, type Resources } from '../game/config'
import { formatAmount, formatDuration } from './format'

const props = withDefaults(
  defineProps<{
    cost: Partial<Resources>
    /** Les réserves de qui paie (la cité, ou le trésor de la guilde). */
    reserves: Partial<Resources>
    /** La durée, en millisecondes. */
    duration?: number | null
    /** La puissance gagnée (rien ne s'affiche à zéro). */
    power?: number
    label?: string
  }>(),
  { duration: null, power: 0, label: 'Coût' },
)

const items = computed(() =>
  RESOURCE_IDS.filter((id) => (props.cost[id] ?? 0) > 0).map((id) => ({
    id,
    amount: props.cost[id] ?? 0,
    short: (props.reserves[id] ?? 0) < (props.cost[id] ?? 0),
  })),
)
</script>

<template>
  <ul class="cost" :aria-label="label">
    <li v-for="item in items" :key="item.id" :class="{ short: item.short }">
      <span aria-hidden="true">{{ RESOURCES[item.id].icon }}</span> {{ formatAmount(item.amount) }}
      <span class="sr-only">{{ RESOURCES[item.id].name }}</span>
    </li>
    <li v-if="duration !== null" class="muted"><span aria-hidden="true">⏱</span> {{ formatDuration(duration) }}</li>
    <li v-if="power > 0" class="gain">
      <span aria-hidden="true">⚡</span> +{{ formatAmount(power) }}<span class="sr-only"> de puissance gagnée</span>
    </li>
  </ul>
</template>

<style scoped>
.gain {
  color: var(--gilt);
  white-space: nowrap;
}
</style>
