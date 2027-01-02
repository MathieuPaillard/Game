// Les soins en campagne : les bandages et les provisions qu'une armée emporte, et le campement de repos où ses blessés se
// relèvent. Le campement avance par événements à heure fixe (time.ts), pas à chaque seconde : rejouer une absence d'un coup
// ou seconde par seconde donne le même résultat. Une attaque ou un nouvel ordre le lève. Chaque peuple a le sien (REST_STYLES).

export { bandagesFor } from './armies.ts'

import {
  BANDAGE_COST,
  RATION_COST,
  RESOURCE_IDS,
  MANA_MAX,
  MANA_REFILL_SECONDS,
  REST_ROUND_SECONDS,
  REST_STYLES,
  UNIT_IDS,
  type Army,
  type RaceId,
  type Resources,
} from './config.ts'
import { addArmies, apportion, armySize, emptyArmy, getArmy, getUnit, SECOND, updateArmy } from './basics.ts'
import { bandagesFor, bandagesOf, nextStep } from './armies.ts'
import { checkCost } from './city.ts'
import { castersIn, mergeMana } from './mana.ts'
import type { Check, FieldArmy, GameState, ManaPool, Supplies } from './state.ts'

export const NO_SUPPLIES: Supplies = { bandages: 0, rations: 0 }

/** De quoi relever cette part (1 : tout entière) d'une armée de ce peuple : ses bandages, et les rations du temps qu'il faut. */
export function suppliesFor(race: RaceId, troops: Army, share: number): Supplies {
  return { bandages: Math.ceil(bandagesFor(troops) * share), rations: Math.ceil(armySize(troops) * share * REST_STYLES[race].appetite) }
}

/** Ce que coûtent ces bandages et ces provisions. */
export function suppliesCost({ bandages, rations }: Supplies): Partial<Resources> {
  const cost: Partial<Resources> = {}
  for (const id of RESOURCE_IDS) {
    const amount = bandages * (BANDAGE_COST[id] ?? 0) + rations * (RATION_COST[id] ?? 0)
    if (amount > 0) cost[id] = Math.round(amount)
  }
  return cost
}

/** Ce que valent, au retour, les bandages et les provisions qui restent (une ration entamée est perdue). */
export const leftovers = ({ bandages, rations }: Supplies): Partial<Resources> => suppliesCost({ bandages, rations: Math.floor(rations) })

/** Cette armée peut-elle emporter cela ? Pas plus que ce que permet son peuple, et la cité le paie. */
export function checkSupplies(state: GameState, troops: Army, supplies: Supplies): Check {
  const { bandages, rations } = supplies
  const most = suppliesFor(state.race, troops, REST_STYLES[state.race].kit)
  const fits = [bandages, rations].every((count) => Number.isInteger(count) && count >= 0)
  if (!fits || bandages > most.bandages || rations > most.rations) {
    return { ok: false, reason: 'C’est plus de bandages ou de provisions que cette armée n’en a besoin' }
  }
  return checkCost(state.resources, suppliesCost(supplies))
}

/** La vérification d'un départ, puis celle de ce que l'armée emporte. */
export function checkPacked(departure: Check, state: GameState, troops: Army, supplies: Supplies): Check {
  return departure.ok ? checkSupplies(state, troops, supplies) : departure
}

/** Les rations que mange l'armée à chaque tournée, ses blessés compris. */
export function rationsPerRound(race: RaceId, army: Pick<FieldArmy, 'troops' | 'wounded'>): number {
  const { share, appetite } = REST_STYLES[race]
  return (armySize(army.troops) + armySize(army.wounded)) * share * appetite
}

/** Ceux qui se relèveront à la prochaine tournée : un peu de chaque sorte, tant qu'il reste des bandages et des provisions. */
export function nextHealed(race: RaceId, army: Pick<FieldArmy, 'troops' | 'wounded' | 'supplies'>): Army {
  const healed = emptyArmy()
  const hurt = armySize(army.wounded)
  if (hurt === 0 || army.supplies.rations <= 0) return healed
  const most = Math.min(hurt, Math.ceil((armySize(army.troops) + hurt) * REST_STYLES[race].share))
  const shares = apportion(
    most,
    UNIT_IDS.map((id) => army.wounded[id]),
  )
  let bandages = army.supplies.bandages
  UNIT_IDS.forEach((id, i) => {
    const each = bandagesOf(getUnit(id).rank)
    healed[id] = Math.min(shares[i], Math.floor(bandages / each))
    bandages -= healed[id] * each
  })
  return healed
}

