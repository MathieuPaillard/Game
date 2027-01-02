// Ce qu'un joueur voit des armées des autres : où elles sont, et le bout de chemin qu'elles vont faire. Chaque partie
// vit de son côté, et n'est enregistrée que lorsque son joueur y passe : on retient donc, à chaque enregistrement, et à
// chaque changement que voit le cœur du serveur (server/heart.ts), la trace de ses armées dehors (`armyTraces` : leur
// chemin et leurs heures), et c'est d'elle que le serveur tire, à tout instant, ce que les autres joueurs en voient (`sightArmy`), sans faire avancer cette partie.
// Un passant ne sait ni où va l'armée, ni ce qui la compose : le chemin qu'on lui montre s'arrête à l'horizon de la
// prochaine lecture (et à la brume), et le nombre des troupes ne se dit qu'en gros (`ARMY_SIZES`).

import { ARMY_SIZES, FOG_CELL, SIGHT_HORIZON_SECONDS, TRACE_SECONDS, type ArmySizeId, type Point, type RaceId } from './config.ts'
import { armySize, SECOND, soloDragon } from './basics.ts'
import { armiesHiddenUntil } from './city.ts'
import { hostGroups } from './rallies.ts'
import { armySpeed, routeBetween } from './armies.ts'
import { soloLook } from './heroes.ts'
import { isExplored } from './fog.ts'
import type { DragonLook, FieldArmy, GameState, HostPart, Journey, Target, WarPlayer } from './state.ts'
import { routeLength, walk } from './terrain.ts'
import { warPosition, warWalked, warOf } from './wars.ts'
import { targetPosition } from './world.ts'

/** Ce que fait une armée arrivée au bout de son chemin ; `gone` : on ne l'y voit plus (rentrée, ou dans la brume). */
export type Halt = 'idle' | 'fighting' | 'gathering' | 'resting' | 'gone'

/** Son campement de repos, tel qu'on le voit de loin : quand il est monté. Ni ses blessés, ni ses réserves. */
export interface CampSighting {
  since: number
  readyAt: number
}

/**
 * Le ralliement dont une armée fait partie, rassemblée ou partie avec les autres : son numéro et son meneur ; et une fois
 * partie, les groupes de soldats à dessiner (on y voit les peuples et l'ampleur, pas les nombres).
 */
export interface RallySighting {
  id: number
  leader: { name: string; tag: string | null }
  groups?: RaceId[]
}

/** La trace d'une armée, pour le serveur : tout son chemin, ce qu'elle fera au bout, et jusqu'à quand s'y fier. */
export interface ArmyTrace extends Journey {
  army: number
  /** Son peuple, pour la montrer sous ses traits (absent des traces d'avant). */
  race?: RaceId
  troops: number
  /** C'est un dragon, parti seul : il se reconnaît de loin, à sa nature et à son âge. */
  dragon?: DragonLook
  halt: Halt
  /** Elle se repose (`halt` 'resting') : son campement. */
  camp?: CampSighting
  rally?: RallySighting
  /** Après cette heure, on ne sait plus où elle est, tant que son joueur n'est pas repassé (null : elle attend sur place). */
  until: number | null
  /** Elle marche sur la cité de ce joueur, ou sur un poste de cette guilde : eux la voient déjà venir, en rouge. */
  againstPlayer: number | null
  againstGuild: number | null
  /** Un sort la cache aux autres joueurs jusqu'à cette heure (le Pas de brume des Elfes). */
  hiddenUntil?: number
}

/** L'armée d'un autre joueur, telle qu'on la voit : le chemin qu'elle fera d'ici la prochaine lecture, et après. */
export interface ArmySighting extends Journey {
  /** Son peuple. */
  race: RaceId
  size: ArmySizeId
  /** C'est un dragon, seul, et non une armée. */
  dragon?: DragonLook
  /** Au bout de ce chemin : elle continue (`marching`, la prochaine lecture dira où), s'arrête, ou disparaît. */
  then: Halt | 'marching'
  /** Son campement de repos, quand elle se repose. */
  camp?: CampSighting
  rally?: RallySighting
}

/** Ce qu'on voit du ralliement de cette armée : rien tant qu'elle marche seule vers le rassemblement. */
export function rallyOf(army: FieldArmy, now: number): RallySighting | null {
  const war = warOf(army)
  const show = (id: number, { name, tag }: WarPlayer, host?: HostPart[]): RallySighting => ({
    id,
    leader: { name, tag },
    ...(host ? { groups: hostGroups(host) } : {}),
  })
  if (war) return war.rally && war.rallyId !== undefined ? show(war.rallyId, war.rally, war.host) : null
  const rally = army.rally
  if (!rally || rally.leaveAt !== null) return null
  const host = rally.next?.host ?? rally.host
  return rally.started || rally.next || rally.arriveAt <= now ? show(rally.id, rally.leader, host) : null
}

/** Les traces des armées dehors, à l'heure de la partie. Celles arrivées à leur garnison n'en ont pas : leur poste les montre. */
export function armyTraces(state: GameState): ArmyTrace[] {
  return state.armies.flatMap((army) => traceOf(state, army) ?? [])
}

