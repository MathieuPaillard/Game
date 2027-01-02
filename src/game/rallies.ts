// Les ralliements (en ligne seulement) : un membre d'une guilde vise un campement de monstres, les autres membres qui le
// veulent le rejoignent, et tous partent ensemble à l'heure dite.
//
// Une armée ralliée porte un `Rally`. D'abord, elle marche jusqu'à la cité du meneur et y attend. À l'heure du départ, le
// serveur écrit dans chaque partie le même chemin et la même heure d'arrivée (`next`), à l'allure de la plus lente. Les
// bandes laissent passer les armées ralliées : elles sont hors du monde, comme en marche de guerre. À l'arrivée, chacune y
// revient à la même seconde et attaque, dans sa partie : le combat contre un même monstre à plusieurs joueurs est celui de
// commonMonsters.ts. La bataille gagnée (ou la cible disparue), elle rentre à sa cité.
//
// Contre la cité d'un autre joueur, chaque armée devient au départ une armée en marche de guerre (warOf), et le serveur joue à
// l'arrivée une seule bataille pour toutes (assaultTogether, dans wars.ts).

import { HOST_GROUPS, type Army, type HeroId, type Point, type RaceId } from './config.ts'
import { ENCAMPMENTS } from './geography.ts'
import type { Check, FieldArmy, GameState, HostPart, Journey, Rally, RallyStart, RallyTarget } from './state.ts'
import { soloDragon, bossOf, distance, getArmy, getBand, getBandKind, getCamp, getCampKind, updateArmy } from './basics.ts'
import { foeLevel } from './monsters.ts'
import { marchSpeed } from './armies.ts'
import { wakeSpawns } from './world.ts'
import { armyPosition, checkLeaving, checkWarReady, checkWarRoute, homeFrom, journeyTo, warArrival, warOf } from './wars.ts'
import { routeLength } from './terrain.ts'

/** Ce que le serveur dit d'un ralliement à l'armée qui le rejoint. */
export type RallyOrder = Pick<Rally, 'id' | 'leader' | 'target' | 'name' | 'place' | 'meet' | 'leavesAt'>

/** Un campement qu'on peut viser à plusieurs : sa place, et son nom (« Tanière de loups, niveau 3 »). */
export interface RallyGoal {
  place: Point
  name: string
}

/**
 * Ce qu'un ralliement peut viser : un camp de monstres, un chef d'un grand campement ou un boss (ils ne quittent pas leur place). Les
 * bandes qui rôdent, non : elles ne seraient plus là. null si ce n'en est pas un, ou s'il n'y est plus.
 */
export function rallyGoal(state: GameState, target: RallyTarget): RallyGoal | null {
  if (target.type === 'camp') {
    const camp = getCamp(state, target.camp)
    if (!camp) return null
    const kind = getCampKind(camp.kind)
    return { place: { ...camp.position }, name: `${kind.name}, niveau ${kind.level}` }
  }
  const band = target.type === 'band' ? getBand(state, target.band) : undefined
  const boss = band && bossOf(band.kind)
  if (band && boss) return { place: { ...band.home }, name: `${getBandKind(band.kind).name}, niveau ${boss.level}` }
  if (!band?.still || band.encampment === null) return null
  const def = ENCAMPMENTS.find((one) => one.id === band.encampment)
  const where = def ? ` (${def.name})` : ''
  return { place: { ...band.home }, name: `${getBandKind(band.kind).name}, niveau ${foeLevel(band.kind, band.level)}${where}` }
}

/** Peut-on lancer un ralliement contre cette cible, depuis sa cité ? `city` : la place de la cité d'un joueur, que sa propre partie ne connaît pas. */
export function checkRallyGoal(state: GameState, target: RallyTarget, city?: Point): Check {
  if (city) return checkWarRoute(state, state.city, city)
  const goal = rallyGoal(state, target)
  if (!goal) return { ok: false, reason: 'Un ralliement vise un camp de monstres, un chef d’un grand campement, un boss ou une cité' }
  return checkWarRoute(state, state.city, goal.place)
}

/** Le chemin de sa cité jusqu'au lieu de rassemblement : aucun, pour le meneur. */
function journeyToMeet(state: GameState, meet: Point, hero: HeroId | null, now: number): Journey {
  if (distance(meet, state.city) < 1) return { route: [{ ...meet }, { ...meet }], departAt: now, arriveAt: now }
  return journeyTo(state, state.city, meet, marchSpeed(state, hero), now)
}

/**
 * Une nouvelle armée peut-elle sortir de la cité pour ce ralliement ? Un héros la mène toujours ; en échange, elle ne
 * compte pas parmi les armées qu'on peut avoir dehors : on en envoie autant qu'on a de héros libres. Elle doit arriver au
 * rassemblement avant le départ. Contre une cité, chacun a le Château des attaques.
 */
export function checkRally(
  state: GameState,
  rally: Pick<Rally, 'meet' | 'leavesAt'> & { target: { type: RallyTarget['type'] } },
  troops: Army,
  hero: HeroId | null,
  dragon = false,
  now = state.updatedAt,
): Check {
  const ready: Check = rally.target.type === 'player' ? checkWarReady(state) : { ok: true }
  if (!ready.ok) return ready
  if (soloDragon({ troops, dragon })) return { ok: false, reason: 'Seul, le dragon ne peut ni lancer ni rejoindre un ralliement' }
  if (hero === null) return { ok: false, reason: 'Une armée ralliée a toujours un héros à sa tête' }
  const leaves = checkLeaving(state, rally.meet, troops, hero, dragon, true)
  if (!leaves.ok) return leaves
  if (journeyToMeet(state, rally.meet, hero, now).arriveAt > rally.leavesAt) {
    return { ok: false, reason: 'Cette armée arriverait après le départ' }
  }
  return { ok: true }
}

