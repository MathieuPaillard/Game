// Plusieurs armées choisies à la fois : à qui l'ordre commun s'adresse, et pourquoi les autres n'en veulent pas.
//
// Le serveur ne connaît pas les groupes : l'écran lui envoie un ordre par armée, comme si le joueur les avait donnés l'un
// après l'autre. Ces fonctions ne changent rien : elles disent quels ordres envoyer.

import {
  armyBattle,
  checkOrder,
  checkPlan,
  distance,
  getArmy,
  getHeroDef,
  postText,
  soloDragon,
  targetPosition,
  warGoalText,
  type FieldArmy,
  type GameState,
  type Target,
} from '../game/rules'
import { of } from '../game/words'

/** Une armée qui n'a pas suivi l'ordre commun, et pourquoi. */
export interface Refusal {
  army: number
  name: string
  reason: string
}
export interface GroupOrders {
  /** Les ordres à envoyer, un par armée. */
  orders: { army: number; target: Target }[]
  refused: Refusal[]
}
export interface GroupPlans {
  /** Le plan complet de chaque armée, étape ajoutée comprise. */
  plans: { army: number; steps: Target[] }[]
  refused: Refusal[]
}

/** Le nom d'une armée : « Armée de Garrok », « Armée sans héros », ou « Dragon » pour le dragon parti seul. */
export function armyName(army: FieldArmy): string {
  if (soloDragon(army)) return 'Dragon'
  return army.hero === null ? 'Armée sans héros' : `Armée ${of(getHeroDef(army.hero).name)}`
}

/**
 * Ce qui retient une armée : un toucher sur la carte ne la dégage pas d'une bataille, d'une marche de guerre ou d'une
 * garnison, seul le bouton de sa fiche le fait. Se tourner vers un autre adversaire de sa mêlée reste possible.
 */
export function heldBy(state: GameState, army: FieldArmy, to: Target): 'battle' | 'war' | 'post' | 'rally' | null {
  if (army.war) return 'war'
  if (army.post) return 'post'
  if (army.rally) return 'rally'
  if (army.status !== 'fighting') return null
  const sameMelee = armyBattle(state, army.id)?.battle.foes.some(
    (foe) =>
      (to.type === 'band' && foe.band === to.band) ||
      (to.type === 'camp' && foe.camp === to.camp) ||
      (to.type === 'place' && foe.foe.type === 'place' && foe.foe.place === to.place),
  )
  return sameMelee ? null : 'battle'
}

function heldText(state: GameState, army: FieldArmy, to: Target): string | null {
  const held = heldBy(state, army, to)
  if (held === 'battle') return 'elle se bat'
  if (held === 'war' && army.war) return `elle ${army.war.prey ? 'poursuit' : 'marche sur'} ${warGoalText(army.war)}`
  if (held === 'rally') return 'elle participe à un ralliement'
  if (held === 'post' && army.post) return `elle est en garnison (${postText(army.post)})`
  return null
}

/** Envoyées au même endroit, les armées s'y rangent côte à côte : l'une sur l'autre, on ne pourrait plus les toucher. */
const SPACING = 90

/** Les places possibles d'une armée : la sienne dans le rang, sinon (dans une montagne…) l'endroit même qu'on a touché. */
function places(to: Target, shift: number): Target[] {
  return to.type === 'point' && shift !== 0 ? [{ ...to, x: Math.round(to.x + shift) }, to] : [to]
}

/**
 * Les armées du groupe, dans l'ordre où on leur parle. Pour un gisement, d'abord celle qui y récolte déjà, puis la plus
 * proche. Sinon, d'ouest en est : chacune prend sa place dans le rang sans croiser les autres.
 */
function members(state: GameState, ids: number[], to: Target): FieldArmy[] {
  const armies = ids.flatMap((id) => getArmy(state, id) ?? [])
  const place = to.type === 'node' ? targetPosition(state, to) : null
  if (to.type !== 'node' || !place) return armies.sort((a, b) => a.position.x - b.position.x || a.id - b.id)
  const rank = (army: FieldArmy) => (army.order?.type === 'node' && army.order.node === to.node ? -1 : distance(army.position, place))
  return armies.sort((a, b) => rank(a) - rank(b))
}

/** Parcourt le groupe. `accept` rend la raison d'un refus, ou null si l'armée suit ; `shift` : son décalage dans le rang. */
function gather(
  state: GameState,
  ids: number[],
  to: Target,
  held: (army: FieldArmy) => string | null,
  accept: (army: FieldArmy, shift: number) => string | null,
): Refusal[] {
  const refused: Refusal[] = []
  const refuse = (army: FieldArmy, reason: string) => refused.push({ army: army.id, name: armyName(army), reason })
  const free = members(state, ids, to).filter((army) => {
    const reason = held(army)
    if (reason) refuse(army, reason)
    return reason === null
  })
  let gathered = false
  free.forEach((army, i) => {
    // Un gisement ne nourrit qu'une armée : dès que l'une y va, les autres gardent leur ordre.
    const reason = gathered ? 'une seule armée récolte un gisement' : accept(army, (i - (free.length - 1) / 2) * SPACING)
    if (reason) refuse(army, reason)
    else if (to.type === 'node') gathered = true
  })
  return refused
}

/** « Aucun chemin n’y mène » devient « aucun chemin n’y mène », après le nom de l'armée. */
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

/** Un ordre commun : celui de chaque armée qui peut le suivre, et les autres, qui continuent ce qu'elles faisaient. */
export function groupOrders(state: GameState, ids: number[], to: Target): GroupOrders {
  const orders: GroupOrders['orders'] = []
  const refused = gather(
    state,
    ids,
    to,
    (army) => heldText(state, army, to),
    (army, shift) => {
      const tries = places(to, shift).map((target) => ({ target, check: checkOrder(state, army.id, target) }))
      const good = tries.find((one) => one.check.ok)
      if (good) orders.push({ army: army.id, target: good.target })
      const last = tries[tries.length - 1].check
      return good || last.ok ? null : lower(last.reason)
    },
  )
  return { orders, refused }
}

/** Une étape de plus dans le plan de marche de chaque armée du groupe. (Une armée qui se bat la suivra après.) */
export function groupPlans(state: GameState, ids: number[], step: Target): GroupPlans {
  const plans: GroupPlans['plans'] = []
  const refused = gather(
    state,
    ids,
    step,
    () => null,
    (army, shift) => {
      const tries = places(step, shift).map((target) => {
        const steps = [...army.plan, target]
        return { steps, check: checkPlan(state, army.id, steps) }
      })
      const good = tries.find((one) => one.check.ok)
      if (good) plans.push({ army: army.id, steps: good.steps })
      const last = tries[tries.length - 1].check
      return good || last.ok ? null : lower(last.reason)
    },
  )
  return { plans, refused }
}

/** Le groupe quand on touche une armée : elle y entre, ou en sort si elle y était. */
export function toggled(ids: number[], army: number): number[] {
  return ids.includes(army) ? ids.filter((id) => id !== army) : [...ids, army]
}
