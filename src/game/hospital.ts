// L'hôpital : ses lits, ce que coûtent les soins et combien de temps ils durent, les blessés qui entrent dans les lits (le
// joueur les choisit, ou les soins automatiques s'en chargent), et ce qu'en raccourcit l'aide de la guilde.
//
// Chaque lit soigne un blessé à la fois, en un temps qui ne dépend que de sa troupe et de son rang : plus il y a de lits,
// plus tout le monde guérit vite. L'état ne retient pas les lits un par un, mais des groupes (BedGroup) : ceux d'une même
// troupe entrés ensemble, qui guérissent ensemble et laissent leurs lits ensemble aux suivants.

import {
  BUILDINGS,
  HEAL_COST_SHARE,
  HEAL_JOIN_SHARE,
  HEAL_RANK_TIME,
  HEAL_TIME_PER_TRAINING,
  RESOURCE_IDS,
  SOUND_CONDITION,
  UNIT_IDS,
} from './config.ts'
import type { Army, Resources, UnitId } from './config.ts'
import type { BedGroup, Check, GameState, HelpWork } from './state.ts'
import { apportion, armyOf, armySize, emptyArmy, getRace, getUnit, HOUR, SECOND } from './basics.ts'
import { conditionOf } from './condition.ts'
import { joinGarrison } from './mana.ts'
import { checkCost, constructionOf, hospitalBeds, netPerHour, protectedAmount, techBonus } from './city.ts'

// --- Les lits, le coût et la durée ---

/** Les blessés qui occupent un lit en ce moment. */
export function bedsTaken(state: GameState): number {
  return (state.healing?.groups ?? []).reduce((sum, group) => sum + group.count, 0)
}

/** Les lits libres. */
export function freeBeds(state: GameState): number {
  return Math.max(0, hospitalBeds(state) - bedsTaken(state))
}

/** Ceux qui sont dans les lits, par sorte de troupe. */
export function inBeds(state: GameState): Army {
  const army = emptyArmy()
  for (const { unit, count } of state.healing?.groups ?? []) army[unit] += count
  return army
}

/** Ce que coûte la guérison de ces blessés : une part de leur entraînement (HEAL_COST_SHARE), arrondie au-dessus. Elle se paie à l'entrée dans les lits. */
export function healingCost(troops: Army): Partial<Resources> {
  const cost: Partial<Resources> = {}
  for (const id of RESOURCE_IDS) {
    const training = UNIT_IDS.reduce((sum, unit) => sum + troops[unit] * (getUnit(unit).cost[id] ?? 0), 0)
    if (training > 0) cost[id] = Math.ceil(training * HEAL_COST_SHARE - 1e-9)
  }
  return cost
}

/** Le temps de lit d'une troupe, en secondes, sans aucun bonus : selon l'entraînement de sa troupe de base, et son rang. */
function bedSeconds(unit: UnitId): number {
  const { line, rank } = getUnit(unit)
  return getUnit(line).trainingSeconds * HEAL_TIME_PER_TRAINING * HEAL_RANK_TIME ** (rank - 1)
}

/** Combien de temps (en millisecondes, des secondes entières) un blessé de cette troupe garde son lit. L'Instruction et les peuples qui s'entraînent plus vite guérissent plus vite aussi. */
export function bedTime(state: GameState, unit: UnitId): number {
  const speedUp = Math.max(0.1, 1 - getRace(state.race).trainingSpeedBonus - techBonus(state, 'training'))
  return Math.max(1, Math.round(bedSeconds(unit) * speedUp)) * SECOND
}

/** Combien de temps dure la guérison de ces blessés, s'ils entrent ensemble dans les lits : celle du plus long à soigner. */
export function healingDuration(state: GameState, troops: Army): number {
  return UNIT_IDS.reduce((most, id) => (troops[id] > 0 ? Math.max(most, bedTime(state, id)) : most), 0)
}

// --- Les soins que le joueur choisit ---

