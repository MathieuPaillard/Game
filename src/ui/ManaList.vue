<script setup lang="ts">
import { MANA_MAX } from '../game/config'
import { of } from '../game/words'
import { formatDuration } from './format'
import type { CasterMana } from './mana'
import { useSpeech } from './speech'

// Le mana de quelques sortes de lanceurs de sorts : une barre bleue chacune, et quand ils auront retrouvé le plein.
defineProps<{ casters: CasterMana[]; label?: string }>()
const say = useSpeech()
</script>

<template>
  <ul class="mana-list" :aria-label="label ?? 'Mana des lanceurs de sorts'">
    <li v-for="caster in casters" :key="caster.key" class="mana-row">
      <span class="mana-name"
        ><span aria-hidden="true">{{ caster.icon }}</span> {{ say(caster.name) }}</span
      >
      <span
        class="mana-bar"
        role="meter"
        :aria-valuenow="Math.floor(caster.points)"
        aria-valuemin="0"
        :aria-valuemax="MANA_MAX"
        :aria-label="`Mana ${of(say(caster.name))}`"
      >
        <span class="mana-fill" :style="{ width: `${(caster.points / MANA_MAX) * 100}%` }"></span>
      </span>
      <span class="mana-points">{{ Math.floor(caster.points) }}/{{ MANA_MAX }}</span>
      <span v-if="caster.refill" class="muted mana-refill">plein dans {{ formatDuration(caster.refill) }}</span>
    </li>
  </ul>
</template>

<style scoped>
.mana-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-variant-numeric: tabular-nums;
}

.mana-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.2rem 0.6rem;
}

.mana-name {
  min-width: 8.5rem;
}

.mana-bar {
  position: relative;
  flex: 0 0 5.5rem;
  height: 0.45rem;
  border-radius: 999px;
  background: var(--stone-raised);
  overflow: hidden;
}

.mana-fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: inherit;
  background: var(--mana);
}

.mana-points {
  font-weight: 700;
}

.mana-refill {
  font-size: 0.85rem;
}
</style>
