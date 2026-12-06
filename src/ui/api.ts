// Les échanges avec le serveur du jeu (voir server/app.ts pour la liste des adresses).

import type { Action, GarrisonRequest, SpyRequest, WarRequest } from '../game/actions'
import type { GuildRankId, GuildTechId, Point, RaceId, Resources, StructureKind } from '../game/config'
import type { GuildResearch } from '../game/guilds'
import type { GameState, HelpWork, WarPlayer } from '../game/rules'
import type { GuildStructure } from '../game/territory'

/** L'adresse du serveur. Vide (le cas normal) : le serveur est sur le même site que le jeu. */
const SERVER_URL: string = import.meta.env.VITE_SERVER_URL ?? ''

/** La page de démo sur claude.ai n'a pas de serveur : on n'y joue que sur l'appareil. */
export const ONLINE_AVAILABLE = import.meta.env.VITE_LOCAL_ONLY !== 'true'

export interface Session {
  token: string
  player: { name: string }
}

/** Une erreur à montrer au joueur. `status` vaut 0 quand le serveur n'a pas répondu du tout. */
export class ServerError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const UNREACHABLE = 'Le serveur ne répond pas. Vérifie ta connexion, puis réessaie.'

// L'écart entre l'horloge de cet appareil et celle du serveur, qui fait foi.
let clockOffset = 0

/** L'heure du serveur, estimée d'après ses réponses. */
export function serverNow(): number {
  return Date.now() + clockOffset
}

async function call<T>(method: string, path: string, options: { token?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {}
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (options.token) headers.Authorization = `Bearer ${options.token}`
  const sentAt = Date.now()
  let response: Response
  try {
    response = await fetch(`${SERVER_URL}/api/${path}`, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      // Sans réponse au bout de 15 secondes, on abandonne : le jeu réessaiera.
      signal: AbortSignal.timeout(15_000),
    })
  } catch {
    throw new ServerError(0, UNREACHABLE)
  }
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const fallback = response.status >= 500 ? UNREACHABLE : 'Le serveur a refusé la demande.'
    throw new ServerError(response.status, typeof data.error === 'string' ? data.error : fallback)
  }
  // L'heure du serveur correspond à peu près au milieu de l'aller-retour.
  if (typeof data.now === 'number') clockOffset = data.now - (sentAt + Date.now()) / 2
  return data as T
}

// --- Les guildes (voir server/guilds.ts) ---

/** Une guilde dans une liste : sa carte de visite. */
export interface GuildSummary {
  id: number
  name: string
  tag: string
  emblem: string
  description: string
  open: boolean
  members: number
  /** Le joueur a demandé à y entrer. */
  requested?: boolean
}

/** Sa propre guilde : en plus, son trésor et ses recherches. */
export interface GuildInfo extends GuildSummary {
  treasury: Resources
  techs: Partial<Record<GuildTechId, number>>
  research: GuildResearch | null
}

export interface GuildMember {
  id: number
  name: string
  rank: GuildRankId
  contribution: number
  joinedAt: number
  /** La dernière fois que ce joueur a joué (null : jamais depuis longtemps). */
  seenAt: number | null
}

export interface GuildHelp {
  id: number
  /** Qui demande l'aide. */
  name: string
  mine: boolean
  work: HelpWork
  startedAt: number
  duration: number
  endsAt: number
  /** Les aides reçues, et combien elle peut en recevoir. */
  helps: number
  max: number
  /** Le joueur a déjà aidé. */
  helped: boolean
}

export interface GuildMessage {
  id: number
  /** null : un message du jeu (une arrivée, une recherche terminée…). */
  author: string | null
  text: string
  at: number
}

