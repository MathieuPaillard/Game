<script setup lang="ts">
// Une cité voisine : celle d'un autre joueur, sur la grande carte. On voit qui y vit, son Château et sa guilde, et
// combien de temps une armée mettrait à y aller. Dès le Château 10, on peut l'attaquer : une nouvelle armée part de la
// cité, ou une armée déjà dehors y marche. Le serveur joue la bataille à l'arrivée de l'armée.
import { computed, reactive, ref } from 'vue'
import type { WarRequest } from '../game/actions'
import { STARVATION_ATTACK_MALUS, UNIT_IDS, WAR_CASTLE_LEVEL, WAR_PLUNDER_SHARE, WAR_RESPITE_SECONDS, type Army, type HeroId } from '../game/config'
import {
  armySize,
  checkDragon,
  checkWarMarch,
  checkWarOrder,
  dragonLevel,
  getHeroDef,
  getUnit,
  heroArmy,
  heroResting,
  marchDuration,
  timeUntilFamine,
  type GameState,
} from '../game/rules'
import type { Neighbour } from './api'
import CountPicker from './CountPicker.vue'
import ManaList from './ManaList.vue'
import { formatAmount, formatDuration } from './format'
import { restingMana, tired } from './mana'
import { heroWords } from './stats'
import { STATUS_ICONS, armyStatusText } from './world'

const props = defineProps<{
  state: GameState
  now: number
  city: Neighbour
  /** La guilde du joueur (null : sans guilde, ou sans compte). */
  guild: number | null
}>()
const emit = defineEmits<{ attack: [request: WarRequest] }>()

/** Une cité de sa propre guilde. */
const allied = computed(() => props.city.guild !== null && props.city.guild.id === props.guild)
const place = computed(() => ({ x: props.city.x, y: props.city.y }))

/** Ce qui empêche d'attaquer cette cité, quelles que soient les troupes : la guilde, les débutants. */
const sheltered = computed(() => {
  if (allied.value) return 'C’est une cité de ta guilde : on ne s’attaque pas entre membres.'
  if (props.city.castle < WAR_CASTLE_LEVEL) {
    return `Cette cité est encore à l’abri des attaques : son Château n’a pas atteint le niveau ${WAR_CASTLE_LEVEL}.`
  }
  if (props.state.levels.castle < WAR_CASTLE_LEVEL) {
    return `Il te faut le Château niveau ${WAR_CASTLE_LEVEL} pour attaquer un autre joueur : d’ici là, on ne t’attaque pas non plus.`
  }
  return null
})

/** Tes armées qui marchent déjà sur cette cité, et quand elles arriveront. */
const marching = computed(() =>
  props.state.armies
    .filter((army) => army.war?.target.account === props.city.id)
    .map((army) => ({ id: army.id, size: armySize(army.troops), left: Math.max(0, army.war!.arriveAt - props.now) })),
)

// --- La nouvelle armée : toutes les troupes de la cité, et un héros libre à sa tête ---

const freeHeroes = computed(() =>
  props.state.heroes
    .filter((recruited) => !heroArmy(props.state, recruited.id))
    .map((recruited) => ({
      id: recruited.id,
      level: recruited.level,
      def: getHeroDef(recruited.id),
      words: heroWords(getHeroDef(recruited.id)),
      rest: recruited.restUntil !== null && heroResting(props.state, recruited.id, props.now) ? recruited.restUntil - props.now : null,
    })),
)
const hero = ref<HeroId | null>(freeHeroes.value[0]?.id ?? null)
const chosenHero = computed(() => freeHeroes.value.find((h) => h.id === hero.value) ?? null)
const selection = reactive<Army>({ ...props.state.troops })
const dragon = computed(() => {
  if (props.state.dragon?.stage !== 'grown') return null
  const check = checkDragon(props.state)
  return { level: dragonLevel(props.state), ok: check.ok, reason: check.ok ? null : check.reason }
})
const withDragon = ref(checkDragon(props.state).ok)
const takeDragon = computed(() => withDragon.value && dragon.value?.ok === true)
const available = computed(() => UNIT_IDS.filter((id) => props.state.troops[id] > 0))
const sentCount = computed(() => armySize({ ...selection }))
const sentMana = computed(() => tired(restingMana({ ...selection }, props.state.garrisonMana, props.now)))

