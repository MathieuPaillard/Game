import { describe, expect, it } from 'vitest'
import { BUILDINGS, FAMILIES, GEAR_MAX_LEVEL, MAX_LEVEL, MAX_RANK, RESOURCE_IDS, TECHS, UNITS, type UnitId } from './config.ts'
import { restoreState } from './save.ts'
import {
  advance,
  armyOf,
  armyPower,
  buildingPower,
  cityPower,
  dismissTroops,
  dragonPower,
  gearPower,
  getTech,
  getUnit,
  healingDuration,
  heroPower,
  newGame,
  noGear,
  powerDetail,
  recruitHero,
  researchPower,
  startHealing,
  startMarch,
  startUpgrade,
  spiedPower,
  spyCity,
  talentsOf,
  totalPower,
  troopsPower,
  unitPower,
  upgradeDuration,
  type GameState,
  type Hero,
} from './rules.ts'

const T0 = Date.UTC(2026, 0, 1)

/** Une cité riche au Château 10, avec quelques troupes, où rien ne vient de l'extérieur. */
function city(changes: Partial<GameState> = {}): GameState {
  const game = newGame('humans', T0)
  const resources = Object.fromEntries(RESOURCE_IDS.map((id) => [id, 1e12])) as GameState['resources']
  const quiet = { bands: [], nodes: [], camps: [], nextBandAt: null, nextNodeAt: null, nextCampAt: null, nextRaidAt: null }
  return { ...game, ...quiet, resources, levels: { ...game.levels, castle: 10 }, troops: armyOf({ warrior: 30, archer: 20 }), ...changes }
}

describe('ce que vaut chaque chose', () => {
  it('l’étalon : un Guerrier de rang I vaut 10 points', () => {
    expect(unitPower(getUnit('warrior'))).toBe(10)
  })

  it('un rang de plus vaut deux fois plus, aux arrondis près, soigneurs compris', () => {
    for (const unit of UNITS.filter((one) => one.rank < MAX_RANK)) {
      const above = getUnit(`${unit.line}${unit.rank + 1}` as UnitId)
      expect(Math.abs(unitPower(above) - 2 * unitPower(unit))).toBeLessThanOrEqual(1)
    }
  })

  it('rien ne vaut rien au niveau 0, et chaque niveau vaut plus (ou autant) que le précédent', () => {
    expect([buildingPower(0), gearPower(0), dragonPower(0), researchPower(TECHS[0], 0)]).toEqual([0, 0, 0, 0])
    for (let level = 1; level <= MAX_LEVEL; level++) expect(buildingPower(level)).toBeGreaterThan(buildingPower(level - 1))
    for (let level = 1; level <= GEAR_MAX_LEVEL; level++) expect(gearPower(level)).toBeGreaterThan(gearPower(level - 1))
    for (const tech of TECHS) {
      for (let level = 1; level <= tech.maxLevel; level++) {
        expect(researchPower(tech, level)).toBeGreaterThanOrEqual(researchPower(tech, level - 1))
      }
    }
  })

  it('un héros vaut plus avec un niveau, un point d’attribut, un point de talent ou un objet', () => {
    const [hero] = recruitHero(city({ levels: { ...city().levels, barracks: 1 } }), 'ysolde', T0).heroes
    const better: Partial<Hero>[] = [
      { level: hero.level + 1 },
      { attributes: { ...hero.attributes, spirit: 1 } },
      { talents: { [talentsOf(hero.id)[0].id]: 1 } },
      { equipment: { weapon: { id: 1, kind: 'sword', rarity: 'epic', level: 3 } } },
    ]
    for (const change of better) expect(heroPower({ ...hero, ...change })).toBeGreaterThan(heroPower(hero))
  })
})

describe('la puissance du joueur', () => {
  it('le total est la somme de ses composantes, en nombres entiers', () => {
    const game = city({
      levels: { ...city().levels, barracks: 5, academy: 6, forge: 5, dragonRoost: 2 },
      techs: { ...city().techs, agriculture: 4, tools: 2 },
      gear: { ...noGear(), warrior: { weapon: 2, armor: 1 } },
      dragon: { stage: 'grown', hatchAt: null, xp: 0, restUntil: null, nature: 'scale' },
    })
    const full = recruitHero(game, 'ysolde', T0)
    const detail = powerDetail(full)
    for (const points of Object.values(detail)) {
      expect(points).toBeGreaterThan(0)
      expect(Number.isInteger(points)).toBe(true)
    }
    expect(totalPower(full)).toBe(Object.values(detail).reduce((sum, points) => sum + points, 0))
    expect(detail.buildings).toBe(BUILDINGS.reduce((sum, { id }) => sum + buildingPower(full.levels[id]), 0))
    expect(detail.research).toBe(researchPower(getTech('agriculture'), 4) + researchPower(getTech('tools'), 2))
    expect(detail.gear).toBe(gearPower(2) + gearPower(1))
    expect(detail.heroes).toBe(heroPower(full.heroes[0]))
    expect(detail.dragon).toBe(dragonPower(1))
  })

  it('un chantier fini ajoute exactement le gain annoncé', () => {
    const game = city()
    const building = BUILDINGS.find(({ id }) => id === 'farm')!
    const target = game.levels.farm + 1
    const started = startUpgrade(game, 'farm', T0)
    expect(totalPower(started)).toBe(totalPower(game))
    const done = advance(started, T0 + upgradeDuration(game, building, target))
    expect(totalPower(done) - totalPower(game)).toBe(buildingPower(target) - buildingPower(target - 1))
  })

  it('les troupes comptent autant dehors que dans la cité', () => {
    const game = city()
    const away = { type: 'point', x: Math.round(game.city.x + 100), y: Math.round(game.city.y) } as const
    const marching = startMarch(game, away, armyOf({ warrior: 10 }), T0)
    expect(marching.armies).toHaveLength(1)
    expect(marching.troops.warrior).toBe(20)
    expect(powerDetail(marching).troops).toBe(powerDetail(game).troops)
  })

  it('les blessés ne comptent pas, ni pendant leurs soins ; guéris, ils comptent de nouveau', () => {
    const hurt = armyOf({ warrior: 5 })
    const game = city({ levels: { ...city().levels, hospital: 5 }, wounded: hurt })
    const before = powerDetail(game).troops
    expect(before).toBe(troopsPower(game.troops))
    const healing = startHealing(game, hurt, T0)
    expect(powerDetail(healing).troops).toBe(before)
    const healed = advance(healing, T0 + healingDuration(game, hurt))
    expect(powerDetail(healed).troops).toBe(before + troopsPower(hurt))
  })
})

