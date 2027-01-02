// Là où vivent bandes, camps et gisements : les zones d'activité autour de la cité et des armées, et ce qui fait venir
// ou partir une bande, un camp, ou la clef d'un grand campement.

import {
  ARMY_ACTIVITY_RADIUS,
  ARMY_BANDS,
  ARMY_CAMPS,
  ARMY_NODES,
  BAND_SPAWN_SECONDS,
  CAMP_SPAWN_SECONDS,
  CITY_ACTIVITY_RADIUS,
  CITY_CAMPS,
  MAX_BANDS,
  MAX_NODES,
  MONSTER_COUNT_SCALE,
  type BandKindId,
  type CampId,
  type EncampmentBandDef,
  type EncampmentId,
  type Point,
} from './config.ts'
import type { Band, FieldArmy, GameState, Monsters } from './state.ts'
import { distance, getBand, getEncampment, SECOND } from './basics.ts'
import { fullMana } from './mana.ts'
import { bandMonsters, scaled } from './monsters.ts'

// --- Les zones d'activité ---

/** Une partie de la carte autour du joueur, et ce qu'elle peut accueillir de bandes, de gisements et de camps. */
export interface ActivityArea {
  center: Point
  radius: number
  bands: number
  nodes: number
  camps: number
}

/**
 * Les zones d'activité : autour de la cité, et autour de chaque armée sortie qui s'en est éloignée.
 * Bandes, gisements et camps n'apparaissent que là, et disparaissent quand plus aucune ne les entoure.
 */
export function activityAreas(state: GameState): ActivityArea[] {
  const city: ActivityArea = { center: state.city, radius: CITY_ACTIVITY_RADIUS, bands: MAX_BANDS, nodes: MAX_NODES, camps: CITY_CAMPS }
  const far = fieldArmies(state).filter((army) => distance(army.position, state.city) > CITY_ACTIVITY_RADIUS)
  return [
    city,
    ...far.map((army) => ({
      center: army.position,
      radius: ARMY_ACTIVITY_RADIUS,
      bands: ARMY_BANDS,
      nodes: ARMY_NODES,
      camps: ARMY_CAMPS,
    })),
  ]
}

/** Cet endroit est-il dans une zone d'activité (à `margin` près) ? */
export function inActivity(areas: ActivityArea[], point: Point, margin = 0): boolean {
  return areas.some((area) => distance(area.center, point) <= area.radius + margin)
}

/** Cette armée est-elle dans le monde des bandes ? Pas en marche de guerre, ni en garnison, ni dans un ralliement, ni aux prises avec l'armée d'un autre joueur. */
export const inWorld = (army: FieldArmy): boolean => army.war === null && army.post === null && army.rally === null && !army.duel?.started

/**
 * Les armées dehors que le monde touche : toutes, sauf celles qui marchent sur une autre cité ou sur le poste d'une
 * autre guilde, et celles qui tiennent garnison ou s'y rendent (les bandes les laissent passer).
 */
export function fieldArmies(state: GameState): FieldArmy[] {
  return state.armies.filter(inWorld)
}

// --- Les bandes d'une zone, celles qui viennent et celles qui s'en vont ---

/** Les bandes qui font leur ronde dans cette zone d'activité. */
export function patrolsIn(state: GameState, area: ActivityArea): number {
  return state.bands.filter((band) => isPatrol(band) && distance(band.home, area.center) <= area.radius).length
}

/** Une bande de la carte, qui fait sa ronde : ni un raid, ni une bande d'un grand campement. */
export function isPatrol(band: Band): boolean {
  return !band.raid && band.encampment === null
}

/**
 * Une bande de cette sorte et de ce niveau qui apparaît à `home` à l'instant `at`, avec ces monstres (`base`, grandis
 * `growth` fois) et tout son mana : une patrouille au début de sa ronde, que chacun complète (un raid, une bande d'un
 * grand campement, une bande d'invasion).
 */
export function newBand(id: number, kind: BandKindId, level: number, home: Point, base: Monsters, growth: number, at: number): Band {
  return {
    id,
    kind,
    level,
    home: { ...home },
    monsters: scaled(base, growth),
    growth,
    phase: 0,
    since: at,
    direction: 1,
    raid: false,
    encampment: null,
    still: false,
    chase: null,
    regroupUntil: null,
    goal: null,
    mana: fullMana(at),
    invasion: null,
    assault: false,
  }
}

