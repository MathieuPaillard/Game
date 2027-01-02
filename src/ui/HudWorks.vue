<script setup lang="ts">
import { computed, ref } from 'vue'
import { drumsText } from './spells'
import { DRAGON_EGG_ICON, type BuildingId } from '../game/config'
import {
  checkFinish,
  constructionOf,
  currentQuest,
  getBuilding,
  getSpell,
  getTech,
  getUnit,
  inCare,
  maxConstructions,
  workInProgress,
  type GameState,
} from '../game/rules'
import { plural } from '../game/words'
import { conditionName, damagedOf } from './damage'
import { gearName } from './forge'
import { formatClock, formatDuration } from './format'
import { scoutGoalText } from './scouting'
import { useSpeech } from './speech'

const say = useSpeech()

// Ce qui est en cours dans la cité, en haut à gauche de l'écran : une étiquette qui le résume (dépliée, une étiquette par
// travail, qui ouvre son bâtiment), les chantiers libres, et en mode d'essai « Tout terminer ». Leur allure, celle des
// étiquettes de l'écran (`.hud-chip`), est dans GameScreen.
const props = defineProps<{ state: GameState; now: number }>()
const emit = defineEmits<{ open: [building: BuildingId]; finish: [] }>()

/** Ce qu'on répare en ce moment. */
const repairs = computed(() => damagedOf(props.state, props.now).filter((one) => one.repair))

/** Ce qui est en cours dans la cité : chaque étiquette ouvre le bâtiment concerné. */
const activities = computed(() => {
  const state = props.state
  const list: { key: string; icon: string; label: string; endsAt: number; building: BuildingId }[] = []
  for (const works of state.constructions) {
    const building = getBuilding(works.building)
    list.push({
      key: `build-${building.id}`,
      icon: `🔨${building.icon}`,
      label: `${say(building.name)} : niveau ${works.targetLevel} en construction`,
      endsAt: works.endsAt,
      building: building.id,
    })
  }
  if (state.research) {
    const tech = getTech(state.research.tech)
    list.push({
      key: 'research',
      icon: `📜${tech.icon}`,
      label: `Recherche : ${tech.name}`,
      endsAt: state.research.endsAt,
      building: 'academy',
    })
  }
  for (const training of state.trainings) {
    const unit = getUnit(training.unit)
    list.push({
      key: `train-${unit.id}`,
      icon: `⚔️${unit.icon}`,
      label: `Entraînement : ${say(unit.name)} +${training.count}`,
      endsAt: training.endsAt,
      building: 'barracks',
    })
  }
  // La pièce sur l'enclume de la Forge.
  if (state.crafting) {
    const { family, piece, targetLevel, endsAt } = state.crafting
    list.push({
      key: 'craft',
      icon: '⚒️',
      label: `${say('Forge')} : ${gearName(family, piece)}, niveau ${targetLevel}`,
      endsAt,
      building: 'forge',
    })
  }
  // Les blessés en soins à l'hôpital.
  const care = workInProgress(state, { kind: 'healing' }, props.now)
  if (care) {
    list.push({
      key: 'healing',
      icon: '🏥🩹',
      label: `Soins : ${plural(inCare(state), 'blessé')}`,
      endsAt: care.endsAt,
      building: 'hospital',
    })
  }
  // Les réparations payées.
  for (const { id, repair } of repairs.value) {
    list.push({
      key: `repair-${id}`,
      icon: '🧱',
      label: `Réparation : ${conditionName(state.race, id)}`,
      endsAt: props.now + (repair?.left ?? 0),
      building: id === 'garrison' ? 'barracks' : id,
    })
  }
  // L'œuf de dragon qui éclôt.
  const hatchAt = state.dragon?.stage === 'hatching' ? state.dragon.hatchAt : null
  if (hatchAt !== null && hatchAt !== undefined) {
    list.push({
      key: 'dragon-hatch',
      icon: DRAGON_EGG_ICON,
      label: 'Éclosion du dragon',
      endsAt: hatchAt,
      building: 'dragonRoost',
    })
  }
  for (const active of state.spells) {
    const spell = getSpell(active.spell)
    list.push({
      key: `spell-${spell.id}`,
      icon: `🪄${spell.icon}`,
      label: `Sort en cours : ${spell.name}${drumsText(active)}`,
      endsAt: active.endsAt,
      building: 'mageTower',
    })
  }
  // Les éclaireurs dehors, jusqu'à leur retour au Relais.
  for (const scout of state.scouts) {
    list.push({
      key: `scout-${scout.id}`,
      icon: scout.target.type === 'point' ? '🔭' : '🔍',
      label: `Éclaireur : ${scoutGoalText(scout.target, scout.place)}`,
      endsAt: scout.returnAt,
      building: 'scoutRelay',
    })
  }
  return list
})

/** Les travaux tiennent en une étiquette, qui se déplie en liste d'un toucher. */
const worksOpen = ref(false)

/**
 * Le résumé des travaux : les chantiers occupés sur ceux de la cité, les entraînements, la recherche, la Forge, les soins,
 * l'éclosion et les sorts, puis la fin la plus proche.
 */
