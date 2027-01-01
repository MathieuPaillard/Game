// Ce qui arrive aux bandes de la grande carte d'un état de la partie au suivant, pour le montrer : une bande apparaît,
// gagne sa bataille, tombe, s'enfuit, ou quitte les environs. Comme moments.ts, une fonction pure, qu'on teste sans
// navigateur ; WorldMap la montre (BandSpot pour celles qui restent, BandGhost pour celles qui ne sont plus là).

import { bandBattle, type GameState } from '../game/rules'

export type Fate = 'born' | 'won' | 'fallen' | 'fled' | 'gone'

export interface BandFate {
  band: number
  fate: Fate
}

/** Au-delà, c'est un retour d'absence, que raconte le « Bon retour » : on ne rejoue rien. */
const CATCH_UP_MS = 15_000

export function bandFatesBetween(before: GameState, state: GameState): BandFate[] {
  if (state === before || state.updatedAt - before.updatedAt > CATCH_UP_MS) return []
  const known = new Set(before.bands.map((band) => band.id))
  const fates: BandFate[] = state.bands
    // (En ligne, une bande qu'on découvre était souvent déjà là : celle qui vient d'arriver se tient d'abord tranquille.)
    .filter((band) => !known.has(band.id) && (!state.commonMonsters || band.raid || (band.regroupUntil ?? 0) > state.updatedAt))
    .map((band) => ({ band: band.id, fate: 'born' }))
  // Les batailles finies depuis l'état d'avant.
  const since = before.reports[0]?.at ?? -Infinity
  const ended = state.reports.filter((report) => report.at > since)
  const beaten = ended.some((report) => report.outcome === 'defeat' || report.routed)
  const left = new Set(state.bands.map((band) => band.id))
  for (const { id } of before.bands) {
    const fighting = bandBattle(before, id)
    if (left.has(id)) {
      if (fighting && beaten && !bandBattle(state, id)) fates.push({ band: id, fate: 'won' })
      continue
    }
    if (!fighting) {
      fates.push({ band: id, fate: 'gone' })
      continue
    }
    // Ses survivants ont fui, si une des armées qu'elle combattait l'a noté à la dernière manche.
    const rounds = [
      ...state.battles.filter((battle) => battle.id === fighting.battle.id).flatMap((battle) => battle.allies.map((ally) => ally.rounds)),
      ...ended.map((report) => report.rounds),
    ]
    fates.push({ band: id, fate: rounds.some((list) => (list[list.length - 1]?.fled ?? 0) > 0) ? 'fled' : 'fallen' })
  }
  return fates
}
