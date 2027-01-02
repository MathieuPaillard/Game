// Les armées des autres joueurs sur la grande carte : où elles en sont entre deux lectures du serveur, et les mots pour
// le dire. Le serveur n'envoie que le bout de chemin à venir (voir src/game/sightings.ts).

import { ARMY_SIZES } from '../game/config'
import { warPosition, type Halt } from '../game/rules'
import type { Point } from '../game/config'
import { STATUS_ICONS } from './world'
import type { ForeignArmy } from './api'

/** Ce que fait cette armée à cet instant ; `gone` : on ne la voit plus. */
export function doing(army: ForeignArmy, now: number): Halt | 'marching' {
  return now < army.arriveAt ? 'marching' : army.then
}

export const foreignPosition = (army: ForeignArmy, now: number): Point => warPosition(army, now)

/** Sa taille en gros : « Grande armée » ; ou « Un dragon », quand il vole seul. */
export const sizeName = (army: ForeignArmy): string => (army.dragon ? 'Un dragon' : ARMY_SIZES.find((size) => size.id === army.size)!.name)

const DIRECTIONS = ['l’est', 'le sud-est', 'le sud', 'le sud-ouest', 'l’ouest', 'le nord-ouest', 'le nord', 'le nord-est']

/** Vers où elle marche à cet instant : « le nord-est » (null : elle n'avance pas). */
export function headingOf(army: ForeignArmy, now: number): string | null {
  const from = foreignPosition(army, now)
  const to = warPosition(army, now + 1000)
  if (from.x === to.x && from.y === to.y) return null
  const turn = Math.atan2(to.y - from.y, to.x - from.x) / (2 * Math.PI)
  return DIRECTIONS[(Math.round(turn * 8) + 8) % 8]
}

/** Ce qu'elle fait, en quelques mots. */
export function doingText(army: ForeignArmy, now: number): string {
  switch (doing(army, now)) {
    case 'marching': {
      const heading = headingOf(army, now)
      return heading ? `${army.dragon ? 'Vole' : 'En marche'} vers ${heading}` : army.dragon ? 'En vol' : 'En marche'
    }
    case 'fighting':
      return 'Au combat'
    case 'gathering':
      return 'Récolte'
    case 'resting':
      return army.camp && now < army.camp.readyAt ? 'Monte son campement' : 'Au campement'
    case 'idle':
      return 'À l’arrêt'
    case 'gone':
      return 'Hors de vue'
  }
}

/** L'icône de ce qu'elle fait, la même que pour tes armées. */
export function doingIcon(army: ForeignArmy, now: number): string {
  const status = doing(army, now)
  return STATUS_ICONS[status === 'gone' ? 'idle' : status]
}
