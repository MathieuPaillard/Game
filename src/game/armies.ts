// Les armées dehors : combien, à quelle vitesse, par quel chemin (le relief, et les portes des grands campements), ce
// qu'elles portent, leur vie, et où en sont celles que les bandes laissent passer (marches de guerre, garnisons).

import {
  DRAGON_SOLO_LOAD,
  DRAGON_SOLO_SPEED,
  MARCH_SPEED,
  NODE_KINDS,
  RESOURCE_IDS,
  UNIT_IDS,
  WORLD,
  RANK_COST,
  REST_STYLES,
  type Army,
  type HeroId,
  type Point,
  type ResourceId,
  type Resources,
} from './config.ts'
import { ENCAMPMENTS, GEOGRAPHY, MOUNTAINS } from './geography.ts'
import { getPlace } from './holy.ts'
import type { FieldArmy, GameState, GuildPost, ResourceNode, Target, WarMarch, WarPlayer } from './state.ts'
import { findRoute, routeLength, type Polygon } from './terrain.ts'
import { of } from './words.ts'
import { armySize, distance, getUnit, SECOND, trialBoost, addArmies, soloDragon } from './basics.ts'
import { dragonLevel, spellBonus, techBonus } from './city.ts'
import { heroBonus } from './heroes.ts'

// --- Les armées dehors : on les envoie, puis on leur donne des ordres ---

/** Nombre d'armées qui peuvent être dehors en même temps : 1, plus l'État-major (la recherche `command`). */
export function maxArmies(state: GameState): number {
  return 1 + techBonus(state, 'armies')
}

/** Les armées dehors qui comptent parmi celles-là : toutes, sauf celles d'un ralliement (rallies.ts). */
export const soloArmies = (state: GameState): FieldArmy[] => state.armies.filter((army) => army.rally === null && !army.war?.rally)

/** Ces deux cibles sont-elles la même ? */
export function sameTarget(a: Target, b: Target): boolean {
  switch (a.type) {
    case 'point':
      return b.type === 'point' && a.x === b.x && a.y === b.y
    case 'camp':
      return b.type === 'camp' && a.camp === b.camp
    case 'band':
      return b.type === 'band' && a.band === b.band
    case 'node':
      return b.type === 'node' && a.node === b.node
    case 'place':
      return b.type === 'place' && a.place === b.place
    case 'city':
      return b.type === 'city'
  }
}

/** L'armée qui récolte ce gisement, ou qui est en route pour le faire. */
export function nodeGatherer(state: GameState, nodeId: number): FieldArmy | undefined {
  return state.armies.find((army) => army.order?.type === 'node' && army.order.node === nodeId)
}

/** Une de tes armées vise-t-elle cette cible, maintenant ou plus tard dans son plan ? */
export function isAimed(state: GameState, target: Target): boolean {
  return state.armies.some((army) => [...(army.order ? [army.order] : []), ...army.plan].some((step) => sameTarget(step, target)))
}

/**
 * L'ordre en cours est fini : l'armée passe à l'étape suivante de son plan, ou attend sur place. Un gisement qu'une autre
 * de tes armées récolte est sauté ; une cible disparue ou hors d'atteinte le sera à la seconde suivante (stepArmy).
 */
export function nextStep(state: GameState, army: FieldArmy): FieldArmy {
  const free = army.plan.findIndex((step) => step.type !== 'node' || !nodeGatherer(state, step.node))
  if (free < 0) return { ...army, order: null, plan: [], status: 'idle' }
  return { ...army, order: army.plan[free], plan: army.plan.slice(free + 1), status: 'marching' }
}

/** Un autre joueur (`by`) a pris ce gisement avant cette armée : elle le retient, et passe à la suite de son plan, ou attend sur place. */
export function outrunAt(state: GameState, army: FieldArmy, node: ResourceNode, by: WarPlayer, at: number): FieldArmy {
  return { ...nextStep(state, army), outrun: { at, by, resource: node.resource } }
}

/** Vitesse de marche d'une armée, en unités de carte par seconde : la Marche forcée, son héros et les sorts l'augmentent. `flying` : le dragon, seul. */
export function marchSpeed(state: GameState, hero: HeroId | null = null, flying = false): number {
  const bonus = techBonus(state, 'marchSpeed') + heroBonus(state, hero, 'marchSpeed') + spellBonus(state, 'marchSpeed')
  return (MARCH_SPEED * (flying ? DRAGON_SOLO_SPEED : 1)) / (1 - bonus)
}

/** La vitesse de cette armée : celle de son héros, ou celle du dragon qui vole seul. */
export function armySpeed(state: GameState, army: FieldArmy): number {
  return marchSpeed(state, army.hero, soloDragon(army))
}

