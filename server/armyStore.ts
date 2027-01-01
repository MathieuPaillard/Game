// Les armées dehors, dans la base du serveur : la trace de chacune (son chemin et ses heures, voir sightings.ts), pour
// que les autres joueurs les voient passer sans que le serveur ait à relire ni à faire avancer toutes les parties. Ces
// lignes se déduisent des parties : elles sont refaites à chaque enregistrement (saveGame, dans db.ts), puis tenues à
// jour par le cœur du serveur (heart.ts), même quand leur joueur est absent.

import type { DatabaseSync } from 'node:sqlite'
import type { Point } from '../src/game/config.ts'
import type { ArmyTrace } from '../src/game/sightings.ts'
import type { GuildBadge } from '../src/game/views.ts'

/** La onzième étape de la base : une ligne par armée, avec le rectangle où tient son chemin, pour trouver celles d'alentour. */
export const ARMY_TABLES = `
  CREATE TABLE army_traces (
    account_id INTEGER NOT NULL REFERENCES games (account_id) ON DELETE CASCADE,
    army INTEGER NOT NULL,
    min_x REAL NOT NULL,
    max_x REAL NOT NULL,
    min_y REAL NOT NULL,
    max_y REAL NOT NULL,
    until INTEGER,
    trace TEXT NOT NULL,
    PRIMARY KEY (account_id, army)
  ) WITHOUT ROWID;`

/** L'armée d'un joueur, et sa trace. */
export interface TracedArmy {
  account: number
  name: string
  guild: GuildBadge | null
  trace: ArmyTrace
}

export function armyStore(db: DatabaseSync) {
  const sql = {
    accounts: db.prepare('SELECT DISTINCT account_id FROM army_traces'),
    clear: db.prepare('DELETE FROM army_traces WHERE account_id = ?'),
    add: db.prepare('INSERT INTO army_traces (account_id, army, min_x, max_x, min_y, max_y, until, trace) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    near: db.prepare(
      `SELECT army_traces.account_id, army_traces.trace, accounts.name,
         guilds.id AS guild_id, guilds.name AS guild_name, guilds.tag, guilds.emblem
       FROM army_traces
       JOIN accounts ON accounts.id = army_traces.account_id
       LEFT JOIN guild_members ON guild_members.account_id = army_traces.account_id
       LEFT JOIN guilds ON guilds.id = guild_members.guild_id
       WHERE army_traces.account_id != ? AND max_x >= ? AND min_x <= ? AND max_y >= ? AND min_y <= ?
         AND (until IS NULL OR until > ?)`,
    ),
  }
  return {
    /** Les joueurs qui ont une armée dehors. */
    accounts: (): number[] => sql.accounts.all().map((row) => Number(row.account_id)),
    /** Les armées dehors de ce joueur : elles remplacent celles d'avant. */
    replace(accountId: number, traces: ArmyTrace[]) {
      sql.clear.run(accountId)
      for (const trace of traces) {
        const xs = trace.route.map((point) => point.x)
        const ys = trace.route.map((point) => point.y)
        const box = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
        sql.add.run(accountId, trace.army, ...box, trace.until, JSON.stringify(trace))
      }
    },
    /** Les armées des autres joueurs dont le chemin passe à moins de `radius` de cette place (en carré). */
    near(place: Point, accountId: number, radius: number, now: number): TracedArmy[] {
      return sql.near.all(accountId, place.x - radius, place.x + radius, place.y - radius, place.y + radius, now).map((row) => ({
        account: Number(row.account_id),
        name: String(row.name),
        guild:
          row.guild_id === null
            ? null
            : { id: Number(row.guild_id), name: String(row.guild_name), tag: String(row.tag), emblem: String(row.emblem) },
        trace: JSON.parse(String(row.trace)) as ArmyTrace,
      }))
    },
  }
}
