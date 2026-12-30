// Les éclaireurs qui espionnent, côté serveur. Un éclaireur part (POST /api/spy) voir la cité d'un autre joueur, ou le
// poste d'une autre guilde (une tour, son fort, la garnison d'un lieu saint qu'elle tient) : le serveur note
// l'espionnage et l'heure de son arrivée, que les règles connaissent dès le départ. Chaque demande traite d'abord les
// attaques et les espionnages arrivés, dans l'ordre de leurs heures (app.ts) : à l'arrivée de l'éclaireur, le serveur
// regarde la cité telle qu'elle est alors (sa partie avancée jusque-là, sans l'enregistrer), ou la garnison du poste,
// et écrit ce qu'il a vu dans la partie de celui qui l'a envoyé, telle qu'elle était enregistrée : elle l'apprend à
// l'heure exacte. Le joueur espionné en est prévenu : un espion repéré dans sa partie ; pour un poste, un mot dans la
// discussion de sa guilde. On n'espionne que ce qu'on a vu (une terre explorée), et pas les siens.

import type { Hono } from 'hono'
import { parseSpy, type PostRequest } from '../src/game/actions.ts'
import type { Point } from '../src/game/config.ts'
import {
  advance,
  checkExplored,
  checkSpy,
  checkSpyTarget,
  postKey,
  spyCity,
  spyPost,
  startSpying,
  withSpotted,
  withSpyResult,
  type Check,
  type GameState,
  type SpyOrder,
  type SpyResult,
} from '../src/game/rules.ts'
import { fortHits } from '../src/game/territory.ts'
import { of, playerName } from '../src/game/words.ts'
import type { Account, Store } from './db.ts'
import type { Garrisons } from './garrisons.ts'
import { NO_GAME, readJson, type Env, type GameRoutes, type Refusal } from './http.ts'
import type { Spy } from './spyStore.ts'
import { enemyCity, enemyPost, ours, type Wars } from './wars.ts'

/** Les espionnages : ce que voient les éclaireurs à leur arrivée, et l'oubli de ceux qui ne partiront plus. */
export function spies(store: Store, garrisons: Garrisons, wars: Wars) {
  /**
   * Un espionnage arrivé : ce qu'a vu l'éclaireur, écrit dans la partie de celui qui l'a envoyé ; le joueur espionné en
   * est prévenu. Une cité partie (ou effacée), un poste tombé ou repris : l'éclaireur n'a trouvé personne.
   */
  function deliver(spy: Spy, now: number) {
    const game = store.loadGame(spy.spyId)
    const scout = game?.scouts.find((entry) => entry.spy === spy.id)
    const account = store.accountById(spy.spyId)
    if (!game || !scout || !account) return
    const at = scout.arriveAt
    const seen = (result: SpyResult) => store.saveGame(spy.spyId, withSpyResult(game, spy.id, result), now)
    const spotter = wars.player(account)
    const target = scout.target
    if (target.type === 'player') {
      const city = spy.targetId === null ? null : store.loadGame(spy.targetId)
      if (spy.targetId === null || !city || city.city.x !== scout.place.x || city.city.y !== scout.place.y) {
        return seen({ type: 'missed' })
      }
      seen(spyCity(advance(city, at), at))
      store.saveGame(spy.targetId, withSpotted(city, { id: spy.id, at, spy: spotter }), now)
      return
    }
    if (target.type !== 'post') return
    const post = target.post
    const structure = post.type === 'structure' ? store.guilds.findStructure(post.id) : null
    const holder = post.type === 'structure' ? structure?.guild : store.holy.holding(post.place)?.guild.id
    if (holder !== target.guild.id) return seen({ type: 'missed' })
    // La garnison telle qu'elle est à l'arrivée de l'éclaireur (comme pour une attaque), et ce qu'endure encore le fort.
    const { entries } = garrisons.gather(postKey(post), target.guild.id, at, wars.player)
    seen(spyPost(entries, structure?.kind === 'fort' ? fortHits(structure, at) : null))
    store.guilds.addMessage(target.guild.id, null, `🔍 Un éclaireur ${of(playerName(spotter))} a espionné ${ours(target)}.`, at)
  }

  return {
    /** Traite un espionnage arrivé, puis l'oublie (app.ts les traite dans l'ordre de leurs heures, avec les attaques). */
    play(spy: Spy, now: number) {
      deliver(spy, now)
      store.spies.remove(spy.id)
    },

    /** Un espionnage que les règles n'ont pas su jouer : il est oublié, et l'éclaireur rentre sans avoir rien vu. */
    abandon(spy: Spy, now: number) {
      store.spies.remove(spy.id)
      try {
        const game = store.loadGame(spy.spyId)
        if (game) store.saveGame(spy.spyId, withSpyResult(game, spy.id, { type: 'missed' }), now)
      } catch (error) {
        console.error(`L’espionnage ${spy.id} n’a pas pu être rangé dans une partie.`, error)
      }
    },

    /** Après un ordre (ou une partie effacée, `game` null) : les espionnages dont l'éclaireur n'est plus en route sont oubliés. */
    reconcile(accountId: number, game: GameState | null) {
      for (const spy of store.spies.bySpy(accountId)) {
        if (!game?.scouts.some((scout) => scout.spy === spy.id)) store.spies.remove(spy.id)
      }
    },
  }
}

