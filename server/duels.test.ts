import { describe, expect, it, vi } from 'vitest'
import { BATTLE_ROUND_SECONDS, IDLE_RETURN_SECONDS, WAR_CASTLE_LEVEL, type Army, type Point } from '../src/game/config.ts'
import {
  advance,
  armyOf,
  armyPosition,
  armySize,
  distance,
  dragonXpForLevel,
  emptyArmy,
  type GameState,
  type Target,
} from '../src/game/rules.ts'
import { armyTraces } from '../src/game/sightings.ts'
import { ABC, HOME, HOUR, NEXT_DOOR, cityAt, spotNear, testServer, type TestServer } from './testServer.ts'

// Les batailles entre les armées de deux joueurs, en pleine carte. Arthur est à HOME, Morgane à NEXT_DOOR, et son armée
// attend à FIELD, entre les deux.
vi.mock('../src/game/config.ts', async (original) => (await import('../src/game/testCommand.ts')).withoutCommandLimit(await original()))

const FIELD = spotNear(HOME, 200, 600)
const ELSEWHERE = spotNear(FIELD, 300, 700)
const ROUND = BATTLE_ROUND_SECONDS * 1000

const city = (place: Point, troops: Partial<Army>, castle = WAR_CASTLE_LEVEL): GameState => cityAt(place, troops, { castle, hospital: 3 })

/** Une partie dont une armée attend déjà à cet endroit. */
function withArmyAt(game: GameState, troops: Partial<Army>, place: Point, load = {}): GameState {
  const army = {
    id: game.nextId,
    troops: armyOf(troops),
    position: { ...place },
    order: null,
    plan: [],
    status: 'idle' as const,
    load,
    fought: [],
    escaped: [],
    hero: null,
    dragon: false,
    keys: [],
    mana: { points: {}, at: game.updatedAt },
    war: null,
    post: null,
    wounded: emptyArmy(),
    supplies: { bandages: 0, rations: 0 },
    rest: null,
    rally: null,
    duel: null,
    outrun: null,
  }
  return { ...game, armies: [...game.armies, army], nextId: game.nextId + 1 }
}

/** Le serveur vit `seconds` secondes, battement après battement (ou jusqu'à ce que `stop`). */
function live(server: TestServer, seconds: number, stop?: () => boolean) {
  for (let i = 0; i < seconds && !stop?.(); i++) {
    server.wait(1000)
    server.heart.beat()
  }
}

async function start(arthur: Partial<Army>, morgane: Partial<Army>, { castle = WAR_CASTLE_LEVEL, load = {} } = {}) {
  const server = testServer()
  const tokens = await server.players({
    Arthur: city(HOME, arthur),
    Morgane: withArmyAt(city(NEXT_DOOR, { warrior: 1 }, castle), morgane, FIELD, load),
  })
  const prey = { account: server.accountId('Morgane'), army: server.savedGame('Morgane').armies[0].id }
  const attack = (body: object = { troops: armyOf(arthur) }, token = tokens.Arthur) =>
    server.call('POST', '/api/war', { token, body: { prey, ...body } })
  const game = async (name: string) => {
    const { data } = await server.call('GET', '/api/game', { token: tokens[name] })
    return advance(data.game as GameState, data.now)
  }
  const order = (name: string, army: number, target: Target) =>
    server.call('POST', '/api/game/actions', { token: tokens[name], body: { type: 'order', army, target } })
  const fighting = (name = 'Arthur') => Boolean(server.savedGame(name).armies[0]?.duel)
  return { server, tokens, prey, attack, game, order, fighting }
}

