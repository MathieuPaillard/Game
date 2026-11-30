<script setup lang="ts">
import { computed } from 'vue'
import {
  ATTRIBUTES,
  HERO_MAX_LEVEL,
  RAGE_MAX,
  RAGE_PER_ROUND,
  RESOURCES,
  RESOURCE_IDS,
  SKILL_MAX_LEVEL,
  type AttributeId,
  type HeroDef,
} from '../game/config'
import {
  attributePoints,
  checkAttribute,
  checkRecruit,
  checkSkill,
  getHero,
  getUnit,
  heroArmy,
  heroAttributes,
  heroFighting,
  heroResting,
  heroSteadiness,
  noAttributes,
  skillPoints,
  skillPower,
  xpToNextLevel,
  type GameState,
  type Hero,
} from '../game/rules'
import { formatAmount, formatDuration } from './format'
import { heroWords, statLines } from './stats'
import { armyStatusText } from './world'

// La plaque d'un héros : à recruter, ou déjà à ton service, avec son expérience, sa force au combat,
// sa compétence active, ses attributs et ses compétences.
const props = defineProps<{ hero: HeroDef; state: GameState; now: number }>()
const emit = defineEmits<{ recruit: []; learn: [skill: string]; raise: [attribute: AttributeId] }>()

const recruited = computed(() => getHero(props.state, props.hero.id))
const locked = computed(() => !recruited.value && props.state.levels.castle < props.hero.castleLevel)
const army = computed(() => heroArmy(props.state, props.hero.id))
const points = computed(() => (recruited.value ? skillPoints(recruited.value) : 0))
const attributesLeft = computed(() => (recruited.value ? attributePoints(recruited.value) : 0))
const maxed = computed(() => recruited.value?.level === HERO_MAX_LEVEL)
const nextXp = computed(() => (recruited.value ? xpToNextLevel(recruited.value.level) : 0))
const progress = computed(() => {
  const hero = recruited.value
  if (!hero) return 0
  return maxed.value ? 1 : Math.min(1, hero.xp / nextXp.value)
})
/** Blessé : le temps qu'il lui faut encore pour se remettre. */
const rest = computed(() => {
  const hero = recruited.value
  return hero && hero.restUntil !== null && heroResting(props.state, hero.id, props.now) ? hero.restUntil - props.now : null
})

// Le héros tel qu'il est (ou tel qu'il arrivera, s'il n'est pas encore recruté).
const shown = computed<Hero>(
  () => recruited.value ?? { id: props.hero.id, level: 1, xp: 0, skills: {}, attributes: noAttributes(), restUntil: null },
)
const fighting = computed(() => heroFighting(shown.value))
const stats = computed(() => statLines({ family: fighting.value.family, stats: fighting.value.stats }))
const familyName = computed(() => getUnit(props.hero.family).name)
const words = computed(() => heroWords(props.hero))
const power = computed(() => skillPower(shown.value))
const steadiness = computed(() => heroSteadiness(shown.value))
/** Le nombre de manches pour remplir sa rage. */
const rageRounds = Math.ceil(RAGE_MAX / RAGE_PER_ROUND)

const attributes = computed(() => {
  const values = heroAttributes(shown.value)
  return ATTRIBUTES.map((attribute) => ({
    attribute,
    value: values[attribute.id],
    canRaise: recruited.value !== undefined && checkAttribute(props.state, props.hero.id, attribute.id).ok,
  }))
})

const recruitCheck = computed(() => checkRecruit(props.state, props.hero.id))
const cost = computed(() =>
  RESOURCE_IDS.filter((id) => props.hero.cost[id]).map((id) => ({ id, amount: props.hero.cost[id] ?? 0 })),
)

const skills = computed(() =>
  props.hero.skills.map((skill) => ({
    skill,
    level: recruited.value?.skills[skill.id] ?? 0,
    canLearn: recruited.value !== undefined && checkSkill(props.state, props.hero.id, skill.id).ok,
  })),
)

const percent = (share: number) => `${Math.round(share * 100)} %`
</script>

