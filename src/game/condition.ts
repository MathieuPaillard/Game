// L'état des bâtiments, des Remparts et de la garnison, de 0 à 100. Il ne se garde pas à jour : il se calcule, à l'heure
// qu'on veut, d'après une valeur et sa date. Rien n'arrive donc à une heure dite, et la partie avance d'un coup ou pas à pas
// avec le même résultat.

import {
  BUILDINGS,
  NATURAL_REPAIR_PER_HOUR,
  RUINED_DEFENSE,
  RUINED_OUTPUT,
  RUINED_SHELTER,
  SOUND_CONDITION,
  SOUND_DEFENSE,
  WEAK_CONDITION,
} from './config.ts'
import type { Condition, ConditionId, GameState } from './state.ts'
import { HOUR } from './basics.ts'

/** L'état de ce qui n'a jamais été abîmé. */
export const INTACT = 100

/** Un état à l'instant `at` : il remonte tout seul, ou plus vite pendant une réparation payée. */
export function conditionAt(condition: Condition | undefined, at: number): number {
  if (!condition) return INTACT
  const { repair } = condition
  if (repair && at < repair.endsAt) {
    const span = repair.endsAt - condition.at
    return condition.value + ((repair.target - condition.value) * Math.max(0, at - condition.at)) / span
  }
  const [value, from] = repair ? [repair.target, repair.endsAt] : [condition.value, condition.at]
  return Math.min(INTACT, value + (NATURAL_REPAIR_PER_HOUR * Math.max(0, at - from)) / HOUR)
}

/** L'état d'un bâtiment ou de la garnison, de 0 à 100 (maintenant, ou à l'instant `at`). */
export function conditionOf(state: GameState, id: ConditionId, at = state.updatedAt): number {
  return conditionAt(state.conditions[id], at)
}

/** La réparation payée en cours, ou null. */
export function repairOf(state: GameState, id: ConditionId, at = state.updatedAt): Condition['repair'] {
  const repair = state.conditions[id]?.repair ?? null
  return repair && repair.endsAt > at ? repair : null
}

/**
 * Ce que vaut la défense des murs ou de la garnison dans cet état : SOUND_DEFENSE au-dessus de SOUND_CONDITION, 1 jusqu'à
 * WEAK_CONDITION, puis de moins en moins, jusqu'à RUINED_DEFENSE à 0.
 */
export function defenseShare(condition: number): number {
  if (condition > SOUND_CONDITION) return SOUND_DEFENSE
  if (condition >= WEAK_CONDITION) return 1
  return RUINED_DEFENSE + ((1 - RUINED_DEFENSE) * condition) / WEAK_CONDITION
}

/** La part qui reste d'un effet : tout au-dessus de SOUND_CONDITION, puis de moins en moins, jusqu'à `ruined` à 0. */
function fading(condition: number, ruined: number): number {
  return condition >= SOUND_CONDITION ? 1 : ruined + ((1 - ruined) * condition) / SOUND_CONDITION
}

/** La part de sa production que donne un bâtiment dans cet état. */
export function outputShare(condition: number): number {
  return fading(condition, RUINED_OUTPUT)
}

/** La part de ce qu'il protège que l'Entrepôt met encore à l'abri dans cet état. */
export function shelterShare(condition: number): number {
  return fading(condition, RUINED_SHELTER)
}

/** Les bâtiments construits dont l'état réduit la production à l'instant `at`. */
function slowed(state: GameState, at: number): Condition[] {
  return BUILDINGS.flatMap(({ id, produces }) => {
    const condition = state.conditions[id]
    return produces && condition && state.levels[id] > 0 && conditionAt(condition, at) < SOUND_CONDITION ? [condition] : []
  })
}

/**
 * Les instants, après `from` et avant `until`, où la production change d'allure pendant que des bâtiments se réparent : la fin
 * d'une réparation payée, et le moment où chacun produit de nouveau tout. null si aucun n'est assez abîmé pour produire
 * moins. Entre deux de ces instants, la production grandit en ligne droite.
 */
export function outputBends(state: GameState, from: number, until: number): number[] | null {
  const worn = slowed(state, from)
  if (worn.length === 0) return null
  const bends = new Set<number>()
  for (const { value, at, repair } of worn) {
    if (repair && from < repair.endsAt) {
      bends.add(repair.endsAt)
      if (repair.target > SOUND_CONDITION) bends.add(at + ((SOUND_CONDITION - value) * (repair.endsAt - at)) / (repair.target - value))
    }
    const [start, since] = repair ? [repair.target, repair.endsAt] : [value, at]
    if (start < SOUND_CONDITION) bends.add(since + ((SOUND_CONDITION - start) / NATURAL_REPAIR_PER_HOUR) * HOUR)
  }
  return [...bends].filter((at) => at > from && at < until).sort((a, b) => a - b)
}
