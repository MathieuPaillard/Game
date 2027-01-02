<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { GarrisonRequest, SpyRequest, WarRequest } from '../game/actions'
import {
  TEMPERS,
  DRAGON_EGG_ICON,
  TRIAL_BOOST,
  ASSAULT_NOTICE_HOURS,
  PLAN_MAX_STEPS,
  RAID_CASTLE_LEVEL,
  type Army,
  type BuildingId,
  type Family,
  type GearPiece,
  type AttributeId,
  type HeroId,
  type SlotId,
  type SpellId,
  type TechId,
  type UnitId,
} from '../game/config'
import {
  armySize,
  checkArrange,
  checkMarchSlot,
  checkSoloDragon,
  checkOrder,
  checkPlan,
  currentQuest,
  getArmy,
  getBand,
  getBuilding,
  getNode,
  getRace,
  netPerHour,
  questProgress,
  siegeOf,
  checkUpgrade,
  attributePoints,
  talentPoints,
  protectedAmount,
  timeUntilFamine,
  totalPower,
  warGoalText,
  type ConditionId,
  type GameState,
  type Target,
  type Supplies,
} from '../game/rules'
import type { ForeignArmy, HolyView, MapStructure, Neighbour, PostMarch } from './api'
import ArmyCard from './ArmyCard.vue'
import ArmyChips from './ArmyChips.vue'
import type { AwayReport } from './away'
import AwayDialog from './AwayDialog.vue'
import BuildingPanel from './BuildingPanel.vue'
import CityMap from './CityMap.vue'
import DefenseCard from './DefenseCard.vue'
import DragonCard from './DragonCard.vue'
import EventsPanel from './EventsPanel.vue'
import GuildPanel from './GuildPanel.vue'
import { guildWaiting, useGuild } from './guild'
import GarrisonCard from './GarrisonCard.vue'
import { groupOrders, groupPlans, heldBy, toggled, type Refusal } from './group'
import GroupCard from './GroupCard.vue'
import HeroPanel from './HeroPanel.vue'
import HospitalCard from './HospitalCard.vue'
import ForgePanel from './ForgePanel.vue'
import HudWorks from './HudWorks.vue'
import MenuPanel from './MenuPanel.vue'
import MomentBanner from './MomentBanner.vue'
import { playCry, playSound, setFight, setScene } from './audio'
import { battleSound, battleVoices, eventSound, fightMusic } from './sounds'
import { momentsBetween, type Moment } from './moments'
import NoticeBar from './NoticeBar.vue'
import QuestBanner from './QuestBanner.vue'
import { questPlace } from './questPlace'
import ReportsPanel from './ReportsPanel.vue'
import ResearchPanel from './ResearchPanel.vue'
import ResourceBar from './ResourceBar.vue'
import SidePanel from './SidePanel.vue'
import SortieWindow from './SortieWindow.vue'
import SpellList from './SpellList.vue'
import ForeignArmyCard from './ForeignArmyCard.vue'
import { onCity } from './duels'
import { doing } from './foreignArmies'
import NeighbourCard from './NeighbourCard.vue'
import PlaceCard from './PlaceCard.vue'
import PowerPanel from './PowerPanel.vue'
import ScoutsCard from './ScoutsCard.vue'
import StructureCard from './StructureCard.vue'
import TargetCard from './TargetCard.vue'
import TrainingList from './TrainingList.vue'
import WorldMap from './WorldMap.vue'
import { formatAmount, formatClock, formatDuration, formatShort, resourcesText } from './format'
import { newsBetween } from './news'
import { markNewsRead, newsRead } from './storage'
import { temperName, temperRule } from './temper'
import { rewardTitle } from './events'
import { festivalAt } from '../game/events'
import { can } from '../game/guilds'
import { getStructure, nearestBuildable } from '../game/territory'
import type { Point } from './maps'
import { movable } from '../game/layout'
import type { Arranging, CitySelection, Panel } from './screen'
import { allyRaids, incomingRaids, type Selection } from './world'
import { of, playerName, plural } from '../game/words'
import { inWordsOf } from '../game/peoples'
import { speakAs } from './speech'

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
  /** Les armées des autres joueurs qu'on voit passer (en ligne). */
  foreignArmies: ForeignArmy[]
}>()
// Les panneaux parlent comme le peuple du joueur : « Fosse de guerre » pour la Caserne des orcs.
speakAs(() => props.state.race)
const say = (text: string) => inWordsOf(props.state.race, text)
const emit = defineEmits<{
  upgrade: [building: BuildingId]
  arrange: [building: BuildingId, x: number, y: number]
  resetPlots: []
  research: [tech: TechId]
  train: [unit: UnitId, count: number]
  recruit: [hero: HeroId]
  learn: [hero: HeroId, talent: string]
  raise: [hero: HeroId, attribute: AttributeId]
  equip: [hero: HeroId, item: number]
  unequip: [hero: HeroId, slot: SlotId]
  salvage: [item: number]
  claim: [quest: string]
  cast: [spell: SpellId]
  craft: [family: Family, piece: GearPiece]
  hatch: []
  march: [target: Target, troops: Army, hero: HeroId | null, dragon: boolean, supplies: Supplies]
  /** Une armée monte son campement de repos. */
  rest: [army: number]
  order: [army: number, target: Target]
  plan: [army: number, steps: Target[]]
  attack: [request: WarRequest]
  garrison: [request: GarrisonRequest]
  scout: [x: number, y: number]
  spy: [request: SpyRequest]
  dismiss: [troops: Army]
  heal: [troops: Army]
  autoHeal: [on: boolean, reserve: number]
  repair: [target: ConditionId | 'all']
  trial: [on: boolean]
  finish: []
  restart: []
  dismissAway: []
  dismissNotice: []
  logout: []
  goOnline: []
}>()

