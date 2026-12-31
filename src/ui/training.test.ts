import { describe, expect, it } from 'vitest'
import { RESOURCE_IDS, type Resources, type UnitDef } from '../game/config'
import { emptyResources, getUnit } from '../game/rules'
import { affordable, evenShare, totalCost } from './training'

/** Des troupes au coût fixe, pour ne pas dépendre de l'équilibrage. */
const costing = (cost: Partial<Resources>): UnitDef => ({ ...getUnit('warrior'), cost })
const reserves = (some: Partial<Resources>): Resources => ({ ...emptyResources(), ...some })

const FIGHTER = costing({ food: 10 })
const MAGE = costing({ food: 10, mana: 5 })

describe('le partage du curseur général', () => {
  it('donne le même nombre de chaque troupe quand les réserves suffisent', () => {
    expect(evenShare([FIGHTER, MAGE], reserves({ food: 1000, mana: 1000 }), 20)).toEqual([20, 20])
  })

  it('arrête la troupe qu’on ne peut plus payer, et continue avec les autres', () => {
    expect(evenShare([FIGHTER, MAGE], reserves({ food: 1000, mana: 17 }), 20)).toEqual([20, 3])
  })

  it('reste toujours payable, et ne laisse pas de quoi payer une troupe de plus', () => {
    const units = [FIGHTER, MAGE]
    const purse = reserves({ food: 155, mana: 30 })
    const counts = evenShare(units, purse, 100)
    const cost = totalCost(units.map((unit, i) => ({ unit, count: counts[i] })))
    for (const id of RESOURCE_IDS) expect(cost[id] ?? 0).toBeLessThanOrEqual(purse[id])
    expect(counts).toEqual([9, 6])
  })

  it('ne donne rien sans troupe, sans réserves ou à zéro', () => {
    expect(evenShare([], reserves({ food: 100 }), 10)).toEqual([])
    expect(evenShare([FIGHTER], reserves({}), 10)).toEqual([0])
    expect(evenShare([FIGHTER], reserves({ food: 100 }), 0)).toEqual([0])
  })
})

it('compte ce que les réserves paient d’une seule troupe, dans la limite de la Caserne', () => {
  expect(affordable(MAGE, reserves({ food: 100, mana: 22 }), 50)).toBe(4)
  expect(affordable(FIGHTER, reserves({ food: 100 }), 7)).toBe(7)
})
