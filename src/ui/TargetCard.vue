<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ArmyRequest, GarrisonRequest, SpyRequest, WarRequest } from '../game/actions'
import {
  SCOUT_EXPLORE_RADIUS,
  type BossId,
  BOSS_HEAL_HOURS,
  BOSS_ITEM_SHARE,
  GARRISON_MAX_ARMIES,
  NODE_KINDS,
  RESOURCES,
  RESOURCE_IDS,
  MAX_ATTACKERS,
  PLACE_REINFORCE_MAX,
  REAR_ATTACK_BONUS,
  SIDE_ATTACK_BONUS,
  type Army,
  type HeroId,
  type MonsterId,
  type Resources,
} from '../game/config'
import {
  bandPosition,
  checkScout,
  distance,
  knowsBoss,
  bossOf,
  getRarity,
  bandBattle,
  bandFoe,
  bandFighting,
  bandsNearPath,
  carryCapacity,
  checkMarch,
  checkMarchSlot,
  checkPostMarch,
  checkPostOrder,
  checkWarMarch,
  checkWarOrder,
  gatherRate,
  gatherYield,
  helpersNear,
  getBand,
  foeLevel,
  foeLoot,
  frontRank,
  getBandKind,
  campDefenders,
  campFoe,
  fullBand,
  getCamp,
  getCampKind,
  getMonster,
  getNode,
  getUnit,
  marchDuration,
  maxHelpers,
  placeDefenders,
  placeFoe,
  placeGrowth,
  placeRef,
  raidArrival,
  siegeOf,
  targetPosition,
  targetRef,
  rallyGoal,
  checkPacked,
  type Check,
  type GameState,
  type Monsters,
  type PostOrder,
  type Target,
  type Supplies,
} from '../game/rules'
import { getInvasionTheme } from '../game/events'
import { getPlace, guardianCamp, placeKind } from '../game/holy'
import { of, ofResource, playerName, plural } from '../game/words'
import type { HolyView } from './api'
import ArmySender from './ArmySender.vue'
import PostedArmies from './PostedArmies.vue'
import SpySection from './SpySection.vue'
import FieldArmies from './FieldArmies.vue'
import NewArmyPicks from './NewArmyPicks.vue'
import ManaList from './ManaList.vue'
import { formatAgo, attributesText, formatAmount, formatDuration } from './format'
import { holyOf, ownProgress, placeBonusText } from './holy'
import { useNewArmy } from './newArmy'
import { monsterMana, tired } from './mana'
import { statLines, traitLines } from './stats'
import { bossLife, bandName, comradesOf, foreignRaidText, playersText, takenText } from './world'
import RallyForm from './RallyForm.vue'
import { useSpeech } from './speech'

const say = useSpeech()

// La fiche d'une cible : un camp, une bande de monstres (ou un raid en marche vers la cité), un gisement, ou
// les gardiens d'un lieu saint. On y compose une nouvelle armée, qui part aussitôt de la cité, ou on y envoie
// d'un geste une armée déjà dehors.
const props = withDefaults(
  defineProps<{
    target: Target
    state: GameState
    now: number
    /** Les lieux saints tenus ou disputés (en ligne), et la guilde du joueur. */
    holy?: HolyView[]
    guild?: number | null
  }>(),
  { holy: () => [], guild: null },
)
const emit = defineEmits<{
  march: [troops: Army, hero: HeroId | null, dragon: boolean, supplies: Supplies]
  order: [army: number]
  attack: [request: WarRequest]
  garrison: [request: GarrisonRequest]
  spy: [request: SpyRequest]
  scout: [place: { x: number; y: number }]
}>()

/** Ce que sont les bandes du grand campement. */
const ENCAMPMENT_TEXTS: Partial<Record<string, string>> = {
  crocs:
    'Une patrouille du campement des Crocs : elle fait sa ronde dans le cirque, prend en chasse toute armée qu’elle aperçoit, et accourt à l’alerte de la tour de guet.',
  keeper:
    'Il garde la clef de la porte du campement. Vaincs-le : ton armée emportera la clef, qui ouvre la porte du cirque (🔒 sur la carte), vers la région d’au-delà.',
  eliteGuard: 'Un garde d’élite du Seigneur des Crocs : il ne quitte pas sa place, et attaque toute armée qui l’approche.',
  warlord: 'Le Seigneur des Crocs, chef du campement : il tient le centre du cirque, entouré de sa garde.',
  watchtower:
    'La tour de guet voit loin (le grand cercle autour d’elle) : tant qu’elle tient, toute armée qu’elle aperçoit met les patrouilles du campement en alerte, et elles accourent toutes. L’abattre d’abord rend le campement moins dangereux.',
}

function total(monsters: Monsters): number {
  return Object.values(monsters).reduce((sum, count) => sum + (count ?? 0), 0)
}

