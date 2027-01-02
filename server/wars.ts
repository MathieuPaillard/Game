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
import { parseWar, type PostRequest, type PreyRequest } from '../src/game/actions.ts'
import { DUEL_REACH, FORT_HITS, HUNT_SLACK, HUNT_WAIT_SECONDS, WAR_CASTLE_LEVEL, type Point } from '../src/game/config.ts'
import { getPlace } from '../src/game/holy.ts'
import {
  advance,
  armiesHiddenUntil,
  assaultTogether,
  warOf,
  armyBattle,
  armyPosition,
  armySize,
  distance,
  foeWithdrew,
  huntJourney,
  marchSpeed,
  soloDragon,
  soloLook,
  emptyArmy,
  meet,
  traceOf,
  warArrival,
  warPosition,
  withDuel,
  withHuntRoute,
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
  checkPacked,
  type Check,
  type FieldArmy,
  type IncomingAttack,
  type Journey,
  type GameState,
  type GuildName,
  type DragonLook,
  type GuildPost,
  type PostFate,
  type WarMarch,
  type WarOrder,
  type WarResult,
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

/** Les copies vivantes des parties, que tient le cœur du serveur (heart.ts). */
export interface Lives {
  peek: (account: number, at: number) => GameState | null
  patch: (account: number, change: (state: GameState) => GameState, at: number, now: number) => void
}

/** Les attaques entre joueurs : les jouer à leur heure, et oublier celles dont l'armée a renoncé. */
export function wars(store: Store, garrisons: Garrisons, lives: Lives) {
  /** Un joueur tel que le connaît une attaque : son compte, son nom, et le sigle de sa guilde. */
  function player(account: Account): WarPlayer {
    const member = store.guilds.memberOf(account.id)
    const guild = member && store.guilds.findGuild(member.guildId)
    return { account: account.id, name: account.name, tag: guild ? guild.tag : null }
  }

  /** La cité attaquée oublie l'armée qui venait (elle a renoncé, ou il n'y a plus personne pour l'envoyer). */
  function forget(war: War, now: number) {
    if (war.defenderId === null) return
    // D'un ralliement, tant qu'il reste une armée, la cité le voit venir.
    if (war.rally !== null && store.wars.ofRally(war.rally).some((other) => other.id !== war.id)) return
    const id = war.rally ?? war.id
    const defender = store.loadGame(war.defenderId)
    if (defender?.incoming.some((entry) => entry.id === id)) {
      store.saveGame(war.defenderId, withDefense(defender, id, null), now)
    }
  }

  /**
   * Une attaque arrivée : le serveur fait avancer jusqu'à l'arrivée les parties de ceux qui se battent, y joue la
   * bataille, et en écrit l'issue dans chacune, telle qu'elle était enregistrée. Une armée qui ne trouve plus la cité
   * (partie, ou effacée), ou plus le poste (tombé, démoli, repris), rentre sans combattre.
   */
  function deliver(war: War, now: number): boolean | void {
    if (war.rally !== null) return deliverTogether(war.rally, war, now)
    const attacker = store.loadGame(war.attackerId)
    const army = attacker?.armies.find((candidate) => candidate.war?.id === war.id)
    if (!attacker || !army?.war) return forget(war, now)
    if (army.war.post) return deliverPost(war, attacker, army.id, army.war.post, army.war.arriveAt, now)
    if (army.war.prey) return catchPrey(war, now)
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
   * Un ralliement arrivé devant une cité : une seule bataille pour toutes ses armées, chacune dans la partie de son joueur,
   * et l'issue écrite chez chacun. Les armées rappelées en chemin n'en sont plus.
   */
  function deliverTogether(rally: number, war: War, now: number) {
    const at = war.arriveAt
    const games = new Map<number, GameState>()
    const marches = store.wars.ofRally(rally).flatMap((row) => {
      const game = games.get(row.attackerId) ?? store.loadGame(row.attackerId)
      const army = game?.armies.find((candidate) => warOf(candidate)?.id === row.id)
      if (!game || !army) return []
      games.set(row.attackerId, game)
      return [{ row, army, player: player(store.accountById(row.attackerId)!) }]
    })
    // (Cette attaque-ci sera oubliée par `play`.)
    for (const row of store.wars.ofRally(rally)) if (row.id !== war.id) store.wars.remove(row.id)
    if (marches.length === 0) return forget(war, now)
    const write = ({ row }: (typeof marches)[number], result: WarResult) =>
      games.set(row.attackerId, withWarResult(games.get(row.attackerId)!, row.id, result))
    const save = () => games.forEach((game, account) => store.saveGame(account, game, now))

    const defender = store.loadGame(war.defenderId!)
    const coming = defender?.incoming.find((entry) => entry.id === rally)
    const { place } = warOf(marches[0].army)!
    if (!defender || !coming || defender.city.x !== place.x || defender.city.y !== place.y) {
      for (const march of marches) write(march, missedWar(march.army))
      save()
      return forget(war, now)
    }
    const then = new Map([...games].map(([account, game]) => [account, advance(game, at)]))
    const fighters = marches.map(({ row, army, player }) => ({ state: then.get(row.attackerId)!, army: army.id, player }))
    const { attacks, defense } = assaultTogether(fighters, advance(defender, at), rally, at)
    marches.forEach((march, i) => write(march, attacks[i]))
    save()
    store.saveGame(war.defenderId!, withDefense(defender, rally, defense), now)
    const guild = store.guilds.memberOf(coming.attacker.account)
    const city = `la cité ${of(store.accountById(war.defenderId!)!.name)}`
    const text = defense.outcome === 'defeat' ? `a pillé ${city} !` : `n’a pas pu prendre ${city}.`
    if (guild) store.guilds.addMessage(guild.guildId, null, `📯 Le ralliement ${of(coming.attacker.name)} ${text}`, at)
  }

  // --- Les armées qui en poursuivent une autre ---

  /** La partie d'un joueur à l'instant `at` (d'après sa copie vivante, s'il y en a une : rejouer une longue absence coûte cher). */
  function gameAt(account: number, at: number): GameState | null {
    const game = lives.peek(account, at) ?? store.loadGame(account)
    return game && advance(game, at)
  }

  /** L'armée que poursuit cette attaque, si on peut encore l'attaquer : dehors, et ni en marche sur une cité ou un poste, ni en garnison. */
  function preyOf(war: War, game: GameState | null): FieldArmy | null {
    const army = game?.armies.find((candidate) => candidate.id === war.army)
    return army && huntable(army).ok && !sameGuild(war.attackerId, war.defenderId!) ? army : null
  }

  function sameGuild(a: number, b: number): boolean {
    const mine = store.guilds.memberOf(a)
    return mine !== null && mine.guildId === store.guilds.memberOf(b)?.guildId
  }

  /** Le nouveau chemin d'une poursuite, d'ici ; null : sa proie lui échappe (elle rentrera avant, ou elle est partie sous la brume). */
  function pursuit(
    hunter: GameState,
    from: Point,
    game: GameState,
    prey: FieldArmy,
    speed: number,
    at: number,
    flying: boolean,
  ): Journey | null {
    const trace = traceOf(game, prey)
    const journey = trace && huntJourney(hunter, from, trace, speed, at, flying)
    return journey && checkExplored(hunter, journey.route.at(-1)!, at).ok ? journey : null
  }

  /** Écrit le nouveau chemin d'une poursuite : dans la partie de l'armée qui la mène, et (`tell`) dans celle de sa proie. */
  function redirect(war: War, journey: Journey, at: number, now: number, tell = true) {
    store.wars.setArrival(war.id, journey.arriveAt, journey.route)
    lives.patch(war.attackerId, (game) => withHuntRoute(game, war.id, journey), at, now)
    if (!tell) return
    const follow = (attack: IncomingAttack) => (attack.id === war.id ? { ...attack, ...journey } : attack)
    lives.patch(war.defenderId!, (game) => ({ ...game, incoming: game.incoming.map(follow) }), at, now)
  }

  /**
   * Une armée arrive là où elle comptait en rattraper une autre. Si sa proie y est, la bataille se joue, et s'écrit dans
   * les deux parties ; si elle se bat déjà, elle attend qu'elle ait fini ; si elle est ailleurs, elle repart derrière
   * elle ; si elle n'est plus à sa portée, la poursuite s'arrête là. Vrai : la poursuite continue.
   */
  function catchPrey(war: War, now: number): boolean {
    const at = war.arriveAt
    const hunter = gameAt(war.attackerId, at)!
    const army = hunter.armies.find((candidate) => candidate.war?.id === war.id)!
    const march = army.war!
    const game = gameAt(war.defenderId!, at)
    const prey = preyOf(war, game)
    const hunterAccount = store.accountById(war.attackerId)
    const preyAccount = store.accountById(war.defenderId!)
    const escaped = () => {
      lives.patch(war.attackerId, (state) => withWarResult(state, war.id, missedWar(army)), at, now)
      forget(war, now)
      return false
    }
    if (!game || !prey || !hunterAccount || !preyAccount) return escaped()
    if (distance(armyPosition(prey, at), march.place) > DUEL_REACH) {
      const journey = pursuit(hunter, march.place, game, prey, march.prey!.speed, at, soloDragon(army))
      if (!journey) return escaped()
      redirect(war, { ...journey, arriveAt: Math.max(journey.arriveAt, at + 1000) }, at, now)
      return true
    }
    if (prey.duel || armyBattle(game, prey.id)) {
      const free = prey.duel ? prey.duel.endAt + 1000 : at + HUNT_WAIT_SECONDS * 1000
      redirect(war, { route: [march.place], departAt: at, arriveAt: free }, at, now, false)
      return true
    }
    const { attack, defense } = meet(
      { state: hunter, army: army.id, player: player(hunterAccount) },
      { state: game, army: prey.id, player: player(preyAccount) },
      at,
    )
    // Elle poursuivait peut-être une autre armée elle-même : elle y renonce.
    const own = prey.war && store.wars.byAttacker(war.defenderId!).find((other) => other.id === prey.war!.id)
    if (own) {
      store.wars.remove(own.id)
      forget(own, now)
    }
    lives.patch(war.attackerId, (state) => withDuel(state, army.id, attack), at, now)
    lives.patch(war.defenderId!, (state) => withDuel(state, prey.id, defense), at, now)
    return false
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

  /** Le dragon que le joueur a envoyé seul dans cette attaque, tel qu'on le voit ; undefined si c'est une armée. */
  function dragonOf(war: { id: number; attackerId: number }): DragonLook | undefined {
    const game = store.loadGame(war.attackerId)
    const army = game?.armies.find((candidate) => candidate.war?.id === war.id)
    return game && army ? soloLook(game, army) : undefined
  }

  return {
    player,
    dragonOf,

    /**
     * Joue une attaque arrivée, puis l'oublie. Chaque demande joue ainsi toutes celles arrivées à l'instant `now`, avec les
     * espionnages, dans l'ordre de leurs heures (app.ts), avant de faire avancer une partie jusqu'à `now`.
     */
    play(war: War, now: number) {
      // (Une poursuite peut continuer, avec une nouvelle heure d'arrivée.)
      if (deliver(war, now) !== true) store.wars.remove(war.id)
    },

    gameAt,
    pursuit,

    /**
     * À chaque battement du serveur : les armées qui en poursuivent une autre corrigent leur chemin quand leur proie a
     * changé le sien. Si elle leur échappe, elles s'arrêtent là (catchPrey le dira à leur joueur).
     */
    chase(now: number) {
      for (const war of store.wars.hunts()) {
        if (war.arriveAt <= now || !war.route) continue
        const game = gameAt(war.defenderId!, now)
        const prey = preyOf(war, game)
        const trace = game && prey && traceOf(game, prey)
        if (trace && distance(warPosition(trace, war.arriveAt), war.route.at(-1)!) <= HUNT_SLACK) continue
        const hunter = gameAt(war.attackerId, now)
        const hunting = hunter?.armies.find((army) => army.war?.id === war.id)
        const march = hunting?.war
        if (!hunter || !hunting || !march?.prey) continue
        const from = warPosition(march, now)
        const journey = game && prey && pursuit(hunter, from, game, prey, march.prey.speed, now, soloDragon(hunting))
        // (Elle s'est déjà arrêtée : il ne reste qu'à le dire à son joueur.)
        if (!journey && war.route.length === 1) continue
        redirect(war, journey ?? { route: [from], departAt: now, arriveAt: warArrival(now, 0, 1) + 1000 }, now, now, journey !== null)
      }
    },

    /**
     * Une attaque que les règles n'ont pas su jouer : elle est oubliée, l'armée rentre sans avoir combattu, et la cité
     * visée ne la voit plus venir. Chacun à part : la partie qui a causé l'erreur ne retient pas les autres.
     */
    abandon(war: War, now: number) {
      store.wars.remove(war.id)
      const home = () => {
        const attacker = store.loadGame(war.attackerId)
        const army = attacker?.armies.find((candidate) => warOf(candidate)?.id === war.id)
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
        if (game?.armies.some((army) => warOf(army)?.id === war.id)) continue
        store.wars.remove(war.id)
        forget(war, now)
      }
      // Une armée qui bat en retraite devant celle d'un autre joueur : pour lui, la bataille finit à la même manche.
      for (const army of game?.armies ?? []) {
        const duel = army.duel
        if (!duel?.cut || duel.then === null) continue
        const foe = store.loadGame(duel.foe.account)?.armies.find((other) => other.id === duel.foeArmy)
        if (foe?.duel?.id !== duel.id || foe.duel.cut) continue
        lives.patch(duel.foe.account, (state) => foeWithdrew(state, duel.foeArmy, { duel, load: army.load }), now, now)
      }
    },
  }
}

/** Cette armée d'un autre joueur peut-elle être attaquée en pleine carte ? */
function huntable(army: FieldArmy): Check {
  if (army.post) return { ok: false, reason: 'Cette armée tient garnison : attaque son poste' }
  if (army.rally) return { ok: false, reason: 'Cette armée participe à un ralliement : rien ne l’arrête en chemin' }
  if (army.war && !army.war.prey) return { ok: false, reason: 'Cette armée marche sur une cité ou un poste : rien ne l’arrête en chemin' }
  return { ok: true }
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
  /** Une armée à poursuivre : par où la rattraper, pour l'armée qui part d'ici à cette vitesse ; null : on ne la rattrapera pas. */
  chase?: { army: number; journey: (state: GameState, from: Point, speed: number, flying: boolean) => Journey | null }
  announce: (id: number, march: WarMarch, dragon?: DragonLook) => void
}

/**
 * L'adresse des attaques : POST /api/war { target, troops, hero?, dragon? } (une nouvelle armée sort de la cité) ou
 * { target, army } (une armée déjà dehors) → { game, now }. `target` : le compte d'un autre joueur ; ou, au lieu de
 * `target`, `post` : { structure } (une tour ou le fort d'une autre guilde) ou { place } (un lieu saint qu'une autre
 * guilde tient).
 */
export function warRoutes(
  app: Hono<Env>,
  { store, wars, garrisons, lives, tick, signedIn, loadGame }: GameRoutes & { wars: Wars; garrisons: Garrisons; lives: Lives },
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
      announce: (id, march, dragon) => {
        const { route, departAt, arriveAt } = march
        const incoming = { id, attacker: wars.player(account), route, departAt, arriveAt, ...(dragon && { dragon }), result: null }
        store.saveGame(city.enemy.id, withIncoming(city.game, incoming), now)
      },
    }
  }

  /** Sur une armée d'un autre joueur, en pleine carte : le Château des attaques des deux côtés, et pas la même guilde. */
  function preyAim(account: Account, request: PreyRequest, now: number): Aim | Refusal {
    const enemy = request.account === account.id ? null : store.accountById(request.account)
    const game = enemy && wars.gameAt(enemy.id, now)
    const army = game?.armies.find((candidate) => candidate.id === request.army)
    // Cachée par un sort (le Pas de brume), elle ne se laisse pas prendre en chasse. (Une poursuite déjà lancée continue.)
    if (!enemy || !game || !army || armiesHiddenUntil(game) !== null) return { error: 'Cette armée n’est plus dehors.', status: 404 }
    const mine = store.guilds.memberOf(account.id)
    if (mine && mine.guildId === store.guilds.memberOf(enemy.id)?.guildId) return { error: 'C’est une armée de ta guilde.', status: 409 }
    return {
      open: () => {
        const open = huntable(army)
        if (!open.ok || game.levels.castle >= WAR_CASTLE_LEVEL) return open
        return { ok: false, reason: `Ce joueur est encore à l’abri : son Château n’a pas atteint le niveau ${WAR_CASTLE_LEVEL}` }
      },
      place: armyPosition(army, now),
      target: wars.player(enemy),
      post: null,
      note: () => store.wars.add(account.id, enemy.id, now, army.id),
      chase: { army: army.id, journey: (state, from, speed, flying) => wars.pursuit(state, from, game, army, speed, now, flying) },
      // Son joueur voit venir l'armée.
      announce: (id, { route, departAt, arriveAt }, dragon) => {
        const incoming = {
          id,
          attacker: wars.player(account),
          route,
          departAt,
          arriveAt,
          army: army.id,
          ...(dragon && { dragon }),
          result: null,
        }
        lives.patch(enemy.id, (state) => withIncoming(state, incoming), now, now)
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
      announce: (_id, march, dragon) => {
        const minutes = Math.max(1, Math.ceil((march.arriveAt - now) / 60_000))
        const text = `⚔️ ${dragon ? `Le dragon ${of(playerName(wars.player(account)))} vole vers` : `${playerName(wars.player(account))} marche sur`} ${ours(target)} : arrivée dans ${minutes} min.`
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
      const aim =
        'prey' in request
          ? preyAim(account, request.prey, now)
          : 'post' in request
            ? postAim(account, request.post, now)
            : cityAim(account, request.target, now)
      if ('error' in aim) return c.json({ error: aim.error }, aim.status)
      // On n'attaque que ce qu'on a vu : une place encore sous la brume, il faut d'abord l'explorer.
      const seen = checkExplored(current, aim.place, now)
      if (!seen.ok) return c.json({ error: `${seen.reason}.` }, 409)
      const open = aim.open()
      if (!open.ok) return c.json({ error: `${open.reason}.` }, 409)
      const check =
        'army' in request
          ? checkWarOrder(current, request.army, aim.place)
          : checkPacked(
              checkWarMarch(current, aim.place, request.troops, request.hero, request.dragon),
              current,
              request.troops,
              request.supplies,
            )
      if (!check.ok) return c.json({ error: `${check.reason}.` }, 409)

      // Une armée qui bouge : il faut pouvoir la rattraper.
      const sent = 'army' in request ? current.armies.find((army) => army.id === request.army)! : null
      const from = sent ? armyPosition(sent, now) : current.city
      const hero = sent ? sent.hero : 'hero' in request ? request.hero : null
      const flying = soloDragon(sent ?? ('army' in request ? { troops: emptyArmy(), dragon: false } : request))
      const journey = aim.chase?.journey(current, from, marchSpeed(current, hero, flying), flying)
      if (aim.chase && !journey)
        return c.json({ error: 'Trop loin : cette armée sera hors de portée avant que la tienne la rattrape.' }, 409)

      // L'attaque est notée, puis l'armée part ; on sait alors quand elle arrivera (et, sur un poste, par où elle passe).
      const id = aim.note()
      const order: WarOrder = { id, target: aim.target, post: aim.post, place: journey ? { ...journey.route.at(-1)! } : aim.place }
      if (aim.chase && journey) order.prey = { army: aim.chase.army, journey }
      const next =
        'army' in request
          ? sendToWar(current, request.army, order, now)
          : startWar(current, order, request.troops, now, request.hero, request.dragon, request.supplies)
      const leaving = next.armies.find((army) => army.war?.id === id)!
      const march = leaving.war!
      store.wars.setArrival(id, march.arriveAt, aim.post || march.prey ? march.route : null)
      store.saveGame(account.id, next, now)
      aim.announce(id, march, soloLook(next, leaving))
      // Une armée qui tenait garnison l'a quittée.
      garrisons.reconcile(account.id, next)
      return c.json({ game: next, now })
    })
  })
}
