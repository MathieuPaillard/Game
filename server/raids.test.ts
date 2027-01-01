// Les raids de monstres, entre joueurs : chacun les voit marcher sur la cité d'un autre et l'assiéger, et les membres de
// sa guilde peuvent lui porter secours, même s'il est absent.

import { describe, expect, it, vi } from 'vitest'
import { emptyFog } from '../src/game/fog.ts'
import {
  advance,
  armySize,
  bandFighting,
  bandPosition,
  distance,
  isCommonMonster,
  raidArrival,
  siegeOf,
  type GameState,
} from '../src/game/rules.ts'
import type { LiveMessage } from '../src/game/views.ts'
import { commons } from './commons.ts'
import { createHeart } from './heart.ts'
import { monsters } from './monsters.ts'
import { ABC, HOME, NEXT_DOOR, T0, cityAt, testServer } from './testServer.ts'

vi.mock('../src/game/config.ts', async (original) => (await import('../src/game/testCommand.ts')).withoutCommandLimit(await original()))

const SECOND = 1000
const START = T0 + 20 * SECOND

/** Un raid marche bientôt sur la cité d'Arthur, qui n'est plus là ; Morgane, sa voisine, a une grosse armée. */
async function besieged({ arthur = 0, morgane = 3000, guild = true, walls = 0, level = 5 } = {}) {
  const server = testServer()
  const quiet = (game: GameState): GameState => ({ ...game, nextRaidAt: null, assaultAt: T0 + 1e12, seenAt: T0 })
  const tokens = await server.players({
    Arthur: { ...quiet(cityAt(HOME, { warrior: arthur, archer: arthur }, { castle: level, walls })), nextRaidAt: START },
    Morgane: quiet(cityAt(NEXT_DOOR, { warrior: morgane, archer: morgane }, { castle: 10 })),
  })
  if (guild) await server.foundGuild({ Morgane: tokens.Morgane, Arthur: tokens.Arthur }, ABC)
  let heart = server.heart
  const beat = (times = 1) => {
    for (let i = 0; i < times; i++) {
      server.wait(SECOND)
      heart.beat()
    }
  }
  const visit = (name: string) => server.call('GET', '/api/game', { token: tokens[name] })
  const act = async (name: string, body: object) => (await server.call('POST', '/api/game/actions', { token: tokens[name], body })).data
  /** La partie d'un joueur à cette heure, rejouée d'un coup depuis ce que le serveur a enregistré. */
  const game = (name: string) => advance(server.savedGame(name), server.now())
  const until = (done: () => boolean, limit = 900) => {
    for (let i = 0; i < limit && !done(); i++) beat()
    expect(done()).toBe(true)
  }
  /** Le raid qui vise Arthur, tel que le voit Morgane. */
  const seen = () => game('Morgane').bands.find((band) => band.raid)
  const own = () => game('Arthur').bands.find((band) => band.raid)
  const help = async (each: number) => {
    await visit('Morgane')
    return act('Morgane', { type: 'march', target: { type: 'band', band: seen()!.id }, troops: { warrior: each, archer: each } })
  }
  const restart = () => {
    const { store } = server
    heart = createHeart({ store, clock: server.now, tick: server.now, mines: commons(store), realm: monsters(store) })
  }
  return { server, tokens, beat, visit, act, game, until, seen, own, help, restart }
}

