// Les héros et le dragon : l'expérience, les talents et les attributs, ce qu'ils valent au combat, l'équipement et
// le coffre de la cité.

import { statsOf } from './battle.ts'
import { chance, type ChanceKey } from './chance.ts'
import {
  AGILITY_CRITICAL,
  AGILITY_DODGE,
  AGILITY_PRECISION,
  ATTRIBUTE_IDS,
  CHEST_MAX,
  COMMAND_PER_LEVEL,
  DRAGON_AGE_LEVELS,
  DRAGON_ATTACK,
  DRAGON_GROWTH,
  DRAGON_HATCH_COST,
  DRAGON_HEALTH,
  DRAGON_NATURES,
  DRAGON_REST_SECONDS,
  DRAGON_SOLO_LEVEL,
  DRAGON_SOLO_REST_SECONDS,
  HERO_ATTACK,
  HERO_ATTRIBUTE_POINTS,
  HERO_BASE_XP,
  HERO_GROWTH,
  HERO_HEALTH,
  HERO_LATE_ATTRIBUTE_POINTS,
  HERO_LATE_GROWTH,
  HERO_LATE_XP_GROWTH,
  HERO_MAX_LEVEL,
  HERO_REST_SECONDS,
  HERO_TALENT_LEVELS,
  HERO_XP_GROWTH,
  HERO_YOUTH_LEVEL,
  HEROES,
  ITEM_DROPS,
  ITEM_KINDS,
  ITEM_LEVEL_STEP,
  NO_HERO_COMMAND,
  RARITIES,
  RAGE_PER_ROUND,
  SHARED_TREES,
  SPIRIT_MORALE,
  SPIRIT_MORALE_MAX,
  SPIRIT_POWER,
  STONE_DROPS,
  STRENGTH_ATTACK,
  UNIT_IDS,
  VIGOR_DEFENSE,
  VIGOR_HEALTH,
  type Army,
  type AttributeId,
  type Attributes,
  type BandKindId,
  type CombatStats,
  type DragonNatureDef,
  type Family,
  type HeroDef,
  type HeroId,
  type ItemKindDef,
  type ItemKindId,
  type RarityDef,
  type RarityId,
  type Resources,
  type SlotId,
  type TalentDef,
  type TalentEffect,
  type TalentTree,
  type BossDef,
  type BossId,
} from './config.ts'
import { getPlace, guardianCamp } from './holy.ts'
import type {
  AllyFighter,
  BattleDragon,
  BattleHero,
  Check,
  DragonGain,
  DragonLook,
  FieldArmy,
  FoeFighter,
  GameState,
  Hero,
  HeroGain,
  Item,
  Outcome,
} from './state.ts'
import { apportion, armyOf, armySize, byId, getCampKind, random, SECOND, bossOf, soloDragon } from './basics.ts'
import { addResources, checkPay, dragonLevel, techBonus } from './city.ts'
import { foeLevel, monsterGrowth } from './monsters.ts'

// --- Le dragon : on couve son œuf, il grandit en combattant, il accompagne une armée ---

/** L'attaque et la vie du dragon à ce niveau. */
export function dragonAttack(level: number): number {
  return DRAGON_ATTACK * DRAGON_GROWTH ** (level - 1)
}

export function dragonHealth(level: number): number {
  return DRAGON_HEALTH * DRAGON_GROWTH ** (level - 1)
}

/** L'âge d'un dragon de ce niveau, du dragonnet (1) au dragon ancien (5). */
export const dragonAge = (level: number): number => Math.max(1, Math.ceil(level / DRAGON_AGE_LEVELS))

/** Ce que les autres joueurs voient de cette armée, quand c'est le dragon parti seul ; undefined pour une armée. */
export function soloLook(state: GameState, army: FieldArmy): DragonLook | undefined {
  const nature = state.dragon?.nature
  return nature && soloDragon(army) ? { nature, age: dragonAge(dragonLevel(state)) } : undefined
}

/** L'armée que le dragon accompagne, s'il est dehors. */
export function dragonArmy(state: GameState): FieldArmy | undefined {
  return state.armies.find((army) => army.dragon)
}

