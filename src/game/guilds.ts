// Les règles des guildes, communes au serveur (qui décide) et au navigateur (qui montre ce qui est
// possible) : les rangs et leurs pouvoirs, les noms et les sigles, l'entraide, le trésor et les recherches
// de guilde. Les nombres sont dans config.ts ; ce qui change la cité d'un membre est dans city.ts.

import {
  BUILDINGS,
  GIFT_PER_CONTRIBUTION,
  GUILD_DESCRIPTION_MAX,
  GUILD_EMBLEMS,
  GUILD_HALL_HELPS,
  GUILD_MAX_SENESCHALS,
  GUILD_MESSAGE_MAX,
  GUILD_NAME_MAX,
  GUILD_NAME_MIN,
  GUILD_RANKS,
  GUILD_TAG_LENGTH,
  GUILD_TECHS,
  GUILD_TECH_COST,
  GUILD_TECH_COST_POWER,
  GUILD_TECH_HOURS_PER_LEVEL,
  GUILD_TECH_MAX_LEVEL,
  HELPS_PER_REQUEST,
  HELP_MIN_SECONDS,
  HELP_SHARE,
  RESOURCE_IDS,
  type GuildRankDef,
  type GuildRankId,
  type GuildTechDef,
  type GuildTechId,
  type Resources,
} from './config.ts'
import type { HelpWork } from './rules.ts'
import { isPlainName } from './words.ts'

const HOUR = 60 * 60 * 1000

// --- Les rangs et leurs pouvoirs ---

/** Ce qu'un rang permet de faire dans la guilde. */
export type GuildPower =
  /** Discuter, demander et donner de l'aide, donner au trésor : tous les membres. */
  | 'chat'
  | 'help'
  | 'give'
  /** Accepter ou refuser les demandes d'entrée : les Chevaliers. */
  | 'accept'
  /** Changer les rangs en dessous du sien, exclure, lancer les recherches, bâtir le territoire, changer la description : les Sénéchaux. */
  | 'promote'
  | 'exclude'
  | 'research'
  | 'build'
  | 'describe'
  /** Nommer les Sénéchaux, transmettre son titre, changer le nom, le sigle, le blason et l'ouverture, dissoudre : le Suzerain. */
  | 'appoint'
  | 'transfer'
  | 'settings'
  | 'dissolve'

/** Le rang le plus bas qui a chaque pouvoir (tous les rangs au-dessus l'ont aussi). */
const POWER_RANK: Record<GuildPower, GuildRankId> = {
  chat: 'recruit',
  help: 'recruit',
  give: 'recruit',
  accept: 'knight',
  promote: 'seneschal',
  exclude: 'seneschal',
  research: 'seneschal',
  build: 'seneschal',
  describe: 'seneschal',
  appoint: 'suzerain',
  transfer: 'suzerain',
  settings: 'suzerain',
  dissolve: 'suzerain',
}

export function isRank(value: unknown): value is GuildRankId {
  return GUILD_RANKS.some((rank) => rank.id === value)
}

export function getRank(id: GuildRankId): GuildRankDef {
  return GUILD_RANKS.find((rank) => rank.id === id)!
}

/** La place d'un rang : 0 pour le Suzerain, 4 pour les Recrues. */
export function rankIndex(rank: GuildRankId): number {
  return GUILD_RANKS.findIndex((r) => r.id === rank)
}

/** `a` est-il d'un rang plus élevé que `b` ? */
export function outranks(a: GuildRankId, b: GuildRankId): boolean {
  return rankIndex(a) < rankIndex(b)
}

/** Ce rang a-t-il ce pouvoir ? */
export function can(rank: GuildRankId, power: GuildPower): boolean {
  return rankIndex(rank) <= rankIndex(POWER_RANK[power])
}

/**
 * Changer le rang d'un membre (`target`) pour `rank` : null si c'est possible, sinon la raison. Un
 * Sénéchal fait passer un Chevalier, un Écuyer ou une Recrue de l'un à l'autre de ces rangs ; le Suzerain
 * nomme aussi les Sénéchaux (`seneschals` : combien la guilde en a déjà) et transmet son titre.
 */
