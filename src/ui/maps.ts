// Les cartes du jeu : leur décor (forêts, montagnes, rivière…). Ce sont des choix d'affichage, pas des règles
// (la place des bâtiments de la cité, que la partie garde, est dans ../game/layout.ts).

import { BARRIERS, CAMP_KINDS, CIRQUE_WALL, WORLD, ZONES, type BuildingId, type Point, type TerrainId } from '../game/config'
import { ENCAMPMENTS, GEOGRAPHY, MAP_CENTER, MOUNTAINS, regionAt } from '../game/geography'
import { CITY_PLOTS, CITY_SIEGE, CITY_SIZE, CITY_WALL, insideWall, occupant, withinWall } from '../game/layout'
import { insideAny } from '../game/terrain'

export type { Point }

/** Le niveau d'une sorte de camp. */
function campLevel(kind: string): number {
  return CAMP_KINDS.find((def) => def.id === kind)?.level ?? 1
}

/** Un rectangle de la carte, en unités de la carte : par exemple ce que montre l'écran, avec une marge. */
export interface Area {
  left: number
  top: number
  right: number
  bottom: number
}

/**
 * D'où l'on regarde la grande carte : de près (tout), d'assez loin (moins de noms et de détails) ou de très loin (les
 * régions, et ce qui bouge). Voir `lod`, dans WorldMap.
 */
export type Lod = 'near' | 'mid' | 'far'

/** Ce qu'on dessine autour de ce point, jusqu'à cette distance (son nom, son cercle…), touche-t-il la zone ? */
export function inArea(area: Area, x: number, y: number, reach = 0): boolean {
  return x + reach >= area.left && x - reach <= area.right && y + reach >= area.top && y - reach <= area.bottom
}

/** Deux rectangles se touchent-ils ? */
export function overlaps(a: Area, b: Area): boolean {
  return a.left <= b.right && b.left <= a.right && a.top <= b.bottom && b.top <= a.bottom
}

/** Le rectangle qui contient ces points. */
export function boundsOf(points: Point[]): Area {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) }
}

export interface Mountain extends Point {
  /** Largeur de la base et hauteur, en unités de la carte. */
  w: number
  h: number
}

/** Des points répartis « au hasard », mais toujours les mêmes d'une partie à l'autre. */
function scatter(seed: number, count: number, x: number, y: number, w: number, h: number) {
  let s = seed
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647
  return Array.from({ length: count }, () => ({ x: x + random() * w, y: y + random() * h, size: 0.8 + random() * 0.5 }))
}

function farFrom(points: Point[], distance: number) {
  return (p: Point) => points.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > distance)
}

/** Les trois sommets d'une montagne, pour un <polygon>. */
export function mountainPoints(m: Mountain): string {
  return `${m.x - m.w / 2},${m.y} ${m.x},${m.y - m.h} ${m.x + m.w / 2},${m.y}`
}

/** Le versant éclairé d'une montagne. */
export function mountainLight(m: Mountain): string {
  return `${m.x},${m.y - m.h} ${m.x + m.w / 2},${m.y} ${m.x + m.w * 0.08},${m.y}`
}

/** La neige au sommet d'une montagne, avec un bord irrégulier. */
export function mountainSnow(m: Mountain): string {
  const at = (dx: number, dy: number) => `${m.x + m.w * dx},${m.y - m.h * dy}`
  return [at(-0.14, 0.72), at(0, 1), at(0.14, 0.72), at(0.06, 0.65), at(-0.02, 0.71), at(-0.08, 0.64)].join(' ')
}

/** Une tache de terrain, plus claire ou plus sombre que le sol, pour que la campagne ne soit pas unie. */
export interface Patch {
  cx: number
  cy: number
  rx: number
  ry: number
  light: boolean
}

/**
 * Les taches d'un carré de la carte, en deux chemins (les claires, les sombres) : quelques éléments à
 * dessiner plutôt qu'un par tache, ce qui compte quand la carte en montre des centaines.
 */
export interface PatchTile extends Area {
  key: string
  light: string
  dark: string
}

/** Une ellipse, en chemin SVG : deux demi-arcs. */
function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  return `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`
}

