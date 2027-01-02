import { describe, expect, it, vi } from 'vitest'
import {
  ARMY_SIGHT,
  CITY_SIGHT,
  CITY_ACTIVITY_RADIUS,
  HERO_ATTRIBUTE_POINTS,
  BATTLE_ROUND_SECONDS,
  MORALE_MAX,
  DRAGON_NATURES,
  QUESTS,
  RAID_CASTLE_LEVEL,
  RAID_FIRST_SECONDS,
  START_LEVELS,
  CAMP_LOOT,
  type CampKindId,
} from './config.ts'
import { ENCAMPMENTS, GEOGRAPHY, soloStart } from './geography.ts'
import { emptyFog, isExplored, reveal } from './fog.ts'
import {
  CAMP_BASE_GROWTH,
  advance,
  attributePoints,
  bandPosition,
  distance,
  emptyArmy,
  emptyStats,
  foeLoot,
  getCampKind,
  emptyTechs,
  newGame,
  noAttributes,
  startMarch,
  armyOf,
  type GameState,
} from './rules.ts'
import { assaultAfter } from './events.ts'
import { restoreState } from './save.ts'

// Des armées de toute taille : la limite de commandement a ses propres tests (command.test.ts).
vi.mock('./config.ts', async (original) => (await import('./testCommand.ts')).withoutCommandLimit(await original()))

const T0 = Date.UTC(2026, 0, 1)
/** La cité des parties neuves de ces tests. */
const CITY = newGame('humans', T0).city

/** Le camp des tests qu'on pose dans une partie (ceux d'une partie neuve sont tirés au sort). */
const CAMP_ID = 'camp-9001'
/** La croissance d'un camp d'avant les camps qui apparaissent au hasard : il laissait le butin de sa sorte. */
const OLD_CAMP_GROWTH = CAMP_BASE_GROWTH / CAMP_LOOT

/** La partie, sans bande de monstres : aucune ne vient se mêler d'une bataille contre un camp. */
function withoutBands<T extends GameState>(game: T): T {
  return { ...game, bands: [], nextBandAt: null }
}

/** La partie, avec un camp de cette sorte (CAMP_ID) tout près de sa cité. */
function withCamp<T extends GameState>(game: T, kind: CampKindId): T {
  const camp = { id: CAMP_ID, kind, position: { x: game.city.x + 300, y: game.city.y }, growth: CAMP_BASE_GROWTH }
  return { ...game, camps: [...game.camps, camp] }
}

