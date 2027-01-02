// Les éclaireurs et la brume de guerre : explorer, espionner, et ce qu'ils rapportent.

import {
  MAX_SCOUT_REPORTS,
  SCOUT_EXPLORE_RADIUS,
  SCOUT_LEVEL_STEP,
  SCOUT_SIGHT,
  SCOUT_SPEED,
  SCOUT_SPEED_PER_LEVEL,
  SPY_CASTLE_LEVEL,
  type EncampmentId,
  type Point,
} from './config.ts'
import { isExplored, reveal, revealRoute } from './fog.ts'
import { ENCAMPMENTS, GEOGRAPHY } from './geography.ts'
import type { PlaceId } from './holy.ts'
import type { Check, CitySpy, GameState, PostSpy, Scout, ScoutReport, ScoutTarget, SpiedArmy, SpyNotice, SpyResult } from './state.ts'
import { armyPower, spiedPower } from './power.ts'
import { routeLength, walk } from './terrain.ts'
import { armySize, distance, getArmy, SECOND } from './basics.ts'
import { conditionOf } from './condition.ts'
import { activeSpell, castleAt, dragonLevel, wallGuards } from './city.ts'
import { dragonAtHome } from './heroes.ts'
import { routeBetween } from './armies.ts'
import { checkGround } from './world.ts'
import { checkWarRoute, copyPost, journeyTo, warPlunder, warPosition, warWalked, type GarrisonFighter } from './wars.ts'

// --- Les éclaireurs et la brume de guerre ---
//
// La grande carte est sous la brume (fog.ts), sauf autour de la cité et là où ses armées et ses éclaireurs sont passés.
// Les éclaireurs partent du Relais des éclaireurs : les bandes les laissent passer, et leur place se lit à l'heure,
// comme une marche de guerre. Ils explorent un endroit (la brume s'y lève, et sur leur chemin), ou ils espionnent la
// cité d'un autre joueur, ou le poste d'une autre guilde. En ligne, le serveur note l'espionnage ; à l'arrivée de
// l'éclaireur, il regarde la cité (ou la garnison) telle qu'elle est, et écrit ce qu'il a vu dans la partie de celui
// qui l'a envoyé (withSpyResult), qui l'apprend à l'heure exacte ; le joueur espionné en est prévenu (withSpotted).

/** Les éclaireurs du Relais : un au niveau 1, puis un de plus tous les SCOUT_LEVEL_STEP niveaux ; aucun sans Relais. */
export function scoutCount(state: GameState): number {
  const level = state.levels.scoutRelay
  return level < 1 ? 0 : 1 + Math.floor((level - 1) / SCOUT_LEVEL_STEP)
}

/** Les éclaireurs au Relais, prêts à partir. */
export function freeScouts(state: GameState): number {
  return Math.max(0, scoutCount(state) - state.scouts.length)
}

/** La vitesse des éclaireurs, en unités de carte par seconde : chaque niveau du Relais au-dessus du premier les accélère. */
export function scoutSpeed(state: GameState): number {
  return SCOUT_SPEED * (1 + SCOUT_SPEED_PER_LEVEL * Math.max(0, state.levels.scoutRelay - 1))
}

/** Où se trouve un éclaireur à l'instant `at` : sur son chemin à l'aller, puis sur le même chemin au retour. */
export function scoutPosition(scout: Scout, at: number): Point {
  if (at <= scout.arriveAt) return warPosition(scout, at)
  const back = scout.returnAt - scout.arriveAt
  const share = back > 0 ? Math.min(1, (at - scout.arriveAt) / back) : 1
  return walk(scout.route, routeLength(scout.route) * (1 - share))
}

/**
 * La brume telle qu'elle est à l'instant `at` : celle de la partie, plus le chemin que ses éclaireurs en route ont déjà
 * parcouru (leur arrivée l'y inscrira pour de bon, avec l'endroit qu'ils explorent).
 */
export function exploredAt(state: GameState, at: number): string {
  let explored = state.explored
  for (const scout of state.scouts) {
    if (!scout.arrived) explored = revealRoute(explored, scout.route, SCOUT_SIGHT, warWalked(scout, at))
  }
  return explored
}

/** Cette place est-elle explorée à l'instant `at` ? Sinon, ni une armée ni un éclaireur ne peuvent la viser (une cité, un poste). */
export function checkExplored(state: GameState, place: Point, at: number): Check {
  if (isExplored(exploredAt(state, at), place)) return { ok: true }
  return { ok: false, reason: 'Cet endroit est encore sous la brume : explore-le d’abord' }
}

