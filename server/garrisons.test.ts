import { describe, expect, it } from 'vitest'
import {
  FORT_HITS,
  FORT_HIT_GAP_SECONDS,
  GARRISON_MAX_ARMIES,
  WAR_CASTLE_LEVEL,
  type Army,
  type Point,
} from '../src/game/config.ts'
import { GEOGRAPHY } from '../src/game/geography.ts'
import { getPlace } from '../src/game/holy.ts'
import { advance, armySize, distance, emptyArmy, type GameState } from '../src/game/rules.ts'
import { restoreState } from '../src/game/save.ts'
import { buildable } from '../src/game/territory.ts'
import { nameKey } from './auth.ts'
import { richGame, T0, testServer } from './testServer.ts'

type Server = ReturnType<typeof testServer>

const HOUR = 60 * 60 * 1000
/** Trois places de départ voisines : celle d'Arthur, l'assaillant, puis celles de Gauvain et Morgane, des Lys. */
const HOME: Point = GEOGRAPHY.starts[Math.floor(GEOGRAPHY.starts.length / 3)]
const [NEXT_DOOR, FAR] = GEOGRAPHY.starts
  .filter((start) => distance(start, HOME) > 1)
  .sort((a, b) => distance(a, HOME) - distance(b, HOME))
const LYS = { name: 'Les Lys', tag: 'LYS', emblem: '🌹', description: 'Fidèles.', open: true }
const TABLE = { name: 'La Table', tag: 'TBL', emblem: '⚔️', description: 'Ronde.', open: true }

function troops(counts: Partial<Army>): Army {
  return { ...emptyArmy(), ...counts }
}

/** Une cité du premier palier des attaques, à cette place, avec ces troupes (sans bandes autour). */
function city(place: Point, army: Partial<Army> = {}): GameState {
  const game = richGame({ castle: WAR_CASTLE_LEVEL, hospital: 3 })
  return { ...game, city: { ...place }, troops: troops(army), bands: [], nextBandAt: null }
}

/** Le premier endroit où l'on peut bâtir autour de `center`, entre ces distances. */
function spotNear(center: Point, from: number, to: number): Point {
  for (let radius = from; radius <= to; radius += 20) {
    for (let i = 0; i < 32; i++) {
      const angle = (i / 32) * 2 * Math.PI
      const point = { x: Math.round(center.x + radius * Math.cos(angle)), y: Math.round(center.y + radius * Math.sin(angle)) }
      if (buildable(point)) return point
    }
  }
  throw new Error('Aucun endroit où bâtir')
}

function accountId(server: Server, name: string): number {
  return server.store.findAccount(nameKey(name))!.id
}

function savedGame(server: Server, name: string): GameState {
  return restoreState(server.store.loadGame(accountId(server, name)))!
}

/**
 * Arthur (l'assaillant, à sa place), Gauvain et Morgane (les Lys, que Gauvain fonde) ; les Lys ont un fort et une
 * tour, finis. Renvoie leurs jetons, le numéro de la guilde et ceux de ses bâtiments.
 */
async function setting(server: Server, armies: { Arthur?: Partial<Army>; Gauvain?: Partial<Army>; Morgane?: Partial<Army> } = {}) {
  const places: Record<string, Point> = { Arthur: HOME, Gauvain: NEXT_DOOR, Morgane: FAR }
  const tokens: Record<string, string> = {}
  for (const name of ['Arthur', 'Gauvain', 'Morgane'] as const) {
    tokens[name] = await server.register(name)
    server.giveGame(name, city(places[name], armies[name] ?? { warrior: 2000, archer: 1000 }))
  }
  expect((await server.call('POST', '/api/guilds', { token: tokens.Gauvain, body: LYS })).status).toBe(201)
  const guild = (await server.call('GET', '/api/guild', { token: tokens.Gauvain })).data.guild.id as number
  expect((await server.call('POST', `/api/guilds/${guild}/join`, { token: tokens.Morgane, body: {} })).data.joined).toBe(true)
  const fortSpot = spotNear(NEXT_DOOR, 400, 1500)
  const towerSpot = spotNear(fortSpot, 300, 500)
  const fort = server.store.guilds.addStructure(guild, 'fort', fortSpot, T0 - 6 * HOUR, T0 - 2 * HOUR)
  const tower = server.store.guilds.addStructure(guild, 'tower', towerSpot, T0 - 2 * HOUR, T0 - HOUR)
  return { tokens, guild, fort, tower, fortSpot, towerSpot }
}

