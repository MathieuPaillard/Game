// Un joueur virtuel suit la chaîne d'objectifs depuis une nouvelle partie, et affiche le temps de
// jeu qu'il lui faut pour chacun. Pratique après avoir changé des chiffres dans config.ts : on
// voit tout de suite si le début de partie devient trop lent, trop rapide, ou si un objectif bloque.
//
//   npm run simulation              (Humains, graine 42)
//   npm run simulation -- orcs 7    (une autre race, une autre graine du hasard)
//
// Ce joueur est simple : il construit ce que demande l'objectif (et économise pour ça), entraîne une garde mêlée
// (des guerriers devant, des archers derrière : au corps à corps, seul le premier rang se bat), recrute Ysolde et
// Durgan (et place leurs points), fait des recherches, et envoie son armée contre la bande la plus proche qu'elle
// peut battre (ou récolter, quand l'objectif le demande), ou contre un camp qu'elle peut battre (un camp garde la force
// qu'il avait en s'installant : la cité finit par le dépasser ; d'abord celui que demande l'objectif). Quand un raid marche
// sur la cité, son armée part l'intercepter. Il couve l'œuf de dragon dès qu'il peut, et emmène le
// dragon à chaque combat. Un vrai joueur fera mieux, ou moins bien.

import { MONSTER_ATTACK_SCALE, QUESTS, RACES, RESOURCE_IDS, type BuildingId, type MonsterId, type RaceId, type UnitId } from '../src/game/config.ts'
import {
  advance,
  armySize,
  campDefenders,
  foeLevel,
  getBandKind,
  getCampKind,
  checkAttribute,
  checkDragon,
  checkEquip,
  checkHatch,
  checkHealing,
  checkMarch,
  checkRecruit,
  checkResearch,
  checkSkill,
  checkTraining,
  checkUpgrade,
  claimQuest,
  currentQuest,
  distance,
  dragonLevel,
  emptyArmy,
  equipItem,
  getHero,
  getItemKind,
  getMonster,
  getUnit,
  hatchEgg,
  itemAttributes,
  learnSkill,
  maxTrainingBatch,
  netPerHour,
  newGame,
  orderArmy,
  questDone,
  raiseAttribute,
  questProgress,
  recruitHero,
  startMarch,
  startResearch,
  startTraining,
  startHealing,
  startUpgrade,
  type BattleReport,
  type GameState,
  type Item,
  type Target,
} from '../src/game/rules.ts'

const race = (process.argv[2] ?? 'humans') as RaceId
const seed = Number(process.argv[3] ?? 42)
if (!RACES.some((r) => r.id === race)) throw new Error(`Race inconnue : ${race}`)

const T0 = Date.UTC(2026, 0, 1)
/** Le joueur regarde la partie toutes les 10 secondes de jeu. */
const STEP = 10_000
/** Au-delà d'une journée de jeu, on s'arrête. */
const LIMIT = 24 * 3600_000
/** Un objectif qui n'avance plus pendant 4 heures de jeu est considéré comme bloquant. */
const STUCK = 4 * 3600_000
const ECONOMY: BuildingId[] = ['farm', 'sawmill', 'quarry', 'goldMine', 'manaWell']

function time(ms: number): string {
  return `${Math.floor(ms / 3600_000)} h ${String(Math.floor((ms % 3600_000) / 60_000)).padStart(2, '0')} min`
}

function upgrade(state: GameState, id: BuildingId, now: number): GameState | null {
  return checkUpgrade(state, id).ok ? startUpgrade(state, id, now) : null
}

/** Le bâtiment qu'il faut améliorer pour avancer vers ce bâtiment : lui, ou le Château d'abord. */
function nextStep(state: GameState, id: BuildingId): BuildingId {
  const check = checkUpgrade(state, id)
  if (check.ok) return id
  if (check.reason.startsWith('Nécessite le Château')) return 'castle'
  return id
}

