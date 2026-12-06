import { describe, expect, it } from 'vitest'
import { CITY_SIGHT, SPY_CASTLE_LEVEL, type Army, type BuildingId, type Point } from '../src/game/config.ts'
import { emptyFog, reveal } from '../src/game/fog.ts'
import { GEOGRAPHY } from '../src/game/geography.ts'
import { advance, distance, emptyArmy, wallGuards, type GameState } from '../src/game/rules.ts'
import { restoreState } from '../src/game/save.ts'
import { buildable } from '../src/game/territory.ts'
import { nameKey } from './auth.ts'
import { richGame, T0, testServer } from './testServer.ts'

type Server = ReturnType<typeof testServer>

const HOUR = 60 * 60 * 1000
/** Arthur, et sa plus proche voisine, Morgane ; et une cité bien plus loin, que la brume cache à Arthur. */
const HOME: Point = GEOGRAPHY.starts[Math.floor(GEOGRAPHY.starts.length / 3)]
const NEXT_DOOR: Point = GEOGRAPHY.starts
  .filter((start) => distance(start, HOME) > 1)
  .sort((a, b) => distance(a, HOME) - distance(b, HOME))[0]
const AFAR: Point = GEOGRAPHY.starts
  .filter((start) => distance(start, HOME) > 2 * CITY_SIGHT && distance(start, HOME) < 3 * CITY_SIGHT)
  .sort((a, b) => distance(a, HOME) - distance(b, HOME))[0]

function troops(counts: Partial<Army>): Army {
  return { ...emptyArmy(), ...counts }
}

/** Une cité du Château des espions, à cette place, avec ces troupes et un Relais des éclaireurs (sans bandes autour). */
function city(place: Point, army: Partial<Army> = {}, levels: Partial<Record<BuildingId, number>> = {}): GameState {
  const game = richGame({ castle: SPY_CASTLE_LEVEL, walls: 4, scoutRelay: 1, ...levels })
  return { ...game, city: { ...place }, troops: troops(army), bands: [], nextBandAt: null }
}

/** La même cité, qui n'a exploré que ses alentours. */
function fogged(game: GameState): GameState {
  return { ...game, explored: reveal(emptyFog(), game.city, CITY_SIGHT) }
}

function accountId(server: Server, name: string): number {
  return server.store.findAccount(nameKey(name))!.id
}

function savedGame(server: Server, name: string): GameState {
  return restoreState(server.store.loadGame(accountId(server, name)))!
}

/** Ces joueurs, chacun avec sa partie. Renvoie leurs jetons. */
async function players(server: Server, games: Record<string, GameState>) {
  const tokens: Record<string, string> = {}
  for (const [name, game] of Object.entries(games)) {
    tokens[name] = await server.register(name)
    server.giveGame(name, game)
  }
  return tokens
}

function spy(server: Server, token: string, body: object) {
  return server.call('POST', '/api/spy', { token, body })
}

