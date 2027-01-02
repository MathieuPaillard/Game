// Les attaques entre joueurs et les garnisons : le départ, la bataille que joue le serveur, et son issue, que chaque
// partie applique à son heure.

import { counts, roundCap, strike, total, type StrikeResult } from './battle.ts'
import {
  SKILL_CAPS,
  DRAGON_BREATH_TARGETS,
  ENCIRCLED_ATTACK_MALUS,
  ENCIRCLED_SIDES,
  MAX_BATTLE_ROUNDS,
  MAX_REPORTS,
  MORALE_MAX,
  MORALE_SHAKEN,
  MORALE_SHAKEN_MALUS,
  RAGE_MAX,
  RESOURCE_IDS,
  UNIT_IDS,
  WAR_CASTLE_LEVEL,
  WAR_PLUNDER_SHARE,
  WAR_RESPITE_SECONDS,
  WAR_XP_DIVISOR,
  MAX_ATTACKERS,
  MELEE_ROUND_LOSS,
  type Army,
  type HeroId,
  type Point,
  type Resources,
  type UnitId,
} from './config.ts'
import type {
  AllyFighter,
  ArmyResult,
  BattleReport,
  BattleRound,
  Check,
  DefenseResult,
  DragonGain,
  FieldArmy,
  Foe,
  GameState,
  GarrisonArmy,
  GarrisonResult,
  GuildPost,
  HeroGain,
  IncomingAttack,
  Journey,
  Outcome,
  Post,
  PostDefense,
  Posting,
  SiegeReport,
  WarMarch,
  WarPlayer,
  WarReport,
  WarResult,
  Supplies,
} from './state.ts'
import { routeLength, walk } from './terrain.ts'
import {
  addArmies,
  apportion,
  armySize,
  distance,
  emptyArmy,
  getArmy,
  getUnit,
  removeArmy,
  SECOND,
  soloDragon,
  TICK,
  updateArmy,
} from './basics.ts'
import { castersIn, keepMana, manaNow } from './mana.ts'
import { NO_SUPPLIES, suppliesCost } from './camping.ts'
import { addResources, admitWounded, castleAt, drumVictory, moraleFloor, protectedAmount } from './city.ts'
import { damageCity } from './damage.ts'
import { cityBandGrowth } from './monsters.ts'
import {
  checkCommand,
  checkDragon,
  checkSoloDragon,
  dragonGains,
  dragonNature,
  getHero,
  getHeroDef,
  heroGains,
  keepFormation,
  skillPower,
} from './heroes.ts'
import {
  armyCapacity,
  carryHome,
  fitLoad,
  loadSize,
  marchSpeed,
  SKY_CLOSED,
  maxArmies,
  soloArmies,
  mergeLoot,
  routeBetween,
  warGoalText,
} from './armies.ts'
import { returnKeys } from './spawns.ts'
import {
  boostOf,
  braced,
  giftOf,
  golemFate,
  markOf,
  payInBlood,
  type SkillGift,
  afterBlows,
  allyFallen,
  allyStacks,
  allySurvivors,
  armyBattle,
  armyFighter,
  armyMorale,
  armyRef,
  BESIEGED,
  breathes,
  CITY_REF,
  cityFighter,
  hurtShare,
  companionsAfter,
  countVictory,
  flamesOf,
  flankBonus,
  flankOf,
  frontNote,
  frontRank,
  noteDeeds,
  presence,
  replaceFighter,
  roundsXp,
  sharesOf,
  sideOf,
  siegeOf,
  skillBlow,
  steadfast,
  strikingAt,
  updateBattle,
} from './melee.ts'
import { checkHero, checkSelection, wakeSpawns } from './world.ts'

// --- Les attaques entre joueurs, et les garnisons ---
//
// En ligne, une armée peut marcher sur la cité d'un autre joueur, ou sur le poste d'une autre guilde : une de ses tours,
// son fort, ou un lieu saint qu'elle tient. Chaque partie avance seule : le serveur note l'attaque, et inscrit dans la
// partie de la cité visée l'armée qui vient (`incoming`). Les bandes laissent passer une armée en marche de guerre : son
// heure d'arrivée est connue dès son départ. À cette heure, le serveur fait avancer jusque-là les parties de tous ceux
// qui se battent, joue la bataille d'un coup (assault, assaultPost), et en écrit l'issue dans chacune, telle qu'elle
// était enregistrée : chaque partie l'applique ensuite à l'heure exacte (endWar, defendWar, defendPost), après tout ce
// qui arrive au même instant, comme si elle avait joué la bataille elle-même. Le résumé « Bon retour » la raconte donc
// aussi.
//
// Les membres d'une guilde postent des armées à ses postes : ce sont ses garnisons. Une armée en garnison (ou qui s'y
// rend) sort du monde, comme une armée en marche de guerre : les bandes la laissent passer, et sa place se lit à
// l'heure (armyPosition). Quand un autre joueur attaque le poste, les armées arrivées s'y battent toutes ensemble
// contre la sienne, chacune avec les bonus de sa cité.

/** Une attaque que le serveur vient de noter : son numéro, le joueur ou le poste visé, et sa place. */
export interface WarOrder {
  id: number
  target: WarPlayer | null
  post: GuildPost | null
  place: Point
  /** Une armée à poursuivre (`place` est alors l'endroit où la rattraper) : son numéro, et la marche jusque-là (huntJourney). */
  prey?: { army: number; journey: Journey }
}

/** Une garnison qu'un membre va tenir : le poste de sa guilde, et sa place. */
export interface PostOrder extends GuildPost {
  place: Point
}

/**
 * L'heure d'arrivée d'une marche partie à `departAt`, longue de `length`, à la vitesse `speed` : le milieu de la
 * seconde du monde où elle s'achève. Aucun pas du monde ne tombe au milieu d'une seconde : la bataille se joue entre
 * deux, sur une partie que rien d'autre ne change à cet instant.
 */
export function warArrival(departAt: number, length: number, speed: number): number {
  const end = departAt + (length / speed) * SECOND
  return Math.ceil((end - TICK / 2) / TICK) * TICK + TICK / 2
}

/**
 * Où se trouve une armée que les bandes laissent passer à l'instant `at` (la tienne, ou celle d'un autre joueur qui
 * vient vers ta cité) : sur son chemin, selon le temps écoulé ; au bout, une fois arrivée.
 */
export function warPosition(journey: Journey, at: number): Point {
  return walk(journey.route, warWalked(journey, at))
}

/** Le chemin qu'une armée en marche de guerre (ou vers sa garnison) a déjà parcouru à l'instant `at`. */
export function warWalked(journey: Journey, at: number): number {
  const span = journey.arriveAt - journey.departAt
  const share = span > 0 ? Math.min(1, Math.max(0, (at - journey.departAt) / span)) : 1
  return routeLength(journey.route) * share
}

/** Où se trouve une armée à l'instant `at` : sur son chemin si elle marche sur une autre cité ou vers sa garnison, sinon là où elle est. */
export function armyPosition(army: FieldArmy, at: number): Point {
  const journey = army.war ?? army.post ?? army.rally
  return journey ? warPosition(journey, at) : army.position
}

/** L'armée tient-elle garnison à son poste à cet instant (arrivée, et pas encore rappelée par la chute du poste) ? */
export function inGarrison(army: FieldArmy, at: number): boolean {
  const post = army.post
  return post !== null && post.arriveAt <= at && (post.leaveAt === null || post.leaveAt > at)
}

/** Le nom d'un poste, pour le serveur et la carte : `structure:12`, `place:altar`. */
export function postKey(post: Post): string {
  return post.type === 'structure' ? `structure:${post.id}` : `place:${post.place}`
}

/** Deux postes sont-ils le même ? */
export function samePost(a: Post, b: Post): boolean {
  if (a.type === 'structure') return b.type === 'structure' && a.id === b.id
  return b.type === 'place' && a.place === b.place
}

/** Peut-on attaquer d'autres joueurs ? Il faut le Château du premier palier : avant, on n'attaque pas, et on n'est pas attaqué. */
export function checkWarReady(state: GameState): Check {
  if (state.levels.castle < WAR_CASTLE_LEVEL) {
    return { ok: false, reason: `Il faut le Château niveau ${WAR_CASTLE_LEVEL} pour attaquer un autre joueur` }
  }
  return { ok: true }
}

/** Jusqu'à quand une cité pillée à cet instant est à l'abri. */
const respiteAfter = (at: number) => at + WAR_RESPITE_SECONDS * SECOND

