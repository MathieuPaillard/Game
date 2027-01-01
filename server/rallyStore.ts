// Les ralliements qui se rassemblent, dans la base du serveur : leur meneur, leur cible, l'heure du départ, et les armées
// qui les ont rejoints. Partis, ils n'y sont plus : chaque partie connaît alors son chemin (voir rallies.ts).

import type { DatabaseSync } from 'node:sqlite'
import type { HeroId, Point } from '../src/game/config.ts'
import type { RallyTarget } from '../src/game/rules.ts'

/** La dix-septième étape de la base. Un numéro de ralliement ne ressert jamais (AUTOINCREMENT) : les parties le gardent. */
export const RALLY_TABLES = `
  CREATE TABLE rallies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id INTEGER NOT NULL REFERENCES guilds (id) ON DELETE CASCADE,
    leader_id INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    target TEXT NOT NULL,
    name TEXT NOT NULL,
    meet_x INTEGER NOT NULL,
    meet_y INTEGER NOT NULL,
    route TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    leaves_at INTEGER NOT NULL
  );
  CREATE INDEX rallies_by_departure ON rallies (leaves_at, id);
  CREATE INDEX rallies_by_guild ON rallies (guild_id);

  CREATE TABLE rally_armies (
    rally_id INTEGER NOT NULL REFERENCES rallies (id) ON DELETE CASCADE,
    account_id INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    army_id INTEGER NOT NULL,
    hero TEXT NOT NULL,
    troops INTEGER NOT NULL,
    speed REAL NOT NULL,
    arrive_at INTEGER NOT NULL,
    PRIMARY KEY (account_id, army_id)
  );
  CREATE INDEX rally_armies_by_rally ON rally_armies (rally_id);`

export interface RallyRow {
  id: number
  guildId: number
  leaderId: number
  target: RallyTarget
  name: string
  meet: Point
  /** Le chemin du lieu de rassemblement à la cible. */
  route: Point[]
  leavesAt: number
}

/** Une armée qui a rejoint un ralliement : son joueur, son numéro dans sa partie, son héros, ses troupes, son allure, et son arrivée au rassemblement. */
export interface RallyArmyRow {
  rallyId: number
  accountId: number
  name: string
  armyId: number
  hero: HeroId
  troops: number
  speed: number
  arriveAt: number
}

function rallyOf(row: Record<string, unknown>): RallyRow {
  return {
    id: Number(row.id),
    guildId: Number(row.guild_id),
    leaderId: Number(row.leader_id),
    target: JSON.parse(String(row.target)) as RallyTarget,
    name: String(row.name),
    meet: { x: Number(row.meet_x), y: Number(row.meet_y) },
    route: JSON.parse(String(row.route)) as Point[],
    leavesAt: Number(row.leaves_at),
  }
}

function armyOf(row: Record<string, unknown>): RallyArmyRow {
  return {
    rallyId: Number(row.rally_id),
    accountId: Number(row.account_id),
    name: String(row.name),
    armyId: Number(row.army_id),
    hero: String(row.hero) as HeroId,
    troops: Number(row.troops),
    speed: Number(row.speed),
    arriveAt: Number(row.arrive_at),
  }
}

export function rallyStore(db: DatabaseSync) {
  const ARMIES = 'SELECT rally_armies.*, accounts.name FROM rally_armies JOIN accounts ON accounts.id = rally_armies.account_id'
  const sql = {
    add: db.prepare(
      `INSERT INTO rallies (guild_id, leader_id, target, name, meet_x, meet_y, route, created_at, leaves_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ),
    find: db.prepare('SELECT * FROM rallies WHERE id = ?'),
    ledBy: db.prepare('SELECT * FROM rallies WHERE leader_id = ?'),
    ofGuild: db.prepare('SELECT * FROM rallies WHERE guild_id = ? ORDER BY leaves_at, id'),
    nextDue: db.prepare('SELECT * FROM rallies WHERE leaves_at <= ? ORDER BY leaves_at, id LIMIT 1'),
    remove: db.prepare('DELETE FROM rallies WHERE id = ?'),
    join: db.prepare(
      'INSERT INTO rally_armies (rally_id, account_id, army_id, hero, troops, speed, arrive_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ),
    leave: db.prepare('DELETE FROM rally_armies WHERE account_id = ? AND army_id = ?'),
    armies: db.prepare(`${ARMIES} WHERE rally_armies.rally_id = ? ORDER BY rally_armies.arrive_at, rally_armies.rowid`),
    ofAccount: db.prepare(`${ARMIES} WHERE rally_armies.account_id = ? ORDER BY rally_armies.army_id`),
  }
  const one = (row: Record<string, unknown> | undefined) => (row ? rallyOf(row) : null)
  return {
    /** Note un nouveau ralliement, et renvoie son numéro. */
    add(rally: Omit<RallyRow, 'id'>, now: number): number {
      const { guildId, leaderId, target, name, meet, route, leavesAt } = rally
      const written = sql.add.run(guildId, leaderId, JSON.stringify(target), name, meet.x, meet.y, JSON.stringify(route), now, leavesAt)
      return Number(written.lastInsertRowid)
    },
    find: (id: number): RallyRow | null => one(sql.find.get(id)),
    /** Le ralliement que mène ce joueur (un seul à la fois), ou null. */
    ledBy: (accountId: number): RallyRow | null => one(sql.ledBy.get(accountId)),
    ofGuild: (guildId: number): RallyRow[] => sql.ofGuild.all(guildId).map(rallyOf),
    /** Le premier ralliement dont l'heure du départ est venue, ou null. */
    nextDue: (now: number): RallyRow | null => one(sql.nextDue.get(now)),
    /** Oublie un ralliement, et la liste de ses armées. */
    remove(id: number) {
      sql.remove.run(id)
    },
    join(army: Omit<RallyArmyRow, 'name'>) {
      sql.join.run(army.rallyId, army.accountId, army.armyId, army.hero, army.troops, army.speed, army.arriveAt)
    },
    leave(accountId: number, armyId: number) {
      sql.leave.run(accountId, armyId)
    },
    /** Ses armées, dans l'ordre de leur arrivée au rassemblement. */
    armies: (rallyId: number): RallyArmyRow[] => sql.armies.all(rallyId).map(armyOf),
    /** Les armées que ce joueur a envoyées à des ralliements qui se rassemblent. */
    ofAccount: (accountId: number): RallyArmyRow[] => sql.ofAccount.all(accountId).map(armyOf),
  }
}
