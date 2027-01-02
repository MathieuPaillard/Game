// Les ordres du joueur, sous une forme simple qui peut voyager jusqu'au serveur.
// Le navigateur et le serveur les appliquent avec exactement les mêmes règles.

import {
  ATTRIBUTE_IDS,
  BUILDINGS,
  FAMILIES,
  GEAR_PIECES,
  HEAL_RESERVES,
  HEROES,
  PLAN_MAX_STEPS,
  RALLY_DELAYS,
  SLOTS,
  QUESTS,
  SPELLS,
  TECHS,
  UNIT_IDS,
  WORLD,
  type Army,
  type AttributeId,
  type BuildingId,
  type Family,
  type GearPiece,
  type HeroId,
  type SlotId,
  type SpellId,
  type TechId,
  type UnitId,
} from './config.ts'
import { isPlaceId, type PlaceId } from './holy.ts'
import { CITY_SIZE } from './layout.ts'
import {
  advance,
  arrangeBuilding,
  castSpell,
  checkArrange,
  checkAttribute,
  checkCast,
  checkEquip,
  checkSalvage,
  checkUnequip,
  checkClaim,
  checkCraft,
  checkDismiss,
  checkFinish,
  checkHatch,
  checkAutoHealing,
  checkHealing,
  checkMarch,
  checkOrder,
  checkPlan,
  checkRecruit,
  checkRepair,
  checkResearch,
  checkScout,
  checkTalent,
  checkTraining,
  checkUpgrade,
  claimQuest,
  dismissTroops,
  emptyArmy,
  equipItem,
  finishNow,
  talentsOf,
  hatchEgg,
  learnTalent,
  orderArmy,
  raiseAttribute,
  recruitHero,
  resetPlots,
  salvageItem,
  sendScout,
  setPlan,
  setTrial,
  startCrafting,
  startMarch,
  setAutoHealing,
  startHealing,
  startRepair,
  startResearch,
  startTraining,
  startUpgrade,
  unequipItem,
  checkPacked,
  checkRest,
  NO_SUPPLIES,
  restArmy,
  type Check,
  type ConditionId,
  type GameState,
  type Target,
  type Supplies,
} from './rules.ts'

export type Action =
  | { type: 'upgrade'; building: BuildingId }
  /** Réparer un bâtiment, la garnison, ou tout ce qui est abîmé. */
  | { type: 'repair'; target: ConditionId | 'all' }
  /** Poser un bâtiment à cette place de la cité. */
  | { type: 'arrange'; building: BuildingId; x: number; y: number }
  /** Remettre tous les bâtiments à leur place de départ. */
  | { type: 'resetPlots' }
  | { type: 'research'; tech: TechId }
  /** La Forge fabrique le niveau suivant d'une arme ou d'une armure, pour une famille de troupes. */
  | { type: 'craft'; family: Family; piece: GearPiece }
  | { type: 'train'; unit: UnitId; count: number }
  | { type: 'dismiss'; troops: Army }
  /** Soigner des blessés à l'hôpital. */
  | { type: 'heal'; troops: Army }
  /** Allumer ou couper les soins automatiques, et choisir la réserve qu'ils ne touchent pas (HEAL_RESERVES). */
  | { type: 'autoHeal'; on: boolean; reserve: number }
  /** Recruter un héros. */
  | { type: 'recruit'; hero: HeroId }
  /** Placer un point de talent d'un héros. */
  | { type: 'talent'; hero: HeroId; talent: string }
  /** Placer un point d'attribut d'un héros. */
  | { type: 'attribute'; hero: HeroId; attribute: AttributeId }
  /** Un héros prend un objet du coffre (à la cité), ou en rend un. */
  | { type: 'equip'; item: number; hero: HeroId }
  | { type: 'unequip'; hero: HeroId; slot: SlotId }
  /** Fondre un objet du coffre : il rapporte de l'or. */
  | { type: 'salvage'; item: number }
  /** Recevoir la récompense d'un objectif atteint. */
  | { type: 'claim'; quest: string }
  /** Lancer un sort de la Tour des mages. */
  | { type: 'cast'; spell: SpellId }
  /** Couver l'œuf de dragon dans l'Aire du dragon. */
  | { type: 'hatch' }
  /** Une armée sort de la cité, avec un premier ordre, peut-être un héros à sa tête, et peut-être le dragon. */
  | MarchAction
  /** Un nouvel ordre pour une armée déjà dehors : aller ailleurs, attaquer, récolter, rentrer. */
  | { type: 'order'; army: number; target: Target }
  /** Le plan de marche d'une armée dehors : ses étapes après l'ordre en cours (elles remplacent l'ancien plan). */
  | { type: 'plan'; army: number; steps: Target[] }
  /** Une armée dehors monte son campement là où elle est, pour soigner ses blessés. */
  | { type: 'rest'; army: number }
  /** Un éclaireur part explorer cet endroit de la grande carte. */
  | { type: 'scout'; x: number; y: number }
  /** Activer ou couper le mode d'essai (parties sans compte : le serveur refuse cet ordre). */
  | { type: 'trial'; on: boolean }
  /** Le mode d'essai : terminer tout de suite ce qui est en cours (le serveur refuse aussi cet ordre). */
  | { type: 'finish' }