/** La page de la guilde : sans guilde, les demandes d'entrée qui attendent ; sinon, tout ce qu'il faut voir. */
export type GuildPage =
  | { now: number; guild: null; requests: { guild: GuildSummary; at: number }[] }
  | {
      now: number
      guild: GuildInfo
      me: { id: number; rank: GuildRankId }
      members: GuildMember[]
      /** Les demandes d'entrée, pour qui peut y répondre. */
      requests: { id: number; name: string; at: number }[]
      helps: GuildHelp[]
      messages: GuildMessage[]
      /** Le territoire de la guilde : son fort et ses tours, finis ou en chantier. */
      structures: GuildStructure[]
    }

/** Ce qu'on choisit en fondant une guilde, ou en changeant ses réglages. */
export interface GuildFields {
  name: string
  tag: string
  emblem: string
  description: string
  open: boolean
}

/** La cité d'un autre joueur, sur la grande carte : où elle est, son Château, sa guilde. */
export interface Neighbour {
  /** Le compte de son joueur. */
  id: number
  name: string
  x: number
  y: number
  castle: number
  guild: { id: number; name: string; tag: string; emblem: string } | null
}

/** Ce qu'on voit de la garnison d'un poste : ses armées arrivées, et leurs troupes. */
export interface GarrisonCount {
  armies: number
  troops: number
}

/** Une armée de la garnison d'un poste de sa guilde : son joueur, ses troupes, si elle est encore en chemin, si c'est la sienne. */
export interface Defender {
  name: string
  troops: number
  arriving: boolean
  mine: boolean
}

/** Ce que montre la carte de la garnison d'un poste : pour tous, combien ; pour sa guilde, qui la tient. */
export interface Garrisoned {
  garrison: GarrisonCount
  defenders?: Defender[]
}

/**
 * Un fort ou une tour d'une guilde sur la carte, avec de quoi la reconnaître : son nom, son sigle, son blason ; et sa
 * garnison.
 */
export interface MapStructure extends GuildStructure, Garrisoned {
  guildName: string
  tag: string
  emblem: string
}

/** L'armée d'un autre joueur en marche sur un poste de sa guilde (`structure:12`, `place:altar`) : son chemin, son heure. */
export interface PostMarch {
  id: number
  attacker: WarPlayer
  post: string
  route: Point[]
  departAt: number
  arriveAt: number
}

/** Une guilde, telle qu'on la montre à côté d'un lieu saint. */
export interface GuildBadge {
  id: number
  name: string
  tag: string
  emblem: string
}

/**
 * Un lieu saint tenu par une guilde, ou que des guildes veulent prendre (voir server/holy.ts) : la guilde qui le
 * tient, le renfort que lui ont donné ses membres, les compagnies qu'il faut vaincre pour le prendre, et les
 * guildes les plus avancées (et toujours la sienne).
 */
export interface HolyView extends Garrisoned {
  id: string
  holder: (GuildBadge & { takenAt: number }) | null
  reinforcement: number
  needed: number
  progress: { guild: GuildBadge; victories: number }[]
}

/** La réponse d'une demande à la guilde : la partie, quand elle a changé (un don, une entrée, un départ…). */
type WithGame = { game?: GameState; now: number }

