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

import type { Hono } from 'hono'
import { parseWar, type PostRequest } from '../src/game/actions.ts'
import { FORT_HITS, type Point } from '../src/game/config.ts'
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
  type Check,
  type GameState,
  type GuildName,
  type GuildPost,
  type PostFate,
  type WarMarch,
  type WarOrder,
  type WarPlayer,
} from '../src/game/rules.ts'
import { fortSheltered, fortStrike } from '../src/game/territory.ts'
import { of, playerName, plural } from '../src/game/words.ts'
import type { Account, Store } from './db.ts'
import type { Garrisons, KnownPost } from './garrisons.ts'
import { NO_GAME, readJson, type Env, type GameRoutes, type Refusal } from './http.ts'
import type { War } from './warStore.ts'

/** Le poste d'une guilde, vu de ses membres : « notre tour », « notre fort », « notre garnison de … ». */
export function ours(target: GuildPost): string {
  const post = target.post
  if (post.type === 'place') return `notre garnison ${of(getPlace(post.place)?.name ?? 'ce lieu saint')}`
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

  /** La cité attaquée oublie l'armée qui venait (elle a renoncé, ou il n'y a plus personne pour l'envoyer). */
  function forget(war: War, now: number) {
    if (war.defenderId === null) return
    const defender = store.loadGame(war.defenderId)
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
    const attacker = store.loadGame(war.attackerId)
    const army = attacker?.armies.find((candidate) => candidate.war?.id === war.id)
    if (!attacker || !army?.war) return forget(war, now)
    if (army.war.post) return deliverPost(war, attacker, army.id, army.war.post, army.war.arriveAt, now)
    const at = army.war.arriveAt
    const defender = war.defenderId === null ? null : store.loadGame(war.defenderId)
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
    const holder = post.type === 'structure' ? store.guilds.findStructure(post.id)?.guild : store.holy.holding(post.place)?.guild.id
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
      store.guilds.addMessage(target.guild.id, null, `🛡️ ${text[0].toUpperCase()}${text.slice(1)} a repoussé ${playerName(assailant)}.`, at)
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
      tell(`⚔️ ${playerName(assailant)} a vaincu ${ours(target)}.`)
      boast(`⚔️ ${assailant.name} a vaincu ${theirs(target)}.`)
      return { fell: false }
    }
    const structure = store.guilds.findStructure(post.id)
    if (!structure) return undefined
    if (structure.kind === 'tower') {
      garrisons.releasePost(postKey(post), at)
      store.guilds.deleteStructure(structure.id)
      tell(`⚔️ ${playerName(assailant)} a abattu une de nos tours, et sa terre avec elle.`)
      boast(`⚔️ ${assailant.name} a abattu la tour de [${target.guild.tag}] !`)
      return { fell: true }
    }
    const blow = fortStrike(structure, at)
    if (blow.fell) {
      garrisons.releaseStructures(guildId, at)
      store.guilds.deleteStructuresOf(guildId)
      tell(`⚔️ ${playerName(assailant)} a abattu notre fort : tout le territoire est tombé avec lui.`)
      boast(`⚔️ ${assailant.name} a abattu le fort de [${target.guild.tag}] !`)
    } else if (blow.counted) {
      store.guilds.hitStructure(structure.id, blow.hits, at)
      tell(`⚔️ ${playerName(assailant)} a entamé notre fort : ${plural(blow.hits, 'victoire')} sur ${FORT_HITS}.`)
      boast(`⚔️ ${assailant.name} a entamé le fort de [${target.guild.tag}] : ${plural(blow.hits, 'victoire')} sur ${FORT_HITS}.`)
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
     * Une attaque que les règles n'ont pas su jouer : elle est oubliée, l'armée rentre sans avoir combattu, et la cité
     * visée ne la voit plus venir. Chacun à part : la partie qui a causé l'erreur ne retient pas les autres.
     */
    abandon(war: War, now: number) {
      store.wars.remove(war.id)
      const home = () => {
        const attacker = store.loadGame(war.attackerId)
        const army = attacker?.armies.find((candidate) => candidate.war?.id === war.id)
        if (attacker && army) store.saveGame(war.attackerId, withWarResult(attacker, war.id, missedWar(army)), now)
      }
      for (const step of [home, () => forget(war, now)]) {
        try {
          store.transaction(step)
        } catch (error) {
          console.error(`L’attaque ${war.id} n’a pas pu être rangée dans une partie.`, error)
        }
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
 * La cité d'un autre joueur que visent une attaque ou un espionnage (`targetId` : son compte), hors de sa guilde : son
 * compte et sa partie, telle qu'elle est enregistrée ; ou pourquoi on ne la vise pas.
 */
export function enemyCity(store: Store, account: Account, targetId: number): { enemy: Account; game: GameState } | Refusal {
  if (targetId === account.id) return { error: 'C’est ta propre cité.', status: 409 }
  const enemy = store.accountById(targetId)
  const game = enemy && store.loadGame(targetId)
  if (!enemy || !game) return { error: 'Cette cité n’existe plus.', status: 404 }
  const mine = store.guilds.memberOf(account.id)
  const theirs = store.guilds.memberOf(enemy.id)
  if (mine && theirs && mine.guildId === theirs.guildId) return { error: 'C’est une cité de ta guilde.', status: 409 }
  return { enemy, game }
}

/**
 * Le poste d'une autre guilde que visent une attaque ou un espionnage, tel qu'il est maintenant (sa place, sa guilde) ;
 * ou pourquoi on ne le vise pas (`unheld` : quand aucune guilde ne tient ce lieu saint).
 */
export function enemyPost(
  store: Store,
  garrisons: Garrisons,
  account: Account,
  request: PostRequest,
  unheld: string,
): (KnownPost & { guild: GuildName }) | Refusal {
  const known = garrisons.resolve(request)
  if (!known) return { error: 'Ce poste n’existe plus.', status: 404 }
  if (!known.guild) return { error: unheld, status: 409 }
  const mine = store.guilds.memberOf(account.id)
  if (mine && mine.guildId === known.guild.id) return { error: 'Ce poste est à ta guilde.', status: 409 }
  return { ...known, guild: known.guild }
}

/**
 * Ce que vise une attaque : sa place, la cité (`target`) ou le poste (`post`), comment la noter (`note`, qui renvoie son
 * numéro) et qui prévenir quand l'armée part (`announce`).
 */
interface Aim {
  /** Peut-on l'attaquer en ce moment ? Demandé après l'exploration : on n'apprend rien d'une cité qu'on n'a pas explorée. */
  open: () => Check
  place: Point
  target: WarPlayer | null
  post: GuildPost | null
  note: () => number
  announce: (id: number, march: WarMarch) => void
}

/**
 * L'adresse des attaques : POST /api/war { target, troops, hero?, dragon? } (une nouvelle armée sort de la cité) ou
 * { target, army } (une armée déjà dehors) → { game, now }. `target` : le compte d'un autre joueur ; ou, au lieu de
 * `target`, `post` : { structure } (une tour ou le fort d'une autre guilde) ou { place } (un lieu saint qu'une autre
 * guilde tient).
 */
export function warRoutes(
  app: Hono<Env>,
  { store, wars, garrisons, tick, signedIn, loadGame }: GameRoutes & { wars: Wars; garrisons: Garrisons },
) {
  /** Sur la cité d'un autre joueur, hors de sa guilde, que son Château et un pillage récent n'abritent plus. */
  function cityAim(account: Account, targetId: number, now: number): Aim | Refusal {
    const city = enemyCity(store, account, targetId)
    if ('error' in city) return city
    return {
      // Encore à l'abri (son Château, un pillage récent), ou non.
      open: () => checkWarTarget(city.game, now),
      place: city.game.city,
      target: wars.player(city.enemy),
      post: null,
      note: () => store.wars.add(account.id, city.enemy.id, now),
      // La cité visée voit l'armée venir, dans sa partie telle qu'elle est enregistrée.
      announce: (id, march) => {
        const { route, departAt, arriveAt } = march
        const incoming = { id, attacker: wars.player(account), route, departAt, arriveAt, result: null }
        store.saveGame(city.enemy.id, withIncoming(city.game, incoming), now)
      },
    }
  }

  /** Sur le poste d'une autre guilde : le fort n'est à portée que lorsque plus aucune de ses tours ne tient. */
  function postAim(account: Account, request: PostRequest, now: number): Aim | Refusal {
    const unheld = 'Aucune guilde ne tient ce lieu saint : bats ses gardiens pour le prendre.'
    const known = enemyPost(store, garrisons, account, request, unheld)
    if ('error' in known) return known
    const post = known.post
    if (post.type === 'structure' && post.kind === 'fort' && fortSheltered(store.guilds.structuresOf(known.guild.id))) {
      return { error: 'Le fort est à l’abri tant qu’une tour de sa guilde tient : abats-les d’abord.', status: 409 }
    }
    const target: GuildPost = { post, guild: known.guild }
    return {
      open: () => ({ ok: true }),
      place: known.place,
      target: null,
      post: target,
      note: () => store.wars.addPost(account.id, postKey(post), known.guild.id, now),
      // La guilde du poste voit venir l'armée : sa discussion l'annonce, et la carte de ses membres la montre.
      announce: (_id, march) => {
        const minutes = Math.max(1, Math.ceil((march.arriveAt - now) / 60_000))
        const text = `⚔️ ${playerName(wars.player(account))} marche sur ${ours(target)} : arrivée dans ${minutes} min.`
        store.guilds.addMessage(known.guild.id, null, text, now)
      },
    }
  }

  app.post('/api/war', signedIn, async (c) => {
    const request = parseWar(await readJson(c))
    if (!request) return c.json({ error: 'Cette attaque n’existe pas.' }, 400)
    const account = c.get('account')

    // Lire les parties, envoyer l'armée et tout enregistrer se fait d'un seul bloc, sans « await ».
    const now = tick()
    return store.transaction(() => {
      const game = loadGame(account)
      if (!game) return c.json({ error: NO_GAME }, 409)
      const current = advance(game, now)
      // Gardée dès maintenant : si la demande est refusée, la suivante n'aura pas à refaire ce calcul.
      store.saveGame(account.id, current, now)
      const aim = 'post' in request ? postAim(account, request.post, now) : cityAim(account, request.target, now)
      if ('error' in aim) return c.json({ error: aim.error }, aim.status)
      // On n'attaque que ce qu'on a vu : une place encore sous la brume, il faut d'abord l'explorer.
      const seen = checkExplored(current, aim.place, now)
      if (!seen.ok) return c.json({ error: `${seen.reason}.` }, 409)
      const open = aim.open()
      if (!open.ok) return c.json({ error: `${open.reason}.` }, 409)
      const check =
        'army' in request
          ? checkWarOrder(current, request.army, aim.place)
          : checkWarMarch(current, aim.place, request.troops, request.hero, request.dragon)
      if (!check.ok) return c.json({ error: `${check.reason}.` }, 409)

      // L'attaque est notée, puis l'armée part ; on sait alors quand elle arrivera (et, sur un poste, par où elle passe).
      const id = aim.note()
      const order: WarOrder = { id, target: aim.target, post: aim.post, place: aim.place }
      const next =
        'army' in request
          ? sendToWar(current, request.army, order, now)
          : startWar(current, order, request.troops, now, request.hero, request.dragon)
      const march = next.armies.find((army) => army.war?.id === id)!.war!
      store.wars.setArrival(id, march.arriveAt, aim.post ? march.route : null)
      store.saveGame(account.id, next, now)
      aim.announce(id, march)
      // Une armée qui tenait garnison l'a quittée.
      garrisons.reconcile(account.id, next)
      return c.json({ game: next, now })
    })
  })
}
