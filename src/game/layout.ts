// Le plan de la cité : où se dresse chaque bâtiment, et où l'on peut en poser un. Les règles le connaissent (et pas
// seulement l'affichage) parce que la partie garde les places choisies par le joueur, et que le serveur les vérifie.

import { BUILDINGS, type BuildingId, type Point } from './config.ts'
import type { Check, GameState } from './state.ts'
import { getBuilding } from './basics.ts'

/** La taille de la carte de la cité, en unités de la carte. */
export const CITY_SIZE = { width: 1400, height: 1000 }

/** La place de départ de chaque bâtiment : celle qu'il garde tant que le joueur ne l'a pas déplacé. */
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
  // La Maison de la guilde, à l'ouest, au-delà de la Scierie.
  guildHall: { x: 200, y: 290 },
  // Le Relais des éclaireurs, tout à l'ouest, à l'orée de la forêt, d'où partent les chemins vers la grande carte.
  scoutRelay: { x: 150, y: 470 },
}

/** Dans la cité, on peut aussi toucher la garnison (les troupes au repos) et le quartier des héros : ils ne bougent pas. */
export const CITY_SPOTS = {
  garrison: { x: 450, y: 480 },
  heroes: { x: 915, y: 455 },
}

/** Pendant un siège, les monstres se pressent ici, devant la porte sud, à côté des Remparts. */
export const CITY_SIEGE = { x: 870, y: 790 }

/** Les montagnes de la cité : le milieu de leur base, sa largeur, et leur hauteur. */
export const CITY_MOUNTAINS: (Point & { w: number; h: number })[] = [
  { x: 1100, y: 270, w: 170, h: 120 },
  { x: 1175, y: 350, w: 150, h: 140 },
  { x: 1185, y: 590, w: 150, h: 150 },
  { x: 1105, y: 710, w: 140, h: 100 },
  { x: 1300, y: 210, w: 200, h: 160 },
  { x: 1330, y: 480, w: 180, h: 170 },
  { x: 1290, y: 740, w: 200, h: 140 },
]

/** La rivière, au sud : trois courbes de Bézier qui se suivent (le départ, deux points qui tirent la courbe, l'arrivée). */
export const CITY_RIVER: [Point, Point, Point, Point][] = [
  [
    { x: 0, y: 800 },
    { x: 300, y: 740 },
    { x: 560, y: 880 },
    { x: 780, y: 830 },
  ],
  [
    { x: 780, y: 830 },
    { x: 1000, y: 780 },
    { x: 1120, y: 760 },
    { x: 1400, y: 820 },
  ],
]

/** Un rectangle du plan, par son milieu et la moitié de ses côtés. */
export interface Footprint extends Point {
  halfWidth: number
  halfHeight: number
}

/** Le terrain qu'occupe un bâtiment posé là, son nom compris : deux bâtiments ne se chevauchent jamais. */
export function footprint(id: BuildingId, at: Point): Footprint {
  // Le Château est plus grand que les autres.
  return id === 'castle' ? { ...at, halfWidth: 85, halfHeight: 80 } : { ...at, halfWidth: 65, halfHeight: 60 }
}

/** Un bâtiment reste à cette distance du bord de la carte. */
const EDGE = { x: 80, y: 60, bottom: 100 }

/** La rivière, en petits morceaux qui se touchent. */
const RIVER: Footprint[] = CITY_RIVER.flatMap(([a, b, c, d]) =>
  Array.from({ length: 41 }, (_, i) => {
    const t = i / 40
    const u = 1 - t
    const at = (k: 'x' | 'y') => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]
    return { x: at('x'), y: at('y'), halfWidth: 14, halfHeight: 28 }
  }),
)

/** Une montagne est pointue : on peut bâtir contre ses pentes, pas contre le coin de sa base. */
const PEAKS: Footprint[] = CITY_MOUNTAINS.map((m) => ({ x: m.x, y: m.y - m.h / 2, halfWidth: m.w * 0.35, halfHeight: m.h / 2 }))

const SPOTS: (Footprint & { name: string })[] = [
  { ...CITY_SPOTS.garrison, halfWidth: 45, halfHeight: 40, name: 'la garnison' },
  { ...CITY_SPOTS.heroes, halfWidth: 45, halfHeight: 40, name: 'le quartier des héros' },
  { ...CITY_SIEGE, halfWidth: 80, halfHeight: 60, name: 'la porte sud' },
]

function overlap(a: Footprint, b: Footprint): boolean {
  return Math.abs(a.x - b.x) < a.halfWidth + b.halfWidth && Math.abs(a.y - b.y) < a.halfHeight + b.halfHeight
}

/** Où se dresse chaque bâtiment dans cette cité : à la place choisie par le joueur, sinon à celle de départ. */
export function cityPlots(state: Pick<GameState, 'plots'>): Record<BuildingId, Point> {
  return { ...CITY_PLOTS, ...state.plots }
}

/** Ce qui occupe déjà ce terrain (un bâtiment autre que `except`, la rivière…), ou null s'il est libre. */
export function occupant(plots: Record<BuildingId, Point>, area: Footprint, except?: BuildingId): string | null {
  // Un bâtiment pas encore construit garde sa place : on la voit en transparence, et elle se déplace aussi.
  const building = BUILDINGS.find((other) => other.id !== except && overlap(area, footprint(other.id, plots[other.id])))
  if (building) return `un autre bâtiment (${building.name})`
  const spot = SPOTS.find((other) => overlap(area, other))
  if (spot) return spot.name
  if (RIVER.some((piece) => overlap(area, piece))) return 'la rivière'
  if (PEAKS.some((peak) => overlap(area, peak))) return 'les montagnes'
  return null
}

/** Un bâtiment qu'on peut déplacer : tous, sauf les Remparts, qui gardent la porte de l'enceinte. */
export function movable(id: BuildingId): boolean {
  return id !== 'walls'
}

/** Ce point est-il sur la carte de la cité, assez loin du bord ? */
export function onCityMap(at: Point): boolean {
  return at.x >= EDGE.x && at.x <= CITY_SIZE.width - EDGE.x && at.y >= EDGE.y && at.y <= CITY_SIZE.height - EDGE.bottom
}

/** Peut-on poser ce bâtiment ici ? Sinon, pourquoi ? */
export function checkArrange(state: GameState, id: BuildingId, at: Point): Check {
  if (!movable(id)) return { ok: false, reason: `${getBuilding(id).name} : ils gardent la porte sud et ne se déplacent pas` }
  if (!onCityMap(at)) return { ok: false, reason: 'Trop près du bord de la carte' }
  const taken = occupant(cityPlots(state), footprint(id, at), id)
  return taken ? { ok: false, reason: `Pas assez de place ici : il y a ${taken}` } : { ok: true }
}

/** Les places d'une partie enregistrée : seulement des bâtiments connus, qu'on peut déplacer, sur la carte. */
export function restorePlots(saved: unknown): GameState['plots'] {
  const plots: GameState['plots'] = {}
  if (typeof saved !== 'object' || saved === null) return plots
  for (const { id } of BUILDINGS) {
    const at = (saved as Partial<Record<BuildingId, Partial<Point> | null>>)[id]
    // NaN et les infinis ne passent pas onCityMap ; un texte, lui, se comparerait comme un nombre.
    if (!movable(id) || typeof at?.x !== 'number' || typeof at.y !== 'number') continue
    const point = { x: at.x, y: at.y }
    if (onCityMap(point)) plots[id] = point
  }
  return plots
}
