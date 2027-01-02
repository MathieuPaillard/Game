<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { FOG_CELL, NODE_KINDS, PATROL_RADIUS, WATCH_RADIUS, type CampId } from '../game/config'
import { isExplored } from '../game/fog'
import { getInvasionTheme } from '../game/events'
import { ENCAMPMENTS, GEOGRAPHY, MOUNTAINS } from '../game/geography'
import { getPlace } from '../game/holy'
import {
  dragonLevel,
  soloDragon,
  bossOf,
  aggroRadius,
  armyBattle,
  armySize,
  bandBattle,
  bandPosition,
  bandsNearPath,
  canChase,
  distance,
  duelOf,
  encircled,
  exploredAt,
  getArmy,
  getCampKind,
  foeLevel,
  getBandKind,
  getHeroDef,
  nodeGatherer,
  patrolLoop,
  raidArrival,
  routeBetween,
  sameTarget,
  scoutPosition,
  cityDefenders,
  cityPower,
  siegeOf,
  sightRadius,
  targetPosition,
  inGarrison,
  warPosition,
  warWalked,
  watchtowers,
  type Band,
  type FieldArmy,
  type GameState,
  type Rally,
  type Target,
  type WarMarch,
} from '../game/rules'
import { of, playerName, plural } from '../game/words'
import { getStructure, standing } from '../game/territory'
import type { ForeignArmy, HolyView, MapStructure, Neighbour, PostMarch } from './api'
import ArmySpot, { type ArmyMark } from './ArmySpot.vue'
import BandGhost, { type GhostMark } from './BandGhost.vue'
import BandSpot, { type BandMark } from './BandSpot.vue'
import ArmyGhost, { type ArmyGhostMark } from './ArmyGhost.vue'
import { armyFatesBetween } from './armyFates'
import { bandFatesBetween } from './bandFates'
import CampSpot, { type CampMark } from './CampSpot.vue'
import CitySpot, { CITY_TARGET } from './CitySpot.vue'
import MapEmoji from './MapEmoji'
import MapFilm from './MapFilm.vue'
import MapPicture, { decorPicture, grovePicture, peakPicture, scoutFilm, scoutPicture, treePicture, restCampMark } from './MapPicture'
import MapViewport from './MapViewport.vue'
import ForeignArmySpot, { type ForeignArmyMark } from './ForeignArmySpot.vue'
import { seenDragon, dragonSize } from './dragonPictures'
import DragonFigure from './DragonFigure.vue'
import { soloPreview } from './newArmy'
import { doing, doingIcon, doingText, foreignPosition, sizeName } from './foreignArmies'
import HostFigure from './HostFigure.vue'
import HostSpot, { type HostMark } from './HostSpot.vue'
import { rallyHosts } from './hosts'
import NeighbourSpot, { type NeighbourMark } from './NeighbourSpot.vue'
import NodeSpot, { type NodeMark } from './NodeSpot.vue'
import PowerMark from './PowerMark.vue'
import PlaceSpot, { type PlaceMark } from './PlaceSpot.vue'
import ShotFlight from './ShotFlight.vue'
import WorldGround from './WorldGround.vue'
import StructureSpot, { type StructureMark } from './StructureSpot.vue'
import { FOG_SIZE, fogImage, fogRuns } from './fog'
import { formatAgo, formatClock, formatDuration, formatShort } from './format'
import {
  campDots,
  REGION_SHAPES,
  WORLD_DECOR,
  WORLD_MAP,
  boundsOf,
  decorIn,
  inArea,
  overlaps,
  type Area,
  type Lod,
  type Point,
} from './maps'
import { duelClashes, duelFoes, duelFx, duelMarks, duelPlaces, duelView, onCity } from './duels'
import { atTheGates, battleMarks, battlePlaces, clashesOf, fightFx, shotsOf } from './melee'
import { bossLife, armyIcon, comingToHelp, foreignRaidText, monstersGroup, takenText, type Selection } from './world'

// Les alentours de la cité : les camps, les gisements, les bandes qui patrouillent (avec la zone où
// elles voient venir une armée, et leur poursuite), les raids qui marchent sur la cité, tes armées et
// leurs batailles, et les cités des autres joueurs. Toucher un repère le choisit ; toucher le fond de la
// carte donne un endroit. On peut aussi tirer une armée du doigt jusqu'à un endroit ou une cible : en
// relâchant, elle reçoit cet ordre.
const props = defineProps<{
  state: GameState
  now: number
  selection: Selection | null
  cityName: string
  /** Les cités des autres joueurs autour de la sienne (en ligne ; aucune sans compte). */
  neighbours: Neighbour[]
  /** Les forts et les tours des guildes alentour, et la terre qu'ils tiennent (en ligne). */
  structures: MapStructure[]
  /** Ce qu'on bâtirait à l'endroit choisi : la terre qu'il tiendrait (null : rien à bâtir). */
  preview: { x: number; y: number; radius: number; icon: string } | null
  /** La guilde du joueur (null : sans guilde) : ses cités et son territoire ressortent. */
  guild: number | null
  /** Les lieux saints tenus par des guildes, ou que des guildes veulent prendre (en ligne). */
  holy: HolyView[]
  /** Les armées d'autres joueurs en marche sur les postes de sa guilde (en ligne). */
  marches?: PostMarch[]
  /** Les armées des autres joueurs qu'on voit passer (en ligne). */
  foreignArmies?: ForeignArmy[]
  /** Où ira l'armée qu'on fait sortir de la cité, pendant qu'on choisit son héros et ses troupes. */
  sortie?: Target | null
}>()

/** L'insigne des chefs des grands campements, et de leur tour de guet. */
const CHIEF_BADGES: Partial<Record<string, string>> = { keeper: '🗝️', eliteGuard: '🛡️', warlord: '👑', watchtower: '👁️' }

// Les reflets de l'eau d'une mare, en deux groupes qui brillent tour à tour (pour une image de côté 1, posée en 0, 0).
const GLINTS = ['M-0.17 -0.055h0.075M0.1 0.035h0.09M-0.06 0.08h0.05', 'M0.04 -0.075h0.07M-0.2 0.0h0.08M0.17 -0.02h0.05']

// Le relief, qui ne change pas : les massifs des barrières (et le rectangle de chacun), et la porte de
// chaque grand campement (avec son milieu, où se pose le cadenas).
const MASSIFS = MOUNTAINS.map((massif, i) => ({
  key: i,
  points: massif.map((p) => `${p.x},${p.y}`).join(' '),
  bounds: boundsOf(massif),
}))
const GATES = ENCAMPMENTS.map((def) => ({
  def,
  points: def.gate.map((p) => `${p.x},${p.y}`).join(' '),
  middle: {
    x: def.gate.reduce((sum, p) => sum + p.x, 0) / def.gate.length,
    y: def.gate.reduce((sum, p) => sum + p.y, 0) / def.gate.length,
  },
}))

/** Les grands campements que montre la carte : leur porte, et dans combien de temps ils se repeuplent (null : vides). */
const encampments = computed(() =>
  GATES.filter(({ def }) => shown(def.center.x, def.center.y, def.radius + SPOT_REACH)).map(({ def, points, middle }) => {
    const camp = props.state.encampments[def.id]
    return {
      key: def.id,
      name: def.name,
      center: def.center,
      radius: def.radius,
      gate: points,
      middle,
      open: camp?.gateOpen ?? false,
      back: camp ? Math.max(0, camp.resetAt - props.now) : null,
    }
  }),
)

// Les tours de guet, tant qu'elles tiennent : ce qu'elles voient.
const towers = computed(() =>
  watchtowers(props.state)
    .filter((tower) => lod.value !== 'far' && shown(tower.home.x, tower.home.y, WATCH_RADIUS))
    .map((tower) => ({ key: tower.id, ...tower.home })),
)

// Les pièges déjà déclenchés des grands campements : ils se voient, jusqu'au repeuplement. (Les autres restent cachés.)
const sprungTraps = computed(() =>
  ENCAMPMENTS.flatMap((def) =>
    (props.state.encampments[def.id]?.sprung ?? []).flatMap((i) => {
      const trap = def.traps[i]
      return trap && shown(trap.x, trap.y, 40) ? [{ key: `${def.id}-${i}`, ...trap }] : []
    }),
  ),
)
const emit = defineEmits<{
  select: [selection: Selection]
  tap: [point: Point]
  /** Une armée tirée du doigt jusqu'à une cible ou un endroit. */
  command: [army: number, target: Target]
  /** Une nouvelle armée tirée hors de la cité, jusqu'à ce qu'elle vise ; `at` : où l'on a relâché, à l'écran. */
  sortie: [goal: Selection, at: Point]
  /** Une armée à ajouter au choix, ou à en retirer (Ctrl ou Maj et un clic). */
  add: [army: number]
}>()

/** La place de la cité, sur la carte. */
const city = computed(() => props.state.city)

// --- Ne dessiner que ce que montre la carte ---

/** La partie du monde que montre la carte, avec une marge (rien avant que la carte ait une taille). */
const area = ref<Area | null>(null)
/** Jusqu'où s'étend le dessin d'un repère autour de son point : son nom dessous, sa vie et ses dégâts dessus. */
const SPOT_REACH = 200

/** Ce qu'on dessine autour de ce point, jusqu'à cette distance, se voit-il sur la carte ? */
function shown(x: number, y: number, reach = SPOT_REACH): boolean {
  return area.value !== null && inArea(area.value, x, y, reach)
}

// --- De près, d'assez loin, de très loin ---

/**
 * Ce que la carte montre dépend de la distance d'où on la regarde (la largeur qu'elle montre, en unités
 * de la carte). De près (`near`), tout : le décor arbre par arbre, les noms des camps et des bandes.
 * D'assez loin (`mid`), les bosquets d'une pièce et plus de noms sous les repères. De très loin (`far`),
 * les régions et leurs noms, les montagnes, les grands campements, les lieux saints, les camps en
 * points, et ce qui bouge : la cité, tes armées, les raids, les bandes qui poursuivent ou se battent.
 */
const NEAR_WIDTH = 2600
const FAR_WIDTH = 7500
const lod = computed<Lod>(() => {
  const shownArea = area.value
  if (!shownArea) return 'near'
  const width = shownArea.right - shownArea.left
  return width <= NEAR_WIDTH ? 'near' : width <= FAR_WIDTH ? 'mid' : 'far'
})

// --- La brume de guerre ---

/**
 * La brume à cet instant : les terres que la cité a explorées, et le chemin déjà parcouru par ses éclaireurs en route.
 * Sous la brume, la carte ne montre ni lieux saints, ni camps, ni bandes, ni noms de régions (et le serveur n'envoie
 * pas les cités, ni les territoires, qu'elle cache) ; ce qui est à toi (ta cité, tes armées, tes éclaireurs, ce qui
 * marche sur toi) reste toujours en vue.
 */
const fog = computed(() => exploredAt(props.state, props.now))

/** Ce point est-il sur une terre explorée ? */
function explored(point: Point): boolean {
  return isExplored(fog.value, point)
}

/** L'image de la brume ; sans elle (un navigateur qui ne sait pas la dessiner), des rectangles, sans bord adouci. */
const fogHref = computed(() => fogImage(fog.value))
const fogRects = computed(() => (fogHref.value === null ? fogRuns(fog.value) : []))