/**
 * Une bande vaincue disparaît. Si les zones d'activité étaient pleines, une autre bande viendra prendre
 * sa place, BAND_SPAWN_SECONDS plus tard (un raid, ou une bande d'un grand campement, ne libère aucun
 * repaire). `beaten` : un raid vaincu (et non reparti avec son pillage) ; en ligne, le serveur le dit à ceux qui l'aidaient
 * à le combattre, ou à la cité qu'il visait.
 */
export function removeBand(state: GameState, id: number, at: number, beaten = false): GameState {
  const band = getBand(state, id)
  const rest = { ...state, bands: state.bands.filter((other) => other.id !== id) }
  // Commune à tous : le serveur la retire de la carte des autres, et la remplacera.
  if (band && (!band.raid || beaten) && state.commonMonsters) return { ...rest, felled: [...state.felled, id] }
  if (!band || !isPatrol(band)) return rest
  const full = activityAreas(state).every((area) => patrolsIn(state, area) >= area.bands)
  return { ...rest, nextBandAt: full || state.nextBandAt === null ? at + BAND_SPAWN_SECONDS * SECOND : state.nextBandAt }
}

// --- Les bandes et la clef d'un grand campement ---

export function placeEncampmentBand(state: GameState, id: EncampmentId, def: EncampmentBandDef, at: number): GameState {
  const band: Band = {
    ...newBand(state.nextId, def.kind, def.level, def.home, bandMonsters(def.kind, def.level), MONSTER_COUNT_SCALE, at),
    encampment: id,
    still: def.still,
  }
  return { ...state, bands: [...state.bands, band], nextId: state.nextId + 1 }
}

/**
 * La clef d'un grand campement est perdue (son armée est tombée, ou l'a rapportée à la cité) : elle
 * retourne à son gardien, qui revient la garder. (Sauf si la porte est déjà ouverte, ou une armée porte
 * encore cette clef, ou son gardien est là.)
 */
export function returnKey(state: GameState, id: EncampmentId, at: number): GameState {
  const camp = state.encampments[id]
  // (En ligne, le serveur s'en charge : un autre joueur porte peut-être la clef.)
  if (!camp || camp.gateOpen || state.commonMonsters) return state
  if (state.armies.some((army) => army.keys.includes(id))) return state
  if (state.bands.some((band) => band.encampment === id && band.kind === 'keeper')) return state
  const keeper = getEncampment(id).bands.find((def) => def.kind === 'keeper')
  return keeper ? placeEncampmentBand(state, id, keeper, at) : state
}

/** Les clefs d'une armée qui n'est plus là retournent à leurs gardiens. */
export function returnKeys(state: GameState, keys: EncampmentId[], at: number): GameState {
  return keys.reduce((next, id) => returnKey(next, id, at), state)
}

// --- Les gisements d'une zone ---

/** Les gisements de cette zone d'activité (sans celui qu'un sort a fait pousser, qui vient en plus). */
export function nodesIn(state: GameState, area: ActivityArea): number {
  return state.nodes.filter((node) => node.sprung === undefined && distance(node.position, area.center) <= area.radius).length
}

// --- Les camps d'une zone, et ceux qui s'en vont ---

/** Le numéro d'un camp, dans son nom (`camp-57`). */
export function campNumber(id: CampId): number {
  return Number(id.slice('camp-'.length))
}

/** Les camps de cette zone d'activité. */
export function campsIn(state: GameState, area: ActivityArea): number {
  return state.camps.filter((camp) => distance(camp.position, area.center) <= area.radius).length
}

/**
 * Un camp vaincu disparaît. Si les zones d'activité étaient pleines, un autre camp s'installera ailleurs,
 * CAMP_SPAWN_SECONDS plus tard.
 */
export function removeCamp(state: GameState, id: CampId, at: number): GameState {
  if (state.commonMonsters) {
    return { ...state, camps: state.camps.filter((camp) => camp.id !== id), felled: [...state.felled, campNumber(id)] }
  }
  const full = activityAreas(state).every((area) => campsIn(state, area) >= area.camps)
  return {
    ...state,
    camps: state.camps.filter((camp) => camp.id !== id),
    nextCampAt: full || state.nextCampAt === null ? at + CAMP_SPAWN_SECONDS * SECOND : state.nextCampAt,
  }
}
