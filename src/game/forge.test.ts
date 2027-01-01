import { describe, expect, it } from 'vitest'
import { parseAction, performAction } from './actions.ts'
import {
  FAMILIES,
  GEAR_MAX_LEVEL,
  GEAR_POWER,
  RACES,
  RANK_BUILDINGS,
  RANK_STEP,
  RESOURCE_IDS,
  SPECIALTIES,
  type Gear,
  type RaceId,
} from './config.ts'
import { CRITICAL_POWER } from './config.ts'
import { withoutLuck } from './chance.ts'
import {
  advance,
  armyOf,
  assaultPost,
  checkCraft,
  checkFinish,
  checkResearch,
  checkTraining,
  checkUpgrade,
  finishNow,
  forgedFamily,
  frontRank,
  gearCost,
  gearDuration,
  gearForgeLevel,
  gearHealth,
  newGame,
  noGear,
  startCrafting,
  emptyArmy,
  type FieldArmy,
  type GameState,
} from './rules.ts'
import { restoreState } from './save.ts'

const T0 = Date.UTC(2026, 0, 1)
const PLAYER = { account: 2, name: 'Morgane', tag: null }

/** Une cité riche, où rien ne vient de l'extérieur. */
function rich(race: RaceId, levels: Partial<GameState['levels']> = {}): GameState {
  const game = newGame(race, T0)
  const resources = Object.fromEntries(RESOURCE_IDS.map((id) => [id, 1e12])) as GameState['resources']
  const quiet = { bands: [], nodes: [], camps: [], nextBandAt: null, nextNodeAt: null, nextCampAt: null, nextRaidAt: null }
  return { ...game, ...quiet, resources, levels: { ...game.levels, ...levels } }
}

/** Toutes les pièces à ce niveau. */
function allGear(weapon: number, armor = weapon): Gear {
  return Object.fromEntries(FAMILIES.map((family) => [family, { weapon, armor }])) as Gear
}

describe('fabriquer une pièce', () => {
  it('demande la Forge, et deux niveaux de Forge de plus à chaque niveau', () => {
    expect(checkCraft(rich('humans'), 'archer', 'weapon')).toEqual({ ok: false, reason: 'Construis d’abord la Forge' })
    const game = { ...rich('humans', { forge: 2 }), gear: { ...noGear(), archer: { weapon: 1, armor: 0 } } }
    expect(checkCraft(game, 'archer', 'weapon')).toEqual({ ok: false, reason: `Nécessite la Forge niveau ${gearForgeLevel(2)}` })
    expect(checkCraft(game, 'archer', 'armor').ok).toBe(true)
    const last = { ...rich('humans', { forge: gearForgeLevel(GEAR_MAX_LEVEL) }), gear: allGear(GEAR_MAX_LEVEL) }
    expect(checkCraft(last, 'archer', 'weapon')).toEqual({ ok: false, reason: 'Niveau maximum atteint' })
  })

  it('se paie au départ, occupe la Forge, et équipe la famille à la fin, même en l’absence du joueur', () => {
    const game = rich('humans', { forge: 1 })
    const started = startCrafting(game, 'rider', 'armor', T0)
    for (const id of RESOURCE_IDS) expect(started.resources[id]).toBe(game.resources[id] - (gearCost('armor', 1)[id] ?? 0))
    expect(checkCraft(started, 'mage', 'weapon')).toEqual({ ok: false, reason: 'La Forge fabrique déjà une pièce' })
    const end = T0 + gearDuration(1)
    expect(advance(started, end - 1).gear.rider.armor).toBe(0)
    const done = advance(started, end + 3_600_000)
    expect(done.crafting).toBeNull()
    expect(done.gear).toEqual({ ...noGear(), rider: { weapon: 0, armor: 1 } })
  })

  it('avancer d’un bond ou pas à pas donne la même partie', () => {
    const started = startCrafting(rich('elves', { forge: 1 }), 'mage', 'weapon', T0)
    const end = T0 + gearDuration(1) + 5000
    let steps = started
    for (let at = T0 + 1000; at <= end; at += 1000) steps = advance(steps, at)
    const jump = advance(started, end)
    expect({ ...steps, resources: null }).toEqual({ ...jump, resources: null })
  })

  it('« Tout terminer » du mode d’essai finit aussi la pièce', () => {
    const started = startCrafting({ ...rich('humans', { forge: 1 }), trial: true }, 'mage', 'weapon', T0)
    expect(checkFinish(started).ok).toBe(true)
    expect(finishNow(started, T0 + 1).gear.mage.weapon).toBe(1)
  })

  it('le serveur ne lit qu’une famille et une pièce connues', () => {
    expect(parseAction({ type: 'craft', family: 'archer', piece: 'weapon' })).toEqual({ type: 'craft', family: 'archer', piece: 'weapon' })
    for (const bad of [
      { family: 'dragon', piece: 'weapon' },
      { family: 'archer', piece: 'boots' },
      { family: 'archer' },
      { family: 'toString', piece: 'weapon' },
    ]) {
      expect(parseAction({ type: 'craft', ...bad })).toBeNull()
    }
    expect(performAction(rich('humans'), { type: 'craft', family: 'archer', piece: 'weapon' }, T0)).toMatchObject({ ok: false })
  })
})

