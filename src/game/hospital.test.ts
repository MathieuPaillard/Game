import { describe, expect, it } from 'vitest'
import { HEAL_RESERVES, HEAL_COST_SHARE, RESOURCE_IDS, UNIT_IDS, type Army, type UnitId } from './config.ts'
import { parseAction, performAction } from './actions.ts'
import {
  advance,
  armyOf,
  armySize,
  bedsTaken,
  bedTime,
  careEndsAt,
  carePause,
  careReserve,
  emptyResources,
  finishNow,
  freeBeds,
  helpCare,
  helpWork,
  hospitalBeds,
  inCare,
  netPerHour,
  newGame,
  setAutoHealing,
  startHealing,
  workInProgress,
  type GameState,
} from './rules.ts'

const T0 = Date.UTC(2027, 0, 2)
const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const HEALING = { kind: 'healing' } as const

/** Une cité au calme (rien n'apparaît sur la carte), avec un hôpital et ces blessés ; `reserves` de chaque ressource. */
function ward(hospital: number, wounded: Partial<Army>, { on = true, reserve = 0, reserves = 1e9 } = {}): GameState {
  const game = newGame('humans', T0)
  const resources = emptyResources()
  for (const id of RESOURCE_IDS) resources[id] = reserves
  return {
    ...game,
    resources,
    levels: { ...game.levels, hospital },
    bands: [],
    nodes: [],
    camps: [],
    encampments: {},
    nextBandAt: null,
    nextNodeAt: null,
    nextCampAt: null,
    nextRaidAt: null,
    assaultAt: T0 + 1000 * DAY,
    wounded: armyOf(wounded),
    autoHealing: { on, reserve },
  }
}

/** Avance par pas de `step`, jusqu'à `end`. */
function walk(game: GameState, end: number, step: number): GameState {
  let current = game
  for (let t = game.updatedAt + step; t < end; t += step) current = advance(current, t)
  return advance(current, end)
}

function expectSameGame(a: GameState, b: GameState) {
  expect({ ...a, resources: null }).toEqual({ ...b, resources: null })
  for (const id of RESOURCE_IDS) {
    expect(Math.abs(a.resources[id] - b.resources[id])).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(b.resources[id])))
  }
}

/** Quand plus personne n'attend ni n'occupe un lit. */
function allHealedAt(game: GameState): number {
  let current = game
  for (let i = 0; i < 100_000; i++) {
    if (armySize(current.wounded) === 0 && !current.healing) return current.updatedAt - T0
    current = advance(current, current.updatedAt + SECOND)
  }
  throw new Error('La guérison ne finit pas')
}

describe('les lits', () => {
  it('deux fois plus de lits guérissent deux fois plus vite', () => {
    const small = ward(1, {})
    const big = ward(10, {})
    // Assez de blessés pour remplir huit fois les lits du petit hôpital, et les lits du grand au même nombre de fois près.
    const [few, many] = [hospitalBeds(small), hospitalBeds(big)]
    const crowd = { warrior: 24 * few }
    const waves = (beds: number) => Math.ceil(crowd.warrior / beds) * bedTime(small, 'warrior')
    expect(allHealedAt({ ...small, wounded: armyOf(crowd) })).toBe(waves(few))
    expect(allHealedAt({ ...big, wounded: armyOf(crowd) })).toBe(waves(many))
    const doubled = { ...small, techs: { ...small.techs, medicine: 10 }, wounded: armyOf(crowd) }
    expect(hospitalBeds(doubled)).toBe(2 * few)
    expect(allHealedAt(doubled)).toBe(waves(few) / 2)
  })

  it('le temps d’un lit ne dépend que de la troupe et de son rang', () => {
    const game = ward(1, { warrior: 50, warrior2: 1 })
    const other = { ...game, levels: { ...game.levels, hospital: 20, barracks: 20 } }
    for (const id of UNIT_IDS) expect(bedTime(other, id)).toBe(bedTime(game, id))
    expect(bedTime(game, 'warrior2')).toBeGreaterThan(bedTime(game, 'warrior'))
    expect(bedTime(game, 'mage')).toBeGreaterThan(bedTime(game, 'warrior'))
  })

  it('un lit libéré prend aussitôt le blessé suivant, les plus vite guéris d’abord, et le coût se paie à l’entrée', () => {
    const beds = hospitalBeds(ward(1, {}))
    const game = ward(1, { mage: 5, warrior: beds + 10 })
    const start = setAutoHealing(game, true, 0, T0)
    expect(start.healing?.groups).toEqual([{ unit: 'warrior', count: beds, startedAt: T0, endsAt: T0 + bedTime(game, 'warrior') }])
    expect(game.resources.food - start.resources.food).toBe(Math.ceil(beds * 30 * HEAL_COST_SHARE))
    const end = T0 + bedTime(game, 'warrior')
    const next = advance(start, end)
    expect(next.troops.warrior - game.troops.warrior).toBe(beds)
    expect(next.wounded).toEqual(armyOf({}))
    expect(next.healing).toMatchObject({ startedAt: T0, healed: beds })
    expect(next.healing?.groups.map(({ unit, count, startedAt }) => [unit, count, startedAt])).toEqual([
      ['warrior', 10, end],
      ['mage', 5, end],
    ])
    const done = advance(next, careEndsAt(start)!)
    expect(done.healing).toBeNull()
    expect(done.stats.healed).toBe(beds + 15)
  })

  it('des blessés qui arrivent, ou des lits de plus, réveillent les soins automatiques', () => {
    const idle = advance(ward(1, {}), T0 + 500)
    const hurt = advance({ ...idle, wounded: armyOf({ warrior: 60 }) }, T0 + 2000)
    expect(hurt.healing?.startedAt).toBe(T0 + 1000)
    const bigger = advance({ ...hurt, levels: { ...hurt.levels, hospital: 2 } }, T0 + 2000 + SECOND)
    expect(bigger.wounded).toEqual(armyOf({}))
    expect(bedsTaken(bigger)).toBe(60)
  })

  it('ceux d’une même troupe entrés presque ensemble ne font qu’un groupe : l’état reste petit', () => {
    let game = ward(50, { warrior5: 5000 }, { on: false })
    for (let i = 0; i < 2000; i++) game = startHealing(game, armyOf({ warrior5: 1 }), T0 + i * SECOND)
    expect(game.healing!.groups.length).toBeLessThanOrEqual(11)
    expect(bedsTaken(game) + armySize(game.wounded) + game.stats.healed).toBe(5000)
  })
})

