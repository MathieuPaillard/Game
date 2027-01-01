import { describe, expect, it } from 'vitest'
import { parseAction, performAction } from './actions.ts'
import { BUILDINGS, type BuildingId } from './config.ts'
import { CITY_PLOTS, CITY_SIEGE, CITY_SPOTS, CITY_WALL, footprint, insideWall, movable, restorePlots } from './layout.ts'
import { checkArrange, cityPlots, newGame, type GameState } from './rules.ts'
import { restoreState } from './save.ts'

const T0 = Date.UTC(2026, 0, 1)
const game = newGame('humans', T0)

/** Un terrain libre dans la disposition de départ, au nord du Château. */
const FREE = { x: 760, y: 425 }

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
    const { halfHeight } = footprint('farm', FREE)
    const alone: GameState = { ...game, plots: { farm: { x: 620, y: 700 }, forge: FREE } }
    const beside = { x: 620, y: 700 + 2 * halfHeight }
    expect(checkArrange(alone, 'sawmill', beside).ok).toBe(true)
    expect(checkArrange(alone, 'sawmill', { ...beside, y: beside.y - 1 }).ok).toBe(false)
  })

  it('refuse le mur et ce qui est dehors, la garnison et les héros', () => {
    const { cx, cy, rx, ry } = CITY_WALL
    const onWall = [
      { x: cx - rx, y: cy },
      { x: cx + rx, y: cy },
      { x: cx, y: cy - ry },
      { x: cx, y: cy + ry },
    ]
    for (const at of [...onWall, { x: 100, y: 200 }, CITY_SIEGE, CITY_SPOTS.garrison, CITY_SPOTS.heroes]) {
      expect(checkArrange(game, 'hospital', at).ok, JSON.stringify(at)).toBe(false)
    }
  })

  it('aucun terrain à cheval sur le mur : ou il tient tout entier dedans, ou on ne bâtit pas', () => {
    const { cx, cy, rx, ry, power } = CITY_WALL
    for (let x = 0; x <= 1700; x += 20) {
      for (let y = 0; y <= 1330; y += 20) {
        if (!checkArrange(game, 'hospital', { x, y }).ok) continue
        const { halfWidth, halfHeight } = footprint('hospital', { x, y })
        const far = ((Math.abs(x - cx) + halfWidth) / rx) ** power + ((Math.abs(y - cy) + halfHeight) / ry) ** power
        expect(far, `${x}, ${y}`).toBeLessThan(1)
      }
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
  it('un bâtiment posé hors de l’enceinte, ou à cheval dessus, retrouve sa place de départ', () => {
    const outside = { hospital: { x: 200, y: 900 }, farm: FREE, quarry: { x: 760, y: 200 } }
    expect(restorePlots(outside)).toEqual({ farm: FREE })
  })

  it('après une vieille partie, tous les bâtiments tiennent dans l’enceinte, sans se chevaucher', () => {
    // La Scierie occupe la place de départ de la Ferme, qu'on avait posée dehors : chacune reprend la sienne.
    const plots = restorePlots({ farm: { x: 100, y: 1200 }, sawmill: CITY_PLOTS.farm, hospital: FREE })
    expect(plots).toEqual({ hospital: FREE })
    const state = { ...game, plots }
    for (const { id } of BUILDINGS.filter((building) => movable(building.id))) {
      expect(insideWall(footprint(id, cityPlots(state)[id])), id).toBe(true)
      expect(checkArrange(state, id, cityPlots(state)[id]), id).toEqual({ ok: true })
    }
  })

  it('une partie d’avant garde la disposition de départ ; une partie aménagée retrouve la sienne', () => {
    const { plots: _plots, ...old } = game
    expect(cityPlots(restoreState(old)!)).toEqual(CITY_PLOTS)
    const moved = arrange(game, 'farm', FREE).state
    expect(restoreState(JSON.parse(JSON.stringify(moved)))?.plots).toEqual({ farm: FREE })
  })

  it('la Forge, venue plus tard, ne dérange pas une cité déjà aménagée : elle prend la place libre la plus proche', () => {
    // Avant la Forge, l'Hôpital pouvait se dresser là où elle se trouve aujourd'hui.
    const old = { hospital: { x: 595, y: 760 } }
    const plots = restorePlots(old)
    expect(plots).toEqual({ ...old, forge: expect.anything() })
    const state = { ...game, plots }
    for (const { id } of BUILDINGS.filter((building) => movable(building.id))) {
      expect(checkArrange(state, id, cityPlots(state)[id]), id).toEqual({ ok: true })
    }
    // Une fois sa place trouvée, elle la garde.
    expect(restorePlots(plots)).toEqual(plots)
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
