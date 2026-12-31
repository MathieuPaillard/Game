import { describe, expect, it } from 'vitest'
import { HERO_MAX_LEVEL, HERO_YOUTH_LEVEL, HEROES, SKILL_MAX_LEVEL, type Army, type HeroId } from './config.ts'
import { performAction } from './actions.ts'
import {
  advance,
  armyOf,
  armySize,
  attributePoints,
  checkMarch,
  checkOrder,
  checkWarMarch,
  commandAt,
  commandLimit,
  fitTroops,
  fullFormation,
  gainXp,
  getHero,
  getHeroDef,
  lastFormation,
  newGame,
  noAttributes,
  skillPoints,
  startMarch,
  xpToNextLevel,
  type GameState,
  type Hero,
  type Target,
} from './rules.ts'
import { restoreState } from './save.ts'

// Le commandement, avec les vrais chiffres du jeu (les autres tests lèvent la limite : testCommand.ts).

const T0 = Date.UTC(2026, 0, 1)

function hero(id: HeroId, level = 1): Hero {
  return { id, level, xp: 0, skills: {}, attributes: noAttributes(), restUntil: null, equipment: {}, formation: null }
}

/** Une cité avec ces troupes et ces héros, sans rien qui bouge autour d'elle. */
function game(troops: Partial<Army>, heroes: Hero[] = [hero('ysolde')]): GameState {
  const base = newGame('humans', T0)
  return {
    ...base,
    troops: armyOf(troops),
    heroes,
    bands: [],
    nodes: [],
    camps: [],
    encampments: {},
    nextBandAt: null,
    nextNodeAt: null,
    nextCampAt: null,
  }
}

const near = (state: GameState): Target => ({ type: 'point', x: state.city.x + 20, y: state.city.y })

/** Ysolde part avec ces troupes, puis l'armée est de retour : la cité a ensuite les troupes `home`. */
function trip(state: GameState, sent: Partial<Army>, home: Partial<Army>): GameState {
  const out = startMarch(state, near(state), armyOf(sent), T0, 'ysolde')
  return { ...out, armies: [], troops: armyOf(home) }
}

describe('le commandement', () => {
  it('grandit avec le niveau du héros, le Château et l’Autorité ; il varie d’un héros à l’autre, et sans héros il est le plus petit', () => {
    const state = game({})
    const at = (level: number, s = state) => commandAt(s, getHeroDef('ysolde'), level)
    expect(at(2)).toBeGreaterThan(at(1))
    expect(at(HERO_MAX_LEVEL)).toBeGreaterThan(at(HERO_YOUTH_LEVEL))
    expect(at(1, { ...state, levels: { ...state.levels, castle: 5 } })).toBeGreaterThan(at(1))
    expect(at(1, { ...state, techs: { ...state.techs, leadership: 5 } })).toBe(Math.round(at(1) * 1.25))
    const limits = HEROES.map((def) => commandAt(state, def, 1))
    expect(new Set(limits).size).toBe(HEROES.length)
    expect(commandLimit(state, null)).toBeLessThan(Math.min(...limits))
  })

  it('une armée ne part pas avec plus de troupes que son héros n’en mène, même sur ordre envoyé au serveur', () => {
    const limit = commandLimit(game({}), 'ysolde')
    const state = game({ warrior: limit + 1 })
    expect(checkMarch(state, near(state), armyOf({ warrior: limit }), 'ysolde')).toEqual({ ok: true })
    expect(checkMarch(state, near(state), armyOf({ warrior: limit + 1 }), 'ysolde')).toMatchObject({
      ok: false,
      reason: expect.stringContaining(`${limit} troupes`),
    })
    expect(checkMarch(state, near(state), armyOf({ warrior: limit }), null).ok).toBe(false)
    const action = { type: 'march' as const, target: near(state), troops: armyOf({ warrior: limit + 1 }), hero: 'ysolde' as const }
    expect(performAction(state, action, T0)).toMatchObject({ ok: false })
    // Les marches sur une autre cité aussi.
    const strong = { ...state, levels: { ...state.levels, castle: 10 }, troops: armyOf({ warrior: 1e6 }) }
    expect(checkWarMarch(strong, { x: state.city.x + 50, y: state.city.y }, strong.troops, 'ysolde')).toMatchObject({
      ok: false,
      reason: expect.stringContaining('troupes au plus'),
    })
  })

  it('une armée déjà dehors, trop grande, obéit encore et rentre avec toutes ses troupes', () => {
    const state = game({ warrior: 10 })
    const out = startMarch(state, near(state), armyOf({ warrior: 10 }), T0, 'ysolde')
    const old = { ...out, armies: [{ ...out.armies[0], troops: armyOf({ warrior: 5000 }) }], resources: { ...out.resources, food: 1e9 } }
    const restored = restoreState(JSON.parse(JSON.stringify(old)))!
    expect(restored.armies[0].troops.warrior).toBe(5000)
    expect(checkOrder(restored, restored.armies[0].id, { type: 'city' })).toEqual({ ok: true })
    const home = performAction(restored, { type: 'order', army: restored.armies[0].id, target: { type: 'city' } }, T0 + 1000)
    expect(home.ok).toBe(true)
    if (home.ok) expect(advance(home.state, T0 + 60_000).troops.warrior).toBe(5000)
  })

  it('réduit une armée trop grande en gardant ses proportions', () => {
    expect(fitTroops(armyOf({ warrior: 200, archer: 100 }), 30)).toEqual(armyOf({ warrior: 20, archer: 10 }))
    expect(fitTroops(armyOf({ warrior: 3 }), 30)).toEqual(armyOf({ warrior: 3 }))
    const state = game({ warrior: 1001, archer: 503, mage: 7 })
    expect(armySize(fullFormation(state, 'ysolde'))).toBe(commandLimit(state, 'ysolde'))
  })
})

