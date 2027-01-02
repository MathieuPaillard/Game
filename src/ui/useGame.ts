// Fait le lien entre les règles du jeu et l'écran. La partie vit à l'un de ces deux endroits :
// - en ligne, sur le serveur : le joueur a un compte, et c'est le serveur qui décide ;
// - sur l'appareil, sans compte : la partie est gardée dans ce navigateur.
// Dans les deux cas, l'écran fait avancer le temps chaque seconde, avec les règles du jeu.

import { onMounted, onUnmounted, shallowRef } from 'vue'
import { performAction, type Action, type GarrisonRequest, type SpyRequest, type WarRequest } from '../game/actions'
import {
  SIGHT_REFRESH_SECONDS,
  type Army,
  type AttributeId,
  type BuildingId,
  type Family,
  type GearPiece,
  type HeroId,
  type RaceId,
  type SlotId,
  type SpellId,
  type TechId,
  type UnitId,
} from '../game/config'
import {
  advance,
  campNumber,
  newGame,
  withCommonMonsters,
  withCommonNodes,
  withMonsterChanges,
  NO_SUPPLIES,
  type ConditionId,
  type GameState,
  type MonsterChanges,
  type ResourceNode,
  type Target,
} from '../game/rules'
import {
  guildServer,
  openLive,
  ONLINE_AVAILABLE,
  server,
  ServerError,
  serverNow,
  type ForeignArmy,
  type GameReply,
  type GuildPage,
  type HolyView,
  type LiveMessage,
  type PostMarch,
  type MapStructure,
  type Neighbour,
  type Session,
} from './api'
import { makeAwayReport, type AwayReport } from './away'
import type { GuildApi } from './guild'
import { createLive } from './live'
import { loadLocalGame, loadSession, saveLocalGame, saveSession, setAsideLocalGame } from './storage'

/** Ce que montre l'écran : la connexion au compte, l'attente du serveur, ou le jeu. */
export type Screen = 'account' | 'connecting' | 'game'

/** En ligne, l'écran se recale sur le serveur toutes les minutes… */
const SYNC_INTERVAL_MS = 60 * 1000
/** … et réessaie plus souvent quand le serveur ne répond plus. */
const RETRY_INTERVAL_MS = 10 * 1000
/** La page de la guilde est relue toutes les 30 secondes (plus souvent quand elle est ouverte), sauf en direct. */
const GUILD_INTERVAL_MS = 30 * 1000
/** Les cités voisines, toutes les minutes : elles changent peu (une nouvelle venue, un Château qui grandit). */
const WORLD_INTERVAL_MS = 60 * 1000

const DAMAGED_SAVE =
  'Ta partie enregistrée sur cet appareil n’a pas pu être reprise : elle est abîmée, ou vient d’une version trop ' +
  'ancienne du jeu. Une copie en est gardée ; tu peux commencer une nouvelle partie.'
const STORAGE_REFUSED = 'Ce navigateur refuse de garder ta partie (stockage plein ou interdit) : elle sera perdue si tu fermes la page.'

/**
 * La partie sans compte, avancée jusqu'à `at`, avec le résumé de ce qui s'est passé depuis la dernière
 * visite. Une partie qu'on ne peut pas reprendre est mise de côté (`damaged`) : mieux vaut en commencer
 * une autre qu'une page qui reste blanche.
 */
function openLocalGame(at: number): { state: GameState | null; away: AwayReport | null; damaged: boolean } {
  const saved = loadLocalGame()
  if (saved === null || saved === 'damaged') return { state: null, away: null, damaged: saved === 'damaged' }
  try {
    const state = advance(saved, at)
    return { state, away: makeAwayReport(saved, state), damaged: false }
  } catch (error) {
    console.error(error)
    setAsideLocalGame()
    return { state: null, away: null, damaged: true }
  }
}

