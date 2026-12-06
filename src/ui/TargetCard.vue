<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import type { ArmyRequest, GarrisonRequest, SpyRequest, WarRequest } from '../game/actions'
import {
  GARRISON_MAX_ARMIES,
  NODE_KINDS,
  RESOURCES,
  RESOURCE_IDS,
  MAX_ATTACKERS,
  PLACE_REINFORCE_MAX,
  REAR_ATTACK_BONUS,
  SIDE_ATTACK_BONUS,
  STARVATION_ATTACK_MALUS,
  UNIT_IDS,
  type Army,
  type HeroId,
  type MonsterId,
  type Resources,
} from '../game/config'
import {
  armySize,
  bandBattle,
  bandFoe,
  bandFighting,
  bandsNearPath,
  carryCapacity,
  checkDragon,
  checkMarch,
  checkMarchSlot,
  checkPostMarch,
  checkPostOrder,
  checkWarMarch,
  checkWarOrder,
  inGarrison,
  dragonLevel,
  gatherRate,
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
  getHeroDef,
  getMonster,
  getNode,
  getUnit,
  heroArmy,
  heroResting,
  marchDuration,
  placeDefenders,
  placeFoe,
  placeGrowth,
  placeRef,
  raidArrival,
  siegeOf,
  targetPosition,
  timeUntilFamine,
  type Check,
  type GameState,
  type Monsters,
  type PostOrder,
  type Target,
} from '../game/rules'
import { getInvasionTheme } from '../game/events'
import { getPlace, guardianCamp, placeKind } from '../game/holy'
import type { HolyView } from './api'
import ArmySender from './ArmySender.vue'
import SpySection from './SpySection.vue'
import CountPicker from './CountPicker.vue'
import ManaList from './ManaList.vue'
import { formatAmount, formatDuration } from './format'
import { holyOf, ownProgress, placeBonusText } from './holy'
import { monsterMana, restingMana, tired } from './mana'
import { heroWords, statLines, traitLines } from './stats'
import { STATUS_ICONS, armyStatusText, bandName } from './world'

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
  march: [troops: Army, hero: HeroId | null, dragon: boolean]
  order: [army: number]
  attack: [request: WarRequest]
  garrison: [request: GarrisonRequest]
  spy: [request: SpyRequest]
}>()

/** « de bois », « d’or » : le nom d'une ressource après « un gisement ». */
function ofResource(id: keyof typeof RESOURCES): string {
  const name = RESOURCES[id].name.toLowerCase()
  return /^[aeiouh]/.test(name) ? `d’${name}` : `de ${name}`
}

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
      // Son butin grandit avec la force qu'il a prise en s'installant.
      loot: foeLoot(campFoe(camp)),
      // Il se bat contre une de tes armées : une autre peut le prendre à revers.
      fighting: props.state.battles.some((battle) => battle.foes.some((foe) => foe.camp === camp.id)),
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
      name: band.assault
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
      arrival: raidArrival(band),
      besieging: siegeOf(props.state)?.foes.some((foe) => foe.band === band.id) ?? false,
      // Elle se bat contre une de tes armées : une autre armée peut la prendre à revers.
      fighting: bandFighting(props.state, band.id),
      encampment: band.encampment !== null,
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
    // Une compagnie de gardiens à la mesure de ta cité : celle qui t'attend.
    const growth = placeGrowth(props.state, place)
    const view = holyOf(props.holy, place)
    const holder = view?.holder ?? null
    return {
      key: place.id,
      kind: 'place' as const,
      icon: place.icon,
      name: place.name,
      level: getCampKind(guardianCamp(place)).level,
      monsters: placeDefenders(place, growth),
      loot: foeLoot(placeFoe(props.state, place)),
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
    }
  }
  return null
})
const gathering = computed(() => info.value?.kind === 'node')

// --- La nouvelle armée : toutes les troupes de la cité, et un héros libre à leur tête ---

/** Un héros fait pour récolter : ses compétences aident à la récolte. */
function gathers(id: HeroId): boolean {
  return getHeroDef(id).skills.some((skill) => skill.effect.kind === 'gatherSpeed' || skill.effect.kind === 'load')
}

