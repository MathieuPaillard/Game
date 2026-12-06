<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { GarrisonRequest, SpyRequest, WarRequest } from '../game/actions'
import {
  DRAGON_EGG_ICON,
  RESOURCES,
  TRIAL_BOOST,
  RESOURCE_IDS,
  ASSAULT_NOTICE_HOURS,
  RAID_CASTLE_LEVEL,
  TRAVEL_STONE,
  type Army,
  type BuildingId,
  type AttributeId,
  type HeroId,
  type SlotId,
  type SpellId,
  type TechId,
  type UnitId,
} from '../game/config'
import {
  armyBattle,
  armySize,
  checkFinish,
  bandFighting,
  checkOrder,
  currentQuest,
  getArmy,
  getBand,
  getBuilding,
  getHeroDef,
  getNode,
  getRace,
  getSpell,
  getTech,
  getUnit,
  maxArmies,
  maxConstructions,
  constructionOf,
  netPerHour,
  questProgress,
  siegeOf,
  attributePoints,
  skillPoints,
  protectedAmount,
  timeUntilFamine,
  warGoalText,
  type GameState,
  type Target,
} from '../game/rules'
import AccountLine from './AccountLine.vue'
import type { HolyView, MapStructure, Neighbour, PostMarch } from './api'
import ArmyCard from './ArmyCard.vue'
import type { AwayReport } from './away'
import BuildingPanel from './BuildingPanel.vue'
import CityMap from './CityMap.vue'
import DefenseCard from './DefenseCard.vue'
import DragonCard from './DragonCard.vue'
import EventsPanel from './EventsPanel.vue'
import GuildPanel from './GuildPanel.vue'
import { guildWaiting, useGuild } from './guild'
import GarrisonCard from './GarrisonCard.vue'
import HeroPanel from './HeroPanel.vue'
import HospitalCard from './HospitalCard.vue'
import NoticeBar from './NoticeBar.vue'
import QuestBanner from './QuestBanner.vue'
import ReportsPanel from './ReportsPanel.vue'
import ResearchPanel from './ResearchPanel.vue'
import ResourceBar from './ResourceBar.vue'
import SidePanel from './SidePanel.vue'
import SpellList from './SpellList.vue'
import NeighbourCard from './NeighbourCard.vue'
import PlaceCard from './PlaceCard.vue'
import ScoutsCard from './ScoutsCard.vue'
import StructureCard from './StructureCard.vue'
import TargetCard from './TargetCard.vue'
import TrainingList from './TrainingList.vue'
import WorldMap from './WorldMap.vue'
import { formatAmount, formatClock, formatDuration } from './format'
import { MOTIONS, chooseMotion, motion } from './motion'
import { resourcesText, rewardTitle } from './events'
import { festivalAt } from '../game/events'
import { can } from '../game/guilds'
import { getStructure, nearestBuildable } from '../game/territory'
import { getPlace } from '../game/holy'
import type { Point } from './maps'
import type { CitySelection, Panel } from './screen'
import { STATUS_ICONS, armyStatusText, chasers, incomingRaids, type Selection } from './world'
import { foeName, of, playerName, reportTitle } from './battleLog'
import { foundText, scoutGoalText } from './scouting'

// L'écran de jeu, pensé pour le mode paysage : la carte (la cité, ou ses alentours) remplit l'écran.
// Par-dessus : les ressources en haut, des boutons aux coins, et ce qui est en cours sur les côtés.
// Toucher quelque chose sur la carte ouvre son panneau, à côté de la carte.
const props = defineProps<{
  state: GameState
  now: number
  awayReport: AwayReport | null
  notice: string | null
  offline: boolean
  /** Le joueur connecté, ou null pour une partie sans compte. */
  player: string | null
  /** Les cités des autres joueurs autour de la sienne (en ligne). */
  neighbours: Neighbour[]
  /** Les forts et les tours des guildes alentour (en ligne). */
  structures: MapStructure[]
  /** Les lieux saints tenus par des guildes, ou que des guildes veulent prendre (en ligne). */
  holy: HolyView[]
  /** Les armées d'autres joueurs en marche sur les postes de sa guilde (en ligne). */
  marches: PostMarch[]
}>()
const emit = defineEmits<{
  upgrade: [building: BuildingId]
  research: [tech: TechId]
  train: [unit: UnitId, count: number]
  recruit: [hero: HeroId]
  learn: [hero: HeroId, skill: string]
  raise: [hero: HeroId, attribute: AttributeId]
  equip: [hero: HeroId, item: number]
  unequip: [hero: HeroId, slot: SlotId]
  salvage: [item: number]
  claim: [quest: string]
  cast: [spell: SpellId]
  hatch: []
  march: [target: Target, troops: Army, hero: HeroId | null, dragon: boolean]
  order: [army: number, target: Target]
  attack: [request: WarRequest]
  garrison: [request: GarrisonRequest]
  scout: [x: number, y: number]
  spy: [request: SpyRequest]
  dismiss: [troops: Army]
  heal: [troops: Army]
  trial: [on: boolean]
  finish: []
  restart: []
  dismissAway: []
  dismissNotice: []
  logout: []
  goOnline: []
}>()

const CITY: Target = { type: 'city' }

/** Les panneaux de ce qu'on touche aux alentours. */
const WORLD_PANELS: Panel['kind'][] = ['target', 'army', 'neighbour', 'structure', 'place']

// --- Ce qu'on regarde : la cité ou ses alentours, et le panneau ouvert ---

const view = ref<'city' | 'world'>('city')
const opened = ref<Panel | null>(null)

// Une armée rentrée, une bande vaincue, un gisement épuisé : leur panneau se referme.
const panel = computed<Panel | null>(() => {
  const current = opened.value
  if (!current) return null
  if (current.kind === 'army') return getArmy(props.state, current.id) ? current : null
  if (current.kind === 'neighbour') return props.neighbours.some((city) => city.id === current.id) ? current : null
  if (current.kind === 'structure') return props.structures.some((structure) => structure.id === current.id) ? current : null
  if (current.kind === 'target') {
    const target = current.target
    if (target.type === 'band' && !getBand(props.state, target.band)) return null
    if (target.type === 'node' && !getNode(props.state, target.node)) return null
  }
  return current
})

const citySelection = computed<CitySelection | null>(() => {
  const current = panel.value
  return current && (current.kind === 'building' || current.kind === 'garrison' || current.kind === 'heroes')
    ? current
    : null
})
const worldSelection = computed<Selection | null>(() => {
  const current = panel.value
  return current && WORLD_PANELS.includes(current.kind) ? (current as Selection) : null
})
const buildingId = computed(() => (panel.value?.kind === 'building' ? panel.value.id : null))
const target = computed(() => (panel.value?.kind === 'target' ? panel.value.target : null))
const selectedArmy = computed(() => (panel.value?.kind === 'army' ? getArmy(props.state, panel.value.id) : undefined))
const neighbour = computed(() => {
  const current = panel.value
  return current?.kind === 'neighbour' ? props.neighbours.find((city) => city.id === current.id) : undefined
})
const structure = computed(() => {
  const current = panel.value
  return current?.kind === 'structure' ? props.structures.find((s) => s.id === current.id) : undefined
})
const place = computed(() => {
  const current = panel.value
  return current?.kind === 'place' ? { x: current.x, y: current.y } : null
})

