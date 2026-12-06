// Ce que partagent les tests du serveur : un serveur complet en mémoire, et des parties de test.

import { expect } from 'vitest'
import { RESOURCE_IDS, type BuildingId } from '../src/game/config.ts'
import { FOG_CELLS, emptyFog, revealCells } from '../src/game/fog.ts'
import { emptyResources, newGame, type GameState } from '../src/game/rules.ts'
import { createApp } from './app.ts'
import { nameKey } from './auth.ts'
import { openStore } from './db.ts'

export const T0 = Date.UTC(2026, 0, 1)

/** Un serveur complet, avec une base de données en mémoire et une horloge qu'on avance à la main. */
export function testServer(staticDir?: string) {
  const store = openStore(':memory:')
  let time = T0
  // Une empreinte de mot de passe allégée : les tests vont plus vite.
  const app = createApp({ store, clock: () => time, staticDir, hashing: { N: 1024, r: 8, p: 1 } })

  async function call(method: string, path: string, options: { token?: string; body?: unknown } = {}) {
    const { token, body } = options
    const response = await app.request(path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    })
    const text = await response.text()
    const json = response.headers.get('Content-Type')?.includes('json')
    return { status: response.status, data: json && text ? JSON.parse(text) : text, headers: response.headers }
  }

  return {
    store,
    app,
    call,
    wait(ms: number) {
      time += ms
    },
    async register(name = 'Arthur', password = 'excalibur') {
      const { status, data } = await call('POST', '/api/accounts', { body: { name, password } })
      expect(status).toBe(201)
      return data.token as string
    },
    /** Remplace la partie d'un joueur, pour tester sans dépendre de l'équilibrage du jeu. */
    giveGame(name: string, state: GameState) {
      const account = store.findAccount(nameKey(name))
      if (!account) throw new Error(`Pas de compte ${name}`)
      store.saveGame(account.id, state, time)
    },
  }
}

/** Toute la carte explorée : la brume ne cache rien. */
export const ALL_EXPLORED = revealCells(emptyFog(), Array.from({ length: FOG_CELLS }, (_, cell) => cell))

/** Une partie aux ressources illimitées, qui a exploré toute la carte (les tests de la brume en posent une autre). */
export function richGame(levels: Partial<Record<BuildingId, number>> = {}): GameState {
  const game = newGame('humans', T0)
  const resources = emptyResources()
  for (const id of RESOURCE_IDS) resources[id] = 1e9
  return { ...game, resources, levels: { ...game.levels, ...levels }, explored: ALL_EXPLORED }
}
