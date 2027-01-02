import { describe, expect, it, vi } from 'vitest'

vi.mock('./config.ts', async (original) => (await import('./testCommand.ts')).withoutCommandLimit(await original()))

import { checkAction, parseAction, performAction } from './actions.ts'
import { GOLEM, MARCH_SPEED, MORALE_MAX, RACES, SPELLS, type Army, type BuildingId, type RaceId } from './config.ts'
import { commonSpotsNear, nodeSpotsNear } from './geography.ts'
import { armyFighter, armyMorale, cityFighter, engage, fighterHealth, playRound } from './melee.ts'
import {
  activeSpell,
  advance,
  aimedNodes,
  allySurvivors,
  armiesHiddenUntil,
  armyCapacity,
  armyOf,
  armySize,
  armyTraces,
  castSpell,
  checkCast,
  distance,
  finishNow,
  gatheredNodes,
  gatherRate,
  getSpell,
  loadSize,
  newBand,
  newGame,
  orderArmy,
  relocateCity,
  setTrial,
  sightArmy,
  spellBonus,
  spyCity,
  startMarch,
  startTraining,
  startUpgrade,
  withCommonNodes,
  type BattleRound,
  type FieldArmy,
  type GameState,
  type Monsters,
} from './rules.ts'
import { revealCells, emptyFog, FOG_CELLS } from './fog.ts'
import { startSiege } from './raids.ts'
import { restoreState } from './save.ts'
import { assault, assaultPost, defendWar, endWar, withIncoming } from './wars.ts'

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const T0 = Date.UTC(2026, 0, 1)
const RICH = { food: 1e8, wood: 1e8, stone: 1e8, gold: 1e8, mana: 1e8 }
const CLEAR = revealCells(
  emptyFog(),
  Array.from({ length: FOG_CELLS }, (_, cell) => cell),
)

/** Une cité riche de ce peuple, sa Tour assez haute pour tous les sorts, dans un monde où rien d'autre ne vient. */
function realm(race: RaceId, troops: Partial<Army> = {}, levels: Partial<Record<BuildingId, number>> = {}): GameState {
  const fresh = newGame(race, T0)
  return {
    ...fresh,
    resources: RICH,
    levels: { ...fresh.levels, castle: 10, barracks: 10, mageTower: 7, ...levels },
    troops: armyOf(troops),
    bands: [],
    nodes: [],
    camps: [],
    encampments: {},
    nextBandAt: null,
    nextNodeAt: null,
    nextCampAt: null,
    nextRaidAt: null,
    assaultAt: T0 + 1e12,
  }
}

/** Le même monde, toujours sans rien qui vienne (une armée sortie fait apparaître bandes et gisements). */
const quiet = (state: GameState): GameState => ({ ...state, nextBandAt: null, nextNodeAt: null, nextCampAt: null, bands: [], camps: [] })

/** Une armée sortie de la cité, arrêtée à deux pas. */
function withArmy(state: GameState, troops: Partial<Army>): GameState {
  const out = startMarch(
    { ...state, troops: armyOf(troops) },
    { type: 'point', x: state.city.x + 20, y: state.city.y },
    armyOf(troops),
    state.updatedAt,
  )
  const army: FieldArmy = { ...out.armies[0], order: null, status: 'idle' }
  return quiet({ ...out, armies: [army] })
}

/** Un raid de ces monstres se jette sur la cité, et la bataille se joue jusqu'au bout. */
function siege(state: GameState, monsters: Monsters): GameState {
  const raid = { ...newBand(900, 'goblins', 1, { x: state.city.x + 100, y: state.city.y }, monsters, 1, T0), raid: true }
  let next = startSiege({ ...state, bands: [raid], nextId: 1000 }, 900, state.updatedAt)
  for (let round = 1; next.battles.length > 0 && round < 1000; round++) next = playRound(next, next.battles[0].id, T0 + round * 3 * SECOND)
  return next
}

const saved = (state: GameState) => restoreState(JSON.parse(JSON.stringify(state)))