<template>
  <article class="plaque" :class="{ empty: locked, working: army }">
    <header class="plaque-head">
      <span class="plaque-icon" aria-hidden="true">{{ hero.icon }}</span>
      <div>
        <h3 class="plaque-name">{{ hero.name }}</h3>
        <p class="plaque-level">
          {{ hero.title }}<template v-if="recruited"> · Niveau {{ recruited.level }}</template>
        </p>
      </div>
    </header>

    <p class="muted">{{ hero.description }}</p>

    <div v-if="recruited" class="works">
      <div
        class="progress"
        role="progressbar"
        :aria-valuenow="Math.round(progress * 100)"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-label="Expérience"
      >
        <span class="progress-fill" :style="{ width: `${progress * 100}%` }"></span>
      </div>
      <p class="works-label">
        <template v-if="maxed">Niveau maximum</template>
        <template v-else>
          Expérience : {{ formatAmount(recruited.xp) }} / {{ formatAmount(nextXp) }} pour le niveau
          {{ recruited.level + 1 }}
        </template>
      </p>
      <p>
        <template v-if="army">Mène une armée · {{ armyStatusText(state, army) }}</template>
        <template v-else>À la cité, prêt à mener une armée.</template>
      </p>
      <p v-if="rest !== null" class="hurt">
        <span aria-hidden="true">🤕</span> Blessé{{ words.e }} : {{ words.il }} se remet encore {{ formatDuration(rest) }}.
        {{ words.Il }} peut mener une armée, mais ne se bat pas en personne.
      </p>
    </div>

    <section class="block" aria-label="Au combat">
      <h4 class="block-title">Au combat, en personne</h4>
      <p>
        Se bat comme les {{ familyName }} : <span aria-hidden="true">⚔️</span> {{ formatAmount(fighting.attack) }}
        d’attaque, <span aria-hidden="true">❤️</span> {{ formatAmount(fighting.health) }} de vie<template
          v-if="!recruited"
        > (au niveau 1)</template>.
      </p>
      <ul class="stats" aria-label="Ses caractéristiques">
        <li v-for="line in stats" :key="line">{{ line }}</li>
      </ul>
    </section>

    <section class="block active" aria-label="Compétence active">
      <p>
        <span class="skill-icon" aria-hidden="true">{{ hero.active.icon }}</span>
        <strong>{{ hero.active.name }}</strong>
        <span class="muted"> · compétence active</span>
      </p>
      <p>{{ hero.active.description }}</p>
      <p class="muted">
        Sa rage se remplit en {{ rageRounds }} manches de combat ; pleine, elle déclenche sa compétence.<template
          v-if="power > 1"
        >
          Son Esprit la rend {{ percent(power - 1) }} plus puissante.</template
        >
      </p>
    </section>

    <section class="block" aria-label="Attributs">
      <h4 class="block-title">Attributs</h4>
      <p v-if="attributesLeft > 0" class="points">
        {{ attributesLeft }} point{{ attributesLeft > 1 ? 's' : '' }} d’attribut à placer.
      </p>
      <ul class="skills">
        <li v-for="item in attributes" :key="item.attribute.id" class="skill">
          <span class="skill-icon" aria-hidden="true">{{ item.attribute.icon }}</span>
          <div class="skill-text">
            <p>
              <strong>{{ item.attribute.name }}</strong> {{ item.value }}
            </p>
            <p class="muted">{{ item.attribute.description }}</p>
          </div>
          <button
            v-if="item.canRaise"
            class="btn learn"
            type="button"
            :aria-label="`Ajouter un point de ${item.attribute.name}`"
            @click="emit('raise', item.attribute.id)"
          >
            +1
          </button>
        </li>
      </ul>
      <p v-if="steadiness > 0" class="muted">Son armée perd {{ percent(steadiness) }} de moral en moins.</p>
    </section>

    <section class="block" aria-label="Compétences">
      <h4 class="block-title">Compétences</h4>
      <p v-if="points > 0" class="points">{{ points }} point{{ points > 1 ? 's' : '' }} de compétence à placer.</p>
      <ul class="skills">
        <li v-for="item in skills" :key="item.skill.id" class="skill">
          <span class="skill-icon" aria-hidden="true">{{ item.skill.icon }}</span>
          <div class="skill-text">
            <p>
              <strong>{{ item.skill.name }}</strong>
              <span v-if="recruited" class="muted"> · {{ item.level }} / {{ SKILL_MAX_LEVEL }}</span>
            </p>
            <p class="muted">{{ item.skill.description }}</p>
          </div>
          <button
            v-if="item.canLearn"
            class="btn learn"
            type="button"
            :aria-label="`Apprendre ${item.skill.name}`"
            @click="emit('learn', item.skill.id)"
          >
            +1
          </button>
        </li>
      </ul>
    </section>

    <div v-if="!recruited" class="plaque-foot">
      <ul class="cost" aria-label="Coût">
        <li v-for="item in cost" :key="item.id" :class="{ short: state.resources[item.id] < item.amount }">
          <span aria-hidden="true">{{ RESOURCES[item.id].icon }}</span>
          {{ formatAmount(item.amount) }}
          <span class="sr-only">{{ RESOURCES[item.id].name }}</span>
        </li>
      </ul>
      <p v-if="!recruitCheck.ok" class="reason">{{ recruitCheck.reason }}</p>
      <button class="btn" type="button" :disabled="!recruitCheck.ok" @click="emit('recruit')">Recruter</button>
    </div>
  </article>
</template>

<style scoped>
.points {
  color: var(--gilt);
  font-weight: 700;
}

.hurt {
  color: var(--ember);
}

.block {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.block-title {
  margin: 0;
  font-size: 0.8rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--faded);
}

.active {
  padding: 0.6rem 0.75rem;
  border: 1px solid var(--gilt);
  border-radius: 0.5rem;
  background: color-mix(in srgb, var(--gilt) 8%, transparent);
}

.stats {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.75rem;
  font-size: 0.9rem;
}

.skills {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.skill {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.skill-icon {
  flex: none;
  width: 1.75rem;
  font-size: 1.3rem;
  text-align: center;
}

.skill-text {
  flex: 1;
  min-width: 0;
  font-size: 0.95rem;
}

.learn {
  flex: none;
  min-width: 2.75rem;
  padding-inline: 0.6rem;
}
</style>