export const guildServer = {
  page: (token: string) => call<GuildPage>('GET', 'guild', { token }),
  search: (token: string, text: string) =>
    call<{ guilds: GuildSummary[]; now: number }>('GET', `guilds?q=${encodeURIComponent(text)}`, { token }),
  found: (token: string, fields: GuildFields) => call<WithGame>('POST', 'guilds', { token, body: fields }),
  join: (token: string, guild: number) => call<WithGame & { joined: boolean }>('POST', `guilds/${guild}/join`, { token, body: {} }),
  cancelRequest: (token: string, guild: number) => call<void>('DELETE', `guilds/${guild}/join`, { token }),
  answer: (token: string, account: number, accept: boolean) =>
    call<WithGame>('POST', `guild/requests/${account}`, { token, body: { accept } }),
  leave: (token: string) => call<WithGame>('POST', 'guild/leave', { token, body: {} }),
  setRank: (token: string, account: number, rank: GuildRankId) =>
    call<WithGame>('POST', `guild/members/${account}`, { token, body: { rank } }),
  exclude: (token: string, account: number) => call<WithGame>('DELETE', `guild/members/${account}`, { token }),
  settings: (token: string, fields: Partial<GuildFields>) => call<WithGame>('POST', 'guild/settings', { token, body: fields }),
  dissolve: (token: string) => call<WithGame>('DELETE', 'guild', { token }),
  messages: (token: string, after: number) =>
    call<{ messages: GuildMessage[]; now: number }>('GET', `guild/messages?after=${after}`, { token }),
  say: (token: string, text: string) => call<WithGame & { message: GuildMessage }>('POST', 'guild/messages', { token, body: { text } }),
  askHelp: (token: string, work: HelpWork) => call<WithGame>('POST', 'guild/helps', { token, body: { work } }),
  help: (token: string, id: number) => call<WithGame>('POST', `guild/helps/${id}`, { token, body: {} }),
  helpAll: (token: string) => call<WithGame & { helped: number }>('POST', 'guild/help-all', { token, body: {} }),
  give: (token: string, resources: Partial<Resources>) => call<WithGame>('POST', 'guild/treasury', { token, body: { resources } }),
  research: (token: string, tech: GuildTechId) => call<WithGame>('POST', 'guild/research', { token, body: { tech } }),
  /** Mettre en chantier le fort ou une tour, à cet endroit. */
  build: (token: string, kind: StructureKind, place: Point) =>
    call<WithGame & { id: number }>('POST', 'guild/structures', { token, body: { kind, x: place.x, y: place.y } }),
  demolish: (token: string, id: number) => call<WithGame>('DELETE', `guild/structures/${id}`, { token }),
  /** Installer sa cité sur le territoire, à la place libre la plus proche de cet endroit (une pierre de passage). */
  teleport: (token: string, place: Point) =>
    call<WithGame>('POST', 'guild/teleport', { token, body: { x: Math.round(place.x), y: Math.round(place.y) } }),
}

export const server = {
  register: (name: string, password: string) => call<Session>('POST', 'accounts', { body: { name, password } }),
  login: (name: string, password: string) => call<Session>('POST', 'sessions', { body: { name, password } }),
  logout: (token: string) => call<void>('DELETE', 'sessions/current', { token }),
  /** La partie telle qu'elle était à la dernière visite (null si la race n'est pas encore choisie). */
  game: (token: string) =>
    call<{ player: { name: string }; game: GameState | null; now: number }>('GET', 'game', { token }),
  start: (token: string, race: RaceId) => call<{ game: GameState; now: number }>('POST', 'game', { token, body: { race } }),
  act: (token: string, action: Action) =>
    call<{ ok: boolean; reason?: string; game: GameState; now: number }>('POST', 'game/actions', { token, body: action }),
  restart: (token: string) => call<void>('DELETE', 'game', { token }),
  /**
   * Autour de sa cité : celles des autres joueurs, les forts et les tours des guildes, les lieux saints, et les armées
   * en marche sur les postes de sa guilde.
   */
  world: (token: string) =>
    call<{ cities: Neighbour[]; structures: MapStructure[]; holy: HolyView[]; marches: PostMarch[]; now: number }>('GET', 'world', {
      token,
    }),
  /**
   * Attaquer la cité d'un autre joueur, ou le poste d'une autre guilde : une nouvelle armée sort de la cité, ou une armée
   * déjà dehors y marche.
   */
  war: (token: string, request: WarRequest) => call<{ game: GameState; now: number }>('POST', 'war', { token, body: request }),
  /** Tenir garnison à un poste de sa guilde : une nouvelle armée, ou une armée déjà dehors. */
  garrison: (token: string, request: GarrisonRequest) =>
    call<{ game: GameState; now: number }>('POST', 'garrison', { token, body: request }),
  /** Envoyer un éclaireur espionner la cité d'un autre joueur, ou le poste d'une autre guilde. */
  spy: (token: string, request: SpyRequest) => call<{ game: GameState; now: number }>('POST', 'spy', { token, body: request }),
}