/** Jusqu'à quand la cité est à l'abri, vue à l'instant `at` : un pillage déjà arrivé, que sa partie n'a pas encore appliqué, compte. */
function shieldAt(state: GameState, at: number): number {
  const plunders = state.incoming.filter((attack) => attack.result?.outcome === 'defeat' && attack.arriveAt <= at)
  return Math.max(state.shieldUntil, ...plunders.map((attack) => respiteAfter(attack.arriveAt)))
}

/**
 * Cette cité peut-elle être attaquée à l'instant `at` ? Sa partie peut être restée à une heure plus ancienne : la faire
 * avancer coûte cher quand son joueur est absent depuis longtemps, et ce qui compte ici se lit sans cela.
 */
export function checkWarTarget(state: GameState, at: number): Check {
  if (castleAt(state, at) < WAR_CASTLE_LEVEL) {
    return { ok: false, reason: `Cette cité est encore à l’abri : son Château n’a pas atteint le niveau ${WAR_CASTLE_LEVEL}` }
  }
  const shieldUntil = shieldAt(state, at)
  if (shieldUntil > at) {
    const minutes = Math.ceil((shieldUntil - at) / (60 * SECOND))
    return { ok: false, reason: `Cette cité vient d’être pillée : elle est à l’abri des attaques encore ${minutes} min` }
  }
  return { ok: true }
}

const RALLIED = 'Elle participe à un ralliement : rappelle-la d’abord'

/** Le chemin d'une marche de guerre (ou vers une garnison) jusqu'à cette place, ou la raison qui l'empêche (`flying` : le dragon, seul). */
function warRoute(state: GameState, from: Point, place: Point, flying: boolean): Point[] | string {
  if (distance(place, state.city) < 1) return 'C’est ta propre cité'
  return routeBetween(state, from, place, flying) ?? (flying ? SKY_CLOSED : 'Aucun chemin n’y mène')
}

/** Un chemin de marche de guerre (warRoute) mène-t-il de `from` à cette place ? */
export function checkWarRoute(state: GameState, from: Point, place: Point, flying = false): Check {
  const route = warRoute(state, from, place, flying)
  return typeof route === 'string' ? { ok: false, reason: route } : { ok: true }
}

/** Une nouvelle armée peut-elle sortir de la cité pour marcher sur cette place (une cité, un poste) ? */
export function checkWarMarch(state: GameState, place: Point, troops: Army, hero: HeroId | null = null, dragon = false): Check {
  const ready = checkWarReady(state)
  if (!ready.ok) return ready
  return checkLeaving(state, place, troops, hero, dragon)
}

/**
 * Une nouvelle armée peut-elle sortir de la cité avec ces troupes, et marcher jusqu'à cette place sans détour par les
 * bandes ? `rallied` : elle rejoint un ralliement, et ne compte pas parmi les armées dehors ; sa place peut être sa propre
 * cité, quand son joueur est le meneur.
 */
export function checkLeaving(state: GameState, place: Point, troops: Army, hero: HeroId | null, dragon: boolean, rallied = false): Check {
  if (siegeOf(state)) return { ok: false, reason: BESIEGED }
  const max = maxArmies(state)
  if (!rallied && soloArmies(state).length >= max) {
    return { ok: false, reason: max === 1 ? 'Ton armée est déjà dehors' : `Tes ${max} armées sont déjà dehors` }
  }
  if (hero === null && soloDragon({ troops, dragon })) {
    const fit = checkSoloDragon(state)
    return fit.ok ? checkWarRoute(state, state.city, place, true) : fit
  }
  const selection = checkSelection(state, troops)
  if (!selection.ok) return selection
  const leader = checkHero(state, hero)
  if (!leader.ok) return leader
  const command = checkCommand(state, hero, troops)
  if (!command.ok) return command
  if (dragon) {
    const fit = checkDragon(state)
    if (!fit.ok) return fit
  }
  if (rallied && distance(place, state.city) < 1) return { ok: true }
  return checkWarRoute(state, state.city, place)
}

/** Une armée déjà dehors peut-elle marcher sur cette place ? Pas pendant une bataille, ni quand elle marche déjà sur une cité. */
export function checkWarOrder(state: GameState, armyId: number, place: Point): Check {
  const ready = checkWarReady(state)
  if (!ready.ok) return ready
  const army = getArmy(state, armyId)
  if (!army) return { ok: false, reason: 'Cette armée n’est plus dehors' }
  if (army.war) return { ok: false, reason: `Elle marche déjà sur ${warGoalText(army.war)}` }
  if (army.rally) return { ok: false, reason: RALLIED }
  if (army.duel || armyBattle(state, armyId)) return { ok: false, reason: 'Elle se bat : fais-la d’abord battre en retraite' }
  return checkWarRoute(state, armyPosition(army, state.updatedAt), place, soloDragon(army))
}

/** Le trajet de qui part de `from` à l'instant `now` vers cette place, à cette vitesse : une armée (que son héros peut presser), un éclaireur, ou le dragon seul (`flying`). */
export function journeyTo(state: GameState, from: Point, place: Point, speed: number, now: number, flying = false): Journey {
  const route = warRoute(state, from, place, flying)
  if (typeof route === 'string') throw new Error(route)
  return { route, departAt: now, arriveAt: warArrival(now, routeLength(route), speed) }
}

/**
 * Le chemin le plus court pour rattraper une armée dont on connaît la marche (`prey`), d'ici et à cette vitesse : on
 * l'attend là où elle sera quand on y arrivera. Si elle s'arrête avant, on va jusqu'à elle. null : elle aura disparu
 * avant (rentrée à sa cité), ou aucun chemin n'y mène. `flying` : c'est le dragon, seul, qui la poursuit.
 */
export function huntJourney(
  state: GameState,
  from: Point,
  prey: Journey & { halt: 'idle' | 'fighting' | 'gathering' | 'resting' | 'gone' },
  speed: number,
  now: number,
  flying = false,
): Journey | null {
  const reach = (at: number): Journey | null => {
    const route = routeBetween(state, from, warPosition(prey, at), flying)
    return route && { route, departAt: now, arriveAt: warArrival(now, routeLength(route), speed) }
  }
  const inTime = (at: number) => {
    const journey = reach(at)
    return journey !== null && journey.arriveAt <= at
  }
  // (Jusqu'où il faut chercher : la fin de sa marche. On avance à grands pas, puis on resserre.)
  const end = prey.arriveAt
  if (end > now && inTime(end)) {
    const STEPS = 12
    let late = now
    let early = end
    for (let i = 1; i <= STEPS; i++) {
      const at = now + ((end - now) * i) / STEPS
      if (inTime(at)) {
        early = at
        break
      }
      late = at
    }
    while (early - late > SECOND) {
      const middle = (early + late) / 2
      if (inTime(middle)) early = middle
      else late = middle
    }
    return reach(early)
  }
  return prey.halt === 'gone' ? null : reach(Math.max(now, end))
}

/** Le serveur change le chemin d'une poursuite, dans la partie enregistrée de l'armée qui la mène. */
export function withHuntRoute(state: GameState, warId: number, journey: Journey): GameState {
  const place = { ...journey.route.at(-1)! }
  return {
    ...state,
    armies: state.armies.map((army) => (army.war?.id === warId ? { ...army, war: { ...army.war, ...journey, place } } : army)),
  }
}

/** La marche d'une armée qui part de `from` à l'instant `now` sur la cité ou le poste de `order` (`flying` : le dragon, seul). */
export function newWar(state: GameState, order: WarOrder, from: Point, hero: HeroId | null, now: number, flying = false): WarMarch {
  const speed = marchSpeed(state, hero, flying)
  return {
    id: order.id,
    target: order.target && { ...order.target },
    post: order.post && copyPost(order.post),
    place: { ...order.place },
    ...(order.prey
      ? { ...order.prey.journey, prey: { army: order.prey.army, speed } }
      : journeyTo(state, from, order.place, speed, now, flying)),
    result: null,
  }
}

/** La marche de guerre d'une armée ; celle aussi d'une armée dont le ralliement est parti contre une cité, que sa partie n'a pas encore appliqué. */
export function warOf(army: FieldArmy): WarMarch | null {
  const { war, rally } = army
  if (war || !rally?.next?.war || rally.target.type !== 'player') return war
  const { war: attack, ...journey } = rally.next
  const { account, name, tag } = rally.target
  return {
    id: attack.id,
    target: { account, name, tag },
    post: null,
    place: { ...rally.place },
    ...journey,
    rally: { ...rally.leader },
    rallyId: rally.id,
    result: attack.result,
  }
}