describe('les batailles entre armées, en pleine carte', () => {
  it('une armée en attaque une autre ; la bataille dure, à la même heure chez les deux, et le vainqueur prend le chargement', async () => {
    const { server, attack, game, fighting } = await start({ rider: 3000 }, { archer: 300 }, { load: { gold: 500 } })
    server.heart.beat()
    const sent = await attack()
    expect(sent.data.error).toBeUndefined()
    expect(sent.data.game.armies[0].war).toMatchObject({ target: { name: 'Morgane' }, place: FIELD, result: null })
    // Morgane voit venir l'armée, et laquelle des siennes elle vise.
    expect(server.savedGame('Morgane').incoming).toMatchObject([
      { attacker: { name: 'Arthur' }, army: server.savedGame('Morgane').armies[0].id },
    ])

    live(server, 600, fighting)
    const [mine, theirs] = [server.savedGame('Arthur').armies[0].duel!, server.savedGame('Morgane').armies[0].duel!]
    expect(mine).toMatchObject({ attacking: true, foe: { name: 'Morgane' }, startAt: theirs.startAt, endAt: theirs.endAt })
    expect(theirs).toMatchObject({ attacking: false, foe: { name: 'Arthur' }, foePlace: mine.place })
    expect(server.savedGame('Morgane').incoming).toEqual([])
    expect(mine.ours).toEqual(theirs.theirs)
    // Ce que dit le journal, manche par manche, mène bien aux survivants.
    expect(armyOf(mine.ours.at(-1)!)).toEqual(mine.result.survivors)
    expect(armyOf(theirs.ours.at(-1)!)).toEqual(theirs.result.survivors)
    expect(mine.endAt - mine.startAt).toBe(mine.result.rounds.length * ROUND)

    // Pendant la bataille, les deux armées se battent sur place ; après, chacune a son rapport.
    live(server, 2)
    expect((await game('Arthur')).armies[0]).toMatchObject({ status: 'fighting', war: null })
    live(server, 500, () => server.now() > mine.endAt + 1000)
    const arthur = await game('Arthur')
    const morgane = await game('Morgane')
    expect(arthur.reports[0]).toMatchObject({
      outcome: 'victory',
      field: 'attack',
      startedAt: mine.startAt,
      at: mine.endAt,
      loot: { gold: 500 },
    })
    expect(arthur.armies[0]).toMatchObject({ duel: null, status: 'idle', load: { gold: 500 } })
    expect(morgane.reports[0]).toMatchObject({ field: 'defense', at: mine.endAt, foe: { type: 'player', name: 'Arthur' } })
    expect(['defeat', 'retreat']).toContain(morgane.reports[0].outcome)
    expect(morgane.armies.every((army) => army.order?.type === 'city' && Object.keys(army.load).length === 0)).toBe(true)
    // Les pertes de l'un sont celles que voit l'autre.
    expect(arthur.reports[0].war!.lost).toEqual(morgane.reports[0].lost)
    expect(morgane.reports[0].war!.lost).toEqual(arthur.reports[0].lost)
    expect(server.store.wars.hunts()).toEqual([])
  })

  it('attaquée dans son campement de repos, une armée le lève et se bat', async () => {
    const { server, tokens, attack, fighting } = await start({ rider: 3000 }, { archer: 300 })
    const game = server.savedGame('Morgane')
    const hurt = { ...game.armies[0], wounded: armyOf({ archer: 200 }), supplies: { bandages: 200, rations: 500 } }
    server.giveGame('Morgane', { ...game, armies: [hurt] })
    const rest = { type: 'rest', army: hurt.id }
    expect((await server.call('POST', '/api/game/actions', { token: tokens.Morgane, body: rest })).data.ok).toBe(true)
    server.heart.beat()
    expect((await attack()).data.error).toBeUndefined()
    live(server, 600, fighting)
    live(server, 2)
    const [army] = advance(server.savedGame('Morgane'), server.now()).armies
    expect(army).toMatchObject({ status: 'fighting', rest: null })
  })

  it('l’armée poursuit sa proie quand elle change de route, et la rattrape', async () => {
    const { server, attack, order, fighting } = await start({ rider: 500 }, { warrior: 300 })
    server.heart.beat()
    await attack()
    live(server, 3)
    const moved = await order('Morgane', server.savedGame('Morgane').armies[0].id, { type: 'point', ...ELSEWHERE })
    expect(moved.data.ok).toBe(true)
    live(server, 3)
    // Le chemin a changé, chez l'un comme chez l'autre.
    const war = server.savedGame('Arthur').armies[0].war!
    expect(distance(war.place, FIELD)).toBeGreaterThan(20)
    expect(server.savedGame('Morgane').incoming[0]).toMatchObject({ route: war.route, arriveAt: war.arriveAt })
    live(server, 600, fighting)
    const duel = server.savedGame('Arthur').armies[0].duel!
    const prey = advance(server.savedGame('Morgane'), duel.startAt).armies[0]
    expect(distance(duel.place, armyPosition(prey, duel.startAt))).toBeLessThan(120)
  })

  it('une armée qui rentre à sa cité échappe à la poursuite', async () => {
    const { server, attack, order, game } = await start({ warrior: 500 }, { warrior: 300 })
    server.heart.beat()
    await attack()
    live(server, 2)
    await order('Morgane', server.savedGame('Morgane').armies[0].id, { type: 'city' })
    live(server, 900, () => server.store.wars.hunts().length === 0)
    const arthur = await game('Arthur')
    // Rattrapée en route, ou rentrée à temps : dans les deux cas, plus de poursuite ; ici, elle a de l'avance.
    expect(arthur.reports[0]).toMatchObject({ field: 'attack', war: { missed: true } })
    expect(arthur.armies[0]).toMatchObject({ war: null, duel: null, status: 'idle' })
    expect(armySize(arthur.armies[0].troops)).toBe(500)
    expect((await game('Morgane')).incoming).toEqual([])
  })

  it('battre en retraite coupe la bataille à la même manche pour les deux, et laisse le chargement', async () => {
    const { server, attack, order, game, fighting } = await start({ warrior: 1000 }, { warrior: 900 }, { load: { wood: 200 } })
    server.heart.beat()
    await attack()
    live(server, 600, fighting)
    live(server, 4)
    const id = server.savedGame('Morgane').armies[0].id
    const left = await order('Morgane', id, { type: 'point', ...ELSEWHERE })
    expect(left.data.ok).toBe(true)
    const [mine, theirs] = [server.savedGame('Arthur').armies[0].duel!, server.savedGame('Morgane').armies[0].duel!]
    expect(mine.result.outcome).toBe('victory')
    expect(theirs.result.outcome).toBe('retreat')
    expect([mine.endAt, mine.result.rounds.length]).toEqual([theirs.endAt, theirs.result.rounds.length])
    expect(mine.result.rounds.length).toBeLessThanOrEqual(3)
    // Trop tard pour changer d'avis.
    expect((await order('Morgane', id, { type: 'city' })).data.ok).toBe(false)
    live(server, 10, () => server.now() > mine.endAt)
    const arthur = await game('Arthur')
    const morgane = await game('Morgane')
    expect(morgane.armies[0]).toMatchObject({ duel: null, load: {}, order: { type: 'point', ...ELSEWHERE }, status: 'marching' })
    expect(morgane.reports[0]).toMatchObject({ outcome: 'retreat', withdrawn: true })
    expect(morgane.reports[0].routed).toBeUndefined()
    expect(arthur.reports[0]).toMatchObject({ outcome: 'victory', loot: { wood: 200 } })
    expect(arthur.reports[0].war!.lost).toEqual(morgane.reports[0].lost)
    expect(morgane.armies[0].troops).toEqual(theirs.result.survivors)
  })

  it('l’armée d’un joueur absent se bat, et son « Bon retour » donne le même résultat que la copie du serveur', async () => {
    const { server, attack, game, fighting } = await start({ rider: 800 }, { warrior: 400 })
    server.heart.beat()
    await attack()
    live(server, 600, fighting)
    const { endAt } = server.savedGame('Morgane').armies[0].duel!
    live(server, 500, () => server.now() > endAt + 5000)
    // La copie vivante et la partie enregistrée, rejouée d'un coup, disent la même chose.
    const copy = server.heart.peek(server.accountId('Morgane'), server.now())!
    const replayed = advance(server.savedGame('Morgane'), copy.updatedAt)
    expect(replayed.armies).toEqual(copy.armies)
    expect(replayed.reports).toEqual(copy.reports)
    expect((await game('Morgane')).reports[0]).toEqual(replayed.reports[0])
  })

  it('sans battement ni visite, tout se joue quand même à son heure', async () => {
    const { server, attack, game } = await start({ rider: 800 }, { warrior: 400 })
    await attack()
    server.wait(HOUR)
    const morgane = await game('Morgane')
    const arthur = await game('Arthur')
    expect(morgane.reports[0].at).toBe(arthur.reports[0].at)
    expect(arthur.reports[0].war!.lost).toEqual(morgane.reports[0].lost)
  })

  it('refuse les débutants, sa guilde, une armée rentrée, ou en marche de guerre', async () => {
    const low = await start({ warrior: 50 }, { warrior: 50 }, { castle: WAR_CASTLE_LEVEL - 1 })
    expect((await low.attack()).data.error).toMatch(/encore à l’abri/)
    const { server, tokens, prey, attack } = await start({ warrior: 50 }, { warrior: 50 })
    expect((await attack({ troops: { warrior: 10 }, prey: { ...prey, army: 99 } })).status).toBe(404)
    expect((await attack({ troops: { warrior: 10 }, prey: { account: server.accountId('Arthur'), army: 1 } })).status).toBe(404)
    expect((await attack({ troops: { warrior: 10 }, prey: { ...prey, more: 1 } })).status).toBe(400)
    await server.foundGuild(tokens, ABC)
    expect((await attack()).data.error).toMatch(/de ta guilde/)

    const other = await start({ warrior: 50 }, { warrior: 50 })
    const arthur = other.server.accountId('Arthur')
    const id = other.server.savedGame('Morgane').armies[0].id
    await other.server.call('POST', '/api/war', { token: other.tokens.Morgane, body: { target: arthur, army: id } })
    expect((await other.attack()).data.error).toMatch(/marche sur une cité/)
  })

  it('une armée rappelée renonce, et sa proie n’est plus prévenue', async () => {
    const { server, attack, order } = await start({ warrior: 50 }, { warrior: 50 })
    await attack()
    server.wait(3000)
    await order('Arthur', server.savedGame('Arthur').armies[0].id, { type: 'city' })
    expect(server.store.wars.hunts()).toEqual([])
    expect(server.savedGame('Morgane').incoming).toEqual([])
  })

  it('pendant la bataille, les autres joueurs voient l’armée se battre', async () => {
    const { server, attack, fighting } = await start({ warrior: 500 }, { warrior: 500 })
    server.heart.beat()
    await attack()
    live(server, 600, fighting)
    live(server, 2)
    const copy = server.heart.peek(server.accountId('Arthur'), server.now())!
    expect(armyTraces(copy)).toMatchObject([{ halt: 'fighting' }])
  })
})

