<script setup lang="ts">
import { computed, ref } from 'vue'
import { FAMILIES, GEAR_MAX_LEVEL, GEAR_PIECES, SPECIALTIES, SPECIALTY_LEVELS, type Family, type GearPiece } from '../game/config'
import { checkCraft, gearCost, gearDuration, gearPower, getRace, getUnit, type GameState } from '../game/rules'
import CostList from './CostList.vue'
import { gearEffect, gearName, specialtyEffect } from './forge'
import { formatDuration } from './format'
import { unitPicture } from './unitPictures'
import { useSpeech } from './speech'

const say = useSpeech()

// La Forge : une arme et une armure par famille de troupes. On touche une pièce, et la barre du bas dit ce que donne son
// niveau suivant, son prix, et la fabrique. Au-dessus, le savoir-faire du peuple.
const props = defineProps<{ state: GameState; now: number }>()
const emit = defineEmits<{ craft: [family: Family, piece: GearPiece] }>()

const crafting = computed(() => props.state.crafting)
const progress = computed(() => {
  const c = crafting.value
  return c ? Math.min(1, Math.max(0, (props.now - c.startedAt) / Math.max(1, c.endsAt - c.startedAt))) : 0
})

const specialty = computed(() => SPECIALTIES[props.state.race])
const race = computed(() => getRace(props.state.race))

/** La pièce choisie : au départ, celle qu'on peut fabriquer, sinon la première. */
const pieces = FAMILIES.flatMap((family) => GEAR_PIECES.map((piece) => ({ family, piece })))
const chosen = ref(pieces.find(({ family, piece }) => checkCraft(props.state, family, piece).ok) ?? pieces[0])

const carries = (family: Family, piece: GearPiece) => specialty.value.piece === piece && specialty.value.families.includes(family)

const families = computed(() =>
  FAMILIES.map((family) => ({
    family,
    name: say(getUnit(family).name),
    picture: unitPicture(family, props.state.race),
    pieces: GEAR_PIECES.map((piece) => ({
      piece,
      name: gearName(family, piece),
      level: props.state.gear[family][piece],
      effect: gearEffect(piece, props.state.gear[family][piece]),
      special: carries(family, piece),
      forging: crafting.value?.family === family && crafting.value.piece === piece,
      ready: checkCraft(props.state, family, piece).ok,
    })),
  })),
)

/** Où en est le savoir-faire, pour chaque famille qui en profite ; null tant qu'aucune pièce ne le porte. */
const mastery = computed(() => {
  const { families, piece } = specialty.value
  const parts = families
    .map((family) => ({ name: say(getUnit(family).name), level: Math.min(SPECIALTY_LEVELS, props.state.gear[family][piece]) }))
    .filter(({ level }) => level > 0)
    .map(({ name, level }) => `${name} ${level}/${SPECIALTY_LEVELS}`)
  return parts.length ? `Aujourd’hui : ${parts.join(' · ')}` : null
})

/** Ce que donne le niveau suivant de la pièce choisie. */
const next = computed(() => {
  const { family, piece } = chosen.value
  const level = props.state.gear[family][piece]
  const target = level + 1
  const maxed = level >= GEAR_MAX_LEVEL
  const check = checkCraft(props.state, family, piece)
  return {
    name: gearName(family, piece),
    target,
    maxed,
    now: gearEffect(piece, level),
    // « +9 % → +12 % d’attaque » ; pour une première pièce, seulement « +3 % d’attaque ».
    step: level > 0 ? `${gearEffect(piece, level).replace(/ d.*$/, '')} → ${gearEffect(piece, target)}` : gearEffect(piece, target),
    cost: maxed ? {} : gearCost(piece, target),
    duration: maxed ? 0 : gearDuration(target),
    power: gearPower(target) - gearPower(level),
    reason: check.ok ? null : check.reason,
  }
})
</script>