/** Le joueur poste une armée (ces troupes, ou une armée déjà dehors) à ce poste. */
function station(server: Server, token: string, post: object, army: Partial<Army> | number) {
  const body = typeof army === 'number' ? { post, army } : { post, troops: army }
  return server.call('POST', '/api/garrison', { token, body })
}

/** Le joueur attaque ce poste avec ces troupes (ou une armée déjà dehors) ; renvoie la marche de son armée. */
async function attack(server: Server, token: string, post: object, army: Partial<Army> | number) {
  const body = typeof army === 'number' ? { post, army } : { post, troops: army }
  const sent = await server.call('POST', '/api/war', { token, body })
  expect(sent.status, JSON.stringify(sent.data)).toBe(200)
  return (sent.data.game as GameState).armies.find((candidate) => candidate.war !== null)!.war!
}

/** Ce que voit ce joueur des bâtiments des guildes, et des armées qui marchent sur les postes de sa guilde. */
async function worldOf(server: Server, token: string) {
  return (await server.call('GET', '/api/world', { token })).data
}

/** Les messages de la discussion de cette guilde, les plus récents à la fin. */
function chat(server: Server, guild: number): string[] {
  return server.store.guilds.messagesAfter(guild, 0, 1000).map((message) => message.text)
}

describe('les garnisons', () => {
  it('un membre poste une armée à un bâtiment de sa guilde : elle y marche, y reste, et la carte le montre', async () => {
    const server = testServer()
    const { tokens, tower } = await setting(server)
    // Hors de la guilde, pas de garnison ; dans la guilde, au Château des attaques seulement.
    expect(await station(server, tokens.Arthur, { structure: tower }, { warrior: 100 })).toMatchObject({ status: 409 })
    expect((await station(server, tokens.Gauvain, { structure: 999 }, { warrior: 100 })).status).toBe(404)
    expect((await station(server, tokens.Gauvain, { tower }, { warrior: 100 })).status).toBe(400)

    const sent = await station(server, tokens.Gauvain, { structure: tower }, { warrior: 100, archer: 50 })
    expect(sent.status).toBe(200)
    const army = (sent.data.game as GameState).armies[0]
    expect(army.post).toMatchObject({ post: { type: 'structure', id: tower, kind: 'tower' }, guild: { name: LYS.name, tag: LYS.tag } })
    // En chemin : ses membres la voient arriver ; personne ne garde encore la tour.
    let seen = (await worldOf(server, tokens.Morgane)).structures.find((structure: { id: number }) => structure.id === tower)
    expect(seen).toMatchObject({ garrison: { armies: 0, troops: 0 }, defenders: [{ name: 'Gauvain', troops: 150, arriving: true, mine: false }] })
    server.wait(army.post!.arriveAt - T0 + 1000)
    seen = (await worldOf(server, tokens.Gauvain)).structures.find((structure: { id: number }) => structure.id === tower)
    expect(seen).toMatchObject({ garrison: { armies: 1, troops: 150 }, defenders: [{ name: 'Gauvain', arriving: false, mine: true }] })
    // Les autres voient la garnison, pas qui la tient.
    const theirs = (await worldOf(server, tokens.Arthur)).structures.find((structure: { id: number }) => structure.id === tower)
    expect(theirs.garrison).toEqual({ armies: 1, troops: 150 })
    expect(theirs.defenders).toBeUndefined()

    // Rappelée, elle quitte son poste.
    const recalled = await server.call('POST', '/api/game/actions', {
      token: tokens.Gauvain,
      body: { type: 'order', army: army.id, target: { type: 'city' } },
    })
    expect(recalled.data.ok).toBe(true)
    expect(server.store.garrisons.ofAccount(accountId(server, 'Gauvain'))).toEqual([])
  })

  it('une garnison compte au plus huit armées', async () => {
    const server = testServer()
    const { tokens, guild, tower } = await setting(server)
    // Huit armées la tiennent déjà (on les note dans l'index : une cité ne sort pas autant d'armées).
    for (let i = 0; i < GARRISON_MAX_ARMIES; i++) {
      server.store.garrisons.put({ accountId: accountId(server, 'Gauvain'), armyId: 1000 + i, guildId: guild, post: `structure:${tower}`, arriveAt: T0, troops: 10 })
    }
    expect((await station(server, tokens.Morgane, { structure: tower }, { warrior: 10 })).data.error).toBe(
      `La garnison est au complet : ${GARRISON_MAX_ARMIES} armées au plus.`,
    )
  })

  it('une tour sans garnison tombe à la première attaque, avec sa terre ; la guilde voit venir l’armée', async () => {
    const server = testServer()
    const { tokens, guild, tower } = await setting(server)
    const war = await attack(server, tokens.Arthur, { structure: tower }, { warrior: 500 })
    expect(war).toMatchObject({ target: null, post: { post: { type: 'structure', id: tower, kind: 'tower' } } })
    expect(chat(server, guild).at(-1)).toMatch(/^⚔️ Arthur marche sur une de nos tours : arrivée dans \d+ min\.$/)
    const marches = (await worldOf(server, tokens.Morgane)).marches
    expect(marches).toEqual([
      {
        id: war.id,
        attacker: { account: accountId(server, 'Arthur'), name: 'Arthur', tag: null },
        post: `structure:${tower}`,
        route: war.route,
        departAt: war.departAt,
        arriveAt: war.arriveAt,
      },
    ])

    server.wait(war.arriveAt - T0 + 2000)
    const back = await server.call('GET', '/api/game', { token: tokens.Arthur })
    const arthur = advance(back.data.game as GameState, back.data.now)
    expect(arthur.reports[0]).toMatchObject({ foe: { type: 'post' }, outcome: 'victory', rounds: [], fate: { fell: true } })
    expect(arthur.armies[0]).toMatchObject({ war: null, status: 'idle' })
    expect(server.store.guilds.findStructure(tower)).toBeNull()
    expect(chat(server, guild).at(-1)).toBe('⚔️ Arthur a abattu une de nos tours, et sa terre avec elle.')
    expect((await worldOf(server, tokens.Morgane)).marches).toEqual([])
  })

  it('la garnison se bat tout entière : vaincue, la tour tombe et ses armées tombent ou fuient', async () => {
    const server = testServer()
    const { tokens, tower } = await setting(server, { Arthur: { warrior: 9000 } })
    const gauvain = (await station(server, tokens.Gauvain, { structure: tower }, { warrior: 60, archer: 40 })).data.game as GameState
    const morgane = (await station(server, tokens.Morgane, { structure: tower }, { warrior: 50, archer: 50 })).data.game as GameState
    server.wait(HOUR)
    const war = await attack(server, tokens.Arthur, { structure: tower }, { warrior: 9000 })
    server.wait(war.arriveAt - T0 - HOUR + 2000)
    const back = await server.call('GET', '/api/game', { token: tokens.Arthur })
    const arthur = advance(back.data.game as GameState, back.data.now)
    expect(arthur.reports[0]).toMatchObject({ outcome: 'victory', fate: { fell: true } })
    expect(arthur.reports[0].war!.armies!.map((entry) => entry.player.name)).toEqual(['Gauvain', 'Morgane'])
    expect(arthur.reports[0].rounds[0].attackers).toBe(2)
    expect(server.store.guilds.findStructure(tower)).toBeNull()
    // Chacun des défenseurs retrouve la bataille, à son heure.
    for (const [name, before] of [
      ['Gauvain', gauvain],
      ['Morgane', morgane],
    ] as const) {
      const seen = await server.call('GET', '/api/game', { token: tokens[name] })
      const game = advance(seen.data.game as GameState, seen.data.now)
      expect(game.reports[0]).toMatchObject({ foe: { type: 'player', name: 'Arthur' }, post: { post: { id: tower } } })
      expect(['defeat', 'retreat']).toContain(game.reports[0].outcome)
      expect(game.armies.every((army) => army.post === null)).toBe(true)
      expect(armySize(game.troops) + armySize(game.wounded)).toBeLessThan(armySize(before.troops) + armySize(before.armies[0].troops))
    }
    expect(server.store.garrisons.atPost(`structure:${tower}`)).toEqual([])
  })

  it('victorieuse, la garnison garde la tour, et la guilde l’apprend', async () => {
    const server = testServer()
    const { tokens, guild, tower } = await setting(server, { Arthur: { warrior: 40 }, Gauvain: { warrior: 4000, archer: 3000 } })
    await station(server, tokens.Gauvain, { structure: tower }, { warrior: 4000, archer: 3000 })
    server.wait(HOUR)
    const war = await attack(server, tokens.Arthur, { structure: tower }, { warrior: 40 })
    server.wait(war.arriveAt - T0 - HOUR + 2000)
    await server.call('GET', '/api/game', { token: tokens.Arthur })
    expect(server.store.guilds.findStructure(tower)).not.toBeNull()
    expect(chat(server, guild).at(-1)).toBe('🛡️ Une de nos tours a repoussé Arthur.')
    const seen = await server.call('GET', '/api/game', { token: tokens.Gauvain })
    const game = advance(seen.data.game as GameState, seen.data.now)
    expect(game.reports[0]).toMatchObject({ outcome: 'victory', post: { post: { id: tower } } })
    expect(game.armies[0].post).toMatchObject({ post: { id: tower }, defenses: [] })
    expect(server.store.garrisons.atPost(`structure:${tower}`)).toHaveLength(1)
  })

  it('le fort est à l’abri tant qu’une tour tient ; il ne tombe qu’à la dernière victoire, une par intervalle', async () => {
    const server = testServer()
    const { tokens, guild, fort, tower } = await setting(server)
    expect((await server.call('POST', '/api/war', { token: tokens.Arthur, body: { post: { structure: fort }, troops: { warrior: 100 } } })).data).toEqual({
      error: 'Le fort est à l’abri tant qu’une tour de sa guilde tient : abats-les d’abord.',
    })
    // La tour abattue, le fort est à portée : l'armée, restée devant, l'attaque d'où elle est.
    let war = await attack(server, tokens.Arthur, { structure: tower }, { warrior: 100 })
    server.wait(war.arriveAt - T0 + 2000)
    const armyId = savedGame(server, 'Arthur').armies[0].id
    for (let hit = 1; hit <= FORT_HITS; hit++) {
      war = await attack(server, tokens.Arthur, { structure: fort }, armyId)
      server.wait(war.arriveAt - war.departAt + 2000)
      await server.call('GET', '/api/game', { token: tokens.Arthur })
      if (hit < FORT_HITS) {
        expect(server.store.guilds.findStructure(fort)).toMatchObject({ hits: hit })
        expect(chat(server, guild).at(-1)).toBe(`⚔️ Arthur a entamé notre fort : ${hit} victoire${hit > 1 ? 's' : ''} sur ${FORT_HITS}.`)
        // Une autre victoire trop tôt ne l'entame pas davantage.
        if (hit === 1) {
          war = await attack(server, tokens.Arthur, { structure: fort }, armyId)
          server.wait(war.arriveAt - war.departAt + 2000)
          await server.call('GET', '/api/game', { token: tokens.Arthur })
          expect(server.store.guilds.findStructure(fort)).toMatchObject({ hits: 1 })
        }
        server.wait(FORT_HIT_GAP_SECONDS * 1000)
      }
    }
    expect(server.store.guilds.structuresOf(guild)).toEqual([])
    expect(chat(server, guild).at(-1)).toBe('⚔️ Arthur a abattu notre fort : tout le territoire est tombé avec lui.')
    const arthur = savedGame(server, 'Arthur')
    expect(arthur.reports[0].fate).toEqual({ fell: true, hits: FORT_HITS, counted: true })
  })

  it('quitter la guilde fait rentrer ses garnisons ; démolir un bâtiment, celles qui le gardaient', async () => {
    const server = testServer()
    const { tokens, tower } = await setting(server)
    await station(server, tokens.Morgane, { structure: tower }, { warrior: 30 })
    await station(server, tokens.Gauvain, { structure: tower }, { warrior: 30 })
    server.wait(HOUR)
    expect((await server.call('POST', '/api/guild/leave', { token: tokens.Morgane, body: {} })).status).toBe(200)
    server.wait(1000)
    let seen = await server.call('GET', '/api/game', { token: tokens.Morgane })
    expect(advance(seen.data.game as GameState, seen.data.now).armies[0]).toMatchObject({ post: null, order: { type: 'city' } })
    expect(server.store.garrisons.ofAccount(accountId(server, 'Morgane'))).toEqual([])
    // Gauvain, Suzerain, démolit la tour : son armée rentre aussi.
    expect((await server.call('DELETE', `/api/guild/structures/${tower}`, { token: tokens.Gauvain })).status).toBe(200)
    server.wait(1000)
    seen = await server.call('GET', '/api/game', { token: tokens.Gauvain })
    expect(advance(seen.data.game as GameState, seen.data.now).armies[0]).toMatchObject({ post: null, order: { type: 'city' } })
  })

  it('tant qu’une garnison garde un lieu saint, les victoires des autres guildes sur ses gardiens ne comptent pas', async () => {
    const server = testServer()
    const { tokens, guild } = await setting(server)
    const shrine = GEOGRAPHY.places.find((place) => place.kind === 'shrine')!.id
    server.store.holy.take(shrine, guild, T0)
    // Arthur fonde la Table, qui veut ce lieu.
    expect((await server.call('POST', '/api/guilds', { token: tokens.Arthur, body: TABLE })).status).toBe(201)
    const table = (await server.call('GET', '/api/guild', { token: tokens.Arthur })).data.guild.id as number
    const wins = async (count: number) => {
      const game = savedGame(server, 'Arthur')
      const before = game.stats.placeVictories[shrine] ?? 0
      server.giveGame('Arthur', { ...game, stats: { ...game.stats, placeVictories: { [shrine]: before + count } } })
      await server.call('GET', '/api/game', { token: tokens.Arthur })
    }
    const progress = () => server.store.holy.progressOf(shrine, table)

    const posted = await station(server, tokens.Gauvain, { place: shrine }, { warrior: 20 })
    expect(posted.status).toBe(200)
    const arrival = (posted.data.game as GameState).armies[0].post!.arriveAt
    server.wait(arrival - T0 + 1000)
    // La garnison garde le lieu : les victoires de la Table ne comptent pas.
    await wins(3)
    expect(progress()).toBe(0)
    // Arthur vainc la garnison ; ses victoires comptent de nouveau.
    const war = await attack(server, tokens.Arthur, { place: shrine }, { warrior: 2000 })
    expect(war.post!.post).toEqual({ type: 'place', place: shrine })
    server.wait(war.arriveAt - war.departAt + 2000)
    await server.call('GET', '/api/game', { token: tokens.Arthur })
    expect(server.store.garrisons.atPost(`place:${shrine}`)).toEqual([])
    expect(chat(server, guild).some((text) => text.startsWith(`⚔️ Arthur [TBL] a vaincu notre garnison de ${getPlace(shrine)!.name}`))).toBe(true)
    await wins(2)
    expect(progress()).toBe(2)
    // Un lieu que personne ne tient n'a pas de garnison à attaquer.
    const other = GEOGRAPHY.places.find((place) => place.kind === 'shrine' && place.id !== shrine)!.id
    expect((await server.call('POST', '/api/war', { token: tokens.Arthur, body: { post: { place: other }, troops: { warrior: 10 } } })).status).toBe(409)
  })
})