describe('les sorts des peuples', () => {
  it('chaque peuple en a un pour sa cité, au niveau 3 de la Tour, et un pour ses armées, au niveau 6', () => {
    for (const { id } of RACES) {
      expect(SPELLS.filter((spell) => spell.race === id).map((spell) => spell.towerLevel)).toEqual([3, 6])
    }
    // Et les sorts communs restent à tous.
    expect(SPELLS.filter((spell) => !spell.race)).toHaveLength(7)
  })

  it('on ne lance pas celui d’un autre peuple, même par une requête', () => {
    for (const spell of SPELLS.filter((def) => def.race)) {
      const owner = RACES.find((race) => race.id === spell.race)!
      const other = RACES.find((race) => race.id !== spell.race)!
      const reason = `Ce sort n’appartient qu’aux ${owner.name}`
      const game = realm(other.id)
      expect(checkCast(game, spell.id)).toEqual({ ok: false, reason })
      expect(() => castSpell(game, spell.id, T0)).toThrow(reason)
      const action = parseAction({ type: 'cast', spell: spell.id })!
      expect(action).toEqual({ type: 'cast', spell: spell.id })
      expect(checkAction(game, action)).toEqual({ ok: false, reason })
      // Au sien, il manque au plus le niveau de la Tour.
      expect(checkCast(realm(owner.id, {}, { mageTower: spell.towerLevel - 1 }), spell.id)).toEqual({
        ok: false,
        reason: `Nécessite la Tour des mages niveau ${spell.towerLevel}`,
      })
    }
  })

  it('un sort en cours abîmé rend la partie illisible ; sain, il se relit tel quel', () => {
    const game = realm('orcs')
    const drums = { spell: 'warDrums' as const, endsAt: T0 + HOUR, victories: 3 }
    expect(saved({ ...game, spells: [drums] })!.spells).toEqual([drums])
    expect(restoreState({ ...game, spells: [{ ...drums, victories: 'trois' }] })).toBeNull()
  })
})

describe('la Corvée royale', () => {
  /** Deux chantiers, d'une durée de dix heures et d'une heure. */
  const building = (state: GameState): GameState => ({
    ...state,
    constructions: [
      { building: 'castle', targetLevel: 11, startedAt: T0, endsAt: T0 + 10 * HOUR },
      { building: 'farm', targetLevel: 2, startedAt: T0, endsAt: T0 + HOUR },
    ],
  })

  it('chaque chantier avance de 10 % de sa durée, entre un quart d’heure et trois quarts d’heure', () => {
    const cast = castSpell(building(realm('humans')), 'corvee', T0)
    expect(cast.constructions.map((works) => works.endsAt - T0)).toEqual([10 * HOUR - 45 * MINUTE, HOUR - 15 * MINUTE])
    const between = { ...building(realm('humans')).constructions[0], endsAt: T0 + 5 * HOUR }
    const third = castSpell({ ...realm('humans'), constructions: [between] }, 'corvee', T0)
    expect(third.constructions[0].endsAt).toBe(T0 + 4.5 * HOUR)
    // Rien ne dure : aucun sort en cours, mais il se recharge.
    expect(cast.spells).toEqual([])
    expect(checkCast(cast, 'corvee')).toEqual({ ok: false, reason: 'Ce sort se recharge' })
    const ready = T0 + getSpell('corvee').rechargeSeconds! * SECOND
    expect(checkCast(building(realm('humans')), 'corvee').ok).toBe(true)
    expect(checkCast({ ...cast, updatedAt: ready }, 'corvee').ok).toBe(true)
    expect(saved(cast)).toEqual(cast)
  })

  it('un chantier presque fini se termine aussitôt, sans remonter le temps', () => {
    const game = startUpgrade(realm('humans', {}, { farm: 8 }), 'farm', T0)
    const late = game.constructions[0].endsAt - 5 * MINUTE
    const cast = castSpell(game, 'corvee', late)
    expect(cast.constructions).toEqual([])
    expect(cast.levels.farm).toBe(game.levels.farm + 1)
    expect(cast.updatedAt).toBe(late)
  })

  it('sans chantier, il est refusé', () => {
    expect(checkCast(realm('humans'), 'corvee')).toEqual({ ok: false, reason: 'Aucun chantier n’est en cours' })
  })
})

