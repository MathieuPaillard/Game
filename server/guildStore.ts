// Les guildes dans la base du serveur : les guildes elles-mêmes (avec leur trésor et leurs recherches),
// leurs membres, les demandes d'entrée, la discussion, les demandes d'aide, et leur territoire (leurs forts et
// leurs tours). Les tables sont créées par la deuxième et la quatrième étape de MIGRATIONS, dans db.ts.

import type { DatabaseSync } from 'node:sqlite'
import { GUILD_MESSAGES_KEPT, type GuildRankId, type GuildTechId, type Point, type Resources, type StructureKind } from '../src/game/config.ts'
import type { GuildResearch } from '../src/game/guilds.ts'
import type { HelpWork } from '../src/game/rules.ts'
import type { GuildStructure } from '../src/game/territory.ts'

export const GUILD_TABLES = `
  CREATE TABLE guilds (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    name_key TEXT NOT NULL UNIQUE,
    tag TEXT NOT NULL UNIQUE,
    emblem TEXT NOT NULL,
    description TEXT NOT NULL,
    open INTEGER NOT NULL,
    treasury TEXT NOT NULL,
    techs TEXT NOT NULL,
    research TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE guild_members (
    account_id INTEGER PRIMARY KEY REFERENCES accounts (id) ON DELETE CASCADE,
    guild_id INTEGER NOT NULL REFERENCES guilds (id) ON DELETE CASCADE,
    rank TEXT NOT NULL,
    helps INTEGER NOT NULL DEFAULT 0,
    donated REAL NOT NULL DEFAULT 0,
    joined_at INTEGER NOT NULL
  );
  CREATE INDEX guild_members_by_guild ON guild_members (guild_id);
  CREATE TABLE guild_requests (
    account_id INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    guild_id INTEGER NOT NULL REFERENCES guilds (id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (account_id, guild_id)
  );
  CREATE INDEX guild_requests_by_guild ON guild_requests (guild_id);
  CREATE TABLE guild_messages (
    id INTEGER PRIMARY KEY,
    guild_id INTEGER NOT NULL REFERENCES guilds (id) ON DELETE CASCADE,
    author TEXT,
    text TEXT NOT NULL,
    at INTEGER NOT NULL
  );
  CREATE INDEX guild_messages_by_guild ON guild_messages (guild_id, id);
  CREATE TABLE guild_helps (
    id INTEGER PRIMARY KEY,
    guild_id INTEGER NOT NULL REFERENCES guilds (id) ON DELETE CASCADE,
    account_id INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    work TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    duration INTEGER NOT NULL,
    ends_at INTEGER NOT NULL,
    helpers TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX guild_helps_by_guild ON guild_helps (guild_id);
`

/** Le territoire des guildes : leurs forts et leurs tours, sur la carte commune. */
export const TERRITORY_TABLES = `
  CREATE TABLE guild_structures (
    id INTEGER PRIMARY KEY,
    guild_id INTEGER NOT NULL REFERENCES guilds (id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    x INTEGER NOT NULL,
    y INTEGER NOT NULL,
    started_at INTEGER NOT NULL,
    ends_at INTEGER NOT NULL
  );
  CREATE INDEX guild_structures_by_guild ON guild_structures (guild_id);
  CREATE INDEX guild_structures_by_place ON guild_structures (x, y);
`

/** Un bâtiment d'une guilde, avec de quoi la reconnaître sur la carte : son nom, son sigle, son blason. */
export interface MapStructure extends GuildStructure {
  guildName: string
  tag: string
  emblem: string
}

export interface Guild {
  id: number
  name: string
  tag: string
  emblem: string
  description: string
  /** Ouverte : on y entre librement. Sinon, sur demande. */
  open: boolean
  treasury: Resources
  techs: Partial<Record<GuildTechId, number>>
  research: GuildResearch | null
  createdAt: number
}

export interface Member {
  accountId: number
  name: string
  guildId: number
  rank: GuildRankId
  /** Les aides données, et les ressources données au trésor : la contribution du membre. */
  helps: number
  donated: number
  joinedAt: number
  /** La dernière fois que le joueur a servi sa session (null s'il n'en a plus). */
  seenAt: number | null
}

