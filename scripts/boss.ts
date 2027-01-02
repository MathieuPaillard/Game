// Le banc d'essai des boss : `npm run combats:boss [boss…]`. Plusieurs armées d'une même partie, posées autour de lui, le
// combattent jusqu'au bout ; on lit ce qu'il lui reste, et ce qu'elles y laissent. (En ligne, chaque joueur joue sa bataille
// dans sa partie, et les coups s'additionnent : le combat est à peu près le même.)

import { BOSS_PARTS, BOSSES, MAX_ATTACKERS, type Army, type BossId } from '../src/game/config.ts'
import { advance, armyOf, armySize, bandMonsters, newBand, newGame, noAttributes, startMarch, type GameState } from '../src/game/rules.ts'

const T0 = Date.UTC(2026, 0, 1)

/** Des guerriers en première ligne, le reste d'archers et de mages ; et quelques prêtres. `mages` : la part des mages. */
function mix(count: number, rank: number, mages: number): Partial<Army> {
  const id = (line: string) => (rank === 1 ? line : `${line}${rank}`) as keyof Army
  const priests = Math.round(count * 0.05)
  const casters = Math.round(count * mages)
  const archers = Math.round(count * (0.5 - mages))
  return { [id('warrior')]: count - priests - casters - archers, [id('archer')]: archers, [id('mage')]: casters, [id('priest')]: priests }
}

function play(boss: BossId, armies: number, each: number, rank: number, level: number, castle: number, mages: number, seed: number) {
  const base = newGame('humans', T0, seed)
  const troops = armyOf(mix(each, rank, mages))
  const at = { x: base.city.x + 700, y: base.city.y }
  const band = { ...newBand(900, boss, 1, at, bandMonsters(boss, 1), 1, T0), still: true }
  let game: GameState = {
    ...base,
    levels: { ...base.levels, castle, barracks: castle },
    resources: { food: 1e9, wood: 1e9, stone: 1e9, gold: 1e9, mana: 1e9 },
    bands: [band],
    nodes: [],
    camps: [],
    heroes: [
      {
        id: 'ysolde',
        level,
        xp: 0,
        talents: {},
        attributes: { ...noAttributes(), strength: level, vigor: level },
        restUntil: null,
        equipment: {},
        formation: null,
        trophies: [],
      },
    ],
    nextId: 1000,
    nextBandAt: null,
    nextNodeAt: null,
    nextCampAt: null,
    nextRaidAt: null,
    quests: [],
  }
  game = startMarch({ ...game, troops: armyOf({ warrior: 10 }) }, { type: 'band', band: 900 }, armyOf({ warrior: 10 }), T0, 'ysolde', false)
  const first = game.armies[0]
  game = {
    ...game,
    troops: armyOf({}),
    armies: Array.from({ length: Math.min(armies, MAX_ATTACKERS) }, (_, i) => ({
      ...first,
      id: 2000 + i,
      hero: i === 0 ? first.hero : null,
      troops,
      position: { x: at.x + 30 * Math.cos((i * Math.PI) / 4), y: at.y + 30 * Math.sin((i * Math.PI) / 4) },
    })),
  }
  let left = BOSS_PARTS
  let rounds = 0
  for (let t = T0 + 1000; t <= T0 + 12 * 60_000; t += 1000) {
    game = { ...advance(game, t), nextBandAt: null, nextNodeAt: null, nextCampAt: null, nextRaidAt: null }
    const now = game.bands.find((one) => one.id === 900)
    left = now ? (now.monsters[boss] ?? 0) : 0
    rounds = Math.max(rounds, ...game.battles.map((battle) => battle.round), 0)
    if (!now || (game.battles.length === 0 && rounds > 0)) break
  }
  const reports = game.reports.filter((report) => report.army !== null && report.army >= 2000)
  const sent = reports.reduce((sum, report) => sum + armySize(report.sent), 0)
  const lost = reports.reduce((sum, report) => sum + armySize(report.lost), 0)
  const items = reports.reduce((sum, report) => sum + (report.items?.length ?? 0), 0)
  const gold = reports.reduce((sum, report) => sum + (report.loot.gold ?? 0), 0)
  const xp = reports.reduce((sum, report) => sum + (report.hero?.xp ?? 0), 0)
  return { left, rounds, lost: sent > 0 ? lost / sent : 1, items, gold, xp }
}

/** Les essais : combien d'armées, de quelle taille, de quel rang, le niveau du héros, le Château, la part de mages. */
const TRIALS: Record<BossId, [number, number, number, number, number, number][]> = {
  titanBoar: [
    [1, 400, 1, 5, 5, 0.1],
    [1, 1200, 1, 8, 8, 0.1],
    [1, 3000, 1, 10, 10, 0.1],
  ],
  spiderQueen: [
    [1, 3000, 1, 10, 10, 0.1],
    [1, 4000, 2, 12, 15, 0.1],
    [3, 4000, 2, 12, 15, 0.1],
    [1, 4000, 3, 20, 25, 0.1],
  ],
  stoneColossus: [
    [1, 4000, 3, 20, 25, 0.1],
    [4, 2500, 3, 20, 25, 0.1],
    [4, 2500, 3, 20, 25, 0.35],
    [8, 2500, 2, 15, 18, 0.1],
    [8, 2500, 3, 20, 25, 0.1],
  ],
  hydra: [
    [1, 6000, 5, 30, 45, 0.15],
    [4, 2500, 5, 30, 45, 0.15],
    [8, 2500, 3, 20, 25, 0.15],
    [8, 2500, 4, 25, 35, 0.15],
    [8, 2500, 5, 30, 45, 0.15],
  ],
}

const asked = process.argv.slice(2)
for (const { id, level } of BOSSES) {
  if (asked.length > 0 && !asked.includes(id)) continue
  console.log(`\n${id}, niveau ${level}`)
  for (const [armies, each, rank, hero, castle, mages] of TRIALS[id]) {
    const r = play(id, armies, each, rank, hero, castle, mages, 1)
    const end = r.left === 0 ? 'vaincu' : `il lui reste ${r.left} %`
    console.log(
      `  ${armies} × ${each} de rang ${rank} (${Math.round(mages * 100)} % de mages) : ${end}, ${r.rounds} manches, ${Math.round(r.lost * 100)} % de pertes, ${r.items} objets, ${r.gold} d'or, ${r.xp} d'expérience`,
    )
  }
}
