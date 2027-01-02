// Les boss : où ils vivent, leurs pouvoirs, leurs blessures, et ce qu'ils laissent aux héros.

import { describe, expect, it } from 'vitest'
import { BOSSES, BOSS_PARTS, BOSS_SPEED, MAP_SIZE, type Army, type BossId } from './config.ts'
import { bossBlocksNear, bossLairsAt, HYDRA_BLOCK, regionAt } from './geography.ts'
import {
  advance,
  armyOf,
  bandPosition,
  distance,
  bandMonsters,
  bossOf,
  bossSpot,
  commonBand,
  getMonster,
  heroAttributes,
  monsterId,
  newBand,
  newGame,
  noAttributes,
  orderArmy,
  rallyGoal,
  recruitHero,
  startMarch,
  studyBoss,
  type FoeFighter,
  type GameState,
} from './rules.ts'
import { noteBosses } from './bossNotes.ts'

const T0 = Date.UTC(2027, 0, 2)
const SECOND = 1000
const MIDDLE = { x: MAP_SIZE / 2, y: MAP_SIZE / 2 }
const BOSS = 900

/** Une partie où une armée menée par Ysolde arrive sur ce boss, à qui il reste `parts` parts de vie. */
function against(boss: BossId, troops: Partial<Army>, parts = BOSS_PARTS): GameState {
  const base = recruitHero(
    {
      ...newGame('humans', T0),
      levels: { ...newGame('humans', T0).levels, castle: 10 },
      resources: { food: 1e9, wood: 1e9, stone: 1e9, gold: 1e9, mana: 1e9 },
    },
    'ysolde',
    T0,
  )
  const home = { x: base.city.x + 700, y: base.city.y }
  const band = { ...newBand(BOSS, boss, 1, home, bandMonsters(boss, 1), 1, T0), still: true, monsters: { [boss]: parts } }
  const quiet = {
    bands: [band],
    camps: [],
    nodes: [],
    nextBandAt: null,
    nextNodeAt: null,
    nextCampAt: null,
    nextRaidAt: null,
    nextId: 1000,
  }
  const ready = { ...base, ...quiet, troops: armyOf({ warrior: 10 }) }
  const sent = startMarch(ready, { type: 'band', band: BOSS }, armyOf({ warrior: 10 }), T0, 'ysolde')
  return { ...sent, armies: [{ ...sent.armies[0], troops: armyOf(troops), position: { x: home.x + 20, y: home.y } }] }
}

/** Seconde par seconde, jusqu'à ce que `done` : la partie à ce moment. */
function until(game: GameState, done: (game: GameState) => boolean, limit = 900): GameState {
  let next = game
  for (let i = 0; i < limit && !done(next); i++) next = advance(next, next.updatedAt + SECOND)
  expect(done(next)).toBe(true)
  return next
}

const foe = (game: GameState): FoeFighter => game.battles[0].foes[0]
const round = (n: number) => (game: GameState) => game.battles[0]?.round === n
const life = (game: GameState, boss: BossId) => foe(game).health[boss]! / getMonster(boss).health

describe('les boss sur la carte', () => {
  const all = bossBlocksNear(MIDDLE, MAP_SIZE).flatMap((block) => commonBand(monsterId(bossSpot(block), 0), T0) ?? [])

  it('chacun vit sur ses terres, au complet ; l’Hydre est seule, au centre', () => {
    const of = (id: BossId) => all.filter((band) => band.kind === id)
    for (const { id } of BOSSES) expect(of(id).length).toBeGreaterThan(0)
    expect(of('hydra')).toHaveLength(1)
    for (const { home } of of('titanBoar')) expect(regionAt(home).zone).toBe(1)
    for (const { home } of of('spiderQueen')) expect(regionAt(home).region.terrain).not.toBe('hills')
    for (const { home } of of('stoneColossus')) expect(regionAt(home).region.terrain).not.toBe('forest')
    for (const band of all)
      expect(band).toMatchObject({ still: false, level: bossOf(band.kind)!.level, monsters: { [band.kind]: BOSS_PARTS } })
  })

  it('vaincu, il revient à une autre place', () => {
    const block = bossBlocksNear(MIDDLE, MAP_SIZE).find((one) => bossLairsAt(one).length > 5)!
    const homes = [0, 1, 2, 3, 4].map((times) => JSON.stringify(commonBand(monsterId(bossSpot(block), times), T0)!.home))
    expect(new Set(homes).size).toBeGreaterThan(2)
  })
})

describe('un boss rôde', () => {
  it('à sa guise, d’un pas régulier, sans jamais sauter, et loin de sa place', () => {
    for (const block of [0, 11, 47, HYDRA_BLOCK].flatMap((one) => (commonBand(monsterId(bossSpot(one), 0), T0) ? [one] : []))) {
      const band = commonBand(monsterId(bossSpot(block), 0), T0)!
      const places = Array.from({ length: 600 }, (_, i) => bandPosition(band, T0 + i * SECOND))
      for (let i = 1; i < places.length; i++) expect(distance(places[i], places[i - 1])).toBeLessThanOrEqual(BOSS_SPEED + 1e-6)
      expect(Math.max(...places.map((place) => distance(place, places[0])))).toBeGreaterThan(200)
    }
  })
})

