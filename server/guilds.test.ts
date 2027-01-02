import { describe, expect, it } from 'vitest'
import {
  CONVOY_MEMBER_HOURS,
  GUILD_COST,
  GUILD_HALL_HELPS,
  GUILD_MESSAGES_KEPT,
  GUILD_TECHS,
  HELPS_PER_REQUEST,
  NEIGHBOURS_RADIUS,
  type Point,
} from '../src/game/config.ts'
import { placeKey } from '../src/game/geography.ts'
import { guildTechCost, guildTechDuration, helpCut } from '../src/game/guilds.ts'
import { advance, armyOf, buildingOutput, careEndsAt, getBuilding, getRace, startMarch, startUpgrade } from '../src/game/rules.ts'
import { getStructure, territoryPlace } from '../src/game/territory.ts'
import { getPlace, placeKind } from '../src/game/holy.ts'
import { ABC, HOME, HOUR, NEXT_DOOR, T0, cityAt, richGame, spotNear, testServer, type TestServer } from './testServer.ts'

/** Des joueurs inscrits, chacun avec une cité aux ressources illimitées (Château niveau 10). */
function players(server: TestServer, ...names: string[]): Promise<Record<string, string>> {
  return server.players(Object.fromEntries(names.map((name) => [name, richGame({ castle: 10, farm: 9 })])))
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
    expect(server.savedGame('Arthur').guildChanges).toEqual([{ at: T0, guild: { techs: {} } }])

    const page = (await server.call('GET', '/api/guild', { token: tokens.Arthur })).data
    expect(page.guild).toMatchObject({ name: 'Les Compagnons', tag: 'ABC', emblem: '🦁', open: true, members: 1 })
    expect(page.me.rank).toBe('suzerain')
    expect(page.members).toMatchObject([{ name: 'Arthur', rank: 'suzerain', contribution: 0 }])
    expect(page.messages.map((m: { text: string }) => m.text)).toEqual(['Arthur fonde la guilde Les Compagnons [ABC].'])

    // Un second fondateur ne reprend ni le nom (même écrit autrement) ni le sigle.
    expect(
      await server.call('POST', '/api/guilds', { token: tokens.Merlin, body: { ...ABC, name: 'les  COMPAGNONS', tag: 'XYZ' } }),
    ).toMatchObject({
      status: 409,
      data: { error: 'Ce nom de guilde est déjà pris.' },
    })
    expect(await server.call('POST', '/api/guilds', { token: tokens.Merlin, body: { ...ABC, name: 'Autre', tag: 'Abc' } })).toMatchObject({
      status: 409,
      data: { error: 'Ce sigle est déjà pris.' },
    })
    // Et l'on n'est que dans une guilde à la fois.
    expect((await server.call('POST', '/api/guilds', { token: tokens.Arthur, body: { ...ABC, name: 'Autre', tag: 'XYZ' } })).status).toBe(
      409,
    )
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
    expect(
      (await server.call('POST', `/api/guild/requests/${requests[0].id}`, { token: tokens.Arthur, body: { accept: true } })).status,
    ).toBe(200)
    const merlin = (await server.call('GET', '/api/guild', { token: tokens.Merlin })).data
    expect(merlin.me.rank).toBe('recruit')
    expect(merlin.messages.at(-1).text).toBe('Arthur accueille Merlin dans la guilde.')
    expect(server.savedGame('Merlin').guildChanges).toEqual([{ at: T0 + 1000, guild: { techs: {} } }])

    // Une demande refusée disparaît.
    await server.call('POST', `/api/guilds/${id}/join`, { token: tokens.Morgane, body: {} })
    const morgane = server.accountId('Morgane')
    expect((await server.call('POST', `/api/guild/requests/${morgane}`, { token: tokens.Arthur, body: { accept: false } })).status).toBe(
      200,
    )
    expect((await server.call('GET', '/api/guild', { token: tokens.Morgane })).data.requests).toEqual([])

    // Une Recrue ne répond pas aux demandes.
    await server.call('POST', `/api/guilds/${id}/join`, { token: tokens.Viviane, body: {} })
    const viviane = server.accountId('Viviane')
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
    await server.foundGuild(tokens, ABC)
    const id = (name: string) => server.accountId(name)
    const promote = (by: string, name: string, rank: string) =>
      server.call('POST', `/api/guild/members/${id(name)}`, { token: tokens[by], body: { rank } })

    expect((await promote('Merlin', 'Viviane', 'squire')).status).toBe(403)
    expect((await promote('Arthur', 'Merlin', 'seneschal')).status).toBe(200)
    expect((await promote('Arthur', 'Viviane', 'seneschal')).status).toBe(200)
    expect(await promote('Arthur', 'Lancelot', 'seneschal')).toMatchObject({
      status: 403,
      data: { error: 'La guilde a déjà 2 Sénéchaux.' },
    })
    // Un Sénéchal change les rangs en dessous du sien, mais ne nomme pas de Sénéchal.
    expect((await promote('Merlin', 'Lancelot', 'knight')).status).toBe(200)
    expect(await promote('Merlin', 'Gauvain', 'seneschal')).toMatchObject({
      status: 403,
      data: { error: 'Seul le Suzerain nomme les Sénéchaux.' },
    })
    expect((await promote('Merlin', 'Viviane', 'recruit')).status).toBe(403)
    expect((await promote('Merlin', 'Arthur', 'recruit')).status).toBe(403)

    // Exclure : un Sénéchal ou le Suzerain, un membre de rang inférieur.
    expect((await server.call('DELETE', `/api/guild/members/${id('Gauvain')}`, { token: tokens.Lancelot })).status).toBe(403)
    expect((await server.call('DELETE', `/api/guild/members/${id('Gauvain')}`, { token: tokens.Merlin })).status).toBe(200)
    expect((await server.call('GET', '/api/guild', { token: tokens.Gauvain })).data.guild).toBeNull()
    expect(server.savedGame('Gauvain').guildChanges.at(-1)).toEqual({ at: T0, guild: null })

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
    await server.foundGuild(tokens, ABC)
    server.wait(HOUR)
    expect((await server.call('DELETE', '/api/guild', { token: tokens.Merlin })).status).toBe(403)
    expect((await server.call('DELETE', '/api/guild', { token: tokens.Arthur })).status).toBe(200)
    for (const name of ['Arthur', 'Merlin']) {
      expect((await server.call('GET', '/api/guild', { token: tokens[name] })).data.guild).toBeNull()
      expect(server.savedGame(name).guildChanges.at(-1)).toEqual({ at: T0 + HOUR, guild: null })
    }
    expect((await server.call('GET', '/api/guilds', { token: tokens.Arthur })).data.guilds).toEqual([])
  })
})

