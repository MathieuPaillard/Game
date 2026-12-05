// Les attaques entre joueurs, côté serveur. Chaque partie avance seule, quand son joueur se connecte : le serveur fait
// le lien entre deux parties.
//
// Une armée part (POST /api/war) : le serveur note l'attaque et l'heure de son arrivée, que les règles connaissent dès
// le départ (les bandes laissent passer une armée en marche de guerre), et inscrit l'armée qui vient dans la partie de
// la cité visée. Avant de faire avancer la moindre partie, chaque demande joue les attaques arrivées, dans l'ordre de
// leurs heures (settle) : il fait avancer les deux parties jusqu'à l'arrivée, joue la bataille (assault), et écrit son
// issue dans chacune, telle qu'elle était enregistrée, sans la faire avancer. Chaque partie l'applique ensuite à
// l'heure exacte, comme si elle avait joué la bataille elle-même : le résumé « Bon retour » la raconte aussi. Comme
// aucune partie n'avance au-delà d'une attaque arrivée avant qu'elle soit jouée, l'issue tombe toujours à son heure.

import type { Hono, MiddlewareHandler } from 'hono'
import { parseWar } from '../src/game/actions.ts'
import {
  advance,
  assault,
  checkWarMarch,
  checkWarOrder,
  checkWarTarget,
  missedWar,
  sendToWar,
  startWar,
  withDefense,
  withIncoming,
  withWarResult,
  type GameState,
  type WarPlayer,
} from '../src/game/rules.ts'
import { restoreState } from '../src/game/save.ts'
import type { Account, Store } from './db.ts'
import { readJson, type Env } from './http.ts'
import type { War } from './warStore.ts'

/** Les attaques entre joueurs : les jouer à leur heure, et oublier celles dont l'armée a renoncé. */
export function wars(store: Store) {
  /** Un joueur tel que le connaît une attaque : son compte, son nom, et le sigle de sa guilde. */
  function player(account: Account): WarPlayer {
    const member = store.guilds.memberOf(account.id)
    const guild = member && store.guilds.findGuild(member.guildId)
    return { account: account.id, name: account.name, tag: guild ? guild.tag : null }
  }

  /** La partie d'un joueur telle qu'elle est enregistrée (null s'il n'en a pas). */
  function stored(accountId: number): GameState | null {
    return restoreState(store.loadGame(accountId))
  }

  /** La cité attaquée oublie l'armée qui venait (elle a renoncé, ou il n'y a plus personne pour l'envoyer). */
  function forget(war: War, now: number) {
    const defender = stored(war.defenderId)
    if (defender?.incoming.some((entry) => entry.id === war.id)) {
      store.saveGame(war.defenderId, withDefense(defender, war.id, null), now)
    }
  }

  /**
   * Une attaque arrivée : le serveur fait avancer les deux parties jusqu'à l'arrivée, y joue la bataille, et en écrit
   * l'issue dans chacune, telle qu'elle était enregistrée. Une armée qui ne trouve plus la cité (partie, ou effacée)
   * rentre sans combattre.
   */
  function deliver(war: War, now: number) {
    const attacker = stored(war.attackerId)
    const army = attacker?.armies.find((candidate) => candidate.war?.id === war.id)
    if (!attacker || !army?.war) return forget(war, now)
    const at = army.war.arriveAt
    const defender = stored(war.defenderId)
    const there =
      defender !== null &&
      defender.incoming.some((entry) => entry.id === war.id) &&
      defender.city.x === army.war.place.x &&
      defender.city.y === army.war.place.y
    if (!defender || !there) {
      store.saveGame(war.attackerId, withWarResult(attacker, war.id, missedWar(army)), now)
      if (defender) forget(war, now)
      return
    }
    const { attack, defense } = assault(advance(attacker, at), army.id, advance(defender, at), at)
    store.saveGame(war.attackerId, withWarResult(attacker, war.id, attack), now)
    store.saveGame(war.defenderId, withDefense(defender, war.id, defense), now)
  }

  return {
    player,

    /**
     * Joue toutes les attaques arrivées à l'instant `now`, dans l'ordre de leurs heures. Chaque demande l'appelle avant
     * de faire avancer une partie jusqu'à `now`.
     */
    settle(now: number) {
      for (let war = store.wars.nextDue(now); war; war = store.wars.nextDue(now)) {
        deliver(war, now)
        store.wars.remove(war.id)
      }
    },

    /**
     * Après un ordre (ou une partie effacée, `game` null) : les attaques de ce joueur dont l'armée a renoncé (rappelée,
     * rentrée avec sa cité qui change de place) sont oubliées, et la cité visée ne la voit plus venir.
     */
    reconcile(accountId: number, game: GameState | null, now: number) {
      for (const war of store.wars.byAttacker(accountId)) {
        if (game?.armies.some((army) => army.war?.id === war.id)) continue
        store.wars.remove(war.id)
        forget(war, now)
      }
    },
  }
}

