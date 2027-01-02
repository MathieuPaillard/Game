// Les armées des autres joueurs, vues de sa cité : GET /api/world/armies.

import { describe, expect, it } from 'vitest'
import { REST_STYLES, TRACE_SECONDS, type Point } from '../src/game/config.ts'
import { advance, armyOf, distance, restForecast, type GameState } from '../src/game/rules.ts'
import { emptyFog, reveal } from '../src/game/fog.ts'
import type { ForeignArmy } from '../src/game/views.ts'
import { ABC, HOME, HOUR, LYS, NEXT_DOOR, cityAt, spotNear, testServer } from './testServer.ts'

const SECOND = 1000
const TROOPS = { warrior: 60 }

/** Arthur regarde, Morgane, sa voisine, a des troupes ; une armée de Morgane sort vers un endroit entre 150 et 400 de chez elle. */
async function neighbours(arthur: Partial<GameState> = {}) {
  const server = testServer()
  const tokens = await server.players({
    Arthur: { ...cityAt(HOME, TROOPS, { castle: 10 }), ...arthur },
    Morgane: cityAt(NEXT_DOOR, { warrior: 200 }, { castle: 10 }),
  })
  const goal = spotNear(NEXT_DOOR, 300, 500)
  const act = (name: string, body: object) => server.call('POST', '/api/game/actions', { token: tokens[name], body })
  const sees = async (name: string) => (await server.call('GET', '/api/world/armies', { token: tokens[name] })).data.armies as ForeignArmy[]
  const march = async (target: object = { type: 'point', ...goal }) => {
    expect((await act('Morgane', { type: 'march', target, troops: TROOPS })).data).toMatchObject({ ok: true })
    return server.savedGame('Morgane').armies[0].id
  }
  return { server, tokens, goal, act, sees, march }
}

describe('les armées des autres joueurs', () => {
  it('une armée qui sort se voit aussitôt, avance, puis attend là où elle est arrivée', async () => {
    const { server, goal, sees, march } = await neighbours()
    expect(await sees('Arthur')).toEqual([])
    const id = await march()
    const [army] = await sees('Arthur')
    expect(army).toMatchObject({ key: `${server.accountId('Morgane')}-${id}`, name: 'Morgane', guild: null })
    expect(army.route[0]).toEqual(NEXT_DOOR)
    // Morgane ne voit pas la sienne parmi celles des autres.
    expect(await sees('Morgane')).toEqual([])

    server.wait(10 * SECOND)
    const [later] = await sees('Arthur')
    expect(distance(later.route[0], goal)).toBeLessThan(distance(NEXT_DOOR, goal))

    // Sans que Morgane revienne, son armée est arrivée, et attend.
    server.wait(HOUR)
    expect(await sees('Arthur')).toMatchObject([{ then: 'idle', route: [goal] }])
  })

  it('ne dit ni ses troupes, ni son héros, ni son but', async () => {
    const { sees, march } = await neighbours()
    await march()
    const [army] = await sees('Arthur')
    const fields = ['account', 'army', 'arriveAt', 'departAt', 'guild', 'key', 'name', 'race', 'route', 'size', 'then']
    expect(Object.keys(army).sort()).toEqual(fields)
  })

  it('une armée au repos montre son campement, sans ses blessés ni ses réserves, jusqu’à ce qu’elle le lève', async () => {
    const { server, goal, act, sees, march } = await neighbours()
    const id = await march()
    server.wait(120 * SECOND)
    const game = advance(server.savedGame('Morgane'), server.now())
    const hurt = { ...game.armies[0], wounded: armyOf({ warrior: 6 }), supplies: { bandages: 6, rations: 60 } }
    server.giveGame('Morgane', { ...game, armies: [hurt] })
    expect((await act('Morgane', { type: 'rest', army: id })).data).toMatchObject({ ok: true })
    const since = server.now()
    const camp = { since, readyAt: since + REST_STYLES[game.race].setup * SECOND }
    const [army] = await sees('Arthur')
    expect(army).toMatchObject({ race: game.race, then: 'resting', camp, route: [goal] })
    const fields = ['account', 'army', 'arriveAt', 'camp', 'departAt', 'guild', 'key', 'name', 'race', 'route', 'size', 'then']
    expect(Object.keys(army).sort()).toEqual(fields)

    // Morgane ne revient pas : le serveur voit ses blessés se relever, puis le campement levé.
    const end = restForecast(game.race, server.savedGame('Morgane').armies[0], since).endsAt
    const beats = (until: number) => {
      while (server.now() < until) {
        server.wait(SECOND)
        server.heart.beat()
      }
    }
    beats(end - SECOND)
    expect(await sees('Arthur')).toMatchObject([{ then: 'resting', camp }])
    beats(end + 12 * SECOND)
    const [waiting] = await sees('Arthur')
    expect(waiting).toMatchObject({ then: 'idle', route: [goal] })
    expect(waiting.camp).toBeUndefined()
  })

  it('une armée qui rentre disparaît à son arrivée, même si son joueur est parti', async () => {
    const { server, act, sees, march } = await neighbours()
    const army = await march()
    server.wait(20 * SECOND)
    await act('Morgane', { type: 'order', army, target: { type: 'city' } })
    expect(await sees('Arthur')).toHaveLength(1)
    server.wait(HOUR)
    expect(await sees('Arthur')).toEqual([])
  })

  it('une armée au combat ne se montre plus, sans nouvelles de son joueur', async () => {
    const { server, sees, march } = await neighbours()
    await march()
    const game = server.savedGame('Morgane')
    server.giveGame('Morgane', { ...game, armies: [{ ...game.armies[0], order: null, status: 'fighting' }] })
    expect(await sees('Arthur')).toMatchObject([{ then: 'fighting' }])
    server.wait(TRACE_SECONDS * SECOND)
    expect(await sees('Arthur')).toEqual([])
  })

  it('la brume cache les armées', async () => {
    const at: Point = HOME
    const { sees, march } = await neighbours({ explored: reveal(emptyFog(), at, 100) })
    await march()
    expect(await sees('Arthur')).toEqual([])
  })

  it('une armée qui marche sur sa cité n’y est pas : sa partie l’annonce déjà', async () => {
    const { server, tokens, sees } = await neighbours()
    const body = { target: server.accountId('Arthur'), troops: TROOPS }
    expect((await server.call('POST', '/api/war', { token: tokens.Morgane, body })).status).toBe(200)
    expect(await sees('Arthur')).toEqual([])
    expect(server.savedGame('Arthur').incoming).toHaveLength(1)
  })

  it('montre la guilde, et oublie les armées d’une partie effacée', async () => {
    const { server, tokens, sees, march } = await neighbours()
    const guild = await server.foundGuild({ Morgane: tokens.Morgane }, LYS)
    await server.foundGuild({ Arthur: tokens.Arthur }, ABC)
    await march()
    expect(await sees('Arthur')).toMatchObject([{ guild: { id: guild, tag: 'LYS' } }])
    await server.call('DELETE', '/api/game', { token: tokens.Morgane })
    expect(await sees('Arthur')).toEqual([])
  })
})
