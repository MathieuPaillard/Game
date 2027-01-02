// Un banc d'essai des sièges : ce que l'état des murs et de la garnison change à la défense d'une cité, à plusieurs niveaux
// du Château. Il cherche combien de troupes il faut dans la cité pour tenir (deux fois sur trois au moins) contre un raid
// ordinaire, puis contre l'armée d'un autre joueur, dans quatre états : 100 (la défense à 125 %), 65 (100 % : comme avant les
// dégâts), 35 (85 %) et 25 (75 %, ce que laisse au pire un pillage). Il donne aussi les pertes d'une garnison d'une fois et
// demie ce qu'il fallait à l'état 65, et le prix de la réparation après un pillage.
//
//   npm run sieges
//
// Les troupes sont pour moitié des guerriers et des archers du rang du Château, sans recherche, équipement ni dragon ; les
// autres bâtiments suivent le Château. Comme la simulation, il dépend des chiffres de l'équilibrage : ce n'est pas un test.

import {
  BAND_KINDS,
  BUILDINGS,
  MAX_RANK,
  RAID_SPEED,
  RANK_STEP,
  UNITS,
  type Army,
  type BuildingId,
  type Point,
} from '../src/game/config.ts'
import { raidGatesAround } from '../src/game/geography.ts'
import {
  advance,
  armyOf,
  armySize,
  assault,
  damageCity,
  distance,
  fullMana,
  maxLevelOf,
  newGame,
  productionPerHour,
  raidGrowth,
  raidLevel,
  raidMonsters,
  repairable,
  repairCost,
  startWar,
  type Band,
  type GameState,
  type Monsters,
  type Outcome,
} from '../src/game/rules.ts'

const T0 = Date.UTC(2026, 0, 1)
const SEEDS = [1, 2, 3]
const CASTLES = [3, 5, 8, 10, 15, 20, 30, 40, 50]
const STATES = [100, 65, 35, 25]

const rankOf = (castle: number) => Math.min(MAX_RANK, Math.floor((castle - 1) / RANK_STEP) + 1)

/** Ces troupes, moitié guerriers, moitié archers, du rang de ce Château. */
function troops(castle: number, count: number): Army {
  const unit = (line: string) => UNITS.find((one) => one.line === line && one.rank === rankOf(castle))!.id
  return armyOf({ [unit('warrior')]: Math.ceil(count / 2), [unit('archer')]: Math.floor(count / 2) })
}

/** Une cité de ce niveau, dont les murs et la garnison sont dans cet état, et où rien d'autre ne se passe. */
function city(castle: number, count: number, condition: number, seed: number): GameState {
  const game = newGame('humans', T0, seed)
  const levels = { ...game.levels }
  for (const building of BUILDINGS) {
    if (castle >= building.unlockedAtCastleLevel) levels[building.id as BuildingId] = Math.min(castle, maxLevelOf(building))
  }
  const worn = { value: condition, at: T0, repair: null, day: { floor: 0, until: T0 } }
  return {
    ...game,
    levels,
    resources: { food: 1e10, wood: 1e10, stone: 1e10, gold: 1e10, mana: 1e10 },
    troops: troops(castle, count),
    conditions: condition < 100 ? { walls: worn, garrison: worn } : {},
    bands: [],
    camps: [],
    nodes: [],
    encampments: {},
    nextBandAt: null,
    nextCampAt: null,
    nextNodeAt: null,
    nextRaidAt: null,
    assaultAt: T0 + 1e10,
  }
}

interface Result {
  outcome: Outcome
  lost: number
}

/** Un raid ordinaire de ce Château, à une seconde des portes ; la sorte change avec la graine. */
function raid(castle: number, count: number, condition: number, seed: number): Result {
  let game = city(castle, count, condition, seed)
  const level = raidLevel(game)
  const kinds = BAND_KINDS.filter((kind) => kind.tier === rankOf(castle) && kind.minLevel <= level)
  const kind = kinds[seed % kinds.length].id
  const home = raidGatesAround(game.city)[0]
  const growth = raidGrowth(game)
  const monsters: Monsters = {}
  for (const [id, one] of Object.entries(raidMonsters(kind, level)) as [keyof Monsters, number][]) {
    monsters[id] = Math.max(1, Math.round(one * growth))
  }
  const band: Band = {
    id: 9000,
    kind,
    level,
    home,
    monsters,
    phase: distance(home, game.city) - RAID_SPEED,
    since: T0,
    direction: 1,
    raid: true,
    encampment: null,
    still: false,
    chase: null,
    regroupUntil: null,
    goal: { ...game.city },
    mana: fullMana(T0),
    invasion: null,
    assault: false,
    growth,
  }
  game = { ...game, bands: [band] }
  for (let t = T0 + 1000; ; t += 1000) {
    game = advance(game, t)
    const report = game.reports[0]
    if (report) return { outcome: report.outcome, lost: armySize(report.lost) / Math.max(1, count) }
  }
}