/** Ce qu'il faut savoir de la cible (null si elle n'est plus là). */
const info = computed(() => {
  const target = props.target
  if (target.type === 'camp') {
    const camp = getCamp(props.state, target.camp)
    if (!camp) return null
    const kind = getCampKind(camp.kind)
    return {
      key: camp.id,
      kind: 'camp' as const,
      name: kind.name,
      level: kind.level,
      monsters: campDefenders(camp),
      // Son butin va avec sa force.
      loot: foeLoot(campFoe(camp)),
      // Il se bat contre une de tes armées : une autre peut le prendre à revers.
      fighting: props.state.battles.some((battle) => battle.foes.some((foe) => foe.camp === camp.id)),
      taken: camp.taken ? takenText({ by: camp.taken.by, fighting: true, position: camp.position }) : null,
    }
  }
  if (target.type === 'band') {
    const band = getBand(props.state, target.band)
    if (!band) return null
    // Ses monstres au complet, tels qu'elle est apparue : une bataille a pu en abattre.
    const full = fullBand(band)
    return {
      key: `band-${band.id}`,
      kind: 'band' as const,
      name: band.victim
        ? `Raid sur ${playerName(band.victim.player)}`
        : band.assault
          ? `Grand assaut : ${getBandKind(band.kind).name}`
          : band.raid
            ? `Raid : ${getBandKind(band.kind).name}`
            : getBandKind(band.kind).name,
      // Le niveau que voit le joueur : son palier compris.
      level: foeLevel(band.kind, band.level),
      monsters: band.monsters,
      // Son butin : celui d'un raid, ou d'une bande (deux fois plus pour un envahisseur).
      loot: foeLoot(bandFoe(band)),
      weakened: total(band.monsters) < total(full),
      raid: band.raid,
      // Un raid qui vise un autre joueur : qui, et où il en est.
      victim: band.victim ?? null,
      progress: band.victim ? foreignRaidText(band, props.now) : '',
      allySiege: band.victim !== undefined && band.taken?.by.account === band.victim?.player.account,
      arrival: raidArrival(band),
      besieging: siegeOf(props.state)?.foes.some((foe) => foe.band === band.id) ?? false,
      // Elle se bat contre une de tes armées : une autre armée peut la prendre à revers.
      fighting: bandFighting(props.state, band.id),
      encampment: band.encampment !== null,
      // Un boss : ce qu'il sait faire, ce qu'il laisse, et la vie qui lui reste.
      boss: bossOf(band.kind) ?? null,
      life: bossLife(props.state, band),
      // Sans l'avoir étudié (un éclaireur, un combat), on ne sait rien de ses forces.
      known: bandFighting(props.state, band.id) || (bossOf(band.kind) !== undefined && knowsBoss(props.state, band.kind as BossId)),
      place: bandPosition(band, props.now),
      // En ligne, elle a affaire à un autre joueur.
      taken: band.taken ? takenText(band.taken) : null,
      // Quand son grand campement se repeuplera.
      resetAt: band.encampment === null ? null : (props.state.encampments[band.encampment]?.resetAt ?? null),
      bandKind: band.kind,
      // Elle a quitté sa ronde : elle poursuit une de tes armées, ou elle y retourne.
      hunting: band.chase !== null && band.chase.army !== null,
      returning: band.chase !== null && band.chase.army === null,
      // Une bande d'invasion : son thème, et quand elle s'en ira.
      invasion: band.invasion ? getInvasionTheme(band.invasion.theme) : null,
      invasionEnds: band.invasion?.endsAt ?? 0,
      assault: band.assault,
    }
  }
  if (target.type === 'place') {
    const place = getPlace(target.place)
    if (!place) return null
    // La compagnie de gardiens qui t'attend, la même pour tous.
    const growth = placeGrowth(place)
    const view = holyOf(props.holy, place)
    const holder = view?.holder ?? null
    return {
      key: place.id,
      kind: 'place' as const,
      icon: place.icon,
      name: place.name,
      level: getCampKind(guardianCamp(place)).level,
      monsters: placeDefenders(place, growth),
      loot: foeLoot(placeFoe(place)),
      fighting: props.state.battles.some((battle) => battle.foes.some((foe) => foe.ref === placeRef(place.id))),
      bonus: placeBonusText(place),
      companies: placeKind(place).companies,
      holder,
      ours: holder !== null && holder.id === props.guild,
      reinforcement: view?.reinforcement ?? 0,
      needed: view?.needed ?? placeKind(place).companies,
      // La course : les guildes les plus avancées, et la tienne.
      race: (view?.progress ?? []).map((entry) => ({ ...entry, ours: entry.guild.id === props.guild })),
      done: ownProgress(view, props.guild),
      // Tes victoires ici, depuis le début de ta partie.
      mine: props.state.stats.placeVictories[place.id] ?? 0,
      // Sa garnison : les armées que les membres de la guilde qui le tient y ont postées.
      garrison: view?.garrison ?? { armies: 0, troops: 0 },
      defenders: view?.defenders ?? [],
      position: { ...place.position },
    }
  }
  if (target.type === 'node') {
    const node = getNode(props.state, target.node)
    if (!node) return null
    return {
      key: `node-${node.id}`,
      kind: 'node' as const,
      name: NODE_KINDS[node.resource].name,
      level: node.level,
      monsters: {} as Monsters,
      loot: {} as Partial<Resources>,
      resource: node.resource,
      remaining: node.remaining,
      takenBy: node.takenBy,
      sprung: node.sprung !== undefined,
    }
  }
  return null
})
const gathering = computed(() => info.value?.kind === 'node')

// --- La nouvelle armée : un héros libre (un récolteur pour un gisement), et les troupes qu'il mène ---

const newArmy = useNewArmy(props, gathering.value)

