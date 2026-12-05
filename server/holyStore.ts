// Les lieux saints dans la base du serveur : la guilde qui tient chacun (et le renfort que lui ont donné ses
// membres), où en est chaque guilde qui veut le prendre, et les victoires de chaque joueur déjà comptées. Les
// tables sont créées par la sixième étape de MIGRATIONS, dans db.ts ; les règles sont dans holy.ts.

import type { DatabaseSync } from 'node:sqlite'
import type { PlaceId } from '../src/game/holy.ts'

export const HOLY_TABLES = `
  CREATE TABLE holy_places (
    place_id TEXT PRIMARY KEY,
    guild_id INTEGER NOT NULL REFERENCES guilds (id) ON DELETE CASCADE,
    taken_at INTEGER NOT NULL,
    reinforcement INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX holy_places_by_guild ON holy_places (guild_id);
  CREATE TABLE holy_progress (
    place_id TEXT NOT NULL,
    guild_id INTEGER NOT NULL REFERENCES guilds (id) ON DELETE CASCADE,
    victories INTEGER NOT NULL,
    PRIMARY KEY (place_id, guild_id)
  );
  CREATE TABLE holy_credits (
    account_id INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    place_id TEXT NOT NULL,
    victories INTEGER NOT NULL,
    PRIMARY KEY (account_id, place_id)
  );
`

/** Une guilde, telle qu'on la montre à côté d'un lieu saint. */
export interface GuildBadge {
  id: number
  name: string
  tag: string
  emblem: string
}

/** Un lieu saint tenu par une guilde. */
export interface Holding {
  place: PlaceId
  guild: GuildBadge
  takenAt: number
  /** Les compagnies que ses membres y ont ajoutées depuis qu'elle l'a pris : il en faut autant de plus aux autres. */
  reinforcement: number
}

/** Où en est une guilde qui veut prendre un lieu saint : les compagnies de gardiens que ses membres y ont vaincues. */
export interface Progress {
  place: PlaceId
  guild: GuildBadge
  victories: number
}

type Row = Record<string, unknown>

function toBadge(row: Row): GuildBadge {
  return { id: Number(row.guild_id), name: String(row.name), tag: String(row.tag), emblem: String(row.emblem) }
}

function toHolding(row: Row): Holding {
  return { place: String(row.place_id), guild: toBadge(row), takenAt: Number(row.taken_at), reinforcement: Number(row.reinforcement) }
}

function toProgress(row: Row): Progress {
  return { place: String(row.place_id), guild: toBadge(row), victories: Number(row.victories) }
}

export function holyStore(db: DatabaseSync) {
  const sql = {
    holdings: db.prepare(
      `SELECT holy_places.*, guilds.name, guilds.tag, guilds.emblem
       FROM holy_places JOIN guilds ON guilds.id = holy_places.guild_id ORDER BY holy_places.place_id`,
    ),
    holding: db.prepare(
      `SELECT holy_places.*, guilds.name, guilds.tag, guilds.emblem
       FROM holy_places JOIN guilds ON guilds.id = holy_places.guild_id WHERE holy_places.place_id = ?`,
    ),
    placesOf: db.prepare('SELECT place_id FROM holy_places WHERE guild_id = ?'),
    take: db.prepare(
      `INSERT INTO holy_places (place_id, guild_id, taken_at, reinforcement) VALUES (?, ?, ?, 0)
       ON CONFLICT (place_id) DO UPDATE SET guild_id = excluded.guild_id, taken_at = excluded.taken_at, reinforcement = 0`,
    ),
    reinforce: db.prepare('UPDATE holy_places SET reinforcement = ? WHERE place_id = ?'),
    progress: db.prepare(
      `SELECT holy_progress.*, guilds.name, guilds.tag, guilds.emblem
       FROM holy_progress JOIN guilds ON guilds.id = holy_progress.guild_id
       ORDER BY holy_progress.place_id, holy_progress.victories DESC, holy_progress.guild_id`,
    ),
    progressOf: db.prepare('SELECT victories FROM holy_progress WHERE place_id = ? AND guild_id = ?'),
    setProgress: db.prepare(
      `INSERT INTO holy_progress (place_id, guild_id, victories) VALUES (?, ?, ?)
       ON CONFLICT (place_id, guild_id) DO UPDATE SET victories = excluded.victories`,
    ),
    clearProgress: db.prepare('DELETE FROM holy_progress WHERE place_id = ?'),
    credits: db.prepare('SELECT place_id, victories FROM holy_credits WHERE account_id = ?'),
    setCredit: db.prepare(
      `INSERT INTO holy_credits (account_id, place_id, victories) VALUES (?, ?, ?)
       ON CONFLICT (account_id, place_id) DO UPDATE SET victories = excluded.victories`,
    ),
  }

  return {
    /** Les lieux saints que tiennent des guildes (les autres sont aux gardiens). */
    holdings(): Holding[] {
      return sql.holdings.all().map(toHolding)
    },

    /** La guilde qui tient ce lieu saint, ou null : ses gardiens le tiennent. */
    holding(place: PlaceId): Holding | null {
      const row = sql.holding.get(place)
      return row ? toHolding(row) : null
    },

    /** Les lieux saints que tient une guilde. */
    placesOf(guildId: number): PlaceId[] {
      return sql.placesOf.all(guildId).map((row) => String(row.place_id))
    },

    /** Une guilde prend le lieu : il est à elle, sans renfort, et toutes les guildes repartent de zéro pour le lui prendre. */
    take(place: PlaceId, guildId: number, now: number) {
      sql.take.run(place, guildId, now)
      sql.clearProgress.run(place)
    },

    reinforce(place: PlaceId, reinforcement: number) {
      sql.reinforce.run(reinforcement, place)
    },

    /** Où en est chaque guilde, à chaque lieu saint : les plus avancées d'abord. */
    progress(): Progress[] {
      return sql.progress.all().map(toProgress)
    },

    progressOf(place: PlaceId, guildId: number): number {
      return Number(sql.progressOf.get(place, guildId)?.victories ?? 0)
    },

    setProgress(place: PlaceId, guildId: number, victories: number) {
      sql.setProgress.run(place, guildId, victories)
    },

    /** Les victoires d'un joueur déjà comptées, à chaque lieu saint (celles de sa partie : stats.placeVictories). */
    credits(accountId: number): Partial<Record<PlaceId, number>> {
      return Object.fromEntries(sql.credits.all(accountId).map((row) => [String(row.place_id), Number(row.victories)]))
    },

    setCredit(accountId: number, place: PlaceId, victories: number) {
      sql.setCredit.run(accountId, place, victories)
    },
  }
}

export type HolyStore = ReturnType<typeof holyStore>
