// Les gisements communs à tous les joueurs : le premier arrivé récolte, les autres voient qu'il est pris.

import { describe, expect, it } from 'vitest'
import { COMMON_NODE_REFILL_SECONDS, COMMON_NODE_RETURN_SECONDS } from '../src/game/config.ts'
import { emptyFog } from '../src/game/fog.ts'
import { advance, commonNode, distance, getUnit, emptyArmy, type GameState, type ResourceNode } from '../src/game/rules.ts'
import type { LiveMessage } from '../src/game/views.ts'
import { commons } from './commons.ts'
import { createHeart } from './heart.ts'
import { monsters } from './monsters.ts'
import { HOME, NEXT_DOOR, cityAt, testServer } from './testServer.ts'

const SECOND = 1000
const CITY = { type: 'city' }

/** Arthur et Morgane, voisins, avec des troupes ; `mine` est le gisement de bois le plus proche d'Arthur que tous deux voient. */
async function rivals(warriors = 300) {
  const server = testServer()
  const quiet = (game: GameState): GameState => ({ ...game, camps: [], nextCampAt: null, nextRaidAt: null })
  const tokens = await server.players({
    Arthur: quiet(cityAt(HOME, { warrior: warriors }, { castle: 10 })),
    Morgane: quiet(cityAt(NEXT_DOOR, { warrior: warriors }, { castle: 10 })),
  })
  const visit = (name: string) => server.call('GET', '/api/game', { token: tokens[name] })
  for (const name of ['Arthur', 'Morgane']) await visit(name)
  const act = async (name: string, body: object) => (await server.call('POST', '/api/game/actions', { token: tokens[name], body })).data
  const nodes = (name: string) => server.savedGame(name).nodes
  const mine = nodes('Arthur')
    .filter((node) => node.resource === 'wood' && nodes('Morgane').some((other) => other.id === node.id))
    .sort((a, b) => distance(a.position, HOME) - distance(b.position, HOME))[0]
  const march = (name: string, warrior: number, node = mine.id) =>
    act(name, { type: 'march', target: { type: 'node', node }, troops: { warrior } })
  /** Laisse passer le temps, le cœur battant chaque seconde, jusqu'à ce que `done` soit vrai. */
  const until = (done: () => boolean, limit = 3000) => {
    for (let i = 0; i < limit && !done(); i++) {
      server.wait(SECOND)
      server.heart.beat()
    }
    expect(done()).toBe(true)
  }
  /** La partie d'un joueur à cette heure, rejouée depuis ce que le serveur a enregistré (il ne l'a pas relue). */
  const game = (name: string) => advance(server.savedGame(name), server.now())
  const known = (name: string, id = mine.id): ResourceNode | undefined => game(name).nodes.find((node) => node.id === id)
  const holder = () => server.store.commons.held()[0]?.holder ?? null
  return { server, tokens, visit, act, nodes, mine, march, until, game, known, holder }
}

