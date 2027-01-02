// La géographie de la carte commune : ses zones en anneaux, leurs régions et leurs terrains, les
// barrières de montagnes et leurs passages (chacun gardé par un grand campement), les places de départ
// des cités et les lieux saints ; et ce qui la peuple : la force des monstres selon l'endroit, les
// repaires des bandes, les places des gisements et celles des camps, les grands campements et les points
// d'où partent les raids. Tout se calcule à partir des chiffres de config.ts, toujours de la même façon :
// les coins des montagnes et les places sont arrondis à l'unité, pour que tous les navigateurs et le
// serveur aient exactement la même carte.
//
// Les directions se comptent en tours, vues du centre de la carte : 0 à l'est, 0,25 au sud, 0,5 à
// l'ouest, 0,75 au nord (dans le sens des aiguilles d'une montre, comme les places autour d'une cible).

import {
  BAND_BLOCK,
  BAND_BLOCK_SHARE,
  BAND_CELL,
  BARRIERS,
  BARRIER_BASE_REACH,
  BARRIER_MAX_REACH,
  BARRIER_MIN_REACH,
  BARRIER_TAPER,
  BARRIER_WAVES,
  BOSS_BLOCK,
  BOSS_CELL,
  BOSS_CITY_CLEAR,
  BOSS_STEPS,
  BOSS_STRIDE,
  CAMP_BLOCK,
  CAMP_BLOCK_SHARE,
  CAMP_CELL,
  COMMON_NODE_CAMP_CLEAR,
  COMMON_NODE_CELL,
  COMMON_NODE_START_CLEAR,
  CAMP_KINDS,
  CAMP_SPOT_CLEAR,
  CIRQUE_SIDES,
  CIRQUE_WALL,
  COL_WIDTH,
  ENCAMPMENT_LEVELS,
  GREAT_TEMPLES,
  GREAT_TEMPLE_RING,
  LEVEL_SPREAD,
  MAP_SIZE,
  NODE_CELL,
  PLACE_CLEAR,
  RAID_GATE_DIRECTIONS,
  RAID_GATE_DISTANCE,
  RIDGE_COLS,
  RIDGE_HALF_WIDTH,
  RIDGE_STEP,
  RIDGE_SWAY,
  RIDGE_WAVES,
  RIDGE_WIDTH_WAVE,
  SHRINE_KINDS,
  SHRINE_RING,
  START_CAMP_CLEAR,
  START_SPOT_CLEAR,
  START_CLEAR,
  START_INNER,
  START_JITTER,
  START_MARGIN,
  START_MOUNTAIN_CLEAR,
  START_SPACING,
  TEMPLE_RING,
  HYDRA_RADIUS,
  ZONES,
  ZONE_LEVELS,
  type BandKindId,
  type BossId,
  type CampKindId,
  type EncampmentDef,
  type Point,
  type RegionDef,
  type ShrineKindId,
} from './config.ts'
import { clear, insideAny, type Polygon } from './terrain.ts'

/** Le centre de la carte. */
export const MAP_CENTER: Point = { x: MAP_SIZE / 2, y: MAP_SIZE / 2 }

/** Un tour complet, en radians. */
const TURN = 2 * Math.PI
/** L'épaisseur d'une porte de grand campement, comme celle des Crocs. */
const GATE_DEPTH = 26
/** Les arcs des barrières sont tracés par segments droits, d'au plus ce morceau de tour (5°). */
const ARC_STEP = 1 / 72

/** Le point à cette distance d'un centre, dans cette direction (en tours), arrondi à l'unité. */
function around(center: Point, radius: number, angle: number): Point {
  return {
    x: Math.round(center.x + radius * Math.cos(angle * TURN)),
    y: Math.round(center.y + radius * Math.sin(angle * TURN)),
  }
}

/** Les points d'un arc, de la direction `from` à `to` (en tours, dans le sens des aiguilles d'une montre). */
function arc(center: Point, radius: number, from: number, to: number, step = ARC_STEP): Point[] {
  const count = Math.max(1, Math.ceil((to - from) / step))
  return Array.from({ length: count + 1 }, (_, i) => around(center, radius, from + ((to - from) * i) / count))
}

/** La distance entre deux points (Math.sqrt : le même résultat partout). */
function gap(a: Point, b: Point): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.sqrt(dx * dx + dy * dy)
}

/** La distance au centre de la carte. */
export function radiusOf(point: Point): number {
  return gap(point, MAP_CENTER)
}

// --- Les zones et leurs régions ---

/** Le rayon du milieu d'une barrière : sa chaîne de montagnes le couvre toujours. */
function middleOf(barrier: number): number {
  return (BARRIERS[barrier].inner + BARRIERS[barrier].outer) / 2
}

/** Les rayons qui bornent une zone (la zone extérieure va jusqu'au bord de la carte) : les milieux de ses barrières. */
export function zoneBounds(zone: number): { inner: number; outer: number } {
  const i = ZONES.findIndex((z) => z.id === zone)
  return {
    inner: i < BARRIERS.length ? middleOf(i) : 0,
    outer: i === 0 ? Infinity : middleOf(i - 1),
  }
}

/**
 * La zone d'un point (1 pour les Marches… jusqu'au Cœur) : la chaîne de montagnes d'une barrière
 * couvre toujours le milieu de son anneau, si bien qu'une terre libre se trouve d'un côté ou de l'autre.
 */
export function zoneAt(point: Point): number {
  const radius = radiusOf(point)
  const z = BARRIERS.findIndex((_, b) => radius > middleOf(b))
  return ZONES[z < 0 ? BARRIERS.length : z].id
}

/** De quel côté de la direction du centre vers `limit` se trouve `point` : positif dans le sens des aiguilles d'une montre. */
function turnFrom(limit: Point, point: Point): number {
  return (limit.x - MAP_CENTER.x) * (point.y - MAP_CENTER.y) - (limit.y - MAP_CENTER.y) * (point.x - MAP_CENTER.x)
}

/**
 * La région d'un point dans sa zone (son numéro et sa définition). Deux régions voisines sont séparées
 * par la ligne de faîte d'une crête (`Ridge.line`) : on compare le point au point de chaque ligne qui
 * est à la même distance du centre que lui (de quel côté il se trouve, sans trigonométrie, pour que
 * tout le monde le range dans la même région).
 */
export function regionAt(point: Point): { zone: number; index: number; region: RegionDef } {
  const zone = zoneAt(point)
  const z = ZONES.findIndex((def) => def.id === zone)
  const regions = ZONES[z].regions
  if (regions.length === 1) return { zone, index: 0, region: regions[0] }
  const radius = radiusOf(point)
  const limits = RIDGES_BY_ZONE[z].map((ridge) => crestAt(ridge, radius))
  // Une région fait au plus un demi-tour : le point est après sa limite, et pas encore après la suivante.
  for (let k = 0; k < regions.length; k++) {
    const next = limits[(k + 1) % regions.length]
    if (turnFrom(limits[k], point) >= 0 && turnFrom(next, point) < 0) return { zone, index: k, region: regions[k] }
  }
  return { zone, index: 0, region: regions[0] }
}

