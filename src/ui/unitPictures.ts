import type { LineId, UnitId } from '../game/config'
import { getUnit } from '../game/rules'

/** Toutes les images du dossier, rangées par leur nom. */
const FILES = import.meta.glob<string>('./images/troupes/*.webp', { eager: true, import: 'default' })
const fileOf = (name: string) => FILES[`./images/troupes/${name}.webp`] ?? ''

/** Le nom des images de chaque troupe : `guerrier` au rang I, puis `guerrier2` à `guerrier5`. */
const LINE_FILES: Record<LineId, string> = {
  warrior: 'guerrier',
  archer: 'archer',
  rider: 'cavalier',
  mage: 'mage',
  paladin: 'paladin',
  crossbowman: 'arbaletrier',
  wolfRider: 'chevaucheur',
  druid: 'druide',
  arcanist: 'arcaniste',
  priest: 'pretre',
  orcShaman: 'chaman_orc',
  runist: 'runiste',
}

function nameOf(id: UnitId): string {
  const { line, rank } = getUnit(id)
  return LINE_FILES[line] + (rank > 1 ? rank : '')
}

/**
 * L'image d'une troupe à son rang, dans les menus et les scènes de combat.
 *
 * Toutes les troupes sont à la même échelle : un cavalier est plus grand qu'un fantassin, un nain plus petit. Leurs images
 * ont donc toutes la même taille (198 × 252 pixels), les pieds à la même hauteur.
 */
export const unitPicture = (id: UnitId): string => fileOf(nameOf(id))

/**
 * L'attaque d'une troupe, au combat : ses images côte à côte (la première est son repos). Une case est plus large que
 * l'image fixe (`STRIKE_WIDE` fois) : le coup sort du cadre, à droite.
 */
export const unitStrike = (id: UnitId): string => fileOf(`${nameOf(id)}-attaque`)
export const STRIKE_FRAMES = 6
export const STRIKE_WIDE = 1.5