/** La trace d'une armée dehors, ou null. */
export function traceOf(state: GameState, army: FieldArmy): ArmyTrace | null {
  const now = state.updatedAt
  const together = rallyOf(army, now)
  const hiddenUntil = armiesHiddenUntil(state)
  const dragon = soloLook(state, army)
  const base = {
    army: army.id,
    race: state.race ?? 'humans',
    troops: armySize(army.troops),
    ...(dragon ? { dragon } : {}),
    againstPlayer: null,
    againstGuild: null,
    ...(together ? { rally: together } : {}),
    ...(hiddenUntil === null ? {} : { hiddenUntil }),
  }
  // Au rassemblement d'un ralliement, elle attend le départ, sous les yeux de tous ; parti (le serveur l'a écrit), c'est
  // déjà le chemin commun. Sa trace dit aussi au serveur qu'il doit faire vivre cette partie, son joueur fût-il absent.
  const rally = army.rally
  if (rally && !rally.started && !rally.next && rally.arriveAt <= now) {
    return { ...base, route: [rally.meet], departAt: now, arriveAt: now, halt: 'idle', until: rally.leavesAt + TRACE_SECONDS * SECOND }
  }
  const war = warOf(army)
  const journey = war ?? army.post ?? rally?.next ?? rally
  if (journey) {
    // Son heure d'arrivée est sûre ; après, l'issue de la bataille (ou son poste) dira où elle est.
    if (journey.arriveAt <= now) return null
    // À la poursuite d'une autre armée, elle se battra au bout (ou attendra) ; et on peut l'attaquer, elle se montre donc à tous.
    const hunting = war?.prey !== undefined
    return {
      ...base,
      route: journey.route,
      departAt: journey.departAt,
      arriveAt: journey.arriveAt,
      halt: hunting ? 'fighting' : 'gone',
      until: hunting ? journey.arriveAt + TRACE_SECONDS * SECOND : journey.arriveAt,
      againstPlayer: hunting ? null : (war?.target?.account ?? null),
      againstGuild: war?.post?.guild.id ?? null,
    }
  }

  const goal = army.status === 'marching' && army.order ? targetPosition(state, army.order) : null
  const route = goal && routeBetween(state, army.position, goal, soloDragon(army))
  if (!route || !army.order) {
    const halt = army.status === 'marching' ? 'idle' : army.status
    const camp = army.rest ? { camp: { since: army.rest.since, readyAt: army.rest.readyAt } } : {}
    return {
      ...base,
      route: [army.position],
      departAt: now,
      arriveAt: now,
      halt,
      ...camp,
      // (Le serveur fait vivre la partie d'une armée au repos, et dira quand elle lève son campement.)
      until: halt === 'idle' || halt === 'resting' ? null : now + TRACE_SECONDS * SECOND,
    }
  }
  const arriveAt = now + Math.round((routeLength(route) / armySpeed(state, army)) * SECOND)
  const halt = haltAt(army.order)
  const waits = halt === 'idle' && army.plan.length === 0
  return {
    ...base,
    route,
    departAt: now,
    arriveAt,
    halt,
    until: halt === 'gone' ? arriveAt : waits ? null : arriveAt + TRACE_SECONDS * SECOND,
  }
}

/** Ce que fera une armée au bout de cet ordre. */
function haltAt(order: Target): Halt {
  switch (order.type) {
    case 'city':
      return 'gone'
    case 'point':
      return 'idle'
    case 'node':
      return 'gathering'
    case 'camp':
    case 'band':
    case 'place':
      return 'fighting'
  }
}

/** Ce que voit de cette armée, à l'instant `now`, un joueur qui a exploré `fog` (null : rien). */
export function sightArmy(trace: ArmyTrace, fog: string, now: number): ArmySighting | null {
  if (trace.until !== null && now >= trace.until) return null
  if (trace.hiddenUntil !== undefined && now < trace.hiddenUntil) return null
  const from = warPosition(trace, now)
  if (!isExplored(fog, from)) return null
  const size = ARMY_SIZES.filter((entry) => trace.troops >= entry.from).at(-1)!.id
  const race = trace.race ?? 'humans'
  const traits = { ...(trace.rally ? { rally: trace.rally } : {}), ...(trace.dragon ? { dragon: trace.dragon } : {}) }
  if (now >= trace.arriveAt) {
    return {
      race,
      size,
      route: [from],
      departAt: now,
      arriveAt: now,
      then: trace.halt,
      ...(trace.camp ? { camp: trace.camp } : {}),
      ...traits,
    }
  }

  const total = routeLength(trace.route)
  const walked = warWalked(trace, now)
  const speed = total / (trace.arriveAt - trace.departAt)
  const horizon = Math.min(total, walked + speed * SIGHT_HORIZON_SECONDS * SECOND)
  // Le chemin visible s'arrête au bord de la brume.
  let end = horizon
  for (let at = walked; at < horizon; at += FOG_CELL / 4) {
    if (isExplored(fog, walk(trace.route, at))) continue
    end = Math.max(walked, at - FOG_CELL / 4)
    break
  }
  const then = end < horizon ? 'gone' : horizon < total ? 'marching' : trace.halt
  const arriveAt = end >= total ? trace.arriveAt : now + Math.round((end - walked) / speed)
  return { race, size, route: stretch(trace.route, walked, end), departAt: now, arriveAt, then, ...traits }
}

/** Le bout d'un chemin entre ces deux longueurs parcourues. */
function stretch(route: Point[], start: number, end: number): Point[] {
  const points = [walk(route, start)]
  let length = 0
  for (let i = 1; i < route.length; i++) {
    length += routeLength([route[i - 1], route[i]])
    if (length > start && length < end) points.push(route[i])
  }
  points.push(walk(route, end))
  return points
}
