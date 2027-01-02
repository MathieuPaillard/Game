// Un banc d'essai des combats : à six moments d'une partie (du Château 2 au Château 15), les armées d'un
// joueur prudent et d'un joueur qui entraîne sans cesse (comme celui de la simulation) affrontent les bandes,
// les camps et les raids qu'ils croisent, chaque combat trois fois (le hasard change). On lit ce que coûte
// chaque combat : la part des troupes tombées (blessées comprises), qui l'emporte, et en combien de manches
// (« m. »). Un camp, trop fort pour une seule armée, s'affronte aussi avec les mêmes troupes réparties en trois
// armées, qui l'entourent. Pratique après avoir changé la force des monstres dans config.ts (MONSTER_COUNT_SCALE,
// BAND_SIZE, MONSTER_ATTACK_SCALE, MONSTER_CASTLE_POWER, MONSTER_GROWTH_MAX_CASTLE, CAMP_STRENGTH) ou le premier
// rang (FRONT_RANK), ou le commandement (HeroDef.command, COMMAND_PER_LEVEL). Les armées n'ont ni recherche ni
// équipement (sauf l'État-major, pour sortir trois armées) ; aucune ne dépasse ce que son héros peut mener : une seule
// armée laisse le reste des troupes à la cité, trois héros en sortent davantage.
// Avec « troupes », il compare plutôt des armées de même valeur faites de troupes différentes (voir plus bas).
//
//   npm run combats
//   npm run combats -- troupes
//
// Comme la simulation, il dépend des chiffres de l'équilibrage : ce n'est pas un test.

import {
  HERO_MAX_LEVEL,
  RAID_SPEED,
  type Army,
  type BandKindId,
  type CampKindId,
  type HeroId,
  type ResourceId,
} from '../src/game/config.ts'
import { GEOGRAPHY, raidGatesAround } from '../src/game/geography.ts'
import { guardianCamp } from '../src/game/holy.ts'
import {
  advance,
  armyOf,
  armySize,
  bandGrowth,
  bandMonsters,
  campDefenders,
  campGrowth,
  foeLevel,
  commandLimit,
  placeGrowth,
  distance,
  dragonXpForLevel,
  emptyArmy,
  fitTroops,
  frontRank,
  fullMana,
  getUnit,
  newGame,
  noAttributes,
  raidGrowth,
  raidMonsters,
  startMarch,
  type Band,
  type BattleReport,
  type Camp,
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
  /** Le niveau d'Ysolde, qui mène l'armée (ses points d'attributs en Force et en Vigueur), ou null. Garrok et Faëlan, qui mènent les deux autres armées contre un camp, ont trois niveaux de moins. */
  hero: number | null
  /** Le niveau du dragon qui l'accompagne, ou null. */
  dragon: number | null
}

type Foe =
  | { type: 'band'; kind: BandKindId; level: number }
  /** Un camp ; ou, `guardians`, une compagnie des gardiens d'un sanctuaire, qui se bat de même. */
  | { type: 'camp'; kind: CampKindId; armies: 1 | 3; guardians?: boolean }
  | { type: 'raid'; kind: BandKindId; level: number }

/**
 * Une armée de n troupes de ce rang, mêlée comme le veut le premier rang : des guerriers devant (un peu plus de
 * la moitié), des archers derrière, et à partir de 100 troupes quelques prêtres, puis des mages à partir de 250.
 */
function mix(count: number, rank = 1): Partial<Army> {
  const id = (line: string) => (rank === 1 ? line : `${line}${rank}`) as keyof Army
  const priest = count >= 100 ? Math.round(count * 0.05) : 0
  const mage = count >= 250 ? Math.round(count * 0.1) : 0
  const archer = Math.round(count * 0.35)
  const troops: Partial<Army> = { [id('warrior')]: count - priest - mage - archer, [id('archer')]: archer }
  if (priest) troops[id('priest')] = priest
  if (mage) troops[id('mage')] = mage
  return troops
}