/** L'armée d'un autre joueur, du même Château, de `force` troupes. */
function war(castle: number, count: number, condition: number, seed: number, force: number): Result {
  const target = city(castle, count, condition, seed)
  const place: Point = { x: target.city.x + 400, y: target.city.y }
  const order = { id: seed, target: { account: 2, name: 'Cible', tag: null }, post: null, place: target.city }
  const from = { ...city(castle, 10, 100, seed + 10), city: place }
  const sent = startWar(from, order, troops(castle, 10), T0)
  const attacker = { ...sent, armies: sent.armies.map((army) => ({ ...army, troops: troops(castle, force) })) }
  const { defense } = assault(attacker, attacker.armies[0].id, target, T0)
  return { outcome: defense.outcome, lost: armySize(defense.lost) / Math.max(1, count) }
}

/** La plus petite garnison qui tient deux fois sur trois. */
function needed(play: (count: number, seed: number) => Result): number {
  const holds = (count: number) => SEEDS.filter((seed) => play(count, seed).outcome !== 'defeat').length * 3 >= SEEDS.length * 2
  if (holds(0)) return 0
  let high = 8
  while (!holds(high)) high *= 2
  let low = Math.floor(high / 2)
  while (high - low > Math.max(1, high * 0.01)) {
    const middle = Math.round((low + high) / 2)
    if (holds(middle)) high = middle
    else low = middle
  }
  return high
}

const percent = (value: number) => `${Math.round(value * 100)} %`

/** Une ligne : la garnison qu'il faut dans chaque état (et l'écart avec l'état 65), puis les pertes. */
function line(play: (count: number, condition: number, seed: number) => Result): { text: string; plain: number } {
  const counts = STATES.map((condition) => needed((count, seed) => play(count, condition, seed)))
  const plain = counts[STATES.indexOf(65)]
  const cells = counts.map((count) => `${count}${plain > 0 ? ` (×${(count / plain).toFixed(2)})` : ''}`.padEnd(15))
  const garrison = Math.ceil(plain * 1.5)
  const lost = [100, 65].map((condition) => SEEDS.reduce((sum, seed) => sum + play(garrison, condition, seed).lost, 0) / SEEDS.length)
  return { text: `${cells.join('')} ${lost.map(percent).join(' au lieu de ')}`, plain }
}

const header = `Château  ${STATES.map((state) => `état ${state}`.padEnd(15)).join('')} pertes à l’état 100, au lieu de 65`
const plains = new Map<number, number>()
console.log(`Contre un raid ordinaire\n${header}`)
for (const castle of CASTLES) {
  const { text, plain } = line((count, condition, seed) => raid(castle, count, condition, seed))
  plains.set(castle, plain)
  console.log(`${String(castle).padEnd(9)}${text}`)
}
console.log(`\nContre l’armée d’un autre joueur\n${header}`)
for (const castle of CASTLES.filter((level) => level >= 10)) {
  const force = Math.max(200, plains.get(castle)! * 2)
  const { text } = line((count, condition, seed) => war(castle, count, condition, seed, force))
  console.log(`${String(castle).padEnd(9)}${text}  (assaillant : ${force})`)
}
console.log('\nTout réparer après un pillage, en heures de la production de bois et de pierre')
for (const castle of CASTLES) {
  const hurt = damageCity(city(castle, 0, 100, 1), true, 1, 'essai', T0).state
  const wood = repairCost(hurt, repairable(hurt)).wood ?? 0
  const made = productionPerHour(hurt)
  console.log(`${String(castle).padEnd(9)}${wood} de chaque : ${Math.max(wood / made.wood, wood / made.stone).toFixed(2)} h`)
}
