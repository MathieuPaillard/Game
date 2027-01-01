// Le cœur du serveur : il bat chaque seconde, même quand personne ne demande rien.
// 1. Il joue les attaques et les espionnages arrivés à leur heure (`tick`, d'app.ts).
// 2. Il fait vivre les parties qui comptent pour les autres, celles qui ont une armée dehors, et celles des joueurs
//    connectés : leurs armées marchent, se battent et rentrent, et les voisins les voient faire.
// 3. Il envoie aux joueurs connectés ce qui a changé (GET /api/live, une connexion SSE qui reste ouverte).
//
// Il fait vivre des copies, en mémoire : la partie enregistrée reste celle de la dernière visite de son joueur, d'où le
// jeu tire son « Bon retour ». Les règles donnent le même résultat d'un seul coup ou seconde par seconde (`advance`) : ces
// copies ne sont donc qu'une avance sur ce que le joueur trouvera. Il n'y a rien à enregistrer à l'arrêt, et au démarrage
// elles rattrapent le temps perdu.

import { advance, distance, gatheredNodes, warPosition, withNodeNews, type GameState, type ResourceNode } from '../src/game/rules.ts'
import { armyTraces, type ArmyTrace } from '../src/game/sightings.ts'
import type { ForeignArmy, LiveMessage } from '../src/game/views.ts'
import type { Commons } from './commons.ts'
import { armiesInSight } from './armies.ts'
import type { Store } from './db.ts'

const SECOND = 1000
/** Une partie en retard rattrape son temps par tranches d'une minute de jeu… */
const SLICE_MS = 60 * SECOND
/** … et toutes ensemble, celles en retard ne prennent pas plus que cela par battement : les demandes passent entre deux. */
const CATCH_UP_BUDGET_MS = 100
/** Les traces d'une partie sont revues quand ses armées changent d'ordre ou d'état, et sinon à ce rythme. */
const TRACES_EVERY_MS = 10 * SECOND
/** Ce que récoltent les armées est compté quand elles arrivent à un gisement ou le quittent, et sinon à ce rythme. */
const HARVESTS_EVERY_MS = 10 * SECOND
/** Les gisements qu'un joueur voit sont relus quand l'un d'eux change, n'importe où ; et sinon à ce rythme (la brume levée, ceux qui reviennent). */
const NODES_EVERY_MS = 10 * SECOND
/** Sans nouvelles, un message part quand même à ce rythme : le navigateur sait ainsi que la connexion vit. */
export const HEARTBEAT_MS = 20 * SECOND
/** Le navigateur ne connaît que le bout de chemin des armées en marche (SIGHT_HORIZON_SECONDS) : on l'allonge à temps. */
const ROUTES_EVERY_MS = 10 * SECOND
/** Une armée vue à plus que cela de l'endroit où le navigateur la croit a changé de route : on le lui dit. */
const ASTRAY = 3
/** Un joueur qui ne lit plus ce qu'on lui envoie depuis ce temps est parti sans le dire. */
const STUCK_MS = 30 * SECOND
/** Les connexions ouvertes à la fois par un même compte (téléphone, ordinateur, onglets) ; la plus ancienne se ferme. */
export const MAX_WATCHERS = 6

/** La copie vivante d'une partie. */
interface Life {
  /** L'enregistrement dont elle est tirée (voir changes.ts) : un nouveau, et on la relit. */
  save: number
  /** null : pas de partie, ou une partie que les règles n'arrivent pas à faire avancer. */
  state: GameState | null
  /** Ce que faisaient ses armées aux dernières traces, leur heure, et ces traces. */
  doing: string
  tracedAt: number
  traces: ArmyTrace[] | null
  /** Les gisements communs que ses armées récoltaient au dernier compte, et son heure (null : jamais compté). */
  gathering: string | null
  countedAt: number
}

/** Un joueur connecté. */
export interface Watcher {
  account: number
  /** Sa session existe-t-elle toujours ? Sinon, la connexion se ferme. */
  signedIn: () => boolean
  /** Envoie un message ; la promesse se tient quand il est parti. */
  send: (message: LiveMessage) => Promise<unknown>
  close: () => void
}

interface Link extends Watcher {
  /** Le dernier message envoyé, son heure, et les dernières armées envoyées. */
  last: LiveMessage | null
  sentAt: number
  armies: ForeignArmy[] | null
  armiesAt: number
  /** Les derniers gisements communs envoyés (en JSON, pour voir s'ils ont changé). */
  nodes: string
  /** Quand on les a relus, et où en étaient alors les gisements de tous (voir commonStore.ts). */
  nodesAt: number
  nodesSeen: number
  /** Un message est en route depuis cette heure. */
  sending: number | null
}

export type Heart = ReturnType<typeof createHeart>

