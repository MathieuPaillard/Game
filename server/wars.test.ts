import { describe, expect, it, vi } from 'vitest'
import {
  DRAGON_SOLO_LEVEL,
  DRAGON_SOLO_LOAD,
  WAR_CASTLE_LEVEL,
  WAR_RESPITE_SECONDS,
  type Army,
  type BuildingId,
  type Point,
} from '../src/game/config.ts'
import { advance, armyOf, armySize, dragonXpForLevel, emptyArmy, loadSize, type GameState } from '../src/game/rules.ts'
import { ABC, FAR, HOME, NEXT_DOOR, T0, cityAt, testServer } from './testServer.ts'

// Des armées de toute taille : la limite de commandement a ses propres tests (command.test.ts).
vi.mock('../src/game/config.ts', async (original) => (await import('../src/game/testCommand.ts')).withoutCommandLimit(await original()))

// Arthur attaque depuis HOME ; Morgane, sa plus proche voisine, est à NEXT_DOOR, et Merlin à FAR.

/** Une cité du premier palier des attaques, à cette place, avec ces troupes. */
function city(place: Point, army: Partial<Army> = {}, levels: Partial<Record<BuildingId, number>> = {}): GameState {
  return cityAt(place, army, { castle: WAR_CASTLE_LEVEL, walls: 5, hospital: 3, ...levels })
}

