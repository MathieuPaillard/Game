// Le monde autour de la cité : sa place et ce qui la peuple, les armées qu'on envoie et leurs ordres, leur marche
// seconde par seconde, les embuscades, les poursuites, les pièges, les grands campements, les gisements et les camps.

import {
  ACTIVITY_MARGIN,
  ARMY_SIGHT,
  BAND_KINDS,
  BUILDINGS,
  BAND_SIGHT_FACTOR,
  BAND_SPAWN_SECONDS,
  CAMP_RESPAWN_SECONDS,
  CAMP_SPAWN_SECONDS,
  CAMP_SPOT_CLEAR,
  CHASE_LEASH,
  CHASE_SPEED,
  CITY_ACTIVITY_RADIUS,
  CITY_SIGHT,
  CITY_SPOT_CLEAR,
  DRAGON_REST_SECONDS,
  GATE_REACH,
  GATE_SHELTER,
  HELP_ALONE_CASTLE_LEVEL,
  HELP_CASTLE_LEVEL,
  HELP_RADIUS,
  INVASION_SHARE,
  MAX_ATTACKERS,
  MAX_BAND_LEVEL,
  MAX_REPORTS,
  NODE_SPAWN_SECONDS,
  PATROL_RADIUS,
  PLAN_MAX_STEPS,
  SPROUT_CLEAR,
  START_BANDS,
  START_CAMPS,
  START_LEVELS,
  START_NODES,
  START_RESOURCES,
  TRAP_DAMAGE,
  TRAP_RADIUS,
  TRAVEL_STONE,
  UNIT_IDS,
  WATCH_RADIUS,
  WORLD,
  WORLD_TICK_SECONDS,
  type Army,
  type EncampmentId,
  type HeroId,
  type Point,
  type RaceId,
  type SpellEffect,
  type SpellId,
} from './config.ts'
import { assaultAfter, invasionAt } from './events.ts'
import { emptyFog, reveal } from './fog.ts'
import {
  bandSpotsNear,
  campKindAt,
  campSpotsNear,
  commonSpotsNear,
  ENCAMPMENTS,
  levelAround,
  nodeSpotsNear,
  sideOf as barrierSide,
  soloStart,
} from './geography.ts'
import { getPlace } from './holy.ts'
import type { Band, BandInvasion, BattleReport, Camp, Chase, Check, FieldArmy, GameState, ManaPool, ResourceNode, Target } from './state.ts'
import { clear, insideAny, routeLength, walk } from './terrain.ts'
import { of, playerName } from './words.ts'
import {
  addArmies,
  along,
  armySize,
  distance,
  distanceToSegment,
  draws,
  emptyArmy,
  emptyStats,
  emptyTechs,
  getArmy,
  getBand,
  getCamp,
  getEncampment,
  getNode,
  getUnit,
  removeArmy,
  ROUND,
  SECOND,
  TICK,
  updateArmy,
  bossOf,
  soloDragon,
} from './basics.ts'
import { castersIn, fullMana, keepMana, mergeMana } from './mana.ts'
import { leftovers } from './camping.ts'
import { activeSpell, addResources, admitWounded, dragonLevel, gatherYield, getSpell, productionPerHour, recordActivity } from './city.ts'
import {
  aggroRadius,
  bandGrowth,
  bandMonsters,
  bandPhase,
  bandPosition,
  bandTierLevel,
  campGrowth,
  canChase,
  nodeLevelAt,
  nodeResource,
  patrolDistance,
  patrolLoop,
  patrolOf,
  regrouping,
  updateBand,
  nodeAmount,
} from './monsters.ts'
import { repairOf } from './condition.ts'
import { gearHealth, noGear } from './forge.ts'
import { checkCommand, checkDragon, checkSoloDragon, getHero, getHeroDef, heroArmy } from './heroes.ts'
import {
  armyHealthFactor,
  armyCapacity,
  fitLoad,
  gatherRate,
  isAimed,
  loadSize,
  armySpeed,
  SKY_CLOSED,
  maxArmies,
  soloArmies,
  nextStep,
  nodeGatherer,
  obstaclesFrom,
  outrunAt,
  routeBetween,
  sameTarget,
  WALLS,
  warGoalText,
  carryHome,
} from './armies.ts'
import {
  activityAreas,
  campsIn,
  fieldArmies,
  inWorld,
  inActivity,
  isPatrol,
  newBand,
  nodesIn,
  patrolsIn,
  placeEncampmentBand,
  returnKeys,
  type ActivityArea,
} from './spawns.ts'
import {
  allySurvivors,
  armyBattle,
  armyRef,
  attackersOf,
  bandFighting,
  updateBattle,
  bandRef,
  BESIEGED,
  campRef,
  engage,
  placeRef,
  playRound,
  siegeOf,
  targetRef,
  checkWithdraw,
} from './melee.ts'

// --- La place de la cité, et ce qui peuple ses alentours ---

/**
 * Une nouvelle partie. La graine du hasard vient par défaut de l'heure de création. `city` : sa place sur la carte.
 * Une cité qui joue seule naît au bord des Marches, à une place tirée de la graine de sa partie ; en ligne, le serveur
 * lui donne une place que personne n'a prise (freeStart).
 */
export function newGame(race: RaceId, now: number, seed = now, city: Point = soloStart(seed)): GameState {
  const state: GameState = {
    race,
    city: { ...city },
    resources: { ...START_RESOURCES },
    levels: { ...START_LEVELS },
    conditions: {},
    plots: {},
    constructions: [],
    techs: emptyTechs(),
    research: null,
    gear: noGear(),
    crafting: null,
    spells: [],
    spellsReadyAt: {},
    troops: emptyArmy(),
    garrisonMana: fullMana(now),
    stretchers: [],
    wounded: emptyArmy(),
    healing: null,
    autoHealing: { on: false, reserve: 0 },
    healingHelps: [],
    trainings: [],
    heroes: [],
    items: [],
    travelStones: 0,
    dragon: null,
    armies: [],
    explored: reveal(emptyFog(), city, CITY_SIGHT),
    scouts: [],
    scoutReports: [],
    spotted: [],
    incoming: [],
    seenAt: null,
    shieldUntil: 0,
    battles: [],
    reports: [],
    stats: emptyStats(),
    quests: [],
    questFrom: emptyStats(),
    trial: false,
    challenges: [],
    contracts: [],
    eventRewards: [],
    assaultAt: assaultAfter(now),
    guild: null,
    guildChanges: [],
    encampments: {},
    bands: [],
    nextBandAt: null,
    nextRaidAt: null,
    nodes: [],
    nextNodeAt: null,
    commonNodesAt: null,
    commonNodes: false,
    nodeNews: [],
    harvested: {},
    commonMonstersAt: null,
    commonMonsters: false,
    monsterNews: [],
    felled: [],
    bossNotes: [],
    bossLore: [],
    rescues: [],
    convoys: [],
    camps: [],
    nextCampAt: null,
    seed: seed | 0,
    nextId: 1,
    tickedAt: Math.floor(now / TICK) * TICK,
    updatedAt: now,
  }
  return populate(state, now)
}

/**
 * Autour d'une cité qui vient de naître ou d'arriver : quelques bandes rôdent déjà, quelques gisements attendent
 * d'être récoltés, des camps sont installés, et les grands campements tout proches sont peuplés.
 */
function populate(state: GameState, at: number): GameState {
  let next = state
  for (let i = 0; i < START_BANDS; i++) next = spawnBand(next, at)
  for (let i = 0; i < START_NODES; i++) next = spawnNode(next, at)
  for (let i = 0; i < START_CAMPS; i++) next = spawnCamp(next, at)
  return wakeEncampments(next, at)
}

/**
 * La cité change de place sur la carte : ses armées rentrent aussitôt, avec leurs survivants, leur mana et ce
 * qu'elles portaient, les batailles cessent, et les monstres, les gisements, les camps et les grands campements de
 * l'ancienne place s'effacent ; d'autres l'attendent autour de la nouvelle, comme pour une nouvelle partie. Le reste
 * ne change pas : les bâtiments, les troupes, les héros, le dragon, les rapports, les objectifs. (Une partie d'avant
 * la carte commune ; une cité dont un autre joueur avait déjà la place ; plus tard, la téléportation vers le
 * territoire de sa guilde.)
 */
