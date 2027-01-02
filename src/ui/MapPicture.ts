import { h, type FunctionalComponent } from 'vue'
import type { CampKindId, RaceId, ResourceId } from '../game/config'
import type { DecorItem } from './maps'
import bosquet1 from './images/bosquet1.webp'
import bosquet2 from './images/bosquet2.webp'
import butte1 from './images/butte1.webp'
import butte2 from './images/butte2.webp'
import campHumains from './images/campement/campement-humains-repos.webp'
import montageHumains from './images/campement/campement-humains-montage.webp'
import campElfes from './images/campement/campement-elfes-repos.webp'
import montageElfes from './images/campement/campement-elfes-montage.webp'
import campNains from './images/campement/campement-nains-repos.webp'
import montageNains from './images/campement/campement-nains-montage.webp'
import campOrcs from './images/campement/campement-orcs-repos.webp'
import montageOrcs from './images/campement/campement-orcs-montage.webp'
import carriere from './images/carriere.webp'
import champ1 from './images/champ1.webp'
import champ2 from './images/champ2.webp'
import champs from './images/champs.webp'
import chateauElfe from './images/chateau-elfe.webp'
import chateauNain from './images/chateau-nain.webp'
import chateauOrc from './images/chateau-orc.webp'
import chateau from './images/chateau.webp'
import eclaireurElfe from './images/eclaireurs/elfe.webp'
import eclaireurHumain from './images/eclaireurs/humain.webp'
import eclaireurNain from './images/eclaireurs/nain.webp'
import eclaireurOrc from './images/eclaireurs/orc.webp'
import feuillu1 from './images/feuillu1.webp'
import feuillu2 from './images/feuillu2.webp'
import feuillu3 from './images/feuillu3.webp'
import gobelins from './images/gobelins.webp'
import loups from './images/loups.webp'
import mare1 from './images/mare1.webp'
import mare2 from './images/mare2.webp'
import menhirs from './images/menhirs.webp'
import mine from './images/mine.webp'
import mont1 from './images/mont1.webp'
import mont2 from './images/mont2.webp'
import mont3 from './images/mont3.webp'
import ruines from './images/ruines.webp'
import sapin1 from './images/sapin1.webp'
import sapin2 from './images/sapin2.webp'
import sapin3 from './images/sapin3.webp'
import scierie from './images/scierie.webp'
import source from './images/source.webp'
import troll from './images/troll.webp'
import vouivre from './images/vouivre.webp'

// Les images de la grande carte (docs/graphismes.md) : la cité, les arbres, les montagnes, les camps,
// les gisements et le décor des terrains. Elles sont
// carrées, avec leur ombre, et il y en a peu : une même image sert à tous les arbres de sa sorte.

/** Une image de la carte. */
export interface Picture {
  href: string
  /** La hauteur du sol dans l'image, en part de son côté : c'est là que l'image se pose. */
  ground: number
}

/** Un mouvement en boucle : ses images, côte à côte dans un seul fichier, et la durée d'un tour. */
export interface Film {
  href: string
  frames: number
  seconds: number
  /** Pour un geste qui déborde de l'image : le côté de ses cases, en part de celui de l'image, et où y est le sol. */
  scale?: number
  ground?: number
}

/** Le Château de chaque peuple, tous posés pareil. */
const CASTLES: Record<RaceId, string> = { humans: chateau, elves: chateauElfe, dwarves: chateauNain, orcs: chateauOrc }

export function castlePicture(race: RaceId): Picture {
  return { href: CASTLES[race], ground: 0.78 }
}

/** L'éclaireur de chaque peuple, tous posés pareil. */
const SCOUTS: Record<RaceId, string> = { humans: eclaireurHumain, elves: eclaireurElfe, dwarves: eclaireurNain, orcs: eclaireurOrc }

export function scoutPicture(race: RaceId): Picture {
  return { href: SCOUTS[race], ground: 0.86 }
}

const SCOUT_FILMS = import.meta.glob<string>('./images/eclaireurs/*-course*.webp', { eager: true, import: 'default' })
const SCOUT_NAMES: Record<RaceId, string> = { humans: 'humain', elves: 'elfe', dwarves: 'nain', orcs: 'orc' }

