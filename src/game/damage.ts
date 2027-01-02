// Les dégâts d'un assaut sur la cité, et leur réparation. (L'état lui-même, et ce qu'il change, est dans condition.ts.)

import {
  BUILDINGS,
  CASTLE_MIN_CONDITION,
  DAMAGE_DAY_HOURS,
  DAMAGE_DAY_MAX,
  FULL_DAMAGE_CASTLE_LEVEL,
  PLUNDER_DAMAGE,
  PLUNDER_MIN_CONDITION,
  PLUNDERED_BUILDINGS,
  RESOURCE_IDS,
  REPAIR_COST_SHARE,
  REPAIR_SECONDS_PER_POINT,
  REPELLED_MIN_CONDITION,
  REPELLED_WALL_DAMAGE,
  type BuildingId,
  type Resources,
} from './config.ts'
import { chance } from './chance.ts'
import type { Check, Condition, ConditionId, Damage, GameState } from './state.ts'
import { getBuilding, HOUR, SECOND } from './basics.ts'
import { addResources, checkPay, upgradeCost } from './city.ts'
import { conditionOf, INTACT, repairOf } from './condition.ts'

// --- Les dégâts ---

/** Ce que les dégâts valent pour cette cité : peu pour un débutant, tout à partir de FULL_DAMAGE_CASTLE_LEVEL. */
export function damageScale(castle: number): number {
  return Math.min(1, castle / FULL_DAMAGE_CASTLE_LEVEL)
}

/**
 * Abîme ceci de `points`, à l'instant `at`, sans descendre sous `least`, ni de plus de DAMAGE_DAY_MAX points en une journée
 * sous son état au premier assaut. Une réparation payée en cours garde sa fin : elle rendra ce qu'elle devait rendre, moins
 * les nouveaux dégâts.
 */
function wear(state: GameState, id: ConditionId, points: number, least: number, at: number): { state: GameState; damage: Damage | null } {
  const before = conditionOf(state, id, at)
  const last = state.conditions[id]
  const day = last && last.day.until > at ? last.day : { floor: before - DAMAGE_DAY_MAX, until: at + DAMAGE_DAY_HOURS * HOUR }
  const lost = Math.min(points, before - Math.max(least, day.floor))
  if (lost <= 0) return { state, damage: null }
  const value = before - lost
  const repair = repairOf(state, id, at)
  const condition: Condition = { value, at, repair: repair && { ...repair, target: repair.target - lost }, day }
  return { state: { ...state, conditions: { ...state.conditions, [id]: condition } }, damage: { id, from: before, to: value } }
}

/**
 * Un assaut sur la cité s'achève à l'instant `at`. Repoussé, il n'abîme que les murs, d'autant plus que les défenseurs ont
 * souffert (`hurt`, de 0 à 1 : la part de leur vie qu'ils ont perdue). La cité pillée, il abîme les murs, la garnison et
 * PLUNDERED_BUILDINGS bâtiments tirés au sort (par jour) ; `key` nomme l'assaut, pour que le tirage soit le même partout. Aucun travail
 * en cours n'est retardé. Renvoie la partie et ses dégâts.
 */
export function damageCity(
  state: GameState,
  plundered: boolean,
  hurt: number,
  key: string,
  at: number,
): { state: GameState; damage: Damage[] } {
  const scale = damageScale(state.levels.castle)
  const hits: [ConditionId, number, number][] = []
  if (!plundered) {
    const { easy, hard } = REPELLED_WALL_DAMAGE
    hits.push(['walls', easy + (hard - easy) * Math.min(1, Math.max(0, hurt)), REPELLED_MIN_CONDITION])
  } else {
    hits.push(['walls', PLUNDER_DAMAGE.walls, PLUNDER_MIN_CONDITION], ['garrison', PLUNDER_DAMAGE.garrison, PLUNDER_MIN_CONDITION])
    // En une journée, pas plus de PLUNDERED_BUILDINGS bâtiments : les pillages suivants n'abîment que les murs et la garnison.
    const built = BUILDINGS.map(({ id }) => id).filter((id) => id !== 'walls' && state.levels[id] > 0)
    const left = built.filter((id) => (state.conditions[id]?.day.until ?? 0) <= at)
    const quota = Math.max(0, PLUNDERED_BUILDINGS - (built.length - left.length))
    for (let i = 0; i < quota && left.length > 0; i++) {
      const [id] = left.splice(Math.floor(chance(state.seed, key, 'dégâts', i) * left.length), 1)
      hits.push([id, PLUNDER_DAMAGE.building, id === 'castle' ? CASTLE_MIN_CONDITION : PLUNDER_MIN_CONDITION])
    }
  }
  let next = state
  const damage: Damage[] = []
  for (const [id, points, least] of hits) {
    // (Sans Remparts, il n'y a pas de murs à abîmer.)
    if (id === 'walls' && state.levels.walls === 0) continue
    const worn = wear(next, id, points * scale, least, at)
    next = worn.state
    if (worn.damage) damage.push(worn.damage)
  }
  return { state: next, damage }
}