describe('la discussion', () => {
  it('garde les messages des membres, les nettoie et les limite', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Merlin', 'Morgane')
    await server.foundGuild({ Arthur: tokens.Arthur, Merlin: tokens.Merlin }, ABC)
    const before = (await server.call('GET', '/api/guild', { token: tokens.Merlin })).data.messages.at(-1).id

    const sent = await server.call('POST', '/api/guild/messages', { token: tokens.Merlin, body: { text: '  Bonjour\n‮tout le   monde ' } })
    expect(sent).toMatchObject({ status: 201, data: { message: { author: 'Merlin', text: 'Bonjour tout le monde' } } })
    expect(await server.call('POST', '/api/guild/messages', { token: tokens.Merlin, body: { text: 'Encore' } })).toMatchObject({
      status: 429,
    })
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
    const all = server.chat((await server.call('GET', '/api/guild', { token: tokens.Arthur })).data.guild.id)
    expect(all).toHaveLength(GUILD_MESSAGES_KEPT)
    expect(all.at(-1)).toBe(`Message ${GUILD_MESSAGES_KEPT + 4}`)
  })
})

describe('l’entraide', () => {
  it('chaque membre aide une fois : le travail raccourcit dans la cité de celui qui demande', async () => {
    const server = testServer()
    const names = ['Arthur', 'Merlin', 'Viviane', ...Array.from({ length: HELPS_PER_REQUEST }, (_, i) => `Chevalier${i + 1}`)]
    const tokens = await players(server, ...names)
    await server.foundGuild(tokens, ABC)
    server.giveGame('Arthur', startUpgrade(server.savedGame('Arthur'), 'farm', T0))
    const works = server.savedGame('Arthur').constructions[0]
    const work = { kind: 'construction', building: 'farm' }

    expect((await server.call('POST', '/api/guild/helps', { token: tokens.Arthur, body: { work: { kind: 'research' } } })).status).toBe(409)
    expect((await server.call('POST', '/api/guild/helps', { token: tokens.Arthur, body: { work } })).status).toBe(201)
    expect((await server.call('POST', '/api/guild/helps', { token: tokens.Arthur, body: { work } })).status).toBe(409)
    const help = (await server.call('GET', '/api/guild', { token: tokens.Merlin })).data.helps[0]
    expect(help).toMatchObject({ name: 'Arthur', mine: false, work, helps: 0, max: HELPS_PER_REQUEST, helped: false })

    expect((await server.call('POST', `/api/guild/helps/${help.id}`, { token: tokens.Arthur, body: {} })).status).toBe(409)
    server.wait(1000)
    expect((await server.call('POST', `/api/guild/helps/${help.id}`, { token: tokens.Merlin, body: {} })).status).toBe(200)
    expect(server.savedGame('Arthur').constructions[0].endsAt).toBe(works.endsAt - helpCut(works.endsAt - works.startedAt))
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
    expect(server.savedGame('Arthur').constructions[0].endsAt).toBe(
      works.endsAt - HELPS_PER_REQUEST * helpCut(works.endsAt - works.startedAt),
    )
  })

  it('les soins automatiques s’aident aussi, même commencés depuis le dernier enregistrement', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Merlin', 'Viviane')
    await server.foundGuild(tokens, ABC)
    const saved = server.savedGame('Arthur')
    const resources = { ...saved.resources, food: 1e6, wood: 1e6 }
    // Mille blessés attendent ; la partie enregistrée n'a encore personne dans les lits.
    server.giveGame('Arthur', { ...saved, resources, levels: { ...saved.levels, hospital: 1 }, wounded: armyOf({ warrior: 1000 }) })
    const order = (body: object) => server.call('POST', '/api/game/actions', { token: tokens.Arthur, body })
    expect((await order({ type: 'autoHeal', on: true, reserve: 0.3 })).status).toBe(400)
    const waiting = server.savedGame('Arthur')
    server.giveGame('Arthur', { ...waiting, autoHealing: { on: true, reserve: 0 } })
    server.wait(10_000)
    const work = { kind: 'healing' }
    expect((await server.call('POST', '/api/guild/helps', { token: tokens.Arthur, body: { work } })).status).toBe(201)
    expect(server.savedGame('Arthur').healing).toBeNull()
    const asked = (await server.call('GET', '/api/guild', { token: tokens.Merlin })).data.helps[0]
    expect((await server.call('POST', `/api/guild/helps/${asked.id}`, { token: tokens.Merlin, body: {} })).status).toBe(200)
    const helped = (await server.call('GET', '/api/guild', { token: tokens.Viviane })).data.helps[0]
    expect(helped).toMatchObject({ work, helps: 1, endsAt: asked.endsAt - 60_000 })
    // Arthur revient : l'aide a compté. Puis Viviane aide une partie enregistrée où les soins sont en cours.
    await server.call('GET', '/api/game', { token: tokens.Arthur })
    const seen = server.savedGame('Arthur')
    expect(seen.healingHelps).toEqual([])
    expect(careEndsAt(seen)).toBe(asked.endsAt - 60_000)
    expect((await server.call('POST', `/api/guild/helps/${asked.id}`, { token: tokens.Viviane, body: {} })).status).toBe(200)
    expect(careEndsAt(server.savedGame('Arthur'))).toBe(asked.endsAt - 120_000)
  })

  it('la Maison de la guilde de celui qui demande lui vaut des aides de plus', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Merlin')
    await server.foundGuild(tokens, ABC)
    const arthur = server.savedGame('Arthur')
    server.giveGame('Arthur', startUpgrade({ ...arthur, levels: { ...arthur.levels, guildHall: 4 } }, 'farm', T0))
    await server.call('POST', '/api/guild/helps', { token: tokens.Arthur, body: { work: { kind: 'construction', building: 'farm' } } })
    const help = (await server.call('GET', '/api/guild', { token: tokens.Merlin })).data.helps[0]
    expect(help.max).toBe(HELPS_PER_REQUEST + 4 * GUILD_HALL_HELPS)
  })

  it('un travail déjà fini ne s’aide plus', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Merlin')
    await server.foundGuild(tokens, ABC)
    server.giveGame('Arthur', startUpgrade(server.savedGame('Arthur'), 'farm', T0))
    const works = server.savedGame('Arthur').constructions[0]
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
    const id = await server.foundGuild({ Arthur: tokens.Arthur, Merlin: tokens.Merlin, Viviane: tokens.Viviane }, ABC)

    const given = await server.call('POST', '/api/guild/treasury', { token: tokens.Merlin, body: { resources: { food: 1000 } } })
    expect(given.status).toBe(200)
    expect(given.data.game.resources.food).toBeCloseTo(advance(richGame({ castle: 10, farm: 9 }), T0).resources.food - 1000, 3)
    expect((await server.call('POST', '/api/guild/treasury', { token: tokens.Merlin, body: { resources: { food: -5 } } })).status).toBe(400)
    expect((await server.call('POST', '/api/guild/treasury', { token: tokens.Merlin, body: { resources: { gold: 2e9 } } })).status).toBe(
      409,
    )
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
      const saved = server.savedGame(name)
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

  it('un membre envoie un convoi à un autre : il arrive à son heure, même en son absence', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Merlin', 'Morgane')
    server.giveGame('Arthur', cityAt(HOME, {}, { castle: 10, farm: 9 }))
    server.giveGame('Merlin', cityAt(NEXT_DOOR, {}, { castle: 10, farm: 9 }))
    await server.foundGuild({ Arthur: tokens.Arthur, Merlin: tokens.Merlin }, ABC)
    const merlin = await server.accountId('Merlin')
    const send = (token: string, to: number, resources: object) =>
      server.call('POST', `/api/guild/members/${to}/convoy`, { token, body: { resources } })

    // Trop tôt : ils viennent d'entrer dans la guilde.
    expect((await send(tokens.Arthur, merlin, { wood: 1000 })).status).toBe(409)
    server.wait(CONVOY_MEMBER_HOURS * HOUR)
    const now = T0 + CONVOY_MEMBER_HOURS * HOUR

    // À soi-même, à un joueur d'une autre guilde, mal formé, ou plus que Merlin ne peut recevoir : refusé, sans rien perdre.
    expect((await send(tokens.Arthur, await server.accountId('Arthur'), { wood: 10 })).status).toBe(409)
    expect((await send(tokens.Arthur, await server.accountId('Morgane'), { wood: 10 })).status).toBe(404)
    expect((await send(tokens.Morgane, merlin, { wood: 10 })).status).toBe(409)
    expect((await send(tokens.Arthur, merlin, { wood: -10 })).status).toBe(400)
    const wood = advance(server.savedGame('Arthur'), now).resources.wood
    const tooMuch = await send(tokens.Arthur, merlin, { wood: 900_000 })
    expect(tooMuch).toMatchObject({ status: 409, data: { error: expect.stringContaining('ne peut plus recevoir que') } })
    expect(server.savedGame('Arthur').resources.wood).toBeCloseTo(wood, 3)

    const before = server.savedGame('Merlin')
    const sent = await send(tokens.Arthur, merlin, { wood: 1000 })
    expect(sent.status).toBe(201)
    expect(sent.data.game.resources.wood).toBeCloseTo(wood - 1000, 3)
    const { arriveAt } = sent.data as { arriveAt: number }
    expect(arriveAt).toBeGreaterThan(now)
    // Merlin n'a pas joué depuis : sa partie enregistrée n'a pas avancé, et le convoi l'y attend.
    const saved = server.savedGame('Merlin')
    expect(saved.updatedAt).toBe(before.updatedAt)
    const gained = (at: number) => advance(saved, at).resources.wood - advance(before, at).resources.wood
    expect(gained(arriveAt - 1)).toBeCloseTo(0, 3)
    expect(gained(arriveAt)).toBeCloseTo(900, 3)
  })

  it('un membre qui recommence sa partie garde sa guilde', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur')
    await server.foundGuild(tokens, ABC)
    expect((await server.call('DELETE', '/api/game', { token: tokens.Arthur })).status).toBe(204)
    const started = await server.call('POST', '/api/game', { token: tokens.Arthur, body: { race: 'elves' } })
    expect(started.data.game.guildChanges).toEqual([{ at: T0, guild: { techs: {} } }])
  })
})