/** Durée (en millisecondes) d'une marche de `from` à `to`, montagnes contournées, avec ce héros à sa tête ; `flying` : pour le dragon seul, tout droit. */
export function marchDuration(state: GameState, from: Point, to: Point, hero: HeroId | null = null, flying = false): number {
  const route = routeBetween(state, from, to, flying)
  return Math.round(((route ? routeLength(route) : distance(from, to)) / marchSpeed(state, hero, flying)) * SECOND)
}

/** Une armée entièrement vaincue à cette place : on ramène tous ses blessés à la cité, le temps d'une marche. */
export function carryHome(state: GameState, wounded: Army, from: Point, at: number): GameState {
  if (armySize(wounded) === 0) return state
  const arriveAt = at + marchDuration(state, from, state.city)
  return { ...state, stretchers: [...state.stretchers, { troops: { ...wounded }, arriveAt }] }
}

// --- Le relief : les montagnes, et les portes des grands campements ---

// Les montagnes et les portes fermées : un tableau par ensemble de portes fermées, gardé (les montagnes y
// sont rangées par cases une fois pour toutes), et les portes fermées seules, pour les chemins.
const OBSTACLES = new Map<string, { obstacles: Polygon[]; gates: Polygon[] }>()

/** Les montagnes et toutes les portes : aucune armée ne peut s'y arrêter. */
export const WALLS: Polygon[] = [...MOUNTAINS, ...ENCAMPMENTS.map((def) => def.gate)]

/** Les portes fermées pour une armée partie de `from` (une armée au-delà d'une porte peut toujours revenir : elle s'ouvre de ce côté). */
function closedFrom(state: GameState, from: Point): { obstacles: Polygon[]; gates: Polygon[] } {
  const closed = ENCAMPMENTS.filter((def) => !state.encampments[def.id]?.gateOpen && !def.beyond(from))
  const key = closed.map((def) => def.id).join(' ')
  let set = OBSTACLES.get(key)
  if (!set) {
    const gates = closed.map((def) => def.gate)
    set = { obstacles: [...MOUNTAINS, ...gates], gates }
    OBSTACLES.set(key, set)
  }
  return set
}

/**
 * Ce qui barre le chemin d'une armée partie de `from` : les montagnes, et les portes des grands
 * campements tant qu'elles sont fermées. Une armée qui se trouve au-delà d'une porte peut toujours
 * revenir : la porte s'ouvre de ce côté.
 */
export function obstaclesFrom(state: GameState, from: Point): Polygon[] {
  return closedFrom(state, from).obstacles
}

/**
 * Le chemin de `from` à `to`, qui contourne les montagnes : [from, …détours, to], ou null si rien n'y
 * mène. Les détours passent par les coins des montagnes, calculés une fois pour toutes ; les portes
 * fermées barrent seulement les passages qu'elles ferment. `flying` : le dragon, seul, vole droit
 * par-dessus les montagnes, mais pas là où une porte fermée lui barre le ciel (flightBetween).
 */
export function routeBetween(state: GameState, from: Point, to: Point, flying = false): Point[] | null {
  if (flying) return flightBetween(state, from, to)
  return findRoute(from, to, MOUNTAINS, WORLD, closedFrom(state, from).gates)
}

// --- Le vol du dragon seul ---
//
// Il survole les montagnes et les rivières. Mais la porte fermée d'un grand campement ferme aussi le ciel au-dessus des murs
// de son enceinte : il y entre et en sort par l'entrée, comme une armée. Et tant qu'aucune porte d'une barrière n'est
// ouverte, il ne passe pas au-dessus de ses montagnes : la zone qu'elle garde lui est fermée. De l'autre côté, les portes
// s'ouvrent : il peut toujours revenir.

export const SKY_CLOSED = 'Une vieille magie ferme le ciel de ce campement : ouvre d’abord sa porte'

// Ce que le dragon contourne : un tableau par ensemble de murs et de barrières fermés, gardé (findRoute y range ses coins).
const SKIES = new Map<string, Polygon[]>()
const MAX_SKIES = 64

/** Le chemin du dragon seul : tout droit, ou en contournant ce que les portes fermées lui ferment ; null si rien n'y mène. */
function flightBetween(state: GameState, from: Point, to: Point): Point[] | null {
  const shut = ENCAMPMENTS.flatMap((def, i) => (state.encampments[def.id]?.gateOpen ? [] : [i]))
  const closed = ENCAMPMENTS.filter((def, i) => shut.includes(i) && !def.beyond(from))
  const guarded = GEOGRAPHY.chains.flatMap((_, barrier) =>
    ENCAMPMENTS.every((def) => def.barrier !== barrier || closed.includes(def)) ? [barrier] : [],
  )
  const key = `${shut.join(' ')}/${guarded.join(' ')}`
  let sky = SKIES.get(key)
  if (!sky) {
    sky = [...shut.flatMap((i) => GEOGRAPHY.walls[i]), ...guarded.flatMap((barrier) => GEOGRAPHY.chains[barrier])]
    if (SKIES.size >= MAX_SKIES) SKIES.clear()
    SKIES.set(key, sky)
  }
  return findRoute(from, to, sky, WORLD, closedFrom(state, from).gates)
}

