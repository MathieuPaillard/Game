<script setup lang="ts">
// Une cité voisine : celle d'un autre joueur, sur la grande carte. On voit qui y vit, son Château et sa guilde, et
// combien de temps une armée mettrait à y aller. Dès le Château 10, on peut l'espionner (un éclaireur du Relais), et
// l'attaquer : une nouvelle armée part de la cité, ou une armée déjà dehors y marche (ArmySender). Le serveur joue la
// bataille à l'arrivée de l'armée.
import { computed, ref } from 'vue'
import type { ArmyRequest, SpyRequest, WarRequest } from '../game/actions'
import { WAR_CASTLE_LEVEL, WAR_PLUNDER_SHARE, WAR_RESPITE_SECONDS, type Army, type HeroId } from '../game/config'
import { checkWarMarch, checkWarOrder, cityPower, marchDuration, type Check, type GameState, type WarMarch } from '../game/rules'
import type { Neighbour } from './api'
import ArmySender from './ArmySender.vue'
import MarchingArmies from './MarchingArmies.vue'
import RallyForm from './RallyForm.vue'
import SpySection from './SpySection.vue'
import { aimsAtCity } from './duels'
import { formatAmount, formatDuration } from './format'
import { foreignRaidText } from './world'
import { inWordsOf } from '../game/peoples'
import { useSpeech } from './speech'

const say = useSpeech()
/** Les mots du peuple de cette cité. */
const theirs = (text: string) => inWordsOf(props.city.race, text)

const props = defineProps<{
  state: GameState
  now: number
  city: Neighbour
  /** La guilde du joueur (null : sans guilde, ou sans compte). */
  guild: number | null
}>()
const emit = defineEmits<{ attack: [request: WarRequest]; spy: [request: SpyRequest]; raid: [band: number] }>()

/** Les raids de monstres qui la visent. */
const raids = computed(() =>
  props.state.bands
    .filter((band) => band.victim?.player.account === props.city.id)
    .map((band) => ({ id: band.id, text: foreignRaidText(band, props.now) })),
)

/** Une cité de sa propre guilde. */
const allied = computed(() => props.city.guild !== null && props.city.guild.id === props.guild)
const place = computed(() => ({ x: props.city.x, y: props.city.y }))

/** Ce qui empêche d'attaquer cette cité, quelles que soient les troupes : la guilde, les débutants. */
const sheltered = computed(() => {
  if (allied.value) return 'C’est une cité de ta guilde : on ne s’attaque pas entre membres.'
  if (props.city.castle < WAR_CASTLE_LEVEL) {
    return `Cette cité est encore à l’abri des attaques : ${theirs('son Château')} n’a pas atteint le niveau ${WAR_CASTLE_LEVEL}.`
  }
  if (props.state.levels.castle < WAR_CASTLE_LEVEL) {
    return `${say('Il te faut le Château')} niveau ${WAR_CASTLE_LEVEL} pour attaquer un autre joueur : d’ici là, on ne t’attaque pas non plus.`
  }
  return null
})

/** Une marche de guerre sur cette cité. */
const aimsHere = (war: WarMarch) => aimsAtCity(war, props.city.id)

/** Le temps de marche depuis sa cité, montagnes contournées. */
const march = computed(() => marchDuration(props.state, props.state.city, place.value))

const checkNew = (troops: Army, hero: HeroId | null, dragon: boolean): Check =>
  checkWarMarch(props.state, place.value, troops, hero, dragon)
const checkArmy = (army: number): Check => checkWarOrder(props.state, army, place.value)

function send(request: ArmyRequest) {
  emit('attack', { target: props.city.id, ...request })
}

// --- Avec sa guilde ---

const rallying = ref(false)
/** On vient de lancer un ralliement d'ici. */
const called = ref(false)
function launched() {
  rallying.value = false
  called.value = true
}
const target = computed(() => ({
  type: 'player' as const,
  account: props.city.id,
  name: props.city.name,
  tag: props.city.guild?.tag ?? null,
}))

const plunderPercent = Math.round(WAR_PLUNDER_SHARE * 100)
const respite = formatDuration(WAR_RESPITE_SECONDS * 1000)
</script>