/** Un camp de cette sorte : attaqué par une seule armée, puis par les mêmes troupes en trois armées. */
function camp(kind: CampKindId): Foe[] {
  return [
    { type: 'camp', kind, armies: 1 },
    { type: 'camp', kind, armies: 3 },
  ]
}

/** Un sanctuaire des Marches, dont on attaque une compagnie de gardiens (placeGrowth). */
const SHRINE = GEOGRAPHY.places.find((place) => place.kind === 'shrine')!

/** Une compagnie des gardiens du sanctuaire : attaquée par une seule armée, puis en trois armées. */
function guardians(): Foe[] {
  const kind = guardianCamp(SHRINE)
  return [
    { type: 'camp', kind, armies: 1, guardians: true },
    { type: 'camp', kind, armies: 3, guardians: true },
  ]
}

const STAGES: { stage: Stage; foes: Foe[] }[] = [
  {
    stage: {
      name: 'Château 2, premiers combats',
      castle: 2,
      walls: 0,
      rank: 1,
      armies: { modest: mix(20), active: mix(50) },
      hero: 1,
      dragon: null,
    },
    foes: [{ type: 'band', kind: 'wolves', level: 1 }, { type: 'band', kind: 'goblins', level: 1 }, ...camp('wolfDen')],
  },
  {
    stage: { name: 'Château 3', castle: 3, walls: 1, rank: 1, armies: { modest: mix(80), active: mix(200) }, hero: 3, dragon: null },
    foes: [
      { type: 'band', kind: 'wolves', level: 1 },
      { type: 'band', kind: 'skeletons', level: 2 },
      { type: 'raid', kind: 'goblins', level: 1 },
      ...camp('goblinCamp'),
    ],
  },
  {
    stage: { name: 'Château 5', castle: 5, walls: 2, rank: 1, armies: { modest: mix(250), active: mix(600) }, hero: 5, dragon: null },
    foes: [
      { type: 'band', kind: 'goblins', level: 2 },
      { type: 'band', kind: 'boars', level: 3 },
      { type: 'raid', kind: 'skeletons', level: 3 },
      ...camp('hauntedRuins'),
    ],
  },
  {
    stage: { name: 'Château 6', castle: 6, walls: 3, rank: 1, armies: { modest: mix(400), active: mix(1000) }, hero: 7, dragon: 1 },
    foes: [
      { type: 'band', kind: 'skeletons', level: 2 },
      { type: 'band', kind: 'trolls', level: 4 },
      { type: 'raid', kind: 'trolls', level: 4 },
      ...camp('trollLair'),
      ...camp('wyvernNest'),
      ...guardians(),
    ],
  },
  {
    // La fin du premier palier : les fermes nourrissent deux fois plus de troupes qu'au Château 6.
    stage: { name: 'Château 10', castle: 10, walls: 6, rank: 1, armies: { modest: mix(1200), active: mix(3000) }, hero: 10, dragon: 5 },
    foes: [
      { type: 'band', kind: 'skeletons', level: 3 },
      { type: 'band', kind: 'trolls', level: 4 },
      { type: 'band', kind: 'wyverns', level: 5 },
      { type: 'raid', kind: 'trolls', level: 5 },
      ...camp('hauntedRuins'),
      ...camp('wyvernNest'),
      ...guardians(),
    ],
  },
  {
    // Le palier II : les troupes du rang II, deux fois plus fortes, mangent une fois et demie plus.
    stage: {
      name: 'Château 15',
      castle: 15,
      walls: 10,
      rank: 2,
      armies: { modest: mix(1800, 2), active: mix(4000, 2) },
      hero: 10,
      dragon: 8,
    },
    foes: [
      { type: 'band', kind: 'bears', level: 1 },
      { type: 'band', kind: 'spiders', level: 2 },
      { type: 'band', kind: 'wraiths', level: 3 },
      { type: 'raid', kind: 'bears', level: 3 },
      ...camp('wyvernNest'),
      ...guardians(),
    ],
  },
]