/** Les blessés qui attendent, autant que de lits libres ; quand ils manquent, un peu de chaque sorte. */
export function nextToHeal(state: GameState): Army {
  const beds = freeBeds(state)
  if (armySize(state.wounded) <= beds) return { ...state.wounded }
  const chosen = emptyArmy()
  apportion(
    beds,
    UNIT_IDS.map((id) => state.wounded[id]),
  ).forEach((count, i) => (chosen[UNIT_IDS[i]] = count))
  return chosen
}

export function checkHealing(state: GameState, troops: Army): Check {
  if (state.levels.hospital === 0) return { ok: false, reason: 'Construis d’abord l’Hôpital' }
  if (state.autoHealing.on) return { ok: false, reason: 'Les soins automatiques s’occupent déjà des blessés' }
  if (UNIT_IDS.some((id) => !Number.isInteger(troops[id]) || troops[id] < 0)) {
    return { ok: false, reason: 'Nombre de blessés invalide' }
  }
  if (armySize(troops) === 0) return { ok: false, reason: 'Choisis les blessés à soigner' }
  if (UNIT_IDS.some((id) => troops[id] > state.wounded[id])) return { ok: false, reason: 'Tu n’as pas autant de blessés' }
  const beds = hospitalBeds(state)
  if (armySize(troops) > beds) return { ok: false, reason: `L’Hôpital ne soigne que ${beds} blessés à la fois` }
  const free = freeBeds(state)
  if (free === 0) return { ok: false, reason: 'Tous les lits sont occupés' }
  if (armySize(troops) > free) return { ok: false, reason: `Il ne reste que ${free} ${free > 1 ? 'lits libres' : 'lit libre'}` }
  return checkCost(state.resources, healingCost(troops))
}

/** Peut-on régler les soins automatiques ? */
export function checkAutoHealing(state: GameState): Check {
  return state.levels.hospital > 0 ? { ok: true } : { ok: false, reason: 'Construis d’abord l’Hôpital' }
}

/** Ces blessés entrent dans des lits, et leurs soins se paient. Ceux d'une même troupe entrés presque ensemble ne font qu'un groupe (HEAL_JOIN_SHARE). */
export function putToBed(state: GameState, troops: Army, at: number): GameState {
  if (armySize(troops) === 0) return state
  const groups = [...(state.healing?.groups ?? [])]
  const wounded = { ...state.wounded }
  for (const id of UNIT_IDS) {
    const count = troops[id]
    if (count === 0) continue
    wounded[id] -= count
    const time = bedTime(state, id)
    const close = groups.findIndex(
      (group) => group.unit === id && group.endsAt <= at + time && group.endsAt >= at + time * (1 - HEAL_JOIN_SHARE),
    )
    if (close >= 0) groups[close] = { ...groups[close], count: groups[close].count + count }
    else groups.push({ unit: id, count, startedAt: at, endsAt: at + time })
  }
  const resources = { ...state.resources }
  const cost = healingCost(troops)
  for (const id of RESOURCE_IDS) resources[id] = Math.max(0, resources[id] - (cost[id] ?? 0))
  return { ...state, resources, wounded, healing: { startedAt: at, healed: 0, ...state.healing, groups } }
}

// --- Les soins automatiques ---

// Les plus vite guéris passent d'abord (à égalité, dans l'ordre des troupes) : c'est ce qui rend le plus de troupes le plus tôt.
const CARE_ORDER: UnitId[] = [...UNIT_IDS].sort((a, b) => bedSeconds(a) - bedSeconds(b))

/** Les réserves se comparent au millionième près : avancer d'un coup ou pas à pas les arrondit un peu différemment. */
const EPSILON = 1e-6
/** Les lits libres se remplissent aux secondes rondes… */
const CARE_TICK = SECOND
/** …et, quand les réserves ne suffisent pas pour tous, aux minutes rondes : on fait entrer un petit groupe, pas un blessé à la fois. */
const SHORT_TICK = 60 * SECOND

/** Ce que les soins automatiques laissent de chaque ressource : une part de ce que l'Entrepôt met à l'abri. */
export function careReserve(state: GameState, share = state.autoHealing.reserve): number {
  return Math.floor(protectedAmount(state) * share)
}