/** Une armée sort de la cité. Sans héros ni dragon, ces champs sont absents. */
export interface MarchAction {
  type: 'march'
  target: Target
  troops: Army
  hero?: HeroId | null
  dragon?: boolean
  /** Ses bandages et ses provisions. */
  supplies?: Supplies
}

/** La partie après un ordre, et la raison du refus si l'ordre était impossible. */
export type ActionResult = { ok: true; state: GameState } | { ok: false; reason: string; state: GameState }

/**
 * Une attaque contre la cité d'un autre joueur (`target` : son compte). Elle passe par le serveur seul, qui connaît
 * les autres cités : une nouvelle armée sort de la cité (ses troupes, son héros, le dragon), ou une armée déjà dehors
 * y marche (`army`).
 */
/** Le poste d'une guilde que vise une attaque ou une garnison : une tour ou un fort (son numéro sur le serveur), ou un lieu saint. */
export type PostRequest = { structure: number } | { place: PlaceId }

/** L'armée d'une attaque ou d'une garnison : une nouvelle, qui sort de la cité, ou une armée déjà dehors. */
export type ArmyRequest = { troops: Army; hero: HeroId | null; dragon: boolean; supplies: Supplies } | { army: number }

/**
 * Une attaque : sur la cité d'un autre joueur (`target`, son compte), sur le poste d'une autre guilde (`post`), ou sur
 * l'armée d'un autre joueur (`prey` : son compte, et son numéro chez lui).
 */
export type WarRequest = ({ target: number } | { post: PostRequest } | { prey: PreyRequest }) & ArmyRequest
export interface PreyRequest {
  account: number
  army: number
}

/** Une garnison : le poste de sa guilde, et l'armée qui va le tenir. */
export type GarrisonRequest = { post: PostRequest } & ArmyRequest

/** Un espionnage : la cité d'un autre joueur (`target`, son compte), ou le poste d'une autre guilde (`post`). */
export type SpyRequest = { target: number } | { post: PostRequest }

