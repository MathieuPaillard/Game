// Les échanges avec le serveur du jeu (voir server/app.ts pour la liste des adresses).

import type { Action, GarrisonRequest, RallyArmyRequest, RallyRequest, SpyRequest, WarRequest } from '../game/actions'
import type { GuildRankId, GuildTechId, Point, RaceId, Resources, StructureKind } from '../game/config'
import type { GameState, HelpWork } from '../game/rules'
import type { ArmiesView, GuildMessage, GuildPage, GuildSummary, Session, WorldView } from '../game/views'

// La forme de ce que le serveur renvoie (les cités voisines, la page de la guilde…) est dans views.ts, que le serveur
// utilise aussi. Les écrans la trouvent ici, avec les demandes qui l'apportent.
export type * from '../game/views'

/** L'adresse du serveur. Vide (le cas normal) : le serveur est sur le même site que le jeu. */
const SERVER_URL: string = import.meta.env.VITE_SERVER_URL ?? ''

/** La page de démo sur claude.ai n'a pas de serveur : on n'y joue que sur l'appareil. */
export const ONLINE_AVAILABLE = import.meta.env.VITE_LOCAL_ONLY !== 'true'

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
  // Le numéro de la partie reçue (voir LiveMessage, dans views.ts).
  if (data.game) data.revision = Number(response.headers.get('X-Game-Revision')) || undefined
  return data as T
}

/** Ouvre la connexion en direct : le flux où le serveur écrit ce qui change (voir live.ts). */
export async function openLive(token: string, signal: AbortSignal): Promise<ReadableStream<Uint8Array>> {
  const response = await fetch(`${SERVER_URL}/api/live`, { headers: { Authorization: `Bearer ${token}` }, signal })
  if (!response.ok || !response.body) throw new ServerError(response.status, UNREACHABLE)
  return response.body
}

/** Une réponse avec la partie, et son numéro : plus petit que celui annoncé en direct, il faudra la relire. */
export interface GameReply {
  game: GameState
  revision?: number
}

// --- Les guildes (voir server/guilds.ts) ---

/** Ce qu'on choisit en fondant une guilde, ou en changeant ses réglages. */
export interface GuildFields {
  name: string
  tag: string
  emblem: string
  description: string
  open: boolean
}

/** La réponse d'une demande à la guilde : la partie, quand elle a changé (un don, une entrée, un départ…). */
type WithGame = Partial<GameReply> & { now: number }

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
  /** Envoyer un convoi de ressources à un membre ; la réponse dit quand il arrivera. */
  convoy: (token: string, account: number, resources: Partial<Resources>) =>
    call<WithGame & { arriveAt: number }>('POST', `guild/members/${account}/convoy`, { token, body: { resources } }),
  research: (token: string, tech: GuildTechId) => call<WithGame>('POST', 'guild/research', { token, body: { tech } }),
  /** Lancer un ralliement contre un campement, le rejoindre avec une armée de plus, ou l'annuler (son meneur). */
  rally: (token: string, request: RallyRequest) => call<WithGame>('POST', 'rally', { token, body: request }),
  joinRally: (token: string, id: number, army: RallyArmyRequest) => call<WithGame>('POST', `rally/${id}`, { token, body: army }),
  cancelRally: (token: string, id: number) => call<WithGame>('DELETE', `rally/${id}`, { token }),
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
    call<{ player: { name: string }; game: GameState | null; revision?: number; now: number }>('GET', 'game', { token }),
  start: (token: string, race: RaceId) => call<GameReply & { now: number }>('POST', 'game', { token, body: { race } }),
  act: (token: string, action: Action) =>
    call<GameReply & { ok: boolean; reason?: string; now: number }>('POST', 'game/actions', { token, body: action }),
  restart: (token: string) => call<void>('DELETE', 'game', { token }),
  /**
   * Autour de sa cité : celles des autres joueurs, les forts et les tours des guildes, les lieux saints, et les armées
   * en marche sur les postes de sa guilde.
   */
  world: (token: string) => call<WorldView>('GET', 'world', { token }),
  /** Les armées des autres joueurs qu'on voit passer autour de sa cité. */
  armies: (token: string) => call<ArmiesView>('GET', 'world/armies', { token }),
  /**
   * Attaquer la cité d'un autre joueur, ou le poste d'une autre guilde : une nouvelle armée sort de la cité, ou une armée
   * déjà dehors y marche.
   */
  war: (token: string, request: WarRequest) => call<GameReply & { now: number }>('POST', 'war', { token, body: request }),
  /** Tenir garnison à un poste de sa guilde : une nouvelle armée, ou une armée déjà dehors. */
  garrison: (token: string, request: GarrisonRequest) => call<GameReply & { now: number }>('POST', 'garrison', { token, body: request }),
  /** Envoyer un éclaireur espionner la cité d'un autre joueur, ou le poste d'une autre guilde. */
  spy: (token: string, request: SpyRequest) => call<GameReply & { now: number }>('POST', 'spy', { token, body: request }),
}
