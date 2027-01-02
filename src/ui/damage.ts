// L'état des bâtiments et de la garnison, pour l'écran : ce qu'il en reste, son palier (pour choisir l'image), et où en est
// sa réparation (pour les barres). Les règles sont dans game/condition.ts et game/damage.ts.

import { BUILDINGS, SOUND_CONDITION, WEAK_CONDITION, type RaceId } from '../game/config'
import {
  conditionOf,
  defenseShare,
  INTACT,
  outputShare,
  repairOf,
  shelterShare,
  type ConditionId,
  type Damage,
  type GameState,
} from '../game/rules'
import { buildingNameOf } from '../game/peoples'

/** Le palier visuel : intact (au-dessus de 80), abîmé (de 50 à 80), très abîmé (en dessous de 50). */
export type DamageStage = 'intact' | 'worn' | 'ruined'

export interface DamageView {
  id: ConditionId
  /** Son état exact, de 0 à 100, et celui qu'on écrit : 100 seulement quand il est intact. */
  condition: number
  percent: number
  stage: DamageStage
  /** La réparation payée en cours : son avancement (de 0 à 1) et le temps qui reste, en millisecondes ; null sans elle. */
  repair: { progress: number; left: number } | null
}

export function damageStage(condition: number): DamageStage {
  return condition > SOUND_CONDITION ? 'intact' : condition >= WEAK_CONDITION ? 'worn' : 'ruined'
}

/** L'état d'un bâtiment (ou de la garnison) à l'instant `now`. Un bâtiment pas encore construit est intact. */
export function damageOf(state: GameState, id: ConditionId, now: number): DamageView {
  const built = id === 'garrison' || state.levels[id] > 0
  const condition = built ? conditionOf(state, id, now) : INTACT
  const repair = built ? repairOf(state, id, now) : null
  return {
    id,
    condition,
    percent: condition >= INTACT ? INTACT : Math.min(INTACT - 1, Math.ceil(condition)),
    stage: damageStage(condition),
    repair: repair && {
      progress: Math.min(1, Math.max(0, (now - repair.startedAt) / (repair.endsAt - repair.startedAt))),
      left: repair.endsAt - now,
    },
  }
}

/** Tout ce qui n'est pas intact, dans l'ordre des bâtiments, puis la garnison. */
export function damagedOf(state: GameState, now: number): DamageView[] {
  const ids: ConditionId[] = [...BUILDINGS.map((building) => building.id), 'garrison']
  return ids.map((id) => damageOf(state, id, now)).filter((view) => view.condition < INTACT)
}

export const STAGE_NAMES: Record<DamageStage, string> = { intact: 'en bon état', worn: 'abîmé', ruined: 'très abîmé' }

/** Son nom, dans la langue de ce peuple. */
export function conditionName(race: RaceId, id: ConditionId): string {
  return id === 'garrison' ? 'Garnison' : buildingNameOf(race, id)
}

const percentOf = (share: number) => `${Math.round(share * 100)} %`

/** Ce que change cet état, en une phrase ; '' quand il ne change rien. */
export function conditionEffect(id: ConditionId, condition: number): string {
  if (id === 'walls')
    return `Les murs défendent à ${percentOf(defenseShare(condition))} : leurs gardes, et la vie qu’ils ajoutent aux troupes.`
  if (id === 'garrison') return `Pendant un siège, les troupes de la cité ont ${percentOf(defenseShare(condition))} de leur vie.`
  if (BUILDINGS.some((building) => building.id === id && building.produces)) {
    const share = outputShare(condition)
    return share < 1 ? `Il ne produit plus que ${percentOf(share)}.` : ''
  }
  if (id === 'warehouse') {
    const share = shelterShare(condition)
    return share < 1 ? `Il ne met plus à l’abri que ${percentOf(share)} de ce qu’il protège.` : ''
  }
  return condition <= SOUND_CONDITION ? 'Il fonctionne comme d’habitude.' : ''
}

/** Les dégâts d'un assaut : « Remparts −40 %, Garnison −30 %, Ferme −25 % » ; '' s'il n'a rien abîmé. */
export function damageText(race: RaceId, damage: Damage[] | undefined): string {
  return (damage ?? []).map(({ id, from, to }) => `${conditionName(race, id)} −${Math.max(1, Math.round(from - to))} %`).join(', ')
}
