// Le dragon parti seul, sans troupes ni héros : à partir de quel niveau, où il peut aller, et ce que deviennent les règles
// des armées quand il n'y a que lui.

import { describe, expect, it } from 'vitest'
import {
  DRAGON_REST_SECONDS,
  DRAGON_SOLO_LEVEL,
  DRAGON_SOLO_LOAD,
  DRAGON_SOLO_REST_SECONDS,
  DRAGON_SOLO_SPEED,
  WAR_CASTLE_LEVEL,
  type Army,
  type DragonNature,
  type Point,
} from './config.ts'
import { parseAction, parseGarrison, parseRallyArmy, parseWar, performAction } from './actions.ts'
import { ENCAMPMENTS, MOUNTAINS } from './geography.ts'
import { meet } from './duels.ts'
import {
  advance,
  armyCapacity,
  armyOf,
  armyPower,
  armySpeed,
  assault,
  checkMarch,
  checkOrder,
  checkPlan,
  checkPostMarch,
  checkPostOrder,
  checkRally,
  checkRest,
  checkSoloDragon,
  checkWarMarch,
  distance,
  dragonPower,
  dragonXpForLevel,
  emptyArmy,
  loadSize,
  marchDuration,
  marchSpeed,
  newBand,
  newGame,
  noAttributes,
  orderArmy,
  routeBetween,
  soloDragon,
  spyCity,
  startMarch,
  startWar,
  withIncoming,
  withDefense,
  withWarResult,
  type GameState,
  type Monsters,
  type Target,
} from './rules.ts'
import { dragonAtHome } from './heroes.ts'
import { defendWar, endWar } from './wars.ts'
import { armyTraces, sightArmy } from './sightings.ts'
import { restoreState } from './save.ts'
import { clear, routeLength } from './terrain.ts'

const T0 = Date.UTC(2027, 0, 2)
const NOBODY = emptyArmy()
const LYS = { id: 1, name: 'Les Lys', tag: 'LYS' }

/** Une cité du Château 10, son dragon de ce niveau, et rien d'autre sur la carte. */
function game(level = DRAGON_SOLO_LEVEL, troops: Partial<Army> = {}, nature: DragonNature = 'storm'): GameState {
  const base = newGame('humans', T0, 7)
  return {
    ...base,
    levels: { ...base.levels, castle: WAR_CASTLE_LEVEL, walls: 0, dragonRoost: 10 },
    resources: { food: 1e6, wood: 1e6, stone: 1e6, gold: 1e6, mana: 1e6 },
    troops: armyOf(troops),
    dragon: { stage: 'grown', hatchAt: null, xp: dragonXpForLevel(level), restUntil: null, nature },
    bands: [],
    nodes: [],
    camps: [],
    nextBandAt: null,
    nextNodeAt: null,
    nextCampAt: null,
    nextRaidAt: null,
    nextId: 1000,
  }
}

/** Une bande qui attend tout près de la cité, et le dragon qui part seul contre elle. */
function against(monsters: Monsters, level = DRAGON_SOLO_LEVEL): GameState {
  const state = game(level)
  const home = { x: state.city.x + 60, y: state.city.y }
  const band = { ...newBand(900, 'trolls', 1, home, monsters, 1, T0), still: true }
  return quiet(startMarch({ ...state, bands: [band] }, { type: 'band', band: 900 }, NOBODY, T0, null, true))
}
const quiet = (state: GameState): GameState => ({ ...state, nextBandAt: null, nextNodeAt: null, nextCampAt: null })

function until(state: GameState, done: (state: GameState) => boolean, seconds = 7200): GameState {
  let next = state
  for (let i = 0; i < seconds && !done(next); i++) next = advance(next, next.updatedAt + 1000)
  expect(done(next)).toBe(true)
  return next
}

/** Deux endroits où une armée peut se tenir, séparés par une montagne : un détour à pied, tout droit en volant. */
function acrossMountain(state: GameState): Point {
  const spots = Array.from({ length: 72 }, (_, i) => i).flatMap((i) =>
    [300, 500, 700, 900, 1200].map((far) => ({
      x: Math.round(state.city.x + far * Math.cos((i * Math.PI) / 36)),
      y: Math.round(state.city.y + far * Math.sin((i * Math.PI) / 36)),
    })),
  )
  return spots.find(
    (spot) =>
      checkMarch(state, { type: 'point', ...spot }, NOBODY, null, true).ok &&
      !clear(state.city, spot, MOUNTAINS) &&
      (routeBetween(state, state.city, spot)?.length ?? 0) > 2,
  )!
}