/** Les panneaux de ce qu'on touche aux alentours. */
const WORLD_PANELS: Panel['kind'][] = ['target', 'army', 'group', 'neighbour', 'foreign', 'structure', 'place']

// --- Ce qu'on regarde : la cité ou ses alentours, et le panneau ouvert ---

const view = ref<'city' | 'world'>('city')
const opened = ref<Panel | null>(null)

// Une armée rentrée, une bande vaincue, un gisement épuisé : leur panneau se referme.
const panel = computed<Panel | null>(() => {
  const current = opened.value
  if (!current) return null
  if (current.kind === 'army') return getArmy(props.state, current.id) ? current : null
  if (current.kind === 'group') {
    // Celles qui sont rentrées ou tombées quittent le groupe.
    const ids = current.ids.filter((id) => getArmy(props.state, id))
    return ids.length === current.ids.length ? current : ids.length ? { kind: 'group', ids } : null
  }
  if (current.kind === 'neighbour') return props.neighbours.some((city) => city.id === current.id) ? current : null
  // Hors de vue (rentrée, ou dans la brume), sa fiche se ferme.
  if (current.kind === 'foreign') return foreignArmy(current.id) ? current : null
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
  return current && (current.kind === 'building' || current.kind === 'garrison' || current.kind === 'heroes') ? current : null
})
const worldSelection = computed<Selection | null>(() => {
  const current = panel.value
  return current && WORLD_PANELS.includes(current.kind) ? (current as Selection) : null
})
const buildingId = computed(() => (panel.value?.kind === 'building' ? panel.value.id : null))
const target = computed(() => (panel.value?.kind === 'target' ? panel.value.target : null))
const selectedArmy = computed(() => (panel.value?.kind === 'army' ? getArmy(props.state, panel.value.id) : undefined))
/** Les armées du groupe choisi (null : pas de groupe). */
const group = computed(() => (panel.value?.kind === 'group' ? panel.value.ids : null))
/** Toutes les armées choisies : une seule, ou celles du groupe. */
const chosenArmies = computed(() => group.value ?? (selectedArmy.value ? [selectedArmy.value.id] : []))
const neighbour = computed(() => {
  const current = panel.value
  return current?.kind === 'neighbour' ? props.neighbours.find((city) => city.id === current.id) : undefined
})
/** L'armée d'un autre joueur, par sa clef, tant qu'on la voit. */
function foreignArmy(key: string): ForeignArmy | undefined {
  return props.foreignArmies.find((army) => army.key === key && doing(army, props.now) !== 'gone')
}
const foreign = computed(() => (panel.value?.kind === 'foreign' ? foreignArmy(panel.value.id) : undefined))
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
  if (['building', 'army', 'neighbour', 'foreign', 'structure'].includes(current.kind) && 'id' in current) {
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
  group: 'Groupe d’armées',
  neighbour: 'Cité voisine',
  foreign: 'Armée en vue',
  structure: 'Territoire',
  place: 'Cet endroit',
  quest: 'Objectif',
  power: 'Puissance',
  reports: 'Rapports',
  events: 'Événements',
  guild: 'Guilde',
  menu: 'Menu',
}

/** Ce que fait chaque bâtiment qui a une fonction : le nom de son premier onglet. */
const BUILDING_TASKS: Partial<Record<BuildingId, string>> = {
  barracks: 'Entraîner',
  academy: 'Rechercher',
  forge: 'Forger',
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
  return {
    title: `${building.icon} ${say(building.name)}`,
    role: say(building.name) === building.name ? undefined : building.name,
    badge: level > 0 ? `niv. ${level}` : 'à construire',
  }
})

/** Ouvre un panneau, et montre la carte qui va avec. */
function open(next: Panel | null) {
  opened.value = next
  sortie.value = null
  arranging.value = null
  if (!next) return
  if (next.kind === 'building' || next.kind === 'garrison') view.value = 'city'
  if (WORLD_PANELS.includes(next.kind)) view.value = 'world'
  if (next.kind === 'reports') seenReportAt.value = lastReportAt(props.state)
  if (next.kind === 'events') seenRewardAt.value = props.state.eventRewards[0]?.at ?? 0
}

/** Les boutons de l'écran : un second appui referme le panneau. */
function toggle(kind: 'heroes' | 'quest' | 'power' | 'reports' | 'events' | 'guild' | 'menu') {
  open(panel.value?.kind === kind ? null : { kind })
}