export function checkRankChange(actor: GuildRankId, target: GuildRankId, rank: GuildRankId, seneschals: number): string | null {
  if (target === rank) return 'Ce membre a déjà ce rang.'
  if (rank === 'suzerain') return can(actor, 'transfer') ? null : 'Seul le Suzerain peut transmettre son titre.'
  if (!can(actor, 'promote')) return 'Seuls les Sénéchaux et le Suzerain changent les rangs.'
  if (!outranks(actor, target)) return 'Tu ne peux changer que le rang des membres en dessous du tien.'
  if (rank === 'seneschal' || target === 'seneschal') {
    if (!can(actor, 'appoint')) return 'Seul le Suzerain nomme les Sénéchaux.'
    if (rank === 'seneschal' && seneschals >= GUILD_MAX_SENESCHALS) {
      return `La guilde a déjà ${GUILD_MAX_SENESCHALS} Sénéchaux.`
    }
  }
  return null
}

/** Exclure un membre : null si c'est possible, sinon la raison. */
export function checkExclusion(actor: GuildRankId, target: GuildRankId): string | null {
  if (!can(actor, 'exclude')) return 'Seuls les Sénéchaux et le Suzerain peuvent exclure un membre.'
  if (!outranks(actor, target)) return 'Tu ne peux exclure que des membres de rang inférieur au tien.'
  return null
}

/**
 * Le rang de l'ancien Suzerain qui transmet son titre : Sénéchal s'il reste une place (celle du nouveau
 * Suzerain, s'il en était un, se libère), Chevalier sinon.
 */
export function formerSuzerainRank(seneschals: number, heirWasSeneschal: boolean): GuildRankId {
  return seneschals - (heirWasSeneschal ? 1 : 0) < GUILD_MAX_SENESCHALS ? 'seneschal' : 'knight'
}

// --- Le nom, le sigle, le blason et la description ---

