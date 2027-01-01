// Les garnisons, côté serveur. Un membre d'une guilde poste une de ses armées à une tour, au fort ou à un lieu saint de
// sa guilde (POST /api/garrison) : l'armée y marche, et y reste. Sa partie fait foi ; le serveur garde un index des
// armées de chaque poste (garrisonStore.ts), qui suit les parties après chaque ordre (reconcile). Quand une armée
// attaque un poste, le serveur y trouve la garnison à l'heure de son arrivée (gather) : wars.ts joue la bataille. Un
// poste perdu (une tour abattue, le fort tombé ou démoli, un lieu saint repris, un membre qui quitte sa guilde) rappelle
// ses armées : chaque partie, telle qu'elle est enregistrée, les fait rentrer à l'heure dite (withPostLeave).

import type { Hono } from 'hono'
import { parseGarrison, type PostRequest } from '../src/game/actions.ts'
import { GARRISON_MAX_ARMIES, type Point } from '../src/game/config.ts'
import { getPlace } from '../src/game/holy.ts'
import {
  advance,
  armySize,
  checkPostMarch,
  checkPostOrder,
  inGarrison,
  postKey,
  sendToPost,
  startPosting,
  withPostLeave,
  checkPacked,
  type GameState,
  type GarrisonFighter,
  type GuildName,
  type Post,
  type PostOrder,
  type WarPlayer,
} from '../src/game/rules.ts'
import type { Account, Store } from './db.ts'
import type { GarrisonRow } from './garrisonStore.ts'
import { NO_GAME, readJson, type Env, type GameRoutes } from './http.ts'

/** Un poste tel que le serveur le connaît maintenant : le poste, sa place, et la guilde qui le tient (null : personne). */
export interface KnownPost {
  post: Post
  place: Point
  guild: GuildName | null
}

/** Une armée de la garnison d'un poste, à l'arrivée d'un assaillant : de quoi la faire combattre, et à qui écrire l'issue. */
export interface GarrisonEntry extends GarrisonFighter {
  accountId: number
  arriveAt: number
}

export function garrisons(store: Store) {
  /** La guilde de ce numéro, telle que la connaissent ses garnisons et ceux qui les attaquent. */
  function guildName(guildId: number): GuildName | null {
    const guild = store.guilds.findGuild(guildId)
    return guild && { id: guild.id, name: guild.name, tag: guild.tag }
  }

  /**
   * Le poste que demande le navigateur, tel qu'il est maintenant : une tour ou un fort qui existe (et sa guilde), un
   * lieu saint (et la guilde qui le tient, s'il y en a une). null s'il n'existe pas.
   */
  function resolve(request: PostRequest): KnownPost | null {
    if ('structure' in request) {
      const structure = store.guilds.findStructure(request.structure)
      if (!structure) return null
      return {
        post: { type: 'structure', id: structure.id, kind: structure.kind },
        place: { x: structure.x, y: structure.y },
        guild: guildName(structure.guild),
      }
    }
    const place = getPlace(request.place)
    if (!place) return null
    const holding = store.holy.holding(place.id)
    return { post: { type: 'place', place: place.id }, place: { ...place.position }, guild: holding && guildName(holding.guild.id) }
  }

  /**
   * Ces armées quittent leur garnison à l'heure `at` : dans la partie de chacune, telle qu'elle est enregistrée, elles
   * rentreront à cette heure. L'index les oublie.
   */
  function release(rows: GarrisonRow[], at: number) {
    const byAccount = new Map<number, GarrisonRow[]>()
    for (const row of rows) byAccount.set(row.accountId, [...(byAccount.get(row.accountId) ?? []), row])
    for (const [accountId, own] of byAccount) {
      let game = store.loadGame(accountId)
      if (game) {
        for (const row of own) game = withPostLeave(game, row.armyId, at)
        store.saveGame(accountId, game, at)
      }
      for (const row of own) store.garrisons.remove(accountId, row.armyId)
    }
  }

  return {
    resolve,
    guildName,

    /** Toutes les armées de ce poste rentrent : il est tombé, a été démoli, ou repris. */
    releasePost(post: string, at: number) {
      release(store.garrisons.atPost(post), at)
    },

    /** Les armées des bâtiments de cette guilde rentrent : son fort est tombé, ou démoli, et tout le territoire avec lui. */
    releaseStructures(guildId: number, at: number) {
      release(
        store.garrisons.ofGuild(guildId).filter((row) => row.post.startsWith('structure:')),
        at,
      )
    },

    /** Les armées de ce joueur rentrent : il quitte sa guilde (ou en est exclu, ou elle est dissoute). */
    releaseMember(accountId: number, at: number) {
      release(store.garrisons.ofAccount(accountId), at)
    },

    /**
     * Après un ordre, une partie chargée, recommencée ou effacée (`game` null) : l'index suit la partie. Une armée
     * rappelée, partie ailleurs, tombée ou rentrée n'est plus en garnison ; les autres gardent leurs troupes à jour.
     */
    reconcile(accountId: number, game: GameState | null) {
      for (const row of store.garrisons.ofAccount(accountId)) {
        const army = game?.armies.find((candidate) => candidate.id === row.armyId)
        const post = army?.post
        if (!army || !post || post.leaveAt !== null || postKey(post.post) !== row.post) {
          store.garrisons.remove(accountId, row.armyId)
        } else if (armySize(army.troops) !== row.troops) {
          store.garrisons.setTroops(accountId, row.armyId, armySize(army.troops))
        }
      }
    },

    /**
     * La garnison de ce poste (de cette guilde) à l'heure `at`, quand une armée l'attaque : chaque armée arrivée et pas
     * encore rappelée, dans sa partie avancée jusque-là, dans l'ordre de leur arrivée (GARRISON_MAX_ARMIES au plus).
     * `games` : les parties de leurs joueurs telles qu'elles sont enregistrées, où écrire l'issue.
     */
    gather(post: string, guildId: number, at: number, player: (account: Account) => WarPlayer) {
      const games = new Map<number, GameState>()
      const advanced = new Map<number, GameState>()
      const entries: GarrisonEntry[] = []
      for (const row of store.garrisons.atPost(post)) {
        if (row.guildId !== guildId) continue
        if (!games.has(row.accountId)) {
          const game = store.loadGame(row.accountId)
          if (!game) continue
          games.set(row.accountId, game)
          advanced.set(row.accountId, advance(game, at))
        }
        const state = advanced.get(row.accountId)!
        const army = state.armies.find((candidate) => candidate.id === row.armyId)
        const account = store.accountById(row.accountId)
        if (!army?.post || !account || postKey(army.post.post) !== post || !inGarrison(army, at)) continue
        entries.push({ state, army: army.id, player: player(account), accountId: row.accountId, arriveAt: army.post.arriveAt })
      }
      entries.sort((a, b) => a.arriveAt - b.arriveAt || a.accountId - b.accountId || a.army - b.army)
      return { entries: entries.slice(0, GARRISON_MAX_ARMIES), games }
    },
  }
}

