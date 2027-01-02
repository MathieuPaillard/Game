import { describe, expect, it, vi } from 'vitest'
import { isStrongAgainst, statsOf } from './battle.ts'
import { withoutLuck } from './chance.ts'
import { insideAny, routeLength, walk } from './terrain.ts'
import {
  DAY,
  assaultAfter,
  challengeAt,
  contractsOf,
  dayOf,
  festivalAt,
  festivalChallengeAt,
  invasionAt,
  openContractDays,
} from './events.ts'
import {
  ENCAMPMENTS,
  GEOGRAPHY,
  MOUNTAINS,
  bandSpotsNear,
  campKindAt,
  campSpotsNear,
  levelOf,
  levelAround,
  levelRange,
  nodeSpotsNear,
  raidGatesAround,
} from './geography.ts'
import { getPlace, guardianCamp, placeEffects, placeKind, placeResource } from './holy.ts'
import { emptyFog, isExplored, reveal } from './fog.ts'
import { restoreState } from './save.ts'
import {
  DRAGON_BREATH_EVERY,
  DRAGON_BREATH_TARGETS,
  DRAGON_NATURES,
  GIFT_CASTLE_LEVEL,
  GUARDIANS_CASTLE,
  LEVEL_CASTLES,
  GUILD_TECHS,
  GUILD_HALL_BOOST,
  ARMOR_SCALE,
  CRITICAL_POWER,
  DRAGON_STATS,
  MORALE_MAX,
  MORALE_SHAKEN,
  MORALE_SHAKEN_MALUS,
  POISON_ROUNDS,
  AGILITY_CRITICAL,
  HERO_ATTRIBUTE_POINTS,
  HERO_FALL_MORALE,
  HERO_REST_SECONDS,
  RAGE_MAX,
  RAGE_PER_ROUND,
  SPIRIT_MORALE,
  STRENGTH_ATTACK,
  VIGOR_DEFENSE,
  VIGOR_HEALTH,
  CHEST_MAX,
  ITEM_DROPS,
  STONE_DROPS,
  ITEM_KINDS,
  ITEM_LEVEL_STEP,
  RARITIES,
  SLOTS,
  type CombatStats,
  BAND_KINDS,
  BAND_SPAWN_SECONDS,
  BAND_TIER_LEVELS,
  BATTLE_DAMAGE_SCALE,
  BATTLE_ROUND_SECONDS,
  HELP_ALONE_CASTLE_LEVEL,
  HELP_CASTLE_LEVEL,
  HELP_RADIUS,
  MELEE_ROUND_LOSS,
  CIRCLE_LEVEL_STEP,
  COST_POWER,
  COUNTER_BONUS,
  DRAGON_FAMILY,
  DRAGON_HATCH_COST,
  DRAGON_HATCH_SECONDS,
  DRAGON_MAX_LEVEL,
  DRAGON_REST_SECONDS,
  DRAGON_UPKEEP_PER_LEVEL,
  HEROES,
  HERO_MAX_LEVEL,
  MAX_BAND_LEVEL,
  MAX_BANDS,
  BAND_AGGRO_MAX_LEVEL,
  CITY_SPOT_CLEAR,
  CAMP_SPOT_CLEAR,
  ACTIVITY_MARGIN,
  ARMY_ACTIVITY_RADIUS,
  ARMY_BANDS,
  CITY_ACTIVITY_RADIUS,
  MANA_MAX,
  MANA_PER_ROUND,
  MANA_REFILL_SECONDS,
  ASSAULT_LEVEL_BONUS,
  ASSAULT_RAIDS,
  ASSAULT_REWARD_HOURS,
  CHALLENGE_THEMES,
  CONTRACT_GOALS,
  CONTRACT_REWARD_HOURS,
  FESTIVAL_REWARD_BOOST,
  INVASION_LOOT,
  TIER_REWARD_HOURS,
  TIER_STONES,
  type ActivityId,
  MAX_LEVEL,
  MAX_NODES,
  MAX_RANK,
  MIN_BATTLE_ROUNDS,
  NODE_SPAWN_SECONDS,
  PATROL_RADIUS,
  PLAN_MAX_STEPS,
  PATROL_SPEED,
  QUESTS,
  RACES,
  RAID_CASTLE_LEVEL,
  REGROUP_SECONDS,
  TRAP_RADIUS,
  RAID_FIRST_SECONDS,
  RAID_INTERVAL_SECONDS,
  RAID_LEVEL_EVERY,
  RAID_LOAD_GROWTH,
  RAID_LOAD_PER_MONSTER,
  RAID_PLUNDER_SHARE,
  RAID_RESPITE_SECONDS,
  RAID_SPEED,
  RANK_COST,
  RANK_STEP,
  RANK_STRENGTH,
  RESOURCE_IDS,
  SECOND_CONSTRUCTION_CASTLE_LEVEL,
  HEAL_COST_SHARE,
  SIEGE_WAIT_SECONDS,
  SPELLS,
  STAFF_ATTACK,
  START_BANDS,
  START_LEVELS,
  START_NODES,
  START_RESOURCES,
  UNITS,
  UNIT_IDS,
  WALL_GUARDS_PER_LEVEL,
  WORLD,
  type Army,
  type BandKindId,
  type BuildingId,
  type CampId,
  type CampKindId,
  type DragonNature,
  type Attributes,
  type HeroId,
  type MonsterId,
  type Point,
  type QuestDef,
  type ResourceId,
  type TechId,
  type UnitDef,
  CAMP_RESPAWN_SECONDS,
  CIRQUE_WALL,
  ZONE_LEVELS,
  TRIAL_BOOST,
  CHASE_LEASH,
  CHASE_SPEED,
  BAND_GROWTH,
  BAND_SIZE,
  CAMP_KINDS,
  CAMP_LOOT,
  CAMP_STRENGTH,
  CAMP_SPAWN_SECONDS,
  CITY_CAMPS,
  START_CAMPS,
  MONSTER_ATTACK_SCALE,
  FRONT_RANK,
  MONSTER_CASTLE_POWER,
  MONSTER_COUNT_SCALE,
  MONSTER_GROWTH_MAX_CASTLE,
  ENCIRCLED_ATTACK_MALUS,
  MAX_ATTACKERS,
  REAR_ATTACK_BONUS,
  SIDE_ATTACK_BONUS,
  TRAP_DAMAGE,
  WATCH_RADIUS,
  WAR_CASTLE_LEVEL,
  WAR_RESPITE_SECONDS,
  ARMY_SIGHT,
  CITY_SIGHT,
  FOG_CELL,
  MAX_SCOUT_REPORTS,
  SCOUT_EXPLORE_RADIUS,
  SCOUT_LEVEL_STEP,
  SCOUT_SPEED,
  SCOUT_SPEED_PER_LEVEL,
  SOUND_DEFENSE,
  SPY_CASTLE_LEVEL,
} from './config.ts'
import {
  addResources,
  advance,
  aggroRadius,
  allySurvivors,
  armyOf,
  armySize,
  bandGrowth,
  cityBandGrowth,
  bandLoot,
  bandMonsters,
  bossOf,
  bandPosition,
  CAMP_BASE_GROWTH,
  campDefenders,
  campGrowth,
  campFoe,
  campLoot,
  fullBand,
  monsterGrowth,
  raidGrowth,
  raidToughness,
  bandsNearPath,
  buildingOutput,
  challengeProgress,
  foeLoot,
  foeSurvivors,
  fighterHealth,
  carryCapacity,
  castSpell,
  checkCast,
  checkClaim,
  checkCost,
  checkGift,
  checkDismiss,
  checkDragon,
  checkFinish,
  checkHatch,
  checkHealing,
  checkMarch,
  checkMarchSlot,
  checkOrder,
  checkRecruit,
  checkResearch,
  checkTraining,
  checkUpgrade,
  claimQuest,
  currentQuest,
  dismissTroops,
  distance,
  dragonArmy,
  dragonAttack,
  dragonHealth,
  dragonLevel,
  dragonMaxHealth,
  dragonXpForLevel,
  emptyArmy,
  emptyResources,
  finishNow,
  nextToHeal,
  frontRank,
  fullMana,
  hospitalBeds,
  startHealing,
  bedTime,
  careEndsAt,
  netPerHour,
  gainXp,
  giveResources,
  helpWork,
  scheduleGuild,
  workInProgress,
  gatherRate,
  getBandKind,
  getBuilding,
  getCamp,
  getCampKind,
  getHero,
  getHeroDef,
  attributePoints,
  checkAttribute,
  heroAttributes,
  heroFighting,
  heroResting,
  heroSteadiness,
  raiseAttribute,
  skillPower,
  checkEquip,
  checkUnequip,
  equipItem,
  foeLevel,
  itemAttributes,
  itemName,
  salvageItem,
  salvageValue,
  unequipItem,
  type Item,
  getMonster,
  getRace,
  getSpell,
  getTech,
  getUnit,
  hatchEgg,
  heroArmy,
  heroBonus,
  isStarving,
  learnTalent,
  bandTierLevel,
  nodeLevelAt,
  loadSize,
  manaAt,
  marchDuration,
  marchSpeed,
  maxArmies,
  maxConstructions,
  maxTrainingBatch,
  newGame,
  emptyStats,
  QUEST_COUNTED_FROM_START,
  noAttributes,
  nodeAmount,
  orderArmy,
  patrolDistance,
  patrolLoop,
  productionPerHour,
  protectedAmount,
  questDone,
  questProgress,
  raidArrival,
  raidLevel,
  raidLoot,
  raidMonsters,
  recruitHero,
  relocateCity,
  guildHallBoost,
  techBonus,
  checkTeleport,
  teleportCity,
  castleTier,
  levelDuration,
  levelScale,
  plunderOf,
  rankTech,
  researchCost,
  researchDuration,
  routeBetween,
  canChase,
  sightRadius,
  helpersNear,
  watchtowers,
  gateOpen,
  siegeOf,
  startMarch,
  startResearch,
  startTraining,
  startUpgrade,
  trainingCost,
  trainingDuration,
  upgradeCost,
  upgradeDuration,
  upkeepPerHour,
  wallGuards,
  wallHealthBonus,
  maxLevelOf,
  xpToNextLevel,
  type Band,
  type BattleRound,
  type Camp,
  type GameState,
  type Hero,
  type Monsters,
  type ResourceNode,
  type Target,
  placeDefenders,
  placeGrowth,
  armyPosition,
  assault,
  checkWarMarch,
  checkWarOrder,
  checkWarReady,
  checkWarTarget,
  missedWar,
  sendToWar,
  startWar,
  warPlunder,
  withDefense,
  withIncoming,
  withWarResult,
  assaultPost,
  checkPostMarch,
  checkPostOrder,
  inGarrison,
  sendToPost,
  startPosting,
  withPostDefense,
  withPostLeave,
  type GarrisonFighter,
  type GuildPost,
  type IncomingAttack,
  type PostOrder,
  type WarOrder,
  checkExplored,
  checkScout,
  checkSpy,
  checkSpyTarget,
  exploredAt,
  freeScouts,
  scoutCount,
  scoutPosition,
  scoutSpeed,
  sendScout,
  spiedPower,
  spyCity,
  troopsPower,
  spyPost,
  startSpying,
  withSpotted,
  withSpyResult,
  checkPlan,
  setPlan,
  type SpyOrder,
} from './rules.ts'

// Des armées de toute taille : la limite de commandement a ses propres tests (command.test.ts).
vi.mock('./config.ts', async (original) => (await import('./testCommand.ts')).withoutCommandLimit(await original()))

const HOUR = 60 * 60 * 1000
const T0 = Date.UTC(2026, 0, 1)
const CITY_TARGET: Target = { type: 'city' }

/** Des terres libres tout autour de ce point, sur cette distance (dans huit directions) ? */
function roomAround(point: Point, reach: number): boolean {
  for (let k = 0; k < 8; k++) {
    for (let r = 100; r <= reach; r += 100) {
      const p = { x: point.x + r * Math.cos((k * Math.PI) / 4), y: point.y + r * Math.sin((k * Math.PI) / 4) }
      if (p.x < 60 || p.y < 60 || p.x > WORLD.width - 60 || p.y > WORLD.height - 60 || insideAny(p, MOUNTAINS)) return false
    }
  }
  return true
}

/**
 * La cité des tests : une place de départ où les monstres sont faibles, avec des terres libres sur 800
 * tout autour. Les parties des tests y ont leur cité (richGame, withFood).
 */
const CITY: Point = GEOGRAPHY.starts.find((start) => levelOf(start) <= 2 && roomAround(start, 800))!

/** Où se tiennent les camps des tests autour de leur cité : un de chaque sorte, chacun de son côté. */
const CAMP_PLACES: Point[] = [
  { x: 350, y: 0 },
  { x: 0, y: 400 },
  { x: -450, y: 0 },
  { x: 0, y: -500 },
  { x: 420, y: 420 },
]

/**
 * Les camps des parties de test (richGame, withFood) : un de chaque sorte, posé tout près de la cité des tests,
 * avec la force d'un camp installé autour d'une cité au Château 1 (CAMP_BASE_GROWTH).
 */
const TEST_CAMPS: Camp[] = CAMP_KINDS.map((kind, i) => ({
  id: `camp-${9001 + i}`,
  kind: kind.id,
  position: { x: CITY.x + CAMP_PLACES[i].x, y: CITY.y + CAMP_PLACES[i].y },
  growth: CAMP_BASE_GROWTH,
}))

/** Le camp de cette sorte, dans les parties de test. */
function campOf(kind: CampKindId): CampId {
  return TEST_CAMPS.find((camp) => camp.kind === kind)!.id
}

/** Le camp des parties de test qui porte ce nom. */
function testCamp(id: CampId): Camp {
  return TEST_CAMPS.find((camp) => camp.id === id)!
}

/** Un endroit au-delà de la première barrière, avec des terres libres sur 800 tout autour. */
const MIDDLE: Point = (() => {
  for (let y = 200; y < WORLD.height; y += 400) {
    for (let x = 200; x < WORLD.width; x += 400) {
      if (levelRange({ x, y })[0] === ZONE_LEVELS[1][0] && roomAround({ x, y }, 800)) return { x, y }
    }
  }
  throw new Error('Aucun endroit libre au-delà de la première barrière')
})()

/** Le premier grand campement de la carte : les tests du relief et des grands campements s'y passent. */
const CROCS = ENCAMPMENTS[0]
const CROCS_ENTRANCE = GEOGRAPHY.passes.find((pass) => pass.id === CROCS.id)!.entrance

/** Le point à `k` de `from` sur la droite qui va vers `to` (au-delà de `to` si `k` est plus grand, à l'opposé s'il est négatif). */
function toward(from: Point, to: Point, k: number): Point {
  const d = distance(from, to)
  return { x: Math.round(from.x + ((to.x - from.x) * k) / d), y: Math.round(from.y + ((to.y - from.y) * k) / d) }
}

/** Le point à `k` du centre du cirque, à `degrees` de la direction de son entrée (dans le sens des aiguilles d'une montre). */
function fromCrocs(degrees: number, k: number): Point {
  const angle = Math.atan2(CROCS_ENTRANCE.y - CROCS.center.y, CROCS_ENTRANCE.x - CROCS.center.x) + (degrees * Math.PI) / 180
  return { x: Math.round(CROCS.center.x + k * Math.cos(angle)), y: Math.round(CROCS.center.y + k * Math.sin(angle)) }
}

/** Devant l'entrée du cirque, côté Marches : la cité des tests du grand campement (`atCrocs`), et un endroit un peu plus loin. */
const OUTSIDE = toward(CROCS.center, CROCS_ENTRANCE, distance(CROCS.center, CROCS_ENTRANCE) + 400)
const AWAY = toward(CROCS.center, CROCS_ENTRANCE, distance(CROCS.center, CROCS_ENTRANCE) + 500)
/** Le milieu de la porte, et un endroit au-delà, dans la zone suivante. */
const GATE: Point = {
  x: CROCS.gate.reduce((sum, point) => sum + point.x, 0) / CROCS.gate.length,
  y: CROCS.gate.reduce((sum, point) => sum + point.y, 0) / CROCS.gate.length,
}
const BEYOND = toward(CROCS.gateFront, GATE, distance(CROCS.gateFront, GATE) + 250)

/** La même partie, avec sa cité devant l'entrée du grand campement. */
function atCrocs(game: GameState): GameState {
  return { ...game, city: { ...OUTSIDE } }
}

/**
 * Le grand campement vidé de ses monstres (comme après une victoire : il ne se repeuplera que dans
 * deux heures), ses pièges désarmés, sa porte fermée : il ne reste que son relief.
 */
function emptied(game: GameState): GameState {
  return {
    ...game,
    bands: game.bands.filter((band) => band.encampment !== CROCS.id),
    encampments: {
      ...game.encampments,
      [CROCS.id]: { resetAt: game.updatedAt + CAMP_RESPAWN_SECONDS * 1000, gateOpen: false, sprung: CROCS.traps.map((_, i) => i) },
    },
  }
}

/**
 * Une partie aux ressources illimitées, sans bandes ni gisements sur la carte (ni à venir) :
 * pour tester les règles sans dépendre de l'équilibrage ni du hasard.
 */
function richGame(levels: Partial<Record<BuildingId, number>> = {}, troops: Partial<Army> = {}, time = T0): GameState {
  const game = newGame('humans', time)
  const resources = emptyResources()
  for (const id of RESOURCE_IDS) resources[id] = 1e9
  return {
    ...game,
    city: { ...CITY },
    // La cité des tests voit ses alentours, comme une cité qui vient de naître là.
    explored: reveal(emptyFog(), CITY, CITY_SIGHT),
    resources,
    levels: { ...game.levels, ...levels },
    troops: { ...game.troops, ...troops },
    bands: [],
    nextBandAt: null,
    nodes: [],
    nextNodeAt: null,
    // Un camp de chaque sorte, toujours aux mêmes places, et aucun autre ne vient.
    camps: TEST_CAMPS,
    nextCampAt: null,
    // Sans grand campement : ses bandes ne viennent pas gêner les tests (withEncampment le remet).
    encampments: {},
  }
}

/** La même partie, où plus rien n'apparaît (une armée qui sort relance les apparitions : on les coupe à nouveau). */
function quiet(game: GameState): GameState {
  return { ...game, nextBandAt: null, nextNodeAt: null, nextCampAt: null }
}

/** Les bandes de la carte, sans celles du grand campement. */
function patrols(game: GameState): Band[] {
  return game.bands.filter((band) => band.encampment === null)
}

/** La même partie, avec certaines recherches déjà faites. */
function withTechs(game: GameState, techs: Partial<Record<TechId, number>>): GameState {
  return { ...game, techs: { ...game.techs, ...techs } }
}

/** Une partie qui démarre avec une quantité de nourriture et une armée données (et une carte vide). */
function withFood(food: number, troops: Partial<Army>): GameState {
  const game = newGame('humans', T0)
  return {
    ...game,
    city: { ...CITY },
    explored: reveal(emptyFog(), CITY, CITY_SIGHT),
    resources: { ...game.resources, food },
    troops: armyOf(troops),
    bands: [],
    nextBandAt: null,
    nodes: [],
    nextNodeAt: null,
    camps: TEST_CAMPS,
    nextCampAt: null,
    // Sans grand campement : ses bandes ne viennent pas gêner les tests (withEncampment le remet).
    encampments: {},
  }
}

const toCamp = (camp: CampId): Target => ({ type: 'camp', camp })
const toBand = (band: number): Target => ({ type: 'band', band })
const toNode = (node: number): Target => ({ type: 'node', node })
const toPoint = (point: Point): Target => ({ type: 'point', x: point.x, y: point.y })

/** Installe une bande de monstres choisis. Au départ, elle est sur sa ronde, juste au nord de son repaire. */
function withBand(
  game: GameState,
  home: Point,
  monsters: Monsters,
  level = 1,
  kind: BandKindId = 'wolves',
): { game: GameState; id: number } {
  const band: Band = {
    id: game.nextId,
    kind,
    level,
    home,
    monsters,
    phase: 0,
    since: game.updatedAt,
    direction: 1,
    raid: false,
    encampment: null,
    still: false,
    chase: null,
    regroupUntil: null,
    goal: null,
    mana: fullMana(game.updatedAt),
    invasion: null,
    assault: false,
    growth: 1,
  }
  return { game: { ...game, bands: [...game.bands, band], nextId: game.nextId + 1 }, id: band.id }
}

/**
 * Lance un raid de monstres choisis vers la cité, depuis le bord de la carte. `left` : la distance
 * qu'il lui reste à parcourir (par défaut, tout le chemin).
 */
function withRaid(
  game: GameState,
  monsters: Monsters,
  left?: number,
  level = 1,
  kind: BandKindId = 'wolves',
): { game: GameState; id: number } {
  const home = raidGatesAround(game.city)[0]
  const band: Band = {
    id: game.nextId,
    kind,
    level,
    home,
    monsters,
    phase: left === undefined ? 0 : distance(home, game.city) - left,
    since: game.updatedAt,
    direction: 1,
    raid: true,
    encampment: null,
    still: false,
    chase: null,
    regroupUntil: null,
    goal: { ...game.city },
    mana: fullMana(game.updatedAt),
    invasion: null,
    assault: false,
    growth: 1,
  }
  return { game: { ...game, bands: [...game.bands, band], nextId: game.nextId + 1 }, id: band.id }
}

/** Donne à la partie un dragon de ce niveau et de cette nature, et l'aire qu'il lui faut (sans dépendre de ses combats). */
function withDragon(game: GameState, level = 1, nature: DragonNature = 'storm'): GameState {
  return {
    ...game,
    levels: { ...game.levels, dragonRoost: Math.max(game.levels.dragonRoost, level) },
    dragon: { stage: 'grown', hatchAt: null, xp: dragonXpForLevel(level), restUntil: null, nature },
  }
}

/** Un héros tout neuf : niveau 1, sans expérience, sans compétence ni attribut placé, en forme, sans équipement. */
function newHero(id: HeroId, level = 1): Hero {
  return { id, level, xp: 0, talents: {}, attributes: noAttributes(), restUntil: null, equipment: {}, formation: null, trophies: [] }
}

/** Recrute un héros, avec ses compétences déjà apprises (sans dépendre de son expérience). */
function withHero(game: GameState, id: HeroId, talents: Record<string, number> = {}): GameState {
  const hero: Hero = { ...newHero(id, HERO_MAX_LEVEL), talents }
  return { ...game, heroes: [...game.heroes.filter((h) => h.id !== id), hero] }
}

/** Installe un gisement. */
function withNode(game: GameState, position: Point, resource: ResourceId, remaining: number): { game: GameState; id: number } {
  const node: ResourceNode = { id: game.nextId, resource, level: 1, position, remaining, takenBy: null }
  return { game: { ...game, nodes: [...game.nodes, node], nextId: game.nextId + 1 }, id: node.id }
}

/**
 * Les deux parties sont les mêmes : tout est égal, sauf les ressources, des sommes de petits bouts dont
 * les tout derniers chiffres dépendent de l'ordre des additions (on les compare à un millième de
 * milliardième près, ce qui compte avec les réserves immenses des parties de test).
 */
function expectSameGame(a: GameState, b: GameState) {
  expect({ ...a, resources: null }).toEqual({ ...b, resources: null })
  for (const id of RESOURCE_IDS) {
    expect(Math.abs(a.resources[id] - b.resources[id])).toBeLessThanOrEqual(1e-12 * Math.max(1, Math.abs(b.resources[id])))
  }
}

/**
 * Dans la première mêlée, chaque groupe encore debout n'a plus qu'un souffle de vie : les deux camps
 * tomberont ensemble à la manche suivante, quels que soient les chiffres des troupes et des monstres.
 */
function lastBreath(game: GameState): GameState {
  const [battle, ...others] = game.battles
  const faint = <T extends Partial<Record<string, number>>>(health: T): T =>
    Object.fromEntries(Object.entries(health).map(([id, hp]) => [id, (hp ?? 0) > 0 ? 1 : 0])) as T
  return {
    ...game,
    battles: [
      {
        ...battle,
        allies: battle.allies.map((ally) => ({ ...ally, health: faint(ally.health) })),
        foes: battle.foes.map((foe) => ({ ...foe, health: faint(foe.health) })),
      },
      ...others,
    ],
  }
}

/** Dans la première mêlée, chaque groupe de ton camp encore debout n'a plus qu'un souffle de vie : il tombera à la manche suivante. */
function allyBreath(game: GameState): GameState {
  const [battle, ...others] = game.battles
  const faint = (health: Army): Army => Object.fromEntries(Object.entries(health).map(([id, hp]) => [id, hp > 0 ? 1 : 0])) as Army
  return { ...game, battles: [{ ...battle, allies: battle.allies.map((ally) => ({ ...ally, health: faint(ally.health) })) }, ...others] }
}

/** Dans la première mêlée, chaque groupe de monstres encore debout n'a plus qu'un souffle de vie : il tombera à la manche suivante. */
function foeBreath(game: GameState): GameState {
  const [battle, ...others] = game.battles
  const faint = (health: Monsters): Monsters =>
    Object.fromEntries(Object.entries(health).map(([id, hp]) => [id, (hp ?? 0) > 0 ? 1e-6 : 0])) as Monsters
  return { ...game, battles: [{ ...battle, foes: battle.foes.map((foe) => ({ ...foe, health: faint(foe.health) })) }, ...others] }
}

/** Combien de soldats au corps à corps se battent sur un pan, dans les parties de test (au Château 1). */
const WIDTH = frontRank(richGame())

/**
 * Ce que vaut en moyenne un coup de `a` sur `t`, sans le hasard : sa précision, l'esquive de la cible, les
 * coups critiques, et l'armure (ou la résistance, contre un sort).
 */
function meanBlow(a: CombatStats, t: CombatStats): number {
  const armor = a.magic ? t.resistance : t.defense * (1 - (a.pierce ?? 0))
  return a.precision * (1 - t.dodge) * (1 + a.critical * (CRITICAL_POWER - 1)) * (ARMOR_SCALE / (ARMOR_SCALE + armor))
}

/** Le premier combattant de ton camp dans la première mêlée (une armée, ou la cité), et le premier monstre. */
function allyIn(game: GameState) {
  return game.battles[0]?.allies[0]
}

function foeIn(game: GameState) {
  return game.battles[0]?.foes[0]
}

/** Pose la première armée dehors à cet endroit, sans ordre : pour ne pas dépendre du chemin depuis la cité. */
function placeArmy(game: GameState, position: Point): GameState {
  return { ...game, armies: [{ ...game.armies[0], position, order: null, status: 'idle' }, ...game.armies.slice(1)] }
}

/** Le point situé à la fraction `t` de la route qui va de la cité jusqu'à `to`. */
function onRoad(to: Point, t: number): Point {
  const city = CITY
  return { x: city.x + (to.x - city.x) * t, y: city.y + (to.y - city.y) * t }
}

/** Un endroit à `dx` unités à l'est de la cité (à l'ouest si `dx` est négatif). */
function nearCity(dx: number): Point {
  return { x: CITY.x + dx, y: CITY.y }
}

function total(monsters: Monsters): number {
  return Object.values(monsters).reduce((sum, count) => sum + (count ?? 0), 0)
}

/** Fait avancer la partie seconde par seconde, jusqu'à ce que `done` soit vrai (au plus une heure). */
function runUntil(game: GameState, done: (state: GameState) => boolean, limit = HOUR): GameState {
  let state = game
  for (let t = game.updatedAt + 1000; t <= game.updatedAt + limit; t += 1000) {
    state = advance(state, t)
    if (done(state)) return state
  }
  throw new Error('Il ne s’est rien passé')
}

describe('production', () => {
  it('accumule les ressources avec le temps', () => {
    const game = newGame('humans', T0)
    const later = advance(game, T0 + HOUR)
    expect(later.resources.food).toBeCloseTo(START_RESOURCES.food + productionPerHour(game).food)
  })

  it('applique le bonus de race', () => {
    const orcs = productionPerHour(newGame('orcs', T0))
    const humans = productionPerHour(newGame('humans', T0))
    const bonus = getRace('orcs').productionBonus.food ?? 0
    expect(orcs.food).toBeCloseTo(humans.food * (1 + bonus))
  })

  it('donne le même résultat d’un coup ou seconde par seconde (la partie continue hors ligne)', () => {
    const base = newGame('humans', T0)
    const game: GameState = {
      ...base,
      resources: { food: 9000, wood: 9000, stone: 9000, gold: 3000, mana: 900 },
      levels: { ...START_LEVELS, castle: 5, barracks: 1, academy: 1, mageTower: 1 },
      techs: { ...base.techs, command: 2 },
      troops: armyOf({ warrior: 95 }),
    }
    let start = startUpgrade(game, 'farm', T0)
    start = startResearch(start, 'agriculture', T0)
    start = startTraining(start, 'warrior', 5, T0)
    // Un sort, qui s'arrête en cours de route.
    start = castSpell(start, 'harvest', T0)
    // Deux héros, avec un talent chacun.
    start = learnTalent(recruitHero(start, 'ysolde', T0), 'ysolde', 'spears', T0)
    // (Durgan, un mercenaire : les Humains ne le recrutent plus.)
    start = withHero(start, 'durgan', { pickaxes: 1 })
    // Trois armées dehors : vers un camp (le plus proche), vers un gisement, et contre une bande.
    const camp = [...base.camps].sort((a, b) => distance(a.position, base.city) - distance(b.position, base.city))[0]
    start = startMarch(start, toCamp(camp.id), armyOf({ warrior: 30 }), T0, 'ysolde')
    start = startMarch(start, toNode(start.nodes[0].id), armyOf({ warrior: 30 }), T0, 'durgan')
    start = startMarch(start, toBand(start.bands[0].id), armyOf({ warrior: 35 }), T0)
    const end = T0 + 3 * HOUR

    const oneShot = advance(start, end)
    let stepped = start
    for (let t = T0; t <= end; t += 1000) stepped = advance(stepped, t)

    expect(oneShot.techs.agriculture).toBe(1)
    expect(oneShot.reports.length).toBeGreaterThanOrEqual(1)
    expect(patrols(oneShot)).toHaveLength(MAX_BANDS)
    expect(stepped.levels).toEqual(oneShot.levels)
    expect(stepped.techs).toEqual(oneShot.techs)
    expect(stepped.troops).toEqual(oneShot.troops)
    expect(stepped.reports).toEqual(oneShot.reports)
    expect(stepped.armies).toEqual(oneShot.armies)
    expect(stepped.bands).toEqual(oneShot.bands)
    expect(stepped.nodes).toEqual(oneShot.nodes)
    expect(stepped.heroes).toEqual(oneShot.heroes)
    expect(stepped.stats).toEqual(oneShot.stats)
    expect(oneShot.spells).toEqual([])
    expect(oneShot.stats.victories).toBeGreaterThanOrEqual(1)
    expect(oneShot.heroes.find((hero) => hero.id === 'ysolde')?.xp).toBeGreaterThan(0)
    for (const id of RESOURCE_IDS) expect(stepped.resources[id]).toBeCloseTo(oneShot.resources[id], 6)
  })
})

describe('constructions', () => {
  it('retire le coût et ouvre le chantier', () => {
    const game = richGame({ castle: 5 })
    const farm = getBuilding('farm')
    const next = startUpgrade(game, 'farm', T0)
    const cost = upgradeCost(farm, 2)
    for (const id of RESOURCE_IDS) expect(next.resources[id]).toBe(game.resources[id] - (cost[id] ?? 0))
    expect(next.constructions).toEqual([
      {
        building: 'farm',
        targetLevel: 2,
        startedAt: T0,
        endsAt: T0 + upgradeDuration(game, farm, 2),
      },
    ])
  })

  it('les Humains construisent plus vite', () => {
    const farm = getBuilding('farm')
    expect(upgradeDuration(newGame('humans', T0), farm, 3)).toBeLessThan(upgradeDuration(newGame('elves', T0), farm, 3))
  })

  it('termine le chantier à l’heure prévue, puis produit au nouveau niveau', () => {
    const start = startUpgrade(richGame({ castle: 5 }), 'farm', T0)
    const endsAt = start.constructions[0].endsAt
    expect(advance(start, endsAt - 1).levels.farm).toBe(1)

    const after = advance(start, endsAt + HOUR)
    expect(after.levels.farm).toBe(2)
    expect(after.constructions).toEqual([])
    const expected = productionPerHour(start).food * ((endsAt - T0) / HOUR) + productionPerHour(after).food
    expect(after.resources.food - start.resources.food).toBeCloseTo(expected)
  })
})

/** Une cité avec un hôpital de ce niveau (0 : sans hôpital). */
function withHospital(game: GameState, level: number): GameState {
  return { ...game, levels: { ...game.levels, hospital: level } }
}

describe('l’hôpital', () => {
  it('ses lits grandissent avec son niveau, et disent combien de blessés il soigne à la fois', () => {
    const game = withHospital(richGame(), 2)
    expect(hospitalBeds(withHospital(game, 0))).toBe(0)
    expect(hospitalBeds(withHospital(game, 3))).toBeGreaterThan(hospitalBeds(game))
    const beds = hospitalBeds(game)
    const full = { ...game, wounded: armyOf({ warrior: beds, archer: beds }) }
    expect(checkHealing(full, full.wounded)).toEqual({ ok: false, reason: `L’Hôpital ne soigne que ${beds} blessés à la fois` })
    const next = nextToHeal(full)
    expect(armySize(next)).toBe(beds)
    expect(Math.abs(next.warrior - next.archer)).toBeLessThanOrEqual(1)
    expect(checkHealing(full, next)).toEqual({ ok: true })
    expect(nextToHeal({ ...game, wounded: armyOf({ mage: 3 }) })).toEqual(armyOf({ mage: 3 }))
  })

  it('personne ne meurt : les tombés suivent leur armée, et n’entrent à l’hôpital qu’à son retour', () => {
    const { game, id } = withBand(richGame({}, { warrior: 400 }), nearCity(300), { goblin: 60 })
    const fought = runUntil(startMarch(game, toBand(id), armyOf({ warrior: 400 }), T0), (s) => s.reports.length > 0)
    const { lost, wounded } = fought.reports[0]
    expect(lost.warrior).toBeGreaterThan(0)
    expect(wounded).toEqual(lost)
    expect(fought.armies[0]).toMatchObject({ troops: armyOf({ warrior: 400 - lost.warrior }), wounded: lost })
    expect(fought.wounded).toEqual(armyOf({}))
    // Ils ne mangent pas, et ne portent rien.
    expect(upkeepPerHour(fought)).toBe(upkeepPerHour({ ...fought, armies: [{ ...fought.armies[0], wounded: armyOf({}) }] }))
    const home = runUntil(orderArmy(fought, fought.armies[0].id, { type: 'city' }, fought.updatedAt), (s) => s.armies.length === 0)
    expect(home.troops).toEqual(armyOf({ warrior: 400 - lost.warrior }))
    expect(home.wounded).toEqual(lost)
  })

  it('une armée entièrement vaincue : on ramène tous ses blessés, le temps de la marche', () => {
    const { game, id } = withBand(richGame({}, { warrior: 10 }), nearCity(300), { troll: 200 }, 4, 'trolls')
    const sent = startMarch(game, toBand(id), armyOf({ warrior: 10 }), T0)
    // Deux de plus, blessés dans une bataille d'avant.
    const marching = { ...sent, armies: [{ ...sent.armies[0], wounded: armyOf({ archer: 2 }) }] }
    const fighting = runUntil(marching, (s) => s.battles.length > 0)
    const lost = runUntil(allyBreath(fighting), (s) => s.reports.length > 0)
    expect(lost.armies).toEqual([])
    expect(lost.wounded).toEqual(armyOf({}))
    const all = armyOf({ warrior: 10, archer: 2 })
    expect(lost.stretchers).toEqual([{ troops: all, arriveAt: expect.any(Number) }])
    const { arriveAt } = lost.stretchers[0]
    expect(arriveAt).toBeGreaterThan(lost.updatedAt)
    expect(advance(lost, arriveAt - 1).wounded).toEqual(armyOf({}))
    const back = advance(lost, arriveAt)
    expect(back.wounded).toEqual(all)
    expect(back.stretchers).toEqual([])
    // La cité qui change de place les retrouve aussitôt.
    expect(relocateCity(lost, lost.city).wounded).toEqual(all)
  })

  it('soigner coûte une part de l’entraînement, dure autant que le plus long à soigner, puis rend les troupes à la garnison', () => {
    expect(HEAL_COST_SHARE).toBeGreaterThan(0)
    expect(HEAL_COST_SHARE).toBeLessThan(1)
    const game = { ...withHospital(richGame({ barracks: 1 }, { warrior: 2 }), 1), wounded: armyOf({ warrior: 10, archer: 4 }) }
    const troops = armyOf({ warrior: 6, archer: 4 })
    expect(checkHealing(game, troops)).toEqual({ ok: true })
    const started = startHealing(game, troops, T0)
    const warrior = getUnit('warrior')
    const archer = getUnit('archer')
    for (const id of RESOURCE_IDS) {
      const training = 6 * (warrior.cost[id] ?? 0) + 4 * (archer.cost[id] ?? 0)
      expect(game.resources[id] - started.resources[id]).toBe(training > 0 ? Math.ceil(training * HEAL_COST_SHARE - 1e-9) : 0)
    }
    expect(started.wounded).toEqual(armyOf({ warrior: 4 }))
    const endsAt = careEndsAt(started)!
    expect(endsAt - T0).toBe(Math.max(bedTime(game, 'warrior'), bedTime(game, 'archer')))
    expect(advance(started, endsAt - 1).troops).toEqual(armyOf({ warrior: 2 }))
    const healed = advance(started, endsAt)
    expect(healed.healing).toBeNull()
    expect(healed.troops).toEqual(armyOf({ warrior: 8, archer: 4 }))
  })

  it('on ne soigne que les blessés qu’on a, dans des lits libres, et il faut l’hôpital', () => {
    const game = { ...richGame(), wounded: armyOf({ warrior: 3 }) }
    expect(checkHealing(game, armyOf({ warrior: 1 }))).toEqual({ ok: false, reason: 'Construis d’abord l’Hôpital' })
    const built = withHospital(game, 1)
    expect(checkHealing(built, armyOf({}))).toEqual({ ok: false, reason: 'Choisis les blessés à soigner' })
    expect(checkHealing(built, armyOf({ warrior: 4 }))).toEqual({ ok: false, reason: 'Tu n’as pas autant de blessés' })
    expect(checkHealing(built, armyOf({ warrior: -1 }))).toEqual({ ok: false, reason: 'Nombre de blessés invalide' })
    // D'autres peuvent entrer tant qu'il reste des lits libres.
    const beds = hospitalBeds(built)
    const crowd = { ...built, wounded: armyOf({ warrior: 2 * beds }) }
    const busy = startHealing(crowd, armyOf({ warrior: beds - 1 }), T0)
    expect(checkHealing(busy, armyOf({ warrior: 2 }))).toEqual({ ok: false, reason: 'Il ne reste que 1 lit libre' })
    const full = startHealing(busy, armyOf({ warrior: 1 }), T0 + 1000)
    expect(checkHealing(full, armyOf({ warrior: 1 }))).toEqual({ ok: false, reason: 'Tous les lits sont occupés' })
  })

  it('les blessés ne mangent pas : seules les troupes debout coûtent leur entretien', () => {
    expect(upkeepPerHour({ ...richGame(), wounded: armyOf({ warrior: 100 }) })).toBe(upkeepPerHour(richGame()))
  })

  it('d’un coup ou seconde par seconde, les blessés et leurs soins donnent le même résultat', () => {
    const { game } = withRaid(withHospital(richGame({ barracks: 1 }, { warrior: 30 }), 1), { troll: 500 }, RAID_SPEED * 5, 4, 'trolls')
    const end = T0 + 3 * 60_000
    let step = game
    for (let t = T0 + 1000; t <= end; t += 1000) step = advance(step, t)
    const jump = advance(game, end)
    expectSameGame(jump, step)
    expect(armySize(jump.wounded)).toBeGreaterThan(0)
    const healing = startHealing(jump, jump.wounded, end)
    const later = careEndsAt(healing)! + 2000
    let stepped = healing
    for (let t = end + 1000; t <= later; t += 1000) stepped = advance(stepped, t)
    stepped = advance(stepped, later)
    expectSameGame(advance(healing, later), stepped)
    expect(stepped.wounded).toEqual(armyOf({}))
  })
})

describe('les réserves et l’Entrepôt', () => {
  it('les réserves n’ont pas de limite : la production continue, même très haut', () => {
    const game: GameState = { ...richGame(), resources: { ...emptyResources(), food: 1e12, wood: 5e9 } }
    const rates = netPerHour(game)
    expect(rates.food).toBeGreaterThan(0)
    const later = advance(game, T0 + 10 * HOUR)
    expect(later.resources.food).toBeCloseTo(1e12 + 10 * rates.food, 0)
    expect(later.resources.wood).toBeCloseTo(5e9 + 10 * rates.wood, 0)
  })

  it('l’Entrepôt et l’Intendance mettent davantage à l’abri des pillards', () => {
    const game = richGame()
    expect(game.levels.warehouse).toBe(0)
    // Sans Entrepôt, une petite part ; chaque niveau en protège davantage.
    expect(protectedAmount(game)).toBeGreaterThan(0)
    expect(protectedAmount(richGame({ warehouse: 3 }))).toBeGreaterThan(protectedAmount(game))
    expect(protectedAmount(game, 3)).toBe(protectedAmount(richGame({ warehouse: 3 })))
    // Le Château n'y est pour rien.
    expect(protectedAmount(richGame({ castle: 20 }))).toBe(protectedAmount(game))
    const studied = withTechs(game, { stewardship: 2 })
    const effect = getTech('stewardship').effect
    if (effect.kind !== 'protected') throw new Error('L’Intendance met des réserves à l’abri')
    expect(protectedAmount(studied) / protectedAmount(game)).toBeCloseTo(1 + 2 * effect.perLevel, 2)
  })

  it('un coût se paie s’il y a de quoi ; sinon, la raison dit ce qui manque', () => {
    expect(checkCost(emptyResources(), { stone: 300 })).toEqual({ ok: false, reason: 'Il manque 300 de pierre' })
    expect(checkCost({ ...emptyResources(), stone: 600 }, { stone: 500 })).toEqual({ ok: true })
    // Un coût énorme ne demande rien d'autre que d'avoir de quoi le payer.
    const academy = richGame({ castle: MAX_LEVEL, academy: MAX_LEVEL - 1 })
    expect(checkUpgrade(academy, 'academy')).toEqual({ ok: true })
    expect(checkUpgrade({ ...academy, resources: emptyResources() }, 'academy')).toMatchObject({
      ok: false,
      reason: expect.stringMatching(/^Il manque /),
    })
  })
})

describe('cinquante niveaux', () => {
  it('chaque bâtiment s’arrête à son niveau maximum : 50, ou moins quand les suivants ne changeraient rien', () => {
    expect(maxLevelOf(getBuilding('castle'))).toBe(MAX_LEVEL)
    expect(maxLevelOf(getBuilding('dragonRoost'))).toBe(DRAGON_MAX_LEVEL)
    expect(maxLevelOf(getBuilding('mageTower'))).toBe(Math.max(...SPELLS.map((spell) => spell.towerLevel)))
    const roost = richGame({ castle: MAX_LEVEL, dragonRoost: DRAGON_MAX_LEVEL })
    expect(checkUpgrade(roost, 'dragonRoost')).toEqual({ ok: false, reason: 'Niveau maximum atteint' })
    expect(checkUpgrade(richGame({ castle: MAX_LEVEL, farm: MAX_LEVEL - 1 }), 'farm').ok).toBe(true)
    expect(checkUpgrade(richGame({ castle: MAX_LEVEL }), 'castle')).toEqual({ ok: false, reason: 'Niveau maximum atteint' })
  })

  it('les durées, les coûts et la production grandissent à chaque niveau, sans s’emballer', () => {
    const castle = getBuilding('castle')
    const farm = getBuilding('farm')
    const game = richGame({ farm: 1 })
    const year = 365 * 24 * HOUR
    for (let level = 2; level <= MAX_LEVEL; level++) {
      expect(upgradeDuration(game, castle, level)).toBeGreaterThan(upgradeDuration(game, castle, level - 1))
      expect(upgradeCost(castle, level).wood!).toBeGreaterThan(upgradeCost(castle, level - 1).wood!)
      expect(buildingOutput(game, farm, level)).toBeGreaterThan(buildingOutput(game, farm, level - 1))
    }
    // Des semaines, pas des siècles ; des centaines de milliers, pas des milliards.
    expect(upgradeDuration(game, castle, MAX_LEVEL)).toBeLessThan(year)
    expect(upgradeCost(castle, MAX_LEVEL).wood!).toBeLessThan(1e8)
    expect(hospitalBeds(withHospital(game, MAX_LEVEL))).toBeLessThan(1e6)
  })

  it('la Caserne accélère l’entraînement de moins en moins vite', () => {
    const warrior = getUnit('warrior')
    const at = (barracks: number) => trainingDuration(richGame({ barracks }), warrior, 100)
    for (let level = 2; level <= MAX_LEVEL; level++) expect(at(level)).toBeLessThan(at(level - 1))
    expect(at(MAX_LEVEL)).toBeGreaterThan(at(1) / 10)
    // Le bonus de vie des Remparts, lui aussi, ne dépasse jamais son maximum.
    for (let level = 1; level <= MAX_LEVEL; level++) expect(wallHealthBonus(level)).toBeLessThan(1)
  })
})

describe('conditions de construction', () => {
  it('un seul chantier à la fois au début, puis un second à partir d’un niveau du Château', () => {
    const early = SECOND_CONSTRUCTION_CASTLE_LEVEL - 1
    const busy = startUpgrade(richGame({ castle: early }), 'farm', T0)
    expect(maxConstructions(busy)).toBe(1)
    expect(checkUpgrade(busy, 'sawmill')).toEqual({ ok: false, reason: 'Un chantier est déjà en cours' })

    const later = startUpgrade(richGame({ castle: SECOND_CONSTRUCTION_CASTLE_LEVEL }), 'farm', T0)
    expect(maxConstructions(later)).toBe(2)
    expect(checkUpgrade(later, 'farm')).toEqual({ ok: false, reason: 'Ce bâtiment est déjà en chantier' })
    const both = startUpgrade(later, 'sawmill', T0)
    expect(both.constructions.map((c) => c.building)).toEqual(['farm', 'sawmill'])
    expect(checkUpgrade(both, 'quarry')).toEqual({ ok: false, reason: 'Tes 2 chantiers sont occupés' })
  })

  it('deux chantiers avancent en même temps, et chacun se termine à son heure', () => {
    const start = startUpgrade(startUpgrade(richGame({ castle: SECOND_CONSTRUCTION_CASTLE_LEVEL }), 'farm', T0), 'academy', T0)
    const [farm, academy] = start.constructions
    const first = Math.min(farm.endsAt, academy.endsAt)
    const halfway = advance(start, first)
    expect(halfway.constructions).toHaveLength(1)
    const done = advance(start, Math.max(farm.endsAt, academy.endsAt))
    expect(done.constructions).toEqual([])
    expect(done.levels).toMatchObject({ farm: farm.targetLevel, academy: academy.targetLevel })
    // Le même résultat seconde par seconde.
    let stepped = start
    for (let t = T0; t <= done.updatedAt; t += 1000) stepped = advance(stepped, t)
    expect(advance(stepped, done.updatedAt).levels).toEqual(done.levels)
  })

  it('aucun bâtiment ne dépasse le niveau du Château', () => {
    expect(checkUpgrade(richGame({ castle: 2, farm: 2 }), 'farm')).toEqual({
      ok: false,
      reason: 'Nécessite le Château niveau 3',
    })
  })

  it('le Puits de mana se débloque avec le Château', () => {
    const unlock = getBuilding('manaWell').unlockedAtCastleLevel
    expect(checkUpgrade(richGame({ castle: unlock - 1, manaWell: 0 }), 'manaWell').ok).toBe(false)
    expect(checkUpgrade(richGame({ castle: unlock, manaWell: 0 }), 'manaWell').ok).toBe(true)
  })

  it('dit quelles ressources manquent', () => {
    const game = newGame('humans', T0)
    const poor = { ...game, resources: { ...game.resources, wood: 0, gold: 0, mana: 10 } }
    const cost = { wood: 120, gold: 30, mana: 77 }
    expect(checkCost(poor.resources, cost)).toEqual({ ok: false, reason: 'Il manque 120 de bois, 30 d’or et 67 de mana' })
    expect(checkCost(game.resources, {})).toEqual({ ok: true })
  })

  it('refuse quand les ressources manquent', () => {
    const poor = { ...newGame('humans', T0), resources: emptyResources() }
    expect(checkUpgrade(poor, 'castle')).toMatchObject({ ok: false, reason: expect.stringMatching(/^Il manque \d+ /) })
  })

  it('s’arrête au niveau maximum', () => {
    expect(checkUpgrade(richGame({ castle: MAX_LEVEL }), 'castle')).toEqual({
      ok: false,
      reason: 'Niveau maximum atteint',
    })
  })
})

describe('entraînement', () => {
  it('retire le coût, puis ajoute les troupes à la fin', () => {
    const game = richGame({ castle: 5, barracks: 1 })
    const started = startTraining(game, 'warrior', 10, T0)
    const cost = trainingCost(getUnit('warrior'), 10)
    for (const id of RESOURCE_IDS) expect(started.resources[id]).toBe(game.resources[id] - (cost[id] ?? 0))

    const endsAt = started.trainings[0].endsAt
    expect(advance(started, endsAt - 1).troops.warrior).toBe(0)
    const done = advance(started, endsAt)
    expect(done.troops.warrior).toBe(10)
    expect(done.trainings).toEqual([])
  })

  it('plusieurs types de troupes s’entraînent en même temps, un entraînement par type', () => {
    let game = richGame({ castle: 5, barracks: 3 })
    game = startTraining(game, 'warrior', 10, T0)
    game = startTraining(game, 'archer', 5, T0)
    game = startTraining(game, 'mage', 2, T0)
    expect(game.trainings.map((t) => t.unit)).toEqual(['warrior', 'archer', 'mage'])
    expect(checkTraining(game, 'warrior', 1)).toEqual({
      ok: false,
      reason: 'Des Guerriers sont déjà à l’entraînement',
    })
    expect(checkTraining(game, 'rider', 1).ok).toBe(true)

    const last = Math.max(...game.trainings.map((t) => t.endsAt))
    const done = advance(game, last)
    expect(done.troops).toEqual(armyOf({ warrior: 10, archer: 5, mage: 2 }))
    expect(done.trainings).toEqual([])
  })

  it('les Orcs entraînent plus vite', () => {
    const warrior = getUnit('warrior')
    const humans = richGame({ barracks: 1 })
    const orcs = { ...humans, race: 'orcs' as const }
    expect(trainingDuration(orcs, warrior, 10)).toBeLessThan(trainingDuration(humans, warrior, 10))
  })

  it('la Caserne débloque les troupes', () => {
    const mage = getUnit('mage')
    expect(checkTraining(richGame({ barracks: 0 }), 'warrior', 1).ok).toBe(false)
    expect(checkTraining(richGame({ barracks: mage.barracksLevel - 1 }), 'mage', 1).ok).toBe(false)
    expect(checkTraining(richGame({ barracks: mage.barracksLevel }), 'mage', 1).ok).toBe(true)
  })

  it('chaque race a sa propre troupe, que les autres races ne peuvent pas entraîner', () => {
    for (const race of RACES) {
      // Une troupe de combat, et des soigneurs (chacun avec ses rangs).
      const own = UNITS.filter((unit) => unit.race === race.id && unit.rank === 1)
      expect(own.filter((unit) => !unit.heal)).toHaveLength(1)
      expect(own.filter((unit) => unit.heal)).toHaveLength(1)
    }
    const paladin = getUnit('paladin')
    const humans = richGame({ castle: 5, barracks: paladin.barracksLevel })
    expect(checkTraining(humans, 'paladin', 1).ok).toBe(true)
    expect(checkTraining({ ...humans, race: 'elves' }, 'paladin', 1)).toEqual({
      ok: false,
      reason: 'Réservés aux Humains',
    })
    expect(checkTraining(richGame({ castle: 5, barracks: paladin.barracksLevel - 1 }), 'paladin', 1)).toEqual({
      ok: false,
      reason: `Nécessite la Caserne niveau ${paladin.barracksLevel}`,
    })
  })

  it('une troupe de race se bat avec les forces de sa famille', () => {
    // Des Paladins (de la famille des Guerriers) dominent les loups, qui se battent comme des Cavaliers.
    expect(getUnit('paladin').family).toBe('warrior')
    // Plus de Paladins que n'en tient le premier rang : face aux uns comme aux autres, il en reste assez debout
    // pour le remplir.
    const paladins = 5 * WIDTH
    const firstRound = (monsters: Monsters) =>
      withoutLuck(() => {
        const { game, id } = withBand(richGame({}, { paladin: paladins }), nearCity(300), monsters)
        const start = startMarch(game, toBand(id), armyOf({ paladin: paladins }), T0)
        return runUntil(start, (s) => s.reports.length > 0).reports[0].rounds[0]
      })
    // Le bonus contre leur famille, et ce que changent l'armure et l'esquive de chaque monstre.
    const paladin = statsOf(getUnit('paladin'))
    const edge = meanBlow(paladin, statsOf(getMonster('wolf'))) / meanBlow(paladin, statsOf(getMonster('skeleton')))
    expect(firstRound({ wolf: 1000 }).dealt / firstRound({ skeleton: 1000 }).dealt).toBeCloseTo(COUNTER_BONUS * edge, 1)
  })

  it('limite le nombre de troupes par entraînement', () => {
    const game = richGame({ barracks: 1 })
    expect(checkTraining(game, 'warrior', maxTrainingBatch(game)).ok).toBe(true)
    expect(checkTraining(game, 'warrior', maxTrainingBatch(game) + 1).ok).toBe(false)
  })
})

describe('entretien des troupes', () => {
  it('les troupes mangent de la nourriture chaque heure', () => {
    const game = { ...newGame('humans', T0), troops: armyOf({ warrior: 100 }) }
    expect(upkeepPerHour(game)).toBe(100 * getUnit('warrior').upkeepPerHour)
    const later = advance(game, T0 + HOUR)
    expect(later.resources.food).toBeCloseTo(START_RESOURCES.food + productionPerHour(game).food - upkeepPerHour(game))
  })

  it('les troupes dehors mangent aussi', () => {
    const home = richGame({}, { warrior: 50 })
    const away = startMarch(home, toCamp(campOf('wolfDen')), armyOf({ warrior: 50 }), T0)
    expect(upkeepPerHour(away)).toBe(upkeepPerHour(home))
  })

  it('la famine ne fait perdre aucune troupe, et la nourriture ne descend jamais sous zéro', () => {
    const game = withFood(100, { warrior: 2000 })
    const later = advance(game, T0 + 3 * HOUR)
    expect(later.resources.food).toBe(0)
    expect(later.troops.warrior).toBe(2000)
  })

  it('les troupes ont faim quand les réserves sont vides et que les fermes ne suffisent plus', () => {
    expect(isStarving(withFood(0, { warrior: 2000 }))).toBe(true)
    // Des réserves restent : personne n'a encore faim.
    expect(isStarving(withFood(100, { warrior: 2000 }))).toBe(false)
    // Les fermes suffisent : pas de famine, même avec des réserves vides.
    expect(isStarving(withFood(0, { warrior: 10 }))).toBe(false)
  })

  it('une armée affamée se bat moins bien', () => {
    // Un adversaire assez fort pour que l'attaque compte à chaque manche (voir MIN_BATTLE_ROUNDS).
    const attack = (game: GameState) => {
      const { game: target, id } = withBand(game, nearCity(300), { troll: 2, goblin: 30, wolf: 15 }, 4, 'trolls')
      const start = startMarch(target, toBand(id), armyOf({ warrior: 60 }), T0)
      return runUntil(start, (s) => s.reports.length > 0).reports[0]
    }
    const hungry = attack(withFood(0, { warrior: 2060 }))
    const fed = attack(withFood(1e9, { warrior: 2060 }))
    expect(hungry.starving).toBe(true)
    expect(fed.starving).toBe(false)
    expect(hungry.lost.warrior).toBeGreaterThan(fed.lost.warrior)
  })

  it('une bataille affamée donne le même résultat d’un coup ou seconde par seconde', () => {
    // Les réserves s'épuisent pendant la marche : l'armée arrive affamée.
    const start = startMarch(withFood(50, { warrior: 2060 }), toCamp(campOf('goblinCamp')), armyOf({ warrior: 60 }), T0)
    const end = T0 + 10 * 60 * 1000
    const oneShot = advance(start, end)
    let stepped = start
    for (let t = T0; t <= end; t += 1000) stepped = advance(stepped, t)
    expect(oneShot.reports[0].starving).toBe(true)
    expect(stepped.reports).toEqual(oneShot.reports)
    expect(stepped.troops).toEqual(oneShot.troops)
    expect(stepped.armies).toEqual(oneShot.armies)
  })

  it('on peut renvoyer des troupes pour réduire l’entretien', () => {
    const game = richGame({}, { warrior: 100, archer: 20 })
    const after = dismissTroops(game, armyOf({ warrior: 40 }), T0)
    expect(after.troops).toEqual(armyOf({ warrior: 60, archer: 20 }))
    expect(upkeepPerHour(after)).toBeLessThan(upkeepPerHour(game))
    expect(checkDismiss(game, armyOf({ archer: 21 })).ok).toBe(false)
    expect(checkDismiss(game, armyOf({})).ok).toBe(false)
  })
})

describe('les armées dehors', () => {
  it('une armée sort de la cité, marche jusqu’à l’endroit choisi, puis attend un ordre', () => {
    const spot = nearCity(200)
    const start = startMarch(richGame({}, { warrior: 10 }), toPoint(spot), armyOf({ warrior: 10 }), T0)
    expect(start.troops.warrior).toBe(0)
    expect(start.armies[0]).toMatchObject({ status: 'marching', position: CITY, troops: armyOf({ warrior: 10 }) })
    const march = marchDuration(start, CITY, spot)
    expect(distance(advance(start, T0 + march / 2).armies[0].position, CITY)).toBeCloseTo(100)
    expect(advance(start, T0 + march + 1000).armies[0]).toMatchObject({ status: 'idle', order: null, position: spot })
  })

  it('rappelée, l’armée rentre à la cité et ses troupes retrouvent la caserne', () => {
    let game = startMarch(richGame({}, { warrior: 10 }), toPoint(nearCity(200)), armyOf({ warrior: 10 }), T0)
    game = orderArmy(game, game.armies[0].id, CITY_TARGET, T0 + 5000)
    const home = runUntil(game, (s) => s.armies.length === 0)
    expect(home.troops.warrior).toBe(10)
  })

  it('on peut changer l’ordre d’une armée en pleine marche', () => {
    let game = startMarch(richGame({}, { warrior: 10 }), toPoint(nearCity(300)), armyOf({ warrior: 10 }), T0)
    game = advance(game, T0 + 10_000)
    game = orderArmy(game, game.armies[0].id, toPoint(nearCity(-300)), T0 + 10_000)
    const arrived = runUntil(game, (s) => s.armies[0].status === 'idle')
    expect(arrived.armies[0].position).toEqual(nearCity(-300))
  })

  it('sans Commandement, une seule armée dehors ; le Commandement en permet davantage', () => {
    const single = startMarch(richGame({}, { warrior: 20 }), toCamp(campOf('wolfDen')), armyOf({ warrior: 10 }), T0)
    expect(checkMarch(single, toCamp(campOf('goblinCamp')), armyOf({ warrior: 10 }))).toEqual({
      ok: false,
      reason: 'Ton armée est déjà dehors',
    })
    let game = withTechs(richGame({}, { warrior: 90 }), { command: 2 })
    expect(maxArmies(game)).toBe(3)
    for (const camp of ['wolfDen', 'goblinCamp', 'hauntedRuins'] as const) {
      game = startMarch(game, toCamp(campOf(camp)), armyOf({ warrior: 20 }), T0)
    }
    expect(checkMarch(game, toCamp(campOf('trollLair')), armyOf({ warrior: 10 }))).toEqual({
      ok: false,
      reason: 'Tes 3 armées sont déjà dehors',
    })
  })

  it('vérifie les troupes, les cibles et les ordres', () => {
    const game = richGame({}, { warrior: 5 })
    expect(checkMarch(game, toCamp(campOf('wolfDen')), armyOf({ warrior: 6 })).ok).toBe(false)
    expect(checkMarch(game, toCamp(campOf('wolfDen')), armyOf({})).ok).toBe(false)
    expect(checkMarch(game, CITY_TARGET, armyOf({ warrior: 1 })).ok).toBe(false)
    expect(checkMarch(game, { type: 'point', x: -5, y: 10 }, armyOf({ warrior: 1 })).ok).toBe(false)
    expect(checkMarch(game, toBand(99), armyOf({ warrior: 1 }))).toEqual({ ok: false, reason: 'Cette bande n’est plus là' })
    expect(checkOrder(game, 99, CITY_TARGET)).toEqual({ ok: false, reason: 'Cette armée n’est plus dehors' })
  })

  it('la Marche forcée accélère les armées', () => {
    expect(marchSpeed(withTechs(richGame(), { forcedMarch: 2 }))).toBeGreaterThan(marchSpeed(richGame()))
  })

  it('une armée qui attend au calme ne coûte rien à faire avancer, même une semaine', () => {
    const start = startMarch(richGame({}, { warrior: 10 }), toPoint(nearCity(150)), armyOf({ warrior: 10 }), T0)
    const parked = runUntil(start, (s) => s.armies[0].status === 'idle')
    const later = advance(parked, parked.updatedAt + 7 * 24 * HOUR)
    expect(later.armies).toEqual(parked.armies)
    // Aucun pas du monde n'a été nécessaire.
    expect(later.tickedAt).toBe(parked.tickedAt)
  })
})

describe('les batailles', () => {
  it('même face à une armée écrasante, une bataille dure au moins MIN_BATTLE_ROUNDS manches', () => {
    const start = startMarch(richGame({}, { warrior: 1000 }), toCamp(campOf('wolfDen')), armyOf({ warrior: 1000 }), T0)
    const report = runUntil(start, (s) => s.reports.length > 0).reports[0]
    expect(report.outcome).toBe('victory')
    expect(report.rounds.length).toBeGreaterThanOrEqual(MIN_BATTLE_ROUNDS)
    // Les loups tombent peu à peu : jamais plus d'un dixième de la meute à chaque manche.
    const wolves = campDefenders(testCamp(campOf('wolfDen'))).wolf ?? 0
    for (const round of report.rounds) {
      expect(round.enemyLost.wolf ?? 0).toBeLessThanOrEqual(Math.ceil(wolves / MIN_BATTLE_ROUNDS))
    }
  })

  it('quand les deux camps tombent dans la même manche, la bande est vaincue, mais personne ne rapporte le butin', () => {
    // Des Guerriers contre des gobelins : aussi rapides, ils frappent dans le même temps de la manche.
    const { game, id } = withBand(richGame({}, { warrior: 2 }), nearCity(300), { goblin: 3 }, 1, 'goblins')
    const fighting = runUntil(quiet(startMarch(game, toBand(id), armyOf({ warrior: 2 }), T0)), (s) => s.battles.length > 0)
    const end = withoutLuck(() => runUntil(lastBreath(fighting), (s) => s.reports.length > 0))
    expect(end.reports[0]).toMatchObject({ outcome: 'victory', loot: {}, lost: { warrior: 2 }, enemyLost: { goblin: 1 } })
    expect(end.bands).toEqual([])
    expect(end.armies).toEqual([])
    expect(end.stats).toMatchObject({ victories: 1, bandsDefeated: 1 })
  })

  it('un siège où les deux camps tombent ensemble repousse le raid', () => {
    const { game } = withRaid(richGame({ walls: 0 }, { warrior: 2 }), { goblin: 3 }, RAID_SPEED, 1, 'goblins')
    const besieged = advance(game, raidArrival(game.bands[0])!)
    expect(siegeOf(besieged)).toBeDefined()
    const end = withoutLuck(() => runUntil(lastBreath(besieged), (s) => s.reports.length > 0))
    expect(end.reports[0]).toMatchObject({ outcome: 'victory', lost: { warrior: 2 }, siege: { plunder: {} } })
    expect(end.stats.raidsRepelled).toBe(1)
    expect(end.bands).toEqual([])
    expect(end.nextRaidAt).toBe(game.nextRaidAt)
  })

  it('un camp vaincu disparaît : on ne peut plus le viser', () => {
    const start = startMarch(richGame({}, { warrior: 1000 }), toCamp(campOf('wolfDen')), armyOf({ warrior: 1000 }), T0)
    const won = runUntil(start, (s) => s.reports.length > 0)
    expect(won.reports[0].outcome).toBe('victory')
    expect(getCamp(won, campOf('wolfDen'))).toBeUndefined()
    expect(won.camps.map((camp) => camp.id)).toEqual(TEST_CAMPS.filter((camp) => camp.kind !== 'wolfDen').map((camp) => camp.id))
    const gone = { ok: false, reason: 'Ce camp n’est plus là' }
    expect(checkMarch(won, toCamp(campOf('wolfDen')), armyOf({ warrior: 10 }))).toEqual(gone)
    expect(checkOrder(won, won.armies[0].id, toCamp(campOf('wolfDen')))).toEqual(gone)
  })

  it('une armée qui arrive à un camp vaincu entre-temps attend sur place', () => {
    const start = startMarch(richGame({}, { warrior: 50 }), toCamp(campOf('wolfDen')), armyOf({ warrior: 50 }), T0)
    // D'autres armées l'ont vaincu pendant la marche.
    const emptied: GameState = { ...start, camps: start.camps.filter((camp) => camp.id !== campOf('wolfDen')) }
    const arrived = runUntil(emptied, (s) => s.armies[0].status === 'idle')
    expect(arrived.battles).toEqual([])
    expect(arrived.armies[0].order).toBeNull()
  })

  it('en mode d’essai, « Terminer » achève tout de suite chantiers, recherche, entraînements, soins et éclosion', () => {
    const base = { ...richGame({ castle: 5, barracks: 2, academy: 1, dragonRoost: 1, hospital: 1 }), wounded: armyOf({ archer: 4 }) }
    let game = startUpgrade(base, 'farm', T0)
    game = startResearch(game, 'forge', T0)
    game = startTraining(game, 'warrior', 10, T0)
    game = startHealing(game, armyOf({ archer: 4 }), T0)
    game = { ...game, dragon: { stage: 'egg', hatchAt: null, xp: 0, restUntil: null, nature: null } }
    game = hatchEgg(game, T0)
    expect(checkFinish(game)).toEqual({ ok: false, reason: 'Seulement en mode d’essai' })
    const done = finishNow({ ...game, trial: true }, T0 + 1000)
    expect(done.levels.farm).toBe(base.levels.farm + 1)
    expect(done.techs.forge).toBe(1)
    expect(done.troops).toEqual(armyOf({ ...base.troops, warrior: base.troops.warrior + 10, archer: base.troops.archer + 4 }))
    expect(done).toMatchObject({ constructions: [], trainings: [], research: null, healing: null, updatedAt: T0 + 1000 })
    expect(done.dragon?.stage).toBe('grown')
    expect(checkFinish(done)).toEqual({ ok: false, reason: 'Rien n’est en cours' })
  })

  it('le mode d’essai rend les troupes du joueur bien plus fortes', () => {
    const firstRound = (trial: boolean) => {
      const target = withBand({ ...richGame({}, { warrior: 50 }), trial }, nearCity(300), { goblin: 2000 })
      const start = startMarch(target.game, toBand(target.id), armyOf({ warrior: 50 }), T0)
      return allyIn(runUntil(start, (s) => (allyIn(s)?.rounds.length ?? 0) > 0))!
    }
    const normal = firstRound(false)
    const boosted = firstRound(true)
    expect(boosted.healthFactor).toBeCloseTo(normal.healthFactor * TRIAL_BOOST)
    expect(boosted.rounds[0].dealt / normal.rounds[0].dealt).toBeCloseTo(TRIAL_BOOST, 0)
  })

  it('une armée ne rapporte que le butin qu’elle peut porter', () => {
    // Une armée bien plus forte que la tanière : elle ne perd presque personne, donc presque pas de place.
    const start = startMarch(richGame({}, { warrior: 1000 }), toCamp(campOf('wolfDen')), armyOf({ warrior: 1000 }), T0)
    // Elle porte déjà presque tout ce qu'elle peut : il ne lui reste de la place que pour 600 ressources.
    const capacity = carryCapacity(start, armyOf({ warrior: 1000 }))
    const loaded = { ...start, armies: start.armies.map((a) => ({ ...a, load: { stone: capacity - 600 } })) }
    const won = runUntil(loaded, (s) => s.reports.length > 0)
    const report = won.reports[0]
    expect(report.outcome).toBe('victory')
    const taken = loadSize(report.loot)
    expect(taken).toBeGreaterThan(0)
    expect(taken).toBeLessThanOrEqual(600)
    expect(taken).toBeLessThan(loadSize(foeLoot(campFoe(testCamp(campOf('wolfDen'))))))
    expect(loadSize(won.armies[0].load)).toBeLessThanOrEqual(carryCapacity(won, won.armies[0].troops) + 1e-9)
  })

  it('une armée qui se bat ne peut pas reprendre aussitôt le même combat', () => {
    const { game, id } = withBand(richGame({}, { warrior: 50 }), nearCity(300), { goblin: 2000 })
    const fighting = runUntil(startMarch(game, toBand(id), armyOf({ warrior: 50 }), T0), (s) => s.battles.length > 0)
    const armyId = fighting.armies[0].id
    expect(checkOrder(fighting, armyId, toBand(id))).toEqual({ ok: false, reason: 'Ton armée combat déjà cette cible' })
    expect(checkOrder(fighting, armyId, CITY_TARGET)).toEqual({ ok: true })
  })

  it('refuse une heure qui n’est pas un nombre, plutôt que de tourner sans fin', () => {
    const game = richGame()
    const broken: GameState = { ...game, constructions: [{ building: 'farm', targetLevel: 2, startedAt: T0, endsAt: NaN }] }
    expect(() => advance(broken, T0 + 1000)).toThrow()
  })

  it('dit la vie qui reste à chaque camp', () => {
    const start = startMarch(richGame({}, { warrior: 30 }), toCamp(campOf('wolfDen')), armyOf({ warrior: 30 }), T0)
    const fighting = runUntil(start, (s) => (allyIn(s)?.rounds.length ?? 0) === 2)
    const ally = allyIn(fighting)!
    const own = fighterHealth(ally)
    const foe = fighterHealth(foeIn(fighting)!)
    const wolves = (campDefenders(testCamp(campOf('wolfDen'))).wolf ?? 0) * getMonster('wolf').health
    expect(own.start).toBeCloseTo(30 * getUnit('warrior').health * ally.healthFactor)
    expect(foe.start).toBe(wolves)
    // Deux manches : chaque camp a perdu de la vie, jamais plus d'un dixième à chaque manche.
    expect(foe.now).toBeLessThan(wolves)
    expect(foe.now).toBeGreaterThanOrEqual(wolves * (1 - 2 / MIN_BATTLE_ROUNDS) - 1e-6)
    expect(own.now).toBeLessThan(own.start)
  })

  it('une bataille dure un moment : une manche toutes les quelques secondes', () => {
    const den = testCamp(campOf('wolfDen'))
    const start = startMarch(richGame({}, { warrior: 30 }), toCamp(campOf('wolfDen')), armyOf({ warrior: 30 }), T0)
    const fighting = runUntil(start, (s) => s.battles.length > 0)
    expect(fighting.armies[0]).toMatchObject({ status: 'fighting', position: den.position })
    const done = runUntil(fighting, (s) => s.battles.length === 0)
    const report = done.reports[0]
    expect(report.startedAt).toBe(fighting.battles[0].startedAt)
    expect(report.at - report.startedAt).toBe(report.rounds.length * BATTLE_ROUND_SECONDS * 1000)
  })

  it('victorieuse, l’armée reste sur place avec le butin, puis le rapporte à la cité', () => {
    const den = testCamp(campOf('wolfDen'))
    const loot = foeLoot(campFoe(den))
    const start = startMarch(richGame({}, { warrior: 1000 }), toCamp(campOf('wolfDen')), armyOf({ warrior: 1000 }), T0)
    const won = runUntil(start, (s) => s.reports.length > 0)
    expect(won.reports[0]).toMatchObject({ foe: campFoe(den), outcome: 'victory', ambush: false, loot: loot })
    expect(won.armies[0]).toMatchObject({ status: 'idle', order: null, position: den.position, load: loot })

    const home = runUntil(orderArmy(won, won.armies[0].id, CITY_TARGET, won.updatedAt), (s) => s.armies.length === 0)
    expect(home.troops.warrior).toBe(1000 - won.reports[0].lost.warrior)
    // La nourriture dépend aussi de l'entretien : on vérifie le butin sur les autres ressources.
    const hours = (home.updatedAt - start.updatedAt) / HOUR
    for (const id of RESOURCE_IDS.filter((r) => r !== 'food')) {
      const produced = productionPerHour(start)[id] * hours
      expect(home.resources[id] - start.resources[id] - produced).toBeCloseTo(loot[id] ?? 0)
    }
  })

  it('le journal raconte chaque manche', () => {
    const troops = armyOf({ warrior: 20, archer: 10 })
    const start = startMarch(richGame({}, troops), toCamp(campOf('goblinCamp')), troops, T0)
    const report = runUntil(start, (s) => s.reports.length > 0).reports[0]
    expect(report.enemies).toEqual(campDefenders(testCamp(campOf('goblinCamp'))))
    expect(report.rounds.length).toBeGreaterThan(0)
    // Les pertes de chaque manche s'additionnent pour donner les pertes totales.
    for (const id of UNIT_IDS) {
      expect(report.rounds.reduce((sum, r) => sum + (r.lost[id] ?? 0), 0)).toBe(report.lost[id])
    }
    for (const [id, lost] of Object.entries(report.enemyLost)) {
      expect(report.rounds.reduce((sum, r) => sum + (r.enemyLost[id as keyof typeof r.enemyLost] ?? 0), 0)).toBe(lost)
    }
  })

  it('un camp est d’une sorte, qui donne ses défenseurs et son butin ; sa victoire compte pour sa sorte', () => {
    const lair = testCamp(campOf('trollLair'))
    const start = startMarch(richGame({}, { warrior: 1000 }), toCamp(lair.id), armyOf({ warrior: 1000 }), T0)
    // Ses défenseurs n'ont plus qu'un souffle de vie : l'armée l'emporte.
    const won = runUntil(foeBreath(runUntil(start, (s) => s.battles.length > 0)), (s) => s.reports.length > 0)
    expect(won.reports[0]).toMatchObject({
      foe: { type: 'camp', camp: lair.id, kind: 'trollLair', growth: lair.growth },
      enemies: campDefenders(lair),
      outcome: 'victory',
      loot: campLoot('trollLair', lair.growth),
    })
    expect(won.stats.campsDefeated).toEqual({ trollLair: 1 })
    // Les objectifs de camps comptent les victoires contre les camps de leur niveau ou plus.
    const any = QUESTS.find((q) => q.goal.kind === 'camps' && q.goal.count === 1)!
    expect(questProgress(won, any)).toEqual({ current: 1, target: 1 })
    const deep: QuestDef = { ...any, goal: { kind: 'camps', level: 5, count: 1 } }
    expect(questProgress(won, deep)).toEqual({ current: 0, target: 1 })
  })

  it('à bout de moral, une armée vaincue fuit : elle rentre à la cité avec ses survivants', () => {
    const start = startMarch(richGame({}, { archer: 20 }), toCamp(campOf('trollLair')), armyOf({ archer: 20 }), T0)
    const fled = runUntil(start, (s) => s.reports.length > 0)
    const report = fled.reports[0]
    expect(report).toMatchObject({ outcome: 'retreat', routed: true })
    expect(report.rounds.at(-1)).toMatchObject({ routed: true, morale: 0 })
    // Son moral a baissé manche après manche, avec ses pertes.
    expect(report.rounds[0].morale).toBeLessThan(MORALE_MAX)
    expect(fled.armies[0]).toMatchObject({ status: 'marching', order: { type: 'city' } })
    expect(armySize(fled.armies[0].troops)).toBe(20 - report.lost.archer)
    expect(armySize(fled.armies[0].troops)).toBeGreaterThan(0)
  })

  it('une armée anéantie disparaît, sans butin', () => {
    const start = startMarch(richGame({}, { archer: 1 }), toCamp(campOf('trollLair')), armyOf({ archer: 1 }), T0)
    const fighting = runUntil(start, (s) => s.battles.length > 0)
    const after = withoutLuck(() => runUntil(allyBreath(fighting), (s) => s.reports.length > 0))
    expect(after.armies).toEqual([])
    expect(after.reports[0]).toMatchObject({ outcome: 'defeat', loot: {} })
    expect(armySize(after.troops)).toBe(0)
  })

  it('on peut battre en retraite pendant la bataille', () => {
    const { game, id } = withBand(richGame({}, { warrior: 200 }), nearCity(350), { goblin: 400 }, 3, 'goblins')
    const start = startMarch(game, toBand(id), armyOf({ warrior: 200 }), T0)
    // Elle se retire dès que la bande a perdu des monstres.
    const fighting = runUntil(start, (s) => (s.battles[0]?.foes[0]?.taken ?? 0) > 0 && total(foeSurvivors(foeIn(s)!)) < 400)
    const rounds = allyIn(fighting)!.rounds.length
    const fled = orderArmy(fighting, fighting.armies[0].id, CITY_TARGET, fighting.updatedAt)
    expect(fled.battles).toEqual([])
    expect(fled.reports[0]).toMatchObject({ outcome: 'retreat', loot: {} })
    expect(fled.reports[0].rounds).toHaveLength(rounds)
    // La bande garde ses pertes, et se lance derrière l'armée, qui n'est protégée de rien (voir « les poursuites »).
    expect(total(fled.bands[0].monsters)).toBeLessThan(400)
    expect(fled.bands[0].chase?.army).toBe(fled.armies[0].id)
    expect(fled.armies[0].fought).toEqual([])
    // Seule, l'armée rentre à la cité avec ses survivants.
    const home = runUntil({ ...fled, bands: [] }, (s) => s.armies.length === 0)
    expect(home.reports).toHaveLength(1)
    expect(home.troops.warrior).toBe(200 - fled.reports[0].lost.warrior)
  })
})

describe('la place de la cité', () => {
  it('la cité peut être ailleurs : les armées en partent et y rentrent, et les raids la visent', () => {
    const city = { x: CITY.x + 300, y: CITY.y + 100 }
    const game: GameState = { ...richGame({ castle: RAID_CASTLE_LEVEL }, { warrior: 10 }), city, nextRaidAt: T0 + 1000 }
    const point = { x: city.x + 200, y: city.y }
    const marched = startMarch(game, toPoint(point), armyOf({ warrior: 10 }), T0)
    expect(marched.armies[0].position).toEqual(city)
    const raided = advance(marched, T0 + 1000)
    const raid = raided.bands.find((band) => band.raid)!
    expect(raid.goal).toEqual(city)
    expect(bandPosition(raid, raidArrival(raid)!)).toEqual(city)
    // L'armée rentre à la cité, là où elle est.
    const idle = runUntil(raided, (s) => s.armies[0]?.status === 'idle')
    const home = runUntil(orderArmy(idle, idle.armies[0].id, CITY_TARGET, idle.updatedAt), (s) => s.armies.length === 0)
    expect(home.troops.warrior).toBeGreaterThanOrEqual(10)
  })

  /** Une place du bord des Marches, loin de la cité des tests. */
  const elsewhere = GEOGRAPHY.starts.find((start) => levelOf(start) === 1 && distance(start, CITY) > 4 * CITY_ACTIVITY_RADIUS)!

  it('une nouvelle partie naît à la place qu’on lui donne, entourée de monstres, de gisements et de camps', () => {
    const born = newGame('humans', T0, T0, elsewhere)
    expect(born.city).toEqual(elsewhere)
    expect(patrols(born).length).toBeGreaterThan(0)
    expect(born.nodes.length).toBeGreaterThan(0)
    for (const band of patrols(born)) expect(distance(band.home, elsewhere)).toBeLessThanOrEqual(CITY_ACTIVITY_RADIUS)
    for (const node of born.nodes) expect(distance(node.position, elsewhere)).toBeLessThanOrEqual(CITY_ACTIVITY_RADIUS)
    for (const camp of born.camps) expect(distance(camp.position, elsewhere)).toBeLessThanOrEqual(CITY_ACTIVITY_RADIUS)
  })

  it('une cité qui change de place y rentre avec ses armées, leur mana et leur chargement ; la carte change avec elle', () => {
    // Une armée attend dehors avec ce qu'elle a ramassé, ses mages à bout de mana ; cinq mages, reposés, gardent la cité.
    const { game } = withBand(richGame({}, { warrior: 30, mage: 15 }), nearCity(-400), { wolf: 2 })
    const out = placeArmy(startMarch(game, toPoint(nearCity(300)), armyOf({ warrior: 20, mage: 10 }), T0), nearCity(300))
    const tired = { ...out, armies: [{ ...out.armies[0], load: { wood: 500 }, mana: { points: { mage: 0 }, at: T0 } }] }
    const moved = relocateCity(tired, elsewhere)
    expect(moved.city).toEqual(elsewhere)
    expect(moved.armies).toEqual([])
    expect(moved.troops).toEqual(armyOf({ warrior: 30, mage: 15 }))
    expect(moved.resources.wood).toBe(tired.resources.wood + 500)
    // Ses mages partagent leur mana avec ceux de la garnison : un tiers du plein.
    expect(manaAt(moved.garrisonMana, 'mage', T0)).toBeCloseTo(MANA_MAX / 3)
    // Les monstres et les camps de l'ancienne place se sont effacés ; d'autres l'attendent autour de la nouvelle.
    expect(moved.bands.some((band) => tired.bands.some((old) => old.id === band.id))).toBe(false)
    expect(moved.camps.some((camp) => TEST_CAMPS.some((old) => old.id === camp.id))).toBe(false)
    expect(patrols(moved).length).toBeGreaterThan(0)
    for (const band of patrols(moved)) expect(distance(band.home, elsewhere)).toBeLessThanOrEqual(CITY_ACTIVITY_RADIUS)
    // Le reste ne change pas.
    expect(moved.levels).toEqual(tired.levels)
    expect(moved.heroes).toEqual(tired.heroes)
    // Et la partie continue là-bas : une armée en part et y rentre.
    const marched = startMarch(moved, toPoint({ x: elsewhere.x + 150, y: elsewhere.y }), armyOf({ warrior: 5 }), T0)
    expect(marched.armies[0].position).toEqual(elsewhere)
  })

  it('se téléporter use une pierre de passage, et demande des armées rentrées et une cité libre de siège', () => {
    const game = richGame({}, { warrior: 10 })
    expect(checkTeleport(game)).toEqual({ ok: false, reason: 'Il te faut une pierre de passage' })
    expect(() => teleportCity(game, elsewhere, T0)).toThrow()
    const stoned = { ...game, travelStones: 2 }
    expect(checkTeleport(stoned)).toEqual({ ok: true })
    const out = startMarch(stoned, toPoint(nearCity(200)), armyOf({ warrior: 5 }), T0)
    expect(checkTeleport(out)).toEqual({ ok: false, reason: 'Tes armées doivent d’abord rentrer à la cité' })
    // Un raid assiège la cité : on ne part pas.
    const { game: raided } = withRaid(stoned, { wolf: 3 }, 1)
    const besieged = runUntil(raided, (s) => siegeOf(s) !== undefined && siegeOf(s) !== null)
    expect(checkTeleport(besieged)).toEqual({ ok: false, reason: 'La cité est assiégée' })
    // Sinon, la cité s'installe à sa nouvelle place, et la pierre est usée.
    const moved = teleportCity(stoned, elsewhere, T0 + 1000)
    expect(moved.city).toEqual(elsewhere)
    expect(moved.travelStones).toBe(1)
    expect(moved.updatedAt).toBe(T0 + 1000)
    expect(patrols(moved).every((band) => distance(band.home, elsewhere) <= CITY_ACTIVITY_RADIUS)).toBe(true)
  })
})

describe('les zones d’activité', () => {
  /** Un endroit à cette distance de la cité des tests, vers l'est (et un peu vers le sud). */
  const east = (dx: number, dy = 0): Point => ({ x: CITY.x + dx, y: CITY.y + dy })
  /** Une armée qui attend loin de la cité. */
  const far = east(1300, 200)

  it('une bande loin de la cité et de toute armée disparaît, sauf celle qu’une armée vise', () => {
    // Une bande près de la cité, loin du chemin de l'armée (qu'elle n'attaque pas).
    const near = withBand(richGame({}, { warrior: 10 }), east(-200, 350), { wolf: 2 })
    const lost = withBand(near.game, east(1400, 300), { wolf: 2 })
    const aimed = withBand(lost.game, east(1400, -300), { wolf: 2 })
    expect(distance(CITY, east(1400, 300))).toBeGreaterThan(CITY_ACTIVITY_RADIUS + ACTIVITY_MARGIN)
    const start = startMarch(aimed.game, toBand(aimed.id), armyOf({ warrior: 10 }), T0)
    const later = advance(start, start.nextBandAt!)
    const ids = later.bands.map((band) => band.id)
    expect(ids).toContain(near.id)
    expect(ids).toContain(aimed.id)
    expect(ids).not.toContain(lost.id)
  })

  it('un gisement loin de la cité et de toute armée disparaît, sauf celui qu’une armée récolte', () => {
    const game = richGame({}, { warrior: 10 })
    const node = (id: number, position: Point): ResourceNode => ({
      id,
      resource: 'wood',
      level: 1,
      position,
      remaining: 1000,
      takenBy: null,
    })
    const nodes = [node(900, east(-200, 300)), node(901, east(1400, 300)), node(902, east(1400, -300))]
    const start = startMarch({ ...game, nodes }, toNode(902), armyOf({ warrior: 10 }), T0)
    const later = advance(start, start.nextNodeAt!)
    const ids = later.nodes.map((n) => n.id)
    expect(ids).toEqual(expect.arrayContaining([900, 902]))
    expect(ids).not.toContain(901)
  })

  it('autour d’une armée partie loin de la cité, des bandes et des gisements apparaissent', () => {
    const start = placeArmy(startMarch(richGame({}, { warrior: 10 }), toPoint(east(200)), armyOf({ warrior: 10 }), T0), far)
    expect(distance(CITY, far)).toBeGreaterThan(CITY_ACTIVITY_RADIUS)
    const later = advance(start, Math.max(start.nextBandAt!, start.nextNodeAt!))
    // La zone de l'armée, encore vide, passe avant celle de la cité.
    expect(later.bands).toHaveLength(1)
    expect(distance(later.bands[0].home, far)).toBeLessThanOrEqual(ARMY_ACTIVITY_RADIUS)
    expect(later.nodes).toHaveLength(1)
    expect(distance(later.nodes[0].position, far)).toBeLessThanOrEqual(ARMY_ACTIVITY_RADIUS)
    // Elle n'en accueille pas plus que sa part : les suivantes viennent aussi autour de la cité.
    const fuller = advance(later, T0 + 12 * BAND_SPAWN_SECONDS * 1000)
    // (Les bandes de la cité peuvent aussi s'installer là où les deux zones se recouvrent : on ne compte que celles de l'armée.)
    const armyOnly = fuller.bands.filter(
      (band) => distance(band.home, far) <= ARMY_ACTIVITY_RADIUS && distance(band.home, CITY) > CITY_ACTIVITY_RADIUS,
    )
    expect(armyOnly.length).toBeLessThanOrEqual(ARMY_BANDS)
    expect(fuller.bands.filter((band) => distance(band.home, CITY) <= CITY_ACTIVITY_RADIUS).length).toBeGreaterThan(0)
  })

  it('tant qu’une armée est dehors, les apparitions continuent ; elle rentrée et la cité comble, plus rien n’est prévu', () => {
    const game: GameState = { ...richGame(), nextBandAt: T0 + 1000 }
    const full = advance(game, T0 + 1000 + (MAX_BANDS - 1) * BAND_SPAWN_SECONDS * 1000)
    expect(patrols(full)).toHaveLength(MAX_BANDS)
    expect(full.nextBandAt).toBeNull()
    const out = startMarch({ ...full, troops: armyOf({ warrior: 10 }) }, toPoint(nearCity(150)), armyOf({ warrior: 10 }), full.updatedAt)
    expect(out.nextBandAt).not.toBeNull()
    const waiting = advance(out, out.nextBandAt!)
    expect(waiting.nextBandAt).toBe(out.nextBandAt! + BAND_SPAWN_SECONDS * 1000)
    const home = runUntil(orderArmy(waiting, waiting.armies[0].id, CITY_TARGET, waiting.updatedAt), (s) => s.armies.length === 0)
    expect(advance(home, home.nextBandAt!).nextBandAt).toBeNull()
  })

  it('donne le même résultat d’un coup ou seconde par seconde, quand une armée s’éloigne', () => {
    const start = startMarch(richGame({}, { warrior: 300 }), toPoint(east(1450)), armyOf({ warrior: 300 }), T0)
    const end = T0 + 6 * 60_000
    let stepped = start
    for (let t = T0 + 1000; t <= end; t += 1000) stepped = advance(stepped, t)
    const jumped = advance(start, end)
    expectSameGame(jumped, stepped)
    expect(jumped.bands.length).toBeGreaterThan(0)
  })
})

describe('les bandes de monstres', () => {
  it('une nouvelle partie commence avec quelques bandes, puis la carte se remplit', () => {
    const game = newGame('humans', T0)
    expect(patrols(game)).toHaveLength(START_BANDS)
    const spots = bandSpotsNear(game.city, CITY_ACTIVITY_RADIUS)
    for (const band of patrols(game)) {
      expect(spots).toContainEqual(band.home)
      // Un niveau proche de celui de l'endroit, qui dit son palier.
      const seen = foeLevel(band.kind, band.level)
      expect(seen).toBeGreaterThanOrEqual(levelAround(band.home, 0))
      expect(seen).toBeLessThanOrEqual(levelAround(band.home, 1))
      expect(bandTierLevel(seen)).toEqual({ tier: getBandKind(band.kind).tier, level: band.level })
      expect(getBandKind(band.kind).minLevel).toBeLessThanOrEqual(band.level)
      // Autant de monstres que le veut son niveau.
      expect(band.growth).toBe(bandGrowth(seen))
      expect(band.monsters).toEqual(fullBand(band))
    }
    // Un repaire par endroit.
    expect(new Set(patrols(game).map((band) => `${band.home.x},${band.home.y}`)).size).toBe(START_BANDS)

    const full = advance(game, T0 + (MAX_BANDS - START_BANDS) * BAND_SPAWN_SECONDS * 1000)
    expect(patrols(full)).toHaveLength(MAX_BANDS)
    expect(full.nextBandAt).toBeNull()
  })

  it('les bandes et les gisements sont tirés au sort, toujours de la même façon pour une même graine', () => {
    const a = newGame('humans', T0, 7)
    const b = newGame('orcs', T0, 7)
    expect(a.bands).toEqual(b.bands)
    expect(a.nodes).toEqual(b.nodes)
    expect(newGame('humans', T0, 8).bands).not.toEqual(a.bands)
  })

  it('une bande plus forte a plus de monstres, et une plus grande zone d’aggro, jusqu’à un plafond', () => {
    for (let level = 2; level <= MAX_BAND_LEVEL; level++) {
      expect(aggroRadius(level)).toBeGreaterThan(aggroRadius(level - 1))
      // (Un boss a toujours la même force.)
      for (const kind of BAND_KINDS.filter(({ id }) => !bossOf(id))) {
        expect(total(bandMonsters(kind.id, level))).toBeGreaterThan(total(bandMonsters(kind.id, level - 1)))
      }
    }
    // Les chefs des grands campements, plus forts encore, n'attaquent pas tout leur cirque.
    expect(aggroRadius(BAND_AGGRO_MAX_LEVEL + 8)).toBe(aggroRadius(BAND_AGGRO_MAX_LEVEL))
  })

  it('le niveau que voit le joueur dit le palier d’une bande, et son niveau dans ce palier', () => {
    for (let seen = 1; seen <= 21; seen++) {
      const { tier, level } = bandTierLevel(seen)
      expect(level).toBeGreaterThanOrEqual(1)
      expect(level).toBeLessThanOrEqual(MAX_BAND_LEVEL)
      expect(level + BAND_TIER_LEVELS * (tier - 1)).toBe(seen)
      // Il y a des bandes de ce palier et de ce niveau.
      expect(BAND_KINDS.some((kind) => kind.tier === tier && kind.minLevel <= level)).toBe(true)
    }
    expect(bandTierLevel(5)).toEqual({ tier: 1, level: 5 })
    expect(bandTierLevel(6)).toEqual({ tier: 2, level: 2 })
    expect(bandTierLevel(21)).toEqual({ tier: 5, level: 5 })
  })

  it('aucune ronde ne passe assez près de la cité pour voir les armées qui en sortent', () => {
    const game = newGame('humans', T0)
    // Aucun repaire n'est pris aussi près de la cité.
    const spots = bandSpotsNear(game.city, CITY_ACTIVITY_RADIUS).filter((spot) => distance(spot, game.city) >= CITY_SPOT_CLEAR)
    expect(spots.length).toBeGreaterThan(10)
    const near: Point[] = []
    for (const spot of spots) {
      if (patrolDistance(spot, game.city) <= sightRadius(MAX_BAND_LEVEL)) near.push(spot)
    }
    // Ceux d'où la plus forte des bandes verrait la cité restent vides : aucune ne s'y installe.
    for (let seed = 1; seed <= 20; seed++) {
      for (const band of patrols(newGame('humans', T0, seed, game.city))) expect(near).not.toContainEqual(band.home)
    }
  })

  it('une bande fait des rondes autour de son repaire, et revient à son point de départ', () => {
    const home = { x: 300, y: 300 }
    const band = withBand(richGame(), home, { wolf: 3 }).game.bands[0]
    const loop = patrolLoop(home)
    const lap = loop.reduce((sum, point, i) => sum + distance(point, loop[(i + 1) % loop.length]), 0) / PATROL_SPEED
    const start = bandPosition(band, T0)
    for (const seconds of [5, 20, 40, lap / 2]) {
      const position = bandPosition(band, T0 + seconds * 1000)
      expect(distance(position, home)).toBeLessThanOrEqual(PATROL_RADIUS + 1e-9)
      expect(position).not.toEqual(start)
    }
    const back = bandPosition(band, T0 + lap * 1000)
    expect(back.x).toBeCloseTo(start.x)
    expect(back.y).toBeCloseTo(start.y)
  })

  it('une bande attaque l’armée qui entre dans sa zone d’aggro', () => {
    // L'armée va attendre sur la ronde de la bande : la bande l'attaque en passant.
    const home = nearCity(350)
    const { game } = withBand(richGame({}, { warrior: 500 }), home, { wolf: 2 })
    const start = startMarch(game, toPoint({ x: home.x, y: home.y + PATROL_RADIUS }), armyOf({ warrior: 500 }), T0)
    const attacked = runUntil(start, (s) => s.reports.length > 0)
    expect(attacked.reports[0]).toMatchObject({
      ambush: true,
      outcome: 'victory',
      foe: { type: 'band', kind: 'wolves', level: 1 },
      loot: bandLoot('wolves', 1),
    })
    expect(attacked.bands).toEqual([])
    expect(attacked.armies[0].load).toEqual(bandLoot('wolves', 1))
  })

  it('attaquée en chemin, l’armée reprend sa route après la bataille', () => {
    // La ronde de la bande croise la route, et sa zone d'aggro (niveau 2) est plus large que la ronde.
    const { game } = withBand(richGame({}, { warrior: 500 }), nearCity(250), { wolf: 2 }, 2)
    const goal = nearCity(600)
    const won = runUntil(startMarch(game, toPoint(goal), armyOf({ warrior: 500 }), T0), (s) => s.reports.length > 0)
    expect(won.reports[0]).toMatchObject({ ambush: true, outcome: 'victory' })
    expect(won.armies[0]).toMatchObject({ status: 'marching', order: toPoint(goal) })
    const arrived = runUntil(won, (s) => s.armies[0].status === 'idle')
    expect(arrived.armies[0]).toMatchObject({ position: goal, load: bandLoot('wolves', 2) })
  })

  it('une armée envoyée contre une bande la poursuit, l’attaque, et une autre bande viendra', () => {
    const { game, id } = withBand(richGame({}, { warrior: 500 }), nearCity(400), { goblin: 3 }, 2, 'goblins')
    expect(game.nextBandAt).toBeNull()
    const start = startMarch(game, toBand(id), armyOf({ warrior: 500 }), T0)
    // La carte n'attendait plus de bande ; l'armée qui sort peut s'éloigner : les apparitions reprennent.
    expect(start.nextBandAt).toBe(T0 + BAND_SPAWN_SECONDS * 1000)
    const won = runUntil(start, (s) => s.reports.length > 0)
    expect(won.reports[0]).toMatchObject({ ambush: false, outcome: 'victory', loot: bandLoot('goblins', 2) })
    expect(won.bands).toEqual([])
    // Une autre bande est en chemin.
    expect(advance(won, won.nextBandAt!).bands).toHaveLength(1)
  })

  it('victorieuse, une bande garde ses survivants et poursuit l’armée en déroute', () => {
    const home = nearCity(350)
    const { game, id } = withBand(richGame({}, { archer: 1 }), home, { troll: 5 }, 3, 'trolls')
    const start = startMarch(game, toPoint(nearCity(100)), armyOf({ archer: 1 }), T0)
    const placed: GameState = {
      ...start,
      armies: [{ ...start.armies[0], position: { x: home.x, y: home.y - PATROL_RADIUS - 20 }, order: null, status: 'idle' }],
    }
    const after = runUntil(placed, (s) => s.reports.length > 0)
    // Battue, l'armée fuit ; la bande reste maîtresse du terrain.
    expect(after.reports[0]).toMatchObject({ outcome: 'retreat', routed: true, ambush: true })
    expect(after.bands[0]).toMatchObject({ id, since: null, chase: { army: placed.armies[0].id } })
  })

  it('quand l’armée qu’elle poursuit est rentrée, la bande regagne sa ronde', () => {
    const { game, id } = withBand(richGame({}, { archer: 1 }), nearCity(350), { troll: 5 }, 3, 'trolls')
    const after = runUntil(startMarch(game, toBand(id), armyOf({ archer: 1 }), T0), (s) => s.reports.length > 0)
    expect(after.reports[0]).toMatchObject({ outcome: 'retreat', routed: true })
    const back = runUntil({ ...after, armies: [] }, (s) => s.bands[0].chase === null)
    expect(back.bands[0].since).toBe(back.updatedAt)
    expect(distance(bandPosition(back.bands[0], back.updatedAt), nearCity(350))).toBeLessThanOrEqual(PATROL_RADIUS + 1e-9)
  })

  it('une nouvelle bande ne s’installe jamais assez près d’une armée pour l’attaquer aussitôt', () => {
    const spot = bandSpotsNear(CITY, CITY_ACTIVITY_RADIUS).filter((p) => distance(p, CITY) >= CITY_SPOT_CLEAR)[0]
    for (let seed = 1; seed <= 60; seed++) {
      let game: GameState = { ...richGame({}, { warrior: 10 }), seed }
      game = quiet(startMarch(game, toPoint({ x: spot.x, y: spot.y + 40 }), armyOf({ warrior: 10 }), T0))
      game = runUntil(game, (s) => s.armies[0].status === 'idle')
      const later = advance({ ...game, nextBandAt: game.updatedAt + 1000 }, game.updatedAt + 1000)
      expect(later.bands).toHaveLength(1)
      const band = later.bands[0]
      expect(patrolDistance(band.home, later.armies[0].position)).toBeGreaterThan(aggroRadius(band.level))
    }
  })

  it('signale les bandes qui patrouillent près d’un chemin', () => {
    const den = testCamp(campOf('wolfDen')).position
    const near = withBand(richGame(), onRoad(den, 0.5), { wolf: 1 })
    const behind = withBand(near.game, onRoad(den, -1.5), { wolf: 1 })
    expect(bandsNearPath(behind.game, CITY, den).map((band) => band.id)).toEqual([near.id])
  })
})

describe('les gisements de ressources', () => {
  it('une nouvelle partie commence avec quelques gisements, puis la carte en accueille davantage', () => {
    const game = newGame('humans', T0)
    expect(game.nodes).toHaveLength(START_NODES)
    const spots = nodeSpotsNear(game.city, CITY_ACTIVITY_RADIUS)
    for (const node of game.nodes) {
      expect(spots).toContainEqual(node.position)
      expect(node.level).toBe(nodeLevelAt(node.position))
      expect(node.remaining).toBe(nodeAmount(node.resource, node.level))
    }
    const full = advance(game, T0 + (MAX_NODES - START_NODES) * NODE_SPAWN_SECONDS * 1000)
    expect(full.nodes).toHaveLength(MAX_NODES)
    expect(full.nextNodeAt).toBeNull()
  })

  it('une armée récolte jusqu’à ne plus rien pouvoir porter, puis rentre seule à la cité', () => {
    const troops = armyOf({ warrior: 10 })
    const { game, id } = withNode(richGame({}, troops), nearCity(200), 'wood', 1e6)
    const start = startMarch(game, toNode(id), troops, T0)
    const gathering = runUntil(start, (s) => s.armies[0]?.status === 'gathering')
    const full = runUntil(gathering, (s) => s.armies[0]?.order?.type === 'city')
    expect(loadSize(full.armies[0].load)).toBeCloseTo(carryCapacity(game, troops))

    const home = runUntil(full, (s) => s.armies.length === 0)
    const produced = productionPerHour(start).wood * ((home.updatedAt - start.updatedAt) / HOUR)
    expect(home.resources.wood - start.resources.wood - produced).toBeCloseTo(carryCapacity(game, troops))
    expect(home.nodes[0].remaining).toBeCloseTo(1e6 - carryCapacity(game, troops))
  })

  it('rappelée en pleine récolte, l’armée rapporte ce qu’elle a déjà ramassé', () => {
    const troops = armyOf({ warrior: 10 })
    const { game, id } = withNode(richGame({}, troops), nearCity(200), 'stone', 1e6)
    const gathering = runUntil(startMarch(game, toNode(id), troops, T0), (s) => s.armies[0]?.status === 'gathering')
    const busy = advance(gathering, gathering.updatedAt + 10_000)
    const picked = loadSize(busy.armies[0].load)
    expect(picked).toBeGreaterThan(0)
    expect(picked).toBeLessThan(carryCapacity(game, troops))
    const home = runUntil(orderArmy(busy, busy.armies[0].id, CITY_TARGET, busy.updatedAt), (s) => s.armies.length === 0)
    const produced = productionPerHour(busy).stone * ((home.updatedAt - busy.updatedAt) / HOUR)
    expect(home.resources.stone - busy.resources.stone - produced).toBeCloseTo(picked)
  })

  it('un gisement épuisé disparaît, et un autre viendra le remplacer', () => {
    const { game, id } = withNode(richGame({}, { warrior: 50 }), nearCity(200), 'food', 30)
    const exhausted = runUntil(startMarch(game, toNode(id), armyOf({ warrior: 50 }), T0), (s) => s.nodes.length === 0)
    expect(exhausted.armies[0].order).toEqual(CITY_TARGET)
    expect(exhausted.armies[0].load.food).toBeCloseTo(30)
    expect(exhausted.nextNodeAt).not.toBeNull()
  })

  it('une seule armée à la fois récolte un gisement', () => {
    const { game, id } = withNode(withTechs(richGame({}, { warrior: 20 }), { command: 1 }), nearCity(200), 'gold', 500)
    const sent = startMarch(game, toNode(id), armyOf({ warrior: 10 }), T0)
    expect(checkMarch(sent, toNode(id), armyOf({ warrior: 10 }))).toEqual({
      ok: false,
      reason: 'Une de tes armées récolte déjà ici',
    })
    expect(checkMarch(sent, toNode(id + 99), armyOf({ warrior: 10 }))).toEqual({
      ok: false,
      reason: 'Ce gisement est épuisé',
    })
  })
})

describe('les camps de monstres', () => {
  /** Une partie de test sans camp, où le prochain camp s'installe dans une seconde. */
  function noCamps(levels: Partial<Record<BuildingId, number>> = {}, troops: Partial<Army> = {}): GameState {
    return { ...richGame(levels, troops), camps: [], nextCampAt: T0 + 1000 }
  }

  it('une partie neuve a ses camps, installés au hasard autour de la cité, d’un niveau proche de celui de leur endroit', () => {
    const seen = new Set<string>()
    for (const seed of [1, 2, 3, 4, 5]) {
      const game = newGame('humans', T0, seed)
      expect(game.camps.length).toBeGreaterThan(0)
      expect(game.camps.length).toBeLessThanOrEqual(START_CAMPS)
      expect(new Set(game.camps.map((camp) => camp.id)).size).toBe(game.camps.length)
      for (const camp of game.camps) {
        expect(distance(camp.position, game.city)).toBeGreaterThanOrEqual(CITY_SPOT_CLEAR)
        expect(distance(camp.position, game.city)).toBeLessThanOrEqual(CITY_ACTIVITY_RADIUS)
        expect(campSpotsNear(game.city, CITY_ACTIVITY_RADIUS)).toContainEqual(camp.position)
        const { level } = getCampKind(camp.kind)
        expect(level).toBeGreaterThanOrEqual(getCampKind(campKindAt(camp.position, 0)).level)
        expect(level).toBeLessThanOrEqual(getCampKind(campKindAt(camp.position, 1)).level)
        // Sa force est celle de sa sorte.
        expect(camp.growth).toBe(campGrowth(camp.kind))
        // Les camps se tiennent à l'écart les uns des autres, et des bandes et des gisements.
        for (const other of game.camps)
          if (other !== camp) expect(distance(other.position, camp.position)).toBeGreaterThanOrEqual(CAMP_SPOT_CLEAR)
        for (const band of game.bands) expect(distance(band.home, camp.position)).toBeGreaterThanOrEqual(CAMP_SPOT_CLEAR)
        for (const node of game.nodes) expect(distance(node.position, camp.position)).toBeGreaterThanOrEqual(CAMP_SPOT_CLEAR)
        seen.add(`${camp.position.x},${camp.position.y}`)
      }
      // La même graine donne les mêmes camps : le navigateur et le serveur sont d'accord.
      expect(newGame('humans', T0, seed).camps).toEqual(game.camps)
    }
    // D'une partie à l'autre, les camps ne sont pas aux mêmes places.
    expect(seen.size).toBeGreaterThan(5)
  })

  it('un camp s’installe quand la zone de la cité a de la place, jamais plus de CITY_CAMPS', () => {
    let game = noCamps()
    for (let i = 1; i <= CITY_CAMPS + 2; i++) game = advance({ ...game, nextCampAt: game.updatedAt + 1000 }, game.updatedAt + 1000)
    expect(game.camps).toHaveLength(CITY_CAMPS)
    // Pleine, la zone n'attend plus de camp (tant qu'aucune armée n'est dehors).
    expect(game.nextCampAt).toBeNull()
  })

  it('un camp vaincu disparaît, et un autre s’installe ailleurs plus tard', () => {
    const den: Camp = { ...testCamp(campOf('wolfDen')) }
    const game: GameState = { ...richGame({}, { warrior: 1000 }), camps: [den] }
    const start = startMarch(game, toCamp(den.id), armyOf({ warrior: 1000 }), T0)
    // Une armée dehors : un camp pourra venir dans CAMP_SPAWN_SECONDS.
    expect(start.nextCampAt).toBe(T0 + CAMP_SPAWN_SECONDS * 1000)
    const won = runUntil(start, (s) => s.reports.length > 0)
    expect(won.reports[0].outcome).toBe('victory')
    expect(won.camps).toEqual([])
    expect(won.stats.campsDefeated).toEqual({ wolfDen: 1 })
    const later = advance(won, T0 + CAMP_SPAWN_SECONDS * 1000)
    expect(later.camps).toHaveLength(1)
    expect(later.camps[0].id).not.toBe(den.id)
    expect(distance(later.camps[0].position, CITY)).toBeLessThanOrEqual(CITY_ACTIVITY_RADIUS)
  })

  it('la force d’un camp est celle de sa sorte, quel que soit le Château de la cité', () => {
    const first = advance(noCamps({ castle: 1 }), T0 + 1000)
    expect(first.camps).toHaveLength(1)
    expect(first.camps[0].growth).toBe(campGrowth(first.camps[0].kind))
    // La cité grandit : le camp déjà là ne change pas, et le suivant ne suit pas le Château.
    const grown: GameState = { ...first, levels: { ...first.levels, castle: 6 }, nextCampAt: T0 + 2000 }
    const second = advance(grown, T0 + 2000)
    expect(second.camps).toHaveLength(2)
    expect(second.camps[0]).toEqual(first.camps[0])
    expect(second.camps[1].growth).toBe(campGrowth(second.camps[1].kind))
  })

  it('un camp reste jusqu’à ce qu’on le détruise, même loin du joueur', () => {
    // Un camp loin de la cité (hors de sa zone d'activité, et de la marge), sur une terre libre.
    const far = campSpotsNear(CITY, 3000).find((spot) => distance(spot, CITY) > CITY_ACTIVITY_RADIUS + ACTIVITY_MARGIN + 100)!
    const lost: Camp = { id: 'camp-8000', kind: campKindAt(far, 0), position: far, growth: CAMP_BASE_GROWTH }
    const game: GameState = { ...richGame({}, { warrior: 10 }), camps: [lost], nextCampAt: T0 + 1000 }
    // D'autres camps s'installent autour de la cité, des jours durant : le camp lointain ne bouge pas.
    const later = advance(game, T0 + 3 * DAY)
    expect(later.camps.length).toBeGreaterThan(1)
    expect(later.camps.find((camp) => camp.id === lost.id)).toEqual(lost)
  })

  it('les bandes et les gisements ne s’installent jamais sur un camp', () => {
    let game: GameState = richGame()
    for (let i = 0; i < MAX_BANDS + MAX_NODES; i++) {
      const at = game.updatedAt + 1000
      game = advance({ ...game, nextBandAt: at, nextNodeAt: at }, at)
    }
    expect(game.bands.length).toBeGreaterThan(0)
    expect(game.nodes.length).toBeGreaterThan(0)
    for (const camp of game.camps) {
      for (const band of game.bands) expect(distance(band.home, camp.position)).toBeGreaterThanOrEqual(CAMP_SPOT_CLEAR)
      for (const node of game.nodes) expect(distance(node.position, camp.position)).toBeGreaterThanOrEqual(CAMP_SPOT_CLEAR)
    }
  })
})

describe('les raids et la défense de la cité', () => {
  /** Une cité qui ne produit rien : ses réserves ne bougent que par le pillage ou le butin. */
  const idleCity = (levels: Partial<Record<BuildingId, number>> = {}, troops: Partial<Army> = {}) =>
    richGame({ farm: 0, sawmill: 0, quarry: 0, goldMine: 0, manaWell: 0, ...levels }, troops)

  it('les raids commencent quand le Château a assez grandi, puis reviennent régulièrement', () => {
    const start = startUpgrade(richGame({ castle: RAID_CASTLE_LEVEL - 1 }), 'castle', T0)
    expect(start.nextRaidAt).toBeNull()
    const endsAt = start.constructions[0].endsAt
    const built = advance(start, endsAt)
    const first = endsAt + RAID_FIRST_SECONDS * 1000
    expect(built.nextRaidAt).toBe(first)
    expect(advance(built, first - 1).bands).toEqual([])

    const raided = advance(built, first)
    expect(raided.bands).toHaveLength(1)
    const raid = raided.bands[0]
    expect(raid).toMatchObject({ raid: true, level: 1, growth: raidGrowth(built), monsters: fullBand(raid), since: first })
    expect(raidGatesAround(built.city)).toContainEqual(raid.home)
    expect(bandPosition(raid, first)).toEqual(raid.home)
    // Le suivant est déjà prévu, et il ne prend la place d'aucune bande sur la carte.
    expect(raided.nextRaidAt).toBe(first + RAID_INTERVAL_SECONDS * 1000)
    expect(raided.nextBandAt).toBeNull()
  })

  it('le niveau des raids grandit avec le Château, et un raid compte plus de monstres qu’une bande', () => {
    expect(raidLevel(richGame({ castle: RAID_CASTLE_LEVEL }))).toBe(1)
    expect(raidLevel(richGame({ castle: RAID_CASTLE_LEVEL + 2 }))).toBe(3)
    expect(raidLevel(richGame({ castle: MAX_LEVEL }))).toBe(Math.min(MAX_BAND_LEVEL, MAX_LEVEL - RAID_CASTLE_LEVEL + 1))
    for (const kind of BAND_KINDS) {
      expect(total(raidMonsters(kind.id, 2)), kind.id).toBeGreaterThan(total(bandMonsters(kind.id, 2)))
      expect(loadSize(raidLoot(kind.id, 2)), kind.id).toBeGreaterThan(loadSize(bandLoot(kind.id, 2)))
    }
  })

  it('un raid marche droit sur la cité et y arrive à l’heure dite', () => {
    const { game, id } = withRaid(richGame({}, { warrior: 500 }), { wolf: 1 })
    const raid = game.bands[0]
    const arrival = raidArrival(raid)!
    expect(arrival).toBe(T0 + Math.ceil((distance(raid.home, CITY) / RAID_SPEED) * 1000))
    expect(distance(bandPosition(raid, T0 + 10_000), raid.home)).toBeCloseTo(RAID_SPEED * 10)
    expect(bandPosition(raid, arrival)).toEqual(CITY)
    // Aucune armée dehors pour le croiser : inutile de suivre sa marche seconde par seconde.
    const waiting = advance(game, arrival - 1)
    expect(waiting.battles).toEqual([])
    expect(waiting.tickedAt).toBe(game.tickedAt)
    // À son arrivée, le siège commence : les troupes de la cité se battent.
    const besieged = advance(game, arrival)
    expect(siegeOf(besieged)).toMatchObject({
      round: 0,
      allies: [{ army: null, sent: armyOf({ warrior: 500 }), rounds: [] }],
      foes: [{ band: id }],
    })
    expect(raidArrival(besieged.bands[0])).toBeNull()
  })

  it('les troupes de la cité repoussent le raid : son butin rejoint les réserves', () => {
    const calm = richGame({}, { warrior: 500 })
    const { game } = withRaid(calm, { goblin: 3 }, RAID_SPEED, 2, 'goblins')
    const won = runUntil(game, (s) => s.reports.length > 0)
    const report = won.reports[0]
    const loot = raidLoot('goblins', 2)
    expect(report).toMatchObject({ outcome: 'victory', army: null, ambush: false, loot, hero: null })
    expect(report.foe).toEqual({ type: 'band', kind: 'goblins', level: 2, raid: true })
    expect(report.siege).toMatchObject({ guards: 0, guardsLost: 0, plunder: {} })
    expect(won.bands).toEqual([])
    expect(won.battles).toEqual([])
    expect(won.stats).toMatchObject({ victories: 1, bandsDefeated: 1, raidsRepelled: 1 })
    // Le butin est allé droit dans les réserves (avec ce qu'ont rapporté les événements : un contrat rempli, par exemple).
    const without = advance(calm, won.updatedAt)
    const rewards = won.eventRewards.reduce((sum, reward) => addResources(sum, reward.resources), emptyResources())
    for (const id of RESOURCE_IDS) {
      expect(won.resources[id]).toBeCloseTo(without.resources[id] + (loot[id] ?? 0) + rewards[id], 1)
    }
    // Un raid vaincu ne libère aucun repaire : aucune bande ne vient le remplacer.
    expect(won.nextBandAt).toBeNull()
  })

  it('les Remparts ajoutent des gardes et protègent mieux les troupes', () => {
    const siege = (walls: number) => {
      const { game } = withRaid(richGame({ walls }, { warrior: 50 }), { troll: 500 }, RAID_SPEED)
      return siegeOf(runUntil(game, (s) => s.battles.length > 0))!.allies[0]
    }
    const bare = siege(0)
    const walled = siege(4)
    expect(bare.siege).toEqual({ guards: 0, guardHealth: 0 })
    // (Des murs et une garnison en bon état défendent à 125 %.)
    expect(walled.siege?.guards).toBe(4 * WALL_GUARDS_PER_LEVEL * SOUND_DEFENSE)
    expect(wallGuards(richGame({ walls: 4 }))).toBe(4 * WALL_GUARDS_PER_LEVEL * SOUND_DEFENSE)
    expect(walled.healthFactor).toBeCloseTo(bare.healthFactor + wallHealthBonus(4) * SOUND_DEFENSE * SOUND_DEFENSE)
  })

  it('les gardes se battent même quand la garnison est vide, et sont au complet à chaque siège', () => {
    const { game } = withRaid(richGame({ walls: 5 }), { goblin: 1 }, RAID_SPEED)
    const won = runUntil(game, (s) => s.reports.length > 0)
    expect(won.reports[0]).toMatchObject({ outcome: 'victory', sent: emptyArmy(), lost: emptyArmy() })
    expect(won.reports[0].siege?.guards).toBe(wallGuards(game))
    expect(won.reports[0].rounds[0].guardsLost).toBe(0)
    // Des gardes tombés sont remplacés : le siège suivant en retrouve autant.
    const again = withRaid(won, { troll: 500 }, RAID_SPEED, 4, 'trolls')
    const lost = runUntil(again.game, (s) => s.reports.length > 1)
    expect(lost.reports[0]).toMatchObject({ outcome: 'defeat' })
    expect(lost.reports[0].siege).toMatchObject({ guards: wallGuards(game), guardsLost: wallGuards(game) })
    // (Les murs d'une si petite cité sont à peine abîmés : voir damage.test.ts.)
    expect(wallGuards(lost)).toBe(wallGuards(game))
  })

  it('une cité sans défense est pillée sans combat, sauf ce que l’Entrepôt met à l’abri', () => {
    const empty = idleCity()
    const safe = protectedAmount(empty)
    const stocked: GameState = {
      ...empty,
      resources: { ...emptyResources(), food: safe + 1000, wood: safe - 1, stone: safe + 500 },
      nextRaidAt: T0 + 60_000,
    }
    const { game } = withRaid(stocked, { troll: 500 }, RAID_SPEED, 4, 'trolls')
    const arrival = raidArrival(game.bands[0])!
    const pillaged = advance(game, arrival)
    const report = pillaged.reports[0]
    expect(report).toMatchObject({ outcome: 'defeat', rounds: [], loot: {}, enemyLost: {} })
    const plunder = { food: Math.floor(1000 * RAID_PLUNDER_SHARE), stone: Math.floor(500 * RAID_PLUNDER_SHARE) }
    expect(report.siege?.plunder).toEqual(plunder)
    expect(pillaged.resources).toEqual({
      ...stocked.resources,
      food: safe + 1000 - plunder.food,
      stone: safe + 500 - plunder.stone,
    })
    expect(pillaged.bands).toEqual([])
    expect(pillaged.battles).toEqual([])
    expect(pillaged.stats.raidsRepelled).toBe(0)
    // Les monstres sont repus : le prochain raid attendra plus longtemps que prévu.
    expect(pillaged.nextRaidAt).toBe(arrival + RAID_RESPITE_SECONDS * 1000)
  })

  it('les pillards n’emportent que ce qu’ils peuvent porter', () => {
    const { game } = withRaid(idleCity(), { goblin: 3 }, RAID_SPEED)
    const pillaged = advance(game, raidArrival(game.bands[0])!)
    const carried = loadSize(pillaged.reports[0].siege!.plunder)
    expect(carried).toBeLessThanOrEqual(3 * RAID_LOAD_PER_MONSTER)
    expect(carried).toBeGreaterThan(3 * RAID_LOAD_PER_MONSTER - RESOURCE_IDS.length)
  })

  it('les défenseurs tombés pendant un siège sont blessés : ils attendent leurs soins, même sans hôpital', () => {
    for (const level of [0, 1]) {
      const { game } = withRaid(withHospital(richGame({}, { warrior: 9 }), level), { troll: 500 }, RAID_SPEED, 4, 'trolls')
      const lost = runUntil(game, (s) => s.reports.length > 0)
      const all = armyOf({ warrior: 9 })
      expect(lost.reports[0]).toMatchObject({ outcome: 'defeat', sent: all, lost: all, wounded: all })
      expect(lost.reports[0].siege?.healed).toEqual(armyOf({}))
      expect(lost.troops).toEqual(armyOf({}))
      expect(lost.wounded).toEqual(all)
    }
  })

  it('pendant un siège, les troupes restent aux remparts : ni sortie, ni renvoi', () => {
    const { game } = withRaid(richGame({}, { warrior: 500 }), { troll: 500 }, RAID_SPEED, 4, 'trolls')
    const besieged = advance(game, raidArrival(game.bands[0])!)
    const reason = 'La cité est assiégée : tes troupes défendent les remparts'
    expect(checkMarch(besieged, toCamp(campOf('wolfDen')), armyOf({ warrior: 10 }))).toEqual({ ok: false, reason })
    expect(checkDismiss(besieged, armyOf({ warrior: 10 }))).toEqual({ ok: false, reason })
    // Les troupes entraînées pendant le siège arrivent trop tard pour se battre, et n'y perdent rien.
    const trained = startTraining({ ...besieged, levels: { ...besieged.levels, barracks: 1 } }, 'archer', 1, besieged.updatedAt)
    const over = runUntil(trained, (s) => s.battles.length === 0 && s.trainings.length === 0)
    expect(over.troops.archer).toBe(1)
    expect(checkMarchSlot(over, toCamp(campOf('wolfDen')))).toEqual({ ok: true })
  })

  it('un raid qui arrive pendant un siège s’y joint, et la cité les repousse tous les deux', () => {
    // Le mode d'essai donne à la cité de quoi les repousser.
    const first = withRaid({ ...richGame({}, { warrior: 500 }), trial: true }, { troll: 20 }, RAID_SPEED, 4, 'trolls')
    const second = withRaid(first.game, { goblin: 1 }, RAID_SPEED)
    const arrival = raidArrival(second.game.bands[0])!
    const besieged = advance(second.game, arrival)
    expect(besieged.battles).toHaveLength(1)
    expect(besieged.battles[0].foes.map((foe) => foe.band)).toEqual([first.id, second.id])
    // Ils sont venus du même côté : côte à côte, devant la cité.
    expect(new Set(besieged.battles[0].foes.map((foe) => foe.slot)).size).toBe(2)
    expect(bandPosition(besieged.bands[1], arrival)).toEqual(CITY)
    const over = runUntil(besieged, (s) => s.bands.length === 0)
    expect(over.reports).toHaveLength(1)
    expect(over.reports[0]).toMatchObject({ outcome: 'victory', foes: [{ kind: 'trolls' }, { kind: 'wolves' }] })
    expect(over.stats.raidsRepelled).toBe(2)
  })

  it('un raid attend son tour aux portes quand la cité est déjà entourée', () => {
    let game = richGame({}, { warrior: 5000 })
    const ids: number[] = []
    for (let i = 0; i <= MAX_ATTACKERS; i++) {
      const raid = withRaid(game, { troll: 50 }, RAID_SPEED, 4, 'trolls')
      game = raid.game
      ids.push(raid.id)
    }
    const arrival = raidArrival(game.bands[0])!
    const besieged = advance(game, arrival)
    expect(besieged.battles[0].foes).toHaveLength(MAX_ATTACKERS)
    const last = besieged.bands.find((band) => band.id === ids[MAX_ATTACKERS])!
    expect(raidArrival(last)).toBe(arrival + SIEGE_WAIT_SECONDS * 1000)
  })

  it('une armée peut intercepter un raid avant qu’il n’atteigne la cité', () => {
    const { game, id } = withRaid(richGame({}, { warrior: 500 }), { goblin: 3 }, undefined, 2, 'goblins')
    const start = startMarch(game, toBand(id), armyOf({ warrior: 500 }), T0)
    const won = runUntil(start, (s) => s.reports.length > 0)
    const loot = raidLoot('goblins', 2)
    expect(won.reports[0]).toMatchObject({ outcome: 'victory', ambush: false, siege: null, loot })
    expect(won.reports[0].foe).toEqual({ type: 'band', kind: 'goblins', level: 2, raid: true })
    // La bataille a eu lieu loin des murs, et l'armée porte le butin.
    expect(distance(won.armies[0].position, CITY)).toBeGreaterThan(200)
    expect(won.armies[0].load).toEqual(loot)
    expect(won.bands).toEqual([])
    // Un raid ne libère aucun repaire : sa défaite ne fait venir aucune bande de plus.
    expect(won.nextBandAt).toBe(start.nextBandAt)
    // Un raid arrêté en chemin est un raid repoussé.
    expect(won.stats).toMatchObject({ victories: 1, bandsDefeated: 1, raidsRepelled: 1 })
    const quest = QUESTS.find((q) => q.goal.kind === 'raids')!
    expect(questDone(game, quest)).toBe(false)
    expect(questDone(won, quest)).toBe(true)
  })

  it('un raid attaque l’armée qu’il croise, puis reprend sa marche vers la cité', () => {
    const { game, id } = withRaid(idleCity({}, { archer: 1 }), { troll: 50 }, 400, 3, 'trolls')
    const gate = game.bands[0].home
    // L'armée remonte le chemin du raid : il l'attaque dès qu'elle est à sa portée.
    const start = startMarch(game, toPoint(onRoad(gate, 0.3)), armyOf({ archer: 1 }), T0)
    const beaten = runUntil(start, (s) => s.reports.length > 0)
    // Battue, l'armée fuit vers la cité.
    expect(beaten.reports[0]).toMatchObject({ ambush: true, outcome: 'retreat', routed: true, siege: null })
    expect(beaten.armies[0]).toMatchObject({ order: { type: 'city' } })
    expect(beaten.bands[0]).toMatchObject({ id, since: beaten.reports[0].at })
    // Vainqueur, le raid repart de là où il s'est battu, et finit par atteindre la cité.
    const arrival = raidArrival(beaten.bands[0])!
    expect(arrival).toBeGreaterThan(beaten.reports[0].at)
    // L'armée en fuite rentre avant lui : la cité se défend, puis le raid la pille et repart.
    const pillaged = runUntil(beaten, (s) => s.reports.length > 1)
    expect(pillaged.reports[0].siege).not.toBeNull()
    expect(pillaged.bands.some((band) => band.id === id)).toBe(false)
  })

  it('signale un raid qui se trouve près d’un chemin', () => {
    const { game, id } = withRaid(richGame(), { wolf: 1 }, 200)
    const gate = game.bands[0].home
    expect(bandsNearPath(game, CITY, gate).map((band) => band.id)).toEqual([id])
    expect(bandsNearPath(game, CITY, onRoad(gate, -0.5))).toEqual([])
    expect(bandsNearPath(game, CITY, gate, toBand(id))).toEqual([])
  })

  it('donne le même résultat d’un coup ou seconde par seconde, raids et sièges compris', () => {
    const base = newGame('orcs', T0, 11)
    let start: GameState = {
      ...base,
      resources: { food: 9000, wood: 9000, stone: 9000, gold: 3000, mana: 900 },
      levels: { ...START_LEVELS, castle: RAID_CASTLE_LEVEL + 1, walls: 2 },
      techs: { ...base.techs, command: 1 },
      troops: armyOf({ warrior: 60, archer: 30 }),
      nextRaidAt: T0 + 20_000,
    }
    // Une armée attend dehors, sur le chemin possible d'un raid (à mi-chemin d'une porte des raids, que rien
    // ne sépare de la cité) ; une autre part en intercepter un.
    const gate = raidGatesAround(start.city)[1]
    const halfway = { x: Math.round((start.city.x + gate.x) / 2), y: Math.round((start.city.y + gate.y) / 2) }
    start = startMarch(start, toPoint(halfway), armyOf({ warrior: 10 }), T0)
    start = advance(start, T0 + 20_000)
    expect(start.bands.filter((band) => band.raid)).toHaveLength(1)
    start = startMarch(start, toBand(start.bands.find((band) => band.raid)!.id), armyOf({ warrior: 20 }), T0 + 20_000)
    const end = T0 + 3 * HOUR

    const oneShot = advance(start, end)
    let stepped = start
    for (let t = T0 + 21_000; t <= end; t += 1000) stepped = advance(stepped, t)

    // Plusieurs raids sont venus, et au moins un a atteint les murs.
    expect(oneShot.reports.some((report) => report.siege !== null)).toBe(true)
    expect(stepped.reports).toEqual(oneShot.reports)
    expect(stepped.troops).toEqual(oneShot.troops)
    expect(stepped.armies).toEqual(oneShot.armies)
    expect(stepped.bands).toEqual(oneShot.bands)
    expect(stepped.battles).toEqual(oneShot.battles)
    expect(stepped.stats).toEqual(oneShot.stats)
    expect(stepped.nextRaidAt).toBe(oneShot.nextRaidAt)
    expect(stepped.seed).toBe(oneShot.seed)
    for (const id of RESOURCE_IDS) expect(stepped.resources[id]).toBeCloseTo(oneShot.resources[id], 6)
  })
})

describe('le dragon', () => {
  it('une quête donne un œuf ; couvé dans l’Aire du dragon, il éclôt', () => {
    const quest = QUESTS.find((q) => q.gift === 'dragonEgg')!
    // Tous les objectifs d'avant sont reçus : celui de l'œuf est l'objectif du moment.
    const before = { ...reach(richGame(), quest), quests: QUESTS.slice(0, QUESTS.indexOf(quest)).map((q) => q.id) }
    const egg = claimQuest(before, quest.id, T0)
    expect(egg.dragon).toEqual({ stage: 'egg', hatchAt: null, xp: 0, restUntil: null, nature: null })
    expect(dragonLevel(egg)).toBe(0)
    expect(checkHatch(egg)).toEqual({ ok: false, reason: 'Construis d’abord l’Aire du dragon' })
    const roost = { ...egg, levels: { ...egg.levels, dragonRoost: 1 } }
    const hatching = hatchEgg(roost, T0)
    for (const id of RESOURCE_IDS) {
      expect(hatching.resources[id]).toBeCloseTo(roost.resources[id] - (DRAGON_HATCH_COST[id] ?? 0))
    }
    expect(hatching.dragon?.stage).toBe('hatching')
    expect(checkHatch(hatching)).toEqual({ ok: false, reason: 'L’œuf est déjà en train d’éclore' })
    const at = T0 + DRAGON_HATCH_SECONDS * 1000
    expect(advance(hatching, at - 1).dragon?.stage).toBe('hatching')
    const born = advance(hatching, at)
    expect(born.dragon).toMatchObject({ stage: 'grown', hatchAt: null, xp: 0, restUntil: null })
    expect(DRAGON_NATURES.map((nature) => nature.id)).toContain(born.dragon?.nature)
    expect(dragonLevel(born)).toBe(1)
    expect(checkHatch(born)).toEqual({ ok: false, reason: 'Le dragon est déjà né' })
    expect(checkHatch(richGame())).toEqual({ ok: false, reason: 'Il te faut d’abord un œuf de dragon' })
  })

  it('le dragon grandit avec l’expérience, sans jamais dépasser le niveau de son aire', () => {
    const young = withDragon(richGame(), 1)
    const seasoned = { ...young, dragon: { ...young.dragon!, xp: dragonXpForLevel(4) } }
    expect(dragonXpForLevel(2)).toBeLessThan(dragonXpForLevel(3))
    expect(dragonLevel(seasoned)).toBe(1)
    expect(dragonLevel({ ...seasoned, levels: { ...seasoned.levels, dragonRoost: 3 } })).toBe(3)
    expect(dragonLevel({ ...seasoned, levels: { ...seasoned.levels, dragonRoost: 10 } })).toBe(4)
    const legend = { ...seasoned, levels: { ...seasoned.levels, dragonRoost: 10 }, dragon: { ...young.dragon!, xp: 1e12 } }
    expect(dragonLevel(legend)).toBe(DRAGON_MAX_LEVEL)
    expect(dragonAttack(2)).toBeGreaterThan(dragonAttack(1))
    expect(dragonHealth(2)).toBeGreaterThan(dragonHealth(1))
  })

  it('le dragon accompagne une armée, se bat avec elle et gagne de l’expérience', () => {
    const { game, id } = withBand(withDragon(richGame({}, { warrior: 50 }), 1), nearCity(300), { goblin: 40 }, 2, 'goblins')
    const start = startMarch(game, toBand(id), armyOf({ warrior: 50 }), T0, null, true)
    expect(start.armies[0].dragon).toBe(true)
    expect(dragonArmy(start)?.id).toBe(start.armies[0].id)
    expect(checkDragon(start)).toEqual({ ok: false, reason: 'Le dragon accompagne déjà une armée' })
    const fighting = runUntil(start, (s) => (allyIn(s)?.rounds.length ?? 0) > 0)
    expect(allyIn(fighting)!.dragon?.start).toBeCloseTo(dragonHealth(1) * allyIn(fighting)!.healthFactor)
    const won = runUntil(fighting, (s) => s.reports.length > 0)
    // L'expérience des gobelins abattus (les autres ont pu s'enfuir).
    const xp = (won.reports[0].enemyLost.goblin ?? 0) * getMonster('goblin').xp
    expect(xp).toBeGreaterThan(0)
    expect(won.reports[0]).toMatchObject({ outcome: 'victory', dragon: { xp, level: 1, wounded: false } })
    expect(won.dragon?.xp).toBe(xp)
    expect(won.armies[0].dragon).toBe(true)
    // L'armée rentre : le dragon regagne son aire, prêt à repartir.
    const home = runUntil(orderArmy(won, won.armies[0].id, CITY_TARGET, won.updatedAt), (s) => s.armies.length === 0)
    expect(checkDragon(home)).toEqual({ ok: true })
  })

  it('le dragon frappe fort, avec les forces des mages', () => {
    const firstRound = (game: GameState, dragon: boolean) =>
      withoutLuck(() => {
        // Une bande assez nombreuse pour que les coups de la première manche ne soient pas plafonnés.
        const target = withBand(game, nearCity(300), { goblin: 2000 })
        const start = startMarch(target.game, toBand(target.id), armyOf({ warrior: 50 }), T0, null, dragon)
        return allyIn(runUntil(start, (s) => (allyIn(s)?.rounds.length ?? 0) > 0))!.rounds[0]
      })
    const game = withDragon(richGame({}, { warrior: 50 }), 2)
    const bonus = isStrongAgainst(DRAGON_FAMILY, getMonster('goblin').family) ? COUNTER_BONUS : 1
    // Son feu est magique : seule la résistance des gobelins l'arrête.
    const blow = meanBlow(statsOf({ family: DRAGON_FAMILY, stats: DRAGON_STATS }), statsOf(getMonster('goblin')))
    const extra = firstRound(game, true).dealt - firstRound(game, false).dealt
    expect(extra).toBeCloseTo(dragonAttack(2) * BATTLE_DAMAGE_SCALE * bonus * blow, -1)
  })

  it('parti avec une escorte, le dragon ne se bat pas sans elle : quand elle tombe, il rompt le combat et va se reposer', () => {
    // Une escorte minuscule face à une armée de trolls : elle tombe vite, bien avant le dragon.
    const { game, id } = withBand(withDragon(richGame({}, { warrior: 1 }), 1), nearCity(300), { troll: 400 }, 5, 'trolls')
    const start = startMarch(game, toBand(id), armyOf({ warrior: 1 }), T0, null, true)
    const lost = runUntil(start, (s) => s.reports.length > 0)
    const report = lost.reports[0]
    expect(report).toMatchObject({ outcome: 'defeat', loot: {}, dragon: { wounded: true } })
    expect(report.rounds.some((round) => round.dragonFell)).toBe(false)
    expect(lost.armies).toEqual([])
    expect(lost.bands.map((band) => band.id)).toEqual([id])
    expect(lost.dragon?.restUntil).toBe(report.at + DRAGON_REST_SECONDS * 1000)
    expect(checkDragon(lost)).toEqual({ ok: false, reason: 'Le dragon, blessé, se repose dans son aire' })
    expect(checkDragon(advance(lost, report.at + DRAGON_REST_SECONDS * 1000))).toEqual({ ok: true })
  })

  it('à la cité, le dragon défend jusqu’au bout ; tombé, il se repose dans son aire', () => {
    // Personne d'autre pour défendre la cité face à une horde de trolls : le dragon finit par tomber.
    const home = withRaid(withDragon(richGame({ walls: 0 }), 1), { troll: 400 }, RAID_SPEED, 5, 'trolls')
    const besieged = advance(home.game, raidArrival(home.game.bands[0])!)
    const lost = runUntil(besieged, (s) => s.reports.length > 0)
    const report = lost.reports[0]
    expect(report).toMatchObject({ outcome: 'defeat', dragon: { wounded: true } })
    expect(report.rounds.some((round) => round.dragonFell)).toBe(true)
    expect(lost.dragon?.restUntil).toBe(report.at + DRAGON_REST_SECONDS * 1000)
    expect(checkDragon(advance(lost, report.at + DRAGON_REST_SECONDS * 1000))).toEqual({ ok: true })
  })

  it('dans son aire, le dragon défend la cité pendant un siège ; parti, il ne la défend pas', () => {
    const home = withRaid(withDragon(richGame({}, { warrior: 10 }), 2), { goblin: 30 }, RAID_SPEED)
    const besieged = advance(home.game, raidArrival(home.game.bands[0])!)
    expect(siegeOf(besieged)?.allies[0].dragon).not.toBeNull()
    const won = runUntil(besieged, (s) => s.reports.length > 0)
    expect(won.reports[0]).toMatchObject({ outcome: 'victory', dragon: { wounded: false } })
    expect(won.reports[0].dragon!.xp).toBeGreaterThan(0)

    // L'armée part à l'ouest : le raid vient de l'est (la première porte des raids), il ne la croise pas.
    const out = startMarch(withDragon(richGame({}, { warrior: 20 }), 2), toPoint(nearCity(-600)), armyOf({ warrior: 10 }), T0, null, true)
    const raid = withRaid(out, { goblin: 30 }, 300)
    expect(siegeOf(advance(raid.game, raidArrival(raid.game.bands[0])!))?.allies[0].dragon).toBeNull()
  })

  it('le dragon mange, d’autant plus qu’il est grand', () => {
    const game = richGame({}, { warrior: 10 })
    expect(upkeepPerHour(withDragon(game, 3)) - upkeepPerHour(game)).toBe(3 * DRAGON_UPKEEP_PER_LEVEL)
  })

  it('sans dragon, il ne part pas ; et un jeune dragon a besoin d’une escorte', () => {
    const game = richGame({}, { warrior: 10 })
    expect(checkMarch(game, toCamp(campOf('wolfDen')), armyOf({ warrior: 1 }), null, true)).toEqual({
      ok: false,
      reason: 'Tu n’as pas encore de dragon',
    })
    expect(checkMarch(withDragon(game), toCamp(campOf('wolfDen')), armyOf({}), null, true).ok).toBe(false)
    expect(checkMarch(withDragon(game), toCamp(campOf('wolfDen')), armyOf({ warrior: 1 }), null, true)).toEqual({ ok: true })
  })

  it('donne le même résultat d’un coup ou seconde par seconde, avec le dragon', () => {
    const { game, id } = withBand(withDragon(richGame({}, { warrior: 40 }), 2), nearCity(300), { troll: 20 }, 4, 'trolls')
    const start = startMarch(game, toBand(id), armyOf({ warrior: 40 }), T0, null, true)
    const end = T0 + 30 * 60 * 1000
    const oneShot = advance(start, end)
    let stepped = start
    for (let t = T0 + 1000; t <= end; t += 1000) stepped = advance(stepped, t)
    expect(oneShot.reports.length).toBeGreaterThan(0)
    expect(stepped.reports).toEqual(oneShot.reports)
    expect(stepped.dragon).toEqual(oneShot.dragon)
    expect(stepped.armies).toEqual(oneShot.armies)
  })
})

describe('les héros', () => {
  it('on recrute un héros avec ses ressources, à partir d’un niveau du Château', () => {
    const ysolde = getHeroDef('ysolde')
    expect(checkRecruit(richGame({ castle: ysolde.castleLevel - 1 }), 'ysolde')).toEqual({
      ok: false,
      reason: `Nécessite le Château niveau ${ysolde.castleLevel}`,
    })
    const poor = { ...richGame({ castle: ysolde.castleLevel }), resources: emptyResources() }
    expect(checkRecruit(poor, 'ysolde')).toMatchObject({ ok: false, reason: expect.stringMatching(/^Il manque \d+ /) })

    const game = richGame({ castle: ysolde.castleLevel })
    const recruited = recruitHero(game, 'ysolde', T0)
    expect(recruited.heroes).toEqual([newHero('ysolde')])
    expect(recruited.resources.gold).toBe(game.resources.gold - (ysolde.cost.gold ?? 0))
    expect(checkRecruit(recruited, 'ysolde')).toEqual({ ok: false, reason: 'Ce héros est déjà à ton service' })
  })

  it('l’expérience fait monter un héros de niveau, jusqu’au niveau maximum', () => {
    const hero: Hero = newHero('ysolde')
    expect(gainXp(hero, xpToNextLevel(1) - 1)).toMatchObject({ level: 1, xp: xpToNextLevel(1) - 1 })
    expect(gainXp(hero, xpToNextLevel(1) + xpToNextLevel(2) + 5)).toMatchObject({ level: 3, xp: 5 })
    expect(xpToNextLevel(2)).toBeGreaterThan(xpToNextLevel(1))
    expect(gainXp(hero, 1e9)).toMatchObject({ level: HERO_MAX_LEVEL, xp: 0 })
  })

  it('un héros mène une seule armée à la fois, et revient avec elle à la cité', () => {
    const game = withHero(withTechs(richGame({}, { warrior: 20 }), { command: 1 }), 'ysolde')
    const sent = startMarch(game, toPoint(nearCity(200)), armyOf({ warrior: 10 }), T0, 'ysolde')
    expect(sent.armies[0].hero).toBe('ysolde')
    expect(heroArmy(sent, 'ysolde')?.id).toBe(sent.armies[0].id)
    expect(checkMarch(sent, toCamp(campOf('wolfDen')), armyOf({ warrior: 10 }), 'ysolde')).toEqual({
      ok: false,
      reason: 'Ysolde de Valcourt mène déjà une armée',
    })
    expect(checkMarch(sent, toCamp(campOf('wolfDen')), armyOf({ warrior: 10 }), 'thalia')).toEqual({
      ok: false,
      reason: 'Recrute d’abord ce héros',
    })
    const back = runUntil(orderArmy(sent, sent.armies[0].id, CITY_TARGET, T0), (s) => s.armies.length === 0)
    expect(heroArmy(back, 'ysolde')).toBeUndefined()
    expect(checkMarch(back, toCamp(campOf('wolfDen')), armyOf({ warrior: 10 }), 'ysolde').ok).toBe(true)
  })

  it('le héros gagne de l’expérience pour chaque monstre vaincu', () => {
    const game = recruitHero(richGame({ castle: 5 }, { warrior: 1000 }), 'ysolde', T0)
    const den = getCampKind('wolfDen')
    const won = runUntil(startMarch(game, toCamp(campOf('wolfDen')), armyOf({ warrior: 1000 }), T0, 'ysolde'), (s) => s.reports.length > 0)
    const xp = (Object.entries(den.defenders) as [MonsterId, number][]).reduce((sum, [id, count]) => sum + count * getMonster(id).xp, 0)
    const after = gainXp(newHero('ysolde'), xp)
    expect(won.reports[0].hero).toEqual({
      hero: 'ysolde',
      xp,
      level: after.level,
      levelsGained: after.level - 1,
    })
    expect(getHero(won, 'ysolde')).toMatchObject({ level: after.level, xp: after.xp })
  })

  it('une armée anéantie rend son héros à la cité, avec l’expérience gagnée', () => {
    const game = withHero(richGame({}, { archer: 3 }), 'ysolde')
    const fighting = runUntil(
      startMarch(game, toCamp(campOf('trollLair')), armyOf({ archer: 3 }), T0, 'ysolde'),
      (s) => s.battles.length > 0,
    )
    const lost = withoutLuck(() => runUntil(allyBreath(fighting), (s) => s.reports.length > 0))
    expect(lost.reports[0].outcome).toBe('defeat')
    expect(lost.armies).toEqual([])
    expect(heroArmy(lost, 'ysolde')).toBeUndefined()
    expect(lost.reports[0].hero?.hero).toBe('ysolde')
  })

  it('les talents du héros renforcent son armée', () => {
    const troops = armyOf({ warrior: 200 })
    const base = withHero(richGame({}, troops), 'ysolde')
    const strong = withHero(base, 'ysolde', { rally: 2, spears: 2, shieldWall: 2 })
    // Une bande assez nombreuse pour que les coups de la première manche ne soient pas plafonnés.
    const firstRound = (game: GameState) => {
      const target = withBand(game, nearCity(300), { goblin: 2000 })
      const start = startMarch(target.game, toBand(target.id), troops, T0, 'ysolde')
      return allyIn(runUntil(start, (s) => (allyIn(s)?.rounds.length ?? 0) > 0))!
    }
    const plain = firstRound(base)
    const boosted = firstRound(strong)
    // L'attaque pour tous et celle des guerriers s'ajoutent.
    const attack = heroBonus(strong, 'ysolde', 'attack') + heroBonus(strong, 'ysolde', 'familyAttack', 'warrior')
    expect(attack).toBeGreaterThan(heroBonus(strong, 'ysolde', 'attack'))
    expect(boosted.rounds[0].dealt / plain.rounds[0].dealt).toBeCloseTo(1 + attack, 1)
    expect(boosted.healthFactor).toBeCloseTo(plain.healthFactor + heroBonus(strong, 'ysolde', 'health'))
  })

  it('un héros peut faire marcher plus vite, récolter plus vite et porter davantage', () => {
    const game = withHero(withHero(richGame(), 'faelan', { trails: 2 }), 'durgan', { pickaxes: 2, baskets: 2 })
    expect(marchSpeed(game, 'faelan')).toBeCloseTo(marchSpeed(game) / (1 - heroBonus(game, 'faelan', 'marchSpeed')))
    expect(marchDuration(game, CITY, nearCity(300), 'faelan')).toBeLessThan(marchDuration(game, CITY, nearCity(300)))
    const troops = armyOf({ warrior: 10 })
    expect(carryCapacity(game, troops, 'durgan')).toBeCloseTo(carryCapacity(game, troops) * (1 + heroBonus(game, 'durgan', 'load')))
    expect(gatherRate(game, troops, 'stone', 'durgan')).toBeCloseTo(
      gatherRate(game, troops, 'stone') * (1 + heroBonus(game, 'durgan', 'gatherSpeed')),
    )
    // Sur le terrain : l'armée de Durgan rapporte davantage.
    const { game: withWood, id } = withNode(richGame({}, troops), nearCity(200), 'wood', 1e6)
    const led = withHero(withWood, 'durgan', { baskets: 2 })
    const full = runUntil(startMarch(led, toNode(id), troops, T0, 'durgan'), (s) => s.armies[0]?.order?.type === 'city')
    expect(loadSize(full.armies[0].load)).toBeCloseTo(carryCapacity(led, troops, 'durgan'))
  })
})

/** Une partie où l'objectif de cette quête est tout juste atteint, quel qu'il soit. */
function reach(game: GameState, quest: QuestDef): GameState {
  const goal = quest.goal
  switch (goal.kind) {
    case 'building':
      return { ...game, levels: { ...game.levels, [goal.building]: goal.level } }
    case 'troops':
      return { ...game, troops: { ...game.troops, [goal.unit]: goal.count } }
    case 'heroes':
      return { ...game, heroes: HEROES.slice(0, goal.count).map((hero) => newHero(hero.id)) }
    case 'heroLevel':
      return { ...game, heroes: [newHero('ysolde', goal.level)] }
    case 'research':
      return { ...game, techs: { ...game.techs, agriculture: goal.levels } }
    // Ceux-là comptent depuis l'apparition de l'objectif.
    case 'victories':
      return { ...game, stats: { ...game.stats, victories: game.questFrom.victories + goal.count } }
    case 'bands':
      return { ...game, stats: { ...game.stats, bandsDefeated: game.questFrom.bandsDefeated + goal.count } }
    case 'gathered':
      return { ...game, stats: { ...game.stats, gathered: game.questFrom.gathered + goal.amount } }
    case 'raids':
      return { ...game, stats: { ...game.stats, raidsRepelled: game.questFrom.raidsRepelled + goal.count } }
    case 'camps': {
      // Autant de victoires contre la première sorte de camp de ce niveau.
      const kind = CAMP_KINDS.find((def) => def.level >= goal.level)!
      return { ...game, stats: { ...game.stats, campsDefeated: { ...game.stats.campsDefeated, [kind.id]: goal.count } } }
    }
    case 'dragonLevel':
      return withDragon(game, goal.level)
    case 'spells':
      return { ...game, stats: { ...game.stats, spellsCast: goal.count } }
    case 'tech':
      return { ...game, techs: { ...game.techs, [goal.tech]: goal.level } }
    case 'families':
      return { ...game, troops: { ...game.troops, warrior: goal.count, archer: goal.count, rider: goal.count, mage: goal.count } }
    case 'raceTroops': {
      const unit = UNITS.find((def) => def.race === game.race && def.heal === undefined && def.rank === 1)!
      return { ...game, troops: { ...game.troops, [unit.id]: goal.count } }
    }
    case 'equipped': {
      // Un objet de chaque emplacement, aussi loin qu'il le faut.
      const kinds = SLOTS.slice(0, goal.count).map((slot) => ITEM_KINDS.find((kind) => kind.slot === slot.id)!)
      const equipment = Object.fromEntries(kinds.map((kind, i) => [kind.slot, { id: i + 1, kind: kind.id, rarity: 'common', level: 1 }]))
      return { ...game, heroes: [{ ...newHero('ysolde'), equipment }] }
    }
    case 'contracts':
      return { ...game, stats: { ...game.stats, contractsFilled: goal.count } }
    case 'scouted':
      return { ...game, stats: { ...game.stats, scouted: goal.count } }
  }
}

describe('les quêtes', () => {
  it('chaque objectif mesure ce qu’il demande, et aucun n’est atteint au début de la partie', () => {
    const game = newGame('humans', T0)
    for (const quest of QUESTS) {
      expect(questDone(game, quest), quest.id).toBe(false)
      expect(questDone(reach(game, quest), quest), quest.id).toBe(true)
      expect(questProgress(reach(game, quest), quest).current, quest.id).toBe(questProgress(game, quest).target)
    }
  })

  it('les troupes de chaque famille, celles de sa race et la panoplie d’un héros se comptent comme il faut', () => {
    const quest = (kind: string) => QUESTS.find((q) => q.goal.kind === kind)!
    // Les familles : celle qui en a le moins compte ; les troupes de race comptent dans leur famille, pas les soigneurs.
    const troops = { warrior: 30, paladin: 20, archer: 60, rider: 55, rider2: 5, mage: 40, priest: 30 }
    const game = richGame({}, troops)
    expect(questProgress(game, quest('families')).current).toBe(40)
    // Les troupes de sa race : sa troupe propre, de tous rangs, dans la cité et dehors, mais pas ses soigneurs.
    const home = { ...game, troops: { ...game.troops, paladin: 17, paladin2: 3 } }
    const outside = startMarch(home, toPoint(nearCity(200)), armyOf({ paladin: 12, paladin2: 3 }), T0)
    expect(outside.troops.paladin).toBe(5)
    expect(questProgress(outside, quest('raceTroops')).current).toBe(20)
    expect(questProgress({ ...game, race: 'dwarves' }, quest('raceTroops')).current).toBe(0)
    // La panoplie : le héros qui porte le plus d'objets.
    const dressed = reach(game, quest('equipped'))
    const [hero] = dressed.heroes
    const partly = { ...hero, id: 'durgan' as const, equipment: { weapon: hero.equipment.weapon } }
    const two = { ...dressed, heroes: [partly, { ...hero, equipment: { ...hero.equipment, jewel: undefined } }] }
    expect(questProgress(two, quest('equipped')).current).toBe(2)
  })

  it('les objectifs se suivent, un à la fois, dans l’ordre de la liste', () => {
    const game = newGame('humans', T0)
    expect(currentQuest(game)).toEqual(QUESTS[0])
    const later = reach(game, QUESTS[1])
    expect(checkClaim(later, QUESTS[1].id)).toEqual({ ok: false, reason: 'Termine d’abord l’objectif en cours' })
    expect(checkClaim(game, QUESTS[0].id)).toEqual({ ok: false, reason: 'Objectif pas encore atteint' })
  })

  it('un objectif atteint rapporte sa récompense, une seule fois, puis le suivant prend sa place', () => {
    const [first, second] = QUESTS
    const game = reach(newGame('humans', T0), first)
    const claimed = claimQuest(game, first.id, T0)
    for (const id of RESOURCE_IDS) expect(claimed.resources[id]).toBe(game.resources[id] + (first.reward[id] ?? 0))
    expect(claimed.quests).toEqual([first.id])
    expect(currentQuest(claimed)).toEqual(second)
    expect(checkClaim(claimed, first.id)).toEqual({ ok: false, reason: 'Récompense déjà reçue' })
    // Tout réclamer, dans l'ordre : il ne reste plus d'objectif.
    let all = claimed
    for (const quest of QUESTS.slice(1)) all = claimQuest(reach(all, quest), quest.id, T0)
    expect(currentQuest(all)).toBeNull()
  })

  it('certains objectifs donnent aussi une pierre de passage', () => {
    let game = newGame('humans', T0)
    expect(game.travelStones).toBe(0)
    let expected = 0
    for (const quest of QUESTS) {
      game = claimQuest(reach(game, quest), quest.id, T0)
      expected += quest.stones ?? 0
      expect(game.travelStones, quest.id).toBe(expected)
    }
    expect(expected).toBeGreaterThan(0)
  })

  it('les victoires, les bandes, les récoltes et les raids comptent depuis l’apparition de l’objectif', () => {
    const victory = QUESTS.find((q) => q.goal.kind === 'victories')!
    const raids = QUESTS.find((q) => q.goal.kind === 'raids')!
    expect(QUEST_COUNTED_FROM_START).toEqual(['victories', 'bands', 'gathered', 'raids'])
    // Avant l'objectif « victoire », la cité a déjà gagné 4 batailles et repoussé 2 raids.
    let game = newGame('humans', T0)
    for (const quest of QUESTS.slice(0, QUESTS.indexOf(victory))) {
      game = claimQuest(reach(game, quest), quest.id, T0)
      game = { ...game, stats: { ...game.stats, victories: 4, raidsRepelled: 2 } }
    }
    expect(currentQuest(game)).toEqual(victory)
    // Les victoires gagnées avant l'objectif ne comptent pas : il en faut une nouvelle.
    expect(questProgress(game, victory).current).toBe(0)
    const won = { ...game, stats: { ...game.stats, victories: 5 } }
    expect(questDone(won, victory)).toBe(true)
    // Un objectif qui ne compte pas depuis son apparition (les bâtiments, les troupes…) garde tout.
    const castle = QUESTS.find((q) => q.id === 'castle2')!
    expect(questProgress({ ...won, levels: { ...won.levels, castle: 2 } }, castle).current).toBe(2)
    // Une ancienne partie, sans ces compteurs, compte depuis le début de la partie, comme avant.
    const { questFrom: _gone, ...old } = won
    const restored = restoreState({ ...old, quests: [...won.quests, victory.id] })
    expect(restored?.questFrom).toEqual(emptyStats())
    expect(questProgress({ ...restored!, stats: { ...restored!.stats, raidsRepelled: 2 } }, raids).current).toBe(2)
  })

  it('les victoires, les bandes vaincues et les récoltes sont comptées', () => {
    const { game, id } = withBand(richGame({}, { warrior: 500 }), nearCity(400), { goblin: 3 }, 2, 'goblins')
    const won = runUntil(startMarch(game, toBand(id), armyOf({ warrior: 500 }), T0), (s) => s.reports.length > 0)
    expect(won.stats).toMatchObject({ victories: 1, bandsDefeated: 1 })
    const home = runUntil(orderArmy(won, won.armies[0].id, CITY_TARGET, won.updatedAt), (s) => s.armies.length === 0)
    const camp = runUntil(
      startMarch(home, toCamp(campOf('wolfDen')), armyOf({ warrior: 500 }), home.updatedAt),
      (s) => s.reports.length > 1,
    )
    expect(camp.stats).toMatchObject({ victories: 2, bandsDefeated: 1, campsDefeated: { wolfDen: 1 } })

    const troops = armyOf({ warrior: 10 })
    const { game: withWood, id: node } = withNode(richGame({}, troops), nearCity(200), 'wood', 1e6)
    const full = runUntil(startMarch(withWood, toNode(node), troops, T0), (s) => s.armies[0]?.order?.type === 'city')
    expect(full.stats.gathered).toBeCloseTo(carryCapacity(withWood, troops))
  })
})

describe('les sorts', () => {
  it('il faut la Tour des mages, au niveau du sort, et assez de mana', () => {
    const fury = getSpell('fury')
    expect(checkCast(richGame({ castle: 5 }), 'harvest')).toEqual({
      ok: false,
      reason: 'Construis d’abord la Tour des mages',
    })
    expect(checkCast(richGame({ castle: 5, mageTower: fury.towerLevel - 1 }), 'fury')).toEqual({
      ok: false,
      reason: `Nécessite la Tour des mages niveau ${fury.towerLevel}`,
    })
    const poor = { ...richGame({ castle: 5, mageTower: 5 }), resources: emptyResources() }
    expect(checkCast(poor, 'harvest')).toMatchObject({ ok: false, reason: expect.stringMatching(/^Il manque \d+ /) })
  })

  it('un sort coûte son prix, agit pour sa durée, puis s’arrête à l’heure exacte', () => {
    const game = richGame({ castle: 5, mageTower: 1 })
    const harvest = getSpell('harvest')
    const duration = harvest.durationSeconds * 1000
    const cast = castSpell(game, 'harvest', T0)
    expect(cast.resources.mana).toBe(game.resources.mana - (harvest.cost.mana ?? 0))
    expect(cast.spells).toEqual([{ spell: 'harvest', endsAt: T0 + duration }])
    expect(cast.stats.spellsCast).toBe(game.stats.spellsCast + 1)
    expect(checkCast(cast, 'harvest')).toEqual({ ok: false, reason: 'Ce sort agit déjà' })
    // Pendant le sort, les fermes produisent 25 % de plus.
    const base = productionPerHour(game).food
    expect(productionPerHour(cast).food).toBeCloseTo(base * 1.25)
    // Après, le sort a disparu, et la production d'avant est revenue.
    const later = advance(cast, T0 + 2 * duration)
    expect(later.spells).toEqual([])
    expect(productionPerHour(later).food).toBeCloseTo(base)
    const gained = later.resources.food - cast.resources.food
    expect(gained).toBeCloseTo(base * 1.25 * (duration / HOUR) + base * (duration / HOUR))
    expect(checkCast(later, 'harvest').ok).toBe(true)
  })

  it('les sorts de guerre renforcent toutes les armées', () => {
    const troops = armyOf({ warrior: 200 })
    const game = richGame({ castle: 5, mageTower: 5 }, troops)
    // Une bande assez nombreuse pour que les coups de la première manche ne soient pas plafonnés.
    const firstRound = (state: GameState) => {
      const target = withBand(state, nearCity(300), { goblin: 2000 })
      const start = startMarch(target.game, toBand(target.id), troops, T0)
      return allyIn(runUntil(start, (s) => (allyIn(s)?.rounds.length ?? 0) > 0))!
    }
    const plain = firstRound(game)
    const furious = firstRound(castSpell(game, 'fury', T0))
    expect(furious.rounds[0].dealt / plain.rounds[0].dealt).toBeCloseTo(1.15, 1)
    const stone = firstRound(castSpell(game, 'stoneskin', T0))
    expect(stone.healthFactor).toBeCloseTo(plain.healthFactor + 0.15)
    expect(marchSpeed(castSpell(game, 'tailwind', T0))).toBeCloseTo(marchSpeed(game) / (1 - 0.2))
  })

  it('chaque sort a un niveau de Tour, un coût et une durée : des dizaines de minutes, une nuit pour une défense', () => {
    for (const spell of SPELLS) {
      expect(spell.towerLevel).toBeGreaterThanOrEqual(1)
      // (Un sort qui agit d'un coup ne dure pas, mais il se recharge : on ne le lance pas à la chaîne.)
      if (spell.durationSeconds === 0) expect(spell.rechargeSeconds).toBeGreaterThanOrEqual(60 * 60)
      else expect(spell.durationSeconds).toBeGreaterThanOrEqual(20 * 60)
      expect(Object.keys(spell.cost).length).toBeGreaterThan(0)
      if (spell.absence) expect(spell.durationSeconds).toBeGreaterThanOrEqual(6 * 60 * 60)
    }
  })

  it('l’Égide des remparts protège mieux les défenseurs de la cité pendant les sièges', () => {
    const siege = (game: GameState) => {
      const { game: raided } = withRaid(game, { troll: 500 }, RAID_SPEED)
      return siegeOf(runUntil(raided, (s) => s.battles.length > 0))!.allies[0]
    }
    const game = richGame({ castle: 7, mageTower: 7 }, { warrior: 50 })
    const plain = siege(game)
    const shielded = siege(castSpell(game, 'aegis', T0))
    expect(shielded.healthFactor).toBeCloseTo(plain.healthFactor + 0.3 * SOUND_DEFENSE)
  })

  it('la Brume d’oubli retient les raids jusqu’à ce qu’elle se lève', () => {
    const game: GameState = { ...richGame({ castle: 7, mageTower: 7 }), nextRaidAt: T0 + 60_000 }
    const veiled = castSpell(game, 'mist', T0)
    const ends = veiled.spells[0].endsAt
    // Pendant la brume, aucun raid ne part.
    const during = advance(veiled, ends - 1000)
    expect(during.bands.filter((band) => band.raid)).toEqual([])
    expect(during.nextRaidAt).toBe(ends)
    // Elle se lève : le raid retenu part aussitôt.
    const after = advance(veiled, ends)
    expect(after.spells).toEqual([])
    expect(after.bands.filter((band) => band.raid)).toHaveLength(1)
  })

  it('la Brume d’oubli se recharge : on ne la relance qu’un moment après sa fin', () => {
    const game = richGame({ castle: 7, mageTower: 7 })
    const veiled = castSpell(game, 'mist', T0)
    const ends = veiled.spells[0].endsAt
    const recharge = (getSpell('mist').rechargeSeconds ?? 0) * 1000
    expect(recharge).toBeGreaterThan(0)
    expect(veiled.spellsReadyAt.mist).toBe(ends + recharge)
    // Dissipée, elle se reforme : pas encore de nouvelle brume.
    expect(checkCast(advance(veiled, ends), 'mist')).toEqual({ ok: false, reason: 'Ce sort se recharge' })
    expect(checkCast(advance(veiled, ends + recharge - 1000), 'mist').ok).toBe(false)
    expect(checkCast(advance(veiled, ends + recharge), 'mist').ok).toBe(true)
    // L'Égide, elle, se relance dès sa fin.
    const shielded = castSpell(game, 'aegis', T0)
    expect(shielded.spellsReadyAt).toEqual({})
    expect(checkCast(advance(shielded, shielded.spells[0].endsAt), 'aegis').ok).toBe(true)
  })

  it('la Brume d’oubli n’arrête pas un raid déjà en marche', () => {
    const { game } = withRaid(richGame({ castle: 7, mageTower: 7 }, { warrior: 500 }), { goblin: 1 }, RAID_SPEED * 10)
    const veiled = castSpell(game, 'mist', T0)
    const arrived = advance(veiled, raidArrival(veiled.bands[0])!)
    expect(siegeOf(arrived)).toBeDefined()
  })
})

describe('recherches', () => {
  it('il faut une Académie, et une recherche ne dépasse pas son niveau', () => {
    expect(checkResearch(richGame({ academy: 0 }), 'agriculture')).toEqual({
      ok: false,
      reason: 'Construis d’abord l’Académie',
    })
    expect(checkResearch(withTechs(richGame({ academy: 1 }), { agriculture: 1 }), 'agriculture')).toEqual({
      ok: false,
      reason: 'Nécessite l’Académie niveau 2',
    })
    const late = getTech('forcedMarch')
    expect(checkResearch(richGame({ academy: late.unlockedAtAcademyLevel - 1 }), 'forcedMarch').ok).toBe(false)
  })

  it('retire le coût, puis applique le nouveau niveau à la fin', () => {
    const game = richGame({ academy: 3 })
    const started = startResearch(game, 'agriculture', T0)
    const cost = researchCost(getTech('agriculture'), 1)
    for (const id of RESOURCE_IDS) expect(started.resources[id]).toBe(game.resources[id] - (cost[id] ?? 0))
    expect(checkResearch(started, 'tools')).toEqual({ ok: false, reason: 'Une recherche est déjà en cours' })

    const endsAt = started.research!.endsAt
    expect(advance(started, endsAt - 1).techs.agriculture).toBe(0)
    const done = advance(started, endsAt)
    expect(done.techs.agriculture).toBe(1)
    expect(done.research).toBeNull()
  })

  it('l’Agriculture augmente la production de nourriture', () => {
    const game = richGame()
    const effect = getTech('agriculture').effect
    const perLevel = effect.kind === 'production' ? effect.perLevel : 0
    expect(productionPerHour(withTechs(game, { agriculture: 2 })).food).toBeCloseTo(productionPerHour(game).food * (1 + 2 * perLevel))
    expect(productionPerHour(withTechs(game, { agriculture: 2 })).wood).toBe(productionPerHour(game).wood)
  })

  it('la Maçonnerie accélère les constructions', () => {
    const farm = getBuilding('farm')
    expect(upgradeDuration(withTechs(richGame(), { masonry: 3 }), farm, 4)).toBeLessThan(upgradeDuration(richGame(), farm, 4))
  })

  it('le Maniement des armes et l’Endurance rendent l’armée plus forte', () => {
    // La première manche contre des trolls : assez peu pour qu'aucun camp n'atteigne la limite de la manche.
    const attack = (game: GameState) =>
      withoutLuck(() => {
        const { game: target, id } = withBand(game, nearCity(300), { troll: 10 }, 2, 'trolls')
        const start = startMarch(target, toBand(id), armyOf({ warrior: 40 }), T0)
        return allyIn(runUntil(start, (s) => (allyIn(s)?.rounds.length ?? 0) > 0))!
      })
    const plain = attack(richGame({}, { warrior: 40 }))
    const strong = attack(withTechs(richGame({}, { warrior: 40 }), { forge: 5, armor: 5 }))
    // Plus de coups (le Maniement des armes) ; plus de vie (l'Endurance) : les mêmes coups l'entament moins, son moral tient mieux.
    expect(strong.rounds[0].dealt).toBeGreaterThan(plain.rounds[0].dealt)
    expect(strong.morale).toBeGreaterThan(plain.morale)
  })
})

describe('les paliers : les rangs des troupes et les cercles de recherches', () => {
  /** Une cité arrivée à un palier : son Château, son Académie, sa Caserne et sa Forge à ce niveau. */
  const tier = (level: number) => richGame({ castle: level, academy: level, barracks: level, forge: level })
  const rankName = (rank: number) => rankTech(rank)!.name
  /** Ce que rapporte un niveau d'une recherche. */
  const perLevel = (id: TechId) => {
    const effect = getTech(id).effect
    if (effect.kind === 'rank') throw new Error('Une grande recherche ne donne pas de bonus')
    return effect.perLevel
  }

  it('chaque troupe a cinq rangs, chacun plus fort et plus cher que le précédent', () => {
    const lines = UNITS.filter((unit) => unit.rank === 1)
    expect(UNITS).toHaveLength(lines.length * MAX_RANK)
    expect(new Set(UNITS.map((unit) => unit.name)).size).toBe(UNITS.length)
    for (const line of lines) {
      const ranks = UNITS.filter((unit) => unit.line === line.id)
      expect(ranks.map((unit) => unit.rank)).toEqual([1, 2, 3, 4, 5])
      for (const unit of ranks.slice(1)) {
        const below = ranks[unit.rank - 2]
        // Les mêmes forces et faiblesses, la même race.
        expect(unit).toMatchObject({ family: line.family, strongAgainst: line.strongAgainst })
        expect(unit.race).toBe(line.race)
        expect(unit.attack).toBe(below.attack * RANK_STRENGTH)
        expect(unit.health).toBe(below.health * RANK_STRENGTH)
        if (line.heal) expect(unit.heal).toBe(below.heal! * RANK_STRENGTH)
        for (const id of RESOURCE_IDS) {
          expect(Math.abs((unit.cost[id] ?? 0) - (line.cost[id] ?? 0) * RANK_COST ** (unit.rank - 1))).toBeLessThanOrEqual(0.5)
        }
        expect(unit.barracksLevel).toBe(RANK_STEP * (unit.rank - 1))
        expect(unit.upkeepPerHour).toBeGreaterThanOrEqual(below.upkeepPerHour)
      }
    }
  })

  it('un rang s’entraîne après sa grande recherche, à partir de la Caserne de son palier', () => {
    const game = tier(RANK_STEP)
    expect(checkTraining(game, 'warrior2', 1)).toEqual({ ok: false, reason: `Nécessite la grande recherche « ${rankName(2)} »` })
    const studied = withTechs(game, { rank2: 1 })
    expect(checkTraining(studied, 'warrior2', 1).ok).toBe(true)
    expect(checkTraining({ ...studied, levels: { ...studied.levels, barracks: RANK_STEP - 1 } }, 'warrior2', 1)).toEqual({
      ok: false,
      reason: `Nécessite la Caserne niveau ${RANK_STEP}`,
    })
    // Le rang suivant attend sa Caserne, et sa propre recherche.
    expect(checkTraining(studied, 'warrior3', 1).ok).toBe(false)
    expect(checkTraining(withTechs(tier(2 * RANK_STEP), { rank2: 1 }), 'warrior3', 1)).toEqual({
      ok: false,
      reason: `Nécessite la grande recherche « ${rankName(3)} »`,
    })
  })

  it('une troupe s’entraîne un rang à la fois, chaque troupe de son côté', () => {
    const game = withTechs(tier(RANK_STEP), { rank2: 1 })
    const started = startTraining(game, 'warrior', 10, T0)
    expect(checkTraining(started, 'warrior2', 10)).toEqual({ ok: false, reason: 'Des Guerriers sont déjà à l’entraînement' })
    const both = startTraining(started, 'archer2', 10, T0)
    const done = advance(both, Math.max(...both.trainings.map((t) => t.endsAt)))
    // Les troupes d'un rang rejoignent la garnison, à côté des autres.
    expect(done.troops).toEqual(armyOf({ warrior: 10, archer2: 10 }))
  })

  it('dix troupes du rang II frappent comme vingt du rang I', () => {
    const firstDealt = (troops: Partial<Army>) =>
      withoutLuck(() => {
        const { game, id } = withBand(richGame({}, troops), nearCity(300), { goblin: 1000 })
        const start = startMarch(game, toBand(id), armyOf(troops), T0)
        return allyIn(runUntil(start, (s) => (allyIn(s)?.rounds.length ?? 0) > 0))!.rounds[0].dealt
      })
    expect(firstDealt({ warrior2: 10 })).toBe(firstDealt({ warrior: 10 * RANK_STRENGTH }))
  })

  it('la grande recherche d’un rang demande l’Académie et la Caserne de son palier', () => {
    expect(checkResearch(richGame({ castle: RANK_STEP, academy: RANK_STEP - 1, barracks: RANK_STEP }), 'rank2')).toEqual({
      ok: false,
      reason: `Nécessite l’Académie niveau ${RANK_STEP}`,
    })
    expect(checkResearch(richGame({ castle: RANK_STEP, academy: RANK_STEP, barracks: RANK_STEP - 1 }), 'rank2')).toEqual({
      ok: false,
      reason: `Nécessite la Caserne niveau ${RANK_STEP}`,
    })
    expect(checkResearch(tier(RANK_STEP), 'rank2').ok).toBe(true)
    expect(checkResearch(withTechs(tier(RANK_STEP), { rank2: 1 }), 'rank2')).toEqual({ ok: false, reason: 'Niveau maximum atteint' })
  })

  it('le Château ne passe pas un palier sans la grande recherche de son rang', () => {
    expect(checkUpgrade(tier(RANK_STEP - 1), 'castle').ok).toBe(true)
    const gate = tier(RANK_STEP)
    expect(checkUpgrade(gate, 'castle')).toEqual({ ok: false, reason: `Nécessite la grande recherche « ${rankName(2)} »` })
    expect(checkUpgrade(withTechs(gate, { rank2: 1 }), 'castle').ok).toBe(true)
    // Au palier suivant, il faut la recherche suivante.
    const next = withTechs(tier(2 * RANK_STEP), { rank2: 1 })
    expect(checkUpgrade(next, 'castle')).toEqual({ ok: false, reason: `Nécessite la grande recherche « ${rankName(3)} »` })
    expect(checkUpgrade(withTechs(next, { rank3: 1 }), 'castle').ok).toBe(true)
    // Les autres bâtiments n'en demandent pas.
    expect(checkUpgrade(gate, 'farm').ok).toBe(true)
  })

  it('un cercle s’ouvre tous les 10 niveaux d’Académie, et chaque niveau y demande deux niveaux de plus', () => {
    const forge2 = getTech('forge2')
    expect(forge2).toMatchObject({ circle: 2, unlockedAtAcademyLevel: RANK_STEP })
    expect(checkResearch(richGame({ castle: RANK_STEP, academy: RANK_STEP - 1 }), 'forge2')).toEqual({
      ok: false,
      reason: `Nécessite l’Académie niveau ${RANK_STEP}`,
    })
    expect(checkResearch(richGame({ castle: RANK_STEP, academy: RANK_STEP }), 'forge2').ok).toBe(true)
    const next = RANK_STEP + CIRCLE_LEVEL_STEP
    expect(checkResearch(withTechs(richGame({ castle: next, academy: next - 1 }), { forge2: 1 }), 'forge2')).toEqual({
      ok: false,
      reason: `Nécessite l’Académie niveau ${next}`,
    })
    // Chaque niveau coûte et dure comme le niveau d'Académie qu'il demande.
    for (const id of RESOURCE_IDS) {
      const base = forge2.baseCost[id]
      if (base) expect(researchCost(forge2, 2)[id]).toBe(Math.round(base * levelScale(next, COST_POWER)))
    }
    expect(researchDuration(forge2, 2) / researchDuration(forge2, 1)).toBeCloseTo(levelDuration(next) / levelDuration(RANK_STEP))
    // Les domaines du premier cercle reviennent à chaque cercle, plus puissants.
    for (let circle = 2; circle <= MAX_RANK; circle++) {
      for (const domain of ['agriculture', 'forge', 'armor', 'stewardship']) {
        const tech = getTech(`${domain}${circle}` as TechId)
        expect(tech).toMatchObject({ circle, unlockedAtAcademyLevel: RANK_STEP * (circle - 1) })
        const below = (circle === 2 ? domain : `${domain}${circle - 1}`) as TechId
        if (domain !== 'agriculture' || circle > 2) expect(perLevel(tech.id)).toBeGreaterThan(perLevel(below))
      }
      expect(rankTech(circle)).toMatchObject({
        circle,
        maxLevel: 1,
        buildings: { barracks: RANK_STEP * (circle - 1), forge: RANK_STEP * (circle - 1) },
      })
    }
  })

  it('les recherches nouvelles : lits, entraînement, charge, récolte, gardes, réserves à l’abri et armées', () => {
    const troops = armyOf({ warrior: 100 })
    const game = withHospital(richGame({ castle: 30, walls: 10, barracks: 5 }, troops), 5)
    const ratio = (id: TechId, levels: number, measure: (g: GameState) => number) =>
      measure(withTechs(game, { [id]: levels })) / measure(game)
    expect(ratio('medicine', 2, hospitalBeds)).toBeCloseTo(1 + 2 * perLevel('medicine'), 2)
    expect(ratio('drill', 2, (g) => trainingDuration(g, getUnit('warrior'), 100))).toBeCloseTo(1 - 2 * perLevel('drill'), 2)
    expect(ratio('logistics', 3, (g) => carryCapacity(g, troops))).toBeCloseTo(1 + 3 * perLevel('logistics'))
    expect(ratio('prospecting', 3, (g) => gatherRate(g, troops, 'gold'))).toBeCloseTo(1 + 3 * perLevel('prospecting'))
    expect(ratio('fortification', 2, wallGuards)).toBeCloseTo(1 + 2 * perLevel('fortification'), 1)
    expect(ratio('vaults', 2, protectedAmount)).toBeCloseTo(1 + 2 * perLevel('vaults'), 2)
    expect(ratio('stewardship', 2, protectedAmount)).toBeCloseTo(1 + 2 * perLevel('stewardship'), 2)
    expect(maxArmies(withTechs(game, { command: 2, command2: 1 }))).toBe(maxArmies(game) + 3)
  })
})

describe('les paliers des monstres', () => {
  const kindsOf = (tier: number) => BAND_KINDS.filter((kind) => kind.tier === tier && kind.minLevel < 99)
  const tierOf = (band: Band) => getBandKind(band.kind).tier

  it('chaque palier a ses monstres et ses bandes, dès le niveau 1', () => {
    for (let tier = 1; tier <= MAX_RANK; tier++) {
      expect(
        kindsOf(tier).some((kind) => kind.minLevel === 1),
        `palier ${tier}`,
      ).toBe(true)
      if (tier > 1) {
        // Ses bandes comptent des monstres de son palier.
        for (const kind of kindsOf(tier)) {
          const ids = Object.keys(kind.monsters) as MonsterId[]
          expect(
            ids.some((id) => getMonster(id).tier === tier),
            kind.id,
          ).toBe(true)
        }
      }
    }
  })

  it('le niveau d’une bande, tel que le voit le joueur, compte son palier', () => {
    expect(foeLevel('wolves', 3)).toBe(3)
    expect(foeLevel('bears', 1)).toBe(1 + BAND_TIER_LEVELS)
    expect(foeLevel('demons', 2)).toBe(2 + 4 * BAND_TIER_LEVELS)
    // Les bandes du grand campement restent au premier palier.
    expect(foeLevel('warlord', 7)).toBe(7)
  })

  it('les raids suivent le palier du Château', () => {
    expect(castleTier(richGame({ castle: RANK_STEP }))).toBe(1)
    expect(castleTier(richGame({ castle: RANK_STEP + 1 }))).toBe(2)
    expect(raidLevel(richGame({ castle: RANK_STEP }))).toBe(MAX_BAND_LEVEL)
    expect(raidLevel(richGame({ castle: RANK_STEP + 1 }))).toBe(1)
    expect(raidLevel(richGame({ castle: RANK_STEP + 1 + RAID_LEVEL_EVERY }))).toBe(2)
    const game: GameState = { ...richGame({ castle: RANK_STEP + 1 }), nextRaidAt: T0 + 1000 }
    const raid = advance(game, T0 + 1000).bands.find((band) => band.raid)!
    expect(tierOf(raid)).toBe(2)
    expect(raid).toMatchObject({ level: 1, growth: raidGrowth(game), monsters: fullBand(raid) })
  })

  it('au-delà de la première barrière, les bandes sont de paliers plus hauts, ceux des niveaux de leur zone', () => {
    const fill = (city: Point) => {
      const game: GameState = { ...richGame(), city: { ...city }, nextBandAt: T0 }
      return patrols(advance(game, T0 + MAX_BANDS * BAND_SPAWN_SECONDS * 1000))
    }
    const [min, max] = ZONE_LEVELS[1]
    const bands = fill(MIDDLE)
    expect(bands).toHaveLength(MAX_BANDS)
    for (const band of bands) {
      const seen = foeLevel(band.kind, band.level)
      expect(seen).toBeGreaterThanOrEqual(levelAround(band.home, 0))
      expect(seen).toBeLessThanOrEqual(levelAround(band.home, 1))
      expect(seen).toBeGreaterThanOrEqual(min)
      expect(seen).toBeLessThanOrEqual(max)
      expect(tierOf(band)).toBeGreaterThanOrEqual(bandTierLevel(min).tier)
      expect(tierOf(band)).toBeLessThanOrEqual(bandTierLevel(max).tier)
    }
    // Au bord des Marches, presque toutes sont du palier I.
    expect(fill(CITY).filter((band) => tierOf(band) === 1).length).toBeGreaterThan(MAX_BANDS / 2)
  })

  it('un monstre d’un palier plus haut emporte davantage quand il pille la cité', () => {
    const game = richGame({ castle: 1 })
    expect(loadSize(plunderOf(game, { wolf: 1 }))).toBeCloseTo(RAID_LOAD_PER_MONSTER, -1)
    expect(loadSize(plunderOf(game, { bear: 1 }))).toBeCloseTo(RAID_LOAD_PER_MONSTER * RAID_LOAD_GROWTH, -1)
  })
})

describe('les plans de marche', () => {
  const WEAK: Monsters = { goblin: 3 }

  /** Trois petites bandes autour de la cité, et une armée en marche vers la première. */
  function hunt(): { game: GameState; ids: number[]; army: number } {
    let game = richGame({}, { warrior: 500 })
    const ids: number[] = []
    for (const home of [nearCity(400), nearCity(700), nearCity(-450)]) {
      const placed = withBand(game, home, WEAK, 1, 'goblins')
      game = placed.game
      ids.push(placed.id)
    }
    const start = quiet(startMarch(game, toBand(ids[0]), armyOf({ warrior: 500 }), T0))
    return { game: start, ids, army: start.armies[0].id }
  }

  it('l’armée attaque ses cibles l’une après l’autre, puis rentre', () => {
    const { game, ids, army } = hunt()
    const planned = setPlan(game, army, [toBand(ids[1]), toBand(ids[2]), CITY_TARGET], T0)
    // Son ordre en cours ne change pas.
    expect(planned.armies[0]).toMatchObject({ order: toBand(ids[0]), plan: [toBand(ids[1]), toBand(ids[2]), CITY_TARGET] })
    const first = runUntil(planned, (s) => s.reports.length === 1)
    expect(first.armies[0]).toMatchObject({ status: 'marching', order: toBand(ids[1]), plan: [toBand(ids[2]), CITY_TARGET] })
    const home = runUntil(first, (s) => s.armies.length === 0)
    expect(home.reports.map((report) => report.outcome)).toEqual(['victory', 'victory', 'victory'])
    expect(home.bands.filter((band) => ids.includes(band.id))).toEqual([])
  })

  it('à la fin du plan, elle attend sur place', () => {
    const { game, army } = hunt()
    const goal = toPoint(nearCity(300))
    const done = runUntil(setPlan({ ...game, bands: [] }, army, [goal], T0), (s) => s.armies[0].status === 'idle')
    expect(done.armies[0]).toMatchObject({ order: null, plan: [], position: nearCity(300) })
  })

  it('une cible disparue est sautée, et l’armée passe à la suivante', () => {
    const { game, ids, army } = hunt()
    const planned = setPlan(game, army, [toBand(ids[1]), toBand(ids[2])], T0)
    const without = { ...planned, bands: planned.bands.filter((band) => band.id === ids[2]) }
    const next = runUntil(without, (s) => s.armies[0].order?.type === 'band' && s.armies[0].order.band === ids[2], 5000)
    expect(next.armies[0].plan).toEqual([])
    // On peut encore changer un plan dont une cible a disparu.
    expect(checkPlan(without, army, [toBand(ids[1])])).toEqual({ ok: true })
  })

  it('un nouvel ordre, une retraite ou une déroute effacent le plan', () => {
    const { game, ids, army } = hunt()
    const planned = setPlan(game, army, [toBand(ids[1])], T0)
    expect(orderArmy(planned, army, CITY_TARGET, T0).armies[0]).toMatchObject({ order: CITY_TARGET, plan: [] })
    const strong = { ...planned, bands: planned.bands.map((band) => ({ ...band, monsters: { troll: 4000 } })) }
    const fighting = runUntil(strong, (s) => s.battles.length > 0)
    expect(fighting.armies[0].plan).toHaveLength(1)
    expect(orderArmy(fighting, army, CITY_TARGET, fighting.updatedAt).armies[0].plan).toEqual([])
    const [battle] = fighting.battles
    const shaken = { ...fighting, battles: [{ ...battle, allies: battle.allies.map((ally) => ({ ...ally, morale: 1e-6 })) }] }
    const routed = runUntil(shaken, (s) => s.reports.length > 0)
    expect(routed.reports[0]).toMatchObject({ routed: true })
    expect(routed.armies[0]).toMatchObject({ order: CITY_TARGET, plan: [] })
  })

  it('attaquée en chemin, elle reprend son plan après la victoire', () => {
    const { game, ids, army } = hunt()
    // Elle va loin à l'est : les deux bandes de ce côté la voient passer.
    const planned = setPlan(orderArmy(game, army, toPoint(nearCity(800)), T0), army, [toBand(ids[2])], T0)
    const ambushed = runUntil(planned, (s) => s.reports.length > 0)
    expect(ambushed.reports[0]).toMatchObject({ ambush: true, outcome: 'victory' })
    expect(ambushed.armies[0]).toMatchObject({ status: 'marching', order: toPoint(nearCity(800)), plan: [toBand(ids[2])] })
  })

  it('une armée qui attend, ou qui rentre, part aussitôt pour la première étape', () => {
    const { game, ids, army } = hunt()
    const waiting = placeArmy(game, nearCity(100))
    expect(setPlan(waiting, army, [toBand(ids[2]), CITY_TARGET], T0).armies[0]).toMatchObject({
      status: 'marching',
      order: toBand(ids[2]),
      plan: [CITY_TARGET],
    })
    const returning = orderArmy(game, army, CITY_TARGET, T0)
    expect(setPlan(returning, army, [toBand(ids[2])], T0).armies[0]).toMatchObject({ order: toBand(ids[2]), plan: [] })
    expect(setPlan(returning, army, [], T0).armies[0]).toMatchObject({ order: CITY_TARGET, plan: [] })
  })

  it('après une récolte, elle continue son plan ; sans suite, elle rentre', () => {
    const { game, id } = withNode(richGame({}, { warrior: 100 }), nearCity(150), 'wood', 20)
    const start = quiet(startMarch(game, toNode(id), armyOf({ warrior: 100 }), T0))
    const army = start.armies[0].id
    const goal = toPoint(nearCity(300))
    const next = runUntil(setPlan(start, army, [goal], T0), (s) => s.nodes.length === 0)
    expect(next.armies[0]).toMatchObject({ order: goal, plan: [] })
    expect(runUntil(start, (s) => s.nodes.length === 0).armies[0].order).toEqual(CITY_TARGET)
  })

  it('refuse un plan impossible', () => {
    const { game, ids, army } = hunt()
    const reason = (steps: Target[]) => {
      const check = checkPlan(game, army, steps)
      return check.ok ? null : check.reason
    }
    expect(reason([toBand(ids[0])])).toBe('Cette étape est déjà dans le plan')
    expect(reason([toBand(ids[1]), toBand(ids[1])])).toBe('Cette étape est déjà dans le plan')
    expect(reason([CITY_TARGET, toBand(ids[1])])).toBe('Le retour à la cité termine le plan')
    expect(reason([toBand(9999)])).toBe('Cette bande n’est plus là')
    const points = Array.from({ length: PLAN_MAX_STEPS + 1 }, (_, i) => toPoint(nearCity(100 + i)))
    expect(reason(points)).toBe(`Un plan compte au plus ${PLAN_MAX_STEPS} étapes`)
    expect(reason(points.slice(1))).toBeNull()
    expect(checkPlan(game, 9999, []).ok).toBe(false)
  })

  it('donne le même résultat d’un coup ou seconde par seconde', () => {
    const { game, ids, army } = hunt()
    const planned = setPlan(game, army, [toBand(ids[1]), toPoint(nearCity(200)), toBand(ids[2]), CITY_TARGET], T0)
    const end = T0 + 10 * 60_000
    let stepped = planned
    for (let t = T0 + 1000; t <= end; t += 1000) stepped = advance(stepped, t)
    expectSameGame(advance(planned, end), stepped)
    expect(stepped.stats.bandsDefeated).toBe(3)
  })
})

describe('le secours entre bandes', () => {
  /** Où se bat l'armée. */
  const FIGHT = nearCity(300)
  /** Trop loin pour voir la mêlée, assez près pour l'entendre. */
  const NEAR = { x: FIGHT.x, y: FIGHT.y - 300 }
  const FAR = { x: FIGHT.x, y: FIGHT.y - HELP_RADIUS - 2 * PATROL_RADIUS }

  /**
   * Des armées de 100 guerriers qui se battent contre une forte bande, à ce Château, et d'autres bandes autour. Les
   * numéros des bandes suivent l'ordre des places.
   */
  function melee(armies: number, castle: number, places: Point[], monsters: Monsters = { goblin: 3000 }) {
    const troops = armyOf({ warrior: 100 })
    const base = withTechs(richGame({ castle }, { warrior: 100 * armies }), { command: 2 })
    const main = withBand(base, FIGHT, monsters, 1, 'goblins')
    let game = main.game
    const helpers = places.map((place) => {
      const placed = withBand(game, place, { wolf: 50 })
      game = placed.game
      return placed.id
    })
    for (let i = 0; i < armies; i++) game = startMarch(game, toBand(main.id), troops, T0)
    game = quiet({ ...game, armies: game.armies.map((army) => ({ ...army, position: { x: FIGHT.x, y: FIGHT.y - PATROL_RADIUS } })) })
    return { game: advance(game, T0 + 1000), foe: main.id, helpers }
  }
  const running = (game: GameState) => game.bands.filter((band) => band.chase?.help !== undefined).map((band) => band.id)

  it('une bande qui ne voit pas la mêlée accourt quand même, et s’y joint', () => {
    expect(distance(NEAR, FIGHT) - PATROL_RADIUS).toBeGreaterThan(sightRadius(1))
    const { game, helpers } = melee(2, HELP_CASTLE_LEVEL, [NEAR])
    expect(game.battles).toHaveLength(1)
    expect(running(game)).toEqual(helpers)
    expect(game.battles[0].helpers).toBe(1)
    const joined = runUntil(game, (s) => s.battles[0].foes.length === 2)
    expect(joined.battles[0].foes[1].band).toBe(helpers[0])
    // En tout, elle a couru le temps qu'il faut : pas plus vite qu'une poursuite.
    expect((joined.updatedAt - T0) / 1000).toBeGreaterThanOrEqual((300 - PATROL_RADIUS - aggroRadius(1)) / CHASE_SPEED)
  })

  it('trop loin, dans un grand campement ou au repos après un combat, elle ne vient pas', () => {
    expect(running(melee(2, HELP_CASTLE_LEVEL, [FAR]).game)).toEqual([])
    const { game, helpers } = melee(2, HELP_CASTLE_LEVEL, [NEAR])
    const before = { ...game, battles: game.battles.map(({ helpers: _h, ...battle }) => battle) }
    const again = (changes: Partial<Band>) =>
      advance(
        { ...before, bands: before.bands.map((b) => (b.id === helpers[0] ? { ...b, chase: null, since: T0, ...changes } : b)) },
        T0 + 2000,
      )
    expect(running(again({}))).toEqual(helpers)
    expect(running(again({ encampment: CROCS.id }))).toEqual([])
    expect(running(again({ still: true }))).toEqual([])
    expect(running(again({ regroupUntil: T0 + HOUR }))).toEqual([])
  })

  it('les secours suivent le nombre d’armées et le Château', () => {
    const places = [NEAR, { x: FIGHT.x + 300, y: FIGHT.y }, { x: FIGHT.x, y: FIGHT.y + 300 }]
    const called = (armies: number, castle: number) => running(melee(armies, castle, places).game).length
    expect(called(3, HELP_CASTLE_LEVEL - 1)).toBe(0)
    expect(called(1, HELP_CASTLE_LEVEL)).toBe(0)
    expect(called(3, HELP_CASTLE_LEVEL)).toBe(2)
    expect(called(1, HELP_ALONE_CASTLE_LEVEL)).toBe(1)
    expect(called(3, HELP_ALONE_CASTLE_LEVEL)).toBe(3)
  })

  it('une bande tombée n’est pas remplacée : le compte vaut pour toute la bataille', () => {
    const { game, helpers } = melee(2, HELP_CASTLE_LEVEL, [NEAR, { x: FIGHT.x, y: FIGHT.y + 300 }])
    const [first] = running(game)
    expect(helpers).toContain(first)
    const without = { ...game, bands: game.bands.filter((band) => band.id !== first) }
    expect(running(advance(without, T0 + 5000))).toEqual([])
  })

  it('la mêlée finie avant son arrivée, elle regagne sa ronde sans poursuivre l’armée qu’elle ne voit pas', () => {
    const started = melee(2, HELP_CASTLE_LEVEL, [NEAR])
    const { helpers } = started
    const game = advance(started.game, T0 + 8000)
    const over = { ...game, battles: [], bands: game.bands.filter((b) => b.id === helpers[0]) }
    const idle = { ...over, armies: over.armies.map((army) => ({ ...army, status: 'idle' as const, order: null })) }
    const after = advance(idle, T0 + 9000)
    expect(after.bands[0].chase).toMatchObject({ army: null })
    expect(after.bands[0].chase?.help).toBeUndefined()
    const back = runUntil(after, (s) => s.bands[0].chase === null)
    expect(back.battles).toEqual([])
    expect(back.armies[0].escaped).toEqual([])
  })

  it('un camp attaqué appelle aussi, et la fiche le dit d’avance', () => {
    const den = testCamp(campOf('wolfDen'))
    const target = toCamp(den.id)
    const { game, id } = withBand(richGame({ castle: HELP_CASTLE_LEVEL }), { x: den.position.x, y: den.position.y - 300 }, { wolf: 5 })
    expect(helpersNear(game, target).map((band) => band.id)).toEqual([id])
    expect(helpersNear({ ...game, levels: { ...game.levels, castle: 1 } }, target)).toEqual([])
    expect(helpersNear(game, toBand(id))).toEqual([])
  })

  it('d’un coup ou seconde par seconde, la même partie', () => {
    const { game } = melee(3, HELP_ALONE_CASTLE_LEVEL, [NEAR, { x: FIGHT.x, y: FIGHT.y + 300 }], { goblin: 300 })
    let steps = game
    for (let t = T0 + 2000; t <= T0 + 120_000; t += 1000) steps = advance(steps, t)
    expectSameGame(advance(game, T0 + 120_000), steps)
  })

  it('à plusieurs, on n’abat pas une bande plus vite que la limite d’une manche', () => {
    const { game, foe } = melee(3, 1, [], { goblin: 20 })
    const start = foeIn(game)!.start
    const one = runUntil(game, (s) => s.battles[0].round === 1)
    const now = fighterHealth(foeIn(one)!).now
    expect(foeIn(one)!.band).toBe(foe)
    expect(now).toBeCloseTo(start * (1 - MELEE_ROUND_LOSS))
    const done = runUntil(game, (s) => s.battles.length === 0)
    expect(done.reports[0].outcome).toBe('victory')
    expect(done.reports[0].rounds.length).toBeGreaterThanOrEqual(Math.floor(0.8 / MELEE_ROUND_LOSS))
  })
})

describe('les poursuites', () => {
  /** Une bande de niveau 1 près de la cité, et une armée qui s'éloigne vers le nord, à sa vue. */
  function fleeing(): { game: GameState; id: number; home: Point } {
    const home = nearCity(400)
    const { game, id } = withBand(richGame({}, { warrior: 10 }), home, { wolf: 2 })
    const start = startMarch(game, toPoint({ x: home.x, y: 150 }), armyOf({ warrior: 10 }), T0)
    // Elle part un peu au nord de la ronde : la bande, qui en passe tout près, la voit.
    const placed = { ...start, armies: [{ ...start.armies[0], position: { x: home.x, y: home.y - PATROL_RADIUS - 70 } }] }
    return { game: placed, id, home }
  }

  it('une bande en patrouille prend en chasse l’armée qu’elle voit, et l’attaque en la rattrapant', () => {
    const home = nearCity(400)
    const { game, id } = withBand(richGame({}, { warrior: 500 }), home, { wolf: 2 }, 2)
    // L'armée attend plus loin que la zone d'aggro de la ronde, mais à la vue de la bande.
    const spot = { x: home.x, y: home.y - PATROL_RADIUS - 90 }
    expect(patrolDistance(home, spot)).toBeGreaterThan(aggroRadius(2))
    expect(patrolDistance(home, spot)).toBeLessThan(sightRadius(2))
    const placed = placeArmy(startMarch(game, toPoint(nearCity(100)), armyOf({ warrior: 500 }), T0), spot)
    const chasing = runUntil(placed, (s) => s.bands[0].chase !== null)
    expect(chasing.bands[0].chase?.army).toBe(placed.armies[0].id)
    const caught = runUntil(chasing, (s) => s.battles.length > 0)
    expect(foeIn(caught)).toMatchObject({ band: id, target: `army:${placed.armies[0].id}` })
    expect(allyIn(caught)).toMatchObject({ ambush: true })
    // Elle a quitté sa ronde pour l'atteindre.
    expect(distance(bandPosition(caught.bands[0], caught.updatedAt), home)).toBeGreaterThan(PATROL_RADIUS + 1)
  })

  it('une bande renonce quand elle s’éloigne trop de son repaire, puis regagne sa ronde', () => {
    const { game, id, home } = fleeing()
    let farthest = 0
    const gaveUp = runUntil(game, (s) => {
      farthest = Math.max(farthest, distance(bandPosition(s.bands[0], s.updatedAt), home))
      return s.armies[0].escaped.includes(id)
    })
    // Elle a couru après l'armée sans l'atteindre, jusqu'au bout de sa laisse.
    expect(gaveUp.reports).toEqual([])
    expect(gaveUp.bands[0].chase?.army).toBeNull()
    expect(farthest).toBeGreaterThan(CHASE_LEASH)
    expect(farthest).toBeLessThanOrEqual(CHASE_LEASH + CHASE_SPEED)
    const back = runUntil(gaveUp, (s) => s.bands[0].chase === null)
    expect(back.bands[0].since).toBe(back.updatedAt)
    expect(distance(bandPosition(back.bands[0], back.updatedAt), home)).toBeLessThanOrEqual(PATROL_RADIUS + 1e-9)
    // Semée, elle ne la poursuit plus : l'armée arrive au bout de sa route.
    const arrived = runUntil(back, (s) => s.armies[0].status === 'idle')
    expect(arrived.reports).toEqual([])
    expect(arrived.bands[0].chase).toBeNull()
  })

  /** Une armée qui se bat contre une bande, à l'est de la cité. */
  function duel(monsters: Monsters = { wolf: 400 }): { game: GameState; id: number; army: number } {
    const { game, id } = withBand(richGame({}, { warrior: 200 }), nearCity(400), monsters)
    const fighting = runUntil(startMarch(game, toBand(id), armyOf({ warrior: 200 }), T0), (s) => (s.battles[0]?.round ?? 0) >= 2)
    return { game: quiet(fighting), id, army: fighting.armies[0].id }
  }

  it('battre en retraite n’arrête pas les monstres : ils se regroupent un instant, puis poursuivent l’armée', () => {
    const { game, id, army } = duel()
    // Elle fuit en longeant la ronde : la bande la rattrape.
    const at = game.armies[0].position
    const fled = orderArmy(game, army, toPoint({ x: at.x, y: at.y - 200 }), game.updatedAt)
    const until = fled.updatedAt + REGROUP_SECONDS * 1000
    expect(fled.bands[0]).toMatchObject({ regroupUntil: until, chase: { army } })
    // Le temps de se regrouper, elle ne bouge pas, et n'attaque pas l'armée pourtant à sa portée.
    const before = advance(fled, until - 1000)
    expect(before.battles).toEqual([])
    expect(before.bands[0].chase?.position).toEqual(fled.bands[0].chase?.position)
    const caught = runUntil(fled, (s) => s.battles.length > 0)
    expect(allyIn(caught)).toMatchObject({ army, ambush: true })
    expect(foeIn(caught)?.band).toBe(id)
  })

  it('une bande semée peut de nouveau poursuivre une armée qui fuit devant elle', () => {
    const { game, id, army } = duel()
    const escaped = { ...game, armies: [{ ...game.armies[0], escaped: [id, 999], fought: [id, 998] }] }
    const fled = orderArmy(escaped, army, CITY_TARGET, game.updatedAt)
    expect(fled.armies[0]).toMatchObject({ escaped: [999], fought: [998] })
  })

  it('tant qu’une autre armée tient les monstres, celle qui fuit n’est pas poursuivie', () => {
    const { game, id, army } = duel()
    const [ally] = game.battles[0].allies
    const second = { ...game.armies[0], id: 777 }
    const two: GameState = {
      ...game,
      armies: [...game.armies, second],
      battles: [{ ...game.battles[0], allies: [ally, { ...ally, ref: 'army:777', army: 777, slot: (ally.slot + 4) % 8 }] }],
    }
    const covered = orderArmy(two, army, CITY_TARGET, two.updatedAt)
    expect(covered.battles).toHaveLength(1)
    expect(covered.battles[0].foes[0].band).toBe(id)
    const later = runUntil(covered, (s) => s.armies.every((a) => a.id !== army) || s.battles.length === 0)
    expect(later.reports.filter((report) => report.army === army)).toHaveLength(1)
  })

  it('un chef ne poursuit pas l’armée qui fuit', () => {
    const { game, army } = duel()
    const chief = {
      ...game,
      bands: game.bands.map((band) => ({ ...band, still: true, chase: null, home: bandPosition(band, game.updatedAt) })),
    }
    const fled = orderArmy(chief, army, CITY_TARGET, game.updatedAt)
    expect(fled.bands[0].chase).toBeNull()
  })

  it('une retraite donne le même résultat d’un coup ou seconde par seconde', () => {
    const { game, army } = duel()
    const fled = orderArmy(game, army, CITY_TARGET, game.updatedAt)
    const end = fled.updatedAt + 3 * 60_000
    let stepped = fled
    for (let t = fled.updatedAt + 1000; t <= end; t += 1000) stepped = advance(stepped, t)
    expectSameGame(advance(fled, end), stepped)
  })

  it('les chefs et les raids ne poursuivent personne', () => {
    const { game } = withRaid(richGame(), { wolf: 3 })
    expect(canChase(game.bands[0])).toBe(false)
    const encampment = newGame('humans', T0).bands.filter((band) => band.encampment !== null)
    expect(encampment.filter(canChase).every((band) => band.kind === 'crocs')).toBe(true)
    expect(encampment.filter((band) => band.still).some(canChase)).toBe(false)
  })

  it('une armée qui attend derrière une montagne ne fait pas avancer le monde seconde par seconde', () => {
    // Une bande fait sa ronde contre le mur du cirque, dehors ; l'armée attend dedans, contre le mur.
    // La ronde passe à sa vue… si le mur n'était pas là.
    const home = fromCrocs(45, CROCS.radius + CIRQUE_WALL + 50)
    const { game } = withBand(emptied(atCrocs(richGame({}, { warrior: 20 }))), home, { goblin: 5 }, 5, 'goblins')
    const hidden = placeArmy(startMarch(game, toPoint(AWAY), armyOf({ warrior: 10 }), T0), fromCrocs(45, CROCS.radius - 10))
    expect(insideAny(hidden.armies[0].position, MOUNTAINS)).toBe(false)
    expect(patrolDistance(home, hidden.armies[0].position)).toBeLessThan(sightRadius(5))
    const later = advance(hidden, T0 + HOUR)
    expect(later.battles).toEqual([])
    expect(later.bands[0].chase).toBeNull()
    expect(later.tickedAt).toBeLessThan(T0 + 10_000)
  })

  it('donne le même résultat d’un coup ou seconde par seconde, poursuites comprises', () => {
    const { game } = fleeing()
    const end = T0 + 3 * 60_000
    let stepped = game
    for (let t = T0 + 1000; t <= end; t += 1000) stepped = advance(stepped, t)
    expectSameGame(advance(game, end), stepped)
  })
})

describe('les soigneurs', () => {
  /** Une armée face à une bande de trolls, jusqu'à sa première manche : son combattant dans la mêlée. */
  function firstRound(troops: Partial<Army>, monsters: Monsters = { troll: 40 }, techs: Partial<Record<TechId, number>> = {}) {
    const { game, id } = withBand(withTechs(richGame({}, troops), techs), nearCity(300), monsters, 2, 'trolls')
    const start = startMarch(game, toBand(id), armyOf(troops), T0)
    return allyIn(runUntil(start, (s) => (allyIn(s)?.rounds.length ?? 0) > 0))!
  }

  /** La vie de toutes les troupes d'un combattant, à son entrée dans la mêlée et maintenant. */
  function troopHealth(ally: ReturnType<typeof firstRound>) {
    return {
      start: UNIT_IDS.reduce((sum, id) => sum + ally.sent[id] * getUnit(id).health * ally.healthFactor, 0),
      now: UNIT_IDS.reduce((sum, id) => sum + ally.health[id], 0),
    }
  }

  it('chaque race a les siens : ils se battent à peine, et les autres races ne peuvent pas les entraîner', () => {
    const healers = UNITS.filter((unit) => unit.heal)
    expect(new Set(healers.map((unit) => unit.race)).size).toBe(RACES.length)
    // Au même rang, ils frappent moins fort que les troupes de leur famille.
    const fighter = (healer: UnitDef) => UNITS.find((unit) => unit.line === healer.family && unit.rank === healer.rank)!
    for (const healer of healers) expect(healer.attack).toBeLessThan(fighter(healer).attack)
    const priest = getUnit('priest')
    const humans = richGame({ castle: 5, barracks: priest.barracksLevel })
    expect(checkTraining(humans, 'priest', 1).ok).toBe(true)
    expect(checkTraining({ ...humans, race: 'orcs' }, 'priest', 1)).toEqual({ ok: false, reason: 'Réservés aux Humains' })
  })

  it('l’Herboristerie les fait soigner davantage', () => {
    const herbs = getTech('herbalism').effect
    if (herbs.kind !== 'heal') throw new Error('L’Herboristerie renforce les soins')
    const plain = firstRound({ warrior: 50, priest: 10 }).rounds[0]
    const studied = firstRound({ warrior: 50, priest: 10 }, { troll: 40 }, { herbalism: 3 }).rounds[0]
    expect(studied.healed! / plain.healed!).toBeCloseTo(1 + 3 * herbs.perLevel, 1)
  })

  it('en lançant leur sort, ils rendent de la vie à leur armée, sans dépasser ce qu’elle a perdu', () => {
    // Une petite bande : ses coups, répartis sur toute l'armée, ne font tomber personne.
    const ally = firstRound({ warrior: 50, priest: 10 }, { troll: 10 })
    expect(allySurvivors(ally).troops).toEqual(armyOf({ warrior: 50, priest: 10 }))
    const round = ally.rounds[0]
    const power = 10 * getUnit('priest').heal! * ally.healthFactor
    expect(round.taken).toBeGreaterThan(0)
    expect(Math.abs(round.healed! - Math.min(power, round.taken))).toBeLessThanOrEqual(1)
    const { start, now } = troopHealth(ally)
    expect(Math.abs(start - now - (round.taken - round.healed!))).toBeLessThanOrEqual(1)
    // Sans soigneurs, rien n'est rendu.
    expect(firstRound({ warrior: 60 }).rounds[0].healed).toBeUndefined()
  })

  it('ils relèvent des troupes tombées', () => {
    const { game, id } = withBand(richGame({}, { warrior: 20, priest: 10 }), nearCity(300), { wolf: 3 })
    const fighting = runUntil(
      startMarch(game, toBand(id), armyOf({ warrior: 20, priest: 10 }), T0),
      (s) => (allyIn(s)?.rounds.length ?? 0) > 0,
    )
    // Les guerriers ont beaucoup souffert : il n'en reste qu'un quart debout.
    const battle = fighting.battles[0]
    const ally = battle.allies[0]
    const hurt = { ...ally, health: { ...ally.health, warrior: ally.sent.warrior * getUnit('warrior').health * ally.healthFactor * 0.25 } }
    const standing = allySurvivors(hurt).troops.warrior
    const next = runUntil({ ...fighting, battles: [{ ...battle, allies: [hurt] }] }, (s) => (allyIn(s)?.rounds.length ?? 0) > 1)
    expect(allySurvivors(allyIn(next)!).troops.warrior).toBeGreaterThan(standing)
    // Le journal de la manche le dit.
    expect(allyIn(next)!.rounds[1].raised?.warrior).toBeGreaterThan(0)
  })

  it('ceux de la cité soignent ses défenseurs pendant un siège', () => {
    const { game } = withRaid(richGame({}, { warrior: 40, priest: 10 }), { troll: 30 }, RAID_SPEED, 2, 'trolls')
    const besieged = runUntil(game, (s) => (siegeOf(s)?.allies[0].rounds.length ?? 0) > 0)
    expect(siegeOf(besieged)!.allies[0].rounds[0].healed).toBeGreaterThan(0)
  })

  it('donnent le même résultat d’un coup ou seconde par seconde', () => {
    const { game, id } = withBand(richGame({}, { warrior: 30, priest: 8 }), nearCity(300), { troll: 25 }, 2, 'trolls')
    const start = startMarch(game, toBand(id), armyOf({ warrior: 30, priest: 8 }), T0)
    const end = T0 + 3 * 60_000
    let step = start
    for (let t = T0 + 1000; t <= end; t += 1000) step = advance(step, t)
    expectSameGame(advance(start, end), step)
    const rounds = [...(allyIn(step)?.rounds ?? []), ...(step.reports[0]?.rounds ?? [])]
    expect(rounds.some((round) => (round.healed ?? 0) > 0)).toBe(true)
  })
})

describe('le mana des lanceurs de sorts', () => {
  /**
   * Les manches où un lanceur de sorts frais lance son sort, s'il le peut à chaque manche : il le paie,
   * puis récupère MANA_PER_ROUND (la règle, écrite pas à pas).
   */
  function castPattern(cost: number, rounds: number, mana = MANA_MAX): boolean[] {
    return Array.from({ length: rounds }, () => {
      const cast = mana >= cost
      mana = Math.min(MANA_MAX, mana - (cast ? cost : 0) + MANA_PER_ROUND)
      return cast
    })
  }

  /** Une armée qui attaque une bande, jusqu'au début de la mêlée (aucune manche jouée). */
  function untilBattle(troops: Partial<Army>, monsters: Monsters, level = 2, kind: BandKindId = 'trolls') {
    const { game, id } = withBand(richGame({}, troops), nearCity(300), monsters, level, kind)
    return { game: runUntil(quiet(startMarch(game, toBand(id), armyOf(troops), T0)), (s) => s.battles.length > 0), band: id }
  }

  /** La première manche de la mêlée, après avoir changé le mana de ses deux premiers combattants. */
  function firstRoundWith(game: GameState, allyMana: Partial<Army>, foeMana: Monsters = {}) {
    const [battle] = game.battles
    const allies = [{ ...battle.allies[0], mana: allyMana }, ...battle.allies.slice(1)]
    const foes = [{ ...battle.foes[0], mana: foeMana }, ...battle.foes.slice(1)]
    const next = runUntil({ ...game, battles: [{ ...battle, allies, foes }] }, (s) => (allyIn(s)?.rounds.length ?? 0) > 0)
    return allyIn(next)!.rounds[0]
  }

  it('les soigneurs, les Mages, les Arcanistes et certains monstres lancent des sorts, à tous les rangs', () => {
    for (const line of ['priest', 'orcShaman', 'druid', 'runist', 'mage', 'arcanist'] as const) {
      expect(UNITS.filter((unit) => unit.line === line).every((unit) => unit.spellCost !== undefined)).toBe(true)
    }
    expect(UNITS.filter((unit) => unit.line === 'warrior').every((unit) => unit.spellCost === undefined)).toBe(true)
    expect(getMonster('shaman').spellCost).toBeDefined()
    expect(getMonster('wolf').spellCost).toBeUndefined()
  })

  it('un soigneur ne soigne qu’en lançant son sort, qu’il paie : à court de mana, il attend', () => {
    // Une grande armée encaisse des coups à chaque manche, sans perdre ses Prêtres.
    const troops = { warrior: 400, priest: 10 }
    const { game, id } = withBand(richGame({}, troops), nearCity(300), { troll: 40 }, 2, 'trolls')
    const ally = allyIn(runUntil(startMarch(game, toBand(id), armyOf(troops), T0), (s) => (allyIn(s)?.rounds.length ?? 0) >= 8))!
    const pattern = castPattern(getUnit('priest').spellCost!, 8)
    expect(pattern).toContain(false)
    const rounds = ally.rounds.slice(0, 8)
    expect(rounds.map((round) => (round.healed ?? 0) > 0)).toEqual(pattern)
    // Le journal dit quand ils lancent leur sort, et quand ils sont à court de mana.
    expect(rounds.map((round) => round.spells?.includes('priest') ?? false)).toEqual(pattern)
    expect(rounds.map((round) => round.drained?.includes('priest') ?? false)).toEqual(pattern.map((cast) => !cast))
  })

  it('un soigneur ne gaspille pas son sort quand personne n’est blessé', () => {
    // À la première manche, l'armée et le loup attendent chacun sa place : personne ne frappe.
    const { game } = untilBattle({ warrior: 50, priest: 10 }, { wolf: 1 }, 1, 'wolves')
    const [battle] = game.battles
    const allies = [{ ...battle.allies[0], target: null }]
    const foes = [{ ...battle.foes[0], target: null }]
    const ally = allyIn(runUntil({ ...game, battles: [{ ...battle, allies, foes }] }, (s) => (allyIn(s)?.rounds.length ?? 0) > 0))!
    expect(ally.rounds[0].taken).toBe(0)
    expect(ally.rounds[0].healed).toBeUndefined()
    expect(ally.rounds[0].spells).toBeUndefined()
    expect(ally.mana.priest ?? MANA_MAX).toBe(MANA_MAX)
  })

  it('à court de mana, un mage frappe de son bâton', () => {
    const { game } = untilBattle({ mage: 40 }, { troll: 40 })
    const spell = withoutLuck(() => firstRoundWith(game, { mage: MANA_MAX }))
    const staff = withoutLuck(() => firstRoundWith(game, { mage: 0 }))
    // Le bâton frappe comme une arme : l'armure l'arrête, alors que le sort ne rencontre que la résistance.
    const mage = statsOf(getUnit('mage'))
    const troll = statsOf(getMonster('troll'))
    const armor = meanBlow({ ...mage, magic: false }, troll) / meanBlow(mage, troll)
    expect(staff.dealt / spell.dealt).toBeCloseTo(STAFF_ATTACK * armor, 1)
    expect(spell.spells).toEqual(['mage'])
    expect(staff.drained).toEqual(['mage'])
  })

  it('les monstres qui lancent des sorts aussi', () => {
    const { game } = untilBattle({ warrior: 400 }, { shaman: 80 }, 1, 'goblins')
    const spell = withoutLuck(() => firstRoundWith(game, {}, { shaman: MANA_MAX }))
    const staff = withoutLuck(() => firstRoundWith(game, {}, { shaman: 0 }))
    const shaman = statsOf(getMonster('shaman'))
    const warrior = statsOf(getUnit('warrior'))
    const armor = meanBlow({ ...shaman, magic: false }, warrior) / meanBlow(shaman, warrior)
    expect(staff.taken / spell.taken).toBeCloseTo(STAFF_ATTACK * armor, 1)
  })

  it('deux batailles d’affilée épuisent les lanceurs ; hors combat, leur mana remonte', () => {
    const troops = { warrior: 400, priest: 10 }
    const first = withBand(richGame({}, troops), nearCity(300), { troll: 10 }, 2, 'trolls')
    const second = withBand(first.game, nearCity(-300), { troll: 10 }, 2, 'trolls')
    const won = runUntil(quiet(startMarch(second.game, toBand(first.id), armyOf(troops), T0)), (s) => s.reports.length > 0)
    // L'armée garde le mana qui reste à ses Prêtres.
    const pool = won.armies[0].mana
    const left = manaAt(pool, 'priest', won.updatedAt)
    expect(left).toBeLessThan(MANA_MAX)
    // Aussitôt, elle repart à l'attaque : ses Prêtres soignent moins souvent qu'à la première bataille.
    const again = runUntil(quiet(orderArmy(won, won.armies[0].id, toBand(second.id), won.updatedAt)), (s) => s.reports.length > 1)
    const heals = (rounds: BattleRound[]) => rounds.slice(0, 3).filter((round) => (round.healed ?? 0) > 0).length
    expect(heals(again.reports[0].rounds)).toBeLessThan(heals(won.reports[0].rounds))
    // Hors combat, le mana remonte peu à peu, jusqu'au plein.
    const quarter = (MANA_REFILL_SECONDS * 1000) / 4
    expect(manaAt(pool, 'priest', won.updatedAt + quarter)).toBeCloseTo(Math.min(MANA_MAX, left + MANA_MAX / 4))
    expect(manaAt(pool, 'priest', won.updatedAt + MANA_REFILL_SECONDS * 1000)).toBe(MANA_MAX)
  })

  it('une bande garde le mana qu’elle a dépensé, et le retrouve pendant sa ronde', () => {
    const { game, band } = untilBattle({ warrior: 400 }, { shaman: 20, goblin: 100 }, 1, 'goblins')
    const fighting = runUntil(game, (s) => (allyIn(s)?.rounds.length ?? 0) >= 3)
    const fled = orderArmy(fighting, fighting.armies[0].id, CITY_TARGET, fighting.updatedAt)
    const pool = fled.bands.find((b) => b.id === band)!.mana
    expect(pool.at).toBe(fled.updatedAt)
    expect(manaAt(pool, 'shaman', pool.at)).toBeLessThan(MANA_MAX)
    expect(manaAt(pool, 'shaman', pool.at + MANA_REFILL_SECONDS * 1000)).toBe(MANA_MAX)
  })

  it('une armée part avec le mana de la garnison, et le partage avec elle en rentrant', () => {
    const tired = { ...richGame({}, { mage: 20 }), garrisonMana: { points: { mage: 30 }, at: T0 } }
    const out = startMarch(tired, toPoint(nearCity(100)), armyOf({ mage: 10 }), T0)
    expect(manaAt(out.armies[0].mana, 'mage', T0)).toBe(30)
    // Ses Mages s'épuisent dehors (on les vide), puis elle rentre.
    const there = runUntil(out, (s) => s.armies[0].status === 'idle')
    const drained = { ...there, armies: [{ ...there.armies[0], mana: { points: { mage: 0 }, at: there.updatedAt } }] }
    const home = runUntil(orderArmy(drained, there.armies[0].id, CITY_TARGET, there.updatedAt), (s) => s.armies.length === 0)
    const at = home.garrisonMana.at
    const expected = (manaAt(tired.garrisonMana, 'mage', at) + manaAt(drained.armies[0].mana, 'mage', at)) / 2
    expect(manaAt(home.garrisonMana, 'mage', at)).toBeCloseTo(expected)
  })

  it('les troupes entraînées ou soignées arrivent au plein de leur mana', () => {
    const tired = { ...richGame({ castle: 10, barracks: 10 }, { mage: 10 }), garrisonMana: { points: { mage: 0 }, at: T0 } }
    const training = startTraining(tired, 'mage', 10, T0)
    const at = training.trainings[0].endsAt
    const trained = advance(training, at)
    expect(manaAt(trained.garrisonMana, 'mage', at)).toBeCloseTo((manaAt(tired.garrisonMana, 'mage', at) + MANA_MAX) / 2)
    const hurt = { ...withHospital(tired, 5), wounded: armyOf({ mage: 10 }) }
    const healing = startHealing(hurt, armyOf({ mage: 10 }), T0)
    const end = healing.healing!.groups[0].endsAt
    const healed = advance(healing, end)
    expect(manaAt(healed.garrisonMana, 'mage', end)).toBeCloseTo((manaAt(tired.garrisonMana, 'mage', end) + MANA_MAX) / 2)
  })

  it('pendant un siège, les défenseurs dépensent leur mana, et le gardent ensuite', () => {
    // Le mode d'essai garde les mages debout jusqu'à la fin du siège.
    const { game } = withRaid({ ...richGame({}, { warrior: 400, mage: 20 }), trial: true }, { troll: 30 }, RAID_SPEED, 2, 'trolls')
    const end = runUntil(game, (s) => s.reports.length > 0)
    expect(end.reports[0].siege).not.toBeNull()
    expect(end.reports[0].rounds[0].spells).toContain('mage')
    expect(manaAt(end.garrisonMana, 'mage', end.updatedAt)).toBeLessThan(MANA_MAX)
  })

  it('donne le même résultat d’un coup ou seconde par seconde, d’une bataille à l’autre', () => {
    const troops = { warrior: 300, priest: 10, mage: 20 }
    const first = withBand(richGame({}, troops), nearCity(300), { goblin: 60, shaman: 15 }, 1, 'goblins')
    const second = withBand(first.game, nearCity(-300), { goblin: 60, shaman: 15 }, 1, 'goblins')
    const start = quiet(startMarch(second.game, toBand(first.id), armyOf(troops), T0))
    const order = T0 + 2 * 60_000
    const end = T0 + 5 * 60_000
    let step = start
    for (let t = T0 + 1000; t <= order; t += 1000) step = advance(step, t)
    step = orderArmy(step, step.armies[0].id, toBand(second.id), order)
    for (let t = order + 1000; t <= end; t += 1000) step = advance(step, t)
    const jump = advance(orderArmy(advance(start, order), start.armies[0].id, toBand(second.id), order), end)
    expectSameGame(jump, step)
    expect(step.reports.length).toBe(2)
  })
})

describe('le cône de flammes et les natures du dragon', () => {
  const spot = nearCity(400)
  const SIDES = [
    { x: -30, y: 0 },
    { x: 30, y: 0 },
    { x: 0, y: -30 },
    { x: 0, y: 30 },
  ]
  const natureOf = (id: DragonNature) => DRAGON_NATURES.find((nature) => nature.id === id)!

  /** Une armée avec le dragon, qui attend à `spot`, et `count` bandes de gobelins tout autour d'elle. */
  function withFlames(count: number, nature: DragonNature, goblins = 200): GameState {
    let game = withDragon(richGame({}, { warrior: 500 }), 1, nature)
    for (const side of SIDES.slice(0, count)) {
      game = withBand(game, { x: spot.x + side.x, y: spot.y + side.y + PATROL_RADIUS }, { goblin: goblins }, 1, 'goblins').game
    }
    return placeArmy(startMarch(game, toPoint(nearCity(100)), armyOf({ warrior: 500 }), T0, null, true), spot)
  }
  /** La partie quand l'armée a joué `count` manches. */
  const after = (game: GameState, count: number) => runUntil(game, (s) => (allyIn(s)?.rounds.length ?? 0) >= count)
  const breathRound = DRAGON_BREATH_EVERY - 1

  it('toutes les 3 manches, le dragon crache un cône sur sa cible et les adversaires les plus proches', () => {
    const rounds = allyIn(after(withFlames(4, 'ember'), DRAGON_BREATH_EVERY))!.rounds
    expect(rounds.slice(0, breathRound).every((round) => round.breath === undefined)).toBe(true)
    expect(rounds[breathRound].breath!.foes).toBe(1 + DRAGON_BREATH_TARGETS)
    expect(rounds[breathRound].breath!.damage).toBeGreaterThan(0)
    // Orage : un adversaire de plus.
    const storm = allyIn(after(withFlames(4, 'storm'), DRAGON_BREATH_EVERY))!.rounds[breathRound]
    expect(storm.breath!.foes).toBe(Math.min(4, 1 + DRAGON_BREATH_TARGETS + natureOf('storm').extraTargets))
    // Face à une seule bande, il ne touche qu'elle.
    expect(allyIn(after(withFlames(1, 'ember'), DRAGON_BREATH_EVERY))!.rounds[breathRound].breath!.foes).toBe(1)
  })

  it('le cône compte comme les coups de l’armée : les bandes brûlées lui doivent une part de leur butin', () => {
    const burned = after(withFlames(3, 'ember'), DRAGON_BREATH_EVERY)
    const ally = allyIn(burned)!
    expect(burned.battles[0].foes.every((foe) => (foe.damageBy[ally.ref] ?? 0) > 0)).toBe(true)
  })

  it('Givre : les monstres touchés par le cône frappent moins fort à la manche suivante', () => {
    const chilled = after(withFlames(3, 'frost'), DRAGON_BREATH_EVERY)
    const battle = chilled.battles[0]
    expect(battle.foes.every((foe) => foe.chilled === battle.round + 1)).toBe(true)
    const thawed = { ...chilled, battles: [{ ...battle, foes: battle.foes.map(({ chilled: _chilled, ...foe }) => foe) }] }
    const next = (game: GameState) => allyIn(after(game, DRAGON_BREATH_EVERY + 1))!.rounds[DRAGON_BREATH_EVERY]
    expect(next(chilled).taken / next(thawed).taken).toBeCloseTo(1 - natureOf('frost').chill, 2)
  })

  it('Braise brûle plus fort ; Écaille a plus de vie, et plus encore pour défendre la cité', () => {
    const flames = (nature: DragonNature) => allyIn(after(withFlames(1, nature), DRAGON_BREATH_EVERY))!.rounds[breathRound].breath!.damage
    expect(flames('ember') / flames('scale')).toBeCloseTo(natureOf('ember').breath / natureOf('scale').breath, 1)
    const start = (nature: DragonNature) => allyIn(after(withFlames(1, nature), 1))!.dragon!.start
    expect(start('scale') / start('ember')).toBeCloseTo(natureOf('scale').health / natureOf('ember').health, 5)
    // À la cité, pendant un siège.
    const home = withDragon(richGame({}, { warrior: 50 }), 1, 'scale')
    const { game } = withRaid(home, { troll: 500 }, RAID_SPEED, 2, 'trolls')
    const city = siegeOf(runUntil(game, (s) => s.battles.length > 0))!.allies[0]
    // (L'état de la garnison ne joue pas sur lui.)
    expect(city.dragon!.start).toBeCloseTo((dragonMaxHealth(home, true) * city.healthFactor) / SOUND_DEFENSE, 5)
    expect(dragonMaxHealth(home, true) / dragonMaxHealth(home)).toBeCloseTo(natureOf('scale').homeHealth, 5)
  })

  it('à l’éclosion, sa nature est tirée au sort : chacune peut sortir, et la même graine donne la même', () => {
    const born = (seed: number) => {
      const egg = {
        ...richGame({ dragonRoost: 1 }),
        seed,
        dragon: { stage: 'hatching' as const, hatchAt: T0 + 1000, xp: 0, restUntil: null, nature: null },
      }
      return advance(egg, T0 + 1000).dragon!.nature
    }
    const seen = new Set(Array.from({ length: 60 }, (_, seed) => born(seed)))
    expect(seen.size).toBe(DRAGON_NATURES.length)
    expect(born(17)).toBe(born(17))
  })

  it('donne le même résultat d’un coup ou seconde par seconde', () => {
    const start = withFlames(3, 'frost')
    const end = T0 + 40_000
    let step = start
    for (let t = T0 + 1000; t <= end; t += 1000) step = advance(step, t)
    expectSameGame(advance(start, end), step)
    const rounds = [...(allyIn(step)?.rounds ?? []), ...step.reports.flatMap((report) => report.rounds)]
    expect(rounds.some((round) => round.breath)).toBe(true)
  })
})

describe('les mêlées', () => {
  const spot = nearCity(400)

  /**
   * Une armée qui attend à `spot` (des guerriers, ou les troupes données), et des bandes de gobelins tout
   * près d'elle, dans l'ordre (à l'ouest, à l'est, au nord…).
   */
  function surrounded(sides: Point[], goblins: number[], troops: number | Partial<Army> = 500): GameState {
    const sent = typeof troops === 'number' ? { warrior: troops } : troops
    let game = richGame({}, sent)
    sides.forEach((side, i) => {
      // Au départ, une bande se trouve en haut de sa ronde : son repaire est donc juste en dessous.
      game = withBand(game, { x: spot.x + side.x, y: spot.y + side.y + PATROL_RADIUS }, { goblin: goblins[i] }, 1, 'goblins').game
    })
    return placeArmy(startMarch(game, toPoint(nearCity(100)), armyOf(sent), T0), spot)
  }
  const WEST = { x: -30, y: 0 }
  const EAST = { x: 30, y: 0 }
  const NORTH = { x: 0, y: -30 }

  /** La partie après la manche suivante de l'armée (sans le hasard). */
  const nextRound = (game: GameState) => {
    const played = allyIn(game)?.rounds.length ?? 0
    return withoutLuck(() => runUntil(game, (s) => (allyIn(s)?.rounds.length ?? 0) > played))
  }

  /** La première manche de l'armée. */
  const firstRound = (game: GameState) => allyIn(nextRound(game))!

  it('plusieurs bandes attaquent la même armée en même temps', () => {
    const fighting = firstRound(surrounded([WEST, EAST], [1000, 1000]))
    expect(fighting.rounds[0].attackers).toBe(2)
    const battle = runUntil(surrounded([WEST, EAST], [1000, 1000]), (s) => s.battles.length > 0).battles[0]
    expect(battle.foes).toHaveLength(2)
    expect(battle.foes.every((foe) => foe.target === allyIn({ battles: [battle] } as GameState)!.ref)).toBe(true)
  })

  it('frapper de dos donne un bonus : la bande arrivée derrière l’armée frappe plus fort', () => {
    // Seule, la bande de l'est est face à l'armée ; avec celle de l'ouest, qui l'a attaquée d'abord, elle est dans son dos.
    const alone = firstRound(surrounded([EAST], [1000]))
    const both = firstRound(surrounded([WEST, EAST], [1000, 1000]))
    expect(both.taken / alone.taken).toBeCloseTo(2 + REAR_ATTACK_BONUS, 2)
  })

  it('attaquée de trois côtés, une armée est encerclée et frappe moins fort', () => {
    // Pas plus de guerriers que n'en tient un pan : tous se battent, encerclés ou non.
    const free = nextRound(surrounded([WEST], [1000], WIDTH))
    const caught = nextRound(surrounded([WEST, EAST, NORTH], [1000, 1000, 1000], WIDTH))
    expect(allyIn(free)!.rounds[0].encircled).toBeUndefined()
    expect(allyIn(caught)!.rounds[0]).toMatchObject({ encircled: true, attackers: 3 })
    const dealt = (game: GameState) => game.battles[0].foes.reduce((sum, foe) => sum + foe.taken, 0)
    expect(dealt(caught) / dealt(free)).toBeCloseTo(1 - ENCIRCLED_ATTACK_MALUS, 2)
    // Le flanc seul ne suffit pas : deux côtés, ce n'est pas encore l'encerclement.
    expect(firstRound(surrounded([WEST, NORTH], [1000, 1000])).rounds[0].encircled).toBeUndefined()
  })

  it('frapper de côté donne un bonus plus petit que de dos', () => {
    const alone = firstRound(surrounded([NORTH], [1000]))
    const side = firstRound(surrounded([WEST, NORTH], [1000, 1000]))
    expect(side.taken / alone.taken).toBeCloseTo(2 + SIDE_ATTACK_BONUS, 2)
  })

  it('au corps à corps, seul le premier rang de chaque pan se bat ; les autres attendent', () => {
    const dealt = (troops: Partial<Army>) => nextRound(surrounded([WEST], [1000], troops)).battles[0].foes[0].taken
    // Trois fois plus de guerriers que n'en tient le pan : pas un coup de plus.
    expect(dealt({ warrior: 3 * WIDTH }) / dealt({ warrior: WIDTH })).toBeCloseTo(1, 5)
    // Les archers tirent par-dessus : tous frappent.
    expect(dealt({ archer: 3 * WIDTH }) / dealt({ archer: WIDTH })).toBeCloseTo(3, 5)
    // Les monstres aussi : une bande bien plus nombreuse que le pan ne frappe pas plus fort.
    const taken = (goblins: number) => firstRound(surrounded([WEST], [goblins])).taken
    expect(taken(4 * WIDTH) / taken(WIDTH)).toBeCloseTo(1, 5)
    expect(taken(WIDTH / 2) / taken(WIDTH)).toBeCloseTo(1 / 2, 5)
  })

  it('le premier rang s’élargit quand la cité grandit, comme le nombre des monstres', () => {
    expect(frontRank(richGame({ castle: 1 }))).toBe(Math.round(FRONT_RANK * monsterGrowth(1)))
    expect(frontRank(richGame({ castle: 6 }))).toBe(Math.round(FRONT_RANK * monsterGrowth(6)))
    expect(frontRank(richGame({ castle: 6 }))).toBeGreaterThan(frontRank(richGame({ castle: 1 })))
  })

  it('quand sa cible tombe, l’armée se tourne vers une bande qui la frappe', () => {
    const start = surrounded([WEST, EAST], [1000, 1000])
    const ids = start.bands.map((band) => band.id)
    const fighting = runUntil(start, (s) => s.battles[0]?.foes.length === 2)
    expect(allyIn(fighting)?.target).toBe(`band:${ids[0]}`)
    // Sa cible n'a plus qu'un souffle de vie : elle tombe à la manche suivante.
    const [battle] = fighting.battles
    const foes = battle.foes.map((foe) => (foe.ref === `band:${ids[0]}` ? { ...foe, health: { goblin: 1e-6 } } : foe))
    const turned = runUntil({ ...fighting, battles: [{ ...battle, foes }] }, (s) => s.bands.length === 1 && s.battles.length > 0)
    expect(allyIn(turned)?.target).toBe(`band:${ids[1]}`)
    // Elles se font face, maintenant.
    expect(foeIn(turned)?.target).toBe(allyIn(turned)?.ref)
    expect(allyIn(turned)?.slot).toBe(((foeIn(turned)?.slot ?? 0) + 4) % 8)
  })

  it('une armée peut se tourner vers un autre adversaire de sa mêlée, sans battre en retraite', () => {
    const start = surrounded([WEST, EAST], [1000, 1000])
    const ids = start.bands.map((band) => band.id)
    const fighting = runUntil(start, (s) => s.battles[0]?.foes.length === 2)
    const armyId = fighting.armies[0].id
    expect(checkOrder(fighting, armyId, toBand(ids[0]))).toEqual({ ok: false, reason: 'Ton armée combat déjà cette cible' })
    const turned = orderArmy(fighting, armyId, toBand(ids[1]), fighting.updatedAt)
    expect(allyIn(turned)?.target).toBe(`band:${ids[1]}`)
    expect(turned.reports).toEqual([])
    expect(turned.armies[0].status).toBe('fighting')
  })

  it('en retraite, l’armée quitte la mêlée, et toutes les bandes la poursuivent', () => {
    const fighting = runUntil(surrounded([WEST, EAST], [1000, 1000]), (s) => s.battles[0]?.foes.length === 2)
    const fled = orderArmy(fighting, fighting.armies[0].id, CITY_TARGET, fighting.updatedAt)
    expect(fled.battles).toEqual([])
    expect(fled.reports[0]).toMatchObject({ outcome: 'retreat', foes: [{ kind: 'goblins' }, { kind: 'goblins' }] })
    expect(fled.bands.every((band) => band.chase?.army === fled.armies[0].id)).toBe(true)
  })

  it('plusieurs armées attaquent la même bande, et se partagent son butin selon leurs coups', () => {
    const { game, id } = withBand(withTechs(richGame({}, { warrior: 400 }), { command: 2 }), nearCity(350), { goblin: 60 }, 2, 'goblins')
    let start = startMarch(game, toBand(id), armyOf({ warrior: 300 }), T0)
    start = startMarch(start, toBand(id), armyOf({ warrior: 20 }), T0)
    const together = runUntil(start, (s) => s.battles[0]?.allies.length === 2)
    expect(together.battles[0].foes).toHaveLength(1)
    const done = runUntil(together, (s) => s.reports.length === 2)
    expect(done.reports.map((report) => report.outcome)).toEqual(['victory', 'victory'])
    const loot = bandLoot('goblins', 2)
    for (const resource of RESOURCE_IDS) {
      expect(done.reports.reduce((sum, report) => sum + (report.loot[resource] ?? 0), 0)).toBe(loot[resource] ?? 0)
    }
    // La plus petite ne remplit pas son premier rang : la plus grosse a frappé plus fort, elle emporte la plus grosse part.
    const share = (troops: number) => loadSize(done.reports.find((r) => r.sent.warrior === troops)!.loot)
    expect(share(300)).toBeGreaterThan(share(20))
    expect(done.stats).toMatchObject({ victories: 1, bandsDefeated: 1 })
  })

  it('une armée rejoint la mêlée où se bat la bande qu’elle vise', () => {
    // Des trolls : peu nombreux, ils frappent peu mais tiennent longtemps. La première armée tient jusqu'à l'arrivée de la seconde.
    const { game, id } = withBand(withTechs(richGame({}, { warrior: 400 }), { command: 1 }), nearCity(350), { troll: 30 }, 2, 'trolls')
    const first = startMarch(game, toBand(id), armyOf({ warrior: 200 }), T0)
    const fighting = runUntil(first, (s) => s.battles.length > 0)
    const second = startMarch(fighting, toBand(id), armyOf({ warrior: 200 }), fighting.updatedAt)
    const joined = runUntil(second, (s) => s.battles[0]?.allies.length === 2)
    expect(joined.battles).toHaveLength(1)
    expect(joined.battles[0].allies.every((ally) => ally.target === `band:${id}`)).toBe(true)
  })

  it('attaque et contre-attaque : l’armée riposte contre chaque bande qui la frappe', () => {
    // Assez de guerriers pour remplir le premier rang de deux pans.
    const played = nextRound(surrounded([WEST, EAST], [1000, 1000], 3 * WIDTH))
    const [battle] = played.battles
    const ally = battle.allies[0]
    const [west, east] = battle.foes
    // Elle frappe sa cible, la bande de l'ouest ; celle de l'est la frappe dans le dos, et prend aussi des coups.
    expect(ally.target).toBe(west.ref)
    expect(east.target).toBe(ally.ref)
    expect(ally.rounds[0]).toMatchObject({ attackers: 2, riposte: 1 })
    expect(east.taken).toBeGreaterThan(0)
    // Ce qu'elle lui inflige compte pour sa part du butin.
    expect(east.damageBy[ally.ref]).toBeCloseTo(east.taken, 5)
    // Chaque pan au contact a son premier rang : deux fois plus de guerriers se battent que face à une seule bande.
    expect(east.taken / west.taken).toBeCloseTo(1, 5)
    const alone = nextRound(surrounded([WEST], [1000], 3 * WIDTH)).battles[0].foes[0]
    expect((west.taken + east.taken) / alone.taken).toBeCloseTo(2, 5)
  })

  it('chaque pan frappe l’ennemi qui lui fait face ; les flèches se partagent selon le nombre', () => {
    // Au corps à corps, autant de coups pour la petite bande que pour la grande : chacune fait face à un pan.
    const melee = nextRound(surrounded([WEST, EAST], [1000, 3000], 3 * WIDTH)).battles[0].foes
    expect(melee[1].taken / melee[0].taken).toBeCloseTo(1, 5)
    // Les archers tirent sur tous, selon leur nombre.
    const shots = nextRound(surrounded([WEST, EAST], [1000, 3000], { archer: WIDTH })).battles[0].foes
    expect(shots[1].taken / shots[0].taken).toBeCloseTo(3, 5)
  })

  it('une riposte frappe de face : seule sa cible compte la place de l’armée', () => {
    const start = runUntil(surrounded([WEST, EAST], [1000, 1000]), (s) => s.battles[0]?.foes.length === 2)
    const [battle] = start.battles
    expect(battle.round).toBe(0)
    // Placée dans le dos de sa cible, l'armée la frappe de dos ; elle riposte de face contre l'autre bande.
    const allies = [{ ...battle.allies[0], slot: battle.foes[0].slot }]
    const played = nextRound({ ...start, battles: [{ ...battle, allies }] })
    const [west, east] = played.battles[0].foes
    expect(allyIn(played)!.rounds[0].flank).toBe('rear')
    expect(west.taken / east.taken).toBeCloseTo(1 + REAR_ATTACK_BONUS, 5)
  })

  it('les monstres ripostent aussi : une bande frappée par deux armées les frappe toutes les deux', () => {
    const { game, id } = withBand(withTechs(richGame({}, { warrior: 400 }), { command: 2 }), nearCity(350), { troll: 30 }, 2, 'trolls')
    let start = startMarch(game, toBand(id), armyOf({ warrior: 200 }), T0)
    start = startMarch(start, toBand(id), armyOf({ warrior: 200 }), T0)
    const together = runUntil(start, (s) => s.battles[0]?.allies.length === 2)
    const round = together.battles[0].round
    const [battle] = runUntil(together, (s) => (s.battles[0]?.round ?? 0) > round).battles
    // La bande ne vise qu'une des deux armées, mais l'autre, qui la frappe, prend aussi des coups.
    expect(battle.allies.map((ally) => ally.ref)).toContain(battle.foes[0].target)
    for (const ally of battle.allies) expect(ally.rounds[ally.rounds.length - 1].taken).toBeGreaterThan(0)
  })

  it('pendant un siège, la cité riposte contre chaque raid qui l’assiège', () => {
    let game = richGame({}, { warrior: 300 })
    game = withRaid(game, { goblin: 200 }, 10, 1, 'goblins').game
    game = withRaid(game, { goblin: 200 }, 10, 1, 'goblins').game
    const siege = siegeOf(runUntil(game, (s) => (siegeOf(s)?.round ?? 0) > 0))!
    expect(siege.foes).toHaveLength(2)
    expect(siege.foes.every((raid) => raid.target === 'city' && raid.taken > 0)).toBe(true)
    expect(siege.allies[0].rounds[0].riposte).toBe(1)
  })

  it('un mage ne paie son sort qu’une fois par manche, même s’il frappe plusieurs bandes', () => {
    const ally = firstRound(surrounded([WEST, EAST], [1000, 1000], { warrior: 300, mage: 40 }))
    expect(ally.rounds[0]).toMatchObject({ riposte: 1, spells: ['mage'] })
    expect(ally.mana.mage).toBe(Math.min(MANA_MAX, MANA_MAX - getUnit('mage').spellCost! + MANA_PER_ROUND))
  })

  it('donne le même résultat d’un coup ou seconde par seconde, en pleine mêlée', () => {
    const start = surrounded([WEST, EAST, NORTH], [40, 60, 80], 200)
    const end = T0 + 3 * 60_000
    let stepped = start
    for (let t = T0 + 1000; t <= end; t += 1000) stepped = advance(stepped, t)
    const jumped = advance(start, end)
    expectSameGame(jumped, stepped)
    expect(jumped.reports.length).toBeGreaterThan(0)
  })
})

describe('le relief', () => {
  const cirque = CROCS.center

  it('une armée contourne les montagnes : elle entre dans le grand campement par son col', () => {
    // Elle part d'à côté du cirque, derrière son mur : elle en fait le tour jusqu'à l'entrée.
    const side = fromCrocs(60, 650)
    expect(insideAny(side, MOUNTAINS)).toBe(false)
    const game = emptied({ ...richGame({}, { warrior: 10 }), city: side })
    const start = quiet(startMarch(game, toPoint(cirque), armyOf({ warrior: 10 }), T0))
    const straight = Math.round((distance(side, cirque) / marchSpeed(start)) * 1000)
    expect(marchDuration(start, side, cirque)).toBeGreaterThan(straight)
    const positions: Point[] = []
    const arrived = runUntil(
      start,
      (s) => {
        positions.push(s.armies[0].position)
        return s.armies[0].status === 'idle'
      },
      2 * HOUR,
    )
    expect(distance(arrived.armies[0].position, cirque)).toBeLessThan(1)
    // Elle n'a jamais mis le pied dans une montagne.
    expect(positions.some((p) => insideAny(p, MOUNTAINS))).toBe(false)
  })

  it('refuse d’envoyer une armée dans les montagnes, ou au-delà de la porte fermée', () => {
    const game = atCrocs(richGame({}, { warrior: 10 }))
    // Dans le mur du cirque.
    const peak = fromCrocs(90, CROCS.radius + CIRQUE_WALL / 2)
    expect(insideAny(peak, MOUNTAINS)).toBe(true)
    expect(checkMarch(game, toPoint(peak), armyOf({ warrior: 10 }))).toEqual({
      ok: false,
      reason: 'Aucune armée ne peut franchir ces montagnes',
    })
    expect(insideAny(BEYOND, MOUNTAINS)).toBe(false)
    expect(checkMarch(game, toPoint(BEYOND), armyOf({ warrior: 10 }))).toEqual({
      ok: false,
      reason: 'Aucun chemin n’y mène : la porte d’un grand campement est fermée',
    })
  })

  it('une armée qui se trouve au-delà de la porte peut toujours rentrer', () => {
    const start = quiet(startMarch(emptied(atCrocs(richGame({}, { warrior: 10 }))), toPoint(AWAY), armyOf({ warrior: 10 }), T0))
    const away = placeArmy(start, BEYOND)
    expect(checkOrder(away, away.armies[0].id, CITY_TARGET)).toEqual({ ok: true })
    const home = runUntil(orderArmy(away, away.armies[0].id, CITY_TARGET, T0), (s) => s.armies.length === 0, 3 * HOUR)
    expect(home.troops.warrior).toBe(10)
  })

  it('une porte fermée empêche une bande d’attaquer l’armée qui se tient derrière', () => {
    // Une bande dans le cirque, devant la porte ; une armée de chaque côté de la porte, à la même distance.
    const home = toward(CROCS.gateFront, GATE, -70)
    const behind = toward(CROCS.gateFront, GATE, distance(CROCS.gateFront, GATE) + 40)
    const facing = toward(home, CROCS.center, distance(home, behind))
    const { game } = withBand(emptied(atCrocs(richGame({}, { warrior: 20 }))), home, { goblin: 5 }, 5, 'goblins')
    const start = quiet(startMarch(game, toPoint(AWAY), armyOf({ warrior: 10 }), T0))
    expect(patrolDistance(home, behind)).toBeLessThan(aggroRadius(5))
    // Le temps d'une ronde entière : la bande ne voit jamais l'armée cachée…
    const hidden = advance(placeArmy(start, behind), T0 + 100_000)
    expect(hidden.battles).toEqual([])
    expect(hidden.reports).toEqual([])
    // … mais attaque l'autre.
    const seen = runUntil(placeArmy(start, facing), (s) => s.battles.length > 0, 100_000)
    expect(foeIn(seen)).toMatchObject({ target: `army:${start.armies[0].id}` })
  })
})

describe('le grand campement', () => {
  /** La même partie, avec le grand campement peuplé. */
  function withEncampment(game: GameState): GameState {
    const at = game.updatedAt + 1000
    return advance({ ...game, encampments: { [CROCS.id]: { resetAt: at, gateOpen: false, sprung: [] } } }, at)
  }

  const keeperOf = (game: GameState) => game.bands.find((band) => band.kind === 'keeper')

  it('se peuple quand la cité ou une armée en approche ; ses bandes ne comptent pas parmi celles de la carte, et ses chefs ne bougent pas', () => {
    // Loin de la cité, il dort.
    expect(advance({ ...richGame(), nextBandAt: T0 + 1000 }, T0 + 1000).encampments).toEqual({})
    // Une cité à sa porte le peuple.
    const game = advance({ ...atCrocs(richGame()), nextBandAt: T0 + 1000 }, T0 + 1000)
    const encampment = game.bands.filter((band) => band.encampment === CROCS.id)
    expect(encampment).toHaveLength(CROCS.bands.length)
    expect(patrols(game)).toHaveLength(1)
    const chiefs = encampment.filter((band) => band.still).map((band) => band.kind)
    expect(chiefs.sort()).toEqual(['eliteGuard', 'eliteGuard', 'keeper', 'warlord', 'watchtower'])
    expect(game.encampments).toEqual({ [CROCS.id]: { resetAt: T0 + 1000 + CAMP_RESPAWN_SECONDS * 1000, gateOpen: false, sprung: [] } })
    const warlord = encampment.find((band) => band.kind === 'warlord')!
    expect(bandPosition(warlord, T0 + HOUR)).toEqual(warlord.home)
    // Une armée qui arrive à son entrée aussi, même loin de la cité.
    const out = placeArmy(startMarch(richGame({}, { warrior: 10 }), toPoint(nearCity(100)), armyOf({ warrior: 10 }), T0), CROCS_ENTRANCE)
    expect(advance(out, out.nextBandAt!).encampments[CROCS.id]).toBeDefined()
  })

  it('l’armée qui bat le gardien emporte la clef, et ouvre la porte en arrivant à son seuil', () => {
    const troops = { warrior: 2000, archer: 2000 }
    const game = withEncampment({ ...atCrocs(richGame({}, troops)), trial: true })
    const keeper = keeperOf(game)!
    // L'armée est posée près du gardien, dans le cirque, pour ne pas avoir à traverser tout le campement.
    const start = startMarch(game, toPoint(AWAY), armyOf(troops), game.updatedAt)
    const placed: GameState = {
      ...start,
      armies: [{ ...start.armies[0], position: { x: keeper.home.x + 20, y: keeper.home.y }, order: null, status: 'idle' }],
    }
    const id = placed.armies[0].id
    const won = runUntil(orderArmy(placed, id, toBand(keeper.id), placed.updatedAt), (s) => !keeperOf(s) && s.battles.length === 0)
    expect(won.armies[0].keys).toEqual([CROCS.id])
    expect(routeBetween(won, OUTSIDE, BEYOND)).toBeNull()
    const opened = runUntil(orderArmy(won, id, toPoint(CROCS.gateFront), won.updatedAt), (s) => gateOpen(s, CROCS.id), 2 * HOUR)
    expect(opened.armies[0].keys).toEqual([])
    expect(routeBetween(opened, OUTSIDE, BEYOND)).not.toBeNull()
  })

  it('la clef perdue retourne à son gardien', () => {
    const game = withEncampment(atCrocs(richGame({}, { warrior: 10 })))
    const withoutKeeper = { ...game, bands: game.bands.filter((band) => band.kind !== 'keeper') }
    const start = startMarch(withoutKeeper, toPoint(AWAY), armyOf({ warrior: 10 }), game.updatedAt)
    const carrying: GameState = { ...start, armies: [{ ...start.armies[0], keys: [CROCS.id] }] }
    const home = runUntil(orderArmy(carrying, carrying.armies[0].id, CITY_TARGET, carrying.updatedAt), (s) => s.armies.length === 0)
    expect(keeperOf(home)).toBeDefined()
  })

  it('tant que la tour de guet tient, les patrouilles du campement accourent vers les armées qu’elle voit', () => {
    const game = withEncampment(atCrocs(richGame({}, { warrior: 10 })))
    const [tower] = watchtowers(game)
    // Une armée dans le cirque, près de l'entrée, que la tour voit ; et la patrouille qui en est la plus loin, hors de sa vue.
    const spot = toward(tower.home, CROCS_ENTRANCE, WATCH_RADIUS - 60)
    expect(insideAny(spot, MOUNTAINS)).toBe(false)
    const far = game.bands
      .filter((band) => band.encampment === CROCS.id && canChase(band))
      .sort((a, b) => distance(b.home, spot) - distance(a.home, spot))[0]
    expect(patrolDistance(far.home, spot)).toBeGreaterThan(sightRadius(far.level))
    const placed = placeArmy(startMarch({ ...game, bands: [far, tower] }, toPoint(AWAY), armyOf({ warrior: 10 }), game.updatedAt), spot)
    const alerted = advance(placed, placed.updatedAt + 2000)
    expect(alerted.bands.find((band) => band.id === far.id)?.chase?.army).toBe(placed.armies[0].id)
    // La tour abattue, plus d'alerte : la patrouille garde sa ronde.
    const unwatched = advance({ ...placed, bands: [far] }, placed.updatedAt + 60_000)
    expect(unwatched.bands[0].chase).toBeNull()
  })

  it('ses pièges sont sur des passages où les armées peuvent aller', () => {
    const game = withEncampment(atCrocs(richGame()))
    for (const trap of CROCS.traps) {
      expect(insideAny(trap, MOUNTAINS)).toBe(false)
      expect(routeBetween(game, OUTSIDE, trap)).not.toBeNull()
    }
  })

  it('un piège caché blesse la première armée qui passe dessus, puis reste désarmé jusqu’au repeuplement', () => {
    const game = { ...withEncampment(atCrocs(richGame({}, { warrior: 300 }))), bands: [] }
    // Le piège de la sortie du col : l'armée le franchit en entrant dans le cirque.
    const trap = CROCS.traps[0]
    const before = { x: trap.x - 40, y: trap.y + 30 }
    const after = { x: trap.x + 40, y: trap.y - 30 }
    expect(insideAny(before, MOUNTAINS) || insideAny(after, MOUNTAINS)).toBe(false)
    const placed = placeArmy(startMarch(game, toPoint(AWAY), armyOf({ warrior: 300 }), game.updatedAt), before)
    const id = placed.armies[0].id
    const crossed = runUntil(orderArmy(placed, id, toPoint(after), placed.updatedAt), (s) => s.armies[0].status === 'idle')
    const lost = Math.floor(TRAP_DAMAGE / getUnit('warrior').health)
    expect(crossed.reports).toHaveLength(1)
    expect(crossed.reports[0]).toMatchObject({
      foe: { type: 'trap' },
      army: id,
      sent: armyOf({ warrior: 300 }),
      lost: armyOf({ warrior: lost }),
    })
    expect(crossed.armies[0].troops.warrior).toBe(300 - lost)
    expect(crossed.encampments[CROCS.id]?.sprung).toEqual([0])
    // Désarmé : l'armée repasse sans encombre.
    const again = runUntil(orderArmy(crossed, id, toPoint(before), crossed.updatedAt), (s) => s.armies[0].status === 'idle')
    expect(again.reports).toHaveLength(1)
    // Au repeuplement, il est tendu à nouveau.
    expect(advance(again, again.encampments[CROCS.id]!.resetAt).encampments[CROCS.id]?.sprung).toEqual([])
  })

  it('une armée anéantie par un piège disparaît, et la clef qu’elle portait retourne à son gardien', () => {
    const game = { ...withEncampment(atCrocs(richGame({}, { warrior: 5 }))), bands: [] }
    const trap = CROCS.traps[0]
    const start = startMarch(game, toPoint(AWAY), armyOf({ warrior: 5 }), game.updatedAt)
    const placed = placeArmy({ ...start, armies: [{ ...start.armies[0], keys: [CROCS.id] }] }, { x: trap.x - 40, y: trap.y + 30 })
    const id = placed.armies[0].id
    const wiped = runUntil(
      orderArmy(placed, id, toPoint({ x: trap.x + 40, y: trap.y - 30 }), placed.updatedAt),
      (s) => s.armies.length === 0,
    )
    expect(wiped.reports[0]).toMatchObject({ foe: { type: 'trap' }, lost: armyOf({ warrior: 5 }) })
    expect(wiped.bands.some((band) => band.kind === 'keeper')).toBe(true)
  })

  it('donne le même résultat d’un coup ou seconde par seconde, alertes, poursuites et pièges compris', () => {
    const game = withEncampment({ ...atCrocs(richGame({}, { warrior: 3000 })), trial: true })
    const sent = startMarch(game, toPoint(CROCS.center), armyOf({ warrior: 3000 }), game.updatedAt)
    // Elle est déjà dans le col, juste avant son piège : les patrouilles ne l'arrêtent pas avant.
    const trap = CROCS.traps[0]
    const start = { ...sent, armies: [{ ...sent.armies[0], position: toward(trap, CROCS.center, -(TRAP_RADIUS + 5)) }] }
    const end = start.updatedAt + 30 * 60_000
    let stepped = start
    for (let t = start.updatedAt + 1000; t <= end; t += 1000) stepped = advance(stepped, t)
    const jumped = advance(start, end)
    expectSameGame(jumped, stepped)
    // Il s'est bien passé quelque chose : des batailles, et le piège du col.
    expect(jumped.reports.some((report) => report.foe.type === 'band')).toBe(true)
    expect(jumped.encampments[CROCS.id]?.sprung).toContain(0)
  })

  it('se repeuple toutes les deux heures : ses chefs reviennent, et sa porte se referme', () => {
    const game = withEncampment(richGame())
    const camp = game.encampments[CROCS.id]!
    const opened: GameState = {
      ...game,
      encampments: { [CROCS.id]: { ...camp, gateOpen: true } },
      bands: game.bands.filter((band) => band.kind !== 'warlord'),
    }
    const later = advance(opened, camp.resetAt)
    expect(later.encampments[CROCS.id]).toEqual({ resetAt: camp.resetAt + CAMP_RESPAWN_SECONDS * 1000, gateOpen: false, sprung: [] })
    expect(later.bands.filter((band) => band.kind === 'warlord')).toHaveLength(1)
    expect(later.bands.filter((band) => band.encampment === CROCS.id)).toHaveLength(CROCS.bands.length)
  })
})

describe('les événements', () => {
  /** Le début d'un défi de ce thème, hors fête, à partir de mars 2026. */
  function challengeStart(theme: ActivityId): number {
    for (let t = Date.UTC(2026, 2, 2); ; t += DAY) {
      const challenge = challengeAt(t)
      if (challenge.theme.id === theme && !festivalAt(challenge.startsAt) && !festivalAt(challenge.endsAt - 1)) {
        return challenge.startsAt
      }
    }
  }

  /** Une partie riche qui commence à cette heure, avec un chantier de la Ferme vers ce niveau. */
  function farmWorks(time: number, level = 11): { game: GameState; ends: number } {
    const game = startUpgrade(richGame({ castle: level + 1, farm: level - 1 }, {}, time), 'farm', time)
    return { game, ends: game.constructions[0].endsAt }
  }

  const tierRewards = (game: GameState) => game.eventRewards.filter((reward) => reward.kind === 'tier')

  it('un défi compte les minutes de chantier ; chaque palier atteint donne aussitôt des heures de production', () => {
    const start = challengeStart('build')
    const { game, ends } = farmWorks(start)
    const done = advance(game, ends)
    const minutes = (getBuilding('farm').baseDurationSeconds * levelDuration(11)) / 60
    const challenge = challengeAt(start)
    const progress = challengeProgress(done, challenge)
    expect(progress.points).toBeCloseTo(minutes)
    const tiers = CHALLENGE_THEMES.find((theme) => theme.id === 'build')!.tiers
    expect(progress.tiers).toBe(tiers.filter((points) => minutes >= points).length)
    expect(progress.tiers).toBeGreaterThan(0)
    // La récompense du premier palier : des heures de la production de la cité, versées dans les réserves.
    const first = tierRewards(done).find((reward) => reward.kind === 'tier' && reward.tier === 1)!
    expect(first).toMatchObject({ at: ends, challenge: challenge.id })
    expect(first.resources.food).toBe(Math.round(productionPerHour(done).food * TIER_REWARD_HOURS[0]))
    // Ce qui ne compte pas pour ce défi (une recherche, par exemple) n'y ajoute rien.
    expect(done.challenges.filter((c) => c.id === challenge.id)).toHaveLength(1)
  })

  it('le dernier palier d’un défi donne aussi une pierre de passage', () => {
    const start = challengeStart('build')
    const challenge = challengeAt(start)
    const tiers = CHALLENGE_THEMES.find((theme) => theme.id === 'build')!.tiers
    // Un chantier de la Ferme assez long pour passer tous les paliers.
    const minutes = (level: number) => (getBuilding('farm').baseDurationSeconds * levelDuration(level)) / 60
    const level = Array.from({ length: MAX_LEVEL - 2 }, (_, i) => i + 2).find((l) => minutes(l) >= tiers[tiers.length - 1])!
    const { game, ends } = farmWorks(start, level)
    expect(ends).toBeLessThan(challenge.endsAt)
    const done = advance(game, ends)
    expect(challengeProgress(done, challenge).tiers).toBe(tiers.length)
    // Chaque palier dit ses pierres ; la cité les a reçues.
    const rewards = tierRewards(done).filter((reward) => reward.kind === 'tier' && reward.challenge === challenge.id)
    tiers.forEach((_, i) => {
      const reward = rewards.find((r) => r.kind === 'tier' && r.tier === i + 1)!
      expect(reward.stones ?? 0).toBe(TIER_STONES[i])
    })
    expect(done.travelStones).toBe(TIER_STONES.reduce((sum, stones) => sum + stones, 0))
    expect(done.travelStones).toBeGreaterThan(0)
  })

  it('une fête a son propre défi, en plus de celui de la période, avec de plus belles récompenses', () => {
    // La Fête des Lanternes (Nouvel An chinois) récompense les chantiers.
    const lanterns = Date.UTC(2026, 1, 17)
    const festival = festivalChallengeAt(lanterns)!
    expect(festival.festival?.id).toBe('lanterns')
    const { game, ends } = farmWorks(lanterns)
    const done = advance(game, ends)
    expect(challengeProgress(done, festival).points).toBeGreaterThan(0)
    const reward = tierRewards(done).find((r) => r.kind === 'tier' && r.challenge === festival.id && r.tier === 1)!
    expect(reward.resources.food).toBe(Math.round(productionPerHour(done).food * TIER_REWARD_HOURS[0] * FESTIVAL_REWARD_BOOST))
  })

  it('les points d’un défi fini ne comptent plus : le suivant repart de zéro', () => {
    const start = challengeStart('build')
    const challenge = challengeAt(start)
    const { game, ends } = farmWorks(challenge.endsAt - 1000)
    const done = advance(game, ends)
    expect(challengeProgress(done, challenge).points).toBe(0)
    expect(done.challenges.every((c) => c.id !== challenge.id)).toBe(true)
  })

  it('les contrats du jour : ce qu’on fait remplit les contrats ouverts de sa sorte un à un, le plus ancien d’abord', () => {
    // Un jour dont les contrats demandent des chantiers.
    let day = dayOf(Date.UTC(2026, 2, 2))
    while (!contractsOf(day).includes('build')) day++
    const time = day * DAY + 1000
    const open = openContractDays(time).filter((d) => contractsOf(d).includes('build'))
    // Deux chantiers : la Ferme vers le niveau 6, puis vers le niveau 7.
    const first = farmWorks(time, 6)
    const one = advance(first.game, first.ends)
    const again = startUpgrade(one, 'farm', one.updatedAt)
    const two = advance(again, again.constructions[0].endsAt)
    const minutes = (level: number) => (getBuilding('farm').baseDurationSeconds * levelDuration(level)) / 60
    const total = minutes(6) + minutes(7)
    // Ce qui est fait se répartit sur les contrats, sans dépasser ce que chacun demande.
    const build = two.contracts.filter((c) => c.kind === 'build').sort((a, b) => a.day - b.day)
    expect(build.every((c) => c.progress <= CONTRACT_GOALS.build + 1e-9)).toBe(true)
    expect(build.reduce((sum, c) => sum + c.progress, 0)).toBeCloseTo(Math.min(total, CONTRACT_GOALS.build * open.length))
    expect(build[0].day).toBe(open[0])
    // Chaque contrat rempli donne une heure de production, une seule fois.
    const rewards = two.eventRewards.filter((reward) => reward.kind === 'contract')
    expect(rewards).toHaveLength(Math.min(open.length, Math.floor(total / CONTRACT_GOALS.build)))
    expect(rewards).toHaveLength(build.filter((c) => c.done).length)
    // Ils comptent pour l'objectif des contrats.
    expect(two.stats.contractsFilled).toBe(rewards.length)
    if (rewards.length > 0) {
      const at = rewards[0].at
      const production = productionPerHour(at === first.ends ? one : two)
      expect(rewards[0].resources.food).toBe(Math.round(production.food * CONTRACT_REWARD_HOURS))
    }
  })

  it('pendant une invasion, des envahisseurs apparaissent, au butin doublé ; ils s’en vont quand elle finit', () => {
    let saturday = Date.UTC(2026, 2, 2)
    while (!invasionAt(saturday) || festivalAt(saturday)) saturday += DAY
    const invasion = invasionAt(saturday)!
    const game: GameState = { ...richGame({}, {}, saturday), nextBandAt: saturday + 1000 }
    const filled = advance(game, saturday + 1000 + 2 * MAX_BANDS * BAND_SPAWN_SECONDS * 1000)
    const invaders = filled.bands.filter((band) => band.invasion)
    expect(invaders.length).toBeGreaterThan(0)
    expect(filled.bands.length).toBeGreaterThan(invaders.length)
    for (const band of invaders) expect(band.invasion).toEqual({ id: invasion.id, theme: invasion.theme.id, endsAt: invasion.endsAt })
    // Leur butin est doublé.
    const invader = invaders[0]
    const loot = foeLoot({ type: 'band', kind: invader.kind, level: invader.level, invasion: invader.invasion!.theme })
    const plain = bandLoot(invader.kind, invader.level)
    for (const id of RESOURCE_IDS) expect(loot[id] ?? 0).toBe(Math.max(plain[id] ? 1 : 0, Math.round((plain[id] ?? 0) * INVASION_LOOT)))
    // À la fin de l'invasion, les envahisseurs s'en vont ; les autres bandes restent.
    const after = advance(filled, invasion.endsAt)
    expect(after.bands.filter((band) => band.invasion?.id === invasion.id)).toEqual([])
    const others = filled.bands.filter((band) => !band.invasion).map((band) => band.id)
    expect(after.bands.map((band) => band.id)).toEqual(expect.arrayContaining(others))
  })

  it('le grand assaut : trois raids d’un niveau de plus arrivent ensemble à l’heure annoncée, même sous la Brume', () => {
    const monday = Date.UTC(2026, 2, 2)
    const castle = RAID_CASTLE_LEVEL + 2
    // La Brume d'oubli cache la cité tout le samedi : elle ne retient pas le grand assaut.
    const game: GameState = {
      ...richGame({ castle }, { warrior: 5000 }, monday),
      spells: [{ spell: 'mist', endsAt: monday + 7 * DAY }],
    }
    const arrival = game.assaultAt
    expect(arrival).toBe(assaultAfter(monday))
    const marching = advance(game, arrival - 1000)
    const raids = marching.bands.filter((band) => band.assault)
    expect(raids).toHaveLength(ASSAULT_RAIDS)
    for (const raid of raids) {
      expect(raid).toMatchObject({ raid: true, level: raidLevel(game) + ASSAULT_LEVEL_BONUS })
      expect(raidArrival(raid)).toBe(arrival)
    }
    // Le suivant est prévu la semaine d'après.
    expect(marching.assaultAt).toBe(arrival + 7 * DAY)
    // La garnison les repousse : chaque raid de l'assaut rapporte des heures de production.
    const won = runUntil(marching, (s) => !s.bands.some((band) => band.assault) && s.battles.length === 0, 2 * HOUR)
    const rewards = won.eventRewards.filter((reward) => reward.kind === 'assault')
    expect(rewards).toHaveLength(ASSAULT_RAIDS)
    expect(rewards[0].resources.food).toBe(Math.round(productionPerHour(won).food * ASSAULT_REWARD_HOURS))
  })

  it('une cité trop petite pour les raids n’a pas de grand assaut', () => {
    const monday = Date.UTC(2026, 2, 2)
    const game = richGame({ castle: RAID_CASTLE_LEVEL - 1 }, {}, monday)
    const after = advance(game, game.assaultAt + 1000)
    expect(after.bands.filter((band) => band.assault)).toEqual([])
    expect(after.assaultAt).toBe(game.assaultAt + 7 * DAY)
  })

  it('donnent le même résultat d’un coup ou seconde par seconde : un grand assaut, une invasion qui finit', () => {
    const monday = Date.UTC(2026, 2, 2)
    const game: GameState = { ...richGame({ castle: RAID_CASTLE_LEVEL + 2 }, { warrior: 3000 }, monday) }
    const start = advance(game, game.assaultAt - 300_000)
    const filled: GameState = { ...start, nextBandAt: start.updatedAt + 1000 }
    const end = filled.updatedAt + 20 * 60_000
    let step: GameState = filled
    for (let t = filled.updatedAt + 1000; t <= end; t += 1000) step = advance(step, t)
    expectSameGame(advance(filled, end), step)
    expect(step.eventRewards.some((reward) => reward.kind === 'assault')).toBe(true)
  })
})

describe('la guilde', () => {
  const granaries = GUILD_TECHS.find((tech) => tech.id === 'granaries')!
  const perLevel = granaries.effect.kind === 'production' ? granaries.effect.perLevel : 0

  it('la Maison de la guilde renforce les recherches de la guilde, seulement pour un membre', () => {
    const game = richGame({ guildHall: 4 })
    expect(guildHallBoost(game)).toBe(1)
    expect(techBonus(game, 'production', 'food')).toBe(0)
    const member = { ...game, guild: { techs: { granaries: 2 } } }
    expect(guildHallBoost(member)).toBeCloseTo(1 + 4 * GUILD_HALL_BOOST)
    expect(techBonus(member, 'production', 'food')).toBeCloseTo(2 * perLevel * (1 + 4 * GUILD_HALL_BOOST))
    // Sans Maison, les recherches de la guilde comptent telles quelles.
    const without = { ...member, levels: { ...member.levels, guildHall: 0 } }
    expect(techBonus(without, 'production', 'food')).toBeCloseTo(2 * perLevel)
  })

  it('ses recherches comptent dans la cité à leur heure exacte, même pendant une absence', () => {
    const game = richGame({ farm: 5 })
    const joined = scheduleGuild(game, T0 + HOUR, { techs: {} })
    const planned = scheduleGuild(joined, T0 + 2 * HOUR, { techs: { granaries: 3 } })
    const farm = getBuilding('farm')
    const race = getRace('humans').productionBonus.food ?? 0

    const before = advance(planned, T0 + 2 * HOUR - 1)
    expect(before.guild).toEqual({ techs: {} })
    expect(buildingOutput(before, farm, 5)).toBeCloseTo(buildingOutput(game, farm, 5), 9)
    const after = advance(planned, T0 + 3 * HOUR)
    expect(after.guild).toEqual({ techs: { granaries: 3 } })
    expect(after.guildChanges).toEqual([])
    expect(buildingOutput(after, farm, 5) / buildingOutput(game, farm, 5)).toBeCloseTo((1 + race + 3 * perLevel) / (1 + race), 9)

    // La production change à l'heure exacte : d'un bond ou pas à pas, la même partie.
    let step = planned
    for (let t = T0 + 7000; t <= T0 + 3 * HOUR; t += 60_000) step = advance(step, t)
    step = advance(step, T0 + 3 * HOUR)
    expectSameGame(advance(planned, T0 + 3 * HOUR), step)
  })

  it('un départ efface les niveaux qui devaient venir après lui ; rien ne se prévoit dans le passé', () => {
    const game = scheduleGuild(scheduleGuild(richGame(), T0, { techs: { granaries: 1 } }), T0 + 2 * HOUR, { techs: { granaries: 2 } })
    const left = scheduleGuild(game, T0 + HOUR, null)
    expect(left.guildChanges.map((change) => change.at)).toEqual([T0, T0 + HOUR])
    expect(advance(left, T0 + 3 * HOUR).guild).toBeNull()

    const later = advance(richGame(), T0 + HOUR)
    expect(scheduleGuild(later, T0, { techs: {} }).guildChanges).toEqual([{ at: T0 + HOUR, guild: { techs: {} } }])
  })

  it('l’entraide raccourcit un travail, jamais avant l’heure de l’aide', () => {
    const game = startUpgrade(richGame({ castle: 10, farm: 9 }), 'farm', T0)
    const works = game.constructions[0]
    const work = { kind: 'construction', building: 'farm' } as const
    expect(works.endsAt - works.startedAt).toBeGreaterThan(10 * 60_000)
    expect(workInProgress(game, work, T0)).toEqual({ startedAt: works.startedAt, endsAt: works.endsAt })
    expect(workInProgress(game, work, T0, works.startedAt + 1)).toBeNull()

    expect(helpWork(game, work, T0 + 1000, 60_000).constructions[0].endsAt).toBe(works.endsAt - 60_000)
    // Une aide plus longue que ce qui reste : le travail finit à l'heure de l'aide.
    const rushed = helpWork(game, work, works.endsAt - 5000, HOUR)
    expect(rushed.constructions[0].endsAt).toBe(works.endsAt - 5000)
    expect(advance(rushed, works.endsAt - 5000).levels.farm).toBe(10)
    // Un travail déjà fini ne s'aide plus.
    expect(workInProgress(game, work, works.endsAt)).toBeNull()
    expect(helpWork(game, work, works.endsAt + 1, 60_000)).toBe(game)

    // Aider une partie restée à une heure plus ancienne (le joueur aidé est absent) revient au même.
    const at = T0 + 30_000
    expectSameGame(
      advance(helpWork(game, work, at, 60_000), works.endsAt + HOUR),
      advance(helpWork(advance(game, at), work, at, 60_000), works.endsAt + HOUR),
    )

    // La recherche aussi.
    const studying = startResearch(richGame({ academy: 5 }), 'agriculture', T0)
    const research = studying.research!
    expect(helpWork(studying, { kind: 'research' }, T0, 1000).research?.endsAt).toBe(research.endsAt - 1000)
  })

  it('se lit sans avancer la partie : le Château qui compte pour une attaque, et l’abri après un pillage', () => {
    const work = { building: 'castle' as const, targetLevel: WAR_CASTLE_LEVEL, startedAt: T0, endsAt: T0 + HOUR }
    const young = { ...richGame({ castle: WAR_CASTLE_LEVEL - 1 }), constructions: [work] }
    for (const at of [T0, T0 + HOUR - 1, T0 + HOUR, T0 + 2 * HOUR]) {
      expect(checkWarTarget(young, at)).toEqual(checkWarTarget(advance(young, at), at))
      expect(checkSpyTarget(young, at)).toEqual(checkSpyTarget(advance(young, at), at))
    }
    expect(checkWarTarget(young, T0 + HOUR).ok).toBe(true)
  })

  it('donner au trésor retire les ressources de la cité', () => {
    const game = richGame({ castle: GIFT_CASTLE_LEVEL })
    expect(checkGift(game, {})).toMatchObject({ ok: false })
    expect(checkGift(richGame({ castle: GIFT_CASTLE_LEVEL - 1 }), { gold: 20 })).toMatchObject({ ok: false })
    expect(checkGift({ ...game, resources: { ...game.resources, gold: 10 } }, { gold: 20 })).toEqual({
      ok: false,
      reason: 'Il manque 10 d’or',
    })
    const given = giveResources(game, { food: 1000 }, T0 + HOUR)
    expect(given.updatedAt).toBe(T0 + HOUR)
    expect(given.resources.food).toBeCloseTo(advance(game, T0 + HOUR).resources.food - 1000, 6)
  })
})

describe('les caractéristiques au combat', () => {
  /** Une armée qui part combattre une bande posée près de la cité ; la partie quand la bataille commence. */
  function battleWith(troops: Partial<Army>, monsters: Monsters, level = 1): GameState {
    const { game, id } = withBand(richGame({}, troops), nearCity(300), monsters, level, 'goblins')
    return runUntil(quiet(startMarch(game, toBand(id), armyOf(troops), T0)), (s) => s.battles.length > 0)
  }

  it('les plus rapides frappent les premiers : les archers abattent les gobelins avant leur riposte', () => {
    // Des gobelins à leur dernier souffle : qui frappe avant eux ne reçoit rien.
    const firstRound = (troops: Partial<Army>) =>
      withoutLuck(() => {
        const begin = battleWith(troops, { goblin: 30 })
        const [battle] = begin.battles
        const foes = battle.foes.map((foe) => ({ ...foe, health: { goblin: 1 } }))
        return runUntil({ ...begin, battles: [{ ...battle, foes }] }, (s) => s.reports.length > 0).reports[0].rounds[0]
      })
    expect(firstRound({ archer: 20 }).taken).toBe(0)
    // Les guerriers, aussi lents que les gobelins, frappent en même temps qu'eux : ils reçoivent leurs coups.
    expect(firstRound({ warrior: 20 }).taken).toBeGreaterThan(0)
  })

  it('à bout de moral, une bande s’enfuit avant d’être exterminée : c’est une victoire', () => {
    const end = runUntil(battleWith({ warrior: 300 }, { goblin: 60 }), (s) => s.reports.length > 0)
    const report = end.reports[0]
    expect(report.outcome).toBe('victory')
    expect(report.rounds.some((round) => round.fled === 1)).toBe(true)
    expect(report.enemyLost.goblin ?? 0).toBeLessThan(60)
    expect(end.bands).toEqual([])
    expect(end.stats.bandsDefeated).toBe(1)
  })

  it('les monstres sans peur se battent jusqu’au bout, et les camps défendent leur repaire', () => {
    const skeletons = battleWith({ warrior: 300 }, { skeleton: 60 })
    const midway = runUntil(skeletons, (s) => (allyIn(s)?.rounds.length ?? 0) >= 5)
    expect(foeIn(midway)!.morale).toBe(MORALE_MAX)
    const end = runUntil(skeletons, (s) => s.reports.length > 0)
    expect(end.reports[0]).toMatchObject({ outcome: 'victory', enemyLost: { skeleton: 60 } })
    // Un camp : ses défenseurs ne fuient pas, ils tombent tous (une armée renforcée par le mode essai en vient à bout).
    const troops = { warrior: 300, archer: 300 }
    const camp = startMarch({ ...richGame({}, troops), trial: true }, toCamp(campOf('goblinCamp')), armyOf(troops), T0)
    const fighting = runUntil(camp, (s) => (allyIn(s)?.rounds.length ?? 0) >= 3)
    expect(foeIn(fighting)!.morale).toBe(MORALE_MAX)
    const won = runUntil(camp, (s) => s.reports.length > 0)
    expect(won.reports[0].enemyLost).toEqual(campDefenders(testCamp(campOf('goblinCamp'))))
  })

  it('le moral baisse avec les pertes ; ébranlée, une armée frappe moins fort', () => {
    const start = battleWith({ warrior: 30 }, { troll: 40 }, 2)
    const rounds = runUntil(start, (s) => s.reports.length > 0).reports[0].rounds
    const morale = rounds.map((round) => round.morale!)
    expect(morale.every((value, i) => i === 0 || value <= morale[i - 1])).toBe(true)
    // Le même coup, avec un moral au plein puis ébranlé.
    const shaken = (morale: number) =>
      withoutLuck(() => {
        const [battle] = start.battles
        const ally = { ...battle.allies[0], morale }
        return allyIn(runUntil({ ...start, battles: [{ ...battle, allies: [ally] }] }, (s) => (allyIn(s)?.rounds.length ?? 0) > 0))!
          .rounds[0].dealt
      })
    expect(shaken(MORALE_SHAKEN - 1) / shaken(MORALE_MAX)).toBeCloseTo(1 - MORALE_SHAKEN_MALUS, 1)
  })

  it('le poison des araignées ronge l’armée pendant quelques manches', () => {
    const fighting = battleWith({ warrior: 200 }, { spider: 40 })
    const later = runUntil(fighting, (s) => (allyIn(s)?.rounds.length ?? 0) >= 3)
    const ally = allyIn(later)!
    expect(ally.poison).toMatchObject({ rounds: POISON_ROUNDS })
    expect(ally.poison!.damage).toBeGreaterThan(0)
    expect(ally.rounds.slice(1).some((round) => (round.poisoned ?? 0) > 0)).toBe(true)
  })

  it('les trolls se régénèrent tant qu’ils sont debout', () => {
    const fighting = battleWith({ warrior: 200 }, { troll: 20 }, 2)
    const later = runUntil(fighting, (s) => (allyIn(s)?.rounds.length ?? 0) >= 2)
    expect(foeIn(later)!.regen).toBeGreaterThan(0)
  })

  it('les coups critiques et les esquives se comptent à chaque manche', () => {
    const end = runUntil(battleWith({ warrior: 300, archer: 100 }, { goblin: 80, wolf: 40 }), (s) => s.reports.length > 0)
    const rounds = end.reports[0].rounds
    expect(rounds.some((round) => (round.crits ?? 0) > 0)).toBe(true)
    expect(rounds.some((round) => (round.evaded ?? 0) > 0)).toBe(true)
  })

  it('avec le hasard, le poison et le moral, la même bataille se rejoue à l’identique, d’un coup ou seconde par seconde', () => {
    const start = battleWith({ warrior: 200, archer: 60, priest: 10 }, { spider: 30, troll: 10, goblin: 40 }, 2)
    const end = start.updatedAt + 3 * 60_000
    let step = start
    for (let t = start.updatedAt + 1000; t <= end; t += 1000) step = advance(step, t)
    expectSameGame(advance(start, end), step)
  })
})

describe('les héros au combat', () => {
  /** Une armée menée par un héros (son niveau, ses attributs placés…), partie combattre une bande posée près de la cité. */
  function heroBattle(id: HeroId, troops: Partial<Army>, monsters: Monsters, level = 1, hero: Partial<Hero> = {}): GameState {
    const { game, id: band } = withBand(richGame({}, troops), nearCity(300), monsters, level, 'goblins')
    const led = { ...game, heroes: [{ ...newHero(id), ...hero }] }
    return runUntil(quiet(startMarch(led, toBand(band), armyOf(troops), T0, id)), (s) => s.battles.length > 0)
  }
  /** La partie quand l'armée a joué `count` manches. */
  const after = (game: GameState, count: number) => runUntil(game, (s) => (allyIn(s)?.rounds.length ?? 0) >= count)
  /** Les mêmes manches, le héros n'ayant pas encore lancé sa compétence : sa rage est mise à `rage`. */
  function withRage(game: GameState, rage: number): GameState {
    const [battle] = game.battles
    const [ally, ...others] = battle.allies
    return { ...game, battles: [{ ...battle, allies: [{ ...ally, hero: { ...ally.hero!, rage } }, ...others] }] }
  }

  it('chaque niveau donne trois points d’attributs ; chacun renforce le héros', () => {
    const game = { ...richGame(), heroes: [newHero('ysolde', 2)] }
    const hero = getHero(game, 'ysolde')!
    const born = getHeroDef('ysolde').attributes
    expect(attributePoints(hero)).toBe(2 * HERO_ATTRIBUTE_POINTS)
    expect(heroAttributes(hero)).toEqual(born)

    // La Force : son attaque.
    let raised = raiseAttribute(game, 'ysolde', 'strength', T0)
    expect(attributePoints(getHero(raised, 'ysolde')!)).toBe(2 * HERO_ATTRIBUTE_POINTS - 1)
    expect(heroFighting(getHero(raised, 'ysolde')!).attack / heroFighting(hero).attack).toBeCloseTo(
      (1 + STRENGTH_ATTACK * (born.strength + 1)) / (1 + STRENGTH_ATTACK * born.strength),
      9,
    )
    // La Vigueur : sa vie et son armure.
    raised = raiseAttribute(raised, 'ysolde', 'vigor', T0)
    const sturdy = heroFighting(getHero(raised, 'ysolde')!)
    expect(sturdy.stats.defense).toBe(heroFighting(hero).stats.defense + VIGOR_DEFENSE)
    expect(sturdy.health / heroFighting(hero).health).toBeCloseTo(
      (1 + VIGOR_HEALTH * (born.vigor + 1)) / (1 + VIGOR_HEALTH * born.vigor),
      9,
    )
    // L'Adresse : ses coups critiques (et sa précision, son esquive).
    raised = raiseAttribute(raised, 'ysolde', 'agility', T0)
    expect(heroFighting(getHero(raised, 'ysolde')!).stats.critical).toBeCloseTo(heroFighting(hero).stats.critical + AGILITY_CRITICAL, 9)
    // L'Esprit : la puissance de sa compétence, et le moral de son armée.
    for (let i = 0; i < 3; i++) raised = raiseAttribute(raised, 'ysolde', 'spirit', T0)
    const wise = getHero(raised, 'ysolde')!
    expect(skillPower(wise)).toBeCloseTo(skillPower(hero) + 3 * 0.05, 9)
    expect(heroSteadiness(wise)).toBeCloseTo(heroSteadiness(hero) + 3 * SPIRIT_MORALE, 9)
    // Plus de points à placer ; et un héros qu'on n'a pas recruté n'en a aucun.
    expect(checkAttribute(raised, 'ysolde', 'spirit')).toEqual({
      ok: false,
      reason: 'Aucun point d’attribut : le héros doit gagner un niveau',
    })
    expect(checkAttribute(raised, 'thalia', 'spirit')).toMatchObject({ ok: false })
  })

  it('le héros se bat en personne : il frappe avec son armée, attire des coups, et sa rage monte', () => {
    const start = heroBattle('ysolde', { warrior: 100 }, { goblin: 60 })
    const ally = allyIn(start)!
    expect(ally.hero).toMatchObject({ id: 'ysolde', rage: 0 })
    expect(ally.hero!.start).toBeCloseTo(heroFighting(getHero(start, 'ysolde')!).health * ally.healthFactor, 6)
    const later = after(start, 2)
    expect(allyIn(later)!.hero!.rage).toBe(2 * RAGE_PER_ROUND)
    expect(allyIn(later)!.hero!.health).toBeLessThan(ally.hero!.start)
    // Ses coups s'ajoutent à ceux de ses troupes.
    const firstBlow = (game: GameState) => withoutLuck(() => allyIn(after(game, 1))!.rounds[0].dealt)
    const [battle] = start.battles
    const alone = { ...start, battles: [{ ...battle, allies: [{ ...ally, hero: null }] }] }
    expect(firstBlow(start)).toBeGreaterThan(firstBlow(alone))
  })

  it('sa rage pleine, il lance sa compétence au début de la manche : Durgan étourdit sa cible', () => {
    const start = heroBattle('durgan', { warrior: 200 }, { troll: 30 }, 2)
    const fifth = after(start, 5)
    const rounds = allyIn(fifth)!.rounds
    expect(rounds.slice(0, 4).every((round) => round.skill === undefined)).toBe(true)
    expect(rounds[4].skill).toMatchObject({ foes: 1 })
    expect(rounds[4].skill!.damage).toBeGreaterThan(0)
    // Étourdis, les trolls ne frappent pas de la manche.
    expect(rounds[4].taken).toBe(0)
    expect(foeIn(fifth)!.stunned).toBe(5)
    // Sa rage retombe, puis remonte.
    expect(allyIn(fifth)!.hero!.rage).toBe(RAGE_PER_ROUND)
    expect(rounds[3].taken).toBeGreaterThan(0)
  })

  it('Ysolde lève sa bannière : son armée retrouve du moral et frappe plus fort deux manches', () => {
    const fourth = after(heroBattle('ysolde', { warrior: 300 }, { troll: 30 }, 2), 4)
    const power = skillPower(getHero(fourth, 'ysolde')!)
    const fifth = (rage: number) => withoutLuck(() => allyIn(after(withRage(fourth, rage), 5))!)
    const banner = fifth(RAGE_MAX)
    const plain = fifth(0)
    expect(banner.rounds[4].skill).toEqual({ foes: 1, damage: 0 })
    expect(plain.rounds[4].skill).toBeUndefined()
    expect(banner.inspired).toEqual({ attack: 0.25 * power, until: 6 })
    expect(banner.rounds[4].dealt / plain.rounds[4].dealt).toBeCloseTo(1 + 0.25 * power, 2)
    expect(banner.morale).toBeGreaterThan(plain.morale)
  })

  it('Garrok charge : sa cible perd du moral, en plus de ses coups', () => {
    const fourth = after(heroBattle('garrok', { warrior: 60 }, { goblin: 80 }), 4)
    const fifth = (rage: number) => withoutLuck(() => after(withRage(fourth, rage), 5))
    const charged = fifth(RAGE_MAX)
    const plain = fifth(0)
    expect(allyIn(charged)!.rounds[4].skill!.damage).toBeGreaterThan(0)
    const fear = 20 * skillPower(getHero(fourth, 'garrok')!)
    expect(foeIn(plain)!.morale - foeIn(charged)!.morale).toBeGreaterThanOrEqual(fear - 1e-9)
  })

  it('Faëlan et Thalia frappent plusieurs adversaires de la mêlée', () => {
    const spot = nearCity(400)
    const sides = [
      { x: -30, y: 0 },
      { x: 30, y: 0 },
      { x: 0, y: -30 },
      { x: 0, y: 30 },
    ]
    /** L'armée du héros attend à `spot`, et quatre bandes de gobelins l'entourent. */
    const surrounded = (id: HeroId) => {
      let game = { ...richGame({}, { warrior: 500 }), heroes: [newHero(id)] }
      for (const side of sides) {
        game = withBand(game, { x: spot.x + side.x, y: spot.y + side.y + PATROL_RADIUS }, { goblin: 200 }, 1, 'goblins').game
      }
      return placeArmy(startMarch(game, toPoint(nearCity(100)), armyOf({ warrior: 500 }), T0, id), spot)
    }
    expect(allyIn(after(surrounded('faelan'), 5))!.rounds[4].skill!.foes).toBe(3)
    expect(allyIn(after(surrounded('thalia'), 5))!.rounds[4].skill!.foes).toBe(4)
  })

  it('l’Esprit du héros épargne à son armée une part de ses pertes de moral', () => {
    const lost = (attributes: Partial<Attributes>) =>
      withoutLuck(() => {
        const hero = { level: 4, attributes: { ...noAttributes(), ...attributes } }
        return MORALE_MAX - allyIn(after(heroBattle('thalia', { warrior: 60 }, { goblin: 80 }, 1, hero), 1))!.morale
      })
    const born = getHeroDef('thalia').attributes.spirit
    expect(lost({ spirit: 10 }) / lost({ strength: 10 })).toBeCloseTo((1 - SPIRIT_MORALE * (born + 10)) / (1 - SPIRIT_MORALE * born), 2)
  })

  it('quand le héros tombe, son armée perd du moral ; il se repose ensuite, sans se battre en personne', () => {
    const second = after(heroBattle('garrok', { warrior: 200 }, { goblin: 80 }), 1)
    const [battle] = second.battles
    const ally = allyIn(second)!
    const play = (health: number) =>
      withoutLuck(() => after({ ...second, battles: [{ ...battle, allies: [{ ...ally, hero: { ...ally.hero!, health } }] }] }, 2))
    const fallen = play(0.5)
    const standing = play(ally.hero!.health)
    expect(allyIn(fallen)!.rounds[1].heroFell).toBe(true)
    expect(allyIn(standing)!.rounds[1].heroFell).toBeUndefined()
    expect(allyIn(standing)!.morale - allyIn(fallen)!.morale).toBeCloseTo(HERO_FALL_MORALE, 0)

    // À la fin de la bataille, il se repose.
    const end = runUntil(fallen, (s) => s.reports.length > 0)
    const report = end.reports[0]
    expect(report.hero).toMatchObject({ hero: 'garrok', wounded: true })
    expect(getHero(end, 'garrok')!.restUntil).toBe(report.at + HERO_REST_SECONDS * 1000)
    expect(heroResting(end, 'garrok', report.at)).toBe(true)
    expect(heroResting(end, 'garrok', report.at + HERO_REST_SECONDS * 1000)).toBe(false)

    // Blessé, il mène encore une armée, mais ne se bat pas en personne.
    const resting = heroBattle('garrok', { warrior: 60 }, { goblin: 30 }, 1, { restUntil: T0 + HOUR })
    expect(allyIn(resting)!.hero).toBeNull()
    expect(resting.armies[0].hero).toBe('garrok')
    expect(allyIn(heroBattle('garrok', { warrior: 60 }, { goblin: 30 }, 1, { restUntil: T0 - 1 }))!.hero).not.toBeNull()
  })

  it('avec un héros et sa compétence, la même bataille se rejoue à l’identique, d’un coup ou seconde par seconde', () => {
    const start = heroBattle('durgan', { warrior: 200, archer: 40 }, { troll: 20, goblin: 40 }, 2)
    const end = start.updatedAt + 3 * 60_000
    let step = start
    for (let t = start.updatedAt + 1000; t <= end; t += 1000) step = advance(step, t)
    expectSameGame(advance(start, end), step)
  })
})

describe('l’équipement des héros', () => {
  const sword: Item = { id: 901, kind: 'sword', rarity: 'common', level: 1 }
  const axe: Item = { id: 902, kind: 'axe', rarity: 'rare', level: 1 }
  const ring: Item = { id: 903, kind: 'ring', rarity: 'epic', level: 3 }
  const points = (rarity: Item['rarity'], level = 1) => RARITIES.find((r) => r.id === rarity)!.points * (1 + ITEM_LEVEL_STEP * (level - 1))
  /** La partie quand une armée de guerriers a vaincu une petite bande de cette sorte, posée près de la cité. */
  function beat(kind: BandKindId, game = richGame({}, { warrior: 200 })): GameState {
    const { game: placed, id } = withBand(game, nearCity(300), { goblin: 5 }, 1, kind)
    return runUntil(quiet(startMarch(placed, toBand(id), armyOf({ warrior: 200 }), T0)), (s) => s.reports.length > 0)
  }

  it('un objet donne des points d’attributs selon sa rareté, sa sorte et son niveau', () => {
    expect(itemAttributes(sword)).toEqual({ ...noAttributes(), strength: Math.round(points('common')) })
    // La hache partage les siens entre la Force et la Vigueur.
    expect(itemAttributes(axe)).toEqual({
      ...noAttributes(),
      strength: Math.round(points('rare') * 0.7),
      vigor: Math.round(points('rare') * 0.3),
    })
    expect(itemAttributes(ring).spirit).toBe(Math.round(points('epic', 3)))
    // Un objet légendaire porte un nom propre ; fondu, un objet rapporte de l'or.
    expect(itemName(sword)).toBe('Épée longue')
    expect(itemName({ ...sword, rarity: 'legendary' })).toBe('Lame de l’Aube')
    expect(salvageValue(ring).gold).toBeGreaterThan(salvageValue(sword).gold!)
  })

  it('un héros équipe un objet du coffre, à la cité ; celui qu’il portait y retourne', () => {
    let game: GameState = { ...richGame({}, { warrior: 10 }), heroes: [newHero('garrok')], items: [sword, axe, ring] }
    const born = heroAttributes(getHero(game, 'garrok')!)
    game = equipItem(game, sword.id, 'garrok', T0)
    expect(getHero(game, 'garrok')!.equipment).toEqual({ weapon: sword })
    expect(game.items).toEqual([axe, ring])
    expect(heroAttributes(getHero(game, 'garrok')!).strength).toBe(born.strength + itemAttributes(sword).strength)
    expect(heroFighting(getHero(game, 'garrok')!).attack).toBeGreaterThan(heroFighting(newHero('garrok')).attack)
    // Une autre arme : l'épée retourne au coffre.
    game = equipItem(game, axe.id, 'garrok', T0)
    expect(getHero(game, 'garrok')!.equipment).toEqual({ weapon: axe })
    expect(game.items).toEqual([ring, sword])
    game = equipItem(game, ring.id, 'garrok', T0)
    expect(getHero(game, 'garrok')!.equipment).toEqual({ weapon: axe, jewel: ring })
    // Il la rend.
    game = unequipItem(game, 'garrok', 'weapon', T0)
    expect(getHero(game, 'garrok')!.equipment).toEqual({ jewel: ring })
    expect(game.items).toEqual([sword, axe])
    expect(checkUnequip(game, 'garrok', 'weapon')).toEqual({ ok: false, reason: 'Rien à retirer' })
    expect(checkEquip(game, 999, 'garrok')).toEqual({ ok: false, reason: 'Cet objet n’est pas dans le coffre' })
    expect(checkEquip(game, sword.id, 'thalia')).toMatchObject({ ok: false })
    // Dehors avec une armée, il ne change pas d'équipement.
    const out = startMarch(game, toPoint(nearCity(100)), armyOf({ warrior: 10 }), T0, 'garrok')
    const away = { ok: false, reason: 'Garrok aux Deux Haches est dehors : son équipement se change à la cité' }
    expect(checkEquip(out, sword.id, 'garrok')).toEqual(away)
    expect(checkUnequip(out, 'garrok', 'jewel')).toEqual(away)
  })

  it('fondre un objet du coffre rapporte de l’or', () => {
    const game: GameState = { ...richGame(), items: [sword, ring] }
    const melted = salvageItem(game, ring.id, T0)
    expect(melted.items).toEqual([sword])
    expect(melted.resources.gold).toBe(game.resources.gold + salvageValue(ring).gold!)
  })

  it('un seigneur de guerre laisse toujours un objet épique ou mieux : il rejoint le coffre, et le rapport le dit', () => {
    const end = beat('warlord')
    expect(ITEM_DROPS.warlord.chance).toBe(1)
    expect(end.items).toHaveLength(1)
    const [item] = end.items
    expect(['epic', 'legendary']).toContain(item.rarity)
    expect(item.level).toBe(foeLevel('warlord', 1))
    expect(end.reports[0].items).toEqual([item])
    // Le même combat laisse le même objet.
    expect(beat('warlord').items).toEqual(end.items)
  })

  it('un seigneur de guerre laisse parfois une pierre de passage, qui rejoint aussitôt la cité ; une bande ordinaire, jamais', () => {
    const seeds = Array.from({ length: 12 }, (_, i) => i + 1)
    const found = seeds.map((seed) => beat('warlord', { ...richGame({}, { warrior: 200 }), seed }).travelStones)
    expect(found.every((stones) => stones === 0 || stones === 1)).toBe(true)
    expect(found).toContain(1)
    expect(found).toContain(0)
    // Le même combat laisse la même chose.
    expect(beat('warlord', { ...richGame({}, { warrior: 200 }), seed: 1 }).travelStones).toBe(found[0])
    expect(seeds.every((seed) => beat('wolves', { ...richGame({}, { warrior: 200 }), seed }).travelStones === 0)).toBe(true)
    expect(STONE_DROPS.warlord).toBeGreaterThan(STONE_DROPS.chief)
  })

  it('plein, le coffre fond aussitôt les objets trouvés en or', () => {
    const full = Array.from({ length: CHEST_MAX }, (_, i) => ({ ...sword, id: 1000 + i }))
    const start = { ...richGame({}, { warrior: 200 }), items: full }
    const end = beat('warlord', start)
    expect(end.items).toEqual(full)
    // (Le butin, lui, voyage avec l'armée jusqu'à la cité.)
    const found = end.reports[0].items![0]
    expect(end.resources.gold).toBeCloseTo(advance(start, end.updatedAt).resources.gold + salvageValue(found).gold!, 0)
  })

  it('anéantie, une armée perd les objets qu’elle avait trouvés', () => {
    const { game, id } = withBand(richGame({}, { warrior: 30 }), nearCity(300), { troll: 30 }, 2, 'goblins')
    const fighting = runUntil(quiet(startMarch(game, toBand(id), armyOf({ warrior: 30 }), T0)), (s) => s.battles.length > 0)
    const [battle] = fighting.battles
    const holding = { ...fighting, battles: [{ ...battle, allies: [{ ...battle.allies[0], found: [ring] }] }] }
    const end = withoutLuck(() => runUntil(allyBreath(holding), (s) => s.reports.length > 0))
    expect(end.reports[0].outcome).toBe('defeat')
    expect(end.reports[0].items).toBeUndefined()
    expect(end.items).toEqual([])
  })
})

describe('la force des monstres', () => {
  it('la force d’une bande est celle de son niveau, la même quel que soit le Château', () => {
    expect(bandGrowth(1)).toBeCloseTo(BAND_SIZE * MONSTER_COUNT_SCALE)
    for (const castle of [2, 6, MONSTER_GROWTH_MAX_CASTLE]) {
      expect(cityBandGrowth(castle)).toBeCloseTo(BAND_SIZE * MONSTER_COUNT_SCALE * levelScale(castle, MONSTER_CASTLE_POWER))
    }
    expect(monsterGrowth(MONSTER_GROWTH_MAX_CASTLE + 7)).toBe(monsterGrowth(MONSTER_GROWTH_MAX_CASTLE))
    // Au premier palier, chaque niveau a les monstres d'une bande de niveau 1 à la mesure de son Château.
    LEVEL_CASTLES.forEach((castle, i) => {
      const count = bandGrowth(i + 1) * total(getBandKind('wolves').monsters) * BAND_GROWTH ** i
      expect(count).toBeCloseTo(cityBandGrowth(castle) * total(getBandKind('wolves').monsters))
    })
    // Au-delà, chaque palier amène ses propres monstres.
    expect(bandGrowth(LEVEL_CASTLES.length + 1)).toBe(cityBandGrowth(MONSTER_GROWTH_MAX_CASTLE))

    // Deux cités au même endroit, l'une petite, l'autre grande, voient venir la même bande.
    const arrival = (castle: number) =>
      advance({ ...richGame({ castle }), nextBandAt: T0 + 1000 }, T0 + 1000).bands.find((one) => !one.raid)!
    const band = arrival(6)
    expect(arrival(1)).toEqual(band)
    expect(band.growth).toBe(bandGrowth(foeLevel(band.kind, band.level)))
    for (const [id, count] of Object.entries(bandMonsters(band.kind, band.level)) as [MonsterId, number][]) {
      expect(band.monsters[id]).toBe(Math.max(1, Math.round(count * band.growth)))
    }
    expect(fullBand(band)).toEqual(band.monsters)
  })

  it('les raids se renforcent peu à peu face aux cités en bon état, mais pas chez les débutants', () => {
    expect([3, 4, 5].map(raidToughness)).toEqual([1, 1, 1])
    for (const castle of [6, 7, 8, 9, 10]) expect(raidToughness(castle)).toBeGreaterThan(raidToughness(castle - 1))
    expect(raidToughness(50)).toBe(raidToughness(10))
  })

  it('un raid grandit avec la cité comme une bande de niveau 1 : son niveau, qui suit le Château, ne compte pas deux fois', () => {
    const game = richGame({ castle: 6 })
    expect(raidLevel(game)).toBeGreaterThan(1)
    // (BAND_SIZE ne vaut que pour les bandes qui patrouillent.)
    expect(raidGrowth(game) * BAND_GROWTH ** (raidLevel(game) - 1)).toBeCloseTo((cityBandGrowth(6) / BAND_SIZE) * raidToughness(6))
    const raid = advance({ ...game, nextRaidAt: T0 + 1000 }, T0 + 1000).bands.find((band) => band.raid)!
    expect(raid).toMatchObject({ level: raidLevel(game), growth: raidGrowth(game) })
    for (const [id, count] of Object.entries(raidMonsters(raid.kind, raid.level)) as [MonsterId, number][]) {
      expect(raid.monsters[id]).toBe(Math.max(1, Math.round(count * raid.growth)))
    }
  })

  it('un camp compte CAMP_STRENGTH fois les monstres d’une bande de son niveau, quel que soit le Château de la cité', () => {
    for (const { id, level } of CAMP_KINDS) expect(campGrowth(id)).toBeCloseTo(CAMP_STRENGTH * bandGrowth(level))
    expect(campGrowth('wolfDen')).toBeCloseTo(CAMP_BASE_GROWTH)
    // Ses défenseurs : ceux de sa sorte, grandis.
    const lair = testCamp(campOf('trollLair'))
    for (const [id, count] of Object.entries(getCampKind('trollLair').defenders) as [MonsterId, number][]) {
      expect(campDefenders(lair)[id]).toBe(Math.max(1, Math.round(count * lair.growth)))
    }
    // Le camp garde la force qu'il avait en s'installant, quel que soit le Château de la cité aujourd'hui.
    for (const castle of [1, 8]) {
      const start = startMarch(richGame({ castle }, { warrior: 50 }), toCamp(campOf('wolfDen')), armyOf({ warrior: 50 }), T0)
      const foe = foeIn(runUntil(start, (s) => s.battles.length > 0))!
      expect(foe.growth).toBe(CAMP_BASE_GROWTH)
      expect(fighterHealth(foe).start).toBe((campDefenders(testCamp(campOf('wolfDen'))).wolf ?? 0) * getMonster('wolf').health)
    }
    // Son butin grandit comme ses défenseurs, CAMP_LOOT fois celui de sa sorte au Château 1.
    for (const [id, amount] of Object.entries(getCampKind('wolfDen').loot) as [ResourceId, number][]) {
      expect(campLoot('wolfDen', CAMP_BASE_GROWTH)[id]).toBeCloseTo(amount * CAMP_LOOT)
      expect(campLoot('wolfDen', 2 * CAMP_BASE_GROWTH)[id]).toBeCloseTo(2 * amount * CAMP_LOOT)
    }
  })

  it('les monstres frappent MONSTER_ATTACK_SCALE fois leur attaque', () => {
    // Juste assez de gobelins pour remplir le premier rang : tous frappent.
    const { game, id } = withBand(richGame({}, { warrior: 4000 }), nearCity(300), { goblin: WIDTH }, 1, 'goblins')
    const start = quiet(startMarch(game, toBand(id), armyOf({ warrior: 4000 }), T0))
    const ally = withoutLuck(() => allyIn(runUntil(start, (s) => (allyIn(s)?.rounds.length ?? 0) > 0))!)
    const goblin = getMonster('goblin')
    const blow = meanBlow(statsOf(goblin), statsOf(getUnit('warrior')))
    const expected = WIDTH * goblin.attack * MONSTER_ATTACK_SCALE * BATTLE_DAMAGE_SCALE * blow
    expect(ally.taken / expected).toBeCloseTo(1, 2)
  })

  it('une bande plus nombreuse ne rapporte pas plus d’expérience', () => {
    // Des squelettes, qui ne fuient jamais : l'armée les abat tous.
    const fight = (count: number, growth: number) => {
      const start = { ...richGame({}, { warrior: 1000 }), heroes: [newHero('ysolde')] }
      const { game, id } = withBand(start, nearCity(300), { skeleton: count }, 2, 'skeletons')
      const grown = { ...game, bands: game.bands.map((band) => (band.id === id ? { ...band, growth } : band)) }
      const end = runUntil(quiet(startMarch(grown, toBand(id), armyOf({ warrior: 1000 }), T0, 'ysolde')), (s) => s.reports.length > 0)
      return end.reports[0]
    }
    const small = fight(10, 1)
    const big = fight(40, 4)
    expect(small.enemyLost.skeleton).toBe(10)
    expect(big.enemyLost.skeleton).toBe(40)
    expect(big.hero!.xp).toBeGreaterThan(0)
    expect(big.hero!.xp).toBe(small.hero!.xp)
  })
})

describe('les lieux saints', () => {
  /** Le sanctuaire le plus proche de la cité des tests. */
  const SHRINE = GEOGRAPHY.places
    .filter((place) => place.kind === 'shrine')
    .sort((a, b) => Math.hypot(a.position.x - CITY.x, a.position.y - CITY.y) - Math.hypot(b.position.x - CITY.x, b.position.y - CITY.y))[0]
  const TO_SHRINE: Target = { type: 'place', place: SHRINE.id }

  /** Une armée de la cité, posée tout près du sanctuaire, à qui l'on ordonne d'en attaquer les gardiens. */
  function atShrine(troops: Partial<Army>): GameState {
    const out = startMarch(richGame({}, troops), { type: 'point', x: CITY.x + 50, y: CITY.y }, armyOf(troops), T0)
    const placed = quiet(placeArmy(out, { x: SHRINE.position.x + 60, y: SHRINE.position.y }))
    return orderArmy(placed, placed.armies[0].id, TO_SHRINE, T0)
  }

  it('une armée attaque une compagnie de gardiens, la même pour tous ; chaque victoire compte pour ce lieu', () => {
    // Assez de guerriers pour rapporter tout le butin.
    const start = atShrine({ warrior: 3000 })
    const fighting = runUntil(start, (s) => s.battles.length > 0)
    const growth = placeGrowth(SHRINE)
    // Autant de fois les défenseurs du camp du niveau du lieu que pour une cité du Château GUARDIANS_CASTLE.
    expect(growth).toBeCloseTo(cityBandGrowth(GUARDIANS_CASTLE) * placeKind(SHRINE).strength)
    expect(foeIn(fighting)).toMatchObject({ ref: `place:${SHRINE.id}`, foe: { type: 'place', place: SHRINE.id, growth } })
    expect(foeIn(fighting)!.enemies).toEqual(placeDefenders(SHRINE, growth))
    // Comme un camp qui défend son repaire, les gardiens ne fuient jamais.
    const [battle] = fighting.battles
    const shaken = { ...fighting, battles: [{ ...battle, foes: [{ ...battle.foes[0], morale: 1 }] }] }
    const next = advance(shaken, shaken.updatedAt + 5000)
    expect(foeIn(next)?.morale).toBe(MORALE_MAX)

    // Vaincue, la compagnie compte pour le lieu, avec le butin d'un camp de sa force ; le lieu, lui, reste.
    const won = runUntil(foeBreath(fighting), (s) => s.reports.length > 0)
    expect(won.reports[0]).toMatchObject({
      foe: { type: 'place', place: SHRINE.id, growth },
      outcome: 'victory',
      loot: campLoot(guardianCamp(SHRINE), growth),
    })
    expect(won.stats.placeVictories).toEqual({ [SHRINE.id]: 1 })
    // Une autre compagnie, au complet, attend l'attaque suivante.
    const again = orderArmy(won, won.armies[0].id, TO_SHRINE, won.updatedAt)
    const second = runUntil(again, (s) => s.battles.length > 0)
    expect(foeIn(second)!.enemies).toEqual(placeDefenders(SHRINE, placeGrowth(SHRINE)))
    const twice = runUntil(foeBreath(second), (s) => s.reports.length > 1)
    expect(twice.stats.placeVictories).toEqual({ [SHRINE.id]: 2 })
  })

  it('un lieu saint profite à toutes les cités de la guilde qui le tient, et les avantages s’additionnent', () => {
    const game = richGame({ farm: 5, sawmill: 5, quarry: 5, goldMine: 5, manaWell: 5 })
    const resource = placeResource(SHRINE)
    const regional = placeKind(SHRINE).regional
    // Hors de toute guilde, ou dans une guilde qui ne le tient pas : rien.
    expect(techBonus(game, 'production', resource)).toBe(0)
    const member = { ...game, guild: { techs: {} } }
    expect(techBonus(member, 'production', resource)).toBe(0)
    // Le sanctuaire : une part de plus de la ressource de sa région, pour une cité de la guilde qui le tient.
    const holder = { ...game, guild: { techs: {}, places: [SHRINE.id] } }
    expect(placeEffects(SHRINE)).toEqual([{ kind: 'production', resources: [resource], perLevel: regional }])
    expect(techBonus(holder, 'production', resource)).toBeCloseTo(regional)
    expect(productionPerHour(holder)[resource]).toBeGreaterThan(productionPerHour(member)[resource])
    for (const other of RESOURCE_IDS.filter((id) => id !== resource)) {
      expect(productionPerHour(holder)[other]).toBeCloseTo(productionPerHour(member)[other])
    }
    // Les grands temples et l'Autel rendent les troupes plus fortes ; tout s'additionnent.
    const great = GEOGRAPHY.places.find((place) => place.kind === 'greatTemple')!
    const altar = getPlace('altar')!
    const strong = { ...game, guild: { techs: {}, places: [SHRINE.id, great.id, 'altar'] } }
    const sum = (kind: 'attack' | 'health') =>
      [great, altar].flatMap(placeEffects).reduce((total, effect) => total + (effect.kind === kind ? effect.perLevel : 0), 0)
    expect(sum('attack')).toBeGreaterThan(0)
    expect(techBonus(strong, 'attack')).toBeCloseTo(sum('attack'))
    expect(techBonus(strong, 'health')).toBeCloseTo(sum('health'))
    expect(techBonus(strong, 'production', resource)).toBeCloseTo(regional)
  })

  it('le lieu pris ou perdu compte dans la cité à son heure exacte, même pendant une absence', () => {
    const game = richGame({ farm: 5, sawmill: 5, quarry: 5, goldMine: 5, manaWell: 5 })
    const resource = placeResource(SHRINE)
    const joined = scheduleGuild(game, T0 + HOUR, { techs: {} })
    const taken = scheduleGuild(joined, T0 + 2 * HOUR, { techs: {}, places: [SHRINE.id] })
    const lost = scheduleGuild(taken, T0 + 3 * HOUR, { techs: {} })
    expect(techBonus(advance(lost, T0 + 2 * HOUR - 1), 'production', resource)).toBe(0)
    expect(techBonus(advance(lost, T0 + 2 * HOUR), 'production', resource)).toBeCloseTo(placeKind(SHRINE).regional)
    expect(techBonus(advance(lost, T0 + 3 * HOUR), 'production', resource)).toBe(0)
    // D'un saut ou seconde par seconde, la même partie.
    let step = lost
    for (let t = T0 + 2 * HOUR - 3000; t <= T0 + 2 * HOUR + 3000; t += 1000) step = advance(step, t)
    expectSameGame(advance(lost, T0 + 2 * HOUR + 3000), step)
  })
})

describe('les attaques entre joueurs', () => {
  /** La place de départ la plus proche de la cité des tests : celle d'un autre joueur. */
  const ENEMY = GEOGRAPHY.starts.filter((start) => distance(start, CITY) > 1).sort((a, b) => distance(a, CITY) - distance(b, CITY))[0]
  const ARTHUR = { account: 1, name: 'Arthur', tag: null }
  const MORGANE = { account: 2, name: 'Morgane', tag: 'LYS' }
  const ORDER: WarOrder = { id: 7, target: MORGANE, post: null, place: ENEMY }
  const READY = { castle: WAR_CASTLE_LEVEL }

  /** La cité attaquée : à sa place, son Château au premier palier, ses Remparts, ces troupes. */
  function defender(troops: Partial<Army>, levels: Partial<Record<BuildingId, number>> = { walls: 5 }): GameState {
    return { ...richGame({ ...READY, ...levels }, troops), city: { ...ENEMY } }
  }

  /** Ce que le serveur inscrit dans la partie de la cité visée quand l'armée part. */
  function incomingOf(attacker: GameState): IncomingAttack {
    const war = attacker.armies[0].war!
    return { id: war.id, attacker: ARTHUR, route: war.route, departAt: war.departAt, arriveAt: war.arriveAt, result: null }
  }

  /** Une armée de ces troupes part de la cité des tests sur celle de Morgane, qui la voit venir. */
  function attack(troops: Partial<Army>, defenders: Partial<Army>, levels?: Partial<Record<BuildingId, number>>) {
    const attacker = startWar(richGame(READY, troops), ORDER, armyOf(troops), T0)
    const target = withIncoming(defender(defenders, levels), incomingOf(attacker))
    const at = attacker.armies[0].war!.arriveAt
    // Le serveur fait avancer les deux parties jusqu'à l'arrivée, et y joue la bataille.
    return { attacker, target, at, ...assault(advance(attacker, at), attacker.armies[0].id, advance(target, at), at) }
  }

  it('il faut le Château du premier palier pour attaquer comme pour être attaqué', () => {
    const young = richGame({ castle: WAR_CASTLE_LEVEL - 1 }, { warrior: 10 })
    expect(checkWarReady(young).ok).toBe(false)
    expect(checkWarMarch(young, ENEMY, armyOf({ warrior: 10 })).ok).toBe(false)
    expect(checkWarTarget(young, T0).ok).toBe(false)
    const ready = richGame(READY, { warrior: 10 })
    expect(checkWarMarch(ready, ENEMY, armyOf({ warrior: 10 })).ok).toBe(true)
    expect(checkWarTarget(ready, T0).ok).toBe(true)
    expect(checkWarMarch(ready, ready.city, armyOf({ warrior: 10 }))).toEqual({ ok: false, reason: 'C’est ta propre cité' })
    expect(checkWarMarch(ready, ENEMY, armyOf({ warrior: 11 })).ok).toBe(false)
  })

  it('une armée marche sur une autre cité : les bandes la laissent passer, et son arrivée est connue dès son départ', () => {
    // Une meute sur le chemin, qui attaquerait toute autre armée.
    const { game } = withBand(richGame(READY, { warrior: 500 }), onRoad(ENEMY, 0.5), { wolf: 50 })
    const sent = startWar(game, ORDER, armyOf({ warrior: 500 }), T0)
    const out = sent.armies[0]
    const war = out.war!
    expect(war).toMatchObject({ id: ORDER.id, target: MORGANE, place: ENEMY, departAt: T0, result: null })
    expect(war.route).toEqual(routeBetween(sent, CITY, ENEMY))
    // Elle arrive au milieu d'une seconde du monde, quand la marche est finie.
    expect(war.arriveAt % 1000).toBe(500)
    expect(war.arriveAt).toBeGreaterThanOrEqual(T0 + marchDuration(sent, CITY, ENEMY))
    expect(war.arriveAt).toBeLessThan(T0 + marchDuration(sent, CITY, ENEMY) + 1000)
    // À mi-temps, elle est à mi-chemin ; à l'heure dite, aux portes.
    const middle = (T0 + war.arriveAt) / 2
    expect(armyPosition(out, middle)).toEqual(walk(war.route, routeLength(war.route) / 2))
    // Les bandes la laissent passer : ni poursuite, ni bataille.
    const there = advance(sent, war.arriveAt + 10_000)
    expect(there.battles).toEqual([])
    expect(there.bands.every((band) => band.chase === null)).toBe(true)
    expect(armyPosition(there.armies[0], there.updatedAt)).toEqual(ENEMY)
    // Tant que le serveur n'a pas joué la bataille, elle attend aux portes ; elle ne peut plus reculer.
    expect(there.armies[0].war).toEqual(war)
    expect(checkOrder(there, out.id, CITY_TARGET).ok).toBe(false)
    // En chemin, un nouvel ordre la fait renoncer : elle part d'où elle est.
    const recalled = orderArmy(sent, out.id, CITY_TARGET, T0 + 5000)
    expect(recalled.armies[0]).toMatchObject({ war: null, order: CITY_TARGET, status: 'marching' })
    expect(recalled.armies[0].position).toEqual(armyPosition(out, T0 + 5000))
  })

  it('une armée déjà dehors peut marcher sur une autre cité, d’où elle est', () => {
    const out = quiet(startMarch(richGame(READY, { warrior: 50 }), toPoint(nearCity(300)), armyOf({ warrior: 50 }), T0))
    const id = out.armies[0].id
    const sent = sendToWar(out, id, ORDER, T0 + 10_000)
    const war = sent.armies[0].war!
    expect(war.route[0]).toEqual(advance(out, T0 + 10_000).armies[0].position)
    expect(war.departAt).toBe(T0 + 10_000)
    expect(sent.armies[0]).toMatchObject({ order: null, status: 'marching' })
    expect(checkWarOrder(sent, id, ENEMY).ok).toBe(false)
  })

  it('à son arrivée, la bataille se joue d’un coup contre les troupes, les gardes et le dragon ; victorieuse, l’armée pille la cité', () => {
    const defenders = { archer: 40, warrior: 60 }
    const { attacker, target, at, attack: won, defense: lost } = attack({ warrior: 5000 }, defenders, { walls: 5, hospital: 3 })
    expect(won.outcome).toBe('victory')
    expect(lost.outcome).toBe('defeat')
    // Tous les défenseurs sont tombés, les gardes des Remparts aussi.
    expect(lost.lost).toEqual(armyOf(defenders))
    expect(lost.guards).toBe(wallGuards(target))
    expect(lost.guardsLost).toBe(lost.guards)
    expect(won.defenders).toMatchObject({ troops: armyOf(defenders), lost: armyOf(defenders), guards: lost.guards })
    // Les manches suivent les règles des mêlées : un seul assaillant ne peut ôter qu'une part de la vie de la cité par manche.
    expect(won.rounds.length).toBeGreaterThanOrEqual(MIN_BATTLE_ROUNDS)
    expect(lost.rounds.length).toBe(won.rounds.length)
    // Chaque camp compte ce qu'il a abattu de l'autre.
    const felled = emptyArmy()
    for (const round of won.rounds) for (const id of UNIT_IDS) felled[id] += round.enemyTroops?.[id] ?? 0
    expect(felled).toEqual(armyOf(defenders))
    // Elle pille ce que l'Entrepôt ne met pas à l'abri, dans la limite de ce que portent ses survivants.
    const room = carryCapacity(advance(attacker, at), won.survivors)
    expect(won.plunder).toEqual(warPlunder(advance(target, at), room))
    expect(loadSize(won.plunder)).toBeLessThanOrEqual(room)
    expect(loadSize(won.plunder)).toBeGreaterThan(room - RESOURCE_IDS.length)
    expect(lost.plunder).toEqual(won.plunder)

    // L'issue, écrite dans chaque partie, compte à l'heure exacte.
    const home = advance(withWarResult(attacker, ORDER.id, won), at + 1000)
    expect(home.reports[0]).toMatchObject({ foe: { type: 'player', ...MORGANE }, outcome: 'victory', loot: won.plunder, siege: null })
    expect(home.armies[0]).toMatchObject({ war: null, order: CITY_TARGET, status: 'marching', load: won.plunder })
    expect(home.armies[0].troops).toEqual(won.survivors)
    expect(home.stats).toMatchObject({ victories: 1, citiesPlundered: 1 })
    const city = advance(withDefense(target, ORDER.id, lost), at + 1000)
    expect(city.incoming).toEqual([])
    expect(city.troops).toEqual(emptyArmy())
    expect(armySize(city.wounded)).toBeGreaterThan(0)
    expect(city.reports[0]).toMatchObject({
      army: null,
      foe: { type: 'player', ...ARTHUR },
      outcome: 'defeat',
      siege: { plunder: won.plunder },
    })
    for (const id of RESOURCE_IDS) {
      expect(city.resources[id]).toBeCloseTo(advance(target, at + 1000).resources[id] - (won.plunder[id] ?? 0), 0)
    }
    // Pillée, elle est à l'abri des joueurs un moment.
    expect(city.shieldUntil).toBe(at + WAR_RESPITE_SECONDS * 1000)
    expect(checkWarTarget(city, at + 1000).ok).toBe(false)
    expect(checkWarTarget(city, at + WAR_RESPITE_SECONDS * 1000).ok).toBe(true)
  })

  it('repoussée, l’armée tombe ou fuit, et la cité garde ses réserves', () => {
    const { attacker, target, at, attack: beaten, defense: held } = attack({ warrior: 20 }, { archer: 2000, warrior: 2000 })
    expect(['defeat', 'retreat']).toContain(beaten.outcome)
    expect(held.outcome).toBe('victory')
    expect(beaten.plunder).toEqual({})
    const city = advance(withDefense(target, ORDER.id, held), at + 1000)
    expect(city.reports[0]).toMatchObject({ outcome: 'victory', war: { troops: armyOf({ warrior: 20 }) } })
    expect(city.stats).toMatchObject({ victories: 1, attacksRepelled: 1 })
    expect(city.shieldUntil).toBe(0)
    const home = advance(withWarResult(attacker, ORDER.id, beaten), at + 1000)
    if (beaten.outcome === 'defeat') expect(home.armies).toEqual([])
    else expect(home.armies[0]).toMatchObject({ order: CITY_TARGET, troops: beaten.survivors })
  })

  it('une cité sans défenseur est pillée sans combat', () => {
    const { attack: won, defense } = attack({ warrior: 100 }, {}, { walls: 0 })
    expect(won.outcome).toBe('victory')
    expect(won.rounds).toEqual([])
    expect(defense.outcome).toBe('defeat')
    expect(loadSize(won.plunder)).toBeGreaterThan(0)
  })

  it('l’issue compte après ce qui arrive au même instant, d’un saut comme seconde par seconde', () => {
    const attacker = startWar(richGame(READY, { warrior: 5000 }), ORDER, armyOf({ warrior: 5000 }), T0)
    const at = attacker.armies[0].war!.arriveAt
    // Des archers finissent leur entraînement à l'instant même où l'armée arrive : ils défendent la cité.
    const training = { unit: 'archer' as const, count: 50, startedAt: T0, endsAt: at }
    const target = withIncoming({ ...defender({ warrior: 30 }), trainings: [training] }, incomingOf(attacker))
    const { defense } = assault(advance(attacker, at), attacker.armies[0].id, advance(target, at), at)
    expect(defense.lost).toEqual(armyOf({ warrior: 30, archer: 50 }))
    const written = withDefense(target, ORDER.id, defense)
    const jump = advance(written, at + 3000)
    expect(jump.troops).toEqual(emptyArmy())
    let step = written
    for (let t = written.updatedAt + 1000; t <= at + 3000; t += 1000) step = advance(step, t)
    expectSameGame(jump, advance(step, at + 3000))
  })

  it('une armée qui ne trouve plus la cité rentre sans combattre ; une cité qui part laisse les attaques à venir', () => {
    const attacker = startWar(richGame(READY, { warrior: 50 }), ORDER, armyOf({ warrior: 50 }), T0)
    const at = attacker.armies[0].war!.arriveAt
    const home = advance(withWarResult(attacker, ORDER.id, missedWar(attacker.armies[0])), at + 1000)
    expect(home.reports[0]).toMatchObject({ outcome: 'draw', war: { missed: true }, rounds: [] })
    expect(home.armies[0]).toMatchObject({ war: null, order: CITY_TARGET, troops: armyOf({ warrior: 50 }) })
    // La cité visée part : les armées qui marchent sur elle n'y trouveront personne ; une bataille déjà jouée compte encore.
    const target = withIncoming(withIncoming(defender({}), incomingOf(attacker)), { ...incomingOf(attacker), id: 8 })
    const played = withDefense(target, 8, attack({ warrior: 50 }, {}).defense)
    const moved = relocateCity(played, CITY)
    expect(moved.incoming.map((entry) => entry.id)).toEqual([8])
  })
})

describe('les garnisons', () => {
  /** La place de départ la plus proche de la cité des tests : celle de l'assaillant. */
  const ENEMY = GEOGRAPHY.starts.filter((start) => distance(start, CITY) > 1).sort((a, b) => distance(a, CITY) - distance(b, CITY))[0]
  const ARTHUR = { account: 1, name: 'Arthur', tag: null }
  const GAUVAIN = { account: 3, name: 'Gauvain', tag: 'LYS' }
  const LYS = { id: 4, name: 'Les Lys', tag: 'LYS' }
  /** Une tour de la guilde des Lys, à l'est de la cité des tests. */
  const TOWER: PostOrder = { post: { type: 'structure', id: 12, kind: 'tower' }, guild: LYS, place: nearCity(300) }
  const TARGET: GuildPost = { post: TOWER.post, guild: LYS }
  const ORDER: WarOrder = { id: 9, target: null, post: TARGET, place: TOWER.place }
  const READY = { castle: WAR_CASTLE_LEVEL }

  /** Un membre des Lys dont une armée de ces troupes tient garnison à la tour depuis une heure. */
  function guard(troops: Partial<Army>): GameState {
    return advance(startPosting(richGame(READY, troops), TOWER, armyOf(troops), T0), T0 + HOUR)
  }

  /** L'armée de l'assaillant, partie de sa cité une heure après, et la bataille contre ces gardes à son arrivée. */
  function attackOn(troops: Partial<Army>, guards: GameState[]) {
    const attacker = startWar({ ...richGame(READY, troops), city: { ...ENEMY } }, ORDER, armyOf(troops), T0 + HOUR)
    const at = attacker.armies[0].war!.arriveAt
    const garrison: GarrisonFighter[] = guards.map((state, i) => ({
      state: advance(state, at),
      army: state.armies[0].id,
      player: { ...GAUVAIN, account: 10 + i },
    }))
    return { attacker, at, ...assaultPost(advance(attacker, at), attacker.armies[0].id, garrison, at) }
  }

  it('une armée va tenir garnison : les bandes la laissent passer, elle y reste, et on la rappelle quand on veut', () => {
    const young = richGame({ castle: WAR_CASTLE_LEVEL - 1 }, { warrior: 10 })
    expect(checkPostMarch(young, TOWER.place, armyOf({ warrior: 10 })).ok).toBe(false)
    // Une meute sur le chemin, qui attaquerait toute autre armée.
    const { game } = withBand(richGame(READY, { warrior: 500 }), onRoad(TOWER.place, 0.5), { wolf: 50 })
    const sent = startPosting(game, TOWER, armyOf({ warrior: 500 }), T0)
    const out = sent.armies[0]
    const post = out.post!
    expect(post).toMatchObject({ ...TARGET, place: TOWER.place, departAt: T0, defenses: [], leaveAt: null })
    expect(post.arriveAt % 1000).toBe(500)
    expect(inGarrison(out, T0)).toBe(false)
    const there = advance(sent, post.arriveAt + 60_000)
    expect(there.battles).toEqual([])
    expect(there.bands.every((band) => band.chase === null)).toBe(true)
    expect(inGarrison(there.armies[0], there.updatedAt)).toBe(true)
    expect(armyPosition(there.armies[0], there.updatedAt)).toEqual(TOWER.place)
    expect(checkPostOrder(there, out.id, TOWER)).toEqual({ ok: false, reason: 'Elle tient déjà garnison ici' })
    // Rappelée, elle quitte son poste, et rentre de là où elle était.
    const recalled = orderArmy(there, out.id, CITY_TARGET, there.updatedAt)
    expect(recalled.armies[0]).toMatchObject({ post: null, order: CITY_TARGET, status: 'marching', position: TOWER.place })
    // Une armée dehors peut aussi rejoindre une garnison, d'où elle est.
    const roaming = quiet(startMarch(richGame(READY, { warrior: 50 }), toPoint(nearCity(-200)), armyOf({ warrior: 50 }), T0))
    const joined = sendToPost(roaming, roaming.armies[0].id, TOWER, T0 + 10_000)
    expect(joined.armies[0].post!.route[0]).toEqual(advance(roaming, T0 + 10_000).armies[0].position)
  })

  it('à l’arrivée de l’assaillant, toute la garnison se bat : vaincue, elle tombe ou fuit, et l’assaillant reste sur place', () => {
    const guards = [guard({ warrior: 60, archer: 40 }), guard({ warrior: 50, archer: 50 })]
    const { attacker, at, attack: won, defenses } = attackOn({ warrior: 6000 }, guards)
    expect(won.outcome).toBe('victory')
    expect(defenses).toHaveLength(2)
    for (const defense of defenses) expect(['defeat', 'retreat']).toContain(defense.outcome)
    // L'assaillant voit chaque armée de la garnison, et tout ce qu'elles avaient.
    expect(won.defenders.armies!.map((entry) => entry.player.account)).toEqual([10, 11])
    expect(won.defenders.troops).toEqual(armyOf({ warrior: 110, archer: 90 }))
    expect(won.rounds[0].attackers).toBe(2)
    // Chaque camp compte ce qu'il a abattu de l'autre.
    const felled = emptyArmy()
    for (const round of won.rounds) for (const id of UNIT_IDS) felled[id] += round.enemyTroops?.[id] ?? 0
    expect(felled).toEqual(won.defenders.lost)

    // L'assaillant reste au poste, prêt pour la suite (le serveur a écrit ce que la tour est devenue).
    const after = advance(withWarResult(attacker, ORDER.id, { ...won, fate: { fell: true } }), at + 1000)
    expect(after.reports[0]).toMatchObject({ foe: { type: 'post', ...TARGET }, outcome: 'victory', fate: { fell: true } })
    expect(after.armies[0]).toMatchObject({ war: null, order: null, status: 'idle', position: TOWER.place })
    expect(after.stats).toMatchObject({ victories: 1, citiesPlundered: 0 })

    // Chaque membre de la garnison applique l'issue à son heure : ses pertes, son rapport.
    const member = withPostDefense(guards[0], guards[0].armies[0].id, { id: ORDER.id, at, attacker: ARTHUR, result: defenses[0] })
    const applied = advance(member, at + 1000)
    expect(applied.reports[0]).toMatchObject({ foe: { type: 'player', ...ARTHUR }, post: TARGET, outcome: defenses[0].outcome })
    if (defenses[0].outcome === 'defeat') expect(applied.armies).toEqual([])
    else expect(applied.armies[0]).toMatchObject({ post: null, order: CITY_TARGET, troops: defenses[0].survivors })
  })

  it('victorieuse, la garnison garde son poste avec ses survivants', () => {
    const guards = [guard({ warrior: 3000, archer: 2000 })]
    const { at, attack: beaten, defenses } = attackOn({ warrior: 30 }, guards)
    expect(['defeat', 'retreat']).toContain(beaten.outcome)
    expect(defenses[0].outcome).toBe('victory')
    const member = withPostDefense(guards[0], guards[0].armies[0].id, { id: ORDER.id, at, attacker: ARTHUR, result: defenses[0] })
    const kept = advance(member, at + 1000)
    expect(kept.armies[0].troops).toEqual(defenses[0].survivors)
    expect(kept.armies[0].post).toMatchObject({ ...TARGET, defenses: [] })
    expect(inGarrison(kept.armies[0], kept.updatedAt)).toBe(true)
    expect(kept.stats).toMatchObject({ victories: 1, attacksRepelled: 1 })
  })

  it('sans garnison, l’assaillant l’emporte sans combat', () => {
    const { attack: won, defenses } = attackOn({ warrior: 20 }, [])
    expect(won.outcome).toBe('victory')
    expect(won.rounds).toEqual([])
    expect(won.defenders.armies).toEqual([])
    expect(defenses).toEqual([])
  })

  it('les armées de la garnison entourent l’assaillant : de côté ou de dos, elles frappent plus fort, et l’encerclent', () => {
    const guards = Array.from({ length: 6 }, () => guard({ warrior: 10 }))
    const { attack, defenses } = attackOn({ warrior: 2000 }, guards)
    const first = attack.rounds[0]
    expect(first.attackers).toBe(6)
    expect(first.encircled).toBe(true)
    expect(first.riposte).toBe(5)
    // Les premières lui font face ; la quatrième et la cinquième sont sur ses côtés, la sixième dans son dos.
    expect(defenses.map((defense) => defense.rounds[0].flank ?? 'front')).toEqual(['front', 'front', 'front', 'side', 'side', 'rear'])
  })

  it('rappelée par le serveur (le poste est perdu), une armée rentre à l’heure dite, d’où elle est', () => {
    const marching = startPosting(richGame(READY, { warrior: 50 }), TOWER, armyOf({ warrior: 50 }), T0)
    const midway = (T0 + marching.armies[0].post!.arriveAt) / 2
    const turned = advance(withPostLeave(marching, marching.armies[0].id, midway), midway + 500)
    expect(turned.armies[0]).toMatchObject({ post: null, order: CITY_TARGET, status: 'marching' })
    expect(turned.armies[0].position).toEqual(armyPosition(marching.armies[0], midway))
    const posted = guard({ warrior: 50 })
    // (Au milieu d'une seconde : aucun pas du monde ne la fait encore avancer.)
    const left = advance(withPostLeave(posted, posted.armies[0].id, T0 + HOUR + 500), T0 + HOUR + 500)
    expect(left.armies[0]).toMatchObject({ post: null, order: CITY_TARGET, position: TOWER.place })
  })

  it('l’issue d’une attaque compte à son heure, d’un saut comme seconde par seconde', () => {
    const guards = [guard({ warrior: 300, archer: 100 })]
    const { at, defenses } = attackOn({ warrior: 400 }, guards)
    const written = withPostDefense(guards[0], guards[0].armies[0].id, { id: ORDER.id, at, attacker: ARTHUR, result: defenses[0] })
    const jump = advance(written, at + 3000)
    let step = written
    for (let t = written.updatedAt + 1000; t <= at + 3000; t += 1000) step = advance(step, t)
    expectSameGame(jump, advance(step, at + 3000))
    expect(jump.reports[0].post).toEqual(TARGET)
  })
})

describe('le brouillard de guerre et les éclaireurs', () => {
  const RELAY = { scoutRelay: 1 }
  const CENTER: Point = { x: WORLD.width / 2, y: WORLD.height / 2 }
  /** Un endroit à 2 600 de la cité des tests, sur une terre libre qu'un chemin atteint, loin des grands campements. */
  const FAR: Point = (() => {
    for (let k = 0; k < 16; k++) {
      const angle = (k * Math.PI) / 8
      const point = { x: Math.round(CITY.x + 2600 * Math.cos(angle)), y: Math.round(CITY.y + 2600 * Math.sin(angle)) }
      const inside = point.x > 200 && point.y > 200 && point.x < WORLD.width - 200 && point.y < WORLD.height - 200
      if (!inside || !roomAround(point, 300)) continue
      if (ENCAMPMENTS.some((def) => distance(def.center, point) < 2500)) continue
      if (routeBetween(richGame(), CITY, point)) return point
    }
    throw new Error('Aucun endroit lointain accessible')
  })()
  /** La place de départ la plus proche de la cité des tests : la cité de Morgane. */
  const ENEMY = GEOGRAPHY.starts.filter((start) => distance(start, CITY) > 1).sort((a, b) => distance(a, CITY) - distance(b, CITY))[0]
  const ARTHUR = { account: 1, name: 'Arthur', tag: null }
  const MORGANE = { account: 2, name: 'Morgane', tag: 'LYS' }
  const ORDER: SpyOrder = { id: 31, target: { type: 'player', ...MORGANE }, place: ENEMY }
  const SPY_READY = { ...RELAY, castle: SPY_CASTLE_LEVEL }

  it('une cité voit ses alentours dès sa fondation, et rien au-delà', () => {
    const game = newGame('humans', T0, 1, CITY)
    expect(isExplored(game.explored, CITY)).toBe(true)
    expect(isExplored(game.explored, toward(CITY, CENTER, CITY_SIGHT - FOG_CELL))).toBe(true)
    expect(isExplored(game.explored, toward(CITY, CENTER, CITY_SIGHT + FOG_CELL))).toBe(false)
    expect(isExplored(game.explored, FAR)).toBe(false)
    expect(checkExplored(game, ENEMY, T0).ok).toBe(true)
    expect(checkExplored(game, FAR, T0)).toEqual({ ok: false, reason: 'Cet endroit est encore sous la brume : explore-le d’abord' })
  })

  it('une armée dissipe la brume autour d’elle, tout le long de son chemin', () => {
    const out = quiet(startMarch(richGame({}, { warrior: 20 }), toPoint(FAR), armyOf({ warrior: 20 }), T0))
    const route = routeBetween(out, CITY, FAR)!
    const middle = walk(route, routeLength(route) * 0.7)
    expect(isExplored(out.explored, middle)).toBe(false)
    const there = runUntil(out, (state) => state.armies[0]?.status === 'idle')
    expect(isExplored(there.explored, middle)).toBe(true)
    expect(isExplored(there.explored, FAR)).toBe(true)
    expect(isExplored(there.explored, toward(FAR, CITY, -(ARMY_SIGHT - FOG_CELL)))).toBe(true)
    expect(isExplored(there.explored, toward(FAR, CITY, -(ARMY_SIGHT + 2 * FOG_CELL)))).toBe(false)
  })

  it('le Relais des éclaireurs : un éclaireur de plus tous les cinq niveaux, et chaque niveau les presse', () => {
    expect(scoutCount(richGame())).toBe(0)
    expect(scoutCount(richGame(RELAY))).toBe(1)
    expect(scoutCount(richGame({ scoutRelay: SCOUT_LEVEL_STEP }))).toBe(1)
    expect(scoutCount(richGame({ scoutRelay: SCOUT_LEVEL_STEP + 1 }))).toBe(2)
    expect(scoutCount(richGame({ scoutRelay: 4 * SCOUT_LEVEL_STEP + 1 }))).toBe(5)
    expect(scoutSpeed(richGame(RELAY))).toBe(SCOUT_SPEED)
    expect(scoutSpeed(richGame({ scoutRelay: 11 }))).toBeCloseTo(SCOUT_SPEED * (1 + 10 * SCOUT_SPEED_PER_LEVEL))
  })

  it('un éclaireur ne part pas sans Relais, ni hors de la carte, ni dans les montagnes', () => {
    expect(checkScout(richGame(), FAR)).toEqual({ ok: false, reason: 'Construis d’abord le Relais des éclaireurs' })
    const game = richGame(RELAY)
    expect(checkScout(game, FAR).ok).toBe(true)
    expect(checkScout(game, { x: -10, y: 50 })).toEqual({ ok: false, reason: 'Cet endroit est hors de la carte' })
    expect(checkScout(game, CITY)).toEqual({ ok: false, reason: 'C’est ta propre cité' })
    const rock = (() => {
      for (let y = 100; y < WORLD.height; y += 100) {
        for (let x = 100; x < WORLD.width; x += 100) if (insideAny({ x, y }, MOUNTAINS)) return { x, y }
      }
      throw new Error('Aucune montagne')
    })()
    expect(checkScout(game, rock)).toEqual({ ok: false, reason: 'Aucun éclaireur ne peut franchir ces montagnes' })
  })

  it('un éclaireur part explorer : les bandes le laissent passer, la brume se lève sur son chemin et autour de l’endroit, puis il rentre', () => {
    // Une meute sur son chemin, qui attaquerait une armée.
    const { game } = withBand(richGame(RELAY), onRoad(FAR, 0.6), { wolf: 50 })
    const sent = sendScout(game, FAR, T0)
    const scout = sent.scouts[0]
    expect(scout).toMatchObject({ target: { type: 'point' }, spy: null, place: FAR, departAt: T0, arrived: false, result: null })
    expect(scout.route).toEqual(routeBetween(game, CITY, FAR))
    expect(freeScouts(sent)).toBe(0)
    expect(checkScout(sent, FAR)).toEqual({ ok: false, reason: 'Ton éclaireur est déjà dehors' })
    // Il arrive au milieu d'une seconde du monde, une fois son chemin parcouru, et rentre en autant de temps.
    const length = routeLength(scout.route)
    expect(scout.arriveAt % 1000).toBe(500)
    expect(scout.arriveAt).toBeGreaterThanOrEqual(T0 + (length / SCOUT_SPEED) * 1000)
    expect(scout.arriveAt).toBeLessThan(T0 + (length / SCOUT_SPEED) * 1000 + 1000)
    expect(scout.returnAt - scout.arriveAt).toBe(Math.round((length / SCOUT_SPEED) * 1000))
    // En route, la brume se lève sur ce qu'il a déjà parcouru (exploredAt) ; la partie l'inscrit à son arrivée.
    const when = (walked: number) => T0 + (walked / length) * (scout.arriveAt - T0)
    const mark = walk(scout.route, 1800)
    expect(isExplored(exploredAt(sent, when(1400)), mark)).toBe(false)
    expect(isExplored(exploredAt(sent, when(2000)), mark)).toBe(true)
    expect(isExplored(advance(sent, scout.arriveAt - 1).explored, mark)).toBe(false)
    const arrived = advance(sent, scout.arriveAt)
    expect(isExplored(arrived.explored, mark)).toBe(true)
    expect(isExplored(arrived.explored, toward(FAR, CITY, -(SCOUT_EXPLORE_RADIUS - FOG_CELL)))).toBe(true)
    expect(isExplored(arrived.explored, toward(FAR, CITY, -(SCOUT_EXPLORE_RADIUS + 2 * FOG_CELL)))).toBe(false)
    expect(arrived.scouts[0].arrived).toBe(true)
    expect(arrived.stats.scouted).toBe(1)
    expect(arrived.scoutReports[0]).toMatchObject({ kind: 'scout', id: scout.id, at: scout.arriveAt, place: FAR, result: null })
    // Les bandes l'ont laissé passer.
    expect(arrived.battles).toEqual([])
    expect(arrived.bands[0].chase).toBeNull()
    // Il rentre par le même chemin ; rentré, il peut repartir.
    expect(scoutPosition(scout, (T0 + scout.arriveAt) / 2)).toEqual(walk(scout.route, length / 2))
    expect(scoutPosition(scout, (scout.arriveAt + scout.returnAt) / 2)).toEqual(walk(scout.route, length / 2))
    expect(scoutPosition(scout, scout.returnAt)).toEqual(CITY)
    const home = advance(sent, scout.returnAt)
    expect(home.scouts).toEqual([])
    expect(freeScouts(home)).toBe(1)
  })

  it('son rapport dit les lieux saints qu’il a découverts', () => {
    const game = richGame(RELAY)
    const shrine = GEOGRAPHY.places
      .filter((place) => place.zone === 1 && !isExplored(game.explored, place.position) && routeBetween(game, CITY, place.position))
      .sort((a, b) => distance(a.position, CITY) - distance(b.position, CITY))[0]
    const sent = sendScout(game, shrine.position, T0)
    const arrived = advance(sent, sent.scouts[0].arriveAt)
    const report = arrived.scoutReports[0]
    expect(report.kind === 'scout' && report.found.places).toContain(shrine.id)
    // Une fois la brume levée, un second passage n'y découvre plus rien.
    const back = sent.scouts[0].returnAt
    const resent = sendScout(advance(arrived, back), shrine.position, back)
    const second = advance(resent, resent.scouts[0].arriveAt).scoutReports[0]
    expect(second.kind === 'scout' && second.found).toEqual({ places: [], encampments: [] })
  })

  it('espionner une cité : il faut le Château des attaques, et ce qu’a vu l’éclaireur arrive avec lui', () => {
    expect(checkSpy(richGame(RELAY), ENEMY)).toEqual({
      ok: false,
      reason: `Il faut le Château niveau ${SPY_CASTLE_LEVEL} pour espionner un autre joueur`,
    })
    expect(checkSpy(richGame({ castle: SPY_CASTLE_LEVEL }), ENEMY)).toEqual({
      ok: false,
      reason: 'Construis d’abord le Relais des éclaireurs',
    })
    const game = richGame(SPY_READY)
    expect(checkSpy(game, ENEMY).ok).toBe(true)
    expect(checkSpy(game, CITY)).toEqual({ ok: false, reason: 'C’est ta propre cité' })
    expect(checkSpyTarget(richGame({ castle: SPY_CASTLE_LEVEL - 1 }), T0).ok).toBe(false)
    expect(checkSpyTarget(richGame({ castle: SPY_CASTLE_LEVEL }), T0).ok).toBe(true)
    const sent = startSpying(game, ORDER, T0)
    const scout = sent.scouts[0]
    expect(scout).toMatchObject({ spy: ORDER.id, target: ORDER.target, place: ENEMY, result: null })
    // Tant que le serveur n'a rien écrit, il attend là-bas : ni rapport, ni objectif.
    const waiting = advance(sent, scout.arriveAt + 100)
    expect(waiting.scoutReports).toEqual([])
    expect(waiting.stats.scouted).toBe(0)
    // Le serveur regarde la cité à son arrivée, et l'écrit dans la partie telle qu'elle était enregistrée.
    const target = {
      ...withDragon(richGame({ castle: SPY_CASTLE_LEVEL, walls: 4, dragonRoost: 3 }, { warrior: 120, archer: 30 }), 3),
      city: { ...ENEMY },
    }
    const there = advance(target, scout.arriveAt)
    const seen = spyCity(there, scout.arriveAt)
    expect(seen).toEqual({
      type: 'city',
      castle: SPY_CASTLE_LEVEL,
      troops: armyOf({ warrior: 120, archer: 30 }),
      wounded: 0,
      guards: wallGuards(there),
      walls: 4,
      condition: { walls: 100, garrison: 100 },
      dragon: { level: 3, nature: 'storm' },
      armiesOut: 0,
      plunder: warPlunder(there, Infinity),
      shieldUntil: 0,
      power: spiedPower(there, scout.arriveAt),
    })
    const told = advance(withSpyResult(sent, ORDER.id, seen), scout.arriveAt)
    expect(told.scoutReports[0]).toMatchObject({ kind: 'scout', id: scout.id, at: scout.arriveAt, target: ORDER.target, result: seen })
    expect(told.stats.scouted).toBe(1)
    // Les rapports les plus anciens s'effacent.
    expect(MAX_SCOUT_REPORTS).toBeGreaterThan(1)
  })

  it('espionner un poste : sa garnison, et ce qu’endure encore un fort', () => {
    const posted = placeArmy(startMarch(richGame({}, { warrior: 40 }), toPoint(nearCity(300)), armyOf({ warrior: 40 }), T0), nearCity(300))
    const seen = spyPost([{ state: posted, army: posted.armies[0].id, player: MORGANE }], 4)
    expect(seen).toEqual({
      type: 'post',
      armies: [
        { player: MORGANE, troops: armyOf({ warrior: 40 }), hero: null, dragon: false, power: troopsPower(armyOf({ warrior: 40 })) },
      ],
      hits: 4,
    })
    expect(spyPost([], null)).toEqual({ type: 'post', armies: [], hits: null })
  })

  it('un espion repéré : le joueur espionné l’apprend à l’heure de son passage', () => {
    const notice = { id: 31, at: T0 + 60_500, spy: ARTHUR }
    const game = withSpotted(richGame(), notice)
    expect(advance(game, notice.at - 1).scoutReports).toEqual([])
    const told = advance(game, notice.at)
    expect(told.scoutReports[0]).toEqual({ kind: 'spied', id: 31, at: notice.at, spy: ARTHUR })
    expect(told.spotted).toEqual([])
  })

  it('une cité qui change de place voit ses nouveaux alentours, garde ce qu’elle avait exploré, et ses éclaireurs la rejoignent', () => {
    const away = GEOGRAPHY.starts.find((start) => distance(start, CITY) > 3 * CITY_SIGHT)!
    const sent = sendScout(richGame(RELAY), FAR, T0)
    const moved = relocateCity(sent, away)
    expect(moved.scouts).toEqual([])
    expect(isExplored(moved.explored, CITY)).toBe(true)
    expect(isExplored(moved.explored, away)).toBe(true)
  })

  it('d’un saut ou seconde par seconde, la brume se lève de même', () => {
    const out = quiet(startMarch(sendScout(richGame(RELAY, { warrior: 20 }), FAR, T0), toPoint(FAR), armyOf({ warrior: 20 }), T0))
    const end = out.scouts[0].arriveAt + 2000
    const jump = advance(out, end)
    let step = out
    for (let t = T0 + 1000; t <= end; t += 1000) step = advance(step, t)
    expectSameGame(jump, advance(step, end))
    expect(jump.explored).not.toBe(out.explored)
  })
})
