// Les sorts des peuples, en ligne : ce que le serveur refuse, ce qu'il cache, et ce qu'il ne tient pas.

import { describe, expect, it } from 'vitest'
import { BATTLE_ROUND_SECONDS, type RaceId } from '../src/game/config.ts'
import { advance, castSpell, type GameState, type ResourceNode } from '../src/game/rules.ts'
import type { ForeignArmy, LiveMessage } from '../src/game/views.ts'
import { HOME, HOUR, NEXT_DOOR, cityAt, spotNear, testServer } from './testServer.ts'

const SECOND = 1000
const TOWER = { castle: 10, mageTower: 7 }
const TROOPS = { warrior: 60 }

/** Arthur, un humain, et Morgane, sa voisine, de ce peuple ; toutes les cités ont une Tour des mages achevée. */
async function neighbours(race: RaceId) {
  const server = testServer()
  const quiet = (game: GameState): GameState => ({ ...game, nextRaidAt: null })
  const tokens = await server.players({
    Arthur: quiet(cityAt(HOME, { warrior: 150 }, TOWER)),
    Morgane: { ...quiet(cityAt(NEXT_DOOR, { warrior: 150 }, TOWER)), race },
  })
  const act = async (name: string, body: object) =>
    (await server.call('POST', '/api/game/actions', { token: tokens[name], body })).data as { ok: boolean; reason?: string }
  const sees = async (name: string) => (await server.call('GET', '/api/world/armies', { token: tokens[name] })).data.armies as ForeignArmy[]
  const cast = (name: string, spell: string) => act(name, { type: 'cast', spell })
  const live = (seconds: number, stop?: () => boolean) => {
    for (let i = 0; i < seconds && !stop?.(); i++) {
      server.wait(SECOND)
      server.heart.beat()
    }
  }
  /** La partie de ce joueur quand il revient. */
  const visit = async (name: string) => {
    const { data } = await server.call('GET', '/api/game', { token: tokens[name] })
    return advance(data.game as GameState, data.now)
  }
  return { server, tokens, act, sees, cast, live, visit }
}