describe('le carnet des boss', () => {
  const band = { ...newBand(BOSS, 'titanBoar', 1, { x: 100, y: 100 }, { titanBoar: 70 }, 1, T0), still: true }

  it('un boss aperçu y entre sans que l’on sache rien de ses forces ; étudié, on connaît son espèce et sa vie', () => {
    const seen = noteBosses(newGame('humans', T0), [band], T0)
    expect(seen.bossNotes).toEqual([{ id: BOSS, kind: 'titanBoar', place: { x: 100, y: 100 }, seenAt: T0, life: null }])
    expect(seen.bossLore).toEqual([])
    const studied = studyBoss(seen, band, 70, T0 + SECOND)
    expect(studied.bossNotes).toMatchObject([{ life: 70, seenAt: T0 + SECOND }])
    expect(studied.bossLore).toEqual(['titanBoar'])
  })

  it('un combat l’étudie aussi ; vaincu, il n’est plus là', () => {
    const fought = until(against('titanBoar', { warrior: 800, archer: 400 }), round(6))
    const gone = orderArmy(fought, fought.armies[0].id, { type: 'city' }, fought.updatedAt)
    expect(gone.bossLore).toEqual(['titanBoar'])
    expect(gone.bossNotes).toMatchObject([{ id: BOSS, life: gone.bands[0].monsters.titanBoar }])
    const won = until(against('titanBoar', { warrior: 3000 }), (now) => now.battles.length === 0 && now.reports.length > 0)
    expect(won.bossNotes).toMatchObject([{ id: BOSS, gone: true }])
  })
})

describe('le combat contre un boss', () => {
  it('il n’attaque pas une armée qui attend près de lui', () => {
    const game = against('titanBoar', { warrior: 50 })
    const waiting = { ...game, armies: game.armies.map((army) => ({ ...army, order: null, status: 'idle' as const })) }
    expect(advance(waiting, T0 + 60 * SECOND).battles).toEqual([])
  })

  it('un ralliement peut le viser', () => {
    expect(rallyGoal(against('hydra', {}), { type: 'band', band: BOSS })?.name).toBe('Hydre à cinq têtes, niveau 21')
  })

  it('le sanglier charge à la première manche, puis toutes les cinq', () => {
    const game = against('titanBoar', { warrior: 3000 })
    const taken = [1, 2, 6].map((n) => until(game, round(n)).battles[0].allies[0].taken)
    expect(taken[0]).toBeGreaterThan(taken[1] * 1.4)
    expect(taken[2]).toBeGreaterThan(taken[1] * 1.2)
    expect(foe(until(game, round(1))).power).toBe(1)
    expect(foe(until(game, round(4))).power).toBe(1)
  })

  it('la Reine appelle ses petits, qui s’en vont avec elle', () => {
    const game = until(against('spiderQueen', { archer3: 3000, warrior3: 3000 }, 30), round(4))
    expect(foe(game).enemies.spiderling).toBe(20)
    const won = until(game, (now) => now.battles.length === 0)
    expect(won.reports[0].outcome).toBe('victory')
    expect(won.bands).toEqual([])
  })

  it('le Colosse craint la magie bien plus que les flèches', () => {
    const left = (troops: Partial<Army>) => life(until(against('stoneColossus', troops), round(3)), 'stoneColossus')
    const [arrows, spells] = [left({ archer4: 2000 }), left({ mage4: 2000 })]
    expect(BOSS_PARTS - spells).toBeGreaterThan((BOSS_PARTS - arrows) * 3)
  })

  it('les têtes de l’Hydre repoussent quand on la frappe trop faiblement, jamais au-delà de sa vie du début', () => {
    const weak = until(against('hydra', { archer5: 1500 }, 50), round(2))
    expect(foe(weak).power).toBe(2)
    expect(life(weak, 'hydra')).toBeCloseTo(50, 0)
    const strong = until(against('hydra', { mage5: 20_000 }, 50), round(2))
    expect(foe(strong).power).toBeUndefined()
    expect(life(strong, 'hydra')).toBeLessThan(48)
  })
})

describe('ce que laisse un boss', () => {
  it('vaincu : son butin, un objet sûr, et son trophée, une seule fois par héros', () => {
    const before = against('titanBoar', { warrior: 2000, archer: 1000 })
    const won = until(before, (now) => now.battles.length === 0 && now.reports.length > 0)
    const [report] = won.reports
    expect(report).toMatchObject({ outcome: 'victory', loot: { food: 4000, gold: 1000 }, hero: { hero: 'ysolde', trophy: 'titanBoar' } })
    expect(report.items).toMatchObject([{ level: 5 }])
    expect(report.items![0].rarity).not.toBe('common')
    expect(report.hero!.xp).toBe(600)
    const hero = won.heroes[0]
    expect(hero.trophies).toEqual(['titanBoar'])
    const without = heroAttributes({ ...hero, trophies: [] })
    expect(heroAttributes(hero)).toEqual({ ...without, strength: without.strength + 2 })
    expect(heroAttributes({ ...hero, attributes: noAttributes() }).vigor).toBe(without.vigor - hero.attributes.vigor)

    const again = { ...before, heroes: won.heroes }
    const second = until(again, (now) => now.battles.length === 0 && now.reports.length > 0)
    expect(second.reports[0].hero!.trophy).toBeUndefined()
    expect(second.heroes[0].trophies).toEqual(['titanBoar'])
  })

  it('encore debout : il garde ses blessures, et laisse à l’armée qui renonce la part qu’elle lui a prise', () => {
    const fought = until(against('titanBoar', { warrior: 800, archer: 400 }), round(6))
    const army = fought.armies[0].id
    const parts = Math.ceil(life(fought, 'titanBoar') - 1e-9)
    expect(parts).toBeLessThan(BOSS_PARTS)
    const gone = orderArmy(fought, army, { type: 'city' }, fought.updatedAt)
    expect(gone.bands[0].monsters).toEqual({ titanBoar: parts })
    const [report] = gone.reports
    expect(report.outcome).toBe('retreat')
    expect(report.loot.food).toBeGreaterThan(0)
    expect(Math.abs(report.loot.food! - 40 * (BOSS_PARTS - parts))).toBeLessThan(60)
    expect(report.hero!.trophy).toBeUndefined()
  })
})
