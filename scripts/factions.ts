// Le banc d'essai des savoir-faire de la Forge : ce que vaut celui de chaque peuple, sur un champ de bataille. Deux
// armées faites des mêmes troupes, avec les mêmes armes et les mêmes armures, se rencontrent en pleine carte ; une seule a
// son savoir-faire. On cherche combien de troupes de plus il faudrait à l'autre pour gagner une fois sur deux : c'est ce
// que vaut le savoir-faire (« +5 % » : il vaut 5 % de troupes en plus). À relancer après avoir changé SPECIALTIES,
// GEAR_POWER ou FRONT_RANK dans config.ts. Comme les autres bancs, il dépend de l'équilibrage : ce n'est pas un test.
//
//   npm run combats:factions          (les trois moments de la partie, une minute environ)
//   npm run combats:factions -- 10    (un seul : le Château 5, 10 ou 25)
//   npm run combats:factions -- temperaments 10   (le tempérament de chaque peuple, seul : TEMPERS)
//   npm run combats:factions -- rivaux 10         (chaque peuple contre chaque autre, tout compris)

import { RACES, SPECIALTIES, SPECIALTY_LEVELS, TEMPERS, type Army, type RaceId, type TemperDef } from '../src/game/config.ts'
import { armyOf, assaultPost, frontRank, newGame, noGear, emptyArmy, type FieldArmy, type GameState } from '../src/game/rules.ts'

const T0 = Date.UTC(2026, 0, 1)
/** Combien de fois chaque rencontre se joue (le hasard change) ; une sur deux, chaque camp attaque. */
const TRIES = 24
const PLAYER = { account: 1, name: 'Banc', tag: null }

/** Une armée de cette taille, pour cette largeur de pan. */
interface Recipe {
  name: string
  /** La part de chaque troupe. */
  shares: Partial<Army>
}
const RECIPES: Recipe[] = [
  { name: 'guerriers seuls', shares: { warrior: 1 } },
  { name: 'guerriers ¾, archers ¼', shares: { warrior: 0.75, archer: 0.25 } },
  { name: 'moitié guerriers, moitié archers', shares: { warrior: 0.5, archer: 0.5 } },
  { name: 'mêlée, cavaliers, tireurs, mages', shares: { warrior: 0.35, rider: 0.2, archer: 0.3, mage: 0.15 } },
  { name: 'archers et mages derrière ¼ de guerriers', shares: { warrior: 0.25, archer: 0.5, mage: 0.25 } },
]
/** Le Château, et la taille d'une armée bien menée à ce moment (commandLimit). */
const STAGES = [
  { castle: 5, size: 350 },
  { castle: 10, size: 1300 },
  { castle: 25, size: 1900 },
]

function side(race: RaceId, castle: number, level: number, shares: Partial<Army>, size: number): GameState {
  const base = newGame(race, T0, 1)
  const gear = noGear()
  for (const pieces of Object.values(gear)) Object.assign(pieces, { weapon: level, armor: level })
  const troops = armyOf(Object.fromEntries(Object.entries(shares).map(([id, share]) => [id, Math.round(size * (share ?? 0))])))
  const army: FieldArmy = {
    id: 1,
    troops,
    position: { ...base.city },
    order: null,
    status: 'idle',
    load: {},
    hero: null,
    dragon: false,
    keys: [],
    fought: [],
    escaped: [],
    outrun: null,
    plan: [],
    mana: { points: {}, at: T0 },
    war: null,
    post: null,
    wounded: emptyArmy(),
    supplies: { bandages: 0, rations: 0 },
    rest: null,
    rally: null,
    duel: null,
  }
  return { ...base, levels: { ...base.levels, castle }, resources: { ...base.resources, food: 1e9 }, gear, armies: [army], bands: [] }
}

/** La part des rencontres que gagne `a` contre `b`. */
function wins(a: GameState, b: GameState): number {
  let won = 0
  for (let i = 0; i < TRIES; i++) {
    const [first, second] = i % 2 ? [b, a] : [a, b]
    const war = { id: i + 1 } as NonNullable<FieldArmy['war']>
    const attacker = { ...first, armies: first.armies.map((army) => ({ ...army, war })) }
    const outcome = assaultPost(attacker, 1, [{ state: second, army: 1, player: PLAYER }], T0).attack.outcome
    if (outcome === 'draw') won += 0.5
    else if ((outcome === 'victory') === (first === a)) won++
  }
  return won / TRIES
}