describe('les soins automatiques', () => {
  /** Des blessés de toutes sortes, et une cité qui produit tout juste de quoi en soigner quelques-uns. */
  const poor = (reserves = 0) => {
    const game = ward(3, { warrior: 400, archer: 300, mage: 200, rider2: 80, priest: 30 }, { reserves, reserve: 0.25 })
    return { ...game, levels: { ...game.levels, farm: 8, sawmill: 8, quarry: 8, goldMine: 8, manaWell: 8 } }
  }

  it('éteints, personne n’entre tout seul ; allumés, le joueur ne choisit plus', () => {
    const off = ward(1, { warrior: 80 }, { on: false })
    expect(advance(off, T0 + HOUR)).toMatchObject({ healing: null, wounded: { warrior: 80 } })
    const on = setAutoHealing(off, true, 0, T0)
    expect(bedsTaken(on)).toBe(hospitalBeds(on))
    expect(() => startHealing(on, armyOf({ warrior: 1 }), T0)).toThrow('Les soins automatiques s’occupent déjà des blessés')
    // Coupés, ceux des lits finissent leurs soins, et les autres attendent.
    const cut = advance(setAutoHealing(on, false, 0, T0 + SECOND), T0 + HOUR)
    expect(cut).toMatchObject({ healing: null, wounded: { warrior: 80 - hospitalBeds(on) } })
  })

  it('une longue absence donne le même résultat en un pas ou en beaucoup, avec ou sans ressources', () => {
    const lasts: [GameState, number, number][] = [
      [ward(1, { warrior: 700, archer: 333, mage: 41, rider: 77, priest: 9 }), 40 * MINUTE, 700],
      [poor(), 5 * HOUR, 7_300],
      [poor(3000), 5 * HOUR, 41_000],
      [poor(), 2 * DAY, 1_234_567],
    ]
    for (const [game, span, step] of lasts) {
      const jump = advance(game, T0 + span)
      expect(jump.stats.healed).toBeGreaterThan(0)
      expectSameGame(walk(game, T0 + span, step), jump)
    }
  })

  it('faute de ressources, ils s’arrêtent, disent pourquoi, et reprennent quand elles reviennent', () => {
    const game = poor()
    const broke: GameState = { ...game, autoHealing: { on: true, reserve: 0 } }
    const pause = carePause(broke)!
    expect(pause.reason).toMatch(/^Il manque \d+ /)
    expect(pause.resumesAt! % MINUTE).toBe(0)
    expect(advance(broke, pause.resumesAt! - 1).healing).toBeNull()
    const back = advance(broke, pause.resumesAt!)
    expect(back.healing?.startedAt).toBe(pause.resumesAt)
    expect(netPerHour(broke).food).toBeGreaterThan(0)
    // Des ressources arrivent : tous ceux qu'elles paient entrent à la seconde suivante.
    const rich = { ...advance(broke, T0 + 1500), resources: ward(1, {}).resources }
    expect(carePause(rich)).toBeNull()
    expect(bedsTaken(advance(rich, T0 + 2000))).toBe(hospitalBeds(rich))
    // Rien à attendre quand la ressource qui manque ne vient pas.
    const barren = ward(1, { warrior: 5 }, { reserves: 0 })
    const dry = { ...barren, levels: { ...barren.levels, farm: 0, sawmill: 0 }, resources: { ...barren.resources, food: 0, wood: 0 } }
    expect(netPerHour(dry).food).toBeLessThanOrEqual(0)
    expect(carePause(dry)?.resumesAt).toBeNull()
    expect(advance(dry, T0 + DAY).healing).toBeNull()
  })

  it('ceux qu’on ne peut pas payer laissent leur tour', () => {
    const game = ward(1, { warrior: 5, mage: 5 })
    const noWood = { ...game, levels: { ...game.levels, sawmill: 0 }, resources: { ...game.resources, wood: 0 } }
    const start = setAutoHealing(noWood, true, 0, T0)
    expect(start.healing?.groups.map((group) => group.unit)).toEqual(['mage'])
  })

  it('la réserve n’est jamais entamée', () => {
    for (const reserve of HEAL_RESERVES) {
      const game = ward(5, { warrior: 5000 }, { reserve })
      const kept = careReserve(game)
      const start = { ...game, levels: { ...game.levels, farm: 0, sawmill: 0 }, troops: armyOf({}) }
      const resources = { ...start.resources, food: kept + 1000, wood: kept + 30.5 }
      const care = setAutoHealing({ ...start, resources }, true, reserve, T0)
      // 3 de bois par Guerrier. (Une fois guéris, ils mangent, sur la réserve aussi.)
      expect(bedsTaken(care)).toBe(10)
      expect(care.resources.wood).toBeCloseTo(kept + 0.5)
      const later = advance(care, T0 + HOUR)
      expect(later.stats.healed).toBe(10)
      expect(later.resources.wood).toBeCloseTo(kept + 0.5)
    }
    expect(careReserve(ward(1, {}), 1)).toBeGreaterThan(careReserve(ward(1, {}), 0.5))
  })

  it('des milliers de blessés de toutes sortes : l’état et le calcul restent petits, et personne ne se perd', () => {
    const every = Object.fromEntries(UNIT_IDS.map((id) => [id, 300])) as Record<UnitId, number>
    const game = ward(50, every)
    const troops = armySize(game.troops)
    let current = setAutoHealing(game, true, 0, T0)
    for (let i = 1; current.healing && i < 2000; i++) {
      expect(current.healing.groups.length).toBeLessThanOrEqual(UNIT_IDS.length)
      expect(bedsTaken(current)).toBeLessThanOrEqual(hospitalBeds(current))
      expect(armySize(current.wounded) + bedsTaken(current) + armySize(current.troops)).toBe(troops + 300 * UNIT_IDS.length)
      current = advance(current, T0 + i * 5 * MINUTE)
    }
    expect(armySize(current.troops)).toBe(troops + 300 * UNIT_IDS.length)
  })

  it('la fin annoncée est la vraie, quand les ressources suffisent', () => {
    for (const wounded of [{ warrior: 20 }, { warrior: 175, mage: 60, archer3: 30 }, { warrior2: 51 }]) {
      const game = setAutoHealing(ward(1, wounded), true, 0, T0)
      expect(careEndsAt(game)! - T0).toBe(allHealedAt(game))
      expect(inCare(game)).toBe(armySize(armyOf(wounded)))
    }
    // Très longue, elle s'estime, à un tour de lits près.
    const long = setAutoHealing(ward(1, { warrior: 30_000 }), true, 0, T0)
    expect(Math.abs(careEndsAt(long)! - T0 - 600 * bedTime(long, 'warrior'))).toBeLessThanOrEqual(bedTime(long, 'warrior'))
  })
})

