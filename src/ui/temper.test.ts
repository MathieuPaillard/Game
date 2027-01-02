import { describe, expect, it } from 'vitest'
import { RACES, type Army, type RaceId } from '../game/config'
import { cityFighter } from '../game/melee'
import { armyOf, newGame, type BattleRound } from '../game/rules'
import { mixText, temperNow, temperRule } from './temper'

const T0 = Date.UTC(2026, 0, 1)
/** Les espaces insécables des textes, en espaces ordinaires. */
const plain = (text: string | null) => text?.replace(/\u00a0/g, ' ')

/** Ce que dit la fiche d'un combattant de ce peuple, après `rounds` manches, avec la part de vie qui lui reste. */
function told(race: RaceId, troops: Partial<Army>, rounds = 0, left = 1) {
  const state = { ...newGame(race, T0), troops: armyOf(troops) }
  const ally = cityFighter(state, T0)
  const health = Object.fromEntries(Object.entries(ally.health).map(([id, hp]) => [id, hp * left])) as Army
  return plain(temperNow(state, { ...ally, health, rounds: Array.from({ length: rounds }, () => ({}) as BattleRound) }))
}

describe('le tempérament en mots', () => {
  it('chaque peuple a sa règle, avec ses chiffres', () => {
    const rules = RACES.map(({ id }) => plain(temperRule(id)))
    expect(new Set(rules).size).toBe(RACES.length)
    for (const rule of rules) expect(rule).toMatch(/\d/)
  })

  it('avant de partir, des Humains savent ce que vaut leur mélange ; les autres n’en ont pas', () => {
    expect(plain(mixText('humans', armyOf({ warrior: 10 })))).toBe('1 famille : −4 % d’attaque')
    expect(plain(mixText('humans', armyOf({ warrior: 10, archer: 10 })))).toBe('2 familles : aucun effet')
    expect(mixText('humans', armyOf())).toBeNull()
    expect(mixText('orcs', armyOf({ warrior: 10 }))).toBeNull()
  })

  it('pendant la bataille : ce que donne la manche qui vient', () => {
    expect(told('humans', { warrior: 10, archer: 10, rider: 10 })).toBe('3 familles : +4 % d’attaque')
    expect(told('elves', { archer: 10 }, 3)).toBe('tes archers et tes mages +25 % d’attaque, encore 1 manche')
    expect(told('elves', { archer: 10 }, 4)).toBe('tes archers et tes mages −10 % d’attaque')
    expect(told('dwarves', { warrior: 10 }, 2)).toBe('+6 d’armure, −10 % d’attaque')
    expect(told('orcs', { warrior: 10 }, 5, 0.5)).toBe('+7 % d’attaque, 50 % de la vie perdue')
  })
})
