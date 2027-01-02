// Les briques de base des règles : les unités de temps, les ressources et les armées en nombres, les fiches du jeu (bâtiments,
// troupes, monstres…) par leur identifiant, les distances, et le hasard rejouable (random).

import {
  BAND_KINDS,
  BATTLE_ROUND_SECONDS,
  BUILDINGS,
  CAMP_KINDS,
  MONSTERS,
  RACES,
  RESOURCE_IDS,
  TECHS,
  TRIAL_BOOST,
  UNIT_IDS,
  UNITS,
  WORLD_TICK_SECONDS,
  type Army,
  type BandKindDef,
  type BandKindId,
  type BuildingDef,
  type BuildingId,
  type CampId,
  type CampKindDef,
  type CampKindId,
  type EncampmentDef,
  type EncampmentId,
  type MonsterDef,
  type MonsterId,
  type Point,
  type RaceDef,
  type RaceId,
  type Resources,
  type TechDef,
  type TechId,
  type UnitDef,
  type UnitId,
  BOSSES,
  type BossDef,
} from './config.ts'
import { ENCAMPMENTS } from './geography.ts'
import type { Band, Camp, FieldArmy, GameState, ResourceNode, Stats } from './state.ts'

// --- Le temps, les ressources, les armées, et les fiches du jeu par leur identifiant ---

export const SECOND = 1000

export const HOUR = 60 * 60 * SECOND

export const TICK = WORLD_TICK_SECONDS * SECOND

export const ROUND = BATTLE_ROUND_SECONDS * SECOND

/** Un compte à zéro pour chacun de ces identifiants. */
function zeros<K extends string>(ids: K[]): Record<K, number> {
  return Object.fromEntries(ids.map((id) => [id, 0])) as Record<K, number>
}

// Les comptes vides, faits une fois : le monde en demande à chaque seconde, et copier un objet coûte bien moins que le refaire.
const NO_RESOURCES: Resources = zeros(RESOURCE_IDS)
const NO_TROOPS: Army = zeros(UNIT_IDS)

export function emptyResources(): Resources {
  return { ...NO_RESOURCES }
}

export function emptyStats(): Stats {
  return {
    victories: 0,
    bandsDefeated: 0,
    gathered: 0,
    raidsRepelled: 0,
    campsDefeated: {},
    placeVictories: {},
    spellsCast: 0,
    contractsFilled: 0,
    citiesPlundered: 0,
    attacksRepelled: 0,
    scouted: 0,
    healed: 0,
  }
}

export function emptyArmy(): Army {
  return { ...NO_TROOPS }
}

/** Une armée de ces troupes, zéro pour les autres (et pour les sortes de troupes qu'une version plus ancienne ne comptait pas). */
export function armyOf(counts: Partial<Army> = {}): Army {
  return { ...NO_TROOPS, ...counts }
}

export function emptyTechs(): Record<TechId, number> {
  return zeros(TECHS.map((tech) => tech.id))
}

export function armySize(army: Army): number {
  return UNIT_IDS.reduce((sum, id) => sum + army[id], 0)
}

/** Le dragon parti seul : une armée sans aucune troupe (ni héros), où il n'y a que lui. */
export function soloDragon(army: { troops: Army; dragon: boolean }): boolean {
  return army.dragon && UNIT_IDS.every((id) => army.troops[id] === 0)
}

// Les fiches de chaque liste, rangées par identifiant : préparées à la première demande, puis trouvées sans parcourir la liste.
const INDEXES = new WeakMap<object, Map<string, unknown>>()

/** La fiche de cet identifiant, dans une liste de config.ts (une liste qui ne change jamais). */
export function byId<T extends { id: string }>(list: T[], id: string): T {
  let index = INDEXES.get(list) as Map<string, T> | undefined
  if (!index) {
    index = new Map(list.map((item) => [item.id, item]))
    INDEXES.set(list, index)
  }
  const item = index.get(id)
  if (!item) throw new Error(`Identifiant inconnu : ${id}`)
  return item
}

export function getBuilding(id: BuildingId): BuildingDef {
  return byId(BUILDINGS, id)
}

export function getRace(id: RaceId): RaceDef {
  return byId(RACES, id)
}

export function getTech(id: TechId): TechDef {
  return byId(TECHS, id)
}

export function getUnit(id: UnitId): UnitDef {
  return byId(UNITS, id)
}

export function getMonster(id: MonsterId): MonsterDef {
  return byId(MONSTERS, id)
}

/** Un camp de la carte, s'il est encore là. */
export function getCamp(state: GameState, id: CampId): Camp | undefined {
  return state.camps.find((camp) => camp.id === id)
}

