import type { Family, LineId, RaceId, UnitId } from '../game/config'
import { hasOwnLook } from '../game/peoples'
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

/** Les troupes de base des autres peuples (voir `peoples.ts`) : `danselame` au rang I, puis `danselame2` à `danselame5`. */
const OWN_FILES: Record<Exclude<RaceId, 'humans'>, Record<Family, string>> = {
  elves: { warrior: 'danselame', archer: 'sentinelle', rider: 'cavalier_de_cerf', mage: 'chantelune' },
  dwarves: { warrior: 'garde_pierre', archer: 'lanceur_de_haches', rider: 'cavalier_de_belier', mage: 'souffle_forge' },
  orcs: { warrior: 'ravageur', archer: 'lanceur_de_javelots', rider: 'cavalier_de_sanglier', mage: 'crache_braise' },
}

function nameOf(id: UnitId, race: RaceId): string {
  const unit = getUnit(id)
  const name = race !== 'humans' && hasOwnLook(race, unit) ? OWN_FILES[race][unit.family] : LINE_FILES[unit.line]
  return name + (unit.rank > 1 ? unit.rank : '')
}

/**
 * L'image d'une troupe à son rang, chez ce peuple, dans les menus et les scènes de combat.
 *
 * Toutes les troupes sont à la même échelle : un cavalier est plus grand qu'un fantassin, un nain plus petit. Leurs images
 * ont donc toutes la même taille (198 × 252 pixels), les pieds à la même hauteur.
 */
export const unitPicture = (id: UnitId, race: RaceId): string => fileOf(nameOf(id, race))

/**
 * L'attaque d'une troupe, au combat : ses images côte à côte (la première est son repos). Une case est plus large que
 * l'image fixe (`STRIKE_WIDE` fois) : le coup sort du cadre, à droite.
 */
export const unitStrike = (id: UnitId, race: RaceId): string => fileOf(`${nameOf(id, race)}-attaque`)
export const STRIKE_FRAMES = 6
export const STRIKE_WIDE = 1.5