export function useGame() {
  let session: Session | null = loadSession()
  const local = session ? null : openLocalGame(Date.now())

  const screen = shallowRef<Screen>(session ? 'connecting' : local?.state || local?.damaged || !ONLINE_AVAILABLE ? 'game' : 'account')
  /** Le nom du joueur connecté, ou null pour une partie sans compte. */
  const player = shallowRef(session?.player.name ?? null)
  const now = shallowRef(Date.now())
  const state = shallowRef<GameState | null>(local?.state ?? null)
  const awayReport = shallowRef<AwayReport | null>(local?.away ?? null)
  /** Un message pour le joueur : un ordre refusé par le serveur, un mot de passe faux… */
  const notice = shallowRef<string | null>(local?.damaged ? DAMAGED_SAVE : null)
  /** Sans compte, la même partie joue dans un autre onglet : celui-ci attend, sans rien enregistrer. */
  const elsewhere = shallowRef(false)
  let storageWarned = false
  /** La dernière demande n'a pas atteint le serveur. */
  const offline = shallowRef(false)
  /** Une demande attend sa réponse : connexion, création de compte, choix de la race. */
  const busy = shallowRef(false)

  /** L'heure qui fait foi : celle du serveur en ligne, celle de l'appareil sinon. */
  const clock = () => (session ? serverNow() : Date.now())

  /** Montre la partie ; sans compte, elle est aussi gardée dans le navigateur. */
  function show(next: GameState | null) {
    state.value = next
    if (session || elsewhere.value || saveLocalGame(next) || storageWarned) return
    storageWarned = true
    notice.value = STORAGE_REFUSED
  }

  function tick() {
    now.value = clock()
    if (state.value && !elsewhere.value) show(advance(state.value, now.value))
    if (session && state.value) syncAfterWars(state.value)
    followLive()
  }

  // Une bataille entre joueurs se joue sur le serveur, à l'arrivée de l'armée : une seconde après, on lui demande
  // l'issue, pour la montrer aussitôt (une fois par attaque) : celle de ses armées, de sa cité, des postes de sa guilde
  // (où l'une de ses armées tient peut-être garnison). Un poste a pu tomber : on relit aussi la carte. De même, un
  // éclaireur arrivé là où il espionne : le serveur a écrit ce qu'il a vu.
  // (Une poursuite arrive à une heure qui change : on redemande à chaque arrivée.)
  const warsAsked = new Set<string>()
  const askedKey = (war: { id: number; arriveAt: number; prey?: unknown; army?: unknown }) =>
    war.prey || war.army !== undefined ? `${war.id}@${war.arriveAt}` : `${war.id}`
  const spiesAsked = new Set<number>()
  function syncAfterWars(game: GameState) {
    const due = [
      ...game.armies.flatMap((army) => (army.war && army.war.result === null ? [army.war] : [])),
      ...game.incoming.filter((attack) => attack.result === null),
      ...marches.value,
    ].filter((war) => now.value >= war.arriveAt + 1000 && !warsAsked.has(askedKey(war)))
    const spies = game.scouts.flatMap((scout) =>
      scout.spy !== null && scout.result === null && now.value >= scout.arriveAt + 1000 && !spiesAsked.has(scout.spy) ? [scout.spy] : [],
    )
    if (due.length === 0 && spies.length === 0) return
    for (const war of due) warsAsked.add(askedKey(war))
    for (const spy of spies) spiesAsked.add(spy)
    void sync().then(() => refreshWorld())
  }

  // Deux onglets qui joueraient la même partie sans compte l'écraseraient chacun leur tour, à chaque
  // seconde. L'onglet qui ouvre la partie prend donc la main : il prévient les autres, qui se mettent
  // en pause sans plus rien enregistrer, jusqu'à ce que le joueur la leur rende (« Jouer ici »).
  const tabs = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('royaume-partie-sans-compte')
  if (tabs) {
    tabs.onmessage = () => {
      if (!session && screen.value === 'game') elsewhere.value = true
    }
  }

  /** Montre la partie sans compte, telle qu'elle est gardée sur l'appareil, et la reprend aux autres onglets. */
  function showLocalGame() {
    const opened = openLocalGame(Date.now())
    now.value = Date.now()
    state.value = opened.state
    awayReport.value = opened.away
    notice.value = opened.damaged ? DAMAGED_SAVE : null
    elsewhere.value = false
    screen.value = 'game'
    tabs?.postMessage('à moi')
  }

  // --- Les demandes au serveur ---

  // Elles partent l'une après l'autre, dans l'ordre où le joueur les a faites : la réponse à la
  // dernière montre donc toujours la partie la plus à jour.
  let queue: Promise<void> = Promise.resolve()
  let waiting = 0
  let lastSync = 0

  function enqueue(request: () => Promise<void>): Promise<void> {
    waiting++
    queue = queue
      .then(request)
      .then(() => {
        offline.value = false
      }, handleError)
      .finally(() => {
        waiting--
      })
    return queue
  }

  /** Personne d'autre dans la file : la réponse reçue est la plus récente. */
  const lastInLine = () => waiting === 1

  function handleError(error: unknown) {
    if (!(error instanceof ServerError)) {
      notice.value = 'Quelque chose s’est mal passé. Réessaie.'
      console.error(error)
    } else if (error.status === 401 && session) {
      // La session a expiré, ou a été fermée sur un autre appareil.
      leave('Ta session a expiré : reconnecte-toi.')
    } else if (error.status === 0 || error.status >= 500) {
      offline.value = true
    } else {
      notice.value = error.message
    }
  }

  /** Le numéro de la partie montrée, et le dernier annoncé par la connexion en direct (voir LiveMessage). */
  let knownGame = 0
  let announcedGame = 0

  /** Reçoit la partie du serveur, et la fait avancer jusqu'à maintenant. */
  function receive({ game, revision = 0 }: { game: GameState | null; revision?: number }) {
    knownGame = revision
    now.value = serverNow()
    state.value = game && advance(game, now.value)
  }

  /**
   * Recharge la partie depuis le serveur. Au retour du joueur, résume ce qui s'est passé depuis sa dernière visite.
   * `needed` : est-ce toujours utile, quand son tour vient dans la file ?
   */
  function sync(welcome = false, needed = () => true) {
    return enqueue(async () => {
      if (!session || !needed()) return
      const response = await server.game(session.token)
      lastSync = Date.now()
      player.value = response.player.name
      if (lastInLine()) {
        receive(response)
        // La partie reçue est celle de la dernière visite : les monstres communs, eux, ont vécu depuis.
        if (monstersSeen && state.value) state.value = withCommonMonsters(state.value, monstersSeen)
        if (welcome && response.game && state.value) awayReport.value = makeAwayReport(response.game, state.value)
      }
      screen.value = 'game'
    })
  }

  // --- La guilde (en ligne) ---

  const guildPage = shallowRef<GuildPage | null>(null)
  let guildReadAt = 0

  /** Une lecture qui ne change pas la partie : hors de la file, pour ne pas retarder les ordres. */
  async function readServer<T>(request: (token: string) => Promise<T>): Promise<T | null> {
    if (!session) return null
    try {
      return await request(session.token)
    } catch (error) {
      // Une session expirée ramène à la connexion ; le reste attendra la prochaine lecture.
      if (error instanceof ServerError && error.status === 401) handleError(error)
      return null
    }
  }

  async function refreshGuild() {
    guildReadAt = Date.now()
    const page = await readServer((token) => guildServer.page(token))
    if (page && session) guildPage.value = page
  }

  /** Une demande qui change la guilde (ou la partie) : dans la file, comme un ordre. */
  async function sendGuild<T>(request: (token: string) => Promise<T>): Promise<T | null> {
    if (!session) return null
    if (offline.value) {
      notice.value = 'Le serveur ne répond pas : ta demande n’est pas partie. Réessaie quand la connexion sera revenue.'
      return null
    }
    const answer: { value: T | null } = { value: null }
    await enqueue(async () => {
      if (!session) return
      const response = await request(session.token)
      answer.value = response
      const { game, revision } = (response ?? {}) as Partial<GameReply>
      if (game && lastInLine()) receive({ game, revision })
    })
    await refreshGuild()
    // Un fort bâti ou démoli, une cité téléportée : la carte change aussi.
    void refreshWorld()
    return answer.value
  }

  const guild: GuildApi = { page: guildPage, refresh: refreshGuild, send: sendGuild, read: readServer }

  // --- Les cités voisines (en ligne) ---

  /** Les cités des autres joueurs autour de la sienne, sur la grande carte (aucune sans compte). */
  const neighbours = shallowRef<Neighbour[]>([])
  /** Les forts et les tours des guildes alentour, et la terre qu'ils tiennent. */
  const structures = shallowRef<MapStructure[]>([])
  /** Les lieux saints tenus par des guildes, ou que des guildes veulent prendre. */
  const holy = shallowRef<HolyView[]>([])
  /** Les armées d'autres joueurs en marche sur les postes de sa guilde. */
  const marches = shallowRef<PostMarch[]>([])
  /** Les armées des autres joueurs qu'on voit passer : relues bien plus souvent que le reste. */
  const foreignArmies = shallowRef<ForeignArmy[]>([])
  let worldReadAt = 0

  async function refreshArmies() {
    const answer = await readServer((token) => server.armies(token))
    if (answer && session) foreignArmies.value = answer.armies
  }

  async function refreshWorld() {
    worldReadAt = Date.now()
    if (!live.connected()) void refreshArmies()
    const answer = await readServer((token) => server.world(token))
    if (!answer || !session) return
    neighbours.value = answer.cities
    structures.value = answer.structures ?? []
    holy.value = answer.holy ?? []
    marches.value = answer.marches ?? []
    if (!live.connected() && answer.nodes) showNodes(answer.nodes)
    if (!live.connected() && answer.monsters) showMonsters({ ...answer.monsters, all: true })
  }

  /** Les gisements communs à tous les joueurs, tels que le serveur les voit : la partie en garde une copie. */
  function showNodes(nodes: ResourceNode[]) {
    if (state.value?.commonNodes) state.value = withCommonNodes(state.value, nodes)
  }

  /** Tous les monstres communs qu'on voit, d'après les derniers messages du serveur. */
  let monstersSeen: MonsterChanges | null = null

  function showMonsters({ all, ...changes }: NonNullable<LiveMessage['monsters']>) {
    const game = state.value
    if (!game) return
    if (all || !monstersSeen) {
      const { bands, camps, encampments, own } = changes
      monstersSeen = { bands, camps, gone: [], encampments, blows: [], own }
      state.value = withCommonMonsters(game, changes)
      return
    }
    const own = changes.own ?? monstersSeen.own ?? []
    const old = new Set([
      ...own,
      ...changes.gone,
      ...changes.bands.map((band) => band.id),
      ...changes.camps.map((camp) => campNumber(camp.id)),
    ])
    monstersSeen = {
      bands: [...monstersSeen.bands.filter((band) => !old.has(band.id)), ...changes.bands],
      camps: [...monstersSeen.camps.filter((camp) => !old.has(campNumber(camp.id))), ...changes.camps],
      gone: [],
      encampments: { ...monstersSeen.encampments, ...changes.encampments },
      blows: [],
      own,
    }
    state.value = withMonsterChanges(game, changes)
  }

  // --- En direct (en ligne) ---

  // Une connexion reste ouverte avec le serveur, qui annonce ce qui change dans la seconde : une attaque qui part vers la
  // cité, une aide de la guilde, un ordre donné sur un autre appareil ; et les armées des autres joueurs. Tant qu'elle
  // tient, ces armées ne sont plus redemandées. La partie, la guilde et la carte le sont toujours, chaque minute, par
  // sûreté : si la connexion tombe, le jeu continue comme avant, un peu moins vite.
  const live = createLive({
    open: (signal) => openLive(session!.token, signal),
    onMessage: onLive,
  })
  let knownGuild: string | null | undefined

  function onLive(message: LiveMessage) {
    if (!session) return
    if (message.armies) foreignArmies.value = message.armies
    if (message.nodes) showNodes(message.nodes)
    if (message.monsters) showMonsters(message.monsters)
    if (message.guild !== knownGuild) {
      knownGuild = message.guild
      void refreshGuild()
      void refreshWorld()
    }
    announcedGame = message.game
    // Ses propres ordres changent aussi la partie : à son tour dans la file, leur réponse a pu apporter ce numéro.
    const news = () => announcedGame > knownGame
    if (news() && state.value) void sync(false, news)
  }

  /** La connexion suit l'écran : ouverte quand le joueur regarde sa partie, fermée quand il part ou cache l'onglet. */
  function followLive() {
    if (session && screen.value === 'game' && document.visibilityState === 'visible') live.start()
    else live.stop()
  }

  /**
   * Une armée (ou un éclaireur) part vers un endroit que seul le serveur connaît (une autre cité, un poste) : la partie
   * change à sa réponse.
   */
  async function sendArmy(request: (token: string) => Promise<GameReply>) {
    if (!session || !state.value) return
    if (offline.value) {
      notice.value = 'Le serveur ne répond pas : rien n’est parti. Réessaie quand la connexion sera revenue.'
      return
    }
    await enqueue(async () => {
      if (!session) return
      const response = await request(session.token)
      if (lastInLine()) receive(response)
    })
    // Une garnison, une marche sur un poste : la carte le montre aussitôt.
    void refreshWorld()
  }

  /** Applique un ordre du joueur, s'il est possible à cet instant. */
  function perform(action: Action) {
    if (!state.value || elsewhere.value) return
    // Hors connexion, l'ordre ne pourrait pas partir : au retour du réseau, le serveur l'effacerait sans un mot.
    if (session && offline.value) {
      notice.value = 'Le serveur ne répond pas : ton ordre n’est pas parti. Réessaie quand la connexion sera revenue.'
      return
    }
    const result = performAction(state.value, action, clock())
    // Un ordre impossible ne part pas : l'écran montre déjà pourquoi.
    if (!result.ok) return
    // La partie change tout de suite à l'écran, sans attendre le serveur…
    show(result.state)
    if (!session) return
    // … puis le serveur applique l'ordre à son tour, et c'est sa réponse qui fait foi.
    void enqueue(async () => {
      if (!session) return
      const response = await server.act(session.token, action)
      if (!response.ok) notice.value = `Le serveur a refusé cet ordre : ${response.reason}.`
      if (lastInLine()) receive(response)
    })
  }

  // --- Le compte ---

  /** Connexion ou création de compte : le serveur ouvre une session, puis on charge la partie. */
  async function enter(open: () => Promise<Session>) {
    busy.value = true
    notice.value = null
    await enqueue(async () => {
      const opened = await open()
      session = opened
      saveSession(opened)
      player.value = opened.player.name
      state.value = null
      awayReport.value = null
      screen.value = 'connecting'
    })
    if (session) {
      // La place de la cité se décide en chargeant la partie : les voisines viennent après.
      await sync(true)
      void refreshGuild()
      void refreshWorld()
    }
    busy.value = false
  }

  /** Quitte le compte et revient à l'écran de connexion. La partie sans compte, elle, reste sur l'appareil. */
  function leave(message: string | null) {
    session = null
    saveSession(null)
    player.value = null
    state.value = null
    awayReport.value = null
    live.stop()
    knownGuild = undefined
    knownGame = 0
    monstersSeen = null
    guildPage.value = null
    neighbours.value = []
    structures.value = []
    holy.value = []
    marches.value = []
    foreignArmies.value = []
    notice.value = message
    offline.value = false
    screen.value = 'account'
  }

  async function logout() {
    await enqueue(async () => {
      // Même si le serveur ne répond pas, la session est oubliée sur cet appareil.
      if (session) await server.logout(session.token).catch(() => undefined)
    })
    leave(null)
  }

  // --- Le temps qui passe, et les retours sur le jeu ---

  function onVisibilityChange() {
    tick()
    if (document.visibilityState !== 'visible' || !session || screen.value !== 'game') return
    void sync()
    if (!live.connected()) void refreshArmies()
  }

  let timers: number[] = []
  onMounted(() => {
    timers = [
      window.setInterval(tick, 1000),
      window.setInterval(() => {
        if (!session || screen.value === 'account' || waiting > 0 || document.visibilityState !== 'visible') return
        if (offline.value || Date.now() - lastSync >= SYNC_INTERVAL_MS) void sync(screen.value === 'connecting')
      }, RETRY_INTERVAL_MS),
      window.setInterval(() => {
        if (!session || screen.value !== 'game' || offline.value || document.visibilityState !== 'visible') return
        if (Date.now() - guildReadAt >= (live.connected() ? WORLD_INTERVAL_MS : GUILD_INTERVAL_MS)) void refreshGuild()
        if (state.value && Date.now() - worldReadAt >= WORLD_INTERVAL_MS) void refreshWorld()
      }, RETRY_INTERVAL_MS),
      window.setInterval(() => {
        if (!session || screen.value !== 'game' || offline.value || document.visibilityState !== 'visible') return
        if (state.value && !live.connected()) void refreshArmies()
      }, SIGHT_REFRESH_SECONDS * 1000),
    ]
    document.addEventListener('visibilitychange', onVisibilityChange)
    if (session) {
      void sync(true).then(refreshWorld)
      void refreshGuild()
    } else if (screen.value === 'game') tabs?.postMessage('à moi')
  })
  onUnmounted(() => {
    timers.forEach((timer) => window.clearInterval(timer))
    live.stop()
    document.removeEventListener('visibilitychange', onVisibilityChange)
    tabs?.close()
  })

  return {
    screen,
    player,
    state,
    now,
    awayReport,
    notice,
    offline,
    elsewhere,
    busy,
    /** La guilde : seulement en ligne (sans compte, ses demandes ne font rien). */
    guild,
    neighbours,
    structures,
    holy,
    marches,
    foreignArmies,
    login: (name: string, password: string) => enter(() => server.login(name, password)),
    register: (name: string, password: string) => enter(() => server.register(name, password)),
    logout,
    retry: () => sync(true),
    /** Jouer sans compte : la partie est gardée sur cet appareil. */
    playLocally: showLocalGame,
    /** La partie sans compte jouait dans un autre onglet : la reprendre ici (l'autre se met en pause). */
    playHere: showLocalGame,
    /** Depuis une partie sans compte : aller se connecter. */
    showAccount() {
      state.value = null
      awayReport.value = null
      notice.value = null
      screen.value = 'account'
    },
    async chooseRace(race: RaceId) {
      if (!session) {
        show(newGame(race, Date.now()))
        return
      }
      busy.value = true
      await enqueue(async () => {
        if (!session) return
        receive(await server.start(session.token, race))
      })
      // Refusé (une partie existe déjà, peut-être commencée sur un autre appareil) : on la charge.
      if (!state.value && session) await sync()
      // La nouvelle cité a sa place : on regarde qui vit autour.
      void refreshWorld()
      busy.value = false
    },
    upgrade: (building: BuildingId) => perform({ type: 'upgrade', building }),
    arrange: (building: BuildingId, x: number, y: number) => perform({ type: 'arrange', building, x, y }),
    resetPlots: () => perform({ type: 'resetPlots' }),
    research: (tech: TechId) => perform({ type: 'research', tech }),
    train: (unit: UnitId, count: number) => perform({ type: 'train', unit, count }),
    recruit: (hero: HeroId) => perform({ type: 'recruit', hero }),
    learn: (hero: HeroId, talent: string) => perform({ type: 'talent', hero, talent }),
    raise: (hero: HeroId, attribute: AttributeId) => perform({ type: 'attribute', hero, attribute }),
    equip: (hero: HeroId, item: number) => perform({ type: 'equip', item, hero }),
    unequip: (hero: HeroId, slot: SlotId) => perform({ type: 'unequip', hero, slot }),
    salvage: (item: number) => perform({ type: 'salvage', item }),
    claim: (quest: string) => perform({ type: 'claim', quest }),
    cast: (spell: SpellId) => perform({ type: 'cast', spell }),
    craft: (family: Family, piece: GearPiece) => perform({ type: 'craft', family, piece }),
    hatch: () => perform({ type: 'hatch' }),
    /** Une armée sort de la cité ; sans héros ni dragon, l'ordre n'en parle pas. */
    march: (target: Target, troops: Army, hero: HeroId | null, dragon = false, supplies = NO_SUPPLIES) => {
      const packed = supplies.bandages > 0 || supplies.rations > 0 ? { supplies: { ...supplies } } : {}
      return perform({ type: 'march', target, troops, ...(hero ? { hero } : {}), ...(dragon ? { dragon: true } : {}), ...packed })
    },
    rest: (army: number) => perform({ type: 'rest', army }),
    order: (army: number, target: Target) => perform({ type: 'order', army, target }),
    plan: (army: number, steps: Target[]) => perform({ type: 'plan', army, steps }),
    /**
     * Attaquer la cité d'un autre joueur, ou le poste d'une autre guilde : seul le serveur connaît les autres cités et
     * les postes, la partie change à sa réponse.
     */
    attack: (request: WarRequest) => sendArmy((token) => server.war(token, request)),
    /** Tenir garnison à un poste de sa guilde : le serveur vérifie le poste, la partie change à sa réponse. */
    garrison: (request: GarrisonRequest) => sendArmy((token) => server.garrison(token, request)),
    /** Un éclaireur part explorer un endroit de la grande carte (les règles suffisent). */
    scout: (x: number, y: number) => perform({ type: 'scout', x, y }),
    /** Un éclaireur part espionner la cité d'un autre joueur, ou le poste d'une autre guilde : le serveur seul les connaît. */
    spy: (request: SpyRequest) => sendArmy((token) => server.spy(token, request)),
    dismiss: (troops: Army) => perform({ type: 'dismiss', troops }),
    repair: (target: ConditionId | 'all') => perform({ type: 'repair', target }),
    heal: (troops: Army) => perform({ type: 'heal', troops }),
    autoHeal: (on: boolean, reserve: number) => perform({ type: 'autoHeal', on, reserve }),
    /** Le mode d'essai, pour tester seul : seulement sans compte (le serveur refuse cet ordre). */
    setTrial: (on: boolean) => {
      if (!session) perform({ type: 'trial', on })
    },
    /** Le bouton « Terminer » du mode d'essai : seulement sans compte, lui aussi. */
    finishNow: () => {
      if (!session) perform({ type: 'finish' })
    },
    async restart() {
      awayReport.value = null
      if (!session) {
        show(null)
        return
      }
      await enqueue(async () => {
        if (!session) return
        await server.restart(session.token)
        state.value = null
      })
    },
    dismissAwayReport() {
      awayReport.value = null
    },
    dismissNotice() {
      notice.value = null
    },
  }
}