/** Le dragon se repose-t-il dans son aire, blessé, à l'instant `at` ? */
export function dragonResting(state: GameState, at = state.updatedAt): boolean {
  const rest = state.dragon?.restUntil ?? null
  return rest !== null && rest > at
}

/** Le dragon peut-il partir avec une nouvelle armée ? */
export function checkDragon(state: GameState): Check {
  if (state.dragon?.stage !== 'grown') return { ok: false, reason: 'Tu n’as pas encore de dragon' }
  const army = dragonArmy(state)
  if (army) return { ok: false, reason: soloDragon(army) ? 'Le dragon est déjà parti seul' : 'Le dragon accompagne déjà une armée' }
  if (dragonResting(state)) return { ok: false, reason: 'Le dragon, blessé, se repose dans son aire' }
  return { ok: true }
}

/** Le dragon peut-il partir seul, sans troupes ni héros ? Il faut qu'il ait grandi (DRAGON_SOLO_LEVEL). */
export function checkSoloDragon(state: GameState): Check {
  if (state.dragon?.stage === 'grown' && dragonLevel(state) < DRAGON_SOLO_LEVEL) {
    return { ok: false, reason: `Le dragon part seul à partir du niveau ${DRAGON_SOLO_LEVEL}` }
  }
  return checkDragon(state)
}

/** Le dragon est-il dans son aire, en forme, pour défendre la cité à l'instant `at` ? */
export function dragonAtHome(state: GameState, at: number): boolean {
  return state.dragon?.stage === 'grown' && !dragonArmy(state) && !dragonResting(state, at)
}

export function checkHatch(state: GameState): Check {
  const dragon = state.dragon
  if (!dragon) return { ok: false, reason: 'Il te faut d’abord un œuf de dragon' }
  if (dragon.stage === 'hatching') return { ok: false, reason: 'L’œuf est déjà en train d’éclore' }
  if (dragon.stage === 'grown') return { ok: false, reason: 'Le dragon est déjà né' }
  if (state.levels.dragonRoost < 1) return { ok: false, reason: 'Construis d’abord l’Aire du dragon' }
  return checkPay(state, DRAGON_HATCH_COST)
}

/**
 * Le dragon d'une bataille gagne de l'expérience pour chaque monstre vaincu. S'il est tombé, il
 * regagne son aire pour se reposer. Renvoie la partie, et ce qu'il a gagné.
 */
export function dragonAfterBattle(
  state: GameState,
  ally: AllyFighter,
  xp: number,
  at: number,
  outcome: Outcome,
): { state: GameState; gain: DragonGain | null } {
  if (!ally.dragon || !state.dragon) return { state, gain: null }
  // Tombé au combat, ou resté sans personne quand toute son escorte est tombée : il regagne son aire et s'y repose.
  const wounded = ally.dragon.health <= 1e-9 || (ally.siege === null && outcome === 'defeat')
  return dragonGains(state, xp, wounded, at, ally.siege === null && soloDragon({ troops: ally.sent, dragon: true }))
}

/** Le héros gagne cette expérience ; blessé (`wounded`), il se repose avant de se battre de nouveau. Renvoie la partie, et ce qu'il a gagné. */
export function heroGains(state: GameState, hero: Hero, xp: number, wounded: boolean, at: number): { state: GameState; gain: HeroGain } {
  const after = gainXp(hero, xp)
  return {
    state: updateHero(state, wounded ? { ...after, restUntil: at + HERO_REST_SECONDS * SECOND } : after),
    gain: {
      hero: hero.id,
      xp,
      level: after.level,
      levelsGained: after.level - hero.level,
      ...(wounded ? { wounded: true as const } : {}),
    },
  }
}

/** Le trophée de ce boss, pour ce héros ; la même partie s'il l'a déjà. */
export function winTrophy(state: GameState, id: HeroId, boss: BossId): GameState {
  const hero = getHero(state, id)
  return !hero || hero.trophies.includes(boss) ? state : updateHero(state, { ...hero, trophies: [...hero.trophies, boss] })
}

/**
 * Le dragon gagne cette expérience ; blessé (`wounded`), il se repose dans son aire, plus longtemps s'il était parti seul
 * (`solo`). Renvoie la partie, et ce qu'il a gagné.
 */