/** Les noms des régions qu'on a explorées (là où se pose leur nom). */
const regionNames = computed(() => REGION_SHAPES.filter((region) => explored(region.label)))

// Le décor : chaque élément garde sa clef quand on n'en dessine qu'une partie. Les sommets
// des montagnes vont par rangées : quelques chemins plutôt que des milliers d'éléments.
const PEAK_ROWS = WORLD_DECOR.peakRows

/** Rien du décor dans le pré qui entoure la cité (un peu plus grand que lui). */
function inMeadow(point: Point): boolean {
  return ((point.x - city.value.x) / 300) ** 2 + ((point.y - city.value.y) / 230) ** 2 < 1
}

/**
 * Ni sur le repaire d'une bande, ni sur un gisement, ni sur un camp ou la cité d'un autre joueur (plus larges) :
 * le décor s'écarte de ce qu'on peut toucher.
 */
const DECOR_SPOT_CLEAR = 70
const DECOR_CAMP_CLEAR = 120

const decor = computed(() => {
  const shownArea = area.value
  const level = lod.value
  const spots = [
    ...props.state.bands.filter((band) => !band.raid).map((band) => ({ ...band.home, clear: DECOR_SPOT_CLEAR })),
    ...props.state.nodes.map((node) => ({ ...node.position, clear: DECOR_SPOT_CLEAR })),
    ...props.state.camps.map((camp) => ({ ...camp.position, clear: DECOR_CAMP_CLEAR })),
    ...props.neighbours.map((other) => ({ x: other.x, y: other.y, clear: DECOR_CAMP_CLEAR })),
    ...props.structures.map((structure) => ({ x: structure.x, y: structure.y, clear: DECOR_CAMP_CLEAR })),
  ]
  const free = (item: { x: number; y: number; w: number; h: number; kind: string }) => {
    const reach = item.kind === 'tree' ? 0 : Math.max(item.w, item.h) / 2
    return spots.every((spot) => Math.abs(spot.x - item.x) > spot.clear + reach || Math.abs(spot.y - item.y) > spot.clear + reach)
  }
  const items =
    shownArea && level !== 'far'
      ? decorIn(shownArea).filter((item) => shown(item.x, item.y, Math.max(item.w, item.h, 60)) && !inMeadow(item) && free(item))
      : []
  return {
    massifs: MASSIFS.filter((massif) => shownArea !== null && overlaps(shownArea, massif.bounds)),
    peaks: level !== 'mid' || !shownArea ? [] : PEAK_ROWS.filter((row) => overlaps(shownArea, row)),
    // De près, une image par sommet ; d'assez loin, ils seraient trop nombreux : trois chemins par rangée suffisent.
    summits:
      level !== 'near' || !shownArea
        ? []
        : PEAK_ROWS.filter((row) => overlaps(shownArea, row)).flatMap((row) => row.peaks.filter((peak) => shown(peak.x, peak.y, peak.w))),
    // Les champs, les mares, les buttes, et de près les pierres levées : ceux de devant cachent ceux de derrière.
    things: items
      .flatMap((item) => {
        const look = item.kind === 'stones' && level !== 'near' ? null : decorPicture(item)
        return look ? [{ key: item.key, x: item.x, y: item.y, look, glints: item.kind === 'pool' && level === 'near' }] : []
      })
      .sort((a, b) => a.y - b.y),
    // De près, les arbres un à un (ceux de devant cachent ceux de derrière) ; d'assez loin, les bosquets d'une pièce.
    trees: level === 'near' ? items.filter((item) => item.kind === 'tree').sort((a, b) => a.y - b.y) : [],
    groves: level === 'mid' ? items.filter((item) => item.kind === 'grove').sort((a, b) => a.y - b.y) : [],
  }
})

/**
 * Les lieux saints que montre la carte : toucher l'un d'eux ouvre sa fiche, où l'on attaque ses gardiens. Celui
 * que tient une guilde porte son blason, et se cerne de sa couleur (verte pour la sienne).
 */
const places = computed<PlaceMark[]>(() =>
  GEOGRAPHY.places
    .filter((place) => shown(place.position.x, place.position.y))
    .flatMap((place) => {
      const view = props.holy.find((entry) => entry.id === place.id)
      const holder = view?.holder ?? null
      // Sous la brume, on ne le voit pas, sauf s'il est à ta guilde.
      if (!explored(place.position) && (holder === null || holder.id !== props.guild)) return []
      const target: Target = { type: 'place', place: place.id }
      const ours = holder !== null && holder.id === props.guild
      return [
        {
          ...place,
          target,
          holder,
          ours,
          // Les armées de sa garnison, s'il y en a.
          garrison: view?.garrison?.armies ?? 0,
          colour: holder ? (ours ? OWN_LAND.edge : OTHER_LANDS[holder.id % OTHER_LANDS.length].edge) : null,
          selected: isSelectedTarget(target) || isOrdered(target),
          flames: placeFlames(place.id),
        },
      ]
    }),
)

/** Le cône du dragon vient de toucher les gardiens de ce lieu saint : la manche où il les a touchés, sinon null. */
function placeFlames(id: string): number | null {
  for (const battle of props.state.battles) {
    const foe = battle.foes.find((f) => f.foe.type === 'place' && f.foe.place === id)
    if (foe && battle.round > 0 && foe.burned === battle.round) return battle.round
  }
  return null
}

const viewport = ref<InstanceType<typeof MapViewport> | null>(null)

/** Où dessiner une bande : là où elle est ; un raid aux portes, devant la cité, du côté d'où il vient. */
function drawnPosition(band: Band, at: number): Point {
  const position = bandPosition(band, at)
  return band.raid ? atTheGates(band, position) : position
}

/** La place de chaque combattant de chaque mêlée, par son nom (`army:12`, `band:34`, `camp:wolfDen`, `city`). */
const placed = computed(() => battlePlaces(props.state, props.now))

/**
 * Où dessiner une armée : là où elle est (sur son chemin, si elle marche sur une autre cité ou vers sa garnison), ou à
 * sa place dans sa mêlée.
 */
function armyPosition(army: FieldArmy): Point {
  const fighting = placed.value.get(`army:${army.id}`)
  if (fighting) return fighting
  // Face à l'armée d'un autre joueur : à quelques pas d'elle.
  const duel = duelOf(army)
  if (duel) return duelPlaces(duel).ours
  // Arrivée à sa garnison, elle se tient à côté de son poste, sans le cacher.
  if (army.post && inGarrison(army, props.now))
    return { x: army.post.place.x + GARRISON_OFFSET.x, y: army.post.place.y + GARRISON_OFFSET.y }
  // Au rassemblement d'un ralliement, elle attend à côté de la cité du meneur.
  if (army.rally && gathered(army.rally)) return { x: army.rally.meet.x + GARRISON_OFFSET.x, y: army.rally.meet.y + GARRISON_OFFSET.y }
  const journey = army.war ?? army.post ?? army.rally
  return journey ? warPosition(journey, props.now) : army.position
}

/** Arrivée au rassemblement, et pas encore repartie. */
const gathered = (rally: Rally) => !rally.started && rally.arriveAt <= props.now

/** Où se tient une armée en garnison, par rapport à son poste : en bas à gauche, sous son badge. */
const GARRISON_OFFSET = { x: -70, y: 40 }

/** Ce qu'il reste à parcourir d'une marche de guerre : de là où en est l'armée jusqu'au bout de son chemin. */
function marchLeft(war: Pick<WarMarch, 'route' | 'departAt' | 'arriveAt'>): string {
  const route = war.route
  let walked = warWalked(war, props.now)
  const rest: Point[] = [warPosition(war, props.now)]
  for (let i = 1; i < route.length; i++) {
    const length = distance(route[i - 1], route[i])
    if (walked < length) rest.push(route[i])
    walked -= length
  }
  return rest.map((point) => `${point.x},${point.y}`).join(' ')
}

// Ce qu'on vient de choisir vient au milieu de la carte (une fois le panneau ouvert à côté), y compris
// quand la carte s'affiche pour la première fois avec un choix déjà fait.
function focus(selection: Selection | null, before?: Selection | null) {
  if (!selection) return
  if (selection.kind === 'group') {
    // Un groupe : toutes ses armées à la fois. Quand il change, la carte ne bouge plus sous le doigt.
    if (before?.kind !== 'group') viewport.value?.fit(selectedArmies.value.map(armyPosition))
    return
  }
  const point =
    selection.kind === 'army'
      ? (() => {
          const army = getArmy(props.state, selection.id)
          return army && armyPosition(army)
        })()
      : selection.kind === 'neighbour'
        ? props.neighbours.find((city) => city.id === selection.id)
        : selection.kind === 'foreign'
          ? foreigners.value.find((army) => army.key === selection.id)
          : selection.kind === 'structure'
            ? props.structures.find((structure) => structure.id === selection.id)
            : selection.kind === 'place'
              ? { x: selection.x, y: selection.y }
              : targetPosition(props.state, selection.target, props.now)
  if (point) viewport.value?.centerOn(point)
}
watch(
  () => props.selection,
  (selection, before) => focus(selection, before),
  { flush: 'post' },
)
// La cité a changé de place (une téléportation) : la carte la suit.
watch(
  () => `${props.state.city.x},${props.state.city.y}`,
  () => viewport.value?.centerOn(props.state.city),
  { flush: 'post' },
)
onMounted(() => focus(props.selection))

/** Les armées choisies : une seule, ou celles d'un groupe. */
const selectedArmies = computed(() => {
  const selection = props.selection
  const ids = selection?.kind === 'army' ? [selection.id] : selection?.kind === 'group' ? selection.ids : []
  return ids.flatMap((id) => getArmy(props.state, id) ?? [])
})
const isSelectedTarget = (target: Target) =>
  (props.selection?.kind === 'target' && sameTarget(props.selection.target, target)) ||
  (props.sortie != null && sameTarget(props.sortie, target))
/** La cible que vise une armée choisie : elle ressort sur la carte. */
function isOrdered(target: Target): boolean {
  return selectedArmies.value.some((army) => army.order !== null && sameTarget(army.order, target))
}

// --- Tirer une armée du doigt (ou à la souris) jusqu'à sa destination ---

/** L'armée qu'on est en train de tirer (null : une nouvelle, hors de la cité), et l'endroit de la carte sous le doigt. */
const aim = ref<{ id: number | null; to: Point } | null>(null)
let drag: { id: number | null; x: number; y: number; moved: boolean } | null = null
// Juste après avoir relâché une armée, le « clic » qui suit ne compte pas comme un toucher.
let justDragged = false
/** Où le doigt vient de se poser sur une armée, et si Ctrl ou Maj était tenu (null : on la choisit au clavier). */
let press: { x: number; y: number; add: boolean } | null = null

/** Le doigt se pose sur une armée, ou sur la cité (null) : on la tire, ou ce n'est qu'un toucher. */
function startDrag(id: number | null, e: PointerEvent) {
  if (e.pointerType === 'mouse' && e.button !== 0) return
  // La carte ne doit pas glisser : c'est l'armée qu'on tire.
  e.stopPropagation()
  press = id === null ? null : { x: e.clientX, y: e.clientY, add: e.ctrlKey || e.metaKey || e.shiftKey }
  drag = { id, x: e.clientX, y: e.clientY, moved: false }
  window.addEventListener('pointermove', onDragMove)
  window.addEventListener('pointerup', onDragEnd)
  window.addEventListener('pointercancel', stopDrag)
}

