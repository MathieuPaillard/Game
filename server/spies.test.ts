import { describe, expect, it } from 'vitest'
import { CITY_SIGHT, SPY_CASTLE_LEVEL, type Army, type BuildingId, type Point } from '../src/game/config.ts'
import { emptyFog, reveal } from '../src/game/fog.ts'
import { GEOGRAPHY } from '../src/game/geography.ts'
import { advance, armyOf, troopsPower, distance, wallGuards, type GameState } from '../src/game/rules.ts'
import type { WorldView } from '../src/game/views.ts'
import { ABC, HOME, HOUR, LYS, NEXT_DOOR, T0, cityAt, spotNear, testServer, type TestServer } from './testServer.ts'

/** Arthur est à HOME, sa plus proche voisine, Morgane, à NEXT_DOOR ; et une cité bien plus loin, que la brume cache à Arthur. */
const AFAR: Point = GEOGRAPHY.starts
  .filter((start) => distance(start, HOME) > 2 * CITY_SIGHT && distance(start, HOME) < 3 * CITY_SIGHT)
  .sort((a, b) => distance(a, HOME) - distance(b, HOME))[0]

/** Une cité du Château des espions, à cette place, avec ces troupes et un Relais des éclaireurs. */
function city(place: Point, army: Partial<Army> = {}, levels: Partial<Record<BuildingId, number>> = {}): GameState {
  return cityAt(place, army, { castle: SPY_CASTLE_LEVEL, walls: 4, scoutRelay: 1, ...levels })
}

/** La même cité, qui n'a exploré que ses alentours. */
function fogged(game: GameState): GameState {
  return { ...game, explored: reveal(emptyFog(), game.city, CITY_SIGHT) }
}

function spy(server: TestServer, token: string, body: object) {
  return server.call('POST', '/api/spy', { token, body })
}

