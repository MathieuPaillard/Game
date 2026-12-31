import { describe, expect, it } from 'vitest'
import { PLAN_MAX_STEPS } from '../game/config'
import { MOUNTAINS } from '../game/geography'
import { armyOf, newGame, startMarch, type FieldArmy, type GameState, type Target } from '../game/rules'
import { armyName, groupOrders, groupPlans, toggled } from './group'

const T0 = Date.UTC(2026, 0, 1)

/** Trois armées qui attendent près de la cité, de la plus proche à la plus lointaine, sans bandes ni gisements autour. */
function threeArmies(changes: Partial<FieldArmy>[] = []): GameState {
  const base = newGame('humans', T0)
  const calm: GameState = { ...base, bands: [], nodes: [], camps: [], troops: armyOf({ warrior: 50 }) }
  const near = { type: 'point' as const, x: calm.city.x, y: calm.city.y + 60 }
  const one = startMarch(calm, near, armyOf({ warrior: 10 }), T0).armies[0]
  const armies = [1, 2, 3].map((id, i): FieldArmy => ({
    ...one,
    id,
    order: null,
    status: 'idle',
    position: { x: calm.city.x, y: calm.city.y + 60 + 40 * i },
    ...changes[i],
  }))
  return { ...calm, armies }
}
const withNode = (state: GameState): GameState => ({
  ...state,
  nodes: [{ ...newGame('humans', T0).nodes[0], id: 77, position: { x: state.city.x, y: state.city.y + 200 } }],
})
const NODE: Target = { type: 'node', node: 77 }
const CITY: Target = { type: 'city' }
const spot = (state: GameState): Target => ({ type: 'point', x: state.city.x + 20, y: state.city.y + 120 })
const FIGHTING: Partial<FieldArmy> = { status: 'fighting' }

describe('Un ordre pour plusieurs armées', () => {
  it('envoie chaque armée, côte à côte au même endroit', () => {
    const state = threeArmies()
    const { orders, refused } = groupOrders(state, [1, 2, 3], spot(state))
    expect(refused).toEqual([])
    expect(orders.map((order) => order.army)).toEqual([1, 2, 3])
    expect(orders[1].target).toEqual(spot(state))
    expect(new Set(orders.map((order) => JSON.stringify(order.target))).size).toBe(3)
  })

  it('range les armées d’ouest en est, sans croiser leurs chemins', () => {
    const { city } = threeArmies()
    const state = threeArmies([{ position: { x: city.x + 50, y: city.y + 60 } }, { position: { x: city.x - 50, y: city.y + 60 } }])
    const { orders } = groupOrders(state, [1, 2], spot(state))
    expect(orders.map((order) => order.army)).toEqual([2, 1])
    const xs = orders.map((order) => (order.target.type === 'point' ? order.target.x : 0))
    expect(xs[0]).toBeLessThan(xs[1])
  })

  it('laisse celles qui se battent ou tiennent garnison, et dit pourquoi', () => {
    const post = { post: { type: 'structure', id: 1, kind: 'tower' }, guild: { id: 1, name: 'Les Lys', tag: 'LYS' } }
    const state = threeArmies([FIGHTING, {}, { post: post as unknown as FieldArmy['post'] }])
    const { orders, refused } = groupOrders(state, [1, 2, 3], CITY)
    expect(orders).toEqual([{ army: 2, target: CITY }])
    expect(refused.map((one) => one.army)).toEqual([1, 3])
    expect(refused[0].reason).toContain('se bat')
    expect(refused[1].reason).toContain('LYS')
  })

  it('n’envoie sur un gisement que la plus proche qui le peut', () => {
    const state = withNode(threeArmies([{}, {}, FIGHTING]))
    const { orders, refused } = groupOrders(state, [1, 2, 3], NODE)
    expect(orders).toEqual([{ army: 2, target: NODE }])
    expect(refused.map((one) => one.army)).toEqual([3, 1])
  })

  it('garde le gisement à celle qui y récolte déjà', () => {
    const state = withNode(threeArmies([{ order: NODE, status: 'gathering' }]))
    expect(groupOrders(state, [1, 2], NODE).orders).toEqual([{ army: 1, target: NODE }])
  })

  it('n’envoie personne dans une montagne', () => {
    const massif = MOUNTAINS[0]
    const x = Math.round(massif.reduce((sum, p) => sum + p.x, 0) / massif.length)
    const y = Math.round(massif.reduce((sum, p) => sum + p.y, 0) / massif.length)
    const { orders, refused } = groupOrders(threeArmies(), [1], { type: 'point', x, y })
    expect(orders).toEqual([])
    expect(refused[0].reason).toContain('montagnes')
  })

  it('oublie une armée qui n’est plus dehors', () => {
    expect(groupOrders(threeArmies(), [1, 99], CITY).orders).toHaveLength(1)
  })
})

describe('Un plan de marche commun', () => {
  it('ajoute l’étape au plan de chacune, même en plein combat', () => {
    const state = threeArmies([{ ...FIGHTING, plan: [{ type: 'point', x: 1, y: 1 }] }])
    const { plans, refused } = groupPlans(state, [1, 2], CITY)
    expect(refused).toEqual([])
    expect(plans.map((plan) => plan.steps.length)).toEqual([2, 1])
  })

  it('laisse celle dont le plan est plein', () => {
    const plan = Array.from({ length: PLAN_MAX_STEPS }, (_, i): Target => ({ type: 'point', x: i, y: 1 }))
    const { plans, refused } = groupPlans(threeArmies([{ plan }]), [1, 2], CITY)
    expect(plans.map((one) => one.army)).toEqual([2])
    expect(refused.map((one) => one.army)).toEqual([1])
  })
})

it('toucher une armée l’ajoute au groupe, ou l’en retire', () => {
  expect(toggled([1], 2)).toEqual([1, 2])
  expect(toggled([1, 2], 1)).toEqual([2])
})

it('une armée porte le nom de son héros', () => {
  const [army] = threeArmies().armies
  expect(armyName(army)).toBe('Armée sans héros')
  expect(armyName({ ...army, hero: 'ysolde' })).toMatch(/^Armée d’Ysolde/)
})