/** La direction du milieu d'une région (en tours). */
export function regionMiddle(zone: number, index: number): number {
  const regions = ZONES.find((z) => z.id === zone)!.regions
  return (index + 0.5) / regions.length
}

// --- Les barrières, leurs passages et leurs grands campements ---

/** Un passage dans une barrière de montagnes : un cirque, gardé par un grand campement. */
export interface Pass {
  /** `pass-1-3` : le quatrième passage de la première barrière (en partant de l'est). */
  id: string
  /** Sa barrière (0 : celle de la zone extérieure), et son rang dans cette barrière. */
  barrier: number
  index: number
  /** Sa direction, vue du centre de la carte (en tours). */
  angle: number
  /** Le centre du cirque, et son rayon. */
  center: Point
  radius: number
  /** Devant l'entrée du cirque, du côté extérieur. */
  entrance: Point
  /** La porte, du côté du centre : fermée, elle barre le passage. */
  gate: Polygon
  /** Dans le cirque, devant la porte : l'armée qui porte la clef l'ouvre en arrivant là. */
  gateFront: Point
}

/** La direction d'un passage : au milieu de chaque part égale de sa barrière. */
function passAngle(barrier: number, index: number): number {
  return (index + 0.5) / BARRIERS[barrier].passes
}

/** La moitié d'un côté de cirque (en tours) : l'entrée et la porte font chacune un côté. */
const HALF_SIDE = 0.5 / CIRQUE_SIDES

function buildPass(barrier: number, index: number): { pass: Pass; walls: Polygon[] } {
  const angle = passAngle(barrier, index)
  const radius = BARRIERS[barrier].cirque
  const center = around(MAP_CENTER, middleOf(barrier), angle)
  // L'entrée regarde vers l'extérieur (la direction du passage), la porte vers le centre.
  const outward = angle
  const inward = angle + 0.5
  const wall = (from: number, to: number): Polygon => {
    const steps = 1 / CIRQUE_SIDES
    return [...arc(center, radius + CIRQUE_WALL, from, to, steps), ...arc(center, radius, from, to, steps).reverse()]
  }
  const walls = [wall(outward + HALF_SIDE, inward - HALF_SIDE), wall(inward + HALF_SIDE, outward + 1 - HALF_SIDE)]
  // La porte ferme le côté du centre, en mordant un peu sur les murs.
  const a = inward - HALF_SIDE - 0.008
  const b = inward + HALF_SIDE + 0.008
  const gate = [
    around(center, radius, a),
    around(center, radius, b),
    around(center, radius + GATE_DEPTH, b),
    around(center, radius + GATE_DEPTH, a),
  ]
  const pass: Pass = {
    id: `pass-${barrier + 1}-${index}`,
    barrier,
    index,
    angle,
    center,
    radius,
    entrance: around(center, radius + CIRQUE_WALL + 60, outward),
    gate,
    gateFront: around(center, radius - 45, inward),
  }
  return { pass, walls }
}

/** L'écart laissé de part et d'autre d'un passage, en tours : jusqu'au milieu du mur de son cirque. */
function passGap(barrier: number): number {
  return (BARRIERS[barrier].cirque + CIRQUE_WALL / 2) / (TURN * middleOf(barrier))
}

/** Une somme de vagues (des sinus) le long d'un tour, aux décalages tirés de `seed` : la même partout. */
function waves(seed: number, turn: number, counts: number[], heights: number[]): number {
  let sum = 0
  counts.forEach((count, k) => {
    sum += heights[k] * Math.sin(TURN * (count * turn + hashed(seed, k + 1)))
  })
  return sum
}

/**
 * Jusqu'où le bord d'une barrière s'écarte du milieu de son anneau, dans cette direction (en tours), du
 * côté extérieur (`outward`) ou intérieur : une chaîne sinueuse, plus ou moins épaisse, qui revient à
 * l'anneau près des passages pour s'appuyer sur le mur de leur cirque.
 */
function barrierReach(barrier: number, outward: boolean, turn: number): number {
  const { counts, heights } = BARRIER_WAVES[barrier]
  const wavy = BARRIER_BASE_REACH + waves(97 + 2 * barrier + (outward ? 1 : 0), turn, counts, heights)
  const reach = Math.min(BARRIER_MAX_REACH, Math.max(BARRIER_MIN_REACH, wavy))
  const ring = (BARRIERS[barrier].outer - BARRIERS[barrier].inner) / 2
  // La distance au passage le plus proche (en tours) : les passages sont au milieu de chaque part de l'anneau.
  const count = BARRIERS[barrier].passes
  const part = (((turn * count) % 1) + 1) % 1
  const fromPass = Math.abs(part - 0.5) / count
  const t = Math.min(1, Math.max(0, (fromPass - passGap(barrier)) / BARRIER_TAPER))
  return ring + (reach - ring) * t * t * (3 - 2 * t)
}

/** Les morceaux d'anneau d'une barrière sont tracés par segments droits d'au plus ce morceau de tour (1,25°). */
const RING_STEP = 1 / 288

/**
 * Une barrière : une chaîne de montagnes sinueuse autour du centre, coupée à chaque passage, où se
 * dresse le cirque d'un grand campement. Chaque morceau de chaîne s'arrête dans le mur d'un cirque,
 * pour que la barrière reste fermée ailleurs qu'à ses portes.
 */
function buildBarrier(barrier: number): { passes: Pass[]; chain: Polygon[]; walls: Polygon[][] } {
  const count = BARRIERS[barrier].passes
  const middle = middleOf(barrier)
  const built = Array.from({ length: count }, (_, i) => buildPass(barrier, i))
  const gap = passGap(barrier)
  const segments: Polygon[] = []
  for (let i = 0; i < count; i++) {
    const from = passAngle(barrier, i) + gap
    const to = passAngle(barrier, i + 1) - gap
    const steps = Math.max(1, Math.ceil((to - from) / RING_STEP))
    const outside: Point[] = []
    const inside: Point[] = []
    for (let s = 0; s <= steps; s++) {
      const turn = from + ((to - from) * s) / steps
      outside.push(around(MAP_CENTER, middle + barrierReach(barrier, true, turn), turn))
      inside.push(around(MAP_CENTER, middle - barrierReach(barrier, false, turn), turn))
    }
    segments.push([...outside, ...inside.reverse()])
  }
  return { passes: built.map((b) => b.pass), chain: segments, walls: built.map((b) => b.walls) }
}

// --- Les crêtes entre les régions ---

