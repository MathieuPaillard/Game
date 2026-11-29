// Les cartes du jeu : où se trouvent les bâtiments de la cité et les camps des alentours,
// et le décor (forêts, montagnes, rivière…). Ce sont des choix d'affichage, pas des règles.

import { BAND_SPOTS, CAMPS, ENCAMPMENT, MOUNTAINS, NODE_SPOTS, WORLD, type BuildingId, type Point } from '../game/config'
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
// La cité, les camps et les endroits où rôdent les bandes sont des règles du jeu (config.ts) :
// le serveur en a besoin pour savoir où marchent les armées. Ici, seulement le décor.

export const WORLD_MAP = { width: WORLD.width, height: WORLD.height, center: WORLD.city }

export const WORLD_DECOR = {
  river: 'M 660 0 C 620 120 540 210 430 250 S 170 330 0 370',
  /** Le pont du chemin qui mène au Nid de la vouivre, là où il franchit la rivière (et son angle, en degrés). */
  bridge: { x: 368, y: 271, angle: 38.9 },
  patches: patches(23, 30, WORLD.width, WORLD.height),
  lake: { cx: 1360, cy: 190, rx: 150, ry: 80 },
  marshes: [
    { cx: 1320, cy: 940, rx: 140, ry: 60 },
    { cx: 1140, cy: 1010, rx: 100, ry: 45 },
    { cx: 1400, cy: 820, rx: 80, ry: 35 },
  ],
  mountains: [
    { x: 1010, y: 330, w: 150, h: 95 },
    { x: 1250, y: 390, w: 170, h: 110 },
    { x: 1180, y: 300, w: 130, h: 80 },
    { x: 190, y: 900, w: 260, h: 210 },
    { x: 440, y: 1080, w: 240, h: 180 },
    { x: 150, y: 1130, w: 220, h: 160 },
    { x: 600, y: 1190, w: 200, h: 130 },
  ] as Mountain[],
  trees: [
    ...scatter(3, 45, 330, 280, 420, 330),
    ...scatter(5, 30, 40, 40, 420, 230),
    ...scatter(9, 20, 900, 700, 260, 180),
    // La région d'au-delà du grand campement.
    ...scatter(11, 45, ENCAMPMENT.barrier.east + 40, 40, WORLD.width - ENCAMPMENT.barrier.east - 80, WORLD.height - 80),
  ]
    .filter(farFrom([WORLD.city, ...CAMPS.map((camp) => camp.position)], 110))
    .filter(farFrom(BAND_SPOTS, 60))
    .filter(farFrom(NODE_SPOTS, 50))
    .sort((a, b) => a.y - b.y),
  /** Les sommets dessinés sur la barrière de montagnes infranchissable. */
  peaks: barrierPeaks(),
}

/**
 * Les sommets de la barrière : en quinconce, partout où le massif les porte entièrement (leur base et
 * leur pointe), du plus haut au plus bas pour que ceux de devant cachent ceux de derrière.
 */
function barrierPeaks(): Mountain[] {
  const inMassif = (point: Point) => MOUNTAINS.some((massif) => inside(point, massif))
  const peaks: Mountain[] = []
  let i = 0
  for (let row = 0, y = 20; y <= WORLD.height + 60; row++, y += 62) {
    for (let x = ENCAMPMENT.barrier.west + 20 + (row % 2) * 40; x <= ENCAMPMENT.barrier.east; x += 80) {
      const peak = { x, y, w: 96 + (i % 3) * 14, h: 70 + (i % 4) * 9 }
      i++
      const corners = [
        { x: peak.x - peak.w / 2 + 8, y: peak.y },
        { x: peak.x + peak.w / 2 - 8, y: peak.y },
        { x: peak.x, y: peak.y - peak.h + 12 },
      ]
      if (corners.every(inMassif)) peaks.push(peak)
    }
  }
  return peaks
}