const position = computed(() => targetPosition(props.state, props.target))
const march = computed(() =>
  position.value ? marchDuration(props.state, props.state.city, position.value, newArmy.sent.hero, newArmy.solo) : 0,
)
/** Le nom de la sorte de cette bande. */
const bandKindName = computed(() => (info.value?.kind === 'band' ? getBandKind(info.value.bandKind).name : ''))
/** Les autres joueurs qui le combattent avec tes armées. */
const comrades = computed(() => playersText(comradesOf(props.state, targetRef(props.target))))
const foes = computed(() =>
  (Object.entries(info.value?.monsters ?? {}) as [MonsterId, number][])
    .filter(([, count]) => count > 0)
    .map(([id, count]) => ({ monster: getMonster(id), count })),
)
const loot = computed(() =>
  RESOURCE_IDS.filter((id) => info.value?.loot[id]).map((id) => ({
    id,
    amount: info.value?.loot[id] ?? 0,
  })),
)
// Les monstres de la bande qui lancent des sorts, et n'ont pas tout leur mana : une bande qui vient de se battre est épuisée.
const foeMana = computed(() => {
  const target = props.target
  if (target.type !== 'band') return []
  const band = getBand(props.state, target.band)
  if (!band) return []
  const fighter = bandBattle(props.state, band.id)?.foe
  return tired(monsterMana(band.monsters, band.mana, props.now, fighter?.mana))
})

// Les bandes (et les raids) près du chemin depuis la cité.
const dangers = computed(() =>
  position.value ? bandsNearPath(props.state, props.state.city, position.value, props.target, newArmy.solo).map(bandName) : [],
)

// Les bandes qui accourraient si on l'attaquait maintenant, et combien au plus, selon le nombre d'armées.
const helpers = computed(() => helpersNear(props.state, props.target, props.now).map(bandName))
const helpAlone = computed(() => maxHelpers(props.state, 1))

const blocked = computed(() => {
  const slot = checkMarchSlot(props.state, props.target)
  // (Le dragon seul vole là où aucun chemin ne mène.)
  const flight = newArmy.soloChoice?.ok === true && checkMarchSlot(props.state, props.target, true).ok
  if (!slot.ok && !flight) return slot.reason
  if (!newArmy.ready) return 'Aucune troupe dans la cité : entraîne-en à la Caserne.'
  return null
})
// Pour une récolte : ce que l'armée choisie pourra porter, et en combien de temps elle le ramassera.
const harvest = computed(() => {
  const node = info.value
  if (node?.kind !== 'node') return null
  const troops = { ...newArmy.selection }
  // (Avec la Veine mère, elle rapporte plus que ce qu'elle prend au gisement.)
  const more = gatherYield(props.state)
  const amount = Math.min(carryCapacity(props.state, troops, newArmy.hero), node.remaining) * more
  const rate = gatherRate(props.state, troops, node.resource, newArmy.hero) * more
  return { amount, seconds: rate > 0 ? amount / rate : 0 }
})
const sidePercent = Math.round(SIDE_ATTACK_BONUS * 100)
// Le premier rang : combien de soldats au corps à corps se battent à la fois sur un pan.
const width = computed(() => frontRank(props.state))
const rearPercent = Math.round(REAR_ATTACK_BONUS * 100)
const check = computed(() => {
  const { troops, hero, dragon, supplies } = newArmy.sent
  return checkPacked(checkMarch(props.state, props.target, troops, hero, dragon), props.state, troops, supplies)
})

function send() {
  const { troops, hero, dragon, supplies } = newArmy.sent
  if (check.value.ok) emit('march', troops, hero, dragon, supplies)
}

// --- L'attaquer avec sa guilde : un camp, ou un chef d'un grand campement ---

const rallying = ref(false)
/** On vient d'en lancer un d'ici. */
const called = ref(false)
function launched() {
  rallying.value = false
  called.value = true
}
/** La vie d'un boss, en pour cent : en direct, ou telle qu'on l'a vue la dernière fois ; null si on n'en sait rien. */
const lifeLeft = computed(() => {
  const target = info.value
  return target?.kind !== 'band' || target.life.ratio === null ? null : Math.ceil(target.life.ratio * 100)
})
/** Un boss dont on ne sait rien : sa fiche ne dit ni ses forces, ni ce qu'il laisse. */
const mystery = computed(() => info.value?.kind === 'band' && info.value.boss !== null && !info.value.known)
/** Les éclaireurs en route vers ce boss. */
const studying = computed(() => {
  const target = info.value
  if (target?.kind !== 'band' || !target.boss) return []
  return props.state.scouts
    .filter(
      (scout) => scout.target.type === 'point' && scout.arriveAt > props.now && distance(scout.place, target.place) <= SCOUT_EXPLORE_RADIUS,
    )
    .map((scout) => scout.arriveAt - props.now)
})
const scoutCheck = computed(() => (info.value?.kind === 'band' ? checkScout(props.state, rounded(info.value.place)) : null))
const rounded = ({ x, y }: { x: number; y: number }) => ({ x: Math.round(x), y: Math.round(y) })
const canRally = computed(() => props.guild !== null && rallyGoal(props.state, props.target) !== null)

// --- La garnison d'un lieu saint que tient une guilde : la tenir (la sienne), ou l'attaquer (une autre) ---