export function relocateCity(state: GameState, city: Point): GameState {
  const at = state.updatedAt
  // Les survivants de chaque armée en pleine bataille, avec le mana qui leur reste.
  const fighting = new Map<number, { troops: Army; mana: ManaPool }>()
  for (const battle of state.battles) {
    for (const ally of battle.allies) {
      if (ally.army === null) continue
      const troops = allySurvivors(ally).troops
      fighting.set(ally.army, { troops, mana: { points: keepMana(ally.mana, castersIn(troops)), at } })
    }
  }
  let troops = state.troops
  let garrisonMana = state.garrisonMana
  let resources = state.resources
  // Tous les blessés dehors rejoignent l'hôpital, ceux d'une bataille interrompue aussi.
  let wounded = state.stretchers.reduce((sum, group) => addArmies(sum, group.troops), state.wounded)
  for (const army of state.armies) {
    // (Aux prises avec l'armée d'un autre joueur, elle rentre avec ceux que la bataille lui laisse.)
    const back = fighting.get(army.id) ?? (army.duel?.started ? { ...army, troops: army.duel.result.survivors } : army)
    garrisonMana = mergeMana(garrisonMana, troops, back.mana, back.troops, at)
    troops = addArmies(troops, back.troops)
    resources = addResources(addResources(resources, army.load), leftovers(army.supplies))
    wounded = addArmies(wounded, army.wounded)
    for (const id of UNIT_IDS) wounded[id] += Math.max(0, army.troops[id] - back.troops[id])
  }
  const moved: GameState = {
    ...state,
    city: { ...city },
    troops,
    garrisonMana,
    resources,
    wounded,
    stretchers: [],
    armies: [],
    // La cité voit ses nouveaux alentours ; ses éclaireurs la rejoignent aussitôt (ce qu'ils allaient voir, ils ne le
    // verront pas). Ce qui était exploré le reste.
    explored: reveal(state.explored, city, CITY_SIGHT),
    scouts: [],
    // Les armées d'autres joueurs en marche sur l'ancienne place n'y trouveront personne (une bataille déjà jouée,
    // elle, compte encore, à son heure).
    incoming: state.incoming.filter((attack) => attack.result !== null),
    battles: [],
    bands: [],
    // (Celui qu'un sort a fait pousser reste où il est, jusqu'à la fin du sort.)
    nodes: state.nodes.filter((node) => node.sprung !== undefined),
    camps: [],
    nextBandAt: null,
    nextNodeAt: null,
    nextCampAt: null,
    encampments: {},
  }
  return populate(moved, at)
}

/**
 * Se téléporter sur le territoire de sa guilde : il faut une pierre de passage, des armées toutes rentrées, et une
 * cité qui n'est pas assiégée. (Le serveur choisit la place, sur le territoire : voir territory.ts.)
 */
export function checkTeleport(state: GameState): Check {
  if (state.travelStones < 1) return { ok: false, reason: `Il te faut une ${TRAVEL_STONE.name.toLowerCase()}` }
  if (siegeOf(state)) return { ok: false, reason: 'La cité est assiégée' }
  if (state.armies.length > 0) return { ok: false, reason: 'Tes armées doivent d’abord rentrer à la cité' }
  return { ok: true }
}

// --- Les apparitions, les pièges, et ce que les armées peuvent viser ---

/**
 * Une armée partie de `from` peut-elle atteindre `to` ? On revient toujours vers l'extérieur ; pour
 * aller plus profond, il faut une porte ouverte dans chaque barrière à franchir. (Bien plus rapide qu'un
 * chemin : la carte n'a pas d'autre recoin fermé.)
 */
function reachable(state: GameState, from: Point, to: Point): boolean {
  for (let barrier = barrierSide(from); barrier < barrierSide(to); barrier++) {
    if (!ENCAMPMENTS.some((def) => def.barrier === barrier && gateOpen(state, def.id))) return false
  }
  return true
}

/**
 * Les endroits de cette zone où peut apparaître une bande ou un gisement (`near` : les repaires ou les
 * places de gisement de la carte autour d'un point) : pas trop près de la cité, et qu'une armée partie
 * de son centre peut atteindre (pour ne pas occuper la carte au-delà d'une porte fermée).
 */
function spotsIn(state: GameState, area: ActivityArea, near: (center: Point, radius: number) => Point[]): Point[] {
  return near(area.center, area.radius).filter(
    (spot) => distance(spot, state.city) >= CITY_SPOT_CLEAR && reachable(state, area.center, spot),
  )
}

/**
 * Les grands campements qu'une zone d'activité touche se peuplent, s'ils dormaient encore : autour de
 * la cité dès le début, et quand une armée en approche (bien avant d'y entrer).
 */
function wakeEncampments(state: GameState, at: number): GameState {
  // En ligne, ils sont à tous : le serveur les peuple.
  if (state.commonMonsters) return state
  const areas = activityAreas(state)
  let next = state
  for (const def of ENCAMPMENTS) {
    if (next.encampments[def.id]) continue
    if (areas.some((area) => distance(area.center, def.center) <= area.radius + def.radius)) next = resetEncampment(next, def.id, at)
  }
  return next
}

/**
 * Les zones qui ont encore de la place, de la plus vide à la plus remplie (en proportion de ce qu'elles
 * peuvent accueillir, `cap`), les armées avant la cité à égalité : une armée qui explore croise vite des
 * monstres. `count` dit ce qu'une zone accueille déjà.
 */
function byRoom(areas: ActivityArea[], count: (area: ActivityArea) => number, cap: (area: ActivityArea) => number): ActivityArea[] {
  return areas
    .map((area, i) => ({ area, i, room: (cap(area) - count(area)) / cap(area) }))
    .filter((entry) => entry.room > 0)
    .sort((a, b) => b.room - a.room || b.i - a.i)
    .map((entry) => entry.area)
}

/** Peut-on voir (et donc attaquer) de `a` à `b`, sans montagne entre les deux ? */
function inSight(state: GameState, a: Point, b: Point): boolean {
  return clear(a, b, obstaclesFrom(state, a))
}

/** Le premier piège encore armé (d'un grand campement peuplé) à TRAP_RADIUS du chemin de `from` à `to`. */
function trapOn(state: GameState, from: Point, to: Point): { encampment: EncampmentId; trap: number } | null {
  for (const def of ENCAMPMENTS) {
    const camp = state.encampments[def.id]
    if (!camp) continue
    const trap = def.traps.findIndex((point, i) => !camp.sprung.includes(i) && distanceToSegment(point, from, to) <= TRAP_RADIUS)
    if (trap >= 0) return { encampment: def.id, trap }
  }
  return null
}

/**
 * L'armée qui va de sa position à `to` passe-t-elle sur un piège encore armé d'un grand campement ? Il
 * se déclenche : ses dégâts se répartissent entre les troupes selon leur nombre (l'Endurance, leurs armures,
 * le héros et les sorts les protègent), et il reste désarmé jusqu'au repeuplement. Ce que portaient les troupes
 * tombées reste sur place. Renvoie la partie, et l'armée, ou null si personne n'a survécu. Le dragon parti seul vole
 * au-dessus des pièges : aucun ne se déclenche.
 */
function springTrap(state: GameState, army: FieldArmy, to: Point, at: number): { state: GameState; army: FieldArmy | null } {
  if (soloDragon(army)) return { state, army }
  const found = trapOn(state, army.position, to)
  const camp = found && state.encampments[found.encampment]
  if (!found || !camp) return { state, army }
  const factor = armyHealthFactor(state, army.hero)
  const armor = gearHealth(state)
  const size = armySize(army.troops)
  const troops = { ...army.troops }
  const lost = emptyArmy()
  for (const id of UNIT_IDS) {
    const damage = (TRAP_DAMAGE * army.troops[id]) / size
    lost[id] = Math.min(army.troops[id], Math.floor(damage / (getUnit(id).health * (factor + (armor[getUnit(id).family] ?? 0))) + 1e-9))
    troops[id] -= lost[id]
  }
  const wiped = armySize(troops) === 0
  const wounded = addArmies(army.wounded, lost)
  // Resté seul, le dragon regagne son aire pour s'y reposer : parti avec elles, il ne se bat pas sans elles.
  const dragonRests = wiped && army.dragon && state.dragon !== null
  const report: BattleReport = {
    at,
    startedAt: at,
    army: army.id,
    foe: { type: 'trap' },
    foes: [{ type: 'trap' }],
    ambush: true,
    outcome: 'defeat',
    sent: { ...army.troops },
    lost,
    wounded: { ...lost },
    enemies: {},
    enemyLost: {},
    loot: {},
    starving: false,
    rounds: [],
    hero: null,
    siege: null,
    dragon: dragonRests ? { xp: 0, level: dragonLevel(state), levelsGained: 0, wounded: true } : null,
  }
  let next: GameState = {
    ...state,
    encampments: { ...state.encampments, [found.encampment]: { ...camp, sprung: [...camp.sprung, found.trap] } },
    reports: [report, ...state.reports].slice(0, MAX_REPORTS),
  }
  if (!wiped) return { state: next, army: { ...army, troops, wounded, load: fitLoad(army.load, armyCapacity(next, army, troops)) } }
  next = carryHome(removeArmy(next, army.id), wounded, army.position, at)
  if (dragonRests && next.dragon) next = { ...next, dragon: { ...next.dragon, restUntil: at + DRAGON_REST_SECONDS * SECOND } }
  // Personne pour porter ses clefs : elles retournent à leurs gardiens.
  return { state: returnKeys(next, army.keys, at), army: null }
}

