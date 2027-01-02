// Les batailles, des mêlées manche par manche : qui frappe qui, et de quel côté, le premier rang, les héros et le
// dragon, le moral, le butin, et la fin d'une bataille (un siège de la cité en est une).

import { counts, roundCap, shareRoom, statsOf, strike, total, type Stack, type StrikeResult } from './battle.ts'
import {
  SKILL_CAPS,
  ASSAULT_REWARD_HOURS,
  BATTLE_ROUND_SECONDS,
  DRAGON_BREATH_EVERY,
  DRAGON_SOLO_BOSS,
  DRAGON_SOLO_BOSS_FLOOR,
  DRAGON_SOLO_PRESENCE,
  DRAGON_BREATH_POWER,
  DRAGON_BREATH_TARGETS,
  DRAGON_FAMILY,
  DRAGON_STATS,
  ENCIRCLED_ATTACK_MALUS,
  ENCIRCLED_SIDES,
  FRONT_RANK,
  GOLEM,
  HERO_FALL_MORALE,
  HERO_PRESENCE,
  HUNT_POINTS,
  MAX_ATTACKERS,
  MAX_BATTLE_ROUNDS,
  MELEE_ROUND_LOSS,
  MAX_REPORTS,
  MONSTER_ATTACK_SCALE,
  MORALE_ENCIRCLED,
  MORALE_LOSS,
  MORALE_MAX,
  MORALE_REGAIN,
  MORALE_SHAKEN,
  MORALE_SHAKEN_MALUS,
  POISON_ROUNDS,
  RAGE_MAX,
  RANK_STRENGTH,
  REGROUP_SECONDS,
  RAID_LOAD_GROWTH,
  RAID_LOAD_PER_MONSTER,
  RAID_PLUNDER_SHARE,
  RAID_RESPITE_SECONDS,
  REAR_ATTACK_BONUS,
  RESOURCE_IDS,
  SIDE_ATTACK_BONUS,
  STARVATION_ATTACK_MALUS,
  UNIT_IDS,
  UNITS,
  WALL_GUARD,
  REST_STYLES,
  type ActiveSkillDef,
  type Army,
  type CampId,
  type CombatStats,
  type DragonNatureDef,
  type Family,
  type MonsterId,
  type Point,
  type Resources,
  type UnitId,
  BOSS_ITEM_SHARE,
  BOSS_PARTS,
  type BossDef,
} from './config.ts'
import { getPlace, type PlaceId } from './holy.ts'
import type {
  Boost,
  AllyFighter,
  Band,
  Battle,
  Check,
  Duel,
  BattleHero,
  BattleReport,
  BattleRound,
  DragonGain,
  FieldArmy,
  FighterBase,
  Foe,
  FoeFighter,
  GameState,
  GolemFate,
  HeroGain,
  Item,
  ManaPool,
  Monsters,
  Outcome,
  Siege,
  SiegeReport,
  Target,
} from './state.ts'
import {
  apportion,
  armySize,
  distance,
  emptyArmy,
  getArmy,
  getBand,
  getCamp,
  getMonster,
  getUnit,
  removeArmy,
  SECOND,
  trialBoost,
  updateArmy,
  addArmies,
  bossOf,
  soloDragon,
} from './basics.ts'
import { studyBoss } from './bossNotes.ts'
import {
  canCast,
  CASTER_IDS,
  castersIn,
  fullMana,
  keepMana,
  manaAfterRound,
  manaNow,
  mergeMana,
  monsterCastersIn,
  spellPower,
} from './mana.ts'
import {
  activeSpell,
  addResources,
  drumVictory,
  grantReward,
  isStarving,
  moraleFloor,
  productionReward,
  protectedAmount,
  recordActivity,
  spellBonus,
  techBonus,
  defenseOf,
  wallGuards,
  wallHealthBonus,
  admitWounded,
} from './city.ts'
import { damageCity } from './damage.ts'
import { forgedFamilies, gearHealth, troopHealth } from './forge.ts'
import { temperOf } from './temper.ts'
import {
  scaled,
  bandPhase,
  bandPosition,
  campDefenders,
  campFoe,
  canChase,
  castleTier,
  foeLoot,
  monsterGrowth,
  placeDefenders,
  placeFoe,
  updateBand,
} from './monsters.ts'
import {
  battleDragon,
  battleHero,
  dragonAfterBattle,
  dragonAtHome,
  dragonNature,
  getHero,
  getHeroDef,
  heroBonus,
  heroFighting,
  heroGains,
  heroSteadiness,
  ragePerRound,
  itemDrop,
  skillPower,
  stash,
  stoneDrop,
  bossItem,
  winTrophy,
} from './heroes.ts'
import { armyHealthFactor, armyCapacity, carryHome, fitLoad, loadSize, mergeLoot, nextStep } from './armies.ts'
import { removeBand, removeCamp, returnKey, returnKeys } from './spawns.ts'

// --- Les batailles : des mêlées, manche par manche ---
//
// Chaque combattant (une de tes armées, la cité pendant un siège, une bande, un raid ou un camp)
// frappe une seule cible, dans l'autre camp, et regarde vers elle. Plusieurs peuvent frapper la même
// cible : chacun prend une des huit places autour d'elle (MAX_ATTACKERS), du côté d'où il arrive.
// Frapper de côté ou de dos donne un bonus ; une troupe frappée d'au moins trois côtés est encerclée,
// et son attaque baisse. La cité, derrière ses murs, n'a ni flancs ni dos.

/** Le nom de la cité dans une mêlée, et celui des autres combattants. */
export const CITY_REF = 'city'

export function armyRef(id: number): string {
  return `army:${id}`
}

export function bandRef(id: number): string {
  return `band:${id}`
}

export function campRef(id: CampId): string {
  return `camp:${id}`
}

/** Le nom, dans une mêlée, de la compagnie de gardiens d'un lieu saint. */
export function placeRef(id: PlaceId): string {
  return `place:${id}`
}

/** Le combattant de la mêlée qui porte ce nom, d'un camp ou de l'autre. */
export function fighterOf(battle: Battle, ref: string | null): AllyFighter | FoeFighter | undefined {
  if (ref === null) return undefined
  return battle.allies.find((f) => f.ref === ref) ?? battle.foes.find((f) => f.ref === ref)
}

/** Ce combattant est-il de ton camp ? */
export function isAlly(fighter: AllyFighter | FoeFighter): fighter is AllyFighter {
  return 'sent' in fighter
}

function getBattle(state: GameState, id: number): Battle | undefined {
  return state.battles.find((battle) => battle.id === id)
}

export function updateBattle(state: GameState, battle: Battle): GameState {
  return { ...state, battles: state.battles.map((b) => (b.id === battle.id ? battle : b)) }
}

function removeBattle(state: GameState, id: number): GameState {
  return { ...state, battles: state.battles.filter((battle) => battle.id !== id) }
}

/** La mêlée où se trouve ce combattant (par son nom). */
function battleWith(state: GameState, ref: string): Battle | undefined {
  return state.battles.find((battle) => fighterOf(battle, ref) !== undefined)
}

/** La mêlée où se bat cette armée, et sa place dans cette mêlée. */
export function armyBattle(state: GameState, armyId: number): { battle: Battle; ally: AllyFighter } | undefined {
  const ref = armyRef(armyId)
  for (const battle of state.battles) {
    const ally = battle.allies.find((f) => f.ref === ref)
    if (ally) return { battle, ally }
  }
  return undefined
}

/** La mêlée où se bat cette bande, et sa place dans cette mêlée. */
export function bandBattle(state: GameState, bandId: number): { battle: Battle; foe: FoeFighter } | undefined {
  const ref = bandRef(bandId)
  for (const battle of state.battles) {
    const foe = battle.foes.find((f) => f.ref === ref)
    if (foe) return { battle, foe }
  }
  return undefined
}

/** La bande se bat-elle en ce moment ? */
export function bandFighting(state: GameState, bandId: number): boolean {
  return bandBattle(state, bandId) !== undefined
}

/** Le nom, dans une mêlée, de ce qu'une armée peut viser : une bande ou un camp (null pour le reste). */
export function targetRef(target: Target): string | null {
  if (target.type === 'band') return bandRef(target.band)
  if (target.type === 'camp') return campRef(target.camp)
  if (target.type === 'place') return placeRef(target.place)
  return null
}

/** Où se tient un combattant sur la carte. */
export function fighterPosition(state: GameState, ref: string, at = state.updatedAt): Point {
  const [kind, id] = ref.split(':')
  if (kind === 'army') return getArmy(state, Number(id))?.position ?? state.city
  if (kind === 'band') {
    const band = getBand(state, Number(id))
    return band ? bandPosition(band, at) : state.city
  }
  if (kind === 'camp') return getCamp(state, id)?.position ?? state.city
  if (kind === 'place') return getPlace(id)?.position ?? state.city
  return state.city
}

/** D'où arrive un assaillant : là où il est, sauf un raid aux portes de la cité, qui arrive de son point de départ. */
function approachFrom(state: GameState, ref: string, target: string, at: number): Point {
  const band = ref.startsWith('band:') ? getBand(state, Number(ref.slice(5))) : undefined
  if (band?.raid && target === CITY_REF) return band.home
  return fighterPosition(state, ref, at)
}

/** tan(22,5°) : la limite entre deux des huit directions. */
const OCTANT = 0.41421356237309503

/**
 * La direction (de 0 à 7) de `from` vers `to` : 0 à l'est, puis tous les 45° dans le sens des
 * aiguilles d'une montre (2 au sud, 4 à l'ouest, 6 au nord). Sans trigonométrie : de simples
 * multiplications donnent le même résultat sur tous les navigateurs.
 */
export function directionOf(from: Point, to: Point): number {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const ax = Math.abs(dx)
  const ay = Math.abs(dy)
  if (ay <= ax * OCTANT) return dx >= 0 ? 0 : 4
  if (ax <= ay * OCTANT) return dy >= 0 ? 2 : 6
  if (dx >= 0) return dy >= 0 ? 1 : 7
  return dy >= 0 ? 3 : 5
}

/** Ceux qui frappent ce combattant. */
export function attackersOf(battle: Battle, ref: string): (AllyFighter | FoeFighter)[] {
  return [...battle.allies, ...battle.foes].filter((f) => f.target === ref)
}

/**
 * Ceux que frappe ce combattant : sa cible d'abord, puis ceux qui le frappent, contre qui il riposte
 * (attaque et contre-attaque : chaque assaillant prend des coups). Chacun touche un de ses pans.
 */
export function opponentsOf(battle: Battle, fighter: FighterBase): (AllyFighter | FoeFighter)[] {
  const target = fighterOf(battle, fighter.target)
  const others = attackersOf(battle, fighter.ref).filter((attacker) => attacker.ref !== fighter.target)
  return target ? [target, ...others] : others
}

/** Une troupe (ou un monstre) de cette famille se bat-elle au corps à corps, au premier rang ? */
function inFront(family: Family): boolean {
  return family === 'warrior' || family === 'rider'
}

/**
 * Combien de soldats au corps à corps se battent à la fois sur un pan, autour de cette cité : FRONT_RANK
 * au Château 1, puis davantage à mesure que la cité grandit, comme le nombre des monstres (monsterGrowth).
 */
export function frontRank(state: GameState): number {
  return Math.round(FRONT_RANK * monsterGrowth(state.levels.castle))
}

/**
 * Le premier rang d'un combattant de la mêlée : la largeur d'un pan, ses pans au contact (un par adversaire
 * encore debout), ses soldats au corps à corps encore debout, et combien d'entre eux se battent (les autres
 * attendent leur tour). `second` : ceux du deuxième rang que leurs lances font frapper aussi (Stack.reach).
 */
export function frontLine(
  state: GameState,
  battle: Battle,
  fighter: AllyFighter | FoeFighter,
): { width: number; pans: number; melee: number; engaged: number; second: number } {
  const width = frontRank(state)
  const standing = (other: AllyFighter | FoeFighter) => fighterHealth(other).now > 1e-9
  const pans = opponentsOf(battle, fighter).filter(standing).length
  let melee = 0
  let long = 0
  if (isAlly(fighter)) {
    const troops = allySurvivors(fighter).troops
    const forged = forgedFamilies(state)
    for (const id of UNIT_IDS) {
      const { family } = getUnit(id)
      if (!inFront(family)) continue
      melee += troops[id]
      if (forged[family].reach > 0) long += troops[id]
    }
  } else {
    const monsters = foeSurvivors(fighter)
    for (const id of Object.keys(monsters) as MonsterId[]) if (inFront(getMonster(id).family)) melee += monsters[id] ?? 0
  }
  const engaged = Math.min(melee, pans * width)
  const behind = Math.min(melee - engaged, pans * width)
  return { width, pans, melee, engaged, second: melee > 0 ? Math.round((behind * long) / melee) : 0 }
}

/**
 * La place libre la plus proche de `wanted` autour du combattant `ref`, ou null quand MAX_ATTACKERS
 * assaillants l'entourent déjà.
 */
function freeSlot(battle: Battle, ref: string, wanted: number): number | null {
  const taken = attackersOf(battle, ref).map((f) => f.slot)
  if (taken.length >= MAX_ATTACKERS) return null
  for (const step of [0, 1, -1, 2, -2, 3, -3, 4]) {
    const slot = (((wanted + step) % 8) + 8) % 8
    if (!taken.includes(slot)) return slot
  }
  return null
}

