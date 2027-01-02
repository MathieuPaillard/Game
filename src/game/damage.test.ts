import { describe, expect, it } from 'vitest'
import {
  CASTLE_MIN_CONDITION,
  DAMAGE_DAY_HOURS,
  DAMAGE_DAY_MAX,
  NATURAL_REPAIR_PER_HOUR,
  PLUNDER_DAMAGE,
  PLUNDER_MIN_CONDITION,
  PLUNDERED_BUILDINGS,
  RAID_SPEED,
  REPELLED_MIN_CONDITION,
  REPELLED_WALL_DAMAGE,
  RESOURCE_IDS,
  SOUND_DEFENSE,
  WALL_GUARD,
  WALL_GUARDS_PER_LEVEL,
  type Army,
  type BuildingId,
} from './config.ts'
import { parseAction, performAction } from './actions.ts'
import { raidGatesAround } from './geography.ts'
import { cityFighter } from './melee.ts'
import {
  advance,
  armyOf,
  checkRepair,
  conditionOf,
  constructionOf,
  damageCity,
  damageScale,
  defenseShare,
  distance,
  finishNow,
  fullMana,
  netPerHour,
  newGame,
  outputShare,
  productionPerHour,
  protectedAmount,
  repairable,
  repairCost,
  repairDuration,
  repairOf,
  setTrial,
  startRepair,
  startUpgrade,
  timeUntilFamine,
  upkeepPerHour,
  wallGuards,
  wallHealthBonus,
  type Condition,
  type ConditionId,
  type GameState,
  type Monsters,
} from './rules.ts'
import { restoreState } from './save.ts'

const T0 = Date.UTC(2026, 0, 1)
const HOUR = 3_600_000
const LEVELS: Partial<Record<BuildingId, number>> = {
  castle: 12,
  farm: 10,
  sawmill: 9,
  quarry: 9,
  goldMine: 8,
  manaWell: 8,
  barracks: 10,
  walls: 10,
  warehouse: 6,
  academy: 9,
}

/** Une cité où rien d'autre ne se passe : ni bande, ni camp, ni gisement, ni raid, ni grand assaut. */
function city(levels = LEVELS, troops: Partial<Army> = {}, seed = T0): GameState {
  const game = newGame('humans', T0, seed)
  return {
    ...game,
    levels: { ...game.levels, ...levels },
    resources: { food: 1e7, wood: 1e7, stone: 1e7, gold: 1e7, mana: 1e7 },
    troops: armyOf(troops),
    bands: [],
    camps: [],
    nodes: [],
    encampments: {},
    nextBandAt: null,
    nextCampAt: null,
    nextNodeAt: null,
    nextRaidAt: null,
    // Pas de grand assaut non plus.
    assaultAt: T0 + 5000 * HOUR,
  }
}

/** Un état, abîmé à l'heure de la partie. */
function worn(value: number, at = T0): Condition {
  return { value, at, repair: null, day: { floor: 0, until: at } }
}

function withWear(game: GameState, values: Partial<Record<ConditionId, number>>): GameState {
  const conditions = { ...game.conditions }
  for (const [id, value] of Object.entries(values) as [ConditionId, number][]) conditions[id] = worn(value, game.updatedAt)
  return { ...game, conditions }
}

/** La cité, avec un raid à une seconde de ses portes. */
function raided(game: GameState, monsters: Monsters): GameState {
  const home = raidGatesAround(game.city)[0]
  const raid = {
    id: game.nextId,
    kind: 'trolls' as const,
    level: 1,
    home,
    monsters,
    phase: distance(home, game.city) - RAID_SPEED,
    since: game.updatedAt,
    direction: 1 as const,
    raid: true,
    encampment: null,
    still: false,
    chase: null,
    regroupUntil: null,
    goal: { ...game.city },
    mana: fullMana<never>(game.updatedAt),
    invasion: null,
    assault: false,
    growth: 1,
  }
  return { ...game, bands: [raid], nextId: game.nextId + 1 }
}

/** La partie juste après son siège. */
function afterSiege(game: GameState): GameState {
  for (let t = T0 + 1000; t < T0 + 2 * HOUR; t += 1000) {
    game = advance(game, t)
    if (game.reports.length > 0) return game
  }
  throw new Error('Le siège ne finit pas')
}

