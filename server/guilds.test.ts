import { describe, expect, it } from 'vitest'
import { GUILD_COST, GUILD_MESSAGES_KEPT, GUILD_TECHS, HELPS_PER_REQUEST } from '../src/game/config.ts'
import { guildTechCost, guildTechDuration, helpCut } from '../src/game/guilds.ts'
import { advance, buildingOutput, getBuilding, getRace, startUpgrade, type GameState } from '../src/game/rules.ts'
import { restoreState } from '../src/game/save.ts'
import { nameKey } from './auth.ts'
import { richGame, T0, testServer } from './testServer.ts'

const HOUR = 60 * 60 * 1000
const ABC = { name: 'Les Compagnons', tag: 'ABC', emblem: '🦁', description: 'Pour la gloire.', open: true }

type Server = ReturnType<typeof testServer>

/** Des joueurs inscrits, chacun avec une cité aux ressources illimitées (Château niveau 10). */
async function players(server: Server, ...names: string[]): Promise<Record<string, string>> {
  const tokens: Record<string, string> = {}
  for (const name of names) {
    tokens[name] = await server.register(name)
    server.giveGame(name, richGame({ castle: 10, farm: 9 }))
  }
  return tokens
}

/** Une guilde ouverte fondée par le premier joueur, que les autres rejoignent. Renvoie son numéro. */
async function guildOf(server: Server, tokens: Record<string, string>, guild: object = ABC): Promise<number> {
  const [founder, ...others] = Object.keys(tokens)
  expect((await server.call('POST', '/api/guilds', { token: tokens[founder], body: guild })).status).toBe(201)
  const id = (await server.call('GET', '/api/guild', { token: tokens[founder] })).data.guild.id as number
  for (const name of others) {
    const joined = await server.call('POST', `/api/guilds/${id}/join`, { token: tokens[name], body: {} })
    expect(joined.data.joined).toBe(true)
  }
  return id
}

/** La partie d'un joueur, telle que le serveur l'a enregistrée. */
function savedGame(server: Server, name: string): GameState {
  const account = server.store.findAccount(nameKey(name))
  return restoreState(server.store.loadGame(account!.id))!
}

/** Le numéro de compte d'un joueur. */
function accountId(server: Server, name: string): number {
  return server.store.findAccount(nameKey(name))!.id
}

describe('fonder une guilde', () => {
  it('demande le Château niveau 3 et 500 d’or ; son nom et son sigle sont uniques', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Merlin')
    server.giveGame('Arthur', richGame({ castle: 2 }))
    expect(await server.call('POST', '/api/guilds', { token: tokens.Arthur, body: ABC })).toMatchObject({
      status: 409,
      data: { error: 'Il faut le Château niveau 3 pour fonder une guilde.' },
    })
    const poor = richGame({ castle: 3 })
    server.giveGame('Arthur', { ...poor, resources: { ...poor.resources, gold: 100 } })
    expect(await server.call('POST', '/api/guilds', { token: tokens.Arthur, body: ABC })).toMatchObject({
      status: 409,
      data: { error: 'Il manque 400 d’or.' },
    })

    server.giveGame('Arthur', richGame({ castle: 3 }))
    const founded = await server.call('POST', '/api/guilds', { token: tokens.Arthur, body: { ...ABC, tag: 'abc' } })
    expect(founded.status).toBe(201)
    expect(founded.data.game.resources.gold).toBeCloseTo(1e9 - (GUILD_COST.gold ?? 0), 3)
    expect(savedGame(server, 'Arthur').guildChanges).toEqual([{ at: T0, guild: { techs: {} } }])

    const page = (await server.call('GET', '/api/guild', { token: tokens.Arthur })).data
    expect(page.guild).toMatchObject({ name: 'Les Compagnons', tag: 'ABC', emblem: '🦁', open: true, members: 1 })
    expect(page.me.rank).toBe('suzerain')
    expect(page.members).toMatchObject([{ name: 'Arthur', rank: 'suzerain', contribution: 0 }])
    expect(page.messages.map((m: { text: string }) => m.text)).toEqual(['Arthur fonde la guilde Les Compagnons [ABC].'])

    // Un second fondateur ne reprend ni le nom (même écrit autrement) ni le sigle.
    expect(await server.call('POST', '/api/guilds', { token: tokens.Merlin, body: { ...ABC, name: 'les  COMPAGNONS', tag: 'XYZ' } })).toMatchObject({
      status: 409,
      data: { error: 'Ce nom de guilde est déjà pris.' },
    })
    expect(await server.call('POST', '/api/guilds', { token: tokens.Merlin, body: { ...ABC, name: 'Autre', tag: 'Abc' } })).toMatchObject({
      status: 409,
      data: { error: 'Ce sigle est déjà pris.' },
    })
    // Et l'on n'est que dans une guilde à la fois.
    expect((await server.call('POST', '/api/guilds', { token: tokens.Arthur, body: { ...ABC, name: 'Autre', tag: 'XYZ' } })).status).toBe(409)
  })

  it('vérifie le nom, le sigle, le blason et la description', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur')
    for (const body of [
      { ...ABC, name: 'A' },
      { ...ABC, name: '<script>' },
      { ...ABC, tag: 'AB' },
      { ...ABC, tag: 'ÉTÉ' },
      { ...ABC, emblem: 'x' },
      { ...ABC, description: 'a'.repeat(301) },
    ]) {
      expect((await server.call('POST', '/api/guilds', { token: tokens.Arthur, body })).status).toBe(400)
    }
  })
})

