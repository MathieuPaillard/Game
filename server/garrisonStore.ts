// Les garnisons, dans la base du serveur : chaque armée qu'un membre d'une guilde a postée à une tour, au fort ou à un
// lieu saint de sa guilde, avec l'heure de son arrivée et ses troupes. La partie du joueur fait foi (voir garrisons.ts) :
// la table n'est qu'un index, pour trouver vite les armées d'un poste quand un autre joueur l'attaque, et pour montrer
// les garnisons sur la carte. Les attaques visent aussi les postes : la table des attaques est refaite pour les noter.

import type { DatabaseSync } from 'node:sqlite'

/**
 * La huitième étape de la base. La table des attaques est refaite : une attaque vise une cité (`defender_id`) ou un
 * poste (`post`, et la guilde qui le tient, `guild_id`, avec le chemin de l'armée, pour la montrer à cette guilde). Son
 * compteur AUTOINCREMENT est gardé : un numéro ne resservira jamais. Puis les garnisons, et les coups qu'encaisse le fort.
 */
export const GARRISON_TABLES = `
  CREATE TABLE wars_next (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    attacker_id INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    defender_id INTEGER REFERENCES accounts (id) ON DELETE CASCADE,
    post TEXT,
    guild_id INTEGER,
    route TEXT,
    sent_at INTEGER NOT NULL,
    arrive_at INTEGER NOT NULL
  );
  INSERT INTO wars_next (id, attacker_id, defender_id, sent_at, arrive_at)
    SELECT id, attacker_id, defender_id, sent_at, arrive_at FROM wars;
  DELETE FROM sqlite_sequence WHERE name = 'wars_next';
  INSERT INTO sqlite_sequence (name, seq) SELECT 'wars_next', seq FROM sqlite_sequence WHERE name = 'wars';
  DROP TABLE wars;
  ALTER TABLE wars_next RENAME TO wars;
  CREATE INDEX wars_by_arrival ON wars (arrive_at, id);
  CREATE INDEX wars_by_attacker ON wars (attacker_id);
  CREATE INDEX wars_by_defender ON wars (defender_id);
  CREATE INDEX wars_by_guild ON wars (guild_id);

  CREATE TABLE garrisons (
    account_id INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    army_id INTEGER NOT NULL,
    guild_id INTEGER NOT NULL REFERENCES guilds (id) ON DELETE CASCADE,
    post TEXT NOT NULL,
    arrive_at INTEGER NOT NULL,
    troops INTEGER NOT NULL,
    PRIMARY KEY (account_id, army_id)
  );
  CREATE INDEX garrisons_by_post ON garrisons (post);
  CREATE INDEX garrisons_by_guild ON garrisons (guild_id);

  ALTER TABLE guild_structures ADD COLUMN hits INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE guild_structures ADD COLUMN hit_at INTEGER NOT NULL DEFAULT 0;`

/** Une armée en garnison : son joueur (et son nom), son numéro dans sa partie, sa guilde, son poste, son arrivée, ses troupes. */
export interface GarrisonRow {
  accountId: number
  name: string
  armyId: number
  guildId: number
  post: string
  arriveAt: number
  troops: number
}

function rowOf(row: Record<string, unknown>): GarrisonRow {
  return {
    accountId: Number(row.account_id),
    name: String(row.name),
    armyId: Number(row.army_id),
    guildId: Number(row.guild_id),
    post: String(row.post),
    arriveAt: Number(row.arrive_at),
    troops: Number(row.troops),
  }
}

/** Ce qu'on voit de la garnison d'un poste sur la carte : ses armées arrivées, et leurs troupes. */
export interface GarrisonCount {
  armies: number
  troops: number
}

export function garrisonStore(db: DatabaseSync) {
  const SELECT = 'SELECT garrisons.*, accounts.name FROM garrisons JOIN accounts ON accounts.id = garrisons.account_id'
  const sql = {
    put: db.prepare(
      `INSERT INTO garrisons (account_id, army_id, guild_id, post, arrive_at, troops) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (account_id, army_id) DO UPDATE SET guild_id = excluded.guild_id, post = excluded.post,
         arrive_at = excluded.arrive_at, troops = excluded.troops`,
    ),
    setTroops: db.prepare('UPDATE garrisons SET troops = ? WHERE account_id = ? AND army_id = ?'),
    remove: db.prepare('DELETE FROM garrisons WHERE account_id = ? AND army_id = ?'),
    ofAccount: db.prepare(`${SELECT} WHERE garrisons.account_id = ? ORDER BY garrisons.army_id`),
    atPost: db.prepare(`${SELECT} WHERE garrisons.post = ? ORDER BY garrisons.arrive_at, garrisons.account_id, garrisons.army_id`),
    ofGuild: db.prepare(`${SELECT} WHERE garrisons.guild_id = ? ORDER BY garrisons.arrive_at, garrisons.account_id, garrisons.army_id`),
    counts: db.prepare(
      'SELECT post, COUNT(*) AS armies, SUM(troops) AS troops FROM garrisons WHERE arrive_at <= ? GROUP BY post',
    ),
    guarded: db.prepare('SELECT 1 FROM garrisons WHERE post = ? AND guild_id = ? AND arrive_at <= ? LIMIT 1'),
  }
  return {
    /** Note (ou met à jour) une armée qui part tenir garnison. */
    put(row: Omit<GarrisonRow, 'name'>) {
      sql.put.run(row.accountId, row.armyId, row.guildId, row.post, row.arriveAt, row.troops)
    },
    setTroops(accountId: number, armyId: number, troops: number) {
      sql.setTroops.run(troops, accountId, armyId)
    },
    remove(accountId: number, armyId: number) {
      sql.remove.run(accountId, armyId)
    },
    /** Les armées que ce joueur a postées. */
    ofAccount(accountId: number): GarrisonRow[] {
      return sql.ofAccount.all(accountId).map(rowOf)
    },
    /** Les armées de la garnison d'un poste (`structure:12`, `place:altar`), dans l'ordre de leur arrivée. */
    atPost(post: string): GarrisonRow[] {
      return sql.atPost.all(post).map(rowOf)
    },
    /** Les armées des garnisons d'une guilde, à tous ses postes. */
    ofGuild(guildId: number): GarrisonRow[] {
      return sql.ofGuild.all(guildId).map(rowOf)
    },
    /** Pour chaque poste gardé à l'heure `now` : ses armées arrivées, et leurs troupes. */
    counts(now: number): Map<string, GarrisonCount> {
      return new Map(
        sql.counts.all(now).map((row) => [String(row.post), { armies: Number(row.armies), troops: Number(row.troops) }]),
      )
    },
    /** Une armée de cette guilde garde-t-elle ce poste à l'heure `now` (arrivée) ? */
    guarded(post: string, guildId: number, now: number): boolean {
      return sql.guarded.get(post, guildId, now) !== undefined
    },
  }
}
