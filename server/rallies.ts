// Les ralliements, côté serveur. Un membre d'une guilde en lance un contre un campement de monstres (POST /api/rally) ; les
// autres membres le rejoignent (POST /api/rally/:id) ; à l'heure dite, `depart` écrit dans chaque partie le même chemin et la
// même arrivée, à l'allure de la plus lente. Ensuite, chaque partie vit sa vie : les armées attaquent à la même seconde, et
// les monstres communs (monsters.ts) font le reste. Les règles sont dans src/game/rallies.ts.
//
// Chaque partie fait foi pour ses armées : rappelée, partie ailleurs ou rentrée, une armée n'est plus du ralliement
// (reconcile). Un meneur qui n'y a plus d'armée, ou qui quitte sa guilde, l'annule.

import type { Hono } from 'hono'
import { parseRally, parseRallyArmy } from '../src/game/actions.ts'
import { RALLY_MAX_TROOPS, type Point } from '../src/game/config.ts'
import {
  advance,
  armySize,
  campNumber,
  checkRally,
  checkRallyGoal,
  journeyTo,
  hostGroups,
  hostOf,
  marchSpeed,
  rallyGoal,
  rallyJourney,
  routeBetween,
  startRally,
  checkExplored,
  checkWarTarget,
  withIncoming,
  withRallyLeave,
  withRallyStart,
  checkPacked,
  type GameState,
  type RallyOrder,
  type RallyStart,
  type RallyTarget,
  type WarPlayer,
} from '../src/game/rules.ts'
import { of, playerName, plural } from '../src/game/words.ts'
import type { GuildRally } from '../src/game/views.ts'
import type { Account, Store } from './db.ts'
import { NO_GAME, idParam, readJson, type Env, type GameRoutes } from './http.ts'
import type { Realm } from './monsters.ts'
import { enemyCity } from './wars.ts'
import type { RallyArmyRow, RallyRow } from './rallyStore.ts'

const MINUTE = 60 * 1000

/** Le numéro commun de ce que vise un ralliement. */
const monsterOfTarget = (target: RallyTarget): number =>
  target.type === 'camp' ? campNumber(target.camp) : target.type === 'band' ? target.band : 0