describe('rejoindre une guilde', () => {
  it('on entre librement dans une guilde ouverte, sur demande dans les autres', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Merlin', 'Viviane', 'Morgane')
    expect((await server.call('POST', '/api/guilds', { token: tokens.Arthur, body: { ...ABC, open: false } })).status).toBe(201)
    const found = (await server.call('GET', '/api/guilds?q=compa', { token: tokens.Merlin })).data.guilds
    expect(found).toMatchObject([{ name: 'Les Compagnons', tag: 'ABC', open: false, members: 1, requested: false }])
    const id = found[0].id

    // Une demande, qui attend la réponse d'un Chevalier ou plus.
    expect((await server.call('POST', `/api/guilds/${id}/join`, { token: tokens.Merlin, body: {} })).data).toMatchObject({ joined: false })
    expect((await server.call('POST', `/api/guilds/${id}/join`, { token: tokens.Merlin, body: {} })).status).toBe(409)
    expect((await server.call('GET', '/api/guild', { token: tokens.Merlin })).data).toMatchObject({
      guild: null,
      requests: [{ guild: { name: 'Les Compagnons' } }],
    })
    const requests = (await server.call('GET', '/api/guild', { token: tokens.Arthur })).data.requests
    expect(requests).toMatchObject([{ name: 'Merlin' }])
    server.wait(1000)
    expect((await server.call('POST', `/api/guild/requests/${requests[0].id}`, { token: tokens.Arthur, body: { accept: true } })).status).toBe(200)
    const merlin = (await server.call('GET', '/api/guild', { token: tokens.Merlin })).data
    expect(merlin.me.rank).toBe('recruit')
    expect(merlin.messages.at(-1).text).toBe('Arthur accueille Merlin dans la guilde.')
    expect(savedGame(server, 'Merlin').guildChanges).toEqual([{ at: T0 + 1000, guild: { techs: {} } }])

    // Une demande refusée disparaît.
    await server.call('POST', `/api/guilds/${id}/join`, { token: tokens.Morgane, body: {} })
    const morgane = accountId(server, 'Morgane')
    expect((await server.call('POST', `/api/guild/requests/${morgane}`, { token: tokens.Arthur, body: { accept: false } })).status).toBe(200)
    expect((await server.call('GET', '/api/guild', { token: tokens.Morgane })).data.requests).toEqual([])

    // Une Recrue ne répond pas aux demandes.
    await server.call('POST', `/api/guilds/${id}/join`, { token: tokens.Viviane, body: {} })
    const viviane = accountId(server, 'Viviane')
    expect((await server.call('POST', `/api/guild/requests/${viviane}`, { token: tokens.Merlin, body: { accept: true } })).status).toBe(403)

    // Ouverte, la guilde accueille sans attendre.
    expect((await server.call('POST', '/api/guild/settings', { token: tokens.Arthur, body: { open: true } })).status).toBe(200)
    expect((await server.call('POST', `/api/guilds/${id}/join`, { token: tokens.Viviane, body: {} })).data).toMatchObject({ joined: true })
    expect((await server.call('GET', '/api/guild', { token: tokens.Viviane })).data.guild.members).toBe(3)
  })
})