/** L'armée qui rejoint ce ralliement à l'instant `now`. (checkRally l'a permis.) */
export function newRally(state: GameState, order: RallyOrder, hero: HeroId | null, now: number): Rally {
  const { id, leader, target, name, place, meet, leavesAt } = order
  return {
    id,
    leader: { ...leader },
    target: { ...target },
    name,
    place: { ...place },
    meet: { ...meet },
    leavesAt,
    ...journeyToMeet(state, meet, hero, now),
    next: null,
    started: false,
    leaveAt: null,
  }
}

/** La marche commune, du rassemblement à la cible : partie à l'instant `at`, à cette allure (celle de la plus lente). */
export function rallyJourney(route: Point[], speed: number, at: number): Journey {
  return { route, departAt: at, arriveAt: warArrival(at, routeLength(route), speed) }
}

/** L'armée que forment ces armées ensemble : les troupes de chaque peuple, les plus nombreuses d'abord. */
export function hostOf(armies: HostPart[]): HostPart[] {
  const sums = new Map<RaceId, number>()
  for (const { race, troops } of armies) sums.set(race, (sums.get(race) ?? 0) + troops)
  return [...sums].map(([race, troops]) => ({ race, troops })).sort((a, b) => b.troops - a.troops)
}

/**
 * Les groupes de soldats d'une armée de ralliement, à dessiner sur la carte : d'autant plus qu'elle est nombreuse
 * (`HOST_GROUPS`), partagés selon les troupes de chaque peuple, un au moins pour chacun, et mêlés les uns aux autres.
 */
export function hostGroups(host: HostPart[]): RaceId[] {
  const parts = hostOf(host).filter((part) => part.troops > 0)
  if (parts.length === 0) return []
  const total = parts.reduce((sum, part) => sum + part.troops, 0)
  const count = Math.max(parts.length, HOST_GROUPS.filter(([from]) => total >= from).at(-1)![1])
  const groups = parts.map(({ race, troops }) => ({ race, troops, given: 1 }))
  // Chaque groupe suivant va au peuple qui en a le moins pour ses troupes.
  for (let left = count - groups.length; left > 0; left--) {
    groups.reduce((best, one) => (one.troops / one.given > best.troops / best.given ? one : best)).given++
  }
  const most = Math.max(...groups.map((group) => group.given))
  return Array.from({ length: most }, (_, row) => groups.filter((group) => group.given > row).map((group) => group.race)).flat()
}

// --- Ce que le serveur écrit dans les parties, telles qu'elles sont enregistrées ---

const change = (state: GameState, armyId: number, rally: (current: Rally) => Rally): GameState => ({
  ...state,
  armies: state.armies.map((army) => (army.id === armyId && army.rally ? { ...army, rally: rally(army.rally) } : army)),
})

/** L'heure du départ : cette armée prendra ce chemin, avec toutes les autres. */
export function withRallyStart(state: GameState, armyId: number, journey: RallyStart): GameState {
  return change(state, armyId, (rally) => ({ ...rally, next: journey }))
}

/** Le ralliement est annulé (ou son joueur quitte la guilde) : à l'heure `at`, cette armée rentrera. */
export function withRallyLeave(state: GameState, armyId: number, at: number): GameState {
  return change(state, armyId, (rally) => (rally.started || rally.next || rally.leaveAt !== null ? rally : { ...rally, leaveAt: at }))
}

// --- Ce qui arrive à son heure ---

/** Le ralliement part : l'armée prend le chemin commun ; contre une cité, elle est désormais en marche de guerre. */
export function rallyStarts(state: GameState, armyId: number): GameState {
  const army = getArmy(state, armyId)
  const war = army && warOf(army)
  if (army?.rally && war) return updateArmy(state, { ...army, rally: null, war })
  return change(state, armyId, (rally) => (rally.next ? { ...rally, ...rally.next, next: null, started: true } : rally))
}

/** Arrivée devant sa cible (au bout du chemin commun : un boss a pu rôder ailleurs depuis l'appel) : de retour dans le monde, elle l'attaque à la seconde suivante, puis rentrera à la cité. */
export function rallyArrives(state: GameState, armyId: number, at: number): GameState {
  const army = getArmy(state, armyId)
  const rally = army?.rally
  if (!army || !rally || rally.target.type === 'player') return state
  const back: FieldArmy = {
    ...army,
    rally: null,
    position: { ...rally.route.at(-1)! },
    order: { ...rally.target },
    plan: [{ type: 'city' }],
    status: 'marching',
  }
  return wakeSpawns(updateArmy(state, back), at)
}

/** Le ralliement n'aura pas lieu : l'armée rentre, d'où elle est. */
export function leaveRally(state: GameState, armyId: number, at: number): GameState {
  const army = getArmy(state, armyId)
  return army?.rally ? homeFrom(state, { ...army, rally: null }, armyPosition(army, at), at) : state
}
