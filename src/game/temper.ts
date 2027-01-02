// Le tempérament de chaque peuple : sa façon de mener une bataille (TEMPERS, dans config.ts). Il change les coups et l'armure
// des troupes, manche après manche, d'après ce que le combattant sait déjà de sa bataille (ses troupes du départ, ses
// manches, la vie qui reste) : rien de plus à garder dans la partie. Il vaut pour une armée comme pour la cité, contre des
// monstres comme contre un joueur. Le héros, les gardes et le dragon se battent à leur façon.

import { FAMILIES, TEMPERS, UNITS, type Army, type Family } from './config.ts'
import { troopHealth } from './forge.ts'
import type { AllyFighter, GameState } from './state.ts'

/** Ce que le tempérament change à une manche : l'attaque de chaque famille (multipliée), et des points d'armure pour toutes. */
export interface Temper {
  attack: Record<Family, number>
  defense: number
}

const even = (factor: number): Record<Family, number> => ({ warrior: factor, archer: factor, rider: factor, mage: factor })

/**
 * Combien de familles comptent dans ces troupes : celles qui pèsent au moins cette part des combattants. Les soigneurs, qui
 * ne se battent pas, ne comptent nulle part.
 */
export function weightyFamilies(troops: Army, share: number): number {
  const counts = even(0)
  for (const unit of UNITS) if (unit.heal === undefined) counts[unit.family] += troops[unit.id]
  const total = FAMILIES.reduce((sum, family) => sum + counts[family], 0)
  return total === 0 ? 0 : FAMILIES.filter((family) => counts[family] >= total * share - 1e-9).length
}

/** La part de la vie de ses troupes que ce combattant a perdue depuis le début de la bataille (de 0 à 1). */
export function lostShare(ally: AllyFighter): number {
  let start = 0
  let left = 0
  for (const unit of UNITS) {
    start += ally.sent[unit.id] * troopHealth(ally, unit)
    left += ally.health[unit.id]
  }
  return start > 0 ? Math.min(1, Math.max(0, 1 - left / start)) : 0
}

/** Le tempérament de ce combattant, à la manche qui vient. */
export function temperOf(state: GameState, ally: AllyFighter): Temper {
  const { effect } = TEMPERS[state.race]
  switch (effect.kind) {
    case 'mixed': {
      const count = weightyFamilies(ally.sent, effect.share)
      return { attack: even(1 + (effect.bonus[count - 1] ?? 0)), defense: 0 }
    }
    case 'volley': {
      const shot = 1 + (ally.rounds.length < effect.rounds ? effect.bonus : -effect.malus)
      return { attack: { ...even(1), archer: shot, mage: shot }, defense: 0 }
    }
    case 'bulwark':
      return { attack: even(1 - effect.malus), defense: Math.min(effect.most, effect.perRound * ally.rounds.length) }
    case 'fury':
      return { attack: even(1 - effect.malus + effect.bonus * lostShare(ally)), defense: 0 }
  }
}