/** Les taches regroupées par carrés de ce côté (selon leur milieu), chacun avec le rectangle qu'elles couvrent. */
function patchTiles(all: Patch[], tile: number): PatchTile[] {
  const tiles = new Map<string, Patch[]>()
  for (const patch of all) {
    const key = `${Math.floor(patch.cx / tile)}-${Math.floor(patch.cy / tile)}`
    const list = tiles.get(key)
    if (list) list.push(patch)
    else tiles.set(key, [patch])
  }
  return [...tiles.entries()].map(([key, list]) => ({
    key,
    left: Math.min(...list.map((p) => p.cx - p.rx)),
    top: Math.min(...list.map((p) => p.cy - p.ry)),
    right: Math.max(...list.map((p) => p.cx + p.rx)),
    bottom: Math.max(...list.map((p) => p.cy + p.ry)),
    light: list
      .filter((p) => p.light)
      .map((p) => ellipsePath(p.cx, p.cy, p.rx, p.ry))
      .join(''),
    dark: list
      .filter((p) => !p.light)
      .map((p) => ellipsePath(p.cx, p.cy, p.rx, p.ry))
      .join(''),
  }))
}

/** Des taches de terrain réparties sur toute la carte, toujours les mêmes. */
function patches(seed: number, count: number, width: number, height: number): Patch[] {
  return scatter(seed, count, 0, 0, width, height).map((point, i) => ({
    cx: Math.round(point.x),
    cy: Math.round(point.y),
    rx: Math.round(110 * point.size),
    ry: Math.round(55 * point.size),
    light: i % 2 === 0,
  }))
}

// --- La cité ---

export const CITY_MAP = { ...CITY_SIZE, center: { x: CITY_WALL.cx, y: CITY_WALL.cy } }

/** Un point du mur de l'enceinte, dans cette direction (en tours : 0 à l'est, un quart au sud), `away` plus loin dehors. */
function onWall(turn: number, away = 0): Point {
  const along = (value: number) => Math.sign(value) * Math.abs(value) ** (2 / CITY_WALL.power)
  const angle = turn * 2 * Math.PI
  return {
    x: Math.round(CITY_WALL.cx + (CITY_WALL.rx + away) * along(Math.cos(angle))),
    y: Math.round(CITY_WALL.cy + (CITY_WALL.ry + away) * along(Math.sin(angle))),
  }
}

/** Le tour de l'enceinte, en chemin SVG, `away` plus loin dehors. */
export function wallPath(away = 0): string {
  const points = Array.from({ length: 80 }, (_, i) => onWall(i / 80, away))
  return `M${points.map(({ x, y }) => `${x} ${y}`).join('L')}Z`
}

/** Les montagnes de la cité, à l'est de l'enceinte : le milieu de leur base, sa largeur, et leur hauteur. */
export const CITY_MOUNTAINS: Mountain[] = [
  { x: 1540, y: 230, w: 200, h: 160 },
  { x: 1295, y: 250, w: 170, h: 120 },
  { x: 1405, y: 365, w: 150, h: 140 },
  { x: 1580, y: 490, w: 180, h: 170 },
  { x: 1430, y: 590, w: 150, h: 150 },
  { x: 1570, y: 750, w: 200, h: 140 },
  { x: 1405, y: 830, w: 150, h: 130 },
  { x: 1560, y: 960, w: 170, h: 120 },
]

/** La rivière, au sud : deux courbes de Bézier qui se suivent (le départ, deux points qui tirent la courbe, l'arrivée). */
export const CITY_RIVER: [Point, Point, Point, Point][] = [
  [
    { x: 0, y: 1130 },
    { x: 330, y: 1075 },
    { x: 640, y: 1195 },
    { x: 900, y: 1150 },
  ],
  [
    { x: 900, y: 1150 },
    { x: 1160, y: 1105 },
    { x: 1400, y: 1090 },
    { x: 1700, y: 1150 },
  ],
]

/** Pendant une fête du calendrier, la cité se pare : ses décorations se posent ici, sur l'enceinte et à ses pieds. */
export const CITY_FESTIVE_SPOTS: Point[] = [
  ...[0.07, 0.17, 0.34, 0.44, 0.56, 0.65, 0.85, 0.94].map((turn) => onWall(turn)),
  { x: 640, y: 975 },
  { x: 870, y: 975 },
]

