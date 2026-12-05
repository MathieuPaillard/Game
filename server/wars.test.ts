import { describe, expect, it } from 'vitest'
import { WAR_CASTLE_LEVEL, WAR_RESPITE_SECONDS, type Army, type BuildingId, type Point } from '../src/game/config.ts'
import { GEOGRAPHY } from '../src/game/geography.ts'
import { advance, armySize, distance, emptyArmy, loadSize, type GameState } from '../src/game/rules.ts'
import { restoreState } from '../src/game/save.ts'
import { nameKey } from './auth.ts'
import { richGame, T0, testServer } from './testServer.ts'

type Server = ReturnType<typeof testServer>

/** Deux places de départ voisines : celle d'Arthur, et la plus proche, celle de Morgane. */
const HOME: Point = GEOGRAPHY.starts[Math.floor(GEOGRAPHY.starts.length / 3)]
const NEXT_DOOR: Point = GEOGRAPHY.starts
  .filter((start) => distance(start, HOME) > 1)
  .sort((a, b) => distance(a, HOME) - distance(b, HOME))[0]
const FAR: Point = GEOGRAPHY.starts
  .filter((start) => distance(start, HOME) > 1 && distance(start, NEXT_DOOR) > 1)
  .sort((a, b) => distance(a, HOME) - distance(b, HOME))[0]

function troops(counts: Partial<Army>): Army {
  return { ...emptyArmy(), ...counts }
}

/** Une cité du premier palier, à cette place, avec ces troupes (sans bandes autour, pour ne pas dépendre du hasard). */
function city(place: Point, army: Partial<Army> = {}, levels: Partial<Record<BuildingId, number>> = {}): GameState {
  const game = richGame({ castle: WAR_CASTLE_LEVEL, walls: 5, hospital: 3, ...levels })
  return { ...game, city: { ...place }, troops: troops(army), bands: [], nextBandAt: null }
}

function accountId(server: Server, name: string): number {
  return server.store.findAccount(nameKey(name))!.id
}

/** La partie d'un joueur, telle que le serveur l'a enregistrée. */
function savedGame(server: Server, name: string): GameState {
  return restoreState(server.store.loadGame(accountId(server, name)))!
}

/** Arthur et Morgane, voisins, chacun avec sa cité. */
async function neighbours(server: Server, arthur: GameState, morgane: GameState) {
  const tokens = { Arthur: await server.register('Arthur'), Morgane: await server.register('Morgane') }
  server.giveGame('Arthur', arthur)
  server.giveGame('Morgane', morgane)
  return tokens
}