describe('les rangs', () => {
  it('chacun ses pouvoirs : Recrues, Chevaliers, Sénéchaux (deux au plus) et Suzerain', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Merlin', 'Viviane', 'Lancelot', 'Gauvain')
    await guildOf(server, tokens)
    const id = (name: string) => accountId(server, name)
    const promote = (by: string, name: string, rank: string) =>
      server.call('POST', `/api/guild/members/${id(name)}`, { token: tokens[by], body: { rank } })

    expect((await promote('Merlin', 'Viviane', 'squire')).status).toBe(403)
    expect((await promote('Arthur', 'Merlin', 'seneschal')).status).toBe(200)
    expect((await promote('Arthur', 'Viviane', 'seneschal')).status).toBe(200)
    expect(await promote('Arthur', 'Lancelot', 'seneschal')).toMatchObject({ status: 403, data: { error: 'La guilde a déjà 2 Sénéchaux.' } })
    // Un Sénéchal change les rangs en dessous du sien, mais ne nomme pas de Sénéchal.
    expect((await promote('Merlin', 'Lancelot', 'knight')).status).toBe(200)
    expect(await promote('Merlin', 'Gauvain', 'seneschal')).toMatchObject({ status: 403, data: { error: 'Seul le Suzerain nomme les Sénéchaux.' } })
    expect((await promote('Merlin', 'Viviane', 'recruit')).status).toBe(403)
    expect((await promote('Merlin', 'Arthur', 'recruit')).status).toBe(403)

    // Exclure : un Sénéchal ou le Suzerain, un membre de rang inférieur.
    expect((await server.call('DELETE', `/api/guild/members/${id('Gauvain')}`, { token: tokens.Lancelot })).status).toBe(403)
    expect((await server.call('DELETE', `/api/guild/members/${id('Gauvain')}`, { token: tokens.Merlin })).status).toBe(200)
    expect((await server.call('GET', '/api/guild', { token: tokens.Gauvain })).data.guild).toBeNull()
    expect(savedGame(server, 'Gauvain').guildChanges.at(-1)).toEqual({ at: T0, guild: null })

    // La description : un Sénéchal ; le nom : le Suzerain seul.
    expect((await server.call('POST', '/api/guild/settings', { token: tokens.Merlin, body: { description: 'Unis.' } })).status).toBe(200)
    expect((await server.call('POST', '/api/guild/settings', { token: tokens.Merlin, body: { name: 'Les Traîtres' } })).status).toBe(403)

    // Le Suzerain transmet son titre : faute de place parmi les Sénéchaux, il devient Chevalier.
    expect((await promote('Arthur', 'Lancelot', 'suzerain')).status).toBe(200)
    const page = (await server.call('GET', '/api/guild', { token: tokens.Arthur })).data
    const ranks = Object.fromEntries(page.members.map((m: { name: string; rank: string }) => [m.name, m.rank]))
    expect(ranks).toEqual({ Arthur: 'knight', Merlin: 'seneschal', Viviane: 'seneschal', Lancelot: 'suzerain' })
    expect(page.guild.description).toBe('Unis.')

    // Le Suzerain ne part pas sans avoir transmis son titre ; les autres, si.
    expect(await server.call('POST', '/api/guild/leave', { token: tokens.Lancelot, body: {} })).toMatchObject({
      status: 409,
      data: { error: 'Transmets d’abord ton titre de Suzerain à un autre membre.' },
    })
    expect((await server.call('POST', '/api/guild/leave', { token: tokens.Arthur, body: {} })).status).toBe(200)
    expect((await server.call('GET', '/api/guild', { token: tokens.Arthur })).data.guild).toBeNull()
  })

  it('dissoudre la guilde la retire de la cité de chacun', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Merlin')
    await guildOf(server, tokens)
    server.wait(HOUR)
    expect((await server.call('DELETE', '/api/guild', { token: tokens.Merlin })).status).toBe(403)
    expect((await server.call('DELETE', '/api/guild', { token: tokens.Arthur })).status).toBe(200)
    for (const name of ['Arthur', 'Merlin']) {
      expect((await server.call('GET', '/api/guild', { token: tokens[name] })).data.guild).toBeNull()
      expect(savedGame(server, name).guildChanges.at(-1)).toEqual({ at: T0 + HOUR, guild: null })
    }
    expect((await server.call('GET', '/api/guilds', { token: tokens.Arthur })).data.guilds).toEqual([])
  })
})