describe('le Serment du roi', () => {
  const round = (): BattleRound => ({ dealt: 0, taken: 0, lost: {}, enemyLost: {} })

  /** Le moral d'une armée, et si elle fuit, après avoir perdu toute cette part de sa vie. */
  function shaken(state: GameState, morale: number, share: number) {
    const fighter = { ...armyFighter(state, state.armies[0], T0, false) }
    const { start } = fighter
    const routed = armyMorale(state, fighter, morale, [start], [start * (1 - share)], true, round())
    return { routed, morale: fighter.morale }
  }

  it('le moral ne descend pas sous 50, même quand le héros tombe ; sans lui, l’armée fuit', () => {
    const game = withArmy(realm('humans'), { warrior: 100 })
    expect(shaken(game, 10, 0.5)).toEqual({ routed: true, morale: 0 })
    const sworn = castSpell(game, 'oath', T0)
    expect(shaken(sworn, 10, 0.5)).toEqual({ routed: false, morale: 50 })
    expect(shaken(sworn, MORALE_MAX, 0.1).morale).toBeGreaterThan(50)
    // À la fin du sort, à l'heure exacte, le courage redevient celui de tous.
    const ends = T0 + 30 * MINUTE
    expect(activeSpell(advance(sworn, ends - 1), 'morale')).toBeDefined()
    expect(shaken(advance(sworn, ends), 10, 0.5).routed).toBe(true)
  })

  it('il vaut aussi contre un autre joueur : l’armée tombe plutôt que de fuir', () => {
    const attack = (sworn: boolean) => {
      const base = withArmy(realm('humans'), { warrior: 200 })
      const state = sworn ? castSpell(base, 'oath', T0) : base
      const war = { id: 7 } as NonNullable<FieldArmy['war']>
      const foe = withArmy(realm('orcs'), { warrior: 500 })
      const player = { account: 2, name: 'Morgane', tag: null }
      const armies = state.armies.map((army) => ({ ...army, war }))
      return assaultPost({ ...state, armies }, armies[0].id, [{ state: foe, army: foe.armies[0].id, player }], T0).attack
    }
    const lowest = (rounds: BattleRound[]) => Math.min(...rounds.map((played) => played.morale!))
    expect(attack(false).outcome).toBe('retreat')
    expect(lowest(attack(false).rounds)).toBe(0)
    expect(attack(true).outcome).toBe('defeat')
    expect(lowest(attack(true).rounds)).toBe(50)
  })
})