/** Où se trouve une cible à l'instant `at` (une bande bouge), ou null si elle n'est plus là. */
export function targetPosition(state: GameState, target: Target, at = state.updatedAt): Point | null {
  switch (target.type) {
    case 'point':
      return { x: target.x, y: target.y }
    case 'camp': {
      const camp = getCamp(state, target.camp)
      return camp ? { ...camp.position } : null
    }
    case 'band': {
      const band = getBand(state, target.band)
      return band ? bandPosition(band, at) : null
    }
    case 'node':
      return getNode(state, target.node)?.position ?? null
    case 'place': {
      const place = getPlace(target.place)
      return place ? { ...place.position } : null
    }
    case 'city':
      return { ...state.city }
  }
}

/** Une cible valable ? (`armyId` : l'armée qui reçoit l'ordre, ou null pour une armée qui sort de la cité ; `solo` : c'est le dragon, parti seul.) */
function checkTarget(state: GameState, target: Target, armyId: number | null, solo: boolean): Check {
  const kind = checkTargetKind(state, target, armyId, solo)
  if (!kind.ok || target.type === 'city') return kind
  // Encore faut-il qu'un chemin y mène, depuis la cité ou depuis là où se trouve l'armée.
  const origin = armyId === null ? state.city : getArmy(state, armyId)?.position
  const position = targetPosition(state, target)
  if (origin && position && !routeBetween(state, origin, position, solo)) {
    return { ok: false, reason: solo ? SKY_CLOSED : 'Aucun chemin n’y mène : la porte d’un grand campement est fermée' }
  }
  return { ok: true }
}

/** Ce point est-il sur la carte, hors des montagnes (et des portes) ? Sinon, pourquoi `who` (« Aucune armée ») n'y va pas (`steep` : en d'autres mots). */
export function checkGround(place: Point, who: string, steep = `${who} ne peut franchir ces montagnes`): Check {
  const inside = place.x >= 0 && place.x <= WORLD.width && place.y >= 0 && place.y <= WORLD.height
  if (!inside) return { ok: false, reason: 'Cet endroit est hors de la carte' }
  if (insideAny(place, WALLS)) return { ok: false, reason: steep }
  return { ok: true }
}

function checkTargetKind(state: GameState, target: Target, armyId: number | null, solo: boolean): Check {
  switch (target.type) {
    case 'point':
      return checkGround(target, 'Aucune armée', solo ? 'Le dragon ne peut se poser sur ces montagnes' : undefined)
    case 'camp':
      return getCamp(state, target.camp) ? { ok: true } : { ok: false, reason: 'Ce camp n’est plus là' }
    case 'place':
      return getPlace(target.place) ? { ok: true } : { ok: false, reason: 'Ce lieu saint n’existe pas' }
    case 'band': {
      const band = getBand(state, target.band)
      if (!band) return { ok: false, reason: 'Cette bande n’est plus là' }
      if (band.victim && !band.victim.ally) {
        return { ok: false, reason: `Ce raid vise la cité ${of(playerName(band.victim.player))} : seule sa guilde peut l’aider` }
      }
      return { ok: true }
    }
    case 'node': {
      if (solo) return { ok: false, reason: 'Seul, le dragon ne récolte pas' }
      const node = getNode(state, target.node)
      if (!node) return { ok: false, reason: 'Ce gisement est épuisé' }
      if (node.takenBy) return { ok: false, reason: `L’armée ${of(playerName(node.takenBy))} récolte déjà ici` }
      const gatherer = nodeGatherer(state, target.node)
      if (gatherer && gatherer.id !== armyId) return { ok: false, reason: 'Une de tes armées récolte déjà ici' }
      return { ok: true }
    }
    case 'city':
      return armyId === null ? { ok: false, reason: 'Ton armée est déjà à la cité' } : { ok: true }
  }
}

/** Vérifie une sélection de troupes prises dans la cité. */
export function checkSelection(state: GameState, troops: Army): Check {
  if (UNIT_IDS.some((id) => !Number.isInteger(troops[id]) || troops[id] < 0)) {
    return { ok: false, reason: 'Nombre de troupes invalide' }
  }
  if (armySize(troops) === 0) return { ok: false, reason: 'Choisis au moins une troupe' }
  if (UNIT_IDS.some((id) => troops[id] > state.troops[id])) {
    return { ok: false, reason: 'Tu n’as pas autant de troupes' }
  }
  return { ok: true }
}

/** Une nouvelle armée peut-elle sortir de la cité vers cette cible, quelles que soient ses troupes ? (`solo` : le dragon, seul.) */
export function checkMarchSlot(state: GameState, target: Target, solo = false): Check {
  const valid = checkTarget(state, target, null, solo)
  if (!valid.ok) return valid
  if (siegeOf(state)) return { ok: false, reason: BESIEGED }
  const max = maxArmies(state)
  if (soloArmies(state).length >= max) {
    return { ok: false, reason: max === 1 ? 'Ton armée est déjà dehors' : `Tes ${max} armées sont déjà dehors` }
  }
  return { ok: true }
}

/** Le héros choisi peut-il mener une nouvelle armée ? (null : l'armée part sans héros.) */
export function checkHero(state: GameState, hero: HeroId | null): Check {
  if (hero === null) return { ok: true }
  if (!getHero(state, hero)) return { ok: false, reason: 'Recrute d’abord ce héros' }
  if (heroArmy(state, hero)) return { ok: false, reason: `${getHeroDef(hero).name} mène déjà une armée` }
  return { ok: true }
}

export function checkMarch(state: GameState, target: Target, troops: Army, hero: HeroId | null = null, dragon = false): Check {
  // Le dragon, seul : ni troupes, ni héros, ni commandement à vérifier.
  const solo = hero === null && soloDragon({ troops, dragon })
  const slot = checkMarchSlot(state, target, solo)
  if (!slot.ok) return slot
  if (solo) return checkSoloDragon(state)
  const selection = checkSelection(state, troops)
  if (!selection.ok) return selection
  const leader = checkHero(state, hero)
  if (!leader.ok) return leader
  const command = checkCommand(state, hero, troops)
  if (!command.ok) return command
  return dragon ? checkDragon(state) : { ok: true }
}

/**
 * Une armée revient dans le monde (elle quitte sa garnison, ou sa marche de guerre s'achève), peut-être loin de la
 * cité : bandes, gisements et camps viendront autour d'elle, comme quand une armée sort.
 */
export function wakeSpawns(state: GameState, at: number): GameState {
  return {
    ...state,
    nextBandAt: state.nextBandAt ?? at + BAND_SPAWN_SECONDS * SECOND,
    nextNodeAt: state.nextNodeAt ?? at + NODE_SPAWN_SECONDS * SECOND,
    nextCampAt: state.nextCampAt ?? at + CAMP_SPAWN_SECONDS * SECOND,
  }
}

/**
 * Un ordre possible pour cette armée ? Pendant une mêlée, elle peut se tourner vers un autre
 * adversaire de la mêlée, s'il reste une place autour de lui ; mais pas vers celui qu'elle frappe déjà
 * (elle battrait en retraite pour aussitôt reprendre le même combat, ses blessés remis sur pied).
 */
export function checkOrder(state: GameState, armyId: number, target: Target): Check {
  const army = getArmy(state, armyId)
  if (!army) return { ok: false, reason: 'Cette armée n’est plus dehors' }
  // Arrivée aux portes d'une autre cité (ou au poste qu'elle attaque), elle ne peut plus reculer : la bataille se joue.
  if (army.war && state.updatedAt >= army.war.arriveAt) {
    return { ok: false, reason: `Ton armée se bat contre ${warGoalText(army.war)}` }
  }
  // Aux prises avec l'armée d'un autre joueur, tout ordre est une retraite.
  if (army.duel) {
    const open = checkWithdraw(army.duel, state.updatedAt)
    if (!open.ok) return open
  }
  const fighting = armyBattle(state, armyId)
  const ref = targetRef(target)
  if (fighting && ref !== null) {
    if (fighting.ally.target === ref) return { ok: false, reason: 'Ton armée combat déjà cette cible' }
    const foe = fighting.battle.foes.find((f) => f.ref === ref)
    if (foe) {
      const free = attackersOf(fighting.battle, foe.ref).length < MAX_ATTACKERS
      return free ? { ok: true } : { ok: false, reason: `Plus de place autour de cette cible : ${MAX_ATTACKERS} troupes la frappent déjà` }
    }
  }
  return checkTarget(state, target, armyId, soloDragon(army))
}

