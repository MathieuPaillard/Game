// Les ralliements : les membres d'une guilde se rassemblent chez le meneur, partent ensemble, et attaquent à la même seconde.

import { describe, expect, it, vi } from 'vitest'
import { RALLY_MAX_TROOPS } from '../src/game/config.ts'
import { campBlocksNear } from '../src/game/geography.ts'
import {
  advance,
  armyOf,
  campSpot,
  commonCamp,
  distance,
  monsterId,
  recruitHero,
  type FieldArmy,
  type GameState,
} from '../src/game/rules.ts'
import type { GuildRally } from '../src/game/views.ts'
import { ABC, FAR, HOME, HOUR, NEXT_DOOR, T0, cityAt, testServer } from './testServer.ts'

vi.mock('../src/game/config.ts', async (original) => (await import('../src/game/testCommand.ts')).withoutCommandLimit(await original()))

const SECOND = 1000
const MINUTE = 60 * SECOND

/** Le camp commun le plus proche des cités (mais pas à leur porte). */
const CAMP = campBlocksNear(HOME, 2500)
  .map((block) => monsterId(campSpot(block), 0))
  .filter((id) => commonCamp(id) && distance(commonCamp(id)!.position, HOME) > 300)
  .sort((a, b) => distance(commonCamp(a)!.position, HOME) - distance(commonCamp(b)!.position, HOME))[0]
const target = { type: 'camp', camp: `camp-${CAMP}` }
const TROOPS = { warrior: 1500, archer: 1500 }

/** Arthur, Merlin et Morgane, voisins et tous de la même guilde, chacun avec deux héros ; et sur toute la carte, rien que ce camp. */
async function guildmates(troops = 4000) {
  const server = testServer()
  server.store.monsters.save({ spot: Math.floor(CAMP / 1e9), times: 0, dead: false, band: null, renewsAt: null })
  const game = (place: typeof HOME): GameState => {
    const city = cityAt(place, { warrior: troops, archer: troops }, { castle: 10, barracks: 10 })
    const quiet = { ...city, nextRaidAt: null, assaultAt: T0 + 1e12 }
    return recruitHero(recruitHero(quiet, 'ysolde', T0), 'garrok', T0)
  }
  const tokens = await server.players({ Arthur: game(HOME), Merlin: game(NEXT_DOOR), Morgane: game(FAR) })
  const guild = await server.foundGuild(tokens, ABC)
  const launch = (name: string, body: object = {}) =>
    server.call('POST', '/api/rally', { token: tokens[name], body: { target, delay: 15, troops: TROOPS, hero: 'ysolde', ...body } })
  const join = (name: string, id: number, body: object = {}) =>
    server.call('POST', `/api/rally/${id}`, { token: tokens[name], body: { troops: TROOPS, hero: 'ysolde', ...body } })
  const seen = async (name = 'Arthur') => (await server.call('GET', '/api/guild', { token: tokens[name] })).data.rallies as GuildRally[]
  const order = (name: string, army: number, to: object) =>
    server.call('POST', '/api/game/actions', { token: tokens[name], body: { type: 'order', army, target: to } })
  const beat = (times = 1) => {
    for (let i = 0; i < times; i++) {
      server.wait(SECOND)
      server.heart.beat()
    }
  }
  const until = (done: () => boolean, limit = 3000) => {
    for (let i = 0; i < limit && !done(); i++) beat()
    expect(done()).toBe(true)
  }
  /** La partie d'un joueur à cette heure, rejouée d'un coup depuis ce que le serveur a enregistré. */
  const now = (name: string) => advance(server.savedGame(name), server.now())
  const army = (name: string): FieldArmy | undefined => now(name).armies[0]
  return { server, tokens, guild, launch, join, seen, order, beat, until, now, army }
}