describe('le Chant de la sylve', () => {
  const song = (state = realm('elves'), now = T0) => castSpell(state, 'sylvanSong', now)
  const sprung = (state: GameState) => state.nodes.find((node) => node.sprung !== undefined)

  it('un gisement de bois ou de mana pousse près de la cité, sur une place de gisement libre', () => {
    const seen = new Set<string>()
    for (let seed = 1; seed <= 12; seed++) {
      const game = { ...realm('elves'), seed }
      const cast = song(game)
      const node = sprung(cast)!
      seen.add(node.resource)
      expect(distance(node.position, game.city)).toBeLessThan(700)
      expect(nodeSpotsNear(game.city, 1000)).toContainEqual(node.position)
      // À l'écart des places des gisements de tous, même épuisés.
      expect(commonSpotsNear(node.position, 60)).toEqual([])
      expect(node.remaining).toBe(node.sprung)
      expect(saved(cast)).toEqual(cast)
    }
    expect([...seen].sort()).toEqual(['mana', 'wood'])
    // Un endroit déjà pris ne sert pas deux fois.
    const game = realm('elves')
    const first = sprung(song(game))!
    const taken = { ...first, id: 800, sprung: undefined }
    expect(sprung(song({ ...game, nodes: [taken] }))!.position).not.toEqual(first.position)
  })

  it('il se fane à la fin du sort : l’armée qui le récoltait rentre avec ce qu’elle porte', () => {
    const cast = song()
    const node = { ...sprung(cast)!, remaining: 1e9 }
    const ends = cast.spells[0].endsAt
    const near = withArmy({ ...cast, nodes: [node] }, { warrior: 1 })
    const gathering: FieldArmy = {
      ...near.armies[0],
      position: node.position,
      order: { type: 'node', node: node.id },
      status: 'gathering',
      load: {},
    }
    const before = { ...near, updatedAt: ends - 5 * SECOND, tickedAt: ends - 5 * SECOND, armies: [gathering] }
    const after = advance(before, ends)
    expect(sprung(after)).toBeUndefined()
    expect(after.spells).toEqual([])
    expect(after.armies[0]).toMatchObject({ status: 'marching', order: { type: 'city' } })
    expect(loadSize(after.armies[0].load)).toBeGreaterThan(0)
    // Il met encore quatre heures à revenir.
    expect(checkCast(after, 'sylvanSong')).toEqual({ ok: false, reason: 'Ce sort se recharge' })
    expect(after.spellsReadyAt.sylvanSong).toBe(ends + 4 * HOUR)
    // D'un coup ou seconde par seconde, c'est pareil.
    let steps = before
    for (let at = before.updatedAt + SECOND; at <= ends; at += SECOND) steps = advance(steps, at)
    expect(steps.armies).toEqual(after.armies)
  })

  it('épuisé, il disparaît, et le sort avec lui', () => {
    const cast = song()
    const node = { ...sprung(cast)!, remaining: 3 }
    const near = withArmy({ ...cast, nodes: [node] }, { warrior: 50 })
    const armies = near.armies.map((army): FieldArmy => ({
      ...army,
      position: node.position,
      order: { type: 'node', node: node.id },
      status: 'gathering',
    }))
    const after = advance({ ...near, armies }, T0 + 5 * SECOND)
    expect(sprung(after)).toBeUndefined()
    expect(after.spells).toEqual([])
    expect(after.armies[0].order).toEqual({ type: 'city' })
  })

  it('en ligne, il n’est qu’à son joueur : le serveur ne l’efface pas, et n’en entend pas parler', () => {
    const online = withCommonNodes(realm('elves'), [])
    const cast = song(online)
    const node = sprung(cast)!
    expect(withCommonNodes(cast, []).nodes).toEqual([node])
    const near = withArmy(cast, { warrior: 50 })
    const sent = orderArmy(near, near.armies[0].id, { type: 'node', node: node.id }, T0)
    expect(aimedNodes(sent)).toEqual([])
    const way = (distance(near.armies[0].position, node.position) / MARCH_SPEED) * SECOND
    const there = advance(quiet(sent), T0 + way + 2 * SECOND)
    expect(there.armies[0].status).toBe('gathering')
    expect(gatheredNodes(there)).toEqual([])
    expect(there.harvested).toEqual({})
    expect(sprung(there)!.remaining).toBeLessThan(node.remaining)
  })

  it('une cité qui s’en va le laisse où il est, jusqu’à la fin du sort', () => {
    const cast = song()
    expect(sprung(relocateCity(cast, { x: cast.city.x + 50, y: cast.city.y }))).toEqual(sprung(cast))
  })
})

describe('le Pas de brume', () => {
  it('les armées dehors ne se voient plus, jusqu’à la fin du sort', () => {
    const online = withCommonNodes(realm('elves'), [])
    const game = withArmy(online, { warrior: 50 })
    const cast = castSpell(game, 'mistwalk', T0)
    const ends = T0 + HOUR
    expect(armiesHiddenUntil(cast)).toBe(ends)
    const [plain] = armyTraces(game)
    const [hidden] = armyTraces(cast)
    expect(hidden).toEqual({ ...plain, hiddenUntil: ends })
    expect(sightArmy(plain, CLEAR, T0)).not.toBeNull()
    expect(sightArmy(hidden, CLEAR, T0)).toBeNull()
    expect(sightArmy(hidden, CLEAR, ends - 1)).toBeNull()
    // Son joueur absent, sa trace n'est pas refaite : elle reparaît quand même à l'heure.
    expect(sightArmy(hidden, CLEAR, ends)).not.toBeNull()
    expect(armyTraces(advance(cast, ends))[0].hiddenUntil).toBeUndefined()
    expect(saved(cast)).toEqual(cast)
  })

  it('sans compte, personne à qui se cacher : il est refusé', () => {
    expect(checkCast(realm('elves'), 'mistwalk').ok).toBe(false)
  })
})