function onDragMove(e: PointerEvent) {
  if (!drag || !viewport.value) return
  // En dessous de quelques pixels, c'est un simple toucher.
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10) return
  drag.moved = true
  aim.value = { id: drag.id, to: viewport.value.toWorld(e.clientX, e.clientY) }
}

function stopDrag() {
  window.removeEventListener('pointermove', onDragMove)
  window.removeEventListener('pointerup', onDragEnd)
  window.removeEventListener('pointercancel', stopDrag)
  drag = null
  aim.value = null
}

function onDragEnd(e: PointerEvent) {
  const current = drag
  const to = aim.value?.to
  stopDrag()
  if (!current?.moved || !to) return
  justDragged = true
  window.setTimeout(() => (justDragged = false), 0)
  // Relâchée sur un repère (camp, bande, gisement, cité) : c'est sa cible. Sinon, elle va à cet endroit.
  const under = document.elementFromPoint(e.clientX, e.clientY)
  const spot = under?.closest('[data-target]')
  const target = spot ? (JSON.parse(spot.getAttribute('data-target') ?? 'null') as Target | null) : null
  const goal = target ?? { type: 'point' as const, x: Math.round(to.x), y: Math.round(to.y) }
  if (current.id !== null) {
    emit('command', current.id, goal)
    return
  }
  // Une nouvelle armée : ramenée sur la cité, ou relâchée hors de la carte (sur un bouton), elle ne sort pas.
  if (!under?.closest('svg.map') || goal.type === 'city') return
  // La cité d'un autre joueur, un fort ou une tour : leur fiche sait y envoyer une armée.
  const other = under.closest('[data-selection]')?.getAttribute('data-selection')
  emit('sortie', other ? (JSON.parse(other) as Selection) : { kind: 'target', target: goal }, { x: e.clientX, y: e.clientY })
}

onBeforeUnmount(stopDrag)

function onTap(point: Point) {
  if (!justDragged) emit('tap', point)
}

function select(selection: Selection) {
  const from = press
  press = null
  if (justDragged) return
  if (selection.kind === 'army' && from) {
    if (from.add) return emit('add', selection.id)
    if (props.state.armies.length > 1) awaitSecondTap(selection.id, from)
  }
  emit('select', selection)
}

// --- Deux tapes rapides sur une armée : toutes celles qu'on voit à l'écran ---
//
// La première tape la choisit aussitôt, sans attendre de savoir si une seconde vient. Mais sa fiche s'ouvre et la carte
// se recentre : la seconde tape, au même endroit de l'écran, tomberait sur le sol (l'armée y partirait) ou sur un bouton
// de la fiche. On l'attrape donc sur toute la fenêtre, avant tout le monde, d'après sa place à l'écran.

const DOUBLE_TAP_MS = 400
/** L'écart permis entre les deux tapes, en pixels : un doigt ne retombe jamais tout à fait au même endroit. */
const DOUBLE_TAP_REACH = 30
let forgetTap: (() => void) | null = null

function awaitSecondTap(id: number, at: { x: number; y: number }) {
  forgetTap?.()
  // Ce que le joueur voit au moment où il tape. Une armée en guerre ou en garnison n'obéirait pas : on ne la prend pas.
  const area = viewport.value?.visible()
  const seen = props.state.armies.filter((army) => {
    if (army.id === id) return true
    const place = armyPosition(army)
    return !army.war && !army.post && !army.rally && area !== undefined && inArea(area, place.x, place.y)
  })
  const ids = seen.map((army) => army.id)
  const near = (e: MouseEvent) => Math.hypot(e.clientX - at.x, e.clientY - at.y) <= DOUBLE_TAP_REACH
  // À la souris, un double clic sur la fiche y choisirait un mot.
  const onMouseDown = (e: MouseEvent) => near(e) && e.preventDefault()
  const onClick = (e: MouseEvent) => {
    forgetTap?.()
    if (!near(e) || justDragged) return
    e.stopPropagation()
    e.preventDefault()
    press = null
    emit('select', { kind: 'group', ids })
  }
  // Posés pendant la première tape, déjà passée par la fenêtre, ils n'entendront que la seconde, si rapide soit-elle.
  window.addEventListener('mousedown', onMouseDown, true)
  window.addEventListener('click', onClick, true)
  const end = window.setTimeout(() => forgetTap?.(), DOUBLE_TAP_MS)
  forgetTap = () => {
    window.clearTimeout(end)
    window.removeEventListener('mousedown', onMouseDown, true)
    window.removeEventListener('click', onClick, true)
    forgetTap = null
  }
}

onBeforeUnmount(() => forgetTap?.())

// --- Les chemins dessinés : ceux des armées tirées, des armées choisies, ou celui vers la cible choisie ---

/** Les armées qu'on tire : celle qui est sous le doigt, et tout son groupe si elle en est. */
const aimed = computed(() => {
  const id = aim.value?.id
  if (id == null) return []
  const group = props.selection?.kind === 'group' && props.selection.ids.includes(id)
  return props.state.armies.filter((army) => army.id === id || (group && selectedArmies.value.includes(army)))
})

const routes = computed<{ key: number; from: Point; to: Point; target: Target | null; flying?: boolean }[]>(() => {
  const at = aim.value
  if (at?.id === null) return [{ key: 0, from: city.value, to: at.to, target: null }]
  if (at) return aimed.value.map((army) => ({ key: army.id, from: army.position, to: at.to, target: null, flying: soloDragon(army) }))
  if (props.sortie) {
    const to = targetPosition(props.state, props.sortie, props.now)
    return to ? [{ key: 0, from: city.value, to, target: props.sortie, flying: soloPreview.value }] : []
  }
  const selection = props.selection
  if (selection?.kind === 'target') {
    const to = targetPosition(props.state, selection.target, props.now)
    return to ? [{ key: 0, from: city.value, to, target: selection.target, flying: soloPreview.value }] : []
  }
  return selectedArmies.value.flatMap((army) => {
    // Une armée en marche sur une autre cité suit le chemin choisi à son départ (warPaths).
    if (!army.order || army.status !== 'marching' || army.war) return []
    const to = targetPosition(props.state, army.order, props.now)
    return to ? [{ key: army.id, from: army.position, to, target: army.order, flying: soloDragon(army) }] : []
  })
})

// Les chemins suivis, montagnes contournées (le dragon seul les survole) ; tout droit en rouge quand aucun chemin n'y mène.
const routeLines = computed(() =>
  routes.value.map((path) => {
    const points = routeBetween(props.state, path.from, path.to, path.flying)
    return { key: path.key, points: (points ?? [path.from, path.to]).map((p) => `${p.x},${p.y}`).join(' '), blocked: points === null }
  }),
)

// Le plan de marche des armées choisies : leur chemin d'étape en étape (en rouge là où rien ne mène pour l'instant), et le
// numéro de chacune, comme dans leur fiche. Une cible disparue sera sautée : elle n'est pas dessinée.
const planSteps = computed(() => {
  if (aim.value) return []
  return selectedArmies.value.flatMap((army) => {
    const first = army.order && targetPosition(props.state, army.order, props.now)
    let from = first ?? army.position
    return army.plan.flatMap((step, i) => {
      const to = targetPosition(props.state, step, props.now)
      if (!to) return []
      const path = routeBetween(props.state, from, to, soloDragon(army))
      const points = (path ?? [from, to]).map((p) => `${p.x},${p.y}`).join(' ')
      from = to
      const number = i + (army.order ? 2 : 1)
      return [{ key: `${army.id}-${i}`, number, x: to.x, y: to.y, points, blocked: path === null, spot: step.type === 'point' }]
    })
  })
})

// Le but d'une marche vers un simple endroit de la carte : un repère doré.
const goals = computed(() => {
  if (aim.value) return [{ key: 0, ...aim.value.to }]
  return routes.value.flatMap(({ key, target }) => (target?.type === 'point' ? [{ key, x: target.x, y: target.y }] : []))
})

// Les bandes qui patrouillent près de ces chemins : une armée risque d'y être attaquée.
const dangers = computed(
  () =>
    new Set(
      routes.value.flatMap((path) =>
        bandsNearPath(props.state, path.from, path.to, path.target ?? undefined, path.flying).map((band) => band.id),
      ),
    ),
)

const camps = computed<CampMark[]>(() =>
  (lod.value === 'far' ? [] : props.state.camps.filter((camp) => shown(camp.position.x, camp.position.y) && explored(camp.position))).map(
    (camp) => {
      const target: Target = { type: 'camp', camp: camp.id }
      const kind = getCampKind(camp.kind)
      return {
        key: camp.id,
        target,
        ...camp.position,
        name: kind.name,
        level: kind.level,
        kind: kind.id,
        selected: isSelectedTarget(target) || isOrdered(target),
        taken: camp.taken ? playerName(camp.taken.by) : null,
        // Le cône du dragon vient de toucher ses défenseurs : la manche où il les a touchés, sinon null.
        flames: campFlames(camp.id),
      }
    },
  ),
)

/** De très loin, les camps présents ne sont plus que des points, de la couleur de leur niveau. */
const campDotPaths = computed(() => (lod.value === 'far' ? campDots(props.state.camps.filter((camp) => explored(camp.position))) : []))

// --- Le territoire des guildes ---

/**
 * Les couleurs des territoires : celui de sa guilde en vert ; ceux des autres selon le numéro de leur guilde (le
 * bord, puis l'intérieur, plus sombre).
 */
const OWN_LAND = { edge: '#8fd99b', fill: '#5fbf75' }
const OTHER_LANDS = [
  { edge: '#9ec0e6', fill: '#5f8fd0' },
  { edge: '#e6a99e', fill: '#d0705f' },
  { edge: '#c9a0e6', fill: '#9a62d0' },
  { edge: '#e6d49e', fill: '#c9a94a' },
  { edge: '#9ee6e0', fill: '#4fbfb6' },
]

/**
 * Les territoires que montre la carte, guilde par guilde : la terre de leurs bâtiments finis (des cercles qui ne
 * font qu'un), et celle, en pointillés, de ceux encore en chantier.
 */
const territories = computed(() => {
  const byGuild = new Map<number, MapStructure[]>()
  for (const structure of props.structures) {
    if (!shown(structure.x, structure.y, getStructure(structure.kind).radius)) continue
    byGuild.set(structure.guild, [...(byGuild.get(structure.guild) ?? []), structure])
  }
  return [...byGuild.entries()].map(([guild, list]) => {
    const colours = guild === props.guild ? OWN_LAND : OTHER_LANDS[guild % OTHER_LANDS.length]
    const circle = (structure: MapStructure) => ({
      key: structure.id,
      x: structure.x,
      y: structure.y,
      r: getStructure(structure.kind).radius,
    })
    const lands = list.filter((structure) => standing(structure, props.now)).map(circle)
    // Le rectangle qui contient toute sa terre : là où se dessine son bord, à travers son masque.
    const box = lands.length
      ? {
          x: Math.min(...lands.map((c) => c.x - c.r)) - 10,
          y: Math.min(...lands.map((c) => c.y - c.r)) - 10,
          width: Math.max(...lands.map((c) => c.x + c.r)) - Math.min(...lands.map((c) => c.x - c.r)) + 20,
          height: Math.max(...lands.map((c) => c.y + c.r)) - Math.min(...lands.map((c) => c.y - c.r)) + 20,
        }
      : null
    return {
      key: guild,
      style: { '--land-edge': colours.edge, '--land-fill': colours.fill },
      lands,
      box,
      plans: list.filter((structure) => !standing(structure, props.now)).map(circle),
    }
  })
})

