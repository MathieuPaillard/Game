// Les talents des héros, en mots : ce que rapporte un talent à un rang donné.

import type { TalentDef, TalentEffect } from '../game/config'
import { getUnit } from '../game/rules'

/** L'effet d'un talent à ce rang : « +6 % d’attaque pour son armée ». */
export function talentText(effect: TalentEffect, rank: number): string {
  const share = `${Math.round(effect.perRank * rank * 100)} %`
  switch (effect.kind) {
    case 'attack':
      return `+${share} d’attaque pour son armée`
    case 'health':
      return `+${share} de vie pour son armée`
    case 'familyAttack':
      return `+${share} d’attaque pour la famille des ${getUnit(effect.family).name}`
    case 'marchSpeed':
      return `−${share} de temps de marche`
    case 'gatherSpeed':
      return `+${share} de vitesse de récolte`
    case 'load':
      return `+${share} de charge`
    case 'command':
      return `+${share} de troupes sous ses ordres`
    case 'steadiness':
      return `−${share} de moral perdu`
    case 'skillPower':
      return `+${share} de puissance pour sa compétence active`
    case 'rage':
      return `+${share} de rage à chaque manche : sa compétence active part plus souvent`
  }
}

/** Ce que rapporte un talent, et ce que donnerait le rang suivant : « +3 % → +6 % de vie pour son armée ». */
export function talentProgress({ effect, maxRank }: TalentDef, rank: number): string {
  if (rank === 0) return talentText(effect, 1)
  if (rank >= maxRank) return talentText(effect, rank)
  return `${talentText(effect, rank).split(' %')[0]} % → ${talentText(effect, rank + 1)}`
}