export interface JoinRequest {
  accountId: number
  name: string
  guildId: number
  createdAt: number
}

export interface Message {
  id: number
  /** Le nom de qui l'a écrit ; null pour un message du jeu (une arrivée, une recherche terminée…). */
  author: string | null
  text: string
  at: number
}

export interface HelpRequest {
  id: number
  guildId: number
  accountId: number
  name: string
  work: HelpWork
  startedAt: number
  /** La durée du travail quand l'aide a été demandée, qui fixe ce que vaut chaque aide. */
  duration: number
  endsAt: number
  /** Les comptes qui ont déjà aidé. */
  helpers: number[]
  /** Les aides en plus que donne la Maison de la guilde de celui qui demande (au moment de sa demande). */
  hallHelps: number
  createdAt: number
}

type Row = Record<string, unknown>

function toGuild(row: Row): Guild {
  return {
    id: Number(row.id),
    name: String(row.name),
    tag: String(row.tag),
    emblem: String(row.emblem),
    description: String(row.description),
    open: Number(row.open) === 1,
    treasury: JSON.parse(String(row.treasury)),
    techs: JSON.parse(String(row.techs)),
    research: row.research === null ? null : JSON.parse(String(row.research)),
    createdAt: Number(row.created_at),
  }
}

function toMember(row: Row): Member {
  return {
    accountId: Number(row.account_id),
    name: String(row.name),
    guildId: Number(row.guild_id),
    rank: String(row.rank) as GuildRankId,
    helps: Number(row.helps),
    donated: Number(row.donated),
    joinedAt: Number(row.joined_at),
    seenAt: row.seen_at === null ? null : Number(row.seen_at),
  }
}

function toStructure(row: Row): GuildStructure {
  return {
    id: Number(row.id),
    guild: Number(row.guild_id),
    kind: String(row.kind) as StructureKind,
    x: Number(row.x),
    y: Number(row.y),
    startedAt: Number(row.started_at),
    endsAt: Number(row.ends_at),
    hits: Number(row.hits ?? 0),
    hitAt: Number(row.hit_at ?? 0),
  }
}

function toHelp(row: Row): HelpRequest {
  return {
    id: Number(row.id),
    guildId: Number(row.guild_id),
    accountId: Number(row.account_id),
    name: String(row.name),
    work: JSON.parse(String(row.work)),
    startedAt: Number(row.started_at),
    duration: Number(row.duration),
    endsAt: Number(row.ends_at),
    helpers: JSON.parse(String(row.helpers)),
    hallHelps: Number(row.hall_helps ?? 0),
    createdAt: Number(row.created_at),
  }
}

/** Échappe un texte cherché avec LIKE : % et _ y sont des jokers. */
function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
}

const MEMBER_COLUMNS = `guild_members.*, accounts.name,
  (SELECT MAX(used_at) FROM sessions WHERE sessions.account_id = guild_members.account_id) AS seen_at`

