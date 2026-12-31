// Quel son jouer quand la partie change : des fonctions pures de deux états, comme news.ts et moments.ts, qu'on teste
// sans navigateur. Jouer les sons, c'est l'affaire d'audio.ts.

import type { GameState } from '../game/rules'
import { strikerFamily } from './melee'

/** Les effets sonores ; chacun a son fichier dans sons/. */
export type SoundId =
  'toucher' | 'refus' | 'chantier' | 'pieces' | 'niveau' | 'cor' | 'epees' | 'fleches' | 'feu' | 'soins' | 'victoire' | 'defaite'

/** Au-delà, la partie a rattrapé une absence : le « Bon retour » la raconte, les sons d'alors ne veulent plus rien dire. */
const CATCH_UP_MS = 10_000

const caughtUp = (before: GameState, state: GameState) => state.updatedAt - before.updatedAt > CATCH_UP_MS

/** Une armée est rentrée à la cité avec du butin ou une récolte (tombée, elle aurait laissé un rapport). */
function broughtLoot(before: GameState, state: GameState): boolean {
  const since = before.reports[0]?.at ?? -Infinity
  return before.armies.some(
    (army) =>
      Object.values(army.load).some((amount) => amount >= 1) &&
      !state.armies.some((other) => other.id === army.id) &&
      !state.reports.some((report) => report.at > since && report.army === army.id),
  )
}

/** Le son de ce qui vient d'arriver : un seul, le plus important, pour que deux fanfares ne se marchent pas dessus. */
export function eventSound(before: GameState, state: GameState): SoundId | null {
  if (caughtUp(before, state)) return null
  const raid = state.bands.some((band) => band.raid && !before.bands.some((other) => other.id === band.id))
  const attack = state.incoming.some((one) => one.result === null && !before.incoming.some((other) => other.id === one.id))
  if (raid || attack) return 'cor'
  if (state.levels.castle > before.levels.castle) return 'niveau'
  const since = before.reports[0]?.at ?? -Infinity
  const report = state.reports.find((one) => one.at > since && one.foe.type !== 'trap')
  if (report?.outcome === 'victory') return 'victoire'
  if (report && (report.outcome === 'defeat' || report.routed)) return 'defaite'
  if (state.quests.length > before.quests.length) return 'pieces'
  if ((state.eventRewards[0]?.at ?? 0) > (before.eventRewards[0]?.at ?? 0)) return 'pieces'
  if (before.constructions.some((works) => state.levels[works.building] > before.levels[works.building])) return 'chantier'
  return broughtLoot(before, state) ? 'pieces' : null
}

/**
 * Le son de la dernière manche jouée, parmi les batailles qu'on voit : toutes sur la grande carte (`all`), seulement le
 * siège sur celle de la cité. Le souffle du dragon passe avant les soins, et les soins avant les coups.
 */
export function battleSound(before: GameState, state: GameState, all: boolean): SoundId | null {
  if (caughtUp(before, state)) return null
  const fighters = state.battles
    .filter((battle) => battle.round > (before.battles.find((other) => other.id === battle.id)?.round ?? 0))
    .filter((battle) => all || battle.allies.some((ally) => ally.army === null))
    .flatMap((battle) => battle.allies)
  if (fighters.length === 0) return null
  const last = fighters.map((ally) => ally.rounds[ally.rounds.length - 1])
  if (last.some((round) => round?.breath)) return 'feu'
  if (last.some((round) => round?.raised && Object.values(round.raised).some((count) => count > 0))) return 'soins'
  return fighters.some((ally) => strikerFamily(ally) === 'archer') ? 'fleches' : 'epees'
}
