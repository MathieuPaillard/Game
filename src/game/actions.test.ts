import { describe, expect, it } from 'vitest'
import { parseAction, parseGarrison, parseSpy, parseWar, performAction, type Action } from './actions.ts'
import { RESOURCE_IDS, type Army, type BuildingId } from './config.ts'
import {
  claimQuest,
  emptyResources,
  getBuilding,
  learnTalent,
  newGame,
  orderArmy,
  recruitHero,
  startMarch,
  startResearch,
  startTraining,
  startUpgrade,
  upgradeDuration,
  armyOf,
  type GameState,
} from './rules.ts'

const T0 = Date.UTC(2026, 0, 1)
/** Un camp de la carte : le plus proche de la cité des parties de ces tests (une partie neuve en a déjà). */
const START = newGame('humans', T0)
const gap = (point: { x: number; y: number }) => Math.sqrt((point.x - START.city.x) ** 2 + (point.y - START.city.y) ** 2)
const DEN = [...START.camps].sort((a, b) => gap(a.position) - gap(b.position))[0].id

/** Une partie aux ressources illimitées, pour tester sans dépendre de l'équilibrage. */
function richGame(levels: Partial<Record<BuildingId, number>> = {}, troops: Partial<Army> = {}): GameState {
  const game = newGame('humans', T0)
  const resources = emptyResources()
  for (const id of RESOURCE_IDS) resources[id] = 1e9
  return { ...game, resources, levels: { ...game.levels, ...levels }, troops: { ...game.troops, ...troops } }
}

describe('le mode d’essai', () => {
  it('s’active dans une partie sans compte, mais le serveur le refuse toujours', () => {
    const on = performAction(richGame(), { type: 'trial', on: true }, T0 + 1000)
    expect(on).toMatchObject({ ok: true, state: { trial: true } })
    expect(performAction(on.state, { type: 'trial', on: false }, T0 + 2000).state.trial).toBe(false)
    expect(parseAction({ type: 'trial', on: true })).toBeNull()
  })

  it('son bouton « Terminer » aussi : le serveur le refuse toujours', () => {
    expect(parseAction({ type: 'finish' })).toBeNull()
    const trial = { ...richGame(), trial: true }
    expect(performAction(trial, { type: 'finish' }, T0 + 1000)).toMatchObject({ ok: false, reason: 'Rien n’est en cours' })
  })
})