/** Une crête entre deux régions voisines d'une zone : sa ligne de faîte, et ses cols. */
export interface Ridge {
  /** Le numéro de sa zone (0 : les Marches), et la limite qu'elle tient : entre la région `limit − 1` et la région `limit`. */
  zone: number
  limit: number
  /** Sa ligne de faîte, de la barrière qui borde sa zone vers l'extérieur, et la distance au centre de chacun de ses points. */
  line: Point[]
  radii: number[]
  /** Le milieu de chacun de ses cols, où l'on passe librement. */
  cols: Point[]
}

/** Le point de la ligne de faîte qui est à cette distance du centre (au bout de la ligne, au-delà). */
function crestAt(ridge: Ridge, radius: number): Point {
  const { line, radii } = ridge
  const last = line.length - 1
  if (radius <= radii[0]) return line[0]
  if (radius >= radii[last]) return line[last]
  let lo = 0
  let hi = last
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (radii[mid] <= radius) lo = mid
    else hi = mid
  }
  const t = (radius - radii[lo]) / (radii[hi] - radii[lo])
  return { x: line[lo].x + (line[hi].x - line[lo].x) * t, y: line[lo].y + (line[hi].y - line[lo].y) * t }
}

/** Où sont les cols d'une crête, en parts de sa longueur à pied (de la barrière au bout de la zone), selon la zone. */
const COL_PLACES = [
  [0.22, 0.52, 0.8],
  [0.35, 0.72],
]

/**
 * La crête de la limite `k` d'une zone (`z` : 0 pour les Marches) : sa ligne de faîte part du milieu de
 * la barrière qui borde la zone et serpente vers l'extérieur, jusqu'au-delà du bord de la carte pour les
 * Marches, jusqu'au milieu de la barrière suivante pour les autres zones ; ses montagnes l'entourent,
 * plus ou moins épaisses, sauf à ses cols. Chacune serpente à sa façon (ses vagues sont tirées de son numéro).
 */
function buildRidge(z: number, k: number): { ridge: Ridge; mountains: Polygon[] } {
  const angle = k / ZONES[z].regions.length
  const start = middleOf(z)
  const cos = Math.cos(angle * TURN)
  const sin = Math.sin(angle * TURN)
  // Le bout de la zone, dans cette direction : le bord de la carte, ou le milieu de la barrière suivante.
  const edge = z === 0 ? MAP_SIZE / 2 / Math.max(Math.abs(cos), Math.abs(sin)) : middleOf(z - 1)
  const end = z === 0 ? edge + 300 : edge
  const seed = 1000 + 100 * z + k
  const [a, b, c] = [hashed(seed, 1), hashed(seed, 2), hashed(seed, 3)]
  const wave = RIDGE_WAVES[z]
  const steps = Math.ceil((end - start) / RIDGE_STEP)
  const line: Point[] = []
  const halves: number[] = []
  for (let i = 0; i <= steps; i++) {
    const r = start + ((end - start) * i) / steps
    // Elle quitte la barrière tout droit, puis serpente de plus en plus.
    const grow = Math.min(1, (r - start) / 600)
    const sway = RIDGE_SWAY[z] * grow * (0.75 * Math.sin(TURN * (r / wave + a)) + 0.25 * Math.sin(TURN * (r / (0.6 * wave) + b)))
    line.push(around(MAP_CENTER, r, angle + sway / (TURN * r)))
    halves.push(RIDGE_HALF_WIDTH + RIDGE_WIDTH_WAVE * Math.sin(TURN * (r / 700 + c)))
  }
  const radii = line.map(radiusOf)
  const ridge: Ridge = { zone: z, limit: k, line, radii, cols: [] }
  // Les cols : à quelques endroits de la partie où l'on marche (hors de la barrière, et sur la carte).
  const walkFrom = start + BARRIER_MAX_REACH
  const walkTo = z === 0 ? edge : edge - BARRIER_MAX_REACH
  const cols = COL_PLACES[z]
    .slice(0, RIDGE_COLS[z])
    .map((place, i) => walkFrom + (walkTo - walkFrom) * (place + (hashed(seed, 10 + i) - 0.5) * 0.1))
  ridge.cols = cols.map((r) => roundPoint(crestAt(ridge, r)))
  // Les morceaux de crête, d'un col à l'autre. Du côté d'un col, un morceau finit en pointe : le col
  // s'évase, et ses deux pointes restent à COL_WIDTH l'une de l'autre.
  const bounds = [start, ...cols.flatMap((r) => [r - COL_WIDTH / 2, r + COL_WIDTH / 2]), end]
  const tip = RIDGE_HALF_WIDTH
  const mountains: Polygon[] = []
  for (let p = 0; p < bounds.length; p += 2) {
    const [lo, hi] = [bounds[p], bounds[p + 1]]
    const tipLo = p > 0 ? tip : 0
    const tipHi = p + 2 < bounds.length ? tip : 0
    const [from, to] = [lo + tipLo, hi - tipHi]
    const crest = [crestAt(ridge, from), ...line.filter((_, i) => radii[i] > from && radii[i] < to), crestAt(ridge, to)]
    const width = (point: Point) =>
      halves[Math.min(halves.length - 1, Math.max(0, Math.round((radiusOf(point) - start) / ((end - start) / steps))))]
    const left: Point[] = []
    const right: Point[] = []
    crest.forEach((point, i) => {
      const before = crest[Math.max(0, i - 1)]
      const after = crest[Math.min(crest.length - 1, i + 1)]
      const dx = after.x - before.x
      const dy = after.y - before.y
      const norm = Math.sqrt(dx * dx + dy * dy) || 1
      const half = width(point)
      left.push(roundPoint({ x: point.x - (dy / norm) * half, y: point.y + (dx / norm) * half }))
      right.push(roundPoint({ x: point.x + (dy / norm) * half, y: point.y - (dx / norm) * half }))
    })
    const tips = (radius: number, used: number) => (used > 0 ? [roundPoint(crestAt(ridge, radius))] : [])
    mountains.push([...tips(lo, tipLo), ...left, ...tips(hi, tipHi), ...right.reverse()])
  }
  return { ridge, mountains }
}

/** Un point arrondi à l'unité : tout le monde a la même carte. */
function roundPoint(point: Point): Point {
  return { x: Math.round(point.x), y: Math.round(point.y) }
}

/** Les crêtes de chaque zone qui compte plusieurs régions, et leurs montagnes. */
const RIDGE_SET = ZONES.map((zone, z) =>
  zone.regions.length > 1 && z < BARRIERS.length ? zone.regions.map((_, k) => buildRidge(z, k)) : [],
)
/** Les crêtes de chaque zone, dans l'ordre de leurs limites. */
const RIDGES_BY_ZONE: Ridge[][] = RIDGE_SET.map((built) => built.map((b) => b.ridge))

// --- Les lieux saints et les places de départ ---