describe('la composition d’un héros', () => {
  it('chaque héros retrouve celle de sa dernière sortie', () => {
    const state = game({ warrior: 100, archer: 100 }, [hero('ysolde'), hero('garrok')])
    expect(lastFormation(state, 'ysolde')).toBeNull()
    const back = trip(state, { warrior: 20, archer: 5 }, { warrior: 100, archer: 100 })
    expect(lastFormation(back, 'ysolde')).toEqual(armyOf({ warrior: 20, archer: 5 }))
    expect(lastFormation(back, 'garrok')).toBeNull()
    expect(lastFormation(back, null)).toBeNull()
  })

  it('après des pertes, il part avec ce qui reste, puis retrouve sa composition quand les troupes sont revenues', () => {
    const first = trip(game({ warrior: 40, archer: 10 }), { warrior: 30, archer: 10 }, { warrior: 12, archer: 10 })
    expect(lastFormation(first, 'ysolde')).toEqual(armyOf({ warrior: 12, archer: 10 }))
    const second = trip(first, { warrior: 12, archer: 10 }, { warrior: 40, archer: 10 })
    expect(lastFormation(second, 'ysolde')).toEqual(armyOf({ warrior: 30, archer: 10 }))
    // Un choix, lui, remplace l'ancienne composition.
    const third = trip(second, { warrior: 5 }, { warrior: 40, archer: 10 })
    expect(lastFormation(third, 'ysolde')).toEqual(armyOf({ warrior: 5 }))
    expect(lastFormation({ ...third, troops: armyOf({ archer: 10 }) }, 'ysolde')).toBeNull()
  })

  it('se garde dans la sauvegarde ; une partie d’avant n’en a pas, une composition abîmée est oubliée', () => {
    const back = trip(game({ warrior: 40 }), { warrior: 20 }, { warrior: 40 })
    const reload = (formation: unknown) =>
      restoreState(JSON.parse(JSON.stringify({ ...back, heroes: [{ ...back.heroes[0], formation }] })))!.heroes[0].formation
    expect(reload(back.heroes[0].formation)).toEqual(armyOf({ warrior: 20 }))
    expect(reload({ warrior: 20 })).toEqual(armyOf({ warrior: 20 }))
    expect(reload(undefined)).toBeNull()
    expect(reload({ warrior: 'beaucoup' })).toBeNull()
  })
})

describe('les niveaux après la jeunesse d’un héros', () => {
  it('un héros au niveau 10, l’ancien maximum, progresse de nouveau, jusqu’au nouveau', () => {
    const before = hero('ysolde', 10)
    expect(gainXp(before, xpToNextLevel(10))).toMatchObject({ level: 11, xp: 0 })
    expect(gainXp(before, 1e9)).toMatchObject({ level: HERO_MAX_LEVEL, xp: 0 })
    for (let level = 1; level < HERO_MAX_LEVEL; level++) expect(xpToNextLevel(level + 1)).toBeGreaterThan(xpToNextLevel(level))
  })

  it('aucun point ne se perd : au niveau maximum, un héros a de quoi apprendre toutes ses compétences, pas plus', () => {
    const state = game({}, [hero('ysolde', HERO_MAX_LEVEL)])
    const all = getHeroDef('ysolde').skills.length * SKILL_MAX_LEVEL
    expect(skillPoints(getHero(state, 'ysolde')!)).toBe(all)
    expect(skillPoints(hero('ysolde', HERO_YOUTH_LEVEL))).toBeLessThan(all)
    for (let level = 1; level < HERO_MAX_LEVEL; level++) {
      expect(attributePoints(hero('ysolde', level + 1))).toBeGreaterThan(attributePoints(hero('ysolde', level)))
    }
  })
})
