import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { CITY_PLOTS } from '../src/game/layout.ts'
import { RAID_SPEED, type Point } from '../src/game/config.ts'
import { GEOGRAPHY, freeStart, levelOf, placeKey, raidGatesAround } from '../src/game/geography.ts'
import {
  armyOf,
  armySize,
  cityPower,
  distance,
  getBuilding,
  newGame,
  withCommonMonsters,
  withCommonNodes,
  startMarch,
  upgradeDuration,
  type Band,
  type GameState,
} from '../src/game/rules.ts'
import type { Neighbour } from '../src/game/views.ts'
import { LOGIN_LOCK_MS, LOGIN_MAX_FAILURES, SESSION_IDLE_MS } from './app.ts'
import { ABC, richGame, spotNear, T0, testServer } from './testServer.ts'

// Des armées de toute taille : la limite de commandement a ses propres tests (command.test.ts).
vi.mock('../src/game/config.ts', async (original) => (await import('../src/game/testCommand.ts')).withoutCommandLimit(await original()))

describe('les comptes', () => {
  it('crée un compte, puis s’y connecte', async () => {
    const server = testServer()
    const created = await server.call('POST', '/api/accounts', { body: { name: 'Arthur', password: 'excalibur' } })
    expect(created.status).toBe(201)
    expect(created.data.player).toEqual({ name: 'Arthur' })

    const login = await server.call('POST', '/api/sessions', { body: { name: 'arthur', password: 'excalibur' } })
    expect(login.status).toBe(200)
    expect(login.data.player).toEqual({ name: 'Arthur' })
    expect(login.data.token).not.toBe(created.data.token)

    for (const token of [created.data.token, login.data.token]) {
      expect((await server.call('GET', '/api/game', { token })).status).toBe(200)
    }
  })

  it('refuse un nom déjà pris, même écrit autrement', async () => {
    const server = testServer()
    await server.register('Arthur')
    for (const name of ['Arthur', 'arthur', '  ARTHUR ']) {
      const response = await server.call('POST', '/api/accounts', { body: { name, password: 'autre-mot-de-passe' } })
      expect(response).toMatchObject({ status: 409, data: { error: 'Ce nom est déjà pris.' } })
    }
  })

  it('vérifie le nom et le mot de passe', async () => {
    const server = testServer()
    const refused = [
      { name: 'Al', password: 'excalibur' },
      { name: 'Un nom beaucoup trop long', password: 'excalibur' },
      { name: '<script>', password: 'excalibur' },
      { name: '-Arthur-', password: 'excalibur' },
      { name: 'Arthur', password: 'court' },
      { name: 42, password: 'excalibur' },
      {},
    ]
    for (const body of refused) {
      const response = await server.call('POST', '/api/accounts', { body })
      expect(response.status, JSON.stringify(body)).toBe(400)
      expect(response.data.error).toEqual(expect.any(String))
    }
    // Les espaces en trop disparaissent ; les accents et les apostrophes sont permis.
    const created = await server.call('POST', '/api/accounts', {
      body: { name: '  Éléonore   d’Avalon ', password: 'excalibur' },
    })
    expect(created).toMatchObject({ status: 201, data: { player: { name: 'Éléonore d’Avalon' } } })
  })

  it('ne garde jamais un mot de passe en clair', async () => {
    const server = testServer()
    await server.register('Arthur', 'excalibur')
    const hash = server.store.findAccount('arthur')?.passwordHash ?? ''
    expect(hash).toMatch(/^scrypt\$/)
    expect(hash).not.toContain('excalibur')
  })

  it('refuse un mauvais mot de passe, ou un nom inconnu', async () => {
    const server = testServer()
    await server.register('Arthur', 'excalibur')
    for (const body of [
      { name: 'Arthur', password: 'mauvais-mot' },
      { name: 'Lancelot', password: 'excalibur' },
    ]) {
      const response = await server.call('POST', '/api/sessions', { body })
      expect(response).toMatchObject({ status: 401, data: { error: 'Nom ou mot de passe incorrect.' } })
    }
  })

  it('fait patienter qui essaie de deviner un mot de passe', async () => {
    const server = testServer()
    await server.register('Arthur', 'excalibur')
    const attempt = (password: string) => server.call('POST', '/api/sessions', { from: 'intrus', body: { name: 'Arthur', password } })
    for (let i = 0; i < LOGIN_MAX_FAILURES; i++) expect((await attempt(`essai-${i}`)).status).toBe(401)
    // Même le bon mot de passe doit attendre.
    expect((await attempt('excalibur')).status).toBe(429)
    server.wait(LOGIN_LOCK_MS)
    expect((await attempt('excalibur')).status).toBe(200)
  })

  it('compte les essais envoyés tous en même temps', async () => {
    const server = testServer()
    await server.register('Arthur', 'excalibur')
    const attempts = Array.from({ length: 3 * LOGIN_MAX_FAILURES }, (_, i) =>
      server.call('POST', '/api/sessions', { from: 'intrus', body: { name: 'Arthur', password: i === 25 ? 'excalibur' : `essai-${i}` } }),
    )
    const statuses = (await Promise.all(attempts)).map((response) => response.status)
    // Seuls les dix premiers essais sont vérifiés : le bon mot de passe, envoyé plus tard, attend son tour.
    expect(statuses.filter((status) => status === 401)).toHaveLength(LOGIN_MAX_FAILURES)
    expect(statuses.filter((status) => status === 429)).toHaveLength(2 * LOGIN_MAX_FAILURES)
  })

  it('ne retient pas les essais pour des noms sans compte, et refuse vite un nom déjà pris', async () => {
    const server = testServer()
    await server.register('Arthur', 'excalibur')
    for (let i = 0; i < 2 * LOGIN_MAX_FAILURES; i++) {
      expect((await server.call('POST', '/api/sessions', { body: { name: 'Lancelot', password: `essai-${i}` } })).status).toBe(401)
    }
    expect((await server.call('POST', '/api/accounts', { body: { name: 'arthur', password: 'autre mot de passe' } })).status).toBe(409)
  })

  it('n’accepte que du JSON', async () => {
    const server = testServer()
    const response = await server.app.request('/api/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ name: 'Arthur', password: 'excalibur' }),
    })
    expect(response.status).toBe(415)
  })

  it('réserve la partie aux joueurs connectés', async () => {
    const server = testServer()
    expect((await server.call('GET', '/api/game')).status).toBe(401)
    expect((await server.call('GET', '/api/game', { token: 'jeton-invente' })).status).toBe(401)
    expect((await server.call('POST', '/api/game', { body: { race: 'elves' } })).status).toBe(401)
    expect((await server.call('POST', '/api/game/actions', { body: { type: 'upgrade', building: 'farm' } })).status).toBe(401)
  })

  it('se déconnecter rend le jeton inutilisable', async () => {
    const server = testServer()
    const token = await server.register()
    expect((await server.call('DELETE', '/api/sessions/current', { token })).status).toBe(204)
    expect((await server.call('GET', '/api/game', { token })).status).toBe(401)
  })

  it('oublie une session qui ne sert plus pendant 30 jours', async () => {
    const server = testServer()
    const token = await server.register()
    // Une session qui sert reste ouverte…
    server.wait(SESSION_IDLE_MS - 1000)
    expect((await server.call('GET', '/api/game', { token })).status).toBe(200)
    server.wait(SESSION_IDLE_MS - 1000)
    expect((await server.call('GET', '/api/game', { token })).status).toBe(200)
    // … mais pas une session oubliée.
    server.wait(SESSION_IDLE_MS + 1000)
    expect((await server.call('GET', '/api/game', { token })).status).toBe(401)
  })
})