/**
 * Où se tient un assaillant par rapport à sa cible : 0 face à elle, 2 ou 6 sur ses côtés, 4 dans son
 * dos. Une cible regarde vers celle qu'elle frappe ; la cité n'a ni flancs ni dos, et une cible qui
 * ne frappe personne fait face à tous.
 */
export function relativeSlot(battle: Battle, attacker: FighterBase): number {
  const target = fighterOf(battle, attacker.target)
  if (!target || target.ref === CITY_REF || target.target === null) return 0
  const facing = (target.slot + 4) % 8
  return (((attacker.slot - facing) % 8) + 8) % 8
}

/** De face, de côté ou de dos (les places en biais comptent avec celles de face, ou de dos). */
export function flankOf(relative: number): 'front' | 'side' | 'rear' {
  if (relative === 2 || relative === 6) return 'side'
  if (relative >= 3 && relative <= 5) return 'rear'
  return 'front'
}

/** Le bonus d'attaque d'un assaillant, selon sa place. */
export function flankBonus(relative: number): number {
  const flank = flankOf(relative)
  return flank === 'rear' ? REAR_ATTACK_BONUS : flank === 'side' ? SIDE_ATTACK_BONUS : 0
}

/** Le côté d'où frappe un assaillant : 0 devant, 1 à droite, 2 derrière, 3 à gauche. */
export function sideOf(relative: number): number {
  if (relative === 2) return 1
  if (relative >= 3 && relative <= 5) return 2
  if (relative === 6) return 3
  return 0
}

/** Ce combattant est-il encerclé : frappé d'au moins ENCIRCLED_SIDES côtés ? (Jamais la cité.) */
export function encircled(battle: Battle, ref: string): boolean {
  if (ref === CITY_REF) return false
  const sides = new Set(attackersOf(battle, ref).map((f) => sideOf(relativeSlot(battle, f))))
  return sides.size >= ENCIRCLED_SIDES
}

/** La vie d'un combattant : en entrant dans la mêlée, et maintenant (troupes, gardes et dragon ; ou monstres). */
export function fighterHealth(fighter: AllyFighter | FoeFighter): { start: number; now: number } {
  if (!isAlly(fighter)) return { start: fighter.start, now: sumOf(fighter.health) }
  let now = UNIT_IDS.reduce((sum, id) => sum + fighter.health[id], 0)
  if (fighter.hero) now += fighter.hero.health
  if (fighter.siege) now += fighter.siege.guardHealth + (fighter.siege.golem?.health ?? 0)
  if (fighter.dragon) now += fighter.dragon.health
  return { start: fighter.start, now }
}

function sumOf(values: Partial<Record<string, number>>): number {
  return Object.values(values).reduce<number>((sum, value) => sum + (value ?? 0), 0)
}

/** Les troupes, les gardes des Remparts et le dragon encore debout d'un combattant de ton camp. */
export function allySurvivors(ally: AllyFighter): { troops: Army; guards: number; dragon: boolean } {
  const troops = emptyArmy()
  for (const id of UNIT_IDS) {
    troops[id] = Math.max(0, Math.ceil(ally.health[id] / troopHealth(ally, getUnit(id)) - 1e-9))
  }
  const guards = ally.siege ? Math.max(0, Math.ceil(ally.siege.guardHealth / WALL_GUARD.health - 1e-9)) : 0
  return { troops, guards, dragon: ally.dragon !== null && ally.dragon.health > 1e-9 }
}

/** Les monstres encore debout d'un combattant monstre. */
export function foeSurvivors(foe: FoeFighter): Monsters {
  const monsters: Monsters = {}
  for (const id of Object.keys(foe.enemies) as MonsterId[]) {
    monsters[id] = Math.max(0, Math.ceil((foe.health[id] ?? 0) / getMonster(id).health - 1e-9))
  }
  return monsters
}

/** Ce boss, au combat (undefined pour un autre adversaire). */
export const bossFoe = (foe: FoeFighter): BossDef | undefined => (foe.foe.type === 'band' ? bossOf(foe.foe.kind) : undefined)

/** Ces monstres sont-ils les petits que ce boss appelle pendant le combat ? */
export const isBrood = (foe: FoeFighter, id: MonsterId): boolean => bossFoe(foe)?.brood?.monster === id

/** Ce qui restera d'un adversaire après le combat : ses monstres encore debout, sans les petits d'un boss. */
export function foeLeft(foe: FoeFighter): Monsters {
  return Object.fromEntries(Object.entries(foeSurvivors(foe)).filter(([id]) => !isBrood(foe, id as MonsterId))) as Monsters
}

/** Un adversaire est tombé : tous ses monstres, ou le boss lui-même (ses petits fuient). */
function foeFallen(foe: FoeFighter): boolean {
  return sumOf(foeLeft(foe)) === 0
}

/**
 * La part de la vie entière de ce boss qu'un des tiens lui a prise dans ce combat : ce que les tiens lui ont pris en tout
 * (ce qui a repoussé n'est plus pris, et les coups des autres joueurs sont à eux), partagé d'après leurs coups.
 */
export function bossShare(foe: FoeFighter, boss: BossDef, ref: string): number {
  const own = total(Object.values(foe.damageBy))
  if (own <= 0) return 0
  const each = getMonster(boss.id).health
  const lost = (foe.enemies[boss.id] ?? 0) * each - (foe.health[boss.id] ?? 0) - (foe.comrades?.dealt[boss.id] ?? 0)
  return (Math.max(0, lost) / (BOSS_PARTS * each)) * ((foe.damageBy[ref] ?? 0) / own)
}

/**
 * Ce qu'un boss laisse à un des tiens, d'après la vie qu'il lui a prise : sa part du butin, et un objet, peut-être (voir
 * BOSS_ITEM_SHARE). Le boss tombé, l'armée en emporte aussi le trophée, pour son héros.
 */
function bossSpoils(
  state: GameState,
  battle: Battle,
  foe: FoeFighter,
  boss: BossDef,
  ref: string,
  fallen: boolean,
): { state: GameState; battle: Battle } {
  const share = bossShare(foe, boss, ref)
  if (share <= 0) return { state, battle }
  const drop = bossItem(state, battle.id, boss, ref, fallen ? share / BOSS_ITEM_SHARE : share)
  const item: Item | null = drop && { id: state.nextId, ...drop }
  return {
    state: item ? { ...state, nextId: state.nextId + 1 } : state,
    battle: {
      ...battle,
      allies: battle.allies.map((ally) =>
        ally.ref === ref
          ? {
              ...ally,
              loot: mergeLoot(ally.loot, scaled(foeLoot(foe.foe), share)),
              found: item ? [...ally.found, item] : ally.found,
              ...(fallen ? { trophy: boss.id } : {}),
            }
          : ally,
      ),
    },
  }
}

/** Le dragon parti seul, dans une bataille : ni troupes, ni héros, ni Remparts autour de lui. */
export function soloFighter(ally: AllyFighter): boolean {
  return ally.army !== null && soloDragon({ troops: ally.sent, dragon: ally.dragon !== null })
}

/**
 * Un combattant de ton camp est tombé : toutes ses troupes (dehors, le dragon qui les accompagne ne se bat pas sans elles),
 * le dragon parti seul, ou tous les défenseurs de la cité.
 */
export function allyFallen(ally: AllyFighter): boolean {
  const { troops, guards, dragon } = allySurvivors(ally)
  if (soloFighter(ally)) return !dragon
  return armySize(troops) === 0 && (ally.siege === null || (guards === 0 && !dragon && golemFate(ally) !== 'stood'))
}

/** Ce qu'est devenu le golem de garde de ce combattant ; undefined s'il n'en a pas. */
export function golemFate(ally: AllyFighter): GolemFate | undefined {
  const golem = ally.siege?.golem
  return golem && (golem.health > 1e-9 ? 'stood' : 'broken')
}

/** Combien de fois plus fort qu'au Château 1 est le golem de garde de cette cité : autant que les raids qu'elle attire. */
function golemPower(state: GameState): number {
  return monsterGrowth(state.levels.castle) * RANK_STRENGTH ** (castleTier(state) - 1)
}

/** Le golem de garde qui défend cette cité, entier, si un sort l'a mis aux portes. */
export function cityGolem(state: GameState): NonNullable<Siege['golem']> | null {
  if (!activeSpell(state, 'golem')) return null
  const power = golemPower(state)
  const health = Math.round(GOLEM.health * power)
  return { attack: GOLEM.attack * power, start: health, health }
}

// Les combattants qui entrent dans une mêlée.

/**
 * Un combattant de ton camp qui entre dans la mêlée à `at` : ces troupes (`sent`), leur vie grandie de `healthFactor`,
 * et ce qui les accompagne (`company` : son armée, l'embuscade, les gardes des Remparts, le dragon, le mana, le héros). Sa
 * vie de départ est celle de tout son monde.
 */
function newAlly(
  state: GameState,
  ref: string,
  sent: Army,
  healthFactor: number,
  at: number,
  company: Pick<AllyFighter, 'army' | 'ambush' | 'siege' | 'dragon' | 'mana' | 'hero'>,
): AllyFighter {
  const health = emptyArmy()
  const armor = gearHealth(state)
  for (const id of UNIT_IDS) health[id] = sent[id] * troopHealth({ healthFactor, armor }, getUnit(id))
  const fighter: AllyFighter = {
    ref,
    joinedAt: at,
    target: null,
    slot: 0,
    start: 0,
    taken: 0,
    army: company.army,
    sent: { ...sent },
    health,
    healthFactor,
    armor,
    starving: isStarving(state),
    ambush: company.ambush,
    siege: company.siege,
    dragon: company.dragon,
    mana: company.mana,
    rounds: [],
    met: [],
    loot: {},
    morale: MORALE_MAX,
    poison: null,
    hero: company.hero,
    inspired: null,
    found: [],
  }
  return { ...fighter, start: fighterHealth(fighter).now }
}

export function armyFighter(state: GameState, army: FieldArmy, at: number, ambush: boolean): AllyFighter {
  const healthFactor = armyHealthFactor(state, army.hero)
  // Surprise dans son campement une fois monté : chez les Nains, il est retranché.
  const entrenched = army.rest && at >= army.rest.readyAt ? REST_STYLES[state.race].defense : 0
  const fighter = newAlly(state, armyRef(army.id), army.troops, healthFactor, at, {
    army: army.id,
    ambush,
    siege: null,
    dragon: army.dragon && state.dragon ? battleDragon(state, healthFactor) : null,
    mana: manaNow(army.mana, castersIn(army.troops), at),
    hero: army.hero === null ? null : battleHero(state, army.hero, healthFactor, at),
  })
  return entrenched > 0 ? { ...fighter, entrenched } : fighter
}

/** La cité se défend : ses troupes, mieux protégées par les Remparts, leurs gardes, et le dragon s'il est dans son aire. */
export function cityFighter(state: GameState, at: number): AllyFighter {
  const healthFactor =
    (1 +
      techBonus(state, 'health') +
      spellBonus(state, 'health') +
      spellBonus(state, 'siegeHealth') +
      wallHealthBonus(state.levels.walls) * defenseOf(state, 'walls', at)) *
    trialBoost(state)
  const guards = wallGuards(state)
  const golem = cityGolem(state)
  // L'état des murs joue sur leurs gardes et sur le bonus de vie qu'ils donnent ; celui de la garnison, sur la vie de ses
  // troupes seulement (ni les gardes, ni le golem, ni le dragon).
  return newAlly(state, CITY_REF, state.troops, healthFactor * defenseOf(state, 'garrison', at), at, {
    army: null,
    ambush: false,
    siege: { guards, guardHealth: guards * WALL_GUARD.health, ...(golem ? { golem } : {}) },
    dragon: dragonAtHome(state, at) ? battleDragon(state, healthFactor, true) : null,
    mana: manaNow(state.garrisonMana, castersIn(state.troops), at),
    hero: null,
  })
}

/** Des monstres qui entrent dans la mêlée, avec le mana de leurs lanceurs de sorts (au plein, pour un camp). */
function monsterFighter(ref: string, foe: Foe, monsters: Monsters, at: number, mana = fullMana<MonsterId>(at), growth = 1): FoeFighter {
  const enemies = standing(monsters)
  const health = monsterHealth(enemies)
  return {
    ref,
    joinedAt: at,
    target: null,
    slot: 0,
    start: sumOf(health),
    taken: 0,
    band: ref.startsWith('band:') ? Number(ref.slice(5)) : null,
    camp: foe.type === 'camp' ? foe.camp : null,
    foe,
    enemies,
    health,
    mana: manaNow(mana, monsterCastersIn(enemies), at),
    damageBy: {},
    morale: MORALE_MAX,
    crits: 0,
    evaded: 0,
    regen: 0,
    growth,
  }
}

/** Ce combattant, tel qu'il entre dans la mêlée (undefined s'il n'est plus là). */
function newFighter(state: GameState, ref: string, at: number, ambush: boolean): AllyFighter | FoeFighter | undefined {
  if (ref === CITY_REF) return cityFighter(state, at)
  const [kind, id] = ref.split(':')
  if (kind === 'army') {
    const army = getArmy(state, Number(id))
    return army && armyFighter(state, army, at, ambush)
  }
  if (kind === 'band') {
    const band = getBand(state, Number(id))
    return band && monsterFighter(ref, bandFoe(band), band.monsters, at, band.mana, band.growth)
  }
  // Une compagnie des gardiens d'un lieu saint : au complet.
  if (kind === 'place') {
    const place = getPlace(id)
    if (!place) return undefined
    const foe = placeFoe(place)
    const growth = foe.type === 'place' ? foe.growth : 1
    return monsterFighter(ref, foe, placeDefenders(place, growth), at, fullMana<MonsterId>(at), growth)
  }
  // Un camp : ses défenseurs au complet, aussi nombreux que le veut sa croissance.
  const camp = getCamp(state, id)
  return camp && monsterFighter(ref, campFoe(camp), campDefenders(camp), at, fullMana<MonsterId>(at), camp.growth)
}