/**
 * Ces étapes peuvent-elles suivre l'ordre en cours de cette armée ? (Elles remplacent son plan.) Une étape déjà dans son
 * plan est toujours acceptée, même si sa cible a disparu depuis : l'armée la sautera. Aucun chemin n'est vérifié : une
 * porte fermée aujourd'hui peut s'ouvrir d'ici là.
 */
export function checkPlan(state: GameState, armyId: number, steps: Target[]): Check {
  const army = getArmy(state, armyId)
  if (!army) return { ok: false, reason: 'Cette armée n’est plus dehors' }
  if (army.duel) return { ok: false, reason: 'Elle se bat : attends la fin, ou fais-la battre en retraite' }
  if (army.war || army.post || army.rally) return { ok: false, reason: 'Rappelle d’abord cette armée pour lui donner un plan' }
  if (steps.length > PLAN_MAX_STEPS) return { ok: false, reason: `Un plan compte au plus ${PLAN_MAX_STEPS} étapes` }
  // L'armée qui rentre laisse ce retour pour suivre son plan (setPlan).
  const before: Target[] = army.order && army.order.type !== 'city' ? [army.order] : []
  for (const step of steps) {
    const last = before.at(-1)
    if (last?.type === 'city') return { ok: false, reason: 'Le retour à la cité termine le plan' }
    // Un camp, une bande ou un gisement ne sert qu'une fois ; un lieu saint, autant de fois qu'il a de compagnies.
    const once = step.type === 'camp' || step.type === 'band' || step.type === 'node'
    const again = once ? before.some((other) => sameTarget(other, step)) : step.type === 'point' && last && sameTarget(last, step)
    if (again) return { ok: false, reason: 'Cette étape est déjà dans le plan' }
    before.push(step)
    if (army.plan.some((known) => sameTarget(known, step))) continue
    const kind = checkTargetKind(state, step, armyId, soloDragon(army))
    if (!kind.ok) return kind
  }
  return { ok: true }
}

/**
 * Les bandes qui patrouillent près du chemin de `from` à `to` : l'armée risque d'y être attaquée.
 * Un raid compte quand il se trouve en ce moment près de ce chemin.
 */
export function bandsNearPath(state: GameState, from: Point, to: Point, except?: Target, flying = false): Band[] {
  const center = (band: Band) => (band.raid || band.chase ? bandPosition(band, state.updatedAt) : band.home)
  // Une bande en patrouille voit passer l'armée, et la prend en chasse ; un chef attaque qui l'approche.
  const reach = (band: Band) =>
    band.still ? aggroRadius(band.level) : PATROL_RADIUS + (canChase(band) ? sightRadius(band.level) : aggroRadius(band.level))
  const route = routeBetween(state, from, to, flying) ?? [from, to]
  const near = (band: Band) => route.some((point, i) => i > 0 && distanceToSegment(center(band), route[i - 1], point) <= reach(band))
  return state.bands
    .filter((band) => !band.victim && !bossOf(band.kind) && !(except?.type === 'band' && except.band === band.id))
    .filter(near)
    .sort((a, b) => distance(from, center(a)) - distance(from, center(b)))
}

/** Le bouton « Terminer » du mode d'essai : y a-t-il quelque chose à achever ? */
export function checkFinish(state: GameState): Check {
  if (!state.trial) return { ok: false, reason: 'Seulement en mode d’essai' }
  const busy =
    state.constructions.length > 0 ||
    state.trainings.length > 0 ||
    state.research !== null ||
    state.crafting !== null ||
    state.healing !== null ||
    BUILDINGS.some(({ id }) => repairOf(state, id) !== null) ||
    repairOf(state, 'garrison') !== null ||
    state.dragon?.stage === 'hatching'
  return busy ? { ok: true } : { ok: false, reason: 'Rien n’est en cours' }
}

// --- Le monde, seconde par seconde ---

/**
 * Un pas du monde, à l'instant `at` : d'abord les batailles (une manche quand c'est l'heure), puis
 * les armées (elles marchent, récoltent ou arrivent), puis les bandes lancées à leur poursuite ; une
 * bande au contact d'une armée l'attaque, les bandes repèrent les armées qu'elles voient, et enfin celles
 * des alentours d'une bataille accourent aider les leurs.
 */
export function worldTick(state: GameState, at: number): GameState {
  let next: GameState = { ...state, tickedAt: at }
  for (const battle of state.battles) {
    if (at >= battle.startedAt + (battle.round + 1) * ROUND) next = playRound(next, battle.id, at)
  }
  for (const army of state.armies) next = stepArmy(next, army.id, at)
  // Les armées dissipent la brume autour d'elles, là où elles passent.
  next = revealAroundArmies(next)
  // Une armée qui approche d'un grand campement encore vide le réveille, bien avant d'y entrer.
  next = wakeEncampments(next, at)
  next = stepChases(next, at)
  return callHelp(spotArmies(checkAggro(openGate(next), at), at), at)
}

/**
 * Rien ne peut arriver dehors : aucune bataille, aucune bande lancée à une poursuite, et chaque armée
 * attend sur place, hors de vue des bandes. Le monde n'a alors pas besoin d'avancer seconde par
 * seconde. (Un raid arrive à la cité à une heure connue d'avance : sans armée dehors pour le croiser,
 * il n'a pas besoin de ces pas.)
 */
export function worldIsQuiet(state: GameState): boolean {
  if (state.battles.length > 0) return false
  // Une bande qui poursuit une armée, ou qui regagne sa ronde, avance à chaque pas.
  if (state.bands.some((band) => band.chase !== null)) return false
  // Une armée en marche sur une autre cité n'a pas besoin de ces pas : sa place se lit sur son chemin, à l'heure.
  const armies = fieldArmies(state)
  if (armies.length === 0) return true
  // Un raid en marche peut croiser une armée, même immobile.
  if (state.bands.some((band) => band.raid && !band.victim)) return false
  const towers = towersByEncampment(state)
  return armies.every(
    (army) => (army.status === 'idle' || army.rest !== null) && state.bands.every((band) => !threatens(state, band, army, towers)),
  )
}

/** Les armées dans le monde voient autour d'elles (ARMY_SIGHT) : la brume s'y lève. */
function revealAroundArmies(state: GameState): GameState {
  let explored = state.explored
  for (const army of fieldArmies(state)) explored = reveal(explored, army.position, ARMY_SIGHT)
  return explored === state.explored ? state : { ...state, explored }
}

/**
 * Cette bande pourra-t-elle s'en prendre à cette armée qui attend sur place : la voir en passant sur
 * sa ronde, l'atteindre s'il s'agit d'un chef, ou accourir à l'alerte de la tour de guet de son
 * campement (`towers` : les tours qui tiennent, par campement) ? Sinon, rien ne se passera entre elles
 * tant que personne ne donne d'ordre.
 */
function threatens(state: GameState, band: Band, army: FieldArmy, towers: Map<EncampmentId | null, Band>): boolean {
  if (army.fought.includes(band.id) || band.taken || band.victim || atGates(state, army)) return false
  const hunts = canChase(band) && !army.escaped.includes(band.id)
  const tower = band.encampment === null ? undefined : towers.get(band.encampment)
  if (hunts && tower && towerSees(state, tower, army.position)) return true
  const radius = hunts ? sightRadius(band.level) : aggroRadius(band.level)
  // Un boss ne s'en prend à personne : il attend qu'on l'attaque.
  if (bossOf(band.kind)) return false
  if (band.still) return distance(band.home, army.position) <= radius && inSight(state, band.home, army.position)
  return patrolSees(state, band.home, army.position, radius)
}

/**
 * Une bande qui fait sa ronde autour de `home` passera-t-elle à moins de `radius` de `point`, sans
 * montagne entre eux ? (On essaie les endroits de sa ronde tous les quelques pas.)
 */
function patrolSees(state: GameState, home: Point, point: Point, radius: number): boolean {
  if (patrolDistance(home, point) > radius) return false
  const loop = patrolLoop(home)
  return loop.some((from, i) => {
    const to = loop[(i + 1) % loop.length]
    const steps = Math.ceil(distance(from, to) / 4)
    for (let s = 0; s < steps; s++) {
      const spot = along(from, to, s / steps)
      if (distance(spot, point) <= radius && inSight(state, spot, point)) return true
    }
    return false
  })
}

