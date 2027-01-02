// Les rencontres : deux armées de joueurs différents qui se battent en pleine carte. L'une poursuit l'autre (une marche de
// guerre qui vise une armée, `WarMarch.prey`) ; quand elle la touche, le serveur fait avancer les deux parties jusque-là,
// joue toute la bataille (meet), et l'écrit dans chacune (withDuel). Elle se déroule ensuite chez les deux à la même
// heure, une manche toutes les BATTLE_ROUND_SECONDS, et l'issue s'applique à la dernière (endDuel). Battre en retraite
// coupe la bataille à la manche en cours (cutDuel) : tout ce qu'il faut pour cela est déjà écrit, manche par manche.
//
// Le vainqueur prend ce que portait l'armée battue, dans la limite de ce que portent ses survivants ; qui quitte le champ
// de bataille, en fuite ou en retraite, y laisse son chargement.

import { BATTLE_ROUND_SECONDS, DUEL_GAP, IDLE_RETURN_SECONDS, UNIT_IDS, type Army, type Resources } from './config.ts'
import type { Duel, FieldArmy, GameState, Outcome, Target, WarPlayer } from './state.ts'
import { armyOf, getArmy, SECOND, soloDragon, updateArmy } from './basics.ts'
import { armyCapacity, armyHealthFactor, fitLoad, loadSize, mergeLoot, nextStep } from './armies.ts'
import { drumVictory } from './city.ts'
import { dragonMaxHealth, soloLook } from './heroes.ts'
import { countVictory, duelRound } from './melee.ts'
import { routeLength, walk } from './terrain.ts'
import { wakeSpawns } from './world.ts'
import { afterWarBattle, assaultPost } from './wars.ts'

const ROUND = BATTLE_ROUND_SECONDS * SECOND

/** La bataille en cours de cette armée contre celle d'un autre joueur, ou null (pas encore commencée : null aussi). */
export const duelOf = (army: FieldArmy): Duel | null => (army.duel?.started ? army.duel : null)

/** Les troupes debout après chaque manche (seulement celles qui en ont encore), d'après le journal. */
function standings(sent: Army, rounds: Duel['result']['rounds']): Partial<Army>[] {
  const left = { ...sent }
  return rounds.map((round) => {
    for (const id of UNIT_IDS) left[id] += (round.raised?.[id] ?? 0) - (round.lost[id] ?? 0)
    return Object.fromEntries(Object.entries(left).filter(([, count]) => count > 0)) as Partial<Army>
  })
}

/** La part de la vie du dragon parti seul après chaque manche, d'après le journal ; undefined pour une armée. */
function lifeOf(state: GameState, army: FieldArmy, result: Duel['result']): number[] | undefined {
  if (!soloDragon(army)) return undefined
  const start = dragonMaxHealth(state) * armyHealthFactor(state, null)
  let left = 1
  return result.rounds.map((round) => {
    left = round.dragonFell ? 0 : Math.max(0.01, left - round.taken / start)
    return Math.round(left * 1000) / 1000
  })
}

/** Ce qu'un vainqueur de ces troupes prend d'un chargement laissé sur place, avec ce qu'il porte déjà (`dragonFell` : parti seul, il n'emporte rien). */
function spoils(state: GameState, army: FieldArmy, troops: Army, dragonFell: boolean, left: Partial<Resources>): Partial<Resources> {
  if (dragonFell && soloDragon(army)) return {}
  return fitLoad(left, armyCapacity(state, army, troops) - loadSize(army.load))
}

/** Une bataille perdue pour cet adversaire (tombé, en fuite, en retraite) : il laisse ce qu'il portait. */
const beaten = (outcome: Outcome) => outcome === 'defeat' || outcome === 'retreat'

/**
 * L'armée `armyId` a rattrapé l'armée `preyId` d'un autre joueur : la bataille, sur les deux parties avancées jusqu'à cet
 * instant (`at`), chacune avec les bonus de sa cité (warBattle, face à face). Renvoie la rencontre vue de chaque partie.
 */
