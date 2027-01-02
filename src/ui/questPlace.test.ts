import { describe, expect, it } from 'vitest'
import { CITY_SIGHT, QUESTS, type BuildingId, type QuestGoal } from '../game/config'
import { emptyFog, isExplored, reveal } from '../game/fog'
import { checkScout, foeLevel, newGame, noAttributes, type Band, type GameState, type Hero } from '../game/rules'
import { questPlace } from './questPlace'

const T0 = Date.UTC(2026, 0, 1)
const YSOLDE: Hero = {
  id: 'ysolde',
  level: 1,
  xp: 0,
  talents: {},
  attributes: noAttributes(),
  restUntil: null,
  equipment: {},
  formation: null,
  trophies: [],
}

/** Une partie neuve : ses bandes, ses gisements et ses camps sont ceux que tire le jeu. */
function game(changes: Partial<GameState> = {}): GameState {
  return { ...newGame('humans', T0), ...changes }
}

const withLevels = (state: GameState, levels: Partial<Record<BuildingId, number>>): GameState => ({
  ...state,
  levels: { ...state.levels, ...levels },
})

const panelOf = (state: GameState, goal: QuestGoal) => {
  const place = questPlace(state, goal, T0)
  return 'panel' in place ? place.panel : null
}

/** Une bande immobile à cette distance de la cité, copiée d'une vraie bande de la partie. */
function bandAt(state: GameState, id: number, dx: number, changes: Partial<Band> = {}): Band {
  const position = { x: state.city.x + dx, y: state.city.y }
  return { ...state.bands[0], id, home: position, still: true, chase: null, raid: false, encampment: null, ...changes }
}

describe('« Y aller » : où mène chaque objectif', () => {
  it('mène quelque part, ou dit pourquoi, pour chacun des objectifs', () => {
    for (const quest of QUESTS) {
      const place = questPlace(game(), quest.goal, T0)
      expect('panel' in place ? place.panel.kind : place.nothing, quest.id).toBeTruthy()
    }
  })

  it('ouvre le bâtiment demandé sur son amélioration, et la Caserne sur l’entraînement', () => {
    expect(panelOf(game(), { kind: 'building', building: 'walls', level: 3 })).toEqual({ kind: 'building', id: 'walls', upgrade: true })
    expect(panelOf(game(), { kind: 'troops', unit: 'warrior', count: 20 })).toEqual({ kind: 'building', id: 'barracks' })
  })

  it('choisit la bande la plus faible, puis la plus proche, et ni un raid ni un grand campement', () => {
    const state = game()
    const bands = [
      bandAt(state, 1, 100, { level: 3 }),
      bandAt(state, 2, 400, { level: 1 }),
      bandAt(state, 3, 300, { level: 1 }),
      bandAt(state, 4, 50, { level: 1, encampment: 'crocs' }),
      bandAt(state, 5, 60, { level: 1, raid: true, still: false }),
    ]
    expect(foeLevel(bands[0].kind, 3)).toBeGreaterThan(foeLevel(bands[1].kind, 1))
    expect(panelOf({ ...state, bands }, { kind: 'bands', count: 3 })).toEqual({ kind: 'target', target: { type: 'band', band: 3 } })
  })

  it('ne montre jamais une cible sous la brume : elle le dit', () => {
    const state = game({ explored: emptyFog() })
    for (const goal of [
      { kind: 'victories', count: 1 },
      { kind: 'gathered', amount: 500 },
      { kind: 'camps', level: 1, count: 1 },
    ] as const) {
      expect(questPlace(state, goal, T0)).toHaveProperty('nothing')
    }
  })

  it('ne propose qu’un camp du niveau demandé', () => {
    const state = game()
    const position = { x: state.city.x + 200, y: state.city.y }
    const camps: GameState['camps'] = [{ id: 'camp-1', kind: 'wolfDen', position, growth: 1 }]
    expect(panelOf({ ...state, camps }, { kind: 'camps', level: 1, count: 1 })).toEqual({
      kind: 'target',
      target: { type: 'camp', camp: 'camp-1' },
    })
    expect(questPlace({ ...state, camps }, { kind: 'camps', level: 3, count: 1 }, T0)).toHaveProperty('nothing')
  })

  it('pour un héros à aguerrir : le recruter d’abord, puis le mener au combat', () => {
    const state = game()
    const goal: QuestGoal = { kind: 'heroLevel', level: 3 }
    expect(panelOf(state, goal)).toEqual({ kind: 'heroes' })
    const led = { ...state, heroes: [YSOLDE], bands: [bandAt(state, 7, 200)] }
    expect(panelOf(led, goal)).toEqual({ kind: 'target', target: { type: 'band', band: 7 } })
  })

  it('pour le dragon : son aire tant qu’elle le retient, le combat ensuite', () => {
    const goal: QuestGoal = { kind: 'dragonLevel', level: 3 }
    expect(panelOf(game(), goal)).toEqual({ kind: 'building', id: 'dragonRoost' })
    const state = game({ dragon: { stage: 'grown', hatchAt: null, xp: 0, restUntil: null, nature: null } })
    const grown = { ...state, bands: [bandAt(state, 7, 200)] }
    expect(panelOf(withLevels(grown, { dragonRoost: 1 }), goal)).toEqual({ kind: 'building', id: 'dragonRoost', upgrade: true })
    expect(panelOf(withLevels(grown, { dragonRoost: 2 }), goal)).toEqual({ kind: 'target', target: { type: 'band', band: 7 } })
  })

  it('pour un éclaireur : le Relais, puis un endroit sous la brume où il peut aller', () => {
    const goal: QuestGoal = { kind: 'scouted', count: 1 }
    expect(panelOf(game(), goal)).toEqual({ kind: 'building', id: 'scoutRelay' })
    const start = game()
    const state = withLevels({ ...start, explored: reveal(emptyFog(), start.city, CITY_SIGHT) }, { scoutRelay: 1 })
    const place = panelOf(state, goal)
    if (place?.kind !== 'place') throw new Error('Un endroit à explorer était attendu')
    expect(isExplored(state.explored, place)).toBe(false)
    expect(checkScout(state, place).ok).toBe(true)
  })
})