/** Une armée avance d'un pas vers son but, récolte, ou arrive. */
function stepArmy(state: GameState, id: number, at: number): GameState {
  const army = getArmy(state, id)
  // Une armée en marche sur une autre cité (ou vers sa garnison) suit son chemin à l'heure dite (armyPosition) : rien ne l'arrête.
  if (!army || !inWorld(army) || army.status === 'fighting' || army.status === 'idle' || army.rest) return state
  if (army.status === 'gathering') return gather(state, army, at)

  const order = army.order
  const destination = order && targetPosition(state, order, at)
  // Plus d'ordre, ou la cible a disparu (bande vaincue, gisement épuisé) : l'armée passe à la suite de son plan, ou s'arrête là.
  if (!order || !destination) return updateArmy(state, nextStep(state, army))

  // Une bande visée : l'armée l'attaque dès qu'elle est à portée (et pas derrière une montagne), en
  // rejoignant la mêlée si la bande se bat déjà ; s'il n'y a plus de place autour d'elle, elle attend.
  if (order.type === 'band') {
    const band = getBand(state, order.band)
    if (band && distance(army.position, destination) <= aggroRadius(band.level) && inSight(state, army.position, destination)) {
      return engage(state, armyRef(army.id), bandRef(band.id), at)
    }
  }
  // L'armée suit son chemin, en contournant les montagnes (le dragon seul les survole). Si plus rien n'y mène, elle passe à la suite.
  const route = routeBetween(state, army.position, destination, soloDragon(army))
  if (!route) return updateArmy(state, nextStep(state, army))
  const step = armySpeed(state, army) * WORLD_TICK_SECONDS
  const arrives = routeLength(route) <= step
  const to = arrives ? { ...destination } : walk(route, step)
  // Un piège caché sur ce bout de chemin ?
  const trapped = springTrap(state, army, to, at)
  if (!trapped.army) return trapped.state
  const moved = updateArmy(trapped.state, { ...trapped.army, position: to })
  return arrives ? arrive(moved, army.id, at) : moved
}

/** L'armée arrive au bout de son chemin. */
function arrive(state: GameState, id: number, at: number): GameState {
  const army = getArmy(state, id)
  if (!army?.order) return state
  switch (army.order.type) {
    case 'city':
      return disband(state, army, at)
    case 'camp': {
      // D'autres armées l'ont vaincu entre-temps : il n'y a plus personne à combattre. Sinon, elle l'attaque
      // (avec les armées qui l'attaquent déjà) ; s'il n'y a plus de place autour du camp, elle attend.
      const camp = getCamp(state, army.order.camp)
      if (!camp) return updateArmy(state, nextStep(state, army))
      return engage(state, armyRef(army.id), campRef(camp.id), at)
    }
    case 'place':
      // Une compagnie de gardiens l'attend toujours : vaincue, une autre la remplace à la bataille suivante.
      return engage(state, armyRef(army.id), placeRef(army.order.place), at)
    case 'node': {
      const node = getNode(state, army.order.node)
      if (!node) return updateArmy(state, nextStep(state, army))
      // Un autre joueur est arrivé le premier.
      if (node.takenBy) return updateArmy(state, outrunAt(state, army, node, node.takenBy, at))
      return updateArmy(state, { ...army, status: 'gathering' })
    }
    case 'band':
    case 'point':
      return updateArmy(state, nextStep(state, army))
  }
}

/**
 * L'armée rentre : ses troupes retrouvent la cité (ses lanceurs de sorts partagent leur mana avec ceux
 * de la garnison), l'hôpital accueille ses blessés, et ce qu'elle porte rejoint les réserves.
 */
function disband(state: GameState, army: FieldArmy, at: number): GameState {
  const home = {
    ...admitWounded(removeArmy(state, army.id), army.wounded),
    troops: addArmies(state.troops, army.troops),
    garrisonMana: mergeMana(state.garrisonMana, state.troops, army.mana, army.troops, at),
    // (Ce qui reste de ses bandages et de ses provisions retourne aux réserves.)
    resources: addResources(addResources(state.resources, army.load), leftovers(army.supplies)),
  }
  // La clef d'un grand campement ne sert qu'à sa porte : rapportée à la cité, elle retourne à son gardien.
  return returnKeys(home, army.keys, at)
}

/**
 * Une seconde de récolte : chaque troupe ramasse un peu. Quand l'armée ne peut plus rien porter,
 * ou que le gisement est épuisé, elle passe à la suite de son plan, ou rentre d'elle-même à la cité.
 */
function gather(state: GameState, army: FieldArmy, at: number): GameState {
  const node = army.order?.type === 'node' ? getNode(state, army.order.node) : undefined
  if (!node) return updateArmy(state, nextStep(state, army))
  // Avec la Veine mère, elle rapporte plus que ce qu'elle prend au gisement, et s'en charge d'autant plus.
  const more = gatherYield(state)
  const room = armyCapacity(state, army) * more - loadSize(army.load)
  const rate = gatherRate(state, army.troops, node.resource, army.hero) * WORLD_TICK_SECONDS
  const taken = Math.max(0, Math.min(rate, room / more, node.remaining))
  const amount = taken * more
  const remaining = node.remaining - taken
  const load = { ...army.load, [node.resource]: (army.load[node.resource] ?? 0) + amount }
  const exhausted = remaining <= 1e-9
  // Un gisement entier rapporte 10 points aux défis et aux contrats, quel que soit son niveau.
  const points = (taken / (node.sprung ?? nodeAmount(node.resource, node.level))) * 10
  const common = state.commonNodes && node.sprung === undefined
  const harvested = common ? { ...state.harvested, [node.id]: (state.harvested[node.id] ?? 0) + taken } : state.harvested
  const stats = { ...state.stats, gathered: state.stats.gathered + amount }
  const counted = recordActivity({ ...state, stats, harvested }, 'gather', points, at)
  const next = exhausted ? removeNode(counted, node.id, at) : updateNode(counted, { ...node, remaining })
  const done = exhausted || room - amount <= 1e-9
  const loaded = { ...army, load }
  if (!done) return updateArmy(next, loaded)
  // Son plan continue, s'il lui reste des étapes ; sinon, elle rentre.
  return updateArmy(next, army.plan.length > 0 ? nextStep(next, loaded) : { ...loaded, order: { type: 'city' }, status: 'marching' })
}

/**
 * Une bande attaque toute armée qui entre dans sa zone d'aggro (ou qu'elle a rattrapée), sauf celles
 * qu'elle a déjà combattues ; si l'armée se bat déjà, la bande rejoint la mêlée, tant qu'il reste une
 * place autour de l'armée. L'armée qui marchait sur cette bande l'attaque elle-même : ce n'est pas une
 * embuscade.
 */
function checkAggro(state: GameState, at: number): GameState {
  let next = state
  for (const { id } of fieldArmies(state)) {
    for (const { id: bandId } of state.bands) {
      const army = getArmy(next, id)
      const band = getBand(next, bandId)
      if (!army) break
      if (!band || bandFighting(next, band.id) || army.fought.includes(band.id)) continue
      const position = bandPosition(band, at)
      if (distance(army.position, position) > aggroRadius(band.level) || !inSight(next, position, army.position)) continue
      const targeted = army.status !== 'fighting' && army.order?.type === 'band' && army.order.band === band.id
      // (Elle se regroupe, ou a affaire à un autre joueur ; un raid n'en veut qu'à la cité qu'il vise, et à ses armées ; ou
      // l'armée est à l'abri, aux portes de la cité.)
      if ((regrouping(band, at) || band.taken || band.victim || bossOf(band.kind) || (!band.raid && atGates(next, army))) && !targeted)
        continue
      next = targeted ? engage(next, armyRef(id), bandRef(band.id), at) : engage(next, bandRef(band.id), armyRef(id), at, true)
    }
  }
  return next
}

/** En ligne, les bandes rôdent plus près des cités : chacune protège ses armées à ses portes (GATE_SHELTER). */
function atGates(state: GameState, army: FieldArmy): boolean {
  return state.commonMonsters && distance(army.position, state.city) < GATE_SHELTER
}

// --- Les poursuites ---

/** Jusqu'où voit une bande en patrouille de ce niveau : plus loin que sa zone d'aggro. */
export function sightRadius(level: number): number {
  return aggroRadius(level) * BAND_SIGHT_FACTOR
}

/** Les tours de guet des grands campements, tant qu'elles tiennent. */
export function watchtowers(state: GameState): Band[] {
  return state.bands.filter((band) => band.kind === 'watchtower' && band.encampment !== null)
}

