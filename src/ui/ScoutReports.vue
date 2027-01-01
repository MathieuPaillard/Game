<script setup lang="ts">
// Les rapports d'éclaireurs, du plus récent au plus ancien : ce qu'ont vu tes éclaireurs en espionnant, ce que leurs
// explorations ont fait sortir de la brume, et les espions d'autres joueurs venus voir ta cité.
import type { GameState } from '../game/rules'
import { of, playerName } from '../game/words'
import { formatAgo } from './format'
import { foundText, scoutGoalText, spyLines } from './scouting'
import { useSpeech } from './speech'

const say = useSpeech()

defineProps<{ state: GameState; now: number }>()
</script>

<template>
  <p v-if="state.scoutReports.length === 0" class="muted">
    Aucun rapport d’éclaireur pour l’instant. {{ say('Depuis le Relais des éclaireurs') }}, envoie les tiens explorer la brume, ou espionner
    la cité d’un autre joueur.
  </p>
  <ol v-else class="scout-reports">
    <li v-for="report in state.scoutReports" :key="`${report.kind}-${report.id}`" class="scout-report" :class="report.kind">
      <template v-if="report.kind === 'spied'">
        <p>
          <strong class="lost">🔍 Espion repéré</strong> · {{ playerName(report.spy) }}
          <span class="muted">· {{ formatAgo(now - report.at) }}</span>
        </p>
        <p>Un éclaireur {{ of(playerName(report.spy)) }} est venu voir ta cité : il sait ce qui la défend.</p>
      </template>
      <template v-else>
        <p>
          <strong class="won">{{ report.target.type === 'point' ? '🔭 Exploration' : '🔍 Espionnage' }}</strong>
          · {{ scoutGoalText(report.target, report.place) }}
          <span class="muted">· {{ formatAgo(now - report.at) }}</span>
        </p>
        <template v-if="report.result">
          <p v-for="line in spyLines(report.result, report.at)" :key="line">{{ line }}</p>
        </template>
        <template v-else>
          <p>La brume s’est levée sur son chemin, et tout autour de l’endroit.</p>
          <p v-if="foundText(report)" class="won">Découvert : {{ foundText(report) }}</p>
        </template>
      </template>
    </li>
  </ol>
</template>

<style scoped>
.scout-reports {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.scout-report {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.9rem 1rem;
  background: var(--stone);
  border: 1px solid var(--seam);
  border-left: 4px solid var(--parchment);
  border-radius: var(--radius);
  font-variant-numeric: tabular-nums;
}

/* Un espion d'un autre joueur, venu voir ta cité. */
.scout-report.spied {
  border-left-color: var(--ember);
}

.won {
  color: var(--gilt);
}

.lost {
  color: var(--ember);
}
</style>