/** Les héros qui mènent les armées, dans l'ordre : une seule, ou trois autour d'un camp. */
const LEADERS: HeroId[] = ['ysolde', 'garrok', 'faelan']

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
    // L'État-major, pour sortir jusqu'à trois armées contre un camp.
    techs: { ...base.techs, command: 2 },
    troops: armyOf(troops),
    heroes:
      ysolde === null
        ? []
        : LEADERS.map((id, i) => {
            const level = Math.min(HERO_MAX_LEVEL, Math.max(1, i === 0 ? ysolde : ysolde - 3))
            return {
              id,
              level,
              xp: 0,
              talents: {},
              // Comme le joueur de la simulation : la Force et la Vigueur, tour à tour.
              attributes: { ...noAttributes(), strength: Math.ceil((3 * level) / 2), vigor: Math.floor((3 * level) / 2) },
              restUntil: null,
              equipment: {},
              formation: null,
              trophies: [],
            }
          }),
    dragon:
      stage.dragon === null
        ? null
        : { stage: 'grown', hatchAt: null, xp: dragonXpForLevel(stage.dragon), restUntil: null, nature: 'scale' },
    bands: [],
    nodes: [],
    camps: [],
    nextBandAt: null,
    nextNodeAt: null,
    nextCampAt: null,
    nextRaidAt: null,
    quests: [],
  }
}

/**
 * Un camp de cette sorte, installé tout près de la cité de la partie, avec la force de sa sorte ; ou, pour des
 * gardiens, avec la force d'une compagnie du sanctuaire (le combat est le même).
 */
function placeCamp(game: GameState, kind: CampKindId, guardians = false): Camp {
  const growth = guardians ? placeGrowth(SHRINE) : campGrowth(kind)
  return { id: 'camp-9000', kind, position: { x: game.city.x + 300, y: game.city.y }, growth }
}

/** Des troupes partagées en `parts` armées à peu près égales. */
function split(troops: Partial<Army>, parts: number): Partial<Army>[] {
  return Array.from({ length: parts }, (_, i) => {
    const part: Partial<Army> = {}
    for (const [id, count] of Object.entries(troops) as [keyof Army, number][]) {
      part[id] = Math.floor(count / parts) + (i < count % parts ? 1 : 0)
    }
    return part
  })
}

/** Une bande des alentours (ou un raid aux portes de la cité), de la taille que lui donne la partie. */
function band(game: GameState, kind: BandKindId, level: number, raid: boolean): Band {
  const home = raid ? raidGatesAround(game.city)[0] : { x: game.city.x + 260, y: game.city.y }
  const growth = raid ? raidGrowth(game) : bandGrowth(foeLevel(kind, level))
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
    regroupUntil: null,
    goal: raid ? { ...game.city } : null,
    mana: fullMana(T0),
    invasion: null,
    assault: false,
    growth,
  }
}

const count = (monsters: Monsters) => Object.values(monsters).reduce<number>((sum, n) => sum + (n ?? 0), 0)

/** Joue un combat jusqu'à son rapport (celui de l'armée, ou celui de la cité pendant un siège ; contre un camp, ceux de toutes les armées). */
function play(stage: Stage, army: Partial<Army>, foe: Foe, seed: number): { report: BattleReport; monsters: number } | null {
  let game = setup(stage, army, seed)
  const hero = stage.hero === null ? null : 'ysolde'
  const troops = fitTroops(armyOf(army), commandLimit(game, hero))
  if (foe.type === 'camp') return playCamp(game, stage, army, foe.kind, foe.armies, foe.guardians)
  let monsters: Monsters
  if (foe.type === 'raid') {
    const raid = band(game, foe.kind, foe.level, true)
    monsters = raid.monsters
    game = { ...game, bands: [raid] }
  } else {
    const target = band(game, foe.kind, foe.level, false)
    monsters = target.monsters
    game = startMarch({ ...game, bands: [target] }, { type: 'band', band: target.id }, troops, T0, hero, stage.dragon !== null)
  }
  game = { ...game, nextBandAt: null, nextNodeAt: null, nextCampAt: null }
  for (let t = T0 + 1000; t <= T0 + 30 * 60_000; t += 1000) {
    game = advance(game, t)
    const report = game.reports.find((r) => r.foe.type !== 'trap')
    if (report) return { report, monsters: count(monsters) }
  }
  return null
}