/** Le renfort (0,05 : 5 %) qui rend la rencontre égale, à un point près. */
function worth(race: RaceId, castle: number, recipe: Recipe, size: number): number {
  const a = side(race, castle, SPECIALTY_LEVELS, recipe.shares, size)
  // Le témoin : un autre peuple, dont on retire le savoir-faire le temps du banc.
  const plain = RACES.find((r) => r.id !== race)!.id
  const kept = SPECIALTIES[plain]
  SPECIALTIES[plain] = { ...kept, families: [] }
  // Le savoir-faire seul : ni l'un ni l'autre n'a son tempérament.
  const own = [TEMPERS[race], TEMPERS[plain]]
  TEMPERS[race] = TEMPERS[plain] = NEUTRAL
  let [low, high] = [-0.1, 0.5]
  while (high - low > 0.01) {
    const middle = (low + high) / 2
    if (wins(a, side(plain, castle, SPECIALTY_LEVELS, recipe.shares, size * (1 + middle))) > 0.5) low = middle
    else high = middle
  }
  SPECIALTIES[plain] = kept
  ;[TEMPERS[race], TEMPERS[plain]] = own
  return (low + high) / 2
}

/** Un peuple sans tempérament ni savoir-faire, le temps du banc : l'adversaire témoin. */
const NEUTRAL: TemperDef = { name: '', icon: '', motto: '', effect: { kind: 'bulwark', perRound: 0, most: 0, malus: 0 } }

/** Le renfort qui rend égale la rencontre de ces deux peuples, aux mêmes troupes, à un point près. */
function edge(race: RaceId, other: RaceId, castle: number, level: number, recipe: Recipe, size: number): number {
  const a = side(race, castle, level, recipe.shares, size)
  let [low, high] = [-0.25, 0.25]
  while (high - low > 0.01) {
    const middle = (low + high) / 2
    if (wins(a, side(other, castle, level, recipe.shares, size * (1 + middle))) > 0.5) low = middle
    else high = middle
  }
  return (low + high) / 2
}

/** Ce que vaut le tempérament de chaque peuple, seul, contre un témoin qui n'en a pas. */
function tempers(castle: number, size: number) {
  console.log(`\nTempéraments, Château ${castle}, ${size} troupes`)
  console.log(`  ${''.padEnd(42)}${RACES.map((race) => race.name.padStart(9)).join('')}`)
  for (const recipe of RECIPES) {
    const cells = RACES.map(({ id }) => {
      const plain = RACES.find((race) => race.id !== id)!.id
      const kept = TEMPERS[plain]
      TEMPERS[plain] = NEUTRAL
      const value = edge(id, plain, castle, 0, recipe, size)
      TEMPERS[plain] = kept
      return `${(value * 100).toFixed(1)} %`.padStart(9)
    })
    console.log(`  ${recipe.name.padEnd(42)}${cells.join('')}`)
  }
}

/** Chaque peuple contre chaque autre, tempérament et savoir-faire complets. */
function rivals(castle: number, size: number) {
  const pairs = RACES.flatMap((a, i) => RACES.slice(i + 1).map((b) => [a, b] as const))
  console.log(`\nPeuple contre peuple (+ : le premier l'emporte), Château ${castle}, ${size} troupes`)
  for (const [a, b] of pairs) {
    const cells = RECIPES.map((recipe) => `${(edge(a.id, b.id, castle, SPECIALTY_LEVELS, recipe, size) * 100).toFixed(1)} %`.padStart(9))
    console.log(`  ${`${a.name} / ${b.name}`.padEnd(20)}${cells.join('')}`)
  }
}

const [mode, chosen] = Number.isNaN(Number(process.argv[2] ?? 0)) ? [process.argv[2], process.argv[3]] : ['', process.argv[2]]
const only = Number(chosen ?? 0)
if (mode)
  for (const { castle, size } of STAGES.filter((stage) => !only || stage.castle === only))
    (mode === 'rivaux' ? rivals : tempers)(castle, size)
else
  for (const { castle, size } of STAGES.filter((stage) => !only || stage.castle === only)) {
    const width = frontRank(side('humans', castle, 0, {}, 0))
    console.log(`\nChâteau ${castle}, ${size} troupes, ${width} soldats au premier rang d'un pan`)
    console.log(`  ${''.padEnd(42)}${RACES.map((race) => race.name.padStart(9)).join('')}`)
    for (const recipe of RECIPES) {
      const cells = RACES.map((race) => `${(worth(race.id, castle, recipe, size) * 100).toFixed(1)} %`.padStart(9))
      console.log(`  ${recipe.name.padEnd(42)}${cells.join('')}`)
    }
  }