export function meet(
  hunter: { state: GameState; army: number; player: WarPlayer },
  prey: { state: GameState; army: number; player: WarPlayer },
  at: number,
): { attack: Duel; defense: Duel } {
  const chasing = getArmy(hunter.state, hunter.army)!
  const caught = getArmy(prey.state, prey.army)!
  const war = chasing.war!
  const { attack, defenses } = assaultPost(hunter.state, hunter.army, [prey], at)
  const [defense] = defenses
  const rounds = attack.rounds.length
  const { defenders, plunder: _plunder, ...own } = attack
  const { attackers, ...other } = defense
  const { armies: _armies, ...seen } = defenders
  const ours = standings(chasing.troops, own.rounds)
  const theirs = standings(caught.troops, other.rounds)
  const hunting = { look: soloLook(hunter.state, chasing), life: lifeOf(hunter.state, chasing, own) }
  const hunted = { look: soloLook(prey.state, caught), life: lifeOf(prey.state, caught, other) }
  /** Ce que chacun sait des dragons partis seuls. */
  const flyers = (mine: typeof hunting, foe: typeof hunting) => ({
    ...(foe.look && { foeDragon: foe.look, theirLife: foe.life }),
    ...(mine.life && { ourLife: mine.life }),
  })
  // Elle s'arrête à quelques pas de sa proie, du côté d'où elle vient.
  const place = walk(war.route, Math.max(0, routeLength(war.route) - DUEL_GAP))
  const foePlace = caught.war ? { ...war.place } : { ...caught.position }
  const common = { id: war.id, started: false, startAt: at, endAt: at + rounds * ROUND, cut: false, then: null }
  return {
    attack: {
      ...common,
      foe: { ...prey.player },
      foeRace: prey.state.race ?? 'humans',
      foeArmy: prey.army,
      attacking: true,
      place,
      foePlace,
      result: own,
      foes: seen,
      loot: own.outcome === 'victory' ? spoils(hunter.state, chasing, own.survivors, own.dragonFell, caught.load) : {},
      ours,
      theirs,
      ...flyers(hunting, hunted),
    },
    defense: {
      ...common,
      foe: { ...hunter.player },
      foeRace: hunter.state.race ?? 'humans',
      foeArmy: hunter.army,
      attacking: false,
      place: foePlace,
      foePlace: place,
      result: other,
      foes: attackers,
      loot: other.outcome === 'victory' ? spoils(prey.state, caught, other.survivors, other.dragonFell, chasing.load) : {},
      ours: theirs,
      theirs: ours,
      ...flyers(hunted, hunting),
    },
  }
}

/** Le serveur écrit une rencontre dans la partie d'une des deux armées, telle qu'elle était enregistrée. */
export function withDuel(state: GameState, armyId: number, duel: Duel): GameState {
  return {
    ...state,
    // (L'armée qui poursuivait est arrivée ; celle qu'elle visait n'est plus annoncée.)
    armies: state.armies.map((army) => (army.id === armyId ? { ...army, duel } : army)),
    incoming: state.incoming.filter((attack) => attack.id !== duel.id),
  }
}

/** La rencontre commence : l'armée sort du monde, et s'arrête où elle est (elle renonce à sa propre poursuite). */
export function startDuel(state: GameState, armyId: number): GameState {
  const army = getArmy(state, armyId)
  if (!army?.duel) return state
  const duel = { ...army.duel, started: true }
  return updateArmy(state, { ...army, duel, war: null, position: { ...duel.place }, status: 'fighting', rest: null })
}

/** La bataille s'arrête après la manche `round`, avec cette issue pour cette armée. */
export function cutDuel(duel: Duel, round: number, outcome: 'victory' | 'retreat'): Duel {
  const rounds = duel.result.rounds.slice(0, round)
  const standing = armyOf(duel.theirs[round - 1])
  const lost = armyOf({})
  for (const id of UNIT_IDS) lost[id] = duel.foes.troops[id] - standing[id]
  return {
    ...duel,
    cut: true,
    endAt: duel.startAt + round * ROUND,
    result: {
      ...duel.result,
      outcome,
      rounds,
      survivors: armyOf(duel.ours[round - 1]),
      heroFell: rounds.some((played) => played.heroFell === true),
      dragonFell: rounds.some((played) => played.dragonFell === true),
    },
    // (Son dragon, tombé plus tard dans la bataille entière, est encore debout.)
    foes: { ...duel.foes, lost, dragonFell: undefined },
    loot: {},
    ours: duel.ours.slice(0, round),
    theirs: duel.theirs.slice(0, round),
    ...(duel.ourLife && { ourLife: duel.ourLife.slice(0, round) }),
    ...(duel.theirLife && { theirLife: duel.theirLife.slice(0, round) }),
  }
}