/** La tour de guet de chaque grand campement, tant qu'elle tient. */
function towersByEncampment(state: GameState): Map<EncampmentId | null, Band> {
  return new Map(watchtowers(state).map((tower) => [tower.encampment, tower]))
}

/** La tour de guet voit-elle cet endroit ? */
function towerSees(state: GameState, tower: Band, point: Point): boolean {
  return distance(tower.home, point) <= WATCH_RADIUS && inSight(state, tower.home, point)
}

/**
 * Les bandes en patrouille prennent en chasse la plus proche des armées qu'elles voient, même en plein
 * combat (elles rejoignent alors la mêlée) ; et tant que la tour de guet d'un grand campement tient,
 * les patrouilles de ce campement accourent vers les armées qu'elle voit. Une bande ne poursuit ni une
 * armée qu'elle a combattue sans vainqueur, ni une armée qui l'a semée. Celle qui regagne sa ronde peut repartir en
 * chasse, sauf si elle est déjà au bout de sa laisse.
 */
function spotArmies(state: GameState, at: number): GameState {
  // Les armées que voit la tour de guet de chaque campement.
  const watched = new Map<EncampmentId | null, number[]>()
  for (const tower of watchtowers(state)) {
    watched.set(
      tower.encampment,
      fieldArmies(state)
        .filter((army) => towerSees(state, tower, army.position))
        .map((army) => army.id),
    )
  }
  let next = state
  for (const { id } of state.bands) {
    const band = getBand(next, id)
    if (!band || !canChase(band) || (band.chase && band.chase.army !== null) || bandFighting(next, band.id)) continue
    const position = bandPosition(band, at)
    if (regrouping(band, at) || (band.chase && distance(band.home, position) > CHASE_LEASH)) continue
    let prey: FieldArmy | undefined
    for (const army of fieldArmies(next)) {
      if (army.fought.includes(band.id) || army.escaped.includes(band.id) || atGates(next, army)) continue
      const alerted = band.encampment !== null && (watched.get(band.encampment)?.includes(army.id) ?? false)
      const gap = distance(position, army.position)
      const seen = gap <= sightRadius(band.level) && inSight(next, position, army.position)
      if ((seen || alerted) && (!prey || gap < distance(position, prey.position))) prey = army
    }
    // Elle quitte sa ronde, qu'elle reprendra là où elle l'a laissée.
    if (prey) next = updateBand(next, { ...band, phase: bandPhase(band, at), since: null, chase: { army: prey.id, position } })
  }
  return next
}

// --- Le secours entre bandes ---

/** Cette bande viendrait-elle aider les siens dans une mêlée à cet endroit ? En patrouille, assez près, sans montagne entre eux. */
function hearsFight(state: GameState, band: Band, place: Point, at: number): boolean {
  if (!canChase(band) || band.encampment !== null || band.chase !== null || bandFighting(state, band.id) || regrouping(band, at))
    return false
  const position = bandPosition(band, at)
  return distance(position, place) <= HELP_RADIUS && inSight(state, position, place)
}

/** Combien de bandes, au plus, accourent dans une mêlée où se battent autant de tes armées ? */
export function maxHelpers(state: GameState, armies: number): number {
  const castle = state.levels.castle
  if (castle < HELP_CASTLE_LEVEL) return 0
  return Math.max(0, castle < HELP_ALONE_CASTLE_LEVEL ? armies - 1 : armies)
}

/** Les bandes qui pourraient accourir si l'on attaquait cette cible maintenant, de la plus proche à la plus lointaine. */
export function helpersNear(state: GameState, target: Target, at = state.updatedAt): Band[] {
  const place = targetPosition(state, target, at)
  if (!place || maxHelpers(state, MAX_ATTACKERS) === 0) return []
  const band = target.type === 'band' ? getBand(state, target.band) : undefined
  if (target.type !== 'camp' && (!band || band.encampment !== null || bossOf(band.kind))) return []
  return state.bands
    .filter((other) => other.id !== band?.id && hearsFight(state, other, place, at))
    .sort((a, b) => distance(place, bandPosition(a, at)) - distance(place, bandPosition(b, at)) || a.id - b.id)
}

/**
 * Une bande, un raid ou un camp se bat contre tes armées : les bandes des alentours accourent, les plus proches
 * d'abord, dans la limite de maxHelpers pour toute la bataille (une bande tombée n'est pas remplacée). Elles rejoignent
 * la mêlée en arrivant (voir checkAggro). Pas pendant un siège : les raids s'y suffisent, et la cité n'a ni flancs ni dos.
 */
function callHelp(state: GameState, at: number): GameState {
  let next = state
  for (const battle of state.battles) {
    if (battle === siegeOf(state)) continue
    // (Contre un boss, personne n'accourt : il effraie aussi les monstres.)
    const calls = battle.foes.some((foe) => {
      const band = foe.band === null ? undefined : getBand(state, foe.band)
      return foe.camp !== null || (band?.encampment === null && !bossOf(band.kind))
    })
    const armies = battle.allies.flatMap((ally) => (ally.army === null ? [] : (getArmy(state, ally.army) ?? [])))
    const room = maxHelpers(state, armies.length) - (battle.helpers ?? 0)
    if (!calls || room <= 0) continue
    const called = next.bands
      .flatMap((band) => {
        const prey = nearestPrey(band, bandPosition(band, at), armies)
        return prey && hearsFight(next, band, prey.position, at) ? [{ band, prey, position: bandPosition(band, at) }] : []
      })
      .sort((a, b) => distance(a.position, a.prey.position) - distance(b.position, b.prey.position) || a.band.id - b.band.id)
      .slice(0, room)
    if (called.length === 0) continue
    for (const { band, prey, position } of called) {
      next = updateBand(next, { ...band, phase: bandPhase(band, at), since: null, chase: { army: prey.id, position, help: battle.id } })
    }
    next = updateBattle(next, { ...battle, helpers: (battle.helpers ?? 0) + called.length })
  }
  return next
}

/** L'armée la plus proche de cette bande, parmi celles qu'elle peut encore attaquer. */
function nearestPrey(band: Band, position: Point, armies: FieldArmy[]): FieldArmy | undefined {
  return armies
    .filter((army) => !army.fought.includes(band.id))
    .reduce<FieldArmy | undefined>(
      (best, army) => (!best || distance(position, army.position) < distance(position, best.position) ? army : best),
      undefined,
    )
}

/**
 * Une bande qui court aider les siens va vers l'armée la plus proche de leur mêlée. La bataille finie avant qu'elle
 * n'arrive, elle poursuit cette armée si elle la voit ; sinon, elle regagne sa ronde.
 */
function helpChase(state: GameState, band: Band, chase: Chase): Chase {
  const battle = state.battles.find((other) => other.id === chase.help)
  const armies = battle?.allies.flatMap((ally) => (ally.army === null ? [] : (getArmy(state, ally.army) ?? []))) ?? []
  const prey = nearestPrey(band, chase.position, armies)
  if (prey) return { ...chase, army: prey.id }
  const army = chase.army === null ? undefined : getArmy(state, chase.army)
  const seen = army && distance(chase.position, army.position) <= sightRadius(band.level) && inSight(state, chase.position, army.position)
  return { army: seen ? army.id : null, position: chase.position }
}

/**
 * Les bandes qui ont quitté leur ronde avancent d'un pas : vers l'armée qu'elles poursuivent (elles
 * l'attaquent en l'atteignant : voir checkAggro), ou vers leur ronde, qu'elles reprennent en y arrivant.
 */
function stepChases(state: GameState, at: number): GameState {
  let next = state
  for (const { id } of state.bands) {
    const band = getBand(next, id)
    if (!band?.chase || bandFighting(next, band.id) || regrouping(band, at)) continue
    const chase = band.chase.help === undefined ? band.chase : helpChase(next, band, band.chase)
    next = stepChase(next, band, chase, at)
  }
  return next
}

/**
 * Un pas de poursuite. La bande renonce quand elle s'est trop éloignée de son repaire, quand aucun
 * chemin ne mène plus à l'armée, ou quand l'armée a quitté la carte (rentrée à la cité, ou anéantie).
 */
