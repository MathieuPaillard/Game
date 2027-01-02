import type { MonsterId } from '../game/config'
import type { Film, Picture } from './MapPicture'
import araignee from './images/bandes/araignee.webp'
import behemoth from './images/bandes/behemoth.webp'
import chaman from './images/bandes/chaman.webp'
import chimere from './images/bandes/chimere.webp'
import demon from './images/bandes/demon.webp'
import gobelin from './images/bandes/gobelin.webp'
import golem from './images/bandes/golem.webp'
import harpie from './images/bandes/harpie.webp'
import liche from './images/bandes/liche.webp'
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

/** Les images et les films des boss, par leur nom de fichier : « hydre », « hydre-repos ». */
const BOSS_FILES = import.meta.glob<string>('./images/boss/*.webp', { eager: true, import: 'default' })
const bossFile = (name: string) => BOSS_FILES[`./images/boss/${name}.webp`] ?? ''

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
  titanBoar: { picture: { href: bossFile('sanglier'), ground: 0.719 }, size: 220 },
  spiderQueen: { picture: { href: bossFile('araignee'), ground: 0.704 }, size: 240 },
  stoneColossus: { picture: { href: bossFile('colosse'), ground: 0.756 }, size: 270 },
  hydra: { picture: { href: bossFile('hydre'), ground: 0.736 }, size: 320 },
  // Les petits de la Reine araignée : on ne les voit qu'autour d'elle.
  spiderling: { picture: { href: araignee, ground: 0.648 }, size: 62 },
}

/** Ce que fait un monstre : il marche, attend, frappe, tombe ou fête sa victoire. Le reste (la fuite, le secours…) s'en sert. */
export type Move = 'walk' | 'idle' | 'attack' | 'death' | 'victory'

/** Les films d'un monstre, tourné vers la droite ; `Back` : de dos. En miroir, deux marches font quatre directions. */
export type FilmSet = Record<Move | 'walkBack', Film> & Partial<Record<'idleBack', Film>>

/** Tous les films des bandes, par leur nom de fichier : « gobelin-marche ». */
const FILM_FILES = import.meta.glob<string>('./images/bandes/*-*.webp', { eager: true, import: 'default' })
const fileOf = (name: string) => FILM_FILES[`./images/bandes/${name}.webp`] ?? ''

/** La durée d'un tour de chaque film, en secondes : les plus lourds bougent plus lentement. */
type Pace = Record<Move, number>
const QUICK: Pace = { walk: 0.8, idle: 2.6, attack: 0.72, death: 0.9, victory: 0.8 }
const STEADY: Pace = { walk: 1, idle: 3, attack: 0.84, death: 1, victory: 1 }
const HEAVY: Pace = { walk: 1.3, idle: 3.4, attack: 0.96, death: 1.2, victory: 1.3 }

/**
 * Les films d'un monstre. Un coup, une chute ou une fête débordent de son image : leurs cases sont plus larges
 * (`scale` fois), à la même échelle, et leur milieu est `rise` fois plus haut.
 */
function filmsOf(id: MonsterId, name: string, pace: Pace, scale: number, rise: number): FilmSet {
  const wide = { scale, ground: 0.5 + ((MONSTER_PICTURES[id].picture.ground - 0.5) * rise) / scale }
  return {
    walk: { href: fileOf(`${name}-marche`), frames: 8, seconds: pace.walk },
    walkBack: { href: fileOf(`${name}-marche-dos`), frames: 8, seconds: pace.walk },
    idle: { href: fileOf(`${name}-repos`), frames: 8, seconds: pace.idle },
    attack: { href: fileOf(`${name}-attaque`), frames: 6, seconds: pace.attack, ...wide },
    death: { href: fileOf(`${name}-mort`), frames: 8, seconds: pace.death, ...wide },
    victory: { href: fileOf(`${name}-victoire`), frames: 8, seconds: pace.victory, ...wide },
  }
}

/** Les films d'un boss : il avance d'un pas lourd. Ses gestes tiennent dans son image (graphismes/scripts/boss.py). */
function bossFilms(name: string): FilmSet {
  return {
    walk: { href: bossFile(`${name}-marche`), frames: 8, seconds: 1.9 },
    walkBack: { href: bossFile(`${name}-marche-dos`), frames: 8, seconds: 1.9 },
    idle: { href: bossFile(`${name}-repos`), frames: 8, seconds: 3.6 },
    attack: { href: bossFile(`${name}-attaque`), frames: 6, seconds: 1.05 },
    death: { href: bossFile(`${name}-mort`), frames: 8, seconds: 1.4 },
    victory: { href: bossFile(`${name}-victoire`), frames: 8, seconds: 1.5 },
  }
}

/** Les films de chaque monstre, vus de près. Les deux derniers nombres sont ceux du rendu (`docs/graphismes.md`). */
export const MONSTER_FILMS: Record<MonsterId, FilmSet> = {
  wolf: {
    ...filmsOf('wolf', 'loup', QUICK, 1.5, 1.15),
    idleBack: { href: fileOf('loup-repos-dos'), frames: 8, seconds: QUICK.idle },
  },
  goblin: filmsOf('goblin', 'gobelin', QUICK, 4.6 / 3.1, 1.3 / 0.98),
  skeleton: filmsOf('skeleton', 'squelette', QUICK, 1.55, 1.05),
  shaman: filmsOf('shaman', 'chaman', STEADY, 1.5, 1.25),
  troll: filmsOf('troll', 'troll', HEAVY, 1.55, 1.3),
  boar: filmsOf('boar', 'sanglier', QUICK, 1.5, 1.15),
  wyvern: filmsOf('wyvern', 'vouivre', STEADY, 1.3, 1.1),
  bear: filmsOf('bear', 'ours', STEADY, 1.6, 1.3),
  spider: filmsOf('spider', 'araignee', QUICK, 1.35, 1.25),
  wraith: filmsOf('wraith', 'spectre', HEAVY, 1.5, 1.2),
  golem: filmsOf('golem', 'golem', HEAVY, 1.5, 1.25),
  harpy: filmsOf('harpy', 'harpie', QUICK, 1.3, 1.15),
  lich: filmsOf('lich', 'liche', HEAVY, 1.5, 1.2),
  mammoth: filmsOf('mammoth', 'mammouth', HEAVY, 1.45, 1.15),
  scorpion: filmsOf('scorpion', 'scorpion', QUICK, 1.35, 1.25),
  vampire: filmsOf('vampire', 'vampire', STEADY, 1.5, 1.2),
  behemoth: filmsOf('behemoth', 'behemoth', HEAVY, 1.5, 1.2),
  chimera: filmsOf('chimera', 'chimere', STEADY, 1.45, 1.15),
  demon: filmsOf('demon', 'demon', STEADY, 1.45, 1.15),
  titanBoar: bossFilms('sanglier'),
  spiderQueen: bossFilms('araignee'),
  stoneColossus: bossFilms('colosse'),
  hydra: bossFilms('hydre'),
  spiderling: filmsOf('spider', 'araignee', QUICK, 1.35, 1.25),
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
