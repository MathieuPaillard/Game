// Les attaques entre joueurs, côté serveur. Chaque partie avance seule, quand son joueur se connecte : le serveur fait
// le lien entre les parties.
//
// Une armée part (POST /api/war) sur la cité d'un autre joueur, ou sur le poste d'une autre guilde (une tour, son fort,
// un lieu saint qu'elle tient) : le serveur note l'attaque et l'heure de son arrivée, que les règles connaissent dès le
// départ (les bandes laissent passer une armée en marche de guerre). Il inscrit l'armée qui vient dans la partie de la
// cité visée ; contre un poste, la discussion de sa guilde l'annonce, et la carte de ses membres la montre. Avant de
// faire avancer la moindre partie, chaque demande joue les attaques arrivées, dans l'ordre de leurs heures (settle) : il
// fait avancer jusqu'à l'arrivée les parties de tous ceux qui se battent, joue la bataille (assault, assaultPost), et
// écrit son issue dans chacune, telle qu'elle était enregistrée, sans la faire avancer. Chaque partie l'applique ensuite
// à l'heure exacte, comme si elle avait joué la bataille elle-même : le résumé « Bon retour » la raconte aussi. Comme
// aucune partie n'avance au-delà d'une attaque arrivée avant qu'elle soit jouée, l'issue tombe toujours à son heure.
//
// Contre un poste, l'assaillant affronte toute sa garnison (garrisons.ts). Vainqueur (ou sans personne pour l'arrêter),
// il abat une tour, avec sa terre ; il entame le fort, qui ne tombe qu'à la FORT_HITS-ième victoire, et emporte alors
// tout le territoire ; il chasse la garnison d'un lieu saint, dont les victoires sur les gardiens comptent de nouveau.

import type { Hono, MiddlewareHandler } from 'hono'
import { parseWar } from '../src/game/actions.ts'
import { FORT_HITS } from '../src/game/config.ts'
import { getPlace } from '../src/game/holy.ts'
import {
  advance,
  armySize,
  assault,
  assaultPost,
  checkExplored,
  checkWarMarch,
  checkWarOrder,
  checkWarTarget,
  missedWar,
  postKey,
  sendToWar,
  startWar,
  withDefense,
  withIncoming,
  withPostDefense,
  withWarResult,
  type GameState,
  type GuildPost,
  type PostFate,
  type WarOrder,
  type WarPlayer,
} from '../src/game/rules.ts'
import { restoreState } from '../src/game/save.ts'
import { fortSheltered, fortStrike } from '../src/game/territory.ts'
import type { Account, Store } from './db.ts'
import type { Garrisons } from './garrisons.ts'
import { readJson, type Env } from './http.ts'
import type { War } from './warStore.ts'

/** Un joueur en quelques mots : son nom, et le sigle de sa guilde. */
export function named(player: WarPlayer): string {
  return player.tag ? `${player.name} [${player.tag}]` : player.name
}

/** « 1 victoire », « 3 victoires ». */
function victories(count: number): string {
  return `${count} victoire${count > 1 ? 's' : ''}`
}

/** Le poste d'une guilde, vu de ses membres : « notre tour », « notre fort », « notre garnison de … ». */
export function ours(target: GuildPost): string {
  const post = target.post
  if (post.type === 'place') return `notre garnison de ${getPlace(post.place)?.name ?? 'ce lieu saint'}`
  return post.kind === 'fort' ? 'notre fort' : 'une de nos tours'
}

/** Le poste d'une guilde, vu d'ailleurs : « la tour de [LYS] », « le fort de [LYS] », « la garnison de [LYS] à … ». */
function theirs(target: GuildPost): string {
  const post = target.post
  if (post.type === 'place') return `la garnison de [${target.guild.tag}] à ${getPlace(post.place)?.name ?? 'un lieu saint'}`
  return `${post.kind === 'fort' ? 'le fort' : 'la tour'} de [${target.guild.tag}]`
}