/** Les forts et les tours que montre la carte (de près et d'assez loin). */
const structureSpots = computed<StructureMark[]>(() =>
  lod.value === 'far'
    ? []
    : props.structures
        .filter((structure) => shown(structure.x, structure.y))
        .map((structure) => {
          const def = getStructure(structure.kind)
          return {
            key: structure.id,
            x: structure.x,
            y: structure.y,
            fort: structure.kind === 'fort',
            icon: def.icon,
            name: def.name,
            emblem: structure.emblem,
            tag: structure.tag,
            guildName: structure.guildName,
            allied: structure.guild === props.guild,
            // Les armées de sa garnison, s'il y en a.
            garrison: structure.garrison?.armies ?? 0,
            building: !standing(structure, props.now),
            left: Math.max(0, structure.endsAt - props.now),
            selected: props.selection?.kind === 'structure' && props.selection.id === structure.id,
          }
        }),
)

/** L'endroit choisi (pour y bâtir, ou s'y installer) : un repère doré. */
const placeMark = computed(() => (props.selection?.kind === 'place' ? { x: props.selection.x, y: props.selection.y } : null))

/** Une cité de la guilde du joueur. */
function allied(city: Neighbour): boolean {
  return city.guild !== null && city.guild.id === props.guild
}

/** Les cités des autres joueurs que montre la carte, de près et d'assez loin. */
const neighbourCities = computed<NeighbourMark[]>(() =>
  lod.value === 'far'
    ? []
    : props.neighbours
        .filter((city) => shown(city.x, city.y))
        .map((city) => ({
          key: city.id,
          x: city.x,
          y: city.y,
          name: city.name,
          castle: city.castle,
          race: city.race,
          power: city.power,
          guild: city.guild,
          allied: allied(city),
          selected: props.selection?.kind === 'neighbour' && props.selection.id === city.id,
        })),
)

/** De très loin, les cités des autres joueurs ne sont plus que des points (celles de ta guilde à part). */
const neighbourDots = computed(() => {
  if (lod.value !== 'far') return null
  const dots = (cities: Neighbour[]) => cities.map((city) => `M${city.x} ${city.y}h0`).join('')
  return { others: dots(props.neighbours.filter((city) => !allied(city))), allies: dots(props.neighbours.filter(allied)) }
})

function campFlames(camp: CampId): number | null {
  for (const battle of props.state.battles) {
    const foe = battle.foes.find((f) => f.camp === camp)
    if (foe && battle.round > 0 && foe.burned === battle.round) return battle.round
  }
  return null
}

const nodes = computed<NodeMark[]>(() =>
  props.state.nodes
    .filter((node) => lod.value !== 'far' && shown(node.position.x, node.position.y) && explored(node.position))
    .map((node) => {
      const target: Target = { type: 'node', node: node.id }
      return {
        key: `node-${node.id}`,
        target,
        ...node.position,
        name: NODE_KINDS[node.resource].name,
        resource: node.resource,
        level: node.level,
        remaining: formatShort(node.remaining),
        busy: nodeGatherer(props.state, node.id)?.status === 'gathering',
        takenBy: node.takenBy && playerName(node.takenBy),
        selected: isSelectedTarget(target) || isOrdered(target),
      }
    }),
)

/** Ce qui vient d'arriver aux bandes encore là (elles apparaissent, ou fêtent leur victoire), par leur numéro. */
const moods = ref(new Map<number, 'born' | 'won'>())
/** Celles qui ne sont plus là : tombées, en fuite, ou parties. */
const ghosts = ref<GhostMark[]>([])

const bands = computed<BandMark[]>(() => {
  const siege = siegeOf(props.state)
  return props.state.bands.flatMap((band) => {
    const position = placed.value.get(`band:${band.id}`) ?? drawnPosition(band, props.now)
    // Une bande en patrouille prend en chasse l'armée qu'elle voit : son cercle, c'est sa vue. Les
    // chefs et les raids attaquent ce qui entre dans leur zone d'aggro.
    const boss = bossOf(band.kind)
    // (Un boss n'attaque personne : pas de cercle.)
    const radius = boss ? 0 : canChase(band) ? sightRadius(band.level) : aggroRadius(band.level)
    const hasLoop = !band.raid && !band.still && !boss
    // Hors de la carte, ni elle, ni son cercle, ni sa ronde : on ne la dessine pas. Un raid se dessine
    // toujours, avec son chemin jusqu'à la cité ; de très loin, seulement les bandes qui poursuivent une
    // armée ou se battent.
    const fighting = bandBattle(props.state, band.id)
    // Sous la brume, seulement celles qui s'en prennent à tes armées.
    const busy = band.chase !== null || fighting !== undefined
    const seen =
      (band.raid && (!band.victim || band.victim.ally)) ||
      ((lod.value !== 'far' || busy || bossOf(band.kind)) &&
        (busy || explored(position)) &&
        (shown(position.x, position.y, Math.max(SPOT_REACH, radius)) || (hasLoop && shown(band.home.x, band.home.y, PATROL_RADIUS))))
    if (!seen) return []
    const target: Target = { type: 'band', band: band.id }
    const battle = fighting?.battle
    const foeAt = fighting?.foe.target ? placed.value.get(fighting.foe.target) : undefined
    const besieging = siege !== undefined && battle?.id === siege.id
    const name = getBandKind(band.kind).name
    // Le niveau que voit le joueur : son palier compris (une bande du palier II commence au niveau 5).
    const level = foeLevel(band.kind, band.level)
    const arrival = raidArrival(band)
    const left = arrival === null ? null : Math.max(0, arrival - props.now)
    // Un raid : son état en quelques mots, sous son nom.
    const raidState =
      band.victim && !battle
        ? foreignRaidText(band, props.now)
        : siege && besieging
          ? `Siège · manche ${siege.round + 1}`
          : left === null
            ? 'au combat'
            : `arrive dans ${formatClock(left)}`
    // Une bande qui a quitté sa ronde : elle poursuit une de tes armées, ou elle y retourne.
    const hunting = !battle && band.chase !== null && band.chase.army !== null
    const returning = !battle && band.chase !== null && band.chase.army === null
    const helping = comingToHelp(props.state, band)
    // En ligne, elle a affaire à un autre joueur.
    const taken = battle ? undefined : band.taken
    const doing = battle
      ? 'au combat'
      : taken
        ? takenText(taken)
        : helping
          ? 'accourt aider les siens'
          : hunting
            ? 'poursuit ton armée'
            : returning
              ? 'regagne sa ronde'
              : 'en patrouille'
    const chief = band.kind === 'watchtower' ? 'tour de guet du grand campement' : 'chef du grand campement'
    // Un envahisseur porte l'insigne de son invasion ; un raid du grand assaut est nommé.
    const invasion = band.invasion ? getInvasionTheme(band.invasion.theme) : null
    const raidName = band.victim ? `Raid sur ${playerName(band.victim.player)}` : band.assault ? `Grand assaut : ${name}` : `Raid : ${name}`
    return [
      {
        key: `band-${band.id}`,
        target,
        ...position,
        raid: band.raid,
        goal: band.raid ? band.goal : null,
        // Un chef du grand campement garde sa place : pas de ronde, mais un insigne.
        still: band.still,
        chief: boss ? '💀' : band.still ? (CHIEF_BADGES[band.kind] ?? null) : null,
        boss: boss ? (bossLife(props.state, band).ratio ?? 1) : null,
        power: boss && battle && battle.round > 0 && fighting?.foe.power === battle.round ? `${boss.power.icon} ${boss.power.name}` : null,
        invader: invasion?.icon ?? null,
        loop: hasLoop
          ? patrolLoop(band.home)
              .map((p) => `${p.x},${p.y}`)
              .join(' ')
          : '',
        radius,
        name: band.raid ? raidName : name,
        // Un boss hors de vue : la carte montre où on l'a vu la dernière fois.
        sublabel:
          boss && band.still && !battle && !taken
            ? `dernière trace ${formatAgo(Math.max(0, props.now - (bossLife(props.state, band).at ?? props.now)))}`
            : band.raid
              ? raidState
              : taken
                ? `${taken.fighting ? '⚔️' : '⚑'} ${playerName(taken.by)}`
                : helping
                  ? 'Vient en renfort !'
                  : hunting
                    ? 'Te poursuit !'
                    : returning
                      ? 'Regagne sa ronde'
                      : null,
        label: band.raid
          ? `${raidName}, niveau ${level}, ${band.victim ? raidState : besieging ? 'assiège la cité' : left === null ? 'au combat' : `arrive à la cité dans ${formatDuration(left)}`}`
          : boss
            ? `${name}, boss de niveau ${level}${battle ? ', au combat' : ''}`
            : band.still
              ? `${name}, ${chief}, niveau ${level}${battle ? ', au combat' : ''}`
              : `${name}, ${invasion ? `envahisseurs (${invasion.name})` : 'bande'} de niveau ${level}, ${doing}`,
        level,
        group: monstersGroup(band.monsters),
        danger: dangers.value.has(band.id),
        selected: isSelectedTarget(target) || isOrdered(target),
        fight: fighting ? fightFx(fighting.battle, fighting.foe) : null,
        hunting,
        helping,
        taken: taken?.fighting ?? false,
        // Au grand campement, les cercles se chevauchent tous : on n'en trace le bord que pour la bande
        // choisie, ou celles qui guettent le chemin.
        faint: band.encampment !== null,
        // Elle avance : sur sa ronde, vers la cité, ou à la poursuite d'une armée (en courant).
        walking: (band.since !== null && band.since <= props.now) || hunting || returning || (taken !== undefined && !taken.fighting),
        hurry: band.raid || hunting,
        foeOnLeft: foeAt ? foeAt.x < position.x : null,
        mood: moods.value.get(band.id) ?? null,
      },
    ]
  })
})

// Ce qui arrive aux bandes qu'on a sous les yeux se montre quelques instants, puis s'oublie.
const MOOD_MS = { born: 1000, won: 3200 }
const GHOST_MS = 2600
let seenState = props.state
const timers = new Set<ReturnType<typeof setTimeout>>()
function later(ms: number, act: () => void) {
  const timer = setTimeout(() => {
    timers.delete(timer)
    act()
  }, ms)
  timers.add(timer)
}
onBeforeUnmount(() => timers.forEach(clearTimeout))
watch(bands, (_, before) => {
  const was = seenState
  seenState = props.state
  for (const { band, fate } of bandFatesBetween(was, props.state)) {
    if (fate === 'born' || fate === 'won') {
      moods.value.set(band, fate)
      later(MOOD_MS[fate], () => moods.value.delete(band))
      continue
    }
    const mark = before.find((other) => other.key === `band-${band}`)
    if (!mark) continue
    const key = `ghost-${band}`
    // Tombée, elle fait face à son adversaire ; en fuite, elle lui tourne le dos.
    const leftward = (mark.foeOnLeft ?? false) !== (fate === 'fled')
    ghosts.value.push({ key, fate, x: mark.x, y: mark.y, group: mark.group, leftward })
    later(GHOST_MS, () => (ghosts.value = ghosts.value.filter((ghost) => ghost.key !== key)))
  }
})