export function dragonGains(
  state: GameState,
  xp: number,
  wounded: boolean,
  at: number,
  solo = false,
): { state: GameState; gain: DragonGain | null } {
  const dragon = state.dragon
  if (!dragon) return { state, gain: null }
  const before = dragonLevel(state)
  const rest = solo ? DRAGON_SOLO_REST_SECONDS : DRAGON_REST_SECONDS
  const next: GameState = {
    ...state,
    dragon: { ...dragon, xp: dragon.xp + xp, restUntil: wounded ? at + rest * SECOND : dragon.restUntil },
  }
  const level = dragonLevel(next)
  return { state: next, gain: { xp, level, levelsGained: level - before, wounded } }
}

/** L'œuf éclôt : le dragon naît, avec une nature tirée au sort. */
export function hatch(state: GameState): GameState {
  const { value, seed } = random(state.seed)
  const nature = DRAGON_NATURES[Math.floor(value * DRAGON_NATURES.length)].id
  return { ...state, seed, dragon: { stage: 'grown', hatchAt: null, xp: 0, restUntil: null, nature } }
}

/** La nature du dragon, ou null tant qu'il n'est pas né. */
export function dragonNature(state: GameState): DragonNatureDef | null {
  const id = state.dragon?.nature
  return id ? byId(DRAGON_NATURES, id) : null
}

/** La vie du dragon tel qu'il est aujourd'hui, avec sa nature (`home` : quand il défend la cité). */
export function dragonMaxHealth(state: GameState, home = false): number {
  const nature = dragonNature(state)
  return dragonHealth(dragonLevel(state)) * (nature?.health ?? 1) * (home ? (nature?.homeHealth ?? 1) : 1)
}

/** Le dragon, tel qu'il entre dans une bataille, avec sa nature et les bonus de vie de son camp. */
export function battleDragon(state: GameState, healthFactor: number, home = false): BattleDragon {
  const health = dragonMaxHealth(state, home) * healthFactor
  return { attack: dragonAttack(dragonLevel(state)), start: health, health }
}

// --- Les héros : on les recrute, ils gagnent de l'expérience et apprennent des talents ---

export function getHeroDef(id: HeroId): HeroDef {
  return byId(HEROES, id)
}

/** Un héros recruté, ou undefined s'il n'est pas (encore) à ton service. */
export function getHero(state: GameState, id: HeroId): Hero | undefined {
  return state.heroes.find((hero) => hero.id === id)
}

/** L'armée que mène ce héros, ou undefined s'il attend à la cité. */
export function heroArmy(state: GameState, id: HeroId): FieldArmy | undefined {
  return state.armies.find((army) => army.hero === id)
}

/** Ses niveaux de jeunesse (jusqu'à HERO_YOUTH_LEVEL), puis ceux d'après : les courbes d'un héros changent entre les deux. */
function heroAges(level: number): { youth: number; late: number } {
  return { youth: Math.min(level, HERO_YOUTH_LEVEL), late: Math.max(0, level - HERO_YOUTH_LEVEL) }
}

/** Combien de fois plus que le niveau 1 vaut un héros de ce niveau : HERO_GROWTH par niveau, puis HERO_LATE_GROWTH. */
export function heroGrowth(level: number): number {
  const { youth, late } = heroAges(level)
  return HERO_GROWTH ** (youth - 1) * HERO_LATE_GROWTH ** late
}

/** L'expérience qu'il faut pour passer du niveau `level` au suivant. */
export function xpToNextLevel(level: number): number {
  const { youth, late } = heroAges(level)
  return Math.round(HERO_BASE_XP * HERO_XP_GROWTH ** (youth - 1) * HERO_LATE_XP_GROWTH ** late)
}

/** Ce qu'il faut savoir d'un héros pour ses talents. */
type Learner = Pick<Hero, 'id' | 'level' | 'talents'>

/** Les arbres de talents d'un héros : ceux de tous, puis le sien. */
export function talentTrees(id: HeroId): TalentTree[] {
  return [...SHARED_TREES, getHeroDef(id).tree]
}

/** Tous les talents que ce héros peut apprendre, dans l'ordre de ses arbres (un talent vient après celui dont il dépend). */
export function talentsOf(id: HeroId): TalentDef[] {
  return talentTrees(id).flatMap((tree) => tree.talents)
}