describe('le Golem de garde', () => {
  it('il se bat avec les défenseurs, sans compter parmi les troupes ni les blessés', () => {
    const game = realm('dwarves', { warrior: 50 }, { walls: 2 })
    const plain = cityFighter(game, T0)
    const cast = castSpell(game, 'golem', T0)
    const guarded = cityFighter(cast, T0)
    expect(guarded.sent).toEqual(plain.sent)
    expect(allySurvivors(guarded)).toEqual(allySurvivors(plain))
    const golem = guarded.siege!.golem!
    expect(golem.health).toBeGreaterThan(GOLEM.health)
    expect(fighterHealth(guarded).start).toBeCloseTo(fighterHealth(plain).start + golem.health)
    // Sa vie ne dépend ni des troupes, ni de l'Égide.
    expect(cityFighter({ ...castSpell(cast, 'aegis', T0), troops: armyOf({}) }, T0).siege!.golem).toEqual(golem)
    // Un éclaireur le voit.
    expect(spyCity(game, T0).golem).toBeUndefined()
    expect(spyCity(cast, T0).golem).toBe(true)
  })

  it('seul, il défend une cité vide contre un petit raid ; brisé, il ne laisse aucun blessé, et revient au siège suivant', () => {
    const empty = realm('dwarves')
    expect(siege(empty, { goblin: 20 }).reports[0]).toMatchObject({ outcome: 'defeat', rounds: [] })
    const cast = castSpell(empty, 'golem', T0)
    const held = siege(cast, { goblin: 20 })
    expect(held.reports[0]).toMatchObject({ outcome: 'victory', siege: { golem: 'stood' } })
    expect(held.stats.raidsRepelled).toBe(1)

    const broken = siege(cast, { troll: 3000 })
    expect(broken.reports[0]).toMatchObject({ outcome: 'defeat', siege: { golem: 'broken' } })
    expect(broken.reports[0].rounds.at(-1)!.golemFell).toBe(true)
    expect(armySize(broken.wounded)).toBe(0)
    expect(armySize(broken.reports[0].lost)).toBe(0)
    const again = cityFighter(broken, T0).siege!.golem!
    expect(again.health).toBe(again.start)
  })

  it('il se bat aussi contre un autre joueur, et les deux rapports le disent', () => {
    const attack = (state: GameState, count: number) => {
      const attacker = withArmy(realm('humans'), { warrior: count })
      const target = { account: 2, name: 'Morgane', tag: null }
      const place = state.city
      const war = { id: 9, target, post: null, place, route: [place], departAt: T0, arriveAt: T0, result: null }
      const sent = { ...attacker, armies: attacker.armies.map((army) => ({ ...army, war })) }
      const { attack: won, defense } = assault(sent, sent.armies[0].id, state, T0)
      const armies = sent.armies.map((army) => ({ ...army, war: { ...war, result: won } }))
      const attackerAfter = endWar({ ...sent, armies }, armies[0].id, T0)
      const incoming = { id: 9, attacker: { account: 1, name: 'Arthur', tag: null }, route: [place], departAt: T0, arriveAt: T0 }
      return { attackerAfter, defenderAfter: defendWar(withIncoming(state, { ...incoming, result: defense }), 9, T0) }
    }
    const empty = realm('dwarves')
    const guarded = castSpell(empty, 'golem', T0)
    expect(attack(empty, 30).attackerAfter.reports[0].outcome).toBe('victory')
    const held = attack(guarded, 30)
    expect(held.attackerAfter.reports[0]).toMatchObject({ war: { golem: 'stood' } })
    expect(held.defenderAfter.reports[0]).toMatchObject({ outcome: 'victory', siege: { golem: 'stood' } })
    const fallen = attack(guarded, 3000)
    expect(fallen.attackerAfter.reports[0]).toMatchObject({ outcome: 'victory', war: { golem: 'broken' } })
    expect(fallen.defenderAfter.reports[0]).toMatchObject({ outcome: 'defeat', siege: { golem: 'broken' } })
    expect(armySize(fallen.defenderAfter.wounded)).toBe(0)
  })

  it('il veille huit heures, et une partie relue en plein siège le garde', () => {
    const cast = castSpell(realm('dwarves'), 'golem', T0)
    expect(cityFighter(advance(cast, T0 + 8 * HOUR - 1), T0).siege!.golem).toBeDefined()
    expect(cityFighter(advance(cast, T0 + 8 * HOUR), T0).siege!.golem).toBeUndefined()
    const raid = { ...newBand(900, 'goblins', 1, cast.city, { goblin: 200 }, 1, T0), raid: true }
    const besieged = playRound(engage({ ...cast, bands: [raid], nextId: 1000 }, 'band:900', 'city', T0), 1000, T0 + 3 * SECOND)
    const golem = besieged.battles[0].allies[0].siege!.golem!
    expect(golem.health).toBeLessThan(golem.start)
    expect(saved(besieged)!.battles[0].allies).toEqual(besieged.battles[0].allies)
  })
})

