// La Forge en mots : le nom d'une pièce, ce qu'elle donne, et le savoir-faire du peuple à ce jour.

import { CRITICAL_POWER, GEAR_NAMES, GEAR_POWER, SPECIALTIES, type Family, type GearPiece } from '../game/config'
import { specialtyOf, type GameState } from '../game/rules'

const percent = (share: number) => `${(Math.round(share * 1000) / 10).toLocaleString('fr-FR')} %`

/** « 🏹 Arcs et flèches ». */
export function gearName(family: Family, piece: GearPiece): string {
  const { icon, name } = GEAR_NAMES[family][piece]
  return `${icon} ${name}`
}

/** Ce que donne une pièce à ce niveau : « +15 % d’attaque », « +15 % de vie ». */
export function gearEffect(piece: GearPiece, level: number): string {
  return `+${percent(GEAR_POWER * level)} ${piece === 'weapon' ? 'd’attaque' : 'de vie'}`
}

/** Le savoir-faire du peuple à sa force d'aujourd'hui, de 0 à 1 : ce qu'il change, en chiffres. */
export function specialtyEffect(race: GameState['race'], strength: number): string {
  const { effect } = SPECIALTIES[race]
  switch (effect.kind) {
    case 'reach':
      return `+${percent(effect.edge * strength)} d’attaque, et le deuxième rang frappe à ${percent(effect.share * strength)} de sa force`
    case 'critical':
      return `+${percent(effect.chance * strength)} de coups critiques, qui font ${(CRITICAL_POWER + effect.power * strength).toLocaleString('fr-FR')} fois les dégâts (au lieu de ${CRITICAL_POWER.toLocaleString('fr-FR')})`
    case 'defense':
      return `+${(Math.round(effect.points * strength * 10) / 10).toLocaleString('fr-FR')} d’armure`
    case 'edge':
      return `+${percent(effect.amount * strength)} d’attaque en plus`
  }
}

/** Ce que la Forge donne aujourd'hui à une famille, pour la fiche d'une troupe ; null quand elle n'a encore rien reçu. */
export function forgedText(state: GameState, family: Family): string | null {
  const { weapon, armor } = state.gear[family]
  const parts = [...(weapon > 0 ? [`${gearEffect('weapon', weapon)}`] : []), ...(armor > 0 ? [`${gearEffect('armor', armor)}`] : [])]
  const specialty = specialtyOf(state, family)
  if (specialty) parts.push(`${SPECIALTIES[state.race].name} (${specialtyEffect(state.race, specialty.strength)})`)
  return parts.length ? parts.join(' · ') : null
}
