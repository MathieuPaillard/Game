import type { LineId, UnitId } from '../game/config'
import { getUnit } from '../game/rules'
import arbaletrier from './images/troupes/arbaletrier.webp'
import arcaniste from './images/troupes/arcaniste.webp'
import archer from './images/troupes/archer.webp'
import archer2 from './images/troupes/archer2.webp'
import archer3 from './images/troupes/archer3.webp'
import archer4 from './images/troupes/archer4.webp'
import archer5 from './images/troupes/archer5.webp'
import cavalier from './images/troupes/cavalier.webp'
import cavalier2 from './images/troupes/cavalier2.webp'
import cavalier3 from './images/troupes/cavalier3.webp'
import cavalier4 from './images/troupes/cavalier4.webp'
import cavalier5 from './images/troupes/cavalier5.webp'
import chaman_orc from './images/troupes/chaman_orc.webp'
import chevaucheur from './images/troupes/chevaucheur.webp'
import druide from './images/troupes/druide.webp'
import guerrierAttaque from './images/troupes/guerrier-attaque.webp'
import guerrier from './images/troupes/guerrier.webp'
import guerrier2 from './images/troupes/guerrier2.webp'
import guerrier3 from './images/troupes/guerrier3.webp'
import guerrier4 from './images/troupes/guerrier4.webp'
import guerrier5 from './images/troupes/guerrier5.webp'
import mage from './images/troupes/mage.webp'
import mage2 from './images/troupes/mage2.webp'
import mage3 from './images/troupes/mage3.webp'
import mage4 from './images/troupes/mage4.webp'
import mage5 from './images/troupes/mage5.webp'
import paladin from './images/troupes/paladin.webp'
import pretre from './images/troupes/pretre.webp'
import runiste from './images/troupes/runiste.webp'

/**
 * Toutes les troupes sont à la même échelle : un cavalier est plus grand qu'un fantassin, un nain plus petit. Leurs images
 * ont donc toutes la même taille (198 × 252 pixels, voir `.unit-picture`), les pieds à la même hauteur.
 */

/** Les troupes au rang I. */
const LINE_PICTURES: Record<LineId, string> = {
  warrior: guerrier,
  archer: archer,
  rider: cavalier,
  mage: mage,
  paladin: paladin,
  crossbowman: arbaletrier,
  wolfRider: chevaucheur,
  druid: druide,
  arcanist: arcaniste,
  priest: pretre,
  orcShaman: chaman_orc,
  runist: runiste,
}

/** Les rangs II à V qui ont leur image ; les autres gardent celle du rang I. */
const RANK_PICTURES: Partial<Record<UnitId, string>> = {
  warrior2: guerrier2,
  warrior3: guerrier3,
  warrior4: guerrier4,
  warrior5: guerrier5,
  archer2: archer2,
  archer3: archer3,
  archer4: archer4,
  archer5: archer5,
  rider2: cavalier2,
  rider3: cavalier3,
  rider4: cavalier4,
  rider5: cavalier5,
  mage2: mage2,
  mage3: mage3,
  mage4: mage4,
  mage5: mage5,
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
  warrior: { href: guerrierAttaque, frames: 6, seconds: 0.75, wide: 1.5 },
}

/** L'image d'une troupe à son rang, dans les menus et les scènes de combat. */
export function unitPicture(id: UnitId): string {
  return RANK_PICTURES[id] ?? LINE_PICTURES[getUnit(id).line]
}