/** Des lettres (accents compris), des chiffres, et entre eux des espaces, tirets ou apostrophes. */
const GUILD_NAME_PATTERN = /^[\p{L}\p{N}](?:[\p{L}\p{M}\p{N} '’-]*[\p{L}\p{M}\p{N}])?$/u

/** Le nom tel qu'il s'affiche, sans espaces en trop. */
export function cleanGuildName(name: string): string {
  return name.normalize('NFC').trim().replace(/\s+/g, ' ')
}

/** Ce qui rend un nom unique, sans tenir compte des majuscules. */
export function guildNameKey(name: string): string {
  return cleanGuildName(name).normalize('NFKC').toLowerCase()
}

export function checkGuildName(name: string): string | null {
  const length = [...name].length
  if (length < GUILD_NAME_MIN || length > GUILD_NAME_MAX) {
    return `Le nom de la guilde doit faire entre ${GUILD_NAME_MIN} et ${GUILD_NAME_MAX} caractères.`
  }
  if (!GUILD_NAME_PATTERN.test(name)) {
    return 'Le nom de la guilde ne peut contenir que des lettres, des chiffres, des espaces, des tirets et des apostrophes.'
  }
  if (!isPlainName(name)) return 'Ce nom pourrait tromper les autres joueurs : pas de caractère invisible, ni d’alphabets mélangés.'
  return null
}

/** Le sigle, en majuscules : « abc » devient « ABC ». */
export function cleanTag(tag: string): string {
  return tag.normalize('NFKC').trim().toUpperCase()
}

export function checkTag(tag: string): string | null {
  return new RegExp(`^[A-Z0-9]{${GUILD_TAG_LENGTH}}$`).test(tag)
    ? null
    : `Le sigle doit faire ${GUILD_TAG_LENGTH} lettres ou chiffres (sans accents).`
}

export function checkEmblem(emblem: string): string | null {
  return GUILD_EMBLEMS.includes(emblem) ? null : 'Choisis un blason dans la liste.'
}

/**
 * Un texte libre (une description, un message) : sur une ligne, sans caractères de contrôle ni ceux qui
 * retournent le sens de l'écriture (de quoi déguiser un texte), sans espaces en trop.
 */
export function cleanText(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[\p{Cc}‪-‮⁦-⁩]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function checkDescription(text: string): string | null {
  return [...text].length > GUILD_DESCRIPTION_MAX ? `La description ne doit pas dépasser ${GUILD_DESCRIPTION_MAX} caractères.` : null
}

export function checkMessage(text: string): string | null {
  if (text.length === 0) return 'Écris d’abord ton message.'
  return [...text].length > GUILD_MESSAGE_MAX ? `Un message ne doit pas dépasser ${GUILD_MESSAGE_MAX} caractères.` : null
}

// --- L'entraide ---

/** Ce qu'une aide retire d'un travail de cette durée (en millisecondes) : 1 % de sa durée, et au moins une minute. */
export function helpCut(duration: number): number {
  return Math.max(HELP_MIN_SECONDS * 1000, Math.round(HELP_SHARE * duration))
}

/**
 * Combien d'aides une demande peut recevoir : avec les Mains secourables de la guilde, et `hallHelps`, celles que
 * donne la Maison de la guilde de celui qui demande (guildHallHelps).
 */
export function maxHelps(techs: Partial<Record<GuildTechId, number>>, hallHelps = 0): number {
  let extra = 0
  for (const tech of GUILD_TECHS) {
    if (tech.effect.kind === 'helps') extra += tech.effect.perLevel * (techs[tech.id] ?? 0)
  }
  return HELPS_PER_REQUEST + extra + hallHelps
}

/** Les aides de plus que donne une Maison de la guilde de ce niveau. */
export function guildHallHelps(level: number): number {
  return GUILD_HALL_HELPS * level
}

/** Un travail qu'on peut aider, lu dans une requête (null s'il est mal formé). */
export function parseHelpWork(value: unknown): HelpWork | null {
  if (typeof value !== 'object' || value === null) return null
  const work = value as Record<string, unknown>
  const keys = Object.keys(work)
  if (work.kind === 'research' || work.kind === 'healing') return keys.length === 1 ? { kind: work.kind } : null
  if (work.kind !== 'construction' || keys.length !== 2) return null
  const building = BUILDINGS.find((b) => b.id === work.building)
  return building ? { kind: 'construction', building: building.id } : null
}

/** Deux demandes d'aide pour le même travail ? */
export function sameWork(a: HelpWork, b: HelpWork): boolean {
  if (a.kind !== b.kind) return false
  return a.kind !== 'construction' || (b.kind === 'construction' && a.building === b.building)
}

// --- Le trésor et les recherches de guilde ---

/** Les points de contribution d'un membre : un par aide donnée, et un par centaine de ressources données. */
export function contribution(helps: number, donated: number): number {
  return helps + Math.floor(donated / GIFT_PER_CONTRIBUTION)
}

/** Un don au trésor, lu dans une requête : des quantités entières et positives (null s'il est mal formé). */
export function parseGift(value: unknown): Partial<Resources> | null {
  if (typeof value !== 'object' || value === null) return null
  const gift: Partial<Resources> = {}
  for (const [key, amount] of Object.entries(value)) {
    const id = RESOURCE_IDS.find((r) => r === key)
    if (!id || typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0) return null
    if (amount > 0) gift[id] = amount
  }
  return gift
}

/** La somme des ressources d'un don, pour la contribution. */
export function giftTotal(gift: Partial<Resources>): number {
  return RESOURCE_IDS.reduce((sum, id) => sum + (gift[id] ?? 0), 0)
}

export function isGuildTech(value: unknown): value is GuildTechId {
  return GUILD_TECHS.some((tech) => tech.id === value)
}

export function getGuildTech(id: GuildTechId): GuildTechDef {
  return GUILD_TECHS.find((tech) => tech.id === id)!
}

/** Le coût d'un niveau de recherche de guilde, payé par le trésor. */
export function guildTechCost(level: number): Resources {
  const factor = Math.pow(level, GUILD_TECH_COST_POWER)
  const cost = { ...GUILD_TECH_COST }
  for (const id of RESOURCE_IDS) cost[id] = Math.round(GUILD_TECH_COST[id] * factor)
  return cost
}

/** La durée d'un niveau de recherche de guilde, en millisecondes. */
export function guildTechDuration(level: number): number {
  return GUILD_TECH_HOURS_PER_LEVEL * level * HOUR
}

/** Une recherche de guilde en cours. */
export interface GuildResearch {
  tech: GuildTechId
  level: number
  startedAt: number
  endsAt: number
}

/**
 * Lancer une recherche de guilde : null si c'est possible, sinon la raison. Une seule à la fois, jusqu'au
 * niveau 10, payée par le trésor.
 */
export function checkGuildResearch(
  techs: Partial<Record<GuildTechId, number>>,
  research: GuildResearch | null,
  treasury: Resources,
  tech: GuildTechId,
): string | null {
  if (research) return 'Une recherche de guilde est déjà en cours.'
  const level = (techs[tech] ?? 0) + 1
  if (level > GUILD_TECH_MAX_LEVEL) return 'Cette recherche a atteint son dernier niveau.'
  const cost = guildTechCost(level)
  const short = RESOURCE_IDS.filter((id) => treasury[id] < cost[id])
  return short.length === 0 ? null : 'Le trésor n’a pas de quoi payer cette recherche.'
}
