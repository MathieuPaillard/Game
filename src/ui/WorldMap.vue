<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { FOG_CELL, NODE_KINDS, PATROL_RADIUS, WATCH_RADIUS, type CampId } from '../game/config'
import { isExplored } from '../game/fog'
import { getInvasionTheme } from '../game/events'
import { ENCAMPMENTS, GEOGRAPHY, MOUNTAINS } from '../game/geography'
import { getPlace } from '../game/holy'
import {
  aggroRadius,
  armyBattle,
  armySize,
  bandBattle,
  bandPosition,
  bandsNearPath,
  canChase,
  distance,
  encircled,
  exploredAt,
  fighterOf,
  fighterPosition,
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
  siegeOf,
  sightRadius,
  targetPosition,
  inGarrison,
  warPosition,
  warWalked,
  watchtowers,
  type Band,
  type Battle,
  type FieldArmy,
  type GameState,
  type Target,
  type WarMarch,
} from '../game/rules'
import { of, playerName, plural } from '../game/words'
import { getStructure, standing } from '../game/territory'
import type { HolyView, MapStructure, Neighbour, PostMarch } from './api'
import HealthBar from './HealthBar.vue'
import MapEmoji from './MapEmoji'
import MapGround from './MapGround.vue'
import MapViewport from './MapViewport.vue'
import { FOG_SIZE, fogImage, fogRuns } from './fog'
import { formatClock, formatDuration, formatShort } from './format'
import {
  campDots,
  REGION_SHAPES,
  WORLD_DECOR,
  WORLD_MAP,
  boundsOf,
  decorIn,
  inArea,
  mountainLight,
  mountainPoints,
  overlaps,
  type Area,
  type Point,
} from './maps'
import { STATUS_ICONS, aim as aimAt, fightFx, monstersIcon, shot, strikerFamily, type Selection } from './world'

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
}>()

/** L'insigne des chefs des grands campements, et de leur tour de guet. */
const CHIEF_BADGES: Partial<Record<string, string>> = { keeper: '🗝️', eliteGuard: '🛡️', warlord: '👑', watchtower: '👁️' }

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
type Lod = 'near' | 'mid' | 'far'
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

// Le décor : chaque élément garde sa clef quand on n'en dessine qu'une partie. Les taches du sol vont par
// carrés, et les sommets des montagnes par rangées : quelques chemins plutôt que des milliers d'éléments.
const PATCH_TILES = WORLD_DECOR.patches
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
    patches: level === 'far' || !shownArea ? [] : PATCH_TILES.filter((tile) => overlaps(shownArea, tile)),
    massifs: MASSIFS.filter((massif) => shownArea !== null && overlaps(shownArea, massif.bounds)),
    peaks: level === 'far' || !shownArea ? [] : PEAK_ROWS.filter((row) => overlaps(shownArea, row)),
    crops: items.filter((item) => item.kind === 'crop'),
    pools: items.filter((item) => item.kind === 'pool'),
    mounds: items.filter((item) => item.kind === 'mound'),
    stones: level === 'near' ? items.filter((item) => item.kind === 'stones') : [],
    // De près, les arbres un à un (ceux de devant cachent ceux de derrière) ; d'assez loin, les bosquets d'une pièce.
    trees: level === 'near' ? items.filter((item) => item.kind === 'tree').sort((a, b) => a.y - b.y) : [],
    groves: level === 'mid' ? items.filter((item) => item.kind === 'grove') : [],
  }
})

/**
 * Les lieux saints que montre la carte : toucher l'un d'eux ouvre sa fiche, où l'on attaque ses gardiens. Celui
 * que tient une guilde porte son blason, et se cerne de sa couleur (verte pour la sienne).
 */
const places = computed(() =>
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

const CITY_TARGET: Target = { type: 'city' }
const viewport = ref<InstanceType<typeof MapViewport> | null>(null)

/** Un raid tout près de la cité (ou qui l'assiège) se dessine à cette distance, pour ne pas la cacher. */
const GATE_DISTANCE = 130

/** Où dessiner une bande : là où elle est ; un raid aux portes, devant la cité, du côté d'où il vient. */
function drawnPosition(band: Band, at: number): Point {
  const position = bandPosition(band, at)
  const home = city.value
  if (!band.raid || distance(position, home) >= GATE_DISTANCE) return position
  const length = distance(band.home, home)
  if (length === 0) return position
  return {
    x: home.x + ((band.home.x - home.x) / length) * GATE_DISTANCE,
    y: home.y + ((band.home.y - home.y) / length) * GATE_DISTANCE,
  }
}

/**
 * Pendant une mêlée, chacun se tient à sa place autour de sa cible (l'une des huit directions), à
 * cette distance : un peu plus loin en hauteur, pour que les noms (dessous) et les barres de vie
 * (dessus) ne se chevauchent pas. Autour de la cité, les raids se tiennent devant ses murs.
 */
function slotOffsets(width: number, height: number): Point[] {
  return [0, 1, 2, 3, 4, 5, 6, 7].map((slot) => ({
    x: Math.round(Math.cos((slot * Math.PI) / 4) * width),
    y: Math.round(Math.sin((slot * Math.PI) / 4) * height),
  }))
}
const SLOT_OFFSETS = slotOffsets(130, 160)
const CITY_SLOT_OFFSETS = slotOffsets(150, 150)

/**
 * Où dessiner chaque combattant d'une mêlée : chacun autour de sa cible, à sa place. Restent où ils
 * sont : la cité, ceux qui attendent une place, et le monstre qui riposte contre une de tes armées
 * (c'est elle qui se tient autour de lui).
 */
function battleLayout(battle: Battle): Map<string, Point> {
  const layout = new Map<string, Point>()
  const place = (ref: string, visiting: Set<string>): Point => {
    const known = layout.get(ref)
    if (known) return known
    const fighter = fighterOf(battle, ref)
    const target = fighter && fighterOf(battle, fighter.target)
    let point = fighterPosition(props.state, ref, props.now)
    const stays =
      !fighter || !target || ref === 'city' || visiting.has(ref) || (target.target === ref && target.ref !== 'city' && 'foe' in fighter)
    if (!stays) {
      visiting.add(ref)
      const center = place(target.ref, visiting)
      const offset = (target.ref === 'city' ? CITY_SLOT_OFFSETS : SLOT_OFFSETS)[fighter.slot]
      point = { x: center.x + offset.x, y: center.y + offset.y }
    }
    layout.set(ref, point)
    return point
  }
  for (const fighter of [...battle.allies, ...battle.foes]) place(fighter.ref, new Set())
  return layout
}

/** La place de chaque combattant de chaque mêlée, par son nom (`army:12`, `band:34`, `camp:wolfDen`, `city`). */
const placed = computed(() => {
  const all = new Map<string, Point>()
  for (const battle of props.state.battles) for (const [ref, point] of battleLayout(battle)) all.set(ref, point)
  return all
})

/**
 * Où dessiner une armée : là où elle est (sur son chemin, si elle marche sur une autre cité ou vers sa garnison), ou à
 * sa place dans sa mêlée.
 */
function armyPosition(army: FieldArmy): Point {
  const fighting = placed.value.get(`army:${army.id}`)
  if (fighting) return fighting
  // Arrivée à sa garnison, elle se tient à côté de son poste, sans le cacher.
  if (army.post && inGarrison(army, props.now))
    return { x: army.post.place.x + GARRISON_OFFSET.x, y: army.post.place.y + GARRISON_OFFSET.y }
  const journey = army.war ?? army.post
  return journey ? warPosition(journey, props.now) : army.position
}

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
function focus(selection: Selection | null) {
  if (!selection) return
  const point =
    selection.kind === 'army'
      ? (() => {
          const army = getArmy(props.state, selection.id)
          return army && armyPosition(army)
        })()
      : selection.kind === 'neighbour'
        ? props.neighbours.find((city) => city.id === selection.id)
        : selection.kind === 'structure'
          ? props.structures.find((structure) => structure.id === selection.id)
          : selection.kind === 'place'
            ? { x: selection.x, y: selection.y }
            : targetPosition(props.state, selection.target, props.now)
  if (point) viewport.value?.centerOn(point)
}
watch(() => props.selection, focus, { flush: 'post' })
// La cité a changé de place (une téléportation) : la carte la suit.
watch(
  () => `${props.state.city.x},${props.state.city.y}`,
  () => viewport.value?.centerOn(props.state.city),
  { flush: 'post' },
)
onMounted(() => focus(props.selection))

const selectedArmy = computed(() => (props.selection?.kind === 'army' ? getArmy(props.state, props.selection.id) : undefined))
const isSelectedTarget = (target: Target) => props.selection?.kind === 'target' && sameTarget(props.selection.target, target)
/** La cible que vise l'armée choisie : elle ressort sur la carte. */
function isOrdered(target: Target): boolean {
  const order = selectedArmy.value?.order
  return order !== null && order !== undefined && sameTarget(order, target)
}

// --- Tirer une armée du doigt (ou à la souris) jusqu'à sa destination ---

/** L'armée qu'on est en train de tirer, et l'endroit de la carte sous le doigt. */
const aim = ref<{ id: number; to: Point } | null>(null)
let drag: { id: number; x: number; y: number; moved: boolean } | null = null
// Juste après avoir relâché une armée, le « clic » qui suit ne compte pas comme un toucher.
let justDragged = false

function onArmyPointerDown(id: number, e: PointerEvent) {
  if (e.pointerType === 'mouse' && e.button !== 0) return
  // La carte ne doit pas glisser : c'est l'armée qu'on tire.
  e.stopPropagation()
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
  const under = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-target]')
  const target = under ? (JSON.parse(under.getAttribute('data-target') ?? 'null') as Target | null) : null
  emit('command', current.id, target ?? { type: 'point', x: Math.round(to.x), y: Math.round(to.y) })
}