/** Un lieu saint tenu montre ses gardiens, puis sa garnison dans un second onglet. */
const tab = ref<'guardians' | 'garrison'>('guardians')
const holdingGuild = computed(() => (info.value?.kind === 'place' ? info.value.holder : null))
const garrisonTab = computed(() => holdingGuild.value !== null && tab.value === 'garrison')
const postPlace = computed(() => (info.value?.kind === 'place' ? info.value.position : { x: 0, y: 0 }))
const postOrder = computed<PostOrder | null>(() => {
  const holder = holdingGuild.value
  if (!holder || props.target.type !== 'place') return null
  return {
    post: { type: 'place', place: props.target.place },
    guild: { id: holder.id, name: holder.name, tag: holder.tag },
    place: postPlace.value,
  }
})
const garrisonFull = computed(() => info.value?.kind === 'place' && info.value.defenders.length >= GARRISON_MAX_ARMIES)
const checkStation = (troops: Army, chosen: HeroId | null, flying: boolean): Check =>
  garrisonFull.value
    ? { ok: false, reason: 'La garnison est au complet' }
    : checkPostMarch(props.state, postPlace.value, troops, chosen, flying)
const checkMove = (army: number): Check =>
  !postOrder.value
    ? { ok: false, reason: 'Aucune guilde ne tient ce lieu' }
    : garrisonFull.value
      ? { ok: false, reason: 'La garnison est au complet' }
      : checkPostOrder(props.state, army, postOrder.value)
const checkAssault = (troops: Army, chosen: HeroId | null, flying: boolean): Check =>
  checkWarMarch(props.state, postPlace.value, troops, chosen, flying)
const checkCharge = (army: number): Check => checkWarOrder(props.state, army, postPlace.value)

function station(request: ArmyRequest) {
  if (props.target.type === 'place') emit('garrison', { post: { place: props.target.place }, ...request })
}

function assaultGarrison(request: ArmyRequest) {
  if (props.target.type === 'place') emit('attack', { post: { place: props.target.place }, ...request })
}

// --- Les armées déjà dehors : un geste suffit pour les envoyer ici ---

const fieldArmies = computed(() => props.state.armies.filter((army) => army.status !== 'fighting' && army.rally === null))

/** Le mot du bouton : un raid s'arrête en chemin, ou devant la cité d'un allié qu'il assiège déjà. */
const verb = computed(() => {
  const target = info.value
  if (target?.kind === 'node') return 'Récolter'
  if (target?.kind !== 'band' || !target.raid) return 'Attaquer'
  return target.allySiege ? 'Porter secours' : 'Intercepter'
})
</script>