describe('le départ du dragon seul', () => {
  const away = (state: GameState): Target => ({ type: 'point', x: state.city.x + 50, y: state.city.y })

  it('pas avant le niveau 8 ; il accompagne toujours une armée, à tout âge', () => {
    const young = game(DRAGON_SOLO_LEVEL - 1, { warrior: 5 })
    expect(checkMarch(young, away(young), NOBODY, null, true)).toEqual({
      ok: false,
      reason: `Le dragon part seul à partir du niveau ${DRAGON_SOLO_LEVEL}`,
    })
    expect(checkMarch(young, away(young), armyOf({ warrior: 5 }), null, true)).toEqual({ ok: true })
    const grown = game(DRAGON_SOLO_LEVEL, { warrior: 5 })
    expect(checkMarch(grown, away(grown), NOBODY, null, true)).toEqual({ ok: true })
    expect(checkMarch(grown, away(grown), armyOf({ warrior: 5 }), null, true)).toEqual({ ok: true })
    // Sans dragon, ou avec un héros mais sans troupes : il manque quelqu'un.
    expect(checkMarch(grown, away(grown), NOBODY, null, false).ok).toBe(false)
    const ysolde = {
      id: 'ysolde' as const,
      level: 1,
      xp: 0,
      talents: {},
      attributes: noAttributes(),
      restUntil: null,
      equipment: {},
      formation: null,
      trophies: [],
    }
    expect(checkMarch({ ...grown, heroes: [ysolde] }, away(grown), NOBODY, 'ysolde', true)).toEqual({
      ok: false,
      reason: 'Choisis au moins une troupe',
    })
  })

  it('il prend une place d’armée, et ne défend plus la cité', () => {
    const state = startMarch(game(8, { warrior: 5 }), away(game()), NOBODY, T0, null, true)
    expect(state.armies).toHaveLength(1)
    expect(soloDragon(state.armies[0])).toBe(true)
    expect(state.armies[0].hero).toBeNull()
    expect(dragonAtHome(state, T0)).toBe(false)
    expect(checkMarch(state, away(state), armyOf({ warrior: 5 }))).toEqual({ ok: false, reason: 'Ton armée est déjà dehors' })
    expect(checkSoloDragon(state)).toEqual({ ok: false, reason: 'Le dragon est déjà parti seul' })
    // Un éclaireur n'y voit plus de dragon ; sa puissance, dehors, est celle du dragon.
    expect(spyCity(state, T0)).toMatchObject({ dragon: null, armiesOut: 1 })
    expect(armyPower(state, state.armies[0])).toBe(dragonPower(8))
  })

  it('il vole tout droit par-dessus les montagnes, et plus vite qu’une armée', () => {
    const state = game(8, { warrior: 5 })
    const spot = acrossMountain(state)
    const flight = routeBetween(state, state.city, spot, true)!
    expect(flight).toEqual([state.city, spot])
    expect(routeLength(flight)).toBeLessThan(routeLength(routeBetween(state, state.city, spot)!))
    const walk = marchDuration(state, state.city, spot)
    const fly = marchDuration(state, state.city, spot, null, true)
    expect(fly).toBeLessThan(walk / DRAGON_SOLO_SPEED)

    const gone = quiet(startMarch(state, { type: 'point', ...spot }, NOBODY, T0, null, true))
    expect(armySpeed(gone, gone.armies[0])).toBeCloseTo(marchSpeed(gone) * DRAGON_SOLO_SPEED)
    const halfway = advance(gone, T0 + 10_000)
    const flown = distance(state.city, halfway.armies[0].position)
    expect(flown).toBeCloseTo(armySpeed(gone, gone.armies[0]) * 10, 3)
    expect(distance(halfway.armies[0].position, spot)).toBeCloseTo(distance(state.city, spot) - flown, 3)
    const there = until(gone, (s) => s.armies[0]?.status === 'idle')
    expect(there.armies[0].position).toEqual(spot)
    expect(Math.abs(there.updatedAt - T0 - fly)).toBeLessThan(1500)
  })

  it('les portes des grands campements ne l’arrêtent pas, ni leurs pièges ; mais il ne se pose pas dans les montagnes', () => {
    const state = game()
    const camp = ENCAMPMENTS[0]
    const trap = camp.traps[0]
    const beyond = { x: 2 * trap.x - camp.gateFront.x, y: 2 * trap.y - camp.gateFront.y }
    const armed = {
      ...state,
      city: { x: camp.gateFront.x, y: camp.gateFront.y },
      encampments: { [camp.id]: { resetAt: T0 + 1e9, gateOpen: false, sprung: [] } },
    }
    const over = quiet(startMarch(armed, { type: 'point', ...trap }, NOBODY, T0, null, true))
    const end = until(
      { ...over, armies: [{ ...over.armies[0], order: { type: 'point', ...beyond } }] },
      (s) => s.armies[0].status === 'idle',
    )
    expect(end.reports).toEqual([])
    expect(end.encampments[camp.id]!.sprung).toEqual([])
    const peak = MOUNTAINS[0]
    const inside = { x: peak.reduce((sum, p) => sum + p.x, 0) / peak.length, y: peak.reduce((sum, p) => sum + p.y, 0) / peak.length }
    expect(checkMarch(state, { type: 'point', ...inside }, NOBODY, null, true)).toEqual({
      ok: false,
      reason: 'Le dragon ne peut se poser sur ces montagnes',
    })
  })

  it('ni récolte, ni garnison, ni ralliement, ni campement', () => {
    const base = game(8, { warrior: 5 })
    const position = { x: base.city.x + 80, y: base.city.y }
    const state: GameState = {
      ...base,
      nodes: [{ id: 5, resource: 'wood', level: 1, position, remaining: 500, takenBy: null }],
    }
    const node: Target = { type: 'node', node: 5 }
    const refused = { ok: false, reason: 'Seul, le dragon ne récolte pas' }
    expect(checkMarch(state, node, armyOf({ warrior: 5 }))).toEqual({ ok: true })
    expect(checkMarch(state, node, NOBODY, null, true)).toEqual(refused)
    const out = startMarch(state, { type: 'point', x: base.city.x + 300, y: base.city.y }, NOBODY, T0, null, true)
    const { id } = out.armies[0]
    expect(checkOrder(out, id, node)).toEqual(refused)
    expect(checkPlan(out, id, [node])).toEqual(refused)
    expect(checkRest(out, id).ok).toBe(false)

    const tower = { post: { type: 'structure' as const, id: 7, kind: 'tower' as const }, guild: LYS, place: position }
    const posted = { ok: false, reason: 'Seul, le dragon ne tient pas garnison' }
    expect(checkPostMarch(state, position, NOBODY, null, true)).toEqual(posted)
    expect(checkPostOrder(out, id, tower)).toEqual(posted)
    const rally = { meet: position, leavesAt: T0 + 1e7, target: { type: 'camp' as const } }
    expect(checkRally(state, rally, NOBODY, null, true)).toEqual({
      ok: false,
      reason: 'Seul, le dragon ne peut ni lancer ni rejoindre un ralliement',
    })
  })

  it('un ordre venu du navigateur peut l’envoyer seul, sauf à un ralliement ; les provisions sont refusées', () => {
    const state = game()
    const march = { type: 'march', target: away(state), troops: {}, dragon: true }
    const action = parseAction(march)!
    expect(action).toEqual({ ...march, troops: NOBODY })
    expect(performAction(state, action, T0).ok).toBe(true)
    expect(performAction(game(7), action, T0).ok).toBe(false)
    const laden = parseAction({ ...march, supplies: { bandages: 1, rations: 0 } })!
    expect(performAction(state, laden, T0).ok).toBe(false)
    expect(parseWar({ target: 2, troops: {}, dragon: true })).toMatchObject({ target: 2, hero: null, dragon: true })
    // (Bien formée, mais que les règles refusent : checkPostMarch.)
    expect(parseGarrison({ post: { structure: 1 }, troops: {}, dragon: true })).not.toBeNull()
    expect(parseRallyArmy({ troops: {}, dragon: true })).toBeNull()
  })
})