/** Le temps de marche depuis sa cité, montagnes contournées, avec le héros choisi. */
const march = computed(() => marchDuration(props.state, props.state.city, place.value, hero.value))
const hungryOnArrival = computed(() => {
  const famineIn = timeUntilFamine(props.state)
  return famineIn !== null && famineIn < march.value
})
const check = computed(() =>
  sheltered.value
    ? { ok: false as const, reason: 'Impossible d’attaquer cette cité' }
    : checkWarMarch(props.state, place.value, { ...selection }, hero.value, takeDragon.value),
)

function send() {
  if (!check.value.ok) return
  emit('attack', { target: props.city.id, troops: { ...selection }, hero: hero.value, dragon: takeDragon.value })
}

// --- Les armées déjà dehors : un geste suffit pour les y envoyer ---

const fieldArmies = computed(() =>
  props.state.armies
    .filter((army) => army.war === null && army.status !== 'fighting')
    .map((army) => ({
      id: army.id,
      icon: STATUS_ICONS[army.status],
      hero: army.hero === null ? null : getHeroDef(army.hero).icon,
      size: armySize(army.troops),
      status: armyStatusText(props.state, army),
      ok: checkWarOrder(props.state, army.id, place.value).ok,
    })),
)

const plunderPercent = Math.round(WAR_PLUNDER_SHARE * 100)
const respite = formatDuration(WAR_RESPITE_SECONDS * 1000)
const malusPercent = Math.round(STARVATION_ATTACK_MALUS * 100)
</script>