/** Pas d'arbre dans l'enceinte de la cité, ni contre son mur. */
function outsideWall(p: Point) {
  return !withinWall(p, -45, p.y > CITY_WALL.cy ? -75 : -62)
}

/** Ni les pieds dans la rivière : des points le long de son cours. */
const riverPoints = CITY_RIVER.flatMap(([a, b, c, d]) =>
  Array.from({ length: 21 }, (_, i) => {
    const t = i / 20
    const u = 1 - t
    const at = (k: 'x' | 'y') => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]
    return { x: at('x'), y: at('y') }
  }),
)

/** La rivière, en chemin SVG. */
const riverPath = CITY_RIVER.map(([a, b, c, d], i) => `${i ? '' : `M${a.x} ${a.y}`}C${b.x} ${b.y} ${c.x} ${c.y} ${d.x} ${d.y}`).join('')

export const CITY_DECOR = {
  river: riverPath,
  // Les taches du sol de la cité, d'un seul carré.
  patches: patchTiles(patches(17, 28, CITY_SIZE.width, CITY_SIZE.height), CITY_SIZE.width),
  // Les arbres hors de l'enceinte : CityMap ne montre que ceux qui ne gênent aucun bâtiment (`treesAround`).
  trees: [
    ...scatter(7, 90, 15, 50, 470, 1250),
    ...scatter(13, 34, 450, 40, 720, 130),
    ...scatter(11, 30, 560, 1190, 1120, 110),
    ...scatter(23, 14, 1120, 850, 560, 230),
  ]
    .filter(outsideWall)
    .filter(farFrom(riverPoints, 42))
    .filter(farFrom(CITY_MOUNTAINS, 95))
    .filter(farFrom([CITY_SIEGE, CITY_PLOTS.walls], 120))
    .sort((a, b) => a.y - b.y)
    .map((tree, i) => ({ ...tree, icon: i % 3 === 0 ? '🌳' : '🌲' })),
}

/** Les arbres de la cité, sauf ceux qui poussent trop près d'un bâtiment : une clairière s'ouvre autour de chacun. */
export function treesAround(plots: Record<BuildingId, Point>) {
  const clear = farFrom(Object.values(plots), 100)
  return CITY_DECOR.trees.filter(clear)
}

/** Au-delà, un nom déborderait sur celui du bâtiment d'à côté. */
const NAME_LENGTH = 15

/** Le nom d'un bâtiment sous son image : d'un trait, ou sur deux lignes, coupé de préférence avant un petit mot (« de », « à »…). */
export function nameLines(name: string): string[] {
  if (name.length <= NAME_LENGTH) return [name]
  const small = name.search(/ (d’|des? |du |à )/)
  const cut = small > 0 ? small : name.indexOf(' ')
  return cut > 0 ? [name.slice(0, cut), name.slice(cut + 1)] : [name]
}

/** Les champs labourés suivent la Ferme ; un champ qui n'a pas la place ne se montre pas. */
export function fieldsAround(plots: Record<BuildingId, Point>): { x: number; y: number; w: number; h: number }[] {
  const { x, y } = plots.farm
  return [
    { x: x - 100, y: y + 55, w: 120, h: 70 },
    { x: x + 30, y: y + 70, w: 80, h: 55 },
  ].filter((f) => {
    const area = { x: f.x + f.w / 2, y: f.y + f.h / 2, halfWidth: f.w / 2, halfHeight: f.h / 2 }
    return insideWall(area) && !occupant(plots, area, 'farm')
  })
}

// --- Les alentours ---
// La carte commune (geography.ts) : ses barrières de montagnes, ses grands campements et ses camps
// sont des règles du jeu, car le serveur en a besoin pour savoir où marchent les armées. Ici, seulement
// le décor. La carte se centre sur la cité, dont la place est dans la partie.

export const WORLD_MAP = { width: WORLD.width, height: WORLD.height }

/** Une tache de terrain pour cette surface (en unités de la carte au carré), partout sur la carte. */
const PATCH_AREA = 60_000

/** Les sommets des barrières, en quinconce : une rangée tous les PEAK_ROW, un sommet tous les PEAK_STEP. */
const PEAK_ROW = 62
const PEAK_STEP = 80