/** Un lieu saint, à sa place : il se capture et se défend, et profite à la guilde qui le tient. */
export interface Place {
  /** `shrine-1-3` : le sanctuaire de la quatrième région des Marches ; `altar` : l'Autel des Anciens. */
  id: string
  kind: ShrineKindId
  /** Son nom, et celui de sa région : « Sanctuaire · Forêt des Murmures ». */
  name: string
  icon: string
  zone: number
  region: number
  position: Point
}

function shrineKind(id: ShrineKindId) {
  return SHRINE_KINDS.find((kind) => kind.id === id)!
}

/**
 * Les lieux saints : un sanctuaire au milieu de chaque région des Marches, un temple au milieu de
 * chaque région des Terres sauvages, et au Cœur, quatre grands temples autour de l'Autel des Anciens.
 */
function buildPlaces(): Place[] {
  const places: Place[] = []
  const regional = (kind: ShrineKindId, zone: number, ring: number) => {
    const z = ZONES.find((def) => def.id === zone)!
    z.regions.forEach((region, k) => {
      const def = shrineKind(kind)
      places.push({
        id: `${kind}-${zone}-${k}`,
        kind,
        name: `${def.name} · ${region.name}`,
        icon: def.icon,
        zone,
        region: k,
        position: around(MAP_CENTER, ring, regionMiddle(zone, k)),
      })
    })
  }
  regional('shrine', ZONES[0].id, SHRINE_RING)
  regional('temple', ZONES[1].id, TEMPLE_RING)
  const heart = ZONES[ZONES.length - 1].id
  const great = shrineKind('greatTemple')
  for (let k = 0; k < GREAT_TEMPLES; k++) {
    places.push({
      id: `greatTemple-${k}`,
      kind: 'greatTemple',
      name: `${great.name} ${['du Levant', 'du Midi', 'du Couchant', 'du Nord'][k] ?? k + 1}`,
      icon: great.icon,
      zone: heart,
      region: 0,
      position: around(MAP_CENTER, GREAT_TEMPLE_RING, (k + 0.5) / GREAT_TEMPLES),
    })
  }
  const altar = shrineKind('altar')
  places.push({ id: 'altar', kind: 'altar', name: altar.name, icon: altar.icon, zone: heart, region: 0, position: { ...MAP_CENTER } })
  return places
}

/** Un nombre tiré d'une paire d'entiers, entre 0 et 1, toujours le même pour la même paire (sans Math.random). */
function hashed(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b ^ 0xc2b2ae35, 0x27d4eb2f)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296
}

/**
 * Les places de départ des cités : un nid d'abeilles sur toute la zone extérieure (une rangée sur deux
 * décalée d'une demi-place), chaque place un peu déplacée au hasard, sans place trop près du centre, du
 * bord, de l'entrée d'un grand campement ou d'un lieu saint.
 */
function buildStarts(passes: Pass[], places: Place[], mountains: Polygon[]): Point[] {
  const starts: Point[] = []
  const row = (START_SPACING * Math.sqrt(3)) / 2
  const far = (point: Point, from: Point) => (point.x - from.x) ** 2 + (point.y - from.y) ** 2 >= START_CLEAR ** 2
  for (let j = 0; j * row <= MAP_SIZE; j++) {
    for (let i = 0; i * START_SPACING <= MAP_SIZE; i++) {
      const point = {
        x: Math.round(i * START_SPACING + (j % 2) * (START_SPACING / 2) + (hashed(i, j) - 0.5) * 2 * START_JITTER),
        y: Math.round(j * row + (hashed(j, i) - 0.5) * 2 * START_JITTER),
      }
      if (point.x < START_MARGIN || point.y < START_MARGIN) continue
      if (point.x > MAP_SIZE - START_MARGIN || point.y > MAP_SIZE - START_MARGIN) continue
      if (radiusOf(point) < START_INNER) continue
      if (!passes.every((pass) => far(point, pass.entrance)) || !places.every((place) => far(point, place.position))) continue
      if (!clearOfMountains(point, START_MOUNTAIN_CLEAR, mountains)) continue
      starts.push(point)
    }
  }
  return starts
}

// --- La force des monstres, selon l'endroit ---

/** Le numéro de la zone d'un point (0 : les Marches), de part et d'autre du milieu de chaque barrière. */
function levelZone(point: Point): number {
  const radius = radiusOf(point)
  const z = BARRIERS.findIndex((_, b) => radius > middleOf(b))
  return z < 0 ? BARRIERS.length : z
}

/**
 * Le bord extérieur d'une zone, dans la direction d'un point : pour les Marches, le bord de la carte
 * (plus loin dans les coins), pour les autres, la barrière qui les entoure.
 */
function outerEdge(z: number, point: Point): number {
  if (z > 0) return BARRIERS[z - 1].inner
  const radius = radiusOf(point)
  const far = Math.max(Math.abs(point.x - MAP_CENTER.x), Math.abs(point.y - MAP_CENTER.y))
  return (MAP_SIZE / 2) * (radius / far)
}

/** Les niveaux des monstres de la zone d'un point : le plus faible et le plus fort. */
export function levelRange(point: Point): [number, number] {
  return ZONE_LEVELS[levelZone(point)]
}

/**
 * Le niveau des monstres à cet endroit, tel que le voit le joueur : dans chaque zone (ZONE_LEVELS), du
 * plus faible au bord extérieur au plus fort près de sa barrière, en parts égales du chemin entre les
 * deux, dans toutes les directions (les coins des Marches sont simplement plus étirés).
 */
export function levelOf(point: Point): number {
  const z = levelZone(point)
  const [min, max] = ZONE_LEVELS[z]
  const inner = z < BARRIERS.length ? BARRIERS[z].outer : 0
  const outer = outerEdge(z, point)
  const ring = (outer - inner) / (max - min + 1)
  return Math.min(max, Math.max(min, min + Math.floor((outer - radiusOf(point)) / ring)))
}

/**
 * Le niveau d'un monstre qui s'installe à cet endroit, d'après un tirage entre 0 et 1 : autour de celui de l'endroit
 * (LEVEL_SPREAD), sans sortir de ceux de sa zone.
 */
export function levelAround(point: Point, draw: number): number {
  const [min, max] = levelRange(point)
  let rest = draw
  let gap = LEVEL_SPREAD[0][0]
  for (const [step, share] of LEVEL_SPREAD) {
    gap = step
    if (rest < share) break
    rest -= share
  }
  return Math.min(max, Math.max(min, levelOf(point) + gap))
}

// --- Les terres libres : repaires, gisements et camps ---

/** Ce qu'il faut savoir de la carte pour y poser quelque chose. */
interface Land {
  mountains: Polygon[]
  passes: Pass[]
  places: Place[]
}

/** Huit directions, pour voir si une montagne est trop près d'un point. */
const AROUND: Point[] = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ x: Math.cos((k * TURN) / 8), y: Math.sin((k * TURN) / 8) }))