describe('l’aide et « Tout terminer »', () => {
  it('une aide avance toute la guérison, même celle d’un joueur absent', () => {
    const beds = hospitalBeds(ward(1, {}))
    const start = setAutoHealing(ward(1, { warrior: 30 * beds }), true, 0, T0)
    const work = workInProgress(start, HEALING, T0)!
    expect(work).toEqual({ startedAt: T0, endsAt: T0 + 30 * bedTime(start, 'warrior') })
    const at = T0 + 100_500
    const cut = 2 * MINUTE
    const absent = helpWork(start, HEALING, at, cut)
    expect(workInProgress(absent, HEALING, at)!.endsAt).toBe(work.endsAt - cut)
    expect(advance(absent, work.endsAt - cut - 1).healing).not.toBeNull()
    const healed = advance(absent, work.endsAt - cut)
    expect(healed).toMatchObject({ healing: null, healingHelps: [], stats: { healed: 30 * beds } })
    const end = work.endsAt + HOUR
    expectSameGame(advance(helpWork(advance(start, at), HEALING, at, cut), end), advance(absent, end))
    expectSameGame(walk(absent, end, 3_700), advance(absent, end))
  })

  it('des soins choisis finissent à l’heure de l’aide au plus tôt, et l’aide d’une guérison finie ne change rien', () => {
    const start = startHealing(ward(1, { warrior: 60 }, { on: false }), armyOf({ warrior: 10 }), T0)
    const helped = helpWork(start, HEALING, T0 + 5000, MINUTE)
    expect(advance(helped, T0 + 4999).healing).not.toBeNull()
    expect(advance(helped, T0 + 5000)).toMatchObject({ healing: null, wounded: { warrior: 50 }, stats: { healed: 10 } })
    const late = advance(helpCare(start, T0, T0 + HOUR, MINUTE), T0 + 2 * HOUR)
    expect(late).toMatchObject({ healing: null, healingHelps: [], wounded: { warrior: 50 } })
    const gone = advance(start, T0 + HOUR)
    expect(workInProgress(gone, HEALING, T0 + HOUR)).toBeNull()
    expect(helpWork(gone, HEALING, T0 + HOUR, MINUTE)).toBe(gone)
  })

  it('« Tout terminer » guérit ceux des lits et, avec les soins automatiques, tous ceux qu’on peut payer', () => {
    const manual = startHealing(ward(1, { warrior: 60 }, { on: false }), armyOf({ warrior: 10 }), T0)
    expect(finishNow({ ...manual, trial: true }, T0 + SECOND)).toMatchObject({ healing: null, wounded: { warrior: 50 } })
    const auto = setAutoHealing(ward(1, { warrior: 600 }), true, 0, T0)
    const done = finishNow({ ...auto, trial: true }, T0 + SECOND)
    expect(done).toMatchObject({ healing: null, updatedAt: T0 + SECOND, stats: { healed: 600 } })
    expect(freeBeds(done)).toBe(hospitalBeds(done))
  })
})

