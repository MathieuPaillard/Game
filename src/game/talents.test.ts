import { describe, expect, it } from 'vitest'
import { HERO_MAX_LEVEL, HERO_YOUTH_LEVEL, HEROES, RAGE_MAX, type HeroId } from './config.ts'
import {
  advance,
  armyOf,
  carryCapacity,
  checkTalent,
  commandLimit,
  gainXp,
  getHero,
  heroSteadiness,
  learnTalent,
  marchDuration,
  newGame,
  noAttributes,
  ragePerRound,
  skillPower,
  startMarch,
  talentPoints,
  talentRank,
  talentsOf,
  talentTrees,
  xpToNextLevel,
  type GameState,
  type Hero,
} from './rules.ts'
import { restoreState } from './save.ts'

// Les arbres de talents des héros : leur forme, leurs points, leurs effets, et les parties d'avant.

const T0 = Date.UTC(2026, 0, 1)

function hero(id: HeroId, level = 1, talents: Record<string, number> = {}): Hero {
  return { id, level, xp: 0, talents, attributes: noAttributes(), restUntil: null, equipment: {}, formation: null, trophies: [] }
}

const game = (...heroes: Hero[]): GameState => ({ ...newGame('humans', T0), troops: armyOf({ warrior: 30 }), heroes })
const reload = (heroes: unknown[]) => restoreState(JSON.parse(JSON.stringify({ ...game(), heroes })))!.heroes
/** Ce que coûte un arbre entier. */
const size = (id: HeroId, tree: number) => talentTrees(id)[tree].talents.reduce((sum, talent) => sum + talent.maxRank, 0)

describe('les arbres de talents', () => {
  it('trois par héros, deux communs à tous et un propre à chacun, dont les talents se suivent', () => {
    const own = HEROES.map((def) => talentTrees(def.id)[2].id)
    expect(new Set(own).size).toBe(HEROES.length)
    for (const { id } of HEROES) {
      const trees = talentTrees(id)
      expect(trees).toHaveLength(3)
      expect(trees.slice(0, 2)).toEqual(talentTrees('ysolde').slice(0, 2))
      const ids = talentsOf(id).map((talent) => talent.id)
      expect(new Set(ids).size).toBe(ids.length)
      for (const { talents } of trees) {
        // Une seule racine ; chaque autre talent vient après un talent du même arbre, déjà nommé (donc aucune boucle).
        expect(talents.filter((talent) => talent.after === null)).toEqual([talents[0]])
        talents.forEach((talent, i) => {
          if (talent.after !== null) expect(talents.slice(0, i).map((before) => before.id)).toContain(talent.after)
        })
      }
    }
  })

  it('même au niveau maximum, un héros ne peut pas compléter deux arbres', () => {
    for (const { id } of HEROES) {
      const smallest = [0, 1, 2].map((tree) => size(id, tree)).sort((a, b) => a - b)
      expect(talentPoints(hero(id, HERO_MAX_LEVEL))).toBeLessThan(smallest[0] + smallest[1])
      expect(talentPoints(hero(id, HERO_YOUTH_LEVEL))).toBeGreaterThanOrEqual(smallest[2])
    }
  })

  it('un point par niveau d’abord, et un talent ne s’ouvre que quand celui d’avant est complet', () => {
    let state = game(hero('ysolde'))
    expect(checkTalent(state, 'ysolde', 'rally')).toEqual({ ok: false, reason: 'Complète d’abord « Lances dressées »' })
    state = learnTalent(state, 'ysolde', 'spears', T0)
    expect(getHero(state, 'ysolde')!.talents).toEqual({ spears: 1 })
    expect(checkTalent(state, 'ysolde', 'spears')).toEqual({
      ok: false,
      reason: 'Aucun point de talent : le héros doit gagner un niveau',
    })
    state = { ...state, heroes: [gainXp(getHero(state, 'ysolde')!, xpToNextLevel(1))] }
    expect(talentPoints(state.heroes[0])).toBe(1)
    // La racine n'est qu'à moitié apprise : la suite reste fermée.
    expect(checkTalent(state, 'ysolde', 'rally').ok).toBe(false)
    state = learnTalent(state, 'ysolde', 'spears', T0)
    state = { ...state, heroes: [{ ...state.heroes[0], level: 3 }] }
    expect(checkTalent(state, 'ysolde', 'spears')).toEqual({ ok: false, reason: 'Talent déjà complet' })
    expect(checkTalent(state, 'ysolde', 'rally').ok).toBe(true)
    expect(() => learnTalent(state, 'ysolde', 'oathGuard', T0)).toThrow('Complète d’abord')
  })

  it('refuse le talent d’un autre héros, un talent inconnu et un héros absent', () => {
    const state = game(hero('ysolde', 10))
    for (const id of ['lightning', 'toString', '__proto__']) {
      expect(checkTalent(state, 'ysolde', id)).toEqual({ ok: false, reason: 'Ce héros n’a pas ce talent' })
    }
    expect(checkTalent(state, 'thalia', 'lightning')).toEqual({ ok: false, reason: 'Recrute d’abord ce héros' })
  })
})

