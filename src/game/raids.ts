// Les raids : quand ils partent et d'où, le grand assaut, leur arrivée aux portes de la cité, et la fin des invasions.

import {
  ASSAULT_LEVEL_BONUS,
  ASSAULT_RAIDS,
  BAND_KINDS,
  MAX_BAND_LEVEL,
  RAID_CASTLE_LEVEL,
  RAID_GATE_DISTANCE,
  RAID_INTERVAL_SECONDS,
  RAID_SPEED,
  SIEGE_WAIT_SECONDS,
  type BandKindDef,
  type BandKindId,
  type Point,
} from './config.ts'
import { assaultAfter } from './events.ts'
import { raidGatesAround } from './geography.ts'
import type { Band, GameState } from './state.ts'
import { armySize, distance, draws, getBand, SECOND } from './basics.ts'
import { raidsHeldUntil } from './city.ts'
import { aggroRadius, castleTier, raidGrowth, raidLength, raidLevel, raidMonsters, updateBand } from './monsters.ts'
import { isAimed } from './armies.ts'
import { fieldArmies, newBand, removeBand } from './spawns.ts'
import { bandFighting, bandRef, CITY_REF, engage, leave, siegeOf } from './melee.ts'

// --- Les raids : leur départ, leur marche, le grand assaut et les invasions ---

/** Quand un raid atteindra la cité s'il n'est pas arrêté en chemin (null : il se bat). */
export function raidArrival(band: Band): number | null {
  if (!band.raid || band.since === null) return null
  const left = Math.max(0, raidLength(band) - band.phase)
  return band.since + Math.ceil((left / RAID_SPEED) * SECOND)
}

/**
 * Un raid part d'un des points autour de la cité d'où rien ne la cache (`raidGatesAround`), tiré au
 * sort, et marche droit sur elle. Sa sorte est tirée parmi celles de son niveau, au palier du Château.
 * Il ne part jamais d'assez près d'une armée pour l'attaquer aussitôt, ni tant que la Brume d'oubli
 * cache la cité.
 */
export function spawnRaid(state: GameState, at: number): GameState {
  // Une brume cache la cité : le raid attendra qu'elle se lève.
  const veil = raidsHeldUntil(state)
  if (veil !== null && veil > at) return { ...state, nextRaidAt: veil }
  const level = raidLevel(state)
  const around = raidGatesAround(state.city)
  const far = around.filter((gate) => fieldArmies(state).every((army) => distance(gate, army.position) > aggroRadius(level)))
  const gates = far.length > 0 ? far : around
  const { values, seed } = draws(state.seed, 2)
  const gate = gates[Math.floor(values[0] * gates.length)]
  const kinds = raidKinds(state, level)
  const band = newRaid(state, state.nextId, kinds[Math.floor(values[1] * kinds.length)].id, level, gate, at)
  return {
    ...state,
    bands: [...state.bands, band],
    seed,
    nextId: state.nextId + 1,
    nextRaidAt: at + RAID_INTERVAL_SECONDS * SECOND,
  }
}

/** Les sortes de raids de ce niveau, au palier du Château. */
function raidKinds(state: GameState, level: number): BandKindDef[] {
  const tier = castleTier(state)
  return BAND_KINDS.filter((kind) => kind.tier === tier && kind.minLevel <= level)
}

/** Un raid de cette sorte et de ce niveau, qui part maintenant (`at`) de cette porte et marche droit sur la cité. */
function newRaid(state: GameState, id: number, kind: BandKindId, level: number, gate: Point, at: number): Band {
  const growth = raidGrowth(state)
  return { ...newBand(id, kind, level, gate, raidMonsters(kind, level), growth, at), raid: true, goal: { ...state.city } }
}

/** Le temps de marche d'un raid, de la plus lointaine de ses portes jusqu'à la cité. */
export const ASSAULT_MARCH = Math.ceil(RAID_GATE_DISTANCE / RAID_SPEED) * SECOND

/**
 * Le grand assaut de la semaine part : ASSAULT_RAIDS raids, d'un niveau de plus que les raids ordinaires,
 * marchent sur la cité depuis des portes bien réparties autour d'elle, pour l'atteindre tous ensemble à
 * l'heure annoncée (`state.assaultAt`). La Brume d'oubli ne le retient pas. Une cité trop petite pour
 * attirer les raids n'est pas attaquée. Le suivant est prévu la semaine d'après.
 */