describe('les rangs demandent la Forge et la Caserne', () => {
  const tier = (levels: Partial<GameState['levels']> = {}) =>
    rich('humans', { castle: RANK_STEP, academy: RANK_STEP, barracks: RANK_STEP, forge: RANK_STEP, ...levels })

  it('la grande recherche veut les deux au niveau du palier', () => {
    expect(RANK_BUILDINGS).toEqual(['barracks', 'forge'])
    expect(checkResearch(tier(), 'rank2').ok).toBe(true)
    expect(checkResearch(tier({ forge: RANK_STEP - 1 }), 'rank2')).toEqual({ ok: false, reason: `Nécessite la Forge niveau ${RANK_STEP}` })
    expect(checkResearch(tier({ barracks: RANK_STEP - 1 }), 'rank2')).toEqual({
      ok: false,
      reason: `Nécessite la Caserne niveau ${RANK_STEP}`,
    })
  })

  it('un rang ouvert avant la Forge le reste : on l’entraîne, et le Château continue', () => {
    const game = tier({ forge: 0 })
    const open = { ...game, techs: { ...game.techs, rank2: 1 } }
    expect(checkTraining(open, 'warrior2', 1).ok).toBe(true)
    expect(checkUpgrade(open, 'castle').ok).toBe(true)
  })
})

describe('une partie d’avant la Forge', () => {
  it('se retrouve entière, sans armes ni armures', () => {
    const game = rich('orcs', { castle: 12 })
    const {
      gear: _gear,
      crafting: _crafting,
      ...old
    } = JSON.parse(JSON.stringify({ ...game, techs: { ...game.techs, forge: 3, rank2: 1 } }))
    delete old.levels.forge
    const back = restoreState(old)!
    expect(back.gear).toEqual(noGear())
    expect(back.crafting).toBeNull()
    expect(back.levels).toMatchObject({ castle: 12, forge: 0 })
    expect(back.techs).toMatchObject({ forge: 3, rank2: 1 })
  })

  it('garde ce que l’autre mise à jour (les raids arrêtés par la guilde) y avait mis, et l’inverse', () => {
    const rescue = { at: T0, kind: 'wolves', level: 2, assault: false, by: [{ account: 7, name: 'Morgane', tag: 'LYS' }] }
    const both = JSON.parse(JSON.stringify({ ...rich('elves', { forge: 9 }), gear: allGear(2), rescues: [rescue] }))
    expect(restoreState(both)).toMatchObject({ gear: allGear(2), rescues: [rescue] })
    const { gear: _gear, crafting: _crafting, ...beforeForge } = both
    expect(restoreState(beforeForge)).toMatchObject({ gear: noGear(), crafting: null, rescues: [rescue] })
    const { rescues: _rescues, ...beforeRescues } = both
    expect(restoreState(beforeRescues)).toMatchObject({ gear: allGear(2), rescues: [] })
    const { rescues: _none, ...beforeBoth } = beforeForge
    expect(restoreState(beforeBoth)).toMatchObject({ gear: noGear(), crafting: null, rescues: [] })
  })

  it('des pièces abîmées repartent de zéro, sans perdre la partie', () => {
    const started = startCrafting({ ...rich('orcs', { forge: 9 }), gear: allGear(2) }, 'archer', 'weapon', T0)
    expect(restoreState(JSON.parse(JSON.stringify(started)))).toMatchObject({ gear: allGear(2), crafting: started.crafting })
    const damaged = {
      ...started,
      gear: { warrior: { weapon: 'x', armor: 999 }, archer: null },
      crafting: { family: 'archer', piece: 'nez' },
    }
    const back = restoreState(JSON.parse(JSON.stringify(damaged)))!
    expect(back.gear).toEqual({ ...noGear(), warrior: { weapon: 0, armor: GEAR_MAX_LEVEL } })
    expect(back.crafting).toBeNull()
  })
})

