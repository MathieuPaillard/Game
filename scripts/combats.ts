// Un banc d'essai des combats : à six moments d'une partie (du Château 2 au Château 15), les armées d'un
// joueur prudent et d'un joueur qui entraîne sans cesse (comme celui de la simulation) affrontent les bandes,
// les camps et les raids qu'ils croisent, chaque combat trois fois (le hasard change). On lit ce que coûte
// chaque combat : la part des troupes tombées (blessées comprises), et qui l'emporte. Pratique après avoir
// changé la force des monstres dans config.ts (MONSTER_COUNT_SCALE, MONSTER_ATTACK_SCALE, MONSTER_CASTLE_POWER,
// MONSTER_GROWTH_MAX_CASTLE, CAMP_CASTLE_OFFSET). Les armées n'ont ni recherche ni équipement.
//
//   npm run combats
//
// Comme la simulation, il dépend des chiffres de l'équilibrage : ce n'est pas un test.

import { RAID_SPEED, type Army, type BandKindId, type CampKindId } from '../src/game/config.ts'
import { CAMPS, raidGatesAround } from '../src/game/geography.ts'
import {
  advance,
  armySize,
  bandGrowth,
  bandMonsters,
  campDefenders,
  distance,
  dragonXpForLevel,
  emptyArmy,
  fullMana,
  newGame,
  noAttributes,
  raidGrowth,
  raidMonsters,
  startMarch,
  type Band,
  type BattleReport,
  type GameState,
  type Monsters,
} from '../src/game/rules.ts'

const T0 = Date.UTC(2026, 0, 1)
const SEEDS = [1, 2, 3]

/** Un moment de la partie : le Château, les Remparts, les deux armées (prudente, active), le héros et le dragon. */
interface Stage {
  name: string
  castle: number
  walls: number
  /** Le rang des troupes. */
  rank: number
  armies: { modest: Partial<Army>; active: Partial<Army> }
  /** Le niveau d'Ysolde, qui mène l'armée (ses points d'attributs en Force et en Vigueur), ou null. */
  hero: number | null
  /** Le niveau du dragon qui l'accompagne, ou null. */
  dragon: number | null
}

type Foe =
  | { type: 'band'; kind: BandKindId; level: number }
  | { type: 'camp'; kind: CampKindId }
  | { type: 'raid'; kind: BandKindId; level: number }

/** Une armée de n troupes de ce rang : surtout des guerriers, des archers, et quelques prêtres à partir de 100 troupes. */
function mix(count: number, rank = 1): Partial<Army> {
  const id = (line: string) => (rank === 1 ? line : `${line}${rank}`) as keyof Army
  if (count < 100) return { [id('warrior')]: count }
  const priest = Math.round(count * 0.05)
  const archer = Math.round(count * 0.2)
  return { [id('warrior')]: count - priest - archer, [id('archer')]: archer, [id('priest')]: priest }
}

