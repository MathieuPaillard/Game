// Les monstres communs à tous les joueurs, dans la base du serveur. Une place n'a de ligne que si quelqu'un y a touché ;
// ceux qui se battent, ou poursuivent une armée, vivent dans les parties. Les règles sont dans monsters.ts.

import type { DatabaseSync } from 'node:sqlite'
import type { EncampmentId } from '../src/game/config.ts'
import type { Band } from '../src/game/rules.ts'

/**
 * La treizième étape de la base. `common_monsters` : par place, combien de fois son monstre est revenu, s'il est vaincu,
 * son état s'il a changé (une bande qui a perdu des monstres), et quand il reviendra, ou sera de nouveau au complet.
 * `common_gates` : la porte et les pièges d'un grand campement, pour son repeuplement en cours. Et chaque partie passe aux
 * monstres communs, maintenant (celles dont le joueur est absent aussi : à cette heure-là, quand on les rejouera).
 */
export const MONSTER_TABLES = `
  CREATE TABLE common_monsters (
    spot INTEGER PRIMARY KEY,
    times INTEGER NOT NULL,
    dead INTEGER NOT NULL,
    band TEXT,
    renews_at INTEGER
  );
  CREATE TABLE common_gates (
    encampment TEXT PRIMARY KEY,
    reset_at INTEGER NOT NULL,
    open INTEGER NOT NULL,
    sprung TEXT NOT NULL
  );
  UPDATE games SET state = json_set(state, '$.commonMonstersAt', unixepoch() * 1000) WHERE json_valid(state);`

/** Une place de monstres qui a servi. */
export interface LairRow {
  spot: number
  times: number
  dead: boolean
  /** La bande telle qu'on l'a laissée, ou null : au complet, sur sa ronde. */
  band: Band | null
  /** Quand elle reviendra (vaincue) ou sera de nouveau au complet ; null pour une bande d'un grand campement, qui attend le repeuplement. */
  renewsAt: number | null
}

/** La porte et les pièges d'un grand campement, jusqu'à `resetAt`. */
export interface GateRow {
  encampment: EncampmentId
  resetAt: number
  open: boolean
  sprung: number[]
}

export function monsterStore(db: DatabaseSync) {
  const sql = {
    lair: db.prepare('SELECT * FROM common_monsters WHERE spot = ?'),
    save: db.prepare(
      `INSERT INTO common_monsters (spot, times, dead, band, renews_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (spot) DO UPDATE SET times = excluded.times, dead = excluded.dead, band = excluded.band, renews_at = excluded.renews_at`,
    ),
    gate: db.prepare('SELECT * FROM common_gates WHERE encampment = ?'),
    saveGate: db.prepare(
      `INSERT INTO common_gates (encampment, reset_at, open, sprung) VALUES (?, ?, ?, ?)
       ON CONFLICT (encampment) DO UPDATE SET reset_at = excluded.reset_at, open = excluded.open, sprung = excluded.sprung`,
    ),
  }
  let changes = 0
  // Le cœur relit ces places des centaines de fois par seconde, et seul ce serveur y écrit : elles restent en mémoire.
  const lairs = new Map<number, LairRow | null>()
  const gates = new Map<EncampmentId, GateRow | null>()
  const remembered = <K, T>(known: Map<K, T>, key: K, read: () => T): T => {
    let value = known.get(key)
    if (value === undefined) known.set(key, (value = read()))
    return value
  }

  function readLair(spot: number): LairRow | null {
    const row = sql.lair.get(spot)
    return row
      ? {
          spot,
          times: Number(row.times),
          dead: row.dead === 1,
          band: row.band === null ? null : (JSON.parse(String(row.band)) as Band),
          renewsAt: row.renews_at === null ? null : Number(row.renews_at),
        }
      : null
  }

  function readGate(encampment: EncampmentId): GateRow | null {
    const row = sql.gate.get(encampment)
    return row
      ? {
          encampment,
          resetAt: Number(row.reset_at),
          open: row.open === 1,
          sprung: JSON.parse(String(row.sprung)) as number[],
        }
      : null
  }

  return {
    /** Une transaction a été annulée : ce qui est en mémoire n'est peut-être plus vrai. */
    forget() {
      lairs.clear()
      gates.clear()
    },
    /** Combien de fois un monstre a changé depuis le démarrage : tant que ce nombre ne bouge pas, rien n'est à relire. */
    changes: () => changes,
    /** Un monstre a bougé ou se bat, dans la partie d'un joueur : rien à écrire, mais les autres doivent le voir. */
    touch: () => void changes++,
    lair: (spot: number): LairRow | null => remembered(lairs, spot, () => readLair(spot)),
    save({ spot, times, dead, band, renewsAt }: LairRow) {
      changes++
      sql.save.run(spot, times, dead ? 1 : 0, band && JSON.stringify(band), renewsAt)
      lairs.set(spot, { spot, times, dead, band, renewsAt })
    },
    gate: (encampment: EncampmentId): GateRow | null => remembered(gates, encampment, () => readGate(encampment)),
    saveGate({ encampment, resetAt, open, sprung }: GateRow) {
      changes++
      sql.saveGate.run(encampment, resetAt, open ? 1 : 0, JSON.stringify(sprung))
      gates.set(encampment, { encampment, resetAt, open, sprung })
    },
  }
}