function stepChase(state: GameState, band: Band, chase: Chase, at: number): GameState {
  const step = CHASE_SPEED * WORLD_TICK_SECONDS
  if (chase.army !== null) {
    const army = getArmy(state, chase.army)
    // Partie sur une autre cité, l'armée est hors d'atteinte : la bande renonce.
    if (!army || !inWorld(army) || army.fought.includes(band.id) || atGates(state, army)) return giveUp(state, band, chase, undefined)
    // Elle l'a rattrapée : elle attaque (ou attend que l'armée ait fini le combat qu'elle livre).
    if (distance(chase.position, army.position) <= aggroRadius(band.level) && inSight(state, chase.position, army.position)) {
      return state
    }
    // Au secours des siens, elle court sans laisse : la mêlée ne bouge pas.
    const lost = chase.help === undefined && distance(band.home, chase.position) > CHASE_LEASH
    const route = lost ? null : routeBetween(state, chase.position, army.position)
    if (!route) return giveUp(state, band, chase, army)
    return updateBand(state, { ...band, chase: { ...chase, position: walk(route, step) } })
  }
  // De retour sur sa ronde, là où elle l'avait quittée : elle reprend sa patrouille.
  const back = bandPosition({ ...band, chase: null }, at)
  const route = routeBetween(state, chase.position, back)
  if (!route || routeLength(route) <= step) return updateBand(state, { ...band, chase: null, since: at })
  return updateBand(state, { ...band, chase: { ...chase, position: walk(route, step) } })
}

/** La bande renonce : elle regagne sa ronde, et l'armée qui l'a semée n'a plus à craindre sa poursuite. */
function giveUp(state: GameState, band: Band, chase: Chase, army: FieldArmy | undefined): GameState {
  const next = updateBand(state, { ...band, chase: { army: null, position: chase.position } })
  return army && !army.escaped.includes(band.id) ? updateArmy(next, { ...army, escaped: [...army.escaped, band.id] }) : next
}

/**
 * Les bandes trop loin du joueur disparaissent : celles qui font leur ronde hors de toute zone
 * d'activité (d'au moins ACTIVITY_MARGIN), sans se battre, ni poursuivre une armée, ni être visées.
 */
function despawnBands(state: GameState, areas: ActivityArea[]): GameState {
  const gone = state.bands.filter(
    (band) =>
      isPatrol(band) &&
      band.chase === null &&
      !inActivity(areas, band.home, ACTIVITY_MARGIN) &&
      !bandFighting(state, band.id) &&
      !isAimed(state, { type: 'band', band: band.id }),
  )
  return gone.length === 0 ? state : { ...state, bands: state.bands.filter((band) => !gone.includes(band)) }
}

/**
 * Une nouvelle bande s'installe sur un repaire libre, tiré au sort, dans la zone d'activité qui a le
 * plus de place (d'abord, les grands campements tout proches se peuplent, et les bandes qui se sont
 * trop éloignées du joueur disparaissent). Son niveau est proche de celui de l'endroit (levelAround, dans
 * les limites de sa zone) : il dit sa force et son palier, et sa sorte est tirée parmi celles de ce palier et de ce
 * niveau. Elle ne s'installe jamais assez près d'une armée pour l'attaquer aussitôt. Tant qu'une zone a
 * de la place, ou qu'une armée est dehors (elle peut s'éloigner), une autre viendra plus tard.
 */
export function spawnBand(state: GameState, at: number): GameState {
  // En ligne, les bandes et les camps sont ceux du serveur : aucun n'apparaît dans la partie elle-même.
  if (state.commonMonsters) return { ...state, nextBandAt: null }
  const areas = activityAreas(state)
  let next = despawnBands(wakeEncampments(state, at), areas)
  const current = next
  // Quel que soit le niveau de la bande qui s'y installera.
  const radius = sightRadius(MAX_BAND_LEVEL)
  const freeIn = (area: ActivityArea) =>
    spotsIn(current, area, bandSpotsNear).filter((spot) => {
      if (current.bands.some((band) => distance(band.home, spot) < 1)) return false
      // Sa ronde ne passe pas sur un camp.
      if (nearCampOf(current, spot)) return false
      // De sa ronde, elle ne voit pas les portes de la cité : une armée qui sort n'est pas aussitôt prise en chasse.
      if (patrolDistance(spot, current.city) <= radius) return false
      return fieldArmies(current).every((army) => patrolDistance(spot, army.position) > radius)
    })
  const free =
    byRoom(
      areas,
      (area) => patrolsIn(current, area),
      (area) => area.bands,
    )
      .map(freeIn)
      .find((spots) => spots.length > 0) ?? []
  if (free.length > 0) {
    const { values, seed } = draws(current.seed, 5)
    const home = free[Math.floor(values[0] * free.length)]
    // Un niveau proche de celui de l'endroit, qui dit sa force, son palier et son niveau dans ce palier.
    const seen = levelAround(home, values[1])
    const { tier, level } = bandTierLevel(seen)
    const kinds = BAND_KINDS.filter((kind) => kind.tier === tier && kind.minLevel <= level)
    let kind = kinds[Math.floor(values[2] * kinds.length)].id
    // Pendant une invasion, une bande sur deux est un envahisseur, d'une sorte de son thème s'il y en a une à ce palier.
    let nextSeed = seed
    let invader: BandInvasion | null = null
    const invasion = invasionAt(at)
    if (invasion) {
      const extra = draws(seed, 2)
      nextSeed = extra.seed
      if (extra.values[0] < INVASION_SHARE) {
        const themed = kinds.filter((k) => invasion.theme.kinds.includes(k.id))
        const pool = themed.length > 0 ? themed : kinds
        kind = pool[Math.floor(extra.values[1] * pool.length)].id
        invader = { id: invasion.id, theme: invasion.theme.id, endsAt: invasion.endsAt }
      }
    }
    const band: Band = {
      ...newBand(current.nextId, kind, level, home, bandMonsters(kind, level), bandGrowth(seen), at),
      phase: values[3] * patrolOf(home).length,
      direction: values[4] < 0.5 ? 1 : -1,
      invasion: invader,
    }
    next = { ...current, bands: [...current.bands, band], seed: nextSeed, nextId: current.nextId + 1 }
  }
  const room = areas.some((area) => area.bands > patrolsIn(next, area))
  return { ...next, nextBandAt: room || fieldArmies(next).length > 0 ? at + BAND_SPAWN_SECONDS * SECOND : null }
}

// --- Les grands campements ---

/**
 * Un grand campement se repeuple : ses patrouilles et ses chefs reviennent au complet, à leur place, sa
 * porte se referme, ses pièges sont tendus à nouveau, et sa clef retourne à son gardien. Une bande du
 * campement en pleine bataille la finit d'abord (elle garde sa place jusqu'au repeuplement suivant).
 */
export function resetEncampment(state: GameState, id: EncampmentId, at: number): GameState {
  const fighting = state.bands.filter((band) => band.encampment === id && bandFighting(state, band.id))
  let next: GameState = {
    ...state,
    bands: state.bands.filter((band) => band.encampment !== id || fighting.includes(band)),
    armies: state.armies.map((army) => (army.keys.includes(id) ? { ...army, keys: army.keys.filter((key) => key !== id) } : army)),
    encampments: { ...state.encampments, [id]: { resetAt: at + CAMP_RESPAWN_SECONDS * SECOND, gateOpen: false, sprung: [] } },
  }
  for (const def of getEncampment(id).bands) {
    if (!fighting.some((band) => distance(band.home, def.home) < 1)) next = placeEncampmentBand(next, id, def, at)
  }
  return next
}

/**
 * Une armée qui porte la clef d'un grand campement arrive au seuil de sa porte : la porte s'ouvre,
 * jusqu'au prochain repeuplement, et la clef a servi.
 */
function openGate(state: GameState): GameState {
  let next = state
  for (const { id: armyId } of fieldArmies(state)) {
    for (const id of getArmy(next, armyId)?.keys ?? []) {
      const army = getArmy(next, armyId)
      const camp = next.encampments[id]
      if (!army || !camp || distance(army.position, getEncampment(id).gateFront) > GATE_REACH) continue
      next = {
        ...updateArmy(next, { ...army, keys: army.keys.filter((key) => key !== id) }),
        encampments: { ...next.encampments, [id]: { ...camp, gateOpen: true } },
      }
    }
  }
  return next
}

/** La porte de ce grand campement est-elle ouverte ? (Pour l'affichage et les tests.) */
export function gateOpen(state: GameState, id: EncampmentId): boolean {
  return state.encampments[id]?.gateOpen ?? false
}

// --- Les gisements de ressources ---

/**
 * Les gisements trop loin du joueur disparaissent : ceux qui se trouvent hors de toute zone d'activité
 * (d'au moins ACTIVITY_MARGIN), sans qu'aucune armée ne les récolte ou ne s'y rende.
 */
function despawnNodes(state: GameState, areas: ActivityArea[]): GameState {
  const gone = state.nodes.filter(
    (node) => !inActivity(areas, node.position, ACTIVITY_MARGIN) && !isAimed(state, { type: 'node', node: node.id }),
  )
  return gone.length === 0 ? state : { ...state, nodes: state.nodes.filter((node) => !gone.includes(node)) }
}