const STAGES: { stage: Stage; foes: Foe[] }[] = [
  {
    stage: { name: 'Château 2, premiers combats', castle: 2, walls: 0, rank: 1, armies: { modest: mix(20), active: mix(50) }, hero: 1, dragon: null },
    foes: [
      { type: 'camp', kind: 'wolfDen' },
      { type: 'band', kind: 'wolves', level: 1 },
      { type: 'band', kind: 'goblins', level: 1 },
    ],
  },
  {
    stage: { name: 'Château 3', castle: 3, walls: 1, rank: 1, armies: { modest: mix(80), active: mix(200) }, hero: 3, dragon: null },
    foes: [
      { type: 'band', kind: 'wolves', level: 1 },
      { type: 'band', kind: 'skeletons', level: 2 },
      { type: 'camp', kind: 'goblinCamp' },
      { type: 'raid', kind: 'goblins', level: 1 },
    ],
  },
  {
    stage: { name: 'Château 5', castle: 5, walls: 2, rank: 1, armies: { modest: mix(250), active: mix(600) }, hero: 5, dragon: null },
    foes: [
      { type: 'band', kind: 'goblins', level: 2 },
      { type: 'band', kind: 'boars', level: 3 },
      { type: 'camp', kind: 'hauntedRuins' },
      { type: 'raid', kind: 'skeletons', level: 3 },
    ],
  },
  {
    stage: { name: 'Château 6', castle: 6, walls: 3, rank: 1, armies: { modest: mix(400), active: mix(1000) }, hero: 7, dragon: 1 },
    foes: [
      { type: 'band', kind: 'skeletons', level: 2 },
      { type: 'band', kind: 'trolls', level: 4 },
      { type: 'camp', kind: 'trollLair' },
      { type: 'camp', kind: 'wyvernNest' },
      { type: 'raid', kind: 'trolls', level: 4 },
    ],
  },
  {
    // La fin du premier palier : les fermes nourrissent deux fois plus de troupes qu'au Château 6.
    stage: { name: 'Château 10', castle: 10, walls: 6, rank: 1, armies: { modest: mix(1200), active: mix(3000) }, hero: 12, dragon: 5 },
    foes: [
      { type: 'band', kind: 'skeletons', level: 3 },
      { type: 'band', kind: 'trolls', level: 4 },
      { type: 'band', kind: 'wyverns', level: 5 },
      { type: 'raid', kind: 'trolls', level: 5 },
    ],
  },
  {
    // Le palier II : les troupes du rang II, deux fois plus fortes, mangent une fois et demie plus.
    stage: { name: 'Château 15', castle: 15, walls: 10, rank: 2, armies: { modest: mix(1800, 2), active: mix(4000, 2) }, hero: 18, dragon: 8 },
    foes: [
      { type: 'band', kind: 'bears', level: 1 },
      { type: 'band', kind: 'spiders', level: 2 },
      { type: 'band', kind: 'wraiths', level: 3 },
      { type: 'raid', kind: 'bears', level: 3 },
    ],
  },
]

/** La partie de ce moment : rien d'autre ne bouge sur la carte que l'adversaire du combat. */
function setup(stage: Stage, troops: Partial<Army>, seed: number): GameState {
  const base = newGame('humans', T0, seed)
  const ysolde = stage.hero
  return {
    ...base,
    levels: {
      ...base.levels,
      castle: stage.castle,
      barracks: Math.max(1, stage.castle - 1),
      walls: stage.walls,
      hospital: 1,
      dragonRoost: stage.dragon ?? 0,
    },
    resources: { food: 1e9, wood: 1e9, stone: 1e9, gold: 1e9, mana: 1e9 },
    troops: { ...emptyArmy(), ...troops },
    heroes:
      ysolde === null
        ? []
        : [
            {
              id: 'ysolde',
              level: ysolde,
              xp: 0,
              skills: {},
              // Comme le joueur de la simulation : la Force et la Vigueur, tour à tour.
              attributes: { ...noAttributes(), strength: Math.ceil((3 * ysolde) / 2), vigor: Math.floor((3 * ysolde) / 2) },
              restUntil: null,
              equipment: {},
            },
          ],
    dragon:
      stage.dragon === null ? null : { stage: 'grown', hatchAt: null, xp: dragonXpForLevel(stage.dragon), restUntil: null, nature: 'scale' },
    bands: [],
    nodes: [],
    nextBandAt: null,
    nextNodeAt: null,
    nextRaidAt: null,
    quests: [],
  }
}

/** Une bande des alentours (ou un raid aux portes de la cité), de la taille que lui donne la partie. */
function band(game: GameState, kind: BandKindId, level: number, raid: boolean): Band {
  const home = raid ? raidGatesAround(game.city)[0] : { x: game.city.x + 260, y: game.city.y }
  const growth = raid ? raidGrowth(game) : bandGrowth(game)
  const base = raid ? raidMonsters(kind, level) : bandMonsters(kind, level)
  const monsters: Monsters = {}
  for (const [id, count] of Object.entries(base) as [keyof Monsters, number][]) monsters[id] = Math.max(1, Math.round(count * growth))
  return {
    id: 9000,
    kind,
    level,
    home,
    monsters,
    phase: raid ? distance(home, game.city) - RAID_SPEED : 0,
    since: T0,
    direction: 1,
    raid,
    encampment: null,
    still: !raid,
    chase: null,
    goal: raid ? { ...game.city } : null,
    mana: fullMana(T0),
    invasion: null,
    assault: false,
    growth,
  }
}

