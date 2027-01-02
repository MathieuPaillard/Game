// Les monstres : le niveau et la taille des bandes, des camps et des raids, la ronde des patrouilles, et ce que vaut
// chaque adversaire (ses défenseurs, son butin).

import {
  BAND_AGGRO_MAX_LEVEL,
  BAND_AGGRO_PER_LEVEL,
  BAND_AGGRO_RADIUS,
  BAND_GROWTH,
  BAND_KINDS,
  BAND_LOOT_GROWTH,
  BAND_SIZE,
  BAND_TIER_LEVELS,
  BOSS_SPEED,
  CAMP_LOOT,
  CAMP_STRENGTH,
  GUARDIANS_CASTLE,
  INVASION_LOOT,
  LEVEL_CASTLES,
  MAX_BAND_LEVEL,
  MONSTER_CASTLE_POWER,
  MONSTER_COUNT_SCALE,
  MONSTER_GROWTH_MAX_CASTLE,
  NODE_GROWTH,
  NODE_KINDS,
  NODE_LEVEL_SPAN,
  PATROL_RADIUS,
  PATROL_SPEED,
  RAID_CASTLE_LEVEL,
  RAID_LEVEL_EVERY,
  RAID_SIZE,
  RAID_SPEED,
  RAID_TOUGHER,
  RANK_STEP,
  RESOURCE_IDS,
  TERRAIN_NODE_SHARE,
  TERRAINS,
  type BandKindId,
  type CampKindId,
  type Point,
  type ResourceId,
  type Resources,
} from './config.ts'
import { bossTrail, levelOf, regionAt, type Place } from './geography.ts'
import { getPlace, guardianCamp, placeKind } from './holy.ts'
import type { Band, Camp, Foe, GameState, Monsters } from './state.ts'
import { along, bossOf, distance, distanceToSegment, getBandKind, getCampKind, SECOND } from './basics.ts'
import { levelScale, rankOfLevel } from './city.ts'

// --- Ce que vaut un adversaire : ses défenseurs, son butin ---

/** Tout le butin que laisse un adversaire vaincu : un camp, une bande ou un raid (un piège n'en laisse aucun). */
export function foeLoot(foe: Foe): Partial<Resources> {
  // (Ce qu'on gagne contre un autre joueur est son pillage : voir warPlunder.)
  if (foe.type === 'trap' || foe.type === 'player' || foe.type === 'post') return {}
  if (foe.type === 'camp') return campLoot(foe.kind, foe.growth)
  if (foe.type === 'place') {
    const place = getPlace(foe.place)
    return place ? campLoot(guardianCamp(place), foe.growth) : {}
  }
  if (foe.raid) return raidLoot(foe.kind, foe.level)
  // Un envahisseur porte deux fois plus de butin qu'une bande.
  return foe.invasion ? scaled(bandLoot(foe.kind, foe.level), INVASION_LOOT) : bandLoot(foe.kind, foe.level)
}

/** Ce camp, tel qu'il apparaît dans une bataille et ses rapports. */
export function campFoe(camp: Camp): Foe {
  return { type: 'camp', camp: camp.id, kind: camp.kind, growth: camp.growth }
}

/**
 * La croissance d'une compagnie de gardiens de ce lieu saint, la même pour tous : à la mesure d'une cité du Château
 * GUARDIANS_CASTLE, fois la force de la sorte du lieu.
 */
export function placeGrowth(place: Place): number {
  return cityBandGrowth(GUARDIANS_CASTLE) * placeKind(place).strength
}

/** Les défenseurs d'une compagnie de gardiens : ceux du camp du niveau du lieu, autant de fois que le veut sa croissance. */
export function placeDefenders(place: Place, growth: number): Monsters {
  return scaled(getCampKind(guardianCamp(place)).defenders, growth)
}

/** Une compagnie des gardiens de ce lieu saint, telle qu'elle apparaît dans une bataille. */
export function placeFoe(place: Place): Foe {
  return { type: 'place', place: place.id, growth: placeGrowth(place) }
}

// --- Les bandes de monstres ---

/** Le plus haut palier des bandes. */
const TOP_TIER = Math.max(...BAND_KINDS.map((kind) => kind.tier))

/**
 * Le palier d'une bande du niveau que voit le joueur, et son niveau dans ce palier (le contraire de
 * `foeLevel`) : 1 à 5 au palier I, puis BAND_TIER_LEVELS de plus par palier (7 : le palier II, niveau 3).
 */
export function bandTierLevel(level: number): { tier: number; level: number } {
  const tier = level <= MAX_BAND_LEVEL ? 1 : Math.min(TOP_TIER, Math.ceil((level - MAX_BAND_LEVEL) / BAND_TIER_LEVELS) + 1)
  return { tier, level: level - BAND_TIER_LEVELS * (tier - 1) }
}