describe('les éclaireurs qui espionnent', () => {
  it('un éclaireur espionne la cité d’un voisin : à son arrivée, il voit ses défenses, et le voisin en est prévenu', async () => {
    const server = testServer()
    const tokens = await server.players({ Arthur: city(HOME), Morgane: city(NEXT_DOOR, { warrior: 70, archer: 30 }) })
    const morgane = server.accountId('Morgane')
    const sent = await spy(server, tokens.Arthur, { target: morgane })
    expect(sent.status, JSON.stringify(sent.data)).toBe(200)
    const scout = (sent.data.game as GameState).scouts[0]
    expect(scout).toMatchObject({
      target: { type: 'player', account: morgane, name: 'Morgane', tag: null },
      place: NEXT_DOOR,
      result: null,
    })
    // Un seul éclaireur au Relais : il est déjà parti.
    expect((await spy(server, tokens.Arthur, { target: morgane })).data.error).toBe('Ton éclaireur est déjà dehors.')
    // Avant son arrivée, Morgane ne sait rien.
    expect(server.savedGame('Morgane').spotted).toEqual([])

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
      troops: armyOf({ warrior: 70, archer: 30 }),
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
      spy: { account: server.accountId('Arthur'), name: 'Arthur', tag: null },
    })
  })

  it('on n’espionne ni les débutants, ni sa cité, ni sa guilde, ni ce que cache la brume, ni sans Relais', async () => {
    const server = testServer()
    const tokens = await server.players({
      Arthur: fogged(city(HOME)),
      Morgane: city(NEXT_DOOR, {}, { castle: SPY_CASTLE_LEVEL - 1 }),
      Gauvain: city(AFAR),
    })
    const morgane = server.accountId('Morgane')
    const gauvain = server.accountId('Gauvain')
    expect((await spy(server, tokens.Arthur, { target: morgane })).data.error).toMatch(/encore à l’abri/)
    expect((await spy(server, tokens.Arthur, { target: server.accountId('Arthur') })).data.error).toBe('C’est ta propre cité.')
    expect((await spy(server, tokens.Arthur, { target: 9999 })).status).toBe(404)
    // Gauvain est loin, sous la brume : il faut d'abord explorer ses terres.
    expect((await spy(server, tokens.Arthur, { target: gauvain })).data.error).toBe(
      'Cet endroit est encore sous la brume : explore-le d’abord.',
    )
    // Une attaque non plus ne vise pas une cité sous la brume.
    const war = await server.call('POST', '/api/war', { token: tokens.Arthur, body: { target: gauvain, army: 1 } })
    expect(war.data.error).toBe('Cet endroit est encore sous la brume : explore-le d’abord.')
    server.giveGame('Arthur', city(HOME, {}, { scoutRelay: 0 }))
    expect((await spy(server, tokens.Arthur, { target: gauvain })).data.error).toBe('Construis d’abord le Relais des éclaireurs.')
    server.giveGame('Arthur', city(HOME, {}, { castle: SPY_CASTLE_LEVEL - 1 }))
    expect((await spy(server, tokens.Arthur, { target: gauvain })).data.error).toMatch(/Il faut le Château niveau/)
    // Dans la même guilde, on ne s'espionne pas.
    server.giveGame('Arthur', city(HOME))
    await server.foundGuild({ Arthur: tokens.Arthur, Gauvain: tokens.Gauvain }, ABC)
    expect((await spy(server, tokens.Arthur, { target: gauvain })).data.error).toBe('C’est une cité de ta guilde.')
    expect((await spy(server, tokens.Arthur, { target: gauvain, troops: {} })).status).toBe(400)
  })

  it('un éclaireur qui ne trouve plus la cité n’a rien vu ; un éclaireur rappelé avec sa cité ne voit rien', async () => {
    const server = testServer()
    const tokens = await server.players({ Arthur: city(HOME), Morgane: city(NEXT_DOOR) })
    const sent = await spy(server, tokens.Arthur, { target: server.accountId('Morgane') })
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
    const tokens = await server.players({ Arthur: city(HOME), Gauvain: city(NEXT_DOOR, { warrior: 300, archer: 100 }) })
    const guild = await server.foundGuild({ Gauvain: tokens.Gauvain }, LYS)
    const spot = spotNear(NEXT_DOOR, 300, 1500)
    const fort = server.store.guilds.addStructure(guild, 'fort', spot, T0 - 6 * HOUR, T0 - 2 * HOUR)
    // Gauvain y poste une armée ; elle arrive avant l'éclaireur d'Arthur.
    const posted = await server.call('POST', '/api/garrison', {
      token: tokens.Gauvain,
      body: { post: { structure: fort }, troops: { warrior: 300 } },
    })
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
      armies: [
        {
          player: { account: server.accountId('Gauvain'), name: 'Gauvain', tag: 'LYS' },
          troops: armyOf({ warrior: 300 }),
          hero: null,
          dragon: false,
          power: troopsPower(armyOf({ warrior: 300 })),
        },
      ],
      hits: 0,
    })
    expect(server.chat(guild).at(-1)).toBe('🔍 Un éclaireur d’Arthur a espionné notre fort.')
  })

  it('une guilde ne bâtit que sur une terre que son bâtisseur a explorée', async () => {
    const server = testServer()
    const tokens = await server.players({ Arthur: fogged(city(HOME)) })
    await server.foundGuild({ Arthur: tokens.Arthur }, ABC)
    const spot = spotNear(HOME, 2 * CITY_SIGHT, 4 * CITY_SIGHT, 50)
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
    const tokens = await server.players({ Arthur: fogged(city(HOME)), Morgane: city(NEXT_DOOR), Gauvain: city(AFAR) })
    const names = async () =>
      ((await server.call('GET', '/api/world', { token: tokens.Arthur })).data as WorldView).cities.map((entry) => entry.name)
    expect(await names()).toEqual(['Morgane'])
    // Ses terres explorées, Gauvain apparaît.
    server.giveGame('Arthur', { ...fogged(city(HOME)), explored: reveal(reveal(emptyFog(), HOME, CITY_SIGHT), AFAR, 300) })
    expect(await names()).toEqual(['Morgane', 'Gauvain'])
  })
})
