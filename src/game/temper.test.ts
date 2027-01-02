import { describe, expect, it } from 'vitest'
import { FAMILIES, RACES, TEMPERS, type Army, type RaceId, type TemperEffect } from './config.ts'
import { allyStacks, cityFighter } from './melee.ts'
import { armyOf, lostShare, newGame, temperOf, weightyFamilies, type AllyFighter, type BattleRound } from './rules.ts'

const T0 = Date.UTC(2026, 0, 1)
const game = (race: RaceId, troops: Partial<Army>) => ({ ...newGame(race, T0), troops: armyOf(troops) })
const effectOf = <K extends TemperEffect['kind']>(race: RaceId, _kind: K) => TEMPERS[race].effect as Extract<TemperEffect, { kind: K }>

/** La cité de ce peuple qui se défend, après `rounds` manches, et la part de vie qu'il lui reste. */
function fighter(race: RaceId, troops: Partial<Army>, rounds = 0, left = 1) {
  const state = game(race, troops)
  const fresh = cityFighter(state, T0)
  const health = Object.fromEntries(Object.entries(fresh.health).map(([id, hp]) => [id, hp * left])) as Army
  const ally: AllyFighter = { ...fresh, health, rounds: Array.from({ length: rounds }, () => ({}) as BattleRound) }
  return { state, ally }
}
const temper = (...args: Parameters<typeof fighter>) => {
  const { state, ally } = fighter(...args)
  return temperOf(state, ally)
}

describe('le tempérament des peuples', () => {
  it('Humains : plus les familles sont variées, plus ils frappent fort ; les soigneurs et les poignées ne comptent pas', () => {
    const { bonus, share } = effectOf('humans', 'mixed')
    expect([...bonus].sort((a, b) => a - b)).toEqual(bonus)
    const attack = (troops: Partial<Army>) => temper('humans', troops).attack.warrior - 1
    expect(attack({ warrior: 100 })).toBeCloseTo(bonus[0])
    expect(attack({ warrior: 50, archer2: 50 })).toBeCloseTo(bonus[1])
    expect(attack({ warrior: 40, archer: 30, rider: 30 })).toBeCloseTo(bonus[2])
    expect(attack({ warrior: 25, archer: 25, rider: 25, mage: 25 })).toBeCloseTo(bonus[3])
    // Une poignée de cavaliers, ou des prêtres (de la famille des mages), n'y changent rien.
    expect(attack({ warrior: 100, rider: 5, priest: 100 })).toBeCloseTo(bonus[0])
    expect(weightyFamilies(armyOf({ warrior: 85, archer: 15 }), share)).toBe(2)
    expect(weightyFamilies(armyOf({ priest: 10 }), share)).toBe(0)
    expect(attack({ priest: 10 })).toBe(0)
  })

  it('Elfes : archers et mages ouvrent en force, puis s’essoufflent ; les autres se battent comme d’habitude', () => {
    const { rounds, bonus, malus } = effectOf('elves', 'volley')
    const last = temper('elves', { warrior: 10, archer: 10 }, rounds - 1).attack
    expect(last).toEqual({ warrior: 1, rider: 1, archer: 1 + bonus, mage: 1 + bonus })
    const after = temper('elves', { warrior: 10, archer: 10 }, rounds).attack
    expect(after).toEqual({ warrior: 1, rider: 1, archer: 1 - malus, mage: 1 - malus })
  })

  it('Nains : l’armure monte à chaque manche, jusqu’à son plafond, contre une attaque plus faible', () => {
    const { perRound, most, malus } = effectOf('dwarves', 'bulwark')
    expect(temper('dwarves', { warrior: 10 })).toMatchObject({ defense: 0, attack: { warrior: 1 - malus } })
    expect(temper('dwarves', { warrior: 10 }, 2).defense).toBe(2 * perRound)
    expect(temper('dwarves', { warrior: 10 }, 1000).defense).toBe(most)
  })

  it('Orcs : d’abord plus faibles, ils frappent d’autant plus fort qu’ils ont perdu de vie', () => {
    const { malus, bonus } = effectOf('orcs', 'fury')
    expect(temper('orcs', { warrior: 10 }).attack.warrior).toBeCloseTo(1 - malus)
    const { ally } = fighter('orcs', { warrior: 10, archer: 10 }, 0, 0.5)
    expect(lostShare(ally)).toBeCloseTo(0.5)
    expect(temper('orcs', { warrior: 10, archer: 10 }, 0, 0.5).attack.archer).toBeCloseTo(1 - malus + bonus / 2)
  })

  it('change vraiment les coups et l’armure des troupes, à toutes les manches', () => {
    for (const { id } of RACES) {
      const troops = Object.fromEntries(FAMILIES.map((family) => [family, 10]))
      const fresh = fighter(id, troops)
      const later = fighter(id, troops, 30, 0.4)
      const [before, after] = [fresh, later].map(({ state, ally }) => allyStacks(state, ally).stacks[0])
      const [first, last] = [fresh, later].map(({ state, ally }) => temperOf(state, ally))
      expect(after.attack / before.attack).toBeCloseTo(last.attack.warrior / first.attack.warrior)
      expect(after.stats!.defense - before.stats!.defense).toBeCloseTo(last.defense - first.defense)
    }
  })
})