export function copyPost(target: GuildPost): GuildPost {
  return { post: { ...target.post }, guild: { ...target.guild } }
}

/** Une armée sort de la cité avec ces troupes (ses lanceurs de sorts emportent le mana qu'ils avaient dans la cité) ; son héros retient sa composition. */
export function leaving(
  state: GameState,
  troops: Army,
  hero: HeroId | null,
  dragon: boolean,
  now: number,
  march: Partial<FieldArmy>,
  supplies: Supplies = NO_SUPPLIES,
): GameState {
  const home = { ...state.troops }
  for (const id of UNIT_IDS) home[id] -= troops[id]
  const army: FieldArmy = {
    id: state.nextId,
    troops: { ...troops },
    wounded: emptyArmy(),
    supplies: { ...supplies },
    rest: null,
    position: { ...state.city },
    order: null,
    plan: [],
    status: 'marching',
    load: {},
    fought: [],
    escaped: [],
    hero,
    dragon,
    keys: [],
    mana: { points: manaNow(state.garrisonMana, castersIn(troops), now), at: now },
    war: null,
    post: null,
    rally: null,
    duel: null,
    outrun: null,
    ...march,
  }
  const resources = addResources(state.resources, suppliesCost(supplies), -1)
  return { ...keepFormation(state, hero, troops), resources, troops: home, armies: [...state.armies, army], nextId: state.nextId + 1 }
}

/** Une nouvelle armée peut-elle sortir de la cité pour tenir garnison à cette place ? (Le Château des attaques, comme pour attaquer.) */
export function checkPostMarch(state: GameState, place: Point, troops: Army, hero: HeroId | null = null, dragon = false): Check {
  const ready = checkGarrisonReady(state)
  if (!ready.ok) return ready
  if (soloDragon({ troops, dragon })) return NO_LONE_GARRISON
  return checkLeaving(state, place, troops, hero, dragon)
}

const NO_LONE_GARRISON: Check = { ok: false, reason: 'Seul, le dragon ne tient pas garnison' }

/** Peut-on tenir garnison ? Une armée en garnison peut être attaquée : il faut donc le Château des attaques. */
function checkGarrisonReady(state: GameState): Check {
  if (state.levels.castle < WAR_CASTLE_LEVEL) {
    return { ok: false, reason: `Il faut le Château niveau ${WAR_CASTLE_LEVEL} pour tenir garnison` }
  }
  return { ok: true }
}

/** Une armée déjà dehors peut-elle aller tenir garnison à ce poste ? Pas pendant une bataille, ni en marche de guerre. */
export function checkPostOrder(state: GameState, armyId: number, target: PostOrder): Check {
  const ready = checkGarrisonReady(state)
  if (!ready.ok) return ready
  const army = getArmy(state, armyId)
  if (!army) return { ok: false, reason: 'Cette armée n’est plus dehors' }
  if (soloDragon(army)) return NO_LONE_GARRISON
  if (army.war) return { ok: false, reason: `Elle marche sur ${warGoalText(army.war)}` }
  if (army.rally) return { ok: false, reason: RALLIED }
  if (army.post && samePost(army.post.post, target.post)) return { ok: false, reason: 'Elle tient déjà garnison ici' }
  if (army.duel || armyBattle(state, armyId)) return { ok: false, reason: 'Elle se bat : fais-la d’abord battre en retraite' }
  return checkWarRoute(state, armyPosition(army, state.updatedAt), target.place)
}

/** La garnison d'une armée qui part de `from` à l'instant `now` vers le poste de `order`. */
export function newPosting(state: GameState, order: PostOrder, from: Point, hero: HeroId | null, now: number): Posting {
  return {
    ...copyPost(order),
    place: { ...order.place },
    ...journeyTo(state, from, order.place, marchSpeed(state, hero), now),
    defenses: [],
    leaveAt: null,
  }
}

/**
 * Ce que vaut en expérience une troupe abattue : autant qu'un monstre de même force (WAR_XP_DIVISOR), et comme pour les
 * monstres, d'autant moins que les bandes à la mesure de la cité de celui qui l'abat sont grandes (cityBandGrowth).
 */
function troopXp(state: GameState, id: UnitId): number {
  const unit = getUnit(id)
  return Math.sqrt(unit.attack * unit.health) / WAR_XP_DIVISOR / cityBandGrowth(state.levels.castle)
}

/**
 * Ce qu'emporte une armée victorieuse : WAR_PLUNDER_SHARE de chaque ressource que l'Entrepôt ne met pas à l'abri,
 * dans la limite de ce qu'elle peut encore porter (`room`), un peu de chaque.
 */
export function warPlunder(state: GameState, room: number): Partial<Resources> {
  const safe = protectedAmount(state)
  const wanted: Partial<Resources> = {}
  for (const id of RESOURCE_IDS) {
    // Le petit ajout évite qu'un calcul qui tombe juste ne soit arrondi en dessous.
    const amount = Math.floor(Math.max(0, state.resources[id] - safe) * WAR_PLUNDER_SHARE + 1e-9)
    if (amount > 0) wanted[id] = amount
  }
  return fitLoad(wanted, room)
}

/**
 * Un camp de la bataille entre joueurs : sa partie (ses bonus), son combattant, sa place autour de l'assaillant (un
 * défenseur : la direction où il se tient, vu de l'assaillant), et son issue, une fois sorti de la bataille.
 */
interface WarSide {
  state: GameState
  fighter: AllyFighter
  slot: number
  left: Outcome | null
  /** Ce qu'il a pris au camp du milieu (`sides[0]`), en points de vie. */
  hurt?: number
}

/** Les places des défenseurs autour de l'assaillant : le premier face à lui, puis de part et d'autre, jusque dans son dos. */
const DEFENDER_SLOTS = [0, 1, 7, 2, 6, 3, 5, 4]

/** Les troupes tombées d'un combattant : celles du début, moins celles encore debout. */
function fallenOf(fighter: AllyFighter, standing: Army): Army {
  const lost = emptyArmy()
  for (const id of UNIT_IDS) lost[id] = fighter.sent[id] - standing[id]
  return lost
}

/**
 * Au milieu, il peut aussi y avoir une cité que plusieurs armées assiègent ensemble (un ralliement) : elle n'a ni flanc ni dos,
 * n'est pas encerclée, et tombe même si ses derniers assaillants tombent dans la même manche. Au plus MAX_ATTACKERS armées
 * l'entourent ; les suivantes prennent la place de celles qui tombent ou qui fuient.
 *
 * La bataille entre l'armée d'un joueur (`sides[0]`) et ceux qui l'attendent (`sides[1…]` : la cité attaquée, ou les
 * armées de la garnison d'un poste), jouée d'un coup, manche après manche, comme une mêlée : les défenseurs entourent
 * l'assaillant (le premier face à lui, les autres sur ses côtés et dans son dos, d'où ils frappent plus fort, et
 * l'encerclent) ; il frappe l'un d'eux, et riposte contre les autres. Chaque défenseur qui tombe ou fuit quitte la
 * bataille, avec son issue (`left`) ; l'assaillant frappe alors le suivant. Renvoie l'issue pour l'assaillant ; ceux
 * qui restent à la fin ont l'issue contraire (ou sans vainqueur, après MAX_BATTLE_ROUNDS manches).
 */
