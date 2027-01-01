// Les attaques entre joueurs, dans la base du serveur : chaque armée en marche sur la cité d'un autre joueur, ou sur le
// poste d'une autre guilde, et l'heure de son arrivée. Le serveur les joue dans l'ordre de ces heures (voir wars.ts),
// puis les oublie.

import type { DatabaseSync } from 'node:sqlite'
import type { Point } from '../src/game/config.ts'

/**
 * La table des attaques. AUTOINCREMENT : un numéro ne resservira jamais, car les parties le gardent (la marche de
 * l'armée, et l'armée qui vient, dans la partie de la cité visée). Elle a été refaite à la huitième étape de la base,
 * pour les attaques des postes (garrisonStore.ts).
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

/**
 * Une attaque en cours : qui attaque qui (une cité : `defenderId` ; un poste : `post`, la guilde qui le tient et le
 * chemin de l'armée), quand l'armée est partie, et quand elle arrivera.
 */
export interface War {
  id: number
  attackerId: number
  defenderId: number | null
  post: string | null
  guildId: number | null
  route: Point[] | null
  /** Elle poursuit cette armée du joueur visé, et non sa cité (null). */
  army: number | null
  /** Elle est partie avec un ralliement : le numéro de la première de ses attaques, qu'elles portent toutes. */
  rally: number | null
  sentAt: number
  arriveAt: number
}

/** Une attaque sur un poste, telle que la voit la guilde qui le tient : son poste, et le nom de l'assaillant. */
export interface PostAttack extends War {
  post: string
  attackerName: string
}

function warOf(row: Record<string, unknown>): War {
  return {
    id: Number(row.id),
    attackerId: Number(row.attacker_id),
    defenderId: row.defender_id === null ? null : Number(row.defender_id),
    post: row.post === null ? null : String(row.post),
    guildId: row.guild_id === null ? null : Number(row.guild_id),
    route: row.route === null ? null : (JSON.parse(String(row.route)) as Point[]),
    army: row.army === null ? null : Number(row.army),
    rally: row.rally === null ? null : Number(row.rally),
    sentAt: Number(row.sent_at),
    arriveAt: Number(row.arrive_at),
  }
}

/** Une arrivée qu'aucune heure n'atteint : celle d'une attaque qu'on vient de noter, avant que les règles la calculent. */
const NEVER = Number.MAX_SAFE_INTEGER

export function warStore(db: DatabaseSync) {
  const sql = {
    add: db.prepare('INSERT INTO wars (attacker_id, defender_id, army, sent_at, arrive_at) VALUES (?, ?, ?, ?, ?) RETURNING id'),
    addPost: db.prepare('INSERT INTO wars (attacker_id, post, guild_id, sent_at, arrive_at) VALUES (?, ?, ?, ?, ?) RETURNING id'),
    setArrival: db.prepare('UPDATE wars SET arrive_at = ?, route = ? WHERE id = ?'),
    nextDue: db.prepare('SELECT * FROM wars WHERE arrive_at <= ? ORDER BY arrive_at, COALESCE(rally, id), id LIMIT 1'),
    byAttacker: db.prepare('SELECT * FROM wars WHERE attacker_id = ? ORDER BY arrive_at, id'),
    towardGuild: db.prepare(
      `SELECT wars.*, accounts.name AS attacker_name FROM wars JOIN accounts ON accounts.id = wars.attacker_id
       WHERE wars.guild_id = ? AND wars.arrive_at > ? AND wars.arrive_at < ? ORDER BY wars.arrive_at, wars.id`,
    ),
    setRally: db.prepare('UPDATE wars SET rally = ? WHERE id = ?'),
    ofRally: db.prepare('SELECT * FROM wars WHERE rally = ? ORDER BY id'),
    hunts: db.prepare('SELECT * FROM wars WHERE army IS NOT NULL ORDER BY id'),
    remove: db.prepare('DELETE FROM wars WHERE id = ?'),
  }
  return {
    /** Note une attaque qui part sur une cité, ou à la poursuite d'une armée de ce joueur (son arrivée viendra ensuite : setArrival). Renvoie son numéro. */
    add(attackerId: number, defenderId: number, now: number, army: number | null = null): number {
      return Number(sql.add.get(attackerId, defenderId, army, now, NEVER)?.id)
    },
    /** Note une attaque qui part sur un poste (`structure:12`, `place:altar`) de cette guilde. Renvoie son numéro. */
    addPost(attackerId: number, post: string, guildId: number, now: number): number {
      return Number(sql.addPost.get(attackerId, post, guildId, now, NEVER)?.id)
    },
    /** Son arrivée, et son chemin (pour la guilde du poste qu'elle attaque). */
    setArrival(id: number, arriveAt: number, route: Point[] | null = null) {
      sql.setArrival.run(arriveAt, route ? JSON.stringify(route) : null, id)
    },
    /** Cette attaque est d'un ralliement (`rally` : le numéro de la première). */
    setRally(id: number, rally: number) {
      sql.setRally.run(rally, id)
    },
    /** Toutes les attaques de ce ralliement encore en marche. */
    ofRally: (rally: number): War[] => sql.ofRally.all(rally).map(warOf),
    /** L'attaque qui arrive la première, si elle est arrivée à l'instant `now` (à la même heure, la plus ancienne). */
    nextDue(now: number): War | null {
      const row = sql.nextDue.get(now)
      return row ? warOf(row) : null
    },
    /** Les attaques que mène ce joueur. */
    byAttacker(accountId: number): War[] {
      return sql.byAttacker.all(accountId).map(warOf)
    },
    /** Les attaques en marche sur les postes de cette guilde (pas encore arrivées), avec le nom de l'assaillant. */
    towardGuild(guildId: number, now: number): PostAttack[] {
      // Seules les attaques sur un poste ont une guilde : leur poste est toujours noté.
      return sql.towardGuild
        .all(guildId, now, NEVER)
        .map((row) => ({ ...warOf(row), post: String(row.post), attackerName: String(row.attacker_name) }))
    },
    /** Les poursuites en cours, avec le chemin de chacune. */
    hunts: (): War[] => sql.hunts.all().map(warOf),
    remove(id: number) {
      sql.remove.run(id)
    },
  }
}
