// Les boss en ligne : les mêmes pour tous, usés peu à peu par plusieurs joueurs, et vaincus pour tous.

import { expect, it, vi } from 'vitest'
import { BOSSES, BOSS_HEAL_HOURS, BOSS_PARTS } from '../src/game/config.ts'
import { bossBlocksNear } from '../src/game/geography.ts'
import { advance, bandPosition, bossSpot, commonBand, distance, monsterId, recruitHero, type GameState } from '../src/game/rules.ts'
import { ABC, FAR, HOME, HOUR, NEXT_DOOR, T0, cityAt, testServer } from './testServer.ts'

vi.mock('../src/game/config.ts', async (original) => (await import('../src/game/testCommand.ts')).withoutCommandLimit(await original()))

const SECOND = 1000
/** Le sanglier titanesque le plus proche des cités. */
const BOAR = bossBlocksNear(HOME, 5000)
  .map((block) => monsterId(bossSpot(block), 0))
  .filter((id) => commonBand(id, T0)?.kind === 'titanBoar' && distance(commonBand(id, T0)!.home, HOME) > 300)
  .sort((a, b) => distance(commonBand(a, T0)!.home, HOME) - distance(commonBand(b, T0)!.home, HOME))[0]
const target = { type: 'band', band: BOAR }

async function hunters() {
  const server = testServer()
  server.store.monsters.save({ spot: Math.floor(BOAR / 1e9), times: 0, dead: false, band: null, renewsAt: null })
  const game = (place: typeof HOME): GameState => {
    const city = cityAt(place, { warrior: 6000, archer: 6000 }, { castle: 10, barracks: 10 })
    return recruitHero({ ...city, nextRaidAt: null, assaultAt: T0 + 1e12 }, 'ysolde', T0)
  }
  const tokens = await server.players({ Arthur: game(HOME), Merlin: game(NEXT_DOOR) })
  await server.foundGuild(tokens, ABC)
  const visit = (name: string) => server.call('GET', '/api/game', { token: tokens[name] })
  for (const name of ['Arthur', 'Merlin']) {
    // Chacun l'a découvert : sans cela, le boss ne serait pas sur leur carte.
    const place = bandPosition(commonBand(BOAR, T0)!, T0)
    server.giveGame(name, { ...server.savedGame(name), bossNotes: [{ id: BOAR, kind: 'titanBoar', place, seenAt: T0, life: 100 }] })
    await visit(name)
  }
  const act = async (name: string, body: object) => (await server.call('POST', '/api/game/actions', { token: tokens[name], body })).data
  const now = (name: string) => advance(server.savedGame(name), server.now())
  const until = (done: () => boolean, limit = 3000) => {
    for (let i = 0; i < limit && !done(); i++) {
      server.wait(SECOND)
      server.heart.beat()
    }
    expect(done()).toBe(true)
  }
  const boar = (name: string) => now(name).bands.find((band) => band.id === BOAR)
  return { server, tokens, visit, act, now, until, boar }
}

it('blessé par l’un, il l’est pour l’autre ; laissé tranquille, il guérit', async () => {
  const { server, visit, act, now, until, boar } = await hunters()
  const sent = await act('Arthur', { type: 'march', target, troops: { warrior: 700, archer: 300 }, hero: 'ysolde' })
  expect(sent).toMatchObject({ ok: true })
  until(() => (now('Arthur').battles[0]?.round ?? 0) >= 6)
  await act('Arthur', { type: 'order', army: sent.game.armies[0].id, target: { type: 'city' } })
  server.heart.beat()
  await visit('Merlin')
  const left = boar('Merlin')!.monsters.titanBoar!
  expect(left).toBeLessThan(BOSS_PARTS)
  expect(left).toBeGreaterThan(0)
  until(() => now('Arthur').armies.length === 0)
  server.wait(2 * HOUR)
  await visit('Merlin')
  expect(boar('Merlin')!.monsters.titanBoar).toBe(left)
  server.wait(BOSS_HEAL_HOURS * HOUR)
  await visit('Merlin')
  expect(boar('Merlin')!.monsters.titanBoar).toBe(BOSS_PARTS)
})

it('en ralliement, il tombe pour tous : chaque héros a son trophée, le butin se partage, et il revient plus tard ailleurs', async () => {
  const { server, tokens, visit, now, until, boar } = await hunters()
  const body = { troops: { warrior: 1500, archer: 1500 }, hero: 'ysolde' }
  const launched = await server.call('POST', '/api/rally', { token: tokens.Arthur, body: { target, delay: 15, ...body } })
  expect(launched).toMatchObject({ status: 201 })
  const { rallies } = (await server.call('GET', '/api/guild', { token: tokens.Merlin })).data
  expect(await server.call('POST', `/api/rally/${rallies[0].id}`, { token: tokens.Merlin, body })).toMatchObject({ status: 200 })
  until(() => now('Arthur').reports.length > 0 && now('Merlin').reports.length > 0)
  const food = ['Arthur', 'Merlin'].map((name) => {
    const [report] = now(name).reports
    expect(report).toMatchObject({ outcome: 'victory', hero: { trophy: 'titanBoar' } })
    expect(report.items).toHaveLength(1)
    return report.loot.food!
  })
  expect(food[0] + food[1]).toBeGreaterThan(3600)
  expect(food[0] + food[1]).toBeLessThan(4400)
  await visit('Merlin')
  expect(boar('Merlin')).toBeUndefined()
  server.wait(BOSSES[0].returnHours * HOUR)
  await visit('Merlin')
  // (Le nouveau n'est pas annoncé ; on ne le voit que s'il rôde tout près.)
  expect(boar('Merlin')).toBeUndefined()
  expect(now('Merlin').bossNotes.find((note) => note.id === BOAR)).toMatchObject({ gone: true })
  expect(commonBand(BOAR + 1, server.now())!.home).not.toEqual(commonBand(BOAR, T0)!.home)
})