function warBattle(sides: WarSide[], width: number, warId: number): Outcome {
  // La manche où chaque camp frappe moins fort, touché par le cône d'un dragon de Givre à la manche d'avant, et de combien.
  const chilled = sides.map(() => ({ round: 0, chill: 0 }))
  for (const side of sides.slice(1)) if (allyFallen(side.fighter)) side.left = 'defeat'
  const besieged = sides[0].fighter.army === null
  const standing = () => sides.flatMap((side, i) => (i > 0 && side.left === null ? [i] : []))
  /** La cité du milieu est tombée : ceux qui l'assiègent l'emportent. */
  const taken = (winners: number[]): Outcome => {
    for (const i of winners) sides[i].left = 'victory'
    return 'defeat'
  }
  if (besieged && allyFallen(sides[0].fighter)) return taken(standing())
  let target = 1
  for (let round = 1; ; round++) {
    const active = standing().slice(0, MAX_ATTACKERS)
    if (active.length === 0) return 'victory'
    if (!active.includes(target)) target = active[0]
    playWarRound(sides, active, target, chilled, width, warId, round)
    if (besieged && allyFallen(sides[0].fighter)) return taken([...new Set([...active, ...standing()])])
    for (const i of active) {
      const fighter = sides[i].fighter
      if (allyFallen(fighter)) sides[i].left = 'defeat'
      else if (fighter.routed) sides[i].left = 'retreat'
    }
    const remaining = standing()
    // Tous les défenseurs sont tombés ou ont fui : l'assaillant l'emporte, même s'il tombe dans la même manche.
    if (remaining.length === 0) return 'victory'
    const attacker = sides[0].fighter
    const outcome: Outcome | null = allyFallen(attacker)
      ? 'defeat'
      : attacker.routed
        ? 'retreat'
        : round >= MAX_BATTLE_ROUNDS
          ? 'draw'
          : null
    if (outcome === null) continue
    for (const i of remaining) sides[i].left = outcome === 'draw' ? 'draw' : 'victory'
    return outcome
  }
}

/**
 * Une manche de la bataille entre joueurs (warBattle), comme une manche de mêlée (playRound) : les compétences des
 * héros, puis les trois temps de la manche, où chacun frappe ses adversaires avec son premier rang et tous ceux qui
 * tirent (l'assaillant frappe `target` et riposte contre les autres défenseurs ; chaque défenseur frappe l'assaillant,
 * de sa place), et où les dragons crachent leur cône toutes les DRAGON_BREATH_EVERY manches ; puis les soigneurs, le
 * mana, le moral et la rage des héros. Change `sides` (et `chilled`) sur place.
 */
function playWarRound(
  sides: WarSide[],
  active: number[],
  target: number,
  chilled: { round: number; chill: number }[],
  width: number,
  warId: number,
  round: number,
): void {
  const fighting = [0, ...active]
  const groups = sides.map((side, s) => (fighting.includes(s) ? allyStacks(side.state, side.fighter) : { stacks: [], health: [] }))
  const current = groups.map((group) => [...group.health])
  // Ceux que frappe chacun : l'assaillant, sa cible puis les autres défenseurs (qui le frappent tous) ; un défenseur, l'assaillant.
  const opponentsOf = (s: number) => (s === 0 ? [target, ...active.filter((i) => i !== target)] : [0])
  // La place d'un défenseur par rapport à l'assaillant, qui fait face à sa cible : 0 de face, 2 ou 6 de côté, 4 de dos.
  // (Une cité n'a ni côté ni dos.)
  const besieged = sides[0].fighter.army === null
  const relative = (i: number) => (besieged ? 0 : (((sides[i].slot - sides[target].slot) % 8) + 8) % 8)
  // Ce qu'un camp peut perdre dans la manche sous les coups d'un adversaire ; ceux qui assiègent une cité se partagent
  // MELEE_ROUND_LOSS, comme dans une mêlée.
  const capOn = (k: number) => {
    const { start } = sides[k].fighter
    return besieged && k === 0 ? Math.min(roundCap(start), (start * MELEE_ROUND_LOSS) / active.length) : roundCap(start)
  }
  const surrounded = new Set(active.map((i) => sideOf(relative(i)))).size >= ENCIRCLED_SIDES

  // Ce que chacun a infligé à chacun pendant la manche : ses coups ordinaires (que limite roundCap), et tous ses coups.
  const dealt = sides.map(() => sides.map(() => 0))
  const damage = sides.map(() => sides.map(() => 0))
  const taken = sides.map(() => 0)
  const crits = sides.map(() => 0)
  const evaded = sides.map(() => 0)
  type Blow = { from: number; to: number; result: StrikeResult; extra: boolean }
  const land = (blows: Blow[]) => {
    for (const { from, to, result, extra } of blows) {
      result.damage.forEach((hurt, i) => (current[to][i] = Math.max(0, current[to][i] - hurt)))
      const sum = total(result.damage)
      if (!extra) dealt[from][to] += sum
      damage[from][to] += sum
      taken[to] += sum
      crits[from] += result.crits
      evaded[to] += result.dodged
    }
  }

  // Les compétences actives des héros, au début de la manche : elles changent le moral (la cité ne connaît pas la peur),
  // étourdissent (`stunned`), inspirent (`inspired`).
  const morale = sides.map((side) => side.fighter.morale)
  const inspired = sides.map((side) => side.fighter.inspired)
  const marked = sides.map((side) => side.fighter.marked)
  const gifts = new Map<number, SkillGift>()
  // Ceux que la compétence de leur propre héros a coûtés à chaque camp (`cost`), groupe par groupe.
  const bled = sides.map(() => [] as number[])
  for (const s of fighting) groups[s].stacks = braced(groups[s].stacks, inspired[s], round)
  const stunned = new Set<number>()
  const skills = new Map<number, { foes: number; damage: number }>()
  for (const s of fighting) {
    const hero = sides[s].fighter.hero
    const leader = hero ? getHero(sides[s].state, hero.id) : undefined
    if (!hero || !leader || hero.health <= 1e-9 || hero.rage < RAGE_MAX) continue
    const skill = getHeroDef(hero.id).active
    const power = skillPower(leader)
    // Le coup touche la cible de son camp, puis les adversaires les plus proches (tous sont autour de l'assaillant).
    const touched = opponentsOf(s).slice(0, 1 + (skill.strike?.extra ?? 0))
    let hit = 0
    if (skill.strike) {
      const index = UNIT_IDS.length
      const blow = skillBlow(groups[s].stacks[index], skill.strike, power, 1 - hero.health / hero.start)
      const blows = touched.map((k) => {
        const luck = [warId, round, s, 'compétence', k]
        const result = strike([blow], [current[s][index]], groups[k].stacks, current[k], capOn(k), luck)
        return { from: s, to: k, result, extra: true }
      })
      land(blows)
      hit = blows.reduce((sum, blow) => sum + total(blow.result.damage), 0)
    }
    for (const k of touched) {
      if (skill.stun) stunned.add(k)
      if (skill.fear && !steadfast(sides[k].fighter)) morale[k] = Math.max(moraleFloor(sides[k].state), morale[k] - skill.fear * power)
    }
    if (skill.rally) morale[s] = Math.min(MORALE_MAX, morale[s] + skill.rally * power)
    if (skill.mark)
      marked[touched[0]] = { share: Math.min(SKILL_CAPS.mark, skill.mark.share * power), until: round + skill.mark.rounds - 1 }
    const boost = boostOf(skill, power, round)
    if (boost) {
      inspired[s] = boost
      groups[s].stacks = braced(groups[s].stacks, boost, round)
    }
    const unhurt = counts(groups[s].stacks, current[s])
    payInBlood(skill, current[s])
    const spared = counts(groups[s].stacks, current[s])
    bled[s] = unhurt.map((count, i) => count - spared[i])
    gifts.set(s, giftOf(skill, power))
    skills.set(s, { foes: touched.length, damage: hit })
  }

  // Le facteur des coups d'un camp : sa place sur sa cible (un défenseur de côté ou de dos), l'encerclement (l'assaillant),
  // le moral ébranlé, l'élan du héros, le gel d'un cône de Givre.
  const factorOf = (s: number, flank: number) => {
    let factor = 1 + flank
    if (s === 0 && surrounded) factor *= 1 - ENCIRCLED_ATTACK_MALUS
    if (morale[s] < MORALE_SHAKEN) factor *= 1 - MORALE_SHAKEN_MALUS
    const boost = inspired[s]
    if (boost && boost.until >= round) factor *= 1 + boost.attack
    if (chilled[s].round === round) factor *= 1 - chilled[s].chill
    return factor
  }
  // Combien un camp a encore de monde debout (un héros attire les coups comme plusieurs) : quand l'assaillant frappe
  // plusieurs défenseurs, ses coups se partagent d'après ce nombre.
  const presenceOf = (k: number) => presence(groups[k].stacks, current[k])

  // Les dragons qui crachent leur cône à cette manche : ils ne mordent pas.
  const breathing = sides.map((side, s) => fighting.includes(s) && breathes(side.fighter))
  const breaths = new Map<number, { foes: number; damage: number }>()
  for (const speed of [3, 2, 1]) {
    const blows: Blow[] = []
    for (const s of fighting) {
      // Étourdi par la compétence d'un héros, un camp ne frappe pas de la manche.
      if (stunned.has(s)) continue
      const opponents = opponentsOf(s)
      const weights = opponents.map(presenceOf)
      if (total(weights) <= 0) continue
      const from = groups[s]
      const shareOf = sharesOf(from.stacks, current[s], weights, width)
      const last = from.stacks.length - 1
      const bite = breathing[s] ? last : -1
      opponents.forEach((k, j) => {
        if (weights[j] <= 0) return
        // Sa cible : un défenseur la frappe de sa place ; une riposte frappe de face.
        const aimed = j === 0
        const factor = factorOf(s, aimed && s !== 0 ? flankBonus(relative(s)) : 0)
        const striking = strikingAt(from.stacks, speed, factor * markOf(marked[k], round), bite)
        if (striking.every((stack) => stack.attack <= 0)) return
        const cap = Math.max(0, capOn(k) - dealt[s][k])
        const luck = aimed ? [warId, round, s, speed] : [warId, round, s, speed, 'riposte', k]
        const result = strike(striking, current[s], groups[k].stacks, current[k], cap, luck, shareOf(j))
        blows.push({ from: s, to: k, result, extra: false })
      })
      // Le cône de flammes, au temps du dragon : il touche la cible de son camp, puis les adversaires les plus proches,
      // chacun comme sous les coups d'un assaillant de plus.
      if (breathing[s] && (from.stacks[last].stats?.speed ?? 2) === speed) {
        const nature = dragonNature(sides[s].state)
        const flames = flamesOf(from.stacks[last], nature)
        const burned = opponents.slice(0, 1 + DRAGON_BREATH_TARGETS + (nature?.extraTargets ?? 0))
        let flamed = 0
        for (const k of burned) {
          const luck = [warId, round, s, 'souffle', k]
          const result = strike([flames], [current[s][last]], groups[k].stacks, current[k], capOn(k), luck)
          blows.push({ from: s, to: k, result, extra: true })
          flamed += total(result.damage)
          const chill = nature?.chill ?? 0
          if (chill > 0)
            chilled[k] = { round: round + 1, chill: chilled[k].round === round + 1 ? Math.max(chill, chilled[k].chill) : chill }
        }
        breaths.set(s, { foes: burned.length, damage: flamed })
      }
    }
    // Les coups de ce temps portent tous ensemble.
    land(blows)
  }

  // Ce que chaque camp a perdu sous les coups (avant les soins). L'assaillant abat les troupes des défenseurs ; les
  // siennes sont comptées aux défenseurs qui les ont frappées, selon leurs coups.
  const before = groups.map((group) => counts(group.stacks, group.health))
  const struck = groups.map((group, s) => counts(group.stacks, current[s]))
  const kills = sides.map(() => ({}) as Partial<Army>)
  const xp = sides.map(() => 0)
  // Le journal compte tous ceux qui manquent, mais ceux que leur propre héros a sacrifiés n'apprennent rien à l'ennemi
  // (`struckShare` : la part des tombés que les coups ont abattus).
  const credit = (killer: number, id: UnitId, count: number, struckShare: number) => {
    kills[killer][id] = (kills[killer][id] ?? 0) + count
    xp[killer] += count * struckShare * troopXp(sides[killer].state, id)
  }
  const struckShare = (s: number, i: number, felled: number) => 1 - (bled[s][i] ?? 0) / felled
  for (const k of active) {
    UNIT_IDS.forEach((id, i) => {
      const felled = before[k][i] - struck[k][i]
      if (felled > 0) credit(0, id, felled, struckShare(k, i, felled))
    })
  }
  const weights = active.map((k) => damage[k][0])
  UNIT_IDS.forEach((id, i) => {
    const felled = before[0][i] - struck[0][i]
    if (felled <= 0) return
    const shares = apportion(felled, weights.some((weight) => weight > 0) ? weights : weights.map((_, j) => (j === 0 ? 1 : 0)))
    shares.forEach((count, j) => {
      if (count > 0) credit(active[j], id, count, struckShare(0, i, felled))
    })
  })

  const routed = new Set<number>()
  for (const s of fighting) {
    const side = sides[s]
    const fighter = side.fighter
    const group = groups[s]
    const after = current[s]
    // Étourdi, il n'a pas frappé : ses lanceurs de sorts n'ont rien lancé.
    const { healed, left, health, lost, raised, spells, mana, drained } = afterBlows(
      side.state,
      fighter,
      group.stacks,
      before[s],
      struck[s],
      after,
      !stunned.has(s),
      gifts.get(s),
    )
    const opponents = opponentsOf(s)
    const played: BattleRound = {
      dealt: Math.round(opponents.reduce((sum, k) => sum + dealt[s][k], 0)),
      taken: Math.round(taken[s]),
      lost,
      enemyLost: {},
    }
    if (Object.keys(kills[s]).length > 0) {
      played.enemyTroops = kills[s]
      played.xp = Math.round(xp[s] * 100) / 100
    }
    const skill = skills.get(s)
    noteDeeds(played, { breath: breaths.get(s), skill, healed, raised, spells, drained, crits: crits[s], evaded: evaded[s] })
    const { hero, siege, dragon } = companionsAfter(sides[s].state, fighter, before[s], left, after, skill !== undefined, played)
    // Un défenseur qui frappe de côté ou de dos ; l'assaillant que plusieurs frappent, et contre qui il a riposté.
    if (s !== 0) {
      const flank = flankOf(relative(s))
      if (flank !== 'front') played.flank = flank
    } else {
      if (active.length > 1) played.attackers = active.length
      const riposte = active.filter((k) => k !== target && dealt[0][k] > 0).length
      if (riposte > 0) played.riposte = riposte
      if (surrounded) played.encircled = true
    }
    const front = frontNote(before[s], opponents.length, width)
    if (front) played.front = front
    const boost = inspired[s]
    const updated: AllyFighter = {
      ...fighter,
      health,
      hero,
      siege,
      dragon,
      mana,
      taken: taken[s],
      inspired: boost && boost.until > round ? boost : null,
      marked: marked[s] && marked[s].until > round ? marked[s] : undefined,
      rounds: [...fighter.rounds, played],
    }
    if (armyMorale(side.state, updated, morale[s], group.health, after, s === 0 && surrounded, played)) routed.add(s)
    side.fighter = updated
    if (s !== 0) side.hurt = (side.hurt ?? 0) + damage[s][0]
  }
  // Ceux qui fuient : chacun de leurs adversaires les voit s'enfuir.
  for (const s of fighting) {
    const fled = opponentsOf(s).filter((k) => routed.has(k)).length
    if (fled > 0) sides[s].fighter.rounds[sides[s].fighter.rounds.length - 1].fled = fled
  }
}