/** Un panneau neuf à chaque nouveau contenu : il s'ouvre toujours en haut de sa page. */
const panelKey = computed(() => {
  const current = panel.value
  if (!current) return ''
  if (current.kind === 'building' || current.kind === 'army' || current.kind === 'neighbour' || current.kind === 'structure') {
    return `${current.kind}-${current.id}`
  }
  if (current.kind === 'place') return `place-${current.x}-${current.y}`
  return current.kind === 'target' ? `target-${targetKey(current.target)}` : current.kind
})

const PANEL_LABELS: Record<Panel['kind'], string> = {
  building: 'Bâtiment',
  garrison: 'Garnison',
  heroes: 'Héros',
  target: 'Aux alentours',
  army: 'Armée',
  neighbour: 'Cité voisine',
  structure: 'Territoire',
  place: 'Cet endroit',
  quest: 'Objectif',
  reports: 'Rapports',
  events: 'Événements',
  guild: 'Guilde',
  menu: 'Menu',
}

/** Ce que fait chaque bâtiment qui a une fonction : le nom de son premier onglet. */
const BUILDING_TASKS: Partial<Record<BuildingId, string>> = {
  barracks: 'Entraîner',
  academy: 'Rechercher',
  mageTower: 'Sorts',
  walls: 'Défense',
  hospital: 'Soins',
  dragonRoost: 'Dragon',
  scoutRelay: 'Éclaireurs',
}

/** L'en-tête du panneau d'un bâtiment : son nom, et son niveau. */
const panelTitle = computed(() => {
  const id = buildingId.value
  if (!id) return null
  const building = getBuilding(id)
  const level = props.state.levels[id]
  return { title: `${building.icon} ${building.name}`, badge: level > 0 ? `niv. ${level}` : 'à construire' }
})

/** Ouvre un panneau, et montre la carte qui va avec. */
function open(next: Panel | null) {
  opened.value = next
  if (!next) return
  if (next.kind === 'building' || next.kind === 'garrison') view.value = 'city'
  if (WORLD_PANELS.includes(next.kind)) view.value = 'world'
  if (next.kind === 'reports') seenReportAt.value = lastReportAt(props.state)
  if (next.kind === 'events') seenRewardAt.value = props.state.eventRewards[0]?.at ?? 0
}

/** Les boutons de l'écran : un second appui referme le panneau. */
function toggle(kind: 'heroes' | 'quest' | 'reports' | 'events' | 'guild' | 'menu') {
  open(panel.value?.kind === kind ? null : { kind })
}

function switchView() {
  view.value = view.value === 'city' ? 'world' : 'city'
  opened.value = null
}

function targetKey(t: Target): string {
  switch (t.type) {
    case 'camp':
      return t.camp
    case 'band':
      return `band-${t.band}`
    case 'node':
      return `node-${t.node}`
    case 'place':
      return `place-${t.place}`
    default:
      return t.type
  }
}

// --- Un message bref, en haut de la carte : un ordre impossible, par exemple ---

const toast = ref<{ text: string; good: boolean } | null>(null)
let toastTimer = 0
function flash(text: string, good = false) {
  toast.value = { text, good }
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => (toast.value = null), 4000)
}

// --- Les alentours : toucher, c'est ordonner ---

/**
 * Un ordre pour une armée dehors. Il part aussitôt, sans rien valider. Une armée qui se bat ne
 * bat en retraite que par son bouton (`forced`) : un toucher malheureux ne doit pas la dégager.
 * Toucher un autre adversaire de sa mêlée l'y tourne, sans quitter le combat.
 */
function command(armyId: number, to: Target, forced = false) {
  const army = getArmy(props.state, armyId)
  if (!army) return
  open({ kind: 'army', id: armyId })
  const melee = armyBattle(props.state, armyId)?.battle
  const sameMelee = melee?.foes.some(
    (foe) =>
      (to.type === 'band' && foe.band === to.band) ||
      (to.type === 'camp' && foe.camp === to.camp) ||
      (to.type === 'place' && foe.foe.type === 'place' && foe.foe.place === to.place),
  )
  if (army.status === 'fighting' && !forced && !sameMelee) {
    flash('Ton armée se bat. Pour la dégager, touche « Battre en retraite ».')
    return
  }
  // Une armée en marche sur une autre cité (ou un poste) ne renonce que par son bouton, et une garnison ne se quitte que
  // par le sien : un toucher malheureux ne doit pas les arrêter.
  if (army.war && !forced) {
    flash(`Ton armée marche sur ${warGoalText(army.war)}. Pour la rappeler, touche « Renoncer et rentrer ».`)
    return
  }
  if (army.post && !forced) {
    flash('Ton armée tient garnison. Pour la rappeler, touche « Quitter la garnison ».')
    return
  }
  const check = checkOrder(props.state, armyId, to)
  if (!check.ok) {
    flash(`${check.reason}.`)
    return
  }
  emit('order', armyId, to)
}

/** Un repère touché sur la carte des alentours. */
function selectInWorld(selection: Selection) {
  const army = selectedArmy.value
  if (selection.kind === 'army') {
    // Toucher de nouveau l'armée choisie la lâche.
    open(army?.id === selection.id ? null : selection)
  } else if (selection.kind === 'neighbour' || selection.kind === 'structure' || selection.kind === 'place') {
    // La cité d'un autre joueur (sa fiche permet de l'attaquer), un fort ou une tour : on ouvre sa fiche.
    open(selection)
  } else if (army) {
    command(army.id, selection.target)
  } else if (selection.target.type === 'city') {
    switchView()
  } else {
    open(selection)
  }
}

/**
 * Le sol touché : l'armée choisie y va. Sinon, un panneau ouvert se ferme ; ou bien le sol touché ouvre « Cet endroit »
 * (pour y envoyer un éclaireur ; dans une guilde, pour y bâtir ou s'y installer), à l'endroit où bâtir le plus proche
 * pour qui le peut.
 */
function tapWorld(point: Point) {
  const army = selectedArmy.value
  if (army) {
    command(army.id, { type: 'point', x: Math.round(point.x), y: Math.round(point.y) })
    return
  }
  if (panel.value) {
    open(null)
    return
  }
  const page = guildPage.value
  const builder = page?.guild ? can(page.me.rank, 'build') : false
  const spot = (builder && nearestBuildable(point)) || { x: Math.round(point.x), y: Math.round(point.y) }
  open({ kind: 'place', ...spot })
}

/** Ce qu'on bâtirait à l'endroit choisi : la terre qu'il tiendrait, montrée sur la carte. */
const preview = computed(() => {
  const spot = place.value
  const page = guildPage.value
  if (!spot || !page?.guild || !can(page.me.rank, 'build')) return null
  const kind = page.structures.some((s) => s.kind === 'fort') ? 'tower' : 'fort'
  return { ...spot, radius: getStructure(kind).radius, icon: getStructure(kind).icon }
})