/** Un éclaireur peut-il partir ? Il faut le Relais, et un éclaireur qui ne soit pas déjà dehors. */
function checkScoutReady(state: GameState): Check {
  if (state.levels.scoutRelay < 1) return { ok: false, reason: 'Construis d’abord le Relais des éclaireurs' }
  if (freeScouts(state) > 0) return { ok: true }
  const count = scoutCount(state)
  return { ok: false, reason: count === 1 ? 'Ton éclaireur est déjà dehors' : `Tes ${count} éclaireurs sont déjà dehors` }
}

/** Un éclaireur peut-il aller explorer cet endroit ? Comme une armée, il contourne les montagnes. */
export function checkScout(state: GameState, place: Point): Check {
  const ready = checkScoutReady(state)
  if (!ready.ok) return ready
  const ground = checkGround(place, 'Aucun éclaireur')
  if (!ground.ok) return ground
  if (distance(place, state.city) < 1) return { ok: false, reason: 'C’est ta propre cité' }
  if (!routeBetween(state, state.city, place)) {
    return { ok: false, reason: 'Aucun chemin n’y mène : la porte d’un grand campement est fermée' }
  }
  return { ok: true }
}

/** Peut-on espionner d'autres joueurs ? Il faut le Château des attaques : avant, on n'espionne pas, et on n'est pas espionné. */
export function checkSpyReady(state: GameState): Check {
  if (state.levels.castle < SPY_CASTLE_LEVEL) {
    return { ok: false, reason: `Il faut le Château niveau ${SPY_CASTLE_LEVEL} pour espionner un autre joueur` }
  }
  return checkScoutReady(state)
}

/** Un éclaireur peut-il aller espionner cette place (la cité d'un autre joueur, un poste) ? */
export function checkSpy(state: GameState, place: Point): Check {
  const ready = checkSpyReady(state)
  if (!ready.ok) return ready
  return checkWarRoute(state, state.city, place)
}

/** Cette cité peut-elle être espionnée à l'instant `at` (même si sa partie est restée à une heure plus ancienne) ? Comme pour les attaques, son Château doit avoir atteint SPY_CASTLE_LEVEL. */
export function checkSpyTarget(state: GameState, at: number): Check {
  if (castleAt(state, at) < SPY_CASTLE_LEVEL) {
    return { ok: false, reason: `Cette cité est encore à l’abri : son Château n’a pas atteint le niveau ${SPY_CASTLE_LEVEL}` }
  }
  return { ok: true }
}

/** Un espionnage que le serveur vient de noter : son numéro, la cité ou le poste que l'éclaireur va voir, et sa place. */
export interface SpyOrder {
  id: number
  target: Exclude<ScoutTarget, { type: 'point' }>
  place: Point
}

export function copyScoutTarget(target: ScoutTarget): ScoutTarget {
  return target.type === 'post' ? { type: 'post', ...copyPost(target) } : { ...target }
}

/** Un éclaireur quitte le Relais vers cette place : il y arrive au milieu d'une seconde du monde, et rentre en autant de temps. */
export function scoutLeaves(state: GameState, target: ScoutTarget, spy: number | null, place: Point, now: number): GameState {
  const speed = scoutSpeed(state)
  const journey = journeyTo(state, state.city, place, speed, now)
  const scout: Scout = {
    id: state.nextId,
    target,
    spy,
    place: { ...place },
    ...journey,
    arrived: false,
    returnAt: journey.arriveAt + Math.round((routeLength(journey.route) / speed) * SECOND),
    result: null,
  }
  return { ...state, scouts: [...state.scouts, scout], nextId: state.nextId + 1 }
}

/**
 * Un éclaireur arrive : la brume de son chemin se lève (et celle de l'endroit, s'il l'explore), et il écrit son
 * rapport : ce qu'il a vu en espionnant, ou les lieux saints et les grands campements qu'il a découverts.
 */