/**
 * La bataille d'une armée contre la cité d'un autre joueur, jouée d'un coup à son arrivée (`at`), sur les deux parties
 * avancées jusque-là : l'armée de l'assaillant (ses troupes, son héros, son dragon, avec les bonus de sa cité) contre les
 * troupes de la cité, les gardes de ses Remparts et son dragon s'il est dans son aire (avec les bonus de la sienne, et
 * les Remparts). Les manches suivent les règles des mêlées (warBattle) ; le premier rang a la largeur des pans autour
 * de la cité attaquée. Le hasard a pour clef le numéro de l'attaque. Quand la cité tombe, l'armée la pille, dans la
 * limite de ce que portent ses survivants. Une cité sans défenseur est pillée sans combat.
 */
export function assault(
  attacker: GameState,
  armyId: number,
  defender: GameState,
  at: number,
): { attack: WarResult; defense: DefenseResult } {
  const army = getArmy(attacker, armyId)
  const war = army?.war
  if (!army || !war) throw new Error('Cette armée ne marche sur aucune cité')
  const sides: WarSide[] = [
    { state: attacker, fighter: { ...armyFighter(attacker, army, at, false), target: CITY_REF }, slot: 0, left: null },
    { state: defender, fighter: { ...cityFighter(defender, at), target: armyRef(army.id) }, slot: DEFENDER_SLOTS[0], left: null },
  ]
  const outcome = warBattle(sides, frontRank(defender), war.id)
  const [own, city] = sides.map((side) => side.fighter)
  const survivors = allySurvivors(own).troops
  const defenders = allySurvivors(city)
  const room = allyFallen(own) ? 0 : armyCapacity(attacker, army, survivors) - loadSize(army.load)
  const plunder = outcome === 'victory' ? warPlunder(defender, room) : {}
  const guards = city.siege?.guards ?? 0
  const cityLost = fallenOf(city, defenders.troops)
  const golem = golemOf(city)
  return {
    attack: {
      ...armyResult(own, outcome, survivors),
      defenders: {
        troops: { ...city.sent },
        lost: cityLost,
        hero: null,
        dragon: city.dragon !== null,
        ...fellOf(city),
        guards,
        guardsLost: guards - defenders.guards,
        ...golem,
      },
      plunder,
    },
    defense: {
      outcome: sides[1].left ?? 'victory',
      lost: cityLost,
      mana: keepMana(city.mana, castersIn(defenders.troops)),
      guards,
      guardsLost: guards - defenders.guards,
      ...golem,
      hurt: hurtShare(city),
      dragonFought: city.dragon !== null,
      dragonFell: city.dragon !== null && city.dragon.health <= 1e-9,
      starving: city.starving,
      rounds: city.rounds,
      attackers: { troops: { ...own.sent }, lost: fallenOf(own, survivors), hero: army.hero, dragon: own.dragon !== null, ...fellOf(own) },
      plunder,
    },
  }
}

