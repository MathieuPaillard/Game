// Les espionnages, dans la base du serveur : chaque éclaireur parti voir la cité d'un autre joueur, ou le poste d'une
// autre guilde, et l'heure de son arrivée. Le serveur les traite dans l'ordre de ces heures, avec les attaques (voir
// spies.ts), puis les oublie.

import type { DatabaseSync } from 'node:sqlite'

/**
 * La neuvième étape de la base. AUTOINCREMENT : un numéro ne resservira jamais, car les parties le gardent (l'éclaireur,
 * puis l'espion repéré dans la partie de la cité visée). Un espionnage vise une cité (`target_id`) ou un poste (`post`,
 * et la guilde qui le tient, `guild_id`).
 */
export const SPY_TABLES = `
  CREATE TABLE spies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    spy_id INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    target_id INTEGER REFERENCES accounts (id) ON DELETE CASCADE,
    post TEXT,
    guild_id INTEGER,
    sent_at INTEGER NOT NULL,
    arrive_at INTEGER NOT NULL
  );
  CREATE INDEX spies_by_arrival ON spies (arrive_at, id);
  CREATE INDEX spies_by_spy ON spies (spy_id);`

/** Un espionnage en cours : qui espionne quoi (une cité : `targetId` ; un poste : `post` et sa guilde), et quand. */
export interface Spy {
  id: number
  spyId: number
  targetId: number | null
  post: string | null
  guildId: number | null
  sentAt: number
  arriveAt: number
}

function spyOf(row: Record<string, unknown>): Spy {
  return {
    id: Number(row.id),
    spyId: Number(row.spy_id),
    targetId: row.target_id === null ? null : Number(row.target_id),
    post: row.post === null ? null : String(row.post),
    guildId: row.guild_id === null ? null : Number(row.guild_id),
    sentAt: Number(row.sent_at),
    arriveAt: Number(row.arrive_at),
  }
}

/** Une arrivée qu'aucune heure n'atteint : celle d'un espionnage qu'on vient de noter, avant que les règles la calculent. */
const NEVER = Number.MAX_SAFE_INTEGER

export function spyStore(db: DatabaseSync) {
  const sql = {
    add: db.prepare('INSERT INTO spies (spy_id, target_id, post, guild_id, sent_at, arrive_at) VALUES (?, ?, ?, ?, ?, ?) RETURNING id'),
    setArrival: db.prepare('UPDATE spies SET arrive_at = ? WHERE id = ?'),
    nextDue: db.prepare('SELECT * FROM spies WHERE arrive_at <= ? ORDER BY arrive_at, id LIMIT 1'),
    bySpy: db.prepare('SELECT * FROM spies WHERE spy_id = ? ORDER BY arrive_at, id'),
    remove: db.prepare('DELETE FROM spies WHERE id = ?'),
  }
  return {
    /** Note un espionnage qui part sur une cité (`targetId`) ou un poste (`post` de la guilde `guildId`). Renvoie son numéro. */
    add(spyId: number, target: { targetId: number } | { post: string; guildId: number }, now: number): number {
      const [targetId, post, guildId] = 'targetId' in target ? [target.targetId, null, null] : [null, target.post, target.guildId]
      return Number(sql.add.get(spyId, targetId, post, guildId, now, NEVER)?.id)
    },
    setArrival(id: number, arriveAt: number) {
      sql.setArrival.run(arriveAt, id)
    },
    /** L'espionnage qui arrive le premier, s'il est arrivé à l'instant `now` (à la même heure, le plus ancien). */
    nextDue(now: number): Spy | null {
      const row = sql.nextDue.get(now)
      return row ? spyOf(row) : null
    },
    /** Les espionnages de ce joueur. */
    bySpy(accountId: number): Spy[] {
      return sql.bySpy.all(accountId).map(spyOf)
    },
    remove(id: number) {
      sql.remove.run(id)
    },
  }
}
