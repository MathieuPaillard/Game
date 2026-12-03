<script setup lang="ts">
// Une cité voisine : celle d'un autre joueur, sur la grande carte. On voit qui y vit, son Château et sa guilde, et
// combien de temps une armée mettrait à y aller. Les échanges et les combats entre cités viendront plus tard.
import { computed } from 'vue'
import { marchDuration, type GameState } from '../game/rules'
import type { Neighbour } from './api'
import { formatDuration } from './format'

const props = defineProps<{
  state: GameState
  city: Neighbour
  /** La guilde du joueur (null : sans guilde, ou sans compte). */
  guild: number | null
}>()

/** Une cité de sa propre guilde. */
const allied = computed(() => props.city.guild !== null && props.city.guild.id === props.guild)
/** Le temps de marche depuis sa cité, montagnes contournées. */
const march = computed(() => marchDuration(props.state, props.state.city, props.city))
</script>

<template>
  <article class="plaque neighbour">
    <header class="plaque-head">
      <span class="plaque-icon" aria-hidden="true">🏰</span>
      <div>
        <h2 class="plaque-name">{{ city.name }}</h2>
        <p class="plaque-level">Château niveau {{ city.castle }}</p>
      </div>
    </header>

    <p v-if="city.guild" class="guild" :class="{ allied }">
      <span aria-hidden="true">{{ city.guild.emblem }}</span>
      <span>
        Guilde <strong>{{ city.guild.name }}</strong> [{{ city.guild.tag }}]<template v-if="allied"> : ta guilde</template>
      </span>
    </p>
    <p v-else class="muted">Sans guilde.</p>

    <p>Une armée partie de ta cité y serait en {{ formatDuration(march) }} de marche.</p>
    <p class="muted">
      C'est la cité d'un autre joueur. Pour l'instant, vous vous croisez sur la carte : les échanges et les combats
      entre cités viendront plus tard.
    </p>
  </article>
</template>

<style scoped>
.guild {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
}

.guild.allied {
  color: var(--heal);
}
</style>
