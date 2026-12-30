import { afterEach, describe, expect, it, vi } from 'vitest'
import { GIFT_CASTLE_LEVEL, GIFT_RESTART_HOURS, WAR_CASTLE_LEVEL } from '../src/game/config.ts'
import { emptyFog } from '../src/game/fog.ts'
import { advance, type GameState } from '../src/game/rules.ts'
import { ACCOUNT_MAX_REQUESTS, LOGIN_MAX_FAILURES, VISITOR_MAX_ACCOUNTS, VISITOR_MAX_FAILURES } from './app.ts'
import { ABC, HOME, HOUR, NEXT_DOOR, cityAt, richGame, testServer } from './testServer.ts'

// Ce qui garde le serveur debout, et les parties intactes, même quand quelqu'un cherche à nuire ou que les règles échouent.

afterEach(() => {
  vi.restoreAllMocks()
})

const levels = { castle: WAR_CASTLE_LEVEL }

describe('les limites du serveur', () => {
  it('un inconnu ne peut pas empêcher un joueur de se connecter, ni essayer beaucoup de comptes', async () => {
    const server = testServer()
    await server.register('Arthur', 'excalibur')
    const login = (from: string, name: string, password: string) => server.call('POST', '/api/sessions', { from, body: { name, password } })
    for (let i = 0; i < LOGIN_MAX_FAILURES; i++) await login('intrus', 'Arthur', `essai-${i}`)
    expect((await login('intrus', 'Arthur', 'excalibur')).status).toBe(429)
    expect((await login('maison', 'Arthur', 'excalibur')).status).toBe(200)
    for (let i = LOGIN_MAX_FAILURES; i < VISITOR_MAX_FAILURES; i++)
      expect((await login('intrus', `Joueur ${i}`, 'azerty')).status).toBe(401)
    expect((await login('intrus', 'Un autre', 'azerty')).status).toBe(429)
  })

  it('un visiteur ne crée que quelques comptes par heure', async () => {
    const server = testServer()
    const create = (i: number, from: string) =>
      server.call('POST', '/api/accounts', { from, body: { name: `Joueur ${i}`, password: 'excalibur' } })
    for (let i = 0; i < VISITOR_MAX_ACCOUNTS; i++) expect((await create(i, 'robot')).status).toBe(201)
    expect((await create(100, 'robot')).status).toBe(429)
    expect((await create(100, 'maison')).status).toBe(201)
    server.wait(HOUR)
    expect((await create(101, 'robot')).status).toBe(201)
  })

  it('un compte qui envoie trop de demandes patiente', async () => {
    const server = testServer()
    const token = await server.register()
    for (let i = 0; i < ACCOUNT_MAX_REQUESTS; i++) await server.call('GET', '/api/guilds', { token })
    expect((await server.call('GET', '/api/guilds', { token })).status).toBe(429)
    server.wait(60_000)
    expect((await server.call('GET', '/api/guilds', { token })).status).toBe(200)
  })

  it('entrer et sortir d’une guilde n’en vide pas la discussion', async () => {
    const server = testServer()
    const tokens = await server.players({ Arthur: richGame({ castle: 5 }), Merlin: richGame() })
    const id = await server.foundGuild({ Arthur: tokens.Arthur }, ABC)
    const statuses: number[] = []
    for (let i = 0; i < 6; i++) {
      statuses.push((await server.call('POST', `/api/guilds/${id}/join`, { token: tokens.Merlin, body: {} })).status)
      await server.call('POST', '/api/guild/leave', { token: tokens.Merlin, body: {} })
    }
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429])
  })

  it('la page n’exécute que les scripts du jeu', async () => {
    const policy = (await testServer().call('GET', '/api/health')).headers.get('Content-Security-Policy')
    expect(policy).toContain("default-src 'self'")
    expect(policy).not.toContain('script-src')
  })
})

