import { describe, expect, it } from 'vitest'
import { commonSpotsNear, GEOGRAPHY } from './geography.ts'
import {
  withNodeNews,
  aimedNodes,
  advance,
  armyOf,
  commonNode,
  commonNodeId,
  commonNodeOf,
  newGame,
  startMarch,
  withCommonNodes,
} from './rules.ts'
import type { GameState, NodeNews } from './state.ts'

const T0 = Date.UTC(2026, 0, 1)
const CITY = GEOGRAPHY.starts[300]
const [near, other] = commonSpotsNear(CITY, 600).map(({ spot }) => commonNode(commonNodeId(spot, 3))!)
const MORGANE = { account: 2, name: 'Morgane', tag: 'LYS' }

/** Une partie en ligne, sans monstres, dont dix guerriers partent récolter `near`. */
function gatherer(): GameState {
  const game = {
    ...newGame('humans', T0, 1, CITY),
    troops: armyOf({ warrior: 10 }),
    bands: [],
    nextBandAt: null,
    camps: [],
    nextCampAt: null,
  }
  return startMarch(withCommonNodes(game, [near, other]), { type: 'node', node: near.id }, armyOf({ warrior: 10 }), T0)
}

describe('les gisements communs, dans une partie', () => {
  it('leur numéro dit tout d’eux', () => {
    const { spot } = commonNodeOf(near.id)
    expect(commonNodeOf(near.id)).toEqual({ spot, times: 3 })
    expect(commonNode(commonNodeId(spot, 4))).toEqual({ ...near, id: near.id + 1 })
    expect(Number.isSafeInteger(commonNodeId(20_000, 1e6))).toBe(true)
  })

  it('une nouvelle du serveur s’applique à son heure, d’un coup ou seconde par seconde', () => {
    const start = gatherer()
    const arrives = (() => {
      let game = start
      while (game.armies[0].status !== 'gathering') game = advance(game, game.updatedAt + 1000)
      return game.updatedAt
    })()
    const at = arrives + 5001
    const news: NodeNews[] = [{ at, node: near.id, remaining: 50, takenBy: MORGANE }]
    const told = withNodeNews(start, news)
    const jump = advance(told, at + 20_000)
    let step = told
    while (step.updatedAt < at + 20_000) step = advance(step, Math.min(at + 20_000, step.updatedAt + 1000))
    expect({ ...step, resources: null }).toEqual({ ...jump, resources: null })
    expect(jump.armies[0]).toMatchObject({ status: 'idle', order: null, outrun: { at, by: MORGANE, resource: near.resource } })
    expect(jump.armies[0].load[near.resource]).toBeCloseTo(jump.harvested[near.id], 9)
    expect(jump).toMatchObject({ nodeNews: [], nextNodeAt: null })
  })

  it('l’armée qui arrive trop tard suit la suite de son plan', () => {
    const start = gatherer()
    const planned = { ...start, armies: [{ ...start.armies[0], plan: [{ type: 'node' as const, node: other.id }] }] }
    expect(aimedNodes(planned)).toEqual([near.id, other.id])
    let game = withNodeNews(planned, [{ at: T0 + 1, node: near.id, remaining: 50, takenBy: MORGANE }])
    for (let i = 0; i < 600 && !game.armies[0].outrun; i++) game = advance(game, game.updatedAt + 1000)
    expect(game.armies[0]).toMatchObject({ order: { type: 'node', node: other.id }, status: 'marching', outrun: { by: MORGANE } })
  })
})
