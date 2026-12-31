// Le sol de la grande carte, à l'écran : une petite image, de la couleur du terrain de chaque endroit, que le navigateur
// agrandit en l'adoucissant (comme la brume, dans fog.ts). Les terrains s'y fondent l'un dans l'autre, leurs bords
// ondulent, et chacun est marbré de deux teintes : une seule image à dessiner pour tout le sol. Par-dessus, d'assez
// près, WorldGround répète les motifs du terrain (herbes, cailloux, flaques…).

import { MAP_SIZE, type TerrainId } from '../game/config'
import { regionAt } from '../game/geography'

/** Les deux teintes de chaque terrain (rouge, vert, bleu), la sombre et la claire. */
const SHADES: Record<TerrainId, [number[], number[]]> = {
  plains: [
    [68, 88, 50],
    [92, 106, 58],
  ],
  forest: [
    [36, 64, 42],
    [51, 82, 51],
  ],
  hills: [
    [82, 72, 50],
    [106, 93, 63],
  ],
  marsh: [
    [38, 66, 62],
    [56, 84, 66],
  ],
  ancient: [
    [94, 84, 56],
    [122, 109, 73],
  ],
}

/** Le côté de l'image du sol, en pixels. */
export const GROUND_PIXELS = 512
/** Les terrains sont relevés aux nœuds d'une grille de ce pas, en unités de la carte : leurs bords s'estompent sur autant. */
const STEP = 100
const NODES = Math.ceil(MAP_SIZE / STEP) + 1

/** Un bruit doux, toujours le même, de -1 à 1 : des valeurs tirées aux nœuds d'une grille de ce pas (en pixels), mêlées entre eux. */
function noiseMap(seed: number, step: number): Float32Array {
  const side = Math.ceil(GROUND_PIXELS / step) + 2
  let s = seed
  const nodes = Float32Array.from({ length: side * side }, () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1)
  const ease = (t: number) => t * t * (3 - 2 * t)
  const map = new Float32Array(GROUND_PIXELS * GROUND_PIXELS)
  for (let y = 0; y < GROUND_PIXELS; y++) {
    const row = Math.floor(y / step)
    const ty = ease(y / step - row)
    for (let x = 0; x < GROUND_PIXELS; x++) {
      const column = Math.floor(x / step)
      const tx = ease(x / step - column)
      const at = row * side + column
      const top = nodes[at] * (1 - tx) + nodes[at + 1] * tx
      const bottom = nodes[at + side] * (1 - tx) + nodes[at + side + 1] * tx
      map[y * GROUND_PIXELS + x] = top * (1 - ty) + bottom * ty
    }
  }
  return map
}

/** Les pixels de l'image du sol (rouge, vert, bleu, opacité). */
export function groundPixels(): Uint8ClampedArray<ArrayBuffer> {
  // Les deux teintes du terrain, à chaque nœud de la grille.
  const shades = new Float32Array(NODES * NODES * 6)
  for (let j = 0; j < NODES; j++) {
    for (let i = 0; i < NODES; i++) {
      const [dark, light] = SHADES[regionAt({ x: i * STEP, y: j * STEP }).region.terrain]
      shades.set([...dark, ...light], (j * NODES + i) * 6)
    }
  }
  const wide = noiseMap(11, 28)
  const middle = noiseMap(12, 11)
  const fine = noiseMap(13, 4.3)
  const pixels = new Uint8ClampedArray(GROUND_PIXELS * GROUND_PIXELS * 4)
  const scale = MAP_SIZE / GROUND_PIXELS / STEP
  const last = NODES - 1.001
  const within = (value: number) => Math.min(last, Math.max(0, value))
  for (let y = 0; y < GROUND_PIXELS; y++) {
    for (let x = 0; x < GROUND_PIXELS; x++) {
      const at = y * GROUND_PIXELS + x
      // Le bord des terrains ondule : on lit la grille un peu à côté.
      const u = within((x + 0.5) * scale + middle[at] * 1.1 + fine[at] * 0.5)
      const v = within((y + 0.5) * scale + wide[at] * 1.1 - fine[at] * 0.5)
      const i = Math.floor(u)
      const j = Math.floor(v)
      const tu = u - i
      const tv = v - j
      const a = (j * NODES + i) * 6
      const b = a + NODES * 6
      const mix = Math.min(1, Math.max(0, 0.5 + wide[at] * 0.35 + middle[at] * 0.4 + fine[at] * 0.25))
      for (let c = 0; c < 3; c++) {
        const shade = (k: number) =>
          (shades[a + k] * (1 - tu) + shades[a + 6 + k] * tu) * (1 - tv) + (shades[b + k] * (1 - tu) + shades[b + 6 + k] * tu) * tv
        pixels[at * 4 + c] = shade(c) * (1 - mix) + shade(c + 3) * mix
      }
      pixels[at * 4 + 3] = 255
    }
  }
  return pixels
}

let image: string | null | undefined

/** L'image du sol (une adresse « data: »), dessinée une seule fois, ou null si le navigateur ne sait pas la dessiner. */
export function groundImage(): string | null {
  image ??= drawGround()
  return image
}

function drawGround(): string | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = GROUND_PIXELS
  canvas.height = GROUND_PIXELS
  const context = canvas.getContext('2d')
  if (!context) return null
  context.putImageData(new ImageData(groundPixels(), GROUND_PIXELS, GROUND_PIXELS), 0, 0)
  try {
    return canvas.toDataURL('image/jpeg', 0.92)
  } catch {
    return null
  }
}
