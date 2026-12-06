// La brume de guerre, à l'écran : une image d'un pixel par case de la carte (la brume opaque, les terres explorées
// transparentes), que le navigateur agrandit à la taille de la carte en l'adoucissant. Le bord de la brume s'estompe
// ainsi tout seul, pour une seule image à dessiner, quel que soit le nombre de cases explorées. La brume elle-même
// est marbrée, comme des nuages : un bruit doux, toujours le même, de deux tailles.

import { FOG_CELL, MAP_SIZE } from '../game/config'
import { FOG_COLUMNS, cellExplored } from '../game/fog'

/** La couleur de la brume (rouge, vert, bleu), et de combien ses nuages s'éclaircissent ou s'assombrissent. */
const MIST = [52, 60, 76]
const SWIRL = 22
/** Son opacité (sur 255) : on devine à peine le relief dessous. */
const OPACITY = 240

/** Un nombre de 0 à 1 tiré de deux entiers, toujours le même (un hachage, sans hasard). */
function hash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

/** Un bruit doux : des valeurs tirées aux nœuds d'une grille de ce pas, mêlées en douceur entre eux. */
function smooth(x: number, y: number, step: number): number {
  const gx = Math.floor(x / step)
  const gy = Math.floor(y / step)
  const tx = x / step - gx
  const ty = y / step - gy
  const ease = (t: number) => t * t * (3 - 2 * t)
  const [sx, sy] = [ease(tx), ease(ty)]
  const top = hash(gx, gy) * (1 - sx) + hash(gx + 1, gy) * sx
  const bottom = hash(gx, gy + 1) * (1 - sx) + hash(gx + 1, gy + 1) * sx
  return top * (1 - sy) + bottom * sy
}

/** Les nuages de la brume, de -1 à 1, pour chaque case : de grands bancs, et de plus petits. */
const SWIRLS: Float32Array = (() => {
  const swirls = new Float32Array(FOG_COLUMNS * FOG_COLUMNS)
  for (let row = 0; row < FOG_COLUMNS; row++) {
    for (let column = 0; column < FOG_COLUMNS; column++) {
      swirls[row * FOG_COLUMNS + column] = (smooth(column, row, 9) * 0.65 + smooth(column, row, 3) * 0.35) * 2 - 1
    }
  }
  return swirls
})()

let canvas: HTMLCanvasElement | null = null

/** L'image de la brume (une adresse « data: »), ou null si le navigateur ne sait pas la dessiner. */
export function fogImage(fog: string): string | null {
  if (typeof document === 'undefined') return null
  canvas ??= document.createElement('canvas')
  canvas.width = FOG_COLUMNS
  canvas.height = FOG_COLUMNS
  const context = canvas.getContext('2d')
  if (!context) return null
  const image = context.createImageData(FOG_COLUMNS, FOG_COLUMNS)
  const pixels = image.data
  for (let cell = 0; cell < FOG_COLUMNS * FOG_COLUMNS; cell++) {
    if (cellExplored(fog, cell)) continue
    const at = cell * 4
    const swirl = SWIRLS[cell] * SWIRL
    pixels[at] = MIST[0] + swirl
    pixels[at + 1] = MIST[1] + swirl
    pixels[at + 2] = MIST[2] + swirl * 1.2
    pixels[at + 3] = OPACITY
  }
  context.putImageData(image, 0, 0)
  try {
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

/**
 * Le secours, sans image : la brume en rectangles, une suite de cases sous la brume par rectangle, ligne par ligne
 * (sans bord adouci).
 */
export function fogRuns(fog: string): { x: number; y: number; width: number }[] {
  const runs: { x: number; y: number; width: number }[] = []
  for (let row = 0; row < FOG_COLUMNS; row++) {
    let start = -1
    for (let column = 0; column <= FOG_COLUMNS; column++) {
      const misty = column < FOG_COLUMNS && !cellExplored(fog, row * FOG_COLUMNS + column)
      if (misty && start < 0) start = column
      if (!misty && start >= 0) {
        runs.push({ x: start * FOG_CELL, y: row * FOG_CELL, width: (column - start) * FOG_CELL })
        start = -1
      }
    }
  }
  return runs
}

/** La taille de l'image de la brume, sur la carte (la grille couvre toute la carte, et un peu plus s'il le faut). */
export const FOG_SIZE = Math.max(MAP_SIZE, FOG_COLUMNS * FOG_CELL)