describe('les raids des autres cités', () => {
  it('se voient marcher sur la cité d’un voisin, au même endroit que chez lui, sans qu’il soit là', async () => {
    const { server, beat, visit, seen, own } = await besieged({ guild: false })
    beat(60)
    const before = server.savedGame('Arthur')
    await visit('Morgane')
    expect(isCommonMonster(seen()!.id)).toBe(true)
    expect(seen()).toMatchObject({ raid: true, victim: { player: { name: 'Arthur' }, ally: false } })
    expect(distance(bandPosition(seen()!, server.now()), bandPosition(own()!, server.now()))).toBeLessThan(0.01)
    // La partie d'Arthur, elle, reste celle de sa dernière visite.
    expect(server.savedGame('Arthur')).toEqual(before)
  })

  it('sous la brume, seule sa guilde les voit ; et elle seule peut les combattre', async () => {
    for (const guild of [false, true]) {
      const { server, beat, visit, seen, help } = await besieged({ guild })
      beat(60)
      if (!guild) expect(await help(100).then((sent) => sent.reason ?? JSON.stringify(sent))).toMatch('seule sa guilde')
      server.giveGame('Morgane', { ...server.savedGame('Morgane'), explored: emptyFog() })
      await visit('Morgane')
      expect(seen() !== undefined).toBe(guild)
    }
  })

  it('le raid d’un autre n’attaque ni ma cité, ni mes armées', async () => {
    const { server, tokens, beat, act, visit, game, seen, own } = await besieged()
    beat(60)
    await visit('Morgane')
    const there = bandPosition(own()!, server.now() + 60 * SECOND)
    const target = { type: 'point', x: Math.round(there.x), y: Math.round(there.y) }
    await act('Morgane', { type: 'march', target, troops: { warrior: 50 } })
    beat(200)
    await server.call('GET', '/api/game', { token: tokens.Morgane })
    expect(game('Morgane').reports).toEqual([])
    expect(siegeOf(game('Morgane'))).toBeUndefined()
    expect(seen()).toBeUndefined()
  })

  it('arrêté en chemin par Morgane, le raid n’atteint pas la cité d’Arthur, absent, qui l’apprend au retour', async () => {
    const { server, beat, until, game, own, help, visit } = await besieged()
    beat(21)
    expect(await help(3000)).toMatchObject({ ok: true })
    until(() => game('Morgane').battles.length > 0)
    beat(3)
    const held = own()!
    expect(held).toMatchObject({ since: null, taken: { by: { name: 'Morgane' }, fighting: true } })
    expect(raidArrival(held)).toBeNull()
    until(() => game('Morgane').battles.length === 0)
    beat(3)
    expect(game('Morgane').reports[0]).toMatchObject({ outcome: 'victory', foe: { raid: true, victim: { name: 'Arthur' } } })
    expect(Object.keys(game('Morgane').reports[0].loot).length).toBeGreaterThan(0)
    expect(game('Arthur')).toMatchObject({ reports: [], rescues: [{ by: [{ name: 'Morgane' }] }], stats: { raidsRepelled: 1 } })
    expect(own()).toBeUndefined()
    // Rejouée seconde par seconde, son absence donne le même résultat.
    let slow = server.savedGame('Arthur')
    while (slow.updatedAt < server.now()) slow = advance(slow, slow.updatedAt + SECOND)
    expect({ ...slow, resources: null }).toEqual({ ...game('Arthur'), resources: null })
    await visit('Arthur')
    expect(server.savedGame('Arthur').rescues).toHaveLength(1)
  })

  it('laissé par une armée trop faible, il reprend sa marche avec ses pertes, et pille la cité', async () => {
    const { beat, until, game, own, help, act } = await besieged({ level: 10 })
    beat(21)
    const full = own()!
    await help(60)
    until(() => (game('Morgane').battles[0]?.round ?? 0) >= 2)
    const [army] = game('Morgane').armies
    await act('Morgane', { type: 'order', army: army.id, target: { type: 'city' } })
    beat(3)
    const back = own()!
    expect(back.taken).toBeUndefined()
    expect(back.since).not.toBeNull()
    const count = (band: typeof full) => Object.values(band.monsters).reduce((sum, n) => sum + n!, 0)
    expect(count(back)).toBeLessThanOrEqual(count(full))
    until(() => game('Arthur').reports.length > 0)
    expect(game('Arthur').reports[0]).toMatchObject({ outcome: 'defeat', siege: {} })
  })

  it('devant la cité assiégée, Morgane combat avec les défenseurs d’Arthur, absent, et le siège est levé pour les deux', async () => {
    const { server, beat, until, game, own, help, visit } = await besieged({ arthur: 150, walls: 5, level: 10 })
    until(() => siegeOf(game('Arthur')) !== undefined)
    beat(2)
    await visit('Morgane')
    expect(own()).toBeDefined()
    await help(3000)
    until(() => game('Morgane').battles.length > 0)
    beat(3)
    const foe = siegeOf(game('Arthur'))!.foes[0]
    expect(foe.comrades).toMatchObject({ armies: 1, players: [{ name: 'Morgane' }] })
    expect(game('Morgane').battles[0].foes[0].comrades).toMatchObject({ armies: 1, players: [{ name: 'Arthur' }] })
    until(() => !siegeOf(game('Arthur')) && game('Morgane').battles.length === 0)
    beat(2)
    expect(game('Arthur').reports[0]).toMatchObject({ outcome: 'victory' })
    expect(game('Morgane').reports[0]).toMatchObject({ outcome: 'victory' })
    expect(own()).toBeUndefined()
    expect(server.savedGame('Arthur').updatedAt).toBeLessThan(server.now())
  })

  it('la cité tombe malgré l’aide : le raid s’en va, et l’armée de Morgane cesse le combat sans vainqueur', async () => {
    const { server, beat, until, game, help, seen } = await besieged({ arthur: 150, level: 10 })
    until(() => siegeOf(game('Arthur')) !== undefined)
    await help(400)
    until(() => game('Morgane').battles.length > 0)
    beat(2)
    // Les défenseurs d'Arthur n'ont plus qu'un souffle de vie.
    const arthur = game('Arthur')
    const weak = arthur.battles.map((battle) => ({
      ...battle,
      allies: battle.allies.map((ally) => ({ ...ally, health: Object.fromEntries(Object.keys(ally.health).map((id) => [id, 1e-3])) })),
    })) as GameState['battles']
    server.giveGame('Arthur', { ...arthur, battles: weak })
    until(() => !siegeOf(game('Arthur')))
    beat(3)
    expect(game('Arthur').reports[0].outcome).toBe('defeat')
    expect(game('Morgane').battles).toEqual([])
    expect(game('Morgane').reports[0].outcome).toBe('draw')
    expect(armySize(game('Morgane').armies[0].troops)).toBeGreaterThan(0)
    expect(seen()).toBeUndefined()
  })

  it('le serveur redémarre pendant le secours : le combat continue, et le raid est vaincu', async () => {
    const { beat, until, game, own, help, restart } = await besieged()
    beat(21)
    await help(3000)
    until(() => game('Morgane').battles.length > 0)
    beat(2)
    restart()
    beat(3)
    expect(own()?.taken?.by.name).toBe('Morgane')
    until(() => game('Arthur').rescues.length > 0)
    expect(own()).toBeUndefined()
  })

  it('le message en direct annonce à la guilde le raid, puis à Arthur le secours', async () => {
    const { server, beat, until, game, help } = await besieged()
    const messages: Record<string, LiveMessage[]> = { Arthur: [], Morgane: [] }
    for (const [name, list] of Object.entries(messages)) {
      server.heart.watch({
        account: server.accountId(name),
        signedIn: () => true,
        send: async (message) => void list.push(message),
        close: () => {},
      })
    }
    const step = async () => {
      beat()
      await Promise.resolve()
      await Promise.resolve()
    }
    for (let i = 0; i < 23; i++) await step()
    const told = messages.Morgane.flatMap((message) => message.monsters?.bands ?? []).find((band) => band.victim)
    expect(told?.victim).toMatchObject({ ally: true, player: { name: 'Arthur' } })
    await help(3000)
    for (let i = 0; i < 300 && game('Arthur').rescues.length === 0; i++) await step()
    await step()
    const news = messages.Arthur.flatMap((message) => (message.monsters ? [message.monsters] : []))
    expect(news.some((changes) => changes.raids?.some((band) => bandPosition(band, 0) && band.taken))).toBe(true)
    expect(news.flatMap((changes) => changes.rescued ?? [])).toMatchObject([{ by: [{ name: 'Morgane' }] }])
    until(() => !game('Morgane').bands.some((band) => band.raid && bandFighting(game('Morgane'), band.id)))
  })

  it('entre deux raids, la partie d’un absent dort ; elle se réveille pour le suivant', async () => {
    const { server, until, seen, own, game } = await besieged({ arthur: 3000 })
    until(() => own() !== undefined)
    until(() => own() === undefined)
    const arthur = server.accountId('Arthur')
    server.wait(SECOND)
    server.heart.beat()
    const asleep = server.heart.peek(arthur, Infinity)!.updatedAt
    server.wait(60 * SECOND)
    server.heart.beat()
    expect(server.heart.peek(arthur, Infinity)!.updatedAt).toBe(asleep)
    server.wait(game('Arthur').nextRaidAt! - server.now() + SECOND)
    server.heart.beat()
    expect(server.heart.peek(arthur, Infinity)!.updatedAt).toBe(server.now())
    expect(seen()).toBeUndefined()
  })
})
