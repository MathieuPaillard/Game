// Les monstres communs à tous les joueurs : les mêmes pour tous, vaincus pour tous, et combattus à plusieurs.

import { describe, expect, it, vi } from 'vitest'
import { COMMON_BAND_RETURN_SECONDS, COMMON_CAMP_RETURN_SECONDS } from '../src/game/config.ts'
import { emptyFog } from '../src/game/fog.ts'
import { ENCAMPMENTS, bandBlocksNear, campBlocksNear } from '../src/game/geography.ts'
import {
  advance,
  armyBattle,
  armySize,
  bandPosition,
  bandSpot,
  campFoe,
  campNumber,
  campSpot,
  commonBand,
  commonCamp,
  distance,
  encampmentCycle,
  foeLoot,
  monsterId,
  newGame,
  type GameState,
} from '../src/game/rules.ts'
import type { LiveMessage } from '../src/game/views.ts'
import { commons } from './commons.ts'
import { createHeart } from './heart.ts'
import { monsters } from './monsters.ts'
import { HOME, HOUR, NEXT_DOOR, T0, cityAt, testServer } from './testServer.ts'

vi.mock('../src/game/config.ts', async (original) => (await import('../src/game/testCommand.ts')).withoutCommandLimit(await original()))

const SECOND = 1000
const CITY = { type: 'city' }
const MIDDLE = { x: (HOME.x + NEXT_DOOR.x) / 2, y: (HOME.y + NEXT_DOOR.y) / 2 }

/** La place de la bande la plus proche du milieu des deux cités, et celle du camp : les seules qui servent dans ces tests. */
const nearest = (ids: number[], at: (id: number) => { x: number; y: number } | undefined) =>
  ids
    .filter((id) => at(id) && Math.min(distance(at(id)!, HOME), distance(at(id)!, NEXT_DOOR)) > 250)
    .sort((a, b) => distance(at(a)!, MIDDLE) - distance(at(b)!, MIDDLE))[0]
const BAND = nearest(
  bandBlocksNear(MIDDLE, 1000).map((block) => monsterId(bandSpot(block), 0)),
  (id) => commonBand(id, T0)?.home,
)
const CAMP = nearest(
  campBlocksNear(MIDDLE, 1500).map((block) => monsterId(campSpot(block), 0)),
  (id) => commonCamp(id)?.position,
)
const spotOf = (id: number) => Math.floor(id / 1e9)

/** Arthur et Morgane, voisins, avec ces troupes ; et sur toute la carte, rien que cette bande et ce camp. */
async function rivals(arthur = 400, morgane = 400) {
  const server = testServer()
  for (const id of [BAND, CAMP]) server.store.monsters.save({ spot: spotOf(id), times: 0, dead: false, band: null, renewsAt: null })
  const quiet = (game: GameState): GameState => ({ ...game, nextRaidAt: null, assaultAt: T0 + 1e12 })
  const tokens = await server.players({
    Arthur: quiet(cityAt(HOME, { warrior: arthur, archer: arthur }, { castle: 10 })),
    Morgane: quiet(cityAt(NEXT_DOOR, { warrior: morgane, archer: morgane }, { castle: 10 })),
  })
  let heart = server.heart
  const visit = (name: string) => server.call('GET', '/api/game', { token: tokens[name] })
  for (const name of ['Arthur', 'Morgane']) await visit(name)
  const act = async (name: string, body: object) => (await server.call('POST', '/api/game/actions', { token: tokens[name], body })).data
  const march = async (name: string, target: object, each: number) => {
    const sent = await act(name, { type: 'march', target, troops: { warrior: each, archer: each } })
    expect(sent).toMatchObject({ ok: true })
    return sent.game.armies.at(-1).id as number
  }
  const beat = (times = 1) => {
    for (let i = 0; i < times; i++) {
      server.wait(SECOND)
      heart.beat()
    }
  }
  const until = (done: () => boolean, limit = 3000) => {
    for (let i = 0; i < limit && !done(); i++) beat()
    expect(done()).toBe(true)
  }
  /** La partie d'un joueur à cette heure, rejouée d'un coup depuis ce que le serveur a enregistré. */
  const game = (name: string) => advance(server.savedGame(name), server.now())
  const band = (name: string, id = BAND) => game(name).bands.find((other) => other.id === id)
  const fighting = (name: string) => game(name).battles.length > 0
  const restart = () => {
    const { store } = server
    heart = createHeart({ store, clock: server.now, tick: server.now, mines: commons(store), realm: monsters(store) })
  }
  return { server, tokens, visit, act, march, beat, until, game, band, fighting, restart }
}

