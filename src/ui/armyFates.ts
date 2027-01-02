// Ce qui arrive aux armées du joueur d'un état de la partie au suivant, pour le montrer sur la grande carte : une armée
// sort de la cité, gagne sa bataille, tombe, prend la fuite, ou rentre. Comme bandFates.ts, une fonction pure.

import type { GameState } from '../game/rules'
import { soloReport, wipedOut } from './battleLog'

export type ArmyFate = 'born' | 'won' | 'fled' | 'fallen' | 'gone'

/** Au-delà, c'est un retour d'absence : on ne rejoue rien. */
const CATCH_UP_MS = 15_000

export function armyFatesBetween(before: GameState, state: GameState): { army: number; fate: ArmyFate }[] {
  if (state === before || state.updatedAt - before.updatedAt > CATCH_UP_MS) return []
  const since = before.reports[0]?.at ?? -Infinity
  const known = new Set(before.armies.map((army) => army.id))
  const left = new Set(state.armies.map((army) => army.id))
  return [...new Set([...known, ...left])].flatMap((id): { army: number; fate: ArmyFate }[] => {
    if (!known.has(id)) return [{ army: id, fate: 'born' }]
    const ended = state.reports.find((report) => report.at > since && report.army === id)
    // (Un dragon parti seul a pu tomber en abattant son dernier adversaire.)
    const fell = ended && (ended.outcome === 'defeat' || (soloReport(ended) && wipedOut(ended)))
    if (!left.has(id)) return [{ army: id, fate: fell ? 'fallen' : 'gone' }]
    if (ended?.outcome === 'victory') return [{ army: id, fate: 'won' }]
    return ended?.routed ? [{ army: id, fate: 'fled' }] : []
  })
}