export function createHeart({ store, clock, tick, mines }: { store: Store; clock: () => number; tick: () => number; mines: Commons }) {
  const lives = new Map<number, Life>()
  const links = new Set<Link>()

  // --- Faire vivre les parties ---

  /** Les copies à faire vivre : relues si la partie a été enregistrée depuis, oubliées quand elles ne comptent plus. */
  function gather(): [number, Life][] {
    const accounts = new Set([...store.armies.accounts(), ...[...links].map((link) => link.account)])
    for (const account of lives.keys()) if (!accounts.has(account)) lives.delete(account)
    for (const account of accounts) {
      const save = store.changes.save(account)
      if (lives.get(account)?.save === save) continue
      lives.set(account, { save, state: store.loadGame(account), doing: '', tracedAt: 0, traces: null, gathering: null, countedAt: 0 })
    }
    return [...lives]
  }

  /** Une partie que les règles n'arrivent pas à faire avancer n'arrête pas les autres : on la laisse, jusqu'à son prochain enregistrement. */
  function live(account: number, life: Life, to: number) {
    try {
      life.state = advance(life.state!, to)
    } catch (error) {
      console.error(`La partie du compte ${account} n’avance plus.`, error)
      life.state = null
    }
  }

  function advanceAll(now: number) {
    const all = gather()
    const late: [number, Life][] = []
    for (const [account, life] of all) {
      if (!life.state || life.state.updatedAt >= now) continue
      if (now - life.state.updatedAt > SLICE_MS) late.push([account, life])
      else live(account, life, now)
    }
    // Les moins en retard d'abord : elles reviennent vite sous les yeux des autres.
    late.sort(([, a], [, b]) => b.state!.updatedAt - a.state!.updatedAt)
    const deadline = performance.now() + CATCH_UP_BUDGET_MS
    for (const [account, life] of late) {
      while (life.state && life.state.updatedAt < now && performance.now() < deadline) {
        live(account, life, Math.min(now, life.state.updatedAt + SLICE_MS))
      }
    }
    const current = all.filter(([, life]) => life.state?.updatedAt === now)
    const traced = current.filter(([, life]) => retrace(life, now))
    if (traced.length > 0) {
      store.transaction(() => {
        for (const [account, life] of traced) store.armies.replace(account, life.traces!)
      })
    }
    shareNodes(current, now)
  }

  /**
   * Les gisements communs : on compte ce que les armées ont récolté, le premier arrivé prend celui où il est, et ceux dont
   * une armée le visait l'apprennent. C'est écrit dans leur partie enregistrée, à l'heure qu'il est, et dans sa copie : les
   * deux continuent pareil.
   */
  function shareNodes(current: [number, Life][], now: number) {
    const due = current.filter(([, life]) => {
      const gathering = JSON.stringify(gatheredNodes(life.state!))
      if (gathering === life.gathering && (gathering === '[]' || now - life.countedAt < HARVESTS_EVERY_MS)) return false
      life.gathering = gathering
      life.countedAt = now
      return true
    })
    if (due.length > 0) {
      store.transaction(() => {
        for (const [account, life] of due) mines.account(account, life.state!, now)
      })
    }
    mines.sweep((account) => Boolean(lives.get(account)?.state?.armies.length), now)
    for (const [account, life] of current) {
      const news = mines.newsFor(account, life.state!, now)
      const saved = news.length > 0 ? store.loadGame(account) : null
      if (!saved) continue
      store.transaction(() => {
        store.saveGame(account, withNodeNews(saved, news), now)
        // (Enregistrer refait les traces d'après la dernière visite : celles de la copie sont à l'heure.)
        if (life.traces) store.armies.replace(account, life.traces)
      })
      life.state = withNodeNews(life.state!, news)
      life.save = store.changes.save(account)
    }
  }

  /** Revoit les traces des armées de cette partie, s'il est temps. Vrai si elles ont changé : il faut les écrire. */
  function retrace(life: Life, now: number): boolean {
    const state = life.state!
    const doing = JSON.stringify(
      state.armies.map(({ id, status, order, plan, war, post }) => [id, status, order, plan.length, war?.id, post?.place]),
    )
    if (life.traces && doing === life.doing && now - life.tracedAt < TRACES_EVERY_MS) return false
    const traces = armyTraces(state)
    const same = life.traces?.length === traces.length && traces.every((trace, i) => sameTrace(life.traces![i], trace, now))
    life.doing = doing
    life.tracedAt = now
    if (same) return false
    life.traces = traces
    return true
  }

  // --- Prévenir les joueurs connectés ---

  function inform(link: Link, now: number) {
    if (link.sending !== null) {
      // Il n'a pas encore reçu le message d'avant : on attend, sans rien empiler.
      if (now - link.sending > STUCK_MS) end(link)
      return
    }
    const beat = now - link.sentAt >= HEARTBEAT_MS
    if (beat && !link.signedIn()) return end(link)

    const { account, last } = link
    const member = store.guilds.memberOf(account)
    const message: LiveMessage = {
      now,
      game: store.changes.game(account),
      guild: member && `${member.guildId}:${store.changes.guild(member.guildId)}`,
    }
    const state = lives.get(account)?.state
    const armies = state ? armiesInSight(store, account, state, now) : []
    if (!link.armies || armiesMoved(link.armies, armies, now, now - link.armiesAt)) {
      message.armies = armies
      link.armies = armies
      link.armiesAt = now
    }
    // Ce que répond le serveur à un ordre a pu laisser au navigateur des gisements d'avant : ils suivent chaque changement.
    const answered = message.game !== last?.game
    const stale = answered || link.nodesSeen !== store.commons.changes() || now - link.nodesAt >= NODES_EVERY_MS
    const nodes = stale && state?.commonNodes ? mines.view(account, state, now) : null
    const written = nodes ? JSON.stringify(nodes.map(sameNode)) : ''
    if (nodes) {
      link.nodesAt = now
      link.nodesSeen = store.commons.changes()
    }
    if (nodes && (answered || written !== link.nodes)) {
      message.nodes = nodes
      link.nodes = written
    }
    if (last && !beat && !message.armies && !message.nodes && message.game === last.game && message.guild === last.guild) return
    link.last = message
    link.sentAt = now
    link.sending = now
    link.send(message).then(
      () => (link.sending = null),
      () => end(link),
    )
  }

  function end(link: Link) {
    if (links.delete(link)) link.close()
  }

  // --- Battre ---

  /** Un battement. Une erreur est notée, et n'empêche ni la suite, ni le battement d'après. */
  function beat() {
    const attempt = (run: () => void) => {
      try {
        run()
      } catch (error) {
        console.error('Le cœur du serveur a manqué un battement.', error)
      }
    }
    let now = 0
    // Les attaques d'abord : aucune partie ne dépasse l'heure d'une bataille pas encore jouée.
    attempt(() => (now = tick()))
    if (now === 0) return
    attempt(() => advanceAll(now))
    for (const link of [...links]) attempt(() => inform(link, now))
  }

  let timer: ReturnType<typeof setTimeout> | null = null
  /** Juste après chaque seconde ronde, l'heure où le monde bouge ; un battement trop long en saute. */
  function next() {
    timer = setTimeout(
      () => {
        beat()
        next()
      },
      SECOND - (clock() % SECOND) + 5,
    )
  }

  return {
    beat,
    start() {
      if (!timer) next()
    },
    /** Arrête le cœur et ferme les connexions. Les parties sont déjà enregistrées : rien d'autre à faire. */
    stop() {
      if (timer) clearTimeout(timer)
      timer = null
      for (const link of [...links]) end(link)
    },
    /** Un joueur se connecte : il reçoit un premier message au prochain battement. Renvoie de quoi le déconnecter. */
    watch(watcher: Watcher): () => void {
      const own = [...links].filter((link) => link.account === watcher.account)
      if (own.length >= MAX_WATCHERS) end(own[0])
      const link: Link = {
        ...watcher,
        last: null,
        sentAt: 0,
        armies: null,
        armiesAt: 0,
        nodes: '',
        nodesAt: 0,
        nodesSeen: -1,
        sending: null,
      }
      links.add(link)
      return () => end(link)
    },
    /** Combien de connexions sont ouvertes. */
    watching: () => links.size,
  }
}