describe('la discussion', () => {
  it('garde les messages des membres, les nettoie et les limite', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Merlin', 'Morgane')
    await guildOf(server, { Arthur: tokens.Arthur, Merlin: tokens.Merlin })
    const before = (await server.call('GET', '/api/guild', { token: tokens.Merlin })).data.messages.at(-1).id

    const sent = await server.call('POST', '/api/guild/messages', { token: tokens.Merlin, body: { text: '  Bonjour\n‮tout le   monde ' } })
    expect(sent).toMatchObject({ status: 201, data: { message: { author: 'Merlin', text: 'Bonjour tout le monde' } } })
    expect(await server.call('POST', '/api/guild/messages', { token: tokens.Merlin, body: { text: 'Encore' } })).toMatchObject({ status: 429 })
    server.wait(1000)
    expect((await server.call('POST', '/api/guild/messages', { token: tokens.Merlin, body: { text: 'a'.repeat(301) } })).status).toBe(400)
    expect((await server.call('POST', '/api/guild/messages', { token: tokens.Merlin, body: { text: '   ' } })).status).toBe(400)
    expect((await server.call('POST', '/api/guild/messages', { token: tokens.Morgane, body: { text: 'Coucou' } })).status).toBe(409)

    const news = (await server.call('GET', `/api/guild/messages?after=${before}`, { token: tokens.Arthur })).data.messages
    expect(news.map((m: { text: string }) => m.text)).toEqual(['Bonjour tout le monde'])

    // La guilde ne garde que les plus récents.
    for (let i = 0; i < GUILD_MESSAGES_KEPT + 5; i++) {
      server.wait(1000)
      await server.call('POST', '/api/guild/messages', { token: tokens.Arthur, body: { text: `Message ${i}` } })
    }
    const all = server.store.guilds.messagesAfter((await server.call('GET', '/api/guild', { token: tokens.Arthur })).data.guild.id, 0, 1000)
    expect(all).toHaveLength(GUILD_MESSAGES_KEPT)
    expect(all.at(-1)?.text).toBe(`Message ${GUILD_MESSAGES_KEPT + 4}`)
  })
})