describe('ce que change l’état', () => {
  it('les murs et la garnison défendent à 125 % au-dessus de 80, à 100 % jusqu’à 50, puis de moins en moins, jusqu’à 50 %', () => {
    expect([100, 80.5].map(defenseShare)).toEqual([SOUND_DEFENSE, SOUND_DEFENSE])
    expect([80, 65, 50].map(defenseShare)).toEqual([1, 1, 1])
    expect(defenseShare(25)).toBeCloseTo(0.75)
    expect(defenseShare(0)).toBe(0.5)
  })

  it('les murs jouent sur leurs gardes et sur le bonus de vie ; la garnison, sur la vie des troupes ; rien ne compte deux fois', () => {
    const game = city(LEVELS, { warrior: 100 })
    const fighter = (walls: number, garrison: number) => cityFighter(withWear(game, { walls, garrison }), T0)
    const bonus = wallHealthBonus(10)
    const plain = fighter(65, 65)
    expect(plain.siege?.guards).toBe(10 * WALL_GUARDS_PER_LEVEL)
    expect(plain.healthFactor).toBeCloseTo(1 + bonus)
    const walls = fighter(0, 65)
    expect(walls.siege).toEqual({ guards: 5 * WALL_GUARDS_PER_LEVEL, guardHealth: 5 * WALL_GUARDS_PER_LEVEL * WALL_GUARD.health })
    expect(walls.healthFactor).toBeCloseTo(1 + bonus / 2)
    const garrison = fighter(65, 0)
    expect(garrison.siege).toEqual(plain.siege)
    expect(garrison.healthFactor).toBeCloseTo((1 + bonus) / 2)
    const sound = cityFighter(game, T0)
    expect(sound.siege?.guards).toBe(10 * WALL_GUARDS_PER_LEVEL * SOUND_DEFENSE)
    expect(sound.healthFactor).toBeCloseTo((1 + bonus * SOUND_DEFENSE) * SOUND_DEFENSE)
  })

  it('le Golem de garde et le dragon ne dépendent pas de l’état de la garnison', () => {
    const dragon = { stage: 'grown' as const, hatchAt: null, xp: 0, restUntil: null, nature: 'scale' as const }
    const game: GameState = { ...city({ ...LEVELS, dragonRoost: 3 }), dragon, spells: [{ spell: 'golem', endsAt: T0 + HOUR }] }
    const sound = cityFighter(withWear(game, { garrison: 100 }), T0)
    const ruined = cityFighter(withWear(game, { garrison: 0 }), T0)
    expect(sound.siege?.golem).toBeDefined()
    expect(ruined.siege).toEqual(sound.siege)
    expect(ruined.dragon).toEqual(sound.dragon)
  })

  it('un bâtiment abîmé produit moins, normalement au-dessus de 80, la moitié à 0 ; l’Entrepôt protège un peu moins', () => {
    expect([100, 80].map(outputShare)).toEqual([1, 1])
    expect(outputShare(40)).toBeCloseTo(0.75)
    expect(outputShare(0)).toBe(0.5)
    const game = city()
    const whole = productionPerHour(game)
    const hurt = productionPerHour(withWear(game, { farm: 0, sawmill: 85 }))
    expect(hurt.food).toBeCloseTo(whole.food / 2)
    expect(hurt.wood).toBe(whole.wood)
    expect(protectedAmount(withWear(game, { warehouse: 0 }))).toBeCloseTo(protectedAmount(game) * 0.75, -1)
  })
})