/** Construire : ce que demande l'objectif, puis le Château et l'économie, tant que c'est possible. */
function build(state: GameState, now: number): GameState {
  const goal = currentQuest(state)?.goal
  const wanted: BuildingId[] = []
  if (goal?.kind === 'building') wanted.push(nextStep(state, goal.building))
  // Le dragon ne dépasse pas le niveau de son aire : pour le faire grandir, on agrandit l'aire.
  if (goal?.kind === 'dragonLevel') wanted.push(nextStep(state, 'dragonRoost'))
  if (goal && ['troops', 'victories', 'bands', 'heroLevel'].includes(goal.kind)) wanted.push('barracks')
  if (goal?.kind === 'research') wanted.push('academy')
  // La nourriture d'abord, quand l'armée mange presque tout ce que les fermes produisent.
  if (netPerHour(state).food < 200) wanted.push('farm')
  const economy = [...ECONOMY].sort((a, b) => state.levels[a] - state.levels[b])
  for (const id of [...wanted, 'castle' as const, ...economy, 'barracks' as const, 'academy' as const]) {
    const next = upgrade(state, nextStep(state, id), now)
    if (next) return build(next, now)
  }
  return state
}

/** Un raid en marche vers la cité : le joueur part l'intercepter. */
function incomingRaid(state: GameState): Target | null {
  const raid = state.bands.find((band) => band.raid && band.since !== null)
  return raid ? { type: 'band', band: raid.id } : null
}

/** La force de la garde, une règle grossière : l'attaque totale de ses troupes fois leur vie totale. */
function guardStrength(state: GameState): number {
  let attack = 0
  let health = 0
  for (const [id, count] of Object.entries(state.troops) as [UnitId, number][]) {
    attack += getUnit(id).attack * count
    health += getUnit(id).health * count
  }
  return attack * health
}

/** La force de monstres, de la même façon. */
function monsterStrength(monsters: Partial<Record<MonsterId, number>>): number {
  let attack = 0
  let health = 0
  for (const [id, count] of Object.entries(monsters) as [MonsterId, number][]) {
    attack += getMonster(id).attack * MONSTER_ATTACK_SCALE * count
    health += getMonster(id).health * count
  }
  return attack * health
}

/** Le camp le plus proche de la cité, de ce niveau ou plus, que sa garde peut battre : deux fois plus forte que lui. */
function beatableCamp(state: GameState, level: number): Target | null {
  const army = guardStrength(state)
  const camp = state.camps
    .filter((c) => getCampKind(c.kind).level >= level && army >= 2 * monsterStrength(campDefenders(c)))
    .sort((a, b) => distance(state.city, a.position) - distance(state.city, b.position))[0]
  return camp ? { type: 'camp', camp: camp.id } : null
}

/**
 * La bande la plus proche que sa garde peut battre : au moins aussi forte qu'elle (avec son héros et son dragon
 * en plus). Sinon, l'armée reste à la cité.
 */
function nearestTarget(state: GameState): Target | null {
  const army = guardStrength(state)
  const bands = state.bands
    .filter((band) => !band.raid && band.since !== null && army >= monsterStrength(band.monsters))
    .sort((a, b) => distance(state.city, a.home) - distance(state.city, b.home))
  return bands[0] ? { type: 'band', band: bands[0].id } : null
}

/** La garde que le joueur veut avoir : 20 troupes, et 15 de plus par niveau du Château. */
function guard(state: GameState): number {
  return 20 + 15 * state.levels.castle
}

/** La part des guerriers dans sa garde : ils tiennent le premier rang ; les archers tirent derrière eux. */
const WARRIOR_SHARE = 0.55