const freeHeroes = computed(() =>
  props.state.heroes
    .filter((recruited) => !heroArmy(props.state, recruited.id))
    .map((recruited) => ({
      id: recruited.id,
      level: recruited.level,
      def: getHeroDef(recruited.id),
      words: heroWords(getHeroDef(recruited.id)),
      // Blessé : il commande, sans se battre en personne, jusqu'à ce qu'il soit remis.
      rest: recruited.restUntil !== null && heroResting(props.state, recruited.id, props.now) ? recruited.restUntil - props.now : null,
    })),
)
const chosenHero = computed(() => freeHeroes.value.find((h) => h.id === hero.value) ?? null)
const selection = reactive<Army>({ ...props.state.troops })
// Par défaut : un récolteur pour un gisement, un combattant sinon.
const hero = ref<HeroId | null>(
  (freeHeroes.value.find((h) => gathers(h.id) === gathering.value) ?? freeHeroes.value[0])?.id ?? null,
)

// Le dragon, s'il est né : il part par défaut pour un combat, s'il est dans son aire et en forme.
const dragon = computed(() => {
  if (props.state.dragon?.stage !== 'grown') return null
  const check = checkDragon(props.state)
  return { level: dragonLevel(props.state), ok: check.ok, reason: check.ok ? null : check.reason }
})
const withDragon = ref(!gathering.value && checkDragon(props.state).ok)
const takeDragon = computed(() => withDragon.value && dragon.value?.ok === true)

const position = computed(() => targetPosition(props.state, props.target))
const march = computed(() => (position.value ? marchDuration(props.state, props.state.city, position.value, hero.value) : 0))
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
// Les lanceurs de sorts choisis pour la nouvelle armée, qui n'ont pas retrouvé tout leur mana.
const sentMana = computed(() => tired(restingMana({ ...selection }, props.state.garrisonMana, props.now)))

// Les bandes (et les raids) près du chemin depuis la cité.
const dangers = computed(() =>
  position.value ? bandsNearPath(props.state, props.state.city, position.value, props.target).map(bandName) : [],
)

const available = computed(() => UNIT_IDS.filter((id) => props.state.troops[id] > 0))
const blocked = computed(() => {
  const slot = checkMarchSlot(props.state, props.target)
  if (!slot.ok) return slot.reason
  if (available.value.length === 0) return 'Aucune troupe dans la cité : entraîne-en à la Caserne.'
  return null
})
// Pour une récolte : ce que l'armée choisie pourra porter, et en combien de temps elle le ramassera.
const harvest = computed(() => {
  const node = info.value
  if (node?.kind !== 'node') return null
  const troops = { ...selection }
  const amount = Math.min(carryCapacity(props.state, troops, hero.value), node.remaining)
  const rate = gatherRate(props.state, troops, node.resource, hero.value)
  return { amount, seconds: rate > 0 ? amount / rate : 0 }
})
// Les réserves de nourriture seront-elles vides quand l'armée arrivera ?
const hungryOnArrival = computed(() => {
  const famineIn = timeUntilFamine(props.state)
  return !gathering.value && famineIn !== null && famineIn < march.value
})
const malusPercent = Math.round(STARVATION_ATTACK_MALUS * 100)
const sidePercent = Math.round(SIDE_ATTACK_BONUS * 100)
// Le premier rang : combien de soldats au corps à corps se battent à la fois sur un pan.
const width = computed(() => frontRank(props.state))
const rearPercent = Math.round(REAR_ATTACK_BONUS * 100)
const check = computed(() => checkMarch(props.state, props.target, { ...selection }, hero.value, takeDragon.value))
/** Les troupes choisies pour la nouvelle armée. */
const sentCount = computed(() => armySize({ ...selection }))

function send() {
  if (check.value.ok) emit('march', { ...selection }, hero.value, takeDragon.value)
}

// --- La garnison d'un lieu saint que tient une guilde : la tenir (la sienne), ou l'attaquer (une autre) ---

