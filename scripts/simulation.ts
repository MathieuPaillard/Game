// Un joueur virtuel suit la chaîne d'objectifs depuis une nouvelle partie, et affiche le temps de
// jeu qu'il lui faut pour chacun. Pratique après avoir changé des chiffres dans config.ts : on
// voit tout de suite si le début de partie devient trop lent, trop rapide, ou si un objectif bloque.
//
//   npm run simulation              (Humains, graine 42)
//   npm run simulation -- orcs 7    (une autre race, une autre graine du hasard)
//   npm run simulation -- orcs 7 seul    (un seul héros au combat : ce que coûte la limite de commandement)
//
// Ce joueur est simple : il construit ce que demande l'objectif (et économise pour ça ; à partir du Château 6, il
// prépare le palier avec l'Académie et la Caserne), entraîne une garde mêlée (des guerriers devant, des archers
// derrière : au corps à corps, seul le premier rang se bat) et les troupes que demande l'objectif, recrute Ysolde et
// Durgan (et place leurs points), puis Garrok et Faëlan dès qu'il a plus de troupes que ses héros ne peuvent en mener
// (ils partent alors ensemble, chacun avec son armée, contre la même cible), fait des recherches (d'abord celle que demande l'objectif), lance la Moisson
// abondante, et envoie toutes ses troupes contre la bande la plus proche qu'elle peut battre (ou récolter, quand
// l'objectif le demande), ou contre un camp qu'elle peut battre (un camp garde la force qu'il avait en s'installant : la
// cité finit par le dépasser ; d'abord celui que demande l'objectif). Quand l'objectif demande un camp fort et qu'il
// n'y en a aucun à sa portée, son armée part au loin, vers le cœur des Marches, et attend qu'un camp s'installe près
// d'elle (chaque fois dans une autre direction). Quand un raid marche sur la cité, son armée part l'intercepter. Il
// couve l'œuf de dragon dès qu'il peut, et emmène le dragon à chaque combat. Un vrai joueur fera mieux, ou moins bien.

import { MAP_CENTER } from '../src/game/geography.ts'
import {
  ACTIVITY_MARGIN,
  ARMY_ACTIVITY_RADIUS,
  CITY_ACTIVITY_RADIUS,
  GEAR_PIECES,
  MONSTER_ATTACK_SCALE,
  QUESTS,
  RACES,
  RANK_BUILDINGS,
  UNITS,
  type Army,
  type AttributeId,
  type BuildingId,
  type HeroId,
  type MonsterId,
  type QuestGoal,
  type Point,
  type RaceId,
  type TechId,
  type UnitId,
} from '../src/game/config.ts'
import {
  advance,
  constructionOf,
  maxArmies,
  maxConstructions,
  allTroops,
  armyOf,
  armySize,
  bandsNearPath,
  castSpell,
  checkCast,
  checkCraft,
  campDefenders,
  foeLevel,
  getBandKind,
  getCampKind,
  checkAttribute,
  checkDragon,
  checkEquip,
  checkHatch,
  checkHealing,
  checkRepair,
  checkMarch,
  checkRecruit,
  checkResearch,
  checkScout,
  checkTalent,
  commandLimit,
  checkTraining,
  checkUpgrade,
  claimQuest,
  currentQuest,
  distance,
  dragonLevel,
  equipItem,
  fitTroops,
  getHero,
  getItemKind,
  getTech,
  talentTrees,
  getMonster,
  getUnit,
  hatchEgg,
  itemAttributes,
  learnTalent,
  maxTrainingBatch,
  netPerHour,
  newGame,
  orderArmy,
  questDone,
  raiseAttribute,
  questProgress,
  recruitHero,
  researchAcademyLevel,
  sendScout,
  startMarch,
  targetPosition,
  startCrafting,
  startResearch,
  startTraining,
  startHealing,
  startRepair,
  startUpgrade,
  nextToHeal,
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
/** Au-delà d'une semaine de jeu, on s'arrête. */
const LIMIT = 7 * 24 * 3600_000
/**
 * Un objectif qui n'avance plus pendant 24 heures de jeu est considéré comme bloquant (le Château 10 se bâtit en
 * 6 heures, l'Académie 10 en 7 h 30, et la grande recherche du rang II dure 7 heures).
 */
const STUCK = 24 * 3600_000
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
  // La Caserne pour les troupes (celle de sa race en demande le niveau 4), et pour la grande recherche du rang II.
  if (goal && ['troops', 'victories', 'bands', 'heroLevel', 'families', 'raceTroops', 'tech'].includes(goal.kind)) wanted.push('barracks')
  if (goal?.kind === 'research' || goal?.kind === 'tech') wanted.push('academy')
  // Le Relais des éclaireurs, pour en envoyer un.
  if (goal?.kind === 'scouted' && state.levels.scoutRelay < 1) wanted.push('scoutRelay')
  // La nourriture d'abord, quand l'armée mange presque tout ce que les fermes produisent.
  if (netPerHour(state).food < 200) wanted.push('farm')
  const economy = [...ECONOMY].sort((a, b) => state.levels[a] - state.levels[b])
  // À partir du Château 6, il prépare le palier : l'Académie, la Caserne et la Forge passent avant l'économie (pour la
  // grande recherche du rang II, qui les demande au niveau 10).
  const tier: BuildingId[] = state.levels.castle >= 6 ? ['academy', ...RANK_BUILDINGS] : []
  for (const id of [...wanted, 'castle' as const, ...tier, ...economy, 'barracks' as const, 'academy' as const]) {
    const next = upgrade(state, nextStep(state, id), now)
    if (next) return build(next, now)
  }
  return state
}