/**
 * Les sommets des barrières : en quinconce sur toute la carte, partout où les massifs les portent
 * entièrement (leur base et leur pointe), du plus haut au plus bas pour que ceux de devant cachent
 * ceux de derrière. On ne cherche que dans le rectangle de chaque massif.
 */
function barrierPeaks(): Mountain[] {
  const bounds = MOUNTAINS.map(boundsOf)
  const inMassif = (point: Point) => insideAny(point, MOUNTAINS)
  const peaks: Mountain[] = []
  const tried = new Set<number>()
  for (const box of bounds) {
    const firstRow = Math.max(0, Math.ceil((box.top - 20) / PEAK_ROW))
    for (let row = firstRow; 20 + row * PEAK_ROW <= box.bottom; row++) {
      const y = 20 + row * PEAK_ROW
      const shift = (row % 2) * 40
      const firstCol = Math.max(0, Math.ceil((box.left - 20 - shift) / PEAK_STEP))
      for (let col = firstCol; 20 + shift + col * PEAK_STEP <= box.right; col++) {
        // Deux massifs se chevauchent : un même sommet ne s'essaie qu'une fois.
        const key = row * 1000 + col
        if (tried.has(key)) continue
        tried.add(key)
        const n = row * 7 + col
        const peak = { x: 20 + shift + col * PEAK_STEP, y, w: 96 + (n % 3) * 14, h: 70 + (n % 4) * 9 }
        const corners = [
          { x: peak.x - peak.w / 2 + 8, y: peak.y },
          { x: peak.x + peak.w / 2 - 8, y: peak.y },
          { x: peak.x, y: peak.y - peak.h + 12 },
        ]
        if (corners.every(inMassif)) peaks.push(peak)
      }
    }
  }
  return peaks.sort((a, b) => a.y - b.y || a.x - b.x)
}

/**
 * Une rangée de sommets, d'un bout à l'autre de la carte, en trois chemins : la roche, le versant éclairé et
 * la neige. Avec son rectangle, pour ne dessiner que les rangées que montre la carte.
 */
export interface PeakRow extends Area {
  key: number
  rock: string
  light: string
  snow: string
  /** Ses sommets un à un, pour leurs images, de près. */
  peaks: Mountain[]
}

/**
 * Les sommets rangée par rangée, de la plus haute à la plus basse (celles de devant cachent celles de
 * derrière) : trois chemins par rangée plutôt que trois polygones par sommet, soit des milliers d'éléments
 * de moins à dessiner quand on regarde la carte de loin.
 */
function peakRows(peaks: Mountain[]): PeakRow[] {
  const rows = new Map<number, Mountain[]>()
  for (const peak of peaks) {
    const row = rows.get(peak.y)
    if (row) row.push(peak)
    else rows.set(peak.y, [peak])
  }
  return [...rows.entries()]
    .sort(([a], [b]) => a - b)
    .map(([y, row]) => ({
      key: y,
      left: Math.min(...row.map((p) => p.x - p.w / 2)),
      top: y - Math.max(...row.map((p) => p.h)),
      right: Math.max(...row.map((p) => p.x + p.w / 2)),
      bottom: y,
      rock: row.map((p) => `M${mountainPoints(p)}Z`).join(''),
      light: row.map((p) => `M${mountainLight(p)}Z`).join(''),
      snow: row.map((p) => `M${mountainSnow(p)}Z`).join(''),
      peaks: row,
    }))
}

/** Le décor fixe de la grande carte se regroupe par carrés de ce côté (ses taches de terrain). */
const PATCH_TILE = 2000

export const WORLD_DECOR = (() => {
  const peaks = barrierPeaks()
  return {
    /** Les taches de terrain, par carrés. */
    patches: patchTiles(patches(23, Math.round((WORLD.width * WORLD.height) / PATCH_AREA), WORLD.width, WORLD.height), PATCH_TILE),
    /** Les sommets dessinés sur les barrières de montagnes infranchissables, un par un. */
    peaks,
    /** Les mêmes, rangée par rangée, comme on les dessine. */
    peakRows: peakRows(peaks),
  }
})()

// --- Les régions de la grande carte, et leur décor ---

/** Un tour complet, en radians. */
const TURN = 2 * Math.PI