// Une nouvelle armée sort de la cité : on la choisit dès qu'elle apparaît, pour la suivre et la diriger.
let knownArmies: number[] | null = null
function march(to: Target, troops: Army, hero: HeroId | null, dragon: boolean) {
  knownArmies = props.state.armies.map((army) => army.id)
  emit('march', to, troops, hero, dragon)
  void nextTick(() => (knownArmies = null))
}
watch(
  () => props.state.armies,
  (armies) => {
    const before = knownArmies
    if (!before) return
    const fresh = armies.find((army) => !before.includes(army.id))
    if (!fresh) return
    open({ kind: 'army', id: fresh.id })
    knownArmies = null
  },
)

/**
 * Attaquer la cité d'un autre joueur ou le poste d'une autre guilde, ou tenir garnison à un poste de la sienne : la
 * demande passe par le serveur, qui seul connaît les autres cités et les postes. La nouvelle armée (ou celle qu'on
 * envoie) est choisie dès que la réponse arrive, pour qu'on la suive sur la carte.
 */
function sendFar(request: WarRequest | GarrisonRequest, garrison = false) {
  if ('army' in request) open({ kind: 'army', id: request.army })
  else knownArmies = props.state.armies.map((army) => army.id)
  if (garrison && 'post' in request) emit('garrison', request)
  else emit('attack', request as WarRequest)
}

// --- Ce qui est affiché par-dessus la carte ---

const race = computed(() => getRace(props.state.race))
const cityName = computed(() => `Cité des ${race.value.name}`)

// La guilde (en ligne) : son sigle à côté du nom de la cité, son blason sur son bouton, et ce qui y attend
// le joueur (des aides à donner, des demandes d'entrée).
const guildApi = useGuild()
const guildPage = computed(() => (props.player === null ? null : (guildApi?.page.value ?? null)))
const guildInfo = computed(() => guildPage.value?.guild ?? null)
const guildCount = computed(() => guildWaiting(guildPage.value))
const rates = computed(() => netPerHour(props.state))
const safe = computed(() => protectedAmount(props.state))
// Le mode d'essai : quelque chose à achever tout de suite ?
const canFinish = computed(() => checkFinish(props.state).ok)
// La famine ne s'affiche sur la carte que lorsqu'elle approche : avant, le débit rouge du registre suffit.
const FAMINE_ALERT_MS = 2 * 60 * 60 * 1000
const famine = computed(() => {
  const left = timeUntilFamine(props.state)
  if (left === null || left > FAMINE_ALERT_MS) return null
  return props.state.resources.food >= 1 ? `Famine dans ${formatDuration(left)}` : 'Famine : tes troupes ont faim'
})

// Un raid marche sur la cité, ou l'assiège : l'alerte reste en haut de l'écran jusqu'à la fin.
const raidAlert = computed(() => {
  const siege = siegeOf(props.state)
  if (siege) return { siege: true, band: siege.foes[0]?.band ?? null, text: `Cité assiégée · manche ${siege.round + 1}` }
  const first = incomingRaids(props.state)[0]
  if (!first) return null
  const left = first.arrival === null ? null : Math.max(0, first.arrival - props.now)
  return {
    siege: false,
    band: first.band.id,
    text: left === null ? 'Raid : bataille en chemin' : `Raid dans ${formatClock(left)}`,
    label: left === null ? undefined : `Un raid arrive à la cité dans ${formatDuration(left)}`,
  }
})

// L'armée d'un autre joueur marche sur la cité : son nom et le compte à rebours, jusqu'à ce que la bataille soit jouée.
const warAlert = computed(() => {
  const first = props.state.incoming.find((attack) => attack.result === null)
  if (!first) return null
  const name = playerName(first.attacker)
  const left = first.arriveAt - props.now
  return left > 0
    ? { text: `${name} dans ${formatClock(left)}`, label: `L’armée ${of(name)} arrive à ta cité dans ${formatDuration(left)}` }
    : { text: `${name} à tes portes`, label: `L’armée ${of(name)} attaque ta cité` }
})

// Le grand assaut de la semaine : son compte à rebours s'affiche le jour d'avant (s'il vise la cité).
const assaultAlert = computed(() => {
  if (props.state.levels.castle < RAID_CASTLE_LEVEL) return null
  const left = props.state.assaultAt - props.now
  if (left > ASSAULT_NOTICE_HOURS * 60 * 60 * 1000 || left <= 0) return null
  return { text: `Grand assaut dans ${formatClock(left)}`, label: `Le grand assaut arrive à la cité dans ${formatDuration(left)}` }
})

// Les événements : l'icône de la fête en cours sur leur bouton, et un message à chaque récompense reçue.
const eventsIcon = computed(() => festivalAt(props.now)?.def.icon ?? '🏆')
const seenRewardAt = ref(props.state.eventRewards[0]?.at ?? 0)
const newReward = computed(() => (props.state.eventRewards[0]?.at ?? 0) > seenRewardAt.value)
let announcedRewardAt = props.state.eventRewards[0]?.at ?? 0
watch(
  () => props.state.eventRewards[0],
  (latest) => {
    if (!latest || latest.at <= announcedRewardAt) return
    announcedRewardAt = latest.at
    flash(`${rewardTitle(latest)} : ${resourcesText(latest.resources)}`, true)
  },
)

/** L'alerte touchée : pendant un siège, la défense de la cité ; sinon, le raid sur la carte des alentours. */
function onRaidAlert() {
  const alert = raidAlert.value
  if (!alert) return
  if (alert.siege) open({ kind: 'building', id: 'walls' })
  else if (alert.band !== null) open({ kind: 'target', target: { type: 'band', band: alert.band } })
}

/** Depuis la défense de la cité : voir un raid sur la carte des alentours. */
function showRaid(band: number) {
  open({ kind: 'target', target: { type: 'band', band } })
}

const quest = computed(() => {
  const def = currentQuest(props.state)
  if (!def) return null
  const { current, target: goal } = questProgress(props.state, def)
  return { def, done: current >= goal, current: Math.min(current, goal), goal }
})

/** L'étiquette de l'objectif : atteint, un toucher suffit pour recevoir la récompense ; sinon, elle ouvre sa page. */
function onQuestChip() {
  const current = quest.value
  if (!current?.done) {
    toggle('quest')
    return
  }
  const reward = RESOURCE_IDS.filter((id) => current.def.reward[id])
    .map((id) => `${RESOURCES[id].icon} ${formatAmount(current.def.reward[id] ?? 0)}`)
    .join('  ')
  const gift = current.def.gift === 'dragonEgg' ? `, et ${DRAGON_EGG_ICON} un œuf de dragon !` : ''
  emit('claim', current.def.id)
  flash(`Objectif atteint : ${current.def.name}. Récompense reçue : ${reward}${gift}`, true)
}

