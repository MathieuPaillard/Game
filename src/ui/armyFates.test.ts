import { expect, it } from 'vitest'
import { newGame, type BattleReport, type FieldArmy, type GameState } from '../game/rules'
import { armyFatesBetween } from './armyFates'
import { report } from './testReports'

const T0 = Date.UTC(2027, 0, 1)

/** Une partie où ces armées sont dehors. */
function game(ids: number[], at = 0, reports: BattleReport[] = []): GameState {
  return { ...newGame('humans', T0), armies: ids.map((id) => ({ id }) as FieldArmy), reports, updatedAt: T0 + at }
}
const ended = (changes: Partial<BattleReport>) => [report({ at: T0 + 1000, ...changes })]

it('une armée sort, une autre rentre', () => {
  expect(armyFatesBetween(game([1]), game([2], 1000))).toEqual([
    { army: 1, fate: 'gone' },
    { army: 2, fate: 'born' },
  ])
})

it('elle gagne, tombe ou prend la fuite', () => {
  expect(armyFatesBetween(game([1]), game([1], 1000, ended({ outcome: 'victory' })))).toEqual([{ army: 1, fate: 'won' }])
  expect(armyFatesBetween(game([1]), game([], 1000, ended({ outcome: 'defeat' })))).toEqual([{ army: 1, fate: 'fallen' }])
  expect(armyFatesBetween(game([1]), game([1], 1000, ended({ outcome: 'retreat', routed: true })))).toEqual([{ army: 1, fate: 'fled' }])
  expect(armyFatesBetween(game([1]), game([1], 1000, ended({ outcome: 'retreat' })))).toEqual([])
})

it('au retour d’une absence, rien ne se rejoue', () => {
  expect(armyFatesBetween(game([1]), game([2], 60_000))).toEqual([])
})