/** Ce combattant s'arrête pour se battre : une armée est au combat, une bande quitte sa ronde (ou sa marche). */
function holdFighter(state: GameState, ref: string, at: number): GameState {
  const [kind, id] = ref.split(':')
  if (kind === 'army') {
    const army = getArmy(state, Number(id))
    return army ? updateArmy(state, { ...army, status: 'fighting', rest: null }) : state
  }
  if (kind === 'band') {
    const band = getBand(state, Number(id))
    if (!band) return state
    // Occupée par un autre joueur, loin de sa ronde peut-être : elle se bat là où elle est, et la regagnera ensuite.
    const { taken, ...own } = band
    if (taken) return updateBand(state, { ...own, since: null, chase: { army: null, position: taken.position } })
    return updateBand(state, { ...band, phase: bandPhase(band, at), since: null })
  }
  return state
}

function withFighter(battle: Battle, fighter: AllyFighter | FoeFighter): Battle {
  return isAlly(fighter) ? { ...battle, allies: [...battle.allies, fighter] } : { ...battle, foes: [...battle.foes, fighter] }
}

export function replaceFighter(battle: Battle, fighter: AllyFighter | FoeFighter): Battle {
  return isAlly(fighter)
    ? { ...battle, allies: battle.allies.map((f) => (f.ref === fighter.ref ? fighter : f)) }
    : { ...battle, foes: battle.foes.map((f) => (f.ref === fighter.ref ? fighter : f)) }
}

/** Chacun des tiens note les adversaires qu'il rencontre : sa cible, et ceux qui le frappent. */
function noteMeetings(battle: Battle): Battle {
  return {
    ...battle,
    allies: battle.allies.map((ally) => {
      const refs = [ally.target, ...battle.foes.filter((foe) => foe.target === ally.ref).map((foe) => foe.ref)]
      const met = [...ally.met]
      for (const ref of refs) {
        const foe = battle.foes.find((f) => f.ref === ref)
        if (foe && !met.some((m) => m.ref === foe.ref)) met.push({ ref: foe.ref, foe: foe.foe, monsters: foeSurvivors(foe) })
      }
      return met.length === ally.met.length ? ally : { ...ally, met }
    }),
  }
}

/**
 * `attacker` (une armée, une bande ou un raid, qui ne se bat pas encore) attaque `target` (une bande,
 * un camp, une armée, ou la cité). Si la cible se bat déjà, l'assaillant rejoint sa mêlée ; sinon,
 * une mêlée commence, et la cible riposte. L'assaillant prend la place libre la plus proche de là
 * d'où il arrive ; si toutes sont prises, il attend son tour, et la partie ne change pas. `ambush` :
 * une bande attaque une de tes armées la première.
 */
export function engage(state: GameState, attacker: string, target: string, at: number, ambush = false): GameState {
  const existing = battleWith(state, target)
  let battle: Battle = existing ?? { id: state.nextId, startedAt: at, round: 0, allies: [], foes: [] }
  if (!existing) {
    const defender = newFighter(state, target, at, ambush)
    if (!defender) return state
    battle = withFighter(battle, defender)
  }
  const fresh = newFighter(state, attacker, at, ambush)
  if (!fresh) return state
  const wanted = directionOf(fighterPosition(state, target, at), approachFrom(state, attacker, target, at))
  const slot = freeSlot(battle, target, wanted)
  if (slot === null) return state
  battle = withFighter(battle, { ...fresh, target, slot })
  // La cible qui ne frappait personne riposte : elle se tourne vers son assaillant.
  const defender = fighterOf(battle, target)
  if (defender && defender.target === null) battle = replaceFighter(battle, { ...defender, target: attacker, slot: (slot + 4) % 8 })
  let next = holdFighter(holdFighter(state, attacker, at), target, at)
  next = existing
    ? updateBattle(next, noteMeetings(battle))
    : { ...next, battles: [...next.battles, noteMeetings(battle)], nextId: next.nextId + 1 }
  return next
}

/** Une bande, telle qu'elle figure dans les batailles et les rapports. */
export function bandFoe(band: Band): Foe {
  const foe: Foe = { type: 'band', kind: band.kind, level: band.level }
  if (band.raid) foe.raid = true
  if (band.invasion) foe.invasion = band.invasion.theme
  if (band.assault) foe.assault = true
  if (band.victim) foe.victim = band.victim.player
  return foe
}

/** Ce boss charge-t-il à cette manche ? */
function charging(foe: FoeFighter, round: number): boolean {
  const charge = bossFoe(foe)?.charge
  return charge !== undefined && (round - 1) % charge.every === 0
}

/** L'expérience que rapportent des monstres vaincus, au héros comme au dragon. */
function battleXp(enemyLost: Monsters): number {
  return (Object.entries(enemyLost) as [MonsterId, number][]).reduce((sum, [id, count]) => sum + count * getMonster(id).xp, 0)
}

/**
 * L'expérience d'un combat, manche par manche : chaque monstre abattu vaut son expérience divisée par la
 * taille de sa bande (FoeFighter.growth), si bien qu'une bande plus nombreuse n'en rapporte pas plus. Les
 * manches d'avant cette règle (sans `xp`) comptent leurs monstres abattus entiers.
 */
export function roundsXp(rounds: BattleRound[]): number {
  return Math.round(rounds.reduce((sum, round) => sum + (round.xp ?? battleXp(round.enemyLost)), 0))
}

/** Les monstres présents : on oublie les sortes dont il ne reste personne. */
export function standing(monsters: Monsters): Monsters {
  return Object.fromEntries(Object.entries(monsters).filter(([, count]) => (count ?? 0) > 0)) as Monsters
}

/** Les points de vie de chaque sorte de monstres, au complet. */
function monsterHealth(monsters: Monsters): Monsters {
  const health: Monsters = {}
  for (const [id, count] of Object.entries(monsters) as [MonsterId, number][]) {
    health[id] = count * getMonster(id).health
  }
  return health
}

/** Des monstres de plusieurs groupes, additionnés. */
function addMonsters(groups: Monsters[]): Monsters {
  const sum: Monsters = {}
  for (const group of groups) {
    for (const [id, count] of Object.entries(group) as [MonsterId, number][]) {
      if (count) sum[id] = (sum[id] ?? 0) + count
    }
  }
  return sum
}

/**
 * Les groupes d'un combattant de ton camp, avec leurs forces du moment (les recherches, les armes de la Forge, les talents du
 * héros, les sorts et la faim comptent à chaque manche, et les mages à court de mana frappent de leur
 * bâton), et la vie qui leur reste. Après les troupes vient le héros, s'il se bat en personne ; pendant
 * un siège, les gardes des Remparts forment un groupe de plus, et le golem de garde un autre ; puis vient le dragon (le dernier).
 */
export function allyStacks(state: GameState, ally: AllyFighter): { stacks: Stack[]; health: number[] } {
  const hero = ally.army === null ? null : (getArmy(state, ally.army)?.hero ?? null)
  const hunger = (isStarving(state) ? 1 - STARVATION_ATTACK_MALUS : 1) * trialBoost(state)
  const attackBonus = techBonus(state, 'attack') + heroBonus(state, hero, 'attack') + spellBonus(state, 'attack')
  const forged = forgedFamilies(state)
  const temper = temperOf(state, ally)
  // L'armure que donnent le tempérament de son peuple, et un campement retranché.
  const extra = temper.defense + (ally.entrenched ?? 0)
  const stacks: Stack[] = UNIT_IDS.map((id) => {
    const unit = getUnit(id)
    const gear = forged[unit.family]
    const factor =
      (1 + attackBonus + gear.attack + heroBonus(state, hero, 'familyAttack', unit.family)) *
      gear.edge *
      temper.attack[unit.family] *
      hunger *
      spellPower(unit, ally.mana[id])
    const stats = gear.stats(fightingStats(unit, ally.mana[id]))
    return {
      family: unit.family,
      attack: unit.attack * factor,
      health: troopHealth(ally, unit),
      count: 0,
      stats: extra > 0 ? { ...stats, defense: stats.defense + extra } : stats,
      front: inFront(unit.family),
      exposed: inFront(unit.family),
      reach: gear.reach,
    }
  })
  const health = UNIT_IDS.map((id) => ally.health[id])
  if (ally.hero) {
    const fighting = heroStack(state, ally.hero)
    // Le héros se bat au premier rang : le corps à corps l'atteint avec ses soldats.
    stacks.push({
      ...fighting,
      attack: fighting.attack * (1 + attackBonus + heroBonus(state, ally.hero.id, 'familyAttack', fighting.family)) * hunger,
      exposed: true,
    })
    health.push(ally.hero.health)
  }
  if (ally.siege) {
    stacks.push({ family: WALL_GUARD.family, attack: WALL_GUARD.attack, health: WALL_GUARD.health, count: 0, stats: statsOf(WALL_GUARD) })
    health.push(ally.siege.guardHealth)
    const { golem } = ally.siege
    if (golem) {
      // Il tient les portes : le corps à corps l'atteint.
      const { family, presence } = GOLEM
      stacks.push({ family, attack: golem.attack, health: golem.start, count: 0, stats: statsOf(GOLEM), presence, exposed: true })
      health.push(golem.health)
    }
  }
  if (ally.dragon) {
    stacks.push({
      family: DRAGON_FAMILY,
      attack: ally.dragon.attack * (1 + attackBonus) * hunger,
      health: ally.dragon.start,
      count: 0,
      stats: statsOf({ family: DRAGON_FAMILY, stats: DRAGON_STATS }),
      ...(soloFighter(ally) ? { presence: DRAGON_SOLO_PRESENCE } : {}),
    })
    health.push(ally.dragon.health)
  }
  return { stacks, health }
}

/**
 * Le héros, en un groupe d'un seul combattant : son attaque d'entrée dans la mêlée (sans les bonus de son
 * armée), sa vie, ses caractéristiques d'aujourd'hui, et les coups qu'il attire (HERO_PRESENCE).
 */
function heroStack(state: GameState, hero: BattleHero): Stack {
  const recruited = getHero(state, hero.id)
  const family = getHeroDef(hero.id).family
  const stats = recruited ? heroFighting(recruited).stats : statsOf({ family })
  return { family, attack: hero.attack, health: hero.start, count: 0, stats, presence: HERO_PRESENCE }
}

/**
 * Les caractéristiques d'une troupe ou d'un monstre au combat (celles de sa famille, sauf les siennes) :
 * un lanceur de sorts à court de mana frappe de son bâton, et ce coup n'a rien de magique.
 */
function fightingStats(def: { family: Family; stats?: Partial<CombatStats>; spellCost?: number }, points: number | undefined): CombatStats {
  const stats = statsOf(def)
  return def.spellCost !== undefined && !canCast(def.spellCost, points) ? { ...stats, magic: false } : stats
}

/**
 * Quand ses troupes ont perdu de la vie, les soigneurs d'un des tiens encore debout après les coups
 * de la manche (`standing` : ceux qui tombent ne soignent plus), et qui ont assez de mana, lancent leur
 * sort : ils rendent de la vie à ses troupes (pas aux gardes des Remparts ni au dragon). Chaque groupe
 * en reçoit selon ce qu'il a perdu depuis son entrée dans la mêlée, sans dépasser sa vie du début.
 * Ceux qui étaient tombés peuvent se relever. Change `health` (la vie de chaque groupe après les
 * coups), et renvoie la vie rendue, et les soigneurs qui ont lancé leur sort.
 */
function healTroops(ally: AllyFighter, standing: number[], health: number[], boost: number): { healed: number; casters: UnitId[] } {
  // UNITS est rangée comme UNIT_IDS : UNITS[i] est la troupe UNIT_IDS[i].
  const missing = UNIT_IDS.map((id, i) => Math.max(0, ally.sent[id] * troopHealth(ally, UNITS[i]) - health[i]))
  const wanted = total(missing)
  const casters = UNIT_IDS.filter((id, i) => standing[i] > 0 && UNITS[i].heal !== undefined && canCast(UNITS[i].spellCost, ally.mana[id]))
  if (wanted <= 0 || casters.length === 0) return { healed: 0, casters: [] }
  const power =
    UNIT_IDS.reduce((sum, id, i) => (casters.includes(id) ? sum + standing[i] * (UNITS[i].heal ?? 0) : sum), 0) * ally.healthFactor * boost
  const share = Math.min(1, power / wanted)
  UNIT_IDS.forEach((_, i) => (health[i] += missing[i] * share))
  return { healed: Math.min(power, wanted), casters }
}

/** Le dragon de ce combattant crache-t-il son cône de flammes à cette manche ? Toutes les DRAGON_BREATH_EVERY manches de son combat. */
export function breathes(ally: AllyFighter): boolean {
  return ally.dragon !== null && ally.dragon.health > 1e-9 && (ally.rounds.length + 1) % DRAGON_BREATH_EVERY === 0
}