describe('restoreState', () => {
  it('relit telle quelle une partie de la version actuelle', () => {
    const game = newGame('elves', T0)
    expect(restoreState(JSON.parse(JSON.stringify(game)))).toEqual(game)
  })

  it('refuse ce qui n’est pas une partie', () => {
    for (const input of [null, 42, 'partie', {}, { race: 'humans' }, { race: 'dragons', updatedAt: T0 }]) {
      expect(restoreState(input)).toBeNull()
    }
    expect(restoreState({ race: 'humans', updatedAt: T0, reports: 'abîmé' })).toBeNull()
  })

  it('ne reprend pas une partie abîmée, qui ferait planter le jeu ou tourner sans fin', () => {
    const game = newGame('humans', T0)
    const band = game.bands[0]
    const broken = [
      { ...game, constructions: [null] },
      { ...game, constructions: [{ building: 'farm', targetLevel: 2, startedAt: T0, endsAt: 'x' }] },
      { ...game, armies: [{}] },
      {
        ...game,
        armies: [{ id: 3, troops: {}, position: { x: 1, y: 2 }, order: { type: 'point' }, status: 'marching', load: {}, fought: [] }],
      },
      { ...game, battles: [{}] },
      { ...game, spells: [{}] },
      { ...game, nodes: [{}] },
      { ...game, resources: { ...game.resources, food: null } },
      { ...game, bands: [{ ...band, since: undefined }] },
      { ...game, nextRaidAt: 'bientôt' },
      { ...game, dragon: { stage: 'grown', hatchAt: null, xp: 'beaucoup', restUntil: null } },
      { ...game, garrisonMana: { points: { mage: 'vide' }, at: T0 } },
      { ...game, bands: [{ ...band, mana: { points: {}, at: 'plus tard' } }] },
      { ...game, camps: [{ ...game.camps[0], id: 42 }] },
      { ...game, camps: [{ ...game.camps[0], growth: 'beaucoup' }] },
      { ...game, camps: [{ ...game.camps[0], position: { x: 'loin', y: 3 } }] },
      { ...game, nextCampAt: 'bientôt' },
      { ...game, travelStones: 'deux' },
      { ...game, travelStones: -1 },
    ]
    for (const saved of broken) expect(restoreState(JSON.parse(JSON.stringify(saved)))).toBeNull()
  })

  it('une partie d’avant les guildes n’en a pas ; une guilde garde seulement des recherches qui existent', () => {
    const game = newGame('humans', T0)
    const { guild: _g, guildChanges: _c, ...old } = game
    expect(restoreState(old)).toMatchObject({ guild: null, guildChanges: [] })
    const linked = {
      ...game,
      guild: { techs: { granaries: 2, oubliee: 3, roads: 99, forges: 1.5 } },
      guildChanges: [
        { at: T0 + 2000, guild: null },
        { at: T0 + 1000, guild: { techs: { shields: 1 } } },
      ],
    }
    expect(restoreState(linked)).toMatchObject({
      guild: { techs: { granaries: 2, roads: 10 } },
      guildChanges: [
        { at: T0 + 1000, guild: { techs: { shields: 1 } } },
        { at: T0 + 2000, guild: null },
      ],
    })
    // Une heure abîmée : la partie n'est pas reprise.
    expect(restoreState({ ...game, guildChanges: [{ at: 'demain', guild: null }] })).toBeNull()
  })

  it('les lieux saints : seulement ceux de la carte, pour la guilde comme pour les victoires', () => {
    const game = newGame('humans', T0)
    // Une partie d'avant les lieux saints n'a vaincu aucune compagnie de gardiens.
    const { placeVictories: _p, ...oldStats } = game.stats
    expect(restoreState({ ...game, stats: oldStats })!.stats.placeVictories).toEqual({})
    const saved = {
      ...game,
      stats: { ...game.stats, placeVictories: { 'shrine-1-2': 4, 'shrine-9-9': 2, altar: 1.5, 'shrine-1-3': -1 } },
      guild: { techs: {}, places: ['altar', 'nulle-part', 'shrine-1-2', 'altar'] },
      guildChanges: [{ at: T0 + 1000, guild: { techs: {}, places: ['oubliee'] } }],
    }
    const restored = restoreState(JSON.parse(JSON.stringify(saved)))!
    expect(restored.stats.placeVictories).toEqual({ 'shrine-1-2': 4 })
    // Dans l'ordre de la carte, sans doublon ; sans lieu connu, la guilde n'en tient aucun.
    expect(restored.guild).toEqual({ techs: {}, places: ['shrine-1-2', 'altar'] })
    expect(restored.guildChanges).toEqual([{ at: T0 + 1000, guild: { techs: {} } }])
  })

  it('une partie d’avant les événements n’a ni points ni récompenses, et attend le grand assaut du samedi suivant', () => {
    const game = newGame('humans', T0)
    const { challenges: _c, contracts: _k, eventRewards: _r, assaultAt: _a, ...old } = game
    const bands = game.bands.map(({ invasion: _i, assault: _s, ...band }) => band)
    const restored = restoreState({ ...old, bands })!
    expect(restored).toMatchObject({ challenges: [], contracts: [], eventRewards: [], assaultAt: assaultAfter(T0) })
    expect(restored.bands.every((band) => band.invasion === null && band.assault === false)).toBe(true)
    // Des points ou une heure abîmés : la partie n'est pas reprise.
    expect(restoreState({ ...game, assaultAt: 'samedi' })).toBeNull()
    expect(restoreState({ ...game, challenges: [{ id: 'defi-1', points: 'beaucoup', tiers: 0 }] })).toBeNull()
    const band = game.bands[0]
    expect(restoreState({ ...game, bands: [{ ...band, invasion: { id: 'x', theme: 'undead', endsAt: 'bientôt' } }] })).toBeNull()
  })

  it('relit le mana des lanceurs de sorts ; avant le mana, ils sont tous au plein', () => {
    const game = newGame('humans', T0)
    const tired = { ...game, garrisonMana: { points: { mage: 35, priest: 12.5 }, at: T0 + 1000 } }
    expect(restoreState(JSON.parse(JSON.stringify(tired)))!.garrisonMana).toEqual(tired.garrisonMana)
    const { garrisonMana: _mana, ...old } = game
    const bands = game.bands.map(({ mana: _band, ...band }) => band)
    const restored = restoreState({ ...old, bands })!
    expect(restored.garrisonMana).toEqual({ points: {}, at: T0 })
    expect(restored.bands.every((band) => Object.keys(band.mana.points).length === 0)).toBe(true)
  })

  it('compte comme réclamé un objectif ajouté plus tard au milieu de la chaîne', () => {
    const ids = QUESTS.map((quest) => quest.id)
    const chain = ids.slice(0, ids.indexOf('castle3') + 1)
    const saved = { ...newGame('humans', T0), quests: chain.filter((id) => id !== 'manaWell') }
    expect(restoreState(saved)!.quests).toEqual(chain)
  })

  it('une partie d’avant les camps qui apparaissent au hasard : ses camps s’installent dès la reprise ; ni le mode d’essai', () => {
    const { camps: _camps, nextCampAt: _next, trial: _trial, ...game } = newGame('humans', T0)
    // Avant, les camps avaient leur place sur la carte, et un camp vaincu restait vide un moment.
    const old = { ...game, campsCleared: { 'camp-12-3': T0 + 1000 } }
    const restored = restoreState(old)!
    expect(restored).toMatchObject({ camps: [], nextCampAt: T0, trial: false })
    expect(restored).not.toHaveProperty('campsCleared')
    // Le premier camp s'installe aussitôt, les autres un à un.
    expect(advance(restored, T0 + 1000).camps).toHaveLength(1)
    // Un camp d'une sorte qui n'existe plus est oublié.
    const kept = newGame('humans', T0)
    const odd = { ...kept, camps: [...kept.camps, { ...kept.camps[0], id: 'camp-999', kind: 'dragonLair' }] }
    expect(restoreState(JSON.parse(JSON.stringify(odd)))!.camps).toEqual(kept.camps)
  })

  it('les Druides d’une partie d’avant les soigneurs deviennent des Arcanistes : son armée ne perd rien', () => {
    const elves = withCamp({ ...newGame('elves', T0), troops: armyOf({ druid: 12, warrior: 3 }) }, 'wolfDen')
    const marched = startMarch(elves, { type: 'camp', camp: CAMP_ID }, armyOf({ druid: 2 }), T0)
    const training = { unit: 'druid', count: 4, startedAt: T0, endsAt: T0 + 1000 }
    // Une partie de ce temps-là ne comptait pas encore d'Arcanistes.
    const text = JSON.stringify({ ...marched, trainings: [training] }).replace(/"arcanist\d?":0,/g, '')
    expect(text).not.toContain('arcanist')
    const restored = restoreState(JSON.parse(text))!
    expect(restored.troops).toEqual(armyOf({ arcanist: 10, warrior: 3 }))
    expect(restored.armies[0].troops).toEqual(armyOf({ arcanist: 2 }))
    expect(restored.trainings[0].unit).toBe('arcanist')
    // Une partie d'aujourd'hui garde ses Druides : ce sont des soigneurs.
    expect(restoreState(JSON.parse(JSON.stringify(elves)))!.troops.druid).toBe(12)
  })

  it('une partie d’avant les rangs garde ses troupes : les rangs suivants et les nouvelles recherches comptent zéro', () => {
    const game = { ...newGame('humans', T0), troops: armyOf({ warrior: 7, paladin: 2 }) }
    // Une partie de ce temps-là ne comptait que les troupes de base, et le premier cercle de recherches.
    const text = JSON.stringify(game)
      .replace(/"[a-zA-Z]+[2-5]":0,?/g, '')
      .replace(/,}/g, '}')
    expect(text).not.toContain('warrior2')
    expect(text).not.toContain('rank2')
    const restored = restoreState(JSON.parse(text))!
    expect(restored.troops).toEqual(armyOf({ warrior: 7, paladin: 2 }))
    expect(restored.techs).toEqual(emptyTechs())
  })

  it('une partie des premiers alentours passe sur la carte commune : sa cité y gagne une place, ses armées rentrent, la carte se vide', () => {
    // Une armée se bat, une autre rentre avec ce qu'elle porte ; la cité est à sa place des premiers alentours.
    const game = newGame('humans', T0)
    const band = game.bands[0]
    let fighting = startMarch({ ...game, troops: armyOf({ warrior: 60 }) }, { type: 'band', band: band.id }, armyOf({ warrior: 50 }), T0)
    for (let t = T0 + 1000; fighting.battles.length === 0 || fighting.battles[0].round < 2; t += 1000) fighting = advance(fighting, t)
    const survivors = fighting.battles[0].allies[0].health.warrior > 0
    expect(survivors).toBe(true)
    const old = {
      ...fighting,
      city: { x: 800, y: 620 },
      armies: [
        ...fighting.armies,
        { ...fighting.armies[0], id: 77, troops: armyOf({ warrior: 10 }), load: { wood: 300 }, order: null, status: 'idle' },
      ],
      campsCleared: { wolfDen: T0 + 1000 },
      reports: [{ at: T0, foe: { type: 'camp', camp: 'trollLair' }, sent: {}, lost: {} }],
    }
    const restored = restoreState(JSON.parse(JSON.stringify(old)))!
    // Sa place : au bord des Marches, tirée de la graine du hasard de la partie.
    expect(restored.city).toEqual(soloStart(fighting.seed))
    expect(GEOGRAPHY.starts).toContainEqual(restored.city)
    // Les armées sont rentrées : celle qui se battait avec ses survivants, l'autre avec ce qu'elle portait.
    expect(restored.armies).toEqual([])
    expect(restored.battles).toEqual([])
    expect(restored.troops.warrior).toBeGreaterThan(10 + 10)
    expect(restored.troops.warrior).toBeLessThanOrEqual(10 + 50 + 10)
    expect(restored.resources.wood).toBe(fighting.resources.wood + 300)
    // Les monstres, gisements et camps de l'ancienne place se sont effacés ; d'autres l'attendent autour de la nouvelle.
    const ids = (list: { id: number | string }[]) => list.map((item) => item.id)
    expect(ids(restored.bands).some((id) => ids(fighting.bands).includes(id))).toBe(false)
    expect(ids(restored.nodes).some((id) => ids(fighting.nodes).includes(id))).toBe(false)
    expect(restored.bands.length).toBeGreaterThan(0)
    expect(restored.nodes.length).toBeGreaterThan(0)
    for (const band of restored.bands) expect(distance(band.home, restored.city)).toBeLessThanOrEqual(CITY_ACTIVITY_RADIUS)
    for (const node of restored.nodes) expect(distance(node.position, restored.city)).toBeLessThanOrEqual(CITY_ACTIVITY_RADIUS)
    // Ce qu'elle a vécu reste : ses rapports (un camp d'alors laissait le butin de sa sorte), ses bâtiments.
    expect(restored.reports[0].foe).toEqual({ type: 'camp', camp: 'trollLair', kind: 'trollLair', growth: OLD_CAMP_GROWTH })
    const loot = foeLoot(restored.reports[0].foe)
    for (const [id, amount] of Object.entries(getCampKind('trollLair').loot) as [keyof typeof loot, number][]) {
      expect(loot[id]).toBeCloseTo(amount)
    }
    expect(restored.levels).toEqual(game.levels)
    // Une partie plus ancienne encore, sans place pour sa cité, passe aussi sur la carte commune.
    const { city: _city, ...older } = game
    expect(restoreState(JSON.parse(JSON.stringify(older)))!.city).toEqual(soloStart(older.seed))
    // Une partie de la carte commune garde sa place et sa carte.
    expect(restoreState(JSON.parse(JSON.stringify(game)))).toEqual(game)
  })

  it('une partie qui se battait contre un camp qui n’est plus sur la carte garde sa place : ses armées rentrent', () => {
    const game = withCamp(withoutBands(newGame('humans', T0)), 'wolfDen')
    let fighting = startMarch({ ...game, troops: armyOf({ warrior: 60 }) }, { type: 'camp', camp: CAMP_ID }, armyOf({ warrior: 50 }), T0)
    for (let t = T0 + 1000; fighting.battles.length === 0 || fighting.battles[0].round < 1; t += 1000) fighting = advance(fighting, t)
    // Le camp n'est plus sur la carte : avant les camps qui apparaissent au hasard, ils avaient leur place sur la carte commune.
    const lost = JSON.parse(JSON.stringify({ ...fighting, camps: fighting.camps.filter((camp) => camp.id !== CAMP_ID) }))
    const restored = restoreState(lost)!
    expect(restored).not.toBeNull()
    expect(restored.city).toEqual(game.city)
    expect(restored.armies).toEqual([])
    expect(restored.battles).toEqual([])
    expect(restored.troops.warrior).toBeGreaterThan(10)
    // Une armée qui marchait seulement vers un camp disparu reste dehors : elle s'arrêtera là où elle est.
    const marching = startMarch({ ...game, troops: armyOf({ warrior: 60 }) }, { type: 'camp', camp: CAMP_ID }, armyOf({ warrior: 50 }), T0)
    const gone = restoreState(JSON.parse(JSON.stringify({ ...marching, camps: [] })))!
    expect(gone.armies).toHaveLength(1)
    const stopped = advance(gone, T0 + 2000)
    expect(stopped.armies[0]).toMatchObject({ order: null, status: 'idle' })
  })

  it('un dragon né avant les natures en reçoit une, toujours la même ; un œuf n’en a pas encore', () => {
    const game = newGame('humans', T0)
    const grown = { stage: 'grown', hatchAt: null, xp: 0, restUntil: null }
    const nature = restoreState({ ...game, dragon: grown })!.dragon!.nature
    expect(DRAGON_NATURES.map((n) => n.id)).toContain(nature)
    expect(restoreState({ ...game, dragon: grown })!.dragon!.nature).toBe(nature)
    // Une nature inconnue est remplacée ; une nature connue est gardée.
    expect(restoreState({ ...game, dragon: { ...grown, nature: 'plasma' } })!.dragon!.nature).toBe(nature)
    expect(restoreState({ ...game, dragon: { ...grown, nature: 'frost' } })!.dragon!.nature).toBe('frost')
    expect(restoreState({ ...game, dragon: { ...grown, stage: 'egg' } })!.dragon!.nature).toBeNull()
  })

  it('reprend les blessés et leurs soins, mais pas des soins abîmés', () => {
    const game = newGame('humans', T0)
    const group = { unit: 'warrior' as const, count: 3, startedAt: T0, endsAt: T0 + 5000 }
    const healing = { startedAt: T0, healed: 2, groups: [group] }
    const helps = { autoHealing: { on: true, reserve: 0.5 }, healingHelps: [{ at: T0 + 1, startedAt: T0, cut: 1000 }] }
    const cared = { ...game, wounded: armyOf({ archer: 2 }), healing, ...helps }
    expect(restoreState(JSON.parse(JSON.stringify(cared)))).toEqual(cared)
    for (const broken of [{ endsAt: 'bientôt' }, { count: 0.5 }, { count: -3 }, { unit: 'licorne' }])
      expect(restoreState({ ...cared, healing: { ...healing, groups: [{ ...group, ...broken }] } })).toBeNull()
    expect(restoreState({ ...cared, healing: { startedAt: T0, healed: 0 } })).toBeNull()
    // Une réserve inconnue revient à « rien », une aide abîmée s'oublie.
    const odd = restoreState({ ...cared, autoHealing: { on: 'oui', reserve: 3 }, healingHelps: [{ at: null }] })
    expect(odd).toMatchObject({ autoHealing: { on: false, reserve: 0 }, healingHelps: [] })
    expect(restoreState({ ...cared, wounded: { archer: Number.NaN } })).toBeNull()
  })

  it('des soins d’avant les lits d’un seul blessé continuent, et finissent à l’heure prévue', () => {
    const { autoHealing: _auto, healingHelps: _helps, ...game } = newGame('humans', T0)
    const { healed: _healed, ...stats } = game.stats
    // (Une version plus ancienne encore ne comptait pas toutes les troupes : elles valent zéro.)
    const healing = { troops: { warrior: 3, archer: 2 }, startedAt: T0 - 1000, endsAt: T0 + 60_000 }
    const restored = restoreState({ ...game, stats, healing })!
    const span = { startedAt: T0 - 1000, endsAt: T0 + 60_000 }
    expect(restored).toMatchObject({ autoHealing: { on: false, reserve: 0 }, healingHelps: [], stats: { healed: 0 } })
    expect(restored.healing).toEqual({
      startedAt: T0 - 1000,
      healed: 0,
      groups: [
        { unit: 'warrior', count: 3, ...span },
        { unit: 'archer', count: 2, ...span },
      ],
    })
    expect(advance(restored, T0 + 59_999).troops).toEqual(restored.troops)
    const done = advance(restored, T0 + 60_000)
    expect(done.healing).toBeNull()
    expect(done.troops.warrior - restored.troops.warrior).toBe(3)
    expect(done.troops.archer - restored.troops.archer).toBe(2)
  })

  it('une partie d’avant les sorts qui se rechargent peut relancer chaque sort', () => {
    const { spellsReadyAt: _ready, ...old } = newGame('humans', T0)
    expect(restoreState(old)!.spellsReadyAt).toEqual({})
    // Une heure de recharge abîmée : la partie ne peut pas être reprise.
    expect(restoreState({ ...old, spellsReadyAt: { mist: 'demain' } })).toBeNull()
  })

  it('une partie d’avant le grand campement n’en peuple aucun : ils se peupleront quand une armée s’en approchera', () => {
    const { encampments: _encampments, ...old } = newGame('humans', T0)
    expect(restoreState({ ...old, bands: [] })!.encampments).toEqual({})
  })

  it('une partie d’avant les grands campements nommés oublie le seul qu’elle avait (le campement des Crocs n’existe plus)', () => {
    const game = newGame('humans', T0)
    const started = startMarch(
      { ...game, troops: armyOf({ warrior: 10 }) },
      { type: 'point', x: CITY.x + 200, y: CITY.y },
      armyOf({ warrior: 10 }),
      T0,
    )
    const crocs = { ...started.bands[0], id: 990 }
    // Avant, un seul campement : `encampment`, des bandes qui en étaient (true) ou non, et une armée qui portait sa clef.
    const { encampments: _encampments, ...rest } = started
    const old = {
      ...rest,
      encampment: { resetAt: T0 + 5000, gateOpen: true, sprung: [1] },
      bands: [...started.bands.map((band) => ({ ...band, encampment: false })), { ...crocs, encampment: true }],
      armies: started.armies.map(({ keys: _keys, ...army }) => ({ ...army, key: true })),
    }
    const restored = restoreState(JSON.parse(JSON.stringify(old)))!
    expect(restored.encampments).toEqual({})
    expect(restored.bands).toEqual(started.bands)
    expect(restored.armies).toEqual(started.armies.map((army) => ({ ...army, keys: [] })))
  })

  it('oublie un grand campement qui n’existe plus : son état, ses bandes et sa clef', () => {
    const game = newGame('humans', T0)
    const started = startMarch(
      { ...game, troops: armyOf({ warrior: 10 }) },
      { type: 'point', x: CITY.x + 200, y: CITY.y },
      armyOf({ warrior: 10 }),
      T0,
    )
    const gone = 'campement-disparu'
    const saved = {
      ...started,
      encampments: { ...started.encampments, [gone]: { resetAt: T0, gateOpen: false, sprung: [] } },
      bands: [...started.bands, { ...started.bands[0], id: 999, encampment: gone }],
      armies: started.armies.map((army) => ({ ...army, keys: [gone] })),
    }
    const restored = restoreState(JSON.parse(JSON.stringify(saved)))!
    expect(restored.encampments).toEqual(started.encampments)
    expect(restored.bands).toEqual(started.bands)
    expect(restored.armies[0].keys).toEqual([])
    // Un grand campement abîmé : la partie ne peut pas être reprise.
    expect(restoreState({ ...saved, encampments: { [ENCAMPMENTS[0].id]: { resetAt: 'bientôt', gateOpen: false, sprung: [] } } })).toBeNull()
  })

  it('des rapports d’avant les sortes de camps nomment leurs camps par leur sorte', () => {
    // Avant, chaque camp était seul de sa sorte, et en portait le nom.
    const old = {
      ...newGame('humans', T0),
      reports: [
        { at: T0, foe: { type: 'camp', camp: 'wolfDen' }, sent: {}, lost: {} },
        // Un camp qui n'existe plus : son rapport ne peut plus le nommer, il est oublié.
        { at: T0, foe: { type: 'camp', camp: 'vieuxCamp' }, sent: {}, lost: {} },
      ],
    }
    const restored = restoreState(JSON.parse(JSON.stringify(old)))!
    expect(restored.reports.map((report) => report.foes)).toEqual([
      [{ type: 'camp', camp: 'wolfDen', kind: 'wolfDen', growth: OLD_CAMP_GROWTH }],
    ])
    // Une mêlée d'aujourd'hui garde ses camps tels quels.
    const game = withCamp({ ...newGame('humans', T0), bands: [], nextBandAt: null, encampments: {} }, 'goblinCamp')
    let fighting = startMarch(
      { ...game, troops: { ...game.troops, warrior: 30 } },
      { type: 'camp', camp: CAMP_ID },
      armyOf({ warrior: 30 }),
      T0,
    )
    for (let t = T0 + 1000; fighting.battles.length === 0; t += 1000) fighting = advance(fighting, t)
    expect(restoreState(JSON.parse(JSON.stringify(fighting)))!.battles).toEqual(fighting.battles)
  })

  it('une bataille commencée quand les manches duraient 2 secondes reprend sans longue attente', () => {
    const game = withCamp({ ...newGame('humans', T0), bands: [], nextBandAt: null, encampments: {} }, 'goblinCamp')
    let fighting = startMarch(
      { ...game, troops: { ...game.troops, warrior: 30 } },
      { type: 'camp', camp: CAMP_ID },
      armyOf({ warrior: 30 }),
      T0,
    )
    for (let t = T0 + 1000; fighting.battles.length === 0; t += 1000) fighting = advance(fighting, t)
    // Huit manches jouées en 16 secondes, à l'ancien rythme.
    const old = { ...fighting, battles: [{ ...fighting.battles[0], round: 8, startedAt: fighting.updatedAt - 16_000 }] }
    const restored = restoreState(JSON.parse(JSON.stringify(old)))!
    const roundsAt = (seconds: number) => advance(restored, restored.updatedAt + seconds * 1000).battles[0].round
    expect(roundsAt(BATTLE_ROUND_SECONDS - 1)).toBe(8)
    expect(roundsAt(BATTLE_ROUND_SECONDS)).toBe(9)
    // Reprise une seconde fois, elle ne bouge plus ; un nombre de renforts abîmé est refusé.
    expect(restoreState(JSON.parse(JSON.stringify(restored)))!.battles).toEqual(restored.battles)
    expect(restoreState(JSON.parse(JSON.stringify({ ...old, battles: [{ ...old.battles[0], helpers: 'deux' }] })))).toBeNull()
  })

  it('une mêlée d’avant le moral : chacun l’a au plein, sans poison', () => {
    const game = withCamp({ ...newGame('humans', T0), bands: [], nextBandAt: null, encampments: {} }, 'goblinCamp')
    let fighting = startMarch(
      { ...game, troops: { ...game.troops, warrior: 30 } },
      { type: 'camp', camp: CAMP_ID },
      armyOf({ warrior: 30 }),
      T0,
    )
    for (let t = T0 + 1000; fighting.battles.length === 0; t += 1000) fighting = advance(fighting, t)
    const battle = fighting.battles[0]
    const old = {
      ...fighting,
      battles: [
        {
          ...battle,
          allies: battle.allies.map(({ morale: _m, poison: _p, ...ally }) => ally),
          foes: battle.foes.map(({ morale: _m, crits: _c, evaded: _e, regen: _r, ...foe }) => foe),
        },
      ],
    }
    const restored = restoreState(JSON.parse(JSON.stringify(old)))!
    expect(restored.battles).toEqual([battle])
    expect(restored.battles[0].allies[0]).toMatchObject({ morale: MORALE_MAX, poison: null })
    expect(restored.battles[0].foes[0]).toMatchObject({ morale: MORALE_MAX, crits: 0, evaded: 0, regen: 0 })
    // Un moral ou un poison abîmés : la partie n'est pas reprise.
    const broken = (ally: object) => ({ ...fighting, battles: [{ ...battle, allies: [{ ...battle.allies[0], ...ally }] }] })
    expect(restoreState(JSON.parse(JSON.stringify(broken({ morale: 'haut' }))))).toBeNull()
    expect(restoreState(JSON.parse(JSON.stringify(broken({ poison: { damage: 'beaucoup', rounds: 2 } }))))).toBeNull()
  })

  it('une bande et une mêlée d’avant la force des monstres comptent leurs monstres une seule fois', () => {
    const game = withCamp({ ...newGame('humans', T0), bands: [], nextBandAt: null, encampments: {} }, 'goblinCamp')
    let fighting = startMarch(
      { ...game, troops: { ...game.troops, warrior: 30 } },
      { type: 'camp', camp: CAMP_ID },
      armyOf({ warrior: 30 }),
      T0,
    )
    for (let t = T0 + 1000; fighting.battles.length === 0; t += 1000) fighting = advance(fighting, t)
    const battle = fighting.battles[0]
    const band = newGame('humans', T0).bands[0]
    const { growth: _g, ...oldBand } = band
    const old = { ...fighting, bands: [oldBand], battles: [{ ...battle, foes: battle.foes.map(({ growth: _f, ...foe }) => foe) }] }
    const restored = restoreState(JSON.parse(JSON.stringify(old)))!
    expect(restored.bands).toEqual([{ ...band, growth: 1 }])
    expect(restored.battles[0].foes[0].growth).toBe(1)
    // Une taille abîmée : la partie n'est pas reprise.
    for (const growth of ['grande', 0]) {
      expect(restoreState(JSON.parse(JSON.stringify({ ...fighting, bands: [{ ...band, growth }] })))).toBeNull()
    }
  })

  it('un héros d’avant les attributs reçoit tous ses points ; dans une mêlée d’avant, il ne fait que commander', () => {
    const game = withCamp({ ...newGame('humans', T0), bands: [], nextBandAt: null, encampments: {} }, 'goblinCamp')
    const ysolde = { id: 'ysolde' as const, level: 3, xp: 10 }
    const recruited = {
      ...game,
      heroes: [{ ...ysolde, talents: {}, attributes: noAttributes(), restUntil: null, equipment: {}, formation: null, trophies: [] }],
    }
    const troops = armyOf({ warrior: 30 })
    let fighting = startMarch({ ...recruited, troops }, { type: 'camp', camp: CAMP_ID }, troops, T0, 'ysolde')
    for (let t = T0 + 1000; fighting.battles.length === 0; t += 1000) fighting = advance(fighting, t)
    const battle = fighting.battles[0]
    expect(battle.allies[0].hero).toMatchObject({ id: 'ysolde', rage: 0 })
    const old = {
      ...fighting,
      heroes: [{ ...ysolde, skills: { rally: 1 } }],
      battles: [{ ...battle, allies: battle.allies.map(({ hero: _h, inspired: _i, ...ally }) => ally) }],
    }
    const restored = restoreState(JSON.parse(JSON.stringify(old)))!
    expect(restored.heroes).toEqual([
      { ...ysolde, talents: {}, attributes: noAttributes(), restUntil: null, equipment: {}, formation: null, trophies: [] },
    ])
    expect(attributePoints(restored.heroes[0])).toBe(3 * HERO_ATTRIBUTE_POINTS)
    expect(restored.battles[0].allies[0]).toMatchObject({ hero: null, inspired: null })
    // Des attributs, un repos ou un héros au combat abîmés : la partie n'est pas reprise.
    const hurt = (hero: object) => ({ ...fighting, heroes: [{ ...fighting.heroes[0], ...hero }] })
    expect(restoreState(JSON.parse(JSON.stringify(hurt({ attributes: { vigor: 'beaucoup' } }))))).toBeNull()
    expect(restoreState(JSON.parse(JSON.stringify(hurt({ restUntil: 'demain' }))))).toBeNull()
    const enraged = {
      ...fighting,
      battles: [{ ...battle, allies: [{ ...battle.allies[0], hero: { ...battle.allies[0].hero!, rage: 'pleine' } }] }],
    }
    expect(restoreState(JSON.parse(JSON.stringify(enraged)))).toBeNull()
  })

  it('l’équipement relu : les objets inconnus disparaissent, chacun reste à sa place ; avant, rien n’était trouvé', () => {
    const game = newGame('humans', T0)
    const sword = { id: 7, kind: 'sword' as const, rarity: 'rare' as const, level: 2 }
    const old = {
      ...game,
      items: [sword, { id: 8, kind: 'trident', rarity: 'rare', level: 1 }, { id: 9, kind: 'ring', rarity: 'mythic', level: 1 }],
      heroes: [
        {
          id: 'garrok' as const,
          level: 2,
          xp: 0,
          skills: {},
          // Une épée portée comme un bijou n'est pas à sa place.
          equipment: {
            weapon: { ...sword, id: 10 },
            jewel: { ...sword, id: 11 },
            armor: { id: 12, kind: 'plate', rarity: 'epic', level: 'haut' },
          },
        },
      ],
    }
    const restored = restoreState(JSON.parse(JSON.stringify(old)))!
    expect(restored.items).toEqual([sword])
    expect(restored.heroes[0].equipment).toEqual({ weapon: { ...sword, id: 10 } })
    // Une partie d'avant l'équipement : un coffre vide, des héros sans rien.
    const before = restoreState(
      JSON.parse(JSON.stringify({ ...game, items: undefined, heroes: [{ id: 'thalia', level: 1, xp: 0, skills: {} }] })),
    )!
    expect(before.items).toEqual([])
    expect(before.heroes[0].equipment).toEqual({})
  })

  it('oublie une bande sans monstres, qu’une ancienne version laissait parfois sur la carte', () => {
    const game = newGame('humans', T0)
    const empty = { ...game.bands[0], monsters: { wolf: 0 } }
    expect(restoreState({ ...game, bands: [empty, ...game.bands.slice(1)] })!.bands).toEqual(game.bands.slice(1))
  })

  it('complète une partie enregistrée par une version plus ancienne', () => {
    const training = { unit: 'warrior', count: 5, startedAt: T0, endsAt: T0 + 1000 }
    const old = {
      race: 'dwarves',
      updatedAt: T0,
      resources: { food: 10, wood: 20, stone: 30, gold: 40 },
      levels: { castle: 2 },
      troops: { archer: 3 },
      training,
      expedition: null,
      reports: [{ at: T0, camp: 'wolfDen', victory: true, sent: {}, lost: {} }],
      desertions: 4,
    }
    const state = restoreState(old)
    expect(state).toMatchObject({
      race: 'dwarves',
      resources: { food: 10, wood: 20, stone: 30, gold: 40, mana: 0 },
      levels: { ...START_LEVELS, castle: 2 },
      techs: emptyTechs(),
      troops: armyOf({ archer: 3 }),
      trainings: [training],
      heroes: [],
      armies: [],
      battles: [],
      stats: { victories: 0, bandsDefeated: 0, gathered: 0, raidsRepelled: 0, campsDefeated: {} },
      quests: [],
      // Avant les créatures légendaires, personne n'avait de dragon.
      dragon: null,
      // Un Château de niveau 2 n'attire pas encore les raids.
      nextRaidAt: null,
      constructions: [],
      research: null,
      spells: [],
      // Avant l'hôpital, personne n'était blessé.
      wounded: emptyArmy(),
      stretchers: [],
      healing: null,
      // Avant les pierres de passage, personne n'en avait.
      travelStones: 0,
    })
    expect(state?.reports[0]).toMatchObject({
      // Avant que les camps aient une sorte, chacun était seul de la sienne, et portait son nom.
      foe: { type: 'camp', camp: 'wolfDen', kind: 'wolfDen' },
      foes: [{ type: 'camp', camp: 'wolfDen', kind: 'wolfDen' }],
      ambush: false,
      outcome: 'victory',
      startedAt: T0,
      enemies: {},
      enemyLost: {},
      loot: {},
      starving: false,
      rounds: [],
      hero: null,
      siege: null,
      dragon: null,
      wounded: emptyArmy(),
    })
    // Avant les bandes et les gisements, la carte était vide : arrivée sur la carte commune, la cité en trouve autour
    // d'elle, comme une nouvelle partie.
    expect(state!.bands.filter((band) => !band.encampment).length).toBeGreaterThan(0)
    expect(state!.nodes.length).toBeGreaterThan(0)
    // Ce qui n'existe plus dans le jeu est oublié.
    expect(state).not.toHaveProperty('desertions')
    expect(state).not.toHaveProperty('training')
  })

  it('fait rentrer à la cité les armées parties avec une version plus ancienne', () => {
    const old = {
      race: 'humans',
      updatedAt: T0,
      troops: { warrior: 2 },
      resources: { food: 100, wood: 100, stone: 100, gold: 100, mana: 100 },
      expeditions: [
        // Sur le chemin du retour, butin en poche (la toute première version).
        {
          camp: 'goblinCamp',
          troops: { warrior: 10, archer: 0, rider: 0, mage: 0 },
          departedAt: T0 - 2000,
          arrivesAt: T0 - 1000,
          returnsAt: T0 + 5000,
          result: { survivors: { warrior: 7, archer: 0, rider: 0, mage: 0 }, loot: { gold: 80 } },
        },
        // En route vers une bande (la version d'avant les ordres sur la carte).
        {
          id: 4,
          target: { type: 'band', band: 2 },
          troops: { warrior: 0, archer: 3, rider: 0, mage: 0 },
          loot: { wood: 50 },
          returning: false,
        },
      ],
    }
    const state = restoreState(old)
    expect(state?.armies).toEqual([])
    expect(state?.troops).toEqual(armyOf({ warrior: 9, archer: 3 }))
    expect(state?.resources).toMatchObject({ gold: 180, wood: 150, food: 100 })
  })

  it('reprend le chantier d’une version qui n’en avait qu’un', () => {
    const construction = { building: 'farm', targetLevel: 3, startedAt: T0, endsAt: T0 + 5000 }
    const state = restoreState({ ...newGame('humans', T0), constructions: undefined, construction })!
    expect(state.constructions).toEqual([construction])
    expect(state).not.toHaveProperty('construction')
  })

  it('une bataille d’avant les troupes de race continue, sans troupe de race', () => {
    const four = { warrior: 30, archer: 0, rider: 0, mage: 0 }
    const game = withCamp(withoutBands(newGame('humans', T0)), 'wolfDen')
    const den = game.camps.find((camp) => camp.id === CAMP_ID)!
    const battle = {
      id: 9,
      army: 5,
      band: null,
      foe: { type: 'camp', camp: den.id, kind: 'wolfDen' },
      ambush: false,
      startedAt: T0,
      sent: four,
      enemies: { wolf: 8 },
      armyHealth: { warrior: 1500, archer: 0, rider: 0, mage: 0 },
      foeHealth: { wolf: 320 },
      healthFactor: 1,
      starving: false,
      rounds: [],
    }
    const army = { id: 5, troops: four, position: den.position, order: null, status: 'fighting', load: {}, fought: [] }
    const state = restoreState({ ...game, armies: [army], battles: [battle] })!
    expect(state.armies[0].troops).toEqual(armyOf({ warrior: 30 }))
    // Elle devient une mêlée à deux : l'armée face au camp.
    expect(state.battles[0].allies[0]).toMatchObject({ ref: 'army:5', target: `camp:${den.id}`, health: armyOf({ warrior: 1500 }) })
    expect(state.battles[0].foes[0]).toMatchObject({
      ref: `camp:${den.id}`,
      camp: den.id,
      target: 'army:5',
      foe: { type: 'camp', camp: den.id, kind: 'wolfDen', growth: OLD_CAMP_GROWTH },
    })
    // La bataille se joue jusqu'au bout, sans valeur absurde.
    const later = advance(state, T0 + 10 * 60_000)
    expect(later.battles).toEqual([])
    expect(later.reports[0].outcome).toBe('victory')
    expect(later.stats.campsDefeated).toEqual({ wolfDen: 1 })
    expect(Object.values(later.reports[0].lost).every(Number.isFinite)).toBe(true)
  })

  it('une rencontre revient telle quelle ; abîmée, l’armée reprend sa vie sans elle', () => {
    const counts = armyOf({ warrior: 4 })
    const duel = {
      id: 3,
      foe: { account: 2, name: 'Morgane', tag: null },
      foeArmy: 1,
      attacking: true,
      started: true,
      startAt: T0,
      endAt: T0 + 3000,
      place: { x: 700, y: 600 },
      foePlace: { x: 746, y: 600 },
      result: {
        outcome: 'victory',
        survivors: counts,
        mana: {},
        heroFought: false,
        heroFell: false,
        dragonFell: false,
        starving: false,
        rounds: [{ dealt: 1, taken: 1, lost: {}, enemyLost: {} }],
      },
      foes: { troops: counts, lost: counts, hero: null, dragon: false },
      loot: { gold: 5 },
      ours: [{ warrior: 4 }],
      theirs: [{}],
      cut: false,
      then: null,
    }
    const army = {
      id: 5,
      troops: counts,
      position: { x: 700, y: 600 },
      order: null,
      plan: [],
      status: 'fighting',
      load: {},
      fought: [],
      escaped: [],
      hero: null,
      dragon: false,
      keys: [],
      duel,
    }
    const restored = (changed: object) =>
      restoreState({ ...newGame('orcs', T0), armies: [{ ...army, duel: { ...duel, ...changed } }] })!.armies[0]
    expect(restored({}).duel).toEqual(duel)
    expect(restored({ ours: [] })).toMatchObject({ duel: null, status: 'idle' })
    expect(restored({ endAt: 'demain' })).toMatchObject({ duel: null, status: 'idle' })
  })

  it('les armées d’avant les héros partent sans héros', () => {
    const army = {
      id: 5,
      troops: armyOf({ warrior: 4 }),
      position: { x: 700, y: 600 },
      order: null,
      status: 'idle',
      load: {},
      fought: [],
    }
    const state = restoreState({ ...newGame('orcs', T0), heroes: undefined, armies: [army] })!
    expect(state.heroes).toEqual([])
    // Et avant le mana, ses lanceurs de sorts étaient au plein ; avant les attaques entre joueurs, elle ne marchait sur aucune cité.
    expect(state.armies).toEqual([
      {
        ...army,
        hero: null,
        dragon: false,
        keys: [],
        escaped: [],
        plan: [],
        mana: { points: {}, at: T0 },
        war: null,
        duel: null,
        post: null,
        wounded: emptyArmy(),
        supplies: { bandages: 0, rations: 0 },
        rest: null,
        rally: null,
        outrun: null,
      },
    ])
  })

  it('un plan de marche se relit, sans ses étapes abîmées, et une bande d’avant les retraites poursuivies ne se regroupe pas', () => {
    const plan = [{ type: 'band', band: 3 }, { type: 'dragon' }, null, { type: 'city' }]
    const game = newGame('humans', T0)
    const army = {
      id: 5,
      troops: armyOf({ warrior: 4 }),
      position: { x: 700, y: 600 },
      order: { type: 'point', x: 1, y: 2 },
      status: 'marching',
    }
    const old = {
      ...game,
      armies: [{ ...army, load: {}, fought: [], plan }],
      bands: game.bands.map(({ regroupUntil: _, ...band }) => band),
    }
    const state = restoreState(old)!
    expect(state.armies[0].plan).toEqual([{ type: 'band', band: 3 }, { type: 'city' }])
    expect(state.bands.length).toBeGreaterThan(0)
    expect(state.bands.every((band) => band.regroupUntil === null)).toBe(true)
  })

  it('une cité d’avant les raids attire son premier raid si son Château est assez grand', () => {
    const game = withCamp(newGame('humans', T0), 'wolfDen')
    const old = {
      ...game,
      levels: { ...game.levels, castle: RAID_CASTLE_LEVEL },
      nextRaidAt: undefined,
      bands: game.bands.map(({ raid: _, ...band }) => band),
      stats: { victories: 2, bandsDefeated: 1, gathered: 0 },
    }
    const state = restoreState(old)!
    expect(state.nextRaidAt).toBe(T0 + RAID_FIRST_SECONDS * 1000)
    expect(state.bands).toEqual(game.bands)
    expect(state.stats).toEqual({ ...emptyStats(), victories: 2, bandsDefeated: 1 })
    // La bataille d'une version d'avant les raids se livrait dehors.
    const fight = {
      id: 9,
      army: 5,
      band: null,
      foe: { type: 'camp', camp: CAMP_ID, kind: 'wolfDen' },
      ambush: false,
      startedAt: T0,
      sent: { warrior: 10 },
      enemies: { wolf: 6 },
      armyHealth: { warrior: 400 },
      foeHealth: { wolf: 300 },
      healthFactor: 1,
      starving: false,
      rounds: [],
    }
    const battle = { ...game, battles: [fight] }
    expect(restoreState(battle)!.battles[0].allies[0].siege).toBeNull()
    // Un rapport de siège garde son armée vide (null), un très vieux rapport reçoit l'armée 0.
    const reports = [
      { at: T0, army: null, foe: { type: 'band', kind: 'wolves', level: 1, raid: true }, outcome: 'victory' },
      { at: T0, camp: 'wolfDen', victory: true },
    ]
    expect(restoreState({ ...game, reports })!.reports.map((report) => report.army)).toEqual([null, 0])
    // Avec un Château plus petit, aucun raid ne se prépare.
    expect(restoreState({ ...old, levels: { castle: RAID_CASTLE_LEVEL - 1 } })!.nextRaidAt).toBeNull()
  })

  it('fait patrouiller les bandes d’avant les rondes autour de l’endroit où elles étaient', () => {
    const old = {
      race: 'humans',
      updatedAt: T0,
      // (Une cité déjà sur la carte commune : sinon, ses bandes disparaîtraient avec les premiers alentours.)
      city: CITY,
      bands: [{ id: 3, kind: 'goblins', level: 2, position: { x: 900, y: 200 }, monsters: { goblin: 9 } }],
      reports: [
        {
          at: T0,
          army: 4,
          foe: { type: 'band', kind: 'wolves', level: 1 },
          ambush: true,
          victory: false,
          sent: { warrior: 5, archer: 0, rider: 0, mage: 0 },
          lost: { warrior: 5, archer: 0, rider: 0, mage: 0 },
          enemyLost: {},
          loot: {},
        },
      ],
    }
    const state = restoreState(old)!
    expect(state.bands[0]).toMatchObject({
      id: 3,
      kind: 'goblins',
      level: 2,
      home: { x: 900, y: 200 },
      since: T0,
      raid: false,
    })
    expect(bandPosition(state.bands[0], T0 + 10_000)).not.toEqual(bandPosition(state.bands[0], T0))
    expect(state.reports[0]).toMatchObject({ ambush: true, outcome: 'defeat' })
  })
})