describe('les dégâts d’un assaut', () => {
  it('repoussé, seuls les murs souffrent, de 5 à 15 selon la dureté ; ils ne descendent pas sous 50', () => {
    const game = city()
    const walls = (hurt: number) => damageCity(game, false, hurt, 'a', T0)
    expect(walls(0).damage).toEqual([{ id: 'walls', from: 100, to: 100 - REPELLED_WALL_DAMAGE.easy }])
    expect(walls(0.5).damage[0].to).toBe(90)
    expect(walls(1).damage[0].to).toBe(100 - REPELLED_WALL_DAMAGE.hard)
    expect(Object.keys(walls(1).state.conditions)).toEqual(['walls'])
    const tired = withWear(game, { walls: 52 })
    expect(conditionOf(damageCity(tired, false, 1, 'a', T0).state, 'walls')).toBe(REPELLED_MIN_CONDITION)
    expect(damageCity(withWear(game, { walls: 40 }), false, 1, 'a', T0).damage).toEqual([])
    // Sans Remparts, rien à abîmer.
    expect(damageCity(city({ castle: 12 }), false, 1, 'a', T0).damage).toEqual([])
  })

  it('pillée : murs −40, garnison −30, et trois bâtiments construits tirés au sort −25, toujours les mêmes', () => {
    const game = city()
    const { damage } = damageCity(game, true, 1, 'a', T0)
    expect(damage.slice(0, 2)).toEqual([
      { id: 'walls', from: 100, to: 100 - PLUNDER_DAMAGE.walls },
      { id: 'garrison', from: 100, to: 100 - PLUNDER_DAMAGE.garrison },
    ])
    const hit = damage.slice(2)
    expect(new Set(hit.map((one) => one.id)).size).toBe(PLUNDERED_BUILDINGS)
    for (const { id, to } of hit) {
      expect(to).toBe(100 - PLUNDER_DAMAGE.building)
      expect(id).not.toBe('walls')
      expect(game.levels[id as BuildingId]).toBeGreaterThan(0)
    }
    expect(damageCity(game, true, 1, 'a', T0).damage).toEqual(damage)
    const draws = Array.from({ length: 30 }, (_, i) => damageCity(game, true, 1, `a${i}`, T0).damage[2].id)
    expect(new Set(draws).size).toBeGreaterThan(4)
  })

  it('un vrai siège, repoussé ou perdu, laisse ses dégâts dans la partie et dans son rapport', () => {
    const won = afterSiege(raided(city(LEVELS, { warrior: 500 }), { goblin: 5 }))
    expect(won.reports[0].outcome).toBe('victory')
    const [walls, ...others] = won.reports[0].siege!.damage!
    expect(others).toEqual([])
    expect(walls.id).toBe('walls')
    expect(walls.from - walls.to).toBeGreaterThanOrEqual(5)
    expect(walls.from - walls.to).toBeLessThanOrEqual(15)
    expect(conditionOf(won, 'walls')).toBeCloseTo(walls.to)
    const lost = afterSiege(raided(city(), { troll: 50_000 }))
    expect(lost.reports[0].outcome).toBe('defeat')
    expect(lost.reports[0].siege!.damage).toHaveLength(2 + PLUNDERED_BUILDINGS)
    for (const { id, to } of lost.reports[0].siege!.damage!) expect(conditionOf(lost, id)).toBeCloseTo(to)
  })

  it('un débutant est à peine touché : un premier pillage ne réduit aucune production', () => {
    expect(damageScale(3)).toBeCloseTo(0.3)
    expect(damageScale(10)).toBe(1)
    expect(damageScale(40)).toBe(1)
    const game = city({ castle: 3, farm: 3, sawmill: 3, quarry: 3, walls: 2 })
    const after = damageCity(game, true, 1, 'a', T0).state
    expect(productionPerHour(after)).toEqual(productionPerHour(game))
    expect(defenseShare(conditionOf(after, 'walls'))).toBe(SOUND_DEFENSE)
  })

  it('le Château ne descend jamais sous 50, et rien d’autre sous le plancher d’un pillage', () => {
    let game = city({ castle: 12, walls: 5 })
    // Vingt pillages, un par jour : tout y passe.
    for (let day = 0; day < 20; day++) {
      game = damageCity(game, true, 1, `jour ${day}`, T0 + day * DAMAGE_DAY_HOURS * HOUR).state
      const at = T0 + day * DAMAGE_DAY_HOURS * HOUR
      expect(conditionOf(game, 'castle', at)).toBeGreaterThanOrEqual(CASTLE_MIN_CONDITION)
      for (const id of Object.keys(game.conditions) as ConditionId[]) {
        expect(conditionOf(game, id, at)).toBeGreaterThanOrEqual(PLUNDER_MIN_CONDITION)
      }
    }
    expect(game.conditions.castle).toBeDefined()
  })

  it('en une journée, rien ne perd plus de 50 points, quel que soit le nombre des assauts', () => {
    let game = city()
    for (let i = 0; i < 12; i++) game = damageCity(game, true, 1, `a${i}`, T0 + i * 1000).state
    for (const id of Object.keys(game.conditions) as ConditionId[]) {
      expect(conditionOf(game, id, T0 + 12_000)).toBeGreaterThanOrEqual(100 - DAMAGE_DAY_MAX)
    }
    expect(defenseShare(conditionOf(game, 'walls', T0 + 12_000))).toBe(1)
    // Ni plus de trois bâtiments en tout : les pillages suivants n'abîment que les murs et la garnison.
    expect(Object.keys(game.conditions)).toHaveLength(2 + PLUNDERED_BUILDINGS)
    // Le lendemain, un nouvel assaut peut aller plus loin.
    const next = T0 + DAMAGE_DAY_HOURS * HOUR
    expect(conditionOf(damageCity(game, true, 1, 'b', next).state, 'walls', next)).toBeLessThan(50)
  })

  it('aucune durée ne change : chantier, recherche, entraînement, soins, sort et fabrication', () => {
    const until = (hours: number) => T0 + hours * HOUR
    const game: GameState = {
      ...startUpgrade(city(), 'farm', T0),
      research: { tech: 'agriculture', targetLevel: 1, startedAt: T0, endsAt: until(5) },
      trainings: [{ unit: 'warrior', count: 5, startedAt: T0, endsAt: until(6) }],
      healing: { startedAt: T0, healed: 0, groups: [{ unit: 'archer', count: 3, startedAt: T0, endsAt: until(7) }] },
      crafting: { family: 'warrior', piece: 'weapon', targetLevel: 1, startedAt: T0, endsAt: until(8) },
      spells: [{ spell: 'harvest', endsAt: until(9) }],
    }
    const lost = afterSiege(raided(game, { troll: 50_000 }))
    expect(lost.reports[0].outcome).toBe('defeat')
    for (const field of ['research', 'trainings', 'healing', 'crafting', 'spells', 'constructions'] as const) {
      expect(lost[field], field).toEqual(game[field])
    }
  })
})

