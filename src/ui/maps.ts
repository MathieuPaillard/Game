// Les cartes du jeu : où se trouvent les bâtiments de la cité et les camps des alentours,
// et le décor (forêts, montagnes, rivière…). Ce sont des choix d'affichage, pas des règles.

import { WORLD, type BuildingId, type Point } from '../game/config'
import { MOUNTAINS } from '../game/geography'
import { inside } from '../game/terrain'

export type { Point }

/** Un rectangle de la carte, en unités de la carte : par exemple ce que montre l'écran, avec une marge. */
export interface Area {
  left: number
  top: number
  right: number
  bottom: number
}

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

export const CITY_MAP = { width: 1400, height: 1000, center: { x: 700, y: 472 } }

export const CITY_PLOTS: Record<BuildingId, Point> = {
  castle: { x: 700, y: 450 },
  barracks: { x: 530, y: 345 },
  academy: { x: 870, y: 345 },
  farm: { x: 500, y: 580 },
  manaWell: { x: 700, y: 615 },
  goldMine: { x: 905, y: 585 },
  sawmill: { x: 340, y: 420 },
  quarry: { x: 1060, y: 440 },
  // La Tour des mages se dresse sur l'enceinte, au nord, au-dessus du Château.
  mageTower: { x: 700, y: 245 },
  // La porte des Remparts s'ouvre au sud, devant l'enceinte.
  walls: { x: 700, y: 760 },
  // L'Aire du dragon domine la cité, au nord, hors de l'enceinte.
  dragonRoost: { x: 560, y: 165 },
  // L'Entrepôt lui fait face, au nord-est, lui aussi hors de l'enceinte.
  warehouse: { x: 840, y: 165 },
  // L'Hôpital, au sud-ouest, près des champs, au calme hors de l'enceinte.
  hospital: { x: 300, y: 610 },
}

/** Dans la cité, on peut aussi toucher la garnison (les troupes au repos) et le quartier des héros. */
export const CITY_SPOTS = {
  garrison: { x: 450, y: 480 },
  heroes: { x: 915, y: 455 },
}

/** L'enceinte de la cité : la Scierie et la Carrière sont dehors, près de la forêt et des montagnes. */
export const CITY_WALL = { cx: 700, cy: 485, rx: 300, ry: 225 }

/** Pendant un siège, les monstres se pressent ici, devant la porte sud, à côté des Remparts. */
export const CITY_SIEGE = { x: 870, y: 790 }

/** Pas d'arbre dans l'enceinte de la cité. */
function outsideWall(p: Point) {
  const { cx, cy, rx, ry } = CITY_WALL
  return ((p.x - cx) / (rx + 40)) ** 2 + ((p.y - cy) / (ry + 40)) ** 2 > 1
}

export const CITY_DECOR = {
  river: 'M 0 800 C 300 740 560 880 780 830 S 1120 760 1400 820',
  patches: patches(17, 18, 1400, 1000),
  fields: [
    { x: 400, y: 635, w: 120, h: 70 },
    { x: 530, y: 650, w: 80, h: 55 },
  ],
  mountains: [
    { x: 1100, y: 270, w: 170, h: 120 },
    { x: 1175, y: 350, w: 150, h: 140 },
    { x: 1185, y: 590, w: 150, h: 150 },
    { x: 1105, y: 710, w: 140, h: 100 },
    { x: 1300, y: 210, w: 200, h: 160 },
    { x: 1330, y: 480, w: 180, h: 170 },
    { x: 1290, y: 740, w: 200, h: 140 },
  ] as Mountain[],
  trees: [
    ...scatter(7, 70, 10, 40, 440, 900),
    ...scatter(13, 30, 450, 20, 640, 130),
    ...scatter(11, 18, 760, 880, 520, 110),
  ]
    .filter(outsideWall)
    .filter(farFrom([CITY_PLOTS.sawmill, CITY_PLOTS.quarry, CITY_PLOTS.dragonRoost, CITY_PLOTS.warehouse, CITY_PLOTS.hospital], 100))
    .sort((a, b) => a.y - b.y),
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
  const inMassif = (point: Point) => MOUNTAINS.some((massif, i) => inArea(bounds[i], point.x, point.y) && inside(point, massif))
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

export const WORLD_DECOR = {
  patches: patches(23, Math.round((WORLD.width * WORLD.height) / PATCH_AREA), WORLD.width, WORLD.height),
  /** Les sommets dessinés sur les barrières de montagnes infranchissables. */
  peaks: barrierPeaks(),
}