it('rien ne dit où sont les boss : un éclaireur les découvre, étudie leur vie, et le carnet garde où il les a vus', async () => {
  const server = testServer()
  server.store.monsters.save({ spot: Math.floor(BOAR / 1e9), times: 0, dead: false, band: null, renewsAt: null })
  const city = cityAt(HOME, {}, { castle: 10, scoutRelay: 1 })
  const tokens = await server.players({ Arthur: { ...city, nextRaidAt: null, assaultAt: T0 + 1e12 } })
  const visit = () => server.call('GET', '/api/game', { token: tokens.Arthur })
  await visit()
  const arthur = () => advance(server.savedGame('Arthur'), server.now())
  const near = distance(bandPosition(commonBand(BOAR, T0)!, T0), HOME) <= 1000
  expect(arthur().bands).toHaveLength(near ? 1 : 0)
  expect(arthur().bossLore).toEqual([])

  const { x, y } = bandPosition(commonBand(BOAR, T0)!, T0 + 60 * SECOND)
  const body = { type: 'scout', x: Math.round(x), y: Math.round(y) }
  const sent = await server.call('POST', '/api/game/actions', { token: tokens.Arthur, body })
  expect(sent.data).toMatchObject({ ok: true })
  server.wait(sent.data.game.scouts[0].arriveAt - server.now() + SECOND)
  await visit()
  const [report] = arthur().scoutReports
  expect(report).toMatchObject({ kind: 'scout', bosses: [{ kind: 'titanBoar', life: 100 }] })
  expect(arthur().bossLore).toEqual(['titanBoar'])
  const [note] = arthur().bossNotes
  expect(note).toMatchObject({ id: BOAR, life: 100 })
  expect(distance(note.place, bandPosition(commonBand(BOAR, T0)!, server.now()))).toBeLessThan(10)

  // Vaincu par un autre : le carnet le dit, et rien n'annonce le suivant.
  server.store.monsters.save({ spot: Math.floor(BOAR / 1e9), times: 0, dead: true, band: null, renewsAt: server.now() + HOUR })
  await visit()
  expect(arthur().bossNotes).toMatchObject([{ id: BOAR, gone: true }])
  expect(arthur().bands).toEqual([])
})

it('en guilde, la découverte de l’un entre au carnet de l’autre, avec son nom, et la discussion l’annonce', async () => {
  const server = testServer()
  server.store.monsters.save({ spot: Math.floor(BOAR / 1e9), times: 0, dead: false, band: null, renewsAt: null })
  const game = (place: typeof HOME) => ({ ...cityAt(place, {}, { castle: 10, scoutRelay: 1 }), nextRaidAt: null, assaultAt: T0 + 1e12 })
  const tokens = await server.players({ Arthur: game(HOME), Merlin: game(NEXT_DOOR), Morgane: game(FAR) })
  const { Morgane: _outsider, ...members } = tokens
  const guild = await server.foundGuild(members, ABC)
  const visit = (name: string) => server.call('GET', '/api/game', { token: tokens[name] })
  const notes = (name: string) => advance(server.savedGame(name), server.now()).bossNotes
  for (const name of Object.keys(tokens)) {
    await visit(name)
    server.giveGame(name, { ...server.savedGame(name), bossNotes: [], bossLore: [] })
  }

  const { x, y } = bandPosition(commonBand(BOAR, T0)!, T0 + 60 * SECOND)
  const body = { type: 'scout', x: Math.round(x), y: Math.round(y) }
  const sent = await server.call('POST', '/api/game/actions', { token: tokens.Arthur, body })
  server.wait(sent.data.game.scouts[0].arriveAt - server.now() + SECOND)
  await visit('Arthur')
  await visit('Merlin')
  await visit('Morgane')
  expect(notes('Arthur')).toMatchObject([{ id: BOAR, life: 100 }])
  expect(notes('Arthur')[0].by).toBeUndefined()
  expect(notes('Merlin')).toMatchObject([{ id: BOAR, life: 100, by: 'Arthur' }])
  expect(server.savedGame('Merlin').bossLore).toEqual(['titanBoar'])
  expect(server.savedGame('Merlin').bands).toMatchObject([{ id: BOAR }])
  expect(server.savedGame('Morgane').bossLore).toEqual([])
  expect(server.chat(guild).filter((text: string) => text.startsWith('💀'))).toHaveLength(1)

  // Vaincu : la guilde l'oublie, les carnets le disent.
  server.store.monsters.save({ spot: Math.floor(BOAR / 1e9), times: 0, dead: true, band: null, renewsAt: server.now() + HOUR })
  await visit('Merlin')
  expect(notes('Merlin')).toMatchObject([{ id: BOAR, gone: true }])
})