/** Ce qui reste libre autour d'un repaire de bande (sa ronde, et un peu plus) et d'un gisement. */
const BAND_CLEAR = 80
/** Un boss tient bien plus de place. */
const BOSS_CLEAR = 130
const NODE_CLEAR = 50

/** Aucune montagne à moins de `clearance` de ce point (ni dessus, ni dans huit directions autour) ? */
function clearOfMountains(point: Point, clearance: number, mountains: Polygon[]): boolean {
  if (insideAny(point, mountains)) return false
  return AROUND.every((d) => !insideAny({ x: point.x + d.x * clearance, y: point.y + d.y * clearance }, mountains))
}

/**
 * Une terre libre, où poser un repaire, un gisement ou un camp : sur la carte, sans montagne à moins de
 * `clearance`, hors des cirques des grands campements et de leurs murs, et loin des lieux saints.
 */
function freeLand(point: Point, clearance: number, land: Land): boolean {
  if (point.x < clearance || point.y < clearance || point.x > MAP_SIZE - clearance || point.y > MAP_SIZE - clearance) return false
  if (land.passes.some((pass) => gap(point, pass.center) < pass.radius + CIRQUE_WALL + clearance)) return false
  if (land.places.some((place) => gap(point, place.position) < PLACE_CLEAR)) return false
  return clearOfMountains(point, clearance, land.mountains)
}

/** Un point de la case (i, j) d'une grille de `cell` de côté, un peu déplacé, toujours le même (`salt` distingue les grilles ; `stray`, la part de la case où il peut tomber). */
function cellPoint(salt: number, cell: number, i: number, j: number, stray = 0.7): Point {
  const edge = (1 - stray) / 2
  return {
    x: Math.round((i + edge + stray * hashed(i * 64 + salt, j)) * cell),
    y: Math.round((j + edge + stray * hashed(j * 64 + salt, i + 4096 * salt)) * cell),
  }
}

/** Le plus haut niveau des camps : au-delà, une terre a des camps de ce niveau. */
const TOP_CAMP = Math.max(...CAMP_KINDS.map((kind) => kind.level))

/**
 * La sorte de camp qui s'installe à cet endroit, d'après un tirage entre 0 et 1 : d'un niveau proche de celui de
 * l'endroit (levelAround), jusqu'aux Nids de la vouivre.
 */
export function campKindAt(point: Point, draw: number): CampKindId {
  const level = Math.min(TOP_CAMP, levelAround(point, draw))
  return (CAMP_KINDS.find((def) => def.level === level) ?? CAMP_KINDS[0]).id
}

// --- Les grands campements des passages ---

/**
 * Comment un grand campement occupe son cirque, en parts de son rayon : `u` vers la porte (de −1,
 * l'entrée, à 1, la porte), `v` sur le côté. Cinq patrouilles font leur ronde ; le gardien de la clef
 * se tient sur un flanc, la tour de guet sur l'autre, d'où elle voit l'entrée ; au milieu, le seigneur
 * et ses deux gardes barrent le chemin de la porte.
 */
const CIRQUE_LAYOUT: { kind: BandKindId; u: number; v: number; still: boolean }[] = [
  { kind: 'crocs', u: -0.55, v: 0, still: false },
  { kind: 'crocs', u: -0.1, v: 0.62, still: false },
  { kind: 'crocs', u: -0.1, v: -0.62, still: false },
  { kind: 'crocs', u: 0.45, v: 0.45, still: false },
  { kind: 'crocs', u: 0.45, v: -0.45, still: false },
  { kind: 'keeper', u: -0.35, v: 0.42, still: true },
  { kind: 'watchtower', u: -0.4, v: -0.45, still: true },
  { kind: 'eliteGuard', u: 0.15, v: 0.3, still: true },
  { kind: 'eliteGuard', u: 0.15, v: -0.3, still: true },
  { kind: 'warlord', u: 0.2, v: 0, still: true },
]

/** Les pièges : juste après l'entrée, sur le chemin du gardien de la clef, et devant la porte. */
const CIRQUE_TRAPS: { u: number; v: number }[] = [
  { u: -0.78, v: 0 },
  { u: -0.6, v: 0.3 },
  { u: 0.7, v: 0 },
]

/**
 * Le grand campement d'un passage : il porte le nom de la région où s'ouvre son entrée. Ses bandes ont
 * le niveau de sa barrière (ENCAMPMENT_LEVELS), son seigneur un de plus. Au-delà de sa porte, il y a la
 * zone suivante (hors du cirque) : une armée qui s'y trouve peut toujours revenir.
 */
function buildEncampment(pass: Pass): EncampmentDef {
  // Vers la porte (u), et sur le côté (v), un quart de tour plus loin.
  const ux = Math.cos((pass.angle + 0.5) * TURN)
  const uy = Math.sin((pass.angle + 0.5) * TURN)
  const at = (u: number, v: number): Point => ({
    x: Math.round(pass.center.x + pass.radius * (u * ux - v * uy)),
    y: Math.round(pass.center.y + pass.radius * (u * uy + v * ux)),
  })
  const level = ENCAMPMENT_LEVELS[pass.barrier]
  const middle = middleOf(pass.barrier)
  return {
    id: pass.id,
    name: `Grand campement · ${regionAt(pass.entrance)?.region.name ?? pass.id}`,
    barrier: pass.barrier,
    center: pass.center,
    radius: pass.radius,
    gate: pass.gate,
    gateFront: pass.gateFront,
    bands: CIRQUE_LAYOUT.map(({ kind, u, v, still }) => ({ kind, home: at(u, v), level: kind === 'warlord' ? level + 1 : level, still })),
    traps: CIRQUE_TRAPS.map(({ u, v }) => at(u, v)),
    beyond: (point) => radiusOf(point) < middle && gap(point, pass.center) > pass.radius,
  }
}

// --- La carte ---

export interface Geography {
  size: number
  center: Point
  /** Les montagnes : les chaînes des barrières, les murs des cirques, et les crêtes entre les régions. */
  mountains: Polygon[]
  /** Les crêtes entre les régions voisines d'une même zone. */
  ridges: Ridge[]
  /** Les passages, de la barrière extérieure à l'intérieure. */
  passes: Pass[]
  /** Les places de départ des cités. */
  starts: Point[]
  /** Les lieux saints. */
  places: Place[]
  /** Le grand campement de chaque passage, dans le même ordre. */
  encampments: EncampmentDef[]
  /** Les montagnes de chaque barrière, d'un cirque à l'autre ; et les murs de chaque cirque, dans l'ordre des passages. */
  chains: Polygon[][]
  walls: Polygon[][]
}