export type Wars = ReturnType<typeof wars>

/**
 * L'adresse des attaques : POST /api/war { target, troops, hero?, dragon? } (une nouvelle armée sort de la cité) ou
 * { target, army } (une armée déjà dehors) → { game, now }. `tick` donne l'heure, une fois les attaques arrivées jouées ;
 * `loadGame` la partie du joueur (à sa place).
 */
export function warRoutes(
  app: Hono<Env>,
  {
    store,
    wars,
    tick,
    signedIn,
    loadGame,
  }: { store: Store; wars: Wars; tick: () => number; signedIn: MiddlewareHandler<Env>; loadGame: (account: Account) => GameState | null },
) {
  app.post('/api/war', signedIn, async (c) => {
    const request = parseWar(await readJson(c))
    if (!request) return c.json({ error: 'Cette attaque n’existe pas.' }, 400)
    const account = c.get('account')

    // Lire les deux parties, envoyer l'armée et tout enregistrer se fait d'un seul bloc, sans « await ».
    const now = tick()
    const game = loadGame(account)
    if (!game) return c.json({ error: 'Choisis d’abord ta race.' }, 409)
    if (request.target === account.id) return c.json({ error: 'C’est ta propre cité.' }, 409)
    const enemy = store.accountById(request.target)
    const target = enemy && stored(request.target)
    if (!enemy || !target) return c.json({ error: 'Cette cité n’existe plus.' }, 404)
    // On n'attaque pas un membre de sa guilde.
    const mine = store.guilds.memberOf(account.id)
    const theirs = store.guilds.memberOf(enemy.id)
    if (mine && theirs && mine.guildId === theirs.guildId) return c.json({ error: 'C’est une cité de ta guilde.' }, 409)
    // La cité visée, telle qu'elle est maintenant : encore à l'abri (son Château, un pillage récent), ou non.
    const open = checkWarTarget(advance(target, now), now)
    if (!open.ok) return c.json({ error: `${open.reason}.` }, 409)
    const current = advance(game, now)
    const place = target.city
    const check =
      'army' in request
        ? checkWarOrder(current, request.army, place)
        : checkWarMarch(current, place, request.troops, request.hero, request.dragon)
    if (!check.ok) return c.json({ error: `${check.reason}.` }, 409)

    // L'attaque est notée, puis l'armée part ; on sait alors quand elle arrivera.
    const id = store.wars.add(account.id, enemy.id, now)
    const order = { id, target: wars.player(enemy), place }
    const next =
      'army' in request
        ? sendToWar(current, request.army, order, now)
        : startWar(current, order, request.troops, now, request.hero, request.dragon)
    const war = next.armies.find((army) => army.war?.id === id)!.war!
    store.wars.setArrival(id, war.arriveAt)
    store.saveGame(account.id, next, now)
    // La cité visée voit l'armée venir, dans sa partie telle qu'elle est enregistrée.
    const incoming = { id, attacker: wars.player(account), route: war.route, departAt: war.departAt, arriveAt: war.arriveAt, result: null }
    store.saveGame(enemy.id, withIncoming(target, incoming), now)
    return c.json({ game: next, now })
  })

  function stored(accountId: number): GameState | null {
    return restoreState(store.loadGame(accountId))
  }
}