function switchView() {
  view.value = view.value === 'city' ? 'world' : 'city'
  opened.value = null
  sortie.value = null
  arranging.value = null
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

// --- Aménager la cité : déplacer ses bâtiments, ou choisir la place de celui qu'on va construire ---

const arranging = ref<Arranging | null>(null)
/** « Tout remettre en place » demande une seconde tape. */
const resetAsked = ref(false)
watch(arranging, () => (resetAsked.value = false))

function startArranging() {
  open(null)
  arranging.value = { building: null, build: false, at: null }
}

/** Un bâtiment à construire choisit d'abord sa place ; un bâtiment déjà là (ou les Remparts, fixes) part en chantier aussitôt. */
function upgradeBuilding(id: BuildingId) {
  if (props.state.levels[id] > 0 || !movable(id)) return emit('upgrade', id)
  open(null)
  arranging.value = { building: id, build: true, at: null }
}

function pickBuilding(id: BuildingId) {
  const mode = arranging.value
  if (mode && mode.building !== id) arranging.value = { ...mode, building: id }
}

/** Un bâtiment posé sur la carte : il y va aussitôt, sauf celui qu'on va construire, qui attend la confirmation. */
function putBuilding(id: BuildingId, at: Point) {
  const check = checkArrange(props.state, id, at)
  if (!check.ok) return flash(`${check.reason}.`)
  toast.value = null
  if (arranging.value?.build) arranging.value = { ...arranging.value, at }
  else emit('arrange', id, at.x, at.y)
}

/** « Construire ici » : le bâtiment prend sa place, et son chantier commence. */
function buildHere() {
  const mode = arranging.value
  if (!mode?.building) return
  // Les réserves ont pu baisser, ou le chantier se prendre, pendant qu'on choisissait.
  const check = checkUpgrade(props.state, mode.building)
  if (!check.ok) return flash(`${check.reason}.`)
  if (mode.at) emit('arrange', mode.building, mode.at.x, mode.at.y)
  emit('upgrade', mode.building)
  open({ kind: 'building', id: mode.building, upgrade: true })
}

/** « Annuler » : on revient à la fiche du bâtiment, sans rien construire. */
function cancelBuild() {
  const id = arranging.value?.building
  open(id ? { kind: 'building', id, upgrade: true } : null)
}

function resetAll() {
  if (!resetAsked.value) {
    resetAsked.value = true
    return
  }
  resetAsked.value = false
  emit('resetPlots')
}

// --- Un message bref, en haut de la carte : un ordre impossible, par exemple ---

const toast = ref<{ text: string; good: boolean } | null>(null)
let toastTimer = 0
/** `silent` : une nouvelle, bonne ou mauvaise, a déjà son propre son ; un refus, lui, sonne toujours. */
/** Un message, dans les mots du peuple du joueur. */
function flash(text: string, good = false) {
  if (!good) playSound('refus')
  announce(say(text), good)
}

/** Le même, tel quel et sans son : les nouvelles parlent déjà comme il faut, et d'autres choses que de ses bâtiments. */
function announce(text: string, good: boolean) {
  toast.value = { text, good }
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => (toast.value = null), 4000)
}

// --- Les alentours : toucher, c'est ordonner ---

// On prépare le plan de marche de l'armée choisie : toucher la carte ajoute une étape, au lieu de lui donner un ordre.
// Choisir autre chose, ou passer à la cité, l'arrête.
const planning = ref(false)
watch([() => selectedArmy.value?.id, () => group.value !== null, view], () => (planning.value = false))
watch(
  () => Boolean(selectedArmy.value?.war || selectedArmy.value?.post || selectedArmy.value?.rally),
  (away) => {
    if (away) planning.value = false
  },
)

/** Change le plan de marche d'une armée, ou dit pourquoi c'est impossible. */
function sendPlan(armyId: number, steps: Target[]) {
  const check = checkPlan(props.state, armyId, steps)
  if (check.ok) emit('plan', armyId, steps)
  else flash(`${check.reason}.`)
}

/**
 * Un ordre pour une armée dehors. Il part aussitôt, sans rien valider. Une armée qui se bat ne
 * bat en retraite que par son bouton (`forced`) : un toucher malheureux ne doit pas la dégager.
 * Toucher un autre adversaire de sa mêlée l'y tourne, sans quitter le combat.
 */
