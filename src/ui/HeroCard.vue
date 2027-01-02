<script setup lang="ts">
import { heroPicture } from './heroPictures'
import { computed } from 'vue'
import { ATTRIBUTES, HERO_MAX_LEVEL, RAGE_MAX, SLOTS, type AttributeId, type HeroDef, type SlotId } from '../game/config'
import {
  bossOf,
  attributePoints,
  checkAttribute,
  checkRecruit,
  commandAt,
  getHero,
  getItemKind,
  getUnit,
  heroArmy,
  heroAttributes,
  heroFighting,
  heroResting,
  heroSteadiness,
  itemAttributes,
  noAttributes,
  ragePerRound,
  skillPower,
  xpToNextLevel,
  type GameState,
  type Hero,
  type Item,
} from '../game/rules'
import { of, plural } from '../game/words'
import HeroTalents from './HeroTalents.vue'
import ItemLine from './ItemLine.vue'
import { attributesText, formatAmount, formatDuration } from './format'
import { heroWords, statLines } from './stats'
import { armyStatusText } from './world'
import CostList from './CostList.vue'
import { useSpeech } from './speech'

const say = useSpeech()

// La plaque d'un héros : à recruter, ou déjà à ton service, avec son expérience, sa force au combat,
// sa compétence active, ses attributs, ses talents et son équipement.
const props = defineProps<{ hero: HeroDef; state: GameState; now: number }>()
const emit = defineEmits<{
  recruit: []
  learn: [talent: string]
  raise: [attribute: AttributeId]
  equip: [item: number]
  unequip: [slot: SlotId]
}>()

const recruited = computed(() => getHero(props.state, props.hero.id))
const locked = computed(() => !recruited.value && props.state.levels.castle < props.hero.castleLevel)
const army = computed(() => heroArmy(props.state, props.hero.id))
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
  () =>
    recruited.value ?? {
      id: props.hero.id,
      level: 1,
      xp: 0,
      talents: {},
      attributes: noAttributes(),
      restUntil: null,
      equipment: {},
      formation: null,
      trophies: [],
    },
)
const fighting = computed(() => heroFighting(shown.value))
const stats = computed(() => statLines({ family: fighting.value.family, stats: fighting.value.stats }))
const familyName = computed(() => say(getUnit(props.hero.family).name))
/** Les troupes qu'il peut mener, aujourd'hui et au niveau suivant. */
const command = computed(() => commandAt(props.state, shown.value))
const nextCommand = computed(() =>
  shown.value.level < HERO_MAX_LEVEL ? commandAt(props.state, { ...shown.value, level: shown.value.level + 1 }) : null,
)
const words = computed(() => heroWords(props.hero))
const power = computed(() => skillPower(shown.value))
const steadiness = computed(() => heroSteadiness(shown.value))
/** Le nombre de manches pour remplir sa rage. */
const rageRounds = computed(() => Math.ceil(RAGE_MAX / ragePerRound(shown.value)))

const trophies = computed(() => shown.value.trophies.flatMap((id) => bossOf(id) ?? []))

const attributes = computed(() => {
  const values = heroAttributes(shown.value)
  // Ce que lui apporte son équipement, attribut par attribut.
  const worn = noAttributes()
  for (const item of Object.values(shown.value.equipment)) {
    if (!item) continue
    const bonus = itemAttributes(item)
    for (const attribute of ATTRIBUTES) worn[attribute.id] += bonus[attribute.id]
  }
  return ATTRIBUTES.map((attribute) => ({
    attribute,
    value: values[attribute.id],
    worn: worn[attribute.id],
    canRaise: recruited.value !== undefined && checkAttribute(props.state, props.hero.id, attribute.id).ok,
  }))
})

/** Les points d'un objet, pour classer ceux du coffre. */
const worth = (item: Item) => Object.values(itemAttributes(item)).reduce((sum, points) => sum + points, 0)
// Son équipement : un objet par emplacement, et ceux du coffre qui pourraient y aller. Il se change à la cité.
const atHome = computed(() => recruited.value !== undefined && !army.value)
const slots = computed(() =>
  SLOTS.map((slot) => ({
    slot,
    item: recruited.value?.equipment[slot.id] ?? null,
    choices: props.state.items.filter((item) => getItemKind(item.kind).slot === slot.id).sort((a, b) => worth(b) - worth(a)),
  })),
)

/** Recruté avant que chaque peuple n'ait ses héros : il reste. */
const mercenary = computed(() => recruited.value !== undefined && props.hero.race !== (props.state.race ?? 'humans'))
const recruitCheck = computed(() => checkRecruit(props.state, props.hero.id))

const percent = (share: number) => `${Math.round(share * 100)} %`
</script>

