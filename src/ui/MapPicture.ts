import { h, type FunctionalComponent } from 'vue'
import type { CampKindId } from '../game/config'
import chateau from './images/chateau.webp'
import feuillu1 from './images/feuillu1.webp'
import feuillu2 from './images/feuillu2.webp'
import feuillu3 from './images/feuillu3.webp'
import gobelins from './images/gobelins.webp'
import loups from './images/loups.webp'
import mont1 from './images/mont1.webp'
import mont2 from './images/mont2.webp'
import mont3 from './images/mont3.webp'
import ruines from './images/ruines.webp'
import sapin1 from './images/sapin1.webp'
import sapin2 from './images/sapin2.webp'
import sapin3 from './images/sapin3.webp'
import troll from './images/troll.webp'
import vouivre from './images/vouivre.webp'

// Les images de la grande carte (docs/graphismes.md) : la cité, les arbres, les montagnes et les camps. Elles sont
// carrées, avec leur ombre, et il y en a peu : une même image sert à tous les arbres de sa sorte.

/** Une image de la carte. */
export interface Picture {
  href: string
  /** La hauteur du sol dans l'image, en part de son côté : c'est là que l'image se pose. */
  ground: number
}

export const CASTLE: Picture = { href: chateau, ground: 0.78 }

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

/** Une variante parmi celles-ci, toujours la même à cet endroit de la carte. */
function variantAt(pictures: Picture[], x: number, y: number): Picture {
  return pictures[Math.abs(Math.round(x) * 7 + Math.round(y) * 13) % pictures.length]
}

/** L'image d'un arbre planté là. */
export function treePicture(icon: string, x: number, y: number): Picture {
  return variantAt(icon === '🌲' ? PINES : LEAFY, x, y)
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