/** Le niveau d'un gisement à cet endroit : un de plus tous les NODE_LEVEL_SPAN niveaux des monstres. */
export function nodeLevelAt(point: Point): number {
  return 1 + Math.floor((levelOf(point) - 1) / NODE_LEVEL_SPAN)
}

/** Ce que contient un gisement neuf, selon sa ressource et son niveau. */
export function nodeAmount(resource: ResourceId, level: number): number {
  return Math.round(NODE_KINDS[resource].amount * NODE_GROWTH ** (level - 1))
}

/**
 * La ressource d'un nouveau gisement, d'après un tirage entre 0 et 1 : celle du terrain de sa région
 * pour TERRAIN_NODE_SHARE des tirages, n'importe laquelle pour les autres.
 */
export function nodeResource(point: Point, draw: number): ResourceId {
  const terrain = TERRAINS.find((def) => def.id === regionAt(point)?.region.terrain)
  if (terrain && draw < TERRAIN_NODE_SHARE) return terrain.resource
  const rest = terrain ? (draw - TERRAIN_NODE_SHARE) / (1 - TERRAIN_NODE_SHARE) : draw
  return RESOURCE_IDS[Math.min(RESOURCE_IDS.length - 1, Math.floor(rest * RESOURCE_IDS.length))]
}

/**
 * Le niveau d'une bande tel que le voit le joueur : son niveau, plus BAND_TIER_LEVELS par palier
 * au-dessus du premier (une bande du palier II de niveau 1 se montre au niveau 5, comme une bande du
 * palier I de niveau 5, qu'elle vaut à peu près).
 */
export function foeLevel(kind: BandKindId, level: number): number {
  return level + BAND_TIER_LEVELS * (getBandKind(kind).tier - 1)
}

/** Le palier des monstres que la cité attire : celui de son Château (le palier II du Château 11 au 20…). */
export function castleTier(state: GameState): number {
  return rankOfLevel(state.levels.castle)
}

/** Le rayon de la zone d'aggro d'une bande, en unités de carte : il grandit avec son niveau. */
export function aggroRadius(level: number): number {
  return BAND_AGGRO_RADIUS + BAND_AGGRO_PER_LEVEL * (Math.min(level, BAND_AGGRO_MAX_LEVEL) - 1)
}

/** Cette bande prend-elle en chasse les armées qu'elle voit ? Les chefs gardent leur place, les raids leur route, et un boss ne s'en prend à personne. */
export function canChase(band: Band): boolean {
  // (Celle qui a affaire à un autre joueur ne s'occupe que de lui.)
  return !band.raid && !band.still && !band.taken && !bossOf(band.kind)
}

/** Sortie d'une bataille, cette bande se regroupe-t-elle encore ? (Elle n'attaque ni ne poursuit personne.) */
export function regrouping(band: Band, at: number): boolean {
  return band.regroupUntil !== null && at < band.regroupUntil
}

/** Les monstres d'une bande au complet, selon sa sorte et son niveau. */
export function bandMonsters(kind: BandKindId, level: number): Monsters {
  return scaled(getBandKind(kind).monsters, bossOf(kind) ? 1 : BAND_GROWTH ** (level - 1))
}

/**
 * Combien de fois plus de monstres une cité de ce Château trouve autour d'elle qu'au Château 1 (MONSTER_CASTLE_POWER),
 * jusqu'au Château MONSTER_GROWTH_MAX_CASTLE.
 */
export function monsterGrowth(castle: number): number {
  return levelScale(Math.min(castle, MONSTER_GROWTH_MAX_CASTLE), MONSTER_CASTLE_POWER)
}

/**
 * Combien de fois plus de monstres que leur sorte et leur niveau comptent les monstres qui viennent autour de
 * cette cité : MONSTER_COUNT_SCALE, et la croissance de la cité.
 */
function cityMonsterGrowth(state: GameState): number {
  return MONSTER_COUNT_SCALE * monsterGrowth(state.levels.castle)
}

/** Combien de fois plus de monstres compterait une bande de niveau 1 à la mesure d'une cité de ce Château. */
export function cityBandGrowth(castle: number): number {
  return BAND_SIZE * MONSTER_COUNT_SCALE * monsterGrowth(castle)
}

/**
 * Combien de fois plus de monstres que leur sorte et leur niveau comptent les bandes de ce niveau (celui que voit le
 * joueur), pour tous les joueurs : voir LEVEL_CASTLES. (La croissance d'un niveau à l'autre, BAND_GROWTH, y est déjà
 * comptée au premier palier : on la retire, comme pour un raid.)
 */