describe('les attaques entre joueurs', () => {
  const WAR = {
    id: 7,
    target: { account: 2, name: 'Morgane', tag: null },
    place: { x: CITY.x + 300, y: CITY.y },
    route: [CITY, { x: CITY.x + 300, y: CITY.y }],
    departAt: T0,
    arriveAt: T0 + 30_500,
    result: null,
  }

  it('une partie d’avant les attaques n’en a aucune ; une marche ou une attaque abîmée est oubliée', () => {
    const old = { ...newGame('humans', T0) } as Partial<GameState>
    delete old.incoming
    delete old.shieldUntil
    const state = restoreState(old)!
    expect(state.incoming).toEqual([])
    expect(state.shieldUntil).toBe(0)

    const marching = newGame('humans', T0)
    const army = {
      id: 5,
      troops: armyOf({ warrior: 4 }),
      position: { ...CITY },
      order: null,
      status: 'marching' as const,
      load: {},
      fought: [],
      escaped: [],
      hero: null,
      dragon: false,
      keys: [],
      mana: { points: {}, at: T0 },
    }
    const incoming = {
      id: 9,
      attacker: { account: 3, name: 'Gauvain', tag: 'TAB' },
      route: WAR.route,
      departAt: T0,
      arriveAt: T0 + 30_500,
      result: null,
    }
    const kept = restoreState({ ...marching, armies: [{ ...army, war: WAR }], incoming: [incoming], shieldUntil: T0 + 1000 })!
    // (Une marche d'avant les garnisons visait une cité : elle n'a pas de poste.)
    expect(kept.armies[0].war).toEqual({ ...WAR, post: null })
    expect(kept.incoming).toEqual([incoming])
    expect(kept.shieldUntil).toBe(T0 + 1000)
    const damaged = restoreState({
      ...marching,
      armies: [{ ...army, war: { ...WAR, arriveAt: 'bientôt' } }],
      incoming: [{ ...incoming, route: [] }, incoming],
      shieldUntil: 'jamais',
    })!
    expect(damaged.armies[0].war).toBeNull()
    expect(damaged.incoming).toEqual([incoming])
    expect(damaged.shieldUntil).toBe(0)
  })

  it('une armée garde sa garnison, et une marche sur un poste ; une garnison abîmée ou un poste inconnu sont oubliés', () => {
    const marching = newGame('humans', T0)
    const army = {
      id: 5,
      troops: armyOf({ warrior: 4 }),
      position: { ...CITY },
      order: null,
      status: 'marching' as const,
      load: {},
      fought: [],
      escaped: [],
      hero: null,
      dragon: false,
      keys: [],
      mana: { points: {}, at: T0 },
      war: null,
    }
    const target = { post: { type: 'structure', id: 12, kind: 'tower' }, guild: { id: 4, name: 'Les Lys', tag: 'LYS' } }
    const post = { ...target, place: WAR.place, route: WAR.route, departAt: T0, arriveAt: T0 + 30_500, defenses: [], leaveAt: null }
    const kept = restoreState({
      ...marching,
      armies: [
        { ...army, post },
        { ...army, id: 6, war: { ...WAR, target: null, post: target } },
      ],
    })!
    expect(kept.armies[0].post).toEqual(post)
    expect(kept.armies[1].war).toEqual({ ...WAR, target: null, post: target })
    const damaged = restoreState({
      ...marching,
      armies: [
        { ...army, post: { ...post, leaveAt: 'bientôt' } },
        { ...army, id: 6, post: { ...post, post: { type: 'place', place: 'nulle-part' } } },
        { ...army, id: 7, war: { ...WAR, post: target } },
      ],
    })!
    expect(damaged.armies.map((entry) => [entry.post, entry.war])).toEqual([
      [null, null],
      [null, null],
      [null, null],
    ])
  })
})