<template>
  <section class="plaque forge" aria-labelledby="forge-title">
    <h3 id="forge-title" class="sr-only">Armes et armures</h3>
    <ul class="families" :aria-label="say('Pièces de la Forge')">
      <li v-for="row in families" :key="row.family" class="family">
        <p class="family-name"><img :src="row.picture" alt="" /> {{ row.name }}</p>
        <button
          v-for="item in row.pieces"
          :key="item.piece"
          type="button"
          class="piece"
          :class="{ forging: item.forging }"
          :aria-pressed="chosen.family === row.family && chosen.piece === item.piece"
          @click="chosen = { family: row.family, piece: item.piece }"
        >
          <span class="piece-name">{{ item.name }}{{ item.special ? ` ${specialty.icon}` : '' }}</span>
          <span class="piece-level">{{ item.level > 0 ? `niv. ${item.level} · ${item.effect}` : 'à forger' }}</span>
          <span v-if="item.ready" class="tab-dot"><span class="sr-only">(possible)</span></span>
        </button>
      </li>
    </ul>

    <div class="specialty">
      <p>
        <span aria-hidden="true">{{ specialty.icon }}</span> <strong>{{ specialty.name }}</strong>, le savoir-faire des {{ race.name }}
      </p>
      <p class="muted">
        {{ specialty.description }}. Il grandit avec chaque pièce marquée {{ specialty.icon }}, jusqu’à son niveau {{ SPECIALTY_LEVELS }} :
        {{ specialtyEffect(state.race, 1) }}.
      </p>
      <p v-if="mastery" class="special">{{ mastery }}</p>
    </div>

    <details>
      <summary>À savoir</summary>
      <p class="muted">
        Une pièce finie équipe aussitôt toutes les troupes de sa famille, de tous les rangs, même en campagne, et les troupes de ton peuple
        qui se battent comme elles. Elle vaut contre les monstres comme contre les autres joueurs. Les héros ont leur propre équipement. Une
        bataille déjà commencée garde les armures du départ.
      </p>
    </details>

    <!-- La pièce choisie, collée en bas du panneau : ce que donne son niveau suivant, son prix et son bouton -->
    <div class="action-bar">
      <div v-if="crafting" class="works" role="status">
        <div class="progress"><span class="progress-fill" :style="{ width: `${progress * 100}%` }"></span></div>
        <p class="works-label">
          {{ gearName(crafting.family, crafting.piece) }}, niveau {{ crafting.targetLevel }} · {{ formatDuration(crafting.endsAt - now) }}
        </p>
      </div>
      <div v-else class="action-info">
        <p class="chosen">
          <strong>{{ next.name }}</strong> : {{ next.maxed ? `${next.now}, niveau maximum` : next.step }}
        </p>
        <CostList v-if="!next.maxed" :cost="next.cost" :reserves="state.resources" :duration="next.duration" :power="next.power" />
        <p v-if="next.reason && !next.maxed" class="reason">{{ say(next.reason) }}</p>
      </div>
      <button
        v-if="!next.maxed && !crafting"
        class="btn"
        type="button"
        :disabled="next.reason !== null"
        @click="emit('craft', chosen.family, chosen.piece)"
      >
        Forger le niveau {{ next.target }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.specialty {
  padding: 0.5rem 0.7rem;
  border-left: 3px solid var(--gilt);
  background: var(--stone-raised);
  border-radius: 4px;
}

.families {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

/* Une famille : son nom, puis son arme et son armure côte à côte. */
.family {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.35rem;
}

.family-name {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-weight: 700;
}

.family-name img {
  width: 1.6rem;
  height: 2rem;
  object-fit: contain;
}

.piece {
  position: relative;
  min-height: var(--touch);
  padding: 0.4rem 0.55rem;
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  border: 1px solid var(--seam);
  border-radius: var(--radius);
  background: var(--stone);
  color: var(--parchment);
  font: 600 0.85rem/1.25 var(--font-body);
  text-align: left;
  cursor: pointer;
}

.piece[aria-pressed='true'] {
  border-color: var(--gilt);
  background: var(--stone-raised);
}

/* La pièce sur l'enclume. */
.piece.forging {
  border-style: dashed;
  border-color: var(--gilt);
}

.piece-level {
  color: var(--faded);
  font-size: 0.78rem;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}

.piece .tab-dot {
  position: absolute;
  top: 0.4rem;
  right: 0.4rem;
}

.special {
  color: var(--gilt);
  font-size: 0.875rem;
}
</style>