describe('les ralliements', () => {
  it('le camp est bien trouvé', () => expect(commonCamp(CAMP)).not.toBeNull())

  it('les armées se rassemblent, partent ensemble, et attaquent le camp à la même seconde', async () => {
    const { server, guild, launch, join, seen, until, now, army } = await guildmates()
    const launched = await launch('Arthur')
    expect(launched).toMatchObject({ status: 201 })
    const [rally] = await seen('Merlin')
    expect(rally).toMatchObject({
      leader: { name: 'Arthur' },
      target,
      leavesAt: T0 + 15 * MINUTE,
      armies: [{ name: 'Arthur', mine: false }],
    })
    expect(await join('Merlin', rally.id)).toMatchObject({ status: 200 })
    expect((await seen('Merlin'))[0].armies).toMatchObject([
      { name: 'Arthur', troops: 3000, hero: 'ysolde' },
      { name: 'Merlin', troops: 3000, mine: true },
    ])

    // Merlin marche jusque chez Arthur, et y attend : rien n'est encore parti.
    server.wait(14 * MINUTE)
    server.heart.beat()
    expect(army('Merlin')?.rally).toMatchObject({ started: false, meet: HOME })
    expect(now('Merlin').battles).toEqual([])

    // À l'heure dite, tous prennent le même chemin, et arriveront à la même seconde.
    server.wait(MINUTE)
    server.heart.beat()
    const [a, m] = ['Arthur', 'Merlin'].map((name) => army(name)!.rally!)
    expect(a.started && m.started).toBe(true)
    expect([m.route, m.departAt, m.arriveAt]).toEqual([a.route, a.departAt, a.arriveAt])
    expect(a.departAt).toBe(T0 + 15 * MINUTE)
    expect(await seen()).toEqual([])
    expect(server.chat(guild).at(-1)).toMatch(/^📯 Le ralliement est parti \(.+\) : 2 armées, 6\D?000 troupes\.$/)

    until(() => now('Arthur').battles.length > 0)
    expect(now('Merlin').battles).toHaveLength(1)
    until(() => now('Arthur').battles[0]?.comrades?.[0]?.name === 'Merlin', 10)

    // Le camp vaincu l'est pour tous ; chacun a son rapport, et son armée rentre.
    until(() => now('Arthur').battles.length + now('Merlin').battles.length === 0)
    for (const name of ['Arthur', 'Merlin']) {
      expect(now(name).reports[0]).toMatchObject({ outcome: 'victory' })
      expect(army(name)?.order).toEqual({ type: 'city' })
    }
    until(() => now('Arthur').armies.length + now('Merlin').armies.length === 0)
  })

  it('tout se passe pareil pour un joueur absent, d’un seul coup ou seconde par seconde', async () => {
    const { server, launch, join, seen, beat, now } = await guildmates()
    await launch('Arthur', { delay: 5 })
    await join('Merlin', (await seen())[0].id)
    beat(5 * 60 + 400)
    const live = server.heart.peek(server.accountId('Merlin'), server.now())!
    expect(now('Merlin').reports).toEqual(live.reports)
    expect(now('Merlin').troops).toEqual(live.troops)
    expect(live.reports.length).toBeGreaterThan(0)
  })

  it('un participant absent, au petit Château, se bat quand même à l’heure avec les autres', async () => {
    const { server, tokens, launch, join, seen, beat } = await guildmates()
    // Trop petit pour attirer des raids : le serveur n'a pas d'autre raison de faire vivre sa partie.
    const merlin = server.savedGame('Merlin')
    server.giveGame('Merlin', { ...merlin, levels: { ...merlin.levels, castle: 1 } })
    await launch('Arthur', { delay: 5 })
    expect((await join('Merlin', (await seen())[0].id)).status).toBe(200)
    // Il revient voir sa partie pendant que son armée attend au rassemblement, puis s'en va.
    beat(4 * 60)
    await server.call('GET', '/api/game', { token: tokens.Merlin })
    beat(60 + 400)
    const live = server.heart.peek(server.accountId('Merlin'), server.now())
    expect(live?.reports[0] ?? advance(server.savedGame('Merlin'), server.now()).reports[0]).toMatchObject({
      outcome: 'victory',
      comrades: [{ name: 'Arthur' }],
    })
  })

  it('un joueur envoie autant d’armées qu’il a de héros, en plus de celle qu’il peut avoir dehors', async () => {
    const { server, tokens, launch, join, seen, now } = await guildmates()
    const away = { type: 'point', x: Math.round(HOME.x) + 40, y: Math.round(HOME.y) }
    const marched = await server.call('POST', '/api/game/actions', {
      token: tokens.Arthur,
      body: { type: 'march', target: away, troops: { warrior: 10 } },
    })
    expect(marched.data.ok).toBe(true)
    await launch('Arthur')
    const { id } = (await seen())[0]
    expect((await join('Arthur', id, { hero: 'garrok' })).status).toBe(200)
    expect(now('Arthur').armies).toHaveLength(3)
    // Un héros déjà parti, ou pas de héros du tout : non.
    expect((await join('Arthur', id, { hero: 'garrok', troops: { warrior: 1 } })).status).toBe(409)
    expect((await join('Arthur', id, { hero: null })).status).toBe(400)
  })

  it('refuse une cible qui n’est pas un campement, une armée trop lente, trop de troupes, ou un joueur d’ailleurs', async () => {
    const { server, tokens, launch, join, seen } = await guildmates(RALLY_MAX_TROOPS)
    expect((await launch('Arthur', { target: { type: 'point', x: 10, y: 10 } })).status).toBe(400)
    expect((await launch('Arthur', { target: { type: 'camp', camp: 'camp-12' } })).status).toBe(409)
    expect((await launch('Arthur', { delay: 7 })).status).toBe(400)
    expect((await launch('Arthur', { troops: { warrior: RALLY_MAX_TROOPS, archer: 1 } })).status).toBe(409)
    expect((await launch('Arthur', { delay: 5, troops: { warrior: RALLY_MAX_TROOPS - 100 } })).status).toBe(201)
    expect((await launch('Arthur', { hero: 'garrok' })).data.error).toMatch('Tu mènes déjà un ralliement')
    const { id } = (await seen())[0]
    expect((await join('Merlin', id, { troops: { warrior: 101 } })).data.error).toMatch('20 000 troupes au plus')
    expect((await join('Merlin', id, { troops: { warrior: 100 } })).status).toBe(200)
    // Cinq secondes avant le départ, Morgane n'arriverait plus à temps.
    server.wait(5 * MINUTE - 5 * SECOND)
    expect((await join('Morgane', id, { troops: { warrior: 1 } })).data.error).toBe('Cette armée arriverait après le départ.')
    await server.call('POST', '/api/guild/leave', { token: tokens.Morgane, body: {} })
    expect((await join('Morgane', id, { troops: { warrior: 1 } })).status).toBe(409)
  })

  it('annulé par son meneur, qui le quitte, ou parce que la cible est tombée : toutes les armées rentrent', async () => {
    const { server, tokens, guild, launch, join, seen, order, now } = await guildmates()
    const gone = async (why: RegExp) => {
      expect(await seen()).toEqual([])
      expect(server.chat(guild).at(-1)).toMatch(why)
      server.wait(1)
      for (const name of ['Arthur', 'Merlin']) expect(now(name).armies.every((one) => one.rally === null)).toBe(true)
      server.wait(HOUR)
      for (const name of ['Arthur', 'Merlin']) {
        expect(now(name).armies).toEqual([])
        expect(now(name).troops).toEqual(armyOf({ warrior: 4000, archer: 4000 }))
      }
    }
    // Seul le meneur l'annule.
    await launch('Arthur')
    let { id } = (await seen())[0]
    await join('Merlin', id)
    expect((await server.call('DELETE', `/api/rally/${id}`, { token: tokens.Merlin })).status).toBe(403)
    expect((await server.call('DELETE', `/api/rally/${id}`, { token: tokens.Arthur })).status).toBe(200)
    await gone(/^📯 Ralliement annulé .*Arthur y renonce/)

    // Un participant rappelle son armée : le ralliement continue sans lui. Le meneur rappelle la sienne : c'est fini.
    await launch('Arthur')
    id = (await seen())[0].id
    await join('Merlin', id)
    await order('Merlin', now('Merlin').armies[0].id, { type: 'city' })
    expect((await seen())[0].armies).toMatchObject([{ name: 'Arthur' }])
    server.wait(HOUR / 12)
    await server.call('GET', '/api/game', { token: tokens.Merlin })
    await join('Merlin', id)
    await order('Arthur', now('Arthur').armies[0].id, { type: 'city' })
    await gone(/^📯 Ralliement annulé .*son meneur a renoncé/)

    // Le camp est vaincu avant le départ.
    await launch('Arthur')
    await join('Merlin', (await seen())[0].id)
    server.store.monsters.save({ spot: Math.floor(CAMP / 1e9), times: 0, dead: true, band: null, renewsAt: server.now() + 1e9 })
    server.wait(15 * MINUTE)
    server.heart.beat()
    await gone(/^📯 Ralliement annulé .*déjà été vaincus/)
  })

  it('qui quitte la guilde quitte le ralliement ; son meneur l’annule', async () => {
    const { server, tokens, launch, join, seen, now } = await guildmates()
    await launch('Merlin')
    await join('Morgane', (await seen())[0].id)
    await server.call('POST', '/api/guild/leave', { token: tokens.Morgane, body: {} })
    expect((await seen())[0].armies).toMatchObject([{ name: 'Merlin' }])
    server.wait(1)
    expect(now('Morgane').armies[0].rally).toBeNull()
    await server.call('POST', '/api/guild/leave', { token: tokens.Merlin, body: {} })
    expect(await seen()).toEqual([])
    server.wait(1)
    expect(now('Merlin').armies.every((one) => one.rally === null)).toBe(true)
  })
})
