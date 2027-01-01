import type { BuildingId } from '../game/config'
import { getBuilding } from '../game/rules'
import { emojiHref } from './MapEmoji'
import type { Film, Picture } from './MapPicture'

// Les bâtiments de la cité : leur image, celles de leur chantier, et la place de leurs ouvriers.
// Chaque image se suffit à elle-même : elle ne dépend ni de la place du bâtiment, ni de ses voisins.

/** Toutes les images de la cité, par leur nom de fichier : « ferme », « ferme-0 »… */
const FILES = import.meta.glob<string>('./images/cite/*.webp', { eager: true, import: 'default' })
const fileOf = (name: string) => FILES[`./images/cite/${name}.webp`] ?? ''

/** Une place dans l'image, en part de son côté. */
type Spot = [x: number, y: number]

interface Plan {
  file: string
  /** Le côté de l'image, en unités de la carte. */
  size: number
  /** La hauteur du sol dans l'image, en part de son côté. */
  ground: number
  /** Les deux ouvriers qui clouent, à chaque étape : sur les planches de l'échafaudage, ou au sol au début. */
  posts: [Spot, Spot][]
  /** Le chemin de celui qui porte une planche, devant le bâtiment : d'où, jusqu'où, et à quelle hauteur. */
  path: [from: number, to: number, y: number]
}

/** Ces places sont calculées d'après les modèles 3D : elles suivent l'échafaudage de chaque bâtiment. */
const PLANS: Record<BuildingId, Plan> = {
  castle: {
    file: 'chateau',
    size: 259,
    ground: 0.741,
    posts: [
      [
        [0.298, 0.739],
        [0.589, 0.92],
      ],
      [
        [0.298, 0.56],
        [0.506, 0.682],
      ],
      [
        [0.298, 0.471],
        [0.506, 0.592],
      ],
    ],
    path: [0.221, 0.709, 0.907],
  },
  farm: {
    file: 'ferme',
    size: 186,
    ground: 0.663,
    posts: [
      [
        [0.278, 0.57],
        [0.432, 0.761],
      ],
      [
        [0.278, 0.46],
        [0.408, 0.59],
      ],
      [
        [0.278, 0.349],
        [0.408, 0.48],
      ],
    ],
    path: [0.231, 0.557, 0.828],
  },
  sawmill: {
    file: 'scierie',
    size: 186,
    ground: 0.663,
    posts: [
      [
        [0.329, 0.58],
        [0.541, 0.779],
      ],
      [
        [0.329, 0.469],
        [0.495, 0.605],
      ],
      [
        [0.329, 0.359],
        [0.495, 0.495],
      ],
    ],
    path: [0.262, 0.666, 0.828],
  },
  quarry: {
    file: 'carriere',
    size: 186,
    ground: 0.663,
    posts: [
      [
        [0.617, 0.584],
        [0.704, 0.764],
      ],
      [
        [0.617, 0.584],
        [0.704, 0.764],
      ],
      [
        [0.617, 0.473],
        [0.705, 0.597],
      ],
    ],
    path: [0.594, 0.829, 0.828],
  },
  goldMine: {
    file: 'mine',
    size: 186,
    ground: 0.684,
    posts: [
      [
        [0.598, 0.613],
        [0.695, 0.795],
      ],
      [
        [0.598, 0.502],
        [0.693, 0.627],
      ],
      [
        [0.598, 0.392],
        [0.693, 0.517],
      ],
    ],
    path: [0.571, 0.821, 0.849],
  },
  manaWell: {
    file: 'puits',
    size: 186,
    ground: 0.698,
    posts: [
      [
        [0.358, 0.682],
        [0.59, 0.868],
      ],
      [
        [0.358, 0.572],
        [0.527, 0.697],
      ],
      [
        [0.358, 0.461],
        [0.527, 0.587],
      ],
    ],
    path: [0.312, 0.725, 0.879],
  },
  barracks: {
    file: 'caserne',
    size: 186,
    ground: 0.663,
    posts: [
      [
        [0.314, 0.576],
        [0.623, 0.791],
      ],
      [
        [0.314, 0.465],
        [0.54, 0.61],
      ],
      [
        [0.314, 0.355],
        [0.54, 0.5],
      ],
    ],
    path: [0.212, 0.748, 0.828],
  },
  academy: {
    file: 'academie',
    size: 186,
    ground: 0.691,
    posts: [
      [
        [0.345, 0.617],
        [0.616, 0.826],
      ],
      [
        [0.345, 0.507],
        [0.548, 0.648],
      ],
      [
        [0.345, 0.396],
        [0.548, 0.538],
      ],
    ],
    path: [0.257, 0.742, 0.856],
  },
  mageTower: {
    file: 'tour-mages',
    size: 203,
    ground: 0.765,
    posts: [
      [
        [0.395, 0.701],
        [0.591, 0.873],
      ],
      [
        [0.395, 0.499],
        [0.542, 0.615],
      ],
      [
        [0.395, 0.398],
        [0.542, 0.514],
      ],
    ],
    path: [0.36, 0.721, 0.93],
  },
  walls: {
    file: 'remparts',
    size: 186,
    ground: 0.663,
    posts: [
      [
        [0.35, 0.574],
        [0.643, 0.787],
      ],
      [
        [0.35, 0.464],
        [0.566, 0.607],
      ],
      [
        [0.35, 0.353],
        [0.566, 0.497],
      ],
    ],
    path: [0.254, 0.768, 0.828],
  },
  dragonRoost: {
    file: 'aire',
    size: 186,
    ground: 0.684,
    posts: [
      [
        [0.379, 0.622],
        [0.639, 0.806],
      ],
      [
        [0.379, 0.512],
        [0.563, 0.636],
      ],
      [
        [0.379, 0.401],
        [0.563, 0.525],
      ],
    ],
    path: [0.33, 0.776, 0.849],
  },
  warehouse: {
    file: 'entrepot',
    size: 186,
    ground: 0.663,
    posts: [
      [
        [0.326, 0.583],
        [0.538, 0.783],
      ],
      [
        [0.326, 0.473],
        [0.492, 0.609],
      ],
      [
        [0.326, 0.362],
        [0.492, 0.498],
      ],
    ],
    path: [0.259, 0.663, 0.828],
  },
  hospital: {
    file: 'hopital',
    size: 186,
    ground: 0.663,
    posts: [
      [
        [0.384, 0.585],
        [0.661, 0.795],
      ],
      [
        [0.384, 0.475],
        [0.59, 0.617],
      ],
      [
        [0.384, 0.364],
        [0.59, 0.506],
      ],
    ],
    path: [0.294, 0.786, 0.828],
  },
  guildHall: {
    file: 'guilde',
    size: 194,
    ground: 0.716,
    posts: [
      [
        [0.321, 0.64],
        [0.647, 0.85],
      ],
      [
        [0.321, 0.534],
        [0.556, 0.676],
      ],
      [
        [0.321, 0.429],
        [0.556, 0.57],
      ],
    ],
    path: [0.217, 0.771, 0.881],
  },
  scoutRelay: {
    file: 'relais',
    size: 209,
    ground: 0.758,
    posts: [
      [
        [0.346, 0.684],
        [0.471, 0.852],
      ],
      [
        [0.346, 0.487],
        [0.454, 0.602],
      ],
      [
        [0.346, 0.389],
        [0.454, 0.504],
      ],
    ],
    path: [0.32, 0.594, 0.923],
  },
  // La Forge n'a pas encore son dessin (docs/graphismes.md) : ses ouvriers prennent les places de ceux de la Caserne.
  forge: {
    file: 'forge',
    size: 186,
    ground: 0.663,
    posts: [
      [
        [0.314, 0.576],
        [0.623, 0.791],
      ],
      [
        [0.314, 0.465],
        [0.54, 0.61],
      ],
      [
        [0.314, 0.355],
        [0.54, 0.5],
      ],
    ],
    path: [0.212, 0.748, 0.828],
  },
}