export function launchAssault(state: GameState, at: number): GameState {
  const arrival = state.assaultAt
  const next: GameState = { ...state, assaultAt: assaultAfter(arrival) }
  if (state.levels.castle < RAID_CASTLE_LEVEL) return next
  const level = Math.min(MAX_BAND_LEVEL, raidLevel(state) + ASSAULT_LEVEL_BONUS)
  const gates = raidGatesAround(state.city)
  const kinds = raidKinds(state, level)
  const { values, seed } = draws(state.seed, 1 + ASSAULT_RAIDS)
  const first = Math.floor(values[0] * gates.length)
  const step = Math.max(1, Math.floor(gates.length / ASSAULT_RAIDS))
  const bands: Band[] = Array.from({ length: ASSAULT_RAIDS }, (_, k) => {
    const gate = gates[(first + k * step) % gates.length]
    const kind = kinds[Math.floor(values[1 + k] * kinds.length)].id
    // Chacun attend à sa porte, et se met en marche à temps pour arriver à l'heure annoncée.
    const since = arrival - Math.ceil((distance(gate, state.city) / RAID_SPEED) * SECOND)
    return { ...newRaid(state, state.nextId + k, kind, level, gate, at), since: Math.max(at, since), assault: true }
  })
  return { ...next, bands: [...next.bands, ...bands], seed, nextId: state.nextId + ASSAULT_RAIDS }
}

/** Quand un prochain raid pourra partir vers cette cité, grand assaut compris : d'ici là, il ne s'y passe rien que d'autres puissent voir. */
export function raidWakesAt(state: GameState): number {
  const castle = state.constructions.find((works) => works.building === 'castle')
  return Math.min(state.nextRaidAt ?? castle?.endsAt ?? Infinity, state.assaultAt - ASSAULT_MARCH)
}

/** Une bande d'invasion peut-elle s'en aller ? Pas pendant un combat, une poursuite, ni quand une armée marche sur elle. */
function canLeave(state: GameState, band: Band): boolean {
  return band.chase === null && !bandFighting(state, band.id) && !isAimed(state, { type: 'band', band: band.id })
}

/** Quand la prochaine bande d'invasion s'en ira (la fin de son invasion), ou null. */
export function invasionEndAt(state: GameState): number | null {
  const ends = state.bands.filter((band) => band.invasion && canLeave(state, band)).map((band) => band.invasion!.endsAt)
  return ends.length > 0 ? Math.min(...ends) : null
}

/** L'invasion est finie : ses envahisseurs encore là s'en vont (sauf ceux qui se battent, poursuivent, ou sont visés). */
export function endInvasions(state: GameState, at: number): GameState {
  let next = state
  for (const band of state.bands) {
    if (band.invasion && band.invasion.endsAt <= at && canLeave(next, band)) next = removeBand(next, band.id, at)
  }
  return next
}

/**
 * Un raid arrive aux portes : il attaque la cité. Les troupes présentes dans la cité se battent, mieux
 * protégées grâce aux Remparts, avec les gardes qui y veillent (et le dragon, s'il est dans son aire).
 * Un raid qui arrive pendant un siège s'y joint ; s'il n'y a plus de place autour de la cité, il
 * attend son tour aux portes. Une cité sans défenseur est pillée sans combat.
 */
export function startSiege(state: GameState, bandId: number, at: number): GameState {
  const band = getBand(state, bandId)
  if (!band) return state
  const atGates = updateBand(state, { ...band, phase: raidLength(band), since: at })
  const besieged = siegeOf(atGates)
  const next = engage(atGates, bandRef(bandId), CITY_REF, at)
  if (next === atGates) return updateBand(state, { ...band, phase: raidLength(band), since: at + SIEGE_WAIT_SECONDS * SECOND })
  if (besieged) return next
  const siege = siegeOf(next)
  const city = siege?.allies.find((ally) => ally.ref === CITY_REF)
  if (!siege || !city) return next
  const nobody = armySize(city.sent) === 0 && (city.siege?.guards ?? 0) === 0 && city.dragon === null
  return nobody ? leave(next, siege.id, CITY_REF, at, 'defeat') : next
}
