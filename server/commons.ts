// Les gisements communs à tous les joueurs : le serveur sait ce qu'il reste de chacun, et qui le récolte. Le premier
// arrivé le prend ; les autres voient qu'il est pris. Les parties n'en ont qu'une copie (src/game/commons.ts) :
// - à chaque demande d'un joueur, `settle` compte ce que ses armées ont récolté, et remet sa copie à jour ;
// - le cœur du serveur (heart.ts) fait de même chaque seconde pour les parties qu'il fait vivre, et `newsFor` lui dit ce
//   qu'il faut écrire dans la partie de ceux dont une armée vise un gisement pris, libéré ou épuisé par un autre.
// Après un arrêt du serveur, les parties rattrapent leur retard l'une après l'autre : si deux armées sont arrivées pendant
// ce temps au même gisement, la première partie rattrapée le garde.

import {
  COMMON_NODE_REFILL_SECONDS,
  COMMON_NODE_RETURN_SECONDS,
  COMMON_NODES_ARMY_RADIUS,
  COMMON_NODES_CITY_RADIUS,
  STRUCTURE_NODE_CLEAR,
} from '../src/game/config.ts'
import { isExplored } from '../src/game/fog.ts'
import { commonSpotsNear, type CommonSpot } from '../src/game/geography.ts'
import {
  aimedNodes,
  armyPosition,
  commonNode,
  commonNodeId,
  commonNodeOf,
  distance,
  exploredAt,
  gatheredNodes,
  getNode,
  withCommonNodes,
  type GameState,
  type NodeNews,
  type ResourceNode,
  type WarPlayer,
} from '../src/game/rules.ts'
import type { SpotRow } from './commonStore.ts'
import type { Store } from './db.ts'

const SECOND = 1000
/** En dessous, c'est un arrondi : le gisement est épuisé, ou n'a pas changé. */
const CRUMBS = 1e-6

export type Commons = ReturnType<typeof commons>

/** Ce joueur, tel qu'on le montre aux autres (sur le gisement qu'il récolte, contre la bande qu'il combat). */
export function playerOf(store: Store, accountId: number): WarPlayer | null {
  const account = store.accountById(accountId)
  const member = account && store.guilds.memberOf(accountId)
  return account && { account: account.id, name: account.name, tag: (member && store.guilds.findGuild(member.guildId)?.tag) ?? null }
}