const works = computed(() => {
  const state = props.state
  const parts: { icon: string; count: string; words: string }[] = []
  const slots = maxConstructions(state)
  if (state.constructions.length) {
    parts.push({
      icon: '🔨',
      count: `${state.constructions.length}/${slots}`,
      words: `${plural(state.constructions.length, 'chantier')} sur ${slots}`,
    })
  }
  if (state.trainings.length)
    parts.push({ icon: '⚔️', count: `${state.trainings.length}`, words: plural(state.trainings.length, 'entraînement') })
  if (state.research) parts.push({ icon: '📜', count: '', words: 'une recherche' })
  if (state.crafting) parts.push({ icon: '⚒️', count: '', words: say('une pièce à la Forge') })
  if (workInProgress(state, { kind: 'healing' }, props.now)) parts.push({ icon: '🩹', count: '', words: 'des soins' })
  if (repairs.value.length) parts.push({ icon: '🧱', count: `${repairs.value.length}`, words: plural(repairs.value.length, 'réparation') })
  if (state.dragon?.stage === 'hatching') parts.push({ icon: DRAGON_EGG_ICON, count: '', words: 'une éclosion' })
  if (state.spells.length) parts.push({ icon: '🪄', count: `${state.spells.length}`, words: plural(state.spells.length, 'sort') })
  if (state.scouts.length) parts.push({ icon: '🔭', count: `${state.scouts.length}`, words: plural(state.scouts.length, 'éclaireur') })
  const soonest = Math.min(...activities.value.map((activity) => activity.endsAt))
  return { parts, soonest, words: parts.map((part) => part.words).join(', ') }
})

/** Les chantiers libres : la cité peut lancer une construction de plus. */
const freeSlots = computed(() => maxConstructions(props.state) - props.state.constructions.length)

/** Un chantier libre, touché : le bâtiment que demande l'objectif, sinon le Château. */
function openFreeSlot() {
  const goal = currentQuest(props.state)?.goal
  const id: BuildingId = goal?.kind === 'building' && !constructionOf(props.state, goal.building) ? goal.building : 'castle'
  emit('open', id)
}

// Le mode d'essai : quelque chose à achever tout de suite ?
const canFinish = computed(() => checkFinish(props.state).ok)
</script>

<template>
  <div v-if="activities.length || freeSlots > 0 || (state.trial && canFinish)" class="hud-works">
    <button
      v-if="activities.length"
      type="button"
      class="hud-chip works-chip"
      :aria-expanded="worksOpen"
      :aria-label="`En cours : ${works.words}. Le prochain finit dans ${formatDuration(works.soonest - now)}`"
      @click="worksOpen = !worksOpen"
    >
      <span v-for="part in works.parts" :key="part.icon" class="works-part" aria-hidden="true">
        {{ part.icon }}<span v-if="part.count" class="works-count">{{ part.count }}</span>
      </span>
      <span class="tag" aria-hidden="true">{{ formatClock(works.soonest - now) }}</span>
      <span class="tag" aria-hidden="true">{{ worksOpen ? '▴' : '▾' }}</span>
    </button>
    <button v-if="freeSlots > 0" type="button" class="hud-chip free-slot" @click="openFreeSlot">
      <span aria-hidden="true">＋</span>
      <span class="text">{{ freeSlots > 1 ? `${freeSlots} chantiers sont libres` : 'Un chantier est libre' }}</span>
    </button>
    <!-- Le mode d'essai : achever tout de suite les chantiers, recherches, entraînements, soins et l'éclosion -->
    <button v-if="state.trial && canFinish" type="button" class="hud-chip trial-finish" @click="emit('finish')">
      <span aria-hidden="true">⏩</span>
      <span class="text">Tout terminer</span>
    </button>
  </div>
  <ul v-if="worksOpen && activities.length" class="activities" aria-label="En cours dans la cité">
    <li v-for="activity in activities" :key="activity.key">
      <button
        type="button"
        class="hud-chip"
        :aria-label="`${activity.label}, encore ${formatDuration(activity.endsAt - now)}`"
        :title="activity.label"
        @click="emit('open', activity.building)"
      >
        <span aria-hidden="true">{{ activity.icon }}</span>
        <span class="tag">{{ formatClock(activity.endsAt - now) }}</span>
      </button>
    </li>
  </ul>
</template>

<style scoped>
/* Les travaux : leur résumé, les chantiers libres, et « Tout terminer » en mode d'essai se rangent dans la colonne de gauche
   de l'écran de jeu, comme ses autres étiquettes. */
.hud-works {
  display: contents;
}

.works-part {
  display: inline-flex;
  align-items: center;
  gap: 0.15rem;
  white-space: nowrap;
}

.works-count {
  font-variant-numeric: tabular-nums;
}

/* Un chantier libre : une étiquette dorée en pointillés, qui invite à bâtir. */
.hud-chip.free-slot {
  color: var(--gilt);
  border: 1px dashed var(--gilt);
}

/* « Tout terminer », en mode d'essai : une étiquette dorée. */
.hud-chip.trial-finish {
  color: var(--gilt);
  border-color: var(--gilt);
}

.activities {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  max-width: 100%;
}
</style>