/**
 * Les adversaires que touche le cône d'un dragon : la cible de son armée, puis les plus proches d'elle
 * (`others` au plus ; à égale distance, dans l'ordre de leurs noms).
 */
function coneTargets(state: GameState, battle: Battle, ally: AllyFighter, at: number, others: number): FoeFighter[] {
  const target = battle.foes.find((foe) => foe.ref === ally.target)
  const here = fighterPosition(state, ally.ref, at)
  const nearest = battle.foes
    .filter((foe) => foe !== target)
    .map((foe) => ({ foe, away: distance(here, fighterPosition(state, foe.ref, at)) }))
    .sort((a, b) => a.away - b.away || (a.foe.ref < b.foe.ref ? -1 : a.foe.ref > b.foe.ref ? 1 : 0))
    .slice(0, target ? others : others + 1)
    .map(({ foe }) => foe)
  return target ? [target, ...nearest] : nearest
}

/** Les groupes d'un combattant monstre (ceux qui lancent des sorts frappent moins fort à court de mana), et la vie qui leur reste. */
function foeStacks(foe: FoeFighter): { stacks: Stack[]; health: number[] } {
  const ids = Object.keys(foe.enemies) as MonsterId[]
  return {
    stacks: ids.map((id) => {
      const monster = getMonster(id)
      return {
        family: monster.family,
        attack: monster.attack * spellPower(monster, foe.mana[id]) * MONSTER_ATTACK_SCALE,
        health: monster.health,
        count: 0,
        stats: fightingStats(monster, foe.mana[id]),
        front: inFront(monster.family),
        exposed: inFront(monster.family),
      }
    }),
    health: ids.map((id) => foe.health[id] ?? 0),
  }
}

/**
 * Ce combattant reste-t-il, même quand tout va mal ? La cité, le dragon parti seul, un camp (qui défend son repaire),
 * un chef d'un grand campement, et des monstres qui ne connaissent pas la peur.
 */
export function fearless(state: GameState, fighter: AllyFighter | FoeFighter): boolean {
  if (isAlly(fighter)) return steadfast(fighter)
  if (fighter.camp !== null || fighter.foe.type === 'place' || bossFoe(fighter)) return true
  const band = fighter.band === null ? undefined : getBand(state, fighter.band)
  if (band?.still) return true
  const standing = (Object.keys(fighter.health) as MonsterId[]).filter((id) => (fighter.health[id] ?? 0) > 1e-9)
  return standing.length > 0 && standing.every((id) => getMonster(id).stats?.fearless === true)
}

/** Celui des tiens qui ne connaît ni la peur ni la déroute : la cité, ou le dragon parti seul. */
export const steadfast = (ally: AllyFighter): boolean => ally.army === null || soloFighter(ally)

/**
 * Le moral d'un combattant après une manche : ses pertes de la manche (une part de sa vie du début)
 * l'entament, l'encerclement aussi ; une manche sans pertes lui en rend un peu. Sans peur, il reste au
 * plein. `steadiness` : la part de ces pertes de moral qu'il ne subit pas (l'Esprit de son héros).
 */
export function moraleAfter(morale: number, lostShare: number, surrounded: boolean, brave: boolean, steadiness = 0): number {
  if (brave) return MORALE_MAX
  const shaken = (Math.max(0, lostShare) * MORALE_LOSS + (surrounded ? MORALE_ENCIRCLED : 0)) * (1 - steadiness)
  let next = morale - shaken
  if (lostShare <= 1e-9 && !surrounded) next += MORALE_REGAIN
  return Math.min(MORALE_MAX, Math.max(0, next))
}

/**
 * Les lanceurs de sorts de ces groupes qui lancent leur sort pour frapper à cette manche : ceux qui
 * sont debout, ont assez de mana, et dont le combattant frappe une cible (pas les soigneurs : leur
 * sort soigne). `ids` donne la sorte de chaque groupe.
 */
function strikingCasters<K extends string>(
  ids: K[],
  defs: { heal?: number; spellCost?: number }[],
  mana: Partial<Record<K, number>>,
  standing: number[],
  strikes: boolean,
): K[] {
  if (!strikes) return []
  return ids.filter((id, i) => standing[i] > 0 && defs[i].heal === undefined && canCast(defs[i].spellCost, mana[id]))
}

/**
 * Une manche. D'abord, les héros dont la rage est pleine lancent leur compétence active (un coup, un
 * étourdissement, la peur, un cri de ralliement…), qui agit aussitôt. Puis la manche se joue en trois
 * temps, des plus rapides aux plus lents (CombatStats.speed) : dans chaque temps, les groupes de cette
 * vitesse frappent la cible de leur combattant, et ripostent contre tous ceux qui le frappent (attaque et
 * contre-attaque) : ses coups se partagent entre eux selon leur nombre. Ils frappent tous ensemble, avec
 * le bonus de leur place sur la cible (de côté, de dos ; une riposte frappe de face), le malus de
 * l'encerclement et du moral ébranlé ; ceux qu'un temps plus rapide a abattus ne frappent plus, ni ceux
 * qu'un héros a étourdis. Le hasard décide des coups qui portent, de ceux qu'on esquive et des critiques
 * (sa clef : la graine de la partie, la bataille, la manche, le combattant, et celui qu'il frappe en riposte).
 * Chaque assaillant ne peut ôter à sa cible qu'une part de sa vie du début (roundCap) : face à un seul
 * adversaire, une bataille dure au moins MIN_BATTLE_ROUNDS manches ; face à plusieurs, bien plus vite.
 * À la fin de la manche, le poison ronge, les monstres qui le peuvent se régénèrent, les soigneurs
 * soignent, le moral de chacun bouge (un héros qui tombe le fait chuter), la rage des héros monte, puis
 * on relève ceux qui sont tombés (et ceux qui fuient).
 */
// Ce que partagent les manches des mêlées contre les monstres (playRound) et des batailles entre joueurs (playWarRound).

/**
 * Le coup d'un héros qui lance sa compétence : son attaque (avec les bonus de son armée), fois la puissance du coup. Sa rage de
 * blessé (`wrath`) compte la vie qu'il a perdue (`hurt`, de 0 à 1) ; contre un boss, `boss`.
 */
export function skillBlow(hero: Stack, skill: NonNullable<ActiveSkillDef['strike']>, power: number, hurt = 0, boss = false): Stack {
  const stats = hero.stats ?? statsOf(hero)
  const fury = 1 + (skill.wrath ?? 0) * Math.min(1, Math.max(0, hurt))
  return {
    ...hero,
    attack: hero.attack * skill.power * power * fury * (boss ? (skill.boss ?? 1) : 1),
    stats: {
      ...stats,
      magic: skill.magic ?? stats.magic,
      pierce: skill.pierce ?? stats.pierce,
      sure: skill.sure ?? stats.sure,
    },
  }
}

/** L'élan que donne cette compétence à l'armée du héros qui la lance à cette manche ; null si elle n'en donne pas. */
export function boostOf(skill: ActiveSkillDef, power: number, round: number): Boost | null {
  const { inspire, shield } = skill
  if (!inspire && !shield) return null
  return {
    attack: (inspire?.attack ?? 0) * power,
    ...(shield?.armor && { armor: shield.armor * power }),
    ...(shield?.dodge && { dodge: Math.min(SKILL_CAPS.dodge, shield.dodge * power) }),
    until: round + Math.max(inspire?.rounds ?? 0, shield?.rounds ?? 0) - 1,
  }
}

/** Une armée protégée par cet élan : ses groupes ont plus d'armure, de résistance et d'esquive. */
export function braced(stacks: Stack[], boost: Boost | null, round: number): Stack[] {
  const { armor = 0, dodge = 0, until } = boost ?? { until: 0 }
  if (until < round || (armor === 0 && dodge === 0)) return stacks
  return stacks.map((stack) => {
    const stats = stack.stats ?? statsOf(stack)
    return {
      ...stack,
      stats: { ...stats, defense: stats.defense + armor, resistance: stats.resistance + armor, dodge: Math.min(0.75, stats.dodge + dodge) },
    }
  })
}

/** Ses troupes paient la compétence de leur héros (`cost`), d'un peu de la vie qui leur reste. Change `health`. */
export function payInBlood(skill: ActiveSkillDef, health: number[]): void {
  if (skill.cost) UNIT_IDS.forEach((_, i) => (health[i] *= 1 - skill.cost!))
}

/** Ce que cette marque ajoute aux coups que reçoit celui qui la porte, à cette manche. */
export const markOf = (marked: FighterBase['marked'], round: number): number => (marked && marked.until >= round ? 1 + marked.share : 1)

/** Ce que rend à son armée, à la fin de la manche, la compétence qu'un héros vient de lancer. */
export interface SkillGift {
  heal: number
  mana: number
}
export const giftOf = (skill: ActiveSkillDef, power: number): SkillGift => ({
  heal: Math.min(SKILL_CAPS.heal, (skill.heal ?? 0) * power),
  mana: Math.min(1, (skill.mana ?? 0) * power),
})

/**
 * Combien un combattant a encore de monde debout (un héros attire les coups comme plusieurs) : quand un combattant en
 * frappe plusieurs, ses coups se partagent d'après ce nombre.
 */
export function presence(stacks: Stack[], health: number[]): number {
  return total(counts(stacks, health).map((count, j) => count * (stacks[j].presence ?? 1)))
}

/** Les groupes d'un combattant qui frappent à ce temps (`speed`), leurs coups multipliés par `factor` ; le groupe `bite` (un dragon qui crache son cône) ne mord pas. */
export function strikingAt(stacks: Stack[], speed: number, factor: number, bite: number): Stack[] {
  return stacks.map((stack, i) => ({
    ...stack,
    attack: i === bite || (stack.stats?.speed ?? 2) !== speed ? 0 : stack.attack * factor,
  }))
}

/**
 * La part de ses coups qu'un combattant donne à chacun de ses adversaires (`weights` : le monde que chacun a debout ;
 * la part du k-ième, groupe par groupe). Au corps à corps, seul le premier rang de chaque pan au contact se bat :
 * `width` soldats au plus par pan, partagés également entre les pans (chaque pan frappe l'ennemi qui lui fait face) ;
 * les autres attendent. Les archers, les mages, le héros, le dragon et les gardes tirent par-dessus : ils frappent tous,
 * et leurs coups se partagent entre les adversaires selon leur nombre. Derrière un premier rang plein, les armes longues
 * (Stack.reach, les lances des Humains) font frapper aussi le deuxième, aussi large, à une part de sa force.
 */
export function sharesOf(stacks: Stack[], health: number[], weights: number[], width: number): (k: number) => number[] {
  const standing = counts(stacks, health)
  const pans = weights.filter((weight) => weight > 0).length
  const melee = total(stacks.map((stack, i) => (stack.front ? standing[i] : 0)))
  const engaged = melee > 0 ? Math.min(1, (pans * width) / melee) : 0
  const second = melee > 0 ? Math.min(1 - engaged, (pans * width) / melee) : 0
  const people = total(weights)
  return (k) => stacks.map((stack) => (stack.front ? (engaged + second * (stack.reach ?? 0)) / pans : weights[k] / people))
}

/**
 * Un combattant de ton camp après les coups d'une manche (`before` : ses groupes debout au début de la manche ; `struck` :
 * après les coups ; `after` : la vie de ses groupes, que ses soins changent). Ses soigneurs encore debout, s'ils ont assez
 * de mana, rendent de la vie à ses troupes : des tombés se relèvent. Ses lanceurs de sorts qui ont frappé de leur sort
 * (s'il a frappé : `striking`), ou soigné, le paient ; tous récupèrent un peu de mana. Renvoie ce qu'il a perdu, ceux
 * qui se sont relevés, ses groupes debout (`left`), sa vie, son mana, ses sorts et ses lanceurs à court de mana. `gift` : ce que
 * lui rend la compétence que son héros vient de lancer.
 */
export function afterBlows(
  state: GameState,
  fighter: AllyFighter,
  stacks: Stack[],
  before: number[],
  struck: number[],
  after: number[],
  striking: boolean,
  gift: SkillGift = { heal: 0, mana: 0 },
) {
  const { healed: mended, casters: healers } = healTroops(fighter, struck, after, 1 + techBonus(state, 'heal'))
  let healed = mended
  if (gift.heal > 0) {
    UNIT_IDS.forEach((id, i) => {
      const missing = Math.max(0, fighter.sent[id] * troopHealth(fighter, UNITS[i]) - after[i])
      after[i] += missing * gift.heal
      healed += missing * gift.heal
    })
  }
  const left = counts(stacks, after)
  const health = emptyArmy()
  const lost: Partial<Army> = {}
  const raised: Partial<Army> = {}
  UNIT_IDS.forEach((id, i) => {
    health[id] = after[i]
    if (before[i] > struck[i]) lost[id] = before[i] - struck[i]
    if (left[i] > struck[i]) raised[id] = left[i] - struck[i]
  })
  const strikers = strikingCasters(UNIT_IDS, UNITS, fighter.mana, before, striking)
  const spells = UNIT_IDS.filter((id) => strikers.includes(id) || healers.includes(id))
  const mana = manaAfterRound(fighter.mana, castersIn(fighter.sent), spells, (id) => getUnit(id).spellCost ?? 0, gift.mana)
  const drained = CASTER_IDS.filter((id) => before[UNIT_IDS.indexOf(id)] > 0 && !canCast(getUnit(id).spellCost, fighter.mana[id]))
  return { healed, left, health, lost, raised, spells, mana, drained }
}

