<script setup lang="ts">
import { computed } from 'vue'
import { RESOURCES, RESOURCE_IDS } from '../game/config'
import type { AwayReport } from './away'
import { formatAmount, formatDuration } from './format'

// « Bon retour ! » : ce qui s'est passé pendant l'absence du joueur (voir away.ts), par-dessus le jeu.
const props = defineProps<{ report: AwayReport }>()
const emit = defineEmits<{ dismiss: [] }>()

const gains = computed(() =>
  RESOURCE_IDS.filter((id) => (props.report.gains[id] ?? 0) >= 1).map((id) => ({
    id,
    amount: props.report.gains[id] ?? 0,
  })),
)
</script>

<template>
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="away-title">
    <section class="modal-card">
      <h2 id="away-title">Bon retour !</h2>
      <p>Pendant ton absence ({{ formatDuration(report.duration) }}), ton royaume a produit :</p>
      <ul class="gains">
        <li v-for="gain in gains" :key="gain.id">
          <span aria-hidden="true">{{ RESOURCES[gain.id].icon }}</span> +{{ formatAmount(gain.amount) }}
          <span class="sr-only">{{ RESOURCES[gain.id].name }}</span>
        </li>
      </ul>
      <ul v-if="report.events.length" class="away-events">
        <li v-for="(event, i) in report.events" :key="i">{{ event }}</li>
      </ul>
      <button class="btn" type="button" @click="emit('dismiss')">Continuer</button>
    </section>
  </div>
</template>

<style scoped>
.modal {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: grid;
  place-items: center;
  padding: 1rem;
  padding-left: max(16px, env(safe-area-inset-left, 0px));
  padding-right: max(16px, env(safe-area-inset-right, 0px));
  background: rgba(8, 10, 16, 0.72);
}

.modal-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.6rem;
  width: min(30rem, 100%);
  max-height: 100%;
  overflow-y: auto;
  padding: 1.1rem;
  background: var(--stone);
  border: 1px solid var(--gilt);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}

.modal-card h2 {
  font: 700 1.7rem/1.1 var(--font-display);
  color: var(--gilt);
}

.gains {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.away-events {
  margin: 0;
  padding-left: 1.1rem;
}
</style>