function buildGeography(): Geography {
  const barriers = BARRIERS.map((_, i) => buildBarrier(i))
  const passes = barriers.flatMap((b) => b.passes)
  const places = buildPlaces()
  const mountains = [...barriers.flatMap((b) => [...b.chain, ...b.walls.flat()]), ...RIDGE_SET.flat().flatMap((b) => b.mountains)]
  const starts = buildStarts(passes, places, mountains)
  return {
    size: MAP_SIZE,
    center: { ...MAP_CENTER },
    mountains,
    ridges: RIDGES_BY_ZONE.flat(),
    passes,
    starts,
    places,
    encampments: passes.map(buildEncampment),
    chains: barriers.map((b) => b.chain),
    walls: barriers.flatMap((b) => b.walls),
  }
}

/** La carte commune, calculée une fois. */
export const GEOGRAPHY: Geography = buildGeography()

/** Les montagnes qu'aucune armée ne traverse. */
export const MOUNTAINS: Polygon[] = GEOGRAPHY.mountains
/** Les grands campements, un par passage. */
export const ENCAMPMENTS: EncampmentDef[] = GEOGRAPHY.encampments

// --- Ce que le jeu demande à la carte ---

/** Les points d'une grille (un par case) à moins de `radius` de `center`, sur une terre libre, rangée par rangée. */
function gridSpots(salt: number, cell: number, clearance: number, center: Point, radius: number): Point[] {
  const spots: Point[] = []
  for (let j = Math.floor((center.y - radius) / cell); j <= Math.floor((center.y + radius) / cell); j++) {
    for (let i = Math.floor((center.x - radius) / cell); i <= Math.floor((center.x + radius) / cell); i++) {
      const point = cellPoint(salt, cell, i, j)
      if (gap(point, center) <= radius && freeLand(point, clearance, GEOGRAPHY)) spots.push(point)
    }
  }
  return spots
}

/**
 * Les repaires où une bande peut s'installer, à moins de `radius` de `center` (sa ronde y tient sans toucher de
 * montagne), à l'écart des places de départ : la cité d'un autre joueur peut s'y dresser.
 */
export function bandSpotsNear(center: Point, radius: number): Point[] {
  return gridSpots(1, BAND_CELL, BAND_CLEAR, center, radius).filter((spot) => !nearStart(spot, START_SPOT_CLEAR))
}

/** Les places où un gisement peut apparaître, à moins de `radius` de `center`, à l'écart des places de départ. */
export function nodeSpotsNear(center: Point, radius: number): Point[] {
  return gridSpots(2, NODE_CELL, NODE_CLEAR, center, radius).filter((spot) => !nearStart(spot, START_SPOT_CLEAR))
}

/** Une place de gisement commun : son numéro (celui de sa case, dans la grille) et son endroit. */
export interface CommonSpot {
  spot: number
  position: Point
}

const COMMON_COLUMNS = Math.ceil(MAP_SIZE / COMMON_NODE_CELL)
/** Les places déjà cherchées (null : cette case n'en a pas) : la carte ne change jamais. */
const commonSpots = new Map<number, Point | null>()

/** L'endroit de cette place de gisement commun, ou null si sa case n'en a pas (une montagne, une place de départ…). */
export function commonSpotAt(spot: number): Point | null {
  const known = commonSpots.get(spot)
  if (known !== undefined) return known
  if (!Number.isInteger(spot) || spot < 0 || spot >= COMMON_COLUMNS ** 2) return null
  const point = cellPoint(4, COMMON_NODE_CELL, spot % COMMON_COLUMNS, Math.floor(spot / COMMON_COLUMNS), 0.45)
  const free =
    freeLand(point, NODE_CLEAR, GEOGRAPHY) &&
    !nearStart(point, COMMON_NODE_START_CLEAR) &&
    campSpotsNear(point, COMMON_NODE_CAMP_CLEAR).length === 0
  commonSpots.set(spot, free ? point : null)
  return free ? point : null
}

/** Les places des gisements communs à tous les joueurs (en ligne), à moins de `radius` de `center`. */
export function commonSpotsNear(center: Point, radius: number): CommonSpot[] {
  const first = (at: number) => Math.max(0, Math.floor((at - radius) / COMMON_NODE_CELL))
  const last = (at: number) => Math.min(COMMON_COLUMNS - 1, Math.floor((at + radius) / COMMON_NODE_CELL))
  const spots: CommonSpot[] = []
  for (let j = first(center.y); j <= last(center.y); j++) {
    for (let i = first(center.x); i <= last(center.x); i++) {
      const spot = j * COMMON_COLUMNS + i
      const position = commonSpotAt(spot)
      if (position && gap(position, center) <= radius) spots.push({ spot, position })
    }
  }
  return spots
}

// Les places des monstres communs à tous les joueurs (en ligne) : par carrés, numérotés rangée par rangée.
const BAND_COLUMNS = Math.ceil(MAP_SIZE / BAND_BLOCK)
const CAMP_COLUMNS = Math.ceil(MAP_SIZE / CAMP_BLOCK)
const commonLairs = new Map<number, Point[]>()
const commonCamps = new Map<number, Point | null>()

/** Les points de la grille (`salt`, `cell`) qui tombent dans ce carré de `size` de côté. */
function blockPoints(salt: number, cell: number, size: number, columns: number, block: number): Point[] {
  if (!Number.isInteger(block) || block < 0 || block >= columns ** 2) return []
  const side = Math.round(size / cell)
  const points: Point[] = []
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      points.push(cellPoint(salt, cell, (block % columns) * side + i, Math.floor(block / columns) * side + j))
    }
  }
  return points
}

/** La place du camp commun de ce carré (CAMP_BLOCK), ou null s'il n'en a pas. */
export function commonCampAt(block: number): Point | null {
  let place = commonCamps.get(block)
  if (place === undefined) {
    const points = blockPoints(3, CAMP_CELL, CAMP_BLOCK, CAMP_COLUMNS, block).filter(
      (spot) => freeLand(spot, CAMP_SPOT_CLEAR, GEOGRAPHY) && levelZone(spot) === 0 && !nearStart(spot),
    )
    place = hashed(block, 771) < CAMP_BLOCK_SHARE ? (points[Math.floor(hashed(block, 772) * points.length)] ?? null) : null
    commonCamps.set(block, place)
  }
  return place
}

/** Les repaires où peut s'installer la bande commune de ce carré (BAND_BLOCK) ; aucun s'il n'en a pas. */
export function commonLairsAt(block: number): Point[] {
  let lairs = commonLairs.get(block)
  if (!lairs) {
    const empty = hashed(block, 773) >= BAND_BLOCK_SHARE
    lairs = blockPoints(1, BAND_CELL, BAND_BLOCK, BAND_COLUMNS, empty ? -1 : block).filter(
      (spot) =>
        freeLand(spot, BAND_CLEAR, GEOGRAPHY) &&
        !nearStart(spot, START_SPOT_CLEAR) &&
        // Sa ronde ne passe pas sur un camp.
        blocksNear(spot, CAMP_SPOT_CLEAR, CAMP_BLOCK, CAMP_COLUMNS).every((camp) => {
          const place = commonCampAt(camp)
          return !place || gap(place, spot) >= CAMP_SPOT_CLEAR
        }),
    )
    commonLairs.set(block, lairs)
  }
  return lairs
}