<template>
  <article class="plaque" :class="{ empty: locked, working: army }">
    <header class="plaque-head">
      <img class="figure" :class="{ locked: !recruited }" :src="heroPicture(hero.id)" alt="" />
      <div>
        <h3 class="plaque-name">{{ hero.name }}</h3>
        <p class="plaque-level">
          {{ hero.title }}<template v-if="recruited"> · Niveau {{ recruited.level }}</template>
        </p>
      </div>
    </header>

    <p class="muted">{{ hero.description }}</p>
    <p v-if="mercenary" class="hint">🤝 Mercenaire : {{ words.il }} vient d’un autre peuple, et reste à ton service.</p>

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

    <section class="block" aria-label="Commandement">
      <h4 class="block-title">Commandement</h4>
      <p>
        <span aria-hidden="true">📣</span> Mène jusqu’à <strong>{{ formatAmount(command) }} troupes</strong
        ><template v-if="nextCommand !== null"> ({{ formatAmount(nextCommand) }} au niveau {{ shown.level + 1 }})</template>.
      </p>
      <p class="muted">Grandit aussi {{ say('avec ton Château') }}, la recherche Autorité et ses talents.</p>
    </section>

    <section class="block" aria-label="Au combat">
      <h4 class="block-title">Au combat, en personne</h4>
      <p>
        Se bat comme les {{ familyName }} : <span aria-hidden="true">⚔️</span> {{ formatAmount(fighting.attack) }} d’attaque,
        <span aria-hidden="true">❤️</span> {{ formatAmount(fighting.health) }} de vie<template v-if="!recruited"> (au niveau 1)</template>.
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
        Sa rage se remplit en {{ rageRounds }} manches de combat ; pleine, elle déclenche sa compétence.<template v-if="power > 1">
          Son Esprit et ses talents la rendent {{ percent(power - 1) }} plus puissante.</template
        >
      </p>
    </section>

    <section class="block" aria-label="Attributs">
      <h4 class="block-title">Attributs</h4>
      <p v-if="attributesLeft > 0" class="points">{{ plural(attributesLeft, 'point') }} d’attribut à placer.</p>
      <ul class="skills">
        <li v-for="item in attributes" :key="item.attribute.id" class="skill">
          <span class="skill-icon" aria-hidden="true">{{ item.attribute.icon }}</span>
          <div class="skill-text">
            <p>
              <strong>{{ item.attribute.name }}</strong> {{ item.value
              }}<span v-if="item.worn > 0" class="muted"> (dont +{{ item.worn }} de son équipement)</span>
            </p>
            <p class="muted">{{ item.attribute.description }}</p>
          </div>
          <button
            v-if="item.canRaise"
            class="btn learn"
            type="button"
            :aria-label="`Ajouter un point ${of(item.attribute.name)}`"
            @click="emit('raise', item.attribute.id)"
          >
            +1
          </button>
        </li>
      </ul>
      <p v-if="steadiness > 0" class="muted">Son armée perd {{ percent(steadiness) }} de moral en moins.</p>
    </section>

    <section v-if="trophies.length" class="block" aria-label="Trophées">
      <h4 class="block-title">Trophées des boss</h4>
      <ul class="skills">
        <li v-for="boss in trophies" :key="boss.id" class="skill">
          <span class="skill-icon" aria-hidden="true">{{ boss.trophy.icon }}</span>
          <div class="skill-text">
            <p>
              <strong>{{ boss.trophy.name }}</strong>
            </p>
            <p class="muted">{{ attributesText(boss.trophy.attributes) }}, déjà dans ses attributs</p>
          </div>
        </li>
      </ul>
    </section>

    <HeroTalents :hero="shown" :state="state" @learn="(talent) => emit('learn', talent)" />

    <section v-if="recruited" class="block" aria-label="Équipement">
      <h4 class="block-title">Équipement</h4>
      <ul class="slots">
        <li v-for="entry in slots" :key="entry.slot.id" class="slot">
          <p class="slot-name">
            <span aria-hidden="true">{{ entry.slot.icon }}</span> {{ entry.slot.name }}
          </p>
          <ItemLine v-if="entry.item" :item="entry.item">
            <button
              v-if="atHome"
              class="btn btn-small"
              type="button"
              :aria-label="`Retirer : ${entry.slot.name}`"
              @click="emit('unequip', entry.slot.id)"
            >
              Retirer
            </button>
          </ItemLine>
          <p v-else class="muted">{{ entry.slot.empty }}</p>
          <details v-if="entry.choices.length && atHome" class="choices">
            <summary>Dans le coffre ({{ entry.choices.length }})</summary>
            <ul class="choice-list">
              <li v-for="item in entry.choices" :key="item.id">
                <ItemLine :item="item">
                  <button class="btn btn-small" type="button" @click="emit('equip', item.id)">Équiper</button>
                </ItemLine>
              </li>
            </ul>
          </details>
        </li>
      </ul>
      <p v-if="!atHome" class="reason">Dehors avec une armée : son équipement se change à la cité.</p>
    </section>

    <div v-if="!recruited" class="plaque-foot">
      <CostList :cost="hero.cost" :reserves="state.resources" />
      <p v-if="!recruitCheck.ok" class="reason">{{ say(recruitCheck.reason) }}</p>
      <button class="btn" type="button" :disabled="!recruitCheck.ok" @click="emit('recruit')">Recruter</button>
    </div>
  </article>
</template>

<style scoped>
.figure {
  flex: none;
  width: 9rem;
  height: 9rem;
}

.figure.locked {
  opacity: 0.75;
}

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

.slots,
.choice-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.slot {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.slot-name {
  font-size: 0.85rem;
  color: var(--faded);
}

.choices summary {
  cursor: pointer;
  color: var(--gilt);
  font-size: 0.9rem;
  padding-block: 0.2rem;
}

.choice-list {
  margin-top: 0.35rem;
}
</style>