/** Ce que les soins automatiques peuvent dépenser : les réserves, moins ce que le joueur garde de côté. */
function careBudget(state: GameState): Resources {
  const kept = careReserve(state)
  const budget = { ...state.resources }
  for (const id of RESOURCE_IDS) budget[id] -= kept
  return budget
}

/** Les prochains à entrer dans les lits libres, dans l'ordre des soins ; `budget` : autant qu'il peut en payer (ceux qu'il ne peut pas payer laissent leur tour). */
function nextInLine(state: GameState, budget?: Resources): Army {
  const batch = emptyArmy()
  let free = freeBeds(state)
  const left = budget && { ...budget }
  if (left) for (const id of RESOURCE_IDS) left[id] = Math.floor(left[id] + EPSILON)
  for (const unit of CARE_ORDER) {
    if (free === 0) break
    let count = Math.min(free, state.wounded[unit])
    if (count === 0) continue
    if (left) {
      const { cost } = getUnit(unit)
      for (const id of RESOURCE_IDS) {
        const each = (cost[id] ?? 0) * HEAL_COST_SHARE
        if (each > 0) count = Math.min(count, Math.max(0, Math.floor(left[id] / each + 1e-9)))
      }
      for (const id of RESOURCE_IDS) left[id] -= count * (cost[id] ?? 0) * HEAL_COST_SHARE
    }
    batch[unit] = count
    free -= count
  }
  return batch
}

/** Les soins automatiques remplissent les lits libres, autant que les réserves le permettent. */
export function fillBeds(state: GameState, at: number): GameState {
  return state.autoHealing.on ? putToBed(state, nextInLine(state, careBudget(state)), at) : state
}

/** Un bâtiment est-il assez abîmé pour que la production, ou ce que l'Entrepôt met à l'abri, change en se réparant ? */
function changing(state: GameState): boolean {
  return BUILDINGS.some(({ id }) => conditionOf(state, id) < SOUND_CONDITION)
}

/** Quand ce budget pourra payer ce coût, au rythme de production actuel (maintenant s'il le peut déjà, Infinity si jamais). */
function payableAt(state: GameState, budget: Resources, rates: Resources, cost: Partial<Resources>): number {
  let at = state.updatedAt
  for (const id of RESOURCE_IDS) {
    const need = cost[id] ?? 0
    if (need === 0 || budget[id] + EPSILON >= need) continue
    if (rates[id] <= 0) return Infinity
    at = Math.max(at, state.updatedAt + ((need - EPSILON - budget[id]) / rates[id]) * HOUR)
  }
  return at
}

/** Le premier pas rond à partir de cette heure ; ce qui n'est pas encore payable attend toujours le pas suivant. */
function roundUp(at: number, now: number, step: number): number {
  return at > now ? (Math.floor(at / step) + 1) * step : Math.ceil(at / step) * step
}

/** Y a-t-il, pour les soins automatiques, des lits libres et des blessés qui attendent ? */
function careWaits(state: GameState): boolean {
  return state.autoHealing.on && state.levels.hospital > 0 && UNIT_IDS.some((id) => state.wounded[id] > 0) && freeBeds(state) > 0
}

/** L'heure où un premier blessé qui attend pourra être payé, et lequel. */
function firstPayable(state: GameState, budget: Resources, rates: Resources): { at: number; unit: UnitId } {
  const waiting = CARE_ORDER.filter((id) => state.wounded[id] > 0)
  let first = { at: Infinity, unit: waiting[0] }
  for (const unit of waiting) {
    const at = payableAt(state, budget, rates, healingCost(armyOf({ [unit]: 1 })))
    if (at < first.at) first = { at, unit }
  }
  return first
}

/**
 * Quand les soins automatiques feront entrer les prochains blessés dans des lits libres, ou null. Cela se déduit de l'état
 * seul : des blessés qui arrivent, des lits de plus, des ressources qui reviennent, tout les réveille. Les heures sont
 * toujours rondes, pour qu'avancer d'un coup ou pas à pas donne le même résultat.
 */