// Les boss : un par carré (BOSS_BLOCK) hors du Cœur, et l'Hydre, seule au centre (le dernier numéro).
const BOSS_COLUMNS = Math.ceil(MAP_SIZE / BOSS_BLOCK)
export const HYDRA_BLOCK = BOSS_COLUMNS ** 2
const bossLairs = new Map<number, Point[]>()

/** Les places où peut s'installer le boss de ce carré. */
export function bossLairsAt(block: number): Point[] {
  let lairs = bossLairs.get(block)
  if (!lairs) {
    const middle = { x: MAP_SIZE / 2, y: MAP_SIZE / 2 }
    const points =
      block === HYDRA_BLOCK
        ? gridSpots(5, BOSS_CELL, BOSS_CLEAR, middle, HYDRA_RADIUS)
        : blockPoints(5, BOSS_CELL, BOSS_BLOCK, BOSS_COLUMNS, block)
    lairs = points.filter(
      (spot) =>
        freeLand(spot, BOSS_CLEAR, GEOGRAPHY) &&
        (levelZone(spot) === BARRIERS.length) === (block === HYDRA_BLOCK) &&
        !nearStart(spot, START_SPOT_CLEAR) &&
        blocksNear(spot, CAMP_SPOT_CLEAR, CAMP_BLOCK, CAMP_COLUMNS).every((camp) => {
          const place = commonCampAt(camp)
          return !place || gap(place, spot) >= CAMP_SPOT_CLEAR
        }),
    )
    bossLairs.set(block, lairs)
  }
  return lairs
}

const bossTrails = new Map<string, readonly Point[]>()

/**
 * Le chemin où rôde, à sa guise, le boss qui s'est installé à cet endroit : d'une place de son carré à une autre, au hasard
 * (toujours le même), sans toucher de montagne ni passer sur une cité, puis retour. Une boucle : le dernier point rejoint le premier.
 */
export function bossTrail(home: Point): readonly Point[] {
  const key = `${home.x},${home.y}`
  let trail = bossTrails.get(key)
  if (!trail) {
    trail = drawTrail(home)
    if (bossTrails.size > 1000) bossTrails.clear()
    bossTrails.set(key, trail)
  }
  return trail
}

function drawTrail(home: Point): Point[] {
  const center = levelZone(home) === BARRIERS.length
  const block = center ? HYDRA_BLOCK : Math.floor(home.y / BOSS_BLOCK) * BOSS_COLUMNS + Math.floor(home.x / BOSS_BLOCK)
  const spots = bossLairsAt(block)
  const start = spots.findIndex((spot) => spot.x === home.x && spot.y === home.y)
  if (start < 0) return [{ ...home }]
  const nexts = new Map<number, number[]>()
  const around = (from: number): number[] => {
    let list = nexts.get(from)
    if (!list) {
      list = spots.flatMap((spot, i) => (i !== from && gap(spot, spots[from]) <= BOSS_STRIDE && bossPasses(spots[from], spot) ? [i] : []))
      nexts.set(from, list)
    }
    return list
  }
  // À l'aller, il préfère les places où il n'est pas encore passé.
  const path = [start]
  const seen = new Set(path)
  for (let step = 0; step < BOSS_STEPS; step++) {
    const here = path[path.length - 1]
    const all = around(here).filter((i) => i !== path[path.length - 2])
    const fresh = all.filter((i) => !seen.has(i))
    const choice = fresh.length > 0 ? fresh : all
    if (choice.length === 0) break
    const next = choice[Math.floor(hashed(home.x * 31 + step, home.y) * choice.length)]
    path.push(next)
    seen.add(next)
  }
  // Puis il rentre par le chemin qui a le moins d'étapes.
  const last = path[path.length - 1]
  const from = new Map<number, number>([[last, last]])
  const queue = [last]
  for (let i = 0; i < queue.length && !from.has(start); i++) {
    for (const next of around(queue[i])) {
      if (from.has(next)) continue
      from.set(next, queue[i])
      queue.push(next)
    }
  }
  const back: number[] = []
  for (let at = from.get(start); at !== undefined && at !== last; at = from.get(at)) back.unshift(at)
  return [...path, ...back].map((i) => ({ ...spots[i] }))
}

/** Un boss peut-il aller tout droit d'un endroit à l'autre ? */
function bossPasses(a: Point, b: Point): boolean {
  if (!clear(a, b, GEOGRAPHY.mountains)) return false
  const steps = Math.ceil(gap(a, b) / 40)
  for (let i = 1; i < steps; i++) {
    const point = { x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps }
    if (nearStart(point, BOSS_CITY_CLEAR) || !clearOfMountains(point, BOSS_CITY_CLEAR, GEOGRAPHY.mountains)) return false
  }
  return true
}

/**
 * Les boss qui vivent à cet endroit : l'Hydre au Cœur ; la Reine araignée dans les forêts et le Colosse dans les collines des
 * Terres sauvages (l'un ou l'autre ailleurs) ; dans les Marches, le sanglier, et un sur deux de ceux-là sur leurs terres.
 */
export function bossesAt(point: Point): BossId[] {
  const zone = levelZone(point)
  if (zone === BARRIERS.length) return ['hydra']
  const { terrain } = regionAt(point).region
  const own: BossId[] = terrain === 'forest' ? ['spiderQueen'] : terrain === 'hills' ? ['stoneColossus'] : []
  if (zone === 0) return ['titanBoar', ...own]
  return own.length > 0 ? own : ['spiderQueen', 'stoneColossus']
}

/** Les carrés des boss autour d'un point, l'Hydre comprise. */
export function bossBlocksNear(center: Point, radius: number): number[] {
  const middle = { x: MAP_SIZE / 2, y: MAP_SIZE / 2 }
  const blocks = blocksNear(center, radius, BOSS_BLOCK, BOSS_COLUMNS)
  return gap(center, middle) <= radius + HYDRA_RADIUS ? [...blocks, HYDRA_BLOCK] : blocks
}

/** Les carrés de `size` de côté qui touchent le disque de rayon `radius` autour de `center`. */
function blocksNear(center: Point, radius: number, size: number, columns: number): number[] {
  const first = (at: number) => Math.max(0, Math.floor((at - radius) / size))
  const last = (at: number) => Math.min(columns - 1, Math.floor((at + radius) / size))
  const blocks: number[] = []
  for (let j = first(center.y); j <= last(center.y); j++) {
    for (let i = first(center.x); i <= last(center.x); i++) blocks.push(j * columns + i)
  }
  return blocks
}