export function commons(store: Store) {
  /** Ce qu'il y a à cette place en ce moment. Son heure venue, un gisement épuisé est remplacé par un neuf, un entamé se remplit. */
  function spotNow(spot: number, now: number): SpotRow | null {
    const row = store.commons.spot(spot)
    if (row && (row.renewsAt === null || now < row.renewsAt)) return row
    const times = row ? row.times + (row.remaining > CRUMBS ? 0 : 1) : 0
    const fresh = commonNode(commonNodeId(spot, times))
    return fresh && { spot, times, remaining: fresh.remaining, holder: null, renewsAt: null }
  }

  /** L'état de ce gisement précis, ou null s'il n'existe plus (épuisé, ou un autre a pris sa place). */
  function nodeNow(id: number, now: number): SpotRow | null {
    const { spot, times } = commonNodeOf(id)
    const row = spotNow(spot, now)
    return row && row.times === times && row.remaining > CRUMBS ? row : null
  }

  /** Ce gisement, tel que le voit ce joueur (le sien n'est pris par personne d'autre). */
  function seenBy(accountId: number, row: SpotRow): ResourceNode {
    const node = commonNode(commonNodeId(row.spot, row.times))!
    const takenBy = row.holder === null || row.holder === accountId ? null : playerOf(store, row.holder)
    return { ...node, remaining: row.remaining, takenBy }
  }

  /** Plus personne ne le récolte : épuisé, il reviendra bientôt ; entamé, il se remplira plus tard. */
  function release(row: SpotRow, now: number) {
    const empty = row.remaining <= CRUMBS
    store.commons.save({
      ...row,
      holder: null,
      renewsAt: now + (empty ? COMMON_NODE_RETURN_SECONDS : COMMON_NODE_REFILL_SECONDS) * SECOND,
    })
    if (empty) store.commons.forgetNode(commonNodeId(row.spot, row.times))
  }

  /** Compte ce que les armées de cette partie ont récolté, leur donne les gisements libres où elles sont, et rend les autres. */
  function account(accountId: number, game: GameState, now: number) {
    if (!game.commonNodes) return
    for (const [key, amount] of Object.entries(game.harvested)) {
      const id = Number(key)
      const taken = amount - store.commons.credited(accountId, id)
      const row = taken > 0 ? nodeNow(id, now) : null
      if (!row) continue
      store.commons.setCredited(accountId, id, amount)
      const left = { ...row, remaining: Math.max(0, row.remaining - taken) }
      // (S'il l'a récolté et quitté entre deux passages, personne ne le tient : il est épuisé, ou se remplira.)
      if (left.holder === null || left.remaining <= CRUMBS) release(left, now)
      else store.commons.save(left)
    }
    const gathered = new Set(gatheredNodes(game).map(({ node }) => node))
    for (const row of store.commons.held()) {
      if (row.holder === accountId && !gathered.has(commonNodeId(row.spot, row.times))) release(row, now)
    }
    for (const id of gathered) {
      const row = nodeNow(id, now)
      if (row && row.holder === null) store.commons.save({ ...row, holder: accountId, renewsAt: null })
    }
  }

  /** Les gisements que voit ce joueur : autour de sa cité et de ses armées, sur les terres explorées, et ceux qu'il vise. */
  function view(accountId: number, game: GameState, now: number): ResourceNode[] {
    const fog = exploredAt(game, now)
    const spots = new Map<number, CommonSpot>()
    const look = (around: CommonSpot[]) => {
      for (const one of around) if (isExplored(fog, one.position)) spots.set(one.spot, one)
    }
    look(commonSpotsNear(game.city, COMMON_NODES_CITY_RADIUS))
    for (const army of game.armies) look(commonSpotsNear(armyPosition(army, now), COMMON_NODES_ARMY_RADIUS))

    const aimed = new Set(aimedNodes(game).map((id) => commonNodeOf(id).spot))
    const nodes: ResourceNode[] = []
    const reach = Math.max(0, ...[...spots.values()].map(({ position }) => distance(position, game.city))) + STRUCTURE_NODE_CLEAR
    const buildings = store.guilds.structuresNear(game.city, reach)
    for (const { spot, position } of spots.values()) {
      if (aimed.has(spot)) continue
      const row = spotNow(spot, now)
      if (!row || row.remaining <= CRUMBS) continue
      // Un fort ou une tour bâti là couvre le gisement, sauf pour qui le récolte encore.
      if (row.holder === null && buildings.some((building) => distance(building, position) < STRUCTURE_NODE_CLEAR)) continue
      nodes.push(seenBy(accountId, row))
    }
    for (const id of aimedNodes(game)) {
      const row = nodeNow(id, now)
      if (row) nodes.push(seenBy(accountId, row))
    }
    return nodes
  }

  return {
    account,
    view,

    /** La partie d'un joueur, avancée jusqu'à maintenant : ses récoltes comptées, et les gisements tels qu'ils sont. */
    settle(accountId: number, game: GameState, now: number): GameState {
      account(accountId, game, now)
      const fresh = withCommonNodes(game, game.commonNodes ? view(accountId, game, now) : view(accountId, { ...game, armies: [] }, now))
      const harvested = Object.fromEntries(Object.entries(fresh.harvested).filter(([id]) => nodeNow(Number(id), now)))
      return { ...fresh, harvested }
    },

    /** Ce que cette partie (sa copie vivante, à l'heure) ne sait pas encore des gisements que visent ses armées. */
    newsFor(accountId: number, game: GameState, now: number): NodeNews[] {
      if (!game.commonNodes) return []
      const gathered = new Set(gatheredNodes(game).map(({ node }) => node))
      return aimedNodes(game).flatMap((id) => {
        const known = getNode(game, id)
        if (!known || game.nodeNews.some((news) => news.node === id)) return []
        const row = nodeNow(id, now)
        const truth = row && seenBy(accountId, row)
        const holder = truth?.takenBy?.account ?? null
        if (truth && holder === (known.takenBy?.account ?? null)) {
          // Ce qu'il en reste ne compte que pour qui peut le récolter ; sa propre récolte, on la compte un peu en retard.
          const less = known.remaining - truth.remaining
          if (holder !== null || (gathered.has(id) ? less < 1 : Math.abs(less) < 1)) return []
        }
        // Juste après le pas du monde de cette seconde, que la copie a déjà fait : rejouée, la partie fera pareil.
        return [{ at: now + 1, node: id, remaining: truth?.remaining ?? 0, takenBy: truth?.takenBy ?? null }]
      })
    },

    /** Les gisements tenus par des joueurs dont aucune armée n'est plus dehors sont rendus. */
    sweep(out: (accountId: number) => boolean, now: number) {
      for (const row of store.commons.held()) if (!out(row.holder!)) release(row, now)
    },

    /** La partie de ce joueur est effacée : ce qu'il récoltait est libre. */
    forget(accountId: number, now: number) {
      for (const row of store.commons.held()) if (row.holder === accountId) release(row, now)
      store.commons.forgetAccount(accountId)
    },
  }
}