describe('le Filon profond', () => {
  it('les armées récoltent plus vite, et rapportent plus que ce qu’elles prennent au gisement', () => {
    const troops = { warrior: 50 }
    const run = (cast: boolean, remaining: number) => {
      const game = withCommonNodes(realm('dwarves'), [])
      const near = withArmy(cast ? castSpell(game, 'deepVein', T0) : game, troops)
      const node = { id: 700, resource: 'wood' as const, level: 1, position: near.city, remaining, takenBy: null }
      const armies = near.armies.map((army): FieldArmy => ({ ...army, order: { type: 'node', node: 700 }, status: 'gathering' }))
      return { ...near, nodes: [node], armies }
    }
    const { amount, yield: more } = { amount: 0.3, yield: 0.1 }
    expect(getSpell('deepVein').effect).toEqual({ kind: 'gather', amount, yield: more })
    const [plain, deep] = [run(false, 1e6), run(true, 1e6)]
    expect(gatherRate(deep, armyOf(troops), 'wood')).toBeCloseTo(gatherRate(plain, armyOf(troops), 'wood') * (1 + amount))

    const after = (state: GameState) => advance(state, T0 + 10 * SECOND)
    const [a, b] = [after(plain), after(deep)]
    const load = (state: GameState) => loadSize(state.armies[0].load)
    expect(load(b)).toBeCloseTo(load(a) * (1 + amount) * (1 + more))
    // Le serveur compte ce qui a quitté le gisement, pas ce que l'armée rapporte en plus.
    expect(b.harvested[700]).toBeCloseTo(1e6 - b.nodes[0].remaining)
    expect(load(b)).toBeCloseTo(b.harvested[700] * (1 + more))
    // Un petit gisement rapporte plus qu'il ne contient ; un grand, plus que l'armée ne porte d'ordinaire.
    expect(after(run(true, 10)).stats.gathered).toBeCloseTo(11)
    const full = advance(deep, T0 + 10 * MINUTE)
    expect(full.stats.gathered).toBeCloseTo(armyCapacity(deep, deep.armies[0]) * (1 + more))
    // Fini, tout redevient comme avant.
    expect(spellBonus(advance(deep, T0 + 30 * MINUTE), 'gather')).toBe(0)
  })
})

describe('le Festin de guerre', () => {
  const duration = (state: GameState) => state.trainings[0].endsAt - T0
  const train = (state: GameState, now = T0, count = 100) => startTraining(state, 'warrior', count, now)
  const game = realm('orcs')

  it('un entraînement va trois fois plus vite, et coûte de la nourriture au festin', () => {
    const normal = duration(train(game))
    const feast = castSpell(game, 'warFeast', T0)
    expect(game.resources.food - feast.resources.food).toBe(getSpell('warFeast').cost.food)
    expect(duration(train(feast))).toBe(Math.round(normal / 3))
    // Ceux déjà en cours accélèrent aussi, pour ce qu'il leur reste.
    const late = T0 + normal / 2
    expect(duration(castSpell(train(game), 'warFeast', late))).toBeCloseTo(normal / 2 + normal / 6, -1)
  })

  it('le sort fini, l’entraînement reprend son allure : l’heure de la fin en tient compte', () => {
    // Un entraînement bien plus long que le festin.
    const long = train(game)
    const slow: GameState = { ...long, trainings: [{ ...long.trainings[0], endsAt: T0 + 5 * HOUR }] }
    const feast = castSpell(slow, 'warFeast', T0)
    // Une demi-heure de festin vaut une heure et demie d'entraînement : il reste trois heures et demie à faire.
    expect(duration(feast)).toBe(4 * HOUR)
    const ended = advance(feast, T0 + 30 * MINUTE)
    expect(ended.spells).toEqual([])
    expect(duration(ended)).toBe(4 * HOUR)
    expect(advance(feast, T0 + 4 * HOUR - 1).troops.warrior).toBe(0)
    expect(advance(feast, T0 + 4 * HOUR).troops.warrior).toBe(100)
    expect(saved(feast)).toEqual(feast)
  })

  it('« Tout terminer » achève les entraînements, et laisse le festin finir à son heure', () => {
    const feast = setTrial(train(castSpell(game, 'warFeast', T0)), true, T0)
    const done = finishNow(feast, T0 + SECOND)
    expect(done.trainings).toEqual([])
    expect(done.troops.warrior).toBe(100)
    expect(done.spells).toEqual(feast.spells)
  })
})

