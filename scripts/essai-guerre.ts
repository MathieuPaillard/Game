// Prépare deux comptes voisins sur le serveur local, pour essayer tout de suite les attaques entre joueurs (il faut le
// Château 10, des jours de jeu) : Arthur (humains), avec une grosse armée et Ysolde, et Morgane (elfes), avec ses
// Remparts, un Hôpital, un Entrepôt, une garnison et un dragon. Le mot de passe des deux : motdepasse-royal.
//
// Usage : lancer le serveur (`npm run server`), puis, dans un autre terminal, `npm run essai-guerre`. Ensuite, ouvrir le
// jeu (`npm run dev`) : se connecter en Arthur, et en Morgane dans une fenêtre de navigation privée (chaque fenêtre garde
// sa session). Arthur touche la cité de Morgane, sur la grande carte, pour l'attaquer.
// Réglages : SERVER_URL (http://localhost:3000 par défaut) et DATABASE_FILE (data/royaume.db), comme le serveur.
//
// Un compte qui existe déjà garde sa partie si son mot de passe n'est pas celui-ci : le script s'arrête sans rien changer.

import { openStore } from '../server/db.ts'
import { nameKey } from '../server/auth.ts'
import { dragonXpForLevel, marchDuration, type GameState } from '../src/game/rules.ts'
import { restoreState } from '../src/game/save.ts'

const SERVER = process.env.SERVER_URL || 'http://localhost:3000'
const DATABASE = process.env.DATABASE_FILE || 'data/royaume.db'
const PASSWORD = 'motdepasse-royal'

async function call(method: string, path: string, token: string | null, body?: object): Promise<{ status: number; data: any }> {
  const response = await fetch(SERVER + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  return { status: response.status, data: await response.json().catch(() => null) }
}

/** Le jeton d'un compte : créé s'il n'existe pas, sinon on s'y connecte (avec le mot de passe des essais). */
async function enter(name: string): Promise<string> {
  const created = await call('POST', '/api/accounts', null, { name, password: PASSWORD })
  if (created.status === 201) return created.data.token
  const opened = await call('POST', '/api/sessions', null, { name, password: PASSWORD })
  if (opened.status !== 200) throw new Error(`Le compte ${name} existe déjà avec un autre mot de passe : rien n’a été changé.`)
  return opened.data.token
}

const health = await call('GET', '/api/health', null).catch(() => null)
if (!health || health.status !== 200) {
  console.error(`Le serveur ne répond pas à ${SERVER} : lance d’abord « npm run server ».`)
  process.exit(1)
}

const tokens: Record<string, string> = {}
for (const [name, race] of [['Arthur', 'humans'], ['Morgane', 'elves']]) {
  tokens[name] = await enter(name)
  // Une partie neuve, si le compte n'en a pas : le serveur lui donne une place, près du dernier arrivé.
  await call('POST', '/api/game', tokens[name], { race })
}

const store = openStore(DATABASE)
function change(name: string, edit: (game: GameState) => GameState): GameState {
  const account = store.findAccount(nameKey(name))!
  const game = edit(restoreState(store.loadGame(account.id))!)
  store.saveGame(account.id, game, Date.now())
  return game
}
const arthur = change('Arthur', (game) => ({
  ...game,
  resources: { food: 2e6, wood: 2e6, stone: 2e6, gold: 2e6, mana: 2e6 },
  levels: { ...game.levels, castle: 12, barracks: 10, farm: 12, sawmill: 10, quarry: 10, academy: 10 },
  troops: { ...game.troops, warrior: 3000, archer: 1500, rider: 600, mage: 200 },
}))
change('Morgane', (game) => ({
  ...game,
  resources: { food: 400_000, wood: 300_000, stone: 250_000, gold: 120_000, mana: 60_000 },
  levels: { ...game.levels, castle: 11, walls: 8, hospital: 6, warehouse: 4, farm: 11, dragonRoost: 4 },
  troops: { ...game.troops, warrior: 700, archer: 500, mage: 120, druid: 60 },
  dragon: { stage: 'grown', hatchAt: null, xp: dragonXpForLevel(4), restUntil: null, nature: 'frost' },
}))
store.close()
// Ysolde mène l'armée d'Arthur (si elle n'est pas déjà recrutée).
await call('POST', '/api/game/actions', tokens.Arthur, { type: 'recruit', hero: 'ysolde' })

const world = await call('GET', '/api/world', tokens.Arthur)
const morgane = (world.data?.cities ?? []).find((city: { name: string }) => city.name === 'Morgane')
console.log('Arthur et Morgane sont prêts (mot de passe : motdepasse-royal).')
if (morgane) {
  const seconds = Math.round(marchDuration(arthur, arthur.city, morgane) / 1000)
  console.log(`La cité de Morgane est à ${seconds} s de marche de celle d’Arthur : connecte-toi en Arthur, et touche-la sur la grande carte.`)
} else {
  console.log('Arthur ne voit pas la cité de Morgane sur sa carte : elles sont trop loin l’une de l’autre.')
}
