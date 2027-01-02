// Le serveur du jeu : les comptes des joueurs et leurs parties. Il applique lui-même les règles
// du jeu (le même code que le navigateur) : c'est lui qui décide, personne ne peut tricher.
//
// Les adresses, qui échangent du JSON :
//   POST   /api/accounts           créer un compte        { name, password } → { token, player }
//   POST   /api/sessions           se connecter           { name, password } → { token, player }
//   DELETE /api/sessions/current   se déconnecter
//   GET    /api/game               la partie              → { player, game, now }
//   POST   /api/game               commencer une partie   { race } → { game, now }
//   POST   /api/game/actions       donner un ordre        un ordre (voir actions.ts) → { ok, reason?, game, now }
//   DELETE /api/game               effacer la partie, pour recommencer
//   GET    /api/world              autour de sa cité, sur les terres qu'elle a explorées : celles des autres joueurs, les forts
//                                  et les tours des guildes (et leurs garnisons) ; les lieux saints tenus ou disputés ; les
//                                  armées en marche sur les postes de sa guilde → { cities, structures, holy, marches, now }
//   GET    /api/world/armies       les armées des autres joueurs qu'on y voit passer → { armies, now }
//   GET    /api/live               une connexion qui reste ouverte (SSE) : ce qui change, au moment où cela change (voir heart.ts)
//   POST   /api/war                attaquer la cité d'un autre joueur, ou le poste d'une autre guilde
//                                  { target | post, troops, hero?, dragon? } ou { target | post, army } → { game, now } (voir wars.ts)
//   POST   /api/garrison           tenir garnison à un poste de sa guilde  { post, troops, hero?, dragon? } ou { post, army }
//                                  → { game, now } (voir garrisons.ts)
//   POST   /api/spy                envoyer un éclaireur espionner la cité d'un autre joueur, ou le poste d'une autre guilde
//                                  { target } ou { post } → { game, now } (voir spies.ts)
// Les guildes et leur territoire ont leurs adresses dans guilds.ts. Toutes, sauf les deux premières, demandent le jeton de session dans l'en-tête
// « Authorization: Bearer <jeton> ». `now` est l'heure du serveur : c'est elle qui fait foi. Leurs réponses portent le numéro
// de la partie du joueur dans l'en-tête « X-Game-Revision » (voir changes.ts).

import { serveStatic } from '@hono/node-server/serve-static'
import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { createMiddleware } from 'hono/factory'
import { secureHeaders } from 'hono/secure-headers'
import { streamSSE } from 'hono/streaming'
import { parseAction, performAction } from '../src/game/actions.ts'
import { NEIGHBOURS_MAX, NEIGHBOURS_RADIUS, RACES } from '../src/game/config.ts'
import { freeStart, soloStart } from '../src/game/geography.ts'
import { isExplored } from '../src/game/fog.ts'
import { getPlace } from '../src/game/holy.ts'
import { advance, exploredAt, newGame, postKey, relocateCity, type GameState, type Post } from '../src/game/rules.ts'
import { MAX_STRUCTURE_RADIUS } from '../src/game/territory.ts'
import type { ArmiesView, Session, WorldView } from '../src/game/views.ts'
import { armiesInSight } from './armies.ts'
import { garrisonRoutes, garrisons } from './garrisons.ts'
import { holyPlaces } from './holy.ts'
import {
  PASSWORD_HASHING,
  checkName,
  checkPassword,
  cleanName,
  hashPassword,
  hashToken,
  nameKey,
  newToken,
  verifyPassword,
  type ScryptParams,
} from './auth.ts'
import type { Account, Store } from './db.ts'
import { guildRoutes, withGuild } from './guilds.ts'
import { createHeart } from './heart.ts'
import { DamagedGame, NO_GAME, readJson, textField, type Env } from './http.ts'
import { commons } from './commons.ts'
import { monsters } from './monsters.ts'
import { TooBusy, rateLimit, visitorKey, workQueue } from './limits.ts'
import { rallies, rallyRoutes } from './rallies.ts'
import { spies, spyRoutes } from './spies.ts'
import { warRoutes, wars } from './wars.ts'

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE
/** Une session qui n'a pas servi pendant 30 jours expire : il faut se reconnecter. */
export const SESSION_IDLE_MS = 30 * DAY
/**
 * Après 10 mots de passe faux pour un même nom, il faut attendre un quart d'heure. Le compte se fait par nom et par
 * visiteur : un inconnu qui se trompe exprès n'empêche pas le vrai joueur de se connecter.
 */