describe('les Tambours de guerre', () => {
  /** L'armée bat ce raid, tout près d'elle. */
  function beat(state: GameState, id: number): GameState {
    const at = state.updatedAt
    const band = newBand(id, 'goblins', 1, state.armies[0].position, { goblin: 2 }, 1, at)
    let next = engage({ ...state, bands: [band], nextId: id + 100 }, `army:${state.armies[0].id}`, `band:${id}`, at)
    for (let round = 1; next.battles.length > 0; round++) next = playRound(next, next.battles[0].id, at + round)
    return next
  }

  it('chaque victoire renforce toutes les armées, jusqu’à la limite, et tout s’arrête avec le sort', () => {
    const game = withArmy(realm('orcs'), { warrior: 200 })
    expect(beat(game, 900).spells).toEqual([])
    let drums = castSpell(game, 'warDrums', T0)
    expect(spellBonus(drums, 'attack')).toBe(0)
    const bonuses = Array.from({ length: 7 }, (_, i) => {
      drums = beat(drums, 2000 + i * 200)
      return Math.round(spellBonus(drums, 'attack') * 100)
    })
    expect(bonuses).toEqual([5, 10, 15, 20, 25, 25, 25])
    expect(drums.stats.victories).toBe(game.stats.victories + 7)
    expect(saved(drums)!.spells).toEqual(drums.spells)
    // Avec la Fureur guerrière, ils s'ajoutent.
    expect(spellBonus(castSpell(drums, 'fury', T0), 'attack')).toBeCloseTo(0.4)
    const over = advance(quiet(drums), T0 + 30 * MINUTE)
    expect(spellBonus(over, 'attack')).toBe(0)
    // Relancés, ils repartent de zéro.
    expect(spellBonus(castSpell(over, 'warDrums', over.updatedAt), 'attack')).toBe(0)
  })

  it('une victoire de la cité seule ne compte pas', () => {
    const cast = castSpell(realm('orcs', { warrior: 300 }), 'warDrums', T0)
    const held = siege(cast, { goblin: 10 })
    expect(held.reports[0].outcome).toBe('victory')
    expect(held.spells[0].victories).toBeUndefined()
  })

  it('une victoire contre un autre joueur compte, et la suivante en profite', () => {
    const city = realm('humans')
    const base = castSpell(withArmy(realm('orcs'), { warrior: 100 }), 'warDrums', T0)
    const target = { account: 2, name: 'Arthur', tag: null }
    const war = { id: 3, target, post: null, place: city.city, route: [city.city], departAt: T0, arriveAt: T0, result: null }
    const sent = { ...base, armies: base.armies.map((army) => ({ ...army, war })) }
    const { attack } = assault(sent, sent.armies[0].id, city, T0)
    const armies = sent.armies.map((army) => ({ ...army, war: { ...war, result: attack } }))
    expect(spellBonus(endWar({ ...sent, armies }, armies[0].id, T0), 'attack')).toBeCloseTo(0.05)
  })
})

it('un ordre passe par les mêmes règles que les autres sorts', () => {
  const cast = performAction(realm('orcs'), { type: 'cast', spell: 'warDrums' }, T0)
  expect(cast.ok && cast.state.spells).toEqual([{ spell: 'warDrums', endsAt: T0 + 30 * MINUTE }])
})
