// Le territoire des guildes, commun au serveur (qui décide) et au navigateur (qui montre où l'on peut bâtir) :
// les forts et les tours d'une guilde, la terre qu'ils tiennent, où l'on peut en bâtir, et la place libre où la
// cité d'un membre peut se téléporter. Les nombres sont dans config.ts ; le serveur garde les bâtiments.

import {
  FORT_HITS,
  FORT_HIT_GAP_SECONDS,
  FORT_REPAIR_SECONDS,
  GUILD_MAX_TOWERS,
  RESOURCE_IDS,
  STRUCTURES,
  STRUCTURE_CAMP_CLEAR,
  STRUCTURE_CLEAR,
  STRUCTURE_NODE_CLEAR,
  STRUCTURE_SPACING,
  STRUCTURE_START_CLEAR,
  type Point,
  type Resources,
  type StructureDef,
  type StructureKind,
} from './config.ts'
import { GEOGRAPHY, buildableAt, placeKey } from './geography.ts'

/** Un fort ou une tour d'une guilde, sur la carte. */
export interface GuildStructure {
  id: number
  /** La guilde qui l'a bâti. */
  guild: number
  kind: StructureKind
  x: number
  y: number
  startedAt: number
  /** La fin de son chantier : il ne tient sa terre qu'ensuite. */
  endsAt: number
  /** Le fort : les victoires d'autres joueurs qui l'ont entamé, et l'heure de la dernière (il se répare ensuite). */
  hits: number
  hitAt: number
}

export function isStructureKind(value: unknown): value is StructureKind {
  return STRUCTURES.some((def) => def.id === value)
}

export function getStructure(kind: StructureKind): StructureDef {
  return STRUCTURES.find((def) => def.id === kind)!
}

/** Le plus grand rayon d'un bâtiment : jusqu'où regarder autour d'un point pour trouver les territoires qui le touchent. */
export const MAX_STRUCTURE_RADIUS = Math.max(...STRUCTURES.map((def) => def.radius))

function gap(a: Point, b: Point): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2)
}

/** Peut-on bâtir là (sur une terre libre des Marches, à l'écart des places des cités et des endroits où naissent les camps et les gisements) ? */
export function buildable(point: Point): boolean {
  return buildableAt(point, {
    land: STRUCTURE_CLEAR,
    starts: STRUCTURE_START_CLEAR,
    nodes: STRUCTURE_NODE_CLEAR,
    camps: STRUCTURE_CAMP_CLEAR,
  })
}

/**
 * L'endroit où bâtir le plus proche de ce point (lui-même s'il convient), à moins de `reach` : on cherche en cercles
 * de plus en plus grands, tous les 10, dans 24 directions. null s'il n'y en a pas.
 */
export function nearestBuildable(point: Point, reach = 200): Point | null {
  const rounded = { x: Math.round(point.x), y: Math.round(point.y) }
  if (buildable(rounded)) return rounded
  for (let radius = 10; radius <= reach; radius += 10) {
    for (let i = 0; i < 24; i++) {
      // Les directions sans trigonométrie : les mêmes partout (une table de 24 angles, arrondie).
      const [dx, dy] = DIRECTIONS[i]
      const candidate = { x: Math.round(rounded.x + dx * radius), y: Math.round(rounded.y + dy * radius) }
      if (buildable(candidate)) return candidate
    }
  }
  return null
}

/** 24 directions autour d'un point, en tours depuis l'est (cos et sin arrondis au millième, pour que tous les moteurs s'accordent). */
const DIRECTIONS: [number, number][] = Array.from({ length: 24 }, (_, i) => [
  Math.round(Math.cos((i / 24) * 2 * Math.PI) * 1000) / 1000,
  Math.round(Math.sin((i / 24) * 2 * Math.PI) * 1000) / 1000,
])

/** Le bâtiment est-il fini à cette heure ? */
export function standing(structure: GuildStructure, at: number): boolean {
  return structure.endsAt <= at
}

/** Les victoires qui entament encore le fort à cette heure : il en répare une toutes les FORT_REPAIR_SECONDS. */
export function fortHits(structure: Pick<GuildStructure, 'hits' | 'hitAt'>, at: number): number {
  if (structure.hits <= 0) return 0
  const repaired = Math.floor(Math.max(0, at - structure.hitAt) / (FORT_REPAIR_SECONDS * 1000))
  return Math.max(0, structure.hits - repaired)
}

