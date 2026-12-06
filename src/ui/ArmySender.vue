<script setup lang="ts">
// Envoyer une armée vers un endroit lointain, que les bandes la laissent rejoindre : attaquer la cité d'un autre joueur
// ou le poste d'une autre guilde, ou tenir garnison à un poste de la sienne. Une armée déjà dehors y va d'un geste ; une
// nouvelle armée se compose ici (un héros libre à sa tête, le dragon, les troupes), et part du bouton de la barre
// d'action, collée en bas du panneau. Le parent dit ce qui est possible (`checkNew`, `checkArmy`) et envoie la demande.
import { computed, reactive, ref } from 'vue'
import type { ArmyRequest } from '../game/actions'
import { STARVATION_ATTACK_MALUS, UNIT_IDS, type Army, type HeroId, type Point } from '../game/config'
import {
  armySize,
  checkDragon,
  dragonLevel,
  getHeroDef,
  getUnit,
  heroArmy,
  heroResting,
  marchDuration,
  timeUntilFamine,
  type Check,
  type GameState,
} from '../game/rules'
import { agree } from '../game/words'
import CountPicker from './CountPicker.vue'
import ManaList from './ManaList.vue'
import { formatAmount, formatDuration } from './format'
import { restingMana, tired } from './mana'
import { heroWords } from './stats'
import { STATUS_ICONS, armyStatusText } from './world'

const props = defineProps<{
  state: GameState
  now: number
  /** Où l'armée ira. */
  place: Point
  /** Le verbe du bouton (« Attaquer », « Tenir garnison »), et le nom du formulaire (unique dans la page). */
  verb: string
  formId: string
  /** Une nouvelle armée de ces troupes, menée par ce héros, avec ou sans le dragon, peut-elle partir ? */
  checkNew: (troops: Army, hero: HeroId | null, dragon: boolean) => Check
  /** Une armée déjà dehors peut-elle y aller ? */
  checkArmy: (army: number) => Check
}>()
const emit = defineEmits<{ send: [request: ArmyRequest] }>()

// --- Les armées déjà dehors : un geste suffit pour les y envoyer ---

const fieldArmies = computed(() =>
  props.state.armies
    .filter((army) => army.war === null && army.status !== 'fighting')
    .map((army) => ({
      id: army.id,
      icon: army.post ? '🛡️' : STATUS_ICONS[army.status],
      hero: army.hero === null ? null : getHeroDef(army.hero).icon,
      size: armySize(army.troops),
      status: armyStatusText(props.state, army),
      ok: props.checkArmy(army.id).ok,
    })),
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
const march = computed(() => marchDuration(props.state, props.state.city, props.place, hero.value))
const hungryOnArrival = computed(() => {
  const famineIn = timeUntilFamine(props.state)
  return famineIn !== null && famineIn < march.value
})
const check = computed(() => props.checkNew({ ...selection }, hero.value, takeDragon.value))

function send() {
  if (!check.value.ok) return
  emit('send', { troops: { ...selection }, hero: hero.value, dragon: takeDragon.value })
}

const malusPercent = Math.round(STARVATION_ATTACK_MALUS * 100)
</script>

<template>
  <section v-if="fieldArmies.length" class="field-armies" :aria-labelledby="`${formId}-field`">
    <h3 :id="`${formId}-field`" class="sub-title">Envoyer une armée déjà dehors</h3>
    <ul class="chips">
      <li v-for="army in fieldArmies" :key="army.id">
        <button type="button" class="chip" :disabled="!army.ok" @click="emit('send', { army: army.id })">
          <span aria-hidden="true">{{ army.icon }}</span>
          <span v-if="army.hero" aria-hidden="true">{{ army.hero }}</span>
          {{ army.size }}
          <span class="chip-tag">{{ army.status }}</span>
        </button>
      </li>
    </ul>
  </section>

  <form v-if="available.length" :id="formId" class="send" @submit.prevent="send">
    <h3 class="sub-title">Nouvelle armée, depuis la cité · {{ formatDuration(march) }} de marche</h3>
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
      <label :for="`${formId}-${id}`">
        {{ getUnit(id).icon }} {{ getUnit(id).name }} <span class="muted">(max {{ state.troops[id] }})</span>
      </label>
      <CountPicker :id="`${formId}-${id}`" v-model="selection[id]" :max="state.troops[id]" :label="`${getUnit(id).name} à envoyer`" />
    </div>
    <p class="muted">Les troupes qui partent ne défendront pas ta cité pendant leur absence.</p>
    <p v-if="hungryOnArrival" class="warning">
      Tes réserves de nourriture seront vides à l’arrivée : tes troupes affamées perdront {{ malusPercent }} % de leur
      attaque.
    </p>
    <template v-if="sentMana.length">
      <p class="warning">
        Tes lanceurs de sorts n’ont pas retrouvé tout leur mana : ils lanceront moins de sorts. Leur mana remonte pendant
        la marche.
      </p>
      <ManaList :casters="sentMana" />
    </template>
  </form>
  <p v-else class="reason">Aucune troupe dans la cité : entraîne-en à la Caserne.</p>

  <!-- Le départ de la nouvelle armée, collé en bas du panneau : on le voit sans défiler -->
  <div v-if="available.length" class="action-bar">
    <p class="reason">{{ check.ok ? `${formatAmount(sentCount)} ${agree(sentCount, 'troupe')}` : check.reason }}</p>
    <button class="btn" type="submit" :form="formId" :disabled="!check.ok">{{ verb }}</button>
  </div>
</template>

<style scoped>
.warning {
  font-size: 0.9rem;
  color: var(--ember);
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