describe('les sorts des peuples, en ligne', () => {
  it('le serveur refuse celui d’un autre peuple, sans rien faire payer', async () => {
    const { server, cast } = await neighbours('elves')
    const mana = server.savedGame('Arthur').resources.mana
    expect(await cast('Arthur', 'sylvanSong')).toMatchObject({ ok: false, reason: 'Ce sort n’appartient qu’aux Elfes' })
    expect(server.savedGame('Arthur').spells).toEqual([])
    expect(server.savedGame('Arthur').resources.mana).toBe(mana)
    expect(await cast('Morgane', 'sylvanSong')).toMatchObject({ ok: true })
  })

  it('Pas de brume : ses armées disparaissent aux yeux des autres, même suivies en direct, puis reparaissent', async () => {
    const { server, sees, act, cast, live } = await neighbours('elves')
    const goal = spotNear(NEXT_DOOR, 300, 500)
    await act('Morgane', { type: 'march', target: { type: 'point', ...goal }, troops: TROOPS })
    expect(await sees('Arthur')).toHaveLength(1)
    const messages: LiveMessage[] = []
    server.heart.watch({
      account: server.accountId('Arthur'),
      signedIn: () => true,
      send: async (message) => void messages.push(message),
      close: () => {},
    })
    live(2)
    await Promise.resolve()
    const shown = () => messages.filter((message) => message.armies).at(-1)!.armies!
    expect(shown()).toHaveLength(1)

    expect(await cast('Morgane', 'mistwalk')).toMatchObject({ ok: true })
    expect(await sees('Arthur')).toEqual([])
    live(1)
    expect(shown()).toEqual([])
    // Morgane absente, le sort finit à son heure : on revoit son armée, qui attend là où elle est allée.
    server.wait(HOUR - 2 * SECOND)
    expect(await sees('Arthur')).toEqual([])
    server.wait(2 * SECOND)
    expect(await sees('Arthur')).toMatchObject([{ then: 'idle', route: [goal] }])
  })

  it('Pas de brume : on ne se lance plus à leur poursuite, mais une poursuite déjà lancée continue', async () => {
    const hunt = async (castFirst: boolean) => {
      const { server, tokens, act, cast, live } = await neighbours('elves')
      const goal = spotNear(HOME, 200, 600)
      await act('Morgane', { type: 'march', target: { type: 'point', ...goal }, troops: TROOPS })
      live(600, () => advance(server.savedGame('Morgane'), server.now()).armies[0].status === 'idle')
      const prey = { account: server.accountId('Morgane'), army: server.savedGame('Morgane').armies[0].id }
      const attack = () => server.call('POST', '/api/war', { token: tokens.Arthur, body: { prey, troops: { warrior: 100 } } })
      if (castFirst) await cast('Morgane', 'mistwalk')
      const sent = await attack()
      if (!castFirst) expect(await cast('Morgane', 'mistwalk')).toMatchObject({ ok: true })
      live(600, () => Boolean(server.savedGame('Morgane').armies[0].duel))
      return { sent, met: Boolean(server.savedGame('Morgane').armies[0].duel) }
    }
    const refused = await hunt(true)
    // (La même réponse que pour une armée rentrée : on n'apprend pas qu'elle est cachée.)
    expect(refused.sent).toMatchObject({ status: 404, data: { error: 'Cette armée n’est plus dehors.' } })
    expect(refused.met).toBe(false)
    const begun = await hunt(false)
    expect(begun.sent.status).toBe(200)
    expect(begun.met).toBe(true)
  })

  it('Pas de brume : la cité attaquée est toujours prévenue, avec le chemin et l’heure', async () => {
    const { server, tokens, sees, cast } = await neighbours('elves')
    await cast('Morgane', 'mistwalk')
    const body = { target: server.accountId('Arthur'), troops: TROOPS }
    expect((await server.call('POST', '/api/war', { token: tokens.Morgane, body })).status).toBe(200)
    expect(await sees('Arthur')).toEqual([])
    const [incoming] = server.savedGame('Arthur').incoming
    expect(incoming).toMatchObject({ attacker: { name: 'Morgane' }, result: null })
    expect(incoming.route.length).toBeGreaterThan(1)
  })

  it('Chant de la sylve : le gisement reste à son joueur d’une visite à l’autre, et personne d’autre ne le voit', async () => {
    const { server, tokens, act, cast, live, visit } = await neighbours('elves')
    await cast('Morgane', 'sylvanSong')
    const sprung = () => advance(server.savedGame('Morgane'), server.now()).nodes.find((node) => node.sprung !== undefined)
    const node = sprung()!
    expect((await visit('Morgane')).nodes).toContainEqual(node)
    const around = (await server.call('GET', '/api/world', { token: tokens.Arthur })).data.nodes as ResourceNode[]
    expect(around.some((other) => other.id === node.id)).toBe(false)
    expect((await visit('Arthur')).nodes.some((other) => other.sprung !== undefined)).toBe(false)

    // Une armée le récolte, le cœur du serveur battant ; il ne le compte pas parmi les siens.
    expect(await act('Morgane', { type: 'march', target: { type: 'node', node: node.id }, troops: TROOPS })).toMatchObject({ ok: true })
    live(200, () => (sprung()?.remaining ?? 0) < node.remaining)
    live(3)
    expect(sprung()!.remaining).toBeLessThan(node.remaining)
    expect(server.store.commons.held()).toEqual([])
    const later = await visit('Morgane')
    expect(later.nodes.find((other) => other.id === node.id)!.remaining).toBeLessThan(node.remaining)
    expect(later.harvested).toEqual({})
  })

  it('Golem de garde : il défend la cité d’un joueur absent, et les deux rapports le nomment', async () => {
    const { server, tokens, visit } = await neighbours('dwarves')
    const alone = { ...server.savedGame('Morgane'), troops: cityAt(NEXT_DOOR).troops }
    server.giveGame('Morgane', castSpell(alone, 'golem', server.now()))
    const body = { target: server.accountId('Morgane'), troops: { warrior: 20 } }
    const sent = await server.call('POST', '/api/war', { token: tokens.Arthur, body })
    expect(sent.status).toBe(200)
    server.wait(sent.data.game.armies[0].war.arriveAt - server.now() + BATTLE_ROUND_SECONDS * SECOND)
    const [mine] = (await visit('Arthur')).reports
    expect(mine.outcome).not.toBe('victory')
    expect(mine.war).toMatchObject({ golem: 'stood' })
    expect((await visit('Morgane')).reports[0]).toMatchObject({ outcome: 'victory', siege: { golem: 'stood' } })
  })
})
