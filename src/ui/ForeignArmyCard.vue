<script setup lang="ts">
// L'armée d'un autre joueur, qui passe sur la grande carte : à qui elle est, sa taille en gros, ce qu'elle fait. On la
// regarde seulement : deux armées ne se battent pas encore en pleine carte.
import { computed } from 'vue'
import type { ForeignArmy } from './api'
import { doing, doingIcon, doingText, sizeName } from './foreignArmies'

const props = defineProps<{
  now: number
  army: ForeignArmy
  /** La guilde du joueur (null : sans guilde). */
  guild: number | null
}>()

const allied = computed(() => props.army.guild !== null && props.army.guild.id === props.guild)
const status = computed(() => doing(props.army, props.now))
</script>

<template>
  <article class="plaque">
    <header class="plaque-head">
      <span class="plaque-icon" aria-hidden="true">{{ doingIcon(army, now) }}</span>
      <div>
        <h2 class="plaque-name">{{ army.name }}</h2>
        <p class="plaque-level">{{ sizeName(army) }} · {{ doingText(army, now) }}</p>
      </div>
    </header>

    <p v-if="army.guild" class="guild" :class="{ allied }">
      <span aria-hidden="true">{{ army.guild.emblem }}</span>
      <span>
        Guilde <strong>{{ army.guild.name }}</strong> [{{ army.guild.tag }}]<template v-if="allied"> : ta guilde</template>
      </span>
    </p>
    <p v-else class="muted">Sans guilde.</p>

    <p v-if="status === 'fighting'">
      Elle se bat contre des monstres que tu ne vois pas : pour l’instant, chaque joueur a les siens sur la carte.
    </p>
    <p v-else-if="status === 'gathering'">
      Elle récolte un gisement que tu ne vois pas : pour l’instant, chaque joueur a les siens sur la carte.
    </p>
    <p class="muted">Tu peux la suivre des yeux, pas l’attaquer : les armées ne se battent pas encore entre elles sur la carte.</p>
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