onBeforeUnmount(stopDrag)

function onTap(point: Point) {
  if (!justDragged) emit('tap', point)
}

function select(selection: Selection) {
  if (!justDragged) emit('select', selection)
}

// --- Le chemin dessiné : celui de l'armée tirée, de l'armée choisie, ou vers la cible choisie ---

const route = computed<{ from: Point; to: Point; target: Target | null } | null>(() => {
  if (aim.value) {
    const army = getArmy(props.state, aim.value.id)
    return army ? { from: army.position, to: aim.value.to, target: null } : null
  }
  const selection = props.selection
  if (!selection || selection.kind === 'neighbour' || selection.kind === 'structure' || selection.kind === 'place') return null
  if (selection.kind === 'army') {
    const army = selectedArmy.value
    // Une armée en marche sur une autre cité suit le chemin choisi à son départ (warPaths).
    if (!army?.order || army.status !== 'marching' || army.war) return null
    const to = targetPosition(props.state, army.order, props.now)
    return to ? { from: army.position, to, target: army.order } : null
  }
  const to = targetPosition(props.state, selection.target, props.now)
  return to ? { from: city.value, to, target: selection.target } : null
})

// Le chemin suivi, montagnes contournées ; tout droit en rouge quand aucun chemin n'y mène.
const routeLine = computed(() => {
  const path = route.value
  if (!path) return null
  const points = routeBetween(props.state, path.from, path.to)
  return { points: (points ?? [path.from, path.to]).map((p) => `${p.x},${p.y}`).join(' '), blocked: points === null }
})

// Le but d'une marche vers un simple endroit de la carte : un repère doré.
const goal = computed(() => {
  if (aim.value) return aim.value.to
  const target = route.value?.target
  return target?.type === 'point' ? { x: target.x, y: target.y } : null
})

// Les bandes qui patrouillent près de ce chemin : l'armée risque d'y être attaquée.
const dangers = computed(() => {
  const path = route.value
  if (!path) return new Set<number>()
  return new Set(bandsNearPath(props.state, path.from, path.to, path.target ?? undefined).map((band) => band.id))
})

