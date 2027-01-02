// Les sorts en mots : ce qu'un sort en cours a déjà gagné.

import { getSpell, type GameState } from '../game/rules'

/** Ce que les victoires ont déjà donné à ce sort (les Tambours de guerre) : « : +15 % d’attaque » ; rien pour les autres. */
export function drumsText(active: GameState['spells'][number]): string {
  const { effect } = getSpell(active.spell)
  if (effect.kind !== 'drums') return ''
  const attack = Math.round(Math.min(effect.max, effect.perVictory * (active.victories ?? 0)) * 100)
  return attack > 0 ? ` : +${attack} % d’attaque` : ' : en attente d’une victoire'
}