/** L'ordre est-il possible dans cet état de la partie ? Sinon, pourquoi ? */
export function checkAction(state: GameState, action: Action): Check {
  switch (action.type) {
    case 'upgrade':
      return checkUpgrade(state, action.building)
    case 'repair':
      return checkRepair(state, action.target)
    case 'arrange':
      return checkArrange(state, action.building, { x: action.x, y: action.y })
    case 'resetPlots':
      return { ok: true }
    case 'research':
      return checkResearch(state, action.tech)
    case 'craft':
      return checkCraft(state, action.family, action.piece)
    case 'train':
      return checkTraining(state, action.unit, action.count)
    case 'dismiss':
      return checkDismiss(state, action.troops)
    case 'heal':
      return checkHealing(state, action.troops)
    case 'autoHeal':
      return checkAutoHealing(state)
    case 'recruit':
      return checkRecruit(state, action.hero)
    case 'talent':
      return checkTalent(state, action.hero, action.talent)
    case 'attribute':
      return checkAttribute(state, action.hero, action.attribute)
    case 'equip':
      return checkEquip(state, action.item, action.hero)
    case 'unequip':
      return checkUnequip(state, action.hero, action.slot)
    case 'salvage':
      return checkSalvage(state, action.item)
    case 'claim':
      return checkClaim(state, action.quest)
    case 'cast':
      return checkCast(state, action.spell)
    case 'hatch':
      return checkHatch(state)
    case 'march': {
      const check = checkMarch(state, action.target, action.troops, action.hero ?? null, action.dragon ?? false)
      return checkPacked(check, state, action.troops, action.supplies ?? NO_SUPPLIES)
    }
    case 'rest':
      return checkRest(state, action.army)
    case 'order':
      return checkOrder(state, action.army, action.target)
    case 'plan':
      return checkPlan(state, action.army, action.steps)
    case 'scout':
      return checkScout(state, { x: action.x, y: action.y })
    case 'trial':
      return { ok: true }
    case 'finish':
      return checkFinish(state)
  }
}

/** Fait avancer la partie jusqu'à `now`, puis applique l'ordre s'il est possible à cet instant. */
export function performAction(state: GameState, action: Action, now: number): ActionResult {
  const current = advance(state, now)
  const check = checkAction(current, action)
  if (!check.ok) return { ok: false, reason: check.reason, state: current }
  return { ok: true, state: run(current, action, now) }
}

function run(state: GameState, action: Action, now: number): GameState {
  switch (action.type) {
    case 'upgrade':
      return startUpgrade(state, action.building, now)
    case 'repair':
      return startRepair(state, action.target, now)
    case 'arrange':
      return arrangeBuilding(state, action.building, { x: action.x, y: action.y }, now)
    case 'resetPlots':
      return resetPlots(state, now)
    case 'research':
      return startResearch(state, action.tech, now)
    case 'craft':
      return startCrafting(state, action.family, action.piece, now)
    case 'train':
      return startTraining(state, action.unit, action.count, now)
    case 'dismiss':
      return dismissTroops(state, action.troops, now)
    case 'heal':
      return startHealing(state, action.troops, now)
    case 'autoHeal':
      return setAutoHealing(state, action.on, action.reserve, now)
    case 'recruit':
      return recruitHero(state, action.hero, now)
    case 'talent':
      return learnTalent(state, action.hero, action.talent, now)
    case 'attribute':
      return raiseAttribute(state, action.hero, action.attribute, now)
    case 'equip':
      return equipItem(state, action.item, action.hero, now)
    case 'unequip':
      return unequipItem(state, action.hero, action.slot, now)
    case 'salvage':
      return salvageItem(state, action.item, now)
    case 'claim':
      return claimQuest(state, action.quest, now)
    case 'cast':
      return castSpell(state, action.spell, now)
    case 'hatch':
      return hatchEgg(state, now)
    case 'march':
      return startMarch(state, action.target, action.troops, now, action.hero ?? null, action.dragon ?? false, action.supplies)
    case 'rest':
      return restArmy(state, action.army, now)
    case 'order':
      return orderArmy(state, action.army, action.target, now)
    case 'plan':
      return setPlan(state, action.army, action.steps, now)
    case 'scout':
      return sendScout(state, { x: action.x, y: action.y }, now)
    case 'trial':
      return setTrial(state, action.on, now)
    case 'finish':
      return finishNow(state, now)
  }
}

// --- Vérifier un ordre venu de l'extérieur ---

const BUILDING_IDS = BUILDINGS.map((building) => building.id)
const REPAIR_TARGETS: (ConditionId | 'all')[] = [...BUILDING_IDS, 'garrison', 'all']
const TECH_IDS = TECHS.map((tech) => tech.id)
/** Le nom d'un camp : `camp-57` (les règles vérifient ensuite qu'il est bien sur la carte). */
const CAMP_ID = /^camp-\d{1,15}$/
const HERO_IDS = HEROES.map((hero) => hero.id)
const QUEST_IDS = QUESTS.map((quest) => quest.id)
const SPELL_IDS = SPELLS.map((spell) => spell.id)
const SLOT_IDS = SLOTS.map((slot) => slot.id)
/** Bien plus que ce qu'une armée peut compter : écarte seulement les nombres absurdes. */
const MAX_COUNT = 1_000_000_000

