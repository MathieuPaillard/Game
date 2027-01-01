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

/**
 * L'image d'une troupe à son rang, dans les menus et les scènes de combat.
 *
 * Toutes les troupes sont à la même échelle : un cavalier est plus grand qu'un fantassin, un nain plus petit. Leurs images
 * ont donc toutes la même taille (198 × 252 pixels), les pieds à la même hauteur.
 */
export function unitPicture(id: UnitId): string {
  const { line, rank } = getUnit(id)
  return fileOf(LINE_FILES[line] + (rank > 1 ? rank : ''))
}

/**
 * L'attaque d'une troupe, au combat : ses images côte à côte (la première est son repos), la durée du coup, et la
 * largeur d'une case, en largeurs de l'image fixe : le coup sort du cadre, à droite.
 */
export interface Strike {
  href: string
  frames: number
  seconds: number
  wide: number
}

/** Les troupes dont l'attaque est animée ; les autres restent immobiles. */
export const UNIT_STRIKES: Partial<Record<UnitId, Strike>> = {
  warrior: { href: fileOf('guerrier-attaque'), frames: 6, seconds: 0.75, wide: 1.5 },
}