/** Ce qui est en cours dans la cité : chaque étiquette ouvre le bâtiment concerné. */
const activities = computed(() => {
  const state = props.state
  const list: { key: string; icon: string; label: string; endsAt: number; building: BuildingId }[] = []
  for (const works of state.constructions) {
    const building = getBuilding(works.building)
    list.push({
      key: `build-${building.id}`,
      icon: `🔨${building.icon}`,
      label: `${building.name} : niveau ${works.targetLevel} en construction`,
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
      label: `Entraînement : ${unit.name} +${training.count}`,
      endsAt: training.endsAt,
      building: 'barracks',
    })
  }
  // Les blessés en soins à l'hôpital.
  if (state.healing) {
    const count = armySize(state.healing.troops)
    list.push({
      key: 'healing',
      icon: '🏥🩹',
      label: `Soins : ${count} blessé${count > 1 ? 's' : ''}`,
      endsAt: state.healing.endsAt,
      building: 'hospital',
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
      label: `Sort en cours : ${spell.name}`,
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
 * Le résumé des travaux : les chantiers occupés sur ceux de la cité, les entraînements, la recherche, les soins,
 * l'éclosion et les sorts, puis la fin la plus proche.
 */
const works = computed(() => {
  const state = props.state
  const parts: { icon: string; count: string; words: string }[] = []
  const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`
  const slots = maxConstructions(state)
  if (state.constructions.length) {
    parts.push({ icon: '🔨', count: `${state.constructions.length}/${slots}`, words: `${plural(state.constructions.length, 'chantier')} sur ${slots}` })
  }
  if (state.trainings.length) parts.push({ icon: '⚔️', count: `${state.trainings.length}`, words: plural(state.trainings.length, 'entraînement') })
  if (state.research) parts.push({ icon: '📜', count: '', words: 'une recherche' })
  if (state.healing) parts.push({ icon: '🩹', count: '', words: 'des soins' })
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
  const goal = quest.value?.def.goal
  const id: BuildingId = goal?.kind === 'building' && !constructionOf(props.state, goal.building) ? goal.building : 'castle'
  open({ kind: 'building', id })
}

/** Ce qui peut se terminer pendant qu'on joue, et ce qu'on en dit alors. */
function worksOf(state: GameState): { key: string; endsAt: number; done: string }[] {
  const list: { key: string; endsAt: number; done: string }[] = []
  for (const works of state.constructions) {
    const building = getBuilding(works.building)
    list.push({ key: `build-${building.id}-${works.targetLevel}`, endsAt: works.endsAt, done: `🔨 ${building.name} : niveau ${works.targetLevel} terminé` })
  }
  if (state.research) {
    const tech = getTech(state.research.tech)
    list.push({
      key: `research-${tech.id}-${state.research.targetLevel}`,
      endsAt: state.research.endsAt,
      done: `📜 ${tech.name}${tech.maxLevel > 1 ? ` : niveau ${state.research.targetLevel}` : ''} trouvé`,
    })
  }
  for (const training of state.trainings) {
    const unit = getUnit(training.unit)
    list.push({ key: `train-${unit.id}-${training.endsAt}`, endsAt: training.endsAt, done: `⚔️ ${unit.name} : +${formatAmount(training.count)}` })
  }
  if (state.healing) {
    const count = armySize(state.healing.troops)
    list.push({ key: `heal-${state.healing.endsAt}`, endsAt: state.healing.endsAt, done: `🩹 ${count} blessé${count > 1 ? 's' : ''} guéri${count > 1 ? 's' : ''}` })
  }
  return list
}

// Un travail qui se termine pendant qu'on joue s'annonce : « 🔨 Ferme : niveau 3 terminé ».
watch(
  () => props.state,
  (state, before) => {
    if (!before || state === before) return
    const left = new Set(worksOf(state).map((work) => work.key))
    const done = worksOf(before).filter((work) => !left.has(work.key) && work.endsAt <= state.updatedAt)
    if (done.length) flash(done.map((work) => work.done).join(' · '), true)
    // Une bataille contre un autre joueur, jouée par le serveur : son issue s'annonce.
    const since = before.reports[0]?.at ?? -Infinity
    const wars = state.reports.filter((r) => r.at > since && (r.foe.type === 'player' || r.foe.type === 'post')).slice(0, 2)
    for (const report of wars) {
      const name = report.foe.type === 'player' ? playerName(report.foe) : foeName(report.foe)
      flash(`${report.post ? '🛡️' : '⚔️'} ${reportTitle(report)} : ${name.replace(/^⚔️ /, '')}`, report.outcome === 'victory')
    }
    // Un rapport d'éclaireur : ce qu'il a vu, ou un espion repéré dans la cité.
    const seen = before.scoutReports[0]?.at ?? -Infinity
    const scouting = state.scoutReports.filter((r) => r.at > seen).slice(0, 2)
    for (const report of scouting) {
      if (report.kind === 'spied') flash(`🔍 Un éclaireur ${of(playerName(report.spy))} a espionné ta cité.`, false)
      else if (report.target.type !== 'point') flash(`🔍 Rapport d’éclaireur : ${scoutGoalText(report.target, report.place)}`, true)
      else flash(`🔭 La brume se lève : ${scoutGoalText(report.target, report.place)}${foundText(report) ? ` · ${foundText(report)}` : ''}`, true)
    }
    // Une pierre de passage gagnée (un objectif, un palier, un camp vaincu) s'annonce aussi.
    const found = state.travelStones - before.travelStones
    if (found > 0) flash(`${TRAVEL_STONE.icon} ${found > 1 ? `${found} ${TRAVEL_STONE.plural.toLowerCase()}` : `Une ${TRAVEL_STONE.name.toLowerCase()}`} !`, true)
    // Un lieu saint pris ou perdu par la guilde (le même membre, toujours dans la même guilde).
    if (before.guild && state.guild) {
      const had = before.guild.places ?? []
      const has = state.guild.places ?? []
      const taken = has.filter((id) => !had.includes(id)).map((id) => getPlace(id)?.name)
      const lost = had.filter((id) => !has.includes(id)).map((id) => getPlace(id)?.name)
      if (taken.length) flash(`🏛️ Ta guilde prend un lieu saint : ${taken.join(', ')} !`, true)
      else if (lost.length) flash(`Ta guilde a perdu un lieu saint : ${lost.join(', ')}.`, false)
    }
  },
)

const armies = computed(() =>
  props.state.armies.map((army) => ({
    id: army.id,
    // En marche sur la cité d'un autre joueur : les épées croisées.
    icon: army.war ? '⚔️' : army.post ? '🛡️' : STATUS_ICONS[army.status],
    hero: army.hero === null ? null : getHeroDef(army.hero).icon,
    size: armySize(army.troops),
    status: armyStatusText(props.state, army),
    // Une bande la poursuit (sans compter celle qu'elle combat déjà).
    chased: chasers(props.state, army.id).some((band) => !bandFighting(props.state, band.id)),
  })),
)

// Les points dorés des boutons : quelque chose attend le joueur.
const heroesWaiting = computed(() => props.state.heroes.some((hero) => skillPoints(hero) > 0 || attributePoints(hero) > 0))
/** L'heure du dernier rapport, de bataille ou d'éclaireur. */
function lastReportAt(state: GameState): number {
  return Math.max(state.reports[0]?.at ?? 0, state.scoutReports[0]?.at ?? 0)
}
const seenReportAt = ref(lastReportAt(props.state))
const newReport = computed(() => lastReportAt(props.state) > seenReportAt.value)
/** Les rapports s'ouvrent sur ceux des éclaireurs : depuis le Relais, ou quand le dernier rapport venu en est un. */
const reportsOnScouts = ref(false)
function openReports(scouts: boolean) {
  reportsOnScouts.value = scouts
  open({ kind: 'reports' })
}
/** Le bouton des rapports : ils s'ouvrent sur les éclaireurs quand le dernier rapport qu'on n'a pas lu en est un. */
function toggleReports() {
  reportsOnScouts.value = newReport.value && (props.state.scoutReports[0]?.at ?? 0) > (props.state.reports[0]?.at ?? 0)
  toggle('reports')
}
const elsewhereBusy = computed(() =>
  view.value === 'city'
    ? props.state.armies.length > 0 || props.state.bands.some((band) => band.raid)
    : props.state.constructions.length > 0,
)

const awayGains = computed(() =>
  RESOURCE_IDS.filter((id) => (props.awayReport?.gains[id] ?? 0) >= 1).map((id) => ({
    id,
    amount: props.awayReport?.gains[id] ?? 0,
  })),
)
const confirmingRestart = ref(false)

// --- Le mode paysage ---

const HINT_KEY = 'royaume-astuce-paysage'
const rotateHint = ref(false)
function dismissRotateHint() {
  rotateHint.value = false
  try {
    localStorage.setItem(HINT_KEY, '1')
  } catch {
    // Stockage indisponible : l'astuce reviendra à la prochaine visite, tant pis.
  }
}

const canFullscreen = document.fullscreenEnabled === true
const fullscreen = ref(false)
function onFullscreenChange() {
  fullscreen.value = document.fullscreenElement !== null
}

/** Le plein écran, quand le navigateur le permet. Sur téléphone, il peut aussi bloquer l'écran en paysage. */
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen()
      return
    }
    await document.documentElement.requestFullscreen()
    const orientation = screen.orientation as ScreenOrientation & { lock?: (kind: string) => Promise<void> }
    await orientation.lock?.('landscape')
  } catch {
    // Refusé par le navigateur : on reste comme on est.
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && panel.value) open(null)
}

onMounted(() => {
  let seen = false
  try {
    seen = localStorage.getItem(HINT_KEY) === '1'
  } catch {
    // Stockage indisponible.
  }
  rotateHint.value = !seen && window.matchMedia('(orientation: portrait) and (pointer: coarse)').matches
  window.addEventListener('keydown', onKeydown)
  document.addEventListener('fullscreenchange', onFullscreenChange)
})
onBeforeUnmount(() => {
  window.clearTimeout(toastTimer)
  window.removeEventListener('keydown', onKeydown)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
})
</script>

<template>
  <div class="game">
    <header class="topbar">
      <p class="city-name">
        {{ cityName }}<span v-if="guildInfo" class="guild-tag" :title="guildInfo.name"> [{{ guildInfo.tag }}]</span>
      </p>
      <p v-if="state.trial" class="trial-badge">
        <span aria-hidden="true">🧪</span> Essai ×{{ TRIAL_BOOST }}
        <span class="sr-only">: le mode d’essai renforce tes troupes</span>
      </p>
      <ResourceBar :resources="state.resources" :rates="rates" :safe="safe" />
    </header>

    <div class="body">
      <main class="stage">
        <!-- Chaque carte garde sa vue (où l'on regardait, et le zoom) quand on passe à l'autre. -->
        <KeepAlive>
          <CityMap
            v-if="view === 'city'"
            :state="state"
            :now="now"
            :selection="citySelection"
            @select="open"
            @tap="open(null)"
          />
          <WorldMap
            v-else
            :state="state"
            :now="now"
            :selection="worldSelection"
            :city-name="cityName"
            :neighbours="neighbours"
            :structures="structures"
            :holy="holy"
            :marches="marches"
            :preview="preview"
            :guild="guildInfo?.id ?? null"
            @select="selectInWorld"
            @tap="tapWorld"
            @command="command"
          />
        </KeepAlive>

        <div class="hud">
          <!-- En haut à gauche : l'objectif, les alertes, et ce qui est en cours dans la cité -->
          <div class="hud-left">
            <button
              v-if="quest"
              type="button"
              class="hud-chip"
              :class="{ ready: quest.done }"
              :aria-pressed="panel?.kind === 'quest'"
              @click="onQuestChip"
            >
              <span aria-hidden="true">{{ quest.done ? '🎁' : '🎯' }}</span>
              <span class="text">{{ quest.done ? 'Recevoir la récompense' : quest.def.name }}</span>
              <span v-if="!quest.done" class="tag">{{ formatAmount(quest.current) }}/{{ formatAmount(quest.goal) }}</span>
            </button>
            <button
              v-if="raidAlert"
              type="button"
              class="hud-chip alert raid-alert"
              :aria-label="raidAlert.label"
              @click="onRaidAlert"
            >
              <span aria-hidden="true">{{ raidAlert.siege ? '⚔️' : '🔥' }}</span>
              <span class="text">{{ raidAlert.text }}</span>
            </button>
            <button
              v-if="warAlert"
              type="button"
              class="hud-chip alert raid-alert"
              :aria-label="warAlert.label"
              @click="open({ kind: 'building', id: 'walls' })"
            >
              <span aria-hidden="true">⚔️</span>
              <span class="text">{{ warAlert.text }}</span>
            </button>
            <button
              v-if="assaultAlert && !raidAlert"
              type="button"
              class="hud-chip alert"
              :aria-label="assaultAlert.label"
              @click="toggle('events')"
            >
              <span aria-hidden="true">⚔️</span>
              <span class="text">{{ assaultAlert.text }}</span>
            </button>
            <button v-if="famine" type="button" class="hud-chip alert" @click="open({ kind: 'garrison' })">
              <span aria-hidden="true">🌾</span>
              <span class="text">{{ famine }}</span>
            </button>
            <button v-if="rotateHint" type="button" class="hud-chip rotate-hint" @click="dismissRotateHint">
              <span aria-hidden="true">📱</span>
              <span class="text">Tourne l’écran : jeu en paysage</span>
              <span class="tag" aria-hidden="true">✕</span>
            </button>
            <!-- Les travaux : une étiquette qui les résume (dépliée, une étiquette par travail), et les chantiers libres -->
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
                  @click="open({ kind: 'building', id: activity.building })"
                >
                  <span aria-hidden="true">{{ activity.icon }}</span>
                  <span class="tag">{{ formatClock(activity.endsAt - now) }}</span>
                </button>
              </li>
            </ul>
          </div>

          <!-- En haut à droite, aux alentours : tes armées -->
          <div v-if="view === 'world'" class="hud-right">
            <p class="hud-chip static">Armées dehors : {{ state.armies.length }} / {{ maxArmies(state) }}</p>
            <ul v-if="armies.length" class="army-list" aria-label="Tes armées dehors">
              <li v-for="army in armies" :key="army.id">
                <button
                  type="button"
                  class="hud-chip army-chip"
                  :aria-pressed="selectedArmy?.id === army.id"
                  @click="selectInWorld({ kind: 'army', id: army.id })"
                >
                  <span aria-hidden="true">{{ army.icon }}</span>
                  <span v-if="army.hero" aria-hidden="true">{{ army.hero }}</span>
                  <span>{{ army.size }}</span>
                  <span class="text tag">{{ army.status }}</span>
                  <span v-if="army.chased" class="chased" title="Une bande la poursuit">
                    <span aria-hidden="true">❗</span><span class="sr-only">poursuivie</span>
                  </span>
                </button>
              </li>
            </ul>
          </div>

          <!-- Les messages : connexion perdue, ordre refusé -->
          <div class="hud-toasts">
            <NoticeBar :notice="notice" :offline="offline" @dismiss="emit('dismissNotice')" />
            <p v-if="toast" class="toast" :class="{ good: toast.good }" role="status">{{ toast.text }}</p>
          </div>


          <!-- En bas à gauche : passer de la cité aux alentours -->
          <div class="hud-bl">
            <button type="button" class="hud-btn big" @click="switchView">
              <span class="icon" aria-hidden="true">{{ view === 'city' ? '🗺️' : '🏰' }}</span>
              <span>{{ view === 'city' ? 'Alentours' : 'Cité' }}</span>
              <span v-if="elsewhereBusy" class="dot"><span class="sr-only">(en cours)</span></span>
            </button>
          </div>

          <!-- En bas à droite : les pages du jeu -->
          <nav class="hud-br" aria-label="Pages du jeu">
            <button
              type="button"
              class="hud-btn"
              :aria-label="heroesWaiting ? 'Héros (des points à placer)' : 'Héros'"
              :aria-pressed="panel?.kind === 'heroes'"
              @click="toggle('heroes')"
            >
              <span class="icon" aria-hidden="true">👑</span>
              <span>Héros</span>
              <span v-if="heroesWaiting" class="dot"></span>
            </button>
            <button
              type="button"
              class="hud-btn"
              :aria-label="newReport ? 'Rapports (nouveau rapport)' : 'Rapports'"
              :aria-pressed="panel?.kind === 'reports'"
              @click="toggleReports"
            >
              <span class="icon" aria-hidden="true">📜</span>
              <span>Rapports</span>
              <span v-if="newReport" class="dot"></span>
            </button>
            <button
              type="button"
              class="hud-btn"
              :aria-label="newReward ? 'Événements (nouvelle récompense)' : 'Événements'"
              :aria-pressed="panel?.kind === 'events'"
              @click="toggle('events')"
            >
              <span class="icon" aria-hidden="true">{{ eventsIcon }}</span>
              <span>Événements</span>
              <span v-if="newReward" class="dot"></span>
            </button>
            <button
              v-if="player !== null"
              type="button"
              class="hud-btn"
              :aria-label="guildCount ? `Guilde (${guildCount} en attente)` : 'Guilde'"
              :aria-pressed="panel?.kind === 'guild'"
              @click="toggle('guild')"
            >
              <span class="icon" aria-hidden="true">{{ guildInfo?.emblem ?? '🤝' }}</span>
              <span>Guilde</span>
              <span v-if="guildCount" class="dot"></span>
            </button>
            <button
              type="button"
              class="hud-btn"
              aria-label="Menu"
              :aria-pressed="panel?.kind === 'menu'"
              @click="toggle('menu')"
            >
              <span class="icon" aria-hidden="true">☰</span>
              <span>Menu</span>
            </button>
          </nav>
        </div>
      </main>

      <SidePanel
        v-if="panel"
        :key="panelKey"
        class="side"
        :label="PANEL_LABELS[panel.kind]"
        :title="panelTitle?.title"
        :badge="panelTitle?.badge"
        @close="open(null)"
      >
        <!-- Un bâtiment : sa fonction d'abord, puis son amélioration, dans deux onglets -->
        <BuildingPanel
          v-if="buildingId"
          :key="buildingId"
          :building="getBuilding(buildingId)"
          :state="state"
          :now="now"
          :task="BUILDING_TASKS[buildingId]"
          :task-at-zero="buildingId === 'walls' || buildingId === 'dragonRoost'"
          @upgrade="emit('upgrade', buildingId)"
        >
          <TrainingList
            v-if="buildingId === 'barracks'"
            :state="state"
            :now="now"
            @train="(unit, count) => emit('train', unit, count)"
          />
          <ResearchPanel
            v-else-if="buildingId === 'academy'"
            :state="state"
            :now="now"
            @research="(tech) => emit('research', tech)"
          />
          <SpellList v-else-if="buildingId === 'mageTower'" :state="state" :now="now" @cast="(spell) => emit('cast', spell)" />
          <DefenseCard v-else-if="buildingId === 'walls'" :state="state" :now="now" @show-raid="showRaid" />
          <HospitalCard
            v-else-if="buildingId === 'hospital'"
            :state="state"
            :now="now"
            @heal="(troops) => emit('heal', troops)"
          />
          <DragonCard
            v-else-if="buildingId === 'dragonRoost'"
            :state="state"
            :now="now"
            @hatch="emit('hatch')"
            @show-army="(id) => open({ kind: 'army', id })"
          />
          <ScoutsCard
            v-else-if="buildingId === 'scoutRelay'"
            :state="state"
            :now="now"
            @show="(place) => open({ kind: 'place', x: place.x, y: place.y })"
            @reports="openReports(true)"
          />
        </BuildingPanel>

        <GarrisonCard
          v-else-if="panel.kind === 'garrison'"
          :state="state"
          :now="now"
          @dismiss="(troops) => emit('dismiss', troops)"
          @open-barracks="open({ kind: 'building', id: 'barracks' })"
          @open-hospital="open({ kind: 'building', id: 'hospital' })"
        />

        <HeroPanel
          v-else-if="panel.kind === 'heroes'"
          :state="state"
          :now="now"
          @recruit="(hero) => emit('recruit', hero)"
          @learn="(hero, skill) => emit('learn', hero, skill)"
          @raise="(hero, attribute) => emit('raise', hero, attribute)"
          @equip="(hero, item) => emit('equip', hero, item)"
          @unequip="(hero, slot) => emit('unequip', hero, slot)"
          @salvage="(item) => emit('salvage', item)"
        />

        <TargetCard
          v-else-if="target"
          :key="targetKey(target)"
          :target="target"
          :state="state"
          :now="now"
          :holy="holy"
          :guild="guildInfo?.id ?? null"
          @march="(troops, hero, dragon) => march(target!, troops, hero, dragon)"
          @order="(army) => command(army, target!)"
          @attack="sendFar"
          @garrison="(request) => sendFar(request, true)"
          @spy="(request) => emit('spy', request)"
        />

        <NeighbourCard
          v-else-if="neighbour"
          :state="state"
          :now="now"
          :city="neighbour"
          :guild="guildInfo?.id ?? null"
          @attack="sendFar"
          @spy="(request) => emit('spy', request)"
        />

        <StructureCard
          v-else-if="structure"
          :key="structure.id"
          :state="state"
          :now="now"
          :structure="structure"
          :structures="structures"
          @flash="flash"
          @attack="sendFar"
          @garrison="(request) => sendFar(request, true)"
          @spy="(request) => emit('spy', request)"
        />

        <PlaceCard
          v-else-if="place"
          :state="state"
          :now="now"
          :place="place"
          :structures="structures"
          @flash="flash"
          @scout="(at) => emit('scout', at.x, at.y)"
        />

        <ArmyCard
          v-else-if="selectedArmy"
          :key="selectedArmy.id"
          :state="state"
          :now="now"
          :army="selectedArmy"
          @order="(to) => command(selectedArmy!.id, to, true)"
        />

        <template v-else-if="panel.kind === 'quest'">
          <QuestBanner :state="state" @claim="(id) => emit('claim', id)" />
          <p v-if="!quest">Tous les objectifs sont atteints. Bravo, ton royaume est bien lancé !</p>
        </template>

        <ReportsPanel v-else-if="panel.kind === 'reports'" :state="state" :now="now" :scouts="reportsOnScouts" />
        <EventsPanel v-else-if="panel.kind === 'events'" :state="state" :now="now" />
        <GuildPanel
          v-else-if="panel.kind === 'guild'"
          :state="state"
          :now="now"
          :holy="holy"
          @show-structure="(id) => open({ kind: 'structure', id })"
          @show-place="(id) => open({ kind: 'target', target: { type: 'place', place: id } })"
        />

        <section v-else-if="panel.kind === 'menu'" class="menu" aria-labelledby="menu-title">
          <h2 id="menu-title" class="section-title">{{ cityName }}</h2>
          <p class="muted">{{ race.bonuses.join(' · ') }}</p>
          <p>
            {{ TRAVEL_STONE.icon }} {{ TRAVEL_STONE.plural }} : <strong>{{ state.travelStones }}</strong>
            <span class="muted"> · chacune téléporte ta cité, une fois, sur le territoire de ta guilde.</span>
          </p>
          <AccountLine :player="player" @logout="emit('logout')" @go-online="emit('goOnline')" />
          <p class="muted">
            Le jeu est pensé pour le mode paysage : sur téléphone, tourne l’écran. Touche un bâtiment, une troupe
            ou un lieu sur la carte pour agir.
          </p>
          <button v-if="canFullscreen" class="btn" type="button" @click="toggleFullscreen">
            {{ fullscreen ? 'Quitter le plein écran' : 'Plein écran' }}
          </button>
          <div class="motion" role="group" aria-labelledby="motion-title">
            <p id="motion-title" class="motion-title">Animations</p>
            <div class="motion-choices">
              <button
                v-for="choice in MOTIONS"
                :key="choice.id"
                class="motion-choice"
                type="button"
                :aria-pressed="motion === choice.id"
                @click="chooseMotion(choice.id)"
              >
                {{ choice.label }}
              </button>
            </div>
            <p class="muted">{{ MOTIONS.find((choice) => choice.id === motion)?.hint }}</p>
          </div>
          <div v-if="player === null" class="trial">
            <p class="muted">
              Mode d’essai : tes troupes et ton dragon frappent et encaissent {{ TRIAL_BOOST }} fois plus, pour tester
              seul ce qui demandera plusieurs joueurs. Il n’existe que dans les parties sans compte.
            </p>
            <button class="btn-quiet" type="button" :aria-pressed="state.trial" @click="emit('trial', !state.trial)">
              {{ state.trial ? 'Couper le mode d’essai' : 'Activer le mode d’essai' }}
            </button>
          </div>
          <div class="restart">
            <button v-if="!confirmingRestart" class="btn-quiet" type="button" @click="confirmingRestart = true">
              Recommencer une partie
            </button>
            <template v-else>
              <p>Ta cité sera effacée pour de bon.</p>
              <button class="btn btn-danger" type="button" @click="emit('restart')">Effacer et recommencer</button>
              <button class="btn-quiet" type="button" @click="confirmingRestart = false">Annuler</button>
            </template>
          </div>
        </section>
      </SidePanel>
    </div>

    <!-- Le résumé de ce qui s'est passé pendant l'absence du joueur -->
    <div v-if="awayReport" class="modal" role="dialog" aria-modal="true" aria-labelledby="away-title">
      <section class="modal-card">
        <h2 id="away-title">Bon retour !</h2>
        <p>Pendant ton absence ({{ formatDuration(awayReport.duration) }}), ton royaume a produit :</p>
        <ul class="gains">
          <li v-for="gain in awayGains" :key="gain.id">
            <span aria-hidden="true">{{ RESOURCES[gain.id].icon }}</span> +{{ formatAmount(gain.amount) }}
            <span class="sr-only">{{ RESOURCES[gain.id].name }}</span>
          </li>
        </ul>
        <ul v-if="awayReport.events.length" class="away-events">
          <li v-for="(event, i) in awayReport.events" :key="i">{{ event }}</li>
        </ul>
        <button class="btn" type="button" @click="emit('dismissAway')">Continuer</button>
      </section>
    </div>
  </div>
</template>

<style scoped>
.game {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--night);
  /* Pincer l'écran de jeu ne zoome jamais la page elle-même (seulement la carte, qui gère ses doigts) ; on
     peut toujours faire défiler les fiches. */
  touch-action: pan-x pan-y;
}

/* Le registre des ressources, en haut de l'écran. */
.topbar {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-block: 0.35rem;
  padding-left: max(16px, env(safe-area-inset-left, 0px));
  padding-right: max(16px, env(safe-area-inset-right, 0px));
  background: var(--stone-raised);
  border-bottom: 1px solid var(--seam);
}

.city-name {
  font: 700 1.4rem/1 var(--font-display);
  white-space: nowrap;
}

.guild-tag {
  color: var(--gilt);
}

/* Le mode d'essai est actif : on le voit toujours, pour ne pas le confondre avec le vrai jeu. */
.trial-badge {
  padding: 0.15rem 0.5rem;
  border: 1px solid var(--gilt);
  border-radius: 999px;
  color: var(--gilt);
  font-size: 0.8rem;
  white-space: nowrap;
}

.trial {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.4rem;
}

@media (max-width: 46rem) {
  .city-name {
    display: none;
  }
}

/* La carte, et le panneau à côté d'elle. */
.body {
  flex: 1;
  min-height: 0;
  display: flex;
}

.stage {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  container: stage / inline-size;
  /* Les boutons de la carte se rangent à droite du grand bouton rond. */
  --map-controls-left: calc(max(16px, env(safe-area-inset-left, 0px)) + 5rem);
  --map-controls-bottom: 1.1rem;
}

.side {
  flex: none;
  width: min(24rem, 46%);
  border-left: 1px solid var(--seam);
}

/* Écran tenu en hauteur : le panneau passe sous la carte. */
@media (orientation: portrait) {
  .body {
    flex-direction: column;
  }

  .side {
    width: auto;
    height: 54%;
    border-left: 0;
    border-top: 1px solid var(--seam);
  }
}

/* --- Ce qui est posé sur la carte : seuls les boutons arrêtent le doigt --- */

.hud {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

/* Les messages qui passent (.toast) laissent passer le doigt vers la carte. */
.hud button,
.hud :deep(.notice) {
  pointer-events: auto;
}

.hud-left,
.hud-right {
  position: absolute;
  top: 0.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

/* Les deux colonnes se partagent la largeur, marges comprises : elles ne se chevauchent jamais. */
.hud-left {
  left: max(16px, env(safe-area-inset-left, 0px));
  align-items: flex-start;
  max-width: min(18rem, calc(58% - 1.5rem));
}

.hud-right {
  right: max(16px, env(safe-area-inset-right, 0px));
  align-items: flex-end;
  max-width: min(15rem, calc(42% - 1.5rem));
}

/* Le bouton « Tout terminer » du mode d'essai, aux couleurs de son étiquette. */
.trial-finish {
  border-color: var(--gilt);
  color: var(--gilt);
}

/* Les travaux : leur résumé, les chantiers libres, et « Tout terminer » en mode d'essai, l'un sous l'autre. */
.hud-works {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.3rem;
  max-width: 100%;
}

.works-chip {
  gap: 0.5rem;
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

.activities,
.army-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  max-width: 100%;
}

.army-list {
  flex-direction: column;
  align-items: flex-end;
}

.army-list li {
  max-width: 100%;
}

/* Une bande poursuit cette armée. */
.army-chip .chased {
  flex: none;
}

.hud-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  max-width: 100%;
  min-height: 2.1rem;
  padding: 0.25rem 0.7rem;
  border: 1px solid var(--seam);
  border-radius: 999px;
  background: var(--hud);
  color: var(--parchment);
  font: 700 0.84rem/1.2 var(--font-body);
  font-variant-numeric: tabular-nums;
  box-shadow: var(--shadow);
  cursor: pointer;
}

.hud-chip.static {
  cursor: default;
  font-weight: 400;
  color: var(--faded);
}

.hud-chip .text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hud-chip .tag {
  color: var(--faded);
  font-weight: 400;
}

.hud-chip:hover:not(.static) {
  border-color: var(--faded);
}

.hud-chip.ready,
.hud-chip[aria-pressed='true'] {
  border-color: var(--gilt);
}

.hud-chip.ready {
  color: var(--gilt);
}

.hud-chip.alert {
  border-color: var(--ember);
}

/* Un raid : l'alerte se voit de loin. */
.hud-chip.raid-alert {
  color: var(--ember);
  border-width: 2px;
}

/* Les messages se posent en bas de la carte, au-dessus des boutons : en haut, ils cachaient l'objectif et l'alerte de raid. */
.hud-toasts {
  position: absolute;
  bottom: 4.4rem;
  left: 50%;
  z-index: 3;
  width: min(26rem, calc(100% - 2rem));
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.toast {
  padding: 0.6rem 0.9rem;
  background: var(--stone);
  border: 1px solid var(--ember);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}

.toast.good {
  border-color: var(--gilt);
}

/* L'astuce « tourne ton téléphone » ne se montre que lorsque l'écran est tenu en hauteur. */
.rotate-hint {
  display: none;
}

@media (orientation: portrait) {
  .rotate-hint {
    display: inline-flex;
  }
}

.hud-bl,
.hud-br {
  position: absolute;
  bottom: 0.6rem;
  display: flex;
  gap: 0.4rem;
}

.hud-bl {
  left: max(16px, env(safe-area-inset-left, 0px));
}

.hud-br {
  right: max(16px, env(safe-area-inset-right, 0px));
}

.hud-btn {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.1rem;
  width: 3.4rem;
  height: 3.4rem;
  border: 1px solid var(--seam);
  border-radius: 12px;
  background: var(--hud);
  color: var(--parchment);
  font: 700 0.64rem/1 var(--font-body);
  box-shadow: var(--shadow);
  cursor: pointer;
}

.hud-btn .icon {
  font-size: 1.4rem;
  line-height: 1.1;
}

.hud-btn:hover {
  border-color: var(--faded);
}

.hud-btn[aria-pressed='true'] {
  border-color: var(--gilt);
}

.hud-btn.big {
  width: 4.4rem;
  height: 4.4rem;
  border-color: var(--gilt);
  border-radius: 50%;
  font-size: 0.7rem;
}

.hud-btn.big .icon {
  font-size: 1.8rem;
}

/* Quand le panneau laisse peu de place à la carte, les boutons des pages se font plus petits. */
@container stage (max-width: 33rem) {
  .hud-br .hud-btn {
    width: 2.9rem;
    height: 2.9rem;
  }

  .hud-br .hud-btn > span:not(.icon):not(.dot) {
    display: none;
  }
}

.dot {
  position: absolute;
  top: 0.3rem;
  right: 0.3rem;
  width: 0.6rem;
  height: 0.6rem;
  border-radius: 50%;
  background: var(--gilt);
  box-shadow: 0 0 0 2px var(--stone-raised);
}

/* --- Le menu --- */

.menu {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.8rem;
}

.restart {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  padding-top: 0.6rem;
  border-top: 1px solid var(--seam);
  width: 100%;
}

/* Le réglage des animations : trois boutons côte à côte, celui du moment en or. */
.motion {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  width: 100%;
}

.motion-title {
  font-weight: 700;
}

.motion-choices {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.motion-choice {
  min-height: 44px;
  padding: 0.4rem 0.9rem;
  color: var(--parchment);
  background: var(--stone-raised);
  border: 1px solid var(--seam);
  border-radius: 999px;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.motion-choice[aria-pressed='true'] {
  color: var(--gilt-deep);
  background: var(--gilt);
  border-color: var(--gilt);
}

/* --- « Bon retour » --- */

.modal {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: grid;
  place-items: center;
  padding: 1rem;
  padding-left: max(16px, env(safe-area-inset-left, 0px));
  padding-right: max(16px, env(safe-area-inset-right, 0px));
  background: rgba(8, 10, 16, 0.72);
}

.modal-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.6rem;
  width: min(30rem, 100%);
  max-height: 100%;
  overflow-y: auto;
  padding: 1.1rem;
  background: var(--stone);
  border: 1px solid var(--gilt);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}

.modal-card h2 {
  font: 700 1.7rem/1.1 var(--font-display);
  color: var(--gilt);
}

.gains {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.away-events {
  margin: 0;
  padding-left: 1.1rem;
}
</style>