describe('la réparation', () => {
  it('sans rien faire, tout remonte lentement jusqu’à 100, et la production revient', () => {
    const game = withWear(city(), { farm: 40 })
    expect(conditionOf(game, 'farm', T0 + 10 * HOUR)).toBeCloseTo(40 + 10 * NATURAL_REPAIR_PER_HOUR)
    const healed = advance(game, T0 + (60 / NATURAL_REPAIR_PER_HOUR) * HOUR)
    expect(conditionOf(healed, 'farm')).toBe(100)
    expect(productionPerHour(healed)).toEqual(productionPerHour(city()))
  })

  it('payée, elle coûte du bois et de la pierre, a sa propre barre, et n’occupe pas de chantier', () => {
    const game = withWear(city(), { farm: 40, walls: 60 })
    const cost = repairCost(game, ['farm'])
    expect(Object.keys(cost)).toEqual(['wood', 'stone'])
    expect(cost.wood).toBeGreaterThan(0)
    expect(cost.wood).toBe(cost.stone)
    const started = startRepair(game, 'farm', T0)
    expect(started.resources.wood).toBe(game.resources.wood - cost.wood!)
    expect(started.resources.stone).toBe(game.resources.stone - cost.stone!)
    expect(started.constructions).toEqual([])
    const repair = repairOf(started, 'farm')!
    expect(repair.endsAt - T0).toBe(repairDuration(game, 'farm'))
    expect(repair.endsAt - T0).toBeLessThan(HOUR)
    expect(conditionOf(started, 'farm', (T0 + repair.endsAt) / 2)).toBeCloseTo(70)
    const done = advance(started, repair.endsAt)
    expect(conditionOf(done, 'farm')).toBe(100)
    expect(repairOf(done, 'farm')).toBeNull()
    expect(conditionOf(done, 'walls')).toBeLessThan(61)
    // En même temps qu'une amélioration du même bâtiment.
    const both = startUpgrade(started, 'farm', T0)
    expect(constructionOf(both, 'farm')).toBeDefined()
    expect(repairOf(both, 'farm')).toEqual(repair)
  })

  it('le prix grandit avec les dégâts et le niveau', () => {
    const price = (value: number, level: number) => repairCost(withWear(city({ ...LEVELS, farm: level }), { farm: value }), ['farm']).wood!
    expect(price(20, 10) / price(60, 10)).toBeCloseTo(2, 1)
    expect(price(60, 11)).toBeGreaterThan(price(60, 10))
  })

  it('« Tout réparer » paie tout d’un coup, sauf ce qu’on répare déjà', () => {
    const game = startRepair(withWear(city(), { farm: 40, walls: 60, garrison: 70 }), 'farm', T0)
    expect(repairable(game).sort()).toEqual(['garrison', 'walls'])
    const all = startRepair(game, 'all', T0)
    expect(repairable(all)).toEqual([])
    expect(all.resources.wood).toBe(game.resources.wood - repairCost(game, ['walls', 'garrison']).wood!)
    expect(repairOf(all, 'farm')).toEqual(repairOf(game, 'farm'))
    const healed = advance(all, T0 + 3 * HOUR)
    expect((['farm', 'walls', 'garrison'] as const).map((id) => conditionOf(healed, id))).toEqual([100, 100, 100])
  })

  it('l’ordre est vérifié : rien à réparer, déjà en cours, trop cher, ou inconnu', () => {
    const game = withWear(city(), { farm: 40 })
    expect(checkRepair(game, 'walls')).toMatchObject({ ok: false })
    expect(checkRepair(city(), 'all')).toMatchObject({ ok: false })
    expect(checkRepair(startRepair(game, 'farm', T0), 'farm')).toEqual({ ok: false, reason: 'La réparation est déjà en cours' })
    const poor = { ...game, resources: { ...game.resources, wood: 0 } }
    expect(performAction(poor, { type: 'repair', target: 'farm' }, T0)).toMatchObject({ ok: false, reason: expect.stringMatching(/bois/) })
    expect(performAction(game, { type: 'repair', target: 'all' }, T0).ok).toBe(true)
    expect(parseAction({ type: 'repair', target: 'garrison' })).toEqual({ type: 'repair', target: 'garrison' })
    expect(parseAction({ type: 'repair', target: 'all' })).toEqual({ type: 'repair', target: 'all' })
    expect(parseAction({ type: 'repair', target: 'lune' })).toBeNull()
    expect(parseAction({ type: 'repair' })).toBeNull()
  })

  it('un assaut pendant une réparation ne la retarde pas : elle rend ce qui était payé, sauf les nouveaux dégâts', () => {
    const started = startRepair(withWear(city(), { walls: 60 }), 'walls', T0)
    const { endsAt } = repairOf(started, 'walls')!
    const half = advance(started, (T0 + endsAt) / 2)
    expect(conditionOf(half, 'walls')).toBeCloseTo(80)
    const hit = damageCity(half, false, 0.5, 'a', half.updatedAt).state
    expect(conditionOf(hit, 'walls')).toBeCloseTo(70)
    expect(repairOf(hit, 'walls')!.endsAt).toBe(endsAt)
    expect(conditionOf(advance(hit, endsAt), 'walls')).toBeCloseTo(90)
  })

  it('le mode d’essai termine aussi les réparations', () => {
    const game = setTrial(startRepair(withWear(city(), { farm: 40 }), 'farm', T0), true, T0)
    const done = finishNow(game, T0 + 1000)
    expect(conditionOf(done, 'farm')).toBe(100)
    expect(repairOf(done, 'farm')).toBeNull()
  })
})