// --- Ce qu'une armée porte, et sa vie ---

/** Ce qui donne plus de vie aux troupes d'une armée : l'Endurance, son héros, les sorts (et le mode d'essai). Les armures de la Forge, qui changent d'une famille à l'autre, s'y ajoutent (gearHealth). */
export function armyHealthFactor(state: GameState, hero: HeroId | null): number {
  return (1 + techBonus(state, 'health') + heroBonus(state, hero, 'health') + spellBonus(state, 'health')) * trialBoost(state)
}

/** Ce qu'une armée peut porter : le butin et la récolte. Son héros peut l'augmenter. */
export function carryCapacity(state: GameState, troops: Army, hero: HeroId | null = null): number {
  const base = UNIT_IDS.reduce((sum, id) => sum + troops[id] * getUnit(id).load, 0)
  return base * (1 + heroBonus(state, hero, 'load') + techBonus(state, 'load'))
}

/** Ce que porte le dragon quand il part seul, selon son niveau. */
export function soloLoad(state: GameState): number {
  return DRAGON_SOLO_LOAD * dragonLevel(state)
}

/** Combien de bandages demande une troupe : un au premier rang, puis davantage, comme grandit son coût. */
export const bandagesOf = (rank: number): number => Math.round(RANK_COST ** (rank - 1))

/** Les bandages qu'il faut pour relever toutes ces troupes. */
export function bandagesFor(troops: Army): number {
  return UNIT_IDS.reduce((sum, id) => sum + troops[id] * bandagesOf(getUnit(id).rank), 0)
}

/**
 * Ce que peut porter cette armée avec ces troupes debout (les siennes, ou les survivants d'une bataille) : moins, tant
 * qu'elle porte plus de bandages qu'il n'en faudrait pour la relever tout entière (RestStyle.burden). Le dragon parti seul
 * ne porte que ce que tiennent ses griffes.
 */
export function armyCapacity(state: GameState, army: FieldArmy, troops: Army = army.troops): number {
  if (soloDragon(army)) return soloLoad(state)
  const { burden } = REST_STYLES[state.race]
  const laden = burden > 0 && army.supplies.bandages > bandagesFor(addArmies(army.troops, army.wounded))
  return carryCapacity(state, troops, army.hero) * (laden ? 1 - burden : 1)
}

/** Ce qu'une armée récolte par seconde sur un gisement de cette ressource. */
export function gatherRate(state: GameState, troops: Army, resource: ResourceId, hero: HeroId | null = null): number {
  return (
    armySize(troops) *
    NODE_KINDS[resource].gatherRate *
    (1 + heroBonus(state, hero, 'gatherSpeed') + techBonus(state, 'gather') + spellBonus(state, 'gather'))
  )
}

/** Ce qu'une armée porte déjà. */
export function loadSize(load: Partial<Resources>): number {
  return RESOURCE_IDS.reduce((sum, id) => sum + (load[id] ?? 0), 0)
}

/** Ce qu'une armée emporte d'un butin quand elle n'a de place que pour `room` ressources : un peu de chaque. */
export function fitLoad(loot: Partial<Resources>, room: number): Partial<Resources> {
  const size = loadSize(loot)
  if (size <= room) return { ...loot }
  const share = Math.max(0, room) / size
  const taken: Partial<Resources> = {}
  for (const id of RESOURCE_IDS) {
    const amount = Math.floor((loot[id] ?? 0) * share + 1e-9)
    if (amount > 0) taken[id] = amount
  }
  return taken
}

export function mergeLoot(a: Partial<Resources>, b: Partial<Resources>): Partial<Resources> {
  const total: Partial<Resources> = { ...a }
  for (const id of RESOURCE_IDS) if (b[id]) total[id] = (total[id] ?? 0) + (b[id] ?? 0)
  return total
}

// --- Ce que vise une marche, en quelques mots ---

/** Le poste d'une guilde, en quelques mots : « la tour de [LYS] », « le fort de [LYS] », ou le nom du lieu saint. */
export function postText(target: GuildPost): string {
  const { post, guild } = target
  if (post.type === 'place') return getPlace(post.place)?.name ?? 'un lieu saint'
  return `${post.kind === 'fort' ? 'le fort' : 'la tour'} de [${guild.tag}]`
}

/** Ce que vise une marche de guerre, en quelques mots : « la cité de Morgane », « la tour de [LYS] »… */
export function warGoalText(war: Pick<WarMarch, 'target' | 'post' | 'prey'>): string {
  if (war.post) {
    return war.post.post.type === 'place' ? `la garnison de [${war.post.guild.tag}] (${postText(war.post)})` : postText(war.post)
  }
  if (war.prey) return `l’armée ${of(war.target?.name ?? 'un autre joueur')}`
  return `la cité ${of(war.target?.name ?? 'un autre joueur')}`
}
