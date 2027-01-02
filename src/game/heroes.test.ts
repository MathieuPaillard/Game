// Les héros de chaque peuple : qui les recrute, et ce que font leurs compétences au combat.

import { describe, expect, it } from 'vitest'
import { BOSS_PARTS, HEROES, MANA_MAX, RACES, RAGE_MAX, type Army, type HeroId, type RaceId } from './config.ts'
import {
  advance,
  armyOf,
  armySize,
  bandMonsters,
  checkRecruit,
  getMonster,
  heroesOf,
  newBand,
  newGame,
  noAttributes,
  startMarch,
  type Battle,
  type GameState,
  type Hero,
} from './rules.ts'

const T0 = Date.UTC(2027, 0, 2)
const SECOND = 1000
const veteran = (id: HeroId): Hero => ({
  id,
  level: 10,
  xp: 0,
  talents: {},
  attributes: noAttributes(),
  restUntil: null,
  equipment: {},
  formation: null,
  trophies: [],
})
const rich = (race: RaceId): GameState => {
  const game = newGame(race, T0)
  return { ...game, levels: { ...game.levels, castle: 10 }, resources: { food: 1e9, wood: 1e9, stone: 1e9, gold: 1e9, mana: 1e9 } }
}

/** L'armée de ce héros (ou d'une armée sans héros) au contact d'un colosse, sa rage déjà pleine ou vide. */
function facing(id: HeroId, troops: Partial<Army>, rage = RAGE_MAX): GameState {
  const base = { ...rich(HEROES.find((hero) => hero.id === id)!.race), heroes: [veteran(id)] }
  const home = { x: base.city.x + 700, y: base.city.y }
  const boss = { ...newBand(900, 'stoneColossus', 1, home, bandMonsters('stoneColossus', 1), 1, T0), still: true }
  const quiet = {
    bands: [boss],
    camps: [],
    nodes: [],
    nextBandAt: null,
    nextNodeAt: null,
    nextCampAt: null,
    nextRaidAt: null,
    nextId: 1000,
  }
  const sent = startMarch(
    { ...base, ...quiet, troops: armyOf({ warrior: 10 }) },
    { type: 'band', band: 900 },
    armyOf({ warrior: 10 }),
    T0,
    id,
  )
  let game: GameState = { ...sent, armies: [{ ...sent.armies[0], troops: armyOf(troops), position: { x: home.x + 20, y: home.y } }] }
  for (let i = 0; i < 20 && game.battles.length === 0; i++) game = advance(game, game.updatedAt + SECOND)
  return change(game, (battle) => ({ ...battle, allies: [{ ...battle.allies[0], hero: { ...battle.allies[0].hero!, rage } }] }))
}
const change = (game: GameState, by: (battle: Battle) => Battle): GameState => ({ ...game, battles: game.battles.map(by) })
function play(game: GameState, rounds = 1): GameState {
  const until = game.battles[0].round + rounds
  let next = game
  for (let i = 0; i < 60 && next.battles[0].round < until; i++) next = advance(next, next.updatedAt + SECOND)
  return next
}
const ally = (game: GameState) => game.battles[0].allies[0]
const foe = (game: GameState) => game.battles[0].foes[0]
const lost = (game: GameState) => foe(game).start - foe(game).health.stoneColossus!
/** La même manche, avec et sans la compétence. */
const both = (id: HeroId, troops: Partial<Army>, rounds = 1, prepare = (game: GameState) => game) =>
  [RAGE_MAX, 0].map((rage) => play(prepare(facing(id, troops, rage)), rounds))
const standing = (game: GameState) => Object.values(ally(game).health).reduce((sum, health) => sum + health, 0)
/** L'armée a déjà perdu la moitié de sa vie. */
const wounded = (game: GameState) =>
  change(game, (battle) => {
    const [one] = battle.allies
    const health = Object.fromEntries(Object.entries(one.health).map(([id, value]) => [id, value / 2])) as Army
    return { ...battle, allies: [{ ...one, health }] }
  })

describe('les héros de chaque peuple', () => {
  it('quatre par peuple, chacun avec son nom, son arbre, sa compétence et son commandement ; le premier dès le Château 2', () => {
    for (const { id } of RACES) {
      const own = HEROES.filter((hero) => hero.race === id)
      expect(own).toHaveLength(4)
      expect(new Set(own.map((hero) => hero.command)).size).toBe(4)
      expect(new Set(own.map((hero) => hero.family)).size).toBeGreaterThanOrEqual(3)
      expect(Math.min(...own.map((hero) => hero.castleLevel))).toBe(2)
    }
    expect(new Set(HEROES.map((hero) => hero.name)).size).toBe(16)
    expect(new Set(HEROES.map((hero) => hero.tree.id)).size).toBe(16)
    expect(new Set(HEROES.map((hero) => hero.active.id)).size).toBe(16)
    for (const { attributes } of HEROES) expect(Object.values(attributes).reduce((sum, points) => sum + points, 0)).toBe(12)
  })

  it('un peuple ne recrute que les siens ; un héros d’un autre peuple, déjà là, reste comme mercenaire', () => {
    const elves = rich('elves')
    expect(heroesOf(elves).map((hero) => hero.id)).toEqual(['faelan', 'sylvaine', 'aerin', 'elenwe'])
    expect(checkRecruit(elves, 'sylvaine')).toEqual({ ok: true })
    expect(checkRecruit(elves, 'garrok')).toEqual({ ok: false, reason: 'Ce héros sert un autre peuple' })
    const served = { ...elves, heroes: [veteran('garrok')] }
    expect(heroesOf(served).map((hero) => hero.id)).toEqual(['faelan', 'sylvaine', 'aerin', 'elenwe', 'garrok'])
  })
})