describe('un pas ou mille', () => {
  const steps = (game: GameState, end: number, step: number) => {
    let stepped = game
    for (let t = game.updatedAt + step; t < end; t += step) stepped = advance(stepped, t)
    return advance(stepped, end)
  }

  it('la production compte juste pendant que l’état remonte, seul ou réparé', () => {
    const hurt = withWear(city(), { farm: 30, sawmill: 70, quarry: 79, goldMine: 0 })
    const game = startRepair(hurt, 'goldMine', T0)
    const end = T0 + 200 * HOUR
    const once = advance(game, end)
    const many = steps(game, end, 701_000)
    expect(many.conditions).toEqual(once.conditions)
    for (const id of RESOURCE_IDS) expect(many.resources[id] / once.resources[id]).toBeCloseTo(1, 9)
    // La Ferme met 100 h à revenir de 30 à 80 : elle a produit, tout ce temps, la moyenne des deux bouts.
    const whole = productionPerHour(city()).food
    const part = advance(game, T0 + 100 * HOUR).resources.food - game.resources.food
    expect(part / (whole * 100)).toBeCloseTo((outputShare(30) + 1) / 2, 9)
  })

  it('une famine qui finit quand les fermes sont réparées compte juste aussi', () => {
    const base = withWear(city({ ...LEVELS, farm: 10 }), { farm: 0 })
    // Assez de troupes pour manger plus que la Ferme abîmée, et moins que la Ferme intacte.
    const whole = productionPerHour(city()).food
    const each = upkeepPerHour({ ...base, troops: armyOf({ warrior: 1000 }) }) / 1000
    const game = { ...base, troops: armyOf({ warrior: Math.floor((whole * 0.75) / each) }), resources: { ...base.resources, food: 9000 } }
    expect(netPerHour(game).food).toBeLessThan(0)
    const famine = timeUntilFamine(game)!
    expect(advance(game, T0 + famine - 60_000).resources.food).toBeGreaterThan(0)
    expect(advance(game, T0 + famine + 60_000).resources.food).toBe(0)
    const end = T0 + 170 * HOUR
    const once = advance(game, end)
    expect(once.resources.food).toBeGreaterThan(0)
    expect(steps(game, end, 613_000).resources.food / once.resources.food).toBeCloseTo(1, 9)
    // Avec de quoi tenir, la faim ne vient jamais.
    expect(timeUntilFamine({ ...game, resources: { ...game.resources, food: 1e7 } })).toBeNull()
  })

  it('les sièges d’une absence laissent les mêmes dégâts, d’un coup ou pas à pas, ou repris d’une sauvegarde', () => {
    const game = { ...city({ ...LEVELS, castle: 8 }, { warrior: 300, archer: 200 }), nextRaidAt: T0 + 60_000 }
    const end = T0 + 6 * HOUR
    const once = advance(game, end)
    expect(once.reports.filter((report) => report.siege).length).toBeGreaterThan(1)
    expect(Object.keys(once.conditions).length).toBeGreaterThan(0)
    const many = steps(game, end, 7000)
    expect(many.conditions).toEqual(once.conditions)
    expect(many.reports).toEqual(once.reports)
    const half = restoreState(JSON.parse(JSON.stringify(advance(game, T0 + 3 * HOUR))))!
    expect(advance(half, end).conditions).toEqual(once.conditions)
  }, 60_000)
})