/**
 * Un camp attaqué par `parts` armées (un héros à la tête de chacune, le dragon avec la première), posées tout près de lui, de
 * côtés différents : à l'ouest, au nord, puis à l'est. Le rapport additionne ceux de toutes les armées.
 */
function playCamp(
  start: GameState,
  stage: Stage,
  army: Partial<Army>,
  kind: CampKindId,
  parts: number,
  guardians = false,
): { report: BattleReport; monsters: number } | null {
  const camp = placeCamp(start, kind, guardians)
  let game: GameState = { ...start, camps: [camp] }
  const sides = [
    { x: -40, y: 0 },
    { x: 0, y: -40 },
    { x: 40, y: 0 },
  ]
  split(army, parts).forEach((part, i) => {
    const lead = stage.hero === null ? null : LEADERS[i]
    const troops = fitTroops(armyOf(part), commandLimit(game, lead))
    game = startMarch(game, { type: 'camp', camp: camp.id }, troops, T0, lead, i === 0 && stage.dragon !== null)
    const id = game.armies[game.armies.length - 1].id
    const at = { x: camp.position.x + sides[i].x, y: camp.position.y + sides[i].y }
    game = { ...game, armies: game.armies.map((one) => (one.id === id ? { ...one, position: at } : one)) }
  })
  game = { ...game, nextBandAt: null, nextNodeAt: null, nextCampAt: null }
  for (let t = T0 + 1000; t <= T0 + 30 * 60_000; t += 1000) {
    game = advance(game, t)
    const reports = game.reports.filter((r) => r.foe.type === 'camp')
    if (reports.length < parts) continue
    const sum = (pick: (r: BattleReport) => Partial<Army>) => {
      const total = emptyArmy()
      for (const r of reports) for (const [id, n] of Object.entries(pick(r)) as [keyof Army, number][]) total[id] += n
      return total
    }
    const won = reports.some((r) => r.outcome === 'victory')
    const { routed, ...first } = reports[0]
    const report: BattleReport = {
      ...first,
      sent: sum((r) => r.sent),
      lost: sum((r) => r.lost),
      wounded: sum((r) => r.wounded),
      outcome: won ? 'victory' : first.outcome,
      // La durée du combat : celle de l'armée qui s'est battue le plus longtemps.
      rounds: reports.reduce((longest, r) => (r.rounds.length > longest.length ? r.rounds : longest), first.rounds),
      // Une déroute, quand toutes les armées ont fui.
      ...(!won && routed && reports.every((r) => r.routed) ? { routed } : {}),
    }
    return { report, monsters: count(campDefenders(camp)) }
  }
  return null
}

function foeLabel(foe: Foe): string {
  if (foe.type === 'camp')
    return `${foe.guardians ? 'gardiens sanctuaire' : `camp ${foe.kind}`}${foe.armies > 1 ? ` (${foe.armies} armées)` : ''}`
  return `${foe.type === 'raid' ? 'raid' : 'bande'} ${foe.kind} niv. ${foe.level}`
}

const OUTCOMES: Record<string, string> = { victory: 'victoire', defeat: 'défaite', retreat: 'retraite', draw: 'nul' }

/** Trois fois le même combat : la part moyenne des troupes tombées, chaque issue, et la durée moyenne (en manches). */
function summary(stage: Stage, army: Partial<Army>, foe: Foe): string {
  const done = SEEDS.map((seed) => play(stage, army, foe, seed)).filter((r): r is NonNullable<typeof r> => r !== null)
  if (done.length === 0) return 'pas de rapport'
  const lost = done.map((r) => armySize(r.report.lost) / Math.max(1, armySize(r.report.sent)))
  const average = lost.reduce((a, b) => a + b, 0) / lost.length
  const outcomes = [...new Set(done.map((r) => (r.report.routed ? 'déroute' : (OUTCOMES[r.report.outcome] ?? r.report.outcome))))]
  const rounds = Math.round(done.reduce((sum, r) => sum + r.report.rounds.length, 0) / done.length)
  return `${String(Math.round(average * 100)).padStart(3)} % ${outcomes.join('/')} (${rounds} m.)`
}

