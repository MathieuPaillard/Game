// Les attaques entre joueurs, dans la base du serveur : chaque armée en marche sur la cité d'un autre joueur, et
// l'heure de son arrivée. Le serveur les joue dans l'ordre de ces heures (voir wars.ts), puis les oublie.

import type { DatabaseSync } from 'node:sqlite'

/**
 * La table des attaques. AUTOINCREMENT : un numéro ne resservira jamais, car les parties le gardent (la marche de
 * l'armée, et l'armée qui vient, dans la partie de la cité visée).
 */
export const WAR_TABLES = `
  CREATE TABLE wars (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    attacker_id INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    defender_id INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    sent_at INTEGER NOT NULL,
    arrive_at INTEGER NOT NULL
  );
  CREATE INDEX wars_by_arrival ON wars (arrive_at, id);
  CREATE INDEX wars_by_attacker ON wars (attacker_id);
  CREATE INDEX wars_by_defender ON wars (defender_id);`

/** Une attaque en cours : qui attaque qui, quand l'armée est partie, et quand elle arrivera. */
export interface War {
  id: number
  attackerId: number
  defenderId: number
  sentAt: number
  arriveAt: number
}

function warOf(row: Record<string, unknown>): War {
  return {
    id: Number(row.id),
    attackerId: Number(row.attacker_id),
    defenderId: Number(row.defender_id),
    sentAt: Number(row.sent_at),
    arriveAt: Number(row.arrive_at),
  }
}

/** Une arrivée qu'aucune heure n'atteint : celle d'une attaque qu'on vient de noter, avant que les règles la calculent. */
const NEVER = Number.MAX_SAFE_INTEGER

export function warStore(db: DatabaseSync) {
  const sql = {
    add: db.prepare('INSERT INTO wars (attacker_id, defender_id, sent_at, arrive_at) VALUES (?, ?, ?, ?) RETURNING id'),
    setArrival: db.prepare('UPDATE wars SET arrive_at = ? WHERE id = ?'),
    nextDue: db.prepare('SELECT * FROM wars WHERE arrive_at <= ? ORDER BY arrive_at, id LIMIT 1'),
    byAttacker: db.prepare('SELECT * FROM wars WHERE attacker_id = ? ORDER BY arrive_at, id'),
    remove: db.prepare('DELETE FROM wars WHERE id = ?'),
  }
  return {
    /** Note une attaque qui part (son arrivée viendra ensuite : setArrival). Renvoie son numéro. */
    add(attackerId: number, defenderId: number, now: number): number {
      return Number(sql.add.get(attackerId, defenderId, now, NEVER)?.id)
    },
    setArrival(id: number, arriveAt: number) {
      sql.setArrival.run(arriveAt, id)
    },
    /** L'attaque qui arrive la première, si elle est arrivée à l'instant `now` (à la même heure, la plus ancienne). */
    nextDue(now: number): War | null {
      const row = sql.nextDue.get(now)
      return row ? warOf(row) : null
    },
    /** Les attaques que mène ce joueur. */
    byAttacker(accountId: number): War[] {
      return sql.byAttacker.all(accountId).map(warOf)
    },
    remove(id: number) {
      sql.remove.run(id)
    },
  }
}