describe('la partie', () => {
  it('commence avec la race choisie, une seule fois', async () => {
    const server = testServer()
    const token = await server.register()
    expect((await server.call('GET', '/api/game', { token })).data).toMatchObject({
      player: { name: 'Arthur' },
      game: null,
      now: T0,
    })
    expect((await server.call('POST', '/api/game', { token, body: { race: 'dragons' } })).status).toBe(400)

    const started = await server.call('POST', '/api/game', { token, body: { race: 'elves' } })
    expect(started.status).toBe(201)
    // Sa cité prend la place libre que lui donne le monde partagé.
    // Ses gisements et ses monstres sont ceux de tous les joueurs (commons.test.ts, monsters.test.ts).
    const { nodes, bands, camps, encampments } = started.data.game
    expect(nodes.length).toBeGreaterThan(20)
    expect(bands).toEqual([])
    const alone = withCommonNodes(newGame('elves', T0, T0, freeStart(new Set(), T0)!), nodes)
    expect(started.data.game).toEqual({ ...withCommonMonsters(alone, { bands, camps, gone: [], encampments, blows: [] }), seenAt: T0 })
    expect((await server.call('POST', '/api/game', { token, body: { race: 'orcs' } })).status).toBe(409)
    expect((await server.call('GET', '/api/game', { token })).data.game.race).toBe('elves')
  })

  it('applique les ordres avec les règles du jeu', async () => {
    const server = testServer()
    const token = await server.register()
    server.giveGame('Arthur', richGame({ castle: 3 }))
    const upgrade = { type: 'upgrade', building: 'farm' }

    const first = await server.call('POST', '/api/game/actions', { token, body: upgrade })
    expect(first.status).toBe(200)
    expect(first.data).toMatchObject({ ok: true, now: T0, game: { constructions: [{ building: 'farm', targetLevel: 2 }] } })

    // Un second chantier est refusé, avec la raison donnée par les règles.
    const second = await server.call('POST', '/api/game/actions', { token, body: { type: 'upgrade', building: 'quarry' } })
    expect(second.data).toMatchObject({ ok: false, reason: 'Un chantier est déjà en cours' })
    expect(second.data.game.constructions.map((c: { building: string }) => c.building)).toEqual(['farm'])

    // Le temps passe sur le serveur : le chantier se termine, même sans personne.
    server.wait(upgradeDuration(first.data.game, getBuilding('farm'), 2))
    const third = await server.call('POST', '/api/game/actions', { token, body: { type: 'upgrade', building: 'quarry' } })
    expect(third.data.ok).toBe(true)
    expect(third.data.game.levels.farm).toBe(2)
  })

  it('garde la place choisie pour un bâtiment, et refuse celle d’un autre', async () => {
    const server = testServer()
    const token = await server.register()
    server.giveGame('Arthur', richGame())
    const act = (at: { x: number; y: number }) =>
      server.call('POST', '/api/game/actions', { token, body: { type: 'arrange', building: 'hospital', ...at } })

    expect((await act({ x: 760, y: 425 })).data).toMatchObject({ ok: true, game: { plots: { hospital: { x: 760, y: 425 } } } })
    expect((await act(CITY_PLOTS.farm)).data.ok).toBe(false)
    expect((await server.call('GET', '/api/game', { token })).data.game.plots).toEqual({ hospital: { x: 760, y: 425 } })
  })

  it('envoie une armée attaquer une bande de monstres', async () => {
    const server = testServer({ monsters: true })
    const token = await server.register()
    server.giveGame('Arthur', { ...richGame(), troops: armyOf({ warrior: 50 }) })
    await server.call('GET', '/api/game', { token })
    const [band] = server.savedGame('Arthur').bands
    const attack = { type: 'march', target: { type: 'band', band: band.id }, troops: { warrior: 20 } }
    const response = await server.call('POST', '/api/game/actions', { token, body: attack })
    expect(response.data.ok).toBe(true)
    const sent = response.data.game.armies[0]
    expect(sent).toMatchObject({ order: { type: 'band', band: band.id }, status: 'marching', troops: { warrior: 20 } })

    // Un nouvel ordre pour l'armée dehors : rentrer à la cité.
    const recall = { type: 'order', army: sent.id, target: { type: 'city' } }
    const recalled = await server.call('POST', '/api/game/actions', { token, body: recall })
    expect(recalled.data.ok).toBe(true)
    expect(recalled.data.game.armies[0].order).toEqual({ type: 'city' })
    // Une bande qui n'existe pas : l'ordre est refusé par les règles.
    const ghost = { ...attack, target: { type: 'band', band: 999 } }
    const refused = await server.call('POST', '/api/game/actions', { token, body: ghost })
    expect(refused.data).toMatchObject({ ok: false, reason: 'Cette bande n’est plus là' })
  })

  it('recrute un héros, lui fait apprendre un talent, puis l’envoie mener une armée', async () => {
    const server = testServer()
    const token = await server.register()
    const game = richGame({ castle: 5 })
    // Deux armées possibles : la seconde est refusée à cause du héros, pas faute de place.
    const techs = { ...game.techs, command: 1 }
    server.giveGame('Arthur', { ...game, techs, troops: armyOf({ warrior: 30 }) })
    const act = (body: unknown) => server.call('POST', '/api/game/actions', { token, body })

    expect((await act({ type: 'recruit', hero: 'ysolde' })).data.game.heroes).toEqual([
      {
        id: 'ysolde',
        level: 1,
        xp: 0,
        talents: {},
        attributes: { strength: 0, agility: 0, spirit: 0, vigor: 0 },
        restUntil: null,
        equipment: {},
        formation: null,
        trophies: [],
      },
    ])
    const talent = (id: string) => act({ type: 'talent', hero: 'ysolde', talent: id })
    // Le serveur vérifie l'arbre : un talent verrouillé, celui d'un autre héros, puis un point de trop sont refusés.
    expect((await talent('rally')).data.reason).toBe('Complète d’abord « Lances dressées »')
    expect((await talent('lightning')).status).toBe(400)
    expect((await talent('spears')).data.game.heroes[0].talents).toEqual({ spears: 1 })
    expect((await talent('spears')).data.reason).toBe('Aucun point de talent : le héros doit gagner un niveau')
    // Un point d'attribut : le niveau 1 en donne trois.
    const vigor = await act({ type: 'attribute', hero: 'ysolde', attribute: 'vigor' })
    expect(vigor.data.game.heroes[0].attributes).toMatchObject({ vigor: 1, strength: 0 })
    expect((await act({ type: 'attribute', hero: 'ysolde', attribute: 'luck' })).status).toBe(400)
    const march = { type: 'march', target: { type: 'point', ...spotNear(game.city, 300, 500) }, troops: { warrior: 10 }, hero: 'ysolde' }
    const sent = await act(march)
    expect(sent.data.ok).toBe(true)
    expect(sent.data.game.armies[0].hero).toBe('ysolde')
    // Le même héros ne peut pas mener deux armées.
    expect((await act(march)).data).toMatchObject({ ok: false, reason: 'Ysolde de Valcourt mène déjà une armée' })
  })

  it('fait assiéger la cité par un raid, même sans personne, et garde les troupes aux remparts', async () => {
    const server = testServer()
    const token = await server.register()
    // Un raid à une seconde des portes, assez fort pour que le siège dure un moment.
    const game = richGame({ castle: 4, walls: 2 })
    const home = raidGatesAround(game.city)[0]
    const raid: Band = {
      id: 900,
      kind: 'trolls',
      level: 2,
      home,
      monsters: { troll: 72 },
      phase: distance(home, game.city) - RAID_SPEED,
      since: T0,
      direction: 1,
      raid: true,
      encampment: null,
      still: false,
      chase: null,
      regroupUntil: null,
      goal: { ...game.city },
      mana: { points: {}, at: T0 },
      invasion: null,
      assault: false,
      growth: 1,
    }
    // Des archers avec les guerriers : au corps à corps, seul le premier rang se bat, mais tous les archers tirent.
    server.giveGame('Arthur', { ...game, bands: [raid], nextBandAt: null, troops: armyOf({ warrior: 500, archer: 500 }) })
    const march = { type: 'march', target: { type: 'point', ...spotNear(game.city, 300, 500) }, troops: { warrior: 10 } }

    server.wait(5000)
    const besieged = await server.call('POST', '/api/game/actions', { token, body: march })
    expect(besieged.data).toMatchObject({ ok: false, reason: 'La cité est assiégée : tes troupes défendent les remparts' })
    expect(besieged.data.game.battles[0]).toMatchObject({ allies: [{ army: null, siege: { guards: 16 } }], foes: [{ band: 900 }] })

    // Le siège se termine sur le serveur, et les troupes peuvent de nouveau sortir.
    server.wait(10 * 60 * 1000)
    const after = await server.call('POST', '/api/game/actions', { token, body: march })
    expect(after.data.ok).toBe(true)
    expect(after.data.game.reports[0]).toMatchObject({ army: null, outcome: 'victory', siege: { guards: 16 } })
    expect(after.data.game.stats.raidsRepelled).toBe(1)
  })

  it('un plan de marche se donne en ligne, et le serveur le suit pendant l’absence du joueur', async () => {
    const server = testServer()
    const token = await server.register()
    const game = richGame()
    server.giveGame('Arthur', { ...game, bands: [], nodes: [], camps: [], nextBandAt: null, troops: armyOf({ warrior: 10 }) })
    const to = (dx: number) => ({ type: 'point', x: game.city.x + dx, y: game.city.y })
    const order = (body: object) => server.call('POST', '/api/game/actions', { token, body })
    const sent = await order({ type: 'march', target: to(30), troops: { warrior: 10 } })
    const army = sent.data.game.armies[0].id
    const steps = [to(60), { type: 'city' }]
    const planned = await order({ type: 'plan', army, steps })
    expect(planned.data).toMatchObject({ ok: true, game: { armies: [{ order: to(30), plan: steps }] } })
    expect((await order({ type: 'plan', army, steps: [{ type: 'city' }, to(60)] })).data.ok).toBe(false)
    server.wait(60_000)
    const back = await server.call('GET', '/api/game', { token })
    // La partie revient telle qu'à la dernière visite ; avancée, l'armée a suivi son plan et est rentrée.
    expect(back.data.game.armies).toHaveLength(1)
    const now = await order({ type: 'dismiss', troops: { warrior: 1 } })
    expect(now.data).toMatchObject({ ok: true, game: { armies: [], troops: { warrior: 9 } } })
  })

  it('refuse les ordres mal formés', async () => {
    const server = testServer()
    const token = await server.register()
    server.giveGame('Arthur', richGame({ castle: 5 }))
    for (const body of [{ type: 'upgrade', building: 'dragonTower' }, { type: 'cheat' }, '{pas du json', '']) {
      const response = await server.call('POST', '/api/game/actions', { token, body })
      expect(response.status, JSON.stringify(body)).toBe(400)
    }
    const huge = { type: 'upgrade', building: 'farm', padding: 'x'.repeat(20_000) }
    expect((await server.call('POST', '/api/game/actions', { token, body: huge })).status).toBe(413)
  })

  it('ne se laisse pas dicter la partie', async () => {
    const server = testServer()
    const token = await server.register()
    await server.call('POST', '/api/game', { token, body: { race: 'humans' } })
    // Des champs ajoutés à l'ordre pour se donner de l'or : ils sont ignorés.
    const forged = { type: 'upgrade', building: 'castle', resources: { gold: 1e9 }, levels: { castle: 10 } }
    const response = await server.call('POST', '/api/game/actions', { token, body: forged })
    const game = response.data.game as GameState
    expect(game.levels.castle).toBe(1)
    expect(game.resources.gold).toBeLessThan(newGame('humans', T0).resources.gold + 1)
  })

  it('renvoie la partie de la dernière visite, et retient la nouvelle', async () => {
    const server = testServer()
    const token = await server.register()
    await server.call('POST', '/api/game', { token, body: { race: 'humans' } })
    const hour = 60 * 60 * 1000
    server.wait(hour)
    const first = await server.call('GET', '/api/game', { token })
    expect(first.data.game.updatedAt).toBe(T0)
    expect(first.data.now).toBe(T0 + hour)
    server.wait(hour)
    const second = await server.call('GET', '/api/game', { token })
    expect(second.data.game.updatedAt).toBe(T0 + hour)
  })

  it('efface la partie pour recommencer', async () => {
    const server = testServer()
    const token = await server.register()
    await server.call('POST', '/api/game', { token, body: { race: 'humans' } })
    expect((await server.call('DELETE', '/api/game', { token })).status).toBe(204)
    expect((await server.call('GET', '/api/game', { token })).data.game).toBeNull()
    expect((await server.call('POST', '/api/game', { token, body: { race: 'dwarves' } })).status).toBe(201)
  })

  it('donne à chaque joueur sa propre partie', async () => {
    const server = testServer()
    const arthur = await server.register('Arthur')
    const morgane = await server.register('Morgane')
    await server.call('POST', '/api/game', { token: arthur, body: { race: 'humans' } })
    await server.call('POST', '/api/game', { token: morgane, body: { race: 'elves' } })
    await server.call('POST', '/api/game/actions', { token: arthur, body: { type: 'upgrade', building: 'castle' } })
    expect((await server.call('GET', '/api/game', { token: arthur })).data.game.constructions).toHaveLength(1)
    expect((await server.call('GET', '/api/game', { token: morgane })).data.game).toMatchObject({
      race: 'elves',
      constructions: [],
    })
  })
})