const camps = computed(() =>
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
        icon: monstersIcon(kind.defenders),
        selected: isSelectedTarget(target) || isOrdered(target),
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
const structureSpots = computed(() =>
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
const neighbourCities = computed(() =>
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

const nodes = computed(() =>
  props.state.nodes
    .filter((node) => lod.value !== 'far' && shown(node.position.x, node.position.y) && explored(node.position))
    .map((node) => {
      const target: Target = { type: 'node', node: node.id }
      return {
        key: `node-${node.id}`,
        target,
        ...node.position,
        name: NODE_KINDS[node.resource].name,
        icon: NODE_KINDS[node.resource].icon,
        level: node.level,
        remaining: formatShort(node.remaining),
        busy: nodeGatherer(props.state, node.id)?.status === 'gathering',
        selected: isSelectedTarget(target) || isOrdered(target),
      }
    }),
)

const bands = computed(() => {
  const siege = siegeOf(props.state)
  return props.state.bands.flatMap((band) => {
    const position = placed.value.get(`band:${band.id}`) ?? drawnPosition(band, props.now)
    // Une bande en patrouille prend en chasse l'armée qu'elle voit : son cercle, c'est sa vue. Les
    // chefs et les raids attaquent ce qui entre dans leur zone d'aggro.
    const radius = canChase(band) ? sightRadius(band.level) : aggroRadius(band.level)
    const hasLoop = !band.raid && !band.still
    // Hors de la carte, ni elle, ni son cercle, ni sa ronde : on ne la dessine pas. Un raid se dessine
    // toujours, avec son chemin jusqu'à la cité ; de très loin, seulement les bandes qui poursuivent une
    // armée ou se battent.
    const fighting = bandBattle(props.state, band.id)
    // Sous la brume, seulement celles qui s'en prennent à tes armées.
    const busy = band.chase !== null || fighting !== undefined
    const seen =
      band.raid ||
      ((lod.value !== 'far' || busy) &&
        (busy || explored(position)) &&
        (shown(position.x, position.y, Math.max(SPOT_REACH, radius)) || (hasLoop && shown(band.home.x, band.home.y, PATROL_RADIUS))))
    if (!seen) return []
    const target: Target = { type: 'band', band: band.id }
    const battle = fighting?.battle
    const besieging = siege !== undefined && battle?.id === siege.id
    const name = getBandKind(band.kind).name
    // Le niveau que voit le joueur : son palier compris (une bande du palier II commence au niveau 5).
    const level = foeLevel(band.kind, band.level)
    const arrival = raidArrival(band)
    const left = arrival === null ? null : Math.max(0, arrival - props.now)
    // Un raid : son état en quelques mots, sous son nom.
    const raidState =
      siege && besieging ? `Siège · manche ${siege.round + 1}` : left === null ? 'au combat' : `arrive dans ${formatClock(left)}`
    // Une bande qui a quitté sa ronde : elle poursuit une de tes armées, ou elle y retourne.
    const hunting = !battle && band.chase !== null && band.chase.army !== null
    const returning = !battle && band.chase !== null && band.chase.army === null
    const doing = battle ? 'au combat' : hunting ? 'poursuit ton armée' : returning ? 'regagne sa ronde' : 'en patrouille'
    const chief = band.kind === 'watchtower' ? 'tour de guet du grand campement' : 'chef du grand campement'
    // Un envahisseur porte l'insigne de son invasion ; un raid du grand assaut est nommé.
    const invasion = band.invasion ? getInvasionTheme(band.invasion.theme) : null
    const raidName = band.assault ? `Grand assaut : ${name}` : `Raid : ${name}`
    return [
      {
        key: `band-${band.id}`,
        target,
        ...position,
        raid: band.raid,
        // Un chef du grand campement garde sa place : pas de ronde, mais un insigne.
        still: band.still,
        chief: band.still ? (CHIEF_BADGES[band.kind] ?? null) : null,
        invader: invasion?.icon ?? null,
        loop: hasLoop
          ? patrolLoop(band.home)
              .map((p) => `${p.x},${p.y}`)
              .join(' ')
          : '',
        radius,
        name: band.raid ? raidName : name,
        sublabel: band.raid ? raidState : hunting ? 'Te poursuit !' : returning ? 'Regagne sa ronde' : null,
        label: band.raid
          ? `${raidName}, niveau ${level}, ${besieging ? 'assiège la cité' : left === null ? 'au combat' : `arrive à la cité dans ${formatDuration(left)}`}`
          : band.still
            ? `${name}, ${chief}, niveau ${level}${battle ? ', au combat' : ''}`
            : `${name}, ${invasion ? `envahisseurs (${invasion.name})` : 'bande'} de niveau ${level}, ${doing}`,
        level,
        icon: monstersIcon(band.monsters),
        danger: dangers.value.has(band.id),
        selected: isSelectedTarget(target) || isOrdered(target),
        fight: fighting ? fightFx(fighting.battle, fighting.foe) : null,
        hunting,
        // Au grand campement, les cercles se chevauchent tous : on n'en trace le bord que pour la bande
        // choisie, ou celles qui guettent le chemin.
        faint: band.encampment !== null,
        // Elle avance : sur sa ronde, vers la cité, ou à la poursuite d'une armée (en courant).
        walking: (band.since !== null && band.since <= props.now) || hunting || returning,
        hurry: band.raid || hunting,
      },
    ]
  })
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
const patrols = computed(() => bands.value.filter((band) => !band.raid && !band.still))
const raids = computed(() => bands.value.filter((band) => band.raid))

const armies = computed(() =>
  props.state.armies.map((army) => {
    const fighting = armyBattle(props.state, army.id)
    return {
      key: army.id,
      ...armyPosition(army),
      // En marche sur la cité d'un autre joueur (ou un poste) : les épées croisées ; en garnison, le bouclier.
      icon: army.war ? '⚔️' : army.post ? '🛡️' : STATUS_ICONS[army.status],
      hero: army.hero === null ? null : getHeroDef(army.hero),
      size: armySize(army.troops),
      selected: props.selection?.kind === 'army' && props.selection.id === army.id,
      dragged: aim.value?.id === army.id,
      status: army.status,
      fight: fighting ? fightFx(fighting.battle, fighting.ally) : null,
      // Attaquée d'au moins trois côtés : son attaque baisse.
      surrounded: fighting ? encircled(fighting.battle, fighting.ally.ref) : false,
      dragon: army.dragon,
      hasKey: army.keys.length > 0,
    }
  }),
)

/** Tes éclaireurs dehors : où ils sont, et à l'aller, le chemin qui leur reste. */
const scouts = computed(() =>
  props.state.scouts.map((scout) => {
    const going = props.now < scout.arriveAt
    return {
      key: scout.id,
      ...scoutPosition(scout, props.now),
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
// Le reste du chemin de tes armées qui rejoignent leur garnison.
const postPaths = computed(() =>
  props.state.armies.flatMap((army) =>
    army.post && army.post.arriveAt > props.now && army.post.leaveAt === null ? [{ key: army.id, points: marchLeft(army.post) }] : [],
  ),
)

/** Un poste de sa guilde, d'après son nom sur le serveur (`structure:12`, `place:altar`) : « une de tes tours »… */
function guildPostText(key: string): string {
  if (key.startsWith('place:')) return getPlace(key.slice(6))?.name ?? 'un lieu saint de ta guilde'
  const structure = props.structures.find((entry) => `structure:${entry.id}` === key)
  return structure?.kind === 'fort' ? 'le fort de ta guilde' : 'une tour de ta guilde'
}

const enemies = computed(() => [
  ...props.state.incoming.map((attack) => {
    const left = Math.max(0, attack.arriveAt - props.now)
    const name = playerName(attack.attacker)
    return {
      key: `city-${attack.id}`,
      ...warPosition(attack, props.now),
      points: left > 0 ? marchLeft(attack) : '',
      name,
      sublabel: left > 0 ? `arrive dans ${formatClock(left)}` : 'à tes portes',
      label:
        left > 0
          ? `L’armée ${of(name)} marche sur ta cité : elle arrive dans ${formatDuration(left)}`
          : `L’armée ${of(name)} est à tes portes`,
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
        points: marchLeft(march),
        name,
        sublabel: `arrive dans ${formatClock(left)}`,
        label: `L’armée ${of(name)} marche sur ${post} : elle arrive dans ${formatDuration(left)}`,
      }
    }),
])

// Pendant un siège, les défenseurs de la cité : leur vie, et les coups qu'ils reçoivent.
const cityFight = computed(() => {
  const siege = siegeOf(props.state)
  const city = siege?.allies.find((ally) => ally.army === null)
  return siege && city ? fightFx(siege, city) : null
})

/**
 * Les coups de chaque mêlée : une ligne entre chaque combattant et sa cible (une seule pour deux
 * combattants qui se font face), où volent les étincelles. Les coups y volent dans les deux sens :
 * la cible riposte contre chacun de ceux qui la frappent.
 */
const clashes = computed(() =>
  props.state.battles.flatMap((battle) =>
    [...battle.allies, ...battle.foes].flatMap((fighter) => {
      const target = fighterOf(battle, fighter.target)
      if (!target) return []
      // Deux combattants qui se font face : une seule ligne, tracée depuis le tien.
      if (target.target === fighter.ref && 'foe' in fighter) return []
      const from = placed.value.get(fighter.ref)
      const to = placed.value.get(target.ref)
      if (!from || !to) return []
      return [
        {
          key: `${battle.id}-${fighter.ref}`,
          from,
          to,
          round: battle.round,
          // L'allure des coups de chacun : celle de la famille qui domine chez lui.
          side: ('rounds' in fighter ? 'ally' : 'foe') as 'ally' | 'foe',
          family: strikerFamily(fighter),
          back: strikerFamily(target),
        },
      ]
    }),
  ),
)

/**
 * Les coups qui volent à chaque manche, de chaque combattant vers sa cible, et de la cible qui riposte :
 * des flèches pour les archers, des traînées pour une charge de cavaliers, un éclair pour les mages,
 * des étincelles pour les guerriers ; dorés pour les tiens, rouges pour les monstres.
 */
const shots = computed(() =>
  clashes.value
    .filter((clash) => clash.round > 0)
    .flatMap((clash) => {
      const first = {
        key: `${clash.key}-aller`,
        round: clash.round,
        from: clash.from,
        to: clash.to,
        side: clash.side,
        family: clash.family,
      }
      const side = clash.side === 'ally' ? ('foe' as const) : ('ally' as const)
      return [first, { key: `${clash.key}-retour`, round: clash.round, from: clash.to, to: clash.from, side, family: clash.back }]
    })
    .map((one) => ({ ...one, angle: aimAt(one.from, one.to) })),
)

// Les épées croisées de chaque mêlée, avec le numéro de la manche : entre ta première troupe et sa
// cible (pendant un siège, le raid dit déjà où en est le siège).
const battles = computed(() =>
  props.state.battles.flatMap((battle) => {
    const first = battle.allies[0]
    const target = first && fighterOf(battle, first.target)
    const from = first && placed.value.get(first.ref)
    const to = target && placed.value.get(target.ref)
    if (!first || first.army === null || !from || !to) return []
    return [{ key: battle.id, x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, round: battle.round }]
  }),
)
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
        <!-- Les sillons des champs -->
        <pattern id="world-crop" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(-12)">
          <rect width="18" height="18" class="crop-ground" />
          <line x1="0" y1="9" x2="18" y2="9" class="crop-line" />
        </pattern>
        <!-- Les régions des Marches vont au-delà du bord : la carte les coupe -->
        <clipPath id="world-map-clip">
          <rect :width="WORLD_MAP.width" :height="WORLD_MAP.height" />
        </clipPath>
      </defs>
      <!-- Le décor (seulement ce que montre la carte), et le sol de chaque région, de la couleur de son terrain -->
      <MapGround id="world" :width="WORLD_MAP.width" :height="WORLD_MAP.height" :patches="decor.patches">
        <template #terrain>
          <g clip-path="url(#world-map-clip)">
            <polygon
              v-for="region in REGION_SHAPES"
              :key="`region-${region.key}`"
              :points="region.points"
              class="region"
              :class="region.terrain"
            />
          </g>
        </template>
      </MapGround>
      <ellipse :cx="city.x" :cy="city.y" rx="260" ry="190" class="meadow" />
      <!-- Les champs des plaines, les mares des marais, les buttes des collines, les pierres levées des terres anciennes -->
      <rect
        v-for="crop in decor.crops"
        :key="`crop-${crop.key}`"
        :x="crop.x - crop.w / 2"
        :y="crop.y - crop.h / 2"
        :width="crop.w"
        :height="crop.h"
        rx="6"
        fill="url(#world-crop)"
        class="crop"
      />
      <g v-for="pool in decor.pools" :key="`pool-${pool.key}`" aria-hidden="true">
        <ellipse :cx="pool.x" :cy="pool.y" :rx="pool.w" :ry="pool.h" class="pool" />
        <ellipse :cx="pool.x - pool.w * 0.2" :cy="pool.y - pool.h * 0.25" :rx="pool.w * 0.45" :ry="pool.h * 0.3" class="pool-shine" />
        <path
          v-if="lod === 'near'"
          :d="`M ${pool.x + pool.w * 0.7} ${pool.y + 4} l -4 -22 M ${pool.x + pool.w * 0.78} ${pool.y + 2} l 2 -26 M ${pool.x + pool.w * 0.86} ${pool.y - 2} l 6 -20 M ${pool.x - pool.w * 0.8} ${pool.y + 2} l -3 -18 M ${pool.x - pool.w * 0.72} ${pool.y + 4} l 3 -22`"
          class="reeds"
        />
      </g>
      <g v-for="mound in decor.mounds" :key="`mound-${mound.key}`" aria-hidden="true">
        <polygon :points="mountainPoints(mound)" class="mound" />
        <polygon :points="mountainLight(mound)" class="mound-light" />
      </g>
      <g v-for="stones in decor.stones" :key="`stones-${stones.key}`" :transform="`translate(${stones.x} ${stones.y})`" aria-hidden="true">
        <ellipse :rx="stones.w * 0.6" :ry="stones.h * 0.22" cy="2" class="shade" />
        <rect :x="-stones.w / 2" :y="-stones.h" width="12" :height="stones.h" rx="5" class="standing-stone" />
        <rect x="-6" :y="-stones.h * 1.25" width="13" :height="stones.h * 1.25" rx="5" class="standing-stone" />
        <rect :x="stones.w / 2 - 12" :y="-stones.h * 0.8" width="12" :height="stones.h * 0.8" rx="5" class="standing-stone" />
      </g>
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
        <!-- Les sommets, rangée par rangée (de la plus haute à la plus basse) : la roche, le versant éclairé, la neige -->
        <g v-for="row in decor.peaks" :key="`peaks-${row.key}`" aria-hidden="true">
          <path :d="row.rock" class="rock" />
          <path :d="row.light" class="rock-light" />
          <path :d="row.snow" class="snow" />
        </g>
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
      <g
        v-for="place in places"
        :key="`place-${place.id}`"
        :transform="`translate(${place.position.x} ${place.position.y})`"
        class="spot place"
        :class="{ selected: place.selected }"
        role="button"
        tabindex="0"
        :aria-label="`${place.name} : un lieu saint${place.holder ? `, tenu par ${place.holder.name}` : ', tenu par ses gardiens'}${place.garrison ? `, gardé par ${plural(place.garrison, 'armée')}` : ''}`"
        :aria-pressed="place.selected"
        :data-target="JSON.stringify(place.target)"
        @click.stop="select({ kind: 'target', target: place.target })"
        @keydown.enter.prevent="select({ kind: 'target', target: place.target })"
        @keydown.space.prevent="select({ kind: 'target', target: place.target })"
      >
        <g class="far-scale steady">
          <ellipse class="place-base" rx="70" ry="26" cy="30" />
          <ellipse v-if="place.colour" class="place-holder" rx="78" ry="30" cy="30" :style="{ stroke: place.colour }" />
          <ellipse class="spot-ring" rx="88" ry="36" cy="30" />
          <MapEmoji class="emoji" :icon="place.icon" :size="place.kind === 'shrine' ? 64 : 84" />
          <MapEmoji v-if="place.holder" class="emoji" :icon="place.holder.emblem" :size="32" :x="54" :y="-34" />
          <MapEmoji v-if="place.flames !== null" :key="`place-burned-${place.flames}`" class="emoji flame-burst" icon="🔥" :size="56" />
          <!-- Sa garnison : le nombre de ses armées -->
          <g v-if="place.garrison > 0" transform="translate(-56 -34)">
            <circle r="17" class="badge garrison-badge" />
            <text class="badge-text">{{ place.garrison }}</text>
          </g>
          <template v-if="lod === 'near'">
            <text class="map-label" y="74">{{ place.name }}</text>
            <text v-if="place.holder" class="map-sublabel place-holder-name" :class="{ allied: place.ours }" y="98">
              [{{ place.holder.tag }}] {{ place.holder.name }}
            </text>
          </template>
        </g>
      </g>

      <!-- Les arbres, de près ; les bosquets d'une pièce, d'assez loin -->
      <g v-for="tree in decor.trees" :key="`tree-${tree.key}`" aria-hidden="true">
        <ellipse :cx="tree.x + 5" :cy="tree.y + 20 * tree.w" :rx="16 * tree.w" :ry="6 * tree.w" class="shade" />
        <MapEmoji class="emoji" :icon="tree.icon" :size="44 * tree.w" :x="tree.x" :y="tree.y" />
      </g>
      <g v-for="grove in decor.groves" :key="`grove-${grove.key}`" aria-hidden="true">
        <ellipse :cx="grove.x" :cy="grove.y + 6" :rx="grove.w + 26" :ry="(grove.w + 26) * 0.62" class="grove" />
        <ellipse :cx="grove.x - 8" :cy="grove.y" :rx="(grove.w + 26) * 0.7" :ry="(grove.w + 26) * 0.42" class="grove-light" />
      </g>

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
      <line v-for="raid in raids" :key="`path-${raid.key}`" :x1="raid.x" :y1="raid.y" :x2="city.x" :y2="city.y" class="raid-path" />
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
      <polyline v-if="routeLine" :points="routeLine.points" class="route" :class="{ aiming: aim, blocked: routeLine.blocked }" />
      <g v-if="goal" :transform="`translate(${goal.x} ${goal.y})`" class="goal" aria-hidden="true">
        <circle r="14" class="plan-mark" />
        <circle r="4" class="plan-dot" />
      </g>

      <!-- La cité : la toucher y fait entrer, ou y fait rentrer l'armée choisie -->
      <g
        class="spot city"
        :class="{ selected: isOrdered(CITY_TARGET) }"
        :transform="`translate(${city.x} ${city.y})`"
        role="button"
        tabindex="0"
        :aria-label="selectedArmy ? `${cityName} : y faire rentrer ton armée` : `${cityName} : entrer dans la cité`"
        :data-target="JSON.stringify(CITY_TARGET)"
        @click.stop="select({ kind: 'target', target: CITY_TARGET })"
        @keydown.enter.prevent="select({ kind: 'target', target: CITY_TARGET })"
        @keydown.space.prevent="select({ kind: 'target', target: CITY_TARGET })"
      >
        <g class="far-scale steady">
          <ellipse class="spot-base" rx="84" ry="32" cy="46" />
          <ellipse class="spot-ring" rx="96" ry="40" cy="46" />
          <g :key="`city-${cityFight?.round ?? 0}`" :class="{ hit: (cityFight?.round ?? 0) > 0 }">
            <MapEmoji class="emoji" icon="🏰" :size="104" />
          </g>
          <text class="map-label" y="100">{{ cityName }}</text>
          <template v-if="cityFight">
            <HealthBar :ratio="cityFight.ratio" :y="-78" :width="96" />
            <text v-if="cityFight.taken > 0" :key="`city-taken-${cityFight.round}`" class="float-damage ally" y="-96">
              −{{ formatShort(cityFight.taken) }}
            </text>
            <text v-if="cityFight.healed > 0" :key="`city-healed-${cityFight.round}`" class="float-damage heal" y="-120">
              +{{ formatShort(cityFight.healed) }}
            </text>
            <MapEmoji
              v-if="cityFight.spells"
              :key="`city-spells-${cityFight.round}`"
              class="emoji spell-burst"
              icon="✨"
              :size="32"
              :x="-70"
              :y="-40"
            />
          </template>
        </g>
      </g>

      <!-- Les cités des autres joueurs : on les touche pour voir qui y vit (sans pouvoir encore les attaquer) -->
      <g
        v-for="other in neighbourCities"
        :key="`neighbour-${other.key}`"
        class="spot neighbour"
        :class="{ selected: other.selected, allied: other.allied }"
        :transform="`translate(${other.x} ${other.y})`"
        role="button"
        tabindex="0"
        :aria-label="`Cité de ${other.name}${other.guild ? `, guilde ${other.guild.name}` : ''}, Château niveau ${other.castle}`"
        :aria-pressed="other.selected"
        @click.stop="select({ kind: 'neighbour', id: other.key })"
        @keydown.enter.prevent="select({ kind: 'neighbour', id: other.key })"
        @keydown.space.prevent="select({ kind: 'neighbour', id: other.key })"
      >
        <ellipse class="spot-base neighbour-base" rx="60" ry="23" cy="34" />
        <ellipse class="spot-ring" rx="72" ry="30" cy="34" />
        <MapEmoji class="emoji" icon="🏰" :size="76" />
        <g transform="translate(40 -30)">
          <circle r="15" class="badge neighbour-badge" />
          <text class="badge-text">{{ other.castle }}</text>
        </g>
        <MapEmoji v-if="other.guild" class="emoji" :icon="other.guild.emblem" :size="26" :x="-40" :y="-30" />
        <text v-if="lod === 'near'" class="map-label neighbour-name" y="74">
          <tspan v-if="other.guild" class="neighbour-tag">[{{ other.guild.tag }}] </tspan>{{ other.name }}
        </text>
      </g>

      <!-- L'endroit choisi, pour y bâtir ou s'y installer -->
      <g v-if="placeMark" :transform="`translate(${placeMark.x} ${placeMark.y})`" class="goal" aria-hidden="true">
        <circle r="14" class="plan-mark" />
        <circle r="4" class="plan-dot" />
      </g>

      <!-- Les gisements -->
      <g
        v-for="node in nodes"
        :key="node.key"
        class="spot node"
        :class="{ selected: node.selected }"
        :transform="`translate(${node.x} ${node.y})`"
        role="button"
        tabindex="0"
        :aria-label="`${node.name}, niveau ${node.level}, ${node.remaining} à récolter`"
        :aria-pressed="node.selected"
        :data-target="JSON.stringify(node.target)"
        @click.stop="select({ kind: 'target', target: node.target })"
        @keydown.enter.prevent="select({ kind: 'target', target: node.target })"
        @keydown.space.prevent="select({ kind: 'target', target: node.target })"
      >
        <ellipse class="spot-base node-base" rx="38" ry="15" cy="22" />
        <ellipse class="spot-ring" rx="48" ry="21" cy="22" />
        <MapEmoji class="emoji" :icon="node.icon" :size="44" />
        <g transform="translate(28 -24)">
          <circle r="14" class="badge" />
          <text class="badge-text">{{ node.level }}</text>
        </g>
        <MapEmoji v-if="node.busy" class="emoji" icon="⛏️" :size="24" :x="-30" :y="-24" />
        <!-- D'assez loin, plus de noms sous les camps, les gisements et les bandes : on ne les lirait plus -->
        <template v-if="lod !== 'mid'">
          <text class="map-label" y="52">{{ node.name }}</text>
          <text class="map-sublabel" y="74">{{ node.remaining }}</text>
        </template>
      </g>

      <!-- Les camps -->
      <g
        v-for="camp in camps"
        :key="camp.key"
        class="spot camp"
        :class="{ selected: camp.selected }"
        :transform="`translate(${camp.x} ${camp.y})`"
        role="button"
        tabindex="0"
        :aria-label="`${camp.name}, camp de niveau ${camp.level}`"
        :aria-pressed="camp.selected"
        :data-target="JSON.stringify(camp.target)"
        @click.stop="select({ kind: 'target', target: camp.target })"
        @keydown.enter.prevent="select({ kind: 'target', target: camp.target })"
        @keydown.space.prevent="select({ kind: 'target', target: camp.target })"
      >
        <ellipse class="spot-base camp-base" rx="66" ry="26" cy="32" />
        <ellipse class="spot-ring" rx="78" ry="33" cy="32" />
        <!-- Son feu de camp vacille de près ; d'assez loin, il reste immobile (on ne verrait pas la flamme bouger,
           et animer des dizaines de feux occuperait le téléphone sans cesse) -->
        <MapEmoji class="emoji" :class="{ campfire: lod === 'near' }" icon="🔥" :size="26" :x="-58" :y="22" aria-hidden="true" />
        <MapEmoji class="emoji camp-icon" :icon="camp.icon" :size="70" />
        <MapEmoji v-if="camp.flames !== null" :key="`camp-burned-${camp.flames}`" class="emoji flame-burst" icon="🔥" :size="56" />
        <template v-if="lod !== 'mid'">
          <text class="map-label" y="74">{{ camp.name }}</text>
          <text class="map-sublabel" y="98">Niveau {{ camp.level }}</text>
        </template>
      </g>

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
      <g
        v-for="spot in structureSpots"
        :key="`structure-${spot.key}`"
        class="spot structure"
        :class="{ selected: spot.selected, allied: spot.allied, building: spot.building }"
        :transform="`translate(${spot.x} ${spot.y})`"
        role="button"
        tabindex="0"
        :aria-label="`${spot.name}, de la guilde ${spot.guildName}${spot.building ? ', en chantier' : ''}${spot.garrison ? `, gardé par ${plural(spot.garrison, 'armée')}` : ''}`"
        :aria-pressed="spot.selected"
        @click.stop="select({ kind: 'structure', id: spot.key })"
        @keydown.enter.prevent="select({ kind: 'structure', id: spot.key })"
        @keydown.space.prevent="select({ kind: 'structure', id: spot.key })"
      >
        <ellipse class="spot-base structure-base" :rx="spot.fort ? 56 : 40" :ry="spot.fort ? 21 : 15" :cy="spot.fort ? 30 : 22" />
        <ellipse class="spot-ring" :rx="spot.fort ? 68 : 50" :ry="spot.fort ? 28 : 21" :cy="spot.fort ? 30 : 22" />
        <MapEmoji class="emoji structure-icon" :icon="spot.icon" :size="spot.fort ? 72 : 54" />
        <MapEmoji class="emoji" :icon="spot.emblem" :size="24" :x="spot.fort ? 38 : 28" :y="spot.fort ? -30 : -24" />
        <MapEmoji v-if="spot.building" class="emoji" icon="🔨" :size="24" :x="spot.fort ? -38 : -28" :y="spot.fort ? -30 : -24" />
        <!-- Sa garnison : le nombre de ses armées -->
        <g v-else-if="spot.garrison > 0" :transform="`translate(${spot.fort ? -40 : -30} ${spot.fort ? -30 : -24})`">
          <circle r="17" class="badge garrison-badge" />
          <text class="badge-text">{{ spot.garrison }}</text>
        </g>
        <template v-if="lod === 'near'">
          <text class="map-label structure-name" :y="spot.fort ? 66 : 52">
            <tspan class="structure-tag">[{{ spot.tag }}] </tspan>{{ spot.fort ? 'Fort' : 'Tour' }}
          </text>
          <text v-if="spot.building" class="map-sublabel" :y="spot.fort ? 88 : 74">🔨 {{ formatClock(spot.left) }}</text>
        </template>
      </g>

      <!-- Les bandes, en patrouille, et les raids -->
      <g
        v-for="band in bands"
        :key="band.key"
        class="mover spot band"
        :class="{ selected: band.selected, raid: band.raid }"
        :style="{ transform: `translate(${band.x}px, ${band.y}px)` }"
        role="button"
        tabindex="0"
        :aria-label="band.label"
        :aria-pressed="band.selected"
        :data-target="JSON.stringify(band.target)"
        @click.stop="select({ kind: 'target', target: band.target })"
        @keydown.enter.prevent="select({ kind: 'target', target: band.target })"
        @keydown.space.prevent="select({ kind: 'target', target: band.target })"
      >
        <!-- De loin, un raid (et tout ce qu'on voit encore de très loin) garde sa taille à l'écran -->
        <g :class="{ 'far-scale steady': band.raid || lod === 'far' }">
          <ellipse class="spot-base band-base" rx="34" ry="13" cy="20" />
          <ellipse class="spot-ring" rx="44" ry="19" cy="20" />
          <g class="walker" :class="{ walking: band.walking, hurry: band.hurry }">
            <g :key="`band-hit-${band.fight?.round ?? 0}`" :class="{ hit: (band.fight?.round ?? 0) > 0 }">
              <MapEmoji class="emoji" :icon="band.icon" :size="44" />
            </g>
          </g>
          <g transform="translate(26 -22)">
            <circle r="14" class="badge level" />
            <text class="badge-text">{{ band.level }}</text>
          </g>
          <g v-if="band.chief" transform="translate(-28 -22)">
            <circle r="15" class="badge key-badge" />
            <MapEmoji class="emoji" :icon="band.chief" :size="18" />
          </g>
          <!-- Un envahisseur : l'insigne de son invasion -->
          <g v-if="band.invader" transform="translate(28 20)">
            <circle r="15" class="badge invader-badge" />
            <MapEmoji class="emoji" :icon="band.invader" :size="18" />
          </g>
          <!-- Elle a repéré une de tes armées -->
          <g v-if="band.hunting" transform="translate(-28 -22)" class="alert-badge">
            <circle r="14" class="badge hunt-badge" />
            <text class="badge-text">!</text>
          </g>
          <template v-if="lod !== 'mid'">
            <text class="map-label" y="50">{{ band.name }}</text>
            <text v-if="band.sublabel" class="map-sublabel raid-state" y="72">{{ band.sublabel }}</text>
          </template>
          <template v-if="band.fight">
            <HealthBar :ratio="band.fight.ratio" :y="-54" foe />
            <text
              v-if="band.fight.taken > 0"
              :key="`band-dealt-${band.fight.round}`"
              class="float-damage foe"
              :class="{ crit: band.fight.crits > 0 }"
              y="-70"
            >
              {{ band.fight.crits > 0 ? '💥 ' : '' }}−{{ formatShort(band.fight.taken) }}
            </text>
            <text v-if="band.fight.dodged > 0" :key="`band-dodged-${band.fight.round}`" class="float-tag dodge" x="46" y="-40">
              💨 ×{{ band.fight.dodged }}
            </text>
            <text v-if="band.fight.regen > 0" :key="`band-regen-${band.fight.round}`" class="float-damage regen" y="-94">
              ♻️ +{{ formatShort(band.fight.regen) }}
            </text>
            <!-- Étourdie par la compétence d'un héros : elle ne frappe pas de la manche -->
            <g v-if="band.fight.stunned" :key="`band-stun-${band.fight.round}`" class="stun" transform="translate(0 -34)">
              <MapEmoji class="emoji" icon="💫" :size="24" />
            </g>
            <!-- Le cône de flammes du dragon l'a touchée ; un dragon de Givre l'affaiblit pour la manche suivante -->
            <MapEmoji v-if="band.fight.burned" :key="`band-burned-${band.fight.round}`" class="emoji flame-burst" icon="🔥" :size="46" />
            <MapEmoji v-if="band.fight.chilled" class="emoji" icon="❄️" :size="20" :x="30" :y="-34" />
          </template>
        </g>
      </g>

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
          <circle r="34" class="spot-ring enemy-ring" />
          <g class="walker walking">
            <circle r="26" class="enemy-dot" />
            <MapEmoji class="emoji" icon="⚔️" :size="28" />
          </g>
          <text class="map-label" y="-46">{{ enemy.name }}</text>
          <text class="map-sublabel" y="60">{{ enemy.sublabel }}</text>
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
          <g class="walker walking">
            <circle r="22" class="scout-dot" />
            <MapEmoji class="emoji" icon="🧭" :size="28" />
          </g>
        </g>
      </g>

      <!-- Tes armées : on les touche pour les choisir, ou on les tire jusqu'à leur destination -->
      <g
        v-for="army in armies"
        :key="army.key"
        class="mover spot army"
        :class="{ selected: army.selected, dragged: army.dragged, surrounded: army.surrounded }"
        :style="{ transform: `translate(${army.x}px, ${army.y}px)` }"
        role="button"
        tabindex="0"
        :aria-label="`Ton armée de ${army.size} troupes${army.hero ? `, menée par ${army.hero.name}` : ''}${army.dragon ? ', avec le dragon' : ''}${army.surrounded ? ', encerclée' : ''}`"
        :aria-pressed="army.selected"
        :data-army="army.key"
        @pointerdown="onArmyPointerDown(army.key, $event)"
        @click.stop="select({ kind: 'army', id: army.key })"
        @keydown.enter.prevent="select({ kind: 'army', id: army.key })"
        @keydown.space.prevent="select({ kind: 'army', id: army.key })"
      >
        <g class="far-scale steady">
          <circle r="34" class="spot-ring army-ring" />
          <g class="walker" :class="{ walking: army.status === 'marching' }">
            <g :key="`army-hit-${army.fight?.round ?? 0}`" :class="{ hit: (army.fight?.round ?? 0) > 0 }">
              <circle r="26" class="army-dot" />
              <MapEmoji class="emoji" :class="{ swing: army.status === 'gathering' }" :icon="army.icon" :size="28" />
            </g>
          </g>
          <g v-if="army.hero" transform="translate(28 -24)">
            <circle r="17" class="badge" />
            <MapEmoji class="emoji" :icon="army.hero.icon" :size="20" />
          </g>
          <g v-if="army.dragon" transform="translate(-28 -24)">
            <circle r="17" class="badge dragon-badge" />
            <MapEmoji class="emoji" icon="🐉" :size="20" />
          </g>
          <g v-if="army.hasKey" transform="translate(30 20)">
            <circle r="15" class="badge key-badge" />
            <MapEmoji class="emoji" icon="🗝️" :size="18" />
          </g>
          <text class="map-label" y="-44">{{ army.size }}</text>
          <template v-if="army.fight">
            <HealthBar :ratio="army.fight.ratio" :y="-74" />
            <text
              v-if="army.fight.taken > 0"
              :key="`army-taken-${army.fight.round}`"
              class="float-damage ally"
              :class="{ crit: army.fight.crits > 0 }"
              y="-90"
            >
              {{ army.fight.crits > 0 ? '💥 ' : '' }}−{{ formatShort(army.fight.taken) }}
            </text>
            <text v-if="army.fight.healed > 0" :key="`army-healed-${army.fight.round}`" class="float-damage heal" y="-114">
              +{{ formatShort(army.fight.healed) }}
            </text>
            <g v-if="army.fight.healed > 0" :key="`army-crosses-${army.fight.round}`" class="heal-rise">
              <text class="cross" x="-20" y="-6">✚</text>
              <text class="cross" x="14" y="-14">✚</text>
              <text class="cross" x="2" y="8">✚</text>
            </g>
            <text v-if="army.fight.dodged > 0" :key="`army-dodged-${army.fight.round}`" class="float-tag dodge" x="-54" y="-58">
              💨 ×{{ army.fight.dodged }}
            </text>
            <text v-if="army.fight.poisoned > 0" :key="`army-poison-${army.fight.round}`" class="float-tag poison" x="54" y="-58">
              ☠️ −{{ formatShort(army.fight.poisoned) }}
            </text>
            <text v-if="army.fight.heroFell" :key="`army-hero-fell-${army.fight.round}`" class="float-tag hurt" x="30" y="-50"> 🤕 </text>
            <!-- La compétence de son héros : une bannière qui se déploie -->
            <g v-if="army.fight.skill" transform="translate(0 -142)">
              <g :key="`army-skill-${army.fight.round}`" class="skill-banner">
                <rect x="-110" y="-17" width="220" height="34" rx="17" class="skill-ribbon" />
                <text class="skill-text">{{ army.fight.skill.icon }} {{ army.fight.skill.name }} !</text>
              </g>
            </g>
            <text v-if="army.fight.fled" :key="`army-fled-${army.fight.round}`" class="float-tag fled" y="-170"> 🏳️ Ils fuient ! </text>
            <!-- Ses lanceurs de sorts viennent de lancer leurs sorts -->
            <MapEmoji
              v-if="army.fight.spells"
              :key="`army-spells-${army.fight.round}`"
              class="emoji spell-burst"
              icon="✨"
              :size="24"
              :x="-36"
              :y="-30"
            />
          </template>
        </g>
      </g>

      <!-- Les mêlées en cours : les coups qui volent (selon qui frappe), et les épées croisées avec le numéro de la manche -->
      <g v-for="one in shots" :key="`shot-${one.key}`" class="battle" aria-hidden="true">
        <g :key="`shot-${one.round}`" :transform="`translate(${one.from.x} ${one.from.y})`" :class="one.side">
          <!-- Des flèches -->
          <template v-if="one.family === 'archer'">
            <g v-for="i in 3" :key="i" class="shot-flight" :style="{ ...shot(one.from, one.to), animationDelay: `${(i - 1) * 0.12}s` }">
              <g :transform="`rotate(${one.angle}) translate(0 ${(i - 2) * 7})`">
                <path class="arrow" d="M-13 0 H9 M9 0 L3 -4 M9 0 L3 4" />
              </g>
            </g>
          </template>
          <!-- Une charge : des traînées qui filent vers la cible -->
          <g v-else-if="one.family === 'rider'" class="shot-flight charge" :style="shot(one.from, one.to)">
            <g :transform="`rotate(${one.angle})`">
              <line class="streak" x1="-30" y1="-6" x2="0" y2="-6" />
              <line class="streak" x1="-38" y1="5" x2="-6" y2="5" />
            </g>
          </g>
          <!-- Un éclair de magie -->
          <g v-else-if="one.family === 'mage'" class="shot-flight" :style="shot(one.from, one.to)">
            <circle r="11" class="bolt-halo" />
            <circle r="5" class="bolt-core" />
          </g>
          <!-- Des étincelles -->
          <template v-else>
            <circle r="6" class="spark" :style="shot(one.from, one.to)" />
            <circle r="4" class="spark" :style="{ ...shot(one.from, one.to), animationDelay: '0.15s' }" />
          </template>
        </g>
      </g>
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
/* Le sol de chaque région, de la couleur de son terrain : un voile sur le sol, discret de près. */
.region {
  stroke: none;
}

.region.plains {
  fill: var(--map-plains);
  opacity: 0.3;
}

.region.forest {
  fill: var(--map-forest);
  opacity: 0.55;
}

.region.hills {
  fill: var(--map-hills);
  opacity: 0.35;
}

.region.marsh {
  fill: var(--map-marsh);
  opacity: 0.5;
}

.region.ancient {
  fill: var(--map-ancient);
  opacity: 0.4;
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
 * Ce qui garde à peu près sa taille à l'écran quand on s'éloigne : la cité, tes armées, les raids, les
 * lieux saints (jusqu'à six fois leur taille sur la carte, pour qu'ils ne se cachent pas les uns les autres).
 * Ils portent aussi la classe `steady`, qui leur donne --inv-zoom.
 */
.far-scale {
  transform: scale(clamp(1, calc(var(--inv-zoom, 1) * 0.35), 6));
}

/* Les champs, et leurs sillons. */
.crop {
  opacity: 0.85;
}

.crop-ground {
  fill: var(--map-field);
}

.crop-line {
  stroke: var(--map-field-line);
  stroke-width: 3;
}

/* Les mares des marais, et leurs roseaux. */
.pool {
  fill: var(--map-water);
}

.pool-shine {
  fill: var(--map-water-light);
  opacity: 0.3;
}

.reeds {
  stroke: #6f7f45;
  stroke-width: 4;
  stroke-linecap: round;
  fill: none;
}

/* Les buttes des collines. */
.mound {
  fill: #6e5a42;
}

.mound-light {
  fill: #86704f;
}

/* Les pierres levées des terres anciennes. */
.standing-stone {
  fill: var(--map-rock-light);
  stroke: var(--map-rock);
  stroke-width: 2;
}

/* Les bosquets, d'une pièce, vus d'assez loin. */
.grove {
  fill: #1d3d25;
  opacity: 0.85;
}

.grove-light {
  fill: #2c5a35;
  opacity: 0.7;
}

/* Les lieux saints : un parvis clair sous leur temple, cerné de la couleur de la guilde qui le tient. */
.place-base {
  fill: var(--map-place);
  opacity: 0.35;
}

.place-holder {
  fill: none;
  stroke-width: 6;
  opacity: 0.9;
}

.place-holder-name.allied {
  fill: var(--heal);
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

.camp-base {
  fill: var(--map-camp);
}

/* Les cités des autres joueurs : un parvis bleu nuit ; celles de ta guilde, vert sombre, et leur sigle en vert. */
.neighbour-base {
  fill: #2f3b58;
}

.neighbour.allied .neighbour-base {
  fill: #2c4a37;
}

.neighbour.allied .neighbour-badge {
  stroke: var(--heal);
}

.neighbour-tag {
  fill: #9ec0e6;
}

.neighbour.allied .neighbour-tag {
  fill: var(--heal);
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

/* Les forts et les tours : un parvis de pierre ; en chantier, pâles. */
.structure-base {
  fill: #4a4438;
}

.structure.allied .structure-base {
  fill: #2c4a37;
}

.structure.building .structure-icon {
  opacity: 0.55;
}

.structure-tag {
  fill: #9ec0e6;
}

.structure.allied .structure-tag {
  fill: var(--heal);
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

.band-base,
.node-base {
  fill: var(--map-camp);
  opacity: 0.85;
}

/* Un feu de camp qui vacille. */
.campfire {
  transform-box: fill-box;
  transform-origin: 50% 90%;
  animation: flicker 0.9s ease-in-out infinite alternate;
}

@keyframes flicker {
  from {
    transform: scale(0.88, 0.8);
    opacity: 0.75;
  }
  to {
    transform: scale(1.05, 1.12);
    opacity: 1;
  }
}

/* Un raid : sa zone d'aggro bat comme une alarme, en deux temps (moins coûteux à repeindre). */
.zone.raid .aggro {
  animation: alarm 1.2s steps(2, jump-none) infinite alternate;
}

@keyframes alarm {
  from {
    opacity: 0.5;
  }
  to {
    opacity: 1;
  }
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

.scout {
  pointer-events: none;
}

.scout-dot {
  fill: var(--stone);
  stroke: var(--parchment);
  stroke-width: 3;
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

.garrison-badge {
  fill: var(--stone);
  stroke: var(--heal);
  stroke-width: 2.5;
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

/* Le chemin d'un raid jusqu'à la cité : une ligne rouge, qu'on voit de loin. */
.raid-path {
  stroke: var(--ember);
  stroke-width: 5;
  stroke-linecap: round;
  stroke-dasharray: 16 12;
  opacity: 0.75;
  pointer-events: none;
}

/* Un raid : son socle et son niveau sont rouges. */
.band.raid .band-base {
  fill: var(--map-aggro-badge);
  stroke: var(--ember);
  stroke-width: 3;
}

.raid-state {
  fill: var(--ember);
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

.key-badge {
  fill: var(--stone);
  stroke: var(--gilt);
  stroke-width: 2;
}

/* L'insigne d'un envahisseur : la couleur des alertes, pour qu'on le repère de loin. */
.invader-badge {
  fill: var(--stone);
  stroke: var(--ember);
  stroke-width: 2;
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

.hunt-badge {
  fill: var(--ember);
  stroke: var(--map-halo);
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

.badge.level {
  fill: var(--map-aggro-badge);
  stroke: var(--ember);
}

/* Les bandes et les armées glissent d'une seconde à l'autre. */
.mover {
  transition: transform 1s linear;
}

.army {
  cursor: grab;
}

.army.dragged {
  cursor: grabbing;
}

.army-dot {
  fill: var(--gilt);
  stroke: var(--gilt-deep);
  stroke-width: 3;
}

.army-ring {
  stroke-width: 6;
}

.clash {
  stroke: var(--ember);
  stroke-width: 4;
  stroke-dasharray: 8 6;
  pointer-events: none;
}

/* Une armée encerclée (attaquée d'au moins trois côtés) : son anneau rougit, et bat comme une alarme. */
.army.surrounded .army-ring {
  stroke: var(--ember);
  stroke-width: 8;
  animation: alarm 1.2s steps(2, jump-none) infinite alternate;
}

.dragon-badge {
  stroke: var(--ember);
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