/** Le point à cette distance du centre de la carte, dans cette direction (en tours, 0 à l'est, dans le sens des aiguilles d'une montre). */
function fromCenter(radius: number, turn: number): Point {
  return {
    x: Math.round(MAP_CENTER.x + radius * Math.cos(turn * TURN)),
    y: Math.round(MAP_CENTER.y + radius * Math.sin(turn * TURN)),
  }
}

/** Les points d'un arc autour du centre de la carte, de la direction `from` à `to` (en tours), tous les deux degrés environ. */
function arcPoints(radius: number, from: number, to: number): Point[] {
  const steps = Math.max(1, Math.ceil((to - from) * 180))
  return Array.from({ length: steps + 1 }, (_, i) => fromCenter(radius, from + ((to - from) * i) / steps))
}

/** Plus loin du centre que les coins de la carte : les régions des Marches y vont, et le bord de la carte les coupe. */
const BEYOND_EDGE = Math.ceil((WORLD.width / 2) * Math.SQRT2) + 600

/** Le milieu d'une barrière, que sa chaîne couvre toujours : c'est là que se touchent deux zones. */
function barrierMiddle(barrier: number): number {
  return (BARRIERS[barrier].inner + BARRIERS[barrier].outer) / 2
}

/** Les rayons qui bornent une zone : le milieu de sa barrière intérieure, et celui de sa barrière extérieure (les Marches vont au-delà du bord). */
function zoneRadii(z: number): { inner: number; outer: number } {
  return {
    inner: z < BARRIERS.length ? barrierMiddle(z) : 0,
    outer: z === 0 ? BEYOND_EDGE : barrierMiddle(z - 1),
  }
}

/** Une région de la grande carte : sa forme (une part de l'anneau de sa zone), son terrain, et où écrire son nom. */
export interface RegionShape {
  key: string
  name: string
  zone: string
  terrain: TerrainId
  points: string
  label: Point
}

/**
 * Le nom d'une région s'écrit sous son lieu saint, au milieu de la région : son sanctuaire, son temple,
 * ou l'Autel des Anciens au Cœur (entre les bords de la région, si elle n'en avait pas).
 */
function labelOf(zone: number, region: number, inner: number, outer: number, middle: number): Point {
  const place =
    GEOGRAPHY.places.find((p) => p.zone === zone && p.region === region && (p.kind === 'shrine' || p.kind === 'temple')) ??
    GEOGRAPHY.places.find((p) => p.zone === zone && p.kind === 'altar')
  return place ? { ...place.position } : fromCenter((inner + outer) / 2, middle)
}

/**
 * Chaque région : de la crête qui la borde d'un côté à celle qui la borde de l'autre (leurs lignes de
 * faîte, qui disent à quelle région appartient un endroit), entre les milieux des barrières de sa
 * zone ; les Marches vont au-delà du bord de la carte, qui les coupe. Le Cœur est un disque.
 */
export const REGION_SHAPES: RegionShape[] = ZONES.flatMap((zone, z) => {
  const { inner, outer } = zoneRadii(z)
  const count = zone.regions.length
  const ridges = GEOGRAPHY.ridges.filter((ridge) => ridge.zone === z).sort((a, b) => a.limit - b.limit)
  return zone.regions.map((region, k) => {
    const from = k / count
    const to = (k + 1) / count
    const points =
      count === 1
        ? arcPoints(outer, 0, 1).slice(1)
        : [
            ...ridges[k].line,
            ...arcPoints(outer, from, to),
            ...[...ridges[(k + 1) % count].line].reverse(),
            ...arcPoints(inner, from, to).reverse(),
          ]
    return {
      key: `${zone.id}-${k}`,
      name: region.name,
      zone: zone.name,
      terrain: region.terrain,
      points: points.map((p) => `${p.x},${p.y}`).join(' '),
      label: labelOf(zone.id, k, inner, outer, (from + to) / 2),
    }
  })
})

/**
 * De très loin, chaque camp n'est qu'un point de la couleur de son niveau : tous les camps d'un niveau en un
 * seul chemin, un point par camp (un trait de longueur nulle, aux bouts arrondis), qui garde sa taille à
 * l'écran par son trait.
 */