describe('le dragon seul au combat', () => {
  it('il gagne sans escorte, rapporte un peu de butin, et rentre en forme', () => {
    const won = until(against({ troll: 30 }, 9), (s) => s.reports.length > 0)
    const [report] = won.reports
    expect(report).toMatchObject({ outcome: 'victory', sent: NOBODY, lost: NOBODY, hero: null, dragon: { wounded: false } })
    expect(report.dragon!.xp).toBeGreaterThan(0)
    expect(report.rounds.some((round) => round.breath)).toBe(true)
    const [army] = won.armies
    expect(army).toMatchObject({ dragon: true, troops: NOBODY, status: 'idle' })
    expect(armyCapacity(won, army)).toBe(9 * DRAGON_SOLO_LOAD)
    expect(loadSize(army.load)).toBeGreaterThan(0)
    expect(loadSize(army.load)).toBeLessThanOrEqual(9 * DRAGON_SOLO_LOAD)
    const home = until(orderArmy(won, army.id, { type: 'city' }, won.updatedAt), (s) => s.armies.length === 0)
    expect(home.stretchers).toEqual([])
    expect(checkSoloDragon(home)).toEqual({ ok: true })
  })

  it('il ne perd jamais courage : mal en point, il ne fuit pas, mais son joueur peut le rappeler', () => {
    const fighting = until(against({ troll: 400 }), (s) => (s.battles[0]?.allies[0].rounds.length ?? 0) >= 5)
    const [ally] = fighting.battles[0].allies
    expect(ally.dragon!.health).toBeLessThan(ally.dragon!.start)
    expect(ally).toMatchObject({ morale: 100, sent: NOBODY })
    expect(ally.routed).toBeUndefined()
    const back = orderArmy(fighting, fighting.armies[0].id, { type: 'city' }, fighting.updatedAt)
    expect(back.reports[0]).toMatchObject({ outcome: 'retreat', dragon: { wounded: false } })
    expect(back.armies[0]).toMatchObject({ dragon: true, status: 'marching' })
  })

  it('tombé, il disparaît de la carte, et se repose plus longtemps qu’à l’ordinaire', () => {
    const lost = until(against({ troll: 400 }), (s) => s.reports.length > 0)
    const [report] = lost.reports
    expect(report).toMatchObject({ outcome: 'defeat', loot: {}, dragon: { wounded: true } })
    expect(report.rounds.at(-1)!.dragonFell).toBe(true)
    expect(lost.armies).toEqual([])
    expect(lost.battles).toEqual([])
    expect(lost.stretchers).toEqual([])
    expect(DRAGON_SOLO_REST_SECONDS).toBeGreaterThan(DRAGON_REST_SECONDS)
    const healed = report.at + DRAGON_SOLO_REST_SECONDS * 1000
    expect(lost.dragon).toMatchObject({ stage: 'grown', restUntil: healed })
    expect(checkSoloDragon(advance(lost, healed - 1000)).ok).toBe(false)
    expect(checkSoloDragon(advance(lost, healed))).toEqual({ ok: true })
  })

  it('d’un coup ou seconde par seconde, avec ou sans sauvegarde en route, tout se passe pareil', () => {
    const start = against({ troll: 60 }, 9)
    const end = T0 + 15 * 60_000
    let stepped = start
    for (let t = T0 + 1000; t <= end; t += 1000) stepped = advance(stepped, t)
    const fighting = until(start, (s) => s.battles.length > 0 && s.battles[0].round >= 2)
    const saved = restoreState(JSON.parse(JSON.stringify(fighting)))!
    expect(saved).toEqual(fighting)
    expect(soloDragon(saved.armies[0])).toBe(true)
    for (const other of [advance(start, end), advance(saved, end)]) {
      expect(other.reports).toEqual(stepped.reports)
      expect(other.armies).toEqual(stepped.armies)
      expect(other.dragon).toEqual(stepped.dragon)
    }
    // (Une division par zéro donnerait une partie que la sauvegarde refuserait.)
    expect(restoreState(JSON.parse(JSON.stringify(stepped)))).toEqual(stepped)
  })
})