export function rallies(store: Store, realm: Realm, player: (account: Account) => WarPlayer) {
  /** Écrit un changement dans la partie de chaque joueur de ces armées, telle qu'elle est enregistrée. */
  function rewrite(rows: RallyArmyRow[], now: number, change: (state: GameState, armyId: number) => GameState) {
    for (const accountId of new Set(rows.map((row) => row.accountId))) {
      let game = store.loadGame(accountId)
      if (!game) continue
      for (const row of rows) if (row.accountId === accountId) game = change(game, row.armyId)
      store.saveGame(accountId, game, now)
    }
  }

  /** Ce ralliement n'aura pas lieu : ses armées rentrent à l'heure `at`, et la guilde apprend pourquoi. */
  function cancel(rally: RallyRow, why: string, at: number) {
    rewrite(store.rallies.armies(rally.id), at, (state, army) => withRallyLeave(state, army, at))
    store.rallies.remove(rally.id)
    store.guilds.addMessage(rally.guildId, null, `📯 Ralliement annulé (${rally.name}) : ${why}.`, at)
    store.changes.touchGuild(rally.guildId)
  }

  /**
   * Un ralliement part contre la cité d'un joueur : chaque armée devient une attaque (elles portent toutes le numéro de la
   * première), et la cité visée voit venir le ralliement. Si on ne peut plus l'attaquer, il est annulé. Renvoie s'il est parti.
   */
  function departOnCity(rally: RallyRow, ready: RallyArmyRow[], journey: RallyStart, at: number): boolean {
    if (rally.target.type !== 'player') return false
    const leader = store.accountById(rally.leaderId)!
    const city = enemyCity(store, leader, rally.target.account)
    const refuse = (why: string) => {
      cancel(rally, why, at)
      return false
    }
    if ('error' in city) return refuse('on ne peut plus attaquer cette cité')
    const place = rally.route.at(-1)!
    if (city.game.city.x !== place.x || city.game.city.y !== place.y) return refuse('cette cité a changé de place')
    if (!checkWarTarget(city.game, at).ok) return refuse('cette cité vient d’être pillée, et elle est à l’abri')
    const ids = new Map(ready.map((army) => [army, store.wars.add(army.accountId, city.enemy.id, at)]))
    const first = Math.min(...ids.values())
    for (const [army, id] of ids) {
      store.wars.setArrival(id, journey.arriveAt)
      store.wars.setRally(id, first)
      rewrite([army], at, (state, armyId) => withRallyStart(state, armyId, { ...journey, war: { id, result: null } }))
    }
    const { host = [], ...way } = journey
    const incoming = { id: first, attacker: player(leader), ...way, rally: true as const, host: hostGroups(host), result: null }
    store.saveGame(city.enemy.id, withIncoming(city.game, incoming), at)
    return true
  }

  /** Le chemin commun : celui de l'appel ; ou vers un boss, qui rôde, celui de l'endroit où il sera quand on y arrivera. */
  function routeTo(rally: RallyRow, speed: number, at: number): Point[] {
    const game = rally.target.type === 'band' ? store.loadGame(rally.leaderId) : null
    if (rally.target.type !== 'band' || !game) return rally.route
    let route = rally.route
    for (let i = 0; i < 4; i++) {
      const place = realm.bossAt(rally.target.band, at, rallyJourney(route, speed, at).arriveAt)
      const next = place && routeBetween(game, rally.meet, place)
      if (!next) break
      route = next
    }
    return route
  }

  return {
    cancel,

    /** Le premier ralliement à faire partir, s'il y en a un. */
    nextDue: (now: number) => store.rallies.nextDue(now),

    /** L'heure du départ : toutes ses armées prennent le même chemin. Si la cible n'est plus là, elles rentrent. */
    depart(rally: RallyRow) {
      const at = rally.leavesAt
      const onCity = rally.target.type === 'player'
      if (!onCity && !realm.standing(monsterOfTarget(rally.target), at)) return cancel(rally, 'ces monstres ont déjà été vaincus', at)
      const all = store.rallies.armies(rally.id)
      // (Toutes doivent arriver avant le départ : voir checkRally.)
      const ready = all.filter((army) => army.arriveAt <= at)
      const late = all.filter((army) => army.arriveAt > at)
      if (ready.length === 0) return cancel(rally, 'personne n’était au rendez-vous', at)
      const host = hostOf(ready.map(({ accountId, troops }) => ({ race: store.loadGame(accountId)?.race ?? 'humans', troops })))
      const speed = Math.min(...ready.map((army) => army.speed))
      const journey = { ...rallyJourney(routeTo(rally, speed, at), speed, at), host }
      if (onCity) {
        if (!departOnCity(rally, ready, journey, at)) return
      } else rewrite(ready, at, (state, army) => withRallyStart(state, army, journey))
      rewrite(late, at, (state, army) => withRallyLeave(state, army, at))
      store.rallies.remove(rally.id)
      const troops = ready.reduce((sum, army) => sum + army.troops, 0)
      const text = `📯 Le ralliement est parti (${rally.name}) : ${plural(ready.length, 'armée')}, ${plural(troops, 'troupe')}.`
      store.guilds.addMessage(rally.guildId, null, text, at)
      store.changes.touchGuild(rally.guildId)
    },

    /** Un départ qui échoue (une erreur dans les règles) est oublié : il bloquerait tous les autres. */
    abandon(rally: RallyRow) {
      store.rallies.remove(rally.id)
    },

    /** Après un ordre, une partie chargée, recommencée ou effacée (`game` null) : une armée partie ailleurs n'en est plus. */
    reconcile(accountId: number, game: GameState | null, now: number) {
      for (const row of store.rallies.ofAccount(accountId)) {
        const rally = game?.armies.find((army) => army.id === row.armyId)?.rally
        if (rally?.id === row.rallyId && rally.leaveAt === null) continue
        store.rallies.leave(accountId, row.armyId)
        const member = store.guilds.memberOf(accountId)
        if (member) store.changes.touchGuild(member.guildId)
      }
      const led = store.rallies.ledBy(accountId)
      if (led && !store.rallies.armies(led.id).some((army) => army.accountId === accountId)) cancel(led, 'son meneur a renoncé', now)
    },

    /** Ce joueur quitte sa guilde (ou en est exclu, ou elle est dissoute) : son ralliement est annulé, ses armées quittent les autres. */
    releaseMember(accountId: number, at: number) {
      const led = store.rallies.ledBy(accountId)
      if (led) cancel(led, 'son meneur quitte la guilde', at)
      const rows = store.rallies.ofAccount(accountId)
      rewrite(rows, at, (state, army) => withRallyLeave(state, army, at))
      for (const row of rows) store.rallies.leave(accountId, row.armyId)
    },

    /** Les ralliements d'une guilde, tels que les voit ce joueur. */
    view(guildId: number, me: number): GuildRally[] {
      return store.rallies.ofGuild(guildId).map((rally) => {
        const leader = store.accountById(rally.leaderId)!
        return {
          id: rally.id,
          leader: player(leader),
          target: rally.target,
          name: rally.name,
          place: { ...rally.route.at(-1)! },
          meet: rally.meet,
          leavesAt: rally.leavesAt,
          armies: store.rallies.armies(rally.id).map(({ accountId, name, hero, troops, arriveAt }) => ({
            name,
            hero,
            troops,
            arriveAt,
            mine: accountId === me,
          })),
        }
      })
    },
  }
}