describe('l’entraide', () => {
  it('chaque membre aide une fois : le travail raccourcit dans la cité de celui qui demande', async () => {
    const server = testServer()
    const names = ['Arthur', 'Merlin', 'Viviane', ...Array.from({ length: HELPS_PER_REQUEST }, (_, i) => `Chevalier${i + 1}`)]
    const tokens = await players(server, ...names)
    await guildOf(server, tokens)
    server.giveGame('Arthur', startUpgrade(savedGame(server, 'Arthur'), 'farm', T0))
    const works = savedGame(server, 'Arthur').constructions[0]
    const work = { kind: 'construction', building: 'farm' }

    expect((await server.call('POST', '/api/guild/helps', { token: tokens.Arthur, body: { work: { kind: 'research' } } })).status).toBe(409)
    expect((await server.call('POST', '/api/guild/helps', { token: tokens.Arthur, body: { work } })).status).toBe(201)
    expect((await server.call('POST', '/api/guild/helps', { token: tokens.Arthur, body: { work } })).status).toBe(409)
    const help = (await server.call('GET', '/api/guild', { token: tokens.Merlin })).data.helps[0]
    expect(help).toMatchObject({ name: 'Arthur', mine: false, work, helps: 0, max: HELPS_PER_REQUEST, helped: false })

    expect((await server.call('POST', `/api/guild/helps/${help.id}`, { token: tokens.Arthur, body: {} })).status).toBe(409)
    server.wait(1000)
    expect((await server.call('POST', `/api/guild/helps/${help.id}`, { token: tokens.Merlin, body: {} })).status).toBe(200)
    expect(savedGame(server, 'Arthur').constructions[0].endsAt).toBe(works.endsAt - helpCut(works.endsAt - works.startedAt))
    expect((await server.call('POST', `/api/guild/helps/${help.id}`, { token: tokens.Merlin, body: {} })).status).toBe(409)
    const merlin = (await server.call('GET', '/api/guild', { token: tokens.Merlin })).data
    expect(merlin.members.find((m: { name: string }) => m.name === 'Merlin').contribution).toBe(1)
    expect(merlin.helps[0]).toMatchObject({ helps: 1, helped: true })

    // « Aider tout le monde » ; et une demande comblée disparaît.
    expect((await server.call('POST', '/api/guild/help-all', { token: tokens.Viviane, body: {} })).data.helped).toBe(1)
    for (let i = 1; i <= HELPS_PER_REQUEST - 2; i++) {
      await server.call('POST', `/api/guild/helps/${help.id}`, { token: tokens[`Chevalier${i}`], body: {} })
    }
    expect((await server.call('GET', '/api/guild', { token: tokens.Arthur })).data.helps).toEqual([])
    expect(savedGame(server, 'Arthur').constructions[0].endsAt).toBe(works.endsAt - HELPS_PER_REQUEST * helpCut(works.endsAt - works.startedAt))
  })

  it('un travail déjà fini ne s’aide plus', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Merlin')
    await guildOf(server, tokens)
    server.giveGame('Arthur', startUpgrade(savedGame(server, 'Arthur'), 'farm', T0))
    const works = savedGame(server, 'Arthur').constructions[0]
    await server.call('POST', '/api/guild/helps', { token: tokens.Arthur, body: { work: { kind: 'construction', building: 'farm' } } })
    const help = (await server.call('GET', '/api/guild', { token: tokens.Merlin })).data.helps[0]
    // Le chantier se termine pendant que la demande attend : l'aide arrive trop tard, et la demande disparaît.
    server.wait(works.endsAt - T0)
    expect(await server.call('POST', `/api/guild/helps/${help.id}`, { token: tokens.Merlin, body: {} })).toMatchObject({
      status: 409,
      data: { error: 'Ce travail est déjà terminé.' },
    })
    expect((await server.call('GET', '/api/guild', { token: tokens.Merlin })).data.helps).toEqual([])
  })
})