/** Ce que le journal d'une manche note, quand c'est arrivé : le cône du dragon, la compétence du héros, les soins, les sorts, les critiques et les esquives. */
export function noteDeeds(
  played: BattleRound,
  deeds: {
    breath: { foes: number; damage: number } | undefined
    skill: { foes: number; damage: number } | undefined
    healed: number
    raised: Partial<Army>
    spells: UnitId[]
    drained: UnitId[]
    crits: number
    evaded: number
  },
): void {
  if (deeds.breath) played.breath = { foes: deeds.breath.foes, damage: Math.round(deeds.breath.damage) }
  if (deeds.skill) played.skill = { foes: deeds.skill.foes, damage: Math.round(deeds.skill.damage) }
  if (Math.round(deeds.healed) > 0) played.healed = Math.round(deeds.healed)
  if (Object.keys(deeds.raised).length > 0) played.raised = deeds.raised
  if (deeds.spells.length > 0) played.spells = deeds.spells
  if (deeds.drained.length > 0) played.drained = deeds.drained
  if (Math.round(deeds.crits) > 0) played.crits = Math.round(deeds.crits)
  if (Math.round(deeds.evaded) > 0) played.evaded = Math.round(deeds.evaded)
}

/**
 * Après une manche, le héros, les gardes des Remparts et le dragon d'un combattant de ton camp, ses groupes après ses
 * troupes, dans cet ordre (`before`, `left` : debout avant et après ; `after` : leur vie) : leur vie, la rage du héros
 * (que sa compétence vient de vider : `skilled`), et ce que note le journal (sa chute, les gardes tombés, la chute du dragon).
 */
export function companionsAfter(
  state: GameState,
  fighter: AllyFighter,
  before: number[],
  left: number[],
  after: number[],
  skilled: boolean,
  played: BattleRound,
): Pick<AllyFighter, 'hero' | 'siege' | 'dragon'> {
  let index = UNIT_IDS.length
  let hero = fighter.hero
  if (hero) {
    const standing = left[index] > 0
    if (before[index] > 0 && !standing) played.heroFell = true
    const rage = skilled ? 0 : hero.rage
    const recruited = getHero(state, hero.id)
    const gain = recruited ? ragePerRound(recruited) : 0
    hero = { ...hero, health: after[index], rage: standing ? Math.min(RAGE_MAX, rage + gain) : rage }
    index++
  }
  let siege = fighter.siege
  if (siege) {
    played.guardsLost = before[index] - left[index]
    siege = { ...siege, guardHealth: after[index] }
    index++
    if (siege.golem) {
      if (before[index] > 0 && left[index] === 0) played.golemFell = true
      siege = { ...siege, golem: { ...siege.golem, health: after[index] } }
      index++
    }
  }
  let dragon = fighter.dragon
  if (dragon) {
    if (before[index] > 0 && left[index] === 0) played.dragonFell = true
    dragon = { ...dragon, health: after[index] }
  }
  return { hero, siege, dragon }
}

/**
 * Le premier rang d'un combattant de ton camp (`before` : ses groupes debout au début de la manche ; `pans` : un par
 * adversaire), quand tous ses soldats au corps à corps ne pouvaient pas se battre : ceux qui se sont battus, et combien ils étaient.
 */
export function frontNote(before: number[], pans: number, width: number): { engaged: number; melee: number } | null {
  const melee = UNIT_IDS.reduce((sum, _, i) => (inFront(UNITS[i].family) ? sum + before[i] : sum), 0)
  const engaged = Math.min(melee, pans * width)
  return engaged < melee ? { engaged, melee } : null
}

/**
 * Le moral d'une armée après une manche (`next`, qu'il change ; la cité n'en manque jamais) : ses pertes de la manche,
 * soins compris (`health` : la vie de ses groupes au début ; `after` : à la fin), et l'encerclement, dont l'Esprit de
 * son héros lui épargne une part (blessé, son héros la mène encore : son Esprit compte) ; et la chute de son héros. À
 * bout de moral, elle fuit, si elle n'est pas tombée : renvoie si elle fuit à cette manche.
 */
export function armyMorale(
  state: GameState,
  next: AllyFighter,
  morale: number,
  health: number[],
  after: number[],
  surrounded: boolean,
  played: BattleRound,
): boolean {
  if (next.army === null) return false
  const lostShare = next.start > 0 ? (total(health) - total(after)) / next.start : 0
  const leaderId = getArmy(state, next.army)?.hero ?? null
  const leader = leaderId === null ? undefined : getHero(state, leaderId)
  const steadiness = leader ? heroSteadiness(leader) : 0
  next.morale = moraleAfter(morale, lostShare, surrounded, steadfast(next), steadiness)
  if (played.heroFell) next.morale = Math.max(0, next.morale - HERO_FALL_MORALE)
  // Le Serment du roi : ses armées ne perdent pas courage.
  next.morale = Math.max(moraleFloor(state), next.morale)
  played.morale = Math.round(next.morale)
  if (next.morale <= 0 && !allyFallen(next)) {
    played.routed = true
    next.routed = true
    return true
  }
  return false
}

/** Le cône de flammes d'un dragon (son groupe), de la force de sa nature. */
export function flamesOf(dragon: Stack, nature: DragonNatureDef | null): Stack {
  return { ...dragon, attack: dragon.attack * DRAGON_BREATH_POWER * (nature?.breath ?? 1) }
}

/** Ce que valent les coups du dragon parti seul contre un boss (DRAGON_SOLO_BOSS) ; 1 pour tous les autres. */
function soloFactor(fighter: AllyFighter | FoeFighter, opponent: AllyFighter | FoeFighter): number {
  return isAlly(fighter) && !isAlly(opponent) && bossFoe(opponent) && soloFighter(fighter) ? DRAGON_SOLO_BOSS : 1
}

/** La vie qu'un adversaire peut encore perdre : sans limite, sauf un boss que seul un dragon sans armée combat (DRAGON_SOLO_BOSS_FLOOR). */
function soloRoom(battle: Battle, foe: AllyFighter | FoeFighter, health: number[]): number {
  const boss = isAlly(foe) ? undefined : bossFoe(foe)
  if (!boss || isAlly(foe) || foe.comrades || !battle.allies.every(soloFighter)) return Infinity
  const left = health[Object.keys(foe.enemies).indexOf(boss.id)] ?? 0
  return Math.max(0, left - DRAGON_SOLO_BOSS_FLOOR * BOSS_PARTS * getMonster(boss.id).health)
}

/** Le monde de ton camp autour de cet adversaire : combien d'armées, et combien de soldats debout (un héros compte comme plusieurs). */
export function pressureOn(state: GameState, battle: Battle, foe: FoeFighter): { armies: number; presence: number } {
  const around = opponentsOf(battle, foe).flatMap((ally) => {
    if (!isAlly(ally)) return []
    const { stacks, health } = allyStacks(state, ally)
    return [presence(stacks, health)]
  })
  return { armies: around.filter((count) => count > 0).length, presence: total(around) }
}

/** La part de ton camp dans ce qui entoure ce combattant : 1, sauf si d'autres joueurs le frappent aussi, dans leur partie. */
function ownShare(state: GameState, battle: Battle, fighter: AllyFighter | FoeFighter): number {
  if (isAlly(fighter) || !fighter.comrades || fighter.comrades.presence <= 0) return 1
  const { presence: own } = pressureOn(state, battle, fighter)
  return own / (own + fighter.comrades.presence)
}