/** Un raid en marche vers la cité : le joueur part l'intercepter. */
function incomingRaid(state: GameState): Target | null {
  const raid = state.bands.find((band) => band.raid && band.since !== null)
  return raid && safeWay(state, { type: 'band', band: raid.id }, state.troops) ? { type: 'band', band: raid.id } : null
}

/** La force de troupes, une règle grossière : leur attaque totale fois leur vie totale. */
function troopStrength(troops: Partial<Record<UnitId, number>>): number {
  let attack = 0
  let health = 0
  for (const [id, count] of Object.entries(troops) as [UnitId, number][]) {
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

/**
 * Le camp le plus proche, de ce niveau ou plus, que ces troupes (la garde de la cité, sans précision) peuvent
 * battre : deux fois plus fortes que lui.
 */
function beatableCamp(state: GameState, level: number, troops: Partial<Record<UnitId, number>> = state.troops): Target | null {
  const army = troopStrength(troops)
  const camp = state.camps
    .filter((c) => getCampKind(c.kind).level >= level && army >= 2 * monsterStrength(campDefenders(c)))
    .filter((c) => safeWay(state, { type: 'camp', camp: c.id }, { ...armyOf({}), ...troops }))
    .sort((a, b) => distance(state.city, a.position) - distance(state.city, b.position))[0]
  return camp ? { type: 'camp', camp: camp.id } : null
}

/** Jusqu'où s'éloigne l'éclaireuse : assez loin de la cité pour que les camps s'installent autour d'elle. */
const LOOKOUT_DISTANCE = CITY_ACTIVITY_RADIUS + 150
/** Les éclaireuses déjà parties. */
let lookouts = 0

/**
 * Un point au loin, vers le cœur des Marches, que ces troupes peuvent atteindre : une armée qui s'y arrête fait
 * venir un camp près d'elle, plus fort que ceux qui entourent la cité.
 */
function lookout(state: GameState, troops: Army, hero: HeroId | null): Target | null {
  const dx = MAP_CENTER.x - state.city.x
  const dy = MAP_CENTER.y - state.city.y
  const length = Math.sqrt(dx * dx + dy * dy)
  // Chaque fois dans une autre direction : là où elle est déjà allée, un camp trop fort a peut-être pris la place.
  const turns = [0, 0.5, -0.5, 1, -1]
  for (let k = 0; k < turns.length; k++) {
    const turn = turns[(lookouts + k) % turns.length]
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
    const x = state.city.x + ((dx * cos - dy * sin) / length) * LOOKOUT_DISTANCE
    const y = state.city.y + ((dx * sin + dy * cos) / length) * LOOKOUT_DISTANCE
    const target: Target = { type: 'point', x: Math.round(x), y: Math.round(y) }
    if (checkMarch(state, target, troops, hero, false).ok) return target
  }
  return null
}

/** Où envoyer un éclaireur : vers le cœur des Marches, sous la brume, un endroit qu'un chemin atteint. */
function scoutPlace(state: GameState): Point | null {
  const dx = MAP_CENTER.x - state.city.x
  const dy = MAP_CENTER.y - state.city.y
  const length = Math.sqrt(dx * dx + dy * dy)
  for (const turn of [0, 0.5, -0.5, 1, -1]) {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
    const place = {
      x: Math.round(state.city.x + ((dx * cos - dy * sin) / length) * 2500),
      y: Math.round(state.city.y + ((dx * sin + dy * cos) / length) * 2500),
    }
    if (checkScout(state, place).ok) return place
  }
  return null
}

/** Le chemin de la cité à cette cible passe-t-il loin des bandes que ces troupes ne battraient pas ? */
function safeWay(state: GameState, target: Target, troops: Army): boolean {
  const to = targetPosition(state, target)
  if (!to) return false
  const army = troopStrength(troops)
  return bandsNearPath(state, state.city, to, target).every((band) => band.raid || army >= monsterStrength(band.monsters))
}

/**
 * La bande la plus proche que ces troupes peuvent battre : au moins aussi forte qu'elle (avec son héros et son dragon
 * en plus), sur un chemin que ne guette aucune bande trop forte. Sinon, l'armée reste à la cité.
 */
function nearestTarget(state: GameState, troops: Army): Target | null {
  const army = troopStrength(troops)
  const bands = state.bands
    .filter((band) => !band.raid && band.since !== null && army >= monsterStrength(band.monsters))
    .filter((band) => safeWay(state, { type: 'band', band: band.id }, troops))
    .sort((a, b) => distance(state.city, a.home) - distance(state.city, b.home))
  return bands[0] ? { type: 'band', band: bands[0].id } : null
}

/** La garde que le joueur veut avoir : 20 troupes, et 15 de plus par niveau du Château. */
function guard(state: GameState): number {
  return 20 + 15 * state.levels.castle
}

/** La part des guerriers dans sa garde : ils tiennent le premier rang ; les archers tirent derrière eux. */
const WARRIOR_SHARE = 0.55

/** Les héros qui combattent, dans l'ordre où il les recrute et les envoie (« seul » : le premier, et personne d'autre). */
const TEAMS: Record<RaceId, { leader: HeroId; others: HeroId[]; gatherer: HeroId }> = {
  humans: { leader: 'ysolde', others: ['aldric', 'thalia'], gatherer: 'maelle' },
  elves: { leader: 'faelan', others: ['sylvaine', 'aerin'], gatherer: 'elenwe' },
  dwarves: { leader: 'brunhild', others: ['thorin', 'hilda'], gatherer: 'durgan' },
  orcs: { leader: 'garrok', others: ['morgha', 'skarn'], gatherer: 'zugtar' },
}
const { leader: LEADER, others: OTHERS, gatherer: GATHERER } = TEAMS[race]
const FIGHTERS: HeroId[] = process.argv[4] === 'seul' ? [LEADER] : [LEADER, ...OTHERS]

/**
 * L'ordre dans lequel ses héros complètent leurs arbres (talentTrees : 0 Commandement, 1 Combat, 2 le leur) : le leur
 * d'abord. `npm run simulation -- humans 42 seul commandement` (ou `combat`) commence par un autre.
 */
const TREE_ORDER = { commandement: [0, 1, 2], combat: [1, 2, 0] }[process.argv[5] ?? ''] ?? [2, 1, 0]

/** La troupe propre à sa race (pas ses soigneurs). */
const RACE_UNIT = UNITS.find((unit) => unit.race === race && unit.heal === undefined && unit.rank === 1)!.id

/**
 * Le bâtiment que demande l'objectif : le sien, ou, pour une recherche, l'Académie (puis la Caserne et la Forge, pour
 * une grande recherche) tant qu'elle n'en a pas le niveau.
 */
function goalBuilding(state: GameState, goal: QuestGoal | undefined): BuildingId | null {
  if (goal?.kind === 'building') return goal.building
  if (goal?.kind === 'scouted' && state.levels.scoutRelay < 1) return 'scoutRelay'
  if (goal?.kind === 'tech') {
    const tech = getTech(goal.tech)
    if (state.levels.academy < researchAcademyLevel(tech, state.techs[goal.tech] + 1)) return 'academy'
    const low = (Object.entries(tech.buildings ?? {}) as [BuildingId, number][]).find(([id, level]) => state.levels[id] < level)
    if (low) return low[0]
  }
  return null
}

function play(state: GameState, now: number): GameState {
  let g = state
  const goal = currentQuest(g)?.goal

  // Un bâtiment demandé mais trop cher, et un chantier libre pour lui : le joueur économise pour lui, sans rien
  // acheter d'autre.
  const needed = goalBuilding(g, goal)
  if (needed && g.constructions.length < maxConstructions(g) && !constructionOf(g, needed) && !checkUpgrade(g, needed).ok) {
    return upgrade(g, nextStep(g, needed), now) ?? g
  }
  g = build(g, now)

  // Les héros : un meneur pour combattre, un autre héros pour récolter ; et d'autres combattants quand ses troupes débordent.
  for (const hero of [LEADER, GATHERER]) {
    if (g.levels.barracks > 0 && checkRecruit(g, hero).ok) g = recruitHero(g, hero, now)
  }
  const fighters = FIGHTERS.filter((id) => getHero(g, id))
  const commanded = fighters.reduce((sum, id) => sum + commandLimit(g, id), 0)
  if (fighters.length > 0 && fighters.length < maxArmies(g) && armySize(g.troops) > commanded) {
    const next = FIGHTERS.find((id) => checkRecruit(g, id).ok)
    if (next) g = recruitHero(g, next, now)
  }
  // Leurs talents : un arbre après l'autre, dans l'ordre choisi, chacun de sa racine à ses sommets.
  for (const { id } of g.heroes) {
    for (const tree of TREE_ORDER) {
      for (const talent of talentTrees(id)[tree].talents) {
        // Pas de marche plus rapide pour l'un des combattants : ses armées n'arriveraient plus ensemble. Le Pas cadencé,
        // que tous prennent, ne les sépare pas.
        if (tree === 2 && talent.effect.kind === 'marchSpeed' && FIGHTERS.includes(id)) continue
        while (checkTalent(g, id, talent.id).ok) g = learnTalent(g, id, talent.id, now)
      }
    }
  }
  // Leurs attributs : les combattants se renforcent (Force et Vigueur tour à tour), le récolteur devient plus robuste.
  const attributes: [HeroId, AttributeId][] = [
    ...[LEADER, ...OTHERS].flatMap((id): [HeroId, AttributeId][] => [
      [id, 'strength'],
      [id, 'vigor'],
    ]),
    [GATHERER, 'vigor'],
  ]
  for (const [hero, attribute] of attributes) {
    if (getHero(g, hero) && checkAttribute(g, hero, attribute).ok) g = raiseAttribute(g, hero, attribute, now)
  }
  // Son équipement : à la cité, le meneur prend l'objet du coffre qui donne le plus de points, s'il vaut mieux que le sien.
  const worth = (item: Item) => Object.values(itemAttributes(item)).reduce((sum, points) => sum + points, 0)
  for (const item of [...g.items].sort((a, b) => worth(b) - worth(a))) {
    const leader = getHero(g, LEADER)
    const worn = leader?.equipment[getItemKind(item.kind).slot]
    if (leader && (!worn || worth(worn) < worth(item)) && checkEquip(g, item.id, LEADER).ok) g = equipItem(g, item.id, LEADER, now)
  }

  // Une recherche à la fois : celle que demande l'objectif, sinon la première possible.
  if (g.levels.academy > 0 && !g.research) {
    const asked: TechId[] = goal?.kind === 'tech' ? [goal.tech] : []
    const techs: TechId[] = [...asked, 'agriculture', 'forge', 'tools', 'armor', 'command', 'alchemy', 'masonry', 'forcedMarch']
    const tech = techs.find((id) => checkResearch(g, id).ok)
    if (tech) {
      g = startResearch(g, tech, now)
      if (process.argv[4] === 'recherches' && g.research) {
        console.log(
          `${time(now - T0).padStart(11)}     (recherche : ${tech} niv. ${g.research.targetLevel}, ${time(g.research.endsAt - now)})`,
        )
      }
    }
  }

  // La Forge : la pièce la moins avancée, pour les guerriers et les archers de sa garde ; pas quand l'objectif attend une
  // recherche qui n'a pas encore commencé.
  const waiting = goal?.kind === 'tech' && g.research?.tech !== goal.tech
  const pieces = (['warrior', 'archer'] as const)
    .flatMap((family) => GEAR_PIECES.map((piece) => ({ family, piece })))
    .sort((a, b) => g.gear[a.family][a.piece] - g.gear[b.family][b.piece])
  if (!waiting && checkCraft(g, pieces[0].family, pieces[0].piece).ok) g = startCrafting(g, pieces[0].family, pieces[0].piece, now)

  // Les blessés de l'hôpital : autant qu'il y a de lits libres, dès qu'on le peut.
  const hurt = nextToHeal(g)
  if (checkHealing(g, hurt).ok) g = startHealing(g, hurt, now)

  // Les dégâts des sièges : on répare tout, dès qu'on le peut.
  if (checkRepair(g, 'all').ok) g = startRepair(g, 'all', now)

  // L'œuf de dragon : on le couve dès que l'aire est construite.
  if (checkHatch(g).ok) g = hatchEgg(g, now)

  // Un éclaireur, quand l'objectif le demande : il part explorer vers le cœur des Marches.
  if (goal?.kind === 'scouted') {
    const place = scoutPlace(g)
    if (place) g = sendScout(g, place, now)
  }

  // La Moisson abondante, depuis la Tour des mages : quand l'objectif le demande, ou quand le mana abonde ; mais pas
  // quand l'objectif attend une recherche qui n'a pas encore commencé (son mana lui est réservé).
  const saving = goal?.kind === 'tech' && g.research?.tech !== goal.tech
  if ((goal?.kind === 'spells' || (g.resources.mana > 3000 && !saving)) && checkCast(g, 'harvest').ok) g = castSpell(g, 'harvest', now)

  // Une garde mêlée, en gardant de quoi manger : des guerriers devant, des archers derrière.
  const warriors = Math.round(guard(g) * WARRIOR_SHARE)
  for (const [unit, wanted] of [
    ['warrior', warriors],
    ['archer', guard(g) - warriors],
  ] as const) {
    const count = Math.min(maxTrainingBatch(g), wanted - g.troops[unit])
    if (count > 0 && g.resources.food > 600 && checkTraining(g, unit, count).ok) g = startTraining(g, unit, count, now)
  }
  // Les troupes que demande l'objectif : de chaque famille, ou la troupe propre à sa race.
  const asked: [UnitId, number][] = []
  if (goal?.kind === 'families') for (const unit of ['warrior', 'archer', 'rider', 'mage'] as const) asked.push([unit, goal.count])
  if (goal?.kind === 'raceTroops') asked.push([RACE_UNIT, goal.count])
  for (const [unit, wanted] of asked) {
    const count = Math.min(maxTrainingBatch(g), wanted - allTroops(g)[unit])
    if (count > 0 && checkTraining(g, unit, count).ok) g = startTraining(g, unit, count, now)
  }

  // Une armée qui attend rentre à la cité ; la suivante part combattre, ou récolter si l'objectif le demande.
  // Pour un camp fort que l'objectif demande et qui n'est pas encore là, l'éclaireuse attend au loin qu'il
  // s'installe près d'elle, puis l'attaque si elle peut le battre.
  const strong = goal?.kind === 'camps' && goal.level >= 3 ? goal.level : null
  for (const army of g.armies) {
    if (army.status !== 'idle') continue
    const prey = strong ? beatableCamp(g, strong, army.troops) : null
    // L'éclaireuse, au loin, tant qu'aucun camp ne s'est installé près d'elle.
    const lonely =
      strong !== null &&
      distance(army.position, g.city) >= CITY_ACTIVITY_RADIUS &&
      !g.camps.some((camp) => distance(camp.position, army.position) <= ARMY_ACTIVITY_RADIUS + ACTIVITY_MARGIN)
    if (prey) g = orderArmy(g, army.id, prey, now)
    else if (!lonely) g = orderArmy(g, army.id, { type: 'city' }, now)
  }
  // Pour repousser un raid, l'armée l'attend à la cité tant qu'il n'est pas en vue.
  const raid = incomingRaid(g)
  const waitForRaid = currentQuest(g)?.goal.kind === 'raids' && !raid
  // Après des pertes, le joueur attend d'avoir reformé les trois cinquièmes de sa garde (sauf pour un raid).
  const ready = armySize(g.troops) >= Math.max(20, 0.6 * guard(g)) || (raid !== null && armySize(g.troops) >= 20)
  if (g.armies.length === 0 && ready && !waitForRaid) {
    const goal = currentQuest(g)?.goal
    const gathering = !raid && goal?.kind === 'gathered'
    const nodes = [...g.nodes]
      .filter((node) => safeWay(g, { type: 'node', node: node.id }, g.troops))
      .sort((a, b) => distance(g.city, a.position) - distance(g.city, b.position))
    // Toutes les troupes que ses héros peuvent mener : des guerriers devant, et ce qu'il a entraîné d'autre.
    const hero = gathering ? (getHero(g, GATHERER) ? GATHERER : null) : getHero(g, LEADER) ? LEADER : null
    // Une seule armée pour récolter ; pour combattre, autant de héros que d'armées possibles, tant qu'il reste des troupes.
    const lead = fitTroops(g.troops, commandLimit(g, hero))
    const others = gathering ? [] : FIGHTERS.filter((id) => id !== hero && getHero(g, id)).slice(0, maxArmies(g) - 1)
    const together = others.reduce((sum, id) => sum + commandLimit(g, id), commandLimit(g, hero))
    const troops = fitTroops(g.troops, together)
    // Un camp qu'elle peut battre : celui que demande l'objectif ; s'il n'y en a aucun d'aussi fort, l'armée part
    // au loin pour en faire venir un ; sinon n'importe quel camp (son butin est gros, et un autre viendra à sa place).
    const asked = goal?.kind === 'camps' ? beatableCamp(g, goal.level, troops) : null
    const explore = strong !== null && !raid && !asked ? lookout(g, lead, hero) : null
    const camp = asked ?? explore ?? beatableCamp(g, 1, troops)
    const target: Target | null = raid ?? camp ?? (gathering && nodes[0] ? { type: 'node', node: nodes[0].id } : nearestTarget(g, troops))
    const dragon = !gathering && checkDragon(g).ok
    if (target && checkMarch(g, target, lead, hero, dragon).ok) {
      g = startMarch(g, target, lead, now, hero, dragon)
      for (const id of others) {
        const part = fitTroops(g.troops, commandLimit(g, id))
        if (armySize(part) >= 20 && checkMarch(g, target, part, id).ok) g = startMarch(g, target, part, now, id)
      }
      if (target === explore) lookouts++
    }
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
// Le secours entre bandes : les bandes accourues (par bataille, vues à chaque coup d'œil), et la durée des combats dehors.
const helped = new Map<number, number>()
let seconds = 0
let crowded = 0
function countFight(report: BattleReport): void {
  if (report.army === null || report.foe.type === 'trap') return
  const sent = armySize(report.sent)
  const lost = armySize(report.lost)
  if (sent === 0) return
  fights.count++
  seconds += (report.at - report.startedAt) / 1000
  if (report.foes.length > 1) crowded++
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
    console.log(
      `${time(report.at - T0).padStart(11)}     ${foeName(report.foe)} : ${lost}/${sent} tombés (${Math.round(share * 100)} %), ${outcome}`,
    )
  }
}
console.log(`Race : ${race} · graine du hasard : ${seed}\n`)
for (let now = T0 + STEP; now <= T0 + LIMIT; now += STEP) {
  const before = game.updatedAt
  for (const battle of game.battles) if (battle.helpers) helped.set(battle.id, battle.helpers)
  game = advance(game, now)
  if (game.resources.food < 1 && netPerHour(game).food < 0) famine += STEP
  // Les sièges perdus depuis le dernier coup d'œil : la cité a été pillée. Et les combats dehors, comptés.
  for (const report of game.reports) {
    if (report.at > before) countFight(report)
    if (report.at > before && report.siege && report.outcome === 'defeat') {
      pillages++
      console.log(
        `${time(report.at - T0).padStart(11)}     (la cité est pillée par un raid de niveau ${report.foe.type === 'band' ? report.foe.level : '?'})`,
      )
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
    console.log(`\nBLOQUÉ depuis ${STUCK / 3600_000} h sur « ${quest.name} » : ${current} / ${target}`)
    // Une recherche demandée : celle en cours, ou ce qui l'empêche de commencer.
    if (quest.goal.kind === 'tech') {
      const research = game.research
      const check = checkResearch(game, quest.goal.tech)
      if (research) console.log(`Recherche en cours : ${research.tech}, finie dans ${time(research.endsAt - game.updatedAt)}`)
      else console.log(`La recherche ne peut pas commencer : ${check.ok ? '(elle le peut)' : check.reason}`)
    }
    break
  }
  game = play(game, now)
}

console.log(`\nFin : ${time(game.updatedAt - T0)} de jeu, ${game.quests.length} / ${QUESTS.length} objectifs.`)
console.log(
  'Bâtiments :',
  Object.entries(game.levels)
    .map(([id, level]) => `${id} ${level}`)
    .join(', '),
)
console.log('Héros :', game.heroes.map((hero) => `${hero.id} niv. ${hero.level}`).join(', ') || 'aucun')
const worn = game.heroes.flatMap((hero) =>
  Object.values(hero.equipment).map((item) => `${hero.id} : ${item!.kind} ${item!.rarity} niv. ${item!.level}`),
)
console.log('Équipement :', worn.join(', ') || 'aucun', `· coffre : ${game.items.length} objet(s)`)
console.log(`Batailles gagnées : ${game.stats.victories} · bandes vaincues : ${game.stats.bandsDefeated}`)
console.log(`Raids repoussés : ${game.stats.raidsRepelled} · pillages subis : ${pillages}`)
const percent = (share: number) => `${Math.round(share * 1000) / 10} %`
console.log(
  `Combats dehors : ${fights.count} · troupes tombées : ${percent(fights.sent ? fights.lost / fights.sent : 0)} des envoyées` +
    ` (dont ${percent(fights.lost ? fights.wounded / fights.lost : 0)} blessées) · pire : ${percent(fights.worst)} contre ${fights.worstFoe || '—'}` +
    ` · défaites : ${fights.defeats} · déroutes : ${fights.routs}`,
)
const calls = [...helped.values()].reduce((sum, n) => sum + n, 0)
console.log(
  `Secours : ${calls} bandes parties aider les leurs, dans ${helped.size} batailles · combats contre plusieurs adversaires : ${crowded}` +
    ` · durée moyenne : ${Math.round(fights.count ? seconds / fights.count : 0)} s`,
)
console.log(`Dragon : ${game.dragon ? `${game.dragon.stage}, niveau ${dragonLevel(game)}` : 'aucun'}`)
console.log(`Temps passé en famine : ${time(famine)}`)