/** Les étapes d'un chantier : trois où les murs montent, puis le bâtiment entier sous son échafaudage. */
export const WORK_STAGES = 4

/** L'étape d'un chantier : une construction monte peu à peu ; une amélioration garde le bâtiment entier. */
export function workStage(level: number, progress: number): number {
  return level > 0 ? WORK_STAGES - 1 : Math.min(WORK_STAGES - 1, Math.floor(progress * WORK_STAGES))
}

/** Le côté et le sol de l'émoji qui remplace l'image d'un bâtiment pas encore dessiné. */
const EMOJI_SIZE = 90
const EMOJI_GROUND = 0.75

/** L'image d'un bâtiment, et son côté ; `stage` : l'étape de son chantier, ou rien quand il est fini. */
export function buildingPicture(id: BuildingId, stage: number | null): { picture: Picture; size: number } {
  const { file, size, ground } = PLANS[id]
  const href = fileOf(stage === null ? file : `${file}-${stage}`)
  // Un bâtiment pas encore dessiné se montre par son émoji, sur le même sol.
  if (!href) return { picture: { href: emojiHref(getBuilding(id).icon), ground: EMOJI_GROUND }, size: EMOJI_SIZE }
  return { picture: { href, ground }, size }
}

/** Les ouvriers, les mêmes pour tous les bâtiments : l'un cloue, l'autre porte une planche. */
export const WORKER_FILMS: Record<'hammer' | 'carry', Film> = {
  hammer: { href: fileOf('ouvrier-cloue'), frames: 6, seconds: 0.72 },
  carry: { href: fileOf('ouvrier-porte'), frames: 8, seconds: 0.8 },
}

/** La place des ouvriers d'un chantier, en unités de la carte autour du pied du bâtiment. */
export function workersAt(id: BuildingId, stage: number) {
  const { size, ground, posts, path } = PLANS[id]
  const at = ([x, y]: Spot) => ({ x: (x - 0.5) * size, y: (y - ground) * size })
  return {
    hammers: posts[Math.min(stage, posts.length - 1)].map(at),
    carrier: { ...at([path[0], path[2]]), way: (path[1] - path[0]) * size },
  }
}

/** La garnison et le quartier des héros : ils ne bougent pas, et n'ont pas de chantier. */
export const GARRISON = { picture: { href: fileOf('garnison'), ground: 0.66 }, size: 130 }
export const HEROES = { picture: { href: fileOf('heros'), ground: 0.689 }, size: 122 }

/** L'enceinte : une palissade, puis un mur de pierre, puis un mur plus haut aux tours coiffées de bleu, à ce niveau des Remparts. */
const HIGH_WALL_LEVEL = 10

/** L'image de l'enceinte, d'une seule pièce, à sa place autour de `CITY_WALL` ; elle passe derrière tous les bâtiments. */
export function wallPicture(level: number) {
  const file = level >= HIGH_WALL_LEVEL ? 'muraille-haute' : level > 0 ? 'muraille' : 'palissade'
  return { href: fileOf(file), x: 180, y: 96, width: 1160, height: 928 }
}

/** La rivière, d'une seule image : elle suit `CITY_RIVER` et déborde de la carte des deux côtés. */
export const RIVER = { href: fileOf('riviere'), x: -230, y: 980, width: 2160, height: 302 }