export function bandGrowth(level: number): number {
  if (level > LEVEL_CASTLES.length) return cityBandGrowth(MONSTER_GROWTH_MAX_CASTLE)
  return cityBandGrowth(LEVEL_CASTLES[level - 1]) / BAND_GROWTH ** (level - 1)
}

/** Combien de fois plus de défenseurs que sa sorte compte un camp de cette sorte : CAMP_STRENGTH fois la croissance des bandes de son niveau. */
export function campGrowth(kind: CampKindId): number {
  return CAMP_STRENGTH * bandGrowth(getCampKind(kind).level)
}

/** La croissance d'un camp de niveau 1, à la mesure d'une cité au Château 1. */
export const CAMP_BASE_GROWTH = CAMP_STRENGTH * BAND_SIZE * MONSTER_COUNT_SCALE

/** Les défenseurs d'un camp : ceux de sa sorte, autant de fois plus que le veut sa croissance. */
export function campDefenders(camp: { kind: CampKindId; growth: number }): Monsters {
  return scaled(getCampKind(camp.kind).defenders, camp.growth)
}

/**
 * Le butin d'un camp : CAMP_LOOT fois celui de sa sorte à la croissance d'un camp de niveau 1, et davantage avec sa
 * croissance, comme ses défenseurs.
 */
export function campLoot(kind: CampKindId, growth: number): Partial<Resources> {
  return scaled(getCampKind(kind).loot, (CAMP_LOOT * growth) / CAMP_BASE_GROWTH)
}

/** Combien de fois plus de monstres compte un raid, contre la défense d'une cité en bon état (RAID_TOUGHER) ; 1 pour un débutant. */
export function raidToughness(castle: number): number {
  const { from, to, most } = RAID_TOUGHER
  return 1 + most * Math.min(1, Math.max(0, (castle - from) / (to - from)))
}

/**
 * Combien de fois plus de monstres que raidMonsters compte un raid de cette cité : il a RAID_SIZE fois les
 * monstres d'une bande de niveau 1 de son espèce, grandie avec la cité (sans BAND_SIZE, qui ne vaut que pour
 * les bandes qui patrouillent). Son niveau, qui suit déjà le Château, ne le fait pas grandir une seconde fois ;
 * seuls comptent les niveaux en plus du grand assaut.
 */
export function raidGrowth(state: GameState): number {
  return (cityMonsterGrowth(state) * raidToughness(state.levels.castle)) / BAND_GROWTH ** (raidLevel(state) - 1)
}

/** Les monstres d'une bande au complet, telle qu'elle est arrivée (selon sa taille, Band.growth). */
export function fullBand(band: Band): Monsters {
  return scaled(band.raid ? raidMonsters(band.kind, band.level) : bandMonsters(band.kind, band.level), band.growth)
}

/** Ce que rapporte la victoire sur une bande. */
export function bandLoot(kind: BandKindId, level: number): Partial<Resources> {
  return scaled(getBandKind(kind).loot, bossOf(kind) ? 1 : BAND_LOOT_GROWTH ** (level - 1))
}

export function scaled<K extends string>(base: Partial<Record<K, number>>, factor: number): Partial<Record<K, number>> {
  const result: Partial<Record<K, number>> = {}
  for (const [key, value] of Object.entries(base) as [K, number][]) {
    result[key] = Math.max(1, Math.round(value * factor))
  }
  return result
}

// La ronde d'une bande : un octogone autour de son repaire (0.7071 ≈ √2 / 2).
const LOOP_SHAPE: [number, number][] = [
  [0, -1],
  [0.7071, -0.7071],
  [1, 0],
  [0.7071, 0.7071],
  [0, 1],
  [-0.7071, 0.7071],
  [-1, 0],
  [-0.7071, -0.7071],
]

interface Patrol {
  loop: readonly Point[]
  length: number
}

// La ronde de chaque repaire. Un repaire ne bouge jamais (l'état ne se modifie pas) : on la calcule une fois, et elle
// disparaît de la mémoire avec lui.
const PATROLS = new WeakMap<Point, Patrol>()

/** La ronde d'une bande autour de son repaire : ses étapes, et sa longueur. */
export function patrolOf(home: Point): Patrol {
  let patrol = PATROLS.get(home)
  if (!patrol) {
    const loop = LOOP_SHAPE.map(([x, y]) => ({ x: home.x + x * PATROL_RADIUS, y: home.y + y * PATROL_RADIUS }))
    patrol = { loop, length: loop.reduce((sum, point, i) => sum + distance(point, loop[(i + 1) % loop.length]), 0) }
    PATROLS.set(home, patrol)
  }
  return patrol
}