describe('les éclaireurs qui espionnent', () => {
  it('un éclaireur espionne la cité d’un voisin : à son arrivée, il voit ses défenses, et le voisin en est prévenu', async () => {
    const server = testServer()
    const tokens = await players(server, { Arthur: city(HOME), Morgane: city(NEXT_DOOR, { warrior: 70, archer: 30 }) })
    const morgane = accountId(server, 'Morgane')
    const sent = await spy(server, tokens.Arthur, { target: morgane })
    expect(sent.status, JSON.stringify(sent.data)).toBe(200)
    const scout = (sent.data.game as GameState).scouts[0]
    expect(scout).toMatchObject({ target: { type: 'player', account: morgane, name: 'Morgane', tag: null }, place: NEXT_DOOR, result: null })
    // Un seul éclaireur au Relais : il est déjà parti.
    expect((await spy(server, tokens.Arthur, { target: morgane })).data.error).toBe('Ton éclaireur est déjà dehors.')
    // Avant son arrivée, Morgane ne sait rien.
    expect(savedGame(server, 'Morgane').spotted).toEqual([])

    // Il arrive ; personne n'est connecté. Arthur revient et lit ce qu'il a vu.
    server.wait(scout.arriveAt - T0 + 2000)
    const back = await server.call('GET', '/api/game', { token: tokens.Arthur })
    const arthur = advance(back.data.game as GameState, back.data.now)
    const report = arthur.scoutReports[0]
    const morganeThen = advance(city(NEXT_DOOR, { warrior: 70, archer: 30 }), scout.arriveAt)
    expect(report).toMatchObject({ kind: 'scout', at: scout.arriveAt, target: { type: 'player', name: 'Morgane' } })
    expect(report.kind === 'scout' && report.result).toMatchObject({
      type: 'city',
      castle: SPY_CASTLE_LEVEL,
      troops: troops({ warrior: 70, archer: 30 }),
      walls: 4,
      guards: wallGuards(morganeThen),
    })
    expect(arthur.stats.scouted).toBe(1)
    expect(server.store.spies.nextDue(Number.MAX_SAFE_INTEGER)).toBeNull()
    // Morgane l'apprend à l'heure du passage de l'éclaireur.
    const home = await server.call('GET', '/api/game', { token: tokens.Morgane })
    const morganeNow = advance(home.data.game as GameState, home.data.now)
    expect(morganeNow.scoutReports[0]).toEqual({
      kind: 'spied',
      id: scout.spy,
      at: scout.arriveAt,
      spy: { account: accountId(server, 'Arthur'), name: 'Arthur', tag: null },
    })
  })

  it('on n’espionne ni les débutants, ni sa cité, ni sa guilde, ni ce que cache la brume, ni sans Relais', async () => {
    const server = testServer()
    const tokens = await players(server, {
      Arthur: fogged(city(HOME)),
      Morgane: city(NEXT_DOOR, {}, { castle: SPY_CASTLE_LEVEL - 1 }),
      Gauvain: city(AFAR),
    })
    const morgane = accountId(server, 'Morgane')
    const gauvain = accountId(server, 'Gauvain')
    expect((await spy(server, tokens.Arthur, { target: morgane })).data.error).toMatch(/encore à l’abri/)
    expect((await spy(server, tokens.Arthur, { target: accountId(server, 'Arthur') })).data.error).toBe('C’est ta propre cité.')
    expect((await spy(server, tokens.Arthur, { target: 9999 })).status).toBe(404)
    // Gauvain est loin, sous la brume : il faut d'abord explorer ses terres.
    expect((await spy(server, tokens.Arthur, { target: gauvain })).data.error).toBe('Cet endroit est encore sous la brume : explore-le d’abord.')
    // Une attaque non plus ne vise pas une cité sous la brume.
    const war = await server.call('POST', '/api/war', { token: tokens.Arthur, body: { target: gauvain, army: 1 } })
    expect(war.data.error).toBe('Cet endroit est encore sous la brume : explore-le d’abord.')
    server.giveGame('Arthur', city(HOME, {}, { scoutRelay: 0 }))
    expect((await spy(server, tokens.Arthur, { target: gauvain })).data.error).toBe('Construis d’abord le Relais des éclaireurs.')
    server.giveGame('Arthur', city(HOME, {}, { castle: SPY_CASTLE_LEVEL - 1 }))
    expect((await spy(server, tokens.Arthur, { target: gauvain })).data.error).toMatch(/Il faut le Château niveau/)
    // Dans la même guilde, on ne s'espionne pas.
    server.giveGame('Arthur', city(HOME))
    const guild = { name: 'Les Compagnons', tag: 'ABC', emblem: '🦁', description: '', open: true }
    expect((await server.call('POST', '/api/guilds', { token: tokens.Arthur, body: guild })).status).toBe(201)
    const id = (await server.call('GET', '/api/guild', { token: tokens.Arthur })).data.guild.id as number
    await server.call('POST', `/api/guilds/${id}/join`, { token: tokens.Gauvain, body: {} })
    expect((await spy(server, tokens.Arthur, { target: gauvain })).data.error).toBe('C’est une cité de ta guilde.')
    expect((await spy(server, tokens.Arthur, { target: gauvain, troops: {} })).status).toBe(400)
  })

  it('un éclaireur qui ne trouve plus la cité n’a rien vu ; un éclaireur rappelé avec sa cité ne voit rien', async () => {
    const server = testServer()
    const tokens = await players(server, { Arthur: city(HOME), Morgane: city(NEXT_DOOR) })
    const sent = await spy(server, tokens.Arthur, { target: accountId(server, 'Morgane') })
    const scout = (sent.data.game as GameState).scouts[0]
    // Morgane efface sa partie pendant que l'éclaireur est en route.
    expect((await server.call('DELETE', '/api/game', { token: tokens.Morgane })).status).toBe(204)
    server.wait(scout.arriveAt - T0 + 1000)
    const back = await server.call('GET', '/api/game', { token: tokens.Arthur })
    const report = advance(back.data.game as GameState, back.data.now).scoutReports[0]
    expect(report.kind === 'scout' && report.result).toEqual({ type: 'missed' })
  })

  it('un éclaireur espionne la garnison d’une tour d’une autre guilde : il voit ses armées, et la guilde l’apprend', async () => {
    const server = testServer()
    const tokens = await players(server, { Arthur: city(HOME), Gauvain: city(NEXT_DOOR, { warrior: 300, archer: 100 }) })
    const lys = { name: 'Les Lys', tag: 'LYS', emblem: '🌹', description: 'Fidèles.', open: true }
    expect((await server.call('POST', '/api/guilds', { token: tokens.Gauvain, body: lys })).status).toBe(201)
    const guild = (await server.call('GET', '/api/guild', { token: tokens.Gauvain })).data.guild.id as number
    const spot = (() => {
      for (let radius = 300; radius <= 1500; radius += 20) {
        for (let i = 0; i < 32; i++) {
          const angle = (i / 32) * 2 * Math.PI
          const point = { x: Math.round(NEXT_DOOR.x + radius * Math.cos(angle)), y: Math.round(NEXT_DOOR.y + radius * Math.sin(angle)) }
          if (buildable(point)) return point
        }
      }
      throw new Error('Aucun endroit où bâtir')
    })()
    const fort = server.store.guilds.addStructure(guild, 'fort', spot, T0 - 6 * HOUR, T0 - 2 * HOUR)
    // Gauvain y poste une armée ; elle arrive avant l'éclaireur d'Arthur.
    const posted = await server.call('POST', '/api/garrison', { token: tokens.Gauvain, body: { post: { structure: fort }, troops: { warrior: 300 } } })
    expect(posted.status).toBe(200)
    server.wait((posted.data.game as GameState).armies[0].post!.arriveAt - T0 + 1000)
    // Son propre poste, on ne l'espionne pas.
    expect((await spy(server, tokens.Gauvain, { post: { structure: fort } })).data.error).toBe('Ce poste est à ta guilde.')
    expect((await spy(server, tokens.Arthur, { post: { structure: 999 } })).status).toBe(404)
    const sent = await spy(server, tokens.Arthur, { post: { structure: fort } })
    expect(sent.status, JSON.stringify(sent.data)).toBe(200)
    const scout = (sent.data.game as GameState).scouts[0]
    server.wait(scout.arriveAt - scout.departAt + 2000)
    const back = await server.call('GET', '/api/game', { token: tokens.Arthur })
    const report = advance(back.data.game as GameState, back.data.now).scoutReports[0]
    expect(report.kind === 'scout' && report.result).toEqual({
      type: 'post',
      armies: [{ player: { account: accountId(server, 'Gauvain'), name: 'Gauvain', tag: 'LYS' }, troops: troops({ warrior: 300 }), hero: null, dragon: false }],
      hits: 0,
    })
    const messages = server.store.guilds.messagesAfter(guild, 0, 1000).map((message) => message.text)
    expect(messages.at(-1)).toBe('🔍 Un éclaireur d’Arthur a espionné notre fort.')
  })

  it('une guilde ne bâtit que sur une terre que son bâtisseur a explorée', async () => {
    const server = testServer()
    const tokens = await players(server, { Arthur: fogged(city(HOME)) })
    const guild = { name: 'Les Compagnons', tag: 'ABC', emblem: '🦁', description: '', open: true }
    expect((await server.call('POST', '/api/guilds', { token: tokens.Arthur, body: guild })).status).toBe(201)
    const spot = (() => {
      for (let radius = 2 * CITY_SIGHT; radius <= 4 * CITY_SIGHT; radius += 50) {
        for (let i = 0; i < 32; i++) {
          const angle = (i / 32) * 2 * Math.PI
          const point = { x: Math.round(HOME.x + radius * Math.cos(angle)), y: Math.round(HOME.y + radius * Math.sin(angle)) }
          if (buildable(point)) return point
        }
      }
      throw new Error('Aucun endroit où bâtir')
    })()
    const build = () => server.call('POST', '/api/guild/structures', { token: tokens.Arthur, body: { kind: 'fort', ...spot } })
    expect((await build()).data.error).toBe('Cet endroit est encore sous la brume : explore-le d’abord.')
    // Explorée, la place n'arrête plus le chantier (le trésor, vide, l'arrête alors).
    server.giveGame('Arthur', { ...fogged(city(HOME)), explored: reveal(reveal(emptyFog(), HOME, CITY_SIGHT), spot, 300) })
    const built = await build()
    expect(built.data.error).not.toMatch(/brume/)
    expect(built.data.error).toBe('Le trésor n’a pas de quoi le bâtir.')
  })

  it('la carte du monde ne montre que ce que la cité a exploré', async () => {
    const server = testServer()
    const tokens = await players(server, { Arthur: fogged(city(HOME)), Morgane: city(NEXT_DOOR), Gauvain: city(AFAR) })
    const names = async () =>
      ((await server.call('GET', '/api/world', { token: tokens.Arthur })).data.cities as { name: string }[]).map((entry) => entry.name)
    expect(await names()).toEqual(['Morgane'])
    // Ses terres explorées, Gauvain apparaît.
    server.giveGame('Arthur', { ...fogged(city(HOME)), explored: reveal(reveal(emptyFog(), HOME, CITY_SIGHT), AFAR, 300) })
    expect(await names()).toEqual(['Morgane', 'Gauvain'])
  })
})
