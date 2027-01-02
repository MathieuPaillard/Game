// Ce que partagent les tests du serveur : un serveur complet en mémoire, des parties de test, des places sur la carte
// et des guildes toutes prêtes.

import type { Context } from 'hono'
import { expect } from 'vitest'
import { MAP_SIZE, RESOURCE_IDS, type Army, type BuildingId, type Point } from '../src/game/config.ts'
import { FOG_CELLS, emptyFog, revealCells } from '../src/game/fog.ts'
import { bandBlocksNear, bossBlocksNear, campBlocksNear, ENCAMPMENTS, GEOGRAPHY, MAP_CENTER } from '../src/game/geography.ts'
import {
  armyOf,
  bandSpot,
  bossSpot,
  campSpot,
  chiefSpot,
  distance,
  emptyResources,
  newGame,
  withCommonMonsters,
  withCommonNodes,
  type GameState,
} from '../src/game/rules.ts'
import { buildable } from '../src/game/territory.ts'
import { createApp } from './app.ts'
import { nameKey } from './auth.ts'
import { openStore, type Store } from './db.ts'

export const T0 = Date.UTC(2026, 0, 1)
export const HOUR = 60 * 60 * 1000

/** Des places de départ voisines, pour les tests entre joueurs : HOME, puis les deux places les plus proches d'elle. */
export const HOME: Point = GEOGRAPHY.starts[Math.floor(GEOGRAPHY.starts.length / 3)]
export const [NEXT_DOOR, FAR] = GEOGRAPHY.starts
  .filter((start) => distance(start, HOME) > 1)
  .sort((a, b) => distance(a, HOME) - distance(b, HOME))

/** Deux guildes ouvertes, à fonder dans les tests. */
export const ABC = { name: 'Les Compagnons', tag: 'ABC', emblem: '🦁', description: 'Pour la gloire.', open: true }
export const LYS = { name: 'Les Lys', tag: 'LYS', emblem: '🌹', description: 'Fidèles.', open: true }

/** Tous les monstres communs, vaincus pour de bon : les armées des tests vont sans mauvaise rencontre. */
function withoutMonsters(store: Store) {
  const spots = [
    ...bandBlocksNear(MAP_CENTER, MAP_SIZE).map(bandSpot),
    ...campBlocksNear(MAP_CENTER, MAP_SIZE).map(campSpot),
    ...bossBlocksNear(MAP_CENTER, MAP_SIZE).map(bossSpot),
    ...ENCAMPMENTS.flatMap((def, index) => def.bands.map((_, i) => chiefSpot(index, i))),
  ]
  store.transaction(() => {
    for (const spot of spots) store.monsters.save({ spot, times: 5e8, dead: true, band: null, renewsAt: null })
  })
}

/**
 * Un serveur complet, avec une base de données en mémoire et une horloge qu'on avance à la main. Sa carte n'a pas de
 * monstres, sauf si le test les demande (`monsters`).
 */
