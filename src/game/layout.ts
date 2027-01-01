// Le plan de la cité : où se dresse chaque bâtiment, et où l'on peut en poser un. Les règles le connaissent (et pas
// seulement l'affichage) parce que la partie garde les places choisies par le joueur, et que le serveur les vérifie.

import { BUILDINGS, type BuildingId, type Point } from './config.ts'
import type { Check, GameState } from './state.ts'
import { getBuilding } from './basics.ts'

/** La taille de la carte de la cité, en unités de la carte. */
export const CITY_SIZE = { width: 1700, height: 1330 }

/**
 * L'enceinte de la cité : son milieu, et la moitié de sa largeur et de sa hauteur. Entre l'ellipse (`power` 2) et le
 * rectangle arrondi : il y a de la place dans ses coins. Tous les bâtiments tiennent dedans ; les Remparts en gardent la porte.
 */
export const CITY_WALL = { cx: 760, cy: 560, rx: 520, ry: 385, power: 2.3 }

/** La place de départ de chaque bâtiment : celle qu'il garde tant que le joueur ne l'a pas déplacé. */
export const CITY_PLOTS: Record<BuildingId, Point> = {
  castle: { x: 760, y: 570 },
  // Au nord, l'Aire du dragon, la Tour des mages et l'Entrepôt.
  dragonRoost: { x: 610, y: 300 },
  mageTower: { x: 760, y: 300 },
  warehouse: { x: 910, y: 300 },
  guildHall: { x: 435, y: 440 },
  barracks: { x: 595, y: 440 },
  academy: { x: 925, y: 440 },
  // La Carrière et la Mine d'or à l'est, du côté des montagnes ; la Scierie et les éclaireurs à l'ouest, du côté de la forêt.
  quarry: { x: 1085, y: 440 },
  scoutRelay: { x: 360, y: 580 },
  goldMine: { x: 1160, y: 580 },
  sawmill: { x: 435, y: 725 },
  manaWell: { x: 760, y: 745 },
  forge: { x: 600, y: 725 },
  farm: { x: 925, y: 725 },
  hospital: { x: 1085, y: 725 },
  // La porte des Remparts s'ouvre au sud, dans l'enceinte.
  walls: { x: 760, y: 945 },
}

/** Dans la cité, on peut aussi toucher la garnison (les troupes au repos) et le quartier des héros : ils ne bougent pas. */
export const CITY_SPOTS = {
  garrison: { x: 515, y: 575 },
  heroes: { x: 1005, y: 575 },
}

/** Pendant un siège, les monstres se pressent ici, devant la porte sud, à côté des Remparts. */
export const CITY_SIEGE = { x: 915, y: 1025 }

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

const SPOTS: (Footprint & { name: string })[] = [
  { ...CITY_SPOTS.garrison, halfWidth: 45, halfHeight: 40, name: 'la garnison' },
  { ...CITY_SPOTS.heroes, halfWidth: 45, halfHeight: 40, name: 'le quartier des héros' },
]

function overlap(a: Footprint, b: Footprint): boolean {
  return Math.abs(a.x - b.x) < a.halfWidth + b.halfWidth && Math.abs(a.y - b.y) < a.halfHeight + b.halfHeight
}

/** Ce point est-il dans l'enceinte, à cette distance au moins du mur ? (Une distance négative : ou un peu dehors.) */
export function withinWall(at: Point, gapX = 0, gapY = gapX): boolean {
  const { cx, cy, rx, ry, power } = CITY_WALL
  return (Math.abs(at.x - cx) / (rx - gapX)) ** power + (Math.abs(at.y - cy) / (ry - gapY)) ** power <= 1
}

/** Ce qu'on laisse entre un terrain et le mur : le mur est épais, et au sud il monte devant ce qui est derrière lui. */
const WALL_GAP = { x: 30, y: 40 }

/** Le pas de la grille où l'on cherche une place libre à un nouveau bâtiment. */
const NEWCOMER_STEP = 10

/** Ce terrain tient-il tout entier dans l'enceinte ? */
export function insideWall({ x, y, halfWidth, halfHeight }: Footprint): boolean {
  return [-1, 1].every((i) => [-1, 1].every((j) => withinWall({ x: x + i * halfWidth, y: y + j * halfHeight }, WALL_GAP.x, WALL_GAP.y)))
}

/** Où se dresse chaque bâtiment dans cette cité : à la place choisie par le joueur, sinon à celle de départ. */
export function cityPlots(state: Pick<GameState, 'plots'>): Record<BuildingId, Point> {
  return { ...CITY_PLOTS, ...state.plots }
}