/** Le rang de ce talent, 0 s'il n'est pas appris. */
export function talentRank(hero: Pick<Hero, 'talents'>, talentId: string): number {
  return hero.talents[talentId] ?? 0
}

/** Les points de talent reçus : un par niveau, le premier compris, puis un tous les HERO_TALENT_LEVELS niveaux. */
function talentPointsEarned(level: number): number {
  const { youth, late } = heroAges(level)
  return youth + Math.floor(late / HERO_TALENT_LEVELS)
}

/** Les points de talent qui restent à placer. */
export function talentPoints(hero: Learner): number {
  return talentPointsEarned(hero.level) - Object.values(hero.talents).reduce((sum, rank) => sum + rank, 0)
}

/** Le talent à compléter avant celui-ci, ou null si la voie est libre. */
export function talentBarrier(hero: Learner, talent: TalentDef): TalentDef | null {
  if (talent.after === null) return null
  const before = byId(talentsOf(hero.id), talent.after)
  return talentRank(hero, before.id) < before.maxRank ? before : null
}

/**
 * Les talents d'une partie enregistrée, s'ils respectent les règles d'aujourd'hui : des talents de ce héros, dans l'ordre
 * de leurs arbres, sans dépasser leurs rangs ni les points reçus. Sinon, aucun : le joueur retrouve tous ses points.
 */
export function restoreTalents(hero: Pick<Hero, 'id' | 'level'>, saved: unknown): Record<string, number> {
  if (typeof saved !== 'object' || saved === null || !HEROES.some((def) => def.id === hero.id)) return {}
  const known = talentsOf(hero.id)
  const learned: Learner = { ...hero, talents: { ...(saved as Record<string, number>) } }
  const sound = Object.entries(learned.talents).every(([id, rank]) => {
    const talent = known.find((candidate) => candidate.id === id)
    return talent && Number.isInteger(rank) && rank >= 1 && rank <= talent.maxRank && talentBarrier(learned, talent) === null
  })
  return sound && talentPoints(learned) >= 0 ? learned.talents : {}
}

/** Ajoute de l'expérience à un héros : il gagne autant de niveaux qu'elle le permet. */
export function gainXp(hero: Hero, xp: number): Hero {
  let level = hero.level
  let rest = hero.xp + xp
  while (level < HERO_MAX_LEVEL && rest >= xpToNextLevel(level)) {
    rest -= xpToNextLevel(level)
    level++
  }
  // Au niveau maximum, l'expérience ne sert plus à rien.
  return { ...hero, level, xp: level >= HERO_MAX_LEVEL ? 0 : rest }
}

/** Ce que les talents d'un héros apportent, pour un type d'effet : 0.12 veut dire +12 %. */
export function talentBonus(hero: Hero, kind: TalentEffect['kind'], family?: Family): number {
  let sum = 0
  for (const { id, effect } of talentsOf(hero.id)) {
    if (effect.kind !== kind || (effect.kind === 'familyAttack' && effect.family !== family)) continue
    sum += effect.perRank * talentRank(hero, id)
  }
  return sum
}

/** Ce que les talents du héros qui la mène apportent à une armée. `family` : les troupes concernées par un effet 'familyAttack'. */
export function heroBonus(state: GameState, heroId: HeroId | null, kind: TalentEffect['kind'], family?: Family): number {
  const hero = heroId === null ? undefined : getHero(state, heroId)
  return hero ? talentBonus(hero, kind, family) : 0
}

// --- Le commandement : combien de troupes un héros peut mener, et la composition de sa dernière armée ---

/** Les troupes que ce héros (recruté ou non) peut mener dans cette partie (null : une armée sans héros). */
export function commandAt(state: GameState, hero: Hero | null): number {
  const own = hero ? getHeroDef(hero.id).command * (1 + COMMAND_PER_LEVEL * (hero.level - 1)) : NO_HERO_COMMAND
  const bonus = techBonus(state, 'command') + (hero ? talentBonus(hero, 'command') : 0)
  return Math.round(own * monsterGrowth(state.levels.castle) * (1 + bonus))
}

/** Les troupes que peut compter une nouvelle armée menée par ce héros (null : sans héros). */
export function commandLimit(state: GameState, heroId: HeroId | null): number {
  return commandAt(state, (heroId === null ? undefined : getHero(state, heroId)) ?? null)
}

