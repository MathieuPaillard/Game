<script setup lang="ts">
import { computed } from 'vue'
import { GUILD_HALL_BOOST, MAX_RANK, RANK_STEP, RESOURCES, SECOND_CONSTRUCTION_CASTLE_LEVEL, type BuildingDef } from '../game/config'
import { guildHallHelps } from '../game/guilds'
import {
  buildingOutput,
  buildingPower,
  checkUpgrade,
  conditionOf,
  outputShare,
  constructionOf,
  getRace,
  maxConstructions,
  maxLevelOf,
  rankNumeral,
  rankOpen,
  rankTech,
  protectedAmount,
  upgradeCost,
  upgradeDuration,
  type GameState,
} from '../game/rules'
import { formatAmount, formatDuration } from './format'
import CostList from './CostList.vue'
import { useSpeech } from './speech'

const say = useSpeech()

// Ce qu'un bâtiment fait et ce que son amélioration apporte ; son coût et son bouton dans la barre d'action, collée en
// bas du panneau. Son nom et son niveau sont dans l'en-tête du panneau.
const props = defineProps<{ building: BuildingDef; state: GameState; now: number }>()
const emit = defineEmits<{ upgrade: [] }>()
const race = computed(() => getRace(props.state.race))

const level = computed(() => props.state.levels[props.building.id])
const target = computed(() => level.value + 1)
const maxed = computed(() => level.value >= maxLevelOf(props.building))

const works = computed(() => constructionOf(props.state, props.building.id) ?? null)
const remaining = computed(() => (works.value ? works.value.endsAt - props.now : 0))
const progress = computed(() => {
  const w = works.value
  if (!w) return 0
  return Math.min(1, Math.max(0, (props.now - w.startedAt) / (w.endsAt - w.startedAt)))
})

const check = computed(() => checkUpgrade(props.state, props.building.id))
const reason = computed(() => (check.value.ok ? null : check.value.reason))

const cost = computed(() => upgradeCost(props.building, target.value))
const duration = computed(() => upgradeDuration(props.state, props.building, target.value))
/** Ce que ce niveau ajoute à la puissance. */
const power = computed(() => buildingPower(target.value) - buildingPower(level.value))
/** Abîmé, il produit moins : ce qu'on montre est ce qu'il donne dans son état. */
const share = computed(() => outputShare(conditionOf(props.state, props.building.id)))
const outputNow = computed(() => buildingOutput(props.state, props.building, level.value) * share.value)
const outputNext = computed(() => buildingOutput(props.state, props.building, target.value) * share.value)
// L'Entrepôt : ce qu'il met à l'abri des pillards, de chaque ressource, maintenant et au niveau suivant.
const safeNow = computed(() => protectedAmount(props.state))

/** Ce que la Maison de la guilde ajoute aux recherches de la guilde, à ce niveau (0,05 : 5 %). */
function hallBoost(at: number): number {
  return GUILD_HALL_BOOST * at
}

/** 0,075 → « 7,5 % », à la française. */
function formatPercent(share: number): string {
  return `${(Math.round(share * 1000) / 10).toLocaleString('fr-FR')} %`
}
const safeNext = computed(() => protectedAmount(props.state, target.value))
/**
 * Le Château : le prochain palier (les niveaux 10, 20, 30 et 40), que seul passe le Château dont la
 * grande recherche du rang suivant est faite. null quand il n'y en a plus, ou que la recherche est faite.
 */
const palier = computed(() => {
  if (props.building.id !== 'castle') return null
  const level = RANK_STEP * Math.max(1, Math.ceil(props.state.levels.castle / RANK_STEP))
  const rank = level / RANK_STEP + 1
  const tech = rankTech(rank)
  if (rank > MAX_RANK || !tech || rankOpen(props.state, rank)) return null
  return { level, rank, tech }
})
</script>

<template>
  <article class="plaque" :class="{ empty: level === 0, working: works }">
    <p class="muted">{{ say(building.description) }}</p>
    <p v-if="level === 0" class="plaque-level">Pas encore construit</p>

    <p v-if="building.produces" class="plaque-output">
      {{ RESOURCES[building.produces].icon }} {{ formatAmount(outputNow) }}/h
      <span v-if="!maxed" class="muted">→ {{ formatAmount(outputNext) }}/h au niveau {{ target }}</span>
    </p>
    <p v-if="palier" class="palier">
      <span aria-hidden="true">🎖️</span> Palier : pour dépasser le niveau {{ palier.level }}, {{ say('le Château') }} attend la grande
      recherche « {{ palier.tech.name }} », {{ say('à l’Académie') }} niveau {{ palier.level }}, {{ say('avec la Caserne et la Forge') }} au
      même niveau. Elle ouvre le rang {{ rankNumeral(palier.rank) }} de tes troupes.
    </p>
    <template v-if="building.id === 'guildHall'">
      <p class="plaque-output">
        Aides par demande d’entraide : <strong>+{{ guildHallHelps(level) }}</strong>
        <span v-if="!maxed" class="muted">→ +{{ guildHallHelps(target) }} au niveau {{ target }}</span>
      </p>
      <p class="plaque-output">
        Recherches de la guilde : <strong>+{{ formatPercent(hallBoost(level)) }}</strong>
        <span v-if="!maxed" class="muted">→ +{{ formatPercent(hallBoost(target)) }} au niveau {{ target }}</span>
      </p>
      <p v-if="!state.guild" class="muted">Tu n’es dans aucune guilde : pour l’instant, elle ne te sert à rien.</p>
    </template>
    <p v-if="building.id === 'warehouse'" class="plaque-output">
      À l’abri des pillards : <strong>{{ formatAmount(safeNow) }}</strong> de chaque ressource
      <span v-if="!maxed" class="muted">→ {{ formatAmount(safeNext) }} au niveau {{ target }}</span>
    </p>
    <template v-if="building.id === 'castle'">
      <p>
        Chantiers en cours :
        <strong>{{ state.constructions.length }} / {{ maxConstructions(state) }}</strong
        ><template v-if="maxConstructions(state) === 1">
          · un second chantier s’ouvrira {{ say('au Château') }} niveau {{ SECOND_CONSTRUCTION_CASTLE_LEVEL }}</template
        >.
      </p>
      <p class="muted">{{ race.name }} : {{ race.bonuses.join(' · ') }}</p>
    </template>

    <!-- L'action principale, collée en bas du panneau : le chantier en cours, ou son coût et son bouton -->
    <div class="action-bar">
      <div v-if="works" class="works" role="status">
        <div class="progress"><span class="progress-fill" :style="{ width: `${progress * 100}%` }"></span></div>
        <p class="works-label">Niveau {{ works.targetLevel }} en construction · {{ formatDuration(remaining) }}</p>
      </div>

      <p v-else-if="maxed" class="muted">Niveau maximum atteint</p>

      <template v-else>
        <div class="action-info">
          <CostList :cost="cost" :reserves="state.resources" :duration="duration" :power="power" />
          <p v-if="reason" class="reason">{{ say(reason) }}</p>
        </div>
        <button class="btn" type="button" :disabled="!check.ok" @click="emit('upgrade')">
          {{ level === 0 ? 'Construire' : `Améliorer au niveau ${target}` }}
        </button>
      </template>
    </div>
  </article>
</template>

<style scoped>
.plaque-output {
  font-variant-numeric: tabular-nums;
}

.plaque-output .muted {
  font-size: 0.875rem;
}

.palier {
  padding: 0.5rem 0.7rem;
  border-left: 3px solid var(--gilt);
  background: var(--stone-raised);
  border-radius: 4px;
}
</style>