/**
 * Le serveur ne fait pas confiance aux ordres qu'il reçoit : n'importe qui peut lui envoyer
 * n'importe quoi. Renvoie l'ordre s'il est bien formé (des noms qui existent, des nombres
 * entiers), ou null sinon. Les règles vérifient ensuite s'il est possible. Le mode d'essai et son
 * bouton « Terminer » ne sont jamais acceptés : ils ne servent qu'aux parties sans compte.
 */
export function parseAction(input: unknown): Action | null {
  if (!isRecord(input)) return null
  switch (input.type) {
    case 'upgrade':
      return isOneOf(input.building, BUILDING_IDS) ? { type: 'upgrade', building: input.building } : null
    case 'repair':
      return isOneOf(input.target, REPAIR_TARGETS) ? { type: 'repair', target: input.target } : null
    case 'arrange':
      return isOneOf(input.building, BUILDING_IDS) && isCoordinate(input.x, CITY_SIZE.width) && isCoordinate(input.y, CITY_SIZE.height)
        ? { type: 'arrange', building: input.building, x: input.x, y: input.y }
        : null
    case 'resetPlots':
      return { type: 'resetPlots' }
    case 'research':
      return isOneOf(input.tech, TECH_IDS) ? { type: 'research', tech: input.tech } : null
    case 'craft':
      return isOneOf(input.family, FAMILIES) && isOneOf(input.piece, GEAR_PIECES)
        ? { type: 'craft', family: input.family, piece: input.piece }
        : null
    case 'train':
      return isOneOf(input.unit, UNIT_IDS) && isCount(input.count) ? { type: 'train', unit: input.unit, count: input.count } : null
    case 'dismiss': {
      const troops = parseArmy(input.troops)
      return troops ? { type: 'dismiss', troops } : null
    }
    case 'heal': {
      const troops = parseArmy(input.troops)
      return troops ? { type: 'heal', troops } : null
    }
    case 'autoHeal':
      return typeof input.on === 'boolean' && isOneOf(input.reserve, HEAL_RESERVES)
        ? { type: 'autoHeal', on: input.on, reserve: input.reserve }
        : null
    case 'recruit':
      return isOneOf(input.hero, HERO_IDS) ? { type: 'recruit', hero: input.hero } : null
    case 'claim':
      return isOneOf(input.quest, QUEST_IDS) ? { type: 'claim', quest: input.quest } : null
    case 'cast':
      return isOneOf(input.spell, SPELL_IDS) ? { type: 'cast', spell: input.spell } : null
    case 'talent': {
      if (!isOneOf(input.hero, HERO_IDS)) return null
      const talents = talentsOf(input.hero).map((talent) => talent.id)
      return isOneOf(input.talent, talents) ? { type: 'talent', hero: input.hero, talent: input.talent } : null
    }
    case 'attribute':
      return isOneOf(input.hero, HERO_IDS) && isOneOf(input.attribute, ATTRIBUTE_IDS)
        ? { type: 'attribute', hero: input.hero, attribute: input.attribute }
        : null
    case 'equip':
      return isCount(input.item) && isOneOf(input.hero, HERO_IDS) ? { type: 'equip', item: input.item, hero: input.hero } : null
    case 'unequip':
      return isOneOf(input.hero, HERO_IDS) && isOneOf(input.slot, SLOT_IDS) ? { type: 'unequip', hero: input.hero, slot: input.slot } : null
    case 'salvage':
      return isCount(input.item) ? { type: 'salvage', item: input.item } : null
    case 'hatch':
      return { type: 'hatch' }
    case 'rest':
      return isCount(input.army) ? { type: 'rest', army: input.army } : null
    case 'march': {
      const target = parseTarget(input.target)
      const troops = parseArmy(input.troops)
      if (!target || !troops) return null
      const march: MarchAction = { type: 'march', target, troops }
      // Le héros est facultatif : absent ou null, l'armée part sans héros.
      if (input.hero !== undefined && input.hero !== null) {
        if (!isOneOf(input.hero, HERO_IDS)) return null
        march.hero = input.hero
      }
      // Le dragon aussi : absent ou false, il reste dans son aire.
      if (input.dragon !== undefined && input.dragon !== false) {
        if (input.dragon !== true) return null
        march.dragon = true
      }
      // Les bandages et les provisions de même : absents, elle part sans.
      if (input.supplies !== undefined) {
        const supplies = parseSupplies(input.supplies)
        if (!supplies) return null
        march.supplies = supplies
      }
      return march
    }
    case 'order': {
      const target = parseTarget(input.target)
      return isCount(input.army) && target ? { type: 'order', army: input.army, target } : null
    }
    case 'plan': {
      if (!isCount(input.army) || !Array.isArray(input.steps) || input.steps.length > PLAN_MAX_STEPS) return null
      const steps = input.steps.map(parseTarget)
      return steps.every((step) => step !== null) ? { type: 'plan', army: input.army, steps } : null
    }
    case 'scout':
      return isCoordinate(input.x, WORLD.width) && isCoordinate(input.y, WORLD.height) ? { type: 'scout', x: input.x, y: input.y } : null
    default:
      return null
  }
}