/** Une sorte de camp : son nom, son niveau, ses défenseurs et son butin. */
export function getCampKind(id: CampKindId): CampKindDef {
  return byId(CAMP_KINDS, id)
}

/** Le boss que montre cette bande, ou ce monstre ; undefined pour tous les autres. */
export function bossOf(id: BandKindId | MonsterId): BossDef | undefined {
  return BOSSES.find((boss) => boss.id === id)
}

export function getBandKind(id: BandKindId): BandKindDef {
  return byId(BAND_KINDS, id)
}

export function getEncampment(id: EncampmentId): EncampmentDef {
  return byId(ENCAMPMENTS, id)
}

/** La bande qui porte ce numéro, si elle est toujours sur la carte. */
export function getBand(state: GameState, id: number): Band | undefined {
  return state.bands.find((band) => band.id === id)
}

/** L'armée qui porte ce numéro, si elle est toujours dehors. */
export function getArmy(state: GameState, id: number): FieldArmy | undefined {
  return state.armies.find((army) => army.id === id)
}

/** Le gisement qui porte ce numéro, s'il n'est pas épuisé. */
export function getNode(state: GameState, id: number): ResourceNode | undefined {
  return state.nodes.find((node) => node.id === id)
}

/** Deux groupes de troupes réunis. */
export function addArmies(a: Army, b: Army): Army {
  const sum = emptyArmy()
  for (const id of UNIT_IDS) sum[id] = a[id] + b[id]
  return sum
}

export function updateArmy(state: GameState, army: FieldArmy): GameState {
  return { ...state, armies: state.armies.map((a) => (a.id === army.id ? army : a)) }
}

export function removeArmy(state: GameState, id: number): GameState {
  return { ...state, armies: state.armies.filter((a) => a.id !== id) }
}

/** Le mode d'essai multiplie l'attaque et la vie des troupes du joueur (et de son dragon). */
export function trialBoost(state: GameState): number {
  return state.trial ? TRIAL_BOOST : 1
}

/**
 * Partage `amount` entre plusieurs parts, selon leurs poids : des nombres entiers, qui font bien
 * `amount` au total (les plus gros restes reçoivent une unité de plus ; à égalité, le premier).
 */
export function apportion(amount: number, weights: number[]): number[] {
  const whole = Math.round(amount)
  const sum = weights.reduce((a, b) => a + b, 0)
  if (sum <= 0 || whole <= 0) return weights.map(() => 0)
  const exact = weights.map((weight) => (whole * weight) / sum)
  const parts = exact.map((share) => Math.floor(share + 1e-9))
  let left = whole - parts.reduce((a, b) => a + b, 0)
  const order = exact.map((share, i) => ({ i, rest: share - parts[i] })).sort((a, b) => b.rest - a.rest || a.i - b.i)
  for (const { i } of order) {
    if (left <= 0) break
    parts[i]++
    left--
  }
  return parts
}

// --- Le hasard rejouable ---

/**
 * Un tirage au hasard, mais reproductible : la même graine donne toujours le même nombre.
 * La graine est gardée dans la partie : le navigateur et le serveur tirent donc les mêmes
 * nombres, et la partie avance de la même façon d'un coup ou seconde par seconde.
 * Renvoie un nombre entre 0 (compris) et 1 (exclu), et la graine suivante (algorithme mulberry32).
 */
export function random(seed: number): { value: number; seed: number } {
  const next = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(next ^ (next >>> 15), next | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, seed: next }
}

/** Tire plusieurs nombres au hasard d'un coup, et renvoie la graine suivante. */
export function draws(seed: number, count: number): { values: number[]; seed: number } {
  const values: number[] = []
  let current = seed
  for (let i = 0; i < count; i++) {
    const result = random(current)
    values.push(result.value)
    current = result.seed
  }
  return { values, seed: current }
}

// --- La carte : distances et chemins en ligne droite ---

export function distance(a: Point, b: Point): number {
  // Math.sqrt donne exactement le même résultat sur tous les navigateurs (ce n'est pas le cas de Math.hypot).
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.sqrt(dx * dx + dy * dy)
}

/** Le point situé à la fraction `t` (de 0 à 1) du chemin de `from` à `to`. */
export function along(from: Point, to: Point, t: number): Point {
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
}

/** La distance entre un point et le segment qui va de `a` à `b`. */
export function distanceToSegment(point: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length2 = dx * dx + dy * dy
  const t = length2 === 0 ? 0 : Math.min(1, Math.max(0, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length2))
  return distance(point, along(a, b, t))
}
