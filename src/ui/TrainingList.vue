<script setup lang="ts">
import { computed, ref } from 'vue'
import { COUNTER_BONUS, RANK_STEP, UNITS, type LineId, type UnitId } from '../game/config'
import { lineTraining, maxTrainingBatch, rankOpen, type GameState } from '../game/rules'
import UnitCard from './UnitCard.vue'
import { formatClock } from './format'

// Les troupes que la Caserne peut entraîner : celles des quatre familles, et celles qui sont propres à ta race (sa
// troupe de combat et ses soigneurs), en une rangée de tuiles. La troupe choisie montre sa fiche dessous, et son
// entraînement dans la barre d'action, en bas du panneau.
const props = defineProps<{ state: GameState; now: number }>()
const emit = defineEmits<{ train: [unit: UnitId, count: number] }>()

const lines = computed(() =>
  UNITS.filter((unit) => unit.rank === 1 && (!unit.race || unit.race === props.state.race)).map((unit) => {
    const ranks = UNITS.filter((rank) => rank.line === unit.line)
    // Le rang le plus haut qu'on peut entraîner : c'est lui que montre la tuile.
    const open = ranks.filter((rank) => rankOpen(props.state, rank.rank) && props.state.levels.barracks >= rank.barracksLevel)
    const best = open[open.length - 1] ?? unit
    return {
      line: unit.line,
      unit: best,
      atHome: ranks.reduce((sum, rank) => sum + props.state.troops[rank.id], 0),
      locked: open.length === 0,
      training: lineTraining(props.state, unit.line) ?? null,
    }
  }),
)

/** La troupe choisie : d'abord celle qui s'entraîne, sinon la première qu'on peut entraîner. */
const chosen = ref<LineId>(
  (lines.value.find((line) => line.training) ?? lines.value.find((line) => !line.locked) ?? lines.value[0]).line,
)
const counterPercent = Math.round((COUNTER_BONUS - 1) * 100)
</script>

<template>
  <section class="training" aria-label="Entraîner des troupes">
    <ul class="tiles" aria-label="Troupes">
      <li v-for="line in lines" :key="line.line">
        <button
          type="button"
          class="tile"
          :class="{ locked: line.locked, busy: line.training }"
          :aria-pressed="chosen === line.line"
          @click="chosen = line.line"
        >
          <span class="tile-icon" aria-hidden="true">{{ line.unit.icon }}</span>
          <span class="tile-name">{{ line.unit.name }}</span>
          <span class="tile-count">
            <template v-if="line.training">⏱ {{ formatClock(line.training.endsAt - now) }}</template>
            <template v-else-if="line.locked">🔒 Caserne {{ line.unit.barracksLevel }}</template>
            <template v-else>{{ line.atHome }} ici</template>
          </span>
          <span v-if="line.unit.race" class="tile-race" title="Troupe propre à ta race" aria-hidden="true">★</span>
        </button>
      </li>
    </ul>

    <details class="about">
      <summary>À savoir</summary>
      <p class="muted">
        Chaque troupe s’entraîne de son côté, un rang à la fois, jusqu’à {{ maxTrainingBatch(state) }} troupes à la
        fois. Chaque troupe inflige {{ counterPercent }} % de dégâts en plus à la famille qu’elle domine. Tous les
        {{ RANK_STEP }} niveaux de Caserne, un nouveau rang s’ouvre, après sa grande recherche à l’Académie : deux fois
        plus fort.
      </p>
    </details>

    <UnitCard
      :key="chosen"
      :line="chosen"
      :state="state"
      :now="now"
      @train="(unit, count) => emit('train', unit, count)"
    />
  </section>
</template>

<style scoped>
.training {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

/* Les tuiles des troupes, sur une seule rangée : elle défile de côté quand le panneau est trop étroit pour toutes. */
.tiles {
  list-style: none;
  margin: 0 -0.9rem;
  padding: 0.1rem 0.9rem 0.3rem;
  display: flex;
  gap: 0.4rem;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: thin;
}

.tiles li {
  flex: none;
  width: 5rem;
}

.tile {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.1rem;
  width: 100%;
  min-height: 44px;
  padding: 0.35rem 0.25rem;
  border: 1px solid var(--seam);
  border-radius: var(--radius);
  background: var(--stone);
  color: var(--parchment);
  font: 700 0.8rem/1.15 var(--font-body);
  cursor: pointer;
}

.tile[aria-pressed='true'] {
  border-color: var(--gilt);
  box-shadow: inset 0 0 0 1px var(--gilt);
}

.tile.locked {
  border-style: dashed;
  color: var(--faded);
}

.tile-icon {
  font-size: 1.4rem;
  line-height: 1.1;
}

.tile-name {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tile-count {
  font-weight: 400;
  color: var(--faded);
  font-variant-numeric: tabular-nums;
}

.tile.busy .tile-count {
  color: var(--gilt);
}

/* La troupe propre à ta race. */
.tile-race {
  position: absolute;
  top: 0.2rem;
  right: 0.35rem;
  color: var(--gilt);
}

/* La fiche de la troupe choisie remplit le reste du panneau, sans cadre : sa barre d'action se pose en bas, d'un
   bord à l'autre. Sa tuile dit déjà si elle s'entraîne ou attend la Caserne. */
.training > :deep(.plaque) {
  flex: 1 0 auto;
  padding: 0;
  background: none;
  border: 0;
}

.about summary {
  cursor: pointer;
  color: var(--faded);
  font-weight: 700;
}
</style>