<template>
  <article v-if="info" class="plaque target-card">
    <header class="plaque-head">
      <span class="plaque-icon" aria-hidden="true">
        {{ info.kind === 'node' ? NODE_KINDS[info.resource].icon : info.kind === 'place' ? info.icon : foes[0]?.monster.icon }}
      </span>
      <div>
        <h2 class="plaque-name">{{ info.name }}</h2>
        <p class="plaque-level">Niveau {{ info.level }} · {{ formatDuration(march) }} de {{ newArmy.solo ? 'vol' : 'marche' }}</p>
      </div>
    </header>

    <div v-if="info.kind === 'place' && info.holder" class="tabs card-tabs" role="tablist">
      <button type="button" class="tab" role="tab" :aria-selected="tab === 'guardians'" @click="tab = 'guardians'">🏛️ Gardiens</button>
      <button type="button" class="tab" role="tab" :aria-selected="tab === 'garrison'" @click="tab = 'garrison'">
        🛡️ Garnison<template v-if="info.garrison.armies"> · {{ info.garrison.armies }}</template>
      </button>
    </div>

    <template v-if="info.kind === 'place' && info.holder && !info.ours && info.garrison.armies > 0 && !garrisonTab">
      <p class="warning" role="status">
        🛡️ Une garnison de [{{ info.holder.tag }}] garde ce lieu : tant qu’elle s’y tient, les victoires des autres guildes sur ses gardiens
        ne comptent pas. Vaincs-la d’abord (onglet Garnison).
      </p>
    </template>

    <template v-if="!garrisonTab">
      <template v-if="info.kind === 'node'">
        <p>
          Un gisement {{ ofResource(info.resource) }} : il en reste <strong>{{ formatAmount(info.remaining) }}</strong>
          {{ RESOURCES[info.resource].icon }}.
        </p>
        <p v-if="info.takenBy" class="warning" role="status">
          ⛏️ L’armée {{ of(playerName(info.takenBy)) }} le récolte : il est pris jusqu’à son départ.
        </p>
        <p v-else-if="info.sprung" class="hint">
          🌱 Ton Chant de la sylve l’a fait pousser : il est à toi seul, et se fane à la fin du sort.
        </p>
        <p v-else-if="state.commonNodes" class="hint">Il est à tous les joueurs : la première armée arrivée le récolte.</p>
        <p class="muted">
          Chaque troupe en ramasse {{ formatAmount(NODE_KINDS[info.resource].gatherRate * 60) }} par minute. Quand l’armée ne peut plus rien
          porter, ou que le gisement est vide, elle rentre d’elle-même à la cité.
        </p>
      </template>
      <template v-else>
        <template v-if="info.kind === 'band' && info.victim">
          <p v-if="comrades" class="hint" role="status">⚔️ {{ comrades }} : vous le combattez ensemble.</p>
          <p v-else-if="!info.fighting" class="warning" role="status">
            {{ bandKindName }} en raid contre la cité {{ of(playerName(info.victim.player)) }} : {{ info.progress }}.
          </p>
          <p v-if="info.victim.ally" class="muted">
            {{ playerName(info.victim.player) }} est de ta guilde : tu peux l’aider, même en son absence. Arrête ce raid en chemin, ou viens
            le combattre aux portes de sa cité. Son butin se partage d’après les coups de chacun. Il n’en veut ni à ta cité, ni à tes armées
            qui passent.
          </p>
          <p v-else class="muted">Seule sa guilde peut l’aider. Ce raid n’en veut ni à ta cité, ni à tes armées qui passent.</p>
        </template>
        <template v-else-if="info.kind === 'band' && info.raid">
          <p v-if="info.besieging" class="warning" role="status">
            Ce raid assiège ta cité : tes troupes et {{ say('les gardes des Remparts') }} se battent aux portes.
          </p>
          <p v-else-if="info.arrival !== null" class="warning" role="status">
            Ce raid marche sur ta cité : il l’atteindra dans <strong>{{ formatDuration(info.arrival - now) }}</strong>.
          </p>
          <p v-else-if="info.taken && !info.fighting" class="warning" role="status">Ce raid {{ info.taken }}, qui vient t’aider.</p>
          <p v-else class="warning" role="status">Ce raid se bat en chemin contre une de tes armées.</p>
          <p v-if="comrades" class="hint" role="status">⚔️ {{ comrades }} : vous le combattez ensemble.</p>
          <p v-if="info.assault" class="hint">
            Un raid du grand assaut de la semaine : le repousser rapporte 2 heures de production, en plus de son butin.
          </p>
          <p class="muted">
            Arrête-le en chemin avec une armée, ou laisse tes troupes et {{ say('les gardes des Remparts') }} le repousser aux portes. En
            chemin, il attaque toute armée qui entre dans sa zone d’aggro.<template v-if="info.weakened">
              Une bataille l’a affaibli : il n’est plus au complet.</template
            >
          </p>
        </template>
        <template v-else-if="info.kind === 'place'">
          <p class="hint">
            <span aria-hidden="true">🏛️</span> Un lieu saint. La guilde qui le tient en profite dans toutes ses cités :
            <strong>{{ info.bonus }}</strong>.
          </p>
          <p v-if="info.holder" :class="{ allied: info.ours }">
            Tenu par {{ info.holder.emblem }} [{{ info.holder.tag }}] {{ info.holder.name
            }}<template v-if="info.ours">, ta guilde</template>.
          </p>
          <p v-else>Ses gardiens le tiennent : aucune guilde ne l’a encore pris.</p>
          <p v-if="info.fighting" class="warning" role="status">
            Ses gardiens se battent contre une de tes armées. Envoie d’autres armées les frapper de côté (+{{ sidePercent }} % d’attaque) ou
            de dos (+{{ rearPercent }} %).
          </p>
          <p class="muted">
            Des compagnies de gardiens le tiennent, chacune aussi forte qu’une bande de son niveau autour de ta cité (le tiers d’un camp) :
            une bonne armée en vient à bout seule, plusieurs armées plus sûrement. Chaque compagnie vaincue par un membre compte pour sa
            guilde : la première qui en a vaincu
            {{ info.needed }} prend le lieu.
            <template v-if="info.ours">
              Chaque compagnie que ta guilde y vainc encore le renforce : il en faut une de plus aux autres guildes, jusqu’à
              {{ info.companies * PLACE_REINFORCE_MAX }}.
            </template>
            <template v-else-if="info.holder">
              La guilde qui le tient l’a renforcé : il faut {{ info.needed }} compagnies pour le lui prendre.
            </template>
          </p>
          <ul v-if="info.race.length" class="race" aria-label="Les guildes qui veulent le prendre">
            <li v-for="entry in info.race" :key="entry.guild.id" :class="{ allied: entry.ours }">
              {{ entry.guild.emblem }} [{{ entry.guild.tag }}] {{ entry.guild.name }} :
              <strong>{{ entry.victories }} / {{ info.needed }}</strong>
            </li>
          </ul>
          <p v-if="state.guild === null" class="muted">
            Tes victoires ne comptent que pour une guilde : rejoins-en une (en ligne) pour prendre ce lieu.
          </p>
          <p v-else-if="info.ours && info.reinforcement > 0" class="muted">
            Renfort de ta guilde : {{ plural(info.reinforcement, 'compagnie') }}.
          </p>
          <p v-if="info.mine > 0" class="muted">Tu y as vaincu {{ plural(info.mine, 'compagnie') }} de gardiens.</p>
        </template>
        <template v-else-if="info.kind === 'camp'">
          <p v-if="comrades" class="hint" role="status">⚔️ {{ comrades }} : vous le combattez ensemble.</p>
          <p v-else-if="info.taken && !info.fighting" class="warning" role="status">
            Il {{ info.taken }}. Attaque-le aussi : vous vous partagerez ses coups, et son butin d’après les vôtres.
          </p>
          <p v-if="info.fighting" class="warning" role="status">
            Il se bat contre une de tes armées. Envoie d’autres armées le frapper de côté (+{{ sidePercent }} % d’attaque) ou de dos (+{{
              rearPercent
            }}
            %) : jusqu’à {{ MAX_ATTACKERS }} troupes peuvent l’entourer.
          </p>
          <p class="warning">
            Un camp de monstres est bien plus fort qu’une bande de son niveau, et sa force ne dépend pas de ta cité : compare ses défenseurs
            à tes troupes. Plusieurs armées, chacune avec son héros, le vainquent plus tôt qu’une seule. (Pour tester seul, le mode d’essai
            du Menu renforce tes troupes.)
          </p>
          <p class="muted">
            Ses défenseurs ne quittent pas leur camp et n’attaquent personne, mais chaque bataille les trouve au complet. Vaincu, il
            disparaît, et un autre camp {{ state.commonMonsters ? 'viendra prendre sa place' : 's’installera ailleurs' }}.
          </p>
        </template>
        <template v-else-if="info.kind === 'band' && info.encampment">
          <p v-if="comrades" class="hint" role="status">⚔️ {{ comrades }} : vous la combattez ensemble.</p>
          <p v-else-if="info.taken" class="warning" role="status">Elle {{ info.taken }}. Tu peux l’attaquer aussi.</p>
          <p class="muted">{{ ENCAMPMENT_TEXTS[info.bandKind] ?? '' }}</p>
          <p v-if="info.hunting" class="warning" role="status">Elle poursuit une de tes armées !</p>
          <p class="warning">
            Une épreuve pour plusieurs armées : seule, la tienne n’en viendra sans doute pas à bout. (Pour tester seul, le mode d’essai du
            Menu renforce tes troupes.) Gare aussi aux pièges cachés sur les passages du campement : la première armée qui passe dessus y
            laisse des troupes.
          </p>
          <p v-if="info.resetAt !== null" class="muted">
            Le campement se repeuple dans {{ formatDuration(Math.max(0, info.resetAt - now)) }} : patrouilles et chefs reviennent, ses
            pièges sont tendus à nouveau, et sa porte se referme.
          </p>
        </template>
        <template v-else-if="info.kind === 'band' && info.boss">
          <div v-if="lifeLeft !== null" class="boss-life">
            <p>
              ❤️ Vie : <strong>{{ lifeLeft }} %</strong>
              <span v-if="info.life.at !== null" class="muted">, vue {{ formatAgo(now - info.life.at) }}</span>
            </p>
            <div class="boss-bar" aria-hidden="true"><span :style="{ width: `${lifeLeft}%` }" /></div>
          </div>
          <p v-else>
            ❤️ Vie : <strong>inconnue</strong
            ><span v-if="info.life.at !== null" class="muted">. Dernière trace {{ formatAgo(now - info.life.at) }}</span>
          </p>
          <p v-if="comrades" class="hint" role="status">⚔️ {{ comrades }} : vous combattez ce boss ensemble.</p>
          <p v-else-if="info.taken && !info.fighting" class="warning" role="status">Ce boss {{ info.taken }}. Tu peux l’attaquer aussi.</p>
          <p v-if="mystery" class="hint">Tu ne sais rien de ses forces. Envoie un éclaireur l’étudier, ou va l’affronter…</p>
          <template v-else>
            <p class="hint">{{ info.boss.home }}</p>
            <p class="warning">
              <span aria-hidden="true">{{ info.boss.power.icon }}</span> <strong>{{ info.boss.power.name }}</strong> :
              {{ info.boss.power.text }}
            </p>
            <p class="muted">
              Un boss garde ses blessures d’un combat à l’autre : on peut l’user peu à peu, seul, à plusieurs ou en ralliement. Laissé
              tranquille
              {{ BOSS_HEAL_HOURS }} heures, il est de nouveau au complet. Un boss rôde à sa guise et n’attaque personne de lui-même : la
              carte montre le dernier endroit où on l’a aperçu, et une armée lancée à l’attaque suit sa piste.
            </p>
            <div>
              <p><strong>🎁 Récompenses des héros</strong></p>
              <ul class="boss-gifts">
                <li>
                  Beaucoup d’expérience, et une part du butin, selon la vie que ton armée lui a prise, même si le boss tient encore debout.
                </li>
                <li>
                  Un objet {{ getRarity(info.boss.item).name.toLowerCase() }} ou mieux, de niveau {{ info.boss.level }}, pour chaque armée
                  présente à sa chute qui lui a pris {{ Math.round(BOSS_ITEM_SHARE * 100) }} % de sa vie. Avant sa chute, ou avec moins,
                  c’est une chance.
                </li>
                <li>
                  Le trophée <strong>{{ info.boss.trophy.icon }} {{ info.boss.trophy.name }}</strong> ({{
                    attributesText(info.boss.trophy.attributes)
                  }}, pour toujours) à chaque héros présent à sa chute, une seule fois.
                </li>
              </ul>
            </div>
          </template>
          <div class="study">
            <p v-for="(left, n) in studying" :key="n" class="hint" role="status">
              🔭 Ton éclaireur arrive dans {{ formatDuration(left) }}.
            </p>
            <p v-if="scoutCheck && !scoutCheck.ok" class="muted">{{ say(scoutCheck.reason) }}.</p>
            <button class="btn" type="button" :disabled="!scoutCheck?.ok" @click="emit('scout', rounded(info.place))">
              🔭 Envoyer un éclaireur {{ mystery ? 'l’étudier' : 'le retrouver' }}
            </button>
          </div>
        </template>
        <template v-else-if="info.kind === 'band'">
          <p v-if="info.invasion" class="hint" role="status">
            <span aria-hidden="true">{{ info.invasion.icon }}</span> Une bande d’invasion ({{ info.invasion.name }}) : deux fois plus de
            butin, et 2 points pour la Grande Chasse. Elle s’en ira dans {{ formatDuration(Math.max(0, info.invasionEnds - now)) }}.
          </p>
          <p v-if="comrades" class="hint" role="status">⚔️ {{ comrades }} : vous la combattez ensemble.</p>
          <p v-else-if="info.taken" class="warning" role="status">
            Elle {{ info.taken }}. Attaque-la aussi : vous vous partagerez ses coups, et son butin d’après les vôtres.
          </p>
          <p v-if="info.fighting" class="warning" role="status">
            Elle se bat contre une de tes armées. Envoie une autre armée la frapper de côté (+{{ sidePercent }} % d’attaque) ou de dos (+{{
              rearPercent
            }}
            %) : jusqu’à {{ MAX_ATTACKERS }} troupes peuvent l’entourer.
          </p>
          <p v-else-if="info.hunting" class="warning" role="status">Elle poursuit une de tes armées !</p>
          <p v-else-if="info.returning" class="muted" role="status">Elle a renoncé à sa poursuite, et regagne sa ronde.</p>
          <p class="muted">
            Une bande de monstres : elle patrouille autour de son repaire. Si elle aperçoit une de tes armées (le cercle rouge sur la
            carte), elle la prend en chasse et l’attaque en la rattrapant ; elle renonce si elle s’éloigne trop de son repaire.<template
              v-if="info.weakened"
            >
              Une bataille l’a affaiblie : elle n’est plus au complet.</template
            >
          </p>
        </template>
        <ul v-if="!mystery" class="foes" aria-label="Monstres">
          <li v-for="f in foes" :key="f.monster.id">
            <span aria-hidden="true">{{ f.monster.icon }}</span> {{ f.monster.name }}
            <strong v-if="!bossOf(f.monster.id)">{{ f.count }}</strong>
            <span v-if="bossOf(f.monster.id)" class="muted"> · se bat comme les {{ getUnit(f.monster.family).name }}</span>
            <span v-else class="muted"> · se battent comme des {{ getUnit(f.monster.family).name }}</span>
            <span v-if="f.monster.spellCost !== undefined" class="caster"> · lancent des sorts</span>
            <span v-if="traitLines(f.monster).length" class="traits" :title="statLines(f.monster).join(' · ')">
              {{ traitLines(f.monster).join(' · ') }}
            </span>
          </li>
        </ul>
        <p class="muted">
          <span aria-hidden="true">🛡️</span> Premier rang : au corps à corps, de chaque côté, seuls {{ formatAmount(width) }} soldats par
          pan au contact se battent à la fois ; les autres attendent leur tour. Les archers et les mages tirent tous, et tant que les
          guerriers et les cavaliers tiennent le premier rang, le corps à corps ennemi les épargne. Plusieurs armées autour d’une cible
          apportent chacune leur premier rang.
        </p>
        <template v-if="foeMana.length">
          <p class="hint">
            Ses lanceurs de sorts n’ont pas retrouvé tout leur mana : ils frapperont moins fort. C’est le moment d’attaquer !
          </p>
          <ManaList :casters="foeMana" label="Mana des monstres" />
        </template>
        <p v-if="!mystery" class="loot">
          {{ info.kind === 'band' && info.boss ? 'Butin, à partager :' : 'Butin :' }}
          <span v-for="item in loot" :key="item.id">
            <span aria-hidden="true">{{ RESOURCES[item.id].icon }}</span> {{ formatAmount(item.amount) }}
            <span class="sr-only">{{ RESOURCES[item.id].name }}</span>
          </span>
        </p>
      </template>

      <p v-if="dangers.length" class="warning">
        Attention, des monstres rôdent près du chemin depuis la cité : {{ dangers.join(', ') }}. Ils attaqueront ton armée s’ils la voient
        passer.
      </p>

      <p v-if="helpers.length" class="warning">
        <span aria-hidden="true">📯</span> À portée de voix : {{ helpers.join(', ') }}.
        <template v-if="helpAlone > 0">Une bande au plus par armée que tu engages accourra aider les siens.</template>
        <template v-else>Une seule armée ne les alerte pas ; chaque armée de plus peut en faire accourir une.</template>
      </p>

      <!-- Seul, ou avec sa guilde -->
      <div v-if="canRally" class="chips" role="group" aria-label="Comment l’attaquer">
        <button type="button" class="chip" :aria-pressed="!rallying" @click="rallying = false">⚔️ Attaquer seul</button>
        <button type="button" class="chip" :aria-pressed="rallying" @click="rallying = true">📯 Ralliement</button>
      </div>
      <template v-if="canRally && rallying">
        <p class="muted">
          Appelle ta guilde : ses membres ont jusqu’au départ pour rejoindre ta cité avec leurs armées. Vous partez ensemble, et attaquez à
          la même seconde.
        </p>
        <RallyForm :state="state" :now="now" :target="target" @sent="launched" />
      </template>

      <p v-if="called && !rallying" class="hint" role="status">
        📯 Ralliement lancé : ta guilde est prévenue. Suis-le dans ta guilde, onglet Ralliements.
      </p>

      <FieldArmies v-if="!rallying" :state="state" :armies="fieldArmies" title-id="field-title" @send="emit('order', $event)" />

      <form v-if="!blocked && !rallying" :id="`send-${info.key}`" class="send" @submit.prevent="send">
        <h3 class="sub-title">{{ newArmy.solo ? 'Ton dragon, seul' : 'Nouvelle armée' }}, depuis la cité</h3>
        <NewArmyPicks :state="state" :army="newArmy" :form-id="`send-${info.key}`" :march="march">
          <p v-if="harvest && harvest.amount > 0 && info.kind === 'node'" class="muted">
            Ton armée rapportera {{ formatAmount(harvest.amount) }} {{ RESOURCES[info.resource].icon }}, après environ
            {{ formatDuration(harvest.seconds * 1000) }} de récolte.
          </p>
        </NewArmyPicks>
      </form>
      <p v-else-if="blocked && !rallying" class="reason">{{ say(blocked) }}</p>

      <!-- Le départ de la nouvelle armée, collé en bas du panneau : on le voit sans défiler -->
      <div v-if="!blocked && !rallying" class="action-bar">
        <p class="reason">
          {{ check.ok ? newArmy.summary : say(check.reason) }}
        </p>
        <button class="btn" type="submit" :form="`send-${info.key}`" :disabled="!check.ok">
          {{ verb }}
        </button>
      </div>
    </template>

    <!-- La garnison d'un lieu saint tenu -->
    <template v-else-if="info.kind === 'place' && info.holder">
      <p v-if="info.garrison.armies > 0" class="garrison">
        🛡️ <strong>{{ plural(info.garrison.armies, 'armée') }}</strong> en garnison : {{ formatAmount(info.garrison.troops) }} troupes.
      </p>
      <p v-else class="muted">🛡️ Personne ne le garde.</p>
      <template v-if="info.ours">
        <PostedArmies v-if="postOrder" :state="state" :now="now" :post="postOrder.post" :defenders="info.defenders" />
        <p class="muted">
          Tant qu’une garnison de ta guilde le garde, les victoires des autres guildes sur ses gardiens ne comptent pas : elles doivent
          d’abord la vaincre. Ses armées s’y battent ensemble, chacune avec les bonus de sa cité ({{ GARRISON_MAX_ARMIES }} au plus). Les
          bandes laissent passer une armée qui rejoint sa garnison ; elle y reste jusqu’à ce que tu la rappelles.
        </p>
        <ArmySender
          :state="state"
          :now="now"
          :place="postPlace"
          verb="Tenir garnison"
          :lone="false"
          :form-id="`garrison-${info.key}`"
          :check-new="checkStation"
          :check-army="checkMove"
          @send="station"
        />
      </template>
      <template v-else>
        <p class="muted">
          La bataille se joue d’un coup, à l’arrivée de ton armée, contre toute la garnison de [{{ info.holder.tag }}] : ses armées
          l’entourent. Victorieuse, ton armée la chasse du lieu, et reste devant : les victoires de ta guilde sur ses gardiens comptent de
          nouveau, tant qu’aucune autre garnison n’y revient. Les bandes laissent passer une armée qui marche sur un poste.
        </p>
        <SpySection
          v-if="target.type === 'place'"
          :state="state"
          :now="now"
          :place="postPlace"
          :matches="
            (seen) => target.type === 'place' && seen.type === 'post' && seen.post.type === 'place' && seen.post.place === target.place
          "
          @spy="target.type === 'place' && emit('spy', { post: { place: target.place } })"
        />
        <ArmySender
          :state="state"
          :now="now"
          :place="postPlace"
          verb="Attaquer la garnison"
          :form-id="`attack-${info.key}`"
          :check-new="checkAssault"
          :check-army="checkCharge"
          @send="assaultGarrison"
        />
      </template>
    </template>
  </article>