/**
 * Un nouveau gisement apparaît sur un endroit libre, tiré au sort, avec une ressource tirée au sort,
 * dans la zone d'activité qui a le plus de place (d'abord, ceux qui se sont trop éloignés du joueur
 * disparaissent). Tant qu'une zone a de la place, ou qu'une armée est dehors, un autre viendra plus tard.
 */
export function spawnNode(state: GameState, at: number): GameState {
  // En ligne, les gisements sont ceux du serveur : aucun n'apparaît dans la partie elle-même.
  if (state.commonNodes) return { ...state, nextNodeAt: null }
  const areas = activityAreas(state)
  let next = despawnNodes(state, areas)
  const current = next
  const freeIn = (area: ActivityArea) =>
    spotsIn(current, area, nodeSpotsNear).filter(
      (spot) => !current.nodes.some((node) => distance(node.position, spot) < 1) && !nearCampOf(current, spot),
    )
  const free =
    byRoom(
      areas,
      (area) => nodesIn(current, area),
      (area) => area.nodes,
    )
      .map(freeIn)
      .find((spots) => spots.length > 0) ?? []
  if (free.length > 0) {
    const { values, seed } = draws(current.seed, 2)
    const position = free[Math.floor(values[0] * free.length)]
    const resource = nodeResource(position, values[1])
    const level = nodeLevelAt(position)
    const node: ResourceNode = {
      id: current.nextId,
      resource,
      level,
      position: { ...position },
      remaining: nodeAmount(resource, level),
      takenBy: null,
    }
    next = { ...current, nodes: [...current.nodes, node], seed, nextId: current.nextId + 1 }
  }
  const room = areas.some((area) => area.nodes > nodesIn(next, area))
  return { ...next, nextNodeAt: room || fieldArmies(next).length > 0 ? at + NODE_SPAWN_SECONDS * SECOND : null }
}

/**
 * La place du gisement qu'un sort fait pousser : celle, parmi les places des gisements de la carte (nodeSpotsNear), qui est
 * libre et la plus proche de la cité ; à l'écart des camps, et des gisements, même épuisés, communs à tous.
 */
function sproutSpot(state: GameState): Point | null {
  const free = (spot: Point) =>
    distance(spot, state.city) >= CITY_SPOT_CLEAR &&
    reachable(state, state.city, spot) &&
    !nearCampOf(state, spot) &&
    state.nodes.every((node) => distance(node.position, spot) >= SPROUT_CLEAR) &&
    commonSpotsNear(spot, SPROUT_CLEAR).length === 0
  for (const radius of [CITY_ACTIVITY_RADIUS / 2, CITY_ACTIVITY_RADIUS, CITY_ACTIVITY_RADIUS * 2]) {
    const spots = nodeSpotsNear(state.city, radius).filter(free)
    if (spots.length > 0) return spots.reduce((a, b) => (distance(b, state.city) < distance(a, state.city) ? b : a))
  }
  return null
}

/**
 * Le Chant de la sylve : un gisement pousse près de la cité, d'une des ressources du sort. Il n'est qu'à elle (`sprung`) :
 * le serveur, qui tient les gisements communs, ne le connaît pas, et les autres joueurs ne le voient pas.
 */
export function sproutNode(state: GameState, effect: Extract<SpellEffect, { kind: 'node' }>): GameState {
  const position = sproutSpot(state)
  if (!position) throw new Error('Aucune terre libre près de ta cité')
  const { values, seed } = draws(state.seed, 1)
  const resource = effect.resources[Math.floor(values[0] * effect.resources.length)]
  const amount = Math.max(nodeAmount(resource, 1), Math.round(productionPerHour(state)[resource] * effect.hours))
  const node: ResourceNode = {
    id: state.nextId,
    resource,
    level: nodeLevelAt(position),
    position: { ...position },
    remaining: amount,
    takenBy: null,
    sprung: amount,
  }
  return { ...state, nodes: [...state.nodes, node], seed, nextId: state.nextId + 1 }
}

/**
 * Un sort prend fin. Le gisement qu'il avait fait pousser se fane : une armée qui le récoltait passe à la suite de son
 * plan, ou rentre avec ce qu'elle porte.
 */
export function endSpell(state: GameState, id: SpellId): GameState {
  const next = { ...state, spells: state.spells.filter((active) => active.spell !== id) }
  if (getSpell(id).effect.kind !== 'node') return next
  const withered = state.nodes.filter((node) => node.sprung !== undefined).map((node) => node.id)
  const armies = state.armies.map((army): FieldArmy => {
    if (army.status !== 'gathering' || army.order?.type !== 'node' || !withered.includes(army.order.node)) return army
    return army.plan.length > 0 ? nextStep(state, army) : { ...army, order: { type: 'city' }, status: 'marching' }
  })
  return { ...next, armies, nodes: state.nodes.filter((node) => node.sprung === undefined) }
}

function updateNode(state: GameState, node: ResourceNode): GameState {
  return { ...state, nodes: state.nodes.map((n) => (n.id === node.id ? node : n)) }
}

/**
 * Un gisement épuisé disparaît, et un autre viendra le remplacer (NODE_SPAWN_SECONDS plus tard, si les
 * zones d'activité étaient pleines).
 */
function removeNode(state: GameState, id: number, at: number): GameState {
  // Un gisement poussé par un sort ne laisse de place à aucun autre (nodesIn) ; épuisé, son sort n'a plus rien à faire.
  if (getNode(state, id)?.sprung !== undefined) {
    const song = activeSpell(state, 'node')
    const nodes = state.nodes.filter((node) => node.id !== id)
    return { ...state, nodes, spells: state.spells.filter((active) => active !== song?.active) }
  }
  const full = activityAreas(state).every((area) => nodesIn(state, area) >= area.nodes)
  return {
    ...state,
    nodes: state.nodes.filter((node) => node.id !== id),
    nextNodeAt: full || state.nextNodeAt === null ? at + NODE_SPAWN_SECONDS * SECOND : state.nextNodeAt,
  }
}

// --- Les camps de monstres ---

/** Un camp est-il trop près de cet endroit (à moins de CAMP_SPOT_CLEAR) pour y poser un repaire ou un gisement ? */
function nearCampOf(state: GameState, point: Point): boolean {
  return state.camps.some((camp) => distance(camp.position, point) < CAMP_SPOT_CLEAR)
}

/**
 * Un nouveau camp s'installe sur une place libre, tirée au sort, dans la zone d'activité qui a le plus de
 * place : jamais trop près d'un autre camp, du repaire d'une bande, d'un gisement ou d'une armée. Sa sorte
 * est d'un niveau proche de celui de l'endroit, et dit sa force (campGrowth). Il reste ensuite jusqu'à ce qu'on le détruise, même loin du joueur. Tant qu'une zone a de
 * la place, ou qu'une armée est dehors, un autre viendra plus tard.
 */
export function spawnCamp(state: GameState, at: number): GameState {
  if (state.commonMonsters) return { ...state, nextCampAt: null }
  const areas = activityAreas(state)
  let next = state
  const current = next
  const freeIn = (area: ActivityArea) =>
    spotsIn(current, area, campSpotsNear).filter(
      (spot) =>
        !nearCampOf(current, spot) &&
        current.bands.every((band) => band.encampment !== null || distance(band.home, spot) >= CAMP_SPOT_CLEAR) &&
        // (Les places des gisements communs sont déjà à l'écart de celles des camps : commonSpotAt.)
        (current.commonNodes || current.nodes.every((node) => distance(node.position, spot) >= CAMP_SPOT_CLEAR)) &&
        fieldArmies(current).every((army) => distance(army.position, spot) >= CAMP_SPOT_CLEAR),
    )
  const free =
    byRoom(
      areas,
      (area) => campsIn(current, area),
      (area) => area.camps,
    )
      .map(freeIn)
      .find((spots) => spots.length > 0) ?? []
  if (free.length > 0) {
    const { values, seed } = draws(current.seed, 2)
    const position = free[Math.floor(values[0] * free.length)]
    const kind = campKindAt(position, values[1])
    const camp: Camp = {
      id: `camp-${current.nextId}`,
      kind,
      position: { ...position },
      growth: campGrowth(kind),
    }
    next = { ...current, camps: [...current.camps, camp], seed, nextId: current.nextId + 1 }
  }
  const room = areas.some((area) => area.camps > campsIn(next, area))
  return { ...next, nextCampAt: room || fieldArmies(next).length > 0 ? at + CAMP_SPAWN_SECONDS * SECOND : null }
}

// --- Renvoi de troupes ---

export function checkDismiss(state: GameState, troops: Army): Check {
  if (siegeOf(state)) return { ok: false, reason: BESIEGED }
  return checkSelection(state, troops)
}