/** Le banc d'essai : à chaque moment de la partie, ce que coûte chaque combat à l'armée prudente et à l'active. */
function bench() {
  for (const { stage, foes } of STAGES) {
    const modest = armySize(armyOf(stage.armies.modest))
    const active = armySize(armyOf(stage.armies.active))
    const extra = `${stage.hero === null ? '' : `, Ysolde niv. ${stage.hero}`}${stage.dragon === null ? '' : `, dragon niv. ${stage.dragon}`}`
    console.log(
      `\n${stage.name}${extra}${stage.walls ? `, Remparts ${stage.walls}` : ''} : troupes tombées, avec ${modest} | ${active} troupes` +
        ` (Ysolde en mène ${commandLimit(setup(stage, {}, 1), stage.hero === null ? null : 'ysolde')} au plus)`,
    )
    for (const foe of foes) {
      const game = setup(stage, {}, 1)
      const size = count(
        foe.type === 'camp'
          ? campDefenders(placeCamp(game, foe.kind, foe.guardians))
          : band(game, foe.kind, foe.level, foe.type === 'raid').monsters,
      )
      console.log(
        `  ${foeLabel(foe).padEnd(26)} ${String(size).padStart(5)} monstres · ${summary(stage, stage.armies.modest, foe).padEnd(30)} | ${summary(stage, stage.armies.active, foe)}`,
      )
    }
  }
}

// --- Les compositions d'armée (npm run combats -- troupes) ---
//
// Contre chaque adversaire, des armées de même valeur (celle de l'armée active du banc), faites de troupes
// différentes : on lit ce que chacune y perd, en valeur. La meilleure est marquée d'une étoile.

/** La valeur d'une ressource : l'or et le mana, plus rares (les mines et les puits en produisent moins), comptent davantage. */
const VALUE: Record<ResourceId, number> = { food: 1, wood: 1, stone: 1.2, gold: 2, mana: 3 }

/** Ce que vaut une troupe : son coût, en valeur. */
function unitValue(id: keyof Army): number {
  return (Object.entries(getUnit(id).cost) as [ResourceId, number][]).reduce((sum, [resource, n]) => sum + n * VALUE[resource], 0)
}

/** Ce que valent des troupes. */
function armyValue(troops: Partial<Army>): number {
  return (Object.entries(troops) as [keyof Army, number][]).reduce((sum, [id, n]) => sum + n * unitValue(id), 0)
}

/**
 * Une composition : au corps à corps, `ranks` premiers rangs d'un pan (une largeur de pan chacun) de la troupe
 * `front` (toute l'armée si `ranks` est infini ; s'il est négatif, cette part de la valeur de l'armée), puis le
 * reste en troupes qui tirent, selon leurs parts.
 */
interface Recipe {
  name: string
  front: string | null
  ranks: number
  ranged: [string, number][]
}

const RECIPES: Recipe[] = [
  { name: 'guerriers', front: 'warrior', ranks: Infinity, ranged: [] },
  { name: 'cavaliers', front: 'rider', ranks: Infinity, ranged: [] },
  { name: 'archers', front: null, ranks: 0, ranged: [['archer', 1]] },
  { name: 'mages', front: null, ranks: 0, ranged: [['mage', 1]] },
  { name: 'moitié g+a', front: 'warrior', ranks: -0.5, ranged: [['archer', 1]] },
  { name: '1 rang+arc', front: 'warrior', ranks: 1, ranged: [['archer', 1]] },
  { name: '2 rangs+arc', front: 'warrior', ranks: 2, ranged: [['archer', 1]] },
  { name: '1 rang+mag', front: 'warrior', ranks: 1, ranged: [['mage', 1]] },
  { name: 'cav+arc', front: 'rider', ranks: 1, ranged: [['archer', 1]] },
  {
    name: 'mixte',
    front: 'warrior',
    ranks: 1,
    ranged: [
      ['archer', 2],
      ['mage', 1],
    ],
  },
  // Les troupes des races, au premier rang ou derrière.
  { name: 'paladins+arc', front: 'paladin', ranks: 1, ranged: [['archer', 1]] },
  { name: 'loups+arc', front: 'wolfRider', ranks: 1, ranged: [['archer', 1]] },
  { name: 'rang+arbal', front: 'warrior', ranks: 1, ranged: [['crossbowman', 1]] },
  { name: 'rang+arcan', front: 'warrior', ranks: 1, ranged: [['arcanist', 1]] },
]