export function campDots(camps: { kind: string; position: Point }[]): { level: number; d: string }[] {
  return [...new Set(camps.map((camp) => campLevel(camp.kind)))]
    .sort((a, b) => a - b)
    .map((level) => ({
      level,
      d: camps
        .filter((camp) => campLevel(camp.kind) === level)
        .map((camp) => `M${camp.position.x} ${camp.position.y}h0`)
        .join(''),
    }))
}

/** Le décor de la grande carte se calcule par cases carrées de ce côté, la première fois qu'on les regarde. */
export const DECOR_CELL = 500

/**
 * Un élément du décor : un arbre (`w` : son échelle), un bosquet (dessiné d'une pièce, de loin), un
 * champ, une butte, une mare ou des pierres levées (`w` et `h` : sa taille).
 */
export interface DecorItem {
  key: string
  kind: 'tree' | 'grove' | 'crop' | 'mound' | 'pool' | 'stones'
  x: number
  y: number
  w: number
  h: number
  /** L'arbre : 🌲 ou 🌳 (rien pour le reste). */
  icon: string
}

/** Rien du décor ne se pose aussi près d'un lieu saint. (La carte l'écarte aussi des camps, des bandes et des gisements présents.) */
const PLACE_DECOR_CLEAR = 170

/** Un nombre entre 0 et 1, toujours le même pour ces trois entiers : le décor ne change pas d'une visite à l'autre. */
function hash01(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x5bd1e995, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(c + 0x27d4eb2f, 0x165667b1)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
  h ^= h >>> 15
  return (h >>> 0) / 4294967296
}

