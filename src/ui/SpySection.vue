<script setup lang="ts">
// Espionner une cité ou un poste, depuis sa fiche : ce qu'en a vu le dernier éclaireur (et quand), l'éclaireur en route,
// et le bouton pour en envoyer un (du Relais des éclaireurs). Le serveur seul connaît la cité ou le poste : il écrit ce
// qu'a vu l'éclaireur à son arrivée, et l'autre joueur apprend qu'il a été espionné.
import { computed } from 'vue'
import { checkSpy, type GameState, type ScoutTarget } from '../game/rules'
import type { Point } from '../game/config'
import { formatAgo, formatDuration } from './format'
import { lastSpyReport, spyLines } from './scouting'
import { useSpeech } from './speech'

const say = useSpeech()

const props = defineProps<{
  state: GameState
  now: number
  place: Point
  /** Ce qu'il espionne : la cité de ce joueur, ou ce poste (pour retrouver son dernier rapport). */
  matches: (target: ScoutTarget) => boolean
}>()
const emit = defineEmits<{ spy: [] }>()

const check = computed(() => checkSpy(props.state, props.place))
const report = computed(() => lastSpyReport(props.state.scoutReports, props.matches))
const lines = computed(() => (report.value?.result ? spyLines(report.value.result, report.value.at) : []))
/** Tes éclaireurs en route vers lui. */
const coming = computed(() =>
  props.state.scouts
    .filter((scout) => props.matches(scout.target) && scout.arriveAt > props.now)
    .map((scout) => scout.arriveAt - props.now),
)
</script>

<template>
  <section class="spy" aria-label="Espionner">
    <h3 class="sub-title">🔍 Ce qu’en savent tes éclaireurs</h3>
    <template v-if="report">
      <p class="muted">Le dernier rapport, {{ formatAgo(now - report.at) }} :</p>
      <ul class="lines">
        <li v-for="line in lines" :key="line">{{ line }}</li>
      </ul>
    </template>
    <p v-else class="muted">Aucun de tes éclaireurs n’est encore venu voir ce qui l’attend.</p>
    <p v-for="(left, i) in coming" :key="i" class="coming" role="status">🔭 Ton éclaireur y arrive dans {{ formatDuration(left) }}.</p>
    <p v-if="!check.ok" class="muted">{{ say(check.reason) }}.</p>
    <button class="btn spy-button" type="button" :disabled="!check.ok" @click="emit('spy')">🔍 Envoyer un éclaireur l’espionner</button>
  </section>
</template>

<style scoped>
.spy {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.lines {
  margin: 0;
  padding-left: 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  font-variant-numeric: tabular-nums;
}

.coming {
  color: var(--gilt);
}

.spy-button {
  align-self: flex-start;
}
</style>
