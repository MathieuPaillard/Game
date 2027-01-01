// La guilde dans le navigateur : ce que les écrans peuvent lui demander (en ligne seulement), et les mots
// pour l'afficher. La partie, elle, ne garde de la guilde que ses recherches et ses lieux saints (city.ts).

import { inject, type InjectionKey, type ShallowRef } from 'vue'
import { GUILD_RANKS, type GuildRankId } from '../game/config'
import { checkRankChange, getRank } from '../game/guilds'
import { getBuilding, type HelpWork } from '../game/rules'
import type { GuildMember, GuildPage } from './api'

/** Ce que l'écran peut faire avec la guilde. */
export interface GuildApi {
  /** La dernière page de la guilde reçue (null tant qu'elle n'est pas arrivée, ou sans compte). */
  page: ShallowRef<GuildPage | null>
  /** Relit la page, hors de la file des ordres (lire ne change pas la partie). */
  refresh(): Promise<void>
  /**
   * Une demande qui change quelque chose, dans la file des ordres : si sa réponse porte la partie (un don,
   * une entrée, un départ…), l'écran la montre, puis la page est relue. Renvoie la réponse, ou null si elle
   * est refusée (le refus s'affiche comme celui d'un ordre).
   */
  send<T>(request: (token: string) => Promise<T>): Promise<T | null>
  /** Une lecture qui ne change rien : chercher une guilde, les nouveaux messages. */
  read<T>(request: (token: string) => Promise<T>): Promise<T | null>
}

export const GUILD_API: InjectionKey<GuildApi> = Symbol('guilde')

/** L'accès à la guilde, s'il existe. */
export function useGuild(): GuildApi | null {
  return inject(GUILD_API, null)
}

/** Un travail à aider, en mots : « le chantier de la Ferme », « une recherche », « des soins ». */
export function workName(work: HelpWork): string {
  if (work.kind === 'construction') return `le chantier : ${getBuilding(work.building).name}`
  return work.kind === 'research' ? 'une recherche' : 'des soins à l’Hôpital'
}

/** L'icône d'un rang, puis son nom : « ⚜️ Sénéchal ». */
export function rankLabel(rank: GuildRankId): string {
  const def = getRank(rank)
  return `${def.icon} ${def.name}`
}

/** Les rangs qu'un membre peut donner à un autre (sans son rang actuel), du plus haut au plus bas. */
export function rankChoices(me: GuildRankId, member: GuildMember, members: GuildMember[]): GuildRankId[] {
  const seneschals = members.filter((m) => m.rank === 'seneschal').length
  return GUILD_RANKS.map((rank) => rank.id).filter(
    (rank) => rank !== member.rank && checkRankChange(me, member.rank, rank, seneschals) === null,
  )
}

/** « en ligne », « vu il y a 3 h » : quand ce membre a joué pour la dernière fois. */
export function seenText(seenAt: number | null, now: number): string {
  if (seenAt === null) return 'pas vu depuis longtemps'
  const minutes = Math.floor((now - seenAt) / 60_000)
  if (minutes < 5) return 'en ligne'
  if (minutes < 60) return `vu il y a ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `vu il y a ${hours} h`
  const days = Math.floor(hours / 24)
  return `vu il y a ${days} j`
}

/** Une heure de la journée, dans le fuseau du joueur : « 14:05 ». */
export function clockTime(at: number): string {
  return new Date(at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

/** Ce qui attend le joueur dans sa guilde : des demandes d'aide à donner, des demandes d'entrée à traiter, des ralliements à rejoindre. */
export function guildWaiting(page: GuildPage | null): number {
  if (!page?.guild) return 0
  const helps = page.helps.filter((help) => !help.mine && !help.helped && help.helps < help.max).length
  const rallies = page.rallies.filter((rally) => !rally.armies.some((army) => army.mine)).length
  return helps + page.requests.length + rallies
}