describe('parseAction', () => {
  it('accepte chaque ordre bien formé', () => {
    const actions: Action[] = [
      { type: 'upgrade', building: 'farm' },
      { type: 'arrange', building: 'farm', x: 400, y: 500 },
      { type: 'resetPlots' },
      { type: 'research', tech: 'forge' },
      { type: 'train', unit: 'archer', count: 12 },
      // Les rangs des troupes, et les grandes recherches qui les ouvrent.
      { type: 'train', unit: 'warrior3', count: 4 },
      { type: 'research', tech: 'rank2' },
      { type: 'research', tech: 'forge4' },
      { type: 'march', target: { type: 'camp', camp: DEN }, troops: armyOf({ warrior: 5, paladin5: 1 }) },
      { type: 'march', target: { type: 'camp', camp: DEN }, troops: armyOf({ warrior: 5 }) },
      { type: 'march', target: { type: 'band', band: 3 }, troops: armyOf({ archer: 2 }) },
      { type: 'march', target: { type: 'node', node: 4 }, troops: armyOf({ rider: 6 }) },
      { type: 'march', target: { type: 'point', x: 120.5, y: 900 }, troops: armyOf({ mage: 1 }) },
      // Les gardiens d'un lieu saint de la carte.
      { type: 'march', target: { type: 'place', place: 'shrine-1-2' }, troops: armyOf({ warrior: 5 }) },
      { type: 'march', target: { type: 'place', place: 'altar' }, troops: armyOf({ warrior: 5 }) },
      { type: 'march', target: { type: 'camp', camp: DEN }, troops: armyOf({ warrior: 5 }), hero: 'ysolde' },
      { type: 'march', target: { type: 'camp', camp: 'camp-123456' }, troops: armyOf({ warrior: 5 }), dragon: true },
      { type: 'hatch' },
      { type: 'recruit', hero: 'durgan' },
      { type: 'talent', hero: 'thalia', talent: 'lightning' },
      { type: 'attribute', hero: 'garrok', attribute: 'strength' },
      { type: 'equip', item: 12, hero: 'faelan' },
      { type: 'unequip', hero: 'faelan', slot: 'jewel' },
      { type: 'salvage', item: 3 },
      { type: 'scout', x: 1200, y: 830.5 },
      { type: 'claim', quest: 'castle2' },
      { type: 'cast', spell: 'harvest' },
      { type: 'order', army: 7, target: { type: 'city' } },
      { type: 'order', army: 7, target: { type: 'band', band: 2 } },
      { type: 'plan', army: 7, steps: [{ type: 'band', band: 2 }, { type: 'point', x: 10, y: 20 }, { type: 'city' }] },
      { type: 'plan', army: 7, steps: [] },
      { type: 'dismiss', troops: armyOf({ mage: 2 }) },
      { type: 'heal', troops: armyOf({ warrior: 3, archer: 1 }) },
      { type: 'autoHeal', on: true, reserve: 0.25 },
    ]
    // Comme s'ils arrivaient du réseau : transformés en texte, puis relus.
    for (const action of actions) expect(parseAction(JSON.parse(JSON.stringify(action)))).toEqual(action)
  })

  it('une armée sans héros peut le dire avec null', () => {
    const target = { type: 'camp', camp: DEN }
    expect(parseAction({ type: 'march', target, troops: { warrior: 1 }, hero: null })).toEqual({
      type: 'march',
      target,
      troops: armyOf({ warrior: 1 }),
    })
  })

  it('une armée sans dragon peut le dire avec false', () => {
    const target = { type: 'camp', camp: DEN }
    expect(parseAction({ type: 'march', target, troops: { warrior: 1 }, dragon: false })).toEqual({
      type: 'march',
      target,
      troops: armyOf({ warrior: 1 }),
    })
  })

  it('complète une armée : un type de troupe absent compte pour zéro', () => {
    expect(parseAction({ type: 'dismiss', troops: { rider: 3 } })).toEqual({
      type: 'dismiss',
      troops: armyOf({ rider: 3 }),
    })
  })

  it('refuse les ordres mal formés', () => {
    const invalid: unknown[] = [
      null,
      'upgrade',
      [],
      {},
      { type: 'teleport' },
      { type: 'plan', army: 7 },
      { type: 'plan', army: 7, steps: [{ type: 'city' }, { type: 'dragon' }] },
      { type: 'plan', army: 7, steps: Array.from({ length: 50 }, (_, i) => ({ type: 'band', band: i })) },
      { type: 'upgrade', building: 'dragonTower' },
      { type: 'upgrade', building: 7 },
      { type: 'research', tech: 'toString' },
      { type: 'train', unit: 'archer', count: 2.5 },
      { type: 'train', unit: 'archer', count: -1 },
      { type: 'train', unit: 'archer', count: '10' },
      { type: 'train', unit: 'archer', count: 1e12 },
      { type: 'attack', target: { type: 'camp', camp: DEN }, troops: { warrior: 1 } },
      { type: 'march', camp: DEN, troops: { warrior: 1 } },
      { type: 'march', target: DEN, troops: { warrior: 1 } },
      { type: 'march', target: { type: 'camp', camp: 'nowhere' }, troops: { warrior: 1 } },
      // Un ancien camp de la carte, et un numéro sans son nom.
      { type: 'march', target: { type: 'camp', camp: 'camp-12-3' }, troops: { warrior: 1 } },
      { type: 'march', target: { type: 'camp', camp: 7 }, troops: { warrior: 1 } },
      { type: 'march', target: { type: 'band', band: -1 }, troops: { warrior: 1 } },
      { type: 'march', target: { type: 'band', band: 1.5 }, troops: { warrior: 1 } },
      { type: 'march', target: { type: 'dragon' }, troops: { warrior: 1 } },
      // Un lieu saint qui n'est pas sur la carte.
      { type: 'march', target: { type: 'place', place: 'shrine-9-9' }, troops: { warrior: 1 } },
      { type: 'march', target: { type: 'place', place: 3 }, troops: { warrior: 1 } },
      { type: 'march', target: { type: 'point', x: -1, y: 10 }, troops: { warrior: 1 } },
      { type: 'march', target: { type: 'point', x: 10, y: 99999 }, troops: { warrior: 1 } },
      { type: 'march', target: { type: 'point', x: '10', y: 10 }, troops: { warrior: 1 } },
      { type: 'march', target: { type: 'camp', camp: DEN }, troops: [1, 2] },
      { type: 'march', target: { type: 'camp', camp: DEN }, troops: { warrior: 1, dragon: 1 } },
      { type: 'march', target: { type: 'camp', camp: DEN }, troops: { warrior: 1 }, hero: 'merlin' },
      { type: 'march', target: { type: 'camp', camp: DEN }, troops: { warrior: 1 }, hero: 3 },
      { type: 'march', target: { type: 'camp', camp: DEN }, troops: { warrior: 1 }, dragon: 'oui' },
      { type: 'march', target: { type: 'camp', camp: DEN }, troops: { warrior: 1 }, dragon: 1 },
      { type: 'recruit', hero: 'merlin' },
      { type: 'recruit' },
      { type: 'talent', hero: 'ysolde', talent: 'lightning' },
      { type: 'talent', hero: 'ysolde', talent: 'toString' },
      { type: 'talent', hero: 'nobody', talent: 'presence' },
      { type: 'attribute', hero: 'ysolde', attribute: 'luck' },
      { type: 'attribute', hero: 'ysolde', attribute: 'toString' },
      { type: 'attribute', hero: 'nobody', attribute: 'vigor' },
      { type: 'attribute', hero: 'ysolde' },
      { type: 'equip', item: -1, hero: 'ysolde' },
      { type: 'equip', item: 2.5, hero: 'ysolde' },
      { type: 'equip', item: 3, hero: 'merlin' },
      { type: 'unequip', hero: 'ysolde', slot: 'helmet' },
      { type: 'unequip', hero: 'ysolde' },
      { type: 'salvage', item: '3' },
      { type: 'salvage' },
      { type: 'claim', quest: 'treasure' },
      { type: 'cast', spell: 'fireball' },
      { type: 'cast' },
      { type: 'claim' },
      { type: 'order', army: -2, target: { type: 'city' } },
      { type: 'order', army: 3 },
      { type: 'order', army: 3, target: { type: 'node' } },
      { type: 'dismiss', troops: { warrior: Number.NaN } },
      JSON.parse('{"type": "dismiss", "troops": {"__proto__": 1}}'),
    ]
    for (const input of invalid) expect(parseAction(input), JSON.stringify(input)).toBeNull()
  })

  it('ne garde que ce que l’ordre doit contenir', () => {
    const forged = { type: 'upgrade', building: 'farm', resources: { gold: 1e9 }, endsAt: 0 }
    expect(parseAction(forged)).toEqual({ type: 'upgrade', building: 'farm' })
  })
})