describe('les attaques entre joueurs', () => {
  it('une armée marche sur la cité d’un voisin, qui la voit venir ; à son arrivée, elle la pille', async () => {
    const server = testServer()
    const tokens = await neighbours(server, city(HOME, { warrior: 5000 }), city(NEXT_DOOR, { archer: 40, warrior: 60 }))
    const morgane = accountId(server, 'Morgane')
    const sent = await server.call('POST', '/api/war', { token: tokens.Arthur, body: { target: morgane, troops: { warrior: 5000 } } })
    expect(sent.status).toBe(200)
    const war = (sent.data.game as GameState).armies[0].war!
    expect(war).toMatchObject({ target: { account: morgane, name: 'Morgane', tag: null }, place: NEXT_DOOR, result: null })
    // Morgane voit l'armée d'Arthur venir.
    const seen = await server.call('GET', '/api/game', { token: tokens.Morgane })
    expect((seen.data.game as GameState).incoming).toEqual([
      {
        id: war.id,
        attacker: { account: accountId(server, 'Arthur'), name: 'Arthur', tag: null },
        route: war.route,
        departAt: war.departAt,
        arriveAt: war.arriveAt,
        result: null,
      },
    ])

    // L'armée arrive ; personne n'est connecté. Arthur revient, et voit son armée rentrer avec son pillage.
    server.wait(war.arriveAt - T0 + 2000)
    const back = await server.call('GET', '/api/game', { token: tokens.Arthur })
    const arthur = advance(back.data.game as GameState, back.data.now)
    expect(arthur.reports[0]).toMatchObject({ foe: { type: 'player', account: morgane, name: 'Morgane' }, outcome: 'victory' })
    expect(arthur.armies[0]).toMatchObject({ war: null, order: { type: 'city' }, status: 'marching' })
    expect(loadSize(arthur.armies[0].load)).toBeGreaterThan(0)
    expect(arthur.armies[0].load).toEqual(arthur.reports[0].loot)
    // Ce que le navigateur calcule est ce que le serveur a enregistré.
    expect(savedGame(server, 'Arthur').reports[0]).toEqual(arthur.reports[0])

    // Morgane, absente, retrouve à son retour la bataille et le pillage, à leur heure.
    const home = await server.call('GET', '/api/game', { token: tokens.Morgane })
    const before = home.data.game as GameState
    expect(before.incoming[0].result).not.toBeNull()
    const after = advance(before, home.data.now)
    expect(after.incoming).toEqual([])
    expect(after.reports[0]).toMatchObject({ army: null, foe: { type: 'player', name: 'Arthur' }, outcome: 'defeat', at: war.arriveAt })
    expect(after.reports[0].siege?.plunder).toEqual(arthur.reports[0].loot)
    expect(after.troops).toEqual(emptyArmy())
    expect(after.shieldUntil).toBe(war.arriveAt + WAR_RESPITE_SECONDS * 1000)
    expect(savedGame(server, 'Morgane').reports[0]).toEqual(after.reports[0])
    expect(server.store.wars.nextDue(Number.MAX_SAFE_INTEGER)).toBeNull()

    // Pillée, sa cité est à l'abri un moment.
    const again = await server.call('POST', '/api/war', { token: tokens.Arthur, body: { target: morgane, troops: { warrior: 1 } } })
    expect(again.status).toBe(409)
    expect(again.data.error).toMatch(/vient d’être pillée/)
  })

  it('les débutants, sa propre cité et les membres de sa guilde sont à l’abri', async () => {
    const server = testServer()
    const tokens = await neighbours(server, city(HOME, { warrior: 50 }), city(NEXT_DOOR, {}, { castle: WAR_CASTLE_LEVEL - 1 }))
    const morgane = accountId(server, 'Morgane')
    const attack = (target: number, token = tokens.Arthur) =>
      server.call('POST', '/api/war', { token, body: { target, troops: { warrior: 10 } } })
    expect((await attack(morgane)).data.error).toMatch(/encore à l’abri/)
    expect((await attack(accountId(server, 'Arthur'))).data.error).toBe('C’est ta propre cité.')
    expect((await attack(9999)).status).toBe(404)
    // Un Château trop jeune ne peut pas attaquer non plus.
    server.giveGame('Morgane', city(NEXT_DOOR))
    server.giveGame('Arthur', city(HOME, { warrior: 50 }, { castle: WAR_CASTLE_LEVEL - 1 }))
    expect((await attack(morgane)).data.error).toMatch(/Il faut le Château niveau/)
    // Dans la même guilde, on ne s'attaque pas.
    server.giveGame('Arthur', city(HOME, { warrior: 50 }))
    const guild = { name: 'Les Compagnons', tag: 'ABC', emblem: '🦁', description: '', open: true }
    expect((await server.call('POST', '/api/guilds', { token: tokens.Arthur, body: guild })).status).toBe(201)
    const id = (await server.call('GET', '/api/guild', { token: tokens.Arthur })).data.guild.id as number
    await server.call('POST', `/api/guilds/${id}/join`, { token: tokens.Morgane, body: {} })
    expect((await attack(morgane)).data.error).toBe('C’est une cité de ta guilde.')
    // Une demande mal formée est refusée.
    const bad = await server.call('POST', '/api/war', { token: tokens.Arthur, body: { target: morgane, troops: { warrior: -1 } } })
    expect(bad.status).toBe(400)
  })

  it('une armée rappelée renonce : la cité visée ne la voit plus venir', async () => {
    const server = testServer()
    const tokens = await neighbours(server, city(HOME, { warrior: 50 }), city(NEXT_DOOR))
    const morgane = accountId(server, 'Morgane')
    const sent = await server.call('POST', '/api/war', { token: tokens.Arthur, body: { target: morgane, troops: { warrior: 50 } } })
    const army = (sent.data.game as GameState).armies[0]
    expect(savedGame(server, 'Morgane').incoming).toHaveLength(1)
    server.wait(2000)
    const order = { type: 'order', army: army.id, target: { type: 'city' } }
    expect((await server.call('POST', '/api/game/actions', { token: tokens.Arthur, body: order })).data.ok).toBe(true)
    expect(savedGame(server, 'Morgane').incoming).toEqual([])
    expect(server.store.wars.byAttacker(accountId(server, 'Arthur'))).toEqual([])
    // Même après l'heure prévue, il ne se passe rien.
    server.wait(army.war!.arriveAt - T0)
    const home = await server.call('GET', '/api/game', { token: tokens.Morgane })
    expect(advance(home.data.game as GameState, home.data.now).reports).toEqual([])
  })

  it('une armée déjà dehors peut attaquer ; deux armées qui arrivent ensemble se battent l’une après l’autre', async () => {
    const server = testServer()
    const tokens = await neighbours(server, city(HOME, { warrior: 3000 }), city(NEXT_DOOR, { warrior: 400 }))
    tokens['Merlin' as 'Arthur'] = await server.register('Merlin')
    server.giveGame('Merlin', city(FAR, { warrior: 3000 }))
    const morgane = accountId(server, 'Morgane')
    // Arthur envoie d'abord une armée dans les environs, puis l'envoie sur Morgane.
    const out = await server.call('POST', '/api/game/actions', {
      token: tokens.Arthur,
      body: { type: 'march', target: { type: 'point', x: HOME.x + 40, y: HOME.y }, troops: { warrior: 3000 } },
    })
    expect(out.data.ok).toBe(true)
    server.wait(1000)
    const army = (out.data.game as GameState).armies[0].id
    const first = await server.call('POST', '/api/war', { token: tokens.Arthur, body: { target: morgane, army } })
    expect(first.status).toBe(200)
    const second = await server.call('POST', '/api/war', {
      token: tokens['Merlin' as 'Arthur'],
      body: { target: morgane, troops: { warrior: 3000 } },
    })
    expect(second.status).toBe(200)
    const arrivals = [first, second].map((call) => (call.data.game as GameState).armies[0].war!.arriveAt)
    // Bien après les deux arrivées, une seule demande les joue toutes, dans l'ordre de leurs heures.
    server.wait(Math.max(...arrivals) - T0 + 5000)
    await server.call('GET', '/api/game', { token: tokens.Morgane })
    const morganeGame = savedGame(server, 'Morgane')
    expect(morganeGame.reports).toHaveLength(2)
    const [later, earlier] = morganeGame.reports
    expect(earlier.at).toBe(Math.min(...arrivals))
    expect(later.at).toBe(Math.max(...arrivals))
    // Le premier arrivé trouve les 400 défenseurs ; le second, ceux qui restent.
    expect(armySize(earlier.sent)).toBe(400)
    expect(armySize(later.sent)).toBe(400 - armySize(earlier.lost))
  })

  it('une armée qui ne trouve plus la cité rentre sans combattre', async () => {
    const server = testServer()
    const tokens = await neighbours(server, city(HOME, { warrior: 50 }), city(NEXT_DOOR))
    const morgane = accountId(server, 'Morgane')
    const sent = await server.call('POST', '/api/war', { token: tokens.Arthur, body: { target: morgane, troops: { warrior: 50 } } })
    const war = (sent.data.game as GameState).armies[0].war!
    // Morgane efface sa partie pendant la marche.
    expect((await server.call('DELETE', '/api/game', { token: tokens.Morgane })).status).toBe(204)
    server.wait(war.arriveAt - T0 + 1000)
    const back = await server.call('GET', '/api/game', { token: tokens.Arthur })
    const arthur = advance(back.data.game as GameState, back.data.now)
    expect(arthur.reports[0]).toMatchObject({ outcome: 'draw', war: { missed: true } })
    expect(arthur.armies[0]).toMatchObject({ war: null, order: { type: 'city' }, troops: troops({ warrior: 50 }) })
  })
})