// Les poursuites : une ligne entre chaque bande lancée à la poursuite d'une armée, et cette armée.
const chases = computed(() =>
  props.state.bands.flatMap((band) => {
    const chase = band.chase
    const army = chase?.army === null || chase?.army === undefined ? undefined : getArmy(props.state, chase.army)
    if (!chase || !army || bandBattle(props.state, band.id)) return []
    return [{ key: band.id, from: chase.position, to: armyPosition(army) }]
  }),
)
const patrols = computed(() => bands.value.filter((band) => !band.raid && !band.still && band.boss === null))
const raids = computed(() => bands.value.filter((band) => band.raid))

/** Les ralliements : leurs armées, rassemblées ou en chemin ensemble, se montrent en une seule troupe. */
const hosts = computed(() => rallyHosts(props.state, props.foreignArmies ?? [], props.now))
const HOST_OFFSET = { x: -165, y: 80 }
const rallyMarks = computed<HostMark[]>(() =>
  hosts.value.flatMap((host) => {
    // Au rassemblement, elle se tient devant la cité du meneur, sans la cacher.
    const at = host.walking ? host.place : { x: host.place.x + HOST_OFFSET.x, y: host.place.y + HOST_OFFSET.y }
    if (!shown(at.x, at.y)) return []
    const allied = (props.foreignArmies ?? []).some(
      (army) => army.key === host.others[0] && army.guild !== null && army.guild.id === props.guild,
    )
    const { selection } = props
    const detail =
      host.troops === null
        ? host.walking
          ? ''
          : 'se rassemble'
        : `${host.troops.toLocaleString('fr-FR')} ${host.troops > 1 ? 'troupes' : 'troupe'}`
    return [
      {
        key: `rally-${host.id}`,
        ...at,
        groups: host.groups,
        name: `📯 ${host.leader}`,
        detail,
        label: `Le ralliement ${of(host.leader)}, ${host.walking ? 'en marche' : 'qui se rassemble'}${host.troops === null ? '' : ` : ${detail}`}`,
        walking: host.walking,
        side: host.mine.length > 0 ? 'mine' : allied ? 'allied' : 'foreign',
        selected:
          selectedArmies.value.some((army) => host.mine.includes(army.id)) ||
          (selection?.kind === 'foreign' && host.others.includes(selection.id)),
        opens: host.mine.length > 0 ? { kind: 'army', id: host.mine[0] } : { kind: 'foreign', id: host.others[0] },
      },
    ]
  }),
)

const armyMoods = ref(new Map<number, 'born' | 'won' | 'fled'>())
const armyGhosts = ref<ArmyGhostMark[]>([])
const armies = computed<ArmyMark[]>(() =>
  props.state.armies
    .filter((army) => !hosts.value.some((host) => host.mine.includes(army.id)))
    .map((army) => {
      const fighting = armyBattle(props.state, army.id)
      const position = armyPosition(army)
      const duel = duelOf(army)
      const view = duelView(army, props.now)
      const foeAt = duel ? duelPlaces(duel).theirs : fighting?.ally.target ? placed.value.get(fighting.ally.target) : undefined
      const mood = armyMoods.value.get(army.id) ?? null
      return {
        key: army.id,
        ...position,
        // En marche sur la cité d'un autre joueur (ou un poste) : les épées croisées ; en garnison, le bouclier.
        icon: armyIcon(army),
        hero: army.hero === null ? null : getHeroDef(army.hero),
        size: armySize(view ? view.ours.left : army.troops),
        selected: selectedArmies.value.includes(army),
        dragged: aimed.value.includes(army),
        race: props.state.race,
        status: army.status,
        walking: army.status === 'marching' && !inGarrison(army, props.now) && !(army.rally && gathered(army.rally)),
        fight: view ? duelFx(army, view, 'ours') : fighting ? fightFx(fighting.battle, fighting.ally) : null,
        // Attaquée d'au moins trois côtés : son attaque baisse.
        surrounded: fighting ? encircled(fighting.battle, fighting.ally.ref) : false,
        dragon: army.dragon && props.state.dragon?.nature ? { nature: props.state.dragon.nature, level: dragonLevel(props.state) } : null,
        solo: soloDragon(army),
        hasKey: army.keys.length > 0,
        camp: army.rest && restCampMark(props.state.race, army.rest, props.now),
        foeOnLeft: foeAt ? foeAt.x < position.x : null,
        // Elle fuit, ou accourt dans une bataille où d'autres se battent déjà.
        hurry: mood === 'fled' || (army.order?.type === 'band' && bandBattle(props.state, army.order.band) !== undefined),
        mood,
      }
    }),
)

// Ce qui arrive à tes armées, montré comme pour les bandes : la poussière d'un départ, une victoire, une fuite, une chute.
const ARMY_MOOD_MS = { born: 1000, won: 3200, fled: 4000 }
let seenArmies = props.state
watch(armies, (_, before) => {
  const was = seenArmies
  seenArmies = props.state
  for (const { army, fate } of armyFatesBetween(was, props.state)) {
    if (fate !== 'fallen' && fate !== 'gone') {
      armyMoods.value.set(army, fate)
      later(ARMY_MOOD_MS[fate], () => armyMoods.value.delete(army))
      continue
    }
    const mark = before.find((other) => other.key === army)
    if (!mark) continue
    const key = `army-ghost-${army}`
    armyGhosts.value.push({
      key,
      race: props.state.race,
      dragon: mark.solo ? mark.dragon : null,
      fate,
      x: mark.x,
      y: mark.y,
      leftward: mark.foeOnLeft ?? false,
    })
    later(GHOST_MS, () => (armyGhosts.value = armyGhosts.value.filter((ghost) => ghost.key !== key)))
  }
})

/** Le côté de l'image d'un éclaireur. */
const SCOUT_SIZE = 92

/** Tes éclaireurs dehors : où ils sont, et à l'aller, le chemin qui leur reste. */
const scouts = computed(() =>
  props.state.scouts.map((scout) => {
    const going = props.now < scout.arriveAt
    // De quel côté il court : vers où il sera dans un instant (au bout du chemin, d'où il vient).
    const [from, to] = [scoutPosition(scout, props.now), scoutPosition(scout, props.now + 500)]
    const film = scoutFilm(props.state.race ?? 'humans', to.y < from.y - 0.5)
    return {
      key: scout.id,
      ...from,
      film,
      leftward: to.x < from.x,
      points: going ? marchLeft(scout) : '',
      label: going
        ? `Ton éclaireur, en route : il arrive dans ${formatDuration(scout.arriveAt - props.now)}`
        : `Ton éclaireur, sur le retour : il rentre dans ${formatDuration(Math.max(0, scout.returnAt - props.now))}`,
    }
  }),
)

// Les marches de guerre : le reste du chemin de tes armées qui marchent sur une autre cité, et celui des armées d'autres
// joueurs qui marchent sur la tienne (elles, avec leur nom et leur compte à rebours).
const warPaths = computed(() =>
  props.state.armies.flatMap((army) => (army.war && army.war.arriveAt > props.now ? [{ key: army.id, points: marchLeft(army.war) }] : [])),
)
// Le reste du chemin de tes armées qui rejoignent leur garnison, ou un ralliement (puis sa cible).
const postPaths = computed(() =>
  props.state.armies.flatMap((army) => {
    const journey = army.post ?? army.rally
    return journey && journey.arriveAt > props.now && journey.leaveAt === null ? [{ key: army.id, points: marchLeft(journey) }] : []
  }),
)

/** Un poste de sa guilde, d'après son nom sur le serveur (`structure:12`, `place:altar`) : « une de tes tours »… */
function guildPostText(key: string): string {
  if (key.startsWith('place:')) return getPlace(key.slice(6))?.name ?? 'un lieu saint de ta guilde'
  const structure = props.structures.find((entry) => `structure:${entry.id}` === key)
  return structure?.kind === 'fort' ? 'le fort de ta guilde' : 'une tour de ta guilde'
}

/** Celles qui se battent contre une de tes armées : à leur place dans la bataille, même si le serveur ne les montre plus. */
const duelists = computed(() => duelFoes(props.state, props.now))

/** Les armées des autres joueurs qui passent, là où elles en sont : en bleu, en vert pour ta guilde. */
const foreigners = computed<ForeignArmyMark[]>(() => [
  ...duelists.value.map((foe) => {
    const name = playerName(foe.foe)
    return {
      key: foe.key,
      race: foe.race,
      ...foe.place,
      name,
      icon: '⚔️',
      dragon: foe.dragon && seenDragon(foe.dragon),
      label: foe.dragon
        ? `Dragon ${of(name)}, qui se bat contre les tiens`
        : `Armée ${of(name)}, qui se bat contre la tienne : ${plural(foe.size, 'troupe')} debout`,
      walking: false,
      camp: null,
      startsLeft: foe.foeOnLeft,
      allied: false,
      selected: props.selection?.kind === 'foreign' && props.selection.id === foe.key,
      duel: { fight: foe.fight, foeOnLeft: foe.foeOnLeft },
    }
  }),
  ...(props.foreignArmies ?? []).flatMap((army) => {
    if (doing(army, props.now) === 'gone' || duelists.value.some((foe) => foe.key === army.key)) return []
    if (hosts.value.some((host) => host.others.includes(army.key))) return []
    const at = foreignPosition(army, props.now)
    if (!shown(at.x, at.y)) return []
    const name = playerName({ name: army.name, tag: army.guild?.tag ?? null })
    return [
      {
        key: army.key,
        race: army.race,
        ...at,
        name,
        icon: doingIcon(army, props.now),
        dragon: army.dragon ? seenDragon(army.dragon) : null,
        label: `${army.dragon ? 'Dragon' : 'Armée'} ${of(name)} : ${army.dragon ? '' : `${sizeName(army).toLowerCase()}, `}${doingText(army, props.now).toLowerCase()}`,
        walking: doing(army, props.now) === 'marching',
        camp: army.camp && doing(army, props.now) === 'resting' ? restCampMark(army.race, army.camp, props.now) : null,
        startsLeft: army.route[army.route.length - 1].x < army.route[0].x,
        allied: army.guild !== null && army.guild.id === props.guild,
        selected: props.selection?.kind === 'foreign' && props.selection.id === army.key,
        duel: null,
      },
    ]
  }),
])