export function playRound(state: GameState, battleId: number, at: number): GameState {
  const battle = getBattle(state, battleId)
  if (!battle) return state
  const groups = new Map<string, { stacks: Stack[]; health: number[] }>()
  for (const ally of battle.allies) groups.set(ally.ref, allyStacks(state, ally))
  for (const foe of battle.foes) groups.set(foe.ref, foeStacks(foe))
  // La vie de chaque groupe au fil de la manche : chaque temps frappe d'après ce qu'a laissé le précédent.
  const current = new Map<string, number[]>()
  for (const [ref, group] of groups) current.set(ref, [...group.health])

  const round = battle.round + 1
  const nature = dragonNature(state)
  // Les dragons qui crachent leur cône de flammes à cette manche : ils ne mordent pas.
  const breathing = new Set(battle.allies.filter(breathes).map((ally) => ally.ref))
  // Ce que chacun a infligé à chacun (une entrée par coup porté, pour les pertes et le butin). `extra` :
  // un cône de flammes ou la compétence d'un héros, qui ont chacun leur propre limite (roundCap).
  const strikes: { from: string; to: string; damage: number; extra: boolean }[] = []
  const hits = new Map<string, number[]>()
  const crits = new Map<string, number>()
  const evaded = new Map<string, number>()
  const poisoned = new Map<string, number>()
  const add = (map: Map<string, number>, ref: string, amount: number) => map.set(ref, (map.get(ref) ?? 0) + amount)
  const dealtTo = (from: string, to: string) =>
    strikes.reduce((sum, s) => (s.from === from && s.to === to && !s.extra ? sum + s.damage : sum), 0)
  // Des coups portent tous ensemble : la vie de leurs cibles baisse aussitôt.
  type Blow = { from: string; to: string; result: StrikeResult; extra: boolean }
  const land = (aimed: Blow[]): Blow[] => {
    // Tous ceux qui frappent la même cible se partagent ce qu'elle peut perdre dans la manche (MELEE_ROUND_LOSS).
    const blows = [...new Set(aimed.map((blow) => blow.to))].flatMap((to) => {
      const group = aimed.filter((blow) => blow.to === to)
      const target = fighterOf(battle, to)
      const room = (target?.start ?? 0) * MELEE_ROUND_LOSS * (target ? ownShare(state, battle, target) : 1) - total(hits.get(to) ?? [])
      const results = shareRoom(
        group.map((blow) => blow.result),
        target ? Math.min(room, soloRoom(battle, target, current.get(to)!)) : room,
      )
      return group.map((blow, i) => ({ ...blow, result: results[i] }))
    })
    for (const { from, to, result, extra } of blows) {
      const health = current.get(to)!
      result.damage.forEach((damage, i) => (health[i] = Math.max(0, health[i] - damage)))
      hits.set(
        to,
        (hits.get(to) ?? result.damage.map(() => 0)).map((sum, i) => sum + result.damage[i]),
      )
      strikes.push({ from, to, damage: total(result.damage), extra })
      add(crits, from, result.crits)
      add(evaded, to, result.dodged)
      if (result.poison > 0) add(poisoned, to, result.poison)
    }
    return blows
  }

  // Les compétences actives des héros, au début de la manche. Elles changent le moral de chacun
  // (`morale`), étourdissent des monstres (`stunned`) et inspirent leur armée (`inspired`).
  const morale = new Map<string, number>()
  const stunned = new Set<string>()
  const inspired = new Map<string, Boost>()
  const marked = new Map<string, { share: number; until: number }>()
  const gifts = new Map<string, SkillGift>()
  for (const ally of battle.allies) {
    const group = groups.get(ally.ref)!
    group.stacks = braced(group.stacks, ally.inspired, round)
  }
  const skills = new Map<string, { foes: number; damage: number }>()
  for (const ally of battle.allies) {
    const hero = ally.hero
    const leader = hero ? getHero(state, hero.id) : undefined
    if (!hero || !leader || hero.health <= 1e-9 || hero.rage < RAGE_MAX || !fighterOf(battle, ally.target)) continue
    const skill = getHeroDef(hero.id).active
    const power = skillPower(leader)
    // La cible de son armée, et les adversaires les plus proches qu'atteint son coup.
    const touched = coneTargets(state, battle, ally, at, skill.strike?.extra ?? 0)
    let damage = 0
    if (skill.strike) {
      const index = UNIT_IDS.length
      const hurt = 1 - hero.health / hero.start
      const blows = touched.map((foe) => {
        const luck = [state.seed, battle.id, round, ally.ref, 'compétence', foe.ref]
        const blow = skillBlow(groups.get(ally.ref)!.stacks[index], skill.strike!, power, hurt, bossFoe(foe) !== undefined)
        const result = strike(
          [blow],
          [current.get(ally.ref)![index]],
          groups.get(foe.ref)!.stacks,
          current.get(foe.ref)!,
          roundCap(foe.start),
          luck,
        )
        return { from: ally.ref, to: foe.ref, result, extra: true }
      })
      damage = land(blows).reduce((sum, blow) => sum + total(blow.result.damage), 0)
    }
    for (const foe of touched) {
      if (skill.stun) stunned.add(foe.ref)
      if (skill.fear && !fearless(state, foe)) morale.set(foe.ref, Math.max(0, (morale.get(foe.ref) ?? foe.morale) - skill.fear * power))
    }
    if (skill.rally) morale.set(ally.ref, Math.min(MORALE_MAX, (morale.get(ally.ref) ?? ally.morale) + skill.rally * power))
    if (skill.mark && touched[0]) {
      const share = Math.min(SKILL_CAPS.mark, skill.mark.share * power)
      marked.set(touched[0].ref, { share, until: round + skill.mark.rounds - 1 })
    }
    const boost = boostOf(skill, power, round)
    if (boost) {
      inspired.set(ally.ref, boost)
      const group = groups.get(ally.ref)!
      group.stacks = braced(group.stacks, boost, round)
    }
    payInBlood(skill, current.get(ally.ref)!)
    gifts.set(ally.ref, giftOf(skill, power))
    skills.set(ally.ref, { foes: touched.length, damage })
  }

  // Le facteur des coups d'un combattant : sa place (`flank` : son bonus de côté ou de dos, sur sa cible ;
  // une riposte frappe de face, car l'assaillant regarde celui qu'il frappe), l'encerclement, le gel d'un
  // cône de Givre, le moral, et l'élan que lui donne la compétence de son héros.
  const factorOf = (fighter: AllyFighter | FoeFighter, flank: number) => {
    let factor = (1 + flank) * (encircled(battle, fighter.ref) ? 1 - ENCIRCLED_ATTACK_MALUS : 1)
    if ('foe' in fighter && charging(fighter, round)) factor *= bossFoe(fighter)!.charge!.factor
    if ('foe' in fighter && fighter.chilled === round) factor *= 1 - (nature?.chill ?? 0)
    if ((morale.get(fighter.ref) ?? fighter.morale) < MORALE_SHAKEN) factor *= 1 - MORALE_SHAKEN_MALUS
    if (isAlly(fighter)) {
      const boost = inspired.get(fighter.ref) ?? fighter.inspired
      if (boost && boost.until >= round) factor *= 1 + boost.attack
    }
    return factor
  }

  // Combien un combattant a encore de monde debout (un héros attire les coups comme plusieurs) : quand un
  // combattant en frappe plusieurs, ses coups se partagent d'après ce nombre.
  const presenceOf = (ref: string) => presence(groups.get(ref)!.stacks, current.get(ref)!)

  // La largeur d'un pan : combien de soldats au corps à corps s'y battent à la fois.
  const width = frontRank(state)
  const breaths = new Map<string, { foes: string[]; damage: number }>()
  for (const speed of [3, 2, 1]) {
    const blows: Blow[] = []
    for (const fighter of [...battle.allies, ...battle.foes]) {
      // Étourdi par la compétence d'un héros, il ne frappe pas de la manche.
      if (stunned.has(fighter.ref)) continue
      // Sa cible, et ceux qui le frappent : il riposte contre chacun (celui qui n'a plus personne debout
      // n'en reçoit plus). Chacun touche un de ses pans.
      const opponents = opponentsOf(battle, fighter)
      const weights = opponents.map((opponent) => presenceOf(opponent.ref))
      if (total(weights) <= 0) continue
      // Les armées d'autres joueurs qui le frappent aussi prennent leur part de ses coups (dans leur partie).
      const comrades = isAlly(fighter) ? undefined : fighter.comrades
      const all = comrades ? [...weights, ...Array<number>(comrades.armies).fill(comrades.presence / comrades.armies)] : weights
      const from = groups.get(fighter.ref)!
      const shareOf = sharesOf(from.stacks, current.get(fighter.ref)!, all, width)
      // Le dragon qui crache son cône ne mord pas : c'est le dernier groupe de son camp.
      const bite = breathing.has(fighter.ref) ? from.stacks.length - 1 : -1
      opponents.forEach((opponent, k) => {
        if (weights[k] <= 0) return
        const aimed = opponent.ref === fighter.target
        const factor = factorOf(fighter, aimed ? flankBonus(relativeSlot(battle, fighter)) : 0)
        const mark = isAlly(opponent) ? 1 : markOf(marked.get(opponent.ref) ?? opponent.marked, round)
        const striking = strikingAt(from.stacks, speed, factor * mark * soloFactor(fighter, opponent), bite)
        if (striking.every((stack) => stack.attack <= 0)) return
        const cap = Math.max(0, roundCap(opponent.start) - dealtTo(fighter.ref, opponent.ref))
        const luck = aimed
          ? [state.seed, battle.id, round, fighter.ref, speed]
          : [state.seed, battle.id, round, fighter.ref, speed, 'riposte', opponent.ref]
        const into = groups.get(opponent.ref)!.stacks
        const result = strike(striking, current.get(fighter.ref)!, into, current.get(opponent.ref)!, cap, luck, shareOf(k))
        blows.push({ from: fighter.ref, to: opponent.ref, result, extra: false })
      })
    }
    // Le cône de flammes, au temps du dragon : il touche la cible de l'armée, puis les adversaires les
    // plus proches. Chaque adversaire touché ne perd qu'une part de sa vie, comme sous les coups d'un assaillant de plus.
    for (const ally of battle.allies) {
      if (!breathing.has(ally.ref)) continue
      const from = groups.get(ally.ref)!
      const last = from.stacks.length - 1
      if ((from.stacks[last].stats?.speed ?? 2) !== speed) continue
      const flames = flamesOf(from.stacks[last], nature)
      const burned = coneTargets(state, battle, ally, at, DRAGON_BREATH_TARGETS + (nature?.extraTargets ?? 0))
      for (const foe of burned) {
        const luck = [state.seed, battle.id, round, ally.ref, 'souffle', foe.ref]
        const result = strike(
          [{ ...flames, attack: flames.attack * soloFactor(ally, foe) }],
          [current.get(ally.ref)![last]],
          groups.get(foe.ref)!.stacks,
          current.get(foe.ref)!,
          roundCap(foe.start),
          luck,
        )
        blows.push({ from: ally.ref, to: foe.ref, result, extra: true })
      }
      breaths.set(ally.ref, { foes: burned.map((foe) => foe.ref), damage: 0 })
    }
    // Les coups de ce temps portent tous ensemble.
    for (const { from, result, extra } of land(blows)) {
      const breath = extra ? breaths.get(from) : undefined
      if (breath) breath.damage += total(result.damage)
    }
  }
  const burned = new Set([...breaths.values()].flatMap((breath) => breath.foes))
  // Ceux qui fuient à la fin de la manche, et ce que chacun des tiens combattait (pour son journal).
  const fleeing = new Set<string>()

  // Les monstres reçoivent leurs coups ; ceux qu'ils perdent sont comptés à ceux des tiens qui les ont frappés,
  // avec l'expérience qu'ils valent (selon la taille de leur bande).
  const kills = new Map<string, Monsters>()
  const xpBy = new Map<string, number>()
  const foes = battle.foes.map((spent) => {
    const group = groups.get(spent.ref)!
    const ids = Object.keys(spent.enemies) as MonsterId[]
    const before = counts(group.stacks, group.health)
    // Ses lanceurs de sorts qui ont frappé de leur sort le paient ; tous récupèrent un peu de mana.
    const cast = strikingCasters(ids, ids.map(getMonster), spent.mana, before, opponentsOf(battle, spent).length > 0)
    const mana = manaAfterRound(spent.mana, monsterCastersIn(spent.enemies), cast, (id) => getMonster(id).spellCost ?? 0)
    const after = current.get(spent.ref)!
    const struck = counts(group.stacks, after)
    const strikers = strikes.filter((s) => s.to === spent.ref)
    ids.forEach((id, i) => {
      apportion(
        before[i] - struck[i],
        strikers.map((s) => s.damage),
      ).forEach((count, k) => {
        if (count === 0) return
        const tally = { ...(kills.get(strikers[k].from) ?? {}) }
        tally[id] = (tally[id] ?? 0) + count
        kills.set(strikers[k].from, tally)
        xpBy.set(strikers[k].from, (xpBy.get(strikers[k].from) ?? 0) + (count * getMonster(id).xp) / spent.growth)
      })
    })
    // Les monstres qui se régénèrent (les trolls) : chacun de ceux qui sont encore debout retrouve une part
    // de sa vie (sans dépasser la vie du groupe au début de la mêlée) ; moins ils sont, moins ils en regagnent.
    let regen = 0
    ids.forEach((id, i) => {
      const rate = getMonster(id).stats?.regen ?? 0
      if (rate <= 0 || after[i] <= 1e-9) return
      const each = getMonster(id).health
      const living = Math.ceil(after[i] / each - 1e-9)
      const full = (spent.enemies[id] ?? 0) * each
      // (Combattus par plusieurs joueurs, ils se régénèrent un peu dans la partie de chacun.)
      const gained = Math.min(full - after[i], (rate * living * each) / (1 + (spent.comrades?.players.length ?? 0)))
      if (gained > 0) {
        after[i] += gained
        regen += gained
      }
    })
    // Les têtes d'un boss repoussent, quand on ne le frappe pas assez fort.
    const boss = bossFoe(spent)
    const body = boss ? ids.indexOf(boss.id) : -1
    let power = boss?.charge && charging(spent, round) ? round : spent.power
    if (boss?.regrow && body >= 0 && after[body] > 1e-9) {
      const players = 1 + (spent.comrades?.players.length ?? 0)
      const whole = BOSS_PARTS * getMonster(boss.id).health
      const full = (spent.enemies[boss.id] ?? 0) * getMonster(boss.id).health - (spent.comrades?.dealt[boss.id] ?? 0)
      const gained = Math.min(full - after[body], (boss.regrow.share * whole) / players)
      if (group.health[body] - after[body] < (boss.regrow.below * whole) / players && gained > 0) {
        after[body] += gained
        regen += gained
        power = round
      }
    }
    const damageBy = { ...spent.damageBy }
    for (const s of strikers) damageBy[s.from] = (damageBy[s.from] ?? 0) + s.damage
    const health: Monsters = {}
    ids.forEach((id, i) => (health[id] = after[i]))
    const taken = total(hits.get(spent.ref) ?? [])
    const lostShare = spent.start > 0 ? (total(group.health) - total(after)) / spent.start : 0
    const dealt: Monsters = { ...spent.dealt }
    ids.forEach((id, i) => (dealt[id] = (dealt[id] ?? 0) + group.health[i] - after[i]))
    const updated: FoeFighter = {
      ...spent,
      ...(state.commonMonsters ? { dealt } : {}),
      mana,
      health,
      taken,
      damageBy,
      crits: Math.round(crits.get(spent.ref) ?? 0),
      evaded: Math.round(evaded.get(spent.ref) ?? 0),
      regen: Math.round(regen),
    }
    if (stunned.has(spent.ref)) updated.stunned = round
    if (marked.has(spent.ref)) updated.marked = marked.get(spent.ref)
    // Ses petits accourent.
    if (boss?.brood && round % boss.brood.every === 0 && body >= 0 && after[body] > 1e-9) {
      const { monster, count, max } = boss.brood
      const each = getMonster(monster).health
      const room = Math.max(0, Math.min(count, max - Math.ceil((health[monster] ?? 0) / each - 1e-9)))
      updated.enemies = { ...spent.enemies, [monster]: (spent.enemies[monster] ?? 0) + room }
      updated.health = { ...health, [monster]: (health[monster] ?? 0) + room * each }
      if (room > 0) power = round
    }
    if (power !== undefined) updated.power = power
    const brave = fearless(state, updated)
    updated.morale = moraleAfter(morale.get(spent.ref) ?? spent.morale, lostShare, encircled(battle, spent.ref), brave)
    if (!brave && updated.morale <= 0 && sumOf(foeSurvivors(updated)) > 0) {
      updated.routed = true
      fleeing.add(spent.ref)
    }
    if (!burned.has(spent.ref)) return updated
    // Touché par le cône : il brûle, et un dragon de Givre l'affaiblit pour la manche suivante.
    const chilled = (nature?.chill ?? 0) > 0 ? round + 1 : spent.chilled
    return { ...updated, burned: round, chilled }
  })

  // Les tiens reçoivent les leurs, et chacun note la manche dans son journal.
  const allies = battle.allies.map((ally) => {
    const group = groups.get(ally.ref)!
    const after = current.get(ally.ref)!
    const before = counts(group.stacks, group.health)
    // Le poison des manches d'avant ronge ses troupes (pas le héros, ni les gardes, ni le dragon), selon leur nombre.
    let poisonDamage = 0
    if (ally.poison) {
      const troops = UNIT_IDS.map((_, i) => (after[i] > 1e-9 ? before[i] : 0))
      const people = total(troops)
      if (people > 0) {
        UNIT_IDS.forEach((_, i) => {
          const share = (ally.poison!.damage * troops[i]) / people
          const bite = Math.min(after[i], share)
          after[i] -= bite
          poisonDamage += bite
        })
      }
    }
    const struck = counts(group.stacks, after)
    const { healed, left, health, lost, raised, spells, mana, drained } = afterBlows(
      state,
      ally,
      group.stacks,
      before,
      struck,
      after,
      opponentsOf(battle, ally).length > 0,
      gifts.get(ally.ref),
    )
    const taken = total(hits.get(ally.ref) ?? []) + poisonDamage
    const played: BattleRound = {
      dealt: Math.round(strikes.reduce((sum, s) => (s.from === ally.ref && !s.extra ? sum + s.damage : sum), 0)),
      taken: Math.round(taken),
      lost,
      enemyLost: kills.get(ally.ref) ?? {},
    }
    if (kills.has(ally.ref)) played.xp = Math.round((xpBy.get(ally.ref) ?? 0) * 100) / 100
    const breath = breaths.get(ally.ref)
    const skill = skills.get(ally.ref)
    noteDeeds(played, {
      breath: breath && { foes: breath.foes.length, damage: breath.damage },
      skill,
      healed,
      raised,
      spells,
      drained,
      crits: crits.get(ally.ref) ?? 0,
      evaded: evaded.get(ally.ref) ?? 0,
    })
    if (Math.round(poisonDamage) > 0) played.poisoned = Math.round(poisonDamage)
    const { hero, siege, dragon } = companionsAfter(state, ally, before, left, after, skill !== undefined, played)
    const flank = ally.target === null ? 'front' : flankOf(relativeSlot(battle, ally))
    if (flank !== 'front') played.flank = flank
    const attackers = battle.foes.filter((foe) => foe.target === ally.ref).length
    if (attackers > 1) played.attackers = attackers
    // Ceux contre qui elle a riposté (ceux qui la frappaient, sa cible mise à part), s'ils ont pris des coups.
    const riposte = new Set(strikes.filter((s) => s.from === ally.ref && !s.extra && s.to !== ally.target && s.damage > 0).map((s) => s.to))
    if (riposte.size > 0) played.riposte = riposte.size
    const front = frontNote(before, opponentsOf(battle, ally).length, width)
    if (front) played.front = front
    const surrounded = encircled(battle, ally.ref)
    if (surrounded) played.encircled = true
    // Les adversaires qu'elle combattait (sa cible, et ceux qui la frappaient) et qui s'enfuient.
    const fought = battle.foes.filter((foe) => fleeing.has(foe.ref) && (foe.ref === ally.target || foe.target === ally.ref))
    if (fought.length > 0) played.fled = fought.length
    // Le poison des coups de cette manche agira aux suivantes ; celui d'avant s'épuise.
    const fresh = poisoned.get(ally.ref) ?? 0
    const lasting = ally.poison && ally.poison.rounds > 1 ? { damage: ally.poison.damage, rounds: ally.poison.rounds - 1 } : null
    const poison = fresh > 1e-9 ? { damage: Math.max(fresh, lasting?.damage ?? 0), rounds: POISON_ROUNDS } : lasting
    // L'élan de la compétence de son héros dure quelques manches.
    const boost = inspired.get(ally.ref) ?? (ally.inspired && ally.inspired.until > round ? ally.inspired : null)
    const next: AllyFighter = {
      ...ally,
      health,
      hero,
      siege,
      dragon,
      mana,
      taken,
      poison,
      inspired: boost,
      rounds: [...ally.rounds, played],
    }
    armyMorale(state, next, morale.get(ally.ref) ?? ally.morale, group.health, after, surrounded, played)
    return next
  })

  return settleRound(updateBattle(state, { ...battle, round: battle.round + 1, allies, foes }), battleId, at)
}