/** Ce qui occupe déjà ce terrain (un bâtiment autre que `except`, la garnison, les héros), ou null s'il est libre. */
export function occupant(plots: Record<BuildingId, Point>, area: Footprint, except?: BuildingId): string | null {
  // Un bâtiment pas encore construit garde sa place : on la voit en transparence, et elle se déplace aussi.
  const building = BUILDINGS.find((other) => other.id !== except && overlap(area, footprint(other.id, plots[other.id])))
  if (building) return `un autre bâtiment (${building.name})`
  const spot = SPOTS.find((other) => overlap(area, other))
  return spot?.name ?? null
}

/** Un bâtiment qu'on peut déplacer : tous, sauf les Remparts, qui gardent la porte de l'enceinte. */
export function movable(id: BuildingId): boolean {
  return id !== 'walls'
}

/** Peut-on poser ce bâtiment ici ? Sinon, pourquoi ? */
export function checkArrange(state: GameState, id: BuildingId, at: Point): Check {
  if (!movable(id)) return { ok: false, reason: `${getBuilding(id).name} : ils gardent la porte de l’enceinte et ne se déplacent pas` }
  const area = footprint(id, at)
  if (!insideWall(area)) return { ok: false, reason: 'Les bâtiments se dressent à l’intérieur de l’enceinte' }
  const taken = occupant(cityPlots(state), area, id)
  return taken ? { ok: false, reason: `Pas assez de place ici : il y a ${taken}` } : { ok: true }
}

/**
 * Les places d'une partie enregistrée : seulement des bâtiments connus, qu'on peut déplacer, et qui tiennent dans
 * l'enceinte sans se chevaucher. Un bâtiment dont la place ne convient plus (on a pu bâtir hors de l'enceinte, autrefois)
 * retrouve celle de départ.
 */
export function restorePlots(saved: unknown): GameState['plots'] {
  const plots: GameState['plots'] = {}
  if (typeof saved !== 'object' || saved === null) return plots
  for (const { id } of BUILDINGS) {
    const at = (saved as Partial<Record<BuildingId, Partial<Point> | null>>)[id]
    // NaN et les infinis ne passent pas insideWall ; un texte, lui, se comparerait comme un nombre.
    if (!movable(id) || typeof at?.x !== 'number' || typeof at.y !== 'number') continue
    const point = { x: at.x, y: at.y }
    if (insideWall(footprint(id, point))) plots[id] = point
  }
  // Une cité aménagée avant la Forge a pu prendre la place de celle-ci : on vérifie d'abord les autres, sans elle.
  if (!plots.forge) {
    backHome(plots, 'forge')
    Object.assign(plots, settleNewcomer(plots, 'forge'))
  }
  backHome(plots)
  return plots
}

/**
 * Un bâtiment rendu à sa place de départ peut en gêner un autre, qui retrouve alors la sienne : on recommence jusqu'à ce
 * que tout tienne. Les places de départ, elles, ne se gênent jamais. `without` : un bâtiment dont on ne tient pas compte.
 */
function backHome(plots: GameState['plots'], without?: BuildingId): void {
  let blocked: BuildingId | undefined
  do {
    const places = cityPlots({ plots })
    if (without) places[without] = { x: Infinity, y: Infinity }
    blocked = BUILDINGS.find(({ id }) => plots[id] && occupant(places, footprint(id, plots[id]), id))?.id
    if (blocked) delete plots[blocked]
  } while (blocked)
}

/**
 * Un bâtiment apparu dans le jeu après que le joueur a aménagé sa cité (la Forge) : si sa place de départ est prise, il
 * s'installe à la place libre la plus proche, et rien de ce que le joueur a posé ne bouge. `plots` : les places choisies.
 */
function settleNewcomer(plots: GameState['plots'], id: BuildingId): GameState['plots'] {
  const home = CITY_PLOTS[id]
  const places = cityPlots({ plots })
  if (!occupant(places, footprint(id, home), id)) return plots
  let best: Point | null = null
  const away = (at: Point) => (at.x - home.x) ** 2 + (at.y - home.y) ** 2
  for (let x = 0; x <= CITY_SIZE.width; x += NEWCOMER_STEP) {
    for (let y = 0; y <= CITY_SIZE.height; y += NEWCOMER_STEP) {
      const at = { x, y }
      if (best && away(at) >= away(best)) continue
      if (insideWall(footprint(id, at)) && !occupant(places, footprint(id, at), id)) best = at
    }
  }
  return best ? { ...plots, [id]: best } : plots
}