const TRAILS = new Map<readonly Point[], Patrol>()

/** Le chemin d'une bande : sa ronde, ou pour un boss, celui où il rôde à sa guise (bossTrail). */
function pathOf(band: Band): Patrol {
  if (!bossOf(band.kind)) return patrolOf(band.home)
  const loop = bossTrail(band.home)
  let trail = TRAILS.get(loop)
  if (!trail) {
    trail = { loop, length: loop.reduce((sum, point, i) => sum + distance(point, loop[(i + 1) % loop.length]), 0) }
    if (TRAILS.size > 1000) TRAILS.clear()
    TRAILS.set(loop, trail)
  }
  return trail
}

/** La longueur du chemin où rôde un boss installé à cet endroit. */
export const trailLength = (home: Point): number =>
  bossTrail(home).reduce((sum, point, i, all) => sum + distance(point, all[(i + 1) % all.length]), 0)

/** Les étapes de la ronde d'une bande autour de son repaire. */
export function patrolLoop(home: Point): readonly Point[] {
  return patrolOf(home).loop
}

/** Au plus près, à quelle distance de `point` passe la ronde d'une bande dont le repaire est `home` ? */
export function patrolDistance(home: Point, point: Point): number {
  const loop = patrolLoop(home)
  return Math.min(...loop.map((from, i) => distanceToSegment(point, from, loop[(i + 1) % loop.length])))
}

/**
 * Le chemin parcouru par une bande à l'instant `at` : sur sa ronde, entre 0 et la longueur de la
 * ronde ; pour un raid, depuis son point de départ, jusqu'à la cité au plus.
 */
export function bandPhase(band: Band, at: number): number {
  if (band.raid) {
    const walked = band.since === null ? 0 : (RAID_SPEED * Math.max(0, at - band.since)) / SECOND
    return Math.min(raidLength(band), band.phase + walked)
  }
  const { length } = pathOf(band)
  if (length === 0) return 0
  const speed = bossOf(band.kind) ? BOSS_SPEED : PATROL_SPEED
  const walked = band.since === null ? 0 : (band.direction * speed * Math.max(0, at - band.since)) / SECOND
  return (((band.phase + walked) % length) + length) % length
}

/**
 * Où se trouve une bande à l'instant `at` : elle avance sur sa ronde (ou, pour un raid, vers la
 * cité), sauf pendant un combat ; ou bien elle a quitté sa ronde pour poursuivre une armée.
 */
export function bandPosition(band: Band, at: number): Point {
  if (band.taken) return { ...band.taken.position }
  if (band.chase) return { ...band.chase.position }
  if (band.still) return { ...band.home }
  if (band.raid) {
    const length = raidLength(band)
    return along(band.home, band.goal ?? band.home, length === 0 ? 1 : bandPhase(band, at) / length)
  }
  const { loop } = pathOf(band)
  let rest = bandPhase(band, at)
  for (let i = 0; i < loop.length; i++) {
    const from = loop[i]
    const to = loop[(i + 1) % loop.length]
    const side = distance(from, to)
    if (rest <= side) return along(from, to, side === 0 ? 0 : rest / side)
    rest -= side
  }
  return loop[0]
}

export function updateBand(state: GameState, band: Band): GameState {
  return { ...state, bands: state.bands.map((b) => (b.id === band.id ? band : b)) }
}

// --- La taille et le butin des raids ---

/**
 * Le niveau des raids qui visent la cité, dans le palier de son Château : il grandit avec le Château,
 * d'un niveau par niveau du Château au premier palier, puis d'un tous les RAID_LEVEL_EVERY niveaux.
 */
export function raidLevel(state: GameState): number {
  const castle = state.levels.castle
  const tier = castleTier(state)
  const level = tier === 1 ? castle - RAID_CASTLE_LEVEL + 1 : 1 + Math.floor((castle - RANK_STEP * (tier - 1) - 1) / RAID_LEVEL_EVERY)
  return Math.min(MAX_BAND_LEVEL, Math.max(1, level))
}

/** Les monstres d'un raid : plus nombreux que ceux d'une bande du même niveau. */
export function raidMonsters(kind: BandKindId, level: number): Monsters {
  return scaled(bandMonsters(kind, level), RAID_SIZE)
}

/** Ce que rapporte la victoire sur un raid : plus que sur une bande du même niveau. */
export function raidLoot(kind: BandKindId, level: number): Partial<Resources> {
  return scaled(bandLoot(kind, level), RAID_SIZE)
}

/** La longueur du chemin d'un raid, de son point de départ à la cité qu'il vise. */
export function raidLength(band: Band): number {
  return distance(band.home, band.goal ?? band.home)
}
