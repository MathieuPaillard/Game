// La brume de guerre, en géométrie, sans règles de jeu : la carte commune partagée en cases de FOG_CELL de côté,
// chacune explorée ou encore sous la brume. Les cases tiennent dans une chaîne de caractères, six par caractère (un
// alphabet de 64 signes), que la partie garde telle quelle : légère à enregistrer, et facile à comparer (rien de
// nouveau exploré, c'est la même chaîne). Une case est explorée quand son milieu est à portée de vue.

import { FOG_CELL, MAP_SIZE, type Point } from './config.ts'

/** Les cases d'une ligne, et le nombre de lignes : la carte est un carré. */
export const FOG_COLUMNS = Math.ceil(MAP_SIZE / FOG_CELL)
/** Toutes les cases de la carte. */
export const FOG_CELLS = FOG_COLUMNS * FOG_COLUMNS

/** Six cases par caractère. */
const BITS = 6
/** La longueur de la chaîne de brume. */
export const FOG_LENGTH = Math.ceil(FOG_CELLS / BITS)

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
/** La valeur (0 à 63) de chaque signe de l'alphabet, par son code ; -1 pour les autres. */
const VALUES = new Int8Array(128).fill(-1)
for (let i = 0; i < ALPHABET.length; i++) VALUES[ALPHABET.charCodeAt(i)] = i

/** Une carte toute sous la brume. */
export function emptyFog(): string {
  return ALPHABET[0].repeat(FOG_LENGTH)
}

/** Une chaîne de brume valable (lue d'une partie enregistrée) : la bonne longueur, et rien que des signes de l'alphabet. */
export function isFog(value: unknown): value is string {
  if (typeof value !== 'string' || value.length !== FOG_LENGTH) return false
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    if (code >= 128 || VALUES[code] < 0) return false
  }
  return true
}

/** La colonne (ou la ligne) d'une coordonnée, le bord de la carte compris ; null au-delà. */
function line(value: number): number | null {
  if (!(value >= 0 && value <= MAP_SIZE)) return null
  return Math.min(FOG_COLUMNS - 1, Math.floor(value / FOG_CELL))
}

/** La case où tombe ce point, ou null hors de la carte. */
export function fogCell(point: Point): number | null {
  const column = line(point.x)
  const row = line(point.y)
  return column === null || row === null ? null : row * FOG_COLUMNS + column
}

/** Cette case est-elle explorée ? */
export function cellExplored(fog: string, cell: number): boolean {
  return ((VALUES[fog.charCodeAt((cell / BITS) | 0)] >> (cell % BITS)) & 1) === 1
}

/** Ce point est-il sur une terre explorée ? (Hors de la carte, jamais.) */
export function isExplored(fog: string, point: Point): boolean {
  const cell = fogCell(point)
  return cell !== null && cellExplored(fog, cell)
}

/** Les cases dont le milieu est à `radius` au plus de `center` (et toujours la case où il se trouve). */
export function cellsAround(center: Point, radius: number): number[] {
  const cells: number[] = []
  const own = fogCell(center)
  if (own !== null) cells.push(own)
  const first = Math.max(0, Math.floor((center.x - radius) / FOG_CELL))
  const last = Math.min(FOG_COLUMNS - 1, Math.floor((center.x + radius) / FOG_CELL))
  const top = Math.max(0, Math.floor((center.y - radius) / FOG_CELL))
  const bottom = Math.min(FOG_COLUMNS - 1, Math.floor((center.y + radius) / FOG_CELL))
  const reach = radius * radius
  for (let row = top; row <= bottom; row++) {
    const dy = (row + 0.5) * FOG_CELL - center.y
    for (let column = first; column <= last; column++) {
      const dx = (column + 0.5) * FOG_CELL - center.x
      const cell = row * FOG_COLUMNS + column
      if (dx * dx + dy * dy <= reach && cell !== own) cells.push(cell)
    }
  }
  return cells
}

/** La brume, ces cases explorées en plus : la même chaîne si elles l'étaient déjà toutes. */
export function revealCells(fog: string, cells: Iterable<number>): string {
  let values: number[] | null = null
  for (const cell of cells) {
    if (!(cell >= 0 && cell < FOG_CELLS)) continue
    const at = (cell / BITS) | 0
    const bit = 1 << (cell % BITS)
    const value = values ? values[at] : VALUES[fog.charCodeAt(at)]
    if (value & bit) continue
    values ??= Array.from(fog, (sign) => VALUES[sign.charCodeAt(0)])
    values[at] = value | bit
  }
  return values ? values.map((value) => ALPHABET[value]).join('') : fog
}

/** La brume, explorée en plus autour de ce point. */
export function reveal(fog: string, center: Point, radius: number): string {
  return revealCells(fog, cellsAround(center, radius))
}

/**
 * La brume, explorée en plus le long de ce chemin, sur ses `length` premières unités (tout le chemin par défaut) : on
 * regarde autour d'un point tous les demi-côtés de case.
 */
export function revealRoute(fog: string, route: Point[], radius: number, length = Infinity): string {
  if (route.length === 0) return fog
  const cells = new Set<number>()
  const look = (point: Point) => {
    for (const cell of cellsAround(point, radius)) cells.add(cell)
  }
  const step = FOG_CELL / 2
  let left = length
  look(route[0])
  for (let i = 1; i < route.length && left > 0; i++) {
    const from = route[i - 1]
    const to = route[i]
    const dx = to.x - from.x
    const dy = to.y - from.y
    const span = Math.sqrt(dx * dx + dy * dy)
    const walked = Math.min(span, left)
    for (let d = step; d < walked; d += step) look({ x: from.x + (dx * d) / span, y: from.y + (dy * d) / span })
    look(walked < span ? { x: from.x + (dx * walked) / span, y: from.y + (dy * walked) / span } : to)
    left -= walked
  }
  return revealCells(fog, cells)
}

/** Les cases explorées, une par une (1 : explorée), dans l'ordre des lignes : pour dessiner la brume. */
export function fogCellsOf(fog: string): Uint8Array {
  const cells = new Uint8Array(FOG_CELLS)
  for (let cell = 0; cell < FOG_CELLS; cell++) cells[cell] = cellExplored(fog, cell) ? 1 : 0
  return cells
}

/** Combien de cases sont explorées. */
export function exploredCount(fog: string): number {
  let count = 0
  for (let i = 0; i < fog.length; i++) {
    let value = VALUES[fog.charCodeAt(i)]
    while (value) {
      count += value & 1
      value >>= 1
    }
  }
  return count
}