/** Ce héros peut-il mener toutes ces troupes ? Vérifié au départ seulement : une armée déjà dehors le reste. */
export function checkCommand(state: GameState, heroId: HeroId | null, troops: Army): Check {
  const limit = commandLimit(state, heroId)
  if (armySize(troops) <= limit) return { ok: true }
  return { ok: false, reason: `${heroId === null ? 'Sans héros, une armée' : getHeroDef(heroId).name} mène ${limit} troupes au plus` }
}

/** Ces troupes, réduites à `limit` au plus en gardant leurs proportions. */
export function fitTroops(troops: Army, limit: number): Army {
  if (armySize(troops) <= limit) return { ...troops }
  const parts = apportion(
    limit,
    UNIT_IDS.map((id) => troops[id]),
  )
  return armyOf(Object.fromEntries(UNIT_IDS.map((id, i) => [id, parts[i]])))
}

/** Le plus de troupes de la cité que ce héros peut mener, dans leurs proportions. */
export function fullFormation(state: GameState, heroId: HeroId | null): Army {
  return fitTroops(state.troops, commandLimit(state, heroId))
}

/** La composition de sa dernière sortie, avec les troupes présentes dans la cité ; null s'il n'en a pas, ou s'il n'en reste personne. */
export function lastFormation(state: GameState, heroId: HeroId | null): Army | null {
  const formation = heroId === null ? null : getHero(state, heroId)?.formation
  if (!formation) return null
  const present = armyOf(Object.fromEntries(UNIT_IDS.map((id) => [id, Math.min(formation[id], state.troops[id])])))
  return armySize(present) > 0 ? fitTroops(present, commandLimit(state, heroId)) : null
}

/**
 * Le héros retient les troupes avec lesquelles il part. Quand il a pris toutes celles d'une sorte et qu'il en menait
 * davantage la fois d'avant, c'est qu'il en manquait (des pertes, des blessés) : il garde l'ancien nombre, pour les
 * reprendre quand elles seront de retour, tant que l'ensemble tient dans son commandement.
 */
export function keepFormation(state: GameState, heroId: HeroId | null, troops: Army): GameState {
  const hero = heroId === null ? undefined : getHero(state, heroId)
  if (!hero) return state
  const before = hero.formation
  const wanted = armyOf(
    Object.fromEntries(
      UNIT_IDS.map((id) => [id, before && troops[id] === state.troops[id] ? Math.max(before[id], troops[id]) : troops[id]]),
    ),
  )
  const formation = armySize(wanted) <= commandLimit(state, hero.id) ? wanted : { ...troops }
  return updateHero(state, { ...hero, formation })
}

/** Aucun point d'attribut placé. */
export function noAttributes(): Attributes {
  return { strength: 0, agility: 0, spirit: 0, vigor: 0 }
}

/** Ses attributs : ceux de sa naissance, ceux qu'il a placés, ceux de son équipement, et ceux de ses trophées. */
export function heroAttributes(hero: Hero): Attributes {
  const born = getHeroDef(hero.id).attributes
  const attributes = noAttributes()
  for (const id of ATTRIBUTE_IDS) attributes[id] = born[id] + (hero.attributes[id] ?? 0)
  for (const item of Object.values(hero.equipment)) {
    if (!item) continue
    const bonus = itemAttributes(item)
    for (const id of ATTRIBUTE_IDS) attributes[id] += bonus[id]
  }
  for (const boss of hero.trophies) {
    const bonus = bossOf(boss)?.trophy.attributes ?? {}
    for (const id of ATTRIBUTE_IDS) attributes[id] += bonus[id] ?? 0
  }
  return attributes
}

/** Les points d'attributs qui restent à placer : HERO_ATTRIBUTE_POINTS par niveau, le premier compris, puis HERO_LATE_ATTRIBUTE_POINTS. */
export function attributePoints(hero: Hero): number {
  const { youth, late } = heroAges(hero.level)
  const earned = youth * HERO_ATTRIBUTE_POINTS + late * HERO_LATE_ATTRIBUTE_POINTS
  return earned - ATTRIBUTE_IDS.reduce((sum, id) => sum + (hero.attributes[id] ?? 0), 0)
}