/** Ce qui fait qu'un gisement a changé aux yeux d'un joueur. */
const sameNode = ({ id, remaining, takenBy }: ResourceNode) => [id, Math.round(remaining), takenBy?.account, takenBy?.tag]

/** Ces deux traces d'une armée disent-elles la même chose à partir de `now` ? Alors inutile de la récrire. */
function sameTrace(before: ArmyTrace, after: ArmyTrace, now: number): boolean {
  const marching = before.arriveAt > now
  return (
    before.army === after.army &&
    before.troops === after.troops &&
    before.halt === after.halt &&
    before.againstPlayer === after.againstPlayer &&
    before.againstGuild === after.againstGuild &&
    marching === after.arriveAt > now &&
    Math.abs(before.arriveAt - after.arriveAt) < (marching ? 2 * SECOND : Infinity) &&
    distance(before.route.at(-1)!, after.route.at(-1)!) < 1 &&
    distance(warPosition(before, now), warPosition(after, now)) < ASTRAY &&
    // Au combat ou à la récolte, la trace s'efface sans nouvelles : on la renouvelle bien avant.
    (before.until === null) === (after.until === null) &&
    (before.until === null || after.until! - before.until < 60 * SECOND)
  )
}

/** Ce qu'on voit des autres armées a-t-il changé, pour qui suit depuis `age` ce qu'on lui a envoyé ? */
export function armiesMoved(sent: ForeignArmy[], seen: ForeignArmy[], now: number, age: number): boolean {
  if (sent.length !== seen.length) return true
  if (age >= ROUTES_EVERY_MS && seen.some((army) => army.arriveAt > now)) return true
  const known = new Map(sent.map((army) => [army.key, army]))
  return seen.some((army) => {
    const before = known.get(army.key)
    if (!before || before.size !== army.size || before.guild?.id !== army.guild?.id) return true
    const doing = (one: ForeignArmy) => (one.arriveAt > now ? 'marching' : one.then)
    return doing(before) !== doing(army) || distance(warPosition(before, now), army.route[0]) > ASTRAY
  })
}