export function nextCareAt(state: GameState): number | null {
  if (!careWaits(state)) return null
  const now = state.updatedAt
  const budget = careBudget(state)
  const all = healingCost(nextInLine(state))
  if (RESOURCE_IDS.every((id) => budget[id] + EPSILON >= (all[id] ?? 0))) return roundUp(now, now, CARE_TICK)
  const rates = netPerHour(state)
  const at = Math.min(
    roundUp(payableAt(state, budget, rates, all), now, CARE_TICK),
    roundUp(firstPayable(state, budget, rates).at, now, SHORT_TICK),
    // Une cité abîmée produit un peu plus à mesure qu'elle se répare : ces prévisions changent, on y regarde à chaque minute.
    changing(state) ? (Math.floor(now / SHORT_TICK) + 1) * SHORT_TICK : Infinity,
  )
  return Number.isFinite(at) ? at : null
}

/** Les soins automatiques sont en pause faute de ressources : ce qui manque au prochain blessé, et quand ils reprendront (null : pas tant que rien ne change). */
export function carePause(state: GameState): { reason: string; resumesAt: number | null } | null {
  if (!careWaits(state)) return null
  const budget = careBudget(state)
  const { at, unit } = firstPayable(state, budget, netPerHour(state))
  const check = checkCost(budget, healingCost(armyOf({ [unit]: 1 })))
  if (check.ok || at <= state.updatedAt) return null
  return { reason: check.reason, resumesAt: Number.isFinite(at) ? roundUp(at, state.updatedAt, SHORT_TICK) : null }
}

// --- La guérison, et l'aide ---

/** L'heure où les prochains lits se libèrent, ou null si personne n'est en soins. */
export function nextHealedAt(state: GameState): number | null {
  return state.healing && Math.min(...state.healing.groups.map((group) => group.endsAt))
}

/**
 * Ceux dont les soins sont finis rejoignent la garnison ; avec les soins automatiques, les suivants prennent aussitôt leurs
 * lits. Quand il n'y a plus personne dans les lits, la guérison est finie.
 */
export function leaveBeds(state: GameState, at: number): GameState {
  if (!state.healing) return state
  const cured = emptyArmy()
  const groups: BedGroup[] = []
  for (const group of state.healing.groups) {
    if (group.endsAt <= at) cured[group.unit] += group.count
    else groups.push(group)
  }
  const count = armySize(cured)
  const next = fillBeds(
    {
      ...joinGarrison(state, cured, at),
      healing: { ...state.healing, healed: state.healing.healed + count, groups },
      stats: { ...state.stats, healed: state.stats.healed + count },
    },
    at,
  )
  return next.healing?.groups.length ? next : { ...next, healing: null }
}

/**
 * L'Hôpital prend `credit` millisecondes d'avance, à l'instant `at` : tous les soins en cours finissent plus tôt, et ce qui
 * dépasse la fin d'un groupe profite à ceux qui prennent ses lits. Sans limite (Infinity), toute la guérison s'achève.
 */
export function speedCare(state: GameState, at: number, credit: number): GameState {
  let next = state
  let left = credit
  while (next.healing) {
    const soonest = Math.max(0, nextHealedAt(next)! - at)
    const step = Math.min(soonest, left)
    const groups = next.healing.groups.map((group) => ({ ...group, endsAt: group.endsAt - step }))
    next = { ...next, healing: { ...next.healing, groups } }
    if (soonest > left) return next
    next = leaveBeds(next, at)
    left -= step
  }
  return next
}

/** Au-delà de ce nombre de pas, la fin de la guérison s'estime d'un coup (les lits tous occupés jusqu'au bout). */
const FORECAST_STEPS = 200

/**
 * Quand tout le monde sera guéri : ceux qui sont dans les lits et, avec les soins automatiques, tous ceux qui attendent, si les
 * ressources suffisent. null si personne n'est soigné ni ne va l'être.
 */