export function checkAttribute(state: GameState, heroId: HeroId, attribute: AttributeId): Check {
  const hero = getHero(state, heroId)
  if (!hero) return { ok: false, reason: 'Recrute d’abord ce héros' }
  if (!ATTRIBUTE_IDS.includes(attribute)) return { ok: false, reason: 'Cet attribut n’existe pas' }
  if (attributePoints(hero) <= 0) return { ok: false, reason: 'Aucun point d’attribut : le héros doit gagner un niveau' }
  return { ok: true }
}

/** Ce que vaut un héros quand il se bat en personne, sans les bonus de son armée. */
export interface HeroFighting {
  family: Family
  attack: number
  health: number
  stats: CombatStats
}

/**
 * Le héros au combat : son attaque et sa vie grandissent avec son niveau (heroGrowth), sa Force et
 * sa Vigueur ; ses caractéristiques sont celles de sa famille, avec son Adresse et sa Vigueur.
 */
export function heroFighting(hero: Hero): HeroFighting {
  const def = getHeroDef(hero.id)
  const attributes = heroAttributes(hero)
  const growth = heroGrowth(hero.level)
  const stats = statsOf({ family: def.family })
  return {
    family: def.family,
    attack: HERO_ATTACK * growth * (1 + STRENGTH_ATTACK * attributes.strength),
    health: HERO_HEALTH * growth * (1 + VIGOR_HEALTH * attributes.vigor),
    stats: {
      ...stats,
      defense: stats.defense + VIGOR_DEFENSE * attributes.vigor,
      precision: Math.min(1, stats.precision + AGILITY_PRECISION * attributes.agility),
      critical: Math.min(1, stats.critical + AGILITY_CRITICAL * attributes.agility),
      dodge: Math.min(0.9, stats.dodge + AGILITY_DODGE * attributes.agility),
    },
  }
}

/** La puissance de sa compétence active : 1, plus SPIRIT_POWER par point d'Esprit, plus ses talents (1.35 : +35 %). */
export function skillPower(hero: Hero): number {
  return 1 + SPIRIT_POWER * heroAttributes(hero).spirit + talentBonus(hero, 'skillPower')
}

/** Sa rage gagnée à chaque manche où il est debout. */
export function ragePerRound(hero: Hero): number {
  return Math.round(RAGE_PER_ROUND * (1 + talentBonus(hero, 'rage')))
}

/** La part du moral que son armée ne perd pas, grâce à son Esprit et à ses talents (0.2 : 20 % de moins). */
export function heroSteadiness(hero: Hero): number {
  return Math.min(SPIRIT_MORALE_MAX, SPIRIT_MORALE * heroAttributes(hero).spirit) + talentBonus(hero, 'steadiness')
}

/** Le héros se remet-il encore de ses blessures à cette heure ? (Il peut mener une armée, mais ne se bat pas en personne.) */
export function heroResting(state: GameState, heroId: HeroId, at: number): boolean {
  const restUntil = getHero(state, heroId)?.restUntil ?? null
  return restUntil !== null && restUntil > at
}

/** Le héros, tel qu'il entre dans une bataille avec son armée (sa vie suit les bonus de vie de l'armée) ; null s'il se repose. */
export function battleHero(state: GameState, heroId: HeroId, healthFactor: number, at: number): BattleHero | null {
  const hero = getHero(state, heroId)
  if (!hero || heroResting(state, heroId, at)) return null
  const fighting = heroFighting(hero)
  const health = fighting.health * healthFactor
  return { id: heroId, attack: fighting.attack, start: health, health, rage: 0 }
}

// --- L'équipement : les objets que laissent les monstres, le coffre de la cité, et ce que portent les héros ---

export function getItemKind(id: ItemKindId): ItemKindDef {
  return byId(ITEM_KINDS, id)
}

export function getRarity(id: RarityId): RarityDef {
  return byId(RARITIES, id)
}

/** Le nom d'un objet : celui de sa sorte, ou, pour un objet légendaire, son nom propre. */
export function itemName(item: Item): string {
  const kind = getItemKind(item.kind)
  return item.rarity === 'legendary' ? kind.legend : kind.name
}