export function scoutArrives(state: GameState, scoutId: number, at: number): GameState {
  const scout = state.scouts.find((entry) => entry.id === scoutId)
  if (!scout || scout.arrived) return state
  const before = state.explored
  let explored = revealRoute(before, scout.route, SCOUT_SIGHT)
  if (scout.target.type === 'point') explored = reveal(explored, scout.place, SCOUT_EXPLORE_RADIUS)
  const report: ScoutReport = {
    kind: 'scout',
    id: scout.id,
    at,
    target: copyScoutTarget(scout.target),
    place: { ...scout.place },
    result: scout.result,
    found: discovered(before, explored),
    // (Les boss sont communs à tous : le serveur dira ceux qu'il a étudiés.)
    ...(state.commonMonsters && scout.target.type === 'point' ? { bosses: null } : {}),
  }
  return {
    ...state,
    explored,
    scouts: state.scouts.map((entry) => (entry.id === scoutId ? { ...entry, arrived: true } : entry)),
    scoutReports: [report, ...state.scoutReports].slice(0, MAX_SCOUT_REPORTS),
    stats: { ...state.stats, scouted: state.stats.scouted + 1 },
  }
}

/** Les lieux saints et les grands campements sortis de la brume entre ces deux états de la brume. */
function discovered(before: string, after: string): { places: PlaceId[]; encampments: EncampmentId[] } {
  if (before === after) return { places: [], encampments: [] }
  const appears = (point: Point) => !isExplored(before, point) && isExplored(after, point)
  return {
    places: GEOGRAPHY.places.filter((place) => appears(place.position)).map((place) => place.id),
    encampments: ENCAMPMENTS.filter((def) => appears(def.center)).map((def) => def.id),
  }
}

/** Un éclaireur rentre au Relais : il peut repartir. */
export function scoutReturns(state: GameState, scoutId: number): GameState {
  return { ...state, scouts: state.scouts.filter((entry) => entry.id !== scoutId) }
}

/** Un espion d'un autre joueur, à l'heure de son passage : il rejoint les rapports d'éclaireurs. */
export function spotSpy(state: GameState, notice: SpyNotice): GameState {
  const report: ScoutReport = { kind: 'spied', id: notice.id, at: notice.at, spy: { ...notice.spy } }
  return {
    ...state,
    spotted: state.spotted.filter((entry) => entry.id !== notice.id),
    scoutReports: [report, ...state.scoutReports].slice(0, MAX_SCOUT_REPORTS),
  }
}

/** Ce qu'un éclaireur voit d'une cité, telle qu'elle est à l'instant `at` (le serveur l'a avancée jusque-là). */
export function spyCity(state: GameState, at: number): CitySpy {
  return {
    type: 'city',
    castle: state.levels.castle,
    troops: { ...state.troops },
    wounded: armySize(state.wounded),
    guards: wallGuards(state),
    walls: state.levels.walls,
    ...(activeSpell(state, 'golem') ? { golem: true as const } : {}),
    condition: { walls: conditionOf(state, 'walls', at), garrison: conditionOf(state, 'garrison', at) },
    dragon: dragonAtHome(state, at) ? { level: dragonLevel(state), nature: state.dragon?.nature ?? null } : null,
    armiesOut: state.armies.length,
    plunder: warPlunder(state, Infinity),
    shieldUntil: state.shieldUntil > at ? state.shieldUntil : 0,
    power: spiedPower(state, at),
  }
}

/** Ce qu'un éclaireur voit d'un poste : sa garnison (le serveur la rassemble à son arrivée, comme pour une attaque), et ce qu'endure encore un fort. */
export function spyPost(garrison: GarrisonFighter[], hits: number | null): PostSpy {
  const armies: SpiedArmy[] = []
  for (const entry of garrison) {
    const army = getArmy(entry.state, entry.army)
    if (!army) continue
    const { hero, dragon } = army
    armies.push({ player: { ...entry.player }, troops: { ...army.troops }, hero, dragon, power: armyPower(entry.state, army) })
  }
  return { type: 'post', armies, hits }
}

/** Le serveur écrit ce qu'a vu un éclaireur dans la partie de celui qui l'a envoyé, telle qu'elle était enregistrée. */
export function withSpyResult(state: GameState, spyId: number, result: SpyResult): GameState {
  return {
    ...state,
    scouts: state.scouts.map((scout) => (scout.spy === spyId && !scout.arrived ? { ...scout, result } : scout)),
  }
}

/** Le serveur inscrit l'espion d'un autre joueur dans la partie de la cité espionnée, telle qu'elle était enregistrée. */
export function withSpotted(state: GameState, notice: SpyNotice): GameState {
  const spotted = [...state.spotted.filter((entry) => entry.id !== notice.id), notice]
  return { ...state, spotted: spotted.sort((a, b) => a.at - b.at || a.id - b.id) }
}
