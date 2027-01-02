import { describe, expect, it } from 'vitest'
import { parseAction, performAction } from './actions.ts'
import { MANA_REFILL_SECONDS, MANA_MAX, REST_ROUND_SECONDS, REST_STYLES, type Army, type RaceId } from './config.ts'
import {
  advance,
  armyCapacity,
  armyOf,
  armySize,
  bandagesFor,
  carryCapacity,
  checkRest,
  checkSupplies,
  getUnit,
  newGame,
  orderArmy,
  relocateCity,
  restArmy,
  restForecast,
  setPlan,
  startMarch,
  suppliesCost,
  suppliesFor,
  type GameState,
} from './rules.ts'
import { manaAt } from './mana.ts'
import { allyStacks, armyFighter } from './melee.ts'
import { restoreState } from './save.ts'

const SECOND = 1000
const T0 = Date.UTC(2026, 0, 1)
const RICH = { food: 1e7, wood: 1e7, stone: 1e7, gold: 1e7, mana: 1e7 }

/** Une cité riche, sans monstres autour, et une armée arrêtée à deux pas, avec ses réserves et ses blessés. */
function outside(
  wounded: Partial<Army>,
  share = 1,
  troops: Partial<Army> = { warrior: 60, archer: 40 },
  race: RaceId = 'humans',
): GameState {
  const fresh = newGame(race, T0)
  const quiet = {
    ...fresh,
    resources: RICH,
    levels: { ...fresh.levels, castle: 10, barracks: 10 },
    bands: [],
    nodes: [],
    camps: [],
    encampments: {},
    nextBandAt: null,
    nextNodeAt: null,
    nextCampAt: null,
    nextRaidAt: null,
    assaultAt: T0 + 1e12,
    troops: armyOf(troops),
  }
  const place = { type: 'point' as const, x: quiet.city.x + 30, y: quiet.city.y }
  const sent = startMarch(quiet, place, armyOf(troops), T0, null, false, suppliesFor(race, armyOf(troops), share))
  const army = { ...sent.armies[0], status: 'idle' as const, order: null, position: { x: place.x, y: place.y }, wounded: armyOf(wounded) }
  return { ...sent, armies: [army], nextBandAt: null, nextNodeAt: null, nextCampAt: null }
}

