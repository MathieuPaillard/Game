// La base de données du serveur : un simple fichier SQLite, géré par Node.js lui-même.
// Les comptes, les sessions (qui est connecté) et les parties ; puis les guildes (voir guildStore.ts), les lieux saints
// (holyStore.ts), les attaques entre joueurs (warStore.ts), les garnisons (garrisonStore.ts) et les espionnages
// (spyStore.ts), la trace des armées dehors (armyStore.ts) et les gisements communs (commonStore.ts).

import { existsSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { armyTraces, cityPower, type GameState } from '../src/game/rules.ts'
import type { Point, RaceId } from '../src/game/config.ts'
import { restoreState } from '../src/game/save.ts'
import type { Neighbour } from '../src/game/views.ts'
import { ARMY_TABLES, armyStore } from './armyStore.ts'
import { BOSS_TABLES, bossStore } from './bossStore.ts'
import { COMMON_TABLES, commonStore } from './commonStore.ts'
import { createChanges } from './changes.ts'
import { GARRISON_TABLES, garrisonStore } from './garrisonStore.ts'
import { GUILD_TABLES, TERRITORY_TABLES, guildStore } from './guildStore.ts'
import { HOLY_TABLES, holyStore } from './holyStore.ts'
import { MONSTER_TABLES, monsterStore } from './monsterStore.ts'
import { SPY_TABLES, spyStore } from './spyStore.ts'
import { RALLY_TABLES, rallyStore } from './rallyStore.ts'
import { WAR_TABLES, warStore } from './warStore.ts'

/**
 * Les versions successives de la base. Pour la faire évoluer, on ajoute une étape à la fin de
 * la liste, sans jamais modifier les précédentes : chaque base est mise à jour au démarrage.
 */
const MIGRATIONS = [
  `CREATE TABLE accounts (
     id INTEGER PRIMARY KEY,
     name TEXT NOT NULL,
     name_key TEXT NOT NULL UNIQUE,
     password_hash TEXT NOT NULL,
     created_at INTEGER NOT NULL
   );
   CREATE TABLE sessions (
     token_hash TEXT PRIMARY KEY,
     account_id INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
     created_at INTEGER NOT NULL,
     used_at INTEGER NOT NULL
   );
   CREATE INDEX sessions_by_account ON sessions (account_id);
   CREATE TABLE games (
     account_id INTEGER PRIMARY KEY REFERENCES accounts (id) ON DELETE CASCADE,
     state TEXT NOT NULL,
     saved_at INTEGER NOT NULL
   );`,
  // Les guildes : leurs membres, les demandes d'entrée, la discussion et l'entraide.
  GUILD_TABLES,
  // Le monde partagé : la place de chaque cité et le niveau de son Château, tirés de sa partie, pour trouver vite
  // les places prises et les voisins d'un joueur.
  `ALTER TABLE games ADD COLUMN city_x INTEGER;
   ALTER TABLE games ADD COLUMN city_y INTEGER;
   ALTER TABLE games ADD COLUMN castle INTEGER NOT NULL DEFAULT 0;
   UPDATE games SET
     city_x = json_extract(state, '$.city.x'),
     city_y = json_extract(state, '$.city.y'),
     castle = coalesce(json_extract(state, '$.levels.castle'), 0);
   CREATE INDEX games_by_place ON games (city_x, city_y);`,
  // Le territoire des guildes : leurs forts et leurs tours.
  TERRITORY_TABLES,
  // Les aides en plus que donne la Maison de la guilde de celui qui demande, retenues avec sa demande.
  'ALTER TABLE guild_helps ADD COLUMN hall_helps INTEGER NOT NULL DEFAULT 0;',
  // Les lieux saints : qui les tient, où en sont les guildes qui veulent les prendre, et les victoires comptées.
  HOLY_TABLES,
  // Les attaques entre joueurs : les armées en marche sur la cité d'un autre, et l'heure de leur arrivée.
  WAR_TABLES,
  // Les garnisons des postes des guildes, que les attaques visent aussi ; et les coups qu'encaisse le fort.
  GARRISON_TABLES,
  // Les éclaireurs partis espionner la cité d'un autre joueur, ou le poste d'une autre guilde.
  SPY_TABLES,
  // Quand un joueur a effacé sa partie pour la dernière fois (null : jamais) : il attend avant de donner au trésor.
  'ALTER TABLE accounts ADD COLUMN restarted_at INTEGER;',
  // Les armées dehors, telles que les autres joueurs peuvent les voir passer.
  ARMY_TABLES,
  // Les gisements communs : ce qu'il en reste, et qui les récolte. Chaque partie y passe à l'heure de cette mise à jour.
  COMMON_TABLES,
  MONSTER_TABLES,
  // Les attaques qui poursuivent une armée, et non une cité : le numéro de cette armée chez le joueur visé.
  'ALTER TABLE wars ADD COLUMN army INTEGER;',
  // Le peuple de chaque cité, tiré de sa partie : la grande carte montre son Château à tous.
  `ALTER TABLE games ADD COLUMN race TEXT NOT NULL DEFAULT 'humans';
   UPDATE games SET race = coalesce(json_extract(state, '$.race'), 'humans');`,
  // La puissance de chaque cité, la part que tous voient (cityPower). Seules les règles savent la calculer : `fillPower`
  // s'en charge pour les parties déjà enregistrées (null : pas encore fait).
  'ALTER TABLE games ADD COLUMN power INTEGER;',
  // Les ralliements qui se rassemblent, et leurs armées.
  RALLY_TABLES,
  // Les attaques d'un même ralliement portent le numéro de la première : elles livrent une seule bataille.
  'ALTER TABLE wars ADD COLUMN rally INTEGER;',
  // Les boss qu'a découverts chaque guilde.
  BOSS_TABLES,
]

export interface Account {
  id: number
  name: string
}

export type Store = ReturnType<typeof openStore>

/** Ouvre la base (`:memory:` pour une base éphémère, dans les tests) et la met à jour si besoin. */
export function openStore(file: string) {
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;')
  keepBefore(db, file)
  migrate(db)
  fillPower(db)

  const armies = armyStore(db)
  const changes = createChanges()
  const sql = {
    createAccount: db.prepare(
      `INSERT INTO accounts (name, name_key, password_hash, created_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (name_key) DO NOTHING RETURNING id`,
    ),
    findAccount: db.prepare('SELECT id, name, password_hash FROM accounts WHERE name_key = ?'),
    accountById: db.prepare('SELECT id, name FROM accounts WHERE id = ?'),
    createSession: db.prepare('INSERT INTO sessions (token_hash, account_id, created_at, used_at) VALUES (?, ?, ?, ?)'),
    findSession: db.prepare(
      `SELECT accounts.id, accounts.name FROM sessions JOIN accounts ON accounts.id = sessions.account_id
       WHERE sessions.token_hash = ? AND sessions.used_at >= ?`,
    ),
    touchSession: db.prepare('UPDATE sessions SET used_at = ? WHERE token_hash = ?'),
    deleteSession: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
    deleteOldSessions: db.prepare('DELETE FROM sessions WHERE used_at < ?'),
    loadGame: db.prepare('SELECT state FROM games WHERE account_id = ?'),
    saveGame: db.prepare(
      `INSERT INTO games (account_id, state, saved_at, city_x, city_y, castle, race, power) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (account_id) DO UPDATE SET state = excluded.state, saved_at = excluded.saved_at,
         city_x = excluded.city_x, city_y = excluded.city_y, castle = excluded.castle, race = excluded.race,
         power = excluded.power`,
    ),
    raided: db.prepare('SELECT account_id FROM games WHERE castle >= ? AND saved_at >= ?'),
    takenPlaces: db.prepare('SELECT city_x, city_y FROM games WHERE city_x IS NOT NULL'),
    latestPlace: db.prepare('SELECT city_x, city_y FROM games WHERE city_x IS NOT NULL ORDER BY account_id DESC LIMIT 1'),
    placeHolder: db.prepare('SELECT account_id FROM games WHERE city_x = ? AND city_y = ? AND account_id < ? ORDER BY account_id LIMIT 1'),
    placeOf: db.prepare('SELECT city_x, city_y FROM games WHERE account_id = ? AND city_x IS NOT NULL'),
    neighbours: db.prepare(
      `SELECT accounts.id, accounts.name, games.city_x, games.city_y, games.castle, games.race, games.power,
         guilds.id AS guild_id, guilds.name AS guild_name, guilds.tag, guilds.emblem
       FROM games
       JOIN accounts ON accounts.id = games.account_id
       LEFT JOIN guild_members ON guild_members.account_id = games.account_id
       LEFT JOIN guilds ON guilds.id = guild_members.guild_id
       WHERE games.account_id != ? AND games.city_x BETWEEN ? AND ? AND games.city_y BETWEEN ? AND ?`,
    ),
    deleteGame: db.prepare('DELETE FROM games WHERE account_id = ?'),
    hasGame: db.prepare('SELECT 1 FROM games WHERE account_id = ?'),
    setRestarted: db.prepare('UPDATE accounts SET restarted_at = ? WHERE id = ?'),
    restartedAt: db.prepare('SELECT restarted_at FROM accounts WHERE id = ?'),
  }
  const lairs = monsterStore(db)

  return {
    /**
     * Tout ce que `run` écrit est enregistré ensemble, ou pas du tout s'il échoue (ou si le serveur s'arrête au milieu).
     * `run` ne doit rien attendre (pas d'« await ») : une autre demande s'y mêlerait. Une transaction n'en contient pas
     * une autre.
     */
    transaction<T>(run: () => T extends Promise<unknown> ? never : T): T {
      db.exec('BEGIN IMMEDIATE')
      try {
        const result = run()
        db.exec('COMMIT')
        return result
      } catch (error) {
        if (db.isTransaction) db.exec('ROLLBACK')
        lairs.forget()
        throw error
      }
    },

    /** Crée un compte, ou renvoie null si le nom est déjà pris. */
    createAccount(name: string, nameKey: string, passwordHash: string, now: number): Account | null {
      const row = sql.createAccount.get(name, nameKey, passwordHash, now)
      return row ? { id: Number(row.id), name } : null
    },

    findAccount(nameKey: string): (Account & { passwordHash: string }) | null {
      const row = sql.findAccount.get(nameKey)
      return row ? { id: Number(row.id), name: String(row.name), passwordHash: String(row.password_hash) } : null
    },

    /** Un compte, par son numéro (null s'il n'existe pas). */
    accountById(id: number): Account | null {
      const row = sql.accountById.get(id)
      return row ? { id: Number(row.id), name: String(row.name) } : null
    },

    createSession(tokenHash: string, accountId: number, now: number) {
      sql.createSession.run(tokenHash, accountId, now, now)
    },

    /** Le compte de cette session, si elle existe et a servi depuis `since`. */
    findSession(tokenHash: string, since: number): Account | null {
      const row = sql.findSession.get(tokenHash, since)
      return row ? { id: Number(row.id), name: String(row.name) } : null
    },

    touchSession(tokenHash: string, now: number) {
      sql.touchSession.run(now, tokenHash)
    },

    deleteSession(tokenHash: string) {
      sql.deleteSession.run(tokenHash)
    },

    /** Oublie les sessions qui n'ont plus servi depuis `before`. */
    deleteOldSessions(before: number) {
      sql.deleteOldSessions.run(before)
    },

    /** La partie enregistrée d'un joueur, relue par `restoreState` : null s'il n'en a pas, ou si elle est abîmée. */
    loadGame(accountId: number): GameState | null {
      const row = sql.loadGame.get(accountId)
      if (!row) return null
      try {
        return restoreState(JSON.parse(String(row.state)))
      } catch {
        // Ce n'est même pas du JSON.
        return null
      }
    },

    /** Ce joueur a-t-il une partie enregistrée, même abîmée ? */
    hasGame: (accountId: number) => sql.hasGame.get(accountId) !== undefined,

    /** Enregistre une partie. `visit` : elle n'a fait qu'avancer jusqu'à maintenant (voir changes.ts). */
    saveGame(accountId: number, state: GameState, now: number, visit = false) {
      const { city, levels, race } = state
      sql.saveGame.run(accountId, JSON.stringify(state), now, city.x, city.y, levels.castle, race, cityPower(state))
      armies.replace(accountId, armyTraces(state))
      if (visit) changes.visited(accountId)
      else changes.touchGame(accountId)
    },

    /** Les places où se dresse déjà une cité (leurs clés « x,y »). */
    takenPlaces(): Set<string> {
      return new Set(sql.takenPlaces.all().map((row) => `${row.city_x},${row.city_y}`))
    },

    /** La place de la cité du dernier arrivé (le plus récent des comptes qui ont une partie), ou null. */
    latestPlace(): Point | null {
      const row = sql.latestPlace.get()
      return row ? { x: Number(row.city_x), y: Number(row.city_y) } : null
    },

    /** Un joueur plus ancien a-t-il déjà sa cité à cette place ? Alors elle est à lui. */
    placeHeldBefore(place: Point, accountId: number): boolean {
      return sql.placeHolder.get(place.x, place.y, accountId) !== undefined
    },

    /** La place de la cité d'un joueur, telle qu'elle est enregistrée (null sans partie). */
    placeOf(accountId: number): Point | null {
      const row = sql.placeOf.get(accountId)
      return row ? { x: Number(row.city_x), y: Number(row.city_y) } : null
    },

    /** Les cités des autres joueurs autour d'une place, des plus proches aux plus lointaines : seulement celles que `seen` montre. */
    neighbours(place: Point, accountId: number, radius: number, max: number, seen: (city: Point) => boolean = () => true): Neighbour[] {
      const rows = sql.neighbours.all(accountId, place.x - radius, place.x + radius, place.y - radius, place.y + radius)
      const near = rows
        .map((row) => ({
          id: Number(row.id),
          name: String(row.name),
          x: Number(row.city_x),
          y: Number(row.city_y),
          castle: Number(row.castle),
          race: String(row.race) as RaceId,
          power: Number(row.power ?? 0),
          guild:
            row.guild_id === null
              ? null
              : { id: Number(row.guild_id), name: String(row.guild_name), tag: String(row.tag), emblem: String(row.emblem) },
          distance: Math.sqrt((Number(row.city_x) - place.x) ** 2 + (Number(row.city_y) - place.y) ** 2),
        }))
        .filter((city) => city.distance <= radius && seen(city))
        .sort((a, b) => a.distance - b.distance || a.id - b.id)
        .slice(0, max)
      return near.map(({ distance: _distance, ...city }) => city)
    },

    /** Les joueurs dont la cité attire (ou attirera bientôt) des raids, et dont la partie a été enregistrée depuis cette heure. */
    raided: (castle: number, since: number): number[] => sql.raided.all(castle, since).map((row) => Number(row.account_id)),

    /** Efface la partie d'un joueur, et retient quand. */
    deleteGame(accountId: number, now: number) {
      sql.deleteGame.run(accountId)
      sql.setRestarted.run(now, accountId)
      changes.touchGame(accountId)
    },

    /** Quand ce joueur a effacé sa partie pour la dernière fois (null : jamais). */
    restartedAt(accountId: number): number | null {
      const at = sql.restartedAt.get(accountId)?.restarted_at ?? null
      return at === null ? null : Number(at)
    },

    /** Les guildes. */
    guilds: guildStore(db, changes),

    /** Les lieux saints. */
    holy: holyStore(db),

    /** Les attaques entre joueurs. */
    wars: warStore(db),

    /** Les garnisons des postes des guildes. */
    garrisons: garrisonStore(db),
    spies: spyStore(db),

    /** Les armées dehors, pour les montrer aux autres joueurs. */
    armies,

    /** Les gisements communs à tous les joueurs. */
    commons: commonStore(db),

    /** Les ralliements qui se rassemblent. */
    rallies: rallyStore(db),
    bosses: bossStore(db),

    /** Les monstres communs à tous les joueurs. */
    monsters: lairs,

    /** Les numéros des parties et des guildes qui changent. */
    changes,

    close() {
      db.close()
    },
  }
}

const versionOf = (db: DatabaseSync) => Number(db.prepare('PRAGMA user_version').get()?.user_version ?? 0)

/**
 * Juste avant une mise à jour, une copie de la base est gardée à côté d'elle (« royaume.db.avant-v13 ») : de quoi revenir
 * en arrière. Une base neuve, ou déjà à jour, n'en a pas besoin.
 */
function keepBefore(db: DatabaseSync, file: string) {
  const version = versionOf(db)
  if (file === ':memory:' || version === 0 || version >= MIGRATIONS.length) return
  const copy = `${file}.avant-v${MIGRATIONS.length}`
  if (!existsSync(copy)) db.prepare('VACUUM INTO ?').run(copy)
}

function migrate(db: DatabaseSync) {
  const version = versionOf(db)
  for (let step = version; step < MIGRATIONS.length; step++) {
    // Chaque étape s'applique en entier, ou pas du tout.
    db.exec('BEGIN')
    try {
      db.exec(MIGRATIONS[step])
      db.exec(`PRAGMA user_version = ${step + 1}`)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
}

/** Calcule la puissance des parties enregistrées avant qu'on la garde à part. Une partie abîmée vaut 0 : sa cité n'en montre pas. */
function fillPower(db: DatabaseSync) {
  const update = db.prepare('UPDATE games SET power = ? WHERE account_id = ?')
  const powerOf = (json: string) => {
    try {
      const state = restoreState(JSON.parse(json))
      return state ? cityPower(state) : 0
    } catch {
      return 0
    }
  }
  const missing = db.prepare('SELECT account_id FROM games WHERE power IS NULL').all()
  const load = db.prepare('SELECT state FROM games WHERE account_id = ?')
  for (const { account_id } of missing) update.run(powerOf(String(load.get(account_id)?.state)), account_id)
}
