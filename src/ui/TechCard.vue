<script setup lang="ts">
import { computed } from 'vue'
import { type TechDef } from '../game/config'
import { checkResearch, rankNumeral, researchCost, researchDuration, researchPower, type GameState } from '../game/rules'
import { plural } from '../game/words'
import { formatDuration } from './format'
import CostList from './CostList.vue'
import { useSpeech } from './speech'

const say = useSpeech()

const props = defineProps<{ tech: TechDef; state: GameState; now: number }>()
const emit = defineEmits<{ research: [] }>()

const level = computed(() => props.state.techs[props.tech.id])
const target = computed(() => level.value + 1)
const maxed = computed(() => level.value >= props.tech.maxLevel)
const locked = computed(() => props.state.levels.academy < props.tech.unlockedAtAcademyLevel)
/** Une grande recherche : elle ouvre un rang de troupes, et un palier du Château. */
const great = computed(() => props.tech.effect.kind === 'rank')

const running = computed(() => (props.state.research?.tech === props.tech.id ? props.state.research : null))
const progress = computed(() => {
  const r = running.value
  if (!r) return 0
  return Math.min(1, Math.max(0, (props.now - r.startedAt) / (r.endsAt - r.startedAt)))
})

const check = computed(() => checkResearch(props.state, props.tech.id))
const reason = computed(() => (check.value.ok ? null : check.value.reason))
const cost = computed(() => researchCost(props.tech, target.value))
const duration = computed(() => researchDuration(props.tech, target.value))
/** Ce que ce niveau ajoute à la puissance : rien, quand il demande la même Académie que le précédent. */
const power = computed(() => researchPower(props.tech, target.value) - researchPower(props.tech, level.value))

/** L'effet cumulé des niveaux déjà atteints : « +20 % », « −10 % », « +1 armée » ou « rang II ouvert ». */
const effectNow = computed(() => {
  const effect = props.tech.effect
  if (effect.kind === 'rank') return `rang ${rankNumeral(effect.rank)} ouvert`
  const total = effect.perLevel * level.value
  if (effect.kind === 'armies') return `+${plural(total, 'armée')} dehors`
  const percent = Math.round(total * 100)
  const faster = effect.kind === 'marchSpeed' || effect.kind === 'constructionSpeed' || effect.kind === 'training'
  return faster ? `−${percent} %` : `+${percent} %`
})
</script>

<template>
  <article class="plaque" :class="{ empty: locked, working: running, great }">
    <header class="plaque-head">
      <span class="plaque-icon" aria-hidden="true">{{ tech.icon }}</span>
      <div>
        <h3 class="plaque-name">{{ tech.name }}</h3>
        <p class="plaque-level">
          {{ great ? (level > 0 ? 'Grande recherche · faite' : 'Grande recherche') : `Niveau ${level} / ${tech.maxLevel}` }}
        </p>
      </div>
    </header>

    <p class="muted">{{ say(tech.description) }}.</p>
    <p v-if="level > 0 && !great">
      Effet actuel : <strong>{{ effectNow }}</strong>
    </p>

    <div class="plaque-foot">
      <div v-if="running" class="works" role="status">
        <div class="progress"><span class="progress-fill" :style="{ width: `${progress * 100}%` }"></span></div>
        <p class="works-label">Niveau {{ running.targetLevel }} en recherche · {{ formatDuration(running.endsAt - now) }}</p>
      </div>

      <p v-else-if="maxed" class="muted">{{ great ? `✓ ${effectNow}` : 'Niveau maximum atteint' }}</p>

      <template v-else>
        <CostList :cost="cost" :reserves="state.resources" :duration="duration" :power="power" />
        <p v-if="reason" class="reason">{{ say(reason) }}</p>
        <button class="btn" type="button" :disabled="!check.ok" @click="emit('research')">
          {{ great ? 'Lancer la grande recherche' : `Rechercher le niveau ${target}` }}
        </button>
      </template>
    </div>
  </article>
</template>

<style scoped>
/* La grande recherche du cercle : elle ouvre un rang, et le palier du Château. */
.plaque.great {
  border-color: var(--gilt);
  border-width: 2px;
}

.plaque.great.empty {
  border-style: dashed;
}
</style>