const count = (monsters: Monsters) => Object.values(monsters).reduce<number>((sum, n) => sum + (n ?? 0), 0)

/** Joue un combat jusqu'à son rapport (celui de l'armée, ou celui de la cité pendant un siège). */
function play(stage: Stage, army: Partial<Army>, foe: Foe, seed: number): { report: BattleReport; monsters: number } | null {
  let game = setup(stage, army, seed)
  const troops = { ...emptyArmy(), ...army }
  const hero = stage.hero === null ? null : 'ysolde'
  let monsters: Monsters
  if (foe.type === 'raid') {
    const raid = band(game, foe.kind, foe.level, true)
    monsters = raid.monsters
    game = { ...game, bands: [raid] }
  } else if (foe.type === 'band') {
    const target = band(game, foe.kind, foe.level, false)
    monsters = target.monsters
    game = startMarch({ ...game, bands: [target] }, { type: 'band', band: target.id }, troops, T0, hero, stage.dragon !== null)
  } else {
    // Le camp de cette sorte le plus proche, et l'armée posée juste devant lui.
    const camp = [...CAMPS]
      .filter((c) => c.kind === foe.kind)
      .sort((a, b) => distance(a.position, game.city) - distance(b.position, game.city))[0]
    monsters = campDefenders(foe.kind)
    game = startMarch(game, { type: 'camp', camp: camp.id }, troops, T0, hero, stage.dragon !== null)
    game = { ...game, armies: game.armies.map((one) => ({ ...one, position: { x: camp.position.x - 40, y: camp.position.y } })) }
  }
  game = { ...game, nextBandAt: null, nextNodeAt: null }
  for (let t = T0 + 1000; t <= T0 + 30 * 60_000; t += 1000) {
    game = advance(game, t)
    const report = game.reports.find((r) => r.foe.type !== 'trap')
    if (report) return { report, monsters: count(monsters) }
  }
  return null
}

function foeLabel(foe: Foe): string {
  if (foe.type === 'camp') return `camp ${foe.kind}`
  return `${foe.type === 'raid' ? 'raid' : 'bande'} ${foe.kind} niv. ${foe.level}`
}

const OUTCOMES: Record<string, string> = { victory: 'victoire', defeat: 'défaite', retreat: 'retraite', draw: 'nul' }

/** Trois fois le même combat : la part moyenne des troupes tombées, et chaque issue. */
function summary(stage: Stage, army: Partial<Army>, foe: Foe): string {
  const done = SEEDS.map((seed) => play(stage, army, foe, seed)).filter((r): r is NonNullable<typeof r> => r !== null)
  if (done.length === 0) return 'pas de rapport'
  const lost = done.map((r) => armySize(r.report.lost) / Math.max(1, armySize(r.report.sent)))
  const average = lost.reduce((a, b) => a + b, 0) / lost.length
  const outcomes = [...new Set(done.map((r) => (r.report.routed ? 'déroute' : (OUTCOMES[r.report.outcome] ?? r.report.outcome))))]
  return `${String(Math.round(average * 100)).padStart(3)} % ${outcomes.join('/')}`
}

for (const { stage, foes } of STAGES) {
  const modest = armySize({ ...emptyArmy(), ...stage.armies.modest })
  const active = armySize({ ...emptyArmy(), ...stage.armies.active })
  const extra = `${stage.hero === null ? '' : `, Ysolde niv. ${stage.hero}`}${stage.dragon === null ? '' : `, dragon niv. ${stage.dragon}`}`
  console.log(`\n${stage.name}${extra}${stage.walls ? `, Remparts ${stage.walls}` : ''} : troupes tombées, avec ${modest} | ${active} troupes`)
  for (const foe of foes) {
    const size = count(foe.type === 'camp' ? campDefenders(foe.kind) : band(setup(stage, {}, 1), foe.kind, foe.level, foe.type === 'raid').monsters)
    console.log(
      `  ${foeLabel(foe).padEnd(26)} ${String(size).padStart(5)} monstres · ${summary(stage, stage.armies.modest, foe).padEnd(22)} | ${summary(stage, stage.armies.active, foe)}`,
    )
  }
}