/** Un éclaireur qui court vers la droite, de face ou de dos (`back`) : en miroir, quatre directions. */
export function scoutFilm(race: RaceId, back: boolean): Film {
  const href = SCOUT_FILMS[`./images/eclaireurs/${SCOUT_NAMES[race]}-course${back ? '-dos' : ''}.webp`] ?? ''
  return { href, frames: 8, seconds: 0.6, scale: 1.125, ground: 0.82 }
}

/** Les armées des quatre peuples : celle des humains, et `armees/armee-elfe`, `-nain` et `-orc`. */
const ARMY_FILES = import.meta.glob<string>(['./images/armee*.webp', './images/armees/*.webp'], { eager: true, import: 'default' })
const ARMY_NAMES: Record<RaceId, string> = {
  humans: 'armee',
  elves: 'armees/armee-elfe',
  dwarves: 'armees/armee-nain',
  orcs: 'armees/armee-orc',
}
const armyFile = (race: RaceId, film = '') => ARMY_FILES[`./images/${ARMY_NAMES[race]}${film}.webp`] ?? ''

/** Où les soldats d'une armée touchent le sol dans leur image, chez tous les peuples. */
export const ARMY_GROUND = 0.78

/** Une armée : neuf soldats de son peuple, autour de leur bannière. */
export const armyPicture = (race: RaceId): Picture => ({ href: armyFile(race), ground: ARMY_GROUND })

/** Au combat, l'armée déborde de son image : des cases plus larges, à la même échelle. */
const ARMY_WIDE = { scale: 1.3, ground: 0.737 }

/**
 * L'armée, vue de près : en marche, de face et de dos (en miroir, quatre directions), sur place, bannière au vent, et au
 * combat, l'ennemi à droite : l'assaut, la défaite, la victoire.
 */
const ARMY_MOVES = {
  walk: { file: '-marche', frames: 8, seconds: 0.9 },
  walkBack: { file: '-marche-dos', frames: 8, seconds: 0.9 },
  idle: { file: '-repos', frames: 8, seconds: 2 },
  attack: { file: '-attaque', frames: 8, seconds: 0.85, ...ARMY_WIDE },
  death: { file: '-mort', frames: 8, seconds: 1.1, ...ARMY_WIDE },
  victory: { file: '-victoire', frames: 8, seconds: 0.9, ...ARMY_WIDE },
}

export function armyFilm(race: RaceId, move: keyof typeof ARMY_MOVES): Film {
  const { file, ...film } = ARMY_MOVES[move]
  return { href: armyFile(race, file), ...film }
}

/** Le char du ralliement (le grand cor, le tambour, l'étendard au soleil), au milieu d'une armée de ralliement. */
const WAGON_MOVES = {
  walk: { file: '-marche', frames: 8, seconds: 0.9 },
  walkBack: { file: '-marche-dos', frames: 8, seconds: 0.9 },
  idle: { file: '-repos', frames: 8, seconds: 2 },
}
export type HostMove = keyof typeof WAGON_MOVES
const wagonFile = (film = '') => ARMY_FILES[`./images/armees/ralliement${film}.webp`] ?? ''
export const WAGON: Picture = { href: wagonFile(), ground: ARMY_GROUND }

export function wagonFilm(move: HostMove): Film {
  const { file, ...film } = WAGON_MOVES[move]
  return { href: wagonFile(file), ...film }
}

/**
 * Le campement de repos de chaque peuple : sa boucle (le feu, le soigneur et ses blessés, la bannière), et les trois étapes
 * de son montage.
 */
const camping = (rest: string, pitch: string): Record<'rest' | 'pitch', Film> => ({
  rest: { href: rest, frames: 8, seconds: 1.8, ground: 0.645 },
  pitch: { href: pitch, frames: 3, seconds: 3, ground: 0.645 },
})
const REST_CAMPS = {
  humans: camping(campHumains, montageHumains),
  elves: camping(campElfes, montageElfes),
  dwarves: camping(campNains, montageNains),
  orcs: camping(campOrcs, montageOrcs),
} satisfies Record<RaceId, unknown>

/** Un campement sur la carte : son peuple, et l'étape de son montage (0 à 2 ; null une fois monté). */
export interface RestCampMark {
  race: RaceId
  pitching: number | null
}