/** Le golem de garde d'une cité, tel que le disent l'issue et les rapports d'une bataille (rien : elle n'en avait pas). */
function golemOf(city: AllyFighter): Pick<WarReport, 'golem'> {
  const golem = golemFate(city)
  return golem ? { golem } : {}
}

/** Le butin d'une cité, partagé entre ceux qui l'ont prise : d'après leurs coups (`weight`), dans la limite de leur place. */
function sharePlunder(plunder: Partial<Resources>, takers: { weight: number; room: number }[]): Partial<Resources>[] {
  const quotas = takers.map(() => 0)
  let left = loadSize(plunder)
  // Ce qu'une armée pleine ne peut pas prendre revient aux autres.
  for (;;) {
    const open = takers.flatMap((taker, i) => (taker.room - quotas[i] >= 1 && taker.weight > 0 ? [i] : []))
    if (left < 1 || open.length === 0) break
    const parts = apportion(
      Math.floor(left),
      open.map((i) => takers[i].weight),
    )
    open.forEach((i, j) => {
      const part = Math.min(parts[j], Math.floor(takers[i].room - quotas[i]))
      quotas[i] += part
      left -= part
    })
  }
  const shares = takers.map(() => ({}) as Partial<Resources>)
  for (const id of RESOURCE_IDS) {
    const amount = plunder[id] ?? 0
    if (amount <= 0 || total(quotas) <= 0) continue
    apportion(amount, quotas).forEach((part, i) => {
      if (part > 0) shares[i][id] = part
    })
  }
  return shares.map((share, i) => fitLoad(share, Math.max(0, takers[i].room)))
}

/**
 * La bataille de tout un ralliement contre la cité d'un autre joueur, jouée d'un coup à l'arrivée (`at`), sur toutes les
 * parties avancées jusque-là. La cité est au milieu (warBattle), et chaque armée se bat avec les bonus de la sienne. Quand
 * elle tombe, celles qui tiennent encore la pillent ensemble, et se partagent le butin d'après leurs coups. Renvoie l'issue
 * pour chaque armée, et pour la cité.
 */
export function assaultTogether(
  rally: GarrisonFighter[],
  defender: GameState,
  attackId: number,
  at: number,
): { attacks: WarResult[]; defense: DefenseResult } {
  const armies = rally.map((entry) => {
    const army = getArmy(entry.state, entry.army)
    if (!army) throw new Error('Cette armée n’est plus du ralliement')
    return army
  })
  const sides: WarSide[] = [
    { state: defender, fighter: { ...cityFighter(defender, at), target: armyRef(armies[0].id) }, slot: 0, left: null },
    ...rally.map((entry, i) => ({
      state: entry.state,
      fighter: { ...armyFighter(entry.state, armies[i], at, false), target: CITY_REF },
      slot: DEFENDER_SLOTS[i % DEFENDER_SLOTS.length],
      left: null,
    })),
  ]
  const outcome = warBattle(sides, frontRank(defender), attackId)
  const city = sides[0].fighter
  const attackers = sides.slice(1)
  const survivors = attackers.map((side) => allySurvivors(side.fighter).troops)
  const defenders = allySurvivors(city)
  const guards = city.siege?.guards ?? 0
  const cityLost = fallenOf(city, defenders.troops)

  // Une cité que personne ne défendait ne prend aucun coup : le butin se partage d'après les troupes.
  const fought = attackers.some((side) => (side.hurt ?? 0) > 0)
  const takers = attackers.map((side, i) => {
    const won = side.left === 'victory' && armySize(survivors[i]) > 0
    const room = won ? armyCapacity(side.state, armies[i], survivors[i]) - loadSize(armies[i].load) : 0
    return { room: Math.max(0, room), weight: fought ? (side.hurt ?? 0) : armySize(survivors[i]) }
  })
  const wanted = outcome === 'defeat' ? warPlunder(defender, total(takers.map((taker) => taker.room))) : {}
  const shares = sharePlunder(wanted, takers)

  const listed: GarrisonArmy[] = attackers.map((side, i) => ({
    player: { ...rally[i].player },
    troops: { ...side.fighter.sent },
    lost: fallenOf(side.fighter, survivors[i]),
    hero: armies[i].hero,
    dragon: side.fighter.dragon !== null,
  }))
  const enemies: WarReport = {
    troops: { ...city.sent },
    lost: cityLost,
    hero: null,
    dragon: city.dragon !== null,
    guards,
    guardsLost: guards - defenders.guards,
    ...golemOf(city),
  }
  const others = (account: number) => [
    ...new Map(rally.filter((entry) => entry.player.account !== account).map(({ player }) => [player.account, { ...player }])).values(),
  ]
  return {
    attacks: attackers.map((side, i) => ({
      ...armyResult(side.fighter, side.left ?? 'draw', survivors[i]),
      defenders: enemies,
      plunder: shares[i],
      comrades: others(rally[i].player.account),
    })),
    defense: {
      outcome,
      lost: cityLost,
      mana: keepMana(city.mana, castersIn(defenders.troops)),
      guards,
      guardsLost: guards - defenders.guards,
      ...golemOf(city),
      hurt: hurtShare(city),
      dragonFought: city.dragon !== null,
      dragonFell: city.dragon !== null && city.dragon.health <= 1e-9,
      starving: city.starving,
      rounds: city.rounds,
      attackers: {
        troops: listed.reduce((sum, entry) => addArmies(sum, entry.troops), emptyArmy()),
        lost: listed.reduce((sum, entry) => addArmies(sum, entry.lost), emptyArmy()),
        hero: listed[0].hero,
        dragon: listed.some((entry) => entry.dragon),
        armies: listed,
      },
      plunder: shares.reduce((sum, share) => mergeLoot(sum, share), {}),
    },
  }
}

/** Pour les rapports de l'autre camp : le dragon de ce combattant est tombé. */
const fellOf = ({ dragon }: AllyFighter): { dragonFell?: true } => (dragon && dragon.health <= 1e-9 ? { dragonFell: true } : {})

/** Ce que la bataille laisse à une armée, l'assaillant ou une armée de la garnison (sans ce qu'elle dit de l'autre camp). */
function armyResult(own: AllyFighter, outcome: Outcome, survivors: Army): ArmyResult {
  return {
    outcome,
    survivors,
    mana: keepMana(own.mana, castersIn(survivors)),
    heroFought: own.hero !== null,
    heroFell: own.hero !== null && own.hero.health <= 1e-9,
    dragonFell: own.dragon !== null && own.dragon.health <= 1e-9,
    starving: own.starving,
    rounds: own.rounds,
  }
}

/** Une armée de la garnison d'un poste, telle que le serveur la trouve à l'arrivée de l'assaillant : sa partie, son joueur. */
export interface GarrisonFighter {
  state: GameState
  army: number
  player: WarPlayer
}

/**
 * La bataille d'une armée contre la garnison d'un poste (une tour, un fort, un lieu saint), jouée d'un coup à son
 * arrivée (`at`), sur toutes les parties avancées jusque-là : l'armée de l'assaillant contre chacune des armées de la
 * garnison (`garrison`, dans l'ordre de leur arrivée), chacune avec les bonus de sa cité. Elles l'entourent (warBattle) ;
 * le premier rang a la largeur des pans de la plus grande des cités qui s'y battent. Sans garnison, l'assaillant
 * l'emporte sans combat. Renvoie l'issue pour l'assaillant, et pour chaque armée de la garnison.
 */