/** Les attaques entre joueurs : les jouer à leur heure, et oublier celles dont l'armée a renoncé. */
export function wars(store: Store, garrisons: Garrisons) {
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
    if (war.defenderId === null) return
    const defender = stored(war.defenderId)
    if (defender?.incoming.some((entry) => entry.id === war.id)) {
      store.saveGame(war.defenderId, withDefense(defender, war.id, null), now)
    }
  }

  /**
   * Une attaque arrivée : le serveur fait avancer jusqu'à l'arrivée les parties de ceux qui se battent, y joue la
   * bataille, et en écrit l'issue dans chacune, telle qu'elle était enregistrée. Une armée qui ne trouve plus la cité
   * (partie, ou effacée), ou plus le poste (tombé, démoli, repris), rentre sans combattre.
   */
  function deliver(war: War, now: number) {
    const attacker = stored(war.attackerId)
    const army = attacker?.armies.find((candidate) => candidate.war?.id === war.id)
    if (!attacker || !army?.war) return forget(war, now)
    if (army.war.post) return deliverPost(war, attacker, army.id, army.war.post, army.war.arriveAt, now)
    const at = army.war.arriveAt
    const defender = war.defenderId === null ? null : stored(war.defenderId)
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
    store.saveGame(war.defenderId!, withDefense(defender, war.id, defense), now)
  }

  /**
   * Une attaque arrivée à un poste : l'armée affronte toute sa garnison (chaque armée dans la partie de son joueur), et
   * chacun reçoit l'issue. Vainqueur, l'assaillant abat la tour, entame (ou abat) le fort, ou chasse la garnison du lieu
   * saint. Un poste tombé, démoli ou repris entre-temps n'est plus là : l'armée y arrive sans combattre.
   */
  function deliverPost(war: War, attacker: GameState, armyId: number, target: GuildPost, at: number, now: number) {
    const army = attacker.armies.find((candidate) => candidate.id === armyId)!
    const account = store.accountById(war.attackerId)
    const post = target.post
    const holder =
      post.type === 'structure' ? store.guilds.findStructure(post.id)?.guild : store.holy.holding(post.place)?.guild.id
    // (Entre-temps, l'assaillant a pu rejoindre la guilde qu'il attaquait : il n'y a plus personne à combattre.)
    const joined = store.guilds.memberOf(war.attackerId)?.guildId === target.guild.id
    if (!account || holder !== target.guild.id || joined) {
      store.saveGame(war.attackerId, withWarResult(attacker, war.id, missedWar(army)), now)
      return
    }
    const assailant = player(account)
    const key = postKey(post)
    const { entries, games } = garrisons.gather(key, target.guild.id, at, player)
    const { attack, defenses } = assaultPost(advance(attacker, at), armyId, entries, at)

    // Chaque armée de la garnison reçoit l'issue, dans la partie de son joueur ; vaincue ou en fuite, elle n'y est plus.
    entries.forEach((entry, i) => {
      const result = defenses[i]
      games.set(entry.accountId, withPostDefense(games.get(entry.accountId)!, entry.army, { id: war.id, at, attacker: assailant, result }))
      if (result.outcome === 'defeat' || result.outcome === 'retreat') store.garrisons.remove(entry.accountId, entry.army)
      else store.garrisons.setTroops(entry.accountId, entry.army, armySize(result.survivors))
    })
    for (const [accountId, game] of games) store.saveGame(accountId, game, now)

    const fate = attack.outcome === 'victory' ? strike(target, assailant, at, entries.length > 0) : undefined
    store.saveGame(war.attackerId, withWarResult(attacker, war.id, fate ? { ...attack, fate } : attack), now)
    if (attack.outcome !== 'victory' && entries.length > 0) {
      const text = ours(target)
      store.guilds.addMessage(target.guild.id, null, `🛡️ ${text[0].toUpperCase()}${text.slice(1)} a repoussé ${named(assailant)}.`, at)
    }
  }

  /**
   * L'assaillant l'a emporté sur un poste (`fought` : contre sa garnison ; sinon, personne ne le gardait) : la tour
   * tombe, avec sa terre ; le fort encaisse une victoire de plus (une par intervalle), et tombe à la dernière, avec
   * tout le territoire ; la garnison du lieu saint est chassée. Les armées qui y marchaient encore rentrent. Les
   * discussions des deux guildes l'annoncent.
   */
  function strike(target: GuildPost, assailant: WarPlayer, at: number, fought: boolean): PostFate | undefined {
    const post = target.post
    const guildId = target.guild.id
    const tell = (text: string) => store.guilds.addMessage(guildId, null, text, at)
    const boast = (text: string) => {
      const own = store.guilds.memberOf(assailant.account)
      if (own) store.guilds.addMessage(own.guildId, null, text, at)
    }
    if (post.type === 'place') {
      if (!fought) return undefined
      tell(`⚔️ ${named(assailant)} a vaincu ${ours(target)}.`)
      boast(`⚔️ ${assailant.name} a vaincu ${theirs(target)}.`)
      return { fell: false }
    }
    const structure = store.guilds.findStructure(post.id)
    if (!structure) return undefined
    if (structure.kind === 'tower') {
      garrisons.releasePost(postKey(post), at)
      store.guilds.deleteStructure(structure.id)
      tell(`⚔️ ${named(assailant)} a abattu une de nos tours, et sa terre avec elle.`)
      boast(`⚔️ ${assailant.name} a abattu la tour de [${target.guild.tag}] !`)
      return { fell: true }
    }
    const blow = fortStrike(structure, at)
    if (blow.fell) {
      garrisons.releaseStructures(guildId, at)
      store.guilds.deleteStructuresOf(guildId)
      tell(`⚔️ ${named(assailant)} a abattu notre fort : tout le territoire est tombé avec lui.`)
      boast(`⚔️ ${assailant.name} a abattu le fort de [${target.guild.tag}] !`)
    } else if (blow.counted) {
      store.guilds.hitStructure(structure.id, blow.hits, at)
      tell(`⚔️ ${named(assailant)} a entamé notre fort : ${victories(blow.hits)} sur ${FORT_HITS}.`)
      boast(`⚔️ ${assailant.name} a entamé le fort de [${target.guild.tag}] : ${victories(blow.hits)} sur ${FORT_HITS}.`)
    }
    return { fell: blow.fell, hits: blow.hits, counted: blow.counted }
  }

  return {
    player,

    /**
     * Joue une attaque arrivée, puis l'oublie. Chaque demande joue ainsi toutes celles arrivées à l'instant `now`, avec les
     * espionnages, dans l'ordre de leurs heures (app.ts), avant de faire avancer une partie jusqu'à `now`.
     */
    play(war: War, now: number) {
      deliver(war, now)
      store.wars.remove(war.id)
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
 * { target, army } (une armée déjà dehors) → { game, now }. `target` : le compte d'un autre joueur ; ou, au lieu de
 * `target`, `post` : { structure } (une tour ou le fort d'une autre guilde) ou { place } (un lieu saint qu'une autre
 * guilde tient). `tick` donne l'heure, une fois les attaques arrivées jouées ; `loadGame` la partie du joueur.
 */
export function warRoutes(
  app: Hono<Env>,
  {
    store,
    wars,
    garrisons,
    tick,
    signedIn,
    loadGame,
  }: {
    store: Store
    wars: Wars
    garrisons: Garrisons
    tick: () => number
    signedIn: MiddlewareHandler<Env>
    loadGame: (account: Account) => GameState | null
  },
) {
  app.post('/api/war', signedIn, async (c) => {
    const request = parseWar(await readJson(c))
    if (!request) return c.json({ error: 'Cette attaque n’existe pas.' }, 400)
    const account = c.get('account')

    // Lire les parties, envoyer l'armée et tout enregistrer se fait d'un seul bloc, sans « await ».
    const now = tick()
    const game = loadGame(account)
    if (!game) return c.json({ error: 'Choisis d’abord ta race.' }, 409)
    const mine = store.guilds.memberOf(account.id)
    const current = advance(game, now)

    // Sur le poste d'une autre guilde : il doit exister, et le fort n'est à portée que lorsque plus aucune tour ne tient.
    if ('post' in request) {
      const known = garrisons.resolve(request.post)
      if (!known) return c.json({ error: 'Ce poste n’existe plus.' }, 404)
      if (!known.guild) return c.json({ error: 'Aucune guilde ne tient ce lieu saint : bats ses gardiens pour le prendre.' }, 409)
      if (mine && mine.guildId === known.guild.id) return c.json({ error: 'Ce poste est à ta guilde.' }, 409)
      const post = known.post
      if (post.type === 'structure' && post.kind === 'fort' && fortSheltered(store.guilds.structuresOf(known.guild.id))) {
        return c.json({ error: 'Le fort est à l’abri tant qu’une tour de sa guilde tient : abats-les d’abord.' }, 409)
      }
      // On n'attaque que ce qu'on a vu : un poste encore sous la brume, il faut d'abord l'explorer.
      const seen = checkExplored(current, known.place, now)
      if (!seen.ok) return c.json({ error: `${seen.reason}.` }, 409)
      const check =
        'army' in request
          ? checkWarOrder(current, request.army, known.place)
          : checkWarMarch(current, known.place, request.troops, request.hero, request.dragon)
      if (!check.ok) return c.json({ error: `${check.reason}.` }, 409)
      const key = postKey(post)
      const id = store.wars.addPost(account.id, key, known.guild.id, now)
      const target: GuildPost = { post, guild: known.guild }
      const order: WarOrder = { id, target: null, post: target, place: known.place }
      const next =
        'army' in request
          ? sendToWar(current, request.army, order, now)
          : startWar(current, order, request.troops, now, request.hero, request.dragon)
      const march = next.armies.find((candidate) => candidate.war?.id === id)!.war!
      store.wars.setArrival(id, march.arriveAt, march.route)
      store.saveGame(account.id, next, now)
      // La guilde du poste voit venir l'armée : sa discussion l'annonce, et la carte de ses membres la montre.
      const minutes = Math.max(1, Math.ceil((march.arriveAt - now) / 60_000))
      store.guilds.addMessage(known.guild.id, null, `⚔️ ${named(wars.player(account))} marche sur ${ours(target)} : arrivée dans ${minutes} min.`, now)
      garrisons.reconcile(account.id, next)
      return c.json({ game: next, now })
    }

    // Sur la cité d'un autre joueur, hors de sa guilde.
    if (request.target === account.id) return c.json({ error: 'C’est ta propre cité.' }, 409)
    const enemy = store.accountById(request.target)
    const target = enemy && stored(request.target)
    if (!enemy || !target) return c.json({ error: 'Cette cité n’existe plus.' }, 404)
    const theirs = store.guilds.memberOf(enemy.id)
    if (mine && theirs && mine.guildId === theirs.guildId) return c.json({ error: 'C’est une cité de ta guilde.' }, 409)
    // La cité visée, telle qu'elle est maintenant : encore à l'abri (son Château, un pillage récent), ou non.
    const open = checkWarTarget(advance(target, now), now)
    if (!open.ok) return c.json({ error: `${open.reason}.` }, 409)
    const place = target.city
    const seen = checkExplored(current, place, now)
    if (!seen.ok) return c.json({ error: `${seen.reason}.` }, 409)
    const check =
      'army' in request
        ? checkWarOrder(current, request.army, place)
        : checkWarMarch(current, place, request.troops, request.hero, request.dragon)
    if (!check.ok) return c.json({ error: `${check.reason}.` }, 409)

    // L'attaque est notée, puis l'armée part ; on sait alors quand elle arrivera.
    const id = store.wars.add(account.id, enemy.id, now)
    const order: WarOrder = { id, target: wars.player(enemy), post: null, place }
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
    // Une armée qui tenait garnison l'a quittée.
    garrisons.reconcile(account.id, next)
    return c.json({ game: next, now })
  })

  function stored(accountId: number): GameState | null {
    return restoreState(store.loadGame(accountId))
  }
}