describe('le dragon seul contre un autre joueur', () => {
  const MORGANE = { account: 2, name: 'Morgane', tag: null }
  const ARTHUR = { account: 1, name: 'Arthur', tag: null }

  /** Le dragon d'Arthur attaque la cité de Morgane : la bataille, puis les deux parties après elle. */
  function attack(level: number, garrison: Partial<Army>) {
    const arthur = game(level)
    const place = acrossMountain(arthur)
    expect(checkWarMarch(arthur, place, NOBODY, null, true)).toEqual({ ok: true })
    const sent = startWar(arthur, { id: 9, target: MORGANE, post: null, place }, NOBODY, T0, null, true)
    const war = sent.armies[0].war!
    expect(war.route).toEqual([arthur.city, place])
    const morgane = withIncoming(
      { ...game(3, garrison), dragon: null, city: place },
      { id: 9, attacker: ARTHUR, route: war.route, departAt: war.departAt, arriveAt: war.arriveAt, result: null },
    )
    const result = assault(sent, sent.armies[0].id, morgane, war.arriveAt)
    return {
      ...result,
      at: war.arriveAt,
      arthur: endWar(withWarResult(sent, 9, result.attack), sent.armies[0].id, war.arriveAt),
      morgane: defendWar(withDefense(morgane, 9, result.defense), 9, war.arriveAt),
    }
  }

  it('il pille une cité mal gardée, dans la limite de ce qu’il porte', () => {
    const { attack: won, arthur, morgane } = attack(8, { warrior: 50 })
    expect(won.outcome).toBe('victory')
    expect(loadSize(won.plunder)).toBeGreaterThan(0)
    expect(loadSize(won.plunder)).toBeLessThanOrEqual(8 * DRAGON_SOLO_LOAD)
    expect(arthur.armies[0]).toMatchObject({ dragon: true, war: null, load: won.plunder, order: { type: 'city' } })
    expect(arthur.reports[0]).toMatchObject({ outcome: 'victory', sent: NOBODY, dragon: { wounded: false } })
    expect(morgane.reports[0]).toMatchObject({ outcome: 'defeat', war: { troops: NOBODY, dragon: true, hero: null } })
    expect(morgane.reports[0].war!.dragonFell).toBeUndefined()
  })

  it('une cité bien défendue le fait tomber : il n’emporte rien, et se repose longtemps', () => {
    const { attack: lost, arthur, morgane, at } = attack(8, { archer: 3000 })
    expect(lost).toMatchObject({ outcome: 'defeat', dragonFell: true, plunder: {} })
    expect(arthur.armies).toEqual([])
    expect(arthur.dragon!.restUntil).toBe(at + DRAGON_SOLO_REST_SECONDS * 1000)
    expect(morgane.reports[0]).toMatchObject({ outcome: 'victory', war: { dragon: true, dragonFell: true } })
  })

  it('une armée le rattrape en pleine carte : la bataille se joue sans troupes de son côté', () => {
    /** Les archers d'Arthur rattrapent le dragon de Morgane, qui vole à pleine charge. */
    const caught = (archers: number) => {
      const arthur = { ...game(8, { archer: archers }), dragon: null }
      const field = { x: arthur.city.x + 400, y: arthur.city.y }
      const at = T0 + 40_500
      const journey = { route: [arthur.city, field], departAt: T0, arriveAt: at }
      const order = { id: 4, target: MORGANE, post: null, place: field, prey: { army: 1000, journey } }
      const hunter = startWar(arthur, order, armyOf({ archer: archers }), T0)
      const out = startMarch({ ...game(8), city: field }, { type: 'point', x: field.x + 5, y: field.y }, NOBODY, T0, null, true)
      const prey = { ...out, armies: [{ ...out.armies[0], load: { gold: 300 } }] }
      return meet({ state: hunter, army: 1000, player: ARTHUR }, { state: prey, army: 1000, player: MORGANE }, at)
    }
    const fell = caught(390)
    expect(fell.attack).toMatchObject({ result: { outcome: 'victory' }, loot: { gold: 300 }, foes: { troops: NOBODY, dragonFell: true } })
    expect(fell.defense.result).toMatchObject({ outcome: 'defeat', dragonFell: true })
    expect(fell.defense.ours).toEqual(fell.defense.result.rounds.map(() => ({})))
    const held = caught(40)
    expect(held.defense.result).toMatchObject({ outcome: 'victory', dragonFell: false })
    expect(held.attack.foes.dragonFell).toBeUndefined()
  })

  it('on voit passer un dragon, et non une armée de zéro troupe', () => {
    const state = game(8, { warrior: 5 })
    const out = startMarch(state, { type: 'point', x: state.city.x + 200, y: state.city.y }, NOBODY, T0, null, true)
    const [trace] = armyTraces(out)
    expect(trace).toMatchObject({ dragon: true, troops: 0 })
    expect(trace.arriveAt - T0).toBe(marchDuration(out, state.city, { x: state.city.x + 200, y: state.city.y }, null, true))
    expect(sightArmy(trace, out.explored, T0 + 1000)).toMatchObject({ dragon: true, then: 'idle' })
    // Avec une escorte, rien ne dit qu'il est là.
    const goal: Target = { type: 'point', x: state.city.x + 200, y: state.city.y }
    const escorted = startMarch(state, goal, armyOf({ warrior: 5 }), T0, null, true)
    expect(armyTraces(escorted)[0].dragon).toBeUndefined()
  })
})