/** Les carrés des bandes et des camps communs autour d'un point. */
export const bandBlocksNear = (center: Point, radius: number) => blocksNear(center, radius, BAND_BLOCK, BAND_COLUMNS)
export const campBlocksNear = (center: Point, radius: number) => blocksNear(center, radius, CAMP_BLOCK, CAMP_COLUMNS)

/** Les places de départ, rangées par case de leur nid d'abeilles, pour ne regarder que les plus proches d'un point. */
const STARTS_BY_CELL = (() => {
  const byCell = new Map<string, Point[]>()
  for (const start of GEOGRAPHY.starts) {
    const key = `${Math.floor(start.x / START_SPACING)},${Math.floor(start.y / START_SPACING)}`
    byCell.set(key, [...(byCell.get(key) ?? []), start])
  }
  return byCell
})()

/**
 * Une place de départ (où se dresse, ou pourra se dresser, la cité d'un joueur) est-elle à moins de `clear` de ce
 * point ? (`clear` ne dépasse pas START_SPACING : on ne regarde que les cases voisines du nid d'abeilles.)
 */
function nearStart(point: Point, clear = START_CAMP_CLEAR): boolean {
  const i = Math.floor(point.x / START_SPACING)
  const j = Math.floor(point.y / START_SPACING)
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) {
      if ((STARTS_BY_CELL.get(`${i + di},${j + dj}`) ?? []).some((start) => gap(point, start) < clear)) return true
    }
  }
  return false
}

/** Les distances que garde un bâtiment de guilde. */
export interface BuildClearance {
  /** Des montagnes (et des cirques, des lieux saints : `freeLand`). */
  land: number
  /** Des places des cités. */
  starts: number
  /** Des endroits où un gisement peut naître. */
  nodes: number
  /** Des endroits où un camp peut s'installer. */
  camps: number
}

/**
 * Peut-on bâtir là un fort ou une tour de guilde ? Sur une terre libre, dans les Marches pour l'instant, à l'écart
 * des places des cités et des endroits où naissent les gisements et les camps (aucun ne vient se coller au bâtiment).
 */
export function buildableAt(point: Point, clear: BuildClearance): boolean {
  return (
    freeLand(point, clear.land, GEOGRAPHY) &&
    levelZone(point) === 0 &&
    !nearStart(point, clear.starts) &&
    nodeSpotsNear(point, clear.nodes).length === 0 &&
    campSpotsNear(point, clear.camps).length === 0
  )
}

/**
 * Les places où un camp peut s'installer, à moins de `radius` de `center` : dans les Marches, sur une terre
 * libre (CAMP_SPOT_CLEAR), loin des places de départ. (Les zones plus profondes auront leurs camps plus tard.)
 */
export function campSpotsNear(center: Point, radius: number): Point[] {
  return gridSpots(3, CAMP_CELL, CAMP_SPOT_CLEAR, center, radius).filter((spot) => levelZone(spot) === 0 && !nearStart(spot))
}

/**
 * De quel côté des barrières se trouve un point : 0 dans les Marches (avec les cirques de la première
 * barrière, ouverts vers elles), 1 dans les Terres sauvages (avec ceux de la seconde), 2 au Cœur. Aller
 * vers un côté plus profond demande une porte ouverte dans chaque barrière à franchir ; on revient
 * toujours vers l'extérieur.
 */
export function sideOf(point: Point): number {
  const pass = GEOGRAPHY.passes.find((p) => gap(point, p.center) <= p.radius)
  return pass ? pass.barrier : levelZone(point)
}

/** Les montagnes et toutes les portes : rien ne doit séparer un raid de la cité qu'il vise. */
const WALLS: Polygon[] = [...GEOGRAPHY.mountains, ...GEOGRAPHY.passes.map((pass) => pass.gate)]

/**
 * Les points d'où partent les raids qui visent une cité : tout autour d'elle, à RAID_GATE_DISTANCE,
 * dans RAID_GATE_DIRECTIONS directions, sur la carte et sans montagne ni porte entre eux et la cité (un
 * raid marche droit sur elle). Une cité serrée contre une barrière en a moins ; si aucun ne convient,
 * on les cherche plus près.
 */
export function raidGatesAround(city: Point): Point[] {
  for (const reach of [RAID_GATE_DISTANCE, RAID_GATE_DISTANCE / 2, RAID_GATE_DISTANCE / 4]) {
    const gates = Array.from({ length: RAID_GATE_DIRECTIONS }, (_, k) => around(city, reach, k / RAID_GATE_DIRECTIONS)).filter(
      (gate) =>
        gate.x >= 60 &&
        gate.y >= 60 &&
        gate.x <= MAP_SIZE - 60 &&
        gate.y <= MAP_SIZE - 60 &&
        !insideAny(gate, WALLS) &&
        clear(gate, city, WALLS),
    )
    if (gates.length > 0) return gates
  }
  return [{ ...city }]
}

/** Le niveau des monstres à chaque place de départ, calculé une fois. */
const START_LEVELS = GEOGRAPHY.starts.map((start) => levelOf(start))
/** Les places de départ du bord des Marches, où les monstres sont les plus faibles. */
const EDGE_STARTS = GEOGRAPHY.starts.filter((_, i) => START_LEVELS[i] === 1)

/** La place d'une cité qui joue seule : une place du bord des Marches, tirée de la graine de sa partie. */
export function soloStart(seed: number): Point {
  return { ...EDGE_STARTS[Math.floor(hashed(seed | 0, 11) * EDGE_STARTS.length)] }
}

/** Comment on note une place, pour savoir si elle est prise : « x,y ». */
export function placeKey(point: Point): string {
  return `${point.x},${point.y}`
}

/**
 * Une place libre pour une nouvelle cité du monde partagé : parmi les places de départ que personne n'a prises
 * (`taken`, leurs clés : placeKey), celles où les monstres sont les plus faibles (au bord des Marches d'abord, puis
 * de plus en plus près des barrières). Le bord se remplit de proche en proche : la plus proche de `near`, la cité
 * du dernier arrivé (à égalité, la première des places) ; sans personne avant, une place tirée de `seed`. null
 * quand toutes sont prises.
 */
export function freeStart(taken: ReadonlySet<string>, seed: number, near: Point | null = null): Point | null {
  const free = GEOGRAPHY.starts.flatMap((start, i) => (taken.has(placeKey(start)) ? [] : [{ start, level: START_LEVELS[i] }]))
  if (free.length === 0) return null
  const lowest = free.reduce((least, place) => Math.min(least, place.level), Infinity)
  const calm = free.filter((place) => place.level === lowest)
  if (!near) return { ...calm[Math.floor(hashed(seed | 0, 13) * calm.length)].start }
  let best = calm[0]
  let bestGap = Infinity
  for (const place of calm) {
    const away = (place.start.x - near.x) ** 2 + (place.start.y - near.y) ** 2
    if (away < bestGap) {
      best = place
      bestGap = away
    }
  }
  return { ...best.start }
}
