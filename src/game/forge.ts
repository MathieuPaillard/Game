// La Forge : les armes et les armures qu'elle fabrique pour chaque famille de troupes, ce qu'elles changent au combat,
// et le savoir-faire propre à chaque peuple (SPECIALTIES, dans config.ts).

import {
  CRITICAL_POWER,
  FAMILIES,
  GEAR_COST,
  GEAR_LEVEL_STEP,
  GEAR_MAX_LEVEL,
  GEAR_POWER,
  GEAR_SECONDS,
  SPECIALTIES,
  SPECIALTY_LEVELS,
  type CombatStats,
  type Family,
  type Gear,
  type GearPiece,
  type Resources,
  type SpecialtyEffect,
  type UnitDef,
} from './config.ts'
import type { AllyFighter, Check, Crafting, GameState } from './state.ts'
import { SECOND, trialBoost } from './basics.ts'
import { checkPay, levelCost, levelDuration } from './city.ts'

/** Aucune pièce : une nouvelle partie, ou une partie d'avant la Forge. */
export function noGear(): Gear {
  return Object.fromEntries(FAMILIES.map((family) => [family, { weapon: 0, armor: 0 }])) as Gear
}

// --- Fabriquer ---

/** Le niveau de Forge que demande une pièce de ce niveau : 1, 3, 5, 7, 9… */
export function gearForgeLevel(level: number): number {
  return 1 + GEAR_LEVEL_STEP * (level - 1)
}

/** Ce que coûte une pièce de ce niveau. */
export function gearCost(piece: GearPiece, level: number): Partial<Resources> {
  return levelCost(GEAR_COST[piece], gearForgeLevel(level))
}

/** Combien de temps (en millisecondes) prend une pièce de ce niveau. */
export function gearDuration(level: number): number {
  return Math.round(GEAR_SECONDS * levelDuration(gearForgeLevel(level)) * SECOND)
}

/** La Forge peut-elle fabriquer le niveau suivant de cette pièce ? Sinon, pourquoi ? */
export function checkCraft(state: GameState, family: Family, piece: GearPiece): Check {
  if (state.levels.forge === 0) return { ok: false, reason: 'Construis d’abord la Forge' }
  const level = state.gear[family][piece] + 1
  if (level > GEAR_MAX_LEVEL) return { ok: false, reason: 'Niveau maximum atteint' }
  const needed = gearForgeLevel(level)
  if (state.levels.forge < needed) return { ok: false, reason: `Nécessite la Forge niveau ${needed}` }
  if (state.crafting) return { ok: false, reason: 'La Forge fabrique déjà une pièce' }
  return checkPay(state, gearCost(piece, level))
}

/** La pièce est finie : toute la famille la porte aussitôt, même en campagne. */
export function finishCrafting(state: GameState, { family, piece, targetLevel }: Crafting): GameState {
  return { ...state, gear: { ...state.gear, [family]: { ...state.gear[family], [piece]: targetLevel } }, crafting: null }
}

// --- Ce que les pièces changent au combat ---

/** Le savoir-faire du peuple pour cette famille : son effet, et sa force de 0 à 1 (pleine à SPECIALTY_LEVELS). Null s'il ne la concerne pas. */
export function specialtyOf(state: GameState, family: Family): { effect: SpecialtyEffect; strength: number } | null {
  const specialty = SPECIALTIES[state.race]
  if (!specialty.families.includes(family)) return null
  const strength = Math.min(1, state.gear[family][specialty.piece] / SPECIALTY_LEVELS)
  return strength > 0 ? { effect: specialty.effect, strength } : null
}

/** Ce que la Forge donne aux troupes d'une famille quand elles frappent, et à leurs caractéristiques. */
export interface ForgedFamily {
  /** L'attaque en plus (0.15 : +15 %), qui s'ajoute à celles des recherches, du héros et des sorts. */
  attack: number
  /** Ce qui multiplie encore l'attaque : 1, sauf savoir-faire. */
  edge: number
  /** La part de sa force à laquelle frappe le deuxième rang (voir Stack.reach) : 0, sauf savoir-faire. */
  reach: number
  /** Ses caractéristiques de combat, avec le savoir-faire de son peuple. */
  stats: (stats: CombatStats) => CombatStats
}

export function forgedFamily(state: GameState, family: Family): ForgedFamily {
  const forged: ForgedFamily = { attack: GEAR_POWER * state.gear[family].weapon, edge: 1, reach: 0, stats: (stats) => stats }
  const specialty = specialtyOf(state, family)
  if (!specialty) return forged
  const { effect, strength } = specialty
  switch (effect.kind) {
    case 'reach':
      return { ...forged, reach: effect.share * strength, edge: 1 + effect.edge * strength }
    case 'edge':
      return { ...forged, edge: 1 + effect.amount * strength }
    case 'defense':
      return { ...forged, stats: (stats) => ({ ...stats, defense: stats.defense + effect.points * strength }) }
    case 'critical':
      return {
        ...forged,
        stats: (stats) => ({
          ...stats,
          critical: stats.critical + effect.chance * strength,
          criticalPower: (stats.criticalPower ?? CRITICAL_POWER) + effect.power * strength,
        }),
      }
  }
}

/** Ce que la Forge donne à chaque famille. */
export function forgedFamilies(state: GameState): Record<Family, ForgedFamily> {
  return Object.fromEntries(FAMILIES.map((family) => [family, forgedFamily(state, family)])) as Record<Family, ForgedFamily>
}

/** La vie que les armures ajoutent à chaque famille, comme l'Endurance (0.15 : +15 %) ; le mode d'essai la multiplie aussi. */
export function gearHealth(state: GameState): Record<Family, number> {
  return Object.fromEntries(FAMILIES.map((family) => [family, GEAR_POWER * state.gear[family].armor * trialBoost(state)])) as Record<
    Family,
    number
  >
}

/** La vie d'une troupe de cet allié : la sienne, grandie par tout ce qui protège son armée, et par l'armure de sa famille. */
export function troopHealth(ally: Pick<AllyFighter, 'healthFactor' | 'armor'>, unit: UnitDef): number {
  return unit.health * (ally.healthFactor + (ally.armor?.[unit.family] ?? 0))
}