/** Une attaque envoyée au serveur, si elle est bien formée (sinon null) : les règles vérifient ensuite qu'elle est possible. */
export function parseWar(input: unknown): WarRequest | null {
  if (!isRecord(input)) return null
  const { target, post, prey, ...rest } = input
  const army = parseArmyRequest(rest)
  if (!army) return null
  if (prey !== undefined) {
    if (target !== undefined || post !== undefined || !isRecord(prey) || Object.keys(prey).length !== 2) return null
    return isCount(prey.account) && prey.account > 0 && isCount(prey.army)
      ? { prey: { account: prey.account, army: prey.army }, ...army }
      : null
  }
  if (target !== undefined && post === undefined) return isCount(target) && target > 0 ? { target, ...army } : null
  const parsed = post !== undefined && target === undefined ? parsePost(post) : null
  return parsed && { post: parsed, ...army }
}

/** Une garnison venue du navigateur, vérifiée comme une attaque : le poste, puis l'armée. */
export function parseGarrison(input: unknown): GarrisonRequest | null {
  if (!isRecord(input)) return null
  const { post, ...rest } = input
  const parsed = parsePost(post)
  const army = parseArmyRequest(rest)
  return parsed && army && { post: parsed, ...army }
}

/** Une armée qui rejoint un ralliement : toujours une nouvelle armée, avec un héros à sa tête. */
export interface RallyArmyRequest {
  troops: Army
  hero: HeroId
  dragon: boolean
  supplies: Supplies
}

/** Un ralliement à lancer : sa cible (un camp, une bande d'un grand campement, ou la cité d'un joueur, par son compte), son délai en minutes, et l'armée du meneur. */
export interface RallyRequest extends RallyArmyRequest {
  target: Target | { type: 'player'; account: number }
  delay: number
}

export function parseRallyArmy(input: unknown): RallyArmyRequest | null {
  const army = isRecord(input) ? parseArmyRequest(input) : null
  return army && 'troops' in army && army.hero
    ? { troops: army.troops, hero: army.hero, dragon: army.dragon, supplies: army.supplies }
    : null
}

function parseRallyTarget(target: unknown): RallyRequest['target'] | null {
  if (isRecord(target) && target.type === 'player') {
    const { account } = target
    return Object.keys(target).length === 2 && isCount(account) && account > 0 ? { type: 'player', account } : null
  }
  const aim = parseTarget(target)
  return aim?.type === 'camp' || aim?.type === 'band' ? aim : null
}