const enemies = computed(() => [
  ...props.state.incoming.filter(onCity).map((attack) => {
    const left = Math.max(0, attack.arriveAt - props.now)
    const name = playerName(attack.attacker)
    // De quel côté elle marche, pour tourner ses soldats.
    const [from, to] = [warPosition(attack, props.now), warPosition(attack, props.now + 1000)]
    const who = attack.rally ? `Le ralliement ${of(name)}` : `${attack.dragon ? 'Le dragon' : 'L’armée'} ${of(name)}`
    return {
      key: `city-${attack.id}`,
      ...from,
      groups: attack.host ?? [],
      dragon: attack.dragon ? seenDragon(attack.dragon) : null,
      leftward: to.x < from.x,
      move: left === 0 ? ('idle' as const) : to.y < from.y ? ('walkBack' as const) : ('walk' as const),
      points: left > 0 ? marchLeft(attack) : '',
      name,
      sublabel: left > 0 ? `arrive dans ${formatClock(left)}` : 'à tes portes',
      label:
        left > 0
          ? `${who} ${attack.dragon ? 'vole vers' : 'marche sur'} ta cité : arrivée dans ${formatDuration(left)}`
          : `${who} est à tes portes`,
    }
  }),
  // Les armées d'autres joueurs en marche sur les postes de ta guilde.
  ...(props.marches ?? [])
    .filter((march) => march.route.length > 0 && march.arriveAt > props.now)
    .map((march) => {
      const left = march.arriveAt - props.now
      const name = playerName(march.attacker)
      const post = guildPostText(march.post)
      return {
        key: `post-${march.id}`,
        ...warPosition(march, props.now),
        groups: [],
        dragon: march.dragon ? seenDragon(march.dragon) : null,
        leftward: warPosition(march, props.now + 1000).x < warPosition(march, props.now).x,
        move: 'walk' as const,
        points: marchLeft(march),
        name,
        sublabel: `arrive dans ${formatClock(left)}`,
        label: `${march.dragon ? 'Le dragon' : 'L’armée'} ${of(name)} ${march.dragon ? 'vole vers' : 'marche sur'} ${post} : arrivée dans ${formatDuration(left)}`,
      }
    }),
])

/** Le chemin des armées d'autres joueurs qui poursuivent une des tiennes (elles-mêmes sont parmi `foreigners`). */
const huntPaths = computed(() =>
  props.state.incoming
    .filter((attack) => !onCity(attack) && attack.arriveAt > props.now)
    .map((attack) => ({ key: `hunt-${attack.id}`, points: marchLeft(attack) })),
)

// Pendant un siège, les défenseurs de la cité : leur vie, et les coups qu'ils reçoivent.
const cityFight = computed(() => {
  const siege = siegeOf(props.state)
  const city = cityDefenders(siege)
  return siege && city ? fightFx(siege, city) : null
})

// Les mêlées : une ligne entre chaque combattant et sa cible, les coups qui volent dans les deux sens (la cible riposte),
// et les épées croisées avec le numéro de la manche.
const clashes = computed(() => [...clashesOf(props.state.battles, placed.value), ...duelClashes(props.state, props.now)])
const shots = computed(() => shotsOf(clashes.value))
const battles = computed(() => [...battleMarks(props.state.battles, placed.value), ...duelMarks(props.state, props.now)])
/** Une de ces mêlées est-elle à l'écran ? La musique de combat en dépend. */
function seesBattle(): boolean {
  const area = viewport.value?.visible()
  return area !== undefined && battles.value.some((mark) => inArea(area, mark.x, mark.y))
}
defineExpose({ seesBattle })
</script>

