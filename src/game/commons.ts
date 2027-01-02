// Les gisements communs à tous les joueurs, en ligne. Une place de la carte a toujours le même (sa ressource, son
// niveau), et chaque fois qu'il revient, c'est un nouveau gisement, avec un nouveau numéro : ce numéro dit donc tout de
// lui. Seul le serveur sait ce qu'il en reste et qui le récolte (server/commons.ts) : une partie n'en a qu'une copie, dans
// `nodes`. Il la rafraîchit à chaque demande du joueur ; et pour ceux que visent ses armées, il écrit d'avance dans la
// partie ce qui leur arrive, à son heure (`nodeNews`) : rejouée plus tard, une absence donne le même résultat.

import { COMMON_NODE_RICHNESS } from './config.ts'
import { commonSpotAt } from './geography.ts'
import type { FieldArmy, GameState, NodeNews, ResourceNode, Target } from './state.ts'
import { getNode, updateArmy } from './basics.ts'
import { chance } from './chance.ts'
import { nodeAmount, nodeLevelAt, nodeResource } from './monsters.ts'
import { nextStep, outrunAt } from './armies.ts'

/** Combien de fois un gisement peut revenir à sa place avant que les numéros ne se mélangent : bien plus qu'il n'en faut. */
const RETURNS = 1e9

/** Le numéro du gisement de cette place, revenu `times` fois. */
export function commonNodeId(spot: number, times: number): number {
  return spot * RETURNS + times
}

/** De quel gisement ce numéro parle : sa place, et combien de fois il y est revenu. */
export function commonNodeOf(id: number): { spot: number; times: number } {
  return { spot: Math.floor(id / RETURNS), times: id % RETURNS }
}

/** Ce qu'il y a à chaque place, déjà cherché : la ressource, le niveau et le contenu n'y changent jamais. */
const known = new Map<number, Omit<ResourceNode, 'id'>>()

/** Le gisement commun de ce numéro, plein et libre ; null si sa place n'existe pas. */
export function commonNode(id: number): ResourceNode | null {
  const { spot } = commonNodeOf(id)
  let node = known.get(spot)
  if (!node) {
    const position = commonSpotAt(spot)
    if (!position) return null
    const resource = nodeResource(position, chance('gisement', spot))
    const level = nodeLevelAt(position)
    node = { resource, level, position, remaining: nodeAmount(resource, level) * COMMON_NODE_RICHNESS, takenBy: null }
    known.set(spot, node)
  }
  return { id, ...node }
}

/**
 * Les gisements de cette partie s'effacent, pour laisser la place à ceux de tous. Une armée qui récoltait (ou partait
 * récolter) rentre à la cité avec ce qu'elle porte ; les récoltes prévues sortent des plans de marche.
 */
export function joinCommonNodes(state: GameState): GameState {
  // (Celui qu'un sort a fait pousser n'est qu'à cette partie : il reste.)
  const sprung = state.nodes.filter((node) => node.sprung !== undefined)
  const leaves = (step: Target) => step.type === 'node' && !sprung.some((node) => node.id === step.node)
  const armies = state.armies.map((army): FieldArmy => {
    const plan = army.plan.filter((step) => !leaves(step))
    if (!army.order || !leaves(army.order)) return { ...army, plan }
    const next: FieldArmy =
      plan.length > 0 ? nextStep(state, { ...army, plan }) : { ...army, plan, order: { type: 'city' }, status: 'marching' }
    // Attaquée en chemin, elle finit d'abord sa bataille.
    return army.status === 'fighting' ? { ...next, status: 'fighting' } : next
  })
  return { ...state, armies, nodes: sprung, nextNodeAt: null, commonNodes: true, nodeNews: [], harvested: {} }
}

const isOrderedTo = (army: FieldArmy, node: number) => army.order?.type === 'node' && army.order.node === node

/** Ce gisement est-il commun à tous ? (Le serveur ne connaît pas ceux qu'un sort fait pousser pour un seul joueur.) */
const isShared = (state: GameState, id: number) => getNode(state, id)?.sprung === undefined

/** Les gisements communs que ses armées récoltent ou vont récolter, maintenant ou plus tard dans leur plan. */
export function aimedNodes(state: GameState): number[] {
  const steps = state.armies.flatMap((army) => [...(army.order ? [army.order] : []), ...army.plan])
  return [...new Set(steps.flatMap((step) => (step.type === 'node' && isShared(state, step.node) ? [step.node] : [])))]
}

/** Les gisements communs que ses armées récoltent en ce moment, et l'armée de chacun. */
export function gatheredNodes(state: GameState): { node: number; army: number }[] {
  return state.armies.flatMap((army) =>
    army.status === 'gathering' && army.order?.type === 'node' && isShared(state, army.order.node)
      ? [{ node: army.order.node, army: army.id }]
      : [],
  )
}

/** Les armées qui récoltaient un gisement qu'un autre joueur a pris avant elles le lui laissent. */
function yieldNodes(state: GameState, at: number): GameState {
  let next = state
  for (const army of state.armies) {
    const node = army.status === 'gathering' && army.order?.type === 'node' ? getNode(state, army.order.node) : undefined
    if (node?.takenBy) next = updateArmy(next, outrunAt(next, army, node, node.takenBy, at))
  }
  return next
}

/** La partie, avec les gisements communs tels que le serveur les connaît en ce moment (`nodes` : tous ceux que voit le joueur). */
export function withCommonNodes(state: GameState, nodes: ResourceNode[]): GameState {
  const joined = state.commonNodes ? state : joinCommonNodes({ ...state, commonNodesAt: state.commonNodesAt ?? state.updatedAt })
  // Le serveur compte une récolte en cours de loin en loin : la partie, elle, sait déjà ce que son armée a pris depuis.
  const fresh = nodes.map((node) => {
    const own = getNode(joined, node.id)
    const gathering = own && joined.armies.some((army) => army.status === 'gathering' && isOrderedTo(army, node.id))
    return gathering && own.remaining < node.remaining ? { ...node, remaining: own.remaining } : node
  })
  const sprung = joined.nodes.filter((node) => node.sprung !== undefined)
  return yieldNodes({ ...joined, nodes: [...sprung, ...fresh] }, state.updatedAt)
}

/** La partie, prévenue de ce qui arrivera à un gisement (écrit par le serveur ; voir nodeNewsArrives). */
export function withNodeNews(state: GameState, news: NodeNews[]): GameState {
  return { ...state, nodeNews: [...state.nodeNews, ...news] }
}

/** À son heure : le gisement est pris par un autre joueur, libéré, ou épuisé (il disparaît). */
export function nodeNewsArrives(state: GameState, news: NodeNews): GameState {
  const nodes =
    news.remaining > 0
      ? state.nodes.map((node) => (node.id === news.node ? { ...node, remaining: news.remaining, takenBy: news.takenBy } : node))
      : state.nodes.filter((node) => node.id !== news.node)
  const nodeNews = state.nodeNews.filter((other) => other.at !== news.at || other.node !== news.node)
  return yieldNodes({ ...state, nodes, nodeNews }, news.at)
}
