// Le cœur du serveur : les parties vivent sans leur joueur, et les joueurs connectés apprennent ce qui change.

import { afterEach, describe, expect, it, vi } from 'vitest'
import { advance, distance } from '../src/game/rules.ts'
import type { LiveMessage } from '../src/game/views.ts'
import { HEARTBEAT_MS, MAX_WATCHERS } from './heart.ts'
import { ABC, HOME, HOUR, NEXT_DOOR, cityAt, spotNear, testServer, type TestServer } from './testServer.ts'

const SECOND = 1000
afterEach(() => void vi.restoreAllMocks())

/** Laisse passer ce temps, le cœur battant chaque seconde. */
async function live(server: TestServer, seconds: number) {
  for (let i = 0; i < seconds; i++) {
    server.wait(SECOND)
    server.heart.beat()
    await settled()
  }
}
const settled = () => new Promise((resolve) => setTimeout(resolve, 0))

/** Ouvre la connexion en direct d'un joueur ; `messages` reçoit ce que le serveur lui écrit. */
async function connect(server: TestServer, token: string) {
  const response = await server.app.request('/api/live', { headers: { Authorization: `Bearer ${token}` } })
  const messages: LiveMessage[] = []
  const link = { status: response.status, type: response.headers.get('Content-Type'), messages, closed: false, leave: async () => {} }
  if (response.status !== 200) return link
  const reader = response.body!.getReader()
  void (async () => {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      // (Le serveur écrit chaque message d'un seul morceau.)
      for (const data of new TextDecoder().decode(value).matchAll(/^data: (.*)$/gm)) messages.push(JSON.parse(data[1]))
    }
    link.closed = true
  })()
  link.leave = () => reader.cancel()
  return link
}

/** Arthur et Morgane, voisins, chacun avec des troupes et le Château pour se faire la guerre. */
async function neighbours() {
  const server = testServer()
  const tokens = await server.players({
    Arthur: cityAt(HOME, { warrior: 300 }, { castle: 10 }),
    Morgane: cityAt(NEXT_DOOR, { warrior: 300 }, { castle: 10 }),
  })
  const act = async (name: string, body: object) =>
    expect((await server.call('POST', '/api/game/actions', { token: tokens[name], body })).data).toMatchObject({ ok: true })
  const march = (name: string, target: object) => act(name, { type: 'march', target, troops: { warrior: 60 } })
  const armies = async (name: string) => (await server.call('GET', '/api/world/armies', { token: tokens[name] })).data.armies
  return { server, tokens, act, march, armies }
}

describe('les parties vivent sans leur joueur', () => {
  it('la partie enregistrée reste celle de la dernière visite, et donne le même résultat à son retour', async () => {
    const { server, tokens, march, armies } = await neighbours()
    const goal = spotNear(NEXT_DOOR, 300, 500)
    await march('Morgane', { type: 'point', ...goal })
    const before = server.savedGame('Morgane')
    await live(server, 120)
    expect(server.savedGame('Morgane')).toEqual(before)
    expect(await armies('Arthur')).toMatchObject([{ name: 'Morgane', then: 'idle', route: [goal] }])

    // À son retour, elle reçoit sa partie d'avant, pour son « Bon retour » ; le serveur enregistre la partie à jour.
    const { game, now } = (await server.call('GET', '/api/game', { token: tokens.Morgane })).data
    expect(game.updatedAt).toBe(before.updatedAt)
    expect(server.savedGame('Morgane').armies).toEqual(advance(game, now).armies)
  })

  it('une armée récolte, repart pleine et rentre sous les yeux du voisin, sans son joueur', async () => {
    const { server, tokens, act, armies } = await neighbours()
    await server.call('GET', '/api/game', { token: tokens.Morgane })
    const [node] = server
      .savedGame('Morgane')
      .nodes.filter(({ position }) => distance(position, NEXT_DOOR) > 150)
      .sort((a, b) => distance(a.position, NEXT_DOOR) - distance(b.position, NEXT_DOOR))
    await act('Morgane', { type: 'march', target: { type: 'node', node: node.id }, troops: { warrior: 60 } })
    const seen: string[] = []
    for (let i = 0; i < 120 && seen.at(-1) !== 'gone'; i++) {
      server.wait(5 * SECOND)
      server.heart.beat()
      const truth = advance(server.savedGame('Morgane'), server.now()).armies[0]
      const [army] = await armies('Arthur')
      expect(army === undefined).toBe(truth === undefined)
      if (army) expect(distance(army.route[0], truth.position)).toBeLessThan(5)
      const doing = !truth ? 'gone' : truth.order?.type === 'city' ? 'home' : truth.status
      if (seen.at(-1) !== doing) seen.push(doing)
    }
    expect(seen).toEqual(['marching', 'gathering', 'home', 'gone'])
  })

  it('une attaque se joue à son heure, sans que personne ne demande rien', async () => {
    const { server, tokens } = await neighbours()
    const body = { target: server.accountId('Morgane'), troops: { warrior: 200 } }
    expect((await server.call('POST', '/api/war', { token: tokens.Arthur, body })).status).toBe(200)
    expect(server.savedGame('Morgane').incoming).toMatchObject([{ result: null }])
    server.wait(HOUR)
    server.heart.beat()
    expect(server.savedGame('Morgane').incoming[0].result).not.toBeNull()
  })

  it('une partie que les règles refusent n’arrête pas les autres', async () => {
    const { server, march, armies } = await neighbours()
    await march('Morgane', { type: 'point', ...spotNear(NEXT_DOOR, 300, 500) })
    await march('Arthur', { type: 'point', ...spotNear(HOME, 300, 500) })
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { loadGame } = server.store
    const arthur = server.accountId('Arthur')
    vi.spyOn(server.store, 'loadGame').mockImplementation((id) => {
      const game = loadGame(id)
      return id === arthur ? { ...game!, nextBandAt: NaN } : game
    })
    await live(server, 3)
    expect(errors).toHaveBeenCalledTimes(1)
    vi.restoreAllMocks()
    const [army] = await armies('Arthur')
    expect(distance(army.route[0], NEXT_DOOR)).toBeGreaterThan(0)
  })
})