export function assaultPost(
  attacker: GameState,
  armyId: number,
  garrison: GarrisonFighter[],
  at: number,
): { attack: WarResult; defenses: GarrisonResult[] } {
  const army = getArmy(attacker, armyId)
  const war = army?.war
  if (!army || !war) throw new Error('Cette armée ne marche sur aucun poste')
  const armies = garrison.map((entry) => {
    const own = getArmy(entry.state, entry.army)
    if (!own) throw new Error('Cette armée ne tient plus garnison')
    return own
  })
  const defenders: WarSide[] = garrison.slice(0, DEFENDER_SLOTS.length).map((entry, i) => ({
    state: entry.state,
    fighter: { ...armyFighter(entry.state, armies[i], at, false), target: armyRef(army.id) },
    slot: DEFENDER_SLOTS[i],
    left: null,
  }))
  const first = defenders[0]?.fighter.ref ?? null
  const sides: WarSide[] = [
    { state: attacker, fighter: { ...armyFighter(attacker, army, at, false), target: first }, slot: 0, left: null },
    ...defenders,
  ]
  const width = Math.max(...sides.map((side) => frontRank(side.state)))
  const outcome = defenders.length === 0 ? 'victory' : warBattle(sides, width, war.id)
  const own = sides[0].fighter
  const survivors = allySurvivors(own).troops
  const report = (side: WarSide, i: number): GarrisonArmy => ({
    player: { ...garrison[i].player },
    troops: { ...side.fighter.sent },
    lost: fallenOf(side.fighter, allySurvivors(side.fighter).troops),
    hero: armies[i].hero,
    dragon: side.fighter.dragon !== null,
  })
  const listed = defenders.map(report)
  const attackers: WarReport = {
    troops: { ...own.sent },
    lost: fallenOf(own, survivors),
    hero: army.hero,
    dragon: own.dragon !== null,
    ...fellOf(own),
  }
  return {
    attack: {
      ...armyResult(own, outcome, survivors),
      defenders: {
        troops: listed.reduce((sum, entry) => addArmies(sum, entry.troops), emptyArmy()),
        lost: listed.reduce((sum, entry) => addArmies(sum, entry.lost), emptyArmy()),
        hero: listed[0]?.hero ?? null,
        dragon: listed.some((entry) => entry.dragon),
        ...(defenders.length === 1 ? fellOf(defenders[0].fighter) : {}),
        armies: listed,
      },
      plunder: {},
    },
    defenses: defenders.map((side) => ({
      ...armyResult(side.fighter, side.left ?? 'victory', allySurvivors(side.fighter).troops),
      attackers,
    })),
  }
}

/**
 * Une armée sort d'une bataille entre joueurs (l'assaillant, ou une armée d'une garnison) : ses blessés
 * (qui la suivent), l'expérience de son héros et de son dragon (blessés, ils se reposent), et son rapport, qui
 * nomme `foe`. Renvoie la partie, et l'armée avec ses survivants (bornés à ses troupes), leur mana et son dragon s'il
 * n'est pas blessé, que l'appelant place ensuite ; ou null quand personne n'en revient (elle a quitté la partie).
 */
export function afterWarBattle(
  state: GameState,
  army: FieldArmy,
  result: ArmyResult,
  at: number,
  report: Pick<BattleReport, 'comrades' | 'foe' | 'loot' | 'war' | 'post' | 'fate' | 'field'> & { startedAt?: number; withdrawn?: boolean },
  missed: boolean,
): { state: GameState; army: FieldArmy | null } {
  const survivors = emptyArmy()
  const lost = emptyArmy()
  for (const id of UNIT_IDS) {
    survivors[id] = Math.max(0, Math.min(army.troops[id], result.survivors[id] ?? 0))
    lost[id] = army.troops[id] - survivors[id]
  }
  let next = state
  const xp = roundsXp(result.rounds)
  const solo = soloDragon(army)
  let dragonGain: DragonGain | null = null
  if (army.dragon && next.dragon && !missed) {
    const gained = dragonGains(next, xp, result.dragonFell || result.outcome === 'defeat', at, solo)
    next = gained.state
    dragonGain = gained.gain
  }
  const hero = army.hero === null || missed ? undefined : getHero(next, army.hero)
  let heroGain: HeroGain | null = null
  if (hero) {
    // Tombé au combat, ou toute son armée tombée autour de lui : il se repose avant de se battre de nouveau.
    const gained = heroGains(next, hero, xp, result.heroFought && (result.heroFell || result.outcome === 'defeat'), at)
    next = gained.state
    heroGain = gained.gain
  }
  const written: BattleReport = {
    at,
    startedAt: report.startedAt ?? at,
    army: army.id,
    foe: report.foe,
    foes: [report.foe],
    ambush: false,
    outcome: result.outcome,
    sent: { ...army.troops },
    lost,
    wounded: { ...lost },
    enemies: {},
    enemyLost: {},
    loot: { ...report.loot },
    starving: result.starving,
    rounds: result.rounds,
    hero: heroGain,
    siege: null,
    dragon: dragonGain,
    ...(result.outcome !== 'retreat' ? {} : report.withdrawn ? { withdrawn: true as const } : { routed: true as const }),
    ...(report.comrades?.length ? { comrades: report.comrades } : {}),
    ...(report.field ? { field: report.field } : {}),
    ...(report.war ? { war: report.war } : {}),
    ...(report.post ? { post: report.post } : {}),
    ...(report.fate ? { fate: report.fate } : {}),
  }
  next = { ...next, reports: [written, ...next.reports].slice(0, MAX_REPORTS) }
  const wounded = addArmies(army.wounded, lost)
  // Plus personne debout (ou le dragon parti seul est blessé) : on ramène ses blessés à la cité, et ses clefs retournent à
  // leurs gardiens.
  if (solo ? dragonGain?.wounded : armySize(survivors) === 0) {
    const gone = carryHome(removeArmy(next, army.id), wounded, armyPosition(army, at), at)
    return { state: returnKeys(gone, army.keys, at), army: null }
  }
  return {
    state: next,
    army: {
      ...army,
      troops: survivors,
      wounded,
      // Blessé, le dragon quitte l'armée pour regagner son aire.
      dragon: army.dragon && !dragonGain?.wounded,
      mana: { points: keepMana(result.mana, castersIn(survivors)), at },
    },
  }
}

/** L'armée rentre à la cité depuis cette place : de retour dans le monde, les bandes la voient de nouveau. */
export function homeFrom(state: GameState, army: FieldArmy, place: Point, at: number): GameState {
  return wakeSpawns(updateArmy(state, { ...army, position: { ...place }, order: { type: 'city' }, status: 'marching' }), at)
}

/**
 * L'issue d'une attaque, pour l'armée qui attaquait, à l'heure de son arrivée (afterWarBattle). Contre une cité, elle
 * rentre ensuite avec son pillage ; contre un poste, elle reste où elle est (à fuir, elle rentre).
 */
export function endWar(state: GameState, armyId: number, at: number): GameState {
  const army = getArmy(state, armyId)
  const war = army?.war
  const result = war?.result
  if (!army || !war || !result) return state
  const foe: Foe = war.post ? { type: 'post', ...copyPost(war.post) } : { type: 'player', ...war.target! }
  const fate = result.fate ? { fate: result.fate } : {}
  const after = afterWarBattle(
    state,
    army,
    result,
    at,
    {
      foe,
      loot: result.plunder,
      war: result.defenders,
      comrades: result.comrades,
      ...fate,
      ...(war.prey ? { field: 'attack' as const } : {}),
    },
    result.missed === true,
  )
  let next = after.state
  if (result.outcome === 'victory' && !result.missed) next = drumVictory(countVictory(next, war.post ? null : 'citiesPlundered'))
  if (!after.army) return next
  const back: FieldArmy = { ...after.army, load: mergeLoot(army.load, result.plunder), war: null }
  // Contre un poste, l'armée reste sur place (pour combattre ensuite les gardiens d'un lieu saint, par exemple).
  // De même quand l'armée qu'elle poursuivait lui a échappé.
  if ((war.post !== null || war.prey) && result.outcome !== 'retreat') {
    return wakeSpawns(updateArmy(next, { ...back, position: { ...war.place }, order: null, status: 'idle' }), at)
  }
  return homeFrom(next, back, war.place, at)
}