describe('le brouillard de guerre et les éclaireurs', () => {
  const ROUTE = [CITY, { x: CITY.x + 2000, y: CITY.y }]
  const SCOUT = {
    id: 40,
    target: { type: 'point' },
    spy: null,
    place: ROUTE[1],
    route: ROUTE,
    departAt: T0,
    arriveAt: T0 + 100_500,
    arrived: false,
    returnAt: T0 + 200_500,
    result: null,
  }
  const MORGANE = { account: 2, name: 'Morgane', tag: 'LYS' }

  it('une partie d’avant la brume voit les alentours de sa cité, et ceux de ses armées', () => {
    const troops = armyOf({ warrior: 5 })
    const out = startMarch({ ...newGame('humans', T0), troops }, { type: 'point', x: CITY.x + 300, y: CITY.y }, troops, T0)
    const far = { x: CITY.x + 2500, y: CITY.y }
    const old = { ...out, armies: out.armies.map((army) => ({ ...army, position: far })) } as Partial<GameState>
    delete old.explored
    delete old.scouts
    delete old.scoutReports
    delete old.spotted
    const state = restoreState(old)!
    expect(state.explored).toBe(reveal(reveal(emptyFog(), CITY, CITY_SIGHT), far, ARMY_SIGHT))
    expect(isExplored(state.explored, far)).toBe(true)
    expect(state.scouts).toEqual([])
    expect(state.scoutReports).toEqual([])
    expect(state.spotted).toEqual([])
    expect(state.stats.scouted).toBe(0)
    // Une brume abîmée (une autre taille de carte, un signe inconnu) est refaite de même.
    expect(restoreState({ ...newGame('humans', T0), explored: 'abîmée' })!.explored).toBe(reveal(emptyFog(), CITY, CITY_SIGHT))
  })

  it('garde ses éclaireurs, ses rapports et les espions repérés ; oublie ce qui est abîmé, et les lieux qui n’existent plus', () => {
    const game = newGame('humans', T0)
    const spy = { ...SCOUT, id: 41, spy: 31, target: { type: 'player', ...MORGANE }, result: { type: 'missed' } }
    const post = {
      ...SCOUT,
      id: 42,
      spy: 32,
      target: { type: 'post', post: { type: 'structure', id: 12, kind: 'tower' }, guild: { id: 4, name: 'Les Lys', tag: 'LYS' } },
    }
    const shrine = GEOGRAPHY.places[0].id
    const report = {
      kind: 'scout',
      id: 39,
      at: T0,
      target: { type: 'point' },
      place: ROUTE[1],
      result: null,
      found: { places: [shrine, 'nulle-part'], encampments: [ENCAMPMENTS[0].id, 'disparu'] },
    }
    const spied = { kind: 'spied', id: 31, at: T0, spy: MORGANE }
    const notice = { id: 33, at: T0 + 5000, spy: MORGANE }
    const kept = restoreState({
      ...game,
      scouts: [SCOUT, spy, post, { ...SCOUT, id: 43, arriveAt: 'bientôt' }, { ...spy, id: 44, result: { type: 'city', castle: 'dix' } }],
      scoutReports: [report, spied, { ...spied, spy: null }],
      spotted: [notice, { ...notice, at: null }],
    })!
    expect(kept.scouts).toEqual([SCOUT, spy, post])
    expect(kept.scoutReports).toEqual([{ ...report, found: { places: [shrine], encampments: [ENCAMPMENTS[0].id] } }, spied])
    expect(kept.spotted).toEqual([notice])
    // Ce qu'a vu un éclaireur, avec les troupes qu'une version plus ancienne ne comptait pas encore.
    const city = {
      type: 'city',
      castle: 10,
      troops: { warrior: 5 },
      wounded: 0,
      guards: 3,
      walls: 2,
      dragon: null,
      armiesOut: 1,
      plunder: { food: 9 },
      shieldUntil: 0,
    }
    const seen = restoreState({ ...game, scouts: [{ ...spy, result: city }] })!
    expect(seen.scouts[0].result).toEqual({ ...city, troops: armyOf({ warrior: 5 }) })
  })
})