/**
 * Après une manche : les monstres tombés quittent la mêlée (leur butin se partage), et ceux qui fuient
 * aussi (c'est comme s'ils étaient vaincus), puis les tiens. Quand tous les monstres sont tombés ou ont
 * fui, c'est une victoire pour tous les tiens, même ceux qui tombent ou fuient dans la même manche. Une
 * armée à bout de moral se retire. Au-delà de MAX_BATTLE_ROUNDS, chacun repart sans vainqueur. Sinon,
 * ceux dont la cible est partie en choisissent une autre.
 */
export function settleRound(state: GameState, battleId: number, at: number): GameState {
  const battle = getBattle(state, battleId)
  if (!battle) return state
  const fallen = battle.foes.filter((foe) => foe.routed || foeFallen(foe))
  let next = state
  for (const foe of fallen) next = foeFalls(next, battleId, foe.ref, at)
  if (fallen.length === battle.foes.length) {
    next = countVictory(next)
    if (battle.allies.some((ally) => ally.army !== null)) next = drumVictory(next)
    for (const ally of battle.allies) next = leave(next, battleId, ally.ref, at, 'victory')
    return removeBattle(next, battleId)
  }
  for (const ally of battle.allies) {
    if (!allyFallen(ally)) continue
    next = leave(next, battleId, ally.ref, at, 'defeat')
    // La cité est tombée : le siège est fini.
    if (!getBattle(next, battleId)) return next
  }
  // Les armées à bout de moral fuient : elles rentrent à la cité avec leurs survivants.
  const routed = battle.allies.filter((ally) => ally.routed && !allyFallen(ally))
  for (const ally of routed) next = leave(next, battleId, ally.ref, at, 'retreat')
  const current = getBattle(next, battleId)
  if (!current) return next
  if (current.allies.length === 0) {
    return closeBattle(
      next,
      battleId,
      at,
      routed.flatMap((ally) => (ally.army === null ? [] : [ally.army])),
    )
  }
  if (current.round >= MAX_BATTLE_ROUNDS) {
    for (const ally of current.allies) next = leave(next, battleId, ally.ref, at, 'draw')
    return closeBattle(next, battleId, at)
  }
  return retarget(next, battleId, at)
}

/** Un raid du grand assaut qui visait ta cité est repoussé : des heures de production. */
export function assaultReward(state: GameState, at: number): GameState {
  return grantReward(state, { kind: 'assault', at, resources: productionReward(state, ASSAULT_REWARD_HOURS) })
}

/**
 * Un adversaire tombe : il quitte la mêlée, et son butin se partage entre ceux des tiens qui l'ont
 * frappé, selon leurs coups. Une bande ou un camp vaincus disparaissent. Le gardien de la clef la laisse
 * à l'armée qui l'a frappé le plus fort.
 */
function foeFalls(state: GameState, battleId: number, ref: string, at: number): GameState {
  const battle = getBattle(state, battleId)
  const foe = battle?.foes.find((f) => f.ref === ref)
  if (!battle || !foe) return state
  const boss = bossFoe(foe)
  const loot = boss ? {} : foeLoot(foe.foe)
  const weights = battle.allies.map((ally) => foe.damageBy[ally.ref] ?? 0)
  // Vaincu avec d'autres joueurs, il laisse à chacun sa part, d'après leurs coups : la leur n'est à aucun des tiens.
  const others = sumOf(foe.comrades?.dealt ?? {})
  const own = total(weights)
  const part = others > 0 ? own / (own + others) : 1
  const shares = battle.allies.map(() => ({}) as Partial<Resources>)
  for (const id of RESOURCE_IDS) {
    const sharing = others > 0 || own > 0 ? [...weights, others] : weights.map((_, i) => (i === 0 ? 1 : 0))
    apportion(loot[id] ?? 0, sharing).forEach((amount, i) => {
      if (amount > 0 && i < shares.length) shares[i][id] = amount
    })
  }
  // Un objet, peut-être : il revient à celui des tiens qui l'a le plus frappé.
  const drop = boss ? null : itemDrop(state, battleId, foe, part)
  const finder = battle.allies.reduce<AllyFighter | undefined>(
    (best, ally) => (!best || (foe.damageBy[ally.ref] ?? 0) > (foe.damageBy[best.ref] ?? 0) ? ally : best),
    undefined,
  )
  const item: Item | null = drop && finder ? { id: state.nextId, ...drop } : null
  // Une pierre de passage, plus rarement : elle rejoint aussitôt la cité.
  const stones = state.travelStones + (stoneDrop(state, battleId, foe, part) ? 1 : 0)
  let next = updateBattle(item ? { ...state, nextId: state.nextId + 1, travelStones: stones } : { ...state, travelStones: stones }, {
    ...battle,
    foes: battle.foes.filter((f) => f.ref !== ref),
    allies: battle.allies.map((ally, i) => ({
      ...ally,
      loot: mergeLoot(ally.loot, shares[i]),
      found: item && ally.ref === finder?.ref ? [...ally.found, item] : ally.found,
    })),
  })
  // Un boss laisse à chacun selon la vie qu'il lui a prise. Au carnet, il n'est plus là.
  if (boss) {
    const band = foe.band === null ? undefined : getBand(next, foe.band)
    if (band) next = studyBoss(next, band, 0, at)
    for (const { ref: ally } of battle.allies) {
      const spoils = bossSpoils(next, getBattle(next, battleId)!, foe, boss, ally, true)
      next = updateBattle(spoils.state, spoils.battle)
    }
  }
  const stats = next.stats
  const kind = foe.foe
  if (kind.type === 'camp') {
    next = {
      ...next,
      stats: { ...stats, campsDefeated: { ...stats.campsDefeated, [kind.kind]: (stats.campsDefeated[kind.kind] ?? 0) + 1 } },
    }
    next = removeCamp(recordActivity(next, 'hunt', HUNT_POINTS.camp, at), kind.camp, at)
  } else if (kind.type === 'place') {
    // Le lieu saint reste : une autre compagnie de gardiens attendra la prochaine armée.
    next = {
      ...next,
      stats: { ...stats, placeVictories: { ...stats.placeVictories, [kind.place]: (stats.placeVictories[kind.place] ?? 0) + 1 } },
    }
    next = recordActivity(next, 'hunt', HUNT_POINTS.guardians, at)
  } else if (kind.type === 'band') {
    // Un raid arrêté en chemin, ou aux portes, n'atteindra jamais la cité : il est repoussé.
    next = {
      ...next,
      stats: { ...stats, bandsDefeated: stats.bandsDefeated + 1, raidsRepelled: stats.raidsRepelled + (kind.raid ? 1 : 0) },
    }
    // Le grand campement de la bande, si elle en vient.
    const encampment = foe.band === null ? null : (getBand(next, foe.band)?.encampment ?? null)
    const points = boss
      ? HUNT_POINTS.boss
      : kind.raid
        ? HUNT_POINTS.raid
        : kind.invasion
          ? HUNT_POINTS.invader
          : encampment !== null
            ? HUNT_POINTS.chief
            : HUNT_POINTS.band
    next = recordActivity(next, 'hunt', points, at)
    // Chaque raid du grand assaut repoussé rapporte des heures de production à la cité qu'il visait, en plus de son butin.
    if (kind.assault && !kind.victim) next = assaultReward(next, at)
    if (foe.band !== null) next = removeBand(next, foe.band, at, true)
    if (kind.kind === 'keeper' && encampment !== null) {
      const bearers = battle.allies.filter((ally) => ally.army !== null)
      const bearer = bearers.reduce<AllyFighter | undefined>(
        (best, ally) => (!best || (foe.damageBy[ally.ref] ?? 0) > (foe.damageBy[best.ref] ?? 0) ? ally : best),
        undefined,
      )
      const army = bearer?.army == null ? undefined : getArmy(next, bearer.army)
      next = army ? updateArmy(next, { ...army, keys: [...army.keys, encampment] }) : returnKey(next, encampment, at)
    }
  }
  return next
}

/**
 * Un des tiens quitte la mêlée (tombé, en retraite, vainqueur, ou sans vainqueur) : on écrit son
 * rapport. Une armée anéantie disparaît ; sinon elle emporte sa part du butin, dans la limite de ce
 * que portent ses survivants. Attaquée en chemin, elle reprend sa route ; sinon elle attend sur place.
 */
export function leave(state: GameState, battleId: number, ref: string, at: number, outcome: Outcome): GameState {
  let battle = getBattle(state, battleId)
  if (!battle?.allies.some((a) => a.ref === ref)) return state
  // Un boss encore debout laisse déjà à cette armée ce qu'elle lui a pris.
  for (const foe of battle.foes) {
    const boss: BossDef | undefined = bossFoe(foe)
    if (boss && outcome !== 'defeat') ({ state, battle } = bossSpoils(state, battle, foe, boss, ref, false))
  }
  const ally = battle.allies.find((a) => a.ref === ref)!
  if (ally.army === null) return leaveCity(state, battle, ally, at, outcome)
  let next = updateBattle(state, { ...battle, allies: battle.allies.filter((a) => a.ref !== ref) })
  const { troops: survivors } = allySurvivors(ally)
  const lost = emptyArmy()
  for (const id of UNIT_IDS) lost[id] = ally.sent[id] - survivors[id]
  const enemyLost = addMonsters(ally.rounds.map((round) => round.enemyLost))
  const xp = roundsXp(ally.rounds)
  const withDragon = dragonAfterBattle(next, ally, xp, at, outcome)
  next = withDragon.state
  const army = getArmy(next, ally.army)
  const hero = army?.hero == null ? undefined : getHero(next, army.hero)
  let heroGain: HeroGain | null = null
  if (hero) {
    // Tombé au combat, ou toute son armée tombée autour de lui : il se repose avant de se battre de nouveau.
    const gained = heroGains(next, hero, xp, ally.hero !== null && (ally.hero.health <= 1e-9 || outcome === 'defeat'), at)
    next = gained.state
    heroGain = gained.gain
    if (ally.trophy && outcome !== 'defeat') {
      const won = winTrophy(next, hero.id, ally.trophy)
      if (won !== next) heroGain = { ...heroGain, trophy: ally.trophy }
      next = won
    }
  }
  const fallen = allyFallen(ally)
  const room = army && !fallen ? armyCapacity(next, army, survivors) - loadSize(army.load) : 0
  const loot = outcome === 'defeat' ? {} : fitLoad(ally.loot, room)
  // Les objets trouvés partent au coffre de la cité ; anéantie, l'armée les perd.
  const items = outcome === 'defeat' ? [] : ally.found
  next = stash(next, items)
  const report = allyReport(battle, ally, at, outcome, lost, enemyLost, loot, heroGain, withDragon.gain, null, items)
  next = { ...next, reports: [report, ...next.reports].slice(0, MAX_REPORTS) }
  if (!army) return next
  // Les tombés sont blessés : ils suivent l'armée, avec ceux d'avant.
  const wounded = addArmies(army.wounded, lost)
  if (fallen) {
    // Plus personne debout : on ramène ses blessés à la cité, et ses clefs retournent à leurs gardiens.
    return returnKeys(carryHome(removeArmy(next, army.id), wounded, army.position, at), army.keys, at)
  }
  // Sans vainqueur, les bandes rencontrées ne l'attaqueront plus d'elles-mêmes. Mais fuir ne protège de rien : elles
  // peuvent la poursuivre et l'attaquer de nouveau, même si elle les avait semées avant.
  const met = ally.met.flatMap((m) => (m.ref.startsWith('band:') ? [Number(m.ref.slice(5))] : []))
  const others = army.fought.filter((id) => !met.includes(id))
  const fought = outcome === 'retreat' ? others : [...others, ...met]
  const escaped = outcome === 'retreat' ? army.escaped.filter((id) => !met.includes(id)) : army.escaped
  // Blessé, le dragon quitte l'armée pour regagner son aire.
  const dragon = army.dragon && !withDragon.gain?.wounded
  // Ses lanceurs de sorts gardent le mana qui leur reste : il remontera hors combat.
  const mana: ManaPool = { points: keepMana(ally.mana, castersIn(survivors)), at }
  const after: FieldArmy = { ...army, troops: survivors, wounded, load: mergeLoot(army.load, loot), fought, escaped, dragon, mana }
  // En déroute, elle rentre à la cité.
  if (ally.routed) return updateArmy(next, { ...after, status: 'marching', order: { type: 'city' }, plan: [] })
  if (ally.ambush && army.order !== null) return updateArmy(next, { ...after, status: 'marching' })
  // Victorieuse, elle passe à l'étape suivante de son plan ; sinon, elle l'abandonne et attend tes ordres.
  return updateArmy(next, outcome === 'victory' ? nextStep(next, after) : { ...after, status: 'idle', order: null, plan: [] })
}

