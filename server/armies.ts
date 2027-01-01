// Les armées des autres joueurs qu'un joueur a le droit de voir : la seule règle du serveur à ce sujet, quelle que soit
// la façon de les lui envoyer (GET /api/world/armies, dans app.ts).

import { NEIGHBOURS_RADIUS, SIGHTINGS_MAX } from '../src/game/config.ts'
import { distance, exploredAt, sightArmy, type GameState } from '../src/game/rules.ts'
import type { ForeignArmy } from '../src/game/views.ts'
import type { Store } from './db.ts'

/**
 * Celles qui passent autour de sa cité, sur les terres qu'il a explorées, les plus proches d'abord. Celles qui marchent
 * sur sa cité ou sur un poste de sa guilde n'y sont pas : sa partie et GET /api/world les annoncent déjà. `game` est la
 * partie de ce joueur ; celles des autres ne sont pas relues.
 */
export function armiesInSight(store: Store, accountId: number, game: GameState, now: number): ForeignArmy[] {
  const fog = exploredAt(game, now)
  const guildId = store.guilds.memberOf(accountId)?.guildId ?? null
  return store.armies
    .near(game.city, accountId, NEIGHBOURS_RADIUS, now)
    .flatMap(({ account, name, guild, trace }) => {
      if (trace.againstPlayer === accountId || (guildId !== null && trace.againstGuild === guildId)) return []
      const sighting = sightArmy(trace, fog, now)
      if (!sighting) return []
      const away = distance(sighting.route[0], game.city)
      return away <= NEIGHBOURS_RADIUS
        ? [{ away, army: { key: `${account}-${trace.army}`, account, army: trace.army, name, guild, ...sighting } }]
        : []
    })
    .sort((a, b) => a.away - b.away)
    .slice(0, SIGHTINGS_MAX)
    .map(({ army }) => army)
}