describe('les armées d’un joueur absent', () => {
  it('une armée qui attend rentre seule après un temps d’absence ; pas tant que son joueur revient', async () => {
    const { server, game } = await start({ warrior: 1 }, { warrior: 50 })
    await game('Morgane')
    server.wait((IDLE_RETURN_SECONDS - 60) * 1000)
    expect((await game('Morgane')).armies[0]).toMatchObject({ status: 'idle', order: null })
    server.wait((IDLE_RETURN_SECONDS - 60) * 1000)
    expect((await game('Morgane')).armies[0]).toMatchObject({ status: 'idle' })
    server.wait((IDLE_RETURN_SECONDS + 5) * 1000)
    expect((await game('Morgane')).armies[0]).toMatchObject({ status: 'marching', order: { type: 'city' } })
  })

  it('un dragon seul rattrape une armée, tout droit ; tous deux vivent la même bataille', async () => {
    const { server, attack, game, fighting } = await start({}, { warrior: 30 }, { load: { gold: 500 } })
    const lair = city(HOME, {})
    server.giveGame('Arthur', {
      ...lair,
      levels: { ...lair.levels, dragonRoost: 10 },
      dragon: { stage: 'grown', hatchAt: null, xp: dragonXpForLevel(8), restUntil: null, nature: 'storm' },
    })
    server.heart.beat()
    const sent = await attack({ troops: {}, dragon: true })
    expect(sent.data.error).toBeUndefined()
    expect(sent.data.game.armies[0].war.route).toEqual([HOME, FIELD])
    live(server, 600, fighting)
    const { endAt } = server.savedGame('Arthur').armies[0].duel!
    live(server, 500, () => server.now() > endAt + 1000)
    const arthur = await game('Arthur')
    expect(arthur.reports[0]).toMatchObject({ outcome: 'victory', sent: emptyArmy(), loot: { gold: 500 }, dragon: { wounded: false } })
    expect(arthur.armies[0]).toMatchObject({ dragon: true, duel: null, load: { gold: 500 } })
    expect((await game('Morgane')).reports[0]).toMatchObject({ field: 'defense', war: { troops: emptyArmy(), dragon: true } })
  })
})