/**
 * L'issue d'une attaque, pour la cité attaquée, à l'heure de l'arrivée de l'assaillant : ses blessés (à
 * l'Hôpital), le mana de ses lanceurs de sorts, l'expérience de son dragon (tombé, il se repose), son rapport ; pillée,
 * elle perd ce que l'assaillant emporte ; l'assaut l'abîme (damageCity). Pillée, elle est à l'abri des autres joueurs pendant WAR_RESPITE_SECONDS.
 */
export function defendWar(state: GameState, attackId: number, at: number): GameState {
  const attack = state.incoming.find((entry) => entry.id === attackId)
  const result = attack?.result
  if (!attack || !result) return state
  const lost = emptyArmy()
  const troops = { ...state.troops }
  for (const id of UNIT_IDS) {
    lost[id] = Math.max(0, Math.min(state.troops[id], result.lost[id] ?? 0))
    troops[id] -= lost[id]
  }
  const resources = { ...state.resources }
  for (const id of RESOURCE_IDS) resources[id] = Math.max(0, resources[id] - (result.plunder[id] ?? 0))
  let next: GameState = {
    ...admitWounded(state, lost),
    troops,
    garrisonMana: { points: keepMana(result.mana, castersIn(troops)), at },
    resources,
    incoming: state.incoming.filter((entry) => entry.id !== attackId),
  }
  // Pendant un siège de monstres, la cité défend aussi ses portes contre l'armée : celle-ci a abattu des défenseurs
  // que le siège ne compte plus.
  const besieged = siegeOf(next)
  const city = besieged?.allies.find((ally) => ally.ref === CITY_REF)
  if (besieged && city) {
    const sent = { ...city.sent }
    const health = { ...city.health }
    for (const id of UNIT_IDS) {
      const gone = Math.min(sent[id], lost[id])
      if (gone <= 0) continue
      health[id] *= (sent[id] - gone) / sent[id]
      sent[id] -= gone
    }
    next = updateBattle(next, replaceFighter(besieged, { ...city, sent, health }))
  }
  let dragonGain: DragonGain | null = null
  if (result.dragonFought && next.dragon) {
    const gained = dragonGains(next, roundsXp(result.rounds), result.dragonFell, at)
    next = gained.state
    dragonGain = gained.gain
  }
  const foe: Foe = { type: 'player', ...attack.attacker }
  // L'assaut abîme la cité, comme un siège de monstres.
  const worn = damageCity(next, result.outcome === 'defeat', result.hurt ?? 0, `attaque ${attackId}`, at)
  next = worn.state
  const siege: SiegeReport = {
    guards: result.guards,
    guardsLost: result.guardsLost,
    ...(result.golem ? { golem: result.golem } : {}),
    healed: emptyArmy(),
    plunder: { ...result.plunder },
    damage: worn.damage,
  }
  const report: BattleReport = {
    at,
    startedAt: at,
    army: null,
    foe,
    foes: [foe],
    ambush: false,
    outcome: result.outcome,
    sent: { ...state.troops },
    lost,
    wounded: { ...lost },
    enemies: {},
    enemyLost: {},
    loot: {},
    starving: result.starving,
    rounds: result.rounds,
    hero: null,
    siege,
    dragon: dragonGain,
    war: result.attackers,
  }
  next = { ...next, reports: [report, ...next.reports].slice(0, MAX_REPORTS) }
  if (result.outcome === 'victory') next = countVictory(next, 'attacksRepelled')
  // Pillée, la cité est à l'abri des autres joueurs un moment.
  if (result.outcome === 'defeat') next = { ...next, shieldUntil: Math.max(next.shieldUntil, respiteAfter(at)) }
  return next
}

/**
 * L'issue d'une attaque, pour une armée de la garnison du poste attaqué, à l'heure de l'arrivée de l'assaillant
 * (afterWarBattle). Victorieuse (ou sans vainqueur), elle garde le poste ; à fuir, elle rentre à la cité.
 */
export function defendPost(state: GameState, armyId: number, attackId: number, at: number): GameState {
  const army = getArmy(state, armyId)
  const posting = army?.post
  const defense = posting?.defenses.find((entry) => entry.id === attackId)
  if (!army || !posting || !defense) return state
  const result = defense.result
  const foe: Foe = { type: 'player', ...defense.attacker }
  const after = afterWarBattle(state, army, result, at, { foe, loot: {}, war: result.attackers, post: copyPost(posting) }, false)
  let next = after.state
  if (result.outcome === 'victory') next = drumVictory(countVictory(next, 'attacksRepelled'))
  if (!after.army) return next
  const kept: FieldArmy = { ...after.army, post: { ...posting, defenses: posting.defenses.filter((entry) => entry.id !== attackId) } }
  if (result.outcome !== 'retreat') return updateArmy(next, kept)
  // En fuite, elle quitte son poste et rentre.
  return homeFrom(next, { ...kept, post: null }, posting.place, at)
}

/** Le poste est perdu pour cette armée (tombé, démoli, repris, ou sa guilde quittée) : elle rentre, d'où elle est. */
export function leavePost(state: GameState, armyId: number, at: number): GameState {
  const army = getArmy(state, armyId)
  if (!army?.post) return state
  return homeFrom(state, { ...army, post: null }, armyPosition(army, at), at)
}

/**
 * Une armée qui arrive à une place où il n'y a plus de cité (elle est partie, ou la partie a été effacée), ou plus le
 * poste qu'elle attaquait (tombé, démoli, repris) : elle rentre sans combattre. (Le serveur l'écrit à la place d'une
 * bataille.)
 */
export function missedWar(army: FieldArmy): WarResult {
  return {
    outcome: 'draw',
    missed: true,
    survivors: { ...army.troops },
    mana: manaNow(army.mana, castersIn(army.troops), warOf(army)?.arriveAt ?? army.mana.at),
    heroFought: false,
    heroFell: false,
    dragonFell: false,
    starving: false,
    rounds: [],
    defenders: { troops: emptyArmy(), lost: emptyArmy(), hero: null, dragon: false, missed: true },
    plunder: {},
  }
}

/** Le serveur écrit l'issue d'une attaque dans la partie de l'assaillant, telle qu'elle était enregistrée. */
export function withWarResult(state: GameState, attackId: number, result: WarResult): GameState {
  return {
    ...state,
    armies: state.armies.map((army) => {
      if (army.war?.id === attackId) return { ...army, war: { ...army.war, result } }
      // Partie avec un ralliement, sans que son joueur soit revenu : elle n'est pas encore en marche de guerre ici.
      const next = army.rally?.next
      return next?.war?.id === attackId ? { ...army, rally: { ...army.rally!, next: { ...next, war: { id: attackId, result } } } } : army
    }),
  }
}

/** Le serveur inscrit une armée qui vient dans la partie de la cité visée, telle qu'elle était enregistrée. */
export function withIncoming(state: GameState, attack: IncomingAttack): GameState {
  const incoming = [...state.incoming.filter((entry) => entry.id !== attack.id), attack]
  return { ...state, incoming: incoming.sort((a, b) => a.arriveAt - b.arriveAt || a.id - b.id) }
}

/** Le serveur écrit l'issue d'une attaque dans la partie de la cité attaquée ; ou l'efface (null : l'armée a renoncé). */
export function withDefense(state: GameState, attackId: number, result: DefenseResult | null): GameState {
  return {
    ...state,
    incoming: result
      ? state.incoming.map((entry) => (entry.id === attackId ? { ...entry, result } : entry))
      : state.incoming.filter((entry) => entry.id !== attackId),
  }
}

/** Le serveur écrit l'issue d'une attaque dans la partie d'une armée de la garnison du poste, telle qu'elle était enregistrée. */
export function withPostDefense(state: GameState, armyId: number, defense: PostDefense): GameState {
  return {
    ...state,
    armies: state.armies.map((army) =>
      army.id === armyId && army.post
        ? { ...army, post: { ...army.post, defenses: [...army.post.defenses.filter((entry) => entry.id !== defense.id), defense] } }
        : army,
    ),
  }
}

/**
 * Le serveur rappelle une armée de sa garnison à l'heure `at` (le poste est tombé, a été démoli ou repris, ou sa guilde
 * quittée), dans sa partie telle qu'elle était enregistrée : elle rentrera à cette heure.
 */
export function withPostLeave(state: GameState, armyId: number, at: number): GameState {
  return {
    ...state,
    armies: state.armies.map((army) =>
      army.id === armyId && army.post && army.post.leaveAt === null ? { ...army, post: { ...army.post, leaveAt: at } } : army,
    ),
  }
}