describe('les effets des talents', () => {
  const plain = game(hero('ysolde', 10))
  const led = (talents: Record<string, number>) => game(hero('ysolde', 10, talents))

  it('Commandement : plus de troupes, un moral plus solide, une marche plus rapide', () => {
    expect(commandLimit(led({ presence: 2 }), 'ysolde')).toBeGreaterThan(commandLimit(plain, 'ysolde'))
    // Le talent d'Ysolde ne change rien pour une armée sans héros.
    expect(commandLimit(led({ presence: 2 }), null)).toBe(commandLimit(plain, null))
    expect(heroSteadiness(hero('ysolde', 10, { discipline: 2 }))).toBeGreaterThan(heroSteadiness(hero('ysolde', 10)))
    const far = { x: plain.city.x + 300, y: plain.city.y }
    expect(marchDuration(led({ cadence: 2 }), plain.city, far, 'ysolde')).toBeLessThan(marchDuration(plain, plain.city, far, 'ysolde'))
  })

  it('Combat : une compétence active plus puissante, et une rage pleine une manche plus tôt', () => {
    expect(skillPower(hero('ysolde', 10, { focus: 2 }))).toBeGreaterThan(skillPower(hero('ysolde', 10)))
    const rounds = (talents: Record<string, number>) => Math.ceil(RAGE_MAX / ragePerRound(hero('ysolde', 10, talents)))
    expect(rounds({ fury: 1 })).toBe(rounds({}) - 1)
  })

  it('dans une mêlée, la Fureur remplit la rage plus vite', () => {
    const fight = (talents: Record<string, number>) => {
      const base = { ...game(hero('ysolde', 1, talents)), camps: [], nodes: [], nextBandAt: null }
      const state = startMarch(base, { type: 'band', band: base.bands[0].id }, armyOf({ warrior: 30 }), T0, 'ysolde')
      for (let t = T0 + 1000, now = state; t < T0 + 3_600_000; t += 1000) {
        now = advance(now, t)
        const ally = now.battles[0]?.allies[0]
        if (ally?.hero && ally.rounds.length === 1) return ally.hero.rage
      }
      throw new Error('Pas de bataille')
    }
    expect(fight({ fury: 1 })).toBeGreaterThan(fight({}))
  })

  it('l’arbre de Durgan sert à la récolte', () => {
    const load = (talents: Record<string, number>) => carryCapacity(game(hero('durgan', 10, talents)), armyOf({ warrior: 10 }), 'durgan')
    expect(load({ baskets: 2, carts: 1 })).toBeGreaterThan(load({ baskets: 2 }))
    expect(load({ baskets: 2 })).toBeGreaterThan(load({}))
  })

  it('les nombres restent possibles, même avec tous les talents à la fois', () => {
    for (const { id } of HEROES) {
      const all = Object.fromEntries(talentsOf(id).map((talent) => [talent.id, talent.maxRank]))
      const state = game(hero(id, HERO_MAX_LEVEL, all))
      expect(marchDuration(state, state.city, { x: state.city.x + 300, y: state.city.y }, id)).toBeGreaterThan(0)
      expect(heroSteadiness(state.heroes[0])).toBeLessThan(1)
    }
  })
})

describe('les talents d’une partie enregistrée', () => {
  it('avant les arbres, les points des anciennes compétences sont rendus, et le reste du héros ne change pas', () => {
    const { talents: _talents, ...veteran } = hero('ysolde', 12)
    const [restored] = reload([{ ...veteran, xp: 40, skills: { rally: 5, spears: 5 } }])
    expect(restored).toEqual({ ...hero('ysolde', 12), xp: 40 })
    expect(talentPoints(restored)).toBe(HERO_YOUTH_LEVEL)
  })

  it('garde des talents en règle', () => {
    const learned = { presence: 2, cadence: 2, greatHost: 1, spears: 2, rally: 1 }
    expect(reload([hero('ysolde', 10, learned)])[0].talents).toEqual(learned)
  })

  it('rend les points de talents qui ne respectent pas les règles', () => {
    for (const talents of [
      { rally: 1 },
      { spears: 1, rally: 1 },
      { spears: 3 },
      { spears: 0.5 },
      { spears: -1 },
      { spears: '2' },
      { lightning: 1 },
      { presence: 2, mastery: 2, spears: 2 },
      'beaucoup',
      null,
    ]) {
      const [restored] = reload([{ ...hero('ysolde', 5), talents }])
      expect(restored.talents).toEqual({})
      expect(talentRank(restored, 'spears')).toBe(0)
    }
  })
})