<template>
  <MapViewport
    ref="viewport"
    :width="WORLD_MAP.width"
    :height="WORLD_MAP.height"
    :center="city"
    :span="900"
    :span-height="560"
    label="Carte des alentours"
    @tap="onTap"
    @area="area = $event"
  >
    <g :class="`lod-${lod}`">
      <defs>
        <!-- La clairière de la cité, qui se fond dans le sol -->
        <radialGradient id="world-meadow">
          <stop offset="0.35" class="meadow-middle" />
          <stop offset="1" class="meadow-rim" />
        </radialGradient>
        <!-- Les régions des Marches vont au-delà du bord : la carte les coupe -->
        <clipPath id="world-map-clip">
          <rect :width="WORLD_MAP.width" :height="WORLD_MAP.height" />
        </clipPath>
      </defs>
      <!-- Le sol, puis le décor (seulement ce que montre la carte) -->
      <WorldGround :area="area" :lod="lod" />
      <ellipse :cx="city.x" :cy="city.y" rx="330" ry="240" fill="url(#world-meadow)" class="clearing" />
      <!-- Les champs des plaines, les mares des marais, les buttes des collines, les pierres levées des terres anciennes -->
      <template v-for="thing in decor.things" :key="`thing-${thing.key}`">
        <MapPicture v-bind="thing.look" :x="thing.x" :y="thing.y" aria-hidden="true" />
        <!-- De près, l'eau des mares scintille un peu -->
        <template v-if="thing.glints">
          <path
            v-for="(glint, i) in GLINTS"
            :key="`glint-${i}`"
            :d="glint"
            class="glint"
            :class="{ late: i === 1 }"
            :transform="`translate(${thing.x} ${thing.y}) scale(${thing.look.size})`"
            aria-hidden="true"
          />
        </template>
      </template>
      <!-- Les barrières de montagnes, que rien ne traverse, et les grands campements dans leurs cirques -->
      <circle
        v-for="camp in encampments"
        :key="`cirque-${camp.key}`"
        :cx="camp.center.x"
        :cy="camp.center.y"
        :r="camp.radius"
        class="cirque"
      />
      <!-- Les massifs se chevauchent : leur contour d'abord, puis leur roche, pour qu'ils ne fassent qu'un.
         Les crêtes des Marches dépassent du bord de la carte, qui les coupe. -->
      <g clip-path="url(#world-map-clip)">
        <polygon v-for="massif in decor.massifs" :key="`massif-edge-${massif.key}`" :points="massif.points" class="massif-edge" />
        <polygon v-for="massif in decor.massifs" :key="`massif-${massif.key}`" :points="massif.points" class="massif" />
        <template v-if="lod !== 'far'">
          <polygon v-for="massif in decor.massifs" :key="`massif-rock-${massif.key}`" :points="massif.points" fill="url(#ground-rock)" />
        </template>
        <!-- Les sommets, rangée par rangée (de la plus haute à la plus basse) : la roche, le versant éclairé, la neige -->
        <g v-for="row in decor.peaks" :key="`peaks-${row.key}`" aria-hidden="true">
          <path :d="row.rock" class="rock" />
          <path :d="row.light" class="rock-light" />
          <path :d="row.snow" class="snow" />
        </g>
        <MapPicture
          v-for="peak in decor.summits"
          :key="`summit-${peak.x}-${peak.y}`"
          :picture="peakPicture(peak.x, peak.y)"
          :size="peak.w * 1.3"
          :x="peak.x"
          :y="peak.y"
          aria-hidden="true"
        />
      </g>
      <template v-for="camp in encampments" :key="`gate-${camp.key}`">
        <g
          class="gate"
          role="img"
          :aria-label="camp.open ? `${camp.name} : porte ouverte` : `${camp.name} : porte fermée, il faut sa clef`"
        >
          <polygon v-if="!camp.open" :points="camp.gate" class="gate-door" />
          <MapEmoji v-if="lod !== 'far'" class="emoji" :icon="camp.open ? '🔓' : '🔒'" :size="30" :x="camp.middle.x" :y="camp.middle.y" />
        </g>
        <!-- Son nom, sur la crête au-dessus du cirque, où rien ne le cache (pas de très loin) -->
        <template v-if="lod !== 'far'">
          <text class="map-label encampment-name" :x="camp.center.x" :y="camp.center.y - camp.radius - 34">
            {{ camp.name }}
          </text>
          <text v-if="camp.back !== null" class="map-sublabel" :x="camp.center.x" :y="camp.center.y - camp.radius - 8">
            Se repeuple dans {{ formatClock(camp.back) }}
          </text>
        </template>
      </template>
      <!-- Ce que voit la tour de guet de chaque grand campement : les armées qui y entrent mettent ses patrouilles en alerte -->
      <circle v-for="tower in towers" :key="`watch-${tower.key}`" :cx="tower.x" :cy="tower.y" :r="WATCH_RADIUS" class="watch-zone" />
      <!-- Les rondes des bandes -->
      <polygon v-for="band in patrols" :key="`loop-${band.key}`" :points="band.loop" class="patrol" />

      <!-- De très loin, les camps ne sont plus que des points, de la couleur de leur niveau (un chemin par niveau) -->
      <g v-if="lod === 'far'" class="steady" aria-hidden="true">
        <path v-for="dots in campDotPaths" :key="`camp-halo-${dots.level}`" :d="dots.d" class="camp-dot-halo" />
        <path v-for="dots in campDotPaths" :key="`camp-dot-${dots.level}`" :d="dots.d" class="camp-dot" :class="`level-${dots.level}`" />
      </g>

      <!-- Le territoire des guildes : la terre de leurs bâtiments finis (le bord d'abord, puis l'intérieur, pour que
         les cercles d'une même guilde ne fassent qu'un), et en pointillés celle des chantiers -->
      <g v-for="land in territories" :key="`territory-${land.key}`" class="territory" :style="land.style" aria-hidden="true">
        <template v-if="land.box">
          <mask :id="`land-edge-${land.key}`" maskUnits="userSpaceOnUse" v-bind="land.box">
            <circle v-for="c in land.lands" :key="`out-${c.key}`" :cx="c.x" :cy="c.y" :r="c.r" fill="white" />
            <circle v-for="c in land.lands" :key="`in-${c.key}`" :cx="c.x" :cy="c.y" :r="c.r - 12" fill="black" />
          </mask>
          <g class="territory-area">
            <circle v-for="c in land.lands" :key="`fill-${c.key}`" :cx="c.x" :cy="c.y" :r="c.r" class="territory-fill" />
          </g>
          <rect v-bind="land.box" :mask="`url(#land-edge-${land.key})`" class="territory-edge" />
        </template>
        <circle v-for="c in land.plans" :key="`plan-${c.key}`" :cx="c.x" :cy="c.y" :r="c.r" class="territory-plan" />
      </g>
      <!-- La terre qu'aurait ce qu'on veut bâtir à l'endroit choisi -->
      <g v-if="preview" :transform="`translate(${preview.x} ${preview.y})`" class="preview" aria-hidden="true">
        <circle :r="preview.radius" class="preview-land" />
        <MapEmoji class="emoji preview-icon" :icon="preview.icon" :size="56" />
      </g>

      <!-- De très loin, les cités des autres joueurs ne sont plus que des points ; celles de ta guilde, en vert -->
      <g v-if="neighbourDots" class="steady" aria-hidden="true">
        <path :d="neighbourDots.others + neighbourDots.allies" class="neighbour-dot-halo" />
        <path :d="neighbourDots.others" class="neighbour-dot" />
        <path :d="neighbourDots.allies" class="neighbour-dot allied" />
      </g>

      <!-- Les lieux saints : toucher l'un d'eux ouvre sa fiche, d'où l'on attaque ses gardiens -->
      <PlaceSpot v-for="place in places" :key="`place-${place.id}`" :place="place" :lod="lod" @select="select" />

      <!-- Les arbres, de près ; les bosquets d'une pièce, d'assez loin -->
      <MapPicture
        v-for="tree in decor.trees"
        :key="`tree-${tree.key}`"
        :picture="treePicture(tree.icon, tree.x, tree.y)"
        :size="72 * tree.w"
        :x="tree.x"
        :y="tree.y + 22 * tree.w"
        aria-hidden="true"
      />
      <MapPicture
        v-for="grove in decor.groves"
        :key="`grove-${grove.key}`"
        :picture="grovePicture(grove.x, grove.y)"
        :size="1.75 * (grove.w + 26)"
        :x="grove.x"
        :y="grove.y"
        aria-hidden="true"
      />

      <!-- La brume de guerre, sur les terres encore inexplorées : une image adoucie, ou à défaut des rectangles -->
      <image
        v-if="fogHref"
        :href="fogHref"
        x="0"
        y="0"
        :width="FOG_SIZE"
        :height="FOG_SIZE"
        preserveAspectRatio="none"
        class="fog"
        aria-hidden="true"
      />
      <g v-else class="fog" aria-hidden="true">
        <rect
          v-for="run in fogRects"
          :key="`fog-${run.x}-${run.y}`"
          :x="run.x"
          :y="run.y"
          :width="run.width"
          :height="FOG_CELL"
          class="fog-run"
        />
      </g>

      <!-- Par-dessus la brume, ce qui vient vers toi ou part de chez toi : le chemin des raids jusqu'à la cité, celui de
         tes armées vers une autre cité ou leur garnison, celui des armées qui marchent sur ta cité, et de tes éclaireurs -->
      <line
        v-for="raid in raids"
        :key="`path-${raid.key}`"
        :x1="raid.x"
        :y1="raid.y"
        :x2="(raid.goal ?? city).x"
        :y2="(raid.goal ?? city).y"
        class="raid-path"
      />
      <polyline v-for="path in huntPaths" :key="path.key" :points="path.points" class="raid-path enemy-path" />
      <polyline v-for="path in warPaths" :key="`war-${path.key}`" :points="path.points" class="war-path" />
      <polyline v-for="path in postPaths" :key="`post-${path.key}`" :points="path.points" class="post-path" />
      <polyline
        v-for="enemy in enemies"
        v-show="enemy.points"
        :key="`enemy-path-${enemy.key}`"
        :points="enemy.points"
        class="raid-path enemy-path"
      />
      <polyline v-for="scout in scouts" v-show="scout.points" :key="`scout-path-${scout.key}`" :points="scout.points" class="scout-path" />

      <!-- Les noms des régions explorées (et de leur zone), vus d'assez loin : ils gardent leur taille à l'écran -->
      <template v-if="lod !== 'near'">
        <text
          v-for="region in regionNames"
          :key="`region-name-${region.key}`"
          :x="region.label.x"
          :y="region.label.y"
          class="region-name steady"
        >
          {{ region.name }}
          <tspan v-if="region.zone !== region.name" :x="region.label.x" dy="1.25em" class="zone-name">{{ region.zone }}</tspan>
        </text>
      </template>

      <!-- Le chemin : de l'armée vers son but, ou de la cité vers la cible choisie -->
      <polyline
        v-for="line in routeLines"
        :key="`route-${line.key}`"
        :points="line.points"
        class="route"
        :class="{ aiming: aim, blocked: line.blocked }"
      />
      <polyline
        v-for="step in planSteps"
        :key="`plan-path-${step.key}`"
        :points="step.points"
        class="route planned"
        :class="{ blocked: step.blocked }"
      />
      <g v-for="goal in goals" :key="`goal-${goal.key}`" :transform="`translate(${goal.x} ${goal.y})`" class="goal" aria-hidden="true">
        <circle r="14" class="plan-mark" />
        <circle r="4" class="plan-dot" />
      </g>

      <!-- La cité : la toucher y fait entrer, ou y fait rentrer l'armée choisie ; la tirer en fait sortir une nouvelle -->
      <CitySpot
        :place="city"
        :name="cityName"
        :race="state.race"
        :ordered="isOrdered(CITY_TARGET)"
        :army-selected="selectedArmies.length > 0"
        :fight="cityFight"
        @select="select"
        @grab="startDrag(null, $event)"
      />

      <!-- Les cités des autres joueurs : on les touche pour voir qui y vit -->
      <NeighbourSpot v-for="other in neighbourCities" :key="`neighbour-${other.key}`" :city="other" :lod="lod" @select="select" />

      <!-- L'endroit choisi, pour y bâtir ou s'y installer -->
      <g v-if="placeMark" :transform="`translate(${placeMark.x} ${placeMark.y})`" class="goal" aria-hidden="true">
        <circle r="14" class="plan-mark" />
        <circle r="4" class="plan-dot" />
      </g>

      <!-- Les gisements, et les camps -->
      <NodeSpot v-for="node in nodes" :key="node.key" :node="node" :lod="lod" @select="select" />
      <CampSpot v-for="camp in camps" :key="camp.key" :camp="camp" :lod="lod" @select="select" />

      <!-- Les pièges déclenchés du grand campement -->
      <g
        v-for="trap in sprungTraps"
        :key="`trap-${trap.key}`"
        :transform="`translate(${trap.x} ${trap.y})`"
        class="trap"
        role="img"
        aria-label="Piège déclenché : désarmé jusqu’au repeuplement du campement"
      >
        <circle r="22" class="trap-base" />
        <MapEmoji class="emoji" icon="🪤" :size="28" />
      </g>

      <!-- Ce que voit chaque bande en patrouille, et la zone d'aggro des chefs et des raids : sous les
         poursuites, pour qu'elles restent nettes -->
      <g
        v-for="band in bands"
        :key="`zone-${band.key}`"
        class="mover zone"
        :class="{ raid: band.raid }"
        :style="{ transform: `translate(${band.x}px, ${band.y}px)` }"
        aria-hidden="true"
      >
        <circle :r="band.radius" class="aggro" :class="{ danger: band.danger, faint: band.faint && !band.danger && !band.selected }" />
      </g>

      <!-- Les poursuites : la bande court vers l'armée qu'elle a repérée (le trait file vers l'armée) -->
      <g v-for="chase in chases" :key="`chase-${chase.key}`" aria-hidden="true">
        <line :x1="chase.from.x" :y1="chase.from.y" :x2="chase.to.x" :y2="chase.to.y" class="chase-halo" />
        <line :x1="chase.from.x" :y1="chase.from.y" :x2="chase.to.x" :y2="chase.to.y" class="chase-line" />
      </g>

      <!-- Qui frappe qui, dans chaque mêlée -->
      <line
        v-for="clash in clashes"
        :key="`clash-${clash.key}`"
        :x1="clash.from.x"
        :y1="clash.from.y"
        :x2="clash.to.x"
        :y2="clash.to.y"
        class="clash"
        aria-hidden="true"
      />

      <!-- Les forts et les tours des guildes : les toucher ouvre leur fiche -->
      <StructureSpot v-for="spot in structureSpots" :key="`structure-${spot.key}`" :spot="spot" :lod="lod" @select="select" />

      <!-- Les bandes, en patrouille, et les raids -->
      <BandSpot v-for="band in bands" :key="band.key" :band="band" :lod="lod" @select="select" />
      <BandGhost v-for="ghost in ghosts" :key="ghost.key" :ghost="ghost" :lod="lod" />

      <!-- Les armées des autres joueurs, qui passent : les toucher dit à qui elles sont -->
      <ForeignArmySpot v-for="army in foreigners" :key="`foreign-${army.key}`" :army="army" :lod="lod" @select="select" />

      <!-- Les ralliements : toutes leurs armées ensemble -->
      <HostSpot v-for="host in rallyMarks" :key="host.key" :host="host" :lod="lod" @select="select" />

      <!-- Les armées d'autres joueurs qui marchent sur ta cité : leur nom, et quand elles arrivent -->
      <g
        v-for="enemy in enemies"
        :key="`enemy-${enemy.key}`"
        class="mover enemy-army"
        :style="{ transform: `translate(${enemy.x}px, ${enemy.y}px)` }"
        role="img"
        :aria-label="enemy.label"
      >
        <g class="far-scale steady">
          <!-- Un ralliement : toute sa troupe -->
          <template v-if="enemy.groups.length > 0 && lod !== 'far'">
            <ellipse rx="150" ry="70" cy="20" class="enemy-ring enemy-ground" />
            <HostFigure :groups="enemy.groups" :move="enemy.move" :mirrored="enemy.leftward" :lod="lod" />
          </template>
          <template v-else-if="enemy.dragon && lod !== 'far'">
            <ellipse rx="60" ry="27" cy="20" class="enemy-ring enemy-ground" />
            <g :transform="`translate(0 ${enemy.move === 'idle' ? 20 : -14})`">
              <DragonFigure
                v-bind="enemy.dragon"
                :move="enemy.move"
                :size="dragonSize(enemy.dragon.level) * 0.83"
                :mirrored="enemy.leftward"
                :near="lod === 'near'"
              />
            </g>
          </template>
          <template v-else>
            <circle r="34" class="spot-ring enemy-ring" />
            <g class="walker walking">
              <circle r="26" class="enemy-dot" />
              <MapEmoji class="emoji" :icon="enemy.dragon ? '🐉' : '⚔️'" :size="28" />
            </g>
          </template>
          <text
            class="map-label"
            :y="lod === 'far' ? -46 : enemy.groups.length > 0 ? -122 : enemy.dragon ? -20 - dragonSize(enemy.dragon.level) * 0.58 : -46"
            >{{ enemy.name }}</text
          >
          <text class="map-sublabel" :y="enemy.groups.length > 0 && lod !== 'far' ? 122 : 60">{{ enemy.sublabel }}</text>
        </g>
      </g>

      <!-- La puissance de ta cité, telle que les autres joueurs la voient : par-dessus les gisements d'à côté -->
      <g v-if="lod === 'near' && !cityFight" class="city-power" :transform="`translate(${city.x} ${city.y})`">
        <g class="far-scale steady">
          <PowerMark :power="cityPower(state)" :y="-116" />
        </g>
      </g>

      <!-- Tes éclaireurs : les bandes les laissent passer -->
      <g
        v-for="scout in scouts"
        :key="`scout-${scout.key}`"
        class="mover scout"
        :style="{ transform: `translate(${scout.x}px, ${scout.y}px)` }"
        role="img"
        :aria-label="scout.label"
      >
        <g class="far-scale steady">
          <!-- De près, il court vraiment ; de plus loin, son image se balance -->
          <g v-if="lod === 'near'" :transform="scout.leftward ? 'scale(-1 1)' : undefined">
            <MapFilm
              :film="scout.film"
              :size="SCOUT_SIZE * 1.125"
              :x="(-SCOUT_SIZE * 1.125) / 2"
              :y="26 - SCOUT_SIZE * 1.125 * (scout.film.ground ?? 0.82)"
            />
          </g>
          <g v-else class="walker walking">
            <MapPicture :picture="scoutPicture(state.race)" :size="SCOUT_SIZE" :y="26" />
          </g>
        </g>
      </g>

      <ArmyGhost v-for="ghost in armyGhosts" :key="ghost.key" :ghost="ghost" :lod="lod" />

      <!-- Tes armées : on les touche pour les choisir, ou on les tire jusqu'à leur destination -->
      <ArmySpot v-for="army in armies" :key="army.key" :army="army" :lod="lod" @grab="startDrag(army.key, $event)" @select="select" />

      <!-- Les numéros des étapes du plan de marche, au-dessus de leur cible -->
      <g v-for="step in planSteps" :key="`plan-${step.key}`" class="plan-step" aria-hidden="true">
        <circle v-if="step.spot" :cx="step.x" :cy="step.y" r="6" class="plan-dot" />
        <g :transform="`translate(${step.x} ${step.y})`">
          <g class="far-scale steady">
            <circle cx="-26" cy="-30" r="15" class="plan-number" />
            <text x="-26" y="-30" class="badge-text plan-digit">{{ step.number }}</text>
          </g>
        </g>
      </g>

      <!-- Les mêlées en cours : les coups qui volent (selon qui frappe), et les épées croisées avec le numéro de la manche -->
      <ShotFlight v-for="one in shots" :key="`shot-${one.key}`" :shot="one" />
      <g v-for="battle in battles" :key="`battle-${battle.key}`" class="battle" aria-hidden="true">
        <g :transform="`translate(${battle.x} ${battle.y})`">
          <g class="far-scale steady">
            <g :key="`bump-${battle.round}`" class="bump">
              <circle r="19" class="clash-mark" />
              <MapEmoji class="emoji" icon="⚔️" :size="21" />
            </g>
            <!-- La manche en cours, en petit, sur les épées croisées -->
            <g transform="translate(16 -15)">
              <circle :r="battle.round + 1 > 9 ? 13 : 11" class="badge level" />
              <text class="badge-text round-number">{{ battle.round + 1 }}</text>
            </g>
          </g>
        </g>
      </g>
    </g>
  </MapViewport>
</template>

<style scoped>
/* La clairière de la cité. */
.clearing {
  pointer-events: none;
}

.meadow-middle {
  stop-color: var(--map-clearing);
  stop-opacity: 0.6;
}

.meadow-rim {
  stop-color: var(--map-clearing);
  stop-opacity: 0;
}

/*
 * Les noms des régions, et de leur zone : ils gardent leur taille à l'écran (--inv-zoom, que la carte donne
 * à ce qui porte la classe `steady`), sauf quand toute la carte tient dans un petit écran, où ils
 * rapetissent avec elle (sans quoi ils se chevaucheraient).
 */
.region-name {
  font: 700 15px var(--font-display, var(--font-body));
  font-size: min(calc(var(--inv-zoom, 1) * 15px), 240px);
  letter-spacing: 0.04em;
  text-anchor: middle;
  fill: var(--parchment);
  paint-order: stroke;
  stroke: var(--map-halo);
  stroke-width: min(calc(var(--inv-zoom, 1) * 4px), 64px);
  stroke-linejoin: round;
  opacity: 0.9;
  pointer-events: none;
  /* Sous le lieu saint de la région, à la même distance à l'écran quel que soit le zoom. */
  transform: translateY(min(calc(var(--inv-zoom, 1) * 32px), 400px));
}

.zone-name {
  font-weight: 400;
  font-size: 0.75em;
  fill: var(--faded);
}

/*
 * De très loin, un camp n'est qu'un point, plus sombre à mesure que son niveau monte, cerné de sombre : le
 * bout arrondi d'un trait de longueur nulle. Il garde sa taille à l'écran (--inv-zoom), sans dépasser une
 * centaine d'unités de la carte : quand toute la carte tient dans un petit écran, il rapetisse avec elle.
 */
.camp-dot-halo,
.camp-dot {
  fill: none;
  stroke-linecap: round;
  pointer-events: none;
}

.camp-dot-halo {
  stroke: var(--map-halo);
  stroke-width: min(calc(var(--inv-zoom, 1) * 7.5px), 141px);
}

.camp-dot {
  stroke: #e0b36a;
  stroke-width: min(calc(var(--inv-zoom, 1) * 5.3px), 99px);
}

.camp-dot.level-2 {
  stroke: #d98e4f;
}

.camp-dot.level-3 {
  stroke: #c8643f;
}

.camp-dot.level-4 {
  stroke: #a8433a;
}

.camp-dot.level-5 {
  stroke: #7d2f3c;
}

/*
 * Le territoire d'une guilde : ses cercles teintés, à pleine opacité dans un groupe rendu transparent (là où ils se
 * chevauchent, ils ne font qu'une terre, sans couture), et le bord de l'ensemble : un rectangle de sa couleur vu à
 * travers un masque, chaque cercle moins son intérieur.
 */
.territory {
  pointer-events: none;
}

.territory-area {
  opacity: 0.16;
}

.territory-fill {
  fill: var(--land-fill);
}

.territory-edge {
  fill: var(--land-edge);
  opacity: 0.85;
}

.territory-plan {
  fill: none;
  stroke: var(--land-edge);
  stroke-width: 8;
  stroke-dasharray: 30 22;
  opacity: 0.6;
}

/* Ce qu'on bâtirait : sa terre en pointillés dorés, et le bâtiment, pâle. */
.preview {
  pointer-events: none;
}

.preview-land {
  fill: rgba(224, 172, 69, 0.08);
  stroke: var(--gilt);
  stroke-width: 8;
  stroke-dasharray: 26 18;
}

.preview-icon {
  opacity: 0.6;
}

/* De très loin, une cité voisine n'est qu'un point bleu (vert pour ta guilde), comme les camps. */
.neighbour-dot-halo,
.neighbour-dot {
  fill: none;
  stroke-linecap: round;
  pointer-events: none;
}

.neighbour-dot-halo {
  stroke: var(--map-halo);
  stroke-width: min(calc(var(--inv-zoom, 1) * 9px), 160px);
}

.neighbour-dot {
  stroke: #9ec0e6;
  stroke-width: min(calc(var(--inv-zoom, 1) * 6.5px), 115px);
}

.neighbour-dot.allied {
  stroke: var(--heal);
}

/* Un raid : sa zone d'aggro bat comme une alarme, en deux temps (moins coûteux à repeindre). */
.zone.raid .aggro {
  animation: alarm 1.2s steps(2, jump-none) infinite alternate;
}

/* La ronde d'une bande, en pointillés discrets. */
.patrol {
  fill: none;
  stroke: var(--ember);
  stroke-width: 2;
  stroke-dasharray: 4 10;
  opacity: 0.45;
}

/* La brume de guerre : adoucie par l'agrandissement de son image ; rien ne s'y touche (le sol dessous reçoit le toucher). */
.fog {
  pointer-events: none;
  image-rendering: auto;
}

.fog-run {
  fill: rgb(52 60 76 / 0.94);
}

/* Le chemin d'un éclaireur, et l'éclaireur lui-même : clairs, discrets. */
.scout-path {
  fill: none;
  stroke: var(--parchment);
  stroke-width: 6;
  stroke-dasharray: 1 14;
  stroke-linecap: round;
  opacity: 0.85;
  pointer-events: none;
}

.city-power,
.scout {
  pointer-events: none;
}

/* Le chemin d'une de tes armées vers sa garnison. */
.post-path {
  fill: none;
  stroke: var(--heal);
  stroke-width: 5;
  stroke-dasharray: 4 14;
  stroke-linecap: round;
  opacity: 0.8;
}

/* Le chemin d'une de tes armées vers la cité d'un autre joueur, ou le poste d'une autre guilde. */
.war-path {
  fill: none;
  stroke: var(--gilt);
  stroke-width: 5;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 16 12;
  opacity: 0.8;
  pointer-events: none;
}

/* L'armée d'un autre joueur qui marche sur ta cité, et son chemin : en rouge, comme un raid. */
.enemy-path {
  fill: none;
  stroke-linejoin: round;
}

.enemy-army {
  pointer-events: none;
}

.enemy-dot {
  fill: var(--map-aggro-badge);
  stroke: var(--ember);
  stroke-width: 4;
}

.enemy-ring {
  fill: none;
  stroke: var(--ember);
  stroke-width: 4;
  opacity: 0.8;
}

.enemy-ring.enemy-ground {
  fill: var(--map-aggro-badge);
  fill-opacity: 0.45;
}

/* Le chemin d'un raid jusqu'à la cité : une ligne rouge, qu'on voit de loin. */
.raid-path {
  stroke: var(--ember);
  stroke-width: 5;
  stroke-linecap: round;
  stroke-dasharray: 16 12;
  opacity: 0.75;
  pointer-events: none;
}

/* La zone d'aggro : un cercle rouge, plus marqué si le chemin choisi passe tout près. On touche la
   bande elle-même pour la choisir : toucher sa zone, c'est toucher le sol. */
.aggro {
  fill: var(--map-aggro);
  stroke: var(--ember);
  stroke-width: 3;
  stroke-dasharray: 12 9;
  opacity: 0.8;
  pointer-events: none;
}

.aggro.danger {
  stroke-width: 6;
  opacity: 1;
}

.aggro.faint {
  stroke: none;
  opacity: 0.55;
}

.route {
  fill: none;
  stroke: var(--gilt);
  stroke-width: 5;
  stroke-linecap: round;
  stroke-dasharray: 2 14;
  opacity: 0.9;
  pointer-events: none;
}

/* Pendant qu'on tire une armée, le trait est plein. */
/* Aucun chemin n'y mène : le trait reste droit, et rouge. */
.route.planned {
  opacity: 0.6;
}

.plan-step {
  pointer-events: none;
}

/* En or plein, à gauche de la cible : on ne le confond pas avec son niveau. */
.plan-number {
  fill: var(--gilt);
  stroke: var(--stone);
  stroke-width: 2;
}

.plan-digit {
  fill: var(--gilt-deep);
}

.route.blocked {
  stroke: var(--ember);
}

/* La barrière de montagnes : un massif de roche sombre, ourlé d'ombre. */
.massif-edge {
  fill: var(--map-massif);
  stroke: var(--map-shade);
  stroke-width: 14;
  stroke-linejoin: round;
}

.massif {
  fill: var(--map-massif);
}

/* Le sol battu du grand campement, au fond de son cirque. */
.cirque {
  fill: var(--map-dirt);
  opacity: 0.5;
}

.gate-door {
  fill: var(--map-wall);
  stroke: var(--map-halo);
  stroke-width: 3;
}

.encampment-name {
  font-size: 30px;
}

/* Ce que voit la tour de guet : un grand cercle discret. */
.watch-zone {
  fill: var(--map-aggro);
  stroke: var(--ember);
  stroke-width: 3;
  stroke-dasharray: 4 14;
  opacity: 0.35;
  pointer-events: none;
}

/* Une bande lancée à la poursuite d'une armée : un trait rouge cerné de sombre, de la bande à sa
   proie, dont les tirets filent vers l'armée ; et un « ! » sur la bande. */
.chase-halo,
.chase-line {
  stroke-linecap: round;
  pointer-events: none;
}

.chase-halo {
  stroke: var(--map-halo);
  stroke-width: 14;
}

.chase-line {
  stroke: var(--ember);
  stroke-width: 7;
  stroke-dasharray: 20 10;
  animation: chase-flow 0.6s linear infinite;
}

@keyframes chase-flow {
  from {
    stroke-dashoffset: 30;
  }
  to {
    stroke-dashoffset: 0;
  }
}

/* Un piège déclenché : il reste là, désarmé, jusqu'au repeuplement. */
.trap-base {
  fill: var(--stone);
  stroke: var(--ember);
  stroke-width: 3;
  opacity: 0.9;
}

.route.aiming {
  stroke-dasharray: none;
  stroke-width: 6;
}

.goal,
.battle {
  pointer-events: none;
}

.plan-mark {
  fill: none;
  stroke: var(--gilt);
  stroke-width: 4;
}

.plan-dot {
  fill: var(--gilt);
}

.clash {
  stroke: var(--ember);
  stroke-width: 4;
  stroke-dasharray: 8 6;
  pointer-events: none;
}

.round-number {
  font-size: 14px;
}

.clash-mark {
  fill: var(--stone);
  stroke: var(--ember);
  stroke-width: 3;
}
</style>