describe('les attaques entre joueurs', () => {
  it('une armée marche sur la cité d’un voisin, qui la voit venir ; à son arrivée, elle la pille', async () => {
    const server = testServer()
    const tokens = await server.players({
      Arthur: city(HOME, { warrior: 5000 }),
      Morgane: city(NEXT_DOOR, { archer: 40, warrior: 60 }),
    })
    const morgane = server.accountId('Morgane')
    const sent = await server.call('POST', '/api/war', { token: tokens.Arthur, body: { target: morgane, troops: { warrior: 5000 } } })
    expect(sent.status).toBe(200)
    const war = (sent.data.game as GameState).armies[0].war!
    expect(war).toMatchObject({ target: { account: morgane, name: 'Morgane', tag: null }, place: NEXT_DOOR, result: null })
    // Morgane voit l'armée d'Arthur venir.
    const seen = await server.call('GET', '/api/game', { token: tokens.Morgane })
    expect((seen.data.game as GameState).incoming).toEqual([
      {
        id: war.id,
        attacker: { account: server.accountId('Arthur'), name: 'Arthur', tag: null },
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
    expect(server.savedGame('Arthur').reports[0]).toEqual(arthur.reports[0])

    // Morgane, absente, retrouve à son retour la bataille et le pillage, à leur heure.
    const home = await server.call('GET', '/api/game', { token: tokens.Morgane })
    const before = home.data.game as GameState
    expect(before.incoming[0].result).not.toBeNull()
    const after = advance(before, home.data.now)
    expect(after.incoming).toEqual([])
    expect(after.reports[0]).toMatchObject({ army: null, foe: { type: 'player', name: 'Arthur' }, outcome: 'defeat', at: war.arriveAt })
    expect(after.reports[0].siege?.plunder).toEqual(arthur.reports[0].loot)
    expect(after.troops).toEqual(emptyArmy())
    // L'assaut a abîmé la cité de Morgane, dans sa partie seulement : ses murs, sa garnison et trois bâtiments.
    const damage = after.reports[0].siege!.damage!
    expect(damage.slice(0, 2)).toMatchObject([
      { id: 'walls', from: 100, to: 60 },
      { id: 'garrison', from: 100, to: 70 },
    ])
    const hurt = Object.keys(after.conditions)
    expect(hurt.sort()).toEqual(damage.map((one) => one.id).sort())
    expect(server.savedGame('Morgane').conditions).toEqual(after.conditions)
    expect(arthur.conditions).toEqual({})
    // Elle la fait réparer : le serveur vérifie l'ordre, et encaisse le bois et la pierre.
    const order = (target: unknown) => server.call('POST', '/api/game/actions', { token: tokens.Morgane, body: { type: 'repair', target } })
    expect((await order('lune')).status).toBe(400)
    const repaired = await order('walls')
    expect(repaired.data.ok).toBe(true)
    const paid = repaired.data.game as GameState
    expect(paid.conditions.walls?.repair).toMatchObject({ target: 100, startedAt: paid.updatedAt })
    expect(paid.resources.wood).toBeLessThan(after.resources.wood)
    expect((await order('walls')).data).toMatchObject({ ok: false })
    expect(after.shieldUntil).toBe(war.arriveAt + WAR_RESPITE_SECONDS * 1000)
    expect(server.savedGame('Morgane').reports[0]).toEqual(after.reports[0])
    expect(server.store.wars.nextDue(Number.MAX_SAFE_INTEGER)).toBeNull()

    // Pillée, sa cité est à l'abri un moment.
    const again = await server.call('POST', '/api/war', { token: tokens.Arthur, body: { target: morgane, troops: { warrior: 1 } } })
    expect(again.status).toBe(409)
    expect(again.data.error).toMatch(/vient d’être pillée/)
  })

  it('les débutants, sa propre cité et les membres de sa guilde sont à l’abri', async () => {
    const server = testServer()
    const tokens = await server.players({
      Arthur: city(HOME, { warrior: 50 }),
      Morgane: city(NEXT_DOOR, {}, { castle: WAR_CASTLE_LEVEL - 1 }),
    })
    const morgane = server.accountId('Morgane')
    const attack = (target: number, token = tokens.Arthur) =>
      server.call('POST', '/api/war', { token, body: { target, troops: { warrior: 10 } } })
    expect((await attack(morgane)).data.error).toMatch(/encore à l’abri/)
    expect((await attack(server.accountId('Arthur'))).data.error).toBe('C’est ta propre cité.')
    expect((await attack(9999)).status).toBe(404)
    // Un Château trop jeune ne peut pas attaquer non plus.
    server.giveGame('Morgane', city(NEXT_DOOR))
    server.giveGame('Arthur', city(HOME, { warrior: 50 }, { castle: WAR_CASTLE_LEVEL - 1 }))
    expect((await attack(morgane)).data.error).toMatch(/Il faut le Château niveau/)
    // Dans la même guilde, on ne s'attaque pas.
    server.giveGame('Arthur', city(HOME, { warrior: 50 }))
    await server.foundGuild({ Arthur: tokens.Arthur, Morgane: tokens.Morgane }, ABC)
    expect((await attack(morgane)).data.error).toBe('C’est une cité de ta guilde.')
    // Une demande mal formée est refusée.
    const bad = await server.call('POST', '/api/war', { token: tokens.Arthur, body: { target: morgane, troops: { warrior: -1 } } })
    expect(bad.status).toBe(400)
  })

  it('une armée rappelée renonce : la cité visée ne la voit plus venir', async () => {
    const server = testServer()
    const tokens = await server.players({ Arthur: city(HOME, { warrior: 50 }), Morgane: city(NEXT_DOOR) })
    const morgane = server.accountId('Morgane')
    const sent = await server.call('POST', '/api/war', { token: tokens.Arthur, body: { target: morgane, troops: { warrior: 50 } } })
    const army = (sent.data.game as GameState).armies[0]
    expect(server.savedGame('Morgane').incoming).toHaveLength(1)
    server.wait(2000)
    const order = { type: 'order', army: army.id, target: { type: 'city' } }
    expect((await server.call('POST', '/api/game/actions', { token: tokens.Arthur, body: order })).data.ok).toBe(true)
    expect(server.savedGame('Morgane').incoming).toEqual([])
    expect(server.store.wars.byAttacker(server.accountId('Arthur'))).toEqual([])
    // Même après l'heure prévue, il ne se passe rien.
    server.wait(army.war!.arriveAt - T0)
    const home = await server.call('GET', '/api/game', { token: tokens.Morgane })
    expect(advance(home.data.game as GameState, home.data.now).reports).toEqual([])
  })

  it('une armée déjà dehors peut attaquer ; deux armées qui arrivent ensemble se battent l’une après l’autre', async () => {
    const server = testServer()
    const tokens = await server.players({
      Arthur: city(HOME, { warrior: 3000 }),
      Morgane: city(NEXT_DOOR, { warrior: 400 }),
      Merlin: city(FAR, { warrior: 3000 }),
    })
    const morgane = server.accountId('Morgane')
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
      token: tokens.Merlin,
      body: { target: morgane, troops: { warrior: 3000 } },
    })
    expect(second.status).toBe(200)
    const arrivals = [first, second].map((call) => (call.data.game as GameState).armies[0].war!.arriveAt)
    // Bien après les deux arrivées, une seule demande les joue toutes, dans l'ordre de leurs heures.
    server.wait(Math.max(...arrivals) - T0 + 5000)
    await server.call('GET', '/api/game', { token: tokens.Morgane })
    const morganeGame = server.savedGame('Morgane')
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
    const tokens = await server.players({ Arthur: city(HOME, { warrior: 50 }), Morgane: city(NEXT_DOOR) })
    const morgane = server.accountId('Morgane')
    const sent = await server.call('POST', '/api/war', { token: tokens.Arthur, body: { target: morgane, troops: { warrior: 50 } } })
    const war = (sent.data.game as GameState).armies[0].war!
    // Morgane efface sa partie pendant la marche.
    expect((await server.call('DELETE', '/api/game', { token: tokens.Morgane })).status).toBe(204)
    server.wait(war.arriveAt - T0 + 1000)
    const back = await server.call('GET', '/api/game', { token: tokens.Arthur })
    const arthur = advance(back.data.game as GameState, back.data.now)
    expect(arthur.reports[0]).toMatchObject({ outcome: 'draw', war: { missed: true } })
    expect(arthur.armies[0]).toMatchObject({ war: null, order: { type: 'city' }, troops: armyOf({ warrior: 50 }) })
  })
})

describe('le dragon envoyé seul', () => {
  /** Une cité dont le dragon a ce niveau. */
  const lair = (level: number): GameState => ({
    ...city(HOME, {}, { dragonRoost: 10 }),
    dragon: { stage: 'grown', hatchAt: null, xp: dragonXpForLevel(level), restUntil: null, nature: 'storm' },
  })

  it('il attaque la cité d’un voisin comme une armée, à partir du niveau 8', async () => {
    const server = testServer()
    const tokens = await server.players({ Arthur: lair(DRAGON_SOLO_LEVEL - 1), Morgane: city(NEXT_DOOR, { warrior: 20 }) })
    const body = { target: server.accountId('Morgane'), troops: {}, dragon: true }
    const attack = () => server.call('POST', '/api/war', { token: tokens.Arthur, body })
    const young = await attack()
    expect(young.status).toBe(409)
    expect(young.data.error).toBe(`Le dragon part seul à partir du niveau ${DRAGON_SOLO_LEVEL}.`)

    server.giveGame('Arthur', lair(DRAGON_SOLO_LEVEL))
    const sent = await attack()
    expect(sent.status).toBe(200)
    const war = (sent.data.game as GameState).armies[0].war!
    expect(war.route).toEqual([HOME, NEXT_DOOR])
    // Morgane voit venir un dragon : sa nature et son âge, pas son niveau.
    expect(server.savedGame('Morgane').incoming[0].dragon).toEqual({ nature: 'storm', age: 4 })
    server.wait(war.arriveAt - T0 + 2000)
    const back = await server.call('GET', '/api/game', { token: tokens.Arthur })
    const arthur = advance(back.data.game as GameState, back.data.now)
    expect(arthur.reports[0]).toMatchObject({ outcome: 'victory', sent: emptyArmy(), dragon: { wounded: false } })
    expect(arthur.armies[0]).toMatchObject({ dragon: true, troops: emptyArmy(), order: { type: 'city' } })
    expect(loadSize(arthur.armies[0].load)).toBeLessThanOrEqual(DRAGON_SOLO_LEVEL * DRAGON_SOLO_LOAD)
    const home = await server.call('GET', '/api/game', { token: tokens.Morgane })
    const morgane = advance(home.data.game as GameState, home.data.now)
    expect(morgane.reports[0]).toMatchObject({ outcome: 'defeat', war: { troops: emptyArmy(), dragon: true } })
  })

  it('il ne lance pas de ralliement', async () => {
    const server = testServer()
    const tokens = await server.players({ Arthur: lair(DRAGON_SOLO_LEVEL) })
    await server.foundGuild({ Arthur: tokens.Arthur }, ABC)
    const army = { troops: {}, dragon: true }
    const target = { type: 'camp', camp: 'camp-1' }
    const rally = await server.call('POST', '/api/rally', { token: tokens.Arthur, body: { target, delay: 5, ...army } })
    expect(rally.status).toBe(400)
    expect(server.savedGame('Arthur').armies).toEqual([])
  })
})