export function testServer({ staticDir, monsters = false }: { staticDir?: string; monsters?: boolean } = {}) {
  const store = openStore(':memory:')
  if (!monsters) withoutMonsters(store)
  let time = T0
  // Chaque requête vient d'une autre adresse, sauf si le test en choisit une (`from`) : les limites ne le gênent pas.
  let visitors = 0
  const address = (c: Context) => c.req.header('X-Test-Address') ?? `visiteur-${++visitors}`
  // Une empreinte de mot de passe allégée : les tests vont plus vite.
  const { app, heart } = createApp({ store, address, clock: () => time, staticDir, hashing: { N: 1024, r: 8, p: 1 } })

  async function call(method: string, path: string, options: { token?: string; body?: unknown; from?: string } = {}) {
    const { token, body, from } = options
    const response = await app.request(path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(from && { 'X-Test-Address': from }),
      },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    })
    const text = await response.text()
    const json = response.headers.get('Content-Type')?.includes('json')
    return { status: response.status, data: json && text ? JSON.parse(text) : text, headers: response.headers }
  }

  async function register(name = 'Arthur', password = 'excalibur') {
    const { status, data } = await call('POST', '/api/accounts', { body: { name, password } })
    expect(status).toBe(201)
    return data.token as string
  }

  /** Le numéro de compte d'un joueur. */
  function accountId(name: string): number {
    const account = store.findAccount(nameKey(name))
    if (!account) throw new Error(`Pas de compte ${name}`)
    return account.id
  }

  /** Remplace la partie d'un joueur, pour tester sans dépendre de l'équilibrage du jeu. */
  function giveGame(name: string, state: GameState) {
    store.saveGame(accountId(name), state, time)
  }

  return {
    store,
    app,
    heart,
    call,
    now: () => time,
    wait(ms: number) {
      time += ms
    },
    register,
    accountId,
    giveGame,

    /** La partie d'un joueur, telle que le serveur l'a enregistrée. */
    savedGame(name: string): GameState {
      return store.loadGame(accountId(name))!
    },

    /** Ces joueurs, inscrits dans cet ordre, chacun avec sa partie. Renvoie leurs jetons. */
    async players(games: Record<string, GameState>): Promise<Record<string, string>> {
      const tokens: Record<string, string> = {}
      for (const [name, game] of Object.entries(games)) {
        tokens[name] = await register(name)
        giveGame(name, game)
      }
      return tokens
    },

    /** Le premier de ces joueurs fonde cette guilde (ouverte), que les autres rejoignent. Renvoie son numéro. */
    async foundGuild(tokens: Record<string, string>, guild: object): Promise<number> {
      const [founder, ...others] = Object.values(tokens)
      expect((await call('POST', '/api/guilds', { token: founder, body: guild })).status).toBe(201)
      const id = (await call('GET', '/api/guild', { token: founder })).data.guild.id as number
      for (const token of others) {
        expect((await call('POST', `/api/guilds/${id}/join`, { token, body: {} })).data.joined).toBe(true)
      }
      return id
    },

    /** Les messages de la discussion de cette guilde, les plus récents à la fin. */
    chat(guild: number): string[] {
      return store.guilds.messagesAfter(guild, 0, 1000).map((message) => message.text)
    },
  }
}

export type TestServer = ReturnType<typeof testServer>

/** Toute la carte explorée : la brume ne cache rien. */
export const ALL_EXPLORED = revealCells(
  emptyFog(),
  Array.from({ length: FOG_CELLS }, (_, cell) => cell),
)

/** Ni bande, ni camp : le serveur donnera ceux de tous les joueurs. */
const NO_MONSTERS = { bands: [], camps: [], gone: [], encampments: {}, blows: [] }

/** Une partie en ligne aux ressources illimitées (ses gisements et ses monstres sont ceux du serveur), qui a exploré toute la carte (les tests de la brume en posent une autre). */
export function richGame(levels: Partial<Record<BuildingId, number>> = {}): GameState {
  const game = withCommonMonsters(withCommonNodes(newGame('humans', T0), []), NO_MONSTERS)
  const resources = emptyResources()
  for (const id of RESOURCE_IDS) resources[id] = 1e9
  return { ...game, resources, levels: { ...game.levels, ...levels }, explored: ALL_EXPLORED }
}

/** Une telle partie, sa cité à cette place, avec ces troupes. */
export function cityAt(place: Point, troops: Partial<Army> = {}, levels: Partial<Record<BuildingId, number>> = {}): GameState {
  return { ...richGame(levels), city: { ...place }, troops: armyOf(troops) }
}

/** Le premier endroit où l'on peut bâtir autour de `center`, entre ces distances (en cercles de plus en plus grands). */
export function spotNear(center: Point, from: number, to: number, step = 20): Point {
  for (let radius = from; radius <= to; radius += step) {
    for (let i = 0; i < 32; i++) {
      const angle = (i / 32) * 2 * Math.PI
      const point = { x: Math.round(center.x + radius * Math.cos(angle)), y: Math.round(center.y + radius * Math.sin(angle)) }
      if (buildable(point)) return point
    }
  }
  throw new Error('Aucun endroit où bâtir')
}
