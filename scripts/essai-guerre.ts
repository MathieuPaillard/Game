// Prépare deux comptes voisins sur le serveur local, pour essayer tout de suite les attaques entre joueurs, les
// garnisons et les éclaireurs (il faut le Château 10, des jours de jeu) : Arthur (humains), avec une grosse armée,
// Ysolde, Garrok et un Relais des éclaireurs (deux éclaireurs), et Morgane (elfes), avec ses Remparts, un Hôpital, un Entrepôt,
// une garnison, un dragon et un éclaireur. Morgane a fondé les Lys [LYS], qui ont un fort et une tour entre les deux
// cités ; une armée de Morgane garde la tour. Le mot de passe des deux : motdepasse-royal.
//
// Usage : lancer le serveur (`npm run server`), puis, dans un autre terminal, `npm run essai-guerre`. Ensuite, ouvrir le
// jeu (`npm run dev`) : se connecter en Arthur, et en Morgane dans une fenêtre de navigation privée (chaque fenêtre garde
// sa session). Arthur touche la cité de Morgane, sur la grande carte, pour l'espionner ou l'attaquer ; ou la tour des
// Lys (puis leur fort, une fois la tour abattue). Toucher le sol, même sous la brume, y envoie un éclaireur.
// Réglages : SERVER_URL (http://127.0.0.1:3000 par défaut) et DATABASE_FILE (data/royaume.db), comme le serveur.
//
// Un compte qui existe déjà garde sa partie si son mot de passe n'est pas celui-ci : le script s'arrête sans rien changer.

import { openStore } from '../server/db.ts'
import { nameKey } from '../server/auth.ts'
import type { HeroId } from '../src/game/config.ts'
import { dragonXpForLevel, marchDuration, noAttributes, type GameState, type Hero } from '../src/game/rules.ts'
import { nearestBuildable } from '../src/game/territory.ts'

const SERVER = process.env.SERVER_URL || 'http://127.0.0.1:3000'
const DATABASE = process.env.DATABASE_FILE || 'data/royaume.db'
const PASSWORD = 'motdepasse-royal'

// Les réponses de l'API, lues telles quelles : ce script d'essai n'en vérifie pas la forme.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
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
for (const [name, race] of [
  ['Arthur', 'humans'],
  ['Morgane', 'elves'],
]) {
  tokens[name] = await enter(name)
  // Une partie neuve, si le compte n'en a pas : le serveur lui donne une place, près du dernier arrivé.
  await call('POST', '/api/game', tokens[name], { race })
}

const store = openStore(DATABASE)
function change(name: string, edit: (game: GameState) => GameState): GameState {
  const account = store.findAccount(nameKey(name))!
  const game = edit(store.loadGame(account.id)!)
  store.saveGame(account.id, game, Date.now())
  return game
}
/** Un héros de ce niveau, ses points encore à placer. */
function veteran(id: HeroId, level: number): Hero {
  return { id, level, xp: 0, talents: {}, attributes: noAttributes(), restUntil: null, equipment: {}, formation: null, trophies: [] }
}
const arthur = change('Arthur', (game) => ({
  ...game,
  resources: { food: 2e6, wood: 2e6, stone: 2e6, gold: 2e6, mana: 2e6 },
  levels: { ...game.levels, castle: 12, barracks: 10, farm: 12, sawmill: 10, quarry: 10, academy: 10, scoutRelay: 6 },
  troops: { ...game.troops, warrior: 3000, archer: 1500, rider: 600, mage: 200 },
  // Deux héros aguerris et trois armées : aucune ne peut compter toutes ses troupes (le commandement).
  techs: { ...game.techs, command: 2, leadership: 5 },
  heroes: [veteran('ysolde', 20), veteran('aldric', 15), ...game.heroes.filter((hero) => hero.id !== 'ysolde' && hero.id !== 'aldric')],
}))
change('Morgane', (game) => ({
  ...game,
  resources: { food: 400_000, wood: 300_000, stone: 250_000, gold: 120_000, mana: 60_000 },
  levels: { ...game.levels, castle: 11, walls: 8, hospital: 6, warehouse: 4, farm: 11, dragonRoost: 4, scoutRelay: 1 },
  troops: { ...game.troops, warrior: 700, archer: 500, mage: 120, druid: 60 },
  dragon: { stage: 'grown', hatchAt: null, xp: dragonXpForLevel(4), restUntil: null, nature: 'frost' },
  // Un raid part bientôt vers sa cité : Arthur, s'il rejoint sa guilde, peut venir l'aider.
  nextRaidAt: Date.now() + 3 * 60_000,
}))
store.close()