export function parseRally(input: unknown): RallyRequest | null {
  if (!isRecord(input)) return null
  const { target, delay, ...rest } = input
  const aim = parseRallyTarget(target)
  const army = parseRallyArmy(rest)
  if (!army || !aim) return null
  return typeof delay === 'number' && RALLY_DELAYS.includes(delay) ? { target: aim, delay, ...army } : null
}

/** Un espionnage venu du navigateur : une cité (un compte) ou un poste, et rien d'autre. */
export function parseSpy(input: unknown): SpyRequest | null {
  if (!isRecord(input) || Object.keys(input).length !== 1) return null
  if (input.target !== undefined) return isCount(input.target) && input.target > 0 ? { target: input.target } : null
  const post = parsePost(input.post)
  return post && { post }
}

/** Un poste : une tour ou un fort (un numéro), ou un lieu saint qui existe ; rien d'autre. */
function parsePost(value: unknown): PostRequest | null {
  if (!isRecord(value) || Object.keys(value).length !== 1) return null
  if (value.structure !== undefined) return isCount(value.structure) && value.structure > 0 ? { structure: value.structure } : null
  return isPlaceId(value.place) ? { place: value.place } : null
}

/** L'armée d'une attaque ou d'une garnison : une armée déjà dehors (`army`), ou des troupes, un héros et le dragon. */
function parseArmyRequest(input: Record<string, unknown>): ArmyRequest | null {
  if (input.army !== undefined) {
    if (Object.keys(input).some((key) => key !== 'army')) return null
    return isCount(input.army) ? { army: input.army } : null
  }
  if (Object.keys(input).some((key) => !['troops', 'hero', 'dragon', 'supplies'].includes(key))) return null
  const troops = parseArmy(input.troops)
  if (!troops) return null
  // Le héros et le dragon sont facultatifs : absents (ou null, false), l'armée part sans eux.
  const hero = input.hero ?? null
  if (hero !== null && !isOneOf(hero, HERO_IDS)) return null
  const dragon = input.dragon ?? false
  if (typeof dragon !== 'boolean') return null
  const supplies = input.supplies === undefined ? { ...NO_SUPPLIES } : parseSupplies(input.supplies)
  return supplies && { troops, hero, dragon, supplies }
}

function parseSupplies(value: unknown): Supplies | null {
  if (!isRecord(value) || Object.keys(value).length !== 2) return null
  const { bandages, rations } = value
  return isCount(bandages) && isCount(rations) ? { bandages, rations } : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isOneOf<T extends string | number>(value: unknown, allowed: readonly T[]): value is T {
  return (allowed as readonly unknown[]).includes(value)
}

/** Le numéro d'un gisement ou d'une bande : ceux qui sont communs à tous les joueurs en ont de très grands. */
function isMapId(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_COUNT
}

/** Un nombre de la carte : entre 0 et `max`. */
function isCoordinate(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max
}

/**
 * Une cible : un endroit de la carte, un camp qui existe, une bande ou un gisement désignés par
 * leur numéro (les règles vérifient qu'ils sont là), ou la cité.
 */
function parseTarget(value: unknown): Target | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'point':
      return isCoordinate(value.x, WORLD.width) && isCoordinate(value.y, WORLD.height) ? { type: 'point', x: value.x, y: value.y } : null
    case 'camp':
      return typeof value.camp === 'string' && CAMP_ID.test(value.camp) ? { type: 'camp', camp: value.camp } : null
    case 'band':
      return isMapId(value.band) ? { type: 'band', band: value.band } : null
    case 'node':
      return isMapId(value.node) ? { type: 'node', node: value.node } : null
    case 'place':
      return isPlaceId(value.place) ? { type: 'place', place: value.place } : null
    case 'city':
      return { type: 'city' }
    default:
      return null
  }
}

/** Une armée : un nombre entier par type de troupe (0 s'il manque), et rien d'autre. */
function parseArmy(value: unknown): Army | null {
  if (!isRecord(value)) return null
  if (Object.keys(value).some((key) => !isOneOf(key, UNIT_IDS))) return null
  const army = emptyArmy()
  for (const id of UNIT_IDS) {
    const count = value[id] ?? 0
    if (!isCount(count)) return null
    army[id] = count
  }
  return army
}