<template>
  <article class="plaque neighbour">
    <header class="plaque-head">
      <span class="plaque-icon" aria-hidden="true">🏰</span>
      <div>
        <h2 class="plaque-name">{{ city.name }}</h2>
        <p class="plaque-level">Château niveau {{ city.castle }} · {{ formatDuration(march) }} de marche</p>
      </div>
    </header>

    <p v-if="city.guild" class="guild" :class="{ allied }">
      <span aria-hidden="true">{{ city.guild.emblem }}</span>
      <span>
        Guilde <strong>{{ city.guild.name }}</strong> [{{ city.guild.tag }}]<template v-if="allied"> : ta guilde</template>
      </span>
    </p>
    <p v-else class="muted">Sans guilde.</p>

    <p v-for="army in marching" :key="army.id" class="warning" role="status">
      ⚔️ Ton armée de {{ formatAmount(army.size) }} troupes
      <template v-if="army.left > 0">y arrive dans <strong>{{ formatDuration(army.left) }}</strong>.</template>
      <template v-else>est à ses portes : la bataille se joue.</template>
    </p>

    <p v-if="sheltered" class="reason">{{ sheltered }}</p>
    <template v-else>
      <p class="muted">
        La bataille se joue d’un coup, à l’arrivée de ton armée : contre les troupes présentes dans la cité, les gardes
        de ses Remparts et son dragon, avec les mêmes règles qu’un siège. Victorieuse, ton armée pille {{ plunderPercent }} %
        de ce que son Entrepôt ne protège pas, autant qu’elle peut porter ; la cité est ensuite à l’abri des attaques
        pendant {{ respite }}. Les bandes laissent passer une armée qui marche sur une cité.
      </p>
      <p class="hint">
        Tu ne sais pas ce qui t’attend derrière ses murs : les éclaireurs viendront plus tard.
      </p>

      <section v-if="fieldArmies.length" class="field-armies" aria-labelledby="neighbour-field">
        <h3 id="neighbour-field" class="sub-title">Envoyer une armée déjà dehors</h3>
        <ul class="chips">
          <li v-for="army in fieldArmies" :key="army.id">
            <button
              type="button"
              class="chip"
              :disabled="!army.ok"
              @click="emit('attack', { target: city.id, army: army.id })"
            >
              <span aria-hidden="true">{{ army.icon }}</span>
              <span v-if="army.hero" aria-hidden="true">{{ army.hero }}</span>
              {{ army.size }}
              <span class="chip-tag">{{ army.status }}</span>
            </button>
          </li>
        </ul>
      </section>

      <form v-if="available.length" :id="`attack-${city.id}`" class="send" @submit.prevent="send">
        <h3 class="sub-title">Nouvelle armée, depuis la cité</h3>
        <fieldset v-if="freeHeroes.length" class="hero-pick">
          <legend>Héros à sa tête</legend>
          <ul class="chips">
            <li>
              <button type="button" class="chip" :aria-pressed="hero === null" @click="hero = null">Aucun</button>
            </li>
            <li v-for="h in freeHeroes" :key="h.id">
              <button type="button" class="chip" :aria-pressed="hero === h.id" @click="hero = h.id">
                <span aria-hidden="true">{{ h.def.icon }}</span>
                {{ h.def.name }}
                <span class="chip-tag">niv. {{ h.level }}</span>
                <span v-if="h.rest !== null" class="chip-tag" title="Blessé">🤕</span>
              </button>
            </li>
          </ul>
          <p v-if="chosenHero?.rest != null" class="muted">
            Blessé{{ chosenHero.words.e }}, {{ chosenHero.def.name }} mènera l’armée sans se battre en personne :
            {{ chosenHero.words.il }} se remet encore {{ formatDuration(chosenHero.rest) }}.
          </p>
        </fieldset>

        <div v-if="dragon" class="dragon-pick">
          <button type="button" class="chip" :aria-pressed="takeDragon" :disabled="!dragon.ok" @click="withDragon = !withDragon">
            <span aria-hidden="true">🐉</span>
            Emmener le dragon
            <span class="chip-tag">niv. {{ dragon.level }}</span>
          </button>
          <p v-if="dragon.reason" class="muted">{{ dragon.reason }}.</p>
          <p v-else-if="takeDragon" class="muted">Parti avec l’armée, il ne défendra pas ta cité.</p>
        </div>

        <div v-for="id in available" :key="id" class="pick">
          <label :for="`attack-${city.id}-${id}`">
            {{ getUnit(id).icon }} {{ getUnit(id).name }} <span class="muted">(max {{ state.troops[id] }})</span>
          </label>
          <CountPicker
            :id="`attack-${city.id}-${id}`"
            v-model="selection[id]"
            :max="state.troops[id]"
            :label="`${getUnit(id).name} à envoyer`"
          />
        </div>
        <p class="muted">Les troupes qui partent ne défendront pas ta cité pendant leur absence.</p>
        <p v-if="hungryOnArrival" class="warning">
          Tes réserves de nourriture seront vides à l’arrivée : tes troupes affamées perdront {{ malusPercent }} % de
          leur attaque.
        </p>
        <template v-if="sentMana.length">
          <p class="warning">
            Tes lanceurs de sorts n’ont pas retrouvé tout leur mana : ils lanceront moins de sorts. Leur mana remonte
            pendant la marche.
          </p>
          <ManaList :casters="sentMana" />
        </template>
      </form>
      <p v-else class="reason">Aucune troupe dans la cité : entraîne-en à la Caserne.</p>
    </template>

    <!-- Le départ de la nouvelle armée, collé en bas du panneau : on le voit sans défiler -->
    <div v-if="!sheltered && available.length" class="action-bar">
      <p class="reason">{{ check.ok ? `${formatAmount(sentCount)} troupe${sentCount > 1 ? 's' : ''}` : check.reason }}</p>
      <button class="btn" type="submit" :form="`attack-${city.id}`" :disabled="!check.ok">Attaquer</button>
    </div>
  </article>
</template>

<style scoped>
/* La fiche remplit le panneau : la barre d'action se pose en bas, et y reste quand il défile. */
.neighbour {
  flex: 1 0 auto;
}

.guild {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
}

.guild.allied {
  color: var(--heal);
}

.warning {
  font-size: 0.9rem;
  color: var(--ember);
}

.hint {
  font-size: 0.9rem;
  color: var(--gilt);
}

.sub-title {
  font: 700 1rem/1.2 var(--font-body);
}

.field-armies,
.send {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--seam);
}

.hero-pick {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.hero-pick legend {
  margin-bottom: 0.4rem;
  padding: 0;
  color: var(--faded);
}

.pick {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.dragon-pick {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
</style>
