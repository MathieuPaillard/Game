// Les boss en ligne : les mêmes pour tous, usés peu à peu par plusieurs joueurs, et vaincus pour tous.

import { expect, it, vi } from 'vitest'
import { BOSSES, BOSS_HEAL_HOURS, BOSS_PARTS, BOSS_SIGHT } from '../src/game/config.ts'
import { bossBlocksNear } from '../src/game/geography.ts'
import { advance, bossSpot, commonBand, distance, monsterId, recruitHero, type GameState } from '../src/game/rules.ts'
import { ABC, HOME, HOUR, NEXT_DOOR, T0, cityAt, testServer } from './testServer.ts'

vi.mock('../src/game/config.ts', async (original) => (await import('../src/game/testCommand.ts')).withoutCommandLimit(await original()))

const SECOND = 1000
/** Le sanglier titanesque le plus proche des cités. */
const BOAR = bossBlocksNear(HOME, BOSS_SIGHT)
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
  for (const name of ['Arthur', 'Merlin']) await visit(name)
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

it('on voit les boss de loin, sur les terres explorées', async () => {
  const { boar } = await hunters()
  expect(boar('Arthur')).toMatchObject({ kind: 'titanBoar', monsters: { titanBoar: BOSS_PARTS } })
  expect(boar('Merlin')).toEqual(boar('Arthur'))
})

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
  expect(now('Merlin').bands).toMatchObject([{ id: BOAR + 1, still: true }])
})
