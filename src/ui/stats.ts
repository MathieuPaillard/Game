// Les caractéristiques de combat, en mots : pour les fiches des troupes, des monstres et des armées.

import { statsOf } from '../game/battle'
import { MORALE_SHAKEN, type CombatStats, type Family, type HeroDef } from '../game/config'

/** Un combattant, tel que le décrivent ses caractéristiques. */
type Fighter = { family: Family; stats?: Partial<CombatStats> }

const SPEED_NAMES: Record<number, string> = { 1: 'lent', 2: 'vitesse normale', 3: 'rapide' }

const percent = (share: number) => `${Math.round(share * 100)} %`

/** Toutes ses caractéristiques, pour la fiche d'une troupe : « 🛡️ Armure 40 », « 🎯 Précision 90 % »… */
export function statLines(def: Fighter): string[] {
  const stats = statsOf(def)
  const lines = [
    `🛡️ Armure ${stats.defense}`,
    `🔰 Résistance à la magie ${stats.resistance}`,
    `⚡ ${SPEED_NAMES[stats.speed] ?? 'vitesse normale'}`,
    `🎯 Précision ${percent(stats.precision)}`,
    `💨 Esquive ${percent(stats.dodge)}`,
    `💥 Critique ${percent(stats.critical)}`,
    closeCombat(def.family)
      ? '⚔️ Corps à corps : tient le premier rang (seul le premier rang de chaque pan se bat)'
      : '🏹 Tire par-dessus le premier rang : tous frappent, à l’abri du corps à corps tant qu’il tient',
  ]
  return [...lines, ...traits(stats)]
}

/** Les guerriers et les cavaliers se battent au corps à corps : seul leur premier rang frappe (voir FRONT_RANK). */
function closeCombat(family: Family): boolean {
  return family === 'warrior' || family === 'rider'
}

/** Ce qui le distingue (ses traits, et ce qui sort de l'ordinaire), pour la ligne d'un monstre. */
export function traitLines(def: Fighter): string[] {
  const stats = statsOf(def)
  const lines: string[] = []
  if (!closeCombat(def.family)) lines.push('🏹 tirent tous, par-dessus le premier rang')
  if (stats.speed === 3) lines.push('⚡ rapide')
  if (stats.speed === 1) lines.push('🐢 lent')
  if (stats.defense >= 50) lines.push(`🛡️ armure ${stats.defense}`)
  if (stats.resistance >= 50) lines.push(`🔰 résiste à la magie (${stats.resistance})`)
  if (stats.dodge >= 0.2) lines.push(`💨 esquive ${percent(stats.dodge)}`)
  if (stats.critical >= 0.15) lines.push(`💥 critique ${percent(stats.critical)}`)
  return [...lines, ...traits(stats)]
}

/** Ses traits : la magie, l'arme qui perce, le vol, l'absence de peur, la régénération, le poison. */
function traits(stats: CombatStats): string[] {
  const lines: string[] = []
  if (stats.magic) lines.push('🔮 frappe par la magie (l’armure ne l’arrête pas)')
  if (stats.pierce) lines.push(`🗡️ perce ${percent(stats.pierce)} de l’armure`)
  if (stats.flying) lines.push('🪽 vole : guerriers et cavaliers l’atteignent mal')
  if (stats.fearless) lines.push('😤 sans peur : ne fuit jamais')
  if (stats.regen) lines.push(`♻️ se régénère (${percent(stats.regen)} de sa vie par manche)`)
  if (stats.poison) lines.push('☠️ venimeux : ses coups empoisonnent')
  return lines
}

/** Les mots qui s'accordent avec un héros ou une héroïne : « il » ou « elle », « blessé » ou « blessée ». */
export function heroWords(hero: HeroDef): { il: string; Il: string; e: string } {
  return hero.feminine ? { il: 'elle', Il: 'Elle', e: 'e' } : { il: 'il', Il: 'Il', e: '' }
}

/** Le moral, en mots : « ferme », « ébranlé », « en déroute ». */
export function moraleWord(morale: number): string {
  if (morale <= 0) return 'en déroute'
  if (morale < MORALE_SHAKEN) return 'ébranlé'
  if (morale < 80) return 'entamé'
  return 'ferme'
}