export const LOGIN_MAX_FAILURES = 10
export const LOGIN_LOCK_MS = 15 * MINUTE
/** Tous noms confondus, un visiteur a droit à 50 erreurs par quart d'heure. */
export const VISITOR_MAX_FAILURES = 50
/** Un visiteur crée au plus 10 comptes par heure (une famille ou une classe partagent souvent la même adresse). */
export const VISITOR_MAX_ACCOUNTS = 10
export const ACCOUNTS_WINDOW_MS = 60 * MINUTE
/** Bien plus que ce qu'envoie le jeu, même quand on enchaîne les ordres : 300 demandes par minute et par compte. */
export const ACCOUNT_MAX_REQUESTS = 300
/** Les empreintes de mots de passe calculées à la fois, et celles qui peuvent attendre leur tour. */
const HASHES_AT_ONCE = 2
const HASHES_WAITING = 40

export interface AppOptions {
  store: Store
  /** L'adresse IP de qui envoie cette requête, pour limiter ce que chacun peut faire (voir main.ts). */
  address: (c: Context) => string
  /** L'horloge du serveur. Les tests en fournissent une qu'ils avancent eux-mêmes. */
  clock?: () => number
  /** Le dossier du jeu construit par `npm run build`, envoyé aux navigateurs. */
  staticDir?: string
  /** Les réglages de l'empreinte des mots de passe (les tests les allègent, pour aller vite). */
  hashing?: ScryptParams
}