</template>

<style scoped>
/* La fiche remplit le panneau : la barre d'action se pose en bas, et y reste quand il défile. */
.target-card {
  flex: 1 0 auto;
}

.garrison strong {
  color: var(--gilt);
}

.study {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.35rem;
}

/* La vie d'un boss, et ce qu'il laisse aux héros. */
.boss-bar {
  height: 10px;
  border-radius: 5px;
  background: var(--stone);
  overflow: hidden;
}

.boss-bar span {
  display: block;
  height: 100%;
  background: var(--ember);
}

.boss-gifts {
  margin: 4px 0 0;
  padding-left: 1.2em;
  list-style: disc;
}

.foes {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.loot {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem 0.9rem;
  font-variant-numeric: tabular-nums;
}

.warning {
  font-size: 0.9rem;
  color: var(--ember);
}

.hint {
  font-size: 0.9rem;
  color: var(--gilt);
}

.allied {
  color: var(--heal);
}

.race {
  margin: 0;
  padding-left: 1.2rem;
}

.caster {
  color: var(--mana);
}

/* Les traits d'un monstre (rapide, armure, vole, sans peur…), sous son nom. */
.traits {
  display: block;
  padding-left: 1.6rem;
  font-size: 0.85rem;
  color: var(--faded);
}

.sub-title {
  font: 700 1rem/1.2 var(--font-body);
}

.send {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--seam);
}
</style>
