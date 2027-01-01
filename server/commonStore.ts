// Les gisements communs à tous les joueurs, dans la base du serveur. Chacun est plein et libre tant que personne n'y a
// touché : seules les places qui ont déjà servi ont une ligne. Les règles sont dans commons.ts.

import type { DatabaseSync } from 'node:sqlite'

/**
 * La douzième étape de la base. `common_nodes` : par place, combien de fois son gisement est revenu, ce qu'il en reste,
 * qui le récolte, et quand il reviendra (ou se remplira). `common_harvests` : ce que chaque joueur a déjà tiré de chaque
 * gisement, d'après sa partie, pour ne pas le compter deux fois. Et chaque partie passe aux gisements communs, maintenant
 * (celles dont le joueur est absent aussi : elles le feront à cette heure-là, quand on les rejouera).
 */
export const COMMON_TABLES = `
  CREATE TABLE common_nodes (
    spot INTEGER PRIMARY KEY,
    times INTEGER NOT NULL,
    remaining REAL NOT NULL,
    holder INTEGER REFERENCES accounts (id) ON DELETE SET NULL,
    renews_at INTEGER
  );
  CREATE INDEX common_nodes_by_holder ON common_nodes (holder) WHERE holder IS NOT NULL;
  CREATE TABLE common_harvests (
    account_id INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    node INTEGER NOT NULL,
    amount REAL NOT NULL,
    PRIMARY KEY (account_id, node)
  ) WITHOUT ROWID;
  CREATE INDEX common_harvests_by_node ON common_harvests (node);
  UPDATE games SET state = json_set(state, '$.commonNodesAt', unixepoch() * 1000) WHERE json_valid(state);`

/** Une place qui a servi. */
export interface SpotRow {
  spot: number
  times: number
  remaining: number
  /** Le compte du joueur qui le récolte, ou null. */
  holder: number | null
  /** Quand il reviendra, s'il est épuisé, ou se remplira, s'il est entamé (null : personne n'y a touché depuis, ou quelqu'un le récolte). */
  renewsAt: number | null
}

export function commonStore(db: DatabaseSync) {
  const sql = {
    spot: db.prepare('SELECT * FROM common_nodes WHERE spot = ?'),
    held: db.prepare('SELECT * FROM common_nodes WHERE holder IS NOT NULL'),
    save: db.prepare(
      `INSERT INTO common_nodes (spot, times, remaining, holder, renews_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (spot) DO UPDATE SET times = excluded.times, remaining = excluded.remaining, holder = excluded.holder,
         renews_at = excluded.renews_at`,
    ),
    credit: db.prepare('SELECT amount FROM common_harvests WHERE account_id = ? AND node = ?'),
    setCredit: db.prepare(
      `INSERT INTO common_harvests (account_id, node, amount) VALUES (?, ?, ?)
       ON CONFLICT (account_id, node) DO UPDATE SET amount = excluded.amount`,
    ),
    dropNode: db.prepare('DELETE FROM common_harvests WHERE node = ?'),
    dropAccount: db.prepare('DELETE FROM common_harvests WHERE account_id = ?'),
  }
  const read = (row: Record<string, unknown>): SpotRow => ({
    spot: Number(row.spot),
    times: Number(row.times),
    remaining: Number(row.remaining),
    holder: row.holder === null ? null : Number(row.holder),
    renewsAt: row.renews_at === null ? null : Number(row.renews_at),
  })
  let changes = 0
  return {
    /** Combien de fois un gisement a changé depuis le démarrage : tant que ce nombre ne bouge pas, rien n'est à relire. */
    changes: () => changes,
    /** Cette place, si elle a déjà servi. */
    spot(spot: number): SpotRow | null {
      const row = sql.spot.get(spot)
      return row ? read(row) : null
    },
    /** Celles que quelqu'un récolte. */
    held: (): SpotRow[] => sql.held.all().map(read),
    save({ spot, times, remaining, holder, renewsAt }: SpotRow) {
      changes++
      sql.save.run(spot, times, remaining, holder, renewsAt)
    },
    /** Ce que ce joueur a déjà tiré de ce gisement, tel qu'on l'a compté. */
    credited: (accountId: number, node: number): number => Number(sql.credit.get(accountId, node)?.amount ?? 0),
    setCredited(accountId: number, node: number, amount: number) {
      sql.setCredit.run(accountId, node, amount)
    },
    /** Ce gisement n'existe plus : ce qu'on en a tiré ne sert plus. */
    forgetNode(node: number) {
      sql.dropNode.run(node)
    },
    /** La partie de ce joueur est effacée : la suivante repart de zéro. */
    forgetAccount(accountId: number) {
      sql.dropAccount.run(accountId)
    },
  }
}
