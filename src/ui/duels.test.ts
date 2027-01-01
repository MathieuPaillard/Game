import { describe, expect, it } from 'vitest'
import { armyOf, newGame, type Duel, type FieldArmy, type GameState } from '../game/rules'
import { BATTLE_ROUND_SECONDS } from '../game/config'
import { duelFoes, duelFx, duelMarks, duelPlaces, duelView, huntersOf, onCity } from './duels'
import { battleSound } from './sounds'
import { MORGANE, round } from './testReports'

const T0 = Date.UTC(2026, 0, 1)
const ROUND = BATTLE_ROUND_SECONDS * 1000

/** Dix guerriers contre huit archers de Morgane : deux manches, et la victoire. */
const duel: Duel = {
  id: 9,
  foe: MORGANE,
  foeArmy: 4,
  attacking: true,
  started: true,
  startAt: T0,
  endAt: T0 + 2 * ROUND,
  place: { x: 954, y: 1000 },
  foePlace: { x: 1000, y: 1000 },
  result: {
    outcome: 'victory',
    survivors: armyOf({ warrior: 7 }),
    mana: {},
    heroFought: false,
    heroFell: false,
    dragonFell: false,
    starving: false,
    rounds: [round({ dealt: 50, taken: 20, lost: { warrior: 2 }, crits: 1 }), round({ dealt: 60, taken: 10, lost: { warrior: 1 } })],
  },
  foes: { troops: armyOf({ archer: 8 }), lost: armyOf({ archer: 8 }), hero: null, dragon: false },
  loot: {},
  ours: [{ warrior: 8 }, { warrior: 7 }],
  theirs: [{ archer: 4 }, {}],
  cut: false,
  then: null,
}
const army = { id: 1, troops: armyOf({ warrior: 10 }), hero: null, duel } as unknown as FieldArmy
const game = (now: number): GameState => ({ ...newGame('humans', T0), armies: [army], updatedAt: now })

describe('une rencontre à l’écran', () => {
  it('ne montre que les manches déjà jouées', () => {
    expect(duelView(army, T0)).toMatchObject({ round: 0, last: null, ours: { ratio: 1, fallen: {} }, theirs: { ratio: 1 } })
    const first = duelView(army, T0 + ROUND)!
    expect(first).toMatchObject({ round: 1, ours: { fallen: { warrior: 2 } }, theirs: { fallen: { archer: 4 }, ratio: 0.5 } })
    expect(first.ours.left.warrior).toBe(8)
    expect(duelView({ ...army, duel: { ...duel, started: false } }, T0)).toBeNull()
  })

  it('chaque camp montre les coups qu’il reçoit', () => {
    const view = duelView(army, T0 + ROUND)!
    expect(duelFx(army, view, 'ours')).toMatchObject({ taken: 20, crits: 0 })
    expect(duelFx(army, view, 'theirs')).toMatchObject({ taken: 50, crits: 1, ratio: 0.5 })
  })

  it('les deux joueurs voient les armées aux mêmes places, l’attaquée là où elle était', () => {
    const mine = duelPlaces(duel)
    const hers = duelPlaces({ ...duel, attacking: false, place: duel.foePlace, foePlace: duel.place })
    expect(hers).toEqual({ ours: mine.theirs, theirs: mine.ours })
    expect(mine.theirs).toEqual(duel.foePlace)
    expect(mine.ours.x).toBeLessThan(duel.place.x)
    expect(duelFoes(game(T0), T0)).toMatchObject([{ key: '2-4', size: 8, foeOnLeft: true }])
    expect(duelMarks(game(T0), T0 + ROUND)).toMatchObject([{ round: 1 }])
  })

  it('une manche jouée s’entend, une fois, sur la grande carte seulement', () => {
    const before = game(T0 + ROUND - 500)
    const after = game(T0 + ROUND + 500)
    expect(battleSound(before, after, true)).toBe('epees')
    expect(battleSound(after, game(T0 + ROUND + 900), true)).toBeNull()
    expect(battleSound(before, after, false)).toBeNull()
  })

  it('une poursuite vise une armée, pas la cité', () => {
    const attack = { id: 1, attacker: MORGANE, route: [], departAt: T0, arriveAt: T0 + 1, result: null }
    const hunt = { ...attack, id: 2, army: 1 }
    expect([attack, hunt].map(onCity)).toEqual([true, false])
    expect(huntersOf({ ...game(T0), incoming: [attack, hunt] }, 1)).toEqual([hunt])
  })
})
