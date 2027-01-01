import { describe, expect, it } from 'vitest'
import { newGame, type Battle, type BattleReport, type GameState } from '../game/rules'
import { bandFatesBetween } from './bandFates'
import { report, round } from './testReports'

const T0 = Date.UTC(2027, 0, 1)

/** Une partie où il ne reste que ces bandes, dont une (la n°1) peut être au combat. */
function game(ids: number[], changes: { fighting?: boolean; reports?: BattleReport[]; at?: number } = {}): GameState {
  const state = newGame('humans', T0)
  const bands = ids.map((id) => ({ ...state.bands[0], id }))
  const battles = changes.fighting ? [{ id: 9, round: 2, allies: [], foes: [{ ref: 'band:1', band: 1 }] } as unknown as Battle] : []
  return { ...state, bands, battles, reports: changes.reports ?? [], updatedAt: T0 + (changes.at ?? 0) }
}

describe('ce qui arrive aux bandes', () => {
  it('une bande apparaît, une autre quitte les environs', () => {
    expect(bandFatesBetween(game([1, 2]), game([2, 3], { at: 1000 }))).toEqual([
      { band: 3, fate: 'born' },
      { band: 1, fate: 'gone' },
    ])
  })

  it('vaincue, elle tombe ; en déroute, elle s’enfuit', () => {
    const before = game([1], { fighting: true })
    const fallen = game([], { at: 1000, reports: [report({ at: T0 + 1000, rounds: [round()] })] })
    expect(bandFatesBetween(before, fallen)).toEqual([{ band: 1, fate: 'fallen' }])
    const fled = game([], { at: 1000, reports: [report({ at: T0 + 1000, rounds: [round(), round({ fled: 1 })] })] })
    expect(bandFatesBetween(before, fled)).toEqual([{ band: 1, fate: 'fled' }])
  })

  it('elle fête la défaite ou la déroute de l’armée, pas une retraite en bon ordre', () => {
    const before = game([1], { fighting: true })
    const after = (changes: Parameters<typeof report>[0]) => game([1], { at: 1000, reports: [report({ at: T0 + 1000, ...changes })] })
    expect(bandFatesBetween(before, after({ outcome: 'defeat' }))).toEqual([{ band: 1, fate: 'won' }])
    expect(bandFatesBetween(before, after({ outcome: 'retreat', routed: true }))).toEqual([{ band: 1, fate: 'won' }])
    expect(bandFatesBetween(before, after({ outcome: 'retreat' }))).toEqual([])
  })

  it('au retour d’une absence, rien ne se rejoue', () => {
    expect(bandFatesBetween(game([1]), game([2], { at: 60_000 }))).toEqual([])
  })
})