describe('les gisements communs', () => {
  it('sont les mêmes pour tous, et rien que sur les terres explorées', async () => {
    const { server, visit, nodes, mine } = await rivals()
    const shared = nodes('Arthur').filter((node) => nodes('Morgane').some((other) => other.id === node.id))
    expect(shared.length).toBeGreaterThan(20)
    for (const node of shared) expect(nodes('Morgane')).toContainEqual(node)
    expect(commonNode(mine.id)).toEqual(mine)

    server.giveGame('Arthur', { ...server.savedGame('Arthur'), explored: emptyFog() })
    await visit('Arthur')
    expect(nodes('Arthur')).toEqual([])
  })

  it('le premier arrivé récolte ; l’autre voit qu’il est pris, et ne peut plus y envoyer d’armée', async () => {
    const { server, tokens, visit, march, until, holder, mine, known, act } = await rivals()
    expect(await march('Arthur', 60)).toMatchObject({ ok: true })
    until(() => holder() === server.accountId('Arthur'))
    await visit('Morgane')
    expect(known('Morgane')!.takenBy).toMatchObject({ name: 'Arthur', tag: null })
    expect(await march('Morgane', 60)).toMatchObject({ ok: false, reason: 'L’armée d’Arthur récolte déjà ici' })
    const world = (await server.call('GET', '/api/world', { token: tokens.Morgane })).data
    expect(world.nodes.find((node: ResourceNode) => node.id === mine.id).takenBy.name).toBe('Arthur')
    for (let i = 0; i < 5; i++) {
      server.wait(SECOND)
      server.heart.beat()
    }
    // Le sien n'est pas « pris » pour Arthur. Il rappelle son armée : le gisement, entamé, est libre aussitôt.
    await visit('Arthur')
    expect(known('Arthur')!.takenBy).toBeNull()
    await act('Arthur', { type: 'order', army: server.savedGame('Arthur').armies[0].id, target: CITY })
    await visit('Morgane')
    expect(known('Morgane')!.takenBy).toBeNull()
    expect(known('Morgane')!.remaining).toBeLessThan(mine.remaining)
    expect(await march('Morgane', 60)).toMatchObject({ ok: true })
  })

  it('deux armées en route : la seconde trouve le gisement pris, et l’absent l’apprend à son retour', async () => {
    const { server, tokens, march, until, holder, game, mine } = await rivals()
    await march('Morgane', 60)
    await march('Arthur', 60)
    until(() => game('Morgane').armies[0].order === null)
    expect(holder()).toBe(server.accountId('Arthur'))
    expect(game('Morgane').armies[0]).toMatchObject({ status: 'idle', load: {}, outrun: { by: { name: 'Arthur' }, resource: 'wood' } })
    expect(distance(game('Morgane').armies[0].position, mine.position)).toBeLessThan(1)
    // La réponse du serveur à son retour, rejouée par son navigateur, donne la même chose.
    const answer = (await server.call('GET', '/api/game', { token: tokens.Morgane })).data
    expect(advance(answer.game, answer.now).armies).toEqual(server.savedGame('Morgane').armies)
  })

  it('épuisé, il disparaît pour tous, puis revient ; on n’en tire jamais plus que ce qu’il contient', async () => {
    const { server, visit, march, until, holder, game, known, mine, nodes } = await rivals()
    // Il en reste 100 de plus que ce que portent 60 guerriers.
    const full = 60 * getUnit('warrior').load
    const spot = Math.floor(mine.id / 1e9)
    server.store.commons.save({ spot, times: 0, remaining: full + 100, holder: null, renewsAt: null })
    const gathered = (name: string) => game(name).stats.gathered
    await march('Arthur', 60)
    until(() => holder() !== null)
    until(() => holder() === null)
    const first = gathered('Arthur')
    expect(first).toBeCloseTo(full, 6)
    await visit('Morgane')
    expect(known('Morgane')!.remaining).toBeCloseTo(100, 6)
    await march('Morgane', 60)
    until(() => server.store.commons.spot(spot)!.remaining === 0)
    expect(first + gathered('Morgane')).toBeCloseTo(full + 100, 6)
    await visit('Arthur')
    expect(known('Arthur')).toBeUndefined()

    server.wait(COMMON_NODE_RETURN_SECONDS * SECOND)
    await visit('Arthur')
    const back = nodes('Arthur').find((node) => distance(node.position, mine.position) < 1)!
    expect(back).toMatchObject({ id: mine.id + 1, remaining: mine.remaining, resource: 'wood', takenBy: null })
  })

  it('entamé puis laissé là, il se remplit', async () => {
    const { server, visit, march, until, holder, known, mine } = await rivals()
    await march('Arthur', 60)
    until(() => holder() !== null)
    until(() => holder() === null)
    server.wait(COMMON_NODE_REFILL_SECONDS * SECOND)
    await visit('Morgane')
    expect(known('Morgane')).toEqual(mine)
  })

  it('le serveur redémarre : chacun garde ce qu’il récoltait, et rien n’est compté deux fois', async () => {
    const { server, march, until, holder, game, mine } = await rivals()
    await march('Arthur', 60)
    until(() => holder() !== null)
    for (let i = 0; i < 5; i++) {
      server.wait(SECOND)
      server.heart.beat()
    }
    // Un cœur tout neuf, dix secondes plus tard : il ne sait que ce qui est dans la base.
    const mines = commons(server.store)
    const heart = createHeart({ store: server.store, clock: server.now, tick: server.now, mines, realm: monsters(server.store) })
    server.wait(10 * SECOND)
    heart.beat()
    expect(holder()).toBe(server.accountId('Arthur'))
    for (let i = 0; i < 3000 && holder() !== null; i++) {
      server.wait(SECOND)
      heart.beat()
    }
    expect(server.store.commons.spot(Math.floor(mine.id / 1e9))!.remaining).toBeCloseTo(mine.remaining - game('Arthur').stats.gathered, 6)
  })

  it('une partie effacée rend le gisement', async () => {
    const { server, tokens, march, until, holder } = await rivals()
    await march('Arthur', 60)
    until(() => holder() !== null)
    await server.call('DELETE', '/api/game', { token: tokens.Arthur })
    expect(holder()).toBeNull()
  })

  it('une partie en cours y passe à l’heure dite : ses récoltes rentrent, même si son joueur est absent', async () => {
    const { server, visit } = await rivals()
    const old: GameState = {
      ...cityAt(HOME, { warrior: 300 }),
      nodes: [{ id: 5, resource: 'wood', level: 1, position: { x: HOME.x + 100, y: HOME.y }, remaining: 1e9, takenBy: null }],
      updatedAt: server.now(),
      commonNodes: false,
    }
    server.giveGame('Arthur', { ...old, commonNodesAt: server.now() + 60 * SECOND })
    const game = server.savedGame('Arthur')
    const army = { ...armyAt(game), order: { type: 'node' as const, node: 5 }, status: 'gathering' as const }
    server.giveGame('Arthur', { ...game, armies: [army] })
    const before = advance(server.savedGame('Arthur'), server.now() + 59 * SECOND)
    expect(before.armies[0].status).toBe('gathering')
    const after = advance(before, server.now() + 60 * SECOND)
    expect(after).toMatchObject({ commonNodes: true, nodes: [], armies: [{ status: 'marching', order: CITY }] })
    expect(after.armies[0].load.wood).toBeGreaterThan(0)
    server.wait(120 * SECOND)
    await visit('Arthur')
    expect(server.savedGame('Arthur').nodes.length).toBeGreaterThan(20)
  })

  it('un joueur connecté voit aussitôt qu’un gisement est pris', async () => {
    const { server, march, holder, mine } = await rivals()
    const heard: LiveMessage[] = []
    server.heart.watch({
      account: server.accountId('Morgane'),
      signedIn: () => true,
      send: (message) => Promise.resolve(heard.push(message)),
      close: () => {},
    })
    const taken = () => heard.flatMap((m) => m.nodes ?? []).filter((node) => node.id === mine.id && node.takenBy)
    await march('Arthur', 60)
    for (let i = 0; i < 300 && holder() === null; i++) {
      server.wait(SECOND)
      server.heart.beat()
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
    expect(taken()).toHaveLength(1)
  })
})

/** Une armée de dix guerriers, à côté de sa cité. */
function armyAt(game: GameState): GameState['armies'][number] {
  return {
    id: 900,
    troops: { ...game.troops, warrior: 10 },
    position: { x: HOME.x + 100, y: HOME.y },
    order: null,
    plan: [],
    status: 'idle',
    load: {},
    fought: [],
    escaped: [],
    hero: null,
    dragon: false,
    keys: [],
    mana: game.garrisonMana,
    war: null,
    post: null,
    wounded: emptyArmy(),
    supplies: { bandages: 0, rations: 0 },
    rest: null,
    rally: null,
    duel: null,
    outrun: null,
  }
}