/**
 * Une victoire sur le fort à cette heure : ce qu'il a encaissé ensuite (`hits`), si elle a compté (une seule par
 * FORT_HIT_GAP_SECONDS), et s'il tombe (FORT_HITS).
 */
export function fortStrike(
  structure: Pick<GuildStructure, 'hits' | 'hitAt'>,
  at: number,
): { hits: number; counted: boolean; fell: boolean } {
  const before = fortHits(structure, at)
  const counted = before === 0 || at - structure.hitAt >= FORT_HIT_GAP_SECONDS * 1000
  const hits = counted ? before + 1 : before
  return { hits, counted, fell: hits >= FORT_HITS }
}

/** Une tour de cette guilde tient-elle encore (finie ou en chantier) ? Tant qu'il y en a une, son fort est à l'abri. */
export function fortSheltered(structures: GuildStructure[]): boolean {
  return structures.some((structure) => structure.kind === 'tower')
}

/** Ce point est-il sur la terre que tient ce bâtiment (une fois fini) ? */
export function holds(structure: GuildStructure, point: Point, at: number): boolean {
  return standing(structure, at) && gap(structure, point) <= getStructure(structure.kind).radius
}

/** Ce point est-il sur le territoire que tiennent ces bâtiments (ceux d'une guilde) ? */
export function inTerritory(point: Point, structures: GuildStructure[], at: number): boolean {
  return structures.some((structure) => holds(structure, point, at))
}

/**
 * Bâtir un bâtiment de cette sorte à cet endroit : null si c'est possible, sinon la raison. `own` : les bâtiments de
 * la guilde ; `others` : ceux des autres guildes alentour (finis ou non : deux territoires ne se chevauchent jamais) ;
 * `treasury` : le trésor de la guilde, qui paie.
 */
export function checkStructure(
  kind: StructureKind,
  point: Point,
  own: GuildStructure[],
  others: GuildStructure[],
  treasury: Resources,
  at: number,
): string | null {
  const def = getStructure(kind)
  if (!buildable(point)) {
    return 'On ne bâtit que sur une terre libre des Marches : loin des montagnes, des grands campements, des lieux saints, des places des cités, et des endroits où naissent les camps et les gisements.'
  }
  if (kind === 'fort') {
    if (own.some((structure) => structure.kind === 'fort')) return 'La guilde a déjà son fort.'
  } else {
    if (!own.some((structure) => structure.kind === 'fort')) return 'Bâtis d’abord le fort de la guilde.'
    if (own.filter((structure) => structure.kind === 'tower').length >= GUILD_MAX_TOWERS) {
      return `La guilde a déjà ${GUILD_MAX_TOWERS} tours.`
    }
    if (!inTerritory(point, own, at)) return 'Une tour se bâtit sur le territoire de la guilde (la terre de ses bâtiments finis).'
  }
  if (own.some((structure) => gap(structure, point) < STRUCTURE_SPACING)) return 'Trop près d’un autre bâtiment de la guilde.'
  if (others.some((structure) => gap(structure, point) < def.radius + getStructure(structure.kind).radius)) {
    return 'Trop près du territoire d’une autre guilde.'
  }
  if (RESOURCE_IDS.some((id) => treasury[id] < (def.cost[id] ?? 0))) return 'Le trésor n’a pas de quoi le bâtir.'
  return null
}

/**
 * La place libre du territoire la plus proche de `target`, où la cité d'un membre peut s'installer : une place de
 * départ que tient un bâtiment fini de sa guilde (`own`), et que personne n'a prise (`taken`, leurs clés : placeKey).
 * null quand il n'y en a plus.
 */
export function territoryPlace(target: Point, own: GuildStructure[], taken: ReadonlySet<string>, at: number): Point | null {
  let best: Point | null = null
  let bestGap = Infinity
  for (const start of GEOGRAPHY.starts) {
    if (taken.has(placeKey(start)) || !inTerritory(start, own, at)) continue
    const away = gap(start, target)
    if (away < bestGap) {
      best = start
      bestGap = away
    }
  }
  return best && { ...best }
}