describe('la part publique', () => {
  it('ce sont les bâtiments et les recherches, seulement', () => {
    const game = city({ techs: { ...city().techs, agriculture: 1 } })
    const { buildings, research } = powerDetail(game)
    expect(cityPower(game)).toBe(buildings + research)
    const gear = Object.fromEntries(FAMILIES.map((family) => [family, { weapon: 3, armor: 3 }])) as GameState['gear']
    const stronger = recruitHero(
      {
        ...game,
        levels: { ...game.levels, barracks: 1 },
        gear,
        dragon: { stage: 'grown', hatchAt: null, xp: 0, restUntil: null, nature: 'scale' },
      },
      'ysolde',
      T0,
    )
    expect(cityPower(stronger)).toBe(cityPower(game) + buildingPower(1))
  })

  it('elle ne bouge pas quand des troupes meurent ou s’en vont, alors que le total baisse', () => {
    const game = city()
    const fewer = dismissTroops(game, armyOf({ warrior: 12 }), T0)
    expect(totalPower(fewer)).toBe(totalPower(game) - 12 * unitPower(getUnit('warrior')))
    expect(cityPower(fewer)).toBe(cityPower(game))
    expect(cityPower({ ...game, troops: armyOf() })).toBe(cityPower(game))
  })
})

describe('ce qu’un éclaireur voit de la puissance', () => {
  const total = (game: GameState) => Object.values(spiedPower(game, game.updatedAt)).reduce((sum, points) => sum + points, 0)

  it('tout est là : c’est toute la puissance du joueur', () => {
    const game = recruitHero(city(), 'ysolde', T0)
    expect(total(game)).toBe(totalPower(game))
    expect(spiedPower(game, T0)).toMatchObject({ city: cityPower(game), troops: powerDetail(game).troops })
  })

  it('une armée dehors, son héros et le dragon qu’elle emmène n’y sont pas : seul leur nombre se voit', () => {
    const dragon = { stage: 'grown' as const, hatchAt: null, xp: 0, restUntil: null, nature: 'storm' as const }
    const full = { ...recruitHero(city(), 'ysolde', T0), dragon }
    full.levels = { ...full.levels, dragonRoost: 5 }
    const target = { type: 'point' as const, x: full.city.x + 40, y: full.city.y }
    const sent = startMarch(full, target, armyOf({ warrior: 30 }), T0, 'ysolde', true)
    const gone = armyPower(sent, sent.armies[0])
    expect(gone).toBe(troopsPower(armyOf({ warrior: 30 })) + heroPower(sent.heroes[0]) + dragonPower(1))
    expect(spiedPower(sent, T0)).toMatchObject({ troops: troopsPower(armyOf({ archer: 20 })), heroes: 0, dragon: 0 })
    expect(total(sent)).toBe(totalPower(sent) - gone)
    expect(spyCity(sent, T0)).toMatchObject({ armiesOut: 1, dragon: null })
  })

  it('un dragon blessé, que l’éclaireur ne voit pas, n’y compte pas non plus', () => {
    const resting = { stage: 'grown' as const, hatchAt: null, xp: 0, restUntil: T0 + 1000, nature: 'storm' as const }
    const game = city({ dragon: resting, levels: { ...city().levels, dragonRoost: 5 } })
    expect(spiedPower(game, T0).dragon).toBe(0)
    expect(spyCity(game, T0).dragon).toBeNull()
  })

  it('les vieux rapports, sans puissance, se relisent ; un rapport abîmé est oublié', () => {
    const game = city()
    const { power, ...old } = spyCity(game, T0)
    const report = (id: number, result: object) => ({
      kind: 'scout',
      id,
      at: T0,
      target: { type: 'player', account: 2, name: 'Morgane', tag: null },
      place: { x: 10, y: 10 },
      result,
      found: { places: [], encampments: [] },
    })
    const scoutReports = [report(1, old), report(2, { ...old, power }), report(3, { ...old, power: { ...power, troops: 'x' } })]
    const back = restoreState(JSON.parse(JSON.stringify({ ...game, scoutReports })))!
    expect(back.scoutReports.map((one) => one.id)).toEqual([1, 2])
    expect(back.scoutReports[1]).toMatchObject({ result: { power } })
  })
})