/** Ce qu'un objet de cette rareté et de ce niveau vaut, par rapport au niveau 1 : 1, plus ITEM_LEVEL_STEP par niveau. */
function itemGrowth(level: number): number {
  return 1 + ITEM_LEVEL_STEP * (level - 1)
}

/** Les points d'attributs qu'un objet donne à celui qui le porte : ses points, partagés selon sa sorte. */
export function itemAttributes(item: Item): Attributes {
  const weights = getItemKind(item.kind).weights
  const points = getRarity(item.rarity).points * itemGrowth(item.level)
  const attributes = noAttributes()
  for (const id of ATTRIBUTE_IDS) {
    const weight = weights[id] ?? 0
    if (weight > 0) attributes[id] = Math.max(1, Math.round(points * weight))
  }
  return attributes
}

/** L'or que rapporte un objet fondu. */
export function salvageValue(item: Item): Partial<Resources> {
  return { gold: Math.round(getRarity(item.rarity).salvage * itemGrowth(item.level)) }
}

/** Les chefs d'un grand campement (pas son seigneur, qui laisse mieux encore). */
const CHIEF_KINDS: BandKindId[] = ['keeper', 'eliteGuard', 'watchtower']

/**
 * L'objet que laisse un adversaire vaincu, ou rien : tiré au sort (toujours le même pour la même
 * bataille et le même adversaire), selon ITEM_DROPS. Son niveau est celui que voit le joueur.
 */
export function itemDrop(state: GameState, battleId: number, foe: FoeFighter, part = 1): Omit<Item, 'id'> | null {
  const kind = foe.foe
  let drop: { chance: number; min: RarityId }
  let level: number
  if (kind.type === 'camp') {
    drop = ITEM_DROPS.camp
    level = getCampKind(kind.kind).level
  } else if (kind.type === 'place') {
    const place = getPlace(kind.place)
    if (!place) return null
    drop = ITEM_DROPS.guardians
    level = getCampKind(guardianCamp(place)).level
  } else if (kind.type === 'band') {
    level = foeLevel(kind.kind, kind.level)
    drop = kind.assault
      ? ITEM_DROPS.assault
      : kind.raid
        ? ITEM_DROPS.raid
        : kind.invasion
          ? ITEM_DROPS.invader
          : kind.kind === 'warlord'
            ? ITEM_DROPS.warlord
            : CHIEF_KINDS.includes(kind.kind)
              ? ITEM_DROPS.chief
              : ITEM_DROPS.band
  } else {
    return null
  }
  return drawItem([state.seed, battleId, foe.ref], drop.chance * part, drop.min, level)
}

/** L'objet que laisse un boss à une armée qui lui a pris ces parts de sa vie (voir BOSS_ITEM_SHARE) : à la fin du combat, même s'il est encore debout. */
export function bossItem(state: GameState, battleId: number, boss: BossDef, ref: string, odds: number): Omit<Item, 'id'> | null {
  return drawItem([state.seed, battleId, ref, boss.id], odds, boss.item, boss.level)
}

/** Un objet de ce niveau, avec cette chance : sa rareté (au moins `min`) et sa sorte tirées au sort, toujours pareil pour la même clef. */
function drawItem(key: ChanceKey, odds: number, min: RarityId, level: number): Omit<Item, 'id'> | null {
  if (chance(...key, 'objet') >= odds) return null
  // La rareté, parmi celles qui ne sont pas en dessous du minimum, selon leurs chances.
  const rarities = RARITIES.slice(RARITIES.findIndex((rarity) => rarity.id === min))
  let roll = chance(...key, 'rareté') * rarities.reduce((sum, rarity) => sum + rarity.chance, 0)
  let rarity = rarities[rarities.length - 1]
  for (const candidate of rarities) {
    if (roll < candidate.chance) {
      rarity = candidate
      break
    }
    roll -= candidate.chance
  }
  const itemKind = ITEM_KINDS[Math.floor(chance(...key, 'sorte') * ITEM_KINDS.length)]
  return { kind: itemKind.id, rarity: rarity.id, level }
}

/**
 * Un camp, un chef ou le seigneur d'un grand campement vaincu laisse-t-il une pierre de passage ? Tiré au sort
 * (toujours le même pour la même bataille et le même adversaire), selon STONE_DROPS. Elle rejoint aussitôt la cité.
 */