export type Spies = ReturnType<typeof spies>

/**
 * L'adresse des espionnages : POST /api/spy { target } (la cité d'un autre joueur : son compte) ou { post } ({ structure }
 * : une tour ou le fort d'une autre guilde ; { place } : un lieu saint qu'une autre guilde tient) → { game, now }.
 */
export function spyRoutes(
  app: Hono<Env>,
  { store, garrisons, wars, tick, signedIn, loadGame }: GameRoutes & { garrisons: Garrisons; wars: Wars },
) {
  /** Ce que vise un espionnage : la cité ou le poste, sa place, si l'on peut l'espionner (demandé après l'exploration), et comment le noter (qui renvoie son numéro). */
  type Aim = { target: SpyOrder['target']; place: Point; open: () => Check; note: () => number }

  /** La cité d'un autre joueur, hors de sa guilde, que son Château n'abrite plus. */
  function cityAim(account: Account, targetId: number, now: number): Aim | Refusal {
    const city = enemyCity(store, account, targetId)
    if ('error' in city) return city
    return {
      // Encore à l'abri des autres joueurs (son Château), ou non.
      open: () => checkSpyTarget(city.game, now),
      target: { type: 'player', ...wars.player(city.enemy) },
      place: { ...city.game.city },
      note: () => store.spies.add(account.id, { targetId: city.enemy.id }, now),
    }
  }

  /** Le poste d'une autre guilde. */
  function postAim(account: Account, request: PostRequest, now: number): Aim | Refusal {
    const unheld = 'Aucune guilde ne tient ce lieu saint : il n’y a pas de garnison à espionner.'
    const known = enemyPost(store, garrisons, account, request, unheld)
    if ('error' in known) return known
    return {
      open: () => ({ ok: true }),
      target: { type: 'post', post: known.post, guild: known.guild },
      place: known.place,
      note: () => store.spies.add(account.id, { post: postKey(known.post), guildId: known.guild.id }, now),
    }
  }

  app.post('/api/spy', signedIn, async (c) => {
    const request = parseSpy(await readJson(c))
    if (!request) return c.json({ error: 'Cet espionnage n’existe pas.' }, 400)
    const account = c.get('account')

    // Lire les parties, envoyer l'éclaireur et tout enregistrer se fait d'un seul bloc, sans « await ».
    const now = tick()
    return store.transaction(() => {
      const game = loadGame(account)
      if (!game) return c.json({ error: NO_GAME }, 409)
      const current = advance(game, now)
      // Gardée dès maintenant : si la demande est refusée, la suivante n'aura pas à refaire ce calcul.
      store.saveGame(account.id, current, now)
      const aim = 'post' in request ? postAim(account, request.post, now) : cityAim(account, request.target, now)
      if ('error' in aim) return c.json({ error: aim.error }, aim.status)
      // L'espionnage est-il possible, vers cette place encore sous la brume ou non ?
      for (const check of [checkExplored(current, aim.place, now), aim.open(), checkSpy(current, aim.place)]) {
        if (!check.ok) return c.json({ error: `${check.reason}.` }, 409)
      }

      // L'espionnage est noté, puis l'éclaireur part ; on sait alors quand il arrivera.
      const order: SpyOrder = { id: aim.note(), target: aim.target, place: aim.place }
      const next = startSpying(current, order, now)
      const scout = next.scouts.find((entry) => entry.spy === order.id)!
      store.spies.setArrival(order.id, scout.arriveAt)
      store.saveGame(account.id, next, now)
      return c.json({ game: next, now })
    })
  })
}