// --- La réparation ---

/** Le bâtiment dont le niveau fait le prix de la réparation : lui-même, ou la Caserne pour la garnison. */
function repairBuilding(id: ConditionId): BuildingId {
  return id === 'garrison' ? 'barracks' : id
}

function repairLevel(state: GameState, id: ConditionId): number {
  return Math.max(1, state.levels[repairBuilding(id)])
}

/** Ce qui est abîmé et que rien ne répare encore (les réparations payées en cours n'y sont pas). */
export function repairable(state: GameState): ConditionId[] {
  return (Object.keys(state.conditions) as ConditionId[]).filter((id) => conditionOf(state, id) < INTACT && !repairOf(state, id))
}

/** Ce que coûte la réparation complète de ces bâtiments (ou de la garnison) : du bois et de la pierre, à parts égales. */
export function repairCost(state: GameState, ids: ConditionId[]): Partial<Resources> {
  let each = 0
  for (const id of ids) {
    const level = upgradeCost(getBuilding(repairBuilding(id)), repairLevel(state, id))
    const worth = RESOURCE_IDS.reduce((sum, resource) => sum + (level[resource] ?? 0), 0)
    each += Math.ceil((worth * REPAIR_COST_SHARE * (INTACT - conditionOf(state, id))) / INTACT / 2)
  }
  return { wood: each, stone: each }
}

/** Combien de temps (en millisecondes) dure la réparation complète de ceci. */
export function repairDuration(state: GameState, id: ConditionId): number {
  return Math.ceil((INTACT - conditionOf(state, id)) * repairLevel(state, id) * REPAIR_SECONDS_PER_POINT) * SECOND
}

/** Peut-on réparer ceci (ou tout ce qui est abîmé, `'all'`) ? */
export function checkRepair(state: GameState, target: ConditionId | 'all'): Check {
  if (target !== 'all' && repairOf(state, target)) return { ok: false, reason: 'La réparation est déjà en cours' }
  const ids = repairable(state)
  if (target === 'all' ? ids.length === 0 : !ids.includes(target)) return { ok: false, reason: 'Rien n’est à réparer' }
  return checkPay(state, repairCost(state, target === 'all' ? ids : [target]))
}

/** La réparation payée commence, à l'heure de la partie : chacun a la sienne, sans prendre de place de chantier. */
export function beginRepair(state: GameState, target: ConditionId | 'all'): GameState {
  const ids = target === 'all' ? repairable(state) : [target]
  const at = state.updatedAt
  const conditions = { ...state.conditions }
  for (const id of ids) {
    conditions[id] = {
      ...conditions[id]!,
      value: conditionOf(state, id),
      at,
      repair: { target: INTACT, startedAt: at, endsAt: at + repairDuration(state, id) },
    }
  }
  return { ...state, resources: addResources(state.resources, repairCost(state, ids), -1), conditions }
}

/** Le mode d'essai : les réparations payées en cours finissent tout de suite. */
export function finishRepairs(state: GameState): GameState['conditions'] {
  const conditions = { ...state.conditions }
  for (const id of Object.keys(conditions) as ConditionId[]) {
    const repair = repairOf(state, id)
    if (repair) conditions[id] = { ...conditions[id]!, value: repair.target, at: state.updatedAt, repair: null }
  }
  return conditions
}
