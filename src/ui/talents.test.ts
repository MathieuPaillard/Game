import { describe, expect, it } from 'vitest'
import type { TalentDef } from '../game/config'
import { talentProgress } from './talents'

describe('les talents en mots', () => {
  it('montre l’effet d’aujourd’hui et celui du rang suivant', () => {
    const talent: TalentDef = { id: 'wall', name: 'Mur', icon: '🛡️', maxRank: 2, after: null, effect: { kind: 'health', perRank: 0.03 } }
    expect(talentProgress(talent, 0)).toBe('+3 % de vie pour son armée')
    expect(talentProgress(talent, 1)).toBe('+3 % → +6 % de vie pour son armée')
    expect(talentProgress(talent, 2)).toBe('+6 % de vie pour son armée')
  })
})