<template>
  <article class="plaque neighbour">
    <header class="plaque-head">
      <span class="plaque-icon" aria-hidden="true">🏰</span>
      <div>
        <h2 class="plaque-name">{{ city.name }}</h2>
        <p class="plaque-level">{{ theirs('Château') }} niveau {{ city.castle }} · {{ formatDuration(march) }} de marche</p>
      </div>
    </header>

    <p v-if="city.power" class="power">
      <span aria-hidden="true">⚡</span>
      <span>
        Puissance <strong>{{ formatAmount(city.power) }}</strong>
        <span class="muted"> · la tienne : {{ formatAmount(cityPower(state)) }} (bâtiments et recherches)</span>
      </span>
    </p>
    <p v-if="city.guild" class="guild" :class="{ allied }">
      <span aria-hidden="true">{{ city.guild.emblem }}</span>
      <span>
        Guilde <strong>{{ city.guild.name }}</strong> [{{ city.guild.tag }}]<template v-if="allied"> : ta guilde</template>
      </span>
    </p>
    <p v-else class="muted">Sans guilde.</p>

    <p v-for="raid in raids" :key="raid.id" class="warning raid" role="status">
      <span><span aria-hidden="true">🔥</span> Un raid la vise : {{ raid.text }}.</span>
      <button type="button" class="btn-quiet" @click="emit('raid', raid.id)">Voir</button>
    </p>

    <MarchingArmies :state="state" :now="now" :aims="aimsHere" />

    <p v-if="sheltered" class="reason">{{ sheltered }}</p>
    <template v-else>
      <p class="muted">
        La bataille se joue d’un coup, à l’arrivée de ton armée : contre les troupes présentes dans la cité,
        {{ theirs('les gardes de ses Remparts') }} et son dragon, avec les mêmes règles qu’un siège. Victorieuse, ton armée pille
        {{ plunderPercent }} % de ce qui n’est pas à l’abri {{ theirs('dans son Entrepôt') }}, autant qu’elle peut porter ; la cité est
        ensuite à l’abri des attaques pendant {{ respite }}. Les bandes laissent passer une armée qui marche sur une cité.
      </p>
      <SpySection
        :state="state"
        :now="now"
        :place="place"
        :matches="(target) => target.type === 'player' && target.account === city.id"
        @spy="emit('spy', { target: city.id })"
      />
      <!-- Seul, ou avec sa guilde -->
      <div v-if="guild !== null" class="chips" role="group" aria-label="Comment l’attaquer">
        <button type="button" class="chip" :aria-pressed="!rallying" @click="rallying = false">⚔️ Attaquer seul</button>
        <button type="button" class="chip" :aria-pressed="rallying" @click="rallying = true">📯 Ralliement</button>
      </div>
      <p v-if="called && !rallying" class="hint" role="status">
        📯 Ralliement lancé : ta guilde est prévenue. Suis-le dans ta guilde, onglet Ralliements.
      </p>
      <template v-if="guild !== null && rallying">
        <p class="muted">
          Appelle ta guilde : ses membres ont jusqu’au départ pour rejoindre ta cité avec leurs armées. Vous livrez une seule bataille, et
          le butin se partage d’après les coups de chacun. {{ city.name }} ne verra venir le ralliement qu’à son départ.
        </p>
        <RallyForm :state="state" :now="now" :target="target" :city="place" @sent="launched" />
      </template>
      <ArmySender
        v-else
        :state="state"
        :now="now"
        :place="place"
        verb="Attaquer"
        :form-id="`attack-${city.id}`"
        :check-new="checkNew"
        :check-army="checkArmy"
        @send="send"
      />
    </template>
  </article>
</template>

<style scoped>
/* La fiche remplit le panneau : la barre d'action se pose en bas, et y reste quand il défile. */
.neighbour {
  flex: 1 0 auto;
}

.guild,
.power {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
}

.guild.allied {
  color: var(--heal);
}

.raid {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.warning {
  font-size: 0.9rem;
  color: var(--ember);
}
</style>