export function restCampMark(race: RaceId, { since, readyAt }: { since: number; readyAt: number }, now: number): RestCampMark {
  const stage = Math.floor(((now - since) / (readyAt - since)) * 3)
  return { race, pitching: now >= readyAt ? null : Math.min(2, Math.max(0, stage)) }
}

/** Le film de ce campement, et la case où l'arrêter pendant le montage. */
export function restCampFilm({ race, pitching }: RestCampMark): { film: Film; frame?: number } {
  return pitching === null ? { film: REST_CAMPS[race].rest } : { film: REST_CAMPS[race].pitch, frame: pitching }
}

const PINES = [sapin1, sapin2, sapin3].map((href): Picture => ({ href, ground: 0.885 }))
const LEAFY = [feuillu1, feuillu2, feuillu3].map((href): Picture => ({ href, ground: 0.885 }))
const PEAKS = [mont1, mont2, mont3].map((href): Picture => ({ href, ground: 0.8 }))

export const CAMPS: Record<CampKindId, Picture> = {
  wolfDen: { href: loups, ground: 0.71 },
  goblinCamp: { href: gobelins, ground: 0.71 },
  hauntedRuins: { href: ruines, ground: 0.71 },
  trollLair: { href: troll, ground: 0.71 },
  wyvernNest: { href: vouivre, ground: 0.71 },
}

/** Les gisements. */
export const NODES: Record<ResourceId, Picture> = {
  food: { href: champs, ground: 0.626 },
  wood: { href: scierie, ground: 0.626 },
  stone: { href: carriere, ground: 0.643 },
  gold: { href: mine, ground: 0.626 },
  mana: { href: source, ground: 0.626 },
}

const GROVES = [bosquet1, bosquet2].map((href): Picture => ({ href, ground: 0.608 }))
const FIELDS = [champ1, champ2].map((href): Picture => ({ href, ground: 0.517 }))
const POOLS = [mare1, mare2].map((href): Picture => ({ href, ground: 0.535 }))
const MOUNDS = [butte1, butte2].map((href): Picture => ({ href, ground: 0.58 }))
const STONES: Picture[] = [{ href: menhirs, ground: 0.72 }]

/** Une variante parmi celles-ci, toujours la même à cet endroit de la carte. */
function variantAt(pictures: Picture[], x: number, y: number): Picture {
  return pictures[Math.abs(Math.round(x) * 7 + Math.round(y) * 13) % pictures.length]
}

/** L'image d'un arbre planté là. */
export function treePicture(icon: string, x: number, y: number): Picture {
  return variantAt(icon === '🌲' ? PINES : LEAFY, x, y)
}

/** L'image d'un bosquet, d'une pièce, vu d'assez loin. */
export function grovePicture(x: number, y: number): Picture {
  return variantAt(GROVES, x, y)
}

/** L'image d'un champ labouré. */
export function fieldPicture(x: number, y: number): Picture {
  return variantAt(FIELDS, x, y)
}

/** L'image d'un élément du décor des terrains, et le côté qu'elle prend (rien pour les arbres, dessinés à part). */
export function decorPicture(item: DecorItem): { picture: Picture; size: number } | null {
  const { kind, x, y, w } = item
  if (kind === 'crop') return { picture: fieldPicture(x, y), size: w * 1.3 }
  if (kind === 'pool') return { picture: variantAt(POOLS, x, y), size: w * 2.45 }
  if (kind === 'mound') return { picture: variantAt(MOUNDS, x, y), size: w * 1.3 }
  if (kind === 'stones') return { picture: variantAt(STONES, x, y), size: w * 1.35 }
  return null
}

/** L'image d'un sommet dressé là. */
export function peakPicture(x: number, y: number): Picture {
  return variantAt(PEAKS, x / 20, y / 62)
}

interface Props {
  picture: Picture
  /** Le côté de l'image, en unités de la carte. */
  size: number
  /** Le point du sol où elle se pose (0 par défaut) : le milieu de l'image en largeur. */
  x?: number
  y?: number
}

/** Une image de la carte, posée sur son point du sol. */
export const MapPicture: FunctionalComponent<Props> = ({ picture, size, x = 0, y = 0 }) =>
  h('image', { href: picture.href, x: x - size / 2, y: y - size * picture.ground, width: size, height: size })
MapPicture.props = ['picture', 'size', 'x', 'y']

export default MapPicture