function play(state: GameState, now: number): GameState {
  let g = state
  const goal = currentQuest(g)?.goal

  // Un bâtiment demandé mais trop cher : le joueur économise pour lui, sans rien acheter d'autre.
  if (goal?.kind === 'building' && g.constructions.length === 0 && !checkUpgrade(g, goal.building).ok) {
    return upgrade(g, nextStep(g, goal.building), now) ?? g
  }
  g = build(g, now)

  // Les héros : Ysolde pour combattre, Durgan pour récolter.
  for (const hero of ['ysolde', 'durgan'] as const) {
    if (g.levels.barracks > 0 && checkRecruit(g, hero).ok) g = recruitHero(g, hero, now)
  }
  const skills = [
    ['ysolde', 'rally'],
    ['ysolde', 'spears'],
    ['ysolde', 'shieldWall'],
    ['durgan', 'baskets'],
    ['durgan', 'pickaxes'],
  ] as const
  for (const [hero, skill] of skills) {
    if (getHero(g, hero) && checkSkill(g, hero, skill).ok) g = learnSkill(g, hero, skill, now)
  }
  // Leurs attributs : Ysolde se renforce (Force et Vigueur tour à tour), Durgan devient plus robuste.
  const attributes = [
    ['ysolde', 'strength'],
    ['ysolde', 'vigor'],
    ['durgan', 'vigor'],
  ] as const
  for (const [hero, attribute] of attributes) {
    if (getHero(g, hero) && checkAttribute(g, hero, attribute).ok) g = raiseAttribute(g, hero, attribute, now)
  }
  // Son équipement : à la cité, Ysolde prend l'objet du coffre qui donne le plus de points, s'il vaut mieux que le sien.
  const worth = (item: Item) => Object.values(itemAttributes(item)).reduce((sum, points) => sum + points, 0)
  for (const item of [...g.items].sort((a, b) => worth(b) - worth(a))) {
    const ysolde = getHero(g, 'ysolde')
    const worn = ysolde?.equipment[getItemKind(item.kind).slot]
    if (ysolde && (!worn || worth(worn) < worth(item)) && checkEquip(g, item.id, 'ysolde').ok) g = equipItem(g, item.id, 'ysolde', now)
  }

  // Une recherche à la fois, la première possible.
  if (g.levels.academy > 0 && !g.research) {
    const tech = (['agriculture', 'forge', 'tools', 'armor', 'command', 'alchemy', 'masonry', 'forcedMarch'] as const).find(
      (id) => checkResearch(g, id).ok,
    )
    if (tech) g = startResearch(g, tech, now)
  }

  // Les blessés de l'hôpital : on les soigne tous dès qu'on le peut.
  if (checkHealing(g, g.wounded).ok) g = startHealing(g, g.wounded, now)

  // L'œuf de dragon : on le couve dès que l'aire est construite.
  if (checkHatch(g).ok) g = hatchEgg(g, now)

  // Une garde mêlée, en gardant de quoi manger : des guerriers devant, des archers derrière.
  const warriors = Math.round(guard(g) * WARRIOR_SHARE)
  for (const [unit, wanted] of [['warrior', warriors], ['archer', guard(g) - warriors]] as const) {
    const count = Math.min(maxTrainingBatch(g), wanted - g.troops[unit])
    if (count > 0 && g.resources.food > 600 && checkTraining(g, unit, count).ok) g = startTraining(g, unit, count, now)
  }

  // Une armée qui attend rentre à la cité ; la suivante part combattre, ou récolter si l'objectif le demande.
  for (const army of g.armies) {
    if (army.status === 'idle') g = orderArmy(g, army.id, { type: 'city' }, now)
  }
  // Pour repousser un raid, l'armée l'attend à la cité tant qu'il n'est pas en vue.
  const raid = incomingRaid(g)
  const waitForRaid = currentQuest(g)?.goal.kind === 'raids' && !raid
  // Après des pertes, le joueur attend d'avoir reformé les trois cinquièmes de sa garde (sauf pour un raid).
  const ready = armySize(g.troops) >= Math.max(20, 0.6 * guard(g)) || (raid !== null && armySize(g.troops) >= 20)
  if (g.armies.length === 0 && ready && !waitForRaid) {
    const goal = currentQuest(g)?.goal
    const gathering = !raid && goal?.kind === 'gathered'
    const nodes = [...g.nodes].sort((a, b) => distance(g.city, a.position) - distance(g.city, b.position))
    // Un camp qu'elle peut battre : celui que demande l'objectif, sinon n'importe lequel (son butin est gros, et
    // un autre camp viendra à sa place).
    const camp: Target | null = (goal?.kind === 'camps' ? beatableCamp(g, goal.level) : null) ?? beatableCamp(g, 1)
    const target: Target | null =
      raid ?? camp ?? (gathering && nodes[0] ? { type: 'node', node: nodes[0].id } : nearestTarget(g))
    const troops = { ...emptyArmy(), warrior: g.troops.warrior, archer: g.troops.archer }
    const hero = gathering ? (getHero(g, 'durgan') ? 'durgan' : null) : getHero(g, 'ysolde') ? 'ysolde' : null
    const dragon = !gathering && checkDragon(g).ok
    if (target && checkMarch(g, target, troops, hero, dragon).ok) g = startMarch(g, target, troops, now, hero, dragon)
  }
  return g
}

