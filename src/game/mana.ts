// Le mana des lanceurs de sorts : ce qu'en ont la garnison, les armées et les bandes, comment il remonte, et ce que coûte
// un sort en bataille.

import {
  MANA_MAX,
  MANA_PER_ROUND,
  MANA_REFILL_SECONDS,
  MONSTERS,
  STAFF_ATTACK,
  UNITS,
  type Army,
  type MonsterId,
  type UnitId,
} from './config.ts'
import type { GameState, ManaPool, Monsters } from './state.ts'
import { addArmies, SECOND } from './basics.ts'

// --- Le mana des lanceurs de sorts ---

/** Les troupes qui lancent des sorts : les soigneurs, les Mages et les Arcanistes, à tous leurs rangs. */
export const CASTER_IDS: UnitId[] = UNITS.filter((unit) => unit.spellCost !== undefined).map((unit) => unit.id)

/** Les monstres qui lancent des sorts. */
const MONSTER_CASTERS: MonsterId[] = MONSTERS.filter((monster) => monster.spellCost !== undefined).map((monster) => monster.id)

/** Un groupe dont tous les lanceurs de sorts sont au plein, à l'instant `at`. */
export function fullMana<K extends string = UnitId>(at: number): ManaPool<K> {
  return { points: {}, at }
}

/**
 * Les points de mana de chaque lanceur de sorts de cette sorte, à l'instant `at` : hors combat, ils
 * remontent d'eux-mêmes (MANA_MAX en MANA_REFILL_SECONDS), sans dépasser le plein.
 */
export function manaAt<K extends string>(pool: ManaPool<K>, id: K, at: number): number {
  const points = pool.points[id]
  if (points === undefined) return MANA_MAX
  const rested = (MANA_MAX * Math.max(0, at - pool.at)) / (MANA_REFILL_SECONDS * SECOND)
  return Math.min(MANA_MAX, points + rested)
}

/** Le mana de ces sortes de lanceurs seulement (pour les survivants d'une mêlée). */
export function keepMana<K extends string>(mana: Partial<Record<K, number>>, ids: K[]): Partial<Record<K, number>> {
  const kept: Partial<Record<K, number>> = {}
  for (const id of ids) {
    const value = mana[id]
    if (value !== undefined) kept[id] = value
  }
  return kept
}

/** Le mana de ces sortes de lanceurs à l'instant `at` (celles qui sont au plein n'y figurent pas). */
export function manaNow<K extends string>(pool: ManaPool<K>, ids: K[], at: number): Partial<Record<K, number>> {
  const points: Partial<Record<K, number>> = {}
  for (const id of ids) {
    const value = manaAt(pool, id, at)
    if (value < MANA_MAX) points[id] = value
  }
  return points
}

/** Les lanceurs de sorts présents dans ces troupes. */
export function castersIn(troops: Army): UnitId[] {
  return CASTER_IDS.filter((id) => troops[id] > 0)
}

/** Les monstres lanceurs de sorts présents parmi ces monstres. */
export function monsterCastersIn(monsters: Monsters): MonsterId[] {
  return MONSTER_CASTERS.filter((id) => (monsters[id] ?? 0) > 0)
}

/**
 * Deux groupes de troupes réunis (une armée qui rentre à la cité, des troupes entraînées ou soignées
 * qui rejoignent la garnison) : les lanceurs de chaque sorte se partagent leur mana, selon leurs nombres.
 */
export function mergeMana(a: ManaPool, aTroops: Army, b: ManaPool, bTroops: Army, at: number): ManaPool {
  const points: Partial<Record<UnitId, number>> = {}
  for (const id of CASTER_IDS) {
    const count = aTroops[id] + bTroops[id]
    if (count <= 0) continue
    const value = (aTroops[id] * manaAt(a, id, at) + bTroops[id] * manaAt(b, id, at)) / count
    if (value < MANA_MAX) points[id] = value
  }
  return { points, at }
}

/** Des troupes fraîches (entraînées, ou soignées à l'hôpital) rejoignent la garnison, leur mana au plein. */
export function joinGarrison(state: GameState, troops: Army, at: number): GameState {
  return {
    ...state,
    troops: addArmies(state.troops, troops),
    garrisonMana: mergeMana(state.garrisonMana, state.troops, fullMana(at), troops, at),
  }
}

/** Ce lanceur de sorts a-t-il assez de mana pour lancer son sort ? (Faux pour une troupe qui n'en lance pas.) */
export function canCast(spellCost: number | undefined, mana: number | undefined): boolean {
  return spellCost !== undefined && (mana ?? MANA_MAX) >= spellCost - 1e-9
}

/**
 * La part de son attaque que porte une troupe à cette manche : un mage (ou un monstre) à court de mana
 * frappe de son bâton (STAFF_ATTACK) ; les autres frappent de toute leur force, les soigneurs compris
 * (leur sort soigne, il ne frappe pas).
 */
export function spellPower(def: { heal?: number; spellCost?: number }, mana: number | undefined): number {
  if (def.spellCost === undefined || def.heal !== undefined) return 1
  return canCast(def.spellCost, mana) ? 1 : STAFF_ATTACK
}

/**
 * Le mana d'un combattant après une manche : ceux qui ont lancé leur sort (`cast`) le paient, puis tous
 * les lanceurs présents (`present`) récupèrent MANA_PER_ROUND (et cette part du plein, `gift`, que leur rend un héros), sans dépasser le plein.
 */
export function manaAfterRound<K extends string>(
  mana: Partial<Record<K, number>>,
  present: K[],
  cast: K[],
  cost: (id: K) => number,
  gift = 0,
): Partial<Record<K, number>> {
  const next: Partial<Record<K, number>> = {}
  for (const id of present) {
    const before = mana[id] ?? MANA_MAX
    const after = Math.min(MANA_MAX, before - (cast.includes(id) ? cost(id) : 0) + MANA_PER_ROUND + gift * MANA_MAX)
    if (after < MANA_MAX) next[id] = after
  }
  return next
}
