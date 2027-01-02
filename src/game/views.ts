// Ce que le serveur montre au navigateur, en plus de la partie elle-même : la forme des réponses de ses adresses
// (listées en haut de server/app.ts ; celles des guildes sont dans server/guilds.ts). Le serveur les construit, le
// navigateur les lit (src/ui/api.ts) : tous deux prennent leurs types ici, pour qu'un champ ne puisse pas changer d'un
// côté sans que l'autre le sache. Rien que des types : ce fichier ne contient pas de code.

import type { GuildRankId, GuildTechId, HeroId, Point, RaceId, Resources } from './config.ts'
import type { GuildResearch } from './guilds.ts'
import type { PlaceId } from './holy.ts'
import type { ArmySighting } from './sightings.ts'
import type { DragonLook, MonsterChanges, HelpWork, RallyTarget, ResourceNode, WarPlayer } from './state.ts'
import type { GuildStructure } from './territory.ts'

/** Un compte ouvert (en le créant, ou en se connectant) : le jeton à renvoyer avec chaque demande, et son joueur. */
export interface Session {
  token: string
  player: { name: string }
}

// --- Le monde partagé (GET /api/world) ---

/** Une guilde, telle qu'on la montre sur la carte, à côté d'une cité ou d'un lieu saint. */
export interface GuildBadge {
  id: number
  name: string
  tag: string
  emblem: string
}

/** La cité d'un autre joueur, sur la grande carte : où elle est, son Château, son peuple, sa puissance, sa guilde. */
export interface Neighbour {
  /** Le compte de son joueur. */
  id: number
  name: string
  x: number
  y: number
  castle: number
  race: RaceId
  /** La puissance de la cité, la part que tous voient (`cityPower`) : ses bâtiments et ses recherches (0 : inconnue). */
  power: number
  guild: GuildBadge | null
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

/** Un fort ou une tour d'une guilde, avec de quoi reconnaître sa guilde : son nom, son sigle, son blason. */
export interface NamedStructure extends GuildStructure {
  guildName: string
  tag: string
  emblem: string
}

/** Un fort ou une tour sur la carte : sa guilde, et sa garnison. */
export type MapStructure = NamedStructure & Garrisoned

/**
 * Où en est un lieu saint tenu par une guilde, ou que des guildes veulent prendre (voir server/holy.ts) : la guilde qui
 * le tient, le renfort que lui ont donné ses membres, les compagnies qu'il faut vaincre pour le prendre, et les guildes
 * les plus avancées (et toujours celle du joueur).
 */
export interface HolyRace {
  id: PlaceId
  holder: (GuildBadge & { takenAt: number }) | null
  /** Les compagnies que les membres de la guilde qui le tient y ont ajoutées. */
  reinforcement: number
  /** Les compagnies qu'une autre guilde doit vaincre pour le prendre : toutes, plus ce renfort. */
  needed: number
  /** Les guildes les plus avancées pour le prendre (et toujours celle du joueur, si elle a commencé). */
  progress: { guild: GuildBadge; victories: number }[]
}

/** Un lieu saint sur la carte : où en est la course, et sa garnison. */
export type HolyView = HolyRace & Garrisoned

/** L'armée d'un autre joueur en marche sur un poste de sa guilde (`structure:12`, `place:altar`) : son chemin, son heure. */
export interface PostMarch {
  id: number
  attacker: WarPlayer
  post: string
  route: Point[]
  departAt: number
  arriveAt: number
  /** C'est son dragon, parti seul. */
  dragon?: DragonLook
}

/**
 * Autour de sa cité, sur les terres qu'elle a explorées : les cités des autres joueurs, les forts et les tours des
 * guildes, les lieux saints tenus ou disputés, et les armées en marche sur les postes de sa guilde.
 */
export interface WorldView {
  cities: Neighbour[]
  structures: MapStructure[]
  holy: HolyView[]
  marches: PostMarch[]
  /** Les gisements communs que le joueur voit, avec ce qu'il en reste et qui les récolte. */
  nodes: ResourceNode[]
  /** Les monstres communs qu'il voit (null tant que sa partie n'y est pas passée). */
  monsters: MonsterChanges | null
  now: number
}

/**
 * L'armée d'un autre joueur, sur une terre explorée (GET /api/world/armies) : à qui elle est, sa taille en gros, et le
 * bout de chemin qu'elle va faire. Ni ses troupes, ni son héros, ni son but : c'est l'affaire des espions.
 */
export interface ForeignArmy extends ArmySighting {
  /** Son joueur et son numéro chez lui : « 12-3 ». */
  key: string
  account: number
  army: number
  name: string
  guild: GuildBadge | null
}

export interface ArmiesView {
  armies: ForeignArmy[]
  now: number
}

/**
 * Ce que le serveur envoie de lui-même à un joueur connecté (GET /api/live, une connexion qui reste ouverte ; voir
 * server/heart.ts). Des numéros, qui augmentent à chaque changement : au navigateur de relire ce qui a changé. Et les
 * armées des autres joueurs, entières, quand ce qu'il en voit change.
 */
export interface LiveMessage {
  now: number
  /** Le numéro de sa partie : plus grand que celui reçu avec elle (l'en-tête « X-Game-Revision »), il faut la relire. */
  game: number
  /** Le numéro de sa guilde et celui de ses changements (« 3:1767 »), ou null sans guilde. */
  guild: string | null
  armies?: ForeignArmy[]
  /** Les gisements communs qu'il voit, de même. */
  nodes?: ResourceNode[]
  /**
   * Les monstres communs qu'il voit : tous la première fois et après chacun de ses ordres (`all`), sinon seulement ce qui a
   * changé ; et les coups que d'autres joueurs portent à ses adversaires.
   */
  monsters?: MonsterChanges & { all: boolean }
}

// --- Les guildes (GET /api/guild, GET /api/guilds…) ---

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
  /** Le compte du membre. */
  id: number
  name: string
  rank: GuildRankId
  contribution: number
  joinedAt: number
  /** La dernière fois que ce joueur a joué (null : jamais depuis longtemps). */
  seenAt: number | null
}

/** Un ralliement de sa guilde qui se rassemble. */
export interface GuildRally {
  id: number
  leader: WarPlayer
  target: RallyTarget
  /** Le nom de sa cible, et sa place. */
  name: string
  place: Point
  /** Le lieu de rassemblement : la cité du meneur. */
  meet: Point
  leavesAt: number
  /** Les armées qui l'ont rejoint, dans l'ordre de leur arrivée. */
  armies: { name: string; hero: HeroId; troops: number; arriveAt: number; mine: boolean }[]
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
      /** Les ralliements qui se rassemblent, le premier à partir d'abord. */
      rallies: GuildRally[]
      messages: GuildMessage[]
      /** Le territoire de la guilde : son fort et ses tours, finis ou en chantier. */
      structures: GuildStructure[]
    }