export type Garrisons = ReturnType<typeof garrisons>

/**
 * L'adresse des garnisons : POST /api/garrison { post, troops, hero?, dragon? } (une nouvelle armée sort de la cité)
 * ou { post, army } (une armée déjà dehors) → { game, now }. `post` : { structure } (une tour ou le fort de sa guilde,
 * par son numéro) ou { place } (un lieu saint que tient sa guilde).
 */
export function garrisonRoutes(app: Hono<Env>, { store, garrisons, tick, signedIn, loadGame }: GameRoutes & { garrisons: Garrisons }) {
  app.post('/api/garrison', signedIn, async (c) => {
    const request = parseGarrison(await readJson(c))
    if (!request) return c.json({ error: 'Cette garnison n’existe pas.' }, 400)
    const account = c.get('account')

    // Lire la partie, envoyer l'armée et tout enregistrer se fait d'un seul bloc, sans « await ».
    const now = tick()
    return store.transaction(() => {
      const game = loadGame(account)
      if (!game) return c.json({ error: NO_GAME }, 409)
      const member = store.guilds.memberOf(account.id)
      if (!member) return c.json({ error: 'Rejoins d’abord une guilde : on ne tient garnison qu’à ses postes.' }, 409)
      const known = garrisons.resolve(request.post)
      if (!known) return c.json({ error: 'Ce poste n’existe plus.' }, 404)
      if (known.guild?.id !== member.guildId) {
        const error = known.post.type === 'place' ? 'Ta guilde ne tient pas ce lieu saint.' : 'Ce bâtiment n’est pas à ta guilde.'
        return c.json({ error }, 409)
      }
      const key = postKey(known.post)
      const moving = 'army' in request ? request.army : null
      const others = store.garrisons.atPost(key).filter((row) => !(row.accountId === account.id && row.armyId === moving))
      if (others.length >= GARRISON_MAX_ARMIES) {
        return c.json({ error: `La garnison est au complet : ${GARRISON_MAX_ARMIES} armées au plus.` }, 409)
      }
      const current = advance(game, now)
      // Gardée dès maintenant : si la demande est refusée, la suivante n'aura pas à refaire ce calcul.
      store.saveGame(account.id, current, now)
      const order: PostOrder = { post: known.post, guild: known.guild, place: known.place }
      const check =
        'army' in request
          ? checkPostOrder(current, request.army, order)
          : checkPacked(
              checkPostMarch(current, order.place, request.troops, request.hero, request.dragon),
              current,
              request.troops,
              request.supplies,
            )
      if (!check.ok) return c.json({ error: `${check.reason}.` }, 409)

      const next =
        'army' in request
          ? sendToPost(current, request.army, order, now)
          : startPosting(current, order, request.troops, now, request.hero, request.dragon, request.supplies)
      const army = 'army' in request ? next.armies.find((candidate) => candidate.id === request.army)! : next.armies[next.armies.length - 1]
      store.garrisons.put({
        accountId: account.id,
        armyId: army.id,
        guildId: member.guildId,
        post: key,
        arriveAt: army.post!.arriveAt,
        troops: armySize(army.troops),
      })
      store.saveGame(account.id, next, now)
      return c.json({ game: next, now })
    })
  })
}