describe('la connexion en direct', () => {
  it('demande une session, et se ferme avec elle', async () => {
    const { server, tokens } = await neighbours()
    expect((await connect(server, 'inconnu')).status).toBe(401)
    const link = await connect(server, tokens.Arthur)
    expect(link).toMatchObject({ status: 200, type: 'text/event-stream' })
    await live(server, 1)
    expect(link.messages).toHaveLength(1)
    await server.call('DELETE', '/api/sessions/current', { token: tokens.Arthur })
    await live(server, HEARTBEAT_MS / SECOND)
    expect(link.closed).toBe(true)
    expect(server.heart.watching()).toBe(0)
  })

  it('ne dit rien quand rien ne change, sauf qu’elle vit', async () => {
    const { server, tokens } = await neighbours()
    const link = await connect(server, tokens.Arthur)
    await live(server, 1 + (2 * HEARTBEAT_MS) / SECOND)
    expect(link.messages).toHaveLength(3)
    expect(link.messages.slice(1).every((message) => message.armies === undefined)).toBe(true)
  })

  it('une armée qui sort se voit dans la seconde, et change de route sous les yeux du voisin', async () => {
    const { server, tokens, act, march } = await neighbours()
    const link = await connect(server, tokens.Arthur)
    await live(server, 1)
    expect(link.messages.at(-1)!.armies).toEqual([])
    await march('Morgane', { type: 'point', ...spotNear(NEXT_DOOR, 400, 600) })
    await live(server, 1)
    expect(link.messages.at(-1)!.armies).toMatchObject([{ name: 'Morgane' }])
    await live(server, 5)
    const sent = link.messages.length
    await act('Morgane', { type: 'order', army: server.savedGame('Morgane').armies[0].id, target: { type: 'city' } })
    await live(server, 2)
    expect(link.messages.length).toBeGreaterThan(sent)
    expect(distance(link.messages.at(-1)!.armies![0].route.at(-1)!, NEXT_DOOR)).toBeLessThan(1)
  })

  it('ne montre que ce que le joueur a exploré', async () => {
    const { server, tokens, march } = await neighbours()
    const game = server.savedGame('Arthur')
    server.giveGame('Arthur', { ...game, explored: '0'.repeat(game.explored.length) })
    const fog = server.savedGame('Arthur').explored
    expect(fog).not.toBe(game.explored)
    const link = await connect(server, tokens.Arthur)
    await march('Morgane', { type: 'point', ...spotNear(NEXT_DOOR, 400, 600) })
    await live(server, 5)
    expect(link.messages.flatMap((message) => message.armies ?? [])).toEqual([])
  })

  it('annonce une attaque à sa cible, mais pas à chacun ses propres visites', async () => {
    const { server, tokens } = await neighbours()
    const morgane = await connect(server, tokens.Morgane)
    await live(server, 1)
    const known = morgane.messages[0].game
    await server.call('GET', '/api/game', { token: tokens.Morgane })
    await live(server, 1)
    expect(morgane.messages).toHaveLength(1)

    const body = { target: server.accountId('Morgane'), troops: { warrior: 200 } }
    await server.call('POST', '/api/war', { token: tokens.Arthur, body })
    await live(server, 1)
    expect(morgane.messages.at(-1)!.game).toBeGreaterThan(known)
    // La réponse qui apporte la partie porte ce même numéro : le navigateur ne la redemande pas.
    const response = await server.app.request('/api/game', { headers: { Authorization: `Bearer ${tokens.Morgane}` } })
    expect(Number(response.headers.get('X-Game-Revision'))).toBe(morgane.messages.at(-1)!.game)
  })

  it('annonce les messages et les demandes d’entrée à la guilde', async () => {
    const { server, tokens } = await neighbours()
    await server.foundGuild({ Arthur: tokens.Arthur }, { ...ABC, open: false })
    const link = await connect(server, tokens.Arthur)
    await live(server, 1)
    const before = link.messages.at(-1)!.guild
    const id = Number(before!.split(':')[0])
    await server.call('POST', `/api/guilds/${id}/join`, { token: tokens.Morgane, body: {} })
    await live(server, 1)
    const asked = link.messages.at(-1)!.guild
    expect(asked).not.toBe(before)
    await server.call('POST', '/api/guild/messages', { token: tokens.Arthur, body: { text: 'Bonjour !' } })
    await live(server, 1)
    expect(link.messages.at(-1)!.guild).not.toBe(asked)
  })

  it('un compte a peu de connexions à la fois, et une connexion quittée s’oublie', async () => {
    const { server, tokens } = await neighbours()
    const links = []
    for (let i = 0; i <= MAX_WATCHERS; i++) links.push(await connect(server, tokens.Arthur))
    await settled()
    expect(server.heart.watching()).toBe(MAX_WATCHERS)
    expect(links.map((link) => link.closed)).toEqual([true, ...Array(MAX_WATCHERS).fill(false)])
    await links[1].leave()
    await settled()
    expect(server.heart.watching()).toBe(MAX_WATCHERS - 1)
    server.heart.stop()
    await settled()
    expect(links.at(-1)!.closed).toBe(true)
  })
})
