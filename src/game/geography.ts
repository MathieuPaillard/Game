// La géographie de la carte commune : ses zones en anneaux, leurs régions et leurs terrains, les
// barrières de montagnes et leurs passages (chacun gardé par un grand campement), les places de départ
// des cités et les lieux saints. Tout se calcule à partir des chiffres de config.ts, toujours de la
// même façon : les coins des montagnes et les places sont arrondis à l'unité, pour que tous les
// navigateurs et le serveur aient exactement la même carte.
//
// Les directions se comptent en tours, vues du centre de la carte : 0 à l'est, 0,25 au sud, 0,5 à
// l'ouest, 0,75 au nord (dans le sens des aiguilles d'une montre, comme les places autour d'une cible).

import {
  BARRIERS,
  CIRQUE_SIDES,
  CIRQUE_WALL,
  GREAT_TEMPLES,
  GREAT_TEMPLE_RING,
  MAP_SIZE,
  SHRINE_KINDS,
  SHRINE_RING,
  START_CLEAR,
  START_INNER,
  START_JITTER,
  START_MARGIN,
  START_SPACING,
  TEMPLE_RING,
  ZONES,
  type Point,
  type RegionDef,
  type ShrineKindId,
} from './config.ts'
import type { Polygon } from './terrain.ts'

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

/** La distance au centre de la carte (Math.sqrt : le même résultat partout). */
export function radiusOf(point: Point): number {
  const dx = point.x - MAP_CENTER.x
  const dy = point.y - MAP_CENTER.y
  return Math.sqrt(dx * dx + dy * dy)
}

// --- Les zones et leurs régions ---

/** Les rayons qui bornent une zone (la zone extérieure va jusqu'au bord de la carte). */
export function zoneBounds(zone: number): { inner: number; outer: number } {
  const i = ZONES.findIndex((z) => z.id === zone)
  return {
    inner: i < BARRIERS.length ? BARRIERS[i].outer : 0,
    outer: i === 0 ? Infinity : BARRIERS[i - 1].inner,
  }
}

/** La zone d'un point (1 pour les Marches… jusqu'au Cœur), ou null dans l'anneau d'une barrière. */
export function zoneAt(point: Point): number | null {
  const radius = radiusOf(point)
  for (const zone of ZONES) {
    const { inner, outer } = zoneBounds(zone.id)
    if (radius >= inner && radius <= outer) return zone.id
  }
  return null
}

/**
 * Les limites des régions d'une zone : un point (arrondi) dans la direction où commence chacune. On
 * compare un point à ces limites sans trigonométrie (de quel côté de chaque limite il se trouve), pour
 * que tout le monde le range dans la même région.
 */
const LIMITS: Point[][] = ZONES.map((zone) =>
  zone.regions.map((_, k) => around(MAP_CENTER, 1000, k / zone.regions.length)),
)

/** De quel côté de la direction du centre vers `limit` se trouve `point` : positif dans le sens des aiguilles d'une montre. */
function turnFrom(limit: Point, point: Point): number {
  return (limit.x - MAP_CENTER.x) * (point.y - MAP_CENTER.y) - (limit.y - MAP_CENTER.y) * (point.x - MAP_CENTER.x)
}

/** La région d'un point dans sa zone (son numéro et sa définition), ou null dans une barrière. */
export function regionAt(point: Point): { zone: number; index: number; region: RegionDef } | null {
  const zone = zoneAt(point)
  if (zone === null) return null
  const z = ZONES.findIndex((def) => def.id === zone)
  const regions = ZONES[z].regions
  if (regions.length === 1) return { zone, index: 0, region: regions[0] }
  const limits = LIMITS[z]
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

/** Le rayon du milieu d'une barrière. */
function middleOf(barrier: number): number {
  return (BARRIERS[barrier].inner + BARRIERS[barrier].outer) / 2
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
  const gate = [around(center, radius, a), around(center, radius, b), around(center, radius + GATE_DEPTH, b), around(center, radius + GATE_DEPTH, a)]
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

/**
 * Une barrière : un anneau de montagnes, coupé à chaque passage, où se dresse le cirque d'un grand
 * campement. Chaque morceau d'anneau s'arrête dans le mur d'un cirque, pour que la barrière reste
 * fermée ailleurs qu'à ses portes.
 */
function buildBarrier(barrier: number): { passes: Pass[]; mountains: Polygon[] } {
  const { inner, outer, passes: count, cirque } = BARRIERS[barrier]
  const built = Array.from({ length: count }, (_, i) => buildPass(barrier, i))
  // L'écart laissé de part et d'autre d'un passage, en tours : jusqu'au milieu du mur de son cirque.
  const gap = (cirque + CIRQUE_WALL / 2) / (TURN * middleOf(barrier))
  const segments: Polygon[] = []
  for (let i = 0; i < count; i++) {
    const from = passAngle(barrier, i) + gap
    const to = passAngle(barrier, i + 1) - gap
    segments.push([...arc(MAP_CENTER, outer, from, to), ...arc(MAP_CENTER, inner, from, to).reverse()])
  }
  return { passes: built.map((b) => b.pass), mountains: [...segments, ...built.flatMap((b) => b.walls)] }
}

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
function buildStarts(passes: Pass[], places: Place[]): Point[] {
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
      starts.push(point)
    }
  }
  return starts
}

// --- La carte ---

export interface Geography {
  size: number
  center: Point
  /** Les montagnes : les anneaux des barrières et les murs des cirques. */
  mountains: Polygon[]
  /** Les passages, de la barrière extérieure à l'intérieure. */
  passes: Pass[]
  /** Les places de départ des cités. */
  starts: Point[]
  /** Les lieux saints. */
  places: Place[]
}

function buildGeography(): Geography {
  const barriers = BARRIERS.map((_, i) => buildBarrier(i))
  const passes = barriers.flatMap((b) => b.passes)
  const places = buildPlaces()
  return {
    size: MAP_SIZE,
    center: { ...MAP_CENTER },
    mountains: barriers.flatMap((b) => b.mountains),
    passes,
    starts: buildStarts(passes, places),
    places,
  }
}

/** La carte commune, calculée une fois. */
export const GEOGRAPHY: Geography = buildGeography()