function gap(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/**
 * Un élément du décor de cette taille (`reach` : son rayon) peut-il se poser là ? Ni dans une montagne
 * ni dans un cirque, ni sur un lieu saint.
 */
function clearFor(point: Point, reach: number): boolean {
  if (point.x < reach || point.y < reach || point.x > WORLD.width - reach || point.y > WORLD.height - reach) return false
  const edges = [
    point,
    { x: point.x - reach, y: point.y },
    { x: point.x + reach, y: point.y },
    { x: point.x, y: point.y - reach },
    { x: point.x, y: point.y + reach },
  ]
  if (edges.some((edge) => insideAny(edge, MOUNTAINS))) return false
  if (ENCAMPMENTS.some((def) => gap(point, def.center) < def.radius + CIRQUE_WALL + reach)) return false
  return !GEOGRAPHY.places.some((place) => gap(point, place.position) < PLACE_DECOR_CLEAR + reach)
}

/** Les chances qu'un élément du décor se trouve là, selon le terrain (aucune dans une barrière). */
const DECOR_CHANCES: Record<'grove' | 'crop' | 'mound' | 'pool' | 'stones' | 'tree', Partial<Record<TerrainId, number>>> = {
  grove: { forest: 0.85, plains: 0.12, hills: 0.12, marsh: 0.15, ancient: 0.1 },
  crop: { plains: 0.6, ancient: 0.15 },
  mound: { hills: 0.8, plains: 0.08 },
  pool: { marsh: 0.8, plains: 0.04, forest: 0.04 },
  stones: { ancient: 0.7, hills: 0.25 },
  tree: { forest: 0.5, plains: 0.4, hills: 0.25, marsh: 0.35, ancient: 0.25 },
}

/** Le décor d'une case : tiré au hasard, mais toujours le même, selon le terrain de chaque endroit. */
function buildDecorCell(i: number, j: number): DecorItem[] {
  const x0 = i * DECOR_CELL
  const y0 = j * DECOR_CELL
  let n = 0
  const rand = () => hash01(i, j, n++)
  const somewhere = () => ({ x: Math.round(x0 + rand() * DECOR_CELL), y: Math.round(y0 + rand() * DECOR_CELL) })
  const items: DecorItem[] = []
  const add = (item: Omit<DecorItem, 'key'>) => items.push({ ...item, key: `${i}-${j}-${items.length}` })
  /** Cet élément est-il là ? Selon le terrain de l'endroit (et un tirage). */
  const present = (kind: keyof typeof DECOR_CHANCES, point: Point, roll: number) => {
    const terrain = regionAt(point).region.terrain
    return roll < (DECOR_CHANCES[kind][terrain] ?? 0) ? terrain : null
  }

  // Les bosquets : nombreux en forêt, rares ailleurs ; de près, leurs arbres un à un.
  for (let g = 0; g < 3; g++) {
    const at = somewhere()
    const roll = rand()
    const radius = Math.round(55 + rand() * 55)
    const trees = 2 + Math.floor(rand() * 2)
    const terrain = present('grove', at, roll)
    if (!terrain || !clearFor(at, radius * 0.6)) continue
    add({ kind: 'grove', x: at.x, y: at.y, w: radius, h: radius, icon: '' })
    const count = terrain === 'forest' ? trees + 2 : trees
    for (let t = 0; t < count; t++) {
      const angle = rand() * TURN
      const distance = Math.sqrt(rand()) * radius
      const point = { x: Math.round(at.x + distance * Math.cos(angle)), y: Math.round(at.y + distance * Math.sin(angle) * 0.7) }
      const size = 0.8 + rand() * 0.45
      const pine = rand() < (terrain === 'forest' ? 0.7 : 0.3)
      if (clearFor(point, 14)) add({ kind: 'tree', x: point.x, y: point.y, w: size, h: size, icon: pine ? '🌲' : '🌳' })
    }
  }
  // Les champs des plaines (et quelques-uns sur les terres anciennes).
  for (let f = 0; f < 2; f++) {
    const at = somewhere()
    const roll = rand()
    const w = Math.round(110 + rand() * 70)
    const h = Math.round(55 + rand() * 35)
    if (present('crop', at, roll) && clearFor(at, w / 2)) add({ kind: 'crop', x: at.x, y: at.y, w, h, icon: '' })
  }
  // Les buttes des collines.
  for (let m = 0; m < 2; m++) {
    const at = somewhere()
    const roll = rand()
    const w = Math.round(80 + rand() * 50)
    const h = Math.round(40 + rand() * 25)
    if (present('mound', at, roll) && clearFor(at, w / 2)) add({ kind: 'mound', x: at.x, y: at.y, w, h, icon: '' })
  }
  // Les mares des marais.
  for (let p = 0; p < 3; p++) {
    const at = somewhere()
    const roll = rand()
    const w = Math.round(45 + rand() * 50)
    if (present('pool', at, roll) && clearFor(at, w)) add({ kind: 'pool', x: at.x, y: at.y, w, h: Math.round(w * 0.45), icon: '' })
  }
  // Les pierres levées des terres anciennes (et des collines).
  {
    const at = somewhere()
    const roll = rand()
    const w = Math.round(50 + rand() * 20)
    const h = Math.round(40 + rand() * 20)
    if (present('stones', at, roll) && clearFor(at, w / 2)) add({ kind: 'stones', x: at.x, y: at.y, w, h, icon: '' })
  }
  // Quelques arbres seuls, un peu partout.
  for (let t = 0; t < 3; t++) {
    const at = somewhere()
    const roll = rand()
    const size = 0.8 + rand() * 0.4
    const pine = rand() < 0.4
    const terrain = present('tree', at, roll)
    if (terrain && clearFor(at, 14))
      add({ kind: 'tree', x: at.x, y: at.y, w: size, h: size, icon: pine || terrain === 'forest' ? '🌲' : '🌳' })
  }
  return items
}

const DECOR_CACHE = new Map<number, DecorItem[]>()

/** Le décor des cases de la grande carte que touche cette zone de la carte (chaque case calculée une seule fois). */
export function decorIn(area: Area): DecorItem[] {
  const items: DecorItem[] = []
  const last = Math.floor((WORLD.width - 1) / DECOR_CELL)
  for (let j = Math.max(0, Math.floor(area.top / DECOR_CELL)); j <= Math.min(last, Math.floor(area.bottom / DECOR_CELL)); j++) {
    for (let i = Math.max(0, Math.floor(area.left / DECOR_CELL)); i <= Math.min(last, Math.floor(area.right / DECOR_CELL)); i++) {
      const id = i * 4096 + j
      let cell = DECOR_CACHE.get(id)
      if (!cell) {
        cell = buildDecorCell(i, j)
        DECOR_CACHE.set(id, cell)
      }
      items.push(...cell)
    }
  }
  return items
}
