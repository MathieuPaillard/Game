// Les éclaireurs qui espionnent, côté serveur. Un éclaireur part (POST /api/spy) voir la cité d'un autre joueur, ou le
// poste d'une autre guilde (une tour, son fort, la garnison d'un lieu saint qu'elle tient) : le serveur note
// l'espionnage et l'heure de son arrivée, que les règles connaissent dès le départ. Chaque demande traite d'abord les
// attaques et les espionnages arrivés, dans l'ordre de leurs heures (app.ts) : à l'arrivée de l'éclaireur, le serveur
// regarde la cité telle qu'elle est alors (sa partie avancée jusque-là, sans l'enregistrer), ou la garnison du poste,
// et écrit ce qu'il a vu dans la partie de celui qui l'a envoyé, telle qu'elle était enregistrée : elle l'apprend à
// l'heure exacte. Le joueur espionné en est prévenu : un espion repéré dans sa partie ; pour un poste, un mot dans la
// discussion de sa guilde. On n'espionne que ce qu'on a vu (une terre explorée), et pas les siens.

import type { Hono, MiddlewareHandler } from 'hono'
import { parseSpy } from '../src/game/actions.ts'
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
  type GameState,
  type SpyOrder,
  type SpyResult,
} from '../src/game/rules.ts'
import { restoreState } from '../src/game/save.ts'
import { fortHits } from '../src/game/territory.ts'
import type { Account, Store } from './db.ts'
import type { Garrisons } from './garrisons.ts'
import { readJson, type Env } from './http.ts'
import type { Spy } from './spyStore.ts'
import { named, ours, type Wars } from './wars.ts'

/** « de Morgane », « d’Arthur » : le complément du nom d'un joueur, élidé devant une voyelle. */
function of(name: string): string {
  return /^[aeiouyhàâéèêëîïôöûü]/i.test(name) ? `d’${name}` : `de ${name}`
}

/** Les espionnages : ce que voient les éclaireurs à leur arrivée, et l'oubli de ceux qui ne partiront plus. */
export function spies(store: Store, garrisons: Garrisons, wars: Wars) {
  function stored(accountId: number): GameState | null {
    return restoreState(store.loadGame(accountId))
  }

  /**
   * Un espionnage arrivé : ce qu'a vu l'éclaireur, écrit dans la partie de celui qui l'a envoyé ; le joueur espionné en
   * est prévenu. Une cité partie (ou effacée), un poste tombé ou repris : l'éclaireur n'a trouvé personne.
   */
  function deliver(spy: Spy, now: number) {
    const game = stored(spy.spyId)
    const scout = game?.scouts.find((entry) => entry.spy === spy.id)
    const account = store.accountById(spy.spyId)
    if (!game || !scout || !account) return
    const at = scout.arriveAt
    const seen = (result: SpyResult) => store.saveGame(spy.spyId, withSpyResult(game, spy.id, result), now)
    const spotter = wars.player(account)
    const target = scout.target
    if (target.type === 'player') {
      const city = spy.targetId === null ? null : stored(spy.targetId)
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
    store.guilds.addMessage(target.guild.id, null, `🔍 Un éclaireur ${of(named(spotter))} a espionné ${ours(target)}.`, at)
  }

  return {
    /** Traite un espionnage arrivé, puis l'oublie (app.ts les traite dans l'ordre de leurs heures, avec les attaques). */
    play(spy: Spy, now: number) {
      deliver(spy, now)
      store.spies.remove(spy.id)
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
  {
    store,
    garrisons,
    wars,
    tick,
    signedIn,
    loadGame,
  }: {
    store: Store
    garrisons: Garrisons
    wars: Wars
    tick: () => number
    signedIn: MiddlewareHandler<Env>
    loadGame: (account: Account) => GameState | null
  },
) {
  app.post('/api/spy', signedIn, async (c) => {
    const request = parseSpy(await readJson(c))
    if (!request) return c.json({ error: 'Cet espionnage n’existe pas.' }, 400)
    const account = c.get('account')

    // Lire les parties, envoyer l'éclaireur et tout enregistrer se fait d'un seul bloc, sans « await ».
    const now = tick()
    const game = loadGame(account)
    if (!game) return c.json({ error: 'Choisis d’abord ta race.' }, 409)
    const current = advance(game, now)
    const mine = store.guilds.memberOf(account.id)
    /** L'espionnage est-il possible, vers cette place encore sous la brume ou non ? Sinon, pourquoi. */
    const refusal = (place: { x: number; y: number }) => {
      for (const check of [checkExplored(current, place, now), checkSpy(current, place)]) {
        if (!check.ok) return c.json({ error: `${check.reason}.` }, 409)
      }
      return null
    }

    let order: SpyOrder
    if ('post' in request) {
      const known = garrisons.resolve(request.post)
      if (!known) return c.json({ error: 'Ce poste n’existe plus.' }, 404)
      if (!known.guild) return c.json({ error: 'Aucune guilde ne tient ce lieu saint : il n’y a pas de garnison à espionner.' }, 409)
      if (mine && mine.guildId === known.guild.id) return c.json({ error: 'Ce poste est à ta guilde.' }, 409)
      const refused = refusal(known.place)
      if (refused) return refused
      const id = store.spies.add(account.id, { post: postKey(known.post), guildId: known.guild.id }, now)
      order = { id, target: { type: 'post', post: known.post, guild: known.guild }, place: known.place }
    } else {
      if (request.target === account.id) return c.json({ error: 'C’est ta propre cité.' }, 409)
      const enemy = store.accountById(request.target)
      const target = enemy && restoreState(store.loadGame(request.target))
      if (!enemy || !target) return c.json({ error: 'Cette cité n’existe plus.' }, 404)
      const theirs = store.guilds.memberOf(enemy.id)
      if (mine && theirs && mine.guildId === theirs.guildId) return c.json({ error: 'C’est une cité de ta guilde.' }, 409)
      // La cité visée, telle qu'elle est maintenant : encore à l'abri des autres joueurs (son Château), ou non.
      const open = checkSpyTarget(advance(target, now))
      if (!open.ok) return c.json({ error: `${open.reason}.` }, 409)
      const refused = refusal(target.city)
      if (refused) return refused
      const id = store.spies.add(account.id, { targetId: enemy.id }, now)
      order = { id, target: { type: 'player', ...wars.player(enemy) }, place: { ...target.city } }
    }

    // L'espionnage est noté, puis l'éclaireur part ; on sait alors quand il arrivera.
    const next = startSpying(current, order, now)
    const scout = next.scouts.find((entry) => entry.spy === order.id)!
    store.spies.setArrival(order.id, scout.arriveAt)
    store.saveGame(account.id, next, now)
    return c.json({ game: next, now })
  })
}