/** Un lieu saint tenu montre ses gardiens, puis sa garnison dans un second onglet. */
const tab = ref<'guardians' | 'garrison'>('guardians')
const holdingGuild = computed(() => (info.value?.kind === 'place' ? info.value.holder : null))
const garrisonTab = computed(() => holdingGuild.value !== null && tab.value === 'garrison')
/** Tes armées qui gardent ce lieu, ou qui s'y rendent. */
const posted = computed(() => {
  const target = props.target
  if (target.type !== 'place') return []
  return props.state.armies
    .filter((army) => army.post?.post.type === 'place' && army.post.post.place === target.place)
    .map((army) => ({ id: army.id, size: armySize(army.troops), left: inGarrison(army, props.now) ? null : Math.max(0, army.post!.arriveAt - props.now) }))
})
const postPlace = computed(() => (info.value?.kind === 'place' ? info.value.position : { x: 0, y: 0 }))
const postOrder = computed<PostOrder | null>(() => {
  const holder = holdingGuild.value
  if (!holder || props.target.type !== 'place') return null
  return { post: { type: 'place', place: props.target.place }, guild: { id: holder.id, name: holder.name, tag: holder.tag }, place: postPlace.value }
})
const garrisonFull = computed(() => info.value?.kind === 'place' && info.value.defenders.length >= GARRISON_MAX_ARMIES)
const checkStation = (troops: Army, chosen: HeroId | null, flying: boolean): Check =>
  garrisonFull.value ? { ok: false, reason: 'La garnison est au complet' } : checkPostMarch(props.state, postPlace.value, troops, chosen, flying)
const checkMove = (army: number): Check =>
  !postOrder.value ? { ok: false, reason: 'Aucune guilde ne tient ce lieu' } : garrisonFull.value ? { ok: false, reason: 'La garnison est au complet' } : checkPostOrder(props.state, army, postOrder.value)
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

const fieldArmies = computed(() =>
  props.state.armies
    .filter((army) => army.status !== 'fighting')
    .map((army) => ({
      id: army.id,
      icon: STATUS_ICONS[army.status],
      hero: army.hero === null ? null : getHeroDef(army.hero).icon,
      size: armySize(army.troops),
      status: armyStatusText(props.state, army),
    })),
)
</script>