it('l’ordre venu de l’extérieur : un oui ou un non, et une réserve qui existe ; il faut l’Hôpital', () => {
  const order = { type: 'autoHeal', on: true, reserve: 0.5 } as const
  expect(parseAction(order)).toEqual(order)
  for (const bad of [{ on: 1 }, { on: undefined }, { reserve: 0.3 }, { reserve: '0.5' }, { reserve: -1 }, { reserve: null }])
    expect(parseAction({ ...order, ...bad })).toBeNull()
  expect(performAction(ward(0, {}, { on: false }), order, T0)).toMatchObject({ ok: false, reason: 'Construis d’abord l’Hôpital' })
  const done = performAction(ward(1, { warrior: 3 }, { on: false }), order, T0)
  expect(done).toMatchObject({ ok: true, state: { autoHealing: { on: true, reserve: 0.5 }, wounded: { warrior: 0 } } })
})

describe('les soins automatiques d’une cité abîmée', () => {
  /** La Ferme, la Scierie et l’Entrepôt abîmés, à court de tout : les soins attendent la production, qui remonte peu à peu. */
  const poor = (): GameState => {
    const game = ward(3, { warrior: 200, archer: 120 }, { reserves: 0, reserve: 0.25 })
    const worn = { value: 30, at: T0, repair: null, day: { floor: 0, until: T0 } }
    const repaired = { ...worn, repair: { target: 100, startedAt: T0, endsAt: T0 + 2 * HOUR + 7 * MINUTE } }
    return {
      ...game,
      levels: { ...game.levels, farm: 6, sawmill: 6, quarry: 5, goldMine: 4, manaWell: 4, warehouse: 3 },
      conditions: { farm: repaired, sawmill: worn, warehouse: worn },
    }
  }

  it('donnent le même résultat d’un coup ou par petits pas, pendant que la production se rétablit', () => {
    const end = T0 + 9 * HOUR + 13 * SECOND
    const whole = advance(poor(), end)
    expect(armySize(whole.wounded)).toBeLessThan(320)
    for (const step of [7 * MINUTE + 11 * SECOND, 41 * MINUTE]) expectSameGame(walk(poor(), end, step), whole)
  })

  it('une longue absence reste rapide à calculer', () => {
    const broke = { ...poor(), troops: armyOf({ warrior: 5000 }) }
    const begun = performance.now()
    advance(broke, T0 + 20 * DAY)
    expect(performance.now() - begun).toBeLessThan(5000)
  })
})
