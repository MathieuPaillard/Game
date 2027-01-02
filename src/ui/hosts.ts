// Les ralliements sur la grande carte : une seule troupe pour toutes les armées qui attendent ou marchent ensemble, les
// tiennes et celles des autres joueurs.

import type { Point, RaceId } from '../game/config'
import { rallyOf, warPosition, type FieldArmy, type GameState } from '../game/rules'
import { playerName } from '../game/words'
import type { ForeignArmy } from './api'
import { doing, foreignPosition } from './foreignArmies'

/** La place de chaque groupe autour du char, du premier au dernier : les premiers devant et derrière, les autres aux ailes. */
export const HOST_SLOTS: Point[] = [
  { x: 74, y: 20 },
  { x: -76, y: 16 },
  { x: 62, y: -34 },
  { x: -66, y: -36 },
  { x: 4, y: 48 },
  { x: -4, y: -56 },
  { x: 128, y: -8 },
  { x: -130, y: -10 },
  { x: 92, y: 62 },
  { x: -88, y: 60 },
]

/** L'armée d'un ralliement, telle que la carte la montre. */
export interface RallyHost {
  /** Le numéro du ralliement. */
  id: number
  place: Point
  /** Un peuple par groupe de soldats. */
  groups: RaceId[]
  /** Son meneur, avec le sigle de sa guilde. */
  leader: string
  walking: boolean
  /** Toutes ses troupes, quand on y a une armée et qu'elle est partie. */
  troops: number | null
  /** Tes armées qui en sont, et celles des autres joueurs. */
  mine: number[]
  others: string[]
}

/**
 * Les armées de ralliement en vue. Au rassemblement, un groupe par armée arrivée : on les voit se joindre une à une. En
 * chemin, les groupes que le serveur a comptés au départ. Une armée rappelée, ou qui se bat déjà, n'en est plus.
 */
export function rallyHosts(state: GameState, foreign: ForeignArmy[], now: number): RallyHost[] {
  const hosts = new Map<number, RallyHost>()
  for (const army of state.armies) {
    const rally = rallyOf(army, now)
    const way = rally && journeyOf(army, now)
    if (!rally || !way) continue
    const host = hosts.get(rally.id)
    if (host) {
      host.mine.push(army.id)
      if (!rally.groups) host.groups.push(state.race ?? 'humans')
      continue
    }
    const parts = army.war?.host ?? army.rally?.next?.host ?? army.rally?.host
    hosts.set(rally.id, {
      id: rally.id,
      place: way.place,
      groups: rally.groups ? [...rally.groups] : [state.race ?? 'humans'],
      leader: playerName(rally.leader),
      walking: way.walking,
      troops: parts ? parts.reduce((sum, part) => sum + part.troops, 0) : null,
      mine: [army.id],
      others: [],
    })
  }
  for (const army of foreign) {
    const { rally } = army
    const does = doing(army, now)
    if (!rally || (does !== 'marching' && does !== 'idle')) continue
    const host = hosts.get(rally.id)
    if (host) {
      host.others.push(army.key)
      if (!rally.groups && !host.walking) host.groups.push(army.race)
      continue
    }
    hosts.set(rally.id, {
      id: rally.id,
      place: foreignPosition(army, now),
      groups: rally.groups ? [...rally.groups] : [army.race],
      leader: playerName(rally.leader),
      walking: does === 'marching',
      troops: null,
      mine: [],
      others: [army.key],
    })
  }
  return [...hosts.values()]
}

/** Où en est une de tes armées ralliées : au rassemblement, ou en chemin ; null une fois au bout. */
function journeyOf({ war, rally }: FieldArmy, now: number): { place: Point; walking: boolean } | null {
  if (!war && rally && !rally.started && !rally.next) return { place: { ...rally.meet }, walking: false }
  const way = war ?? rally?.next ?? rally
  return way && now < way.arriveAt ? { place: warPosition(way, now), walking: true } : null
}