export function careEndsAt(state: GameState): number | null {
  const beds = hospitalBeds(state)
  const now = state.updatedAt
  let busy = (state.healing?.groups ?? []).map(({ count, endsAt }) => ({ count, endsAt }))
  const queue =
    state.autoHealing.on && beds > 0
      ? CARE_ORDER.filter((id) => state.wounded[id] > 0).map((id) => ({ count: state.wounded[id], time: bedTime(state, id) }))
      : []
  if (busy.length === 0 && queue.length === 0) return null
  let free = freeBeds(state)
  let at = now
  for (let step = 0; queue.length > 0; step++) {
    while (free > 0 && queue.length > 0) {
      const count = Math.min(free, queue[0].count)
      busy.push({ count, endsAt: at + queue[0].time })
      free -= count
      queue[0].count -= count
      if (queue[0].count === 0) queue.shift()
    }
    if (queue.length === 0) break
    if (step === FORECAST_STEPS) {
      const work = busy.reduce((sum, { count, endsAt }) => sum + count * (endsAt - at), 0)
      const waiting = queue.reduce((sum, { count, time }) => sum + count * time, 0)
      at += Math.round((work + waiting) / beds)
      break
    }
    at = Math.min(...busy.map((group) => group.endsAt))
    for (const group of busy) if (group.endsAt <= at) free += group.count
    busy = busy.filter((group) => group.endsAt > at)
  }
  const end = Math.max(at, ...busy.map((group) => group.endsAt))
  // Les aides déjà promises (la partie du joueur absent ne les a pas encore vues passer).
  const helps = state.healingHelps.filter((help) => help.startedAt === state.healing?.startedAt)
  return Math.max(now, end - helps.reduce((sum, help) => sum + help.cut, 0))
}

/**
 * Ce travail de la cité, s'il est encore en cours à l'heure `at` : son début et sa fin. `startedAt`, s'il
 * est donné, vérifie que c'est bien le même travail (et pas un autre, commencé depuis sur ce bâtiment). Pour les soins,
 * c'est toute la guérison : du premier entré dans un lit jusqu'au dernier guéri.
 */
export function workInProgress(
  state: GameState,
  work: HelpWork,
  at: number,
  startedAt?: number,
): { startedAt: number; endsAt: number } | null {
  const found =
    work.kind === 'construction'
      ? constructionOf(state, work.building)
      : work.kind === 'research'
        ? state.research
        : state.healing && { startedAt: state.healing.startedAt, endsAt: careEndsAt(state)! }
  if (!found || found.endsAt <= at) return null
  if (startedAt !== undefined && found.startedAt !== startedAt) return null
  return { startedAt: found.startedAt, endsAt: found.endsAt }
}

/**
 * L'aide d'un membre de la guilde, à l'heure `at` : le travail finit `cut` millisecondes plus tôt, mais
 * jamais avant `at`. La partie peut être restée à une heure plus ancienne (le joueur aidé est absent) :
 * avancée plus tard, elle verra le travail finir à la bonne heure.
 */
export function helpWork(state: GameState, work: HelpWork, at: number, cut: number): GameState {
  if (!workInProgress(state, work, at)) return state
  const sooner = <T extends { endsAt: number }>(item: T): T => ({ ...item, endsAt: Math.max(at, item.endsAt - cut) })
  if (work.kind === 'construction') {
    return { ...state, constructions: state.constructions.map((c) => (c.building === work.building ? sooner(c) : c)) }
  }
  if (work.kind === 'research') return { ...state, research: state.research && sooner(state.research) }
  return helpCare(state, state.healing!.startedAt, at, cut)
}

/**
 * Une aide pour la guérison commencée à `startedAt`. D'ici `at`, d'autres blessés auront pris les lits : elle attend son heure
 * dans la partie, et `advance` l'applique (careHelped). Si cette guérison est finie d'ici là, elle ne change rien.
 */
export function helpCare(state: GameState, startedAt: number, at: number, cut: number): GameState {
  return { ...state, healingHelps: [...state.healingHelps, { at: Math.max(at, state.updatedAt), startedAt, cut }] }
}

/** L'heure de la première aide venue. */
export function careHelped(state: GameState): GameState {
  const [help, ...healingHelps] = state.healingHelps
  const next = { ...state, healingHelps }
  return next.healing?.startedAt === help.startedAt ? speedCare(next, help.at, help.cut) : next
}

/** Combien de blessés suit la guérison : ceux des lits et, avec les soins automatiques, ceux qui attendent leur tour. */
export function inCare(state: GameState): number {
  return bedsTaken(state) + (state.autoHealing.on ? armySize(state.wounded) : 0)
}