export function guildStore(db: DatabaseSync) {
  const sql = {
    createGuild: db.prepare(
      `INSERT INTO guilds (name, name_key, tag, emblem, description, open, treasury, techs, research, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, '{}', NULL, ?)
       ON CONFLICT DO NOTHING RETURNING id`,
    ),
    findGuild: db.prepare('SELECT * FROM guilds WHERE id = ?'),
    nameTaken: db.prepare('SELECT id FROM guilds WHERE name_key = ? AND id != ?'),
    tagTaken: db.prepare('SELECT id FROM guilds WHERE tag = ? AND id != ?'),
    saveGuild: db.prepare(
      `UPDATE guilds SET name = ?, name_key = ?, tag = ?, emblem = ?, description = ?, open = ?, treasury = ?,
       techs = ?, research = ? WHERE id = ?`,
    ),
    deleteGuild: db.prepare('DELETE FROM guilds WHERE id = ?'),
    searchGuilds: db.prepare(
      `SELECT guilds.*, (SELECT COUNT(*) FROM guild_members WHERE guild_members.guild_id = guilds.id) AS members
       FROM guilds WHERE name_key LIKE ? ESCAPE '\\' OR tag LIKE ? ESCAPE '\\'
       ORDER BY members DESC, guilds.id LIMIT ?`,
    ),
    memberOf: db.prepare(
      `SELECT ${MEMBER_COLUMNS} FROM guild_members JOIN accounts ON accounts.id = guild_members.account_id
       WHERE guild_members.account_id = ?`,
    ),
    members: db.prepare(
      `SELECT ${MEMBER_COLUMNS} FROM guild_members JOIN accounts ON accounts.id = guild_members.account_id
       WHERE guild_members.guild_id = ? ORDER BY guild_members.joined_at, guild_members.account_id`,
    ),
    countMembers: db.prepare('SELECT COUNT(*) AS count FROM guild_members WHERE guild_id = ?'),
    addMember: db.prepare('INSERT INTO guild_members (account_id, guild_id, rank, joined_at) VALUES (?, ?, ?, ?)'),
    removeMember: db.prepare('DELETE FROM guild_members WHERE account_id = ?'),
    setRank: db.prepare('UPDATE guild_members SET rank = ? WHERE account_id = ?'),
    addHelps: db.prepare('UPDATE guild_members SET helps = helps + ? WHERE account_id = ?'),
    addDonated: db.prepare('UPDATE guild_members SET donated = donated + ? WHERE account_id = ?'),
    addRequest: db.prepare('INSERT INTO guild_requests (account_id, guild_id, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING'),
    deleteRequest: db.prepare('DELETE FROM guild_requests WHERE account_id = ? AND guild_id = ?'),
    deleteRequestsOf: db.prepare('DELETE FROM guild_requests WHERE account_id = ?'),
    deleteOldRequests: db.prepare('DELETE FROM guild_requests WHERE created_at < ?'),
    requestsOf: db.prepare(
      `SELECT guild_requests.*, accounts.name FROM guild_requests JOIN accounts ON accounts.id = guild_requests.account_id
       WHERE guild_requests.account_id = ? ORDER BY guild_requests.created_at`,
    ),
    requestsFor: db.prepare(
      `SELECT guild_requests.*, accounts.name FROM guild_requests JOIN accounts ON accounts.id = guild_requests.account_id
       WHERE guild_requests.guild_id = ? ORDER BY guild_requests.created_at`,
    ),
    addMessage: db.prepare('INSERT INTO guild_messages (guild_id, author, text, at) VALUES (?, ?, ?, ?) RETURNING id'),
    trimMessages: db.prepare(
      `DELETE FROM guild_messages WHERE guild_id = ? AND id <= (
         SELECT id FROM guild_messages WHERE guild_id = ? ORDER BY id DESC LIMIT 1 OFFSET ?)`,
    ),
    messagesAfter: db.prepare(
      `SELECT * FROM (SELECT * FROM guild_messages WHERE guild_id = ? AND id > ? ORDER BY id DESC LIMIT ?) ORDER BY id`,
    ),
    addHelp: db.prepare(
      `INSERT INTO guild_helps (guild_id, account_id, work, started_at, duration, ends_at, helpers, created_at, hall_helps)
       VALUES (?, ?, ?, ?, ?, ?, '[]', ?, ?) RETURNING id`,
    ),
    helpsFor: db.prepare(
      `SELECT guild_helps.*, accounts.name FROM guild_helps JOIN accounts ON accounts.id = guild_helps.account_id
       WHERE guild_helps.guild_id = ? ORDER BY guild_helps.id`,
    ),
    findHelp: db.prepare(
      `SELECT guild_helps.*, accounts.name FROM guild_helps JOIN accounts ON accounts.id = guild_helps.account_id
       WHERE guild_helps.id = ?`,
    ),
    updateHelp: db.prepare('UPDATE guild_helps SET helpers = ?, ends_at = ? WHERE id = ?'),
    deleteHelp: db.prepare('DELETE FROM guild_helps WHERE id = ?'),
    deleteHelpsOf: db.prepare('DELETE FROM guild_helps WHERE account_id = ?'),
    deleteEndedHelps: db.prepare('DELETE FROM guild_helps WHERE guild_id = ? AND ends_at <= ?'),
    addStructure: db.prepare(
      'INSERT INTO guild_structures (guild_id, kind, x, y, started_at, ends_at) VALUES (?, ?, ?, ?, ?, ?) RETURNING id',
    ),
    findStructure: db.prepare('SELECT * FROM guild_structures WHERE id = ?'),
    structuresOf: db.prepare('SELECT * FROM guild_structures WHERE guild_id = ? ORDER BY id'),
    structuresNear: db.prepare(
      `SELECT guild_structures.*, guilds.name AS guild_name, guilds.tag, guilds.emblem
       FROM guild_structures JOIN guilds ON guilds.id = guild_structures.guild_id
       WHERE guild_structures.x BETWEEN ? AND ? AND guild_structures.y BETWEEN ? AND ? ORDER BY guild_structures.id`,
    ),
    deleteStructure: db.prepare('DELETE FROM guild_structures WHERE id = ?'),
    hitStructure: db.prepare('UPDATE guild_structures SET hits = ?, hit_at = ? WHERE id = ?'),
    deleteStructuresOf: db.prepare('DELETE FROM guild_structures WHERE guild_id = ?'),
  }

  return {
    /** Fonde une guilde ; null si son nom ou son sigle est déjà pris. */
    createGuild(
      fields: { name: string; nameKey: string; tag: string; emblem: string; description: string; open: boolean },
      treasury: Resources,
      now: number,
    ): number | null {
      const row = sql.createGuild.get(
        fields.name,
        fields.nameKey,
        fields.tag,
        fields.emblem,
        fields.description,
        fields.open ? 1 : 0,
        JSON.stringify(treasury),
        now,
      )
      return row ? Number(row.id) : null
    },

    findGuild(id: number): Guild | null {
      const row = sql.findGuild.get(id)
      return row ? toGuild(row) : null
    },

    /** Ce nom (sa clé) ou ce sigle est-il pris par une autre guilde que `except` ? */
    nameTaken: (nameKey: string, except = 0) => sql.nameTaken.get(nameKey, except) !== undefined,
    tagTaken: (tag: string, except = 0) => sql.tagTaken.get(tag, except) !== undefined,

    saveGuild(guild: Guild, nameKey: string) {
      sql.saveGuild.run(
        guild.name,
        nameKey,
        guild.tag,
        guild.emblem,
        guild.description,
        guild.open ? 1 : 0,
        JSON.stringify(guild.treasury),
        JSON.stringify(guild.techs),
        guild.research ? JSON.stringify(guild.research) : null,
        guild.id,
      )
    },

    deleteGuild(id: number) {
      sql.deleteGuild.run(id)
    },

    /** Les guildes dont le nom ou le sigle contient ce texte (toutes s'il est vide), les plus grandes d'abord. */
    searchGuilds(text: string, limit: number): (Guild & { members: number })[] {
      const pattern = likePattern(text.toLowerCase())
      const tagPattern = likePattern(text.toUpperCase())
      return sql.searchGuilds.all(pattern, tagPattern, limit).map((row) => ({ ...toGuild(row), members: Number(row.members) }))
    },

    memberOf(accountId: number): Member | null {
      const row = sql.memberOf.get(accountId)
      return row ? toMember(row) : null
    },

    members(guildId: number): Member[] {
      return sql.members.all(guildId).map(toMember)
    },

    countMembers: (guildId: number) => Number(sql.countMembers.get(guildId)?.count ?? 0),

    addMember(guildId: number, accountId: number, rank: GuildRankId, now: number) {
      sql.addMember.run(accountId, guildId, rank, now)
    },

    removeMember(accountId: number) {
      sql.removeMember.run(accountId)
    },

    setRank(accountId: number, rank: GuildRankId) {
      sql.setRank.run(rank, accountId)
    },

    addHelps(accountId: number, count: number) {
      sql.addHelps.run(count, accountId)
    },

    addDonated(accountId: number, amount: number) {
      sql.addDonated.run(amount, accountId)
    },

    addRequest(accountId: number, guildId: number, now: number) {
      sql.addRequest.run(accountId, guildId, now)
    },

    deleteRequest(accountId: number, guildId: number) {
      sql.deleteRequest.run(accountId, guildId)
    },

    deleteRequestsOf(accountId: number) {
      sql.deleteRequestsOf.run(accountId)
    },

    /** Oublie les demandes d'entrée faites avant `before`. */
    deleteOldRequests(before: number) {
      sql.deleteOldRequests.run(before)
    },

    requestsOf(accountId: number): JoinRequest[] {
      return sql.requestsOf.all(accountId).map(toRequest)
    },

    requestsFor(guildId: number): JoinRequest[] {
      return sql.requestsFor.all(guildId).map(toRequest)
    },

    /** Écrit un message (author null : un message du jeu) ; la guilde ne garde que les plus récents. */
    addMessage(guildId: number, author: string | null, text: string, at: number): Message {
      const row = sql.addMessage.get(guildId, author, text, at)
      sql.trimMessages.run(guildId, guildId, GUILD_MESSAGES_KEPT)
      return { id: Number(row?.id), author, text, at }
    },

    /** Les messages écrits après celui-ci (les `limit` derniers), du plus ancien au plus récent. */
    messagesAfter(guildId: number, afterId: number, limit: number): Message[] {
      return sql.messagesAfter.all(guildId, afterId, limit).map((row) => ({
        id: Number(row.id),
        author: row.author === null ? null : String(row.author),
        text: String(row.text),
        at: Number(row.at),
      }))
    },

    addHelp(
      guildId: number,
      accountId: number,
      work: HelpWork,
      startedAt: number,
      endsAt: number,
      now: number,
      hallHelps = 0,
    ): number {
      const row = sql.addHelp.get(guildId, accountId, JSON.stringify(work), startedAt, endsAt - startedAt, endsAt, now, hallHelps)
      return Number(row?.id)
    },

    /** Les demandes d'aide de la guilde dont le travail n'est pas encore fini. */
    helpsFor(guildId: number, now: number): HelpRequest[] {
      sql.deleteEndedHelps.run(guildId, now)
      return sql.helpsFor.all(guildId).map(toHelp)
    },

    findHelp(id: number): HelpRequest | null {
      const row = sql.findHelp.get(id)
      return row ? toHelp(row) : null
    },

    updateHelp(id: number, helpers: number[], endsAt: number) {
      sql.updateHelp.run(JSON.stringify(helpers), endsAt, id)
    },

    deleteHelp(id: number) {
      sql.deleteHelp.run(id)
    },

    deleteHelpsOf(accountId: number) {
      sql.deleteHelpsOf.run(accountId)
    },

    /** Un fort ou une tour mis en chantier ; renvoie son numéro. */
    addStructure(guildId: number, kind: StructureKind, place: Point, startedAt: number, endsAt: number): number {
      const row = sql.addStructure.get(guildId, kind, place.x, place.y, startedAt, endsAt)
      return Number(row?.id)
    },

    findStructure(id: number): GuildStructure | null {
      const row = sql.findStructure.get(id)
      return row ? toStructure(row) : null
    },

    /** Les bâtiments d'une guilde, dans l'ordre où ils ont été mis en chantier. */
    structuresOf(guildId: number): GuildStructure[] {
      return sql.structuresOf.all(guildId).map(toStructure)
    },

    /** Les bâtiments de toutes les guildes à moins de `reach` d'un point (sur chaque axe : un carré autour de lui). */
    structuresNear(place: Point, reach: number): MapStructure[] {
      return sql.structuresNear.all(place.x - reach, place.x + reach, place.y - reach, place.y + reach).map((row) => ({
        ...toStructure(row),
        guildName: String(row.guild_name),
        tag: String(row.tag),
        emblem: String(row.emblem),
      }))
    },

    /** Le fort encaisse une victoire : ses coups, et l'heure du dernier (il se répare ensuite). */
    hitStructure(id: number, hits: number, at: number) {
      sql.hitStructure.run(hits, at, id)
    },

    deleteStructure(id: number) {
      sql.deleteStructure.run(id)
    },

    /** Tout le territoire d'une guilde tombe (son fort démoli). */
    deleteStructuresOf(guildId: number) {
      sql.deleteStructuresOf.run(guildId)
    },
  }
}

function toRequest(row: Row): JoinRequest {
  return { accountId: Number(row.account_id), name: String(row.name), guildId: Number(row.guild_id), createdAt: Number(row.created_at) }
}

export type GuildStore = ReturnType<typeof guildStore>
