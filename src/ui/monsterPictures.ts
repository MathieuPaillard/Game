import type { MonsterId } from '../game/config'
import type { Film, Picture } from './MapPicture'
import araignee from './images/bandes/araignee.webp'
import behemoth from './images/bandes/behemoth.webp'
import chaman from './images/bandes/chaman.webp'
import chimere from './images/bandes/chimere.webp'
import demon from './images/bandes/demon.webp'
import gobelinAttaque from './images/bandes/gobelin-attaque.webp'
import gobelinMarcheDos from './images/bandes/gobelin-marche-dos.webp'
import gobelinMarche from './images/bandes/gobelin-marche.webp'
import gobelinMort from './images/bandes/gobelin-mort.webp'
import gobelinRepos from './images/bandes/gobelin-repos.webp'
import gobelinVictoire from './images/bandes/gobelin-victoire.webp'
import gobelin from './images/bandes/gobelin.webp'
import golem from './images/bandes/golem.webp'
import harpie from './images/bandes/harpie.webp'
import liche from './images/bandes/liche.webp'
import loupMarcheDos from './images/bandes/loup-marche-dos.webp'
import loupMarche from './images/bandes/loup-marche.webp'
import loupReposDos from './images/bandes/loup-repos-dos.webp'
import loupRepos from './images/bandes/loup-repos.webp'
import loup from './images/bandes/loup.webp'
import mammouth from './images/bandes/mammouth.webp'
import ours from './images/bandes/ours.webp'
import sanglier from './images/bandes/sanglier.webp'
import scorpion from './images/bandes/scorpion.webp'
import spectre from './images/bandes/spectre.webp'
import squelette from './images/bandes/squelette.webp'
import troll from './images/bandes/troll.webp'
import vampire from './images/bandes/vampire.webp'
import vouivre from './images/bandes/vouivre.webp'

/**
 * Les monstres des bandes, sur la grande carte : l'image de chacun, et le côté qu'elle prend (en unités de la carte),
 * plus grand pour les plus gros. Une bande se montre en petit groupe (`bandFigures`).
 */
export const MONSTER_PICTURES: Record<MonsterId, { picture: Picture; size: number }> = {
  wolf: { picture: { href: loup, ground: 0.719 }, size: 89 },
  goblin: { picture: { href: gobelin, ground: 0.787 }, size: 82 },
  skeleton: { picture: { href: squelette, ground: 0.754 }, size: 87 },
  shaman: { picture: { href: chaman, ground: 0.769 }, size: 89 },
  troll: { picture: { href: troll, ground: 0.782 }, size: 100 },
  boar: { picture: { href: sanglier, ground: 0.706 }, size: 96 },
  wyvern: { picture: { href: vouivre, ground: 0.777 }, size: 125 },
  bear: { picture: { href: ours, ground: 0.708 }, size: 100 },
  spider: { picture: { href: araignee, ground: 0.648 }, size: 100 },
  wraith: { picture: { href: spectre, ground: 0.782 }, size: 96 },
  golem: { picture: { href: golem, ground: 0.752 }, size: 105 },
  harpy: { picture: { href: harpie, ground: 0.736 }, size: 109 },
  lich: { picture: { href: liche, ground: 0.774 }, size: 100 },
  mammoth: { picture: { href: mammouth, ground: 0.737 }, size: 125 },
  scorpion: { picture: { href: scorpion, ground: 0.661 }, size: 107 },
  vampire: { picture: { href: vampire, ground: 0.754 }, size: 100 },
  behemoth: { picture: { href: behemoth, ground: 0.708 }, size: 135 },
  chimera: { picture: { href: chimere, ground: 0.732 }, size: 123 },
  demon: { picture: { href: demon, ground: 0.761 }, size: 128 },
}

/** Ce que fait un monstre : il marche, attend, frappe, tombe ou fête sa victoire. Le reste (la fuite, le secours…) s'en sert. */
export type Move = 'walk' | 'idle' | 'attack' | 'death' | 'victory'

/** Les films d'un monstre, tourné vers la droite ; `Back` : de dos. Il en manque : c'est l'image fixe qui bouge. */
export type FilmSet = Record<'walk' | 'idle', Film> & Partial<Record<Move | 'walkBack' | 'idleBack', Film>>

/** Les gestes des gobelins débordent de leur image : des cases plus larges, à la même échelle. */
const WIDE = { scale: 4.6 / 3.1, ground: 0.756 }

/** Les monstres animés, vus de près. En miroir, deux marches font quatre directions. Les autres ont leur image fixe. */
export const MONSTER_FILMS: Partial<Record<MonsterId, FilmSet>> = {
  goblin: {
    walk: { href: gobelinMarche, frames: 8, seconds: 0.8 },
    walkBack: { href: gobelinMarcheDos, frames: 8, seconds: 0.8 },
    idle: { href: gobelinRepos, frames: 8, seconds: 2.6 },
    attack: { href: gobelinAttaque, frames: 6, seconds: 0.72, ...WIDE },
    death: { href: gobelinMort, frames: 8, seconds: 0.9, ...WIDE },
    victory: { href: gobelinVictoire, frames: 8, seconds: 0.8, ...WIDE },
  },
  wolf: {
    walk: { href: loupMarche, frames: 8, seconds: 0.8 },
    idle: { href: loupRepos, frames: 8, seconds: 2.8 },
    walkBack: { href: loupMarcheDos, frames: 8, seconds: 0.8 },
    idleBack: { href: loupReposDos, frames: 8, seconds: 2.8 },
  },
}

const loaded = new Set<string>()

/** Charge d'avance ces films : un coup ou une chute ne se joue qu'une fois, son image doit être là. */
export function preloadFilms(films: FilmSet): void {
  for (const { href } of Object.values(films)) {
    if (loaded.has(href) || typeof Image === 'undefined') continue
    loaded.add(href)
    new Image().src = href
  }
}

/** Un monstre d'une bande, et sa place dans le groupe (en unités de la carte, autour du milieu de la bande). */
export interface Figure {
  id: MonsterId
  picture: Picture
  size: number
  x: number
  y: number
}

/** Dans un groupe, chacun est un peu plus petit que seul. */
const GROUP_SCALE = 0.84

/**
 * Le petit groupe qui montre une bande (`monstersGroup`), du fond vers l'avant : un meneur bien plus gros que les
 * siens se tient derrière eux ; sinon il marche devant.
 */
export function bandFigures(group: MonsterId[]): Figure[] {
  const [lead, ...others] = group.map((id) => ({ id, ...MONSTER_PICTURES[id] }))
  if (!lead) return []
  if (!others.length) return [{ ...lead, x: 0, y: 0 }]
  const big = others.every((other) => lead.size > other.size * 1.12)
  const front = { ...lead, size: lead.size * (big ? 0.95 : GROUP_SCALE), x: 0, y: big ? -10 : 9 }
  const beside = others.map((other, i) => {
    const size = other.size * GROUP_SCALE
    return { ...other, size, x: (i ? 1 : -1) * (big ? size * 0.46 : lead.size * 0.36), y: big ? 8 + 3 * i : -10 + 3 * i }
  })
  return big ? [front, ...beside] : [...beside, front]
}