describe('le territoire de la guilde', () => {
  const FORT = getStructure('fort')
  const TOWER = getStructure('tower')
  const PLENTY = { food: 1e6, wood: 1e6, stone: 1e6, gold: 1e6, mana: 1e6 }

  const gap = (a: Point, b: Point) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2)

  /** Une guilde dont le trésor a de quoi bâtir (son premier joueur est Suzerain, les autres Recrues). */
  async function richGuild(server: TestServer, tokens: Record<string, string>, guild: object = ABC): Promise<number> {
    const id = await server.foundGuild(tokens, guild)
    const [founder] = Object.keys(tokens)
    expect((await server.call('POST', '/api/guild/treasury', { token: tokens[founder], body: { resources: PLENTY } })).status).toBe(200)
    return id
  }

  const build = (server: TestServer, token: string, kind: string, place: Point) =>
    server.call('POST', '/api/guild/structures', { token, body: { kind, x: place.x, y: place.y } })

  it('les Sénéchaux et le Suzerain bâtissent le fort, puis des tours sur sa terre, avec le trésor', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Merlin')
    await richGuild(server, tokens)
    const fortSpot = spotNear(server.savedGame('Arthur').city, 300, 1500)
    // Une recrue ne bâtit pas ; une tour ne vient qu'après le fort ; un endroit hors de la carte n'est pas valable.
    expect((await build(server, tokens.Merlin, 'fort', fortSpot)).status).toBe(403)
    expect(await build(server, tokens.Arthur, 'tower', fortSpot)).toMatchObject({
      status: 409,
      data: { error: 'Bâtis d’abord le fort de la guilde.' },
    })
    expect((await build(server, tokens.Arthur, 'fort', { x: -5, y: 3 })).status).toBe(400)
    expect((await build(server, tokens.Arthur, 'donjon', fortSpot)).status).toBe(400)

    expect((await build(server, tokens.Arthur, 'fort', fortSpot)).status).toBe(201)
    let page = (await server.call('GET', '/api/guild', { token: tokens.Arthur })).data
    expect(page.structures).toMatchObject([
      { kind: 'fort', x: fortSpot.x, y: fortSpot.y, startedAt: T0, endsAt: T0 + FORT.buildSeconds * 1000 },
    ])
    expect(page.guild.treasury.stone).toBe(PLENTY.stone - (FORT.cost.stone ?? 0))
    expect(page.messages.at(-1).text).toBe('Arthur met en chantier : Fort de la guilde.')
    expect(await build(server, tokens.Arthur, 'fort', spotNear(fortSpot, 3000, 6000))).toMatchObject({
      status: 409,
      data: { error: 'La guilde a déjà son fort.' },
    })

    // Sur sa terre, une tour attend que le fort soit fini.
    const towerSpot = spotNear(fortSpot, FORT.radius - 150, FORT.radius - 20)
    expect((await build(server, tokens.Arthur, 'tower', towerSpot)).status).toBe(409)
    server.wait(FORT.buildSeconds * 1000)
    expect((await build(server, tokens.Arthur, 'tower', towerSpot)).status).toBe(201)
    page = (await server.call('GET', '/api/guild', { token: tokens.Arthur })).data
    expect(page.structures.map((s: { kind: string }) => s.kind)).toEqual(['fort', 'tower'])
    expect(page.guild.treasury.stone).toBe(PLENTY.stone - (FORT.cost.stone ?? 0) - (TOWER.cost.stone ?? 0))

    // Chacun voit le territoire autour de sa cité, avec la guilde qui le tient.
    const world = (await server.call('GET', '/api/world', { token: tokens.Merlin })).data
    expect(world.structures).toMatchObject([
      { kind: 'fort', x: fortSpot.x, y: fortSpot.y, guildName: 'Les Compagnons', tag: 'ABC', emblem: '🦁' },
      { kind: 'tower', x: towerSpot.x, y: towerSpot.y, tag: 'ABC' },
    ])
  })

  it('un membre voit le territoire de sa guilde même loin de sa cité ; les autres, seulement celui d’à côté', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Merlin')
    const outsider = await players(server, 'Gauvain')
    await richGuild(server, tokens)
    const far = spotNear(server.savedGame('Arthur').city, NEIGHBOURS_RADIUS + FORT.radius + 400, NEIGHBOURS_RADIUS + 4000)
    expect((await build(server, tokens.Arthur, 'fort', far)).status).toBe(201)
    const seen = (token: string) => server.call('GET', '/api/world', { token }).then((answer) => answer.data.structures)
    expect(await seen(tokens.Merlin)).toMatchObject([{ kind: 'fort', x: far.x, y: far.y, tag: 'ABC', guildName: 'Les Compagnons' }])
    expect(await seen(outsider.Gauvain)).toEqual([])
  })

  it('deux territoires ne se chevauchent pas ; sans son fort, tout le territoire tombe', async () => {
    const server = testServer()
    const ours = await players(server, 'Arthur')
    const theirs = await players(server, 'Gauvain')
    const abc = await richGuild(server, ours)
    await richGuild(server, theirs, { ...ABC, name: 'La Table', tag: 'TBL' })
    const fortSpot = spotNear(server.savedGame('Arthur').city, 300, 1500)
    expect((await build(server, ours.Arthur, 'fort', fortSpot)).status).toBe(201)
    // L'autre guilde ne bâtit pas sur la terre de la première, ni assez près pour que les leurs se touchent.
    const close = spotNear(fortSpot, FORT.radius + 100, FORT.radius * 2 - 60)
    expect(await build(server, theirs.Gauvain, 'fort', close)).toMatchObject({
      status: 409,
      data: { error: 'Trop près du territoire d’une autre guilde.' },
    })
    // Plus loin, leur fort se bâtit ; une de nos tours ne pourra pas s'en approcher non plus (voir territory.test.ts).
    expect((await build(server, theirs.Gauvain, 'fort', spotNear(fortSpot, 2500, 4000))).status).toBe(201)

    server.wait(FORT.buildSeconds * 1000)
    expect((await build(server, ours.Arthur, 'tower', spotNear(fortSpot, FORT.radius - 150, FORT.radius - 20))).status).toBe(201)
    const structures = server.store.guilds.structuresOf(abc)
    // L'autre guilde ne démolit pas ce qui n'est pas à elle ; démoli, le fort emporte les tours.
    expect((await server.call('DELETE', `/api/guild/structures/${structures[0].id}`, { token: theirs.Gauvain })).status).toBe(404)
    expect((await server.call('DELETE', `/api/guild/structures/${structures[0].id}`, { token: ours.Arthur })).status).toBe(200)
    expect(server.store.guilds.structuresOf(abc)).toEqual([])
    const page = (await server.call('GET', '/api/guild', { token: ours.Arthur })).data
    expect(page.messages.at(-1).text).toBe('Arthur démolit le fort, et tout le territoire avec lui.')
    // Une guilde dissoute perd son territoire.
    const tbl = server.store.guilds.memberOf(server.accountId('Gauvain'))!.guildId
    expect(server.store.guilds.structuresOf(tbl)).toHaveLength(1)
    expect((await server.call('DELETE', '/api/guild', { token: theirs.Gauvain })).status).toBe(200)
    expect(server.store.guilds.structuresOf(tbl)).toEqual([])
  })

  it('avec une pierre de passage, la cité d’un membre s’installe à la place libre du territoire la plus proche', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Merlin', 'Viviane')
    await richGuild(server, tokens)
    const fortSpot = spotNear(server.savedGame('Arthur').city, 1200, 3000)
    expect((await build(server, tokens.Arthur, 'fort', fortSpot)).status).toBe(201)
    const teleport = (token: string, place: Point = fortSpot) =>
      server.call('POST', '/api/guild/teleport', { token, body: { x: place.x, y: place.y } })

    // Sans pierre, non ; avant que le fort soit fini, non plus.
    expect(await teleport(tokens.Merlin)).toMatchObject({ status: 409, data: { error: 'Il te faut une pierre de passage.' } })
    for (const name of ['Merlin', 'Viviane']) server.giveGame(name, { ...richGame({ castle: 10 }), travelStones: 1 })
    expect(await teleport(tokens.Merlin)).toMatchObject({
      status: 409,
      data: { error: 'Le territoire de la guilde n’est pas encore bâti.' },
    })
    server.wait(FORT.buildSeconds * 1000)

    // Une armée dehors doit d'abord rentrer (aucune bande ne vient la déranger pendant qu'elle attend).
    const armed = { ...server.savedGame('Merlin'), troops: armyOf({ warrior: 5 }) }
    const out = startMarch(armed, { type: 'point', x: fortSpot.x, y: fortSpot.y }, armyOf({ warrior: 1 }), armed.updatedAt)
    server.giveGame('Merlin', { ...out, bands: [], nextBandAt: null, nextNodeAt: null, nextCampAt: null })
    expect(await teleport(tokens.Merlin)).toMatchObject({ status: 409, data: { error: 'Tes armées doivent d’abord rentrer à la cité.' } })
    server.giveGame('Merlin', { ...richGame({ castle: 10 }), travelStones: 1 })

    const moved = await teleport(tokens.Merlin)
    expect(moved.status).toBe(200)
    const merlin = server.savedGame('Merlin')
    expect(moved.data.game.city).toEqual(merlin.city)
    expect(merlin.travelStones).toBe(0)
    expect(gap(merlin.city, fortSpot)).toBeLessThanOrEqual(FORT.radius)
    // La place la plus proche du fort, parmi celles qui sont libres.
    const own = server.store.guilds.structuresOf(server.store.guilds.memberOf(server.accountId('Merlin'))!.guildId)
    const taken = new Set([placeKey(server.savedGame('Arthur').city)])
    expect(merlin.city).toEqual(territoryPlace(fortSpot, own, taken, T0 + FORT.buildSeconds * 1000))
    // Viviane prend la place libre suivante : deux cités ne partagent jamais une place.
    expect((await teleport(tokens.Viviane)).status).toBe(200)
    const viviane = server.savedGame('Viviane')
    expect(placeKey(viviane.city)).not.toBe(placeKey(merlin.city))
    expect(gap(viviane.city, fortSpot)).toBeLessThanOrEqual(FORT.radius)
    const page = (await server.call('GET', '/api/guild', { token: tokens.Arthur })).data
    expect(page.messages.at(-1).text).toBe('Viviane installe sa cité sur le territoire de la guilde.')
    // La nouvelle voisine se voit depuis la cité de Merlin.
    const world = (await server.call('GET', '/api/world', { token: tokens.Merlin })).data
    expect(world.cities.some((city: { name: string }) => city.name === 'Viviane')).toBe(true)
  })
})