describe('le monde partagé', () => {
  it('chaque nouvelle cité prend une place libre, là où les monstres sont les plus faibles', async () => {
    const server = testServer()
    const places: string[] = []
    for (const name of ['Arthur', 'Merlin', 'Viviane', 'Perceval']) {
      const token = await server.register(name)
      const started = await server.call('POST', '/api/game', { token, body: { race: 'humans' } })
      const city = started.data.game.city
      expect(GEOGRAPHY.starts.some((start) => placeKey(start) === placeKey(city))).toBe(true)
      expect(levelOf(city)).toBe(1)
      places.push(placeKey(city))
    }
    expect(new Set(places).size).toBe(places.length)
  })

  it('chaque nouveau joueur arrive à côté du dernier arrivé : le bord se remplit de proche en proche', async () => {
    const server = testServer()
    const taken = new Set<string>()
    let last: Point | null = null
    for (const name of ['Arthur', 'Merlin', 'Viviane']) {
      const token = await server.register(name)
      const city = (await server.call('POST', '/api/game', { token, body: { race: 'humans' } })).data.game.city as Point
      // Le premier a une place tirée au hasard ; les suivants, la place libre la plus proche du précédent.
      if (last) expect(city).toEqual(freeStart(taken, 0, last))
      taken.add(placeKey(city))
      last = city
    }
  })

  it('deux cités ne partagent pas une place : la plus récente en reçoit une autre, et ses armées rentrent', async () => {
    const server = testServer()
    const arthur = await server.register('Arthur')
    const merlin = await server.register('Merlin')
    // Deux parties d'avant le monde partagé, à la même place ; celle de Merlin a une armée dehors.
    const game = { ...richGame({ castle: 3 }), troops: armyOf({ warrior: 50 }) }
    const out = startMarch(game, { type: 'point', x: game.city.x + 200, y: game.city.y }, armyOf({ warrior: 30 }), T0)
    server.giveGame('Arthur', game)
    server.giveGame('Merlin', out)
    const kept = (await server.call('GET', '/api/game', { token: arthur })).data.game as GameState
    expect(kept.city).toEqual(game.city)
    const moved = (await server.call('GET', '/api/game', { token: merlin })).data.game as GameState
    expect(placeKey(moved.city)).not.toBe(placeKey(game.city))
    expect(GEOGRAPHY.starts.some((start) => placeKey(start) === placeKey(moved.city))).toBe(true)
    // Ses armées sont rentrées avec leurs troupes ; le reste n'a pas bougé.
    expect(moved.armies).toEqual([])
    expect(armySize(moved.troops)).toBe(50)
    expect(moved.levels).toEqual(out.levels)
    // Une fois partie, elle garde sa nouvelle place.
    const again = (await server.call('GET', '/api/game', { token: merlin })).data.game as GameState
    expect(again.city).toEqual(moved.city)
  })

  it('chaque joueur voit les cités de ses voisins, avec leur Château et leur guilde', async () => {
    const server = testServer()
    const tokens: Record<string, string> = {}
    for (const name of ['Arthur', 'Merlin', 'Viviane']) {
      tokens[name] = await server.register(name)
      await server.call('POST', '/api/game', { token: tokens[name], body: { race: 'humans' } })
    }
    // Merlin agrandit son Château et fonde une guilde.
    const merlin = (await server.call('GET', '/api/game', { token: tokens.Merlin })).data.game as GameState
    server.giveGame('Merlin', { ...merlin, resources: { ...merlin.resources, gold: 1e6 }, levels: { ...merlin.levels, castle: 5 } })
    await server.foundGuild({ Merlin: tokens.Merlin }, ABC)

    const seen = await server.call('GET', '/api/world', { token: tokens.Arthur })
    expect(seen.status).toBe(200)
    const cities = seen.data.cities as Neighbour[]
    // Pas la sienne : celles des autres, chacune à sa place.
    expect(cities.map((city) => city.name).sort()).toEqual(['Merlin', 'Viviane'])
    expect(cities.find((city) => city.name === 'Merlin')).toMatchObject({
      x: merlin.city.x,
      y: merlin.city.y,
      castle: 5,
      race: merlin.race,
      guild: { name: 'Les Compagnons', tag: 'ABC', emblem: '🦁' },
    })
    expect(cities.find((city) => city.name === 'Viviane')?.guild).toBeNull()
    expect((await server.call('GET', '/api/world')).status).toBe(401)
  })

  it('la puissance d’une cité voisine ne dit que ses bâtiments et ses recherches, jamais ses troupes', async () => {
    const server = testServer()
    const { Arthur } = await server.players({ Arthur: richGame({ castle: 3 }), Merlin: richGame({ castle: 5 }) })
    const game = server.savedGame('Merlin')
    const power = async () => {
      const seen = await server.call('GET', '/api/world', { token: Arthur })
      return (seen.data.cities as Neighbour[]).find((city) => city.name === 'Merlin')?.power
    }
    const before = await power()
    expect(before).toBe(cityPower(game))
    server.giveGame('Merlin', { ...game, troops: armyOf({ warrior: 5000 }) })
    expect(await power()).toBe(before)
    server.giveGame('Merlin', { ...game, levels: { ...game.levels, castle: 6 } })
    expect(await power()).toBeGreaterThan(before!)
  })
})

describe('le reste', () => {
  it('répond en JSON aux adresses inconnues', async () => {
    const response = await testServer().call('GET', '/api/tresor')
    expect(response).toMatchObject({ status: 404, data: { error: expect.any(String) } })
  })

  it('envoie les fichiers du jeu construit', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'royaume-'))
    mkdirSync(join(dir, 'assets'))
    writeFileSync(join(dir, 'index.html'), '<!doctype html><title>Royaume</title>')
    writeFileSync(join(dir, 'assets', 'jeu-1234.js'), 'console.log("royaume")')
    const server = testServer({ staticDir: dir })

    const page = await server.call('GET', '/')
    expect(page.status).toBe(200)
    expect(page.data).toContain('<title>Royaume</title>')
    expect(page.headers.get('Cache-Control')).toBe('no-cache')
    const script = await server.call('GET', '/assets/jeu-1234.js')
    expect(script.headers.get('Cache-Control')).toContain('immutable')
    expect((await server.call('GET', '/../package.json')).status).toBe(404)
    expect((await server.call('GET', '/%2e%2e/package.json')).status).toBe(404)
  })
})