describe('performAction', () => {
  it('applique chaque ordre comme les règles', () => {
    const game = richGame({ castle: 5, barracks: 3, academy: 2 }, { warrior: 10 })
    const t = T0 + 1000
    expect(performAction(game, { type: 'upgrade', building: 'farm' }, t)).toEqual({
      ok: true,
      state: startUpgrade(game, 'farm', t),
    })
    expect(performAction(game, { type: 'research', tech: 'forge' }, t)).toEqual({
      ok: true,
      state: startResearch(game, 'forge', t),
    })
    expect(performAction(game, { type: 'train', unit: 'mage', count: 4 }, t)).toEqual({
      ok: true,
      state: startTraining(game, 'mage', 4, t),
    })
    const troops = armyOf({ warrior: 6 })
    const target = { type: 'camp', camp: DEN } as const
    const marched = startMarch(game, target, troops, t)
    expect(performAction(game, { type: 'march', target, troops }, t)).toEqual({ ok: true, state: marched })
    const id = marched.armies[0].id
    expect(performAction(marched, { type: 'order', army: id, target: { type: 'city' } }, t + 1000)).toEqual({
      ok: true,
      state: orderArmy(marched, id, { type: 'city' }, t + 1000),
    })
    const dismissed = performAction(game, { type: 'dismiss', troops: armyOf({ warrior: 4 }) }, t)
    expect(dismissed.ok && dismissed.state.troops.warrior).toBe(6)

    const recruited = recruitHero(game, 'ysolde', t)
    expect(performAction(game, { type: 'recruit', hero: 'ysolde' }, t)).toEqual({ ok: true, state: recruited })
    expect(performAction(recruited, { type: 'talent', hero: 'ysolde', talent: 'presence' }, t)).toEqual({
      ok: true,
      state: learnTalent(recruited, 'ysolde', 'presence', t),
    })
    expect(performAction(recruited, { type: 'march', target, troops, hero: 'ysolde' }, t)).toEqual({
      ok: true,
      state: startMarch(recruited, target, troops, t, 'ysolde'),
    })
    // Le premier objectif (la Mine d'or) est atteint : sa récompense peut être reçue.
    const mined = { ...game, levels: { ...game.levels, goldMine: 1 } }
    expect(performAction(mined, { type: 'claim', quest: 'goldMine' }, t)).toEqual({
      ok: true,
      state: claimQuest(mined, 'goldMine', t),
    })
  })

  it('explique un refus, sans rien changer à la partie', () => {
    const game = startUpgrade(richGame({ castle: 3 }), 'farm', T0)
    const result = performAction(game, { type: 'upgrade', building: 'sawmill' }, T0 + 1000)
    expect(result).toMatchObject({ ok: false, reason: 'Un chantier est déjà en cours' })
    expect(result.state.constructions).toEqual(game.constructions)
  })

  it('fait d’abord avancer la partie : un chantier terminé laisse place au suivant', () => {
    const game = startUpgrade(richGame({ castle: 3 }), 'farm', T0)
    const done = T0 + upgradeDuration(game, getBuilding('farm'), 2)
    const result = performAction(game, { type: 'upgrade', building: 'sawmill' }, done)
    expect(result.ok).toBe(true)
    expect(result.state.levels.farm).toBe(2)
    expect(result.state.constructions.map((c) => c.building)).toEqual(['sawmill'])
  })
})

