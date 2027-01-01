<script setup lang="ts">
import { RESOURCES, RESOURCE_IDS, type ResourceId, type Resources } from '../game/config'
import { formatAmount, formatRate, formatShort } from './format'
import { useSpeech } from './speech'

const say = useSpeech()

// Le registre des ressources, en haut de l'écran de jeu.
// `rates` : ce que la cité gagne vraiment par heure (production moins entretien des troupes).
// `safe` : ce que l'Entrepôt met à l'abri des pillards, de chaque ressource. Les réserves n'ont pas de limite.
const props = defineProps<{ resources: Resources; rates: Resources; safe: number }>()

/** La part de la réserve à l'abri des pillards, de 0 à 1 (toute la réserve, quand elle est vide). */
function sheltered(id: ResourceId): number {
  return props.resources[id] <= 0 ? 1 : Math.min(1, props.safe / props.resources[id])
}
</script>

<template>
  <ul class="ledger" aria-label="Ressources">
    <li
      v-for="id in RESOURCE_IDS"
      :key="id"
      class="res"
      :class="{ exposed: sheltered(id) < 1 }"
      :title="`${RESOURCES[id].name} : ${formatAmount(resources[id])}, dont ${formatAmount(Math.min(safe, resources[id]))} à l’abri des pillards (${say('Entrepôt')})`"
    >
      <span class="res-icon" aria-hidden="true">{{ RESOURCES[id].icon }}</span>
      <span class="res-text">
        <span class="sr-only">{{ RESOURCES[id].name }} :</span>
        <span class="res-amount">{{ formatShort(resources[id]) }}</span>
        <span class="sr-only">, dont {{ formatAmount(Math.min(safe, resources[id])) }} à l’abri des pillards</span>
        <span class="res-rate" :class="{ negative: rates[id] < -0.5 }">{{ formatRate(rates[id]) }}</span>
        <span class="res-room" aria-hidden="true"><span :style="{ width: `${sheltered(id) * 100}%` }"></span></span>
      </span>
    </li>
  </ul>
</template>

<style scoped>
.ledger {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  justify-content: flex-end;
  gap: 0.2rem clamp(0.5rem, 2vw, 1.4rem);
  min-width: 0;
}

.res {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
}

.res-icon {
  font-size: 1.25rem;
  line-height: 1;
}

.res-text {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}

.res-amount {
  font-size: 0.98rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.res-rate {
  font-size: 0.75rem;
  color: var(--faded);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* La nourriture baisse : l'entretien des troupes dépasse la production. */
.res-rate.negative {
  color: var(--ember);
  font-weight: 700;
}

/* La part de la réserve à l'abri des pillards : un mince trait doré, plein quand tout est à l'abri. */
.res-room {
  display: block;
  height: 2px;
  margin-top: 2px;
  border-radius: 1px;
  background: var(--seam);
  overflow: hidden;
}

.res-room > span {
  display: block;
  height: 100%;
  background: var(--gilt);
}

/* Une part de la réserve n'est pas à l'abri : un raid victorieux pourrait l'emporter. */
.res.exposed .res-room > span {
  background: var(--faded);
}

/* Écran étroit (téléphone tenu en hauteur) : chaque ressource sur une colonne, l'icône au-dessus. */
@media (max-width: 34rem) {
  .ledger {
    flex: 1;
    justify-content: space-between;
    gap: 0.2rem;
  }

  .res {
    flex-direction: column;
    gap: 0.05rem;
    text-align: center;
  }

  .res-text {
    align-items: center;
  }

  .res-room {
    align-self: stretch;
  }

  .res-amount {
    font-size: 0.9rem;
  }
}
</style>
