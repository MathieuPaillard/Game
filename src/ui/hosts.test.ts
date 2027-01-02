import { expect, it } from 'vitest'
import { armyOf, newGame, type FieldArmy, type GameState, type Rally } from '../game/rules'
import type { ForeignArmy } from './api'
import { rallyHosts } from './hosts'

const leader = { account: 2, name: 'Arthur', tag: 'ABC' }
const RALLY: Rally = {
  id: 7,
  leader,
  target: { type: 'camp', camp: 'camp-1' },
  name: 'Tanière de loups',
  place: { x: 1000, y: 0 },
  meet: { x: 0, y: 0 },
  leavesAt: 5000,
  route: [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ],
  departAt: 0,
  arriveAt: 1000,
  next: null,
  started: false,
  leaveAt: null,
}

function withRally(...rallies: Rally[]): GameState {
  const game = newGame('orcs', 0)
  const army = { hero: null, troops: armyOf({ warrior: 100 }), status: 'marching', war: null, post: null, order: null, plan: [], keys: [] }
  return { ...game, armies: rallies.map((rally, i) => ({ ...army, id: i + 1, position: rally.meet, rally }) as unknown as FieldArmy) }
}

const foreign = (key: string, more: Partial<ForeignArmy>): ForeignArmy => ({
  key,
  account: 2,
  army: 1,
  name: 'Arthur',
  guild: null,
  race: 'elves',
  size: 'large',
  route: [{ x: 0, y: 0 }],
  departAt: 0,
  arriveAt: 0,
  then: 'idle',
  rally: { id: 7, leader },
  ...more,
})

it('au rassemblement, un groupe de soldats par armée arrivée, celles des autres comprises', () => {
  const late = { ...RALLY, arriveAt: 3000 }
  const armies = [foreign('a', {}), foreign('b', { race: 'dwarves' }), foreign('c', { rally: undefined })]
  const [host, ...rest] = rallyHosts(withRally(RALLY, late), armies, 2000)
  expect(rest).toEqual([])
  expect(host).toMatchObject({ groups: ['orcs', 'elves', 'dwarves'], mine: [1], others: ['a', 'b'], walking: false, troops: null })
  expect(rallyHosts(withRally(RALLY, late), [], 3000)[0].mine).toEqual([1, 2])
})

it('en chemin, une seule troupe pour toutes ses armées, comptée une fois', () => {
  const way = { route: [RALLY.meet, RALLY.place], departAt: 5000, arriveAt: 15_000 }
  const host = [
    { race: 'elves' as const, troops: 1500 },
    { race: 'orcs' as const, troops: 500 },
  ]
  const gone = { ...RALLY, ...way, started: true, host }
  const other = foreign('a', { ...way, then: 'gone', rally: { id: 7, leader, groups: ['elves', 'orcs', 'elves', 'elves'] } })
  const [seen, ...rest] = rallyHosts(withRally(gone, gone), [other], 10_000)
  expect(rest).toEqual([])
  expect(seen).toMatchObject({
    place: { x: 500, y: 0 },
    groups: ['elves', 'orcs', 'elves', 'elves'],
    troops: 2000,
    walking: true,
    mine: [1, 2],
    others: ['a'],
  })
  // Qui n'en est pas la voit aussi, sans le nombre ; arrivée, chaque armée se montre à sa place.
  expect(rallyHosts(withRally(), [other], 10_000)).toMatchObject([{ groups: ['elves', 'orcs', 'elves', 'elves'], troops: null, mine: [] }])
  expect(rallyHosts(withRally(gone), [other], 15_000)).toEqual([])
})