<template>
  <article v-if="info" class="plaque target-card">
    <header class="plaque-head">
      <span class="plaque-icon" aria-hidden="true">
        {{ info.kind === 'node' ? NODE_KINDS[info.resource].icon : info.kind === 'place' ? info.icon : foes[0]?.monster.icon }}
      </span>
      <div>
        <h2 class="plaque-name">{{ info.name }}</h2>
        <p class="plaque-level">Niveau {{ info.level }} · {{ formatDuration(march) }} de marche</p>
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
        🛡️ Une garnison de [{{ info.holder.tag }}] garde ce lieu : tant qu’elle s’y tient, les victoires des autres guildes
        sur ses gardiens ne comptent pas. Vaincs-la d’abord (onglet Garnison).
      </p>
    </template>

    <template v-if="!garrisonTab">
    <template v-if="info.kind === 'node'">
      <p>
        Un gisement {{ ofResource(info.resource) }} : il en reste
        <strong>{{ formatAmount(info.remaining) }}</strong> {{ RESOURCES[info.resource].icon }}.
      </p>
      <p class="muted">
        Chaque troupe en ramasse {{ formatAmount(NODE_KINDS[info.resource].gatherRate * 60) }} par minute. Quand
        l’armée ne peut plus rien porter, ou que le gisement est vide, elle rentre d’elle-même à la cité.
      </p>
    </template>
    <template v-else>
      <template v-if="info.kind === 'band' && info.raid">
        <p v-if="info.besieging" class="warning" role="status">
          Ce raid assiège ta cité : tes troupes et les gardes des Remparts se battent aux portes.
        </p>
        <p v-else-if="info.arrival !== null" class="warning" role="status">
          Ce raid marche sur ta cité : il l’atteindra dans <strong>{{ formatDuration(info.arrival - now) }}</strong>.
        </p>
        <p v-else class="warning" role="status">Ce raid se bat en chemin contre une de tes armées.</p>
        <p v-if="info.assault" class="hint">
          Un raid du grand assaut de la semaine : le repousser rapporte 2 heures de production, en plus de son butin.
        </p>
        <p class="muted">
          Arrête-le en chemin avec une armée, ou laisse tes troupes et les gardes des Remparts le repousser aux
          portes. En chemin, il attaque toute armée qui entre dans sa zone d’aggro.<template v-if="info.weakened">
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
          Tenu par {{ info.holder.emblem }} [{{ info.holder.tag }}] {{ info.holder.name }}<template v-if="info.ours">,
            ta guilde</template
          >.
        </p>
        <p v-else>Ses gardiens le tiennent : aucune guilde ne l’a encore pris.</p>
        <p v-if="info.fighting" class="warning" role="status">
          Ses gardiens se battent contre une de tes armées. Envoie d’autres armées les frapper de côté (+{{ sidePercent }} %
          d’attaque) ou de dos (+{{ rearPercent }} %).
        </p>
        <p class="muted">
          Des compagnies de gardiens le tiennent, chacune aussi forte qu’une bande de son niveau autour de ta cité (le
          tiers d’un camp) : une bonne armée en vient à bout seule, plusieurs armées plus sûrement. Chaque compagnie vaincue par un membre compte pour sa guilde : la première qui en a vaincu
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
          Renfort de ta guilde : {{ info.reinforcement }} compagnie{{ info.reinforcement > 1 ? 's' : '' }}.
        </p>
        <p v-if="info.mine > 0" class="muted">
          Tu y as vaincu {{ info.mine }} compagnie{{ info.mine > 1 ? 's' : '' }} de gardiens.
        </p>
      </template>
      <template v-else-if="info.kind === 'camp'">
        <p v-if="info.fighting" class="warning" role="status">
          Il se bat contre une de tes armées. Envoie d’autres armées le frapper de côté (+{{ sidePercent }} %
          d’attaque) ou de dos (+{{ rearPercent }} %) : jusqu’à {{ MAX_ATTACKERS }} troupes peuvent l’entourer.
        </p>
        <p class="warning">
          Un camp de monstres : quand il s’installe, il est plus fort que toute l’armée de ta cité. Il garde cette
          force : quand ta cité aura grandi, tu pourras le vaincre ; d’ici là, il faut des alliés. (Pour tester seul,
          le mode d’essai du Menu renforce tes troupes.)
        </p>
        <p class="muted">
          Ses défenseurs ne quittent pas leur camp et n’attaquent personne, mais chaque bataille les trouve au complet.
          Vaincu, il disparaît, et un autre camp s’installera ailleurs.
        </p>
      </template>
      <template v-else-if="info.kind === 'band' && info.encampment">
        <p class="muted">{{ ENCAMPMENT_TEXTS[info.bandKind] ?? '' }}</p>
        <p v-if="info.hunting" class="warning" role="status">Elle poursuit une de tes armées !</p>
        <p class="warning">
          Une épreuve pour plusieurs armées : seule, la tienne n’en viendra sans doute pas à bout. (Pour tester seul,
          le mode d’essai du Menu renforce tes troupes.) Gare aussi aux pièges cachés sur les passages du campement :
          la première armée qui passe dessus y laisse des troupes.
        </p>
        <p v-if="info.resetAt !== null" class="muted">
          Le campement se repeuple dans {{ formatDuration(Math.max(0, info.resetAt - now)) }} : patrouilles et chefs
          reviennent, ses pièges sont tendus à nouveau, et sa porte se referme.
        </p>
      </template>
      <template v-else-if="info.kind === 'band'">
        <p v-if="info.invasion" class="hint" role="status">
          <span aria-hidden="true">{{ info.invasion.icon }}</span> Une bande d’invasion ({{ info.invasion.name }}) : deux fois
          plus de butin, et 2 points pour la Grande Chasse. Elle s’en ira dans {{ formatDuration(Math.max(0, info.invasionEnds - now)) }}.
        </p>
        <p v-if="info.fighting" class="warning" role="status">
          Elle se bat contre une de tes armées. Envoie une autre armée la frapper de côté (+{{ sidePercent }} %
          d’attaque) ou de dos (+{{ rearPercent }} %) : jusqu’à {{ MAX_ATTACKERS }} troupes peuvent l’entourer.
        </p>
        <p v-else-if="info.hunting" class="warning" role="status">Elle poursuit une de tes armées !</p>
        <p v-else-if="info.returning" class="muted" role="status">Elle a renoncé à sa poursuite, et regagne sa ronde.</p>
        <p class="muted">
          Une bande de monstres : elle patrouille autour de son repaire. Si elle aperçoit une de tes armées (le cercle
          rouge sur la carte), elle la prend en chasse et l’attaque en la rattrapant ; elle renonce si elle s’éloigne
          trop de son repaire.<template v-if="info.weakened"> Une bataille l’a affaiblie : elle n’est plus au
            complet.</template
          >
        </p>
      </template>
      <ul class="foes" aria-label="Monstres">
        <li v-for="f in foes" :key="f.monster.id">
          <span aria-hidden="true">{{ f.monster.icon }}</span> {{ f.monster.name }} <strong>{{ f.count }}</strong>
          <span class="muted"> · se battent comme des {{ getUnit(f.monster.family).name }}</span>
          <span v-if="f.monster.spellCost !== undefined" class="caster"> · lancent des sorts</span>
          <span v-if="traitLines(f.monster).length" class="traits" :title="statLines(f.monster).join(' · ')">
            {{ traitLines(f.monster).join(' · ') }}
          </span>
        </li>
      </ul>
      <p class="muted">
        <span aria-hidden="true">🛡️</span> Premier rang : au corps à corps, de chaque côté, seuls
        {{ formatAmount(width) }} soldats par pan au contact se battent à la fois ; les autres attendent leur tour. Les
        archers et les mages tirent tous, et tant que les guerriers et les cavaliers tiennent le premier rang, le corps à
        corps ennemi les épargne. Plusieurs armées autour d’une cible apportent chacune leur premier rang.
      </p>
      <template v-if="foeMana.length">
        <p class="hint">
          Ses lanceurs de sorts n’ont pas retrouvé tout leur mana : ils frapperont moins fort. C’est le moment
          d’attaquer !
        </p>
        <ManaList :casters="foeMana" label="Mana des monstres" />
      </template>
      <p class="loot">
        Butin :
        <span v-for="item in loot" :key="item.id">
          <span aria-hidden="true">{{ RESOURCES[item.id].icon }}</span> {{ formatAmount(item.amount) }}
          <span class="sr-only">{{ RESOURCES[item.id].name }}</span>
        </span>
      </p>
    </template>

    <p v-if="dangers.length" class="warning">
      Attention, des monstres rôdent près du chemin depuis la cité : {{ dangers.join(', ') }}. Ils attaqueront
      ton armée s’ils la voient passer.
    </p>

    <section v-if="fieldArmies.length" class="field-armies" aria-labelledby="field-title">
      <h3 id="field-title" class="sub-title">Envoyer une armée déjà dehors</h3>
      <ul class="chips">
        <li v-for="army in fieldArmies" :key="army.id">
          <button type="button" class="chip" @click="emit('order', army.id)">
            <span aria-hidden="true">{{ army.icon }}</span>
            <span v-if="army.hero" aria-hidden="true">{{ army.hero }}</span>
            {{ army.size }}
            <span class="chip-tag">{{ army.status }}</span>
          </button>
        </li>
      </ul>
    </section>

    <form v-if="!blocked" :id="`send-${info.key}`" class="send" @submit.prevent="send">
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
      <p v-else-if="state.heroes.length" class="muted">Tes héros mènent déjà d’autres armées.</p>

      <div v-if="dragon" class="dragon-pick">
        <button
          type="button"
          class="chip"
          :aria-pressed="takeDragon"
          :disabled="!dragon.ok"
          @click="withDragon = !withDragon"
        >
          <span aria-hidden="true">🐉</span>
          Emmener le dragon
          <span class="chip-tag">niv. {{ dragon.level }}</span>
        </button>
        <p v-if="dragon.reason" class="muted">{{ dragon.reason }}.</p>
      </div>

      <div v-for="id in available" :key="id" class="pick">
        <label :for="`send-${info.key}-${id}`">
          {{ getUnit(id).icon }} {{ getUnit(id).name }} <span class="muted">(max {{ state.troops[id] }})</span>
        </label>
        <CountPicker
          :id="`send-${info.key}-${id}`"
          v-model="selection[id]"
          :max="state.troops[id]"
          :label="`${getUnit(id).name} à envoyer`"
        />
      </div>

      <p v-if="harvest && harvest.amount > 0 && info.kind === 'node'" class="muted">
        Ton armée rapportera {{ formatAmount(harvest.amount) }} {{ RESOURCES[info.resource].icon }}, après environ
        {{ formatDuration(harvest.seconds * 1000) }} de récolte.
      </p>
      <p v-if="hungryOnArrival" class="warning">
        Tes réserves de nourriture seront vides à l’arrivée : tes troupes affamées perdront {{ malusPercent }} % de
        leur attaque.
      </p>
      <template v-if="!gathering && sentMana.length">
        <p class="warning">
          Tes lanceurs de sorts n’ont pas retrouvé tout leur mana : ils lanceront moins de sorts. Leur mana remonte
          pendant la marche.
        </p>
        <ManaList :casters="sentMana" />
      </template>
    </form>
    <p v-else class="reason">{{ blocked }}</p>

    <!-- Le départ de la nouvelle armée, collé en bas du panneau : on le voit sans défiler -->
    <div v-if="!blocked" class="action-bar">
      <p class="reason">{{ check.ok ? `${formatAmount(sentCount)} troupe${sentCount > 1 ? 's' : ''}` : check.reason }}</p>
      <button class="btn" type="submit" :form="`send-${info.key}`" :disabled="!check.ok">
        {{ info.kind === 'node' ? 'Récolter' : info.kind === 'band' && info.raid ? 'Intercepter' : 'Attaquer' }}
      </button>
    </div>
    </template>

    <!-- La garnison d'un lieu saint tenu -->
    <template v-else-if="info.kind === 'place' && info.holder">
      <p v-if="info.garrison.armies > 0" class="garrison">
        🛡️ <strong>{{ info.garrison.armies }} armée{{ info.garrison.armies > 1 ? 's' : '' }}</strong> en garnison :
        {{ formatAmount(info.garrison.troops) }} troupes.
      </p>
      <p v-else class="muted">🛡️ Personne ne le garde.</p>
      <template v-if="info.ours">
        <ul v-if="info.defenders.length" class="defenders">
          <li v-for="(defender, i) in info.defenders" :key="i" :class="{ allied: defender.mine }">
            {{ defender.name }} · {{ formatAmount(defender.troops) }} troupes<template v-if="defender.arriving"> · en chemin</template>
          </li>
        </ul>
        <p v-for="army in posted" :key="army.id" class="allied">
          Ton armée de {{ formatAmount(army.size) }} troupes
          <template v-if="army.left === null">y tient garnison.</template>
          <template v-else>y arrive dans {{ formatDuration(army.left) }}.</template>
        </p>
        <p class="muted">
          Tant qu’une garnison de ta guilde le garde, les victoires des autres guildes sur ses gardiens ne comptent pas :
          elles doivent d’abord la vaincre. Ses armées s’y battent ensemble, chacune avec les bonus de sa cité
          ({{ GARRISON_MAX_ARMIES }} au plus). Les bandes laissent passer une armée qui rejoint sa garnison ; elle y reste
          jusqu’à ce que tu la rappelles.
        </p>
        <ArmySender
          :state="state"
          :now="now"
          :place="postPlace"
          verb="Tenir garnison"
          :form-id="`garrison-${info.key}`"
          :check-new="checkStation"
          :check-army="checkMove"
          @send="station"
        />
      </template>
      <template v-else>
        <p class="muted">
          La bataille se joue d’un coup, à l’arrivée de ton armée, contre toute la garnison de [{{ info.holder.tag }}] : ses
          armées l’entourent. Victorieuse, ton armée la chasse du lieu, et reste devant : les victoires de ta guilde sur
          ses gardiens comptent de nouveau, tant qu’aucune autre garnison n’y revient. Les bandes laissent passer une
          armée qui marche sur un poste.
        </p>
        <SpySection
          v-if="target.type === 'place'"
          :state="state"
          :now="now"
          :place="postPlace"
          :matches="(seen) => target.type === 'place' && seen.type === 'post' && seen.post.type === 'place' && seen.post.place === target.place"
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
/* Les onglets d'une fiche : sous son en-tête, dans le cours du texte. */
.card-tabs {
  position: static;
  margin: 0;
  border-radius: 6px;
}

/* La fiche remplit le panneau : la barre d'action se pose en bas, et y reste quand il défile. */
.target-card {
  flex: 1 0 auto;
}

.garrison strong {
  color: var(--gilt);
}

.defenders {
  margin: 0;
  padding-left: 1.2rem;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  font-variant-numeric: tabular-nums;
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