describe('la sauvegarde', () => {
  it('une partie d’avant est intacte ; un état gardé se relit, un état abîmé redevient intact', () => {
    const game = city()
    const { conditions: _conditions, ...old } = game
    expect(restoreState(JSON.parse(JSON.stringify(old)))?.conditions).toEqual({})
    const kept = startRepair(withWear(game, { farm: 40, garrison: 70 }), 'farm', T0)
    expect(restoreState(JSON.parse(JSON.stringify(kept)))?.conditions).toEqual(kept.conditions)
    const broken = { ...game, conditions: { farm: { value: 'x' }, lune: worn(3), walls: { ...worn(50), day: null }, garrison: worn(60) } }
    expect(restoreState(JSON.parse(JSON.stringify(broken)))?.conditions).toEqual({ garrison: worn(60) })
  })

  it('un rapport de siège garde ses dégâts', () => {
    const lost = afterSiege(raided(city(), { troll: 50_000 }))
    const back = restoreState(JSON.parse(JSON.stringify(lost)))!
    expect(back.reports[0].siege).toEqual(lost.reports[0].siege)
  })
})

it('les gardes suivent l’état des murs', () => {
  const game = city()
  expect(wallGuards(withWear(game, { walls: 25 }))).toBe(Math.floor(10 * WALL_GUARDS_PER_LEVEL * 0.75))
})