export type Rallies = ReturnType<typeof rallies>

/**
 * Les adresses des ralliements, pour les membres d'une guilde. Chacune renvoie { game, now }.
 * - POST /api/rally { target, delay, troops, hero, dragon? } : en lancer un, contre un camp ou un chef d'un grand
 *   campement qu'on voit, ou la cité d'un autre joueur ({ type: 'player', account }) ; il part dans `delay` minutes (RALLY_DELAYS) de sa cité, avec cette armée.
 * - POST /api/rally/:id { troops, hero, dragon? } : le rejoindre, autant de fois qu'on a de héros.
 * - DELETE /api/rally/:id : l'annuler (le meneur seulement). Pour s'en retirer, on rappelle simplement son armée.
 */
export function rallyRoutes(
  app: Hono<Env>,
  {
    store,
    rallies,
    tick,
    signedIn,
    loadGame,
    settle,
    player,
  }: GameRoutes & {
    rallies: Rallies
    settle: (accountId: number, game: GameState, now: number) => GameState
    player: (account: Account) => WarPlayer
  },
) {
  /** Le membre et sa partie à l'heure, avec les monstres communs tels qu'ils sont (gardée : la demande suivante ira plus vite) ; ou le refus. */
  function memberGame(account: Account, now: number): { guildId: number; game: GameState } | string {
    const member = store.guilds.memberOf(account.id)
    if (!member) return 'Rejoins d’abord une guilde : un ralliement réunit ses membres.'
    const saved = loadGame(account)
    if (!saved) return NO_GAME
    const game = settle(account.id, advance(saved, now), now)
    store.saveGame(account.id, game, now)
    return { guildId: member.guildId, game }
  }

  /** L'armée rejoint le ralliement : dans sa partie, et dans la base. */
  function enlist(account: Account, game: GameState, order: RallyOrder, army: NonNullable<ReturnType<typeof parseRallyArmy>>, now: number) {
    const next = startRally(game, order, army.troops, now, army.hero, army.dragon, army.supplies)
    const sent = next.armies.at(-1)!
    store.rallies.join({
      rallyId: order.id,
      accountId: account.id,
      armyId: sent.id,
      hero: army.hero,
      troops: armySize(sent.troops),
      speed: marchSpeed(next, army.hero),
      arriveAt: sent.rally!.arriveAt,
    })
    store.saveGame(account.id, next, now)
    return next
  }

  const tooMany = `Un ralliement compte ${RALLY_MAX_TROOPS / 1000} 000 troupes au plus, toutes armées réunies.`

  app.post('/api/rally', signedIn, async (c) => {
    const request = parseRally(await readJson(c))
    if (!request) return c.json({ error: 'Ce ralliement n’est pas valable.' }, 400)
    const account = c.get('account')
    const now = tick()
    return store.transaction(() => {
      const asked = memberGame(account, now)
      if (typeof asked === 'string') return c.json({ error: asked }, 409)
      const { guildId, game } = asked
      if (store.rallies.ledBy(account.id)) return c.json({ error: 'Tu mènes déjà un ralliement : attends son départ, ou annule-le.' }, 409)
      // La cité d'un joueur : explorée, d'une autre guilde, et qu'on peut attaquer (on le vérifie de nouveau au départ).
      const city = request.target.type === 'player' ? enemyCity(store, account, request.target.account) : null
      if (city && 'error' in city) return c.json({ error: city.error }, city.status)
      const target: RallyTarget = request.target.type !== 'player' ? request.target : { type: 'player', ...player(city!.enemy) }
      if (city) {
        const open = [checkExplored(game, city.game.city, now), checkWarTarget(city.game, now)].find((check) => !check.ok)
        if (open && !open.ok) return c.json({ error: `${open.reason}.` }, 409)
      }
      const aim = checkRallyGoal(game, target, city?.game.city)
      if (!aim.ok) return c.json({ error: `${aim.reason}.` }, 409)
      const goal = city ? { place: { ...city.game.city }, name: `Cité ${of(playerName(player(city.enemy)))}` } : rallyGoal(game, target)!
      const meet = { ...game.city }
      const leavesAt = now + request.delay * MINUTE
      const fit = checkRally(game, { meet, leavesAt, target }, request.troops, request.hero, request.dragon, now)
      const check = checkPacked(fit, game, request.troops, request.supplies)
      if (!check.ok) return c.json({ error: `${check.reason}.` }, 409)
      if (armySize(request.troops) > RALLY_MAX_TROOPS) return c.json({ error: tooMany }, 409)
      const { route } = journeyTo(game, meet, goal.place, 1, now)
      const id = store.rallies.add({ guildId, leaderId: account.id, target, name: goal.name, meet, route, leavesAt }, now)
      const order: RallyOrder = { id, leader: player(account), target, name: goal.name, place: goal.place, meet, leavesAt }
      const next = enlist(account, game, order, request, now)
      store.guilds.addMessage(
        guildId,
        null,
        `📯 ${account.name} lance un ralliement (${goal.name}) : départ dans ${request.delay} min.`,
        now,
      )
      return c.json({ game: next, now }, 201)
    })
  })

  app.post('/api/rally/:id', signedIn, async (c) => {
    const army = parseRallyArmy(await readJson(c))
    if (!army) return c.json({ error: 'Cette armée n’est pas valable.' }, 400)
    const account = c.get('account')
    const now = tick()
    return store.transaction(() => {
      const asked = memberGame(account, now)
      if (typeof asked === 'string') return c.json({ error: asked }, 409)
      const rally = store.rallies.find(idParam(c.req.param('id')) ?? 0)
      if (!rally || rally.guildId !== asked.guildId) return c.json({ error: 'Ce ralliement est parti, ou a été annulé.' }, 404)
      const fit = checkRally(asked.game, rally, army.troops, army.hero, army.dragon, now)
      const check = checkPacked(fit, asked.game, army.troops, army.supplies)
      if (!check.ok) return c.json({ error: `${check.reason}.` }, 409)
      const gathered = store.rallies.armies(rally.id).reduce((sum, one) => sum + one.troops, 0)
      if (gathered + armySize(army.troops) > RALLY_MAX_TROOPS) return c.json({ error: tooMany }, 409)
      const { id, target, name, meet, leavesAt } = rally
      const leader = player(store.accountById(rally.leaderId)!)
      const order: RallyOrder = { id, leader, target, name, place: rally.route.at(-1)!, meet, leavesAt }
      return c.json({ game: enlist(account, asked.game, order, army, now), now })
    })
  })

  app.delete('/api/rally/:id', signedIn, (c) => {
    const account = c.get('account')
    const now = tick()
    return store.transaction(() => {
      const rally = store.rallies.find(idParam(c.req.param('id')) ?? 0)
      if (!rally) return c.json({ error: 'Ce ralliement est parti, ou a déjà été annulé.' }, 404)
      if (rally.leaderId !== account.id) return c.json({ error: 'Seul son meneur peut annuler un ralliement.' }, 403)
      rallies.cancel(rally, `${account.name} y renonce`, now)
      const game = loadGame(account)
      return c.json({ ...(game && { game: advance(game, now) }), now })
    })
  })
}