describe('les parties restent intactes', () => {
  it('une partie illisible n’est ni remplacée, ni effacée', async () => {
    const server = testServer()
    const token = await server.register()
    const game = richGame({ castle: 30 })
    server.giveGame('Arthur', { ...game, assaultAt: 'abîmée' } as unknown as GameState)
    for (const [method, path, body] of [
      ['GET', '/api/game', undefined],
      ['POST', '/api/game', { race: 'elves' }],
      ['DELETE', '/api/game', undefined],
    ] as const) {
      const response = await server.call(method, path, { token, body })
      expect(response).toMatchObject({ status: 409, data: { error: expect.stringMatching(/illisible/) } })
    }
    expect(server.store.hasGame(server.accountId('Arthur'))).toBe(true)
  })

  it('une demande qui échoue en chemin n’enregistre rien', () => {
    const { store } = testServer()
    const write = () => store.createAccount('Arthur', 'arthur', 'empreinte', 0)
    expect(() =>
      store.transaction(() => {
        write()
        throw new Error('panne')
      }),
    ).toThrow('panne')
    expect(store.findAccount('arthur')).toBeNull()
    store.transaction(write)
    expect(store.findAccount('arthur')).not.toBeNull()
  })

  it('une bataille que les règles ne savent pas jouer est abandonnée : les autres joueurs continuent, l’armée rentre', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const server = testServer()
    const tokens = await server.players({
      Arthur: cityAt(HOME, { warrior: 500 }, levels),
      Morgane: cityAt(NEXT_DOOR, { warrior: 50 }, levels),
      Merlin: richGame(),
    })
    const target = server.accountId('Morgane')
    expect((await server.call('POST', '/api/war', { token: tokens.Arthur, body: { target, troops: { warrior: 100 } } })).status).toBe(200)
    const march = server.savedGame('Arthur').armies[0].war!
    server.wait(march.arriveAt - march.departAt + 2000)
    // L'écriture chez la cité attaquée échoue une fois : l'issue déjà écrite chez l'assaillant est annulée avec elle.
    const { saveGame } = server.store
    vi.spyOn(server.store, 'saveGame')
      .mockImplementationOnce(saveGame)
      .mockImplementationOnce(() => {
        throw new Error('panne')
      })
    expect((await server.call('GET', '/api/game', { token: tokens.Merlin })).status).toBe(200)
    expect(log).toHaveBeenCalled()
    expect(server.store.wars.nextDue(Number.MAX_SAFE_INTEGER)).toBeNull()
    expect(server.savedGame('Morgane').incoming).toEqual([])
    const back = (await server.call('GET', '/api/game', { token: tokens.Arthur })).data
    const arthur = advance(back.game as GameState, back.now)
    expect(arthur.armies[0]).toMatchObject({ war: null, order: { type: 'city' }, troops: { warrior: 100 } })
  })

  it('un espionnage que les règles ne savent pas jouer est abandonné aussi', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const server = testServer()
    const tokens = await server.players({
      Arthur: cityAt(HOME, {}, { ...levels, scoutRelay: 1 }),
      Morgane: cityAt(NEXT_DOOR, {}, levels),
      Merlin: richGame(),
    })
    const sent = await server.call('POST', '/api/spy', { token: tokens.Arthur, body: { target: server.accountId('Morgane') } })
    expect(sent.status).toBe(200)
    server.wait(10 * HOUR)
    vi.spyOn(server.store, 'saveGame').mockImplementationOnce(() => {
      throw new Error('panne')
    })
    expect((await server.call('GET', '/api/game', { token: tokens.Merlin })).status).toBe(200)
    expect(server.store.spies.nextDue(Number.MAX_SAFE_INTEGER)).toBeNull()
    expect(server.savedGame('Arthur').scouts[0].result).toEqual({ type: 'missed' })
  })
})

describe('la triche', () => {
  it('recommencer sa partie ne remplit pas le trésor de la guilde', async () => {
    const server = testServer()
    const tokens = await server.players({ Arthur: richGame({ castle: 5 }), Merlin: richGame({ castle: GIFT_CASTLE_LEVEL }) })
    await server.foundGuild(tokens, ABC)
    const token = tokens.Merlin
    const give = () => server.call('POST', '/api/guild/treasury', { token, body: { resources: { food: 100 } } })
    expect((await give()).status).toBe(200)
    await server.call('DELETE', '/api/game', { token })
    await server.call('POST', '/api/game', { token, body: { race: 'elves' } })
    expect((await give()).data.error).toMatch(/recommencer/)
    server.giveGame('Merlin', richGame({ castle: GIFT_CASTLE_LEVEL }))
    expect((await give()).data.error).toMatch(/recommencer/)
    server.wait(GIFT_RESTART_HOURS * HOUR)
    expect((await give()).status).toBe(200)
    server.giveGame('Merlin', richGame({ castle: GIFT_CASTLE_LEVEL - 1 }))
    expect((await give()).data.error).toMatch(/Château niveau/)
  })

  it('une cité qu’on n’a pas explorée ne dit rien de son abri', async () => {
    const server = testServer()
    const tokens = await server.players({
      Arthur: { ...cityAt(HOME, { warrior: 10 }, levels), explored: emptyFog() },
      Morgane: cityAt(NEXT_DOOR, {}, { castle: 3 }),
    })
    const sent = await server.call('POST', '/api/war', {
      token: tokens.Arthur,
      body: { target: server.accountId('Morgane'), troops: { warrior: 1 } },
    })
    expect(sent.data.error).toMatch(/brume/)
  })
})