const toBand = { type: 'band', band: BAND }
const toCamp = { type: 'camp', camp: `camp-${CAMP}` }

describe('les monstres communs', () => {
  it('sont les mêmes pour tous, et rien que sur les terres explorées', async () => {
    const server = testServer({ monsters: true })
    const tokens = await server.players({ Arthur: cityAt(HOME), Morgane: cityAt(NEXT_DOOR) })
    for (const token of Object.values(tokens)) await server.call('GET', '/api/game', { token })
    const [arthur, morgane] = ['Arthur', 'Morgane'].map(server.savedGame)
    const shared = arthur.bands.filter((band) => morgane.bands.some((other) => other.id === band.id))
    expect(shared.length).toBeGreaterThan(3)
    for (const band of shared) expect(morgane.bands).toContainEqual(band)
    expect(arthur.camps.length).toBeGreaterThan(0)

    server.giveGame('Arthur', { ...arthur, explored: emptyFog(), bossNotes: [] })
    await server.call('GET', '/api/game', { token: tokens.Arthur })
    expect(server.savedGame('Arthur').bands).toEqual([])
  })

  it('une bande vaincue disparaît pour tous, puis une autre prend sa place', async () => {
    const { server, visit, march, until, game, band } = await rivals()
    expect(band('Morgane')).toBeDefined()
    await march('Arthur', toBand, 300)
    until(() => game('Arthur').reports.length > 0)
    expect(game('Arthur').reports[0].outcome).toBe('victory')
    server.heart.beat()
    await visit('Morgane')
    expect(server.savedGame('Morgane').bands).toEqual([])
    server.wait(COMMON_BAND_RETURN_SECONDS * SECOND)
    await visit('Morgane')
    await visit('Arthur')
    expect(server.savedGame('Morgane').bands).toMatchObject([{ id: BAND + 1 }])
    expect(server.savedGame('Arthur').bands).toEqual(server.savedGame('Morgane').bands)
  })

  it('un camp vaincu de même, et la partie d’Arthur, absent, donne le même résultat d’un coup', async () => {
    const { server, visit, march, beat, until, game } = await rivals(3000)
    await march('Arthur', toCamp, 3000)
    const before = server.savedGame('Arthur')
    until(() => game('Arthur').reports.length > 0)
    beat(5)
    expect(game('Arthur').reports[0].outcome).toBe('victory')
    let slow = { ...before, monsterNews: server.savedGame('Arthur').monsterNews }
    while (slow.updatedAt < server.now()) slow = advance(slow, slow.updatedAt + SECOND)
    // (Les derniers chiffres des réserves dépendent de l'ordre des additions.)
    expect({ ...game('Arthur'), resources: null }).toEqual({ ...slow, resources: null })
    await visit('Morgane')
    expect(server.savedGame('Morgane').camps).toEqual([])
    server.wait(COMMON_CAMP_RETURN_SECONDS * SECOND)
    await visit('Morgane')
    expect(server.savedGame('Morgane').camps.map((camp) => campNumber(camp.id))).toEqual([CAMP + 1])
  })

  it('à deux contre le même camp : ses coups se partagent, et il tombe pour les deux, avec leur part du butin', async () => {
    // Seul d'abord, pour comparer.
    const alone = await rivals(3000)
    await alone.march('Arthur', toCamp, 1200)
    alone.until(() => alone.game('Arthur').reports.length > 0)
    const single = alone.game('Arthur').reports[0]

    const { server, tokens, act, march, until, game, fighting } = await rivals(3000, 3000)
    const order = (name: string) => march(name, toCamp, 1200)
    await order('Arthur')
    await order('Morgane')
    until(() => fighting('Arthur') && fighting('Morgane'))
    until(() => game('Arthur').battles[0]?.foes[0].comrades !== undefined)
    expect(game('Arthur').battles[0].foes[0].comrades!.players).toMatchObject([{ name: 'Morgane' }])
    const world = (await server.call('GET', '/api/world', { token: tokens.Morgane })).data
    expect(world.monsters.camps).toMatchObject([{ taken: { by: { name: 'Arthur' } } }])
    until(() => !fighting('Arthur') && !fighting('Morgane'))
    const reports = ['Arthur', 'Morgane'].map((name) => game(name).reports[0])
    for (const report of reports) expect(report.outcome).toBe('victory')
    // Ensemble, chacun perd moins que seul ; et à eux deux, ils se partagent le butin du camp (moins ce qu'ils ne peuvent pas porter).
    for (const report of reports) expect(armySize(report.lost)).toBeLessThan(armySize(single.lost))
    const gold = reports.map((report) => report.loot.gold ?? 0)
    const all = foeLoot(campFoe(commonCamp(CAMP)!)).gold!
    for (const share of gold) expect(share).toBeLessThan(0.8 * all)
    expect(gold[0] + gold[1]).toBeLessThanOrEqual(1.1 * all)
    expect(await act('Arthur', { type: 'order', army: game('Arthur').armies[0].id, target: CITY })).toMatchObject({ ok: true })
  })

  it('une bande que combat Arthur est occupée pour Morgane, et garde ses pertes quand il renonce', async () => {
    const { server, act, visit, march, beat, until, game, band, fighting } = await rivals()
    const army = await march('Arthur', toBand, 20)
    until(() => fighting('Arthur'))
    beat(8)
    await visit('Morgane')
    expect(band('Morgane')!.taken).toMatchObject({ by: { name: 'Arthur' }, fighting: true })
    const left = game('Arthur').battles[0].foes[0]
    if (armyBattle(game('Arthur'), army)) await act('Arthur', { type: 'order', army, target: CITY })
    until(() => game('Arthur').armies.length === 0)
    until(() => game('Arthur').bands[0].chase === null)
    beat()
    await visit('Morgane')
    const now = band('Morgane')!
    expect(now.taken).toBeUndefined()
    expect(Object.values(now.monsters).reduce((a, b) => a! + b!, 0)).toBeLessThan(Object.values(left.enemies).reduce((a, b) => a! + b!, 0)!)
    await visit('Arthur')
    expect(server.savedGame('Arthur').bands).toEqual(server.savedGame('Morgane').bands)
  })

  it('une bande lancée après l’armée d’Arthur se voit bouger chez Morgane, et le message en direct le dit', async () => {
    const { server, tokens, act, march, until, game, beat } = await rivals()
    const connect = async (name: string) => {
      const response = await server.app.request('/api/live', { headers: { Authorization: `Bearer ${tokens[name]}` } })
      const reader = response.body!.getReader()
      const messages: LiveMessage[] = []
      void (async () => {
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          for (const data of new TextDecoder().decode(value).matchAll(/^data: (.*)$/gm)) messages.push(JSON.parse(data[1]))
        }
      })()
      return messages
    }
    const messages = await connect('Morgane')
    const own = await connect('Arthur')
    const settled = () => new Promise((resolve) => setTimeout(resolve, 0))
    beat()
    await settled()
    expect(messages[0].monsters).toMatchObject({ all: true, bands: [{ id: BAND }] })
    // L'armée s'approche, sans viser la bande : c'est elle qui la voit.
    const home = commonBand(BAND, T0)!.home
    await march('Arthur', { type: 'point', x: Math.round(home.x), y: Math.round(home.y) }, 30)
    until(() => game('Arthur').bands.some((band) => band.chase !== null) || game('Arthur').battles.length > 0)
    await settled()
    beat()
    await settled()
    const seen = messages.flatMap((message) => message.monsters?.bands ?? []).at(-1)!
    expect(seen.taken).toMatchObject({ by: { name: 'Arthur' } })
    // Pour Arthur, elle n'a pas disparu : elle vit dans sa partie.
    expect(own.flatMap((message) => message.monsters?.gone ?? [])).toEqual([])
    expect(own.flatMap((message) => (message.monsters?.own ? [message.monsters.own] : [])).at(-1)).toEqual([BAND])
    // Morgane peut l'attaquer aussi.
    expect(await act('Morgane', { type: 'march', target: toBand, troops: { warrior: 50 } })).toMatchObject({ ok: true })
    server.heart.stop()
  })

  it('le serveur redémarre en pleine bataille à deux : elle continue, et finit pour les deux', async () => {
    const { march, until, game, fighting, restart, beat, server } = await rivals(3000, 3000)
    await march('Arthur', toCamp, 1200)
    await march('Morgane', toCamp, 1200)
    until(() => fighting('Arthur') && fighting('Morgane'))
    beat(5)
    restart()
    server.wait(10 * SECOND)
    until(() => !fighting('Arthur') && !fighting('Morgane'))
    for (const name of ['Arthur', 'Morgane']) expect(game(name).reports[0].outcome).toBe('victory')
  })

  it('la porte qu’ouvre Arthur s’ouvre pour tous, jusqu’au repeuplement', async () => {
    const { server, visit } = await rivals()
    const { id } = ENCAMPMENTS[0]
    const arthur = server.savedGame('Arthur')
    const { resetAt } = encampmentCycle(0, server.now())
    expect(arthur.encampments[id]).toEqual({ resetAt, gateOpen: false, sprung: [] })
    server.giveGame('Arthur', { ...arthur, encampments: { ...arthur.encampments, [id]: { resetAt, gateOpen: true, sprung: [2] } } })
    await visit('Arthur')
    await visit('Morgane')
    expect(server.savedGame('Morgane').encampments[id]).toEqual({ resetAt, gateOpen: true, sprung: [2] })
    server.wait(resetAt - server.now())
    await visit('Morgane')
    expect(server.savedGame('Morgane').encampments[id]).toMatchObject({ gateOpen: false, sprung: [] })
  })

  it('une partie d’avant y passe : ses monstres s’effacent, ses batailles contre eux aussi, et rien d’autre', async () => {
    const server = testServer()
    const token = await server.register()
    const old = newGame('humans', T0, T0, HOME)
    const target = old.bands.sort((a, b) => distance(bandPosition(a, T0), HOME) - distance(bandPosition(b, T0), HOME))[0]
    const { troops } = cityAt(HOME, { warrior: 60 })
    server.giveGame('Arthur', { ...old, troops, commonMonstersAt: T0 + HOUR })
    const sent = await server.call('POST', '/api/game/actions', {
      token,
      body: { type: 'march', target: { type: 'band', band: target.id }, troops: { warrior: 60 } },
    })
    // (Le serveur la fait passer aux monstres communs à la première demande : la bande n'est déjà plus là.)
    expect(sent.data).toMatchObject({ ok: false, reason: 'Cette bande n’est plus là' })
    const game = server.savedGame('Arthur')
    expect(game).toMatchObject({ commonMonsters: true, bands: [], camps: [], nextBandAt: null, nextCampAt: null })
    expect(armySize(game.troops)).toBe(60)
  })
})
