import { describe, expect, it } from 'vitest'
import { CONVOY_CASTLE_LEVEL, CONVOY_HOURS, CONVOY_LOSS, CONVOYS_MAX, RESOURCE_IDS } from './config.ts'
import { advance, checkConvoy, checkReceive, convoyLoad, convoyRoom, newGame, sendConvoy, withConvoy, type GameState } from './rules.ts'
import { restoreState } from './save.ts'

const T0 = Date.UTC(2026, 0, 1)
const HOUR = 3_600_000

/** Une cité tranquille, qui produit un peu de tout. */
function city(changes: Partial<GameState> = {}): GameState {
  const game = newGame('humans', T0)
  const quiet = { bands: [], nodes: [], camps: [], nextBandAt: null, nextNodeAt: null, nextCampAt: null, nextRaidAt: null }
  const levels = { ...game.levels, castle: CONVOY_CASTLE_LEVEL, farm: 5, sawmill: 5 }
  return { ...game, ...quiet, levels, resources: { food: 5000, wood: 5000, stone: 0, gold: 0, mana: 0 }, ...changes }
}
const convoy = (id: number, wood: number, sentAt = T0) => ({
  id,
  from: 'Arthur',
  resources: { wood },
  sentAt,
  arriveAt: sentAt + HOUR,
  arrived: false,
})

describe('les convois entre membres d’une guilde', () => {
  it('une part se perd en route, et rien ne se crée', () => {
    expect(convoyLoad({ wood: 1000, gold: 0 })).toEqual({ wood: Math.floor(1000 * (1 - CONVOY_LOSS)) })
    expect(convoyLoad({ wood: 1 })).toEqual({})
  })

  it('celui qui donne paie tout de suite ; un petit Château, des réserves vides ou un convoi vide sont refusés', () => {
    const game = city()
    expect(sendConvoy(game, { wood: 1000 }, T0).resources.wood).toBe(4000)
    expect(checkConvoy(game, { wood: 1000 })).toEqual({ ok: true })
    expect(checkConvoy(game, {}).ok).toBe(false)
    expect(checkConvoy(game, { gold: 1 }).ok).toBe(false)
    expect(checkConvoy(game, { gold: 50 }).ok).toBe(false)
    expect(checkConvoy(city({ levels: { ...game.levels, castle: CONVOY_CASTLE_LEVEL - 1 } }), { wood: 1000 }).ok).toBe(false)
  })

  it('il arrive à son heure, une seule fois, que l’on avance d’un coup ou pas à pas', () => {
    const without = city()
    const game = withConvoy(without, convoy(1, 900))
    expect(advance(game, T0 + HOUR - 1000).convoys[0].arrived).toBe(false)
    const jump = advance(game, T0 + 3 * HOUR)
    expect(jump.convoys[0].arrived).toBe(true)
    expect(jump.resources.wood - advance(without, T0 + 3 * HOUR).resources.wood).toBeCloseTo(900, 6)
    let steps = game
    for (let at = T0; at <= T0 + 3 * HOUR; at += HOUR / 4) steps = advance(steps, at)
    expect(steps.resources.wood).toBeCloseTo(jump.resources.wood, 6)
  })

  it('une cité reçoit au plus quelques heures de sa production par jour, puis de nouveau le lendemain', () => {
    const game = city()
    const room = convoyRoom(game, T0)
    expect(room).toBeGreaterThan(0)
    expect(checkReceive(game, { wood: room }, T0)).toEqual({ ok: true })
    expect(checkReceive(game, { wood: room + 1 }, T0).ok).toBe(false)
    const full = withConvoy(game, convoy(1, room))
    expect(convoyRoom(full, T0 + HOUR)).toBe(0)
    expect(checkReceive(full, { wood: 1 }, T0 + HOUR).ok).toBe(false)
    expect(convoyRoom(full, T0 + 25 * HOUR)).toBe(room)
    // Plus la cité produit, plus elle peut recevoir.
    expect(convoyRoom(city({ levels: { ...game.levels, farm: 10 } }), T0)).toBeGreaterThan(room)
    expect(CONVOY_HOURS).toBeGreaterThan(0)
  })

  it('pas plus de quelques convois par jour ; les vieux sont oubliés', () => {
    let game = city()
    for (let id = 1; id <= CONVOYS_MAX; id++) game = withConvoy(game, convoy(id, 1))
    expect(checkReceive(game, { wood: 1 }, T0).ok).toBe(false)
    const later = advance(game, T0 + 30 * HOUR)
    expect(withConvoy(later, convoy(99, 1, T0 + 30 * HOUR)).convoys.map((one) => one.id)).toEqual([99])
  })

  it('une partie d’avant les convois n’en a aucun, et un convoi abîmé est oublié', () => {
    const { convoys: _convoys, ...old } = city()
    expect(restoreState(old)?.convoys).toEqual([])
    const kept = convoy(1, 10)
    const broken = { ...convoy(2, 10), resources: { bois: 10 } }
    expect(restoreState({ ...city(), convoys: [kept, broken, { ...kept, arriveAt: 'demain' }] })?.convoys).toEqual([kept])
    expect(RESOURCE_IDS).toContain('wood')
  })
})