describe('les lieux saints', () => {
  const SHRINE = 'shrine-1-0'
  const PLACE = getPlace(SHRINE)!
  const COMPANIES = placeKind(PLACE).companies

  /** Le joueur a vaincu `count` compagnies de gardiens de plus à ce lieu ; il revient : elles comptent. */
  async function wins(server: TestServer, tokens: Record<string, string>, name: string, count: number, place = SHRINE) {
    const game = server.savedGame(name)
    const before = game.stats.placeVictories[place] ?? 0
    server.giveGame(name, { ...game, stats: { ...game.stats, placeVictories: { ...game.stats.placeVictories, [place]: before + count } } })
    expect((await server.call('GET', '/api/game', { token: tokens[name] })).status).toBe(200)
  }

  /** Ce que voit ce joueur des lieux saints. */
  async function holyOf(server: TestServer, token: string) {
    return (await server.call('GET', '/api/world', { token })).data.holy
  }

  /** La guilde de la partie du joueur, telle qu'elle compte un peu plus tard. */
  function linkOf(server: TestServer, name: string, at: number) {
    return advance(server.savedGame(name), at + 1).guild
  }

  it('les victoires des membres s’additionnent : la première guilde qui en vainc assez prend le lieu', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Merlin')
    const abc = await server.foundGuild(tokens, ABC)
    const badge = { id: abc, name: ABC.name, tag: ABC.tag, emblem: ABC.emblem }
    // Personne n'a encore combattu ses gardiens : rien à montrer.
    expect(await holyOf(server, tokens.Merlin)).toEqual([])
    await wins(server, tokens, 'Arthur', COMPANIES - 10)
    expect(await holyOf(server, tokens.Merlin)).toEqual([
      {
        id: SHRINE,
        holder: null,
        reinforcement: 0,
        needed: COMPANIES,
        progress: [{ guild: badge, victories: COMPANIES - 10 }],
        garrison: { armies: 0, troops: 0 },
      },
    ])
    // Les dix dernières compagnies, vaincues par Merlin : la guilde prend le lieu.
    await wins(server, tokens, 'Merlin', 10)
    expect(await holyOf(server, tokens.Merlin)).toEqual([
      {
        id: SHRINE,
        holder: { ...badge, takenAt: T0 },
        reinforcement: 0,
        needed: COMPANIES,
        progress: [],
        // Personne ne le garde encore (et ses membres voient qui le garde).
        garrison: { armies: 0, troops: 0 },
        defenders: [],
      },
    ])
    // Chacune de ses cités en profite dès maintenant.
    for (const name of ['Arthur', 'Merlin']) expect(linkOf(server, name, T0)).toEqual({ techs: {}, places: [SHRINE] })
    const page = (await server.call('GET', '/api/guild', { token: tokens.Arthur })).data
    expect(page.messages.at(-1).text).toBe(`La guilde prend un lieu saint : ${PLACE.name} !`)
  })

  it('la guilde qui le tient le renforce ; une autre doit en vaincre davantage pour le lui prendre', async () => {
    const server = testServer()
    const ours = await players(server, 'Arthur', 'Merlin')
    const theirs = await players(server, 'Gauvain')
    const abc = await server.foundGuild(ours, ABC)
    const tbl = await server.foundGuild(theirs, { ...ABC, name: 'La Table', tag: 'TBL' })
    await wins(server, ours, 'Arthur', COMPANIES)
    // Chaque victoire des Compagnons, qui tiennent le lieu, ajoute une compagnie à vaincre pour les autres.
    await wins(server, ours, 'Merlin', 12)
    await wins(server, theirs, 'Gauvain', COMPANIES + 11)
    expect((await holyOf(server, theirs.Gauvain))[0]).toMatchObject({
      holder: { id: abc },
      reinforcement: 12,
      needed: COMPANIES + 12,
      progress: [{ guild: { id: tbl, tag: 'TBL' }, victories: COMPANIES + 11 }],
    })
    // Une heure plus tard, la dernière : la Table prend le lieu, et la course repart de zéro.
    server.wait(HOUR)
    await wins(server, theirs, 'Gauvain', 1)
    expect((await holyOf(server, theirs.Gauvain))[0]).toMatchObject({
      holder: { id: tbl, takenAt: T0 + HOUR },
      reinforcement: 0,
      needed: COMPANIES,
      progress: [],
    })
    // Les cités des Compagnons le perdent, celles de la Table le gagnent ; les deux guildes l'apprennent.
    expect(linkOf(server, 'Arthur', T0 + HOUR)).toEqual({ techs: {} })
    expect(linkOf(server, 'Gauvain', T0 + HOUR)).toEqual({ techs: {}, places: [SHRINE] })
    const lost = (await server.call('GET', '/api/guild', { token: ours.Merlin })).data
    expect(lost.messages.at(-1).text).toBe(`La Table [TBL] nous a pris un lieu saint : ${PLACE.name}.`)
    // Le renfort s'arrête au double des compagnies.
    await wins(server, theirs, 'Gauvain', 3 * COMPANIES)
    expect((await holyOf(server, ours.Arthur))[0]).toMatchObject({ reinforcement: COMPANIES, needed: 2 * COMPANIES })
  })

  it('hors de toute guilde, ses victoires ne comptent pour personne ; une partie recommencée repart de zéro', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Viviane')
    await wins(server, tokens, 'Viviane', 5)
    expect(await holyOf(server, tokens.Viviane)).toEqual([])
    // Viviane rejoint la guilde d'Arthur : ses victoires d'avant ne comptent pas pour elle.
    const abc = await server.foundGuild({ Arthur: tokens.Arthur }, ABC)
    expect((await server.call('POST', `/api/guilds/${abc}/join`, { token: tokens.Viviane, body: {} })).data.joined).toBe(true)
    await wins(server, tokens, 'Viviane', 2)
    expect((await holyOf(server, tokens.Viviane))[0].progress).toMatchObject([{ guild: { id: abc }, victories: 2 }])
    // Elle recommence sa partie : ce qu'elle avait vaincu avant ne compte pas une seconde fois.
    expect((await server.call('DELETE', '/api/game', { token: tokens.Viviane })).status).toBe(204)
    expect((await server.call('POST', '/api/game', { token: tokens.Viviane, body: { race: 'elves' } })).status).toBe(201)
    await wins(server, tokens, 'Viviane', 3)
    expect((await holyOf(server, tokens.Viviane))[0].progress).toMatchObject([{ guild: { id: abc }, victories: 5 }])
  })

  it('qui rejoint la guilde en profite ; une guilde dissoute rend ses lieux aux gardiens', async () => {
    const server = testServer()
    const tokens = await players(server, 'Arthur', 'Perceval')
    const abc = await server.foundGuild({ Arthur: tokens.Arthur }, ABC)
    await wins(server, tokens, 'Arthur', COMPANIES)
    // Perceval rejoint la guilde : sa cité profite du sanctuaire dès son arrivée.
    server.wait(HOUR)
    expect((await server.call('POST', `/api/guilds/${abc}/join`, { token: tokens.Perceval, body: {} })).data.joined).toBe(true)
    expect(linkOf(server, 'Perceval', T0 + HOUR)).toEqual({ techs: {}, places: [SHRINE] })
    // Une recherche lancée ensuite garde le sanctuaire dans chaque cité, à son heure.
    await server.call('POST', '/api/guild/treasury', { token: tokens.Arthur, body: { resources: guildTechCost(1) } })
    const research = await server.call('POST', '/api/guild/research', { token: tokens.Arthur, body: { tech: GUILD_TECHS[0].id } })
    expect(research.status).toBe(201)
    const ends = T0 + HOUR + guildTechDuration(1)
    expect(linkOf(server, 'Perceval', ends)).toEqual({ techs: { [GUILD_TECHS[0].id]: 1 }, places: [SHRINE] })
    // Dissoute, la guilde rend le sanctuaire à ses gardiens.
    expect((await server.call('DELETE', '/api/guild', { token: tokens.Arthur })).status).toBe(200)
    expect(await holyOf(server, tokens.Arthur)).toEqual([])
    expect(server.store.holy.holding(SHRINE)).toBeNull()
  })
})