/** Le rapport d'un des tiens qui quitte la mêlée. */
function allyReport(
  battle: Battle,
  ally: AllyFighter,
  at: number,
  outcome: Outcome,
  lost: Army,
  enemyLost: Monsters,
  loot: Partial<Resources>,
  hero: HeroGain | null,
  dragon: DragonGain | null,
  siege: SiegeReport | null,
  items: Item[] = [],
): BattleReport {
  const foes = ally.met.map((m) => m.foe)
  return {
    at,
    startedAt: ally.joinedAt,
    army: ally.army,
    foe: foes[0] ?? { type: 'trap' },
    foes,
    ambush: ally.ambush,
    outcome,
    sent: { ...ally.sent },
    lost,
    wounded: { ...lost },
    enemies: addMonsters(ally.met.map((m) => m.monsters)),
    enemyLost,
    loot,
    starving: ally.starving,
    rounds: ally.rounds,
    hero,
    siege,
    dragon,
    ...(ally.routed && outcome === 'retreat' ? { routed: true as const } : {}),
    ...(items.length > 0 ? { items } : {}),
    ...(battle.comrades ? { comrades: battle.comrades } : {}),
  }
}

/**
 * Plus personne de ton camp dans la mêlée : elle se termine. Les bandes gardent leurs survivants, et
 * reprennent leur ronde (ou la regagnent, si elles avaient poursuivi une armée), ou leur marche sur la cité.
 * `fled` : les armées qui viennent de fuir. Une bande qui peut courir se lance derrière celle qu'elle frappait (ou la
 * première), après s'être regroupée (REGROUP_SECONDS).
 */
export function closeBattle(state: GameState, battleId: number, at: number, fled: number[] = []): GameState {
  const battle = getBattle(state, battleId)
  if (!battle) return state
  let next = removeBattle(state, battleId)
  for (const foe of battle.foes) {
    const band = foe.band === null ? undefined : getBand(next, foe.band)
    if (!band) continue
    const monsters = foeLeft(foe)
    const boss = bossOf(band.kind)
    if (boss) next = studyBoss(next, band, monsters[boss.id] ?? 0, at)
    // Ses lanceurs de sorts gardent le mana qui leur reste : il remontera pendant sa ronde.
    const mana: ManaPool<MonsterId> = { points: keepMana(foe.mana, monsterCastersIn(monsters)), at }
    const prey = canChase(band) ? (fled.find((id) => foe.target === armyRef(id)) ?? fled[0]) : undefined
    const after: Band = { ...band, monsters, mana, regroupUntil: at + REGROUP_SECONDS * SECOND }
    next = updateBand(
      next,
      prey !== undefined || band.chase
        ? { ...after, chase: { army: prey ?? null, position: bandPosition(band, at) } }
        : { ...after, since: at },
    )
  }
  return next
}

/**
 * Ceux dont la cible est partie (tombée, en retraite) en choisissent une autre : d'abord un de leurs
 * assaillants, sinon l'adversaire le plus proche autour duquel il reste une place. Faute de place, ils attendent.
 */
export function retarget(state: GameState, battleId: number, at: number): GameState {
  let battle = getBattle(state, battleId)
  if (!battle) return state
  for (const { ref } of [...battle.allies, ...battle.foes]) {
    const fighter = fighterOf(battle, ref)
    if (!fighter || (fighter.target !== null && fighterOf(battle, fighter.target))) continue
    const opponents: (AllyFighter | FoeFighter)[] = isAlly(fighter) ? battle.foes : battle.allies
    let choice: { target: string; slot: number } | null = null
    for (const attacker of opponents.filter((o) => o.target === ref)) {
      const slot = freeSlot(battle, attacker.ref, (attacker.slot + 4) % 8)
      if (slot !== null) {
        choice = { target: attacker.ref, slot }
        break
      }
    }
    if (!choice) {
      const here = fighterPosition(state, ref, at)
      const nearest = [...opponents].sort(
        (a, b) => distance(here, fighterPosition(state, a.ref, at)) - distance(here, fighterPosition(state, b.ref, at)),
      )
      for (const opponent of nearest) {
        const slot = freeSlot(battle, opponent.ref, directionOf(fighterPosition(state, opponent.ref, at), here))
        if (slot !== null) {
          choice = { target: opponent.ref, slot }
          break
        }
      }
    }
    battle = replaceFighter(battle, { ...fighter, target: choice?.target ?? null, slot: choice?.slot ?? fighter.slot })
  }
  return updateBattle(state, noteMeetings(battle))
}

/** Après le départ d'une armée en retraite : la mêlée continue sans elle (les autres couvrent sa fuite), ou se termine, et on la poursuit. */
export function afterLeave(state: GameState, battleId: number, armyId: number, at: number): GameState {
  const battle = getBattle(state, battleId)
  if (!battle) return state
  return battle.allies.length === 0 ? closeBattle(state, battleId, at, [armyId]) : retarget(state, battleId, at)
}

/** Ton armée se tourne vers un autre adversaire de sa mêlée, sans quitter le combat. */
export function switchTarget(state: GameState, battle: Battle, ally: AllyFighter, foe: FoeFighter, at: number): GameState {
  const wanted = directionOf(fighterPosition(state, foe.ref, at), fighterPosition(state, ally.ref, at))
  const slot = freeSlot(battle, foe.ref, wanted)
  if (slot === null) return state
  return updateBattle(state, noteMeetings(replaceFighter(battle, { ...ally, target: foe.ref, slot })))
}

// --- Les sièges : la cité dans la mêlée ---

export const BESIEGED = 'La cité est assiégée : tes troupes défendent les remparts'

/** Le siège en cours, s'il y en a un : un raid se bat aux portes de la cité. */
export function siegeOf(state: GameState): Battle | undefined {
  return state.battles.find((battle) => battle.allies.some((ally) => ally.ref === CITY_REF))
}

/** La part de leur vie qu'ont perdue les défenseurs de la cité dans une bataille, de 0 à 1 : ce qu'elle a eu de dur. */
export function hurtShare(city: AllyFighter): number {
  const { start, now } = fighterHealth(city)
  return start > 0 ? Math.min(1, Math.max(0, 1 - now / start)) : 0
}

/** Les défenseurs de la cité dans cette bataille (les autres alliés sont des armées venues les aider), s'il y en a. */
export function cityDefenders(battle: Battle | undefined): AllyFighter | undefined {
  return battle?.allies.find((ally) => ally.army === null)
}

/** Ce qu'un raid victorieux emporte : une part de ce que le Château ne protège pas, dans la limite de ce que portent les monstres. */
export function plunderOf(state: GameState, monsters: Monsters): Partial<Resources> {
  const safe = protectedAmount(state)
  const wanted = RESOURCE_IDS.map((id) => Math.max(0, state.resources[id] - safe) * RAID_PLUNDER_SHARE)
  const sum = wanted.reduce((a, b) => a + b, 0)
  // Chaque monstre emporte RAID_LOAD_PER_MONSTER, et RAID_LOAD_GROWTH fois plus à chaque palier.
  const room = (Object.entries(monsters) as [MonsterId, number | undefined][]).reduce(
    (total, [id, count]) => total + (count ?? 0) * RAID_LOAD_PER_MONSTER * RAID_LOAD_GROWTH ** (getMonster(id).tier - 1),
    0,
  )
  const share = sum === 0 ? 0 : Math.min(1, room / sum)
  const plunder: Partial<Resources> = {}
  RESOURCE_IDS.forEach((id, i) => {
    // Le petit ajout évite qu'un calcul qui tombe juste (24) ne soit arrondi à 23 (23,999999…).
    const amount = Math.floor(wanted[i] * share + 1e-9)
    if (amount > 0) plunder[id] = amount
  })
  return plunder
}

/**
 * La cité quitte la mêlée : le siège se termine. Repoussés, les raids ont laissé leur butin, qui
 * rejoint les réserves ; vainqueurs, ils pillent la cité (tous ensemble), puis les monstres la laissent
 * tranquille un moment. L'assaut abîme la cité (damageCity). Les défenseurs tombés sont blessés : ils vont à l'hôpital. Les raids encore debout s'en vont, et les armées venues aider la cité repartent,
 * sans vainqueur.
 */
function leaveCity(state: GameState, battle: Battle, ally: AllyFighter, at: number, outcome: Outcome): GameState {
  const { troops: survivors, guards: guardsLeft } = allySurvivors(ally)
  const lost = emptyArmy()
  const troops = { ...state.troops }
  // Les troupes arrivées dans la cité pendant le siège (entraînées, soignées, ou rentrées) ne se sont pas battues.
  const others = emptyArmy()
  for (const id of UNIT_IDS) {
    lost[id] = ally.sent[id] - survivors[id]
    troops[id] = Math.max(0, troops[id] - lost[id])
    others[id] = Math.max(0, state.troops[id] - ally.sent[id])
  }
  // Les défenseurs gardent le mana qui leur reste, et le partagent avec ceux qui ne se sont pas battus.
  const garrisonMana = mergeMana({ points: ally.mana, at }, survivors, state.garrisonMana, others, at)
  const enemyLost = addMonsters(ally.rounds.map((round) => round.enemyLost))
  const plunder = outcome === 'defeat' ? plunderOf(state, addMonsters(battle.foes.map(foeSurvivors))) : {}
  const withDragon = dragonAfterBattle(state, ally, roundsXp(ally.rounds), at, outcome)
  const guards = ally.siege?.guards ?? 0
  const golem = golemFate(ally)
  const worn = damageCity(state, outcome === 'defeat', hurtShare(ally), `siège ${battle.id}`, at)
  const siege: SiegeReport = {
    guards,
    guardsLost: guards - guardsLeft,
    ...(golem ? { golem } : {}),
    healed: emptyArmy(),
    plunder,
    damage: worn.damage,
  }
  const items = outcome === 'defeat' ? [] : ally.found
  const report = allyReport(battle, ally, at, outcome, lost, enemyLost, ally.loot, null, withDragon.gain, siege, items)
  let next: GameState = {
    ...withDragon.state,
    conditions: worn.state.conditions,
    troops,
    garrisonMana,
    wounded: admitWounded(state, lost).wounded,
    resources: addResources(addResources(state.resources, ally.loot), plunder, -1),
    reports: [report, ...state.reports].slice(0, MAX_REPORTS),
    // Après un pillage, les monstres sont repus : le prochain raid attendra.
    nextRaidAt: outcome === 'defeat' ? Math.max(state.nextRaidAt ?? 0, at + RAID_RESPITE_SECONDS * SECOND) : state.nextRaidAt,
  }
  next = stash(next, items)
  next = updateBattle(next, { ...battle, allies: battle.allies.filter((a) => a.ref !== CITY_REF) })
  if (outcome === 'victory') return next
  for (const other of battle.allies) if (other.ref !== CITY_REF) next = leave(next, battle.id, other.ref, at, 'draw')
  for (const raid of battle.foes) if (raid.band !== null) next = removeBand(next, raid.band, at)
  return removeBattle(next, battle.id)
}

// --- Les victoires, contre des monstres ou d'autres joueurs ---

/** Une victoire de plus : contre des monstres, ou contre un autre joueur (qui compte aussi à part, `counter`). */
export function countVictory(state: GameState, counter: 'citiesPlundered' | 'attacksRepelled' | null = null): GameState {
  const stats = { ...state.stats, victories: state.stats.victories + 1 }
  if (counter) stats[counter] += 1
  return { ...state, stats }
}

// --- Les rencontres avec l'armée d'un autre joueur (duels.ts) ---

/** Combien de manches de cette bataille sont jouées à l'instant `at`. */
export function duelRound(duel: Duel, at: number): number {
  return Math.min(duel.result.rounds.length, Math.max(0, Math.floor((at - duel.startAt) / (BATTLE_ROUND_SECONDS * SECOND))))
}

/** Cette armée peut-elle battre en retraite ? Pas quand la bataille s'achève. */
export function checkWithdraw(duel: Duel, at: number): Check {
  const open = !duel.cut && duelRound(duel, at) + 1 < duel.result.rounds.length
  return open ? { ok: true } : { ok: false, reason: 'La bataille s’achève : trop tard pour battre en retraite' }
}