/** L'armée bat en retraite : la manche en cours se finit, puis elle part vers `target`. */
export function withdraw(state: GameState, armyId: number, target: Target, at: number): GameState {
  const army = getArmy(state, armyId)!
  const duel = army.duel!
  return updateArmy(state, { ...army, duel: { ...cutDuel(duel, duelRound(duel, at) + 1, 'retreat'), then: { ...target } } })
}

/**
 * L'adversaire a battu en retraite (`left` : sa rencontre, coupée, et ce que portait son armée) : la bataille finit en
 * victoire à la même manche. (Le serveur l'écrit dans la partie enregistrée.)
 */
export function foeWithdrew(state: GameState, armyId: number, left: { duel: Duel; load: Partial<Resources> }): GameState {
  const army = getArmy(state, armyId)
  if (!army?.duel || army.duel.id !== left.duel.id || army.duel.cut) return state
  const round = left.duel.result.rounds.length
  const cut = cutDuel(army.duel, round, 'victory')
  const loot = spoils(state, army, cut.result.survivors, cut.result.dragonFell, left.load)
  return updateArmy(state, { ...army, duel: { ...cut, loot } })
}

/**
 * La fin de la rencontre, pour cette armée (afterWarBattle). Victorieuse, ou sans vainqueur, elle reprend ce qu'elle
 * faisait ; en retraite, elle part où son joueur l'envoie ; en fuite, elle rentre. Battue, elle laisse son chargement.
 */
export function endDuel(state: GameState, armyId: number, at: number): GameState {
  const army = getArmy(state, armyId)
  const duel = army?.duel
  if (!army || !duel) return state
  const { result } = duel
  const report = {
    foe: { type: 'player' as const, ...duel.foe },
    loot: duel.loot,
    war: duel.foes,
    startedAt: duel.startAt,
    field: duel.attacking ? ('attack' as const) : ('defense' as const),
    withdrawn: duel.then !== null,
  }
  const after = afterWarBattle(state, army, result, at, report, false)
  const next = result.outcome === 'victory' ? drumVictory(countVictory(after.state)) : after.state
  if (!after.army) return next
  const load = beaten(result.outcome) ? {} : mergeLoot(army.load, duel.loot)
  const free: FieldArmy = { ...after.army, load, duel: null }
  const order: Target | null = duel.then ?? (result.outcome === 'retreat' ? { type: 'city' } : army.order)
  // (Une retraite ou une fuite fait oublier son plan de marche.)
  const plan = beaten(result.outcome) ? [] : army.plan
  const gone: FieldArmy = order ? { ...free, order, plan, status: 'marching' } : nextStep(next, { ...free, plan })
  return wakeSpawns(updateArmy(next, gone), at)
}

// --- L'armée d'un joueur absent ---

/** Une armée qui attend là où elle est, sans rien à faire ensuite. */
const waits = (army: FieldArmy) => army.status === 'idle' && !army.war && !army.post && !army.rally && !army.duel

/** Quand les armées qui attendent rentreront d'elles-mêmes, leur joueur absent ; null : aucune n'attend, ou jamais. */
export function idleReturnAt(state: GameState): number | null {
  if (state.seenAt === null || !state.armies.some(waits)) return null
  return Math.max(state.updatedAt, state.seenAt + IDLE_RETURN_SECONDS * SECOND)
}

/** Leur joueur est absent depuis trop longtemps : les armées qui attendent rentrent à la cité. */
export function idleReturn(state: GameState): GameState {
  return {
    ...state,
    armies: state.armies.map((army) => (waits(army) ? { ...army, order: { type: 'city' }, status: 'marching' } : army)),
  }
}