describe('leurs compétences', () => {
  const troops = { warrior4: 3000, archer4: 1500 }

  it('Maëlle relève des tombés', () => {
    const [cast, not] = both('maelle', troops, 1, wounded)
    // (4 % des pertes, et davantage avec son Esprit : un peu à chaque fois, beaucoup sur toute une bataille.)
    expect(standing(cast)).toBeGreaterThan(standing(not) * 1.03)
    expect(standing(cast)).toBeLessThan(standing(not) * 1.15)
    expect(ally(cast).rounds.at(-1)!.healed).toBeGreaterThan(0)
  })

  it('Brunhild et Hilda protègent leur armée, pendant trois manches', () => {
    for (const id of ['brunhild', 'hilda'] as const) {
      const [cast, not] = both(id, troops)
      expect(ally(cast).taken).toBeLessThan(ally(not).taken * 0.95)
      expect(ally(cast).inspired).toMatchObject({ until: 3 })
      expect(ally(play(cast, 2)).inspired).toBeNull()
    }
  })

  it('Sylvaine et Aerin font esquiver la leur', () => {
    for (const id of ['sylvaine', 'aerin'] as const) {
      const [cast, not] = both(id, troops)
      expect(ally(cast).rounds.at(-1)!.evaded ?? 0).toBeGreaterThan(ally(not).rounds.at(-1)!.evaded ?? 0)
    }
  })

  it('Elenwë rend du mana à ses mages', () => {
    const tired = (game: GameState) => change(game, (battle) => ({ ...battle, allies: [{ ...battle.allies[0], mana: { mage4: 0 } }] }))
    const [cast, not] = both('elenwe', { warrior4: 2000, mage4: 1000 }, 1, tired)
    expect(ally(cast).mana.mage4! - ally(not).mana.mage4!).toBeGreaterThanOrEqual(MANA_MAX * 0.3)
  })

  it('le canon de Thorin frappe un boss deux fois plus fort', () => {
    const blow = (id: HeroId) => ally(play(facing(id, troops))).rounds.at(-1)!.skill!.damage
    expect(blow('thorin')).toBeGreaterThan(blow('faelan') * 3)
  })

  it('Morgha frappe plus fort quand elle est blessée', () => {
    const hurt = (share: number) => (game: GameState) =>
      change(game, (battle) => {
        const [one] = battle.allies
        return { ...battle, allies: [{ ...one, hero: { ...one.hero!, health: one.hero!.start * share } }] }
      })
    const blow = (share: number) => ally(play(hurt(share)(facing('morgha', troops)))).rounds.at(-1)!.skill!.damage
    expect(blow(0.4)).toBeGreaterThan(blow(1) * 1.3)
  })

  it('la proie que marque Skarn prend plus de coups, de tous', () => {
    const [cast, not] = both('skarn', { archer4: 4000 }, 1)
    const skill = ally(cast).rounds.at(-1)!.skill!.damage
    expect(foe(cast).marked).toMatchObject({ until: 3 })
    expect(lost(cast) - skill).toBeGreaterThan(lost(not) * 1.1)
  })

  it('les esprits de Zug’tar rendent son armée plus forte, et lui coûtent un peu de vie', () => {
    const [cast, not] = both('zugtar', { archer4: 4000 })
    expect(lost(cast)).toBeGreaterThan(lost(not) * 1.3)
    expect(standing(cast)).toBeLessThan(standing(not))
  })

  it('toutes se jouent, et laissent une partie saine', () => {
    for (const { id } of HEROES) {
      const game = play(facing(id, { ...troops, mage4: 500, priest4: 100 }), 6)
      expect(ally(game).rounds.filter((round) => round.skill).length).toBeGreaterThanOrEqual(1)
      expect(Object.values(ally(game).health).every(Number.isFinite)).toBe(true)
      expect(armySize(ally(game).sent)).toBe(5100)
      expect(foe(game).health.stoneColossus! / getMonster('stoneColossus').health).toBeLessThan(BOSS_PARTS)
    }
  })
})