describe('parseWar et parseGarrison', () => {
  const troops = { warrior: 10 }

  it('une attaque vise la cité d’un joueur, ou le poste d’une guilde, avec une nouvelle armée ou une armée dehors', () => {
    expect(parseWar({ target: 4, troops })).toEqual({
      target: 4,
      troops: armyOf({ warrior: 10 }),
      hero: null,
      dragon: false,
      supplies: { bandages: 0, rations: 0 },
    })
    expect(parseWar({ target: 4, army: 7 })).toEqual({ target: 4, army: 7 })
    expect(parseWar({ post: { structure: 12 }, army: 7 })).toEqual({ post: { structure: 12 }, army: 7 })
    expect(parseWar({ post: { place: 'altar' }, troops, hero: 'ysolde', dragon: true })).toMatchObject({
      post: { place: 'altar' },
      hero: 'ysolde',
      dragon: true,
    })
    // Pas les deux à la fois, ni rien d'autre : un poste inconnu, un numéro qui n'en est pas un, un champ en trop.
    for (const bad of [
      { target: 4, post: { structure: 12 }, army: 7 },
      { army: 7 },
      { target: 0, army: 7 },
      { post: { structure: 0 }, army: 7 },
      { post: { place: 'nulle-part' }, army: 7 },
      { post: { structure: 12, place: 'altar' }, army: 7 },
      { post: { structure: 12 }, army: 7, troops },
      { post: { structure: 12 }, army: 7, x: 1 },
      { target: 4, troops: { warrior: -1 } },
    ]) {
      expect(parseWar(bad)).toBeNull()
    }
  })

  it('une garnison vise un poste, sans joueur', () => {
    expect(parseGarrison({ post: { structure: 12 }, troops })).toMatchObject({ post: { structure: 12 }, hero: null, dragon: false })
    expect(parseGarrison({ post: { place: 'altar' }, army: 3 })).toEqual({ post: { place: 'altar' }, army: 3 })
    expect(parseGarrison({ target: 4, army: 3 })).toBeNull()
    expect(parseGarrison({ post: { structure: 12 }, target: 4, army: 3 })).toBeNull()
    expect(parseGarrison({ post: 'structure:12', army: 3 })).toBeNull()
  })
})

describe('les éclaireurs', () => {
  it('un éclaireur explore un endroit de la carte ; un espionnage vise une cité ou un poste, rien d’autre', () => {
    expect(parseAction({ type: 'scout', x: -1, y: 10 })).toBeNull()
    expect(parseAction({ type: 'scout', x: 10 })).toBeNull()
    expect(parseSpy({ target: 4 })).toEqual({ target: 4 })
    expect(parseSpy({ post: { structure: 12 } })).toEqual({ post: { structure: 12 } })
    expect(parseSpy({ post: { place: 'altar' } })).toEqual({ post: { place: 'altar' } })
    for (const bad of [
      {},
      { target: 0 },
      { target: 4, post: { structure: 12 } },
      { target: 4, army: 2 },
      { post: { place: 'nulle-part' } },
      'cité',
    ]) {
      expect(parseSpy(bad)).toBeNull()
    }
  })

  it('l’ordre d’explorer suit les règles', () => {
    const game = richGame({ castle: 3, scoutRelay: 1 })
    const place = { x: game.city.x + 1500, y: game.city.y }
    const result = performAction(game, { type: 'scout', ...place }, T0 + 1000)
    expect(result.ok && result.state.scouts.map((scout) => scout.place)).toEqual([place])
    expect(performAction(richGame({ castle: 3 }), { type: 'scout', ...place }, T0 + 1000)).toMatchObject({
      ok: false,
      reason: 'Construis d’abord le Relais des éclaireurs',
    })
  })
})
