// Les mots du jeu : de petites règles de français que partagent les règles, le serveur et l'interface.

import { RESOURCES, type ResourceId } from './config.ts'

/**
 * « de Morgane », « d’Arthur », « d’or » : le complément d'un nom, élidé devant une voyelle ou un h. Les accents
 * sont détachés de leur lettre (normalize) : « É » se lit « E », et toute voyelle accentuée élide.
 */
export function of(name: string): string {
  return /^[aeiouyhæœ]/i.test(name.normalize('NFD')) ? `d’${name}` : `de ${name}`
}

/** « de pierre », « d’or » : le nom d'une ressource, après « de ». */
export function ofResource(id: ResourceId): string {
  return of(RESOURCES[id].name.toLowerCase())
}

/** « jouée », « jouées » : un mot accordé avec un nombre (un « s » au-delà de 1). */
export function agree(count: number, word: string): string {
  return count > 1 ? `${word}s` : word
}

/** « 1 armée », « 3 armées » : un nombre et son nom, accordé. */
export function plural(count: number, word: string): string {
  return `${count} ${agree(count, word)}`
}

/** Un joueur : son nom, et le sigle de sa guilde (« Morgane [LYS] »). */
export function playerName(player: { name: string; tag: string | null }): string {
  return player.tag ? `${player.name} [${player.tag}]` : player.name
}

/** Les alphabets dont les lettres se ressemblent : un A cyrillique ne se distingue pas d'un A latin. */
const LOOKALIKE_SCRIPTS = [/\p{Script=Latin}/u, /\p{Script=Cyrillic}/u, /\p{Script=Greek}/u]

/**
 * Un nom (d'un joueur, d'une guilde) qui se lit comme il s'écrit ? Il est trompeur avec des caractères invisibles, un
 * mélange d'alphabets qui se ressemblent (« Аrthur » avec un A cyrillique), ou des accents empilés.
 */
export function isPlainName(name: string): boolean {
  if (/\p{Default_Ignorable_Code_Point}|\p{M}{2}/u.test(name)) return false
  return LOOKALIKE_SCRIPTS.filter((script) => script.test(name)).length <= 1
}