describe('les soins en campagne', () => {
  it('on paie au départ ses bandages et ses provisions, jamais plus que l’armée n’en a besoin', () => {
    const game = outside({})
    const supplies = suppliesFor('humans', armyOf({ warrior: 60, archer: 40 }), 1)
    expect(game.armies[0].supplies).toEqual(supplies)
    expect(supplies).toEqual({ bandages: 100, rations: 100 })
    const cost = suppliesCost(supplies)
    expect(RICH.food - game.resources.food).toBe(cost.food)
    expect(RICH.wood - game.resources.wood).toBe(cost.wood)
    const troops = armyOf({ warrior: 10 })
    expect(checkSupplies(game, troops, { bandages: 16, rations: 0 }).ok).toBe(false)
    expect(checkSupplies(game, troops, { bandages: -1, rations: 0 }).ok).toBe(false)
    expect(checkSupplies({ ...game, resources: { ...RICH, wood: 0 } }, troops, { bandages: 10, rations: 10 }).ok).toBe(false)
    // Un rang plus haut demande plus de bandages.
    expect(bandagesFor(armyOf({ warrior2: 1 }))).toBeGreaterThan(bandagesFor(armyOf({ warrior: 1 })))
  })

  it('le campement se monte, puis relève les blessés peu à peu ; l’armée attend ensuite, avec ce qui lui reste', () => {
    const game = outside({ warrior: 20, archer: 5 })
    const camped = restArmy(game, game.armies[0].id, T0)
    expect(camped.armies[0]).toMatchObject({ status: 'resting', rest: { since: T0, readyAt: T0 + REST_STYLES.humans.setup * SECOND } })
    const first = T0 + (REST_STYLES.humans.setup + REST_ROUND_SECONDS) * SECOND
    expect(advance(camped, first - 1).armies[0].wounded).toEqual(armyOf({ warrior: 20, archer: 5 }))
    const after = advance(camped, first).armies[0]
    expect(armySize(after.wounded)).toBeLessThan(25)
    expect(armySize(after.wounded)).toBeGreaterThan(0)

    const { healed, endsAt } = restForecast('humans', camped.armies[0], T0)
    expect(healed).toBe(25)
    expect(advance(camped, endsAt - 1).armies[0].rest).not.toBeNull()
    const done = advance(camped, endsAt).armies[0]
    expect(done).toMatchObject({ status: 'idle', rest: null, wounded: armyOf({}), troops: armyOf({ warrior: 80, archer: 45 }) })
    expect(done.supplies.bandages).toBe(75)
    expect(done.supplies.rations).toBeGreaterThan(0)
    expect(done.supplies.rations).toBeLessThan(100)
  })

  it('sans assez de bandages ou de provisions, il ne relève que ce qu’il peut', () => {
    const short = outside({ warrior: 40 })
    const few = { ...short, armies: [{ ...short.armies[0], supplies: { bandages: 7, rations: 1000 } }] }
    const healed = advance(restArmy(few, few.armies[0].id, T0), T0 + 3600 * SECOND).armies[0]
    expect(healed).toMatchObject({ status: 'idle', rest: null, wounded: armyOf({ warrior: 33 }), supplies: { bandages: 0 } })
    // Une seule tournée de vivres : une seule tournée de soins.
    const meal = (armySize(short.armies[0].troops) + 40) * REST_STYLES.humans.share
    const hungry = { ...short, armies: [{ ...short.armies[0], supplies: { bandages: 100, rations: meal } }] }
    const fed = advance(restArmy(hungry, hungry.armies[0].id, T0), T0 + 3600 * SECOND).armies[0]
    expect(armySize(fed.wounded)).toBe(40 - Math.ceil(140 * 0.05))
    expect(fed.supplies.rations).toBe(0)
  })

  it('ne se monte pas sans blessé, sans bandages, sans provisions, ou deux fois', () => {
    const refusal = (game: GameState) => {
      const check = checkRest(game, game.armies[0].id)
      return check.ok ? null : check.reason
    }
    const hurt = outside({ warrior: 5 })
    const having = (supplies: { bandages: number; rations: number }) => ({ ...hurt, armies: [{ ...hurt.armies[0], supplies }] })
    expect(refusal(hurt)).toBeNull()
    expect(refusal(outside({}))).toBe('Elle n’a aucun blessé')
    expect(refusal(having({ bandages: 0, rations: 9 }))).toBe('Elle n’a plus de bandages')
    expect(refusal(having({ bandages: 9, rations: 0 }))).toBe('Elle n’a plus de provisions')
    expect(refusal(restArmy(hurt, hurt.armies[0].id, T0))).toBe('Elle se repose déjà')
  })

  it('les soins finis, l’armée reprend le plan de marche qu’on lui a donné entre-temps', () => {
    const game = outside({ warrior: 5 })
    const id = game.armies[0].id
    const camped = restArmy(game, id, T0)
    const planned = setPlan(camped, id, [{ type: 'city' }], T0 + SECOND)
    expect(planned.armies[0]).toMatchObject({ status: 'resting', plan: [{ type: 'city' }] })
    const { endsAt } = restForecast('humans', camped.armies[0], T0)
    expect(advance(planned, endsAt).armies[0]).toMatchObject({ status: 'marching', rest: null, order: { type: 'city' }, plan: [] })
  })

  it('un nouvel ordre ou une attaque lève le campement', () => {
    const game = outside({ warrior: 20 })
    const id = game.armies[0].id
    const camped = restArmy(game, id, T0)
    expect(orderArmy(camped, id, { type: 'city' }, T0 + SECOND).armies[0]).toMatchObject({ rest: null, status: 'marching' })
    const { x, y } = camped.armies[0].position
    const wolves = {
      ...newGame('humans', T0).bands[0],
      id: 9999,
      kind: 'wolves' as const,
      level: 1,
      home: { x, y },
      monsters: { wolf: 30 },
      growth: 1,
    }
    const attacked = advance({ ...camped, bands: [wolves] }, T0 + 30 * SECOND)
    expect(attacked.battles.length + attacked.reports.length).toBeGreaterThan(0)
    expect(attacked.armies[0].rest).toBeNull()
  })

  it('au retour, l’hôpital prend les blessés, et ce qui reste est rendu', () => {
    const game = outside({ warrior: 20 })
    const moved = relocateCity(game, game.city)
    const back = suppliesCost(game.armies[0].supplies)
    expect(moved.wounded).toEqual(armyOf({ warrior: 20 }))
    expect(moved.resources.food - game.resources.food).toBe(back.food)
    const home = advance(orderArmy(game, game.armies[0].id, { type: 'city' }, T0), T0 + 600 * SECOND)
    expect(home.armies).toEqual([])
    expect(home.wounded).toEqual(armyOf({ warrior: 20 }))
    expect(home.resources.wood).toBeGreaterThanOrEqual(game.resources.wood + back.wood!)
  })

  it('d’un coup ou seconde par seconde, ou repris d’une sauvegarde, le campement donne le même résultat', () => {
    const healer = outside({ warrior: 12, mage: 6 }, 1, { warrior: 60, mage: 20 })
    expect(getUnit('mage').spellCost).toBeDefined()
    const camped = restArmy(healer, healer.armies[0].id, T0)
    const end = T0 + 700 * SECOND
    let stepped = camped
    for (let at = T0 + SECOND; at <= end; at += SECOND) stepped = advance(stepped, at)
    const halfway = restoreState(JSON.parse(JSON.stringify(advance(camped, T0 + 200 * SECOND))))!
    for (const other of [stepped, advance(halfway, end)]) expect(other.armies).toEqual(advance(camped, end).armies)
  })

  it('l’ordre et le départ passent par les actions, qui refusent ce qui n’est pas valable', () => {
    const troops = armyOf({ warrior: 10 })
    const march = { type: 'march', target: { type: 'point', x: 100, y: 100 }, troops }
    expect(parseAction({ ...march, supplies: { bandages: 5, rations: 5 } })).toMatchObject({ supplies: { bandages: 5, rations: 5 } })
    for (const supplies of [{ bandages: 1.5, rations: 1 }, { bandages: 1 }, { bandages: 1, rations: 1, gold: 1 }, 'tout']) {
      expect(parseAction({ ...march, supplies })).toBeNull()
    }
    const game = outside({ warrior: 3 })
    const rest = parseAction({ type: 'rest', army: game.armies[0].id })!
    expect(performAction(game, rest, T0)).toMatchObject({ ok: true })
    expect(performAction(outside({}), rest, T0)).toMatchObject({ ok: false, reason: 'Elle n’a aucun blessé' })
  })

  it('Humains : ils emportent jusqu’à une fois et demie, et portent moins de butin tant qu’il leur reste ce surplus', () => {
    const { kit, burden } = REST_STYLES.humans
    const troops = armyOf({ warrior: 60, archer: 40 })
    const heavy = outside({ warrior: 30 }, kit)
    const full = carryCapacity(heavy, heavy.armies[0].troops)
    // Trente blessés de plus : le surplus se compte sur toute l'armée, blessés compris.
    expect(heavy.armies[0].supplies.bandages).toBe(150)
    expect(armyCapacity(heavy, heavy.armies[0])).toBeCloseTo(full * (1 - burden))
    const light = { ...heavy.armies[0], supplies: { bandages: 130, rations: 130 } }
    expect(armyCapacity(heavy, light)).toBe(full)
    // Les autres peuples s'en tiennent à toute l'armée.
    const elves = outside({}, 1, { warrior: 60, archer: 40 }, 'elves')
    expect(checkSupplies(elves, troops, suppliesFor('elves', troops, 1)).ok).toBe(true)
    expect(checkSupplies(elves, troops, suppliesFor('elves', troops, 1.1)).ok).toBe(false)
  })

  it('chaque peuple relève toute une armée avec une réserve complète, à son allure', () => {
    const minutes = (race: RaceId) => {
      const game = outside({ warrior: 50 }, 1, { warrior: 50 }, race)
      const kit = suppliesFor(race, armyOf({ warrior: 100 }), 1)
      const { healed, endsAt } = restForecast(race, { ...game.armies[0], supplies: kit }, T0)
      expect(healed).toBe(50)
      return (endsAt - T0) / (60 * SECOND)
    }
    expect([minutes('humans'), minutes('elves'), minutes('dwarves'), minutes('orcs')]).toEqual([11, 14, 13, 8])
    expect(suppliesFor('orcs', armyOf({ warrior: 10 }), 1)).toEqual({ bandages: 10, rations: 20 })
  })

  it('Elfes : au campement, leur mana revient deux fois plus vite', () => {
    const after = (race: RaceId) => {
      const game = outside({ warrior: 40 }, 1, { warrior: 60, mage: 20 }, race)
      const tired = { ...game, armies: [{ ...game.armies[0], mana: { points: { mage: 0 }, at: T0 } }] }
      const at = T0 + (REST_STYLES[race].setup + 5 * REST_ROUND_SECONDS) * SECOND
      return manaAt(advance(restArmy(tired, tired.armies[0].id, T0), at).armies[0].mana, 'mage', at)
    }
    const perRound = (MANA_MAX * REST_ROUND_SECONDS) / MANA_REFILL_SECONDS
    expect(after('elves') - after('humans')).toBeCloseTo(5 * perRound)
  })

  it('Nains : surpris dans leur campement monté, ils se battent mieux protégés, mais pas pendant qu’ils le montent', () => {
    const { setup, defense } = REST_STYLES.dwarves
    const protection = (race: RaceId, seconds: number) => {
      const game = outside({ warrior: 30 }, 1, undefined, race)
      const camped = advance(restArmy(game, game.armies[0].id, T0), T0 + seconds * SECOND)
      return armyFighter(camped, camped.armies[0], camped.updatedAt, true).entrenched ?? 0
    }
    expect(protection('dwarves', setup - 1)).toBe(0)
    expect(protection('dwarves', setup)).toBe(defense)
    expect(protection('humans', setup)).toBe(0)
    const game = outside({}, 1, undefined, 'dwarves')
    const fighter = armyFighter(game, game.armies[0], T0, true)
    const [plain, safe] = [fighter, { ...fighter, entrenched: defense }].map((one) => allyStacks(game, one).stacks[0].stats!.defense)
    expect(safe - plain).toBe(defense)
  })
})
