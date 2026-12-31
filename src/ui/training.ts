// Le curseur général de la Caserne : partager les réserves entre plusieurs troupes, à parts égales.

import { RESOURCE_IDS, type Resources, type UnitDef } from '../game/config'
import { trainingCost } from '../game/rules'

/** Le plus grand nombre de ces troupes que les réserves paient, sans dépasser `limit`. */
export function affordable(unit: UnitDef, reserves: Resources, limit: number): number {
  const counts = RESOURCE_IDS.filter((id) => (unit.cost[id] ?? 0) > 0).map((id) => Math.floor(reserves[id] / (unit.cost[id] ?? 1)))
  return Math.max(0, Math.min(limit, ...counts))
}

/**
 * Le même nombre de chaque troupe, jusqu'à `each`. Quand les réserves ne paient pas tout, on ajoute une troupe de
 * chaque à tour de rôle : celle qu'on ne peut plus payer s'arrête, les autres continuent. L'ensemble reste donc
 * toujours payable. Renvoie un nombre par troupe, dans l'ordre de `units`.
 */
export function evenShare(units: readonly UnitDef[], reserves: Resources, each: number): number[] {
  const counts = units.map(() => 0)
  const left = { ...reserves }
  const open = units.map(() => true)
  for (let turn = 0; turn < each && open.includes(true); turn++) {
    units.forEach((unit, i) => {
      if (!open[i]) return
      if (affordable(unit, left, 1) === 0) {
        open[i] = false
        return
      }
      for (const id of RESOURCE_IDS) left[id] -= unit.cost[id] ?? 0
      counts[i]++
    })
  }
  return counts
}

/** Le coût de plusieurs entraînements lancés ensemble. */
export function totalCost(orders: readonly { unit: UnitDef; count: number }[]): Partial<Resources> {
  const total: Partial<Resources> = {}
  for (const { unit, count } of orders) {
    const cost = trainingCost(unit, count)
    for (const id of RESOURCE_IDS) if (cost[id]) total[id] = (total[id] ?? 0) + (cost[id] ?? 0)
  }
  return total
}