// Les Lys : Morgane les fonde (si elle n'a pas encore de guilde). Leur fort et leur tour, finis, se dressent entre les
// deux cités ; une armée de Morgane garde la tour.
await call('POST', '/api/guilds', tokens.Morgane, {
  name: 'Les Lys',
  tag: 'LYS',
  emblem: '🌹',
  description: 'Pour l’essai des garnisons.',
  open: true,
})
const page = await call('GET', '/api/guild', tokens.Morgane)
const guild = page.data?.guild?.id as number | undefined
if (guild && (page.data.structures ?? []).length === 0) {
  const territory = openStore(DATABASE)
  const morganeCity = territory.loadGame(territory.findAccount(nameKey('Morgane'))!.id)!.city
  // La tour au milieu ; le fort derrière elle, du côté de Morgane, assez près pour que la tour soit sur sa terre.
  const towerSpot = nearestBuildable({ x: (morganeCity.x + arthur.city.x) / 2, y: (morganeCity.y + arthur.city.y) / 2 }, 500)
  const away = Math.max(1, Math.sqrt((morganeCity.x - arthur.city.x) ** 2 + (morganeCity.y - arthur.city.y) ** 2))
  const fortSpot =
    towerSpot &&
    nearestBuildable(
      { x: towerSpot.x + ((morganeCity.x - arthur.city.x) / away) * 400, y: towerSpot.y + ((morganeCity.y - arthur.city.y) / away) * 400 },
      150,
    )
  if (fortSpot && towerSpot) {
    const now = Date.now()
    territory.guilds.addStructure(guild, 'fort', fortSpot, now - 6 * 3600_000, now - 2 * 3600_000)
    territory.guilds.addStructure(guild, 'tower', towerSpot, now - 2 * 3600_000, now - 3600_000)
  }
  territory.close()
}
const tower = guild
  ? ((await call('GET', '/api/guild', tokens.Morgane)).data?.structures ?? []).find((s: { kind: string }) => s.kind === 'tower')
  : null
if (tower) await call('POST', '/api/garrison', tokens.Morgane, { post: { structure: tower.id }, troops: { warrior: 200, archer: 150 } })

const world = await call('GET', '/api/world', tokens.Arthur)
const morgane = (world.data?.cities ?? []).find((city: { name: string }) => city.name === 'Morgane')
console.log('Arthur et Morgane sont prêts (mot de passe : motdepasse-royal).')
if (morgane) {
  const seconds = Math.round(marchDuration(arthur, arthur.city, morgane) / 1000)
  console.log(
    `La cité de Morgane est à ${seconds} s de marche de celle d’Arthur : connecte-toi en Arthur, et touche-la sur la grande carte.`,
  )
  console.log('Arthur peut d’abord y envoyer un éclaireur (« Espionner ») : Morgane apprendra qu’elle a été espionnée.')
  console.log('Un raid de monstres partira vers la cité de Morgane dans 3 minutes : Arthur le verra, et pourra l’arrêter s’il rejoint')
  console.log('sa guilde, Les Lys (mais il ne pourra alors plus attaquer Morgane), même si Morgane n’est pas connectée.')
  console.log('Morgane peut aussi sortir une armée : Arthur la touche sur la carte, puis « Attaquer », pour une bataille en pleine carte.')
  if (tower) console.log('La tour des Lys [LYS] se dresse entre vos deux cités, gardée par une armée de Morgane : Arthur peut l’attaquer.')
} else {
  console.log('Arthur ne voit pas la cité de Morgane sur sa carte : elles sont trop loin l’une de l’autre.')
}
