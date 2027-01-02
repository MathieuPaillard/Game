import { DRAGON_AGE_LEVELS, type DragonNature } from '../game/config'
import { dragonAge, type DragonLook } from '../game/rules'
import type { Film, Picture } from './MapPicture'

// Le dragon, modélisé pour ses quatre natures et ses cinq âges (graphismes/scripts/dragons.py) : une image fixe, et un film par
// geste. Toutes remplissent le même cadre : c'est `dragonSize` qui le fait grandir, à chaque niveau.
const FILES = import.meta.glob<string>('./images/dragons/*.webp', { eager: true, import: 'default' })
const NAMES: Record<DragonNature, string> = { ember: 'braise', frost: 'givre', storm: 'orage', scale: 'ecaille' }

/** Les âges du dragon (dragonAge). */
const AGES = ['Dragonnet', 'Jeune dragon', 'Dragon adulte', 'Grand dragon', 'Dragon ancien']
export { dragonAge }
export const dragonAgeName = (level: number): string => AGES[dragonAge(level) - 1]

/** Où il pose ses pattes, dans son image. */
const DRAGON_GROUND = 0.726
const file = (nature: DragonNature, level: number, film = '') =>
  FILES[`./images/dragons/${NAMES[nature]}${dragonAge(level)}${film}.webp`] ?? ''

export const dragonPicture = (nature: DragonNature, level: number): Picture => ({ href: file(nature, level), ground: DRAGON_GROUND })

/** Ses gestes : au repos, en route (les deux premiers âges marchent, les autres volent), et au combat, l'ennemi à droite. */
const MOVES = {
  idle: { file: '-repos', frames: 8, seconds: 2.4 },
  walk: { file: '-route', frames: 8, seconds: 0.95 },
  walkBack: { file: '-route-dos', frames: 8, seconds: 0.95 },
  bite: { file: '-attaque', frames: 6, seconds: 0.8 },
  breath: { file: '-souffle', frames: 8, seconds: 1.3 },
  fallen: { file: '-mort', frames: 8, seconds: 1.2 },
  victory: { file: '-victoire', frames: 8, seconds: 1.2 },
}
export type DragonMove = keyof typeof MOVES

export function dragonFilm(nature: DragonNature, level: number, move: DragonMove): Film {
  const { file: name, ...film } = MOVES[move]
  return { href: file(nature, level, name), ...film, ground: DRAGON_GROUND }
}

/** Le côté de son image, en unités de la grande carte : de quoi tenir à côté d'un soldat, puis dominer toute une armée. */
export const dragonSize = (level: number): number => Math.round(92 * 1.145 ** (level - 1))

/** Le dragon d'un autre joueur, dont on ne voit que la nature et l'âge : dessiné comme le plus jeune de cet âge. */
export const seenDragon = ({ nature, age }: DragonLook): { nature: DragonNature; level: number } => ({
  nature,
  level: (age - 1) * DRAGON_AGE_LEVELS + 1,
})
