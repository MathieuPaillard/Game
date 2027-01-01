import { describe, expect, it } from 'vitest'
import { parseAction, performAction } from './actions.ts'
import { BUILDINGS, type BuildingId } from './config.ts'
import { CITY_PLOTS, CITY_SIEGE, CITY_SPOTS, footprint, movable, restorePlots } from './layout.ts'
import { checkArrange, cityPlots, newGame, type GameState } from './rules.ts'
import { restoreState } from './save.ts'

const T0 = Date.UTC(2026, 0, 1)
const game = newGame('humans', T0)

/** Un terrain libre dans la disposition de départ, à l'ouest de la Ferme et au sud de la Garnison. */
const FREE = { x: 560, y: 720 }

function arrange(state: GameState, building: BuildingId, at: { x: number; y: number }) {
  return performAction(state, { type: 'arrange', building, ...at }, T0 + 1000)
}

describe('le plan de la cité', () => {
  it('dans la disposition de départ, chaque bâtiment a la place qu’il lui faut', () => {
    for (const { id } of BUILDINGS.filter((building) => movable(building.id))) {
      expect(checkArrange(game, id, CITY_PLOTS[id]), id).toEqual({ ok: true })
    }
  })

  it('déplace un bâtiment, construit ou non, sans toucher aux autres', () => {
    for (const id of ['farm', 'hospital'] as const) {
      const moved = arrange(game, id, FREE)
      expect(moved.ok, id).toBe(true)
      expect(cityPlots(moved.state)).toEqual({ ...CITY_PLOTS, [id]: FREE })
    }
  })

  it('refuse un terrain déjà pris, et l’accepte une fois qu’il est libéré', () => {
    expect(arrange(game, 'hospital', CITY_PLOTS.farm)).toMatchObject({ ok: false, reason: expect.stringContaining('Ferme') })
    const freed = arrange(game, 'farm', FREE).state
    expect(arrange(freed, 'hospital', CITY_PLOTS.farm).ok).toBe(true)
  })

  it('deux bâtiments peuvent se toucher, jamais se chevaucher', () => {
    const { halfWidth } = footprint('farm', FREE)
    const alone: GameState = { ...game, plots: { farm: { x: 200, y: 900 } } }
    const beside = { x: 200 + 2 * halfWidth, y: 900 }
    expect(checkArrange(alone, 'sawmill', beside).ok).toBe(true)
    expect(checkArrange(alone, 'sawmill', { ...beside, x: beside.x - 1 }).ok).toBe(false)
  })

  it('refuse la rivière, les montagnes, la porte, la garnison, les héros et le bord de la carte', () => {
    const river = { x: 420, y: 800 }
    for (const at of [river, { x: 1300, y: 200 }, CITY_SIEGE, CITY_SPOTS.garrison, CITY_SPOTS.heroes, { x: 10, y: 400 }]) {
      expect(checkArrange(game, 'hospital', at).ok, JSON.stringify(at)).toBe(false)
    }
  })

  it('les Remparts ne se déplacent pas', () => {
    expect(arrange(game, 'walls', FREE).ok).toBe(false)
  })

  it('remet tout en place', () => {
    const moved = arrange(game, 'farm', FREE).state
    expect(performAction(moved, { type: 'resetPlots' }, T0 + 2000).state.plots).toEqual({})
  })

  it('le serveur écarte un ordre mal formé', () => {
    for (const bad of [
      { building: 'tavern', ...FREE },
      { building: 'farm', x: '5', y: 5 },
      { building: 'farm', x: NaN, y: 5 },
      { building: 'farm' },
    ]) {
      expect(parseAction({ type: 'arrange', ...bad })).toBeNull()
    }
  })
})

describe('les places enregistrées', () => {
  it('une partie d’avant garde la disposition de départ ; une partie aménagée retrouve la sienne', () => {
    const { plots: _plots, ...old } = game
    expect(cityPlots(restoreState(old)!)).toEqual(CITY_PLOTS)
    const moved = arrange(game, 'farm', FREE).state
    expect(restoreState(JSON.parse(JSON.stringify(moved)))?.plots).toEqual({ farm: FREE })
  })

  it('une place abîmée est oubliée, sans perdre la partie', () => {
    expect(
      restorePlots({ farm: FREE, tavern: FREE, walls: FREE, castle: null, quarry: { x: '9', y: 1 }, academy: { x: -5, y: 1e9 } }),
    ).toEqual({
      farm: FREE,
    })
    expect(restorePlots('abîmé')).toEqual({})
  })
})