/** L'armée d'une composition, pour cette valeur, ce premier rang et ce rang de troupes. */
function build(recipe: Recipe, budget: number, width: number, rank: number): Partial<Army> {
  const id = (line: string) => (rank === 1 ? line : `${line}${rank}`) as keyof Army
  const troops: Partial<Army> = {}
  let left = budget
  if (recipe.front) {
    const unit = id(recipe.front)
    // Un nombre de rangs négatif : cette part de la valeur de l'armée, quel que soit le premier rang.
    const wanted = recipe.ranks < 0 ? Math.floor((-recipe.ranks * budget) / unitValue(unit)) : Math.round(recipe.ranks * width)
    const n = Math.min(Math.floor(left / unitValue(unit)), recipe.ranks === Infinity ? Infinity : wanted)
    troops[unit] = n
    left -= n * unitValue(unit)
  }
  const shares = recipe.ranged.reduce((sum, [, weight]) => sum + weight, 0)
  for (const [line, weight] of recipe.ranged) troops[id(line)] = Math.floor((left * weight) / shares / unitValue(id(line)))
  return troops
}

const SHORT: Record<string, string> = { victory: 'V', defeat: 'D', retreat: 'R', draw: 'N' }

/** Ce que perd une composition contre un adversaire : la part de sa valeur tombée, et ses issues. */
function cost(stage: Stage, troops: Partial<Army>, foe: Foe): { lost: number; text: string; won: boolean } {
  const done = SEEDS.slice(0, 2)
    .map((seed) => play(stage, troops, foe, seed))
    .filter((r): r is NonNullable<typeof r> => r !== null)
  if (done.length === 0) return { lost: Infinity, text: '   ?    ', won: false }
  const lost = done.reduce((sum, r) => sum + armyValue(r.report.lost) / Math.max(1, armyValue(r.report.sent)), 0) / done.length
  const outcomes = [...new Set(done.map((r) => (r.report.routed ? 'F' : (SHORT[r.report.outcome] ?? '?'))))].join('')
  return {
    lost,
    text: `${String(Math.round(lost * 100)).padStart(3)} % ${outcomes.padEnd(2)}`,
    won: done.every((r) => r.report.outcome === 'victory'),
  }
}

function compositions() {
  for (const { stage, foes } of STAGES) {
    const budget = armyValue(stage.armies.active)
    const width = frontRank(setup(stage, {}, 1))
    console.log(`\n${stage.name} : premier rang de ${width} par pan, armées de même valeur que l'active (${Math.round(budget)})`)
    console.log(`  pertes en valeur · V victoire, D défaite, R retraite, F déroute, N nul · * la moins chère des victoires`)
    console.log(`  ${''.padEnd(26)} ${RECIPES.map((r) => r.name.padStart(13)).join('')}`)
    for (const foe of foes.filter((f) => f.type !== 'camp' || f.armies === 1)) {
      const results = RECIPES.map((recipe) => cost(stage, build(recipe, budget, width, stage.rank), foe))
      const best = results.reduce((b, r, i) => (r.won && (b < 0 || r.lost < results[b].lost) ? i : b), -1)
      const cells = results.map((r, i) => `${i === best ? '*' : ' '}${r.text}`.padStart(13))
      console.log(`  ${foeLabel(foe).padEnd(26)} ${cells.join('')}`)
    }
  }
}

if (process.argv[2] === 'troupes') compositions()
else bench()