describe('le trésor et les recherches de guilde', () => {
  it('les membres donnent ; une recherche compte dans chaque cité à son heure, et pas pour qui est parti', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Merlin', 'Viviane', 'Morgane')
    const id = await guildOf(server, { Arthur: tokens.Arthur, Merlin: tokens.Merlin, Viviane: tokens.Viviane })

    const given = await server.call('POST', '/api/guild/treasury', { token: tokens.Merlin, body: { resources: { food: 1000 } } })
    expect(given.status).toBe(200)
    expect(given.data.game.resources.food).toBeCloseTo(advance(richGame({ castle: 10, farm: 9 }), T0).resources.food - 1000, 3)
    expect((await server.call('POST', '/api/guild/treasury', { token: tokens.Merlin, body: { resources: { food: -5 } } })).status).toBe(400)
    expect((await server.call('POST', '/api/guild/treasury', { token: tokens.Merlin, body: { resources: { gold: 2e9 } } })).status).toBe(409)
    let page = (await server.call('GET', '/api/guild', { token: tokens.Arthur })).data
    expect(page.guild.treasury.food).toBe(1000)
    expect(page.members.find((m: { name: string }) => m.name === 'Merlin').contribution).toBe(10)

    // Le trésor paie la recherche ; seuls les Sénéchaux et le Suzerain la lancent.
    expect((await server.call('POST', '/api/guild/research', { token: tokens.Arthur, body: { tech: 'granaries' } })).data).toMatchObject({
      error: 'Le trésor n’a pas de quoi payer cette recherche.',
    })
    await server.call('POST', '/api/guild/treasury', { token: tokens.Arthur, body: { resources: guildTechCost(1) } })
    expect((await server.call('POST', '/api/guild/research', { token: tokens.Merlin, body: { tech: 'granaries' } })).status).toBe(403)
    server.wait(HOUR)
    const started = T0 + HOUR
    expect((await server.call('POST', '/api/guild/research', { token: tokens.Arthur, body: { tech: 'granaries' } })).status).toBe(201)
    expect((await server.call('POST', '/api/guild/research', { token: tokens.Arthur, body: { tech: 'roads' } })).status).toBe(409)
    page = (await server.call('GET', '/api/guild', { token: tokens.Arthur })).data
    const endsAt = started + guildTechDuration(1)
    expect(page.guild.research).toEqual({ tech: 'granaries', level: 1, startedAt: started, endsAt })
    expect(page.guild.treasury.food).toBe(1000)

    // Viviane part avant la fin : sa cité n'en profitera pas. Morgane arrive pendant : elle, si.
    server.wait(HOUR / 2)
    await server.call('POST', '/api/guild/leave', { token: tokens.Viviane, body: {} })
    await server.call('POST', `/api/guilds/${id}/join`, { token: tokens.Morgane, body: {} })

    const farm = getBuilding('farm')
    const granaries = GUILD_TECHS.find((tech) => tech.id === 'granaries')!
    const bonus = granaries.effect.kind === 'production' ? granaries.effect.perLevel : 0
    const race = getRace('humans').productionBonus.food ?? 0
    for (const name of ['Merlin', 'Morgane', 'Viviane']) {
      const saved = savedGame(server, name)
      const before = advance(saved, endsAt - 1)
      const after = advance(saved, endsAt + 1)
      const ratio = buildingOutput(after, farm, 9) / buildingOutput(before, farm, 9)
      expect(ratio).toBeCloseTo(name === 'Viviane' ? 1 : (1 + race + bonus) / (1 + race), 9)
      expect(after.guild?.techs.granaries ?? 0).toBe(name === 'Viviane' ? 0 : 1)
    }

    // À la fin, la guilde l'annonce, et son niveau compte pour les prochains arrivants.
    server.wait(guildTechDuration(1))
    page = (await server.call('GET', '/api/guild', { token: tokens.Arthur })).data
    expect(page.guild.research).toBeNull()
    expect(page.guild.techs).toEqual({ granaries: 1 })
    expect(page.messages.some((m: { text: string }) => m.text === 'Recherche terminée : Greniers communs, niveau 1.')).toBe(true)
  })

  it('un membre qui recommence sa partie garde sa guilde', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur')
    await guildOf(server, tokens)
    expect((await server.call('DELETE', '/api/game', { token: tokens.Arthur })).status).toBe(204)
    const started = await server.call('POST', '/api/game', { token: tokens.Arthur, body: { race: 'elves' } })
    expect(started.data.game.guildChanges).toEqual([{ at: T0, guild: { techs: {} } }])
  })
})