export function createApp({ store, address, clock = Date.now, staticDir, hashing = PASSWORD_HASHING }: AppOptions) {
  const app = new Hono<Env>()
  const posts = garrisons(store)
  const holy = holyPlaces(store, posts)
  const attacks = wars(store, posts, { peek: (account, at) => heart.peek(account, at), patch: (...change) => heart.patch(...change) })
  const scouting = spies(store, posts, attacks)
  const mines = commons(store)
  const realm = monsters(store)
  const gatherings = rallies(store, realm, attacks.player)
  /** La partie d'un joueur, avancée jusqu'à maintenant, avec les gisements et les monstres communs tels qu'ils sont. */
  const settle = (accountId: number, game: GameState, now: number) => realm.settle(accountId, mines.settle(accountId, game, now), now)
  /**
   * L'heure du serveur, une fois jouées les attaques entre joueurs arrivées jusque-là, et vus les espionnages arrivés :
   * chaque demande la prend avant de faire avancer une partie, pour qu'aucune partie ne dépasse l'heure d'une bataille
   * qui n'a pas encore été jouée, ou d'un espionnage qui n'a pas encore été vu. Les uns et les autres passent dans
   * l'ordre de leurs heures ; à la même heure, les attaques d'abord (un éclaireur voit la cité après la bataille).
   */
  const tick = () => {
    const now = clock()
    for (;;) {
      const war = store.wars.nextDue(now)
      const spy = store.spies.nextDue(now)
      // Les ralliements partent à leur heure, avant ce qui arrive au même instant.
      const rally = gatherings.nextDue(now)
      if (rally && rally.leavesAt <= Math.min(war?.arriveAt ?? now, spy?.arriveAt ?? now)) {
        playOrAbandon(
          `Le départ du ralliement ${rally.id}`,
          () => gatherings.depart(rally),
          () => gatherings.abandon(rally),
        )
        continue
      }
      if (war && (!spy || war.arriveAt <= spy.arriveAt)) {
        playOrAbandon(
          `L’attaque ${war.id}`,
          () => attacks.play(war, now),
          () => attacks.abandon(war, now),
        )
      } else if (spy) {
        playOrAbandon(
          `L’espionnage ${spy.id}`,
          () => scouting.play(spy, now),
          () => scouting.abandon(spy, now),
        )
      } else return now
    }
  }

  /**
   * Joue une attaque ou un espionnage arrivé, en entier ou pas du tout. S'il échoue (une erreur dans les règles), il est
   * abandonné et noté dans le journal : resté en tête de la file, il ferait échouer les demandes de tous les joueurs.
   * Une panne de la base elle-même (occupée, disque plein) n'est pas sa faute : il attendra la prochaine demande.
   */
  function playOrAbandon(name: string, play: () => void, abandon: () => void) {
    try {
      store.transaction(play)
    } catch (error) {
      if ((error as { code?: string }).code === 'ERR_SQLITE_ERROR') throw error
      console.error(`${name} a échoué : abandon.`, error)
      abandon()
    }
  }

  app.use(
    secureHeaders({
      // Ce que la page a le droit de charger : rien que ce qui vient du serveur du jeu. Un script glissé dans un texte ne
      // s'exécuterait pas. (Les cartes écrivent des styles dans la page, et leurs emoji sont des images « data: ».)
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'self'"],
      },
    }),
  )
  app.use('/api/*', bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.json({ error: 'Requête trop grosse.' }, 413) }))
  // Ce qu'on envoie au serveur part en JSON. Un autre site ne peut pas faire envoyer du JSON par ses
  // visiteurs sans l'accord du serveur : il ne pourra donc ni créer de comptes, ni essayer des mots de
  // passe en leur nom.
  app.use('/api/*', async (c, next) => {
    const json = c.req.header('Content-Type')?.toLowerCase().startsWith('application/json')
    if (c.req.method === 'POST' && !json) return c.json({ error: 'Envoie ta demande en JSON.' }, 415)
    await next()
  })

  app.get('/api/health', (c) => c.json({ ok: true }))

  // --- Les comptes ---

  /** Ouvre une session : le jeton part une seule fois vers le joueur, le serveur n'en garde que l'empreinte. */
  function openSession(account: Account): Session {
    const now = clock()
    const token = newToken()
    store.deleteOldSessions(now - SESSION_IDLE_MS)
    store.createSession(hashToken(token), account.id, now)
    return { token, player: { name: account.name } }
  }

  // Calculer une empreinte est long exprès : quelques-unes à la fois, pour qu'une foule ne fige pas le serveur.
  const hashQueue = workQueue(HASHES_AT_ONCE, HASHES_WAITING)
  const newAccounts = rateLimit(VISITOR_MAX_ACCOUNTS, ACCOUNTS_WINDOW_MS)

  app.post('/api/accounts', async (c) => {
    const body = await readJson(c)
    const name = cleanName(textField(body, 'name'))
    const password = textField(body, 'password')
    const problem = checkName(name) ?? checkPassword(password)
    if (problem) return c.json({ error: problem }, 400)
    // Un nom déjà pris est refusé tout de suite, avant de calculer l'empreinte du mot de passe, qui coûte cher.
    if (store.findAccount(nameKey(name))) return c.json({ error: 'Ce nom est déjà pris.' }, 409)

    const visitor = visitorKey(address(c))
    if (newAccounts.reached(visitor, clock())) {
      return c.json({ error: 'Trop de comptes créés d’ici : réessaie dans une heure.' }, 429)
    }
    newAccounts.count(visitor, clock())
    const passwordHash = await hashQueue(() => hashPassword(password, hashing))
    const account = store.createAccount(name, nameKey(name), passwordHash, clock())
    // (Quelqu'un a pu prendre ce nom pendant le calcul.)
    if (!account) return c.json({ error: 'Ce nom est déjà pris.' }, 409)
    return c.json(openSession(account), 201)
  })

  // Les essais de connexion : de quoi freiner qui voudrait deviner un mot de passe. Pour un nom, seuls les comptes qui
  // existent sont comptés, pour que des noms inventés ne remplissent pas la mémoire.
  const nameFailures = rateLimit(LOGIN_MAX_FAILURES, LOGIN_LOCK_MS)
  const visitorFailures = rateLimit(VISITOR_MAX_FAILURES, LOGIN_LOCK_MS)

  app.post('/api/sessions', async (c) => {
    const body = await readJson(c)
    const key = nameKey(textField(body, 'name'))
    const now = clock()
    const visitor = visitorKey(address(c))
    const attempt = `${key}\n${visitor}`
    if (nameFailures.reached(attempt, now) || visitorFailures.reached(visitor, now))
      return c.json({ error: 'Trop d’essais : réessaie dans un quart d’heure.' }, 429)

    const account = store.findAccount(key)
    if (!account) {
      visitorFailures.count(visitor, now)
      return c.json({ error: 'Nom ou mot de passe incorrect.' }, 401)
    }
    // L'essai compte avant la vérification, qui prend du temps : des essais envoyés tous en même temps
    // passeraient sinon sous le verrou. Un essai réussi efface le compte des essais.
    nameFailures.count(attempt, now)
    if (!(await hashQueue(() => verifyPassword(textField(body, 'password'), account.passwordHash)))) {
      visitorFailures.count(visitor, now)
      return c.json({ error: 'Nom ou mot de passe incorrect.' }, 401)
    }
    nameFailures.forget(attempt)
    return c.json(openSession(account))
  })

  /** Pour les adresses réservées aux joueurs connectés : retrouve le compte grâce au jeton. */
  const requests = rateLimit(ACCOUNT_MAX_REQUESTS, MINUTE)
  const signedIn = createMiddleware<Env>(async (c, next) => {
    const token = /^Bearer (\S+)$/.exec(c.req.header('Authorization') ?? '')?.[1]
    const tokenHash = token ? hashToken(token) : ''
    const now = clock()
    const account = token ? store.findSession(tokenHash, now - SESSION_IDLE_MS) : null
    if (!account) return c.json({ error: 'Connecte-toi pour jouer.' }, 401)
    const requester = String(account.id)
    if (requests.reached(requester, now)) return c.json({ error: 'Doucement : trop de demandes. Réessaie dans une minute.' }, 429)
    requests.count(requester, now)
    store.touchSession(tokenHash, now)
    c.set('account', account)
    c.set('tokenHash', tokenHash)
    await next()
    c.header('X-Game-Revision', String(store.changes.game(account.id)))
  })

  app.delete('/api/sessions/current', signedIn, (c) => {
    store.deleteSession(c.get('tokenHash'))
    return c.body(null, 204)
  })

  // --- La partie ---

  /** La partie du joueur, ou null s'il n'a pas encore choisi sa race. Une partie illisible arrête la demande : rien ne l'écrase. */
  function loadGame(account: Account): GameState | null {
    const game = store.loadGame(account.id)
    if (!game && store.hasGame(account.id)) throw new DamagedGame()
    return game && ownPlace(account, game)
  }

  /**
   * Deux cités ne partagent jamais une place : quand un joueur plus ancien a déjà la sienne là (des parties d'avant
   * le monde partagé tiraient leur place au hasard), celle-ci en reçoit une libre ; ses armées rentrent.
   */
  function ownPlace(account: Account, game: GameState): GameState {
    if (!store.placeHeldBefore(game.city, account.id)) return game
    const place = freeStart(store.takenPlaces(), game.seed, store.latestPlace())
    return place ? relocateCity(game, place) : game
  }

  app.get('/api/game', signedIn, (c) => {
    const account = c.get('account')
    const now = tick()
    return store.transaction(() => {
      const game = loadGame(account)
      // La partie part telle qu'elle était à la dernière visite : le navigateur la fait avancer lui-même
      // jusqu'à maintenant, avec les mêmes règles, et résume au joueur ce qui s'est passé entre les deux.
      // Le serveur, lui, enregistre la partie à jour : c'est la nouvelle « dernière visite ». Les gardiens des lieux
      // saints vaincus depuis comptent pour sa guilde.
      if (game) {
        // (Le joueur est là : ses armées qui attendent ne rentrent pas d'elles-mêmes.)
        const current = { ...settle(account.id, advance(game, now), now), seenAt: now }
        // (Une cité qui a dû changer de place, elle, est une nouvelle pour les autres écrans du joueur.)
        const place = store.placeOf(account.id)
        store.saveGame(account.id, current, now, place?.x === current.city.x && place.y === current.city.y)
        holy.credit(account.id, current, now)
        // Une cité qui a dû changer de place a fait rentrer ses armées : leurs attaques sont oubliées, leurs garnisons quittées.
        attacks.reconcile(account.id, current, now)
        posts.reconcile(account.id, current)
        gatherings.reconcile(account.id, current, now)
        scouting.reconcile(account.id, current)
      }
      return c.json({ player: { name: account.name }, game, now })
    })
  })

  app.post('/api/game', signedIn, async (c) => {
    const chosen = textField(await readJson(c), 'race')
    const race = RACES.find((r) => r.id === chosen)
    if (!race) return c.json({ error: 'Cette race n’existe pas.' }, 400)
    const account = c.get('account')
    const now = tick()
    return store.transaction(() => {
      if (loadGame(account)) return c.json({ error: 'Tu as déjà une partie en cours.' }, 409)

      // Le monde partagé : la cité prend une place que personne n'a, là où les monstres sont les plus faibles, au plus
      // près du dernier arrivé : les débutants ont des voisins de leur niveau.
      const place = freeStart(store.takenPlaces(), now, store.latestPlace()) ?? soloStart(now)
      // Un membre d'une guilde qui recommence garde sa guilde : sa nouvelle cité profite de ses recherches.
      const game = { ...settle(account.id, withGuild(store, account.id, newGame(race.id, now, now, place), now), now), seenAt: now }
      store.saveGame(account.id, game, now)
      // Une partie qui recommence repart de zéro : ses anciennes victoires ne comptent pas une seconde fois.
      holy.credit(account.id, game, now)
      return c.json({ game, now }, 201)
    })
  })

  app.post('/api/game/actions', signedIn, async (c) => {
    const action = parseAction(await readJson(c))
    if (!action) return c.json({ error: 'Cet ordre n’existe pas.' }, 400)
    const account = c.get('account')

    // Lire la partie, appliquer l'ordre et l'enregistrer se fait d'un seul bloc, sans « await » :
    // deux ordres arrivés en même temps passent donc l'un après l'autre, sans se mélanger.
    const now = tick()
    return store.transaction(() => {
      const game = loadGame(account)
      if (!game) return c.json({ error: NO_GAME }, 409)
      // L'ordre s'applique avec les gisements communs tels qu'ils sont ; puis celui que l'armée quitte redevient libre.
      const result = performAction(settle(account.id, advance(game, now), now), action, now)
      const current = { ...settle(account.id, result.state, now), seenAt: now }
      store.saveGame(account.id, current, now)
      holy.credit(account.id, current, now)
      // Une armée rappelée renonce à son attaque : la cité qu'elle visait ne la voit plus venir. Ou elle quitte sa garnison.
      attacks.reconcile(account.id, current, now)
      posts.reconcile(account.id, current)
      gatherings.reconcile(account.id, current, now)
      scouting.reconcile(account.id, current)
      if (!result.ok) return c.json({ ok: false, reason: result.reason, game: current, now })
      return c.json({ ok: true, game: current, now })
    })
  })

  app.delete('/api/game', signedIn, (c) => {
    const account = c.get('account')
    // Les attaques arrivées se jouent d'abord ; celles qui marchent encore sont oubliées avec la partie.
    const now = tick()
    return store.transaction(() => {
      // (Une partie illisible ne s'efface pas : loadGame refuse.)
      loadGame(account)
      store.deleteGame(account.id, now)
      mines.forget(account.id, now)
      realm.sweep((other) => other !== account.id, now)
      attacks.reconcile(account.id, null, now)
      posts.reconcile(account.id, null)
      gatherings.reconcile(account.id, null, now)
      scouting.reconcile(account.id, null)
      return c.body(null, 204)
    })
  })

  // --- Le monde partagé ---

  /**
   * Autour de la cité du joueur, sur les terres qu'elle a explorées (la brume cache le reste) : les cités des autres
   * joueurs (leur joueur, leur place, leur Château et leur guilde), et les forts et les tours des guildes, dont la terre
   * touche ce qu'il peut voir, avec leurs garnisons (les armées, et leurs troupes ; pour sa guilde, qui les tient) ; les
   * lieux saints tenus ou disputés, de même ; et les armées en marche sur les postes de sa guilde. Ce qui est à sa guilde
   * (ses bâtiments, les lieux saints qu'elle tient ou veut prendre) se voit même sous la brume.
   */
  app.get('/api/world', signedIn, (c) => {
    const account = c.get('account')
    const now = clock()
    const place = store.placeOf(account.id)
    const game = loadGame(account)
    const fog = game && exploredAt(game, now)
    const seen = (point: { x: number; y: number }) => fog !== null && isExplored(fog, point)
    const member = store.guilds.memberOf(account.id)
    const guild = member && store.guilds.findGuild(member.guildId)
    const ownGuild = (id: number | undefined) => guild !== null && id === guild.id
    const cities = place ? store.neighbours(place, account.id, NEIGHBOURS_RADIUS, NEIGHBOURS_MAX, seen) : []
    const near = place
      ? store.guilds
          .structuresNear(place, NEIGHBOURS_RADIUS + MAX_STRUCTURE_RADIUS)
          .filter((structure) => ownGuild(structure.guild) || seen(structure))
      : []
    // Ceux de sa guilde, même loin : on doit pouvoir les trouver pour s'y installer.
    const own = guild
      ? store.guilds
          .structuresOf(guild.id)
          .filter((structure) => !near.some((other) => other.id === structure.id))
          .map((structure) => ({ ...structure, guildName: guild.name, tag: guild.tag, emblem: guild.emblem }))
      : []
    // Les garnisons : ce qu'on en voit (ses armées arrivées, leurs troupes), et pour sa guilde, qui les tient.
    const counts = store.garrisons.counts(now)
    const guards = guild ? store.garrisons.ofGuild(guild.id) : []
    const garrison = (post: Post, guildId: number | undefined) => {
      const key = postKey(post)
      const count = counts.get(key) ?? { armies: 0, troops: 0 }
      if (guildId === undefined || guildId !== guild?.id) return { garrison: count }
      const defenders = guards
        .filter((row) => row.post === key)
        .map((row) => ({ name: row.name, troops: row.troops, arriving: row.arriveAt > now, mine: row.accountId === account.id }))
      return { garrison: count, defenders }
    }
    const structures = [...near, ...own].map((structure) => ({
      ...structure,
      ...garrison({ type: 'structure', id: structure.id, kind: structure.kind }, structure.guild),
    }))
    // Les lieux saints que tiennent des guildes, ou que des guildes veulent prendre.
    const places = holy
      .view(guild?.id ?? null)
      .filter(
        (view) => seen(getPlace(view.id)!.position) || ownGuild(view.holder?.id) || view.progress.some((entry) => ownGuild(entry.guild.id)),
      )
      .map((view) => ({ ...view, ...garrison({ type: 'place', place: view.id }, view.holder?.id) }))
    // Les armées d'autres joueurs en marche sur les postes de sa guilde.
    const marches = guild
      ? store.wars.towardGuild(guild.id, now).map((war) => ({
          id: war.id,
          attacker: attacks.player({ id: war.attackerId, name: war.attackerName }),
          post: war.post,
          route: war.route ?? [],
          departAt: war.sentAt,
          arriveAt: war.arriveAt,
          dragon: attacks.dragonOf(war),
        }))
      : []
    const nodes = game?.commonNodes ? mines.view(account.id, game, now) : []
    const seenMonsters = game?.commonMonsters ? realm.view(account.id, game, now) : null
    return c.json({ cities, structures, holy: places, marches, nodes, monsters: seenMonsters, now } satisfies WorldView)
  })

  /** Les armées des autres joueurs qu'on voit passer (armies.ts) : à part du reste, car le navigateur les relit bien plus souvent. */
  app.get('/api/world/armies', signedIn, (c) => {
    const account = c.get('account')
    const now = clock()
    const game = loadGame(account)
    return c.json({ armies: game ? armiesInSight(store, account.id, game, now) : [], now } satisfies ArmiesView)
  })

  // --- En direct ---

  const heart = createHeart({ store, clock, tick, chase: (now) => store.transaction(() => attacks.chase(now)), mines, realm })

  /** La connexion reste ouverte tant que le joueur est là : le cœur du serveur y écrit ce qui change. */
  app.get('/api/live', signedIn, (c) => {
    const account = c.get('account').id
    const tokenHash = c.get('tokenHash')
    // Un serveur placé devant (nginx…) ne doit pas garder les messages pour les envoyer par paquets.
    c.header('X-Accel-Buffering', 'no')
    return streamSSE(c, async (stream) => {
      await new Promise<void>((close) => {
        const leave = heart.watch({
          account,
          signedIn: () => store.findSession(tokenHash, clock() - SESSION_IDLE_MS) !== null,
          send: (message) => stream.writeSSE({ data: JSON.stringify(message) }),
          close,
        })
        stream.onAbort(leave)
      })
    })
  })

  // Une demande à la guilde, une garnison, une attaque : ses membres connectés relisent leur page et la carte.
  const tellGuild = createMiddleware<Env>(async (c, next) => {
    await next()
    const member = c.req.method !== 'GET' && c.res.ok && c.get('account') && store.guilds.memberOf(c.get('account').id)
    if (member) store.changes.touchGuild(member.guildId)
  })
  for (const path of ['/api/guild', '/api/guild/*', '/api/garrison', '/api/war', '/api/rally', '/api/rally/*']) app.use(path, tellGuild)

  guildRoutes(app, { store, clock: tick, signedIn, garrisons: posts, rallies: gatherings })
  rallyRoutes(app, { store, rallies: gatherings, tick, signedIn, loadGame, settle, player: attacks.player })
  warRoutes(app, { store, wars: attacks, garrisons: posts, lives: heart, tick, signedIn, loadGame })
  spyRoutes(app, { store, garrisons: posts, wars: attacks, tick, signedIn, loadGame })
  garrisonRoutes(app, { store, garrisons: posts, tick, signedIn, loadGame })

  app.all('/api/*', (c) => c.json({ error: 'Cette adresse n’existe pas.' }, 404))

  // --- Le jeu lui-même (les fichiers construits par `npm run build`) ---

  if (staticDir) {
    // Les fichiers de assets/ changent de nom à chaque version du jeu : le navigateur peut les garder.
    // La page, elle, doit être redemandée à chaque fois, pour charger la dernière version.
    app.use('*', async (c, next) => {
      await next()
      if (c.res.status !== 200) return
      c.header('Cache-Control', c.req.path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache')
    })
    app.use('*', serveStatic({ root: staticDir }))
  }

  app.onError((error, c) => {
    if (error instanceof TooBusy) return c.json({ error: 'Trop de monde à la porte : réessaie dans quelques secondes.' }, 429)
    if (error instanceof DamagedGame) {
      return c.json({ error: 'Ta partie est illisible. Elle est gardée telle quelle, le temps d’être réparée : rien n’est perdu.' }, 409)
    }
    console.error(error)
    return c.json({ error: 'Le serveur a rencontré un problème.' }, 500)
  })

  return { app, heart }
}