export function stoneDrop(state: GameState, battleId: number, foe: FoeFighter, part = 1): boolean {
  const kind = foe.foe
  const odds =
    kind.type === 'camp'
      ? STONE_DROPS.camp
      : kind.type === 'place'
        ? STONE_DROPS.guardians
        : kind.type === 'band' && kind.kind === 'warlord'
          ? STONE_DROPS.warlord
          : kind.type === 'band' && CHIEF_KINDS.includes(kind.kind)
            ? STONE_DROPS.chief
            : 0
  return odds > 0 && chance(state.seed, battleId, foe.ref, 'pierre') < odds * part
}

/** Des objets trouvés rejoignent le coffre de la cité ; plein (CHEST_MAX), chacun est fondu aussitôt en or. */
export function stash(state: GameState, items: Item[]): GameState {
  let next = state
  for (const item of items) {
    next =
      next.items.length < CHEST_MAX
        ? { ...next, items: [...next.items, item] }
        : { ...next, resources: addResources(next.resources, salvageValue(item)) }
  }
  return next
}

/** Un héros change d'équipement à la cité, pas pendant qu'il mène une armée. */
function checkAtHome(state: GameState, heroId: HeroId): Check {
  if (!getHero(state, heroId)) return { ok: false, reason: 'Recrute d’abord ce héros' }
  if (heroArmy(state, heroId)) {
    return { ok: false, reason: `${getHeroDef(heroId).name} est dehors : son équipement se change à la cité` }
  }
  return { ok: true }
}

export function checkEquip(state: GameState, itemId: number, heroId: HeroId): Check {
  if (!state.items.some((item) => item.id === itemId)) return { ok: false, reason: 'Cet objet n’est pas dans le coffre' }
  return checkAtHome(state, heroId)
}

export function checkUnequip(state: GameState, heroId: HeroId, slot: SlotId): Check {
  if (!getHero(state, heroId)?.equipment[slot]) return { ok: false, reason: 'Rien à retirer' }
  return checkAtHome(state, heroId)
}

export function checkSalvage(state: GameState, itemId: number): Check {
  return state.items.some((item) => item.id === itemId) ? { ok: true } : { ok: false, reason: 'Cet objet n’est pas dans le coffre' }
}

/** Les héros de cette partie : ceux de son peuple, puis les mercenaires, recrutés avant que chaque peuple n'ait les siens. */
export function heroesOf(state: GameState): HeroDef[] {
  const own = state.race ?? 'humans'
  return [...HEROES.filter((hero) => hero.race === own), ...HEROES.filter((hero) => hero.race !== own && getHero(state, hero.id))]
}

export function checkRecruit(state: GameState, heroId: HeroId): Check {
  const hero = getHeroDef(heroId)
  if (getHero(state, heroId)) return { ok: false, reason: 'Ce héros est déjà à ton service' }
  if (hero.race !== (state.race ?? 'humans')) return { ok: false, reason: 'Ce héros sert un autre peuple' }
  if (state.levels.castle < hero.castleLevel) {
    return { ok: false, reason: `Nécessite le Château niveau ${hero.castleLevel}` }
  }
  return checkPay(state, hero.cost)
}

export function checkTalent(state: GameState, heroId: HeroId, talentId: string): Check {
  const hero = getHero(state, heroId)
  if (!hero) return { ok: false, reason: 'Recrute d’abord ce héros' }
  const talent = talentsOf(heroId).find((candidate) => candidate.id === talentId)
  if (!talent) return { ok: false, reason: 'Ce héros n’a pas ce talent' }
  if (talentRank(hero, talentId) >= talent.maxRank) return { ok: false, reason: 'Talent déjà complet' }
  const barrier = talentBarrier(hero, talent)
  if (barrier) return { ok: false, reason: `Complète d’abord « ${barrier.name} »` }
  if (talentPoints(hero) <= 0) return { ok: false, reason: 'Aucun point de talent : le héros doit gagner un niveau' }
  return { ok: true }
}

export function updateHero(state: GameState, hero: Hero): GameState {
  return { ...state, heroes: state.heroes.map((h) => (h.id === hero.id ? hero : h)) }
}