/** Cette armée peut-elle monter son campement là où elle est ? */
export function checkRest(state: GameState, armyId: number): Check {
  const army = getArmy(state, armyId)
  if (!army) return { ok: false, reason: 'Cette armée n’est plus dehors' }
  if (army.status === 'fighting' || army.duel) return { ok: false, reason: 'Elle se bat' }
  if (army.war || army.post || army.rally) return { ok: false, reason: 'Rappelle d’abord cette armée' }
  if (army.rest) return { ok: false, reason: 'Elle se repose déjà' }
  if (armySize(army.wounded) === 0) return { ok: false, reason: 'Elle n’a aucun blessé' }
  if (army.supplies.bandages <= 0) return { ok: false, reason: 'Elle n’a plus de bandages' }
  if (army.supplies.rations <= 0) return { ok: false, reason: 'Elle n’a plus de provisions' }
  if (armySize(nextHealed(state.race, army)) === 0) return { ok: false, reason: 'Il ne lui reste pas assez de bandages pour ces blessés' }
  return { ok: true }
}

/** L'armée s'arrête là où elle est, et monte son campement. (checkRest l'a permis.) */
export function pitchCamp(state: GameState, armyId: number, at: number): GameState {
  const army = getArmy(state, armyId)
  if (!army) return state
  const readyAt = at + REST_STYLES[state.race].setup * SECOND
  const rest = { since: at, readyAt, nextAt: readyAt + REST_ROUND_SECONDS * SECOND }
  return updateArmy(state, { ...army, rest, status: 'resting', order: null, plan: [], outrun: null })
}

/** Une tournée de soins. Quand il n'y a plus personne à soigner, ou plus de quoi, l'armée lève le campement, et suit son plan ou attend. */
export function restRound(state: GameState, armyId: number, at: number): GameState {
  const army = getArmy(state, armyId)
  if (!army?.rest) return state
  const healed = nextHealed(state.race, army)
  const wounded = { ...army.wounded }
  for (const id of UNIT_IDS) wounded[id] -= healed[id]
  const supplies = {
    bandages: army.supplies.bandages - bandagesFor(healed),
    rations: Math.max(0, army.supplies.rations - rationsPerRound(state.race, army)),
  }
  const next: FieldArmy = {
    ...army,
    troops: addArmies(army.troops, healed),
    // Les lanceurs de sorts qui se relèvent n'ont plus de mana : il remontera avec celui des autres.
    mana: soothed(
      mergeMana(army.mana, army.troops, emptyMana(healed, at), healed, at),
      addArmies(army.troops, healed),
      REST_STYLES[state.race].mana,
    ),
    wounded,
    supplies,
  }
  const goesOn = armySize(nextHealed(state.race, next)) > 0
  if (!goesOn) return updateArmy(state, nextStep(state, { ...next, rest: null }))
  return updateArmy(state, { ...next, rest: { ...army.rest, nextAt: at + REST_ROUND_SECONDS * SECOND } })
}

/** Le mana que rend en plus une tournée au campement : `bonus` fois celui qui remonte pendant ce temps. */
function soothed(pool: ManaPool, troops: Army, bonus: number): ManaPool {
  if (bonus === 0) return pool
  const extra = (bonus * MANA_MAX * REST_ROUND_SECONDS) / MANA_REFILL_SECONDS
  const points = { ...pool.points }
  for (const id of castersIn(troops)) {
    const value = (points[id] ?? MANA_MAX) + extra
    if (value >= MANA_MAX) delete points[id]
    else points[id] = value
  }
  return { ...pool, points }
}

const emptyMana = (troops: Army, at: number) => ({
  points: Object.fromEntries(UNIT_IDS.filter((id) => troops[id] > 0 && getUnit(id).spellCost !== undefined).map((id) => [id, 0])),
  at,
})

/** Quand le campement sera levé, si rien ne le dérange, et combien de blessés se seront relevés. */
export function restForecast(race: RaceId, army: FieldArmy, now: number): { healed: number; endsAt: number } {
  const readyAt = now + REST_STYLES[race].setup * SECOND
  let nextAt = army.rest?.nextAt ?? readyAt + REST_ROUND_SECONDS * SECOND
  let current = army
  let total = 0
  for (;;) {
    const healed = nextHealed(race, current)
    const count = armySize(healed)
    if (count === 0) return { healed: total, endsAt: nextAt - REST_ROUND_SECONDS * SECOND }
    total += count
    const wounded = { ...current.wounded }
    for (const id of UNIT_IDS) wounded[id] -= healed[id]
    const supplies = {
      bandages: current.supplies.bandages - bandagesFor(healed),
      rations: Math.max(0, current.supplies.rations - rationsPerRound(race, current)),
    }
    current = { ...current, troops: addArmies(current.troops, healed), wounded, supplies }
    nextAt += REST_ROUND_SECONDS * SECOND
  }
}