let game = newGame(race, T0, seed)
let lastClaim = T0
let famine = 0
let pillages = 0
// La difficulté des combats dehors : les troupes envoyées et tombées (blessées comprises), les défaites et les
// déroutes, et la pire bataille. `npm run simulation -- humans 42 combats` raconte chaque bataille.
const VERBOSE = process.argv[4] === 'combats'
const fights = { count: 0, sent: 0, lost: 0, wounded: 0, defeats: 0, routs: 0, worst: 0, worstFoe: '' }
function foeName(foe: BattleReport['foe']): string {
  if (foe.type === 'camp') return getCampKind(foe.kind).name
  if (foe.type === 'band') return `${foe.raid ? 'raid ' : ''}${getBandKind(foe.kind).name} niv. ${foeLevel(foe.kind, foe.level)}`
  return 'piège'
}
function countFight(report: BattleReport): void {
  if (report.army === null || report.foe.type === 'trap') return
  const sent = armySize(report.sent)
  const lost = armySize(report.lost)
  if (sent === 0) return
  fights.count++
  fights.sent += sent
  fights.lost += lost
  fights.wounded += armySize(report.wounded)
  if (report.outcome === 'defeat') fights.defeats++
  if (report.routed) fights.routs++
  const share = lost / sent
  if (share > fights.worst) {
    fights.worst = share
    fights.worstFoe = foeName(report.foe)
  }
  if (VERBOSE) {
    const outcome = report.routed ? 'déroute' : report.outcome
    console.log(`${time(report.at - T0).padStart(11)}     ${foeName(report.foe)} : ${lost}/${sent} tombés (${Math.round(share * 100)} %), ${outcome}`)
  }
}
console.log(`Race : ${race} · graine du hasard : ${seed}\n`)
for (let now = T0 + STEP; now <= T0 + LIMIT; now += STEP) {
  const before = game.updatedAt
  game = advance(game, now)
  if (game.resources.food < 1 && netPerHour(game).food < 0) famine += STEP
  // Les sièges perdus depuis le dernier coup d'œil : la cité a été pillée. Et les combats dehors, comptés.
  for (const report of game.reports) {
    if (report.at > before) countFight(report)
    if (report.at > before && report.siege && report.outcome === 'defeat') {
      pillages++
      console.log(`${time(report.at - T0).padStart(11)}     (la cité est pillée par un raid de niveau ${report.foe.type === 'band' ? report.foe.level : '?'})`)
    }
  }
  const quest = currentQuest(game)
  if (!quest) break
  if (questDone(game, quest)) {
    game = claimQuest(game, quest.id, now)
    lastClaim = now
    console.log(`${time(now - T0).padStart(11)}  ${QUESTS.indexOf(quest) + 1}. ${quest.name}`)
    continue
  }
  if (now - lastClaim > STUCK) {
    const { current, target } = questProgress(game, quest)
    console.log(`\nBLOQUÉ depuis 4 h sur « ${quest.name} » : ${current} / ${target}`)
    break
  }
  game = play(game, now)
}

console.log(`\nFin : ${time(game.updatedAt - T0)} de jeu, ${game.quests.length} / ${QUESTS.length} objectifs.`)
console.log('Bâtiments :', Object.entries(game.levels).map(([id, level]) => `${id} ${level}`).join(', '))
console.log('Héros :', game.heroes.map((hero) => `${hero.id} niv. ${hero.level}`).join(', ') || 'aucun')
const worn = game.heroes.flatMap((hero) => Object.values(hero.equipment).map((item) => `${hero.id} : ${item!.kind} ${item!.rarity} niv. ${item!.level}`))
console.log('Équipement :', worn.join(', ') || 'aucun', `· coffre : ${game.items.length} objet(s)`)
console.log(`Batailles gagnées : ${game.stats.victories} · bandes vaincues : ${game.stats.bandsDefeated}`)
console.log(`Raids repoussés : ${game.stats.raidsRepelled} · pillages subis : ${pillages}`)
const percent = (share: number) => `${Math.round(share * 1000) / 10} %`
console.log(
  `Combats dehors : ${fights.count} · troupes tombées : ${percent(fights.sent ? fights.lost / fights.sent : 0)} des envoyées` +
    ` (dont ${percent(fights.lost ? fights.wounded / fights.lost : 0)} blessées) · pire : ${percent(fights.worst)} contre ${fights.worstFoe || '—'}` +
    ` · défaites : ${fights.defeats} · déroutes : ${fights.routs}`,
)
console.log(`Dragon : ${game.dragon ? `${game.dragon.stage}, niveau ${dragonLevel(game)}` : 'aucun'}`)
console.log(`Temps passé en famine : ${time(famine)}`)
