// La cité : ses ressources et leur production, l'entretien des troupes, les chantiers, les recherches et les rangs,
// l'entraînement, l'hôpital, les Remparts et l'Entrepôt, les sorts, les objectifs, les événements et ce que change sa guilde.

import {
  BARRACKS_SPEED_PER_LEVEL,
  BUILDINGS,
  CAMP_KINDS,
  CIRCLE_LEVEL_STEP,
  CONTRACT_GOALS,
  CONTRACT_REWARD_HOURS,
  COST_POWER,
  DRAGON_BASE_XP,
  DRAGON_MAX_LEVEL,
  DRAGON_UPKEEP_PER_LEVEL,
  DRAGON_XP_GROWTH,
  DURATION_POWER,
  FESTIVAL_REWARD_BOOST,
  GIFT_CASTLE_LEVEL,
  GUILD_HALL_BOOST,
  GUILD_TECHS,
  HEAL_COST_SHARE,
  HEAL_TIME_SHARE,
  HOSPITAL_BEDS_BASE,
  LEVEL_OFFSET,
  MAX_EVENT_REWARDS,
  MAX_LEVEL,
  MAX_RANK,
  PRODUCTION_POWER,
  PROTECTED_BASE,
  QUESTS,
  RANK_NUMERALS,
  RANK_STEP,
  RESOURCE_IDS,
  SECOND_CONSTRUCTION_CASTLE_LEVEL,
  SLOTS,
  SPELLS,
  TECHS,
  TIER_REWARD_HOURS,
  TIER_STONES,
  TRAINING_BATCH_PER_LEVEL,
  UNIT_IDS,
  UNITS,
  WALL_GUARDS_PER_LEVEL,
  WALL_HEALTH_HALF_LEVEL,
  WALL_HEALTH_MAX,
  type ActivityId,
  type Army,
  type BuildingDef,
  type BuildingId,
  type Family,
  type GuildTechDef,
  type LineId,
  type QuestDef,
  type QuestGoal,
  type ResourceId,
  type Resources,
  type SpellDef,
  type SpellEffect,
  type SpellId,
  type TechDef,
  type TechEffect,
  type TechId,
  type UnitDef,
  type UnitId,
} from './config.ts'
import { challengesAt, contractsOf, openContractDays, type ChallengeInstance } from './events.ts'
import { getPlace, placeEffects } from './holy.ts'
import type { ActiveSpell, ChallengeProgress, Check, Construction, EventReward, GameState, GuildLink, HelpWork, Training } from './state.ts'
import { ofResource } from './words.ts'
import {
  addArmies,
  apportion,
  armySize,
  byId,
  emptyArmy,
  emptyResources,
  getBuilding,
  getRace,
  getTech,
  getUnit,
  HOUR,
  SECOND,
} from './basics.ts'

// --- Ressources et production ---

export function canAfford(resources: Resources, cost: Partial<Resources>): boolean {
  return RESOURCE_IDS.every((id) => resources[id] >= (cost[id] ?? 0))
}