function command(armyId: number, to: Target, forced = false) {
  const army = getArmy(props.state, armyId)
  if (!army) return
  if (planning.value && !forced && selectedArmy.value?.id === armyId) {
    sendPlan(armyId, [...army.plan, to])
    return
  }
  open({ kind: 'army', id: armyId })
  const held = forced ? null : heldBy(props.state, army, to)
  if (held === 'battle') {
    flash('Ton armée se bat. Pour la dégager, touche « Battre en retraite ».')
    return
  }
  // Une armée en marche sur une autre cité (ou un poste) ne renonce que par son bouton, et une garnison ne se quitte que
  // par le sien : un toucher malheureux ne doit pas les arrêter.
  if (held === 'war' && army.war) {
    flash(
      `Ton armée ${army.war.prey ? 'poursuit' : 'marche sur'} ${warGoalText(army.war)}. Pour la rappeler, touche « Renoncer et rentrer ».`,
    )
    return
  }
  if (held === 'post') {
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

// --- Plusieurs armées à la fois ---

/** Celles qui n'ont pas suivi le dernier ordre commun, et pourquoi : sa fiche le montre jusqu'au suivant. */
const refusals = ref<Refusal[]>([])
watch(
  () => group.value !== null,
  () => (refusals.value = []),
)

/** Un ordre pour tout le groupe (ou une étape de plus dans chaque plan) : celles qui le peuvent partent, on dit qui reste. */
function commandGroup(ids: number[], to: Target) {
  let sent: number
  if (planning.value) {
    const { plans, refused } = groupPlans(props.state, ids, to)
    refusals.value = refused
    sent = plans.length
    for (const plan of plans) emit('plan', plan.army, plan.steps)
  } else {
    const { orders, refused } = groupOrders(props.state, ids, to)
    refusals.value = refused
    sent = orders.length
    for (const order of orders) emit('order', order.army, order.target)
  }
  const [first, ...others] = refusals.value
  // Tout le groupe suit : un refus d'avant, encore affiché, ne vaut plus.
  if (!first) {
    toast.value = null
    return
  }
  const who = others.length ? `${refusals.value.length} armées ne suivent pas` : `${first.name} ne suit pas`
  const why = refusals.value.every((one) => one.reason === first.reason) ? ` : ${first.reason}` : ''
  flash(`${sent ? `${plural(sent, 'armée')} sur ${ids.length} : ordre reçu. ` : ''}${who}${why}.`)
}

/** Efface le plan de marche de chaque armée du groupe. */
function clearPlans(ids: number[]) {
  for (const id of ids) if (getArmy(props.state, id)?.plan.length) emit('plan', id, [])
}

/** Ajoute une armée au choix, ou l'en retire. La dernière partie, le groupe se ferme. */
function addArmy(id: number) {
  const ids = toggled(chosenArmies.value, id)
  open(ids.length ? { kind: 'group', ids } : null)
}

/** « Toutes » : toutes les armées dehors, où qu'elles soient ; si elles le sont déjà, plus aucune. */
function chooseAll() {
  const ids = props.state.armies.map((army) => army.id)
  open(ids.every((id) => chosenArmies.value.includes(id)) ? null : { kind: 'group', ids })
}

/** Une armée tirée du doigt : si elle est du groupe, il la suit tout entier. */
function onDragged(armyId: number, to: Target) {
  if (group.value?.includes(armyId)) commandGroup(group.value, to)
  else command(armyId, to)
}

/** Un repère touché sur la carte des alentours. */
function selectInWorld(selection: Selection) {
  if (selection.kind === 'group') {
    // Deux tapes rapides : toutes les armées à l'écran. S'il n'y en a qu'une, elle reste choisie seule.
    const [only, ...others] = selection.ids
    open(others.length ? selection : { kind: 'army', id: only })
    if (!others.length) flash('Aucune autre armée libre à l’écran.')
    return
  }
  if (group.value) {
    if (selection.kind === 'army') return addArmy(selection.id)
    if (selection.kind === 'target') return commandGroup(group.value, selection.target)
  }
  const army = selectedArmy.value
  if (selection.kind === 'army') {
    // Toucher de nouveau l'armée choisie la lâche.
    open(army?.id === selection.id ? null : selection)
  } else if (planning.value && selection.kind !== 'target') {
    // Attaquer un autre joueur ou une autre guilde passe par le serveur : ce n'est pas une étape possible.
    flash('Un plan de marche ne vise ni une cité, ni une armée, ni un poste de guilde.')
  } else if (selection.kind !== 'target') {
    // La cité d'un autre joueur (sa fiche permet de l'attaquer) ou l'une de ses armées, un fort ou une tour : on ouvre sa fiche.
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
  if (group.value) return commandGroup(group.value, { type: 'point', x: Math.round(point.x), y: Math.round(point.y) })
  const army = selectedArmy.value
  if (army) {
    command(army.id, { type: 'point', x: Math.round(point.x), y: Math.round(point.y) })
    return
  }
  if (panel.value || sortie.value) {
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

// --- Sortir une armée de la cité ---

/** Où elle ira, et le côté de la carte où poser sa petite fenêtre : loin de là où on a relâché, pour ne pas le cacher. */
const sortie = ref<{ target: Target; left: boolean; top: boolean } | null>(null)
const stage = ref<HTMLElement | null>(null)

/** Une armée tirée hors de la cité jusqu'à `goal`, relâchée en `at` (à l'écran) : sa fenêtre s'ouvre, ou on dit pourquoi elle ne peut pas sortir. */
function startSortie(goal: Selection, at?: Point) {
  // La cité d'un autre joueur ou un poste : leur fiche compose l'armée, et passe par le serveur.
  if (goal.kind !== 'target') return open(goal)
  const slot = checkMarchSlot(props.state, goal.target)
  if (!slot.ok) return flash(`${slot.reason}.`)
  // (Sans troupes dans la cité, le dragon peut encore partir seul.)
  const flight = checkSoloDragon(props.state).ok && checkMarchSlot(props.state, goal.target, true).ok
  if (armySize(props.state.troops) === 0 && !flight) return flash('Aucune troupe dans la cité : entraîne-en à la Caserne.')
  const box = stage.value?.getBoundingClientRect()
  open(null)
  sortie.value = {
    target: goal.target,
    left: at !== undefined && box !== undefined && at.x > box.left + box.width / 2,
    top: at !== undefined && box !== undefined && at.y > box.top + box.height / 2,
  }
}

// Une nouvelle armée sort de la cité : on la choisit dès qu'elle apparaît, pour la suivre et la diriger.
let knownArmies: number[] | null = null
function march(to: Target, troops: Army, hero: HeroId | null, dragon: boolean, supplies: Supplies) {
  knownArmies = props.state.armies.map((army) => army.id)
  emit('march', to, troops, hero, dragon, supplies)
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
// Un nouveau ralliement dans la guilde : on l'annonce (sauf au premier coup d'œil, et le sien).
watch(
  () => (guildPage.value?.guild ? guildPage.value.rallies : null),
  (rallies, before) => {
    const me = guildPage.value?.guild ? guildPage.value.me.id : null
    const fresh = before && rallies?.find((rally) => rally.leader.account !== me && !before.some((old) => old.id === rally.id))
    if (fresh) flash(`📯 ${fresh.leader.name} lance un ralliement (${fresh.name}) : rejoins-le depuis ta guilde`, true)
  },
)
const rates = computed(() => netPerHour(props.state))
const safe = computed(() => protectedAmount(props.state))
const power = computed(() => totalPower(props.state))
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
    text: first.band.taken
      ? `${playerName(first.band.taken.by)} arrête un raid`
      : left === null
        ? 'Raid : bataille en chemin'
        : `Raid dans ${formatClock(left)}`,
    label: left === null ? undefined : `Un raid arrive à la cité dans ${formatDuration(left)}`,
  }
})

// Un raid vise un membre de la guilde : où en est le plus pressant. Le toucher le montre, pour lui envoyer une armée.
const allyAlert = computed(() => {
  const [first, ...others] = allyRaids(props.state)
  if (!first) return null
  const name = playerName(first.player)
  const left = first.arrival === null ? 0 : Math.max(0, first.arrival - props.now)
  return {
    band: first.band.id,
    siege: first.siege,
    text: `${first.siege ? `Cité ${of(name)} assiégée` : `Raid sur ${name}${left > 0 ? ` : ${formatClock(left)}` : ''}`}${others.length ? ` (+${others.length})` : ''}`,
    label: first.siege
      ? `Un raid assiège la cité ${of(name)}, de ta guilde : le voir`
      : `Un raid arrive à la cité ${of(name)}, de ta guilde, dans ${formatDuration(left)} : le voir`,
  }
})

// L'armée d'un autre joueur marche sur la cité : son nom et le compte à rebours, jusqu'à ce que la bataille soit jouée.
const warAlert = computed(() => {
  const coming = props.state.incoming.filter((attack) => attack.result === null)
  const first = coming.find(onCity) ?? coming[0]
  if (!first) return null
  const name = playerName(first.attacker)
  const who = `${first.rally ? 'Le ralliement' : first.dragon ? 'Le dragon' : 'L’armée'} ${of(name)}`
  const left = first.arriveAt - props.now
  // Elle poursuit une de tes armées dehors : l'alerte ouvre la fiche de cette armée.
  if (first.army !== undefined) {
    const when = left > 0 ? `dans ${formatClock(left)}` : 'sur ton armée'
    return { army: first.army, text: `${name} ${when}`, label: `${who} poursuit une de tes armées` }
  }
  return left > 0
    ? {
        army: null,
        text: `${first.rally ? '📯 ' : first.dragon ? '🐉 ' : ''}${name} dans ${formatClock(left)}`,
        label: `${who} arrive à ta cité dans ${formatDuration(left)}`,
      }
    : { army: null, text: `${name} à tes portes`, label: `${who} attaque ta cité` }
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

/** « Y aller » : ouvre ce que demande l'objectif, ou montre les alentours et dit pourquoi il n'y a rien à y viser. */
function goToQuest() {
  const def = currentQuest(props.state)
  if (!def) return
  const place = questPlace(props.state, def.goal, props.now)
  if ('panel' in place) {
    open(place.panel)
    return
  }
  open(null)
  view.value = 'world'
  flash(place.nothing)
}

/** L'étiquette de l'objectif : atteint, un toucher suffit pour recevoir la récompense ; sinon, elle ouvre sa page. */
function onQuestChip() {
  const current = quest.value
  if (!current?.done) {
    toggle('quest')
    return
  }
  const reward = resourcesText(current.def.reward)
  const gift = current.def.gift === 'dragonEgg' ? `, et ${DRAGON_EGG_ICON} un œuf de dragon !` : ''
  emit('claim', current.def.id)
  flash(`Objectif atteint : ${current.def.name}. Récompense reçue : ${reward}${gift}`, true)
}

// Ce qui se passe pendant qu'on joue s'annonce en bas de la carte : un travail terminé, une bataille contre un autre
// joueur, un rapport d'éclaireur… (voir news.ts).
watch(
  () => props.state,
  (state, before) => {
    if (!before || state === before) return
    for (const news of newsBetween(before, state)) announce(news.text, news.good)
    // Un son au plus : ce qui vient d'arriver, sinon la manche des batailles qu'on a sous les yeux.
    // Quand les coups se taisent, une manche sur deux environ, ce sont les combattants qui crient.
    const event = eventSound(before, state)
    const blows = event ? null : battleSound(before, state, view.value === 'world')
    if (event) playSound(event)
    else if (blows && !playSound(blows)) playCry(battleVoices(before, state, view.value === 'world'))
    // Les moments forts (un nouveau niveau du Château, une victoire, un chapitre…) ont leur bannière, une à la fois.
    // La file reste courte : trois au plus, les autres attendent le prochain moment, ou le « Bon retour ».
    for (const moment of momentsBetween(before, state))
      if (moments.value.length < 3 && !moments.value.some((m) => m.key === moment.key)) moments.value = [...moments.value, moment]
  },
)

/** Les moments forts qui attendent leur bannière (voir moments.ts et MomentBanner). */
const moments = ref<Moment[]>([])
function momentShown(key: string) {
  moments.value = moments.value.filter((moment) => moment.key !== key)
}

// Les points dorés des boutons : quelque chose attend le joueur.
const heroesWaiting = computed(() => props.state.heroes.some((hero) => talentPoints(hero) > 0 || attributePoints(hero) > 0))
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

// Le fond sonore suit la carte qu'on regarde ; il se tait en quittant le jeu.
watch(view, setScene, { immediate: true })
onBeforeUnmount(() => setScene(null))

// La musique suit la situation, vérifiée chaque seconde : la partie avance, et le joueur promène la carte.
const worldMap = ref<InstanceType<typeof WorldMap> | null>(null)
let battleSeenAt = -Infinity
watch(
  () => props.now,
  (now) => {
    if (worldMap.value?.seesBattle()) battleSeenAt = now
    setFight(fightMusic(props.state, battleSeenAt, now))
  },
)
// Les tempéraments des peuples sont arrivés en cours de route : une partie déjà commencée l'apprend, une seule fois.
const TEMPER_NEWS = 'temperaments'
const temperNews = ref<string | null>(null)
if (props.state.quests.length === 0) markNewsRead(TEMPER_NEWS)
else if (!newsRead(TEMPER_NEWS)) {
  const { race } = props.state
  temperNews.value = `Nouveau : chaque peuple se bat à sa façon. Le tien, ${temperName(race)} : ${TEMPERS[race].motto.toLowerCase()}. ${temperRule(race)}`
}
function readTemperNews() {
  temperNews.value = null
  markNewsRead(TEMPER_NEWS)
}

watch(
  () => props.notice,
  (notice) => {
    if (notice) playSound('refus')
  },
)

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

function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  if (arranging.value?.build) cancelBuild()
  else if (panel.value || sortie.value || arranging.value) open(null)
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
})
onBeforeUnmount(() => {
  window.clearTimeout(toastTimer)
  window.removeEventListener('keydown', onKeydown)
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
      <main ref="stage" class="stage" :class="{ arranging }">
        <!-- Chaque carte garde sa vue (où l'on regardait, et le zoom) quand on passe à l'autre. -->
        <KeepAlive>
          <CityMap
            v-if="view === 'city'"
            :state="state"
            :now="now"
            :selection="citySelection"
            :arranging="arranging"
            @select="open"
            @tap="open(null)"
            @pick="pickBuilding"
            @put="putBuilding"
          />
          <WorldMap
            v-else
            ref="worldMap"
            :state="state"
            :now="now"
            :selection="worldSelection"
            :city-name="cityName"
            :neighbours="neighbours"
            :structures="structures"
            :holy="holy"
            :marches="marches"
            :foreign-armies="foreignArmies"
            :preview="preview"
            :guild="guildInfo?.id ?? null"
            :sortie="sortie?.target ?? null"
            @select="selectInWorld"
            @tap="tapWorld"
            @command="onDragged"
            @sortie="startSortie"
            @add="addArmy"
          />
        </KeepAlive>

        <MomentBanner :queue="moments" @shown="momentShown" />

        <div class="hud">
          <!-- En haut à gauche : l'objectif, les alertes, et ce qui est en cours dans la cité -->
          <div class="hud-left">
            <button
              v-if="quest && !arranging"
              type="button"
              class="hud-chip quest-chip"
              :class="{ ready: quest.done }"
              :aria-pressed="panel?.kind === 'quest'"
              @click="onQuestChip"
            >
              <span aria-hidden="true">{{ quest.done ? '🎁' : '🎯' }}</span>
              <span class="text">{{ quest.done ? 'Recevoir la récompense' : say(quest.def.action) }}</span>
              <span v-if="!quest.done" class="tag">{{ formatAmount(quest.current) }}/{{ formatAmount(quest.goal) }}</span>
            </button>
            <button v-if="raidAlert" type="button" class="hud-chip alert raid-alert" :aria-label="raidAlert.label" @click="onRaidAlert">
              <span aria-hidden="true">{{ raidAlert.siege ? '⚔️' : '🔥' }}</span>
              <span class="text">{{ raidAlert.text }}</span>
            </button>
            <button
              v-if="warAlert"
              type="button"
              class="hud-chip alert raid-alert"
              :aria-label="warAlert.label"
              @click="open(warAlert.army === null ? { kind: 'building', id: 'walls' } : { kind: 'army', id: warAlert.army })"
            >
              <span aria-hidden="true">⚔️</span>
              <span class="text">{{ warAlert.text }}</span>
            </button>
            <button
              v-if="allyAlert"
              type="button"
              class="hud-chip alert"
              :aria-label="allyAlert.label"
              @click="open({ kind: 'target', target: { type: 'band', band: allyAlert.band } })"
            >
              <span aria-hidden="true">🤝</span>
              <span class="text">{{ allyAlert.text }}</span>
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
            <HudWorks v-if="!arranging" :state="state" :now="now" @open="(id) => open({ kind: 'building', id })" @finish="emit('finish')" />
          </div>

          <!-- En haut à droite, aux alentours : tes armées -->
          <div v-if="view === 'world'" class="hud-right">
            <ArmyChips
              :class="{ grouped: group }"
              :state="state"
              :selected="chosenArmies"
              @select="(id) => selectInWorld({ kind: 'army', id })"
              @add="addArmy"
              @all="chooseAll"
            />
          </div>

          <!-- En haut à droite, dans la cité : aménager, et la puissance -->
          <div v-else class="hud-right">
            <button v-if="!arranging" type="button" class="hud-chip" @click="startArranging">
              <span aria-hidden="true">🏗️</span>
              <span class="text">Aménager</span>
            </button>
            <button
              v-if="!arranging"
              type="button"
              class="hud-chip"
              :aria-label="`Puissance : ${formatAmount(power)}`"
              :aria-pressed="panel?.kind === 'power'"
              @click="toggle('power')"
            >
              <span aria-hidden="true">⚡</span>
              <span class="text">{{ formatShort(power) }}</span>
            </button>
          </div>

          <!-- Les messages : connexion perdue, ordre refusé -->
          <div class="hud-toasts">
            <NoticeBar :notice="notice" :offline="offline" @dismiss="emit('dismissNotice')" />
            <NoticeBar v-if="temperNews" :notice="temperNews" :offline="false" @dismiss="readTemperNews" />
            <p v-if="planning && chosenArmies.length && !toast" class="toast good plan-toast" role="status">
              <span v-if="selectedArmy">Plan ({{ selectedArmy.plan.length }}/{{ PLAN_MAX_STEPS }}) : touche tes cibles</span>
              <span v-else>Plan de {{ plural(chosenArmies.length, 'armée') }} : touche tes cibles</span>
              <button class="btn btn-small" type="button" @click="planning = false">Terminé</button>
            </p>
            <div v-if="arranging" class="toast good plan-toast arrange-toast" role="status">
              <template v-if="arranging.build && arranging.building">
                <span>{{ say(getBuilding(arranging.building).name) }} : tire-le, ou touche sa place</span>
                <span class="arrange-buttons">
                  <button class="btn-quiet" type="button" @click="cancelBuild">Annuler</button>
                  <button class="btn btn-small" type="button" @click="buildHere">Construire ici</button>
                </span>
              </template>
              <template v-else>
                <span>Tire un bâtiment, ou touche-le puis sa nouvelle place</span>
                <span class="arrange-buttons">
                  <button v-if="Object.keys(state.plots).length" class="btn-quiet" type="button" @click="resetAll">
                    {{ resetAsked ? 'Tout remettre ?' : 'Remettre en place' }}
                  </button>
                  <button class="btn btn-small" type="button" @click="open(null)">Terminé</button>
                </span>
              </template>
            </div>
            <p v-if="toast" class="toast" :class="{ good: toast.good }" role="status">{{ toast.text }}</p>
          </div>

          <!-- En bas à gauche : passer de la cité aux alentours -->
          <div v-if="!arranging" class="hud-bl">
            <button type="button" class="hud-btn big" @click="switchView">
              <span class="icon" aria-hidden="true">{{ view === 'city' ? '🗺️' : '🏰' }}</span>
              <span>{{ view === 'city' ? 'Alentours' : 'Cité' }}</span>
              <span v-if="elsewhereBusy" class="dot"><span class="sr-only">(en cours)</span></span>
            </button>
          </div>

          <!-- En bas à droite : les pages du jeu -->
          <nav v-if="!arranging" class="hud-br" aria-label="Pages du jeu">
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
            <button type="button" class="hud-btn" aria-label="Menu" :aria-pressed="panel?.kind === 'menu'" @click="toggle('menu')">
              <span class="icon" aria-hidden="true">☰</span>
              <span>Menu</span>
            </button>
          </nav>
        </div>

        <SortieWindow
          v-if="sortie"
          :key="targetKey(sortie.target)"
          class="sortie-window"
          :class="{ left: sortie.left, top: sortie.top }"
          :state="state"
          :now="now"
          :target="sortie.target"
          @march="(troops, hero, dragon, supplies) => march(sortie!.target, troops, hero, dragon, supplies)"
          @details="open({ kind: 'target', target: sortie.target })"
          @close="open(null)"
        />
      </main>

      <SidePanel
        v-if="panel"
        :key="panelKey"
        class="side"
        :label="PANEL_LABELS[panel.kind]"
        :title="panelTitle?.title"
        :badge="panelTitle?.badge"
        :role="panelTitle?.role"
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
          :upgrade-first="panel.kind === 'building' && panel.upgrade"
          @upgrade="upgradeBuilding(buildingId)"
          @repair="(target) => emit('repair', target)"
        >
          <TrainingList v-if="buildingId === 'barracks'" :state="state" :now="now" @train="(unit, count) => emit('train', unit, count)" />
          <ResearchPanel v-else-if="buildingId === 'academy'" :state="state" :now="now" @research="(tech) => emit('research', tech)" />
          <SpellList v-else-if="buildingId === 'mageTower'" :state="state" :now="now" @cast="(spell) => emit('cast', spell)" />
          <ForgePanel
            v-else-if="buildingId === 'forge'"
            :state="state"
            :now="now"
            @craft="(family, piece) => emit('craft', family, piece)"
          />
          <DefenseCard v-else-if="buildingId === 'walls'" :state="state" :now="now" @show-raid="showRaid" />
          <HospitalCard
            v-else-if="buildingId === 'hospital'"
            :state="state"
            :now="now"
            @heal="(troops) => emit('heal', troops)"
            @auto-heal="(on, reserve) => emit('autoHeal', on, reserve)"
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
          @repair="(target) => emit('repair', target)"
          @open-barracks="open({ kind: 'building', id: 'barracks' })"
          @open-hospital="open({ kind: 'building', id: 'hospital' })"
        />

        <HeroPanel
          v-else-if="panel.kind === 'heroes'"
          :state="state"
          :now="now"
          @recruit="(hero) => emit('recruit', hero)"
          @learn="(hero, talent) => emit('learn', hero, talent)"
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
          @march="(troops, hero, dragon, supplies) => march(target!, troops, hero, dragon, supplies)"
          @order="(army) => command(army, target!)"
          @attack="sendFar"
          @garrison="(request) => sendFar(request, true)"
          @spy="(request) => emit('spy', request)"
          @scout="(at) => emit('scout', at.x, at.y)"
        />

        <NeighbourCard
          v-else-if="neighbour"
          :state="state"
          :now="now"
          :city="neighbour"
          :guild="guildInfo?.id ?? null"
          @attack="sendFar"
          @spy="(request) => emit('spy', request)"
          @raid="(band) => open({ kind: 'target', target: { type: 'band', band } })"
        />

        <ForeignArmyCard
          v-else-if="foreign"
          :key="foreign.key"
          :state="state"
          :now="now"
          :army="foreign"
          :guild="guildInfo?.id ?? null"
          :castle="neighbours.find((city) => city.id === foreign!.account)?.castle ?? null"
          @attack="sendFar"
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
          @sortie="(at) => startSortie({ kind: 'target', target: { type: 'point', x: at.x, y: at.y } })"
        />

        <ArmyCard
          v-else-if="selectedArmy"
          :key="selectedArmy.id"
          :state="state"
          :now="now"
          :army="selectedArmy"
          :planning="planning"
          @order="(to) => command(selectedArmy!.id, to, true)"
          @planning="(on) => (planning = on)"
          @plan="(steps) => sendPlan(selectedArmy!.id, steps)"
          @group="open({ kind: 'group', ids: [selectedArmy!.id] })"
          @rest="emit('rest', selectedArmy!.id)"
        />

        <GroupCard
          v-else-if="group"
          :state="state"
          :ids="group"
          :planning="planning"
          :refusals="refusals"
          @order="(to) => commandGroup(group!, to)"
          @planning="(on) => (planning = on)"
          @clear="clearPlans(group!)"
          @toggle="addArmy"
          @show="(id) => open({ kind: 'army', id })"
        />

        <template v-else-if="panel.kind === 'quest'">
          <QuestBanner :state="state" @claim="(id) => emit('claim', id)" @go="goToQuest" />
          <p v-if="!quest">Tous les objectifs sont atteints. Bravo, ton royaume est bien lancé !</p>
        </template>

        <PowerPanel v-else-if="panel.kind === 'power'" :state="state" />
        <ReportsPanel
          v-else-if="panel.kind === 'reports'"
          :state="state"
          :now="now"
          :scouts="reportsOnScouts"
          @boss="(band) => open({ kind: 'target', target: { type: 'band', band } })"
        />
        <EventsPanel v-else-if="panel.kind === 'events'" :state="state" :now="now" />
        <GuildPanel
          v-else-if="panel.kind === 'guild'"
          :state="state"
          :now="now"
          :holy="holy"
          @show-structure="(id) => open({ kind: 'structure', id })"
          @show-place="(id) => open({ kind: 'target', target: { type: 'place', place: id } })"
          @show-target="(goal) => open({ kind: 'target', target: goal })"
        />

        <MenuPanel
          v-else-if="panel.kind === 'menu'"
          :state="state"
          :city-name="cityName"
          :player="player"
          @logout="emit('logout')"
          @go-online="emit('goOnline')"
          @trial="(on) => emit('trial', on)"
          @restart="emit('restart')"
        />
      </SidePanel>
    </div>

    <!-- Le résumé de ce qui s'est passé pendant l'absence du joueur -->
    <AwayDialog v-if="awayReport" :report="awayReport" @dismiss="emit('dismissAway')" />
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
.hud :deep(button),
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
  /* Elle s'arrête au-dessus du grand bouton rond : les étiquettes de trop passent dans une seconde colonne. */
  bottom: 5.2rem;
  flex-wrap: wrap;
  align-content: flex-start;
  align-items: flex-start;
  max-width: min(18rem, calc(58% - 1.5rem));
}

.hud-right {
  right: max(16px, env(safe-area-inset-right, 0px));
  align-items: flex-end;
  max-width: min(15rem, calc(42% - 1.5rem));
}

/*
 * Les étiquettes posées sur la carte : l'objectif, les alertes, et celles de HudWorks (les travaux) et d'ArmyChips (tes
 * armées dehors), qui les reçoivent par :deep().
 */
:deep(.hud-chip) {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  max-width: 100%;
  min-height: var(--touch);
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

:deep(.hud-chip.static) {
  cursor: default;
  font-weight: 400;
  color: var(--faded);
}

:deep(.hud-chip .text) {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* L'objectif dit quoi faire : plutôt que de couper sa phrase, il la passe sur deux lignes. */
.quest-chip .text {
  white-space: normal;
  text-align: left;
  text-wrap: balance;
}

:deep(.hud-chip .tag) {
  color: var(--faded);
  font-weight: 400;
}

:deep(.hud-chip:hover:not(.static)) {
  border-color: var(--faded);
}

:deep(.hud-chip.ready),
:deep(.hud-chip[aria-pressed='true']) {
  border-color: var(--gilt);
}

:deep(.hud-chip.ready) {
  color: var(--gilt);
}

:deep(.hud-chip.alert) {
  border-color: var(--ember);
}

/* Un raid : l'alerte se voit de loin. */
:deep(.hud-chip.raid-alert) {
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

.plan-toast {
  padding-block: 0.3rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  pointer-events: auto;
}

/* Étroite, la barre « Aménager » passe ses boutons sous sa consigne. */
.arrange-toast {
  flex-wrap: wrap;
  row-gap: 0;
}

/* On aménage : les boutons des pages s'effacent pour montrer toute la cité, et la barre descend à leur place. */
.stage.arranging .hud-toasts {
  bottom: 0.6rem;
}

.arrange-toast {
  order: 1;
}

.arrange-toast > span:first-child {
  flex: 1 1 11rem;
}

.arrange-buttons {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.toast.good {
  border-color: var(--gilt);
}

/* Sortir une armée : sa petite fenêtre, posée sur la carte, du côté opposé à sa destination. */
.sortie-window {
  position: absolute;
  z-index: 4;
  right: max(0.6rem, env(safe-area-inset-right, 0px));
  top: 50%;
  width: min(21rem, calc(100% - 1.2rem));
  max-height: calc(100% - 1rem);
  transform: translateY(-50%);
}

.sortie-window.left {
  right: auto;
  left: max(0.6rem, env(safe-area-inset-left, 0px));
}

/* Écran tenu en hauteur : elle prend la largeur, en bas ou en haut, sans dépasser la moitié de la carte. */
@media (orientation: portrait) {
  .sortie-window,
  .sortie-window.left {
    left: 0.6rem;
    right: 0.6rem;
    top: auto;
    bottom: 0.6rem;
    width: auto;
    max-height: 47%;
    transform: none;
  }

  .sortie-window.top {
    top: 0.6rem;
    bottom: auto;
  }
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
  width: 4.5rem;
  height: 3.4rem;
  border: 1px solid var(--seam);
  border-radius: 12px;
  background: var(--hud);
  color: var(--parchment);
  font: 700 0.75rem/1 var(--font-body);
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
}

.hud-btn.big .icon {
  font-size: 1.8rem;
}

/* Quand le panneau laisse peu de place à la carte, les boutons des pages se font plus petits. */
@container stage (max-width: 40rem) {
  .hud-br .hud-btn {
    width: 2.9rem;
    height: 2.9rem;
  }

  .hud-br .hud-btn > span:not(.icon):not(.dot) {
    display: none;
  }
}

/* Téléphone tenu en hauteur : les cinq pages du jeu en ligne prennent la largeur, « Recentrer » monte au-dessus du grand
   bouton rond, et la colonne des étiquettes s'arrête plus haut. */
@container stage (max-width: 28rem) {
  .stage :deep(.map-controls) {
    left: max(16px, env(safe-area-inset-left, 0px));
    bottom: 5.4rem;
  }

  .hud-left {
    bottom: 8.5rem;
  }

  .stage.arranging :deep(.map-controls) {
    bottom: 7rem;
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
</style>
