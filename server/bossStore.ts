// Les boss qu'a découverts chaque guilde, dans la base du serveur : où et quand un de ses membres en a vu un la dernière fois,
// et la vie qu'il avait alors, si l'un d'eux l'a étudié. Le carnet de chaque membre s'y complète (bossNews, dans monsters.ts).

import type { DatabaseSync } from 'node:sqlite'
import type { BossId, Point } from '../src/game/config.ts'

/** La dix-neuvième étape de la base. */
export const BOSS_TABLES = `
  CREATE TABLE guild_bosses (
    guild_id INTEGER NOT NULL REFERENCES guilds (id) ON DELETE CASCADE,
    boss INTEGER NOT NULL,
    kind TEXT NOT NULL,
    x REAL NOT NULL,
    y REAL NOT NULL,
    life INTEGER,
    seen_at INTEGER NOT NULL,
    account_id INTEGER REFERENCES accounts (id) ON DELETE SET NULL,
    PRIMARY KEY (guild_id, boss)
  );`

export interface GuildBoss {
  /** Le numéro du boss, celui de sa bande. */
  boss: number
  kind: BossId
  place: Point
  /** La vie qu'il avait alors, en parts ; null si personne ne l'a étudié. */
  life: number | null
  seenAt: number
  /** Le membre qui l'a vu (null : son compte n'existe plus). */
  accountId: number | null
}

export function bossStore(db: DatabaseSync) {
  const sql = {
    ofGuild: db.prepare('SELECT * FROM guild_bosses WHERE guild_id = ? ORDER BY seen_at DESC, boss'),
    save: db.prepare(
      `INSERT INTO guild_bosses (guild_id, boss, kind, x, y, life, seen_at, account_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (guild_id, boss) DO UPDATE SET x = excluded.x, y = excluded.y, life = excluded.life,
         seen_at = excluded.seen_at, account_id = excluded.account_id`,
    ),
    remove: db.prepare('DELETE FROM guild_bosses WHERE boss = ?'),
  }
  return {
    /** Ceux d'une guilde, le dernier vu d'abord. */
    ofGuild: (guildId: number): GuildBoss[] =>
      sql.ofGuild.all(guildId).map((row) => ({
        boss: Number(row.boss),
        kind: String(row.kind) as BossId,
        place: { x: Number(row.x), y: Number(row.y) },
        life: row.life === null ? null : Number(row.life),
        seenAt: Number(row.seen_at),
        accountId: row.account_id === null ? null : Number(row.account_id),
      })),
    save(guildId: number, { boss, kind, place, life, seenAt, accountId }: GuildBoss) {
      sql.save.run(guildId, boss, kind, place.x, place.y, life, seenAt, accountId)
    },
    /** Ce boss n'est plus là : toutes les guildes l'oublient (chaque carnet, lui, retient qu'il est vaincu). */
    remove(boss: number) {
      sql.remove.run(boss)
    },
  }
}