/** Peut-on payer ? Sinon, ce qui manque : « Il manque 65 de mana et 120 de pierre ». */
export function checkCost(resources: Resources, cost: Partial<Resources>): Check {
  const short = RESOURCE_IDS.filter((id) => resources[id] < (cost[id] ?? 0))
  if (short.length === 0) return { ok: true }
  const missing = short.map((id) => `${Math.ceil((cost[id] ?? 0) - resources[id])} ${ofResource(id)}`)
  const list = missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(', ')} et ${missing[missing.length - 1]}`
  return { ok: false, reason: `Il manque ${list}` }
}

/** Peut-on payer ce coût avec les réserves ? */
export function checkPay(state: GameState, cost: Partial<Resources>): Check {
  return checkCost(state.resources, cost)
}

/** Ajoute (ou retire, avec sign = -1) des ressources. */
export function addResources(resources: Resources, delta: Partial<Resources>, sign = 1): Resources {
  const result = { ...resources }
  for (const id of RESOURCE_IDS) result[id] += sign * (delta[id] ?? 0)
  return result
}

/** Production par heure d'un bâtiment à un niveau donné, bonus de race et de recherches compris. */
export function buildingOutput(state: GameState, building: BuildingDef, level: number): number {
  if (!building.produces || !building.baseProductionPerHour || level <= 0) return 0
  const raceBonus = getRace(state.race).productionBonus[building.produces] ?? 0
  const researchBonus = techBonus(state, 'production', building.produces)
  const magic = spellBonus(state, 'production', building.produces)
  return building.baseProductionPerHour * levelScale(level, PRODUCTION_POWER) * (1 + raceBonus + researchBonus + magic)
}

/** Production totale de la cité, par heure et par ressource. */
export function productionPerHour(state: GameState): Resources {
  const total = emptyResources()
  for (const building of BUILDINGS) {
    if (building.produces) {
      total[building.produces] += buildingOutput(state, building, state.levels[building.id])
    }
  }
  return total
}

// --- Entretien des troupes ---

/** Toutes les troupes du joueur : celles de la cité et celles qui sont dehors. */
export function allTroops(state: GameState): Army {
  const all = { ...state.troops }
  for (const id of UNIT_IDS) all[id] = troopCount(state, id)
  return all
}

/** Combien de troupes de cette sorte a le joueur, dans la cité et dehors. */
function troopCount(state: GameState, id: UnitId): number {
  return state.armies.reduce((sum, army) => sum + army.troops[id], state.troops[id])
}

/** Nourriture mangée chaque heure par les troupes (dans la cité comme en campagne) et par le dragon. */
export function upkeepPerHour(state: GameState): number {
  const troops = UNITS.reduce((sum, unit) => sum + troopCount(state, unit.id) * unit.upkeepPerHour, 0)
  return troops + DRAGON_UPKEEP_PER_LEVEL * dragonLevel(state)
}

/** Ce que la cité gagne vraiment chaque heure : la production, moins l'entretien des troupes. */
export function netPerHour(state: GameState): Resources {
  const rates = productionPerHour(state)
  rates.food -= upkeepPerHour(state)
  return rates
}

/** Dans combien de temps (en millisecondes) la nourriture sera épuisée, ou null si elle ne baisse pas. */
export function timeUntilFamine(state: GameState): number | null {
  const net = netPerHour(state).food
  if (net >= 0) return null
  return (state.resources.food / -net) * HOUR
}

/**
 * Famine : les réserves de nourriture sont vides et les fermes ne suffisent plus.
 * Les troupes ont faim et se battent moins bien (voir STARVATION_ATTACK_MALUS).
 */
export function isStarving(state: GameState): boolean {
  return state.resources.food < 1 && netPerHour(state).food < 0
}

// --- Constructions ---

/**
 * Ce qu'un niveau vaut par rapport au niveau 1, pour une croissance de cette puissance :
 * ((niveau + LEVEL_OFFSET) / (1 + LEVEL_OFFSET)) ^ puissance. Douce au début, elle ne s'emballe pas sur
 * cinquante niveaux, comme le ferait une croissance exponentielle.
 */
export function levelScale(level: number, power: number): number {
  return ((level + LEVEL_OFFSET) / (1 + LEVEL_OFFSET)) ** power
}

/** Combien de fois plus que le niveau 1 dure le niveau `level` : level ^ DURATION_POWER. */
export function levelDuration(level: number): number {
  return Math.max(1, level) ** DURATION_POWER
}

/** Le niveau le plus haut d'un bâtiment : MAX_LEVEL, ou moins quand les suivants ne changeraient rien. */
export function maxLevelOf(building: BuildingDef): number {
  return building.maxLevel ?? MAX_LEVEL
}

/** Coût d'un niveau : le coût de base, grandi par levelScale (COST_POWER). */
export function levelCost(baseCost: Partial<Resources>, level: number): Partial<Resources> {
  const cost: Partial<Resources> = {}
  for (const id of RESOURCE_IDS) {
    const base = baseCost[id]
    if (base) cost[id] = Math.round(base * levelScale(level, COST_POWER))
  }
  return cost
}

/** Coût pour amener un bâtiment au niveau `level`. */
export function upgradeCost(building: BuildingDef, level: number): Partial<Resources> {
  return levelCost(building.baseCost, level)
}

/** Durée (en millisecondes) pour amener un bâtiment au niveau `level`, bonus de race et Maçonnerie compris. */
export function upgradeDuration(state: GameState, building: BuildingDef, level: number): number {
  const seconds = building.baseDurationSeconds * levelDuration(level)
  const speedUp = getRace(state.race).constructionSpeedBonus + techBonus(state, 'constructionSpeed')
  return Math.round(seconds * (1 - speedUp) * SECOND)
}

/** Le nombre de chantiers possibles en même temps : un, puis deux à partir d'un niveau du Château. */
export function maxConstructions(state: GameState): number {
  return state.levels.castle >= SECOND_CONSTRUCTION_CASTLE_LEVEL ? 2 : 1
}

/** Le chantier en cours sur ce bâtiment, s'il y en a un. */
export function constructionOf(state: GameState, buildingId: BuildingId): Construction | undefined {
  return state.constructions.find((construction) => construction.building === buildingId)
}

export function checkUpgrade(state: GameState, buildingId: BuildingId): Check {
  const building = getBuilding(buildingId)
  const level = state.levels[buildingId]
  const castleLevel = state.levels.castle

  if (level >= maxLevelOf(building)) return { ok: false, reason: 'Niveau maximum atteint' }
  if (level === 0 && castleLevel < building.unlockedAtCastleLevel) {
    return { ok: false, reason: `Se débloque au Château niveau ${building.unlockedAtCastleLevel}` }
  }
  if (buildingId !== 'castle' && level + 1 > castleLevel) {
    return { ok: false, reason: `Nécessite le Château niveau ${level + 1}` }
  }
  // Un palier du Château (les niveaux 11, 21, 31 et 41) demande la grande recherche de son rang.
  const rank = rankOfLevel(level + 1)
  if (buildingId === 'castle' && !rankOpen(state, rank)) {
    return { ok: false, reason: `Nécessite la grande recherche « ${rankTech(rank)?.name} »` }
  }
  if (constructionOf(state, buildingId)) return { ok: false, reason: 'Ce bâtiment est déjà en chantier' }
  const slots = maxConstructions(state)
  if (state.constructions.length >= slots) {
    return { ok: false, reason: slots === 1 ? 'Un chantier est déjà en cours' : `Tes ${slots} chantiers sont occupés` }
  }
  return checkPay(state, upgradeCost(building, level + 1))
}

// --- Recherches ---

/** Un effet d'une recherche de l'Académie ou de la guilde, ou d'un lieu saint. */
type AnyEffect = TechEffect | GuildTechDef['effect']

/** Un effet qui s'additionne : tous, sauf l'ouverture d'un rang. */
type BonusEffect = Exclude<AnyEffect, { kind: 'rank' }>

/** Cet effet est-il du genre demandé ? Pour la production, il faut aussi qu'il porte sur cette ressource. */
function gives(effect: AnyEffect, kind: TechEffect['kind'], resource?: ResourceId): effect is BonusEffect {
  if (effect.kind !== kind || effect.kind === 'rank') return false
  return effect.kind !== 'production' || (resource !== undefined && effect.resources.includes(resource))
}

/**
 * Bonus total apporté par les recherches pour un type d'effet : 0.15 = +15 %,
 * ou un nombre d'armées supplémentaires. Pour la production, on précise la ressource.
 */
export function techBonus(state: GameState, kind: TechEffect['kind'], resource?: ResourceId): number {
  let total = 0
  for (const tech of TECHS) {
    if (gives(tech.effect, kind, resource)) total += tech.effect.perLevel * state.techs[tech.id]
  }
  // Les recherches de la guilde comptent comme celles de l'Académie, renforcées par la Maison de la guilde.
  const guild = state.guild
  if (guild) {
    const boost = guildHallBoost(state)
    for (const tech of GUILD_TECHS) {
      if (gives(tech.effect, kind, resource)) total += tech.effect.perLevel * (guild.techs[tech.id] ?? 0) * boost
    }
    // Les lieux saints que tient la guilde : leurs avantages s'additionnent.
    for (const id of guild.places ?? []) {
      const place = getPlace(id)
      if (!place) continue
      for (const effect of placeEffects(place)) if (gives(effect, kind, resource)) total += effect.perLevel
    }
  }
  return total
}

/** Ce que la Maison de la guilde multiplie dans les recherches de la guilde : 1 hors de toute guilde, ou sans Maison. */
export function guildHallBoost(state: GameState): number {
  return state.guild ? 1 + GUILD_HALL_BOOST * state.levels.guildHall : 1
}

/**
 * Le niveau d'Académie qu'il faut pour le niveau `level` d'une recherche. Au premier cercle, une
 * recherche ne dépasse pas le niveau de l'Académie ; dans les suivants, chaque niveau demande
 * CIRCLE_LEVEL_STEP niveaux d'Académie de plus (Forge II : 10, 12, 14, 16 puis 18).
 */
export function researchAcademyLevel(tech: TechDef, level: number): number {
  if (tech.circle === 1) return Math.max(tech.unlockedAtAcademyLevel, level)
  return tech.unlockedAtAcademyLevel + CIRCLE_LEVEL_STEP * (level - 1)
}

/** Le niveau dont une recherche prend le coût et la durée : le sien au premier cercle, puis celui de l'Académie qu'elle demande. */
function researchStep(tech: TechDef, level: number): number {
  return tech.circle === 1 ? level : researchAcademyLevel(tech, level)
}

export function researchCost(tech: TechDef, level: number): Partial<Resources> {
  return levelCost(tech.baseCost, researchStep(tech, level))
}

/** Durée (en millisecondes) d'une recherche pour atteindre le niveau `level`. */
export function researchDuration(tech: TechDef, level: number): number {
  return Math.round(tech.baseDurationSeconds * levelDuration(researchStep(tech, level)) * SECOND)
}

export function checkResearch(state: GameState, techId: TechId): Check {
  const tech = getTech(techId)
  const academy = state.levels.academy
  const level = state.techs[techId]
  if (academy === 0) return { ok: false, reason: 'Construis d’abord l’Académie' }
  if (academy < tech.unlockedAtAcademyLevel) {
    return { ok: false, reason: `Nécessite l’Académie niveau ${tech.unlockedAtAcademyLevel}` }
  }
  if (level >= tech.maxLevel) return { ok: false, reason: 'Niveau maximum atteint' }
  const needed = researchAcademyLevel(tech, level + 1)
  if (academy < needed) return { ok: false, reason: `Nécessite l’Académie niveau ${needed}` }
  for (const [id, needed] of Object.entries(tech.buildings ?? {}) as [BuildingId, number][]) {
    if (state.levels[id] < needed) return { ok: false, reason: `Nécessite la ${getBuilding(id).name} niveau ${needed}` }
  }
  if (state.research) return { ok: false, reason: 'Une recherche est déjà en cours' }
  return checkPay(state, researchCost(tech, level + 1))
}

// --- Les rangs des troupes ---

/** La grande recherche qui ouvre ce rang de troupes (le rang I n'en demande pas). */
export function rankTech(rank: number): TechDef | null {
  return TECHS.find((tech) => tech.effect.kind === 'rank' && tech.effect.rank === rank) ?? null
}

/** Ce rang de troupes est-il ouvert ? Le rang I l'est toujours ; les suivants, après leur grande recherche. */
export function rankOpen(state: GameState, rank: number): boolean {
  const tech = rankTech(rank)
  return rank <= 1 || (tech !== null && state.techs[tech.id] > 0)
}

/**
 * Le rang dont un niveau du Château demande la grande recherche : le rang II pour les niveaux 11 à 20,
 * le III pour les niveaux 21 à 30… (le rang I pour les dix premiers niveaux, sans recherche). C'est
 * aussi le palier des monstres que la cité attire à ce niveau.
 */
export function rankOfLevel(level: number): number {
  return Math.min(MAX_RANK, Math.max(1, Math.floor((level - 1) / RANK_STEP) + 1))
}

/** Le chiffre romain d'un rang : « II ». */
export function rankNumeral(rank: number): string {
  return RANK_NUMERALS[rank - 1] ?? String(rank)
}

// --- Entraînement des troupes ---

/** Nombre maximum de troupes par entraînement : il augmente avec le niveau de la Caserne. */
export function maxTrainingBatch(state: GameState): number {
  return TRAINING_BATCH_PER_LEVEL * state.levels.barracks
}

export function trainingCost(unit: UnitDef, count: number): Partial<Resources> {
  const cost: Partial<Resources> = {}
  for (const id of RESOURCE_IDS) {
    const each = unit.cost[id]
    if (each) cost[id] = each * count
  }
  return cost
}

/** Durée (en millisecondes) pour entraîner `count` troupes, bonus de race, de Caserne et d'Instruction compris. */
export function trainingDuration(state: GameState, unit: UnitDef, count: number): number {
  const barracksSpeedUp = 1 / (1 + BARRACKS_SPEED_PER_LEVEL * Math.max(0, state.levels.barracks - 1))
  const speedUp = 1 - getRace(state.race).trainingSpeedBonus - techBonus(state, 'training')
  return Math.round(unit.trainingSeconds * count * barracksSpeedUp * speedUp * SECOND)
}

/**
 * Le temps que prendra un entraînement de cette durée à partir de `at` : pendant le Festin de guerre, il avance plus vite,
 * puis finit à son allure. (La fin du sort est connue d'avance : l'heure de la fin l'est donc aussi.)
 */
export function feastedDuration(state: GameState, duration: number, at: number): number {
  const feast = activeSpell(state, 'training')
  if (!feast || feast.active.endsAt <= at) return duration
  const { speed } = feast.effect
  const span = feast.active.endsAt - at
  return Math.round(duration <= span * speed ? duration / speed : duration - span * (speed - 1))
}

/** Les entraînements en cours accélèrent, pour le temps du Festin de guerre qui commence. */
export function hastenTrainings(state: GameState, at: number): GameState {
  const sooner = (endsAt: number) => at + feastedDuration(state, Math.max(0, endsAt - at), at)
  return { ...state, trainings: state.trainings.map((training) => ({ ...training, endsAt: sooner(training.endsAt) })) }
}

/** L'entraînement en cours pour cette troupe de base, quel que soit son rang. */
export function lineTraining(state: GameState, line: LineId): Training | undefined {
  return state.trainings.find((training) => getUnit(training.unit).line === line)
}

export function checkTraining(state: GameState, unitId: UnitId, count: number): Check {
  const unit = getUnit(unitId)
  const barracks = state.levels.barracks
  if (unit.race && unit.race !== state.race) return { ok: false, reason: `Réservés aux ${getRace(unit.race).name}` }
  if (barracks === 0) return { ok: false, reason: 'Construis d’abord la Caserne' }
  if (barracks < unit.barracksLevel) {
    return { ok: false, reason: `Nécessite la Caserne niveau ${unit.barracksLevel}` }
  }
  if (!rankOpen(state, unit.rank)) return { ok: false, reason: `Nécessite la grande recherche « ${rankTech(unit.rank)?.name} »` }
  if (!Number.isInteger(count) || count < 1) return { ok: false, reason: 'Choisis combien de troupes entraîner' }
  if (count > maxTrainingBatch(state)) {
    return { ok: false, reason: `${maxTrainingBatch(state)} troupes au maximum à la fois` }
  }
  // Chaque troupe de base s'entraîne de son côté, un rang à la fois : un seul entraînement à la fois par troupe.
  const busy = lineTraining(state, unit.line)
  if (busy) return { ok: false, reason: `Des ${getUnit(busy.unit).name} sont déjà à l’entraînement` }
  return checkCost(state.resources, trainingCost(unit, count))
}

// --- L'hôpital ---

/** Les lits de l'hôpital, combien de blessés il soigne à la fois : aucun sans hôpital, puis autant de plus que grandit la production. */
export function hospitalBeds(state: GameState): number {
  const level = state.levels.hospital
  return level > 0 ? Math.floor(HOSPITAL_BEDS_BASE * levelScale(level, PRODUCTION_POWER) * (1 + techBonus(state, 'beds'))) : 0
}

/** Des blessés arrivent à l'hôpital : ils y attendent qu'on les soigne. Personne ne meurt au combat, et la place ne manque jamais pour attendre. */
export function admitWounded(state: GameState, wounded: Army): GameState {
  return armySize(wounded) === 0 ? state : { ...state, wounded: addArmies(state.wounded, wounded) }
}

/** Les blessés qui attendent, autant que les lits permettent d'en soigner à la fois ; quand ils manquent, un peu de chaque sorte. */
export function nextToHeal(state: GameState): Army {
  const beds = hospitalBeds(state)
  if (armySize(state.wounded) <= beds) return { ...state.wounded }
  const chosen = emptyArmy()
  apportion(
    beds,
    UNIT_IDS.map((id) => state.wounded[id]),
  ).forEach((count, i) => (chosen[UNIT_IDS[i]] = count))
  return chosen
}

/** Ce que coûte la guérison de ces blessés : une part de leur entraînement (HEAL_COST_SHARE), arrondie au-dessus. */
export function healingCost(troops: Army): Partial<Resources> {
  const cost: Partial<Resources> = {}
  for (const id of RESOURCE_IDS) {
    const training = UNIT_IDS.reduce((sum, unit) => sum + troops[unit] * (getUnit(unit).cost[id] ?? 0), 0)
    if (training > 0) cost[id] = Math.ceil(training * HEAL_COST_SHARE - 1e-9)
  }
  return cost
}

/** Combien de temps (en millisecondes) dure leur guérison : une part de leur entraînement (HEAL_TIME_SHARE). */
export function healingDuration(state: GameState, troops: Army): number {
  const training = UNIT_IDS.reduce((sum, id) => sum + trainingDuration(state, getUnit(id), troops[id]), 0)
  return Math.round(training * HEAL_TIME_SHARE)
}

export function checkHealing(state: GameState, troops: Army): Check {
  if (state.levels.hospital === 0) return { ok: false, reason: 'Construis d’abord l’Hôpital' }
  if (state.healing) return { ok: false, reason: 'Des blessés sont déjà en soins' }
  if (UNIT_IDS.some((id) => !Number.isInteger(troops[id]) || troops[id] < 0)) {
    return { ok: false, reason: 'Nombre de blessés invalide' }
  }
  if (armySize(troops) === 0) return { ok: false, reason: 'Choisis les blessés à soigner' }
  if (UNIT_IDS.some((id) => troops[id] > state.wounded[id])) return { ok: false, reason: 'Tu n’as pas autant de blessés' }
  const beds = hospitalBeds(state)
  if (armySize(troops) > beds) return { ok: false, reason: `L’Hôpital ne soigne que ${beds} blessés à la fois` }
  return checkCost(state.resources, healingCost(troops))
}

// --- Les sorts de la Tour des mages ---

export function getSpell(id: SpellId): SpellDef {
  return byId(SPELLS, id)
}

/** Ce que les sorts en cours apportent, pour un type d'effet (et une ressource, pour la production). */
export function spellBonus(state: GameState, kind: SpellEffect['kind'], resource?: ResourceId): number {
  let total = 0
  for (const active of state.spells) {
    const effect = getSpell(active.spell).effect
    // Les Tambours de guerre : l'attaque que leurs victoires ont donnée aux armées.
    if (effect.kind === 'drums' && kind === 'attack') total += Math.min(effect.max, effect.perVictory * (active.victories ?? 0))
    if (effect.kind !== kind) continue
    if (effect.kind === 'production' && (!resource || !effect.resources.includes(resource))) continue
    total += 'amount' in effect ? effect.amount : 1
  }
  return total
}

/** Le sort en cours qui a cet effet, et son effet ; ou undefined. */
export function activeSpell<K extends SpellEffect['kind']>(
  state: GameState,
  kind: K,
): { active: ActiveSpell; effect: Extract<SpellEffect, { kind: K }> } | undefined {
  for (const active of state.spells) {
    const { effect } = getSpell(active.spell)
    if (effect.kind === kind) return { active, effect: effect as Extract<SpellEffect, { kind: K }> }
  }
  return undefined
}

/** Le moral sous lequel un sort empêche les armées de descendre (le Serment du roi) ; 0, la déroute, sans lui. */
export const moraleFloor = (state: GameState): number => activeSpell(state, 'morale')?.effect.floor ?? 0

/** Combien de fois ce qu'elles prennent à un gisement les armées rapportent (le Filon profond) ; 1 sans lui. */
export const gatherYield = (state: GameState): number => 1 + (activeSpell(state, 'gather')?.effect.yield ?? 0)

/** Jusqu'à quand un sort cache ses armées aux autres joueurs (le Pas de brume), ou null. */
export const armiesHiddenUntil = (state: GameState): number | null => activeSpell(state, 'veil')?.active.endsAt ?? null

/** Une de ses armées vient de l'emporter : les Tambours de guerre battent plus fort. */
export function drumVictory(state: GameState): GameState {
  const drums = activeSpell(state, 'drums')
  if (!drums) return state
  const louder = { ...drums.active, victories: (drums.active.victories ?? 0) + 1 }
  return { ...state, spells: state.spells.map((active) => (active === drums.active ? louder : active)) }
}

/** Chaque chantier en cours avance d'un coup (la Corvée royale) ; il ne finit jamais avant `at`. */
export function hastenWorks(state: GameState, effect: Extract<SpellEffect, { kind: 'works' }>, at: number): GameState {
  const cut = (duration: number) => Math.min(effect.max * SECOND, Math.max(effect.min * SECOND, effect.share * duration))
  return {
    ...state,
    constructions: state.constructions.map((works) => ({
      ...works,
      endsAt: Math.max(at, Math.round(works.endsAt - cut(works.endsAt - works.startedAt))),
    })),
  }
}

/** Jusqu'à quand un sort cache la cité aux raids (la Brume d'oubli), ou null s'il n'y en a pas. */
export function raidsHeldUntil(state: GameState): number | null {
  const veils = state.spells.filter((active) => getSpell(active.spell).effect.kind === 'noRaids').map((active) => active.endsAt)
  return veils.length > 0 ? Math.max(...veils) : null
}

export function checkCast(state: GameState, spellId: SpellId): Check {
  const spell = getSpell(spellId)
  const tower = state.levels.mageTower
  if (spell.race && spell.race !== state.race) return { ok: false, reason: `Ce sort n’appartient qu’aux ${getRace(spell.race).name}` }
  if (tower === 0) return { ok: false, reason: 'Construis d’abord la Tour des mages' }
  if (tower < spell.towerLevel) return { ok: false, reason: `Nécessite la Tour des mages niveau ${spell.towerLevel}` }
  if (state.spells.some((active) => active.spell === spellId)) return { ok: false, reason: 'Ce sort agit déjà' }
  const ready = state.spellsReadyAt[spellId]
  if (ready !== undefined && state.updatedAt < ready) return { ok: false, reason: 'Ce sort se recharge' }
  if (spell.effect.kind === 'works' && state.constructions.length === 0) return { ok: false, reason: 'Aucun chantier n’est en cours' }
  // (Une partie en ligne a, ou aura, les gisements de tous.)
  if (spell.effect.kind === 'veil' && !state.commonNodes && state.commonNodesAt === null)
    return { ok: false, reason: 'Sans autres joueurs, il n’y a personne à qui cacher tes armées' }
  return checkPay(state, spell.cost)
}

// --- Les quêtes : une suite d'objectifs, chacun avec sa récompense ---

export function getQuest(id: string): QuestDef {
  return byId(QUESTS, id)
}

/** Où en est un objectif : la valeur atteinte, et celle à atteindre. */
export function questProgress(state: GameState, quest: QuestDef): { current: number; target: number } {
  const goal = quest.goal
  switch (goal.kind) {
    case 'building':
      return { current: state.levels[goal.building], target: goal.level }
    case 'troops':
      return { current: troopCount(state, goal.unit), target: goal.count }
    case 'heroes':
      return { current: state.heroes.length, target: goal.count }
    case 'heroLevel':
      return { current: Math.max(0, ...state.heroes.map((hero) => hero.level)), target: goal.level }
    case 'research':
      return { current: Object.values(state.techs).reduce((sum, level) => sum + level, 0), target: goal.levels }
    // Ces quatre-là comptent depuis l'apparition de l'objectif (QUEST_COUNTED_FROM_START) : sinon, « Remporte
    // 10 batailles » était souvent déjà rempli quand il apparaissait.
    case 'victories':
      return { current: state.stats.victories - state.questFrom.victories, target: goal.count }
    case 'bands':
      return { current: state.stats.bandsDefeated - state.questFrom.bandsDefeated, target: goal.count }
    case 'gathered':
      // Les petites quantités récoltées à chaque seconde s'additionnent avec des arrondis (379,9999…) :
      // on ne veut ni afficher 379 pour 380, ni bloquer l'objectif à un cheveu du but.
      return { current: Math.floor(state.stats.gathered - state.questFrom.gathered + 1e-6), target: goal.amount }
    case 'raids':
      return { current: state.stats.raidsRepelled - state.questFrom.raidsRepelled, target: goal.count }
    case 'camps': {
      const won = CAMP_KINDS.filter((kind) => kind.level >= goal.level).reduce(
        (sum, kind) => sum + (state.stats.campsDefeated[kind.id] ?? 0),
        0,
      )
      return { current: won, target: goal.count }
    }
    case 'dragonLevel':
      return { current: dragonLevel(state), target: goal.level }
    case 'spells':
      return { current: state.stats.spellsCast, target: goal.count }
    case 'tech':
      return { current: state.techs[goal.tech], target: goal.level }
    case 'families': {
      // La famille qui en a le moins : il en faut autant de chacune.
      const fewest = Math.min(...FAMILIES.map((family) => fightersOf(state, (unit) => unit.family === family)))
      return { current: fewest, target: goal.count }
    }
    case 'raceTroops':
      return { current: fightersOf(state, (unit) => unit.race === state.race), target: goal.count }
    case 'equipped': {
      const worn = state.heroes.map((hero) => SLOTS.filter((slot) => hero.equipment[slot.id]).length)
      return { current: Math.max(0, ...worn), target: goal.count }
    }
    case 'contracts':
      return { current: state.stats.contractsFilled, target: goal.count }
    case 'scouted':
      return { current: state.stats.scouted, target: goal.count }
  }
}

/** Les quatre familles de troupes. */
const FAMILIES: Family[] = ['warrior', 'archer', 'rider', 'mage']

/** Combien de combattants (les soigneurs à part) de ces troupes, de tous rangs, dans la cité et dehors. */
function fightersOf(state: GameState, which: (unit: UnitDef) => boolean): number {
  const troops = allTroops(state)
  return UNITS.filter((unit) => unit.heal === undefined && which(unit)).reduce((sum, unit) => sum + troops[unit.id], 0)
}

export function questDone(state: GameState, quest: QuestDef): boolean {
  const { current, target } = questProgress(state, quest)
  return current >= target
}

/**
 * Les sortes d'objectifs qui ne comptent que ce que le joueur accomplit après leur apparition (voir
 * GameState.questFrom). Les autres comptent tout depuis le début : un bâtiment, une troupe, un camp vaincu, un
 * sort ou un contrat sont des étapes qu'on ne refait pas.
 */
export const QUEST_COUNTED_FROM_START: QuestGoal['kind'][] = ['victories', 'bands', 'gathered', 'raids']

/** L'objectif du moment : le premier de la liste dont la récompense n'a pas été reçue (null : tout est fait). */
export function currentQuest(state: GameState): QuestDef | null {
  return QUESTS.find((quest) => !state.quests.includes(quest.id)) ?? null
}

export function checkClaim(state: GameState, questId: string): Check {
  if (state.quests.includes(questId)) return { ok: false, reason: 'Récompense déjà reçue' }
  if (currentQuest(state)?.id !== questId) return { ok: false, reason: 'Termine d’abord l’objectif en cours' }
  if (!questDone(state, getQuest(questId))) return { ok: false, reason: 'Objectif pas encore atteint' }
  return { ok: true }
}

// --- Les événements : défis à paliers, contrats du jour et grand assaut (le calendrier est dans events.ts) ---

/** Une récompense de `hours` heures de la production de la cité, de chaque ressource. */
export function productionReward(state: GameState, hours: number): Partial<Resources> {
  const production = productionPerHour(state)
  const reward: Partial<Resources> = {}
  for (const id of RESOURCE_IDS) {
    const amount = Math.round(production[id] * hours)
    if (amount > 0) reward[id] = amount
  }
  return reward
}

/** Une récompense d'événement rejoint les réserves (et ses pierres de passage, la cité), et la liste des dernières récompenses. */
export function grantReward(state: GameState, reward: EventReward): GameState {
  return {
    ...state,
    resources: addResources(state.resources, reward.resources),
    travelStones: state.travelStones + (reward.stones ?? 0),
    eventRewards: [reward, ...state.eventRewards].slice(0, MAX_EVENT_REWARDS),
  }
}

/** Les points d'un défi, gagnés à l'heure `at` : chaque palier atteint donne aussitôt sa récompense. */
function addChallengePoints(state: GameState, challenge: ChallengeInstance, amount: number, at: number): GameState {
  const current = state.challenges.find((c) => c.id === challenge.id) ?? { id: challenge.id, points: 0, tiers: 0 }
  const points = current.points + amount
  const thresholds = challenge.theme.tiers
  const boost = challenge.festival ? FESTIVAL_REWARD_BOOST : 1
  let tiers = current.tiers
  let next = state
  while (tiers < thresholds.length && points >= thresholds[tiers] - 1e-9) {
    const resources = productionReward(next, TIER_REWARD_HOURS[tiers] * boost)
    // Le dernier palier donne aussi une pierre de passage.
    const stones = TIER_STONES[tiers] ?? 0
    tiers++
    next = grantReward(next, { kind: 'tier', challenge: challenge.id, tier: tiers, at, resources, ...(stones > 0 ? { stones } : {}) })
  }
  // On ne garde que les défis encore en cours.
  const live = new Set(challengesAt(at).map((c) => c.id))
  const others = next.challenges.filter((c) => c.id !== challenge.id && live.has(c.id))
  return { ...next, challenges: [...others, { id: challenge.id, points, tiers }] }
}

/**
 * Les contrats ouverts de cette sorte avancent, un à la fois : le plus ancien d'abord, et ce qui
 * dépasse passe au suivant. Chacun rempli donne aussitôt sa récompense.
 */
function advanceContracts(state: GameState, activity: ActivityId, amount: number, at: number): GameState {
  const days = openContractDays(at)
  const goal = CONTRACT_GOALS[activity]
  let next = state
  let contracts = state.contracts.filter((c) => days.includes(c.day))
  let left = amount
  for (const day of days) {
    if (left <= 1e-9) break
    if (!contractsOf(day).includes(activity)) continue
    const current = contracts.find((c) => c.day === day && c.kind === activity) ?? { day, kind: activity, progress: 0, done: false }
    if (current.done) continue
    const used = Math.min(left, goal - current.progress)
    left -= used
    const progress = current.progress + used
    const done = progress >= goal - 1e-9
    contracts = [...contracts.filter((c) => c !== current), { day, kind: activity, progress, done }]
    if (done) {
      const resources = productionReward(next, CONTRACT_REWARD_HOURS)
      next = grantReward(next, { kind: 'contract', day, contract: activity, at, resources })
      next = { ...next, stats: { ...next.stats, contractsFilled: next.stats.contractsFilled + 1 } }
    }
  }
  return { ...next, contracts }
}

/**
 * Le joueur a accompli quelque chose qui compte pour les événements (`amount` points de cette sorte,
 * à l'heure `at`) : les défis en cours de ce thème, et les contrats ouverts de cette sorte, avancent.
 */
export function recordActivity(state: GameState, activity: ActivityId, amount: number, at: number): GameState {
  if (!(amount > 0)) return state
  let next = state
  for (const challenge of challengesAt(at)) {
    if (challenge.theme.id === activity) next = addChallengePoints(next, challenge, amount, at)
  }
  return advanceContracts(next, activity, amount, at)
}

/** Les points d'un défi déjà gagnés (0 si le joueur n'y a pas encore avancé). */
export function challengeProgress(state: GameState, challenge: ChallengeInstance): ChallengeProgress {
  return state.challenges.find((c) => c.id === challenge.id) ?? { id: challenge.id, points: 0, tiers: 0 }
}

/** Les minutes d'un travail, sans ce qui l'accélère : ce qu'il rapporte aux défis et aux contrats. */
export function workMinutes(seconds: number): number {
  return seconds / 60
}

// --- La guilde : ce qui, de la guilde (tenue par le serveur), change les règles de la cité ---

/**
 * Prévoit un changement de guilde à l'heure `at` (jamais avant la dernière heure de la partie) : ce
 * qui était prévu après est oublié. Un départ efface ainsi les niveaux de recherche qui devaient venir.
 */
export function scheduleGuild(state: GameState, at: number, guild: GuildLink | null): GameState {
  const when = Math.max(at, state.updatedAt)
  const kept = state.guildChanges.filter((change) => change.at <= when)
  return { ...state, guildChanges: [...kept, { at: when, guild }] }
}

/**
 * Ce travail de la cité, s'il est encore en cours à l'heure `at` : son début et sa fin. `startedAt`, s'il
 * est donné, vérifie que c'est bien le même travail (et pas un autre, commencé depuis sur ce bâtiment).
 */
export function workInProgress(
  state: GameState,
  work: HelpWork,
  at: number,
  startedAt?: number,
): { startedAt: number; endsAt: number } | null {
  const found =
    work.kind === 'construction' ? constructionOf(state, work.building) : work.kind === 'research' ? state.research : state.healing
  if (!found || found.endsAt <= at) return null
  if (startedAt !== undefined && found.startedAt !== startedAt) return null
  return { startedAt: found.startedAt, endsAt: found.endsAt }
}

/**
 * L'aide d'un membre de la guilde, à l'heure `at` : le travail finit `cut` millisecondes plus tôt, mais
 * jamais avant `at`. La partie peut être restée à une heure plus ancienne (le joueur aidé est absent) :
 * avancée plus tard, elle verra le travail finir à la bonne heure.
 */
export function helpWork(state: GameState, work: HelpWork, at: number, cut: number): GameState {
  if (!workInProgress(state, work, at)) return state
  const sooner = <T extends { endsAt: number }>(item: T): T => ({ ...item, endsAt: Math.max(at, item.endsAt - cut) })
  if (work.kind === 'construction') {
    return { ...state, constructions: state.constructions.map((c) => (c.building === work.building ? sooner(c) : c)) }
  }
  if (work.kind === 'research') return { ...state, research: state.research && sooner(state.research) }
  return { ...state, healing: state.healing && sooner(state.healing) }
}

/** Le niveau du Château à l'instant `at`, un chantier fini entre-temps compris : sans rejouer toute l'absence du joueur. */
export function castleAt(state: GameState, at: number): number {
  const work = state.constructions.find((construction) => construction.building === 'castle')
  return work && work.endsAt <= at ? work.targetLevel : state.levels.castle
}

/** Peut-on donner ces ressources (au trésor de sa guilde) ? */
export function checkGift(state: GameState, gift: Partial<Resources>): Check {
  if (!RESOURCE_IDS.some((id) => (gift[id] ?? 0) > 0)) return { ok: false, reason: 'Choisis ce que tu donnes' }
  if (state.levels.castle < GIFT_CASTLE_LEVEL)
    return { ok: false, reason: `Il faut le Château niveau ${GIFT_CASTLE_LEVEL} pour donner au trésor` }
  return checkPay(state, gift)
}

// --- Le niveau du dragon (son aire le borne) ---

// L'expérience totale de chaque niveau du dragon (la place 1 pour le niveau 1), un de plus que le dernier : la suite s'arrête là.
const DRAGON_XP_TOTALS = [0, 0]
for (let level = 2; level <= DRAGON_MAX_LEVEL + 1; level++) {
  DRAGON_XP_TOTALS.push(DRAGON_XP_TOTALS[level - 1] + DRAGON_BASE_XP * DRAGON_XP_GROWTH ** (level - 2))
}

/** L'expérience totale qu'il faut au dragon pour atteindre ce niveau (jusqu'à DRAGON_MAX_LEVEL + 1). */
export function dragonXpForLevel(level: number): number {
  return Math.round(DRAGON_XP_TOTALS[level])
}

/** Le niveau du dragon : celui que lui vaut son expérience, sans dépasser son aire (0 avant sa naissance). */
export function dragonLevel(state: GameState): number {
  const dragon = state.dragon
  if (!dragon || dragon.stage !== 'grown') return 0
  let level = 1
  while (level < DRAGON_MAX_LEVEL && dragon.xp >= dragonXpForLevel(level + 1)) level++
  return Math.max(1, Math.min(level, state.levels.dragonRoost))
}

// --- Les Remparts et l'Entrepôt ---

/** Les gardes qui veillent sur les Remparts : ils se battent à chaque siège, toujours au complet. */
export function wallGuards(state: GameState): number {
  return Math.floor(WALL_GUARDS_PER_LEVEL * state.levels.walls * (1 + techBonus(state, 'guards')))
}

/**
 * Le bonus de vie des troupes qui défendent la cité, à ce niveau des Remparts : il grandit de moins
 * en moins vite, vers WALL_HEALTH_MAX (la moitié au niveau WALL_HEALTH_HALF_LEVEL).
 */
export function wallHealthBonus(level: number): number {
  return level > 0 ? (WALL_HEALTH_MAX * level) / (level + WALL_HEALTH_HALF_LEVEL) : 0
}

/**
 * Ce que l'Entrepôt met à l'abri des pillards, pour chaque ressource (à son niveau, ou à un autre :
 * pour montrer ce que protégera le suivant), avec l'Intendance et les Coffres-forts.
 */
export function protectedAmount(state: GameState, warehouseLevel = state.levels.warehouse): number {
  return Math.floor(PROTECTED_BASE * levelScale(warehouseLevel + 1, COST_POWER) * (1 + techBonus(state, 'protected')))
}