describe('ce que la Forge change au combat', () => {
  it('une arme ajoute de l’attaque et une armure de la vie, à sa famille seulement', () => {
    const game = { ...rich('humans'), gear: { ...noGear(), archer: { weapon: 2, armor: 3 } } }
    expect(forgedFamily(game, 'archer').attack).toBeCloseTo(2 * GEAR_POWER)
    expect(forgedFamily(game, 'rider').attack).toBe(0)
    expect(gearHealth(game)).toEqual({ warrior: 0, archer: 3 * GEAR_POWER, rider: 0, mage: 0 })
  })

  /** Une armée d'un peuple, dans une grande cité, avec ses pièces. */
  function side(race: RaceId, troops: Parameters<typeof armyOf>[0], gear: Gear): GameState {
    const base = rich(race, { castle: 10 })
    const army: FieldArmy = {
      id: 1,
      troops: armyOf(troops),
      position: { ...base.city },
      order: null,
      status: 'idle',
      load: {},
      hero: null,
      dragon: false,
      keys: [],
      fought: [],
      escaped: [],
      outrun: null,
      plan: [],
      mana: { points: {}, at: T0 },
      war: null,
      post: null,
      wounded: emptyArmy(),
      supplies: { bandages: 0, rations: 0 },
      rest: null,
      rally: null,
      duel: null,
    }
    return { ...base, gear, armies: [army] }
  }
  /** La bataille entre deux armées de joueurs, sans hasard : ce que l'attaquant inflige à la première manche, et l'issue. */
  function battle(attacker: GameState, defender: GameState) {
    const war = { id: 1 } as NonNullable<FieldArmy['war']>
    const ready = { ...attacker, armies: attacker.armies.map((army) => ({ ...army, war })) }
    const { attack } = withoutLuck(() => assaultPost(ready, 1, [{ state: defender, army: 1, player: PLAYER }], T0))
    return { dealt: attack.rounds[0].dealt, taken: attack.rounds[0].taken, outcome: attack.outcome }
  }

  it('entre joueurs, l’armée équipée bat la même armée sans équipement, qu’elle attaque ou qu’elle défende', () => {
    const troops = { warrior: 100, archer: 100 }
    const forged = side('humans', troops, allGear(5))
    const bare = side('humans', troops, noGear())
    expect(battle(forged, bare).outcome).toBe('victory')
    expect(battle(bare, forged).outcome).not.toBe('victory')
  })

  it('les lances des Humains : le deuxième rang frappe derrière un premier rang plein, et pas au-delà', () => {
    const width = frontRank(rich('humans', { castle: 10 }))
    const foe = side('elves', { warrior: 100_000 }, noGear())
    const dealt = (warriors: number, gear: Gear) => battle(side('humans', { warrior: warriors }, gear), foe).dealt
    // Sans les lances, seul le premier rang compte.
    expect(dealt(2 * width, noGear())).toBeCloseTo(dealt(width, noGear()))
    const spears = allGear(5, 0)
    const { reach } = forgedFamily(side('humans', {}, spears), 'warrior')
    expect(reach).toBeGreaterThan(0)
    expect(dealt(2 * width, spears) / dealt(width, spears)).toBeCloseTo(1 + reach)
    expect(dealt(3 * width, spears)).toBeCloseTo(dealt(2 * width, spears))
  })

  it('les critiques des Orcs sont plus fréquents et plus forts', () => {
    const stats = { defense: 0, resistance: 0, magic: false, speed: 2, precision: 1, dodge: 0, critical: 0.1 } as never
    const orc = forgedFamily({ ...rich('orcs'), gear: allGear(5) }, 'archer').stats(stats)
    expect(orc.critical).toBeGreaterThan(0.1)
    expect(orc.criticalPower).toBeGreaterThan(CRITICAL_POWER)
    const troops = { archer: 100 }
    const foe = side('elves', troops, noGear())
    // À armes égales, l'archer orc fait plus mal que celui d'un peuple dont le savoir-faire est dans l'armure.
    expect(battle(side('orcs', troops, allGear(5, 0)), foe).dealt).toBeGreaterThan(
      battle(side('dwarves', troops, allGear(5, 0)), foe).dealt,
    )
  })

  it('l’acier des Nains arrête mieux les coups', () => {
    const troops = { warrior: 100 }
    const foe = side('elves', troops, noGear())
    expect(battle(side('dwarves', troops, allGear(0, 5)), foe).taken).toBeLessThan(battle(side('humans', troops, allGear(0, 5)), foe).taken)
  })

  it('chaque savoir-faire vient avec les premiers niveaux de ses pièces, et ne touche que ses familles', () => {
    for (const { id } of RACES) {
      const { families, piece } = SPECIALTIES[id]
      const plain = { ...rich(id), gear: piece === 'weapon' ? allGear(0, 5) : allGear(5, 0) }
      for (const family of FAMILIES) {
        const { edge, reach } = forgedFamily(plain, family)
        expect({ edge, reach }, `${id} ${family}`).toEqual({ edge: 1, reach: 0 })
      }
      expect(families.length).toBeGreaterThan(0)
    }
    const elves = { ...rich('elves'), gear: allGear(5) }
    expect(forgedFamily(elves, 'archer').edge).toBeGreaterThan(1)
    expect(forgedFamily(elves, 'warrior').edge).toBe(1)
  })
})
