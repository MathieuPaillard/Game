// Les règles du jeu, en TypeScript pur : aucune dépendance à Vue ni au navigateur.
// Chaque fonction reçoit l'état de la partie (et l'heure) et renvoie un résultat sans rien modifier.
// Le navigateur et le serveur utilisent exactement ces mêmes règles.

import { counts, roundCap, statsOf, strike, total, type Stack, type StrikeResult } from './battle.ts'
import { chance } from './chance.ts'
import {
  ENCAMPMENTS,
  GEOGRAPHY,
  MOUNTAINS,
  bandSpotsNear,
  campKindAt,
  campSpotsNear,
  levelOf,
  levelRange,
  nodeSpotsNear,
  raidGatesAround,
  regionAt,
  sideOf as barrierSide,
  soloStart,
  type Place,
} from './geography.ts'
import { clear, findRoute, insideAny, routeLength, walk, type Polygon } from './terrain.ts'
import { getPlace, guardianCamp, placeEffects, placeKind, type PlaceId } from './holy.ts'
import { emptyFog, isExplored, reveal, revealRoute } from './fog.ts'
import {
  assaultAfter,
  challengesAt,
  contractsOf,
  invasionAt,
  openContractDays,
  type ChallengeInstance,
} from './events.ts'
import {
  ASSAULT_LEVEL_BONUS,
  ASSAULT_RAIDS,
  ASSAULT_REWARD_HOURS,
  CONTRACT_GOALS,
  CONTRACT_REWARD_HOURS,
  FESTIVAL_REWARD_BOOST,
  HUNT_POINTS,
  INVASION_LOOT,
  INVASION_SHARE,
  MAX_EVENT_REWARDS,
  TIER_REWARD_HOURS,
  TIER_STONES,
  GUILD_HALL_BOOST,
  TRAVEL_STONE,
  type ActivityId,
  type InvasionThemeId,
  BAND_AGGRO_MAX_LEVEL,
  BAND_AGGRO_PER_LEVEL,
  BAND_AGGRO_RADIUS,
  CITY_SPOT_CLEAR,
  NODE_LEVEL_SPAN,
  TERRAINS,
  TERRAIN_NODE_SHARE,
  BAND_SIGHT_FACTOR,
  CAMP_RESPAWN_SECONDS,
  CIRCLE_LEVEL_STEP,
  ENCIRCLED_ATTACK_MALUS,
  ENCIRCLED_SIDES,
  FRONT_RANK,
  MAX_ATTACKERS,
  REAR_ATTACK_BONUS,
  SIDE_ATTACK_BONUS,
  CHASE_LEASH,
  CHASE_SPEED,
  GATE_REACH,
  TRAP_DAMAGE,
  TRAP_RADIUS,
  WATCH_RADIUS,
  BAND_GROWTH,
  BAND_KINDS,
  BAND_LEVEL_UP_CHANCE,
  BAND_LOOT_GROWTH,
  ACTIVITY_MARGIN,
  ARMY_ACTIVITY_RADIUS,
  ARMY_BANDS,
  ARMY_NODES,
  BAND_SPAWN_SECONDS,
  CITY_ACTIVITY_RADIUS,
  BAND_TIER_LEVELS,
  BARRACKS_SPEED_PER_LEVEL,
  BATTLE_ROUND_SECONDS,
  BUILDINGS,
  CAMP_KINDS,
  COST_POWER,
  DRAGON_ATTACK,
  DRAGON_BREATH_EVERY,
  DRAGON_BREATH_POWER,
  DRAGON_BREATH_TARGETS,
  DRAGON_NATURES,
  DRAGON_BASE_XP,
  DRAGON_FAMILY,
  DRAGON_GROWTH,
  DRAGON_HATCH_COST,
  DRAGON_HATCH_SECONDS,
  DRAGON_HEALTH,
  DRAGON_MAX_LEVEL,
  DRAGON_REST_SECONDS,
  DRAGON_UPKEEP_PER_LEVEL,
  DRAGON_XP_GROWTH,
  DURATION_POWER,
  HEAL_COST_SHARE,
  HEAL_TIME_SHARE,
  HEROES,
  HERO_BASE_XP,
  HERO_MAX_LEVEL,
  HERO_XP_GROWTH,
  HOSPITAL_BEDS_BASE,
  MARCH_SPEED,
  MAX_BAND_LEVEL,
  MAX_BANDS,
  MAX_BATTLE_ROUNDS,
  MAX_LEVEL,
  MAX_NODES,
  MAX_RANK,
  MAX_REPORTS,
  MANA_MAX,
  MANA_PER_ROUND,
  MANA_REFILL_SECONDS,
  MONSTERS,
  NODE_GROWTH,
  NODE_KINDS,
  NODE_SPAWN_SECONDS,
  PATROL_RADIUS,
  PATROL_SPEED,
  LEVEL_OFFSET,
  PRODUCTION_POWER,
  PROTECTED_BASE,
  QUESTS,
  RACES,
  RAID_CASTLE_LEVEL,
  RAID_FIRST_SECONDS,
  RAID_GATE_DISTANCE,
  RAID_INTERVAL_SECONDS,
  RAID_LEVEL_EVERY,
  RAID_LOAD_GROWTH,
  RAID_LOAD_PER_MONSTER,
  RAID_PLUNDER_SHARE,
  RAID_RESPITE_SECONDS,
  RAID_SIZE,
  RAID_SPEED,
  RANK_NUMERALS,
  RANK_STEP,
  RESOURCES,
  RESOURCE_IDS,
  SECOND_CONSTRUCTION_CASTLE_LEVEL,
  SIEGE_WAIT_SECONDS,
  SKILL_MAX_LEVEL,
  SPELLS,
  STAFF_ATTACK,
  START_BANDS,
  START_LEVELS,
  START_NODES,
  START_RESOURCES,
  STARVATION_ATTACK_MALUS,
  TRIAL_BOOST,
  TECHS,
  TRAINING_BATCH_PER_LEVEL,
  UNITS,
  UNIT_IDS,
  WALL_GUARD,
  WALL_GUARDS_PER_LEVEL,
  WALL_HEALTH_HALF_LEVEL,
  WALL_HEALTH_MAX,
  WAR_CASTLE_LEVEL,
  WAR_PLUNDER_SHARE,
  WAR_RESPITE_SECONDS,
  WAR_XP_DIVISOR,
  WORLD,
  WORLD_TICK_SECONDS,
  WOUNDED_SHARE,
  type Army,
  type BandKindDef,
  type BandKindId,
  type BuildingDef,
  type BuildingId,
  type CampId,
  type CampKindDef,
  type CampKindId,
  type DragonNature,
  type DragonNatureDef,
  type EncampmentBandDef,
  type EncampmentDef,
  type EncampmentId,
  type Family,
  type HeroDef,
  type HeroId,
  type LineId,
  type MonsterDef,
  type MonsterId,
  type Point,
  type QuestDef,
  type RaceDef,
  type RaceId,
  type ResourceId,
  type Resources,
  type SkillEffect,
  type SpellDef,
  type SpellEffect,
  type SpellId,
  type TechDef,
  type TechEffect,
  type TechId,
  type UnitDef,
  type UnitId,
  type StructureKind,
  GUILD_TECHS,
  type GuildTechId,
  DRAGON_STATS,
  MORALE_ENCIRCLED,
  MORALE_LOSS,
  MORALE_MAX,
  MORALE_REGAIN,
  MORALE_SHAKEN,
  MORALE_SHAKEN_MALUS,
  POISON_ROUNDS,
  type CombatStats,
  AGILITY_CRITICAL,
  AGILITY_DODGE,
  AGILITY_PRECISION,
  ATTRIBUTE_IDS,
  HERO_ATTACK,
  HERO_ATTRIBUTE_POINTS,
  HERO_FALL_MORALE,
  HERO_GROWTH,
  HERO_HEALTH,
  HERO_PRESENCE,
  HERO_REST_SECONDS,
  RAGE_MAX,
  RAGE_PER_ROUND,
  SPIRIT_MORALE,
  SPIRIT_MORALE_MAX,
  SPIRIT_POWER,
  STRENGTH_ATTACK,
  VIGOR_DEFENSE,
  VIGOR_HEALTH,
  type ActiveSkillDef,
  type AttributeId,
  type Attributes,
  CHEST_MAX,
  ITEM_DROPS,
  STONE_DROPS,
  ITEM_KINDS,
  ITEM_LEVEL_STEP,
  RARITIES,
  type ItemKindDef,
  type ItemKindId,
  type RarityDef,
  type RarityId,
  type SlotId,
  MONSTER_ATTACK_SCALE,
  MONSTER_CASTLE_POWER,
  MONSTER_COUNT_SCALE,
  MONSTER_GROWTH_MAX_CASTLE,
  BAND_SIZE,
  CAMP_STRENGTH,
  CAMP_LOOT,
  CAMP_SPOT_CLEAR,
  CAMP_SPAWN_SECONDS,
  START_CAMPS,
  CITY_CAMPS,
  ARMY_CAMPS,
  SLOTS,
  ARMY_SIGHT,
  CITY_SIGHT,
  MAX_SCOUT_REPORTS,
  SCOUT_EXPLORE_RADIUS,
  SCOUT_LEVEL_STEP,
  SCOUT_SIGHT,
  SCOUT_SPEED,
  SCOUT_SPEED_PER_LEVEL,
  SPY_CASTLE_LEVEL,
} from './config.ts'

// --- L'état de la partie ---

/** Un chantier en cours : quel bâtiment, vers quel niveau, et quand il se termine. */
export interface Construction {
  building: BuildingId
  targetLevel: number
  startedAt: number
  endsAt: number
}

/** Un entraînement en cours à la Caserne. */
export interface Training {
  unit: UnitId
  count: number
  startedAt: number
  endsAt: number
}

/** Des blessés en soins à l'hôpital : ils rejoignent la garnison à `endsAt`. */
export interface Healing {
  troops: Army
  startedAt: number
  endsAt: number
}

/**
 * La guilde du joueur, pour les règles de sa cité : les niveaux de ses recherches de guilde. Le reste
 * (son nom, ses membres, sa discussion, son trésor) vit sur le serveur.
 */
export interface GuildLink {
  techs: Partial<Record<GuildTechId, number>>
  /** Les lieux saints que tient la guilde : chacun profite à toutes ses cités (placeEffects). Absent : aucun. */
  places?: PlaceId[]
}

/**
 * Un changement de guilde prévu à son heure : l'entrée dans une guilde, un niveau de recherche de
 * guilde terminé, ou le départ (`guild` null). Le serveur les prévoit ; `advance` les applique.
 */
export interface GuildChange {
  at: number
  guild: GuildLink | null
}

/** Un travail de la cité qu'un membre de la guilde peut aider : un chantier, la recherche, ou les soins. */
export type HelpWork = { kind: 'construction'; building: BuildingId } | { kind: 'research' } | { kind: 'healing' }

/** Une recherche en cours à l'Académie. */
export interface Research {
  tech: TechId
  targetLevel: number
  startedAt: number
  endsAt: number
}

/** Un sort lancé : il agit jusqu'à `endsAt`. */
export interface ActiveSpell {
  spell: SpellId
  endsAt: number
}

/** Des monstres : un nombre pour chaque sorte. */
export type Monsters = Partial<Record<MonsterId, number>>

/**
 * Le mana des lanceurs de sorts d'un groupe (la garnison, une armée, une bande) : les points de chacun,
 * pour chaque sorte de lanceurs (tous ceux d'une sorte en ont autant), comptés à l'instant `at`. Hors
 * combat, ils remontent avec le temps (voir manaAt) ; une sorte qui n'y figure pas est au plein.
 */
export interface ManaPool<K extends string = UnitId> {
  points: Partial<Record<K, number>>
  at: number
}

/** Ce qu'une armée peut viser : un endroit de la carte, un camp, une bande, un gisement, ou la cité. */
export type Target =
  | { type: 'point'; x: number; y: number }
  | { type: 'camp'; camp: CampId }
  | { type: 'band'; band: number }
  | { type: 'node'; node: number }
  | { type: 'place'; place: PlaceId }
  | { type: 'city' }

/**
 * Contre qui une bataille a lieu, pour les rapports : un camp (et sa sorte, qui le nomme même s'il a
 * disparu de la carte, et sa croissance, qui dit son butin), ou une sorte de bande et son niveau (`raid` :
 * cette bande était un raid, en marche vers la cité). Un piège du grand campement a aussi son rapport, sans
 * bataille.
 */
export type Foe =
  | { type: 'camp'; camp: CampId; kind: CampKindId; growth: number }
  /** Une compagnie des gardiens d'un lieu saint, aussi forte que le voulait sa croissance (placeGrowth). */
  | { type: 'place'; place: PlaceId; growth: number }
  | {
      type: 'band'
      kind: BandKindId
      level: number
      raid?: boolean
      /** Une bande d'invasion (son thème), ou un raid du grand assaut. */
      invasion?: InvasionThemeId
      assault?: boolean
    }
  | { type: 'trap' }
  /** Un autre joueur : la cité qu'une de tes armées a attaquée, ou l'armée qui a attaqué ta cité (ou ta garnison). */
  | ({ type: 'player' } & WarPlayer)
  /** Le poste d'une autre guilde qu'une de tes armées a attaqué (une tour, son fort, un lieu saint), et sa garnison. */
  | ({ type: 'post' } & GuildPost)

/** Un autre joueur, tel que le connaît une attaque : son compte, son nom, et le sigle de sa guilde (null sans guilde). */
export interface WarPlayer {
  account: number
  name: string
  tag: string | null
}

/** Une guilde, telle que la connaissent ses garnisons et ceux qui les attaquent : son numéro, son nom et son sigle. */
export interface GuildName {
  id: number
  name: string
  tag: string
}

/** Un poste d'une guilde : une de ses tours ou son fort (son numéro sur le serveur), ou un lieu saint qu'elle tient. */
export type Post = { type: 'structure'; id: number; kind: StructureKind } | { type: 'place'; place: PlaceId }

/** Un poste, et la guilde qui le tient. */
export interface GuildPost {
  post: Post
  guild: GuildName
}

/** Le chemin d'une armée que les bandes laissent passer (une marche de guerre, ou vers une garnison) : sa place se lit à l'heure. */
export interface Journey {
  route: Point[]
  departAt: number
  arriveAt: number
}

/**
 * Une armée en marche sur la cité d'un autre joueur, ou sur le poste d'une autre guilde. Le serveur a noté l'attaque
 * (`id`) ; les bandes laissent passer l'armée, si bien qu'on sait dès son départ quand elle arrivera (`arriveAt`,
 * toujours au milieu d'une seconde du monde). À cette heure, le serveur joue la bataille et en écrit l'issue (`result`),
 * que la partie applique à l'heure exacte.
 */
export interface WarMarch extends Journey {
  id: number
  /** Le joueur dont elle attaque la cité ; null quand elle attaque un poste. */
  target: WarPlayer | null
  /** Le poste qu'elle attaque (une tour, le fort, la garnison d'un lieu saint) et sa guilde ; null pour une cité. */
  post: GuildPost | null
  /** La place de la cité ou du poste. Son chemin (`route`) y mène, montagnes contournées. */
  place: Point
  /** L'issue de la bataille, une fois que le serveur l'a jouée ; null avant. */
  result: WarResult | null
}

/**
 * Une armée qui tient garnison à un poste de sa guilde, ou qui s'y rend (les bandes la laissent passer, comme une
 * marche de guerre). Arrivée, elle y reste jusqu'à ce qu'on la rappelle, et défend le poste quand un autre joueur
 * l'attaque : le serveur joue la bataille, et en écrit l'issue (`defenses`), que la partie applique à son heure.
 */
export interface Posting extends Journey, GuildPost {
  place: Point
  /** Les attaques que la garnison a subies, que la partie applique à leur heure. */
  defenses: PostDefense[]
  /** Le poste est perdu pour elle (tombé, démoli, repris, ou sa guilde quittée) : à cette heure, elle rentre. */
  leaveAt: number | null
}

/** Une attaque qu'une armée en garnison a subie : son numéro, son heure, l'assaillant, et l'issue pour l'armée. */
export interface PostDefense {
  id: number
  at: number
  attacker: WarPlayer
  result: GarrisonResult
}

/** Ce qu'une attaque a donné pour une armée de la garnison. */
export interface GarrisonResult {
  /** Victoire : l'assaillant est tombé ou a fui ; défaite : toute l'armée est tombée ; retraite : elle a fui. */
  outcome: Outcome
  survivors: Army
  mana: Partial<Record<UnitId, number>>
  heroFought: boolean
  heroFell: boolean
  dragonFell: boolean
  starving: boolean
  rounds: BattleRound[]
  /** L'armée qui attaquait : ses troupes, ses pertes, son héros, son dragon. */
  attackers: WarReport
}

/** Ce qu'est devenu le poste après une attaque victorieuse (le serveur l'écrit avec l'issue). */
export interface PostFate {
  /** Il est tombé : une tour, avec sa terre ; ou le fort, avec tout le territoire. */
  fell: boolean
  /** Le fort : les victoires qui l'entament après celle-ci (FORT_HITS le font tomber), et si celle-ci a compté. */
  hits?: number
  counted?: boolean
}

/** Une armée de la garnison d'un poste, telle que la voit le rapport de l'assaillant. */
export interface GarrisonArmy {
  player: WarPlayer
  troops: Army
  lost: Army
  hero: HeroId | null
  dragon: boolean
}

/** Ce qu'une attaque a donné pour l'armée qui attaquait. */
export interface WarResult {
  /** Victoire : la cité est tombée, et l'armée la pille ; défaite : l'armée est tombée ; retraite : elle a fui. */
  outcome: Outcome
  /** La cité n'était plus là (partie, ou effacée) : l'armée rentre sans combattre. */
  missed?: true
  /** Ses troupes encore debout, et le mana de leurs lanceurs de sorts. */
  survivors: Army
  mana: Partial<Record<UnitId, number>>
  /** Son héros s'est battu en personne (il ne se reposait pas), et il est tombé ; son dragon est tombé. */
  heroFought: boolean
  heroFell: boolean
  dragonFell: boolean
  /** Elle avait faim : son attaque était réduite. */
  starving: boolean
  /** Le journal du combat, vu de l'armée. */
  rounds: BattleRound[]
  /** Les défenseurs de la cité (leurs troupes, leurs pertes, les gardes des Remparts, le dragon), ou la garnison du poste. */
  defenders: WarReport
  /** Ce qu'elle a pillé, déjà limité à ce que portent ses survivants. */
  plunder: Partial<Resources>
  /** Contre un poste, quand l'armée l'a emporté : ce qu'il est devenu. */
  fate?: PostFate
}

/** Une armée d'un autre joueur en marche sur ta cité : qui, d'où, par quel chemin, quand elle arrive, et l'issue. */
export interface IncomingAttack {
  id: number
  attacker: WarPlayer
  route: Point[]
  departAt: number
  arriveAt: number
  /** L'issue de la bataille, une fois que le serveur l'a jouée ; null avant. */
  result: DefenseResult | null
}

/** Ce qu'une attaque a donné pour la cité attaquée. */
export interface DefenseResult {
  /** Victoire : l'assaillant est tombé ou a fui ; défaite : la cité est tombée, et elle est pillée. */
  outcome: Outcome
  /** Ses troupes tombées, et le mana qui reste à ses lanceurs de sorts. */
  lost: Army
  mana: Partial<Record<UnitId, number>>
  /** Les gardes de ses Remparts, et ceux qui sont tombés (ils sont remplacés ensuite). */
  guards: number
  guardsLost: number
  /** Son dragon s'est battu (il était dans son aire, en forme), et il est tombé. */
  dragonFought: boolean
  dragonFell: boolean
  starving: boolean
  /** Le journal du combat, vu de la cité. */
  rounds: BattleRound[]
  /** L'armée qui l'attaquait : ses troupes, ses pertes, son héros, son dragon. */
  attackers: WarReport
  /** Ce que l'assaillant a emporté. */
  plunder: Partial<Resources>
}

/** L'autre camp d'une bataille entre joueurs, pour les rapports : ses troupes au début, ses pertes, son héros, son dragon. */
export interface WarReport {
  troops: Army
  lost: Army
  hero: HeroId | null
  dragon: boolean
  /** Les gardes des Remparts de la cité, et ceux qui sont tombés (quand l'autre camp défendait sa cité). */
  guards?: number
  guardsLost?: number
  /** L'armée n'a trouvé personne : la cité était partie, ou n'existait plus ; le poste était tombé, ou repris. */
  missed?: true
  /** L'autre camp était la garnison d'un poste : chacune de ses armées (vide : personne ne le gardait). */
  armies?: GarrisonArmy[]
}

/** Ce qu'un éclaireur va voir : un endroit de la grande carte, la cité d'un autre joueur, ou le poste d'une autre guilde. */
export type ScoutTarget = { type: 'point' } | ({ type: 'player' } & WarPlayer) | ({ type: 'post' } & GuildPost)

/**
 * Un éclaireur sorti du Relais des éclaireurs. Les bandes le laissent passer : sa place se lit sur son chemin, à
 * l'heure (scoutPosition), et on sait dès son départ quand il arrivera. Arrivé, il dissipe la brume de son chemin et de
 * l'endroit, ou il espionne (le serveur écrit ce qu'il a vu, `result`, comme l'issue d'une attaque) ; puis il rentre par
 * le même chemin.
 */
export interface Scout extends Journey {
  id: number
  target: ScoutTarget
  /** Le numéro de l'espionnage sur le serveur ; null pour une exploration. */
  spy: number | null
  /** L'endroit où il va. */
  place: Point
  /** Arrivé : la brume de son chemin s'est levée, et son rapport est écrit. */
  arrived: boolean
  /** L'heure où il sera rentré au Relais, son travail fait. */
  returnAt: number
  /** Ce qu'il a vu en espionnant, une fois que le serveur l'a écrit ; null avant, et pour une exploration. */
  result: SpyResult | null
}

/** Ce qu'un éclaireur a vu en espionnant : une cité, la garnison d'un poste, ou personne (la cité était partie, le poste tombé). */
export type SpyResult = CitySpy | PostSpy | { type: 'missed' }

/** Ce qu'un éclaireur a vu d'une cité, à son arrivée. */
export interface CitySpy {
  type: 'city'
  /** Le niveau de son Château. */
  castle: number
  /** Ses troupes dans la cité (celles qui la défendraient), et ses blessés à l'Hôpital. */
  troops: Army
  wounded: number
  /** Les gardes de ses Remparts, et leur niveau. */
  guards: number
  walls: number
  /** Son dragon, s'il est dans son aire et en forme pour la défendre ; null sinon. */
  dragon: { level: number; nature: DragonNature | null } | null
  /** Ses armées dehors. */
  armiesOut: number
  /** Ce qu'une armée victorieuse emporterait, si elle pouvait tout porter (WAR_PLUNDER_SHARE de ce que l'Entrepôt ne protège pas). */
  plunder: Partial<Resources>
  /** Pillée, elle est à l'abri des attaques jusqu'à cette heure (0 : elle ne l'est pas). */
  shieldUntil: number
}

/** Ce qu'un éclaireur a vu d'un poste : sa garnison, et pour un fort, les victoires qui le feraient tomber. */
export interface PostSpy {
  type: 'post'
  armies: SpiedArmy[]
  hits: number | null
}

/** Une armée de la garnison d'un poste, telle que l'a vue un éclaireur. */
export interface SpiedArmy {
  player: WarPlayer
  troops: Army
  hero: HeroId | null
  dragon: boolean
}

/**
 * Un rapport d'éclaireur : ce qu'a vu ton éclaireur (en espionnant ; en explorant, les lieux saints et les grands
 * campements qu'il a découverts), ou un espion d'un autre joueur repéré dans ta cité.
 */
export type ScoutReport =
  | {
      kind: 'scout'
      id: number
      at: number
      target: ScoutTarget
      place: Point
      result: SpyResult | null
      /** En explorant : les lieux saints et les grands campements sortis de la brume. */
      found: { places: PlaceId[]; encampments: EncampmentId[] }
    }
  | { kind: 'spied'; id: number; at: number; spy: WarPlayer }

/** L'espion d'un autre joueur venu voir ta cité : le serveur l'inscrit, et la partie l'apprend à l'heure de son passage. */
export interface SpyNotice {
  id: number
  at: number
  spy: WarPlayer
}

/** Une bande d'invasion : de quelle invasion elle vient, son thème, et quand elle s'en ira. */
export interface BandInvasion {
  id: string
  theme: InvasionThemeId
  endsAt: number
}

/** Un défi à paliers en cours : ses points, et les paliers déjà atteints (et récompensés). */
export interface ChallengeProgress {
  id: string
  points: number
  tiers: number
}

/** Un contrat du jour où le joueur a avancé : le jour où il est paru, sa sorte, ce qui est fait, et s'il est rempli. */
export interface ContractProgress {
  day: number
  kind: ActivityId
  progress: number
  done: boolean
}

/** Une récompense d'événement reçue : un palier d'un défi, un contrat rempli, ou un raid du grand assaut repoussé. */
export type EventReward = { at: number; resources: Partial<Resources>; /** Des pierres de passage en plus. */ stones?: number } & (
  | { kind: 'tier'; challenge: string; tier: number }
  | { kind: 'contract'; day: number; contract: ActivityId }
  | { kind: 'assault' }
)

/** Une bande lancée à la poursuite d'une armée, ou qui regagne sa ronde après l'avoir perdue de vue. */
export interface Chase {
  /** L'armée poursuivie ; null quand la bande regagne sa ronde. */
  army: number | null
  /** Là où se trouve la bande. */
  position: Point
}

/**
 * Une bande de monstres. Elle fait des rondes autour de son repaire ; ou bien c'est un raid
 * (`raid`), qui part d'un point autour de la cité et marche droit sur elle pour la piller.
 */
export interface Band {
  id: number
  kind: BandKindId
  level: number
  /** Le repaire, au centre de sa ronde. Pour un raid : son point de départ, autour de la cité. */
  home: Point
  /** Les monstres encore debout : une bande garde ses pertes d'une bataille à l'autre. */
  monsters: Monsters
  /** Le chemin déjà parcouru sur sa ronde, ou vers la cité (en unités de carte), à l'instant `since`. */
  phase: number
  /**
   * Depuis quand elle marche sur sa ronde (ou vers la cité) ; null quand elle l'a quittée : pour se
   * battre, ou pour poursuivre une armée. Sa ronde reprendra là où elle l'a laissée.
   */
  since: number | null
  /** 1 ou -1 : le sens de sa ronde. */
  direction: number
  /** Un raid : il ne fait pas de ronde, il marche sur la cité. */
  raid: boolean
  /**
   * Le grand campement d'une de ses bandes : elle revient à chaque repeuplement, et n'occupe aucun
   * repaire de la carte. null pour les autres bandes.
   */
  encampment: EncampmentId | null
  /** Un chef immobile : il garde sa place, sans faire de ronde. */
  still: boolean
  /** Sa poursuite d'une armée (ou son retour vers sa ronde) ; null quand elle n'a pas quitté sa ronde. */
  chase: Chase | null
  /** Pour un raid : la cité qu'il vient piller (il marche droit sur elle) ; null pour une bande. */
  goal: Point | null
  /** Le mana de ses monstres qui lancent des sorts : une bande qui vient de se battre l'a épuisé. */
  mana: ManaPool<MonsterId>
  /** Une bande d'invasion (elle s'en ira à la fin de l'invasion), ou null. */
  invasion: BandInvasion | null
  /**
   * Combien de fois plus de monstres qu'une bande (ou un raid) de sa sorte et de son niveau elle comptait en
   * arrivant (bandGrowth, raidGrowth, ou MONSTER_COUNT_SCALE dans un grand campement) : chacun de ses monstres
   * donne d'autant moins d'expérience.
   */
  growth: number
  /** Un raid du grand assaut de la semaine. */
  assault: boolean
}

/**
 * Un grand campement peuplé : quand il se repeuplera, sa porte, et les pièges déjà déclenchés (leur
 * numéro dans les `traps` de sa définition).
 */
export interface EncampmentState {
  resetAt: number
  gateOpen: boolean
  sprung: number[]
}

/**
 * Un camp de monstres : il s'installe au hasard autour du joueur (dans une zone d'activité), et y reste
 * jusqu'à ce qu'on le vainque, ou que plus personne ne passe par là. Ses défenseurs ne bougent pas, et
 * n'attaquent pas les armées qui passent ; chaque bataille les trouve au complet.
 */
export interface Camp {
  /** `camp-57` : son numéro, pris comme ceux des bandes et des gisements. */
  id: CampId
  kind: CampKindId
  position: Point
  /** Combien de fois plus de défenseurs que sa sorte il compte : la croissance de la cité quand il s'est installé (campGrowth). */
  growth: number
}

/** Un gisement de ressources : champs, scierie, carrière, mine d'or ou source de mana. */
export interface ResourceNode {
  id: number
  resource: ResourceId
  level: number
  position: Point
  /** Ce qu'il reste à récolter. */
  remaining: number
}

/** Ce que fait une armée : elle marche, attend, se bat ou récolte. */
export type ArmyStatus = 'marching' | 'idle' | 'fighting' | 'gathering'

/** Une armée sortie de la cité. Elle reste sur la carte et suit les ordres, jusqu'à ce qu'elle rentre. */
export interface FieldArmy {
  id: number
  troops: Army
  position: Point
  /** Son ordre : où elle va, ce qu'elle attaque ou récolte. null quand elle attend sur place. */
  order: Target | null
  status: ArmyStatus
  /** Ce qu'elle porte (butin et récolte), déposé dans les réserves quand elle rentre à la cité. */
  load: Partial<Resources>
  /** Les bandes qui l'ont déjà combattue : elles ne l'attaquent plus d'elles-mêmes. */
  fought: number[]
  /** Les bandes qu'elle a semées : elles ne la poursuivent plus (mais l'attaquent encore si elle passe à leur portée). */
  escaped: number[]
  /** Le héros qui la mène, ou null. */
  hero: HeroId | null
  /** Le dragon l'accompagne. */
  dragon: boolean
  /** Les clefs qu'elle porte : celles des grands campements dont elle a vaincu le gardien. */
  keys: EncampmentId[]
  /** Le mana de ses lanceurs de sorts : il s'épuise dans les batailles, et remonte hors combat. */
  mana: ManaPool
  /**
   * Sa marche sur la cité d'un autre joueur (ou sur le poste d'une autre guilde), ou null. Pendant cette marche, sa
   * place se lit sur son chemin (armyPosition) : `position` ne sert plus qu'à son départ.
   */
  war: WarMarch | null
  /** La garnison qu'elle tient à un poste de sa guilde (ou vers laquelle elle marche), ou null. Sa place se lit de même. */
  post: Posting | null
}

/**
 * Le dragon, la créature légendaire de la cité. L'œuf attend d'être couvé (egg), il éclora à
 * `hatchAt` (hatching), ou le dragon est né (grown).
 */
export interface Dragon {
  stage: 'egg' | 'hatching' | 'grown'
  hatchAt: number | null
  /** L'expérience gagnée depuis sa naissance : son niveau en découle, dans la limite de son aire. */
  xp: number
  /** Blessé, il se repose dans son aire jusqu'à cette heure ; null quand il est en forme. */
  restUntil: number | null
  /** Sa nature, tirée au sort quand l'œuf éclôt ; null avant. */
  nature: DragonNature | null
}

/** Ce qu'a gagné le dragon dans une bataille, et s'il en est sorti blessé. */
export interface DragonGain {
  xp: number
  level: number
  levelsGained: number
  wounded: boolean
}

/** Un héros recruté : son niveau, son expérience, et ce qu'il a appris. */
export interface Hero {
  id: HeroId
  level: number
  /** L'expérience gagnée depuis son dernier niveau. */
  xp: number
  /** Le niveau de chacune de ses compétences apprises, par identifiant. */
  skills: Record<string, number>
  /** Les points d'attributs qu'il a reçus et placés (en plus de ceux de sa naissance, HeroDef.attributes). */
  attributes: Attributes
  /** Tombé au combat, il se repose jusqu'à cette heure (il mène encore une armée, sans se battre en personne) ; null s'il est en forme. */
  restUntil: number | null
  /** Ce qu'il porte : un objet au plus par emplacement. */
  equipment: Partial<Record<SlotId, Item>>
}

/** Un objet : une arme, une armure ou un bijou, de sa rareté et de son niveau (celui des monstres qui le gardaient). */
export interface Item {
  id: number
  kind: ItemKindId
  rarity: RarityId
  level: number
}

/** Ce qu'a gagné le héros d'une armée dans une bataille. */
export interface HeroGain {
  hero: HeroId
  xp: number
  /** Son niveau après la bataille, et les niveaux gagnés pendant celle-ci. */
  level: number
  levelsGained: number
  /** Il est tombé (ou toute son armée) : il se repose avant de se battre de nouveau. */
  wounded?: true
}

/** Une manche du combat d'une de tes troupes (une armée, ou la cité), telle que la raconte le journal. */
export interface BattleRound {
  /**
   * Dégâts infligés par ta troupe (à sa cible, et en ripostant contre ceux qui la frappaient), puis par
   * tous les monstres qui la frappaient.
   */
  dealt: number
  taken: number
  /** Pertes de la manche : les tiennes (seulement les troupes qui en ont eu), puis les monstres abattus par ta troupe. */
  lost: Partial<Army>
  enemyLost: Monsters
  /** Pendant un siège : les gardes des Remparts tombés dans la manche. */
  guardsLost?: number
  /** Le dragon est tombé pendant cette manche : blessé, il quitte le combat. */
  dragonFell?: true
  /** Ta troupe frappait sa cible de côté, ou de dos (rien : de face). */
  flank?: 'side' | 'rear'
  /** Le nombre de monstres (bandes ou camp) qui la frappaient, quand ils étaient plusieurs. */
  attackers?: number
  /** Le nombre de ceux qui la frappaient (sa cible mise à part) contre qui elle a riposté. */
  riposte?: number
  /**
   * Son premier rang, quand tous ses soldats au corps à corps ne pouvaient pas se battre : ceux qui se sont
   * battus (`engaged`), sur tous ceux qui étaient debout (`melee`).
   */
  front?: { engaged: number; melee: number }
  /** Ta troupe était encerclée : son attaque était réduite. */
  encircled?: true
  /** Le dragon a craché son cône de flammes : les adversaires touchés, et les dégâts. */
  breath?: { foes: number; damage: number }
  /** La vie que ses soigneurs ont rendue à ses troupes pendant la manche, et les tombés qu'ils ont relevés. */
  healed?: number
  raised?: Partial<Army>
  /** Ses lanceurs de sorts qui ont lancé leur sort à cette manche, et ceux qui étaient à court de mana. */
  spells?: UnitId[]
  drained?: UnitId[]
  /** Ses coups critiques, et les coups des monstres que ses troupes ont esquivés. */
  crits?: number
  evaded?: number
  /** Les points de vie que le poison lui a ôtés pendant la manche. */
  poisoned?: number
  /** Son moral à la fin de la manche (une armée ; la cité n'en a pas besoin). */
  morale?: number
  /** Démoralisés, des adversaires qu'elle combattait s'enfuient à la fin de la manche. */
  fled?: number
  /** À bout de moral, c'est elle qui fuit. */
  routed?: true
  /** Son héros a lancé sa compétence active au début de la manche : les adversaires touchés, et les dégâts. */
  skill?: { foes: number; damage: number }
  /** Son héros est tombé pendant la manche. */
  heroFell?: true
  /** L'expérience que valent les monstres abattus pendant la manche (selon la taille de leur bande). */
  xp?: number
  /** Contre un autre joueur : ses troupes abattues pendant la manche (`enemyLost` reste vide). */
  enemyTroops?: Partial<Army>
}

/** Le héros dans une bataille : son attaque, sa vie au début de la bataille et ce qu'il en reste, sa rage. */
export interface BattleHero {
  id: HeroId
  attack: number
  start: number
  health: number
  /** Sa rage, de 0 à RAGE_MAX : pleine, il lance sa compétence active au début de la manche suivante. */
  rage: number
}

/** Le poison qui ronge un combattant : ce qu'il lui ôte encore à chaque manche, et pendant combien de manches. */
export interface Poison {
  damage: number
  rounds: number
}

/** Le dragon dans une bataille : son attaque, sa vie au début de la bataille et ce qu'il en reste. */
export interface BattleDragon {
  attack: number
  start: number
  health: number
}

/** Un siège : la bataille se joue aux portes de la cité, avec les gardes des Remparts. */
export interface Siege {
  /** Les gardes des Remparts au début du siège, et les points de vie qui leur restent. */
  guards: number
  guardHealth: number
}

/**
 * Ce qu'ont en commun les combattants d'une mêlée. Chacun choisit une seule cible, dans l'autre camp ;
 * plusieurs peuvent frapper la même, chacun à sa place autour d'elle (MAX_ATTACKERS au plus). Frappé
 * par plusieurs, un combattant riposte contre chacun (opponentsOf).
 */
export interface FighterBase {
  /** Son nom dans la mêlée : `army:12` (une armée), `city` (la cité), `band:34` (une bande) ou `camp:wolfDen`. */
  ref: string
  /** Quand il est entré dans la mêlée. */
  joinedAt: number
  /** Celui qu'il frappe (le nom d'un combattant de l'autre camp), ou null s'il attend une place libre. */
  target: string | null
  /**
   * Sa place autour de sa cible, de 0 à 7 : la direction où il se tient, vu de sa cible (0 à l'est,
   * puis tous les 45° dans le sens des aiguilles d'une montre). Il regarde donc dans la direction
   * opposée : devant lui, sa cible.
   */
  slot: number
  /** Sa vie en entrant dans la mêlée : en une manche, chaque assaillant ne peut lui en ôter qu'une part. */
  start: number
  /** Les dégâts reçus à la dernière manche, pour l'animation. */
  taken: number
  /** Son moral, de 0 à MORALE_MAX : ébranlé, il frappe moins fort ; à zéro, il fuit. */
  morale: number
  /** À bout de moral, il fuit à la fin de la manche. */
  routed?: true
}

/** Ton camp, dans une mêlée : une de tes armées, ou la cité qui se défend (pendant un siège). */
export interface AllyFighter extends FighterBase {
  /** L'armée, ou null pour la cité. */
  army: number | null
  /** Les troupes en entrant dans la mêlée, et les points de vie qui restent à chaque groupe. */
  sent: Army
  health: Army
  /** L'effet des Armures, du héros et des sorts (et des Remparts, pour la cité) : il fixe la vie de chaque troupe. */
  healthFactor: number
  /** Elle avait faim en entrant dans la mêlée. */
  starving: boolean
  /** Une bande l'a attaquée la première. */
  ambush: boolean
  /** La cité se défend : les gardes des Remparts ; null pour une armée. */
  siege: Siege | null
  /** Le dragon se bat avec elle ; null s'il n'est pas là. */
  dragon: BattleDragon | null
  /** Les points de mana de chacun de ses lanceurs de sorts, par sorte (une sorte absente est au plein). */
  mana: Partial<Record<UnitId, number>>
  /** Son journal, manche par manche. */
  rounds: BattleRound[]
  /** Les adversaires rencontrés, dans l'ordre, avec leurs monstres à la rencontre. */
  met: { ref: string; foe: Foe; monsters: Monsters }[]
  /** Sa part du butin des adversaires tombés, qu'elle emportera en quittant la mêlée. */
  loot: Partial<Resources>
  /** Le poison qui la ronge, ou null. */
  poison: Poison | null
  /** Son héros, qui se bat en personne ; null sans héros (ou s'il se repose de ses blessures). */
  hero: BattleHero | null
  /** Sa compétence active l'a inspirée : ses coups ont ce bonus jusqu'à la manche `until` comprise ; null sinon. */
  inspired: { attack: number; until: number } | null
  /** Les objets qu'ont laissés les adversaires qu'elle a le plus frappés : ils rejoindront le coffre de la cité. */
  found: Item[]
}

/** L'autre camp : une bande de monstres (ou un raid), ou les défenseurs d'un camp. */
export interface FoeFighter extends FighterBase {
  band: number | null
  camp: CampId | null
  foe: Foe
  /** Les monstres en entrant dans la mêlée, et les points de vie qui restent à chaque sorte. */
  enemies: Monsters
  health: Monsters
  /** Les points de mana de chacun de ses monstres qui lancent des sorts, par sorte (une sorte absente est au plein). */
  mana: Monsters
  /** Les dégâts reçus de chacun de tes combattants (par nom) : son butin se partage d'après eux. */
  damageBy: Record<string, number>
  /** La dernière manche où le cône d'un dragon l'a touché (pour l'animation). */
  burned?: number
  /** La manche où il frappe moins fort, touché par un cône de Givre à la manche d'avant. */
  chilled?: number
  /** À la dernière manche : ses coups critiques, les coups qu'il a esquivés, et la vie que ses monstres ont regagnée. */
  crits: number
  evaded: number
  regen: number
  /** La dernière manche où la compétence d'un héros l'a étourdi : il n'a pas frappé. */
  stunned?: number
  /** Combien de fois plus de monstres que sa sorte et son niveau (Band.growth) : l'expérience qu'ils donnent en tient compte. */
  growth: number
}

/** Une bataille en cours : une mêlée, avec une manche toutes les BATTLE_ROUND_SECONDS, jusqu'à ce qu'un camp tombe. */
export interface Battle {
  id: number
  startedAt: number
  /** Les manches déjà jouées. */
  round: number
  /** Ton camp (tes armées, ou la cité et les armées venues l'aider), et celui des monstres. */
  allies: AllyFighter[]
  foes: FoeFighter[]
}

/** Comment une bataille s'est terminée, pour ton armée. */
export type Outcome = 'victory' | 'defeat' | 'retreat' | 'draw'

/** Ce qu'un siège a coûté à la cité, pour le rapport. */
export interface SiegeReport {
  /** Les gardes des Remparts au début du siège, et ceux qui sont tombés (ils sont remplacés ensuite). */
  guards: number
  guardsLost: number
  /**
   * Les troupes tombées pendant le siège qui se relevaient aussitôt, avant l'hôpital (les vieux rapports) ;
   * vide depuis : les blessés vont à l'hôpital (BattleReport.wounded).
   */
  healed: Army
  /** Ce que les monstres ont emporté, si la cité est tombée. */
  plunder: Partial<Resources>
}

export interface BattleReport {
  /** La fin de la bataille. */
  at: number
  startedAt: number
  /** Le numéro de l'armée qui s'est battue, ou null pour un siège. */
  army: number | null
  /** Le premier adversaire rencontré, et tous ceux de la mêlée (le premier compris). */
  foe: Foe
  foes: Foe[]
  ambush: boolean
  outcome: Outcome
  sent: Army
  /** Les troupes tombées, et parmi elles celles qui ne sont que blessées : elles sont allées à l'hôpital. */
  lost: Army
  wounded: Army
  /** Les monstres présents au début de la bataille. */
  enemies: Monsters
  enemyLost: Monsters
  loot: Partial<Resources>
  /** L'armée avait faim : son attaque était réduite. */
  starving: boolean
  /** Le journal du combat, manche par manche. */
  rounds: BattleRound[]
  /** Le héros qui menait l'armée, et l'expérience qu'il a gagnée ; null sans héros. */
  hero: HeroGain | null
  /** Un siège de la cité : ses gardes, ses blessés soignés, et ce qui a été pillé ; null pour une bataille dehors. */
  siege: SiegeReport | null
  /** Le dragon s'est battu : l'expérience gagnée, et s'il a été blessé ; null s'il n'était pas là. */
  dragon: DragonGain | null
  /** À bout de moral, l'armée a fui : elle est rentrée à la cité avec ses survivants. */
  routed?: true
  /** Les objets trouvés, envoyés au coffre de la cité (absent : aucun). */
  items?: Item[]
  /** Une bataille contre un autre joueur (`foe` le nomme) : ses troupes, ses pertes, son héros, son dragon et ses gardes. */
  war?: WarReport
  /** La garnison d'une de tes armées attaquée : le poste qu'elle gardait. */
  post?: GuildPost
  /** Ton armée l'a emporté sur un poste : ce qu'il est devenu. */
  fate?: PostFate
}

/** Ce que le joueur a accompli depuis le début de la partie : les quêtes en tiennent compte. */
export interface Stats {
  /** Batailles remportées. */
  victories: number
  /** Bandes de monstres vaincues. */
  bandsDefeated: number
  /** Ressources récoltées sur les gisements. */
  gathered: number
  /** Raids repoussés : vaincus aux portes de la cité, ou interceptés en chemin. */
  raidsRepelled: number
  /** Victoires contre chaque sorte de camp de monstres. */
  campsDefeated: Partial<Record<CampKindId, number>>
  /**
   * Les compagnies de gardiens vaincues à chaque lieu saint, depuis le début de la partie : le serveur en compte
   * chaque nouvelle victoire pour la guilde du joueur.
   */
  placeVictories: Partial<Record<PlaceId, number>>
  /** Sorts lancés depuis la Tour des mages. */
  spellsCast: number
  /** Contrats du jour remplis. */
  contractsFilled: number
  /** Les cités d'autres joueurs que ses armées ont vaincues (et pillées), et les attaques que sa cité a repoussées. */
  citiesPlundered: number
  attacksRepelled: number
  /** Les éclaireurs arrivés là où on les avait envoyés (explorer, ou espionner). */
  scouted: number
}

/** Tout ce qu'il faut savoir sur une partie. Les heures sont en millisecondes (comme Date.now()). */
export interface GameState {
  race: RaceId
  /** La place de la cité sur la carte des alentours. */
  city: Point
  resources: Resources
  levels: Record<BuildingId, number>
  /** Les chantiers en cours : un seul au début, deux plus tard (maxConstructions). */
  constructions: Construction[]
  /** Niveau atteint dans chaque recherche. */
  techs: Record<TechId, number>
  research: Research | null
  /** Les sorts qui agissent en ce moment : un seul exemplaire de chaque. */
  spells: ActiveSpell[]
  /** Quand chaque sort qui se recharge (la Brume d'oubli) pourra être relancé. */
  spellsReadyAt: Partial<Record<SpellId, number>>
  /** Troupes présentes dans la cité. Celles qui sont sorties sont dans `armies`. */
  troops: Army
  /** Le mana des lanceurs de sorts de la garnison : il remonte pendant qu'ils se reposent dans la cité. */
  garrisonMana: ManaPool
  /** Les blessés qui attendent à l'hôpital qu'on les soigne : ils ne mangent pas et ne se battent pas. */
  wounded: Army
  /** Les blessés en soins, un seul groupe à la fois ; null si personne n'est soigné. */
  healing: Healing | null
  /** Entraînements en cours à la Caserne : au plus un par type de troupe. */
  trainings: Training[]
  /** Les héros recrutés, dans l'ordre de leur arrivée. */
  heroes: Hero[]
  /** Le coffre de la cité : les objets qui attendent un héros (CHEST_MAX au plus). */
  items: Item[]
  /** Les pierres de passage de la cité : chacune la téléporte une fois sur le territoire de sa guilde (TRAVEL_STONE). */
  travelStones: number
  /** Le dragon (ou son œuf), une fois gagné par une quête ; null avant. */
  dragon: Dragon | null
  /** Les armées sorties de la cité, sur la carte des alentours : pas plus que maxArmies(). */
  armies: FieldArmy[]
  /**
   * La brume de guerre : les cases de la grande carte que la cité a explorées (fog.ts). La cité voit ses alentours, ses
   * armées et ses éclaireurs dissipent la brume là où ils passent, et une terre explorée le reste.
   */
  explored: string
  /** Les éclaireurs sortis du Relais : pas plus que scoutCount(). */
  scouts: Scout[]
  /** Les derniers rapports d'éclaireurs, du plus récent au plus ancien. */
  scoutReports: ScoutReport[]
  /** Les espions d'autres joueurs que le serveur a vus passer, que la partie apprend à leur heure. */
  spotted: SpyNotice[]
  /** Les armées d'autres joueurs en marche sur la cité (le serveur les y inscrit), de la plus proche à la plus lointaine. */
  incoming: IncomingAttack[]
  /** Pillée par un autre joueur, la cité est à l'abri des attaques jusqu'à cette heure (0 : elle ne l'est pas). */
  shieldUntil: number
  /** Les batailles en cours. */
  battles: Battle[]
  /** Derniers rapports de bataille, du plus récent au plus ancien. */
  reports: BattleReport[]
  /** Ce que le joueur a accompli, pour les quêtes. */
  stats: Stats
  /** Les quêtes dont la récompense a été reçue, dans l'ordre. */
  quests: string[]
  /** Le mode d'essai : les troupes du joueur sont bien plus fortes (parties sans compte seulement). */
  trial: boolean
  /** Les défis à paliers en cours (celui de la période, et celui d'une fête) où le joueur a gagné des points. */
  challenges: ChallengeProgress[]
  /** Les contrats du jour encore ouverts où le joueur a avancé. */
  contracts: ContractProgress[]
  /** Les dernières récompenses d'événements, de la plus récente à la plus ancienne. */
  eventRewards: EventReward[]
  /** L'heure d'arrivée du prochain grand assaut, qui n'est pas encore parti. */
  assaultAt: number
  /** La guilde du joueur, pour ses règles (null hors de toute guilde). */
  guild: GuildLink | null
  /** Les changements de guilde prévus, du plus proche au plus lointain. */
  guildChanges: GuildChange[]
  /**
   * Les grands campements peuplés, par leur nom : leur prochain repeuplement, leur porte et leurs
   * pièges. Les autres (aucun, dans les tests) sont vides, porte fermée.
   */
  encampments: Partial<Record<EncampmentId, EncampmentState>>
  /** Les bandes de monstres sur la carte des alentours. */
  bands: Band[]
  /** Quand la prochaine bande apparaîtra, ou null si la carte est pleine. */
  nextBandAt: number | null
  /** Quand le prochain raid partira vers la cité, ou null tant que le Château est trop petit pour en attirer. */
  nextRaidAt: number | null
  /** Les gisements de ressources sur la carte des alentours. */
  nodes: ResourceNode[]
  /** Quand le prochain gisement apparaîtra, ou null si la carte en a assez. */
  nextNodeAt: number | null
  /** Les camps de monstres sur la carte des alentours. */
  camps: Camp[]
  /** Quand le prochain camp s'installera, ou null si la carte en a assez. */
  nextCampAt: number | null
  /** La graine du hasard (voir random) : bandes et gisements sont tirés au sort, de façon reproductible. */
  seed: number
  /** Le prochain numéro libre, pour les bandes, les gisements, les camps, les armées et les batailles. */
  nextId: number
  /** Le dernier pas du monde : tant que des armées sont dehors, il avance d'une seconde à la fois. */
  tickedAt: number
  /** Instant jusqu'auquel les ressources ont été calculées. */
  updatedAt: number
}

/** Une action est-elle possible ? Sinon, pourquoi ? */
export type Check = { ok: true } | { ok: false; reason: string }

const SECOND = 1000
const HOUR = 60 * 60 * SECOND
const TICK = WORLD_TICK_SECONDS * SECOND
const ROUND = BATTLE_ROUND_SECONDS * SECOND

/**
 * Une nouvelle partie. La graine du hasard vient par défaut de l'heure de création. `city` : sa place sur la carte.
 * Une cité qui joue seule naît au bord des Marches, à une place tirée de la graine de sa partie ; en ligne, le serveur
 * lui donne une place que personne n'a prise (freeStart).
 */
export function newGame(race: RaceId, now: number, seed = now, city: Point = soloStart(seed)): GameState {
  let state: GameState = {
    race,
    city: { ...city },
    resources: { ...START_RESOURCES },
    levels: { ...START_LEVELS },
    constructions: [],
    techs: emptyTechs(),
    research: null,
    spells: [],
    spellsReadyAt: {},
    troops: emptyArmy(),
    garrisonMana: fullMana(now),
    wounded: emptyArmy(),
    healing: null,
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
    shieldUntil: 0,
    battles: [],
    reports: [],
    stats: emptyStats(),
    quests: [],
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
  for (const army of state.armies) {
    const back = fighting.get(army.id) ?? army
    garrisonMana = mergeMana(garrisonMana, troops, back.mana, back.troops, at)
    troops = addArmies(troops, back.troops)
    resources = addResources(resources, army.load)
  }
  const moved: GameState = {
    ...state,
    city: { ...city },
    troops,
    garrisonMana,
    resources,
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
    nodes: [],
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

/** La cité se téléporte à cette place : elle y prend sa nouvelle place (relocateCity), et use une pierre de passage. */
export function teleportCity(state: GameState, place: Point, now: number): GameState {
  const current = advance(state, now)
  const check = checkTeleport(current)
  if (!check.ok) throw new Error(check.reason)
  return { ...relocateCity(current, place), travelStones: current.travelStones - 1 }
}

export function emptyResources(): Resources {
  return Object.fromEntries(RESOURCE_IDS.map((id) => [id, 0])) as Resources
}

export function emptyStats(): Stats {
  return {
    victories: 0,
    bandsDefeated: 0,
    gathered: 0,
    raidsRepelled: 0,
    campsDefeated: {},
    placeVictories: {},
    spellsCast: 0,
    contractsFilled: 0,
    citiesPlundered: 0,
    attacksRepelled: 0,
    scouted: 0,
  }
}

export function emptyArmy(): Army {
  return Object.fromEntries(UNIT_IDS.map((id) => [id, 0])) as Army
}

/** Une armée de ces troupes, zéro pour les autres (et pour les sortes de troupes qu'une version plus ancienne ne comptait pas). */
export function armyOf(counts: Partial<Army> = {}): Army {
  return { ...emptyArmy(), ...counts }
}

export function emptyTechs(): Record<TechId, number> {
  return Object.fromEntries(TECHS.map((tech) => [tech.id, 0])) as Record<TechId, number>
}

export function armySize(army: Army): number {
  return UNIT_IDS.reduce((sum, id) => sum + army[id], 0)
}

function byId<T extends { id: string }>(list: T[], id: string): T {
  const item = list.find((x) => x.id === id)
  if (!item) throw new Error(`Identifiant inconnu : ${id}`)
  return item
}

export function getBuilding(id: BuildingId): BuildingDef {
  return byId(BUILDINGS, id)
}

export function getRace(id: RaceId): RaceDef {
  return byId(RACES, id)
}

export function getTech(id: TechId): TechDef {
  return byId(TECHS, id)
}

export function getUnit(id: UnitId): UnitDef {
  return byId(UNITS, id)
}

export function getMonster(id: MonsterId): MonsterDef {
  return byId(MONSTERS, id)
}

/** Un camp de la carte, s'il est encore là. */
export function getCamp(state: GameState, id: CampId): Camp | undefined {
  return state.camps.find((camp) => camp.id === id)
}

/** Une sorte de camp : son nom, son niveau, ses défenseurs et son butin. */
export function getCampKind(id: CampKindId): CampKindDef {
  return byId(CAMP_KINDS, id)
}

export function getBandKind(id: BandKindId): BandKindDef {
  return byId(BAND_KINDS, id)
}

export function getEncampment(id: EncampmentId): EncampmentDef {
  return byId(ENCAMPMENTS, id)
}

/** La bande qui porte ce numéro, si elle est toujours sur la carte. */
export function getBand(state: GameState, id: number): Band | undefined {
  return state.bands.find((band) => band.id === id)
}

/** L'armée qui porte ce numéro, si elle est toujours dehors. */
export function getArmy(state: GameState, id: number): FieldArmy | undefined {
  return state.armies.find((army) => army.id === id)
}

/** Le gisement qui porte ce numéro, s'il n'est pas épuisé. */
export function getNode(state: GameState, id: number): ResourceNode | undefined {
  return state.nodes.find((node) => node.id === id)
}

// --- Ressources et production ---

export function canAfford(resources: Resources, cost: Partial<Resources>): boolean {
  return RESOURCE_IDS.every((id) => resources[id] >= (cost[id] ?? 0))
}

/** « de pierre », « d’or » : le nom d'une ressource, après un nombre. */
function ofResource(id: ResourceId): string {
  const name = RESOURCES[id].name.toLowerCase()
  return `${/^[aeiouh]/.test(name) ? 'd’' : 'de '}${name}`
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
function checkPay(state: GameState, cost: Partial<Resources>): Check {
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
  for (const army of state.armies) {
    for (const id of UNIT_IDS) all[id] += army.troops[id]
  }
  return all
}

function armyUpkeep(army: Army): number {
  return UNIT_IDS.reduce((sum, id) => sum + army[id] * getUnit(id).upkeepPerHour, 0)
}

/** Nourriture mangée chaque heure par les troupes (dans la cité comme en campagne) et par le dragon. */
export function upkeepPerHour(state: GameState): number {
  return armyUpkeep(allTroops(state)) + DRAGON_UPKEEP_PER_LEVEL * dragonLevel(state)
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
function levelCost(baseCost: Partial<Resources>, level: number): Partial<Resources> {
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

/** Lance l'amélioration d'un bâtiment : retire son coût et ouvre le chantier. */
export function startUpgrade(state: GameState, buildingId: BuildingId, now: number): GameState {
  const current = advance(state, now)
  const check = checkUpgrade(current, buildingId)
  if (!check.ok) throw new Error(check.reason)

  const building = getBuilding(buildingId)
  const targetLevel = current.levels[buildingId] + 1
  return {
    ...current,
    resources: addResources(current.resources, upgradeCost(building, targetLevel), -1),
    constructions: [
      ...current.constructions,
      { building: buildingId, targetLevel, startedAt: now, endsAt: now + upgradeDuration(current, building, targetLevel) },
    ],
  }
}

// --- Recherches ---

/**
 * Bonus total apporté par les recherches pour un type d'effet : 0.15 = +15 %,
 * ou un nombre d'armées supplémentaires. Pour la production, on précise la ressource.
 */
export function techBonus(state: GameState, kind: TechEffect['kind'], resource?: ResourceId): number {
  let total = 0
  for (const tech of TECHS) {
    const effect = tech.effect
    if (effect.kind !== kind || effect.kind === 'rank') continue
    if (effect.kind === 'production' && (!resource || !effect.resources.includes(resource))) continue
    total += effect.perLevel * state.techs[tech.id]
  }
  // Les recherches de la guilde comptent comme celles de l'Académie, renforcées par la Maison de la guilde.
  const guild = state.guild
  if (guild) {
    const boost = guildHallBoost(state)
    for (const tech of GUILD_TECHS) {
      const effect = tech.effect
      if (effect.kind !== kind || effect.kind === 'rank') continue
      if (effect.kind === 'production' && (!resource || !effect.resources.includes(resource))) continue
      total += effect.perLevel * (guild.techs[tech.id] ?? 0) * boost
    }
    // Les lieux saints que tient la guilde : leurs avantages s'additionnent.
    for (const id of guild.places ?? []) {
      const place = getPlace(id)
      if (!place) continue
      for (const effect of placeEffects(place)) {
        if (effect.kind !== kind || effect.kind === 'rank') continue
        if (effect.kind === 'production' && (!resource || !effect.resources.includes(resource))) continue
        total += effect.perLevel
      }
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
  if (tech.barracksLevel && state.levels.barracks < tech.barracksLevel) {
    return { ok: false, reason: `Nécessite la Caserne niveau ${tech.barracksLevel}` }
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

/** Lance une recherche : retire son coût, le nouveau niveau s'applique à la fin. */
export function startResearch(state: GameState, techId: TechId, now: number): GameState {
  const current = advance(state, now)
  const check = checkResearch(current, techId)
  if (!check.ok) throw new Error(check.reason)

  const tech = getTech(techId)
  const targetLevel = current.techs[techId] + 1
  return {
    ...current,
    resources: addResources(current.resources, researchCost(tech, targetLevel), -1),
    research: { tech: techId, targetLevel, startedAt: now, endsAt: now + researchDuration(tech, targetLevel) },
  }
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

/** Lance un entraînement : retire son coût, les troupes arrivent à la fin. */
export function startTraining(state: GameState, unitId: UnitId, count: number, now: number): GameState {
  const current = advance(state, now)
  const check = checkTraining(current, unitId, count)
  if (!check.ok) throw new Error(check.reason)

  const unit = getUnit(unitId)
  return {
    ...current,
    resources: addResources(current.resources, trainingCost(unit, count), -1),
    trainings: [
      ...current.trainings,
      { unit: unitId, count, startedAt: now, endsAt: now + trainingDuration(current, unit, count) },
    ],
  }
}

// --- L'hôpital ---

/** Deux groupes de troupes réunis. */
function addArmies(a: Army, b: Army): Army {
  const sum = emptyArmy()
  for (const id of UNIT_IDS) sum[id] = a[id] + b[id]
  return sum
}

/** Les lits de l'hôpital : aucun sans hôpital, puis autant de plus que grandit la production. */
export function hospitalBeds(state: GameState): number {
  const level = state.levels.hospital
  return level > 0 ? Math.floor(HOSPITAL_BEDS_BASE * levelScale(level, PRODUCTION_POWER) * (1 + techBonus(state, 'beds'))) : 0
}

/** Les lits encore libres : sans blessé qui attend, ni blessé en soins. */
export function freeBeds(state: GameState): number {
  const occupied = armySize(state.wounded) + (state.healing ? armySize(state.healing.troops) : 0)
  return Math.max(0, hospitalBeds(state) - occupied)
}

/**
 * Des troupes sont tombées : une part n'est que blessée (WOUNDED_SHARE, arrondie au-dessus) et va à
 * l'hôpital, dans la limite de ses lits libres ; les autres meurent. Quand les lits manquent, chaque
 * sorte de troupe en reçoit selon son nombre de blessés. Renvoie la partie, et les blessés.
 */
function woundFallen(state: GameState, fallen: Army): { state: GameState; wounded: Army } {
  const hurt = emptyArmy()
  for (const id of UNIT_IDS) hurt[id] = Math.max(0, Math.ceil(fallen[id] * WOUNDED_SHARE - 1e-9))
  const free = freeBeds(state)
  const wounded = emptyArmy()
  if (armySize(hurt) <= free) Object.assign(wounded, hurt)
  else apportion(free, UNIT_IDS.map((id) => hurt[id])).forEach((count, i) => (wounded[UNIT_IDS[i]] = count))
  if (armySize(wounded) === 0) return { state, wounded }
  return { state: { ...state, wounded: addArmies(state.wounded, wounded) }, wounded }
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
  return checkCost(state.resources, healingCost(troops))
}

/** Soigne des blessés : leur guérison coûte une part de leur entraînement, et ils rejoignent la garnison à la fin. */
export function startHealing(state: GameState, troops: Army, now: number): GameState {
  const current = advance(state, now)
  const check = checkHealing(current, troops)
  if (!check.ok) throw new Error(check.reason)
  const wounded = { ...current.wounded }
  for (const id of UNIT_IDS) wounded[id] -= troops[id]
  return {
    ...current,
    resources: addResources(current.resources, healingCost(troops), -1),
    wounded,
    healing: { troops: { ...troops }, startedAt: now, endsAt: now + healingDuration(current, troops) },
  }
}

// --- Le mana des lanceurs de sorts ---

/** Les troupes qui lancent des sorts : les soigneurs, les Mages et les Arcanistes, à tous leurs rangs. */
export const CASTER_IDS: UnitId[] = UNITS.filter((unit) => unit.spellCost !== undefined).map((unit) => unit.id)
/** Les monstres qui lancent des sorts. */
const MONSTER_CASTERS: MonsterId[] = MONSTERS.filter((monster) => monster.spellCost !== undefined).map((monster) => monster.id)

/** Un groupe dont tous les lanceurs de sorts sont au plein, à l'instant `at`. */
export function fullMana<K extends string = UnitId>(at: number): ManaPool<K> {
  return { points: {}, at }
}

/**
 * Les points de mana de chaque lanceur de sorts de cette sorte, à l'instant `at` : hors combat, ils
 * remontent d'eux-mêmes (MANA_MAX en MANA_REFILL_SECONDS), sans dépasser le plein.
 */
export function manaAt<K extends string>(pool: ManaPool<K>, id: K, at: number): number {
  const points = pool.points[id]
  if (points === undefined) return MANA_MAX
  const rested = (MANA_MAX * Math.max(0, at - pool.at)) / (MANA_REFILL_SECONDS * SECOND)
  return Math.min(MANA_MAX, points + rested)
}

/** Le mana de ces sortes de lanceurs seulement (pour les survivants d'une mêlée). */
function keepMana<K extends string>(mana: Partial<Record<K, number>>, ids: K[]): Partial<Record<K, number>> {
  const kept: Partial<Record<K, number>> = {}
  for (const id of ids) {
    const value = mana[id]
    if (value !== undefined) kept[id] = value
  }
  return kept
}

/** Le mana de ces sortes de lanceurs à l'instant `at` (celles qui sont au plein n'y figurent pas). */
function manaNow<K extends string>(pool: ManaPool<K>, ids: K[], at: number): Partial<Record<K, number>> {
  const points: Partial<Record<K, number>> = {}
  for (const id of ids) {
    const value = manaAt(pool, id, at)
    if (value < MANA_MAX) points[id] = value
  }
  return points
}

/** Les lanceurs de sorts présents dans ces troupes. */
function castersIn(troops: Army): UnitId[] {
  return CASTER_IDS.filter((id) => troops[id] > 0)
}

/** Les monstres lanceurs de sorts présents parmi ces monstres. */
function monsterCastersIn(monsters: Monsters): MonsterId[] {
  return MONSTER_CASTERS.filter((id) => (monsters[id] ?? 0) > 0)
}

/**
 * Deux groupes de troupes réunis (une armée qui rentre à la cité, des troupes entraînées ou soignées
 * qui rejoignent la garnison) : les lanceurs de chaque sorte se partagent leur mana, selon leurs nombres.
 */
function mergeMana(a: ManaPool, aTroops: Army, b: ManaPool, bTroops: Army, at: number): ManaPool {
  const points: Partial<Record<UnitId, number>> = {}
  for (const id of CASTER_IDS) {
    const count = aTroops[id] + bTroops[id]
    if (count <= 0) continue
    const value = (aTroops[id] * manaAt(a, id, at) + bTroops[id] * manaAt(b, id, at)) / count
    if (value < MANA_MAX) points[id] = value
  }
  return { points, at }
}

/** Des troupes fraîches (entraînées, ou soignées à l'hôpital) rejoignent la garnison, leur mana au plein. */
function joinGarrison(state: GameState, troops: Army, at: number): GameState {
  return {
    ...state,
    troops: addArmies(state.troops, troops),
    garrisonMana: mergeMana(state.garrisonMana, state.troops, fullMana(at), troops, at),
  }
}

/** Ce lanceur de sorts a-t-il assez de mana pour lancer son sort ? (Faux pour une troupe qui n'en lance pas.) */
function canCast(spellCost: number | undefined, mana: number | undefined): boolean {
  return spellCost !== undefined && (mana ?? MANA_MAX) >= spellCost - 1e-9
}

/**
 * La part de son attaque que porte une troupe à cette manche : un mage (ou un monstre) à court de mana
 * frappe de son bâton (STAFF_ATTACK) ; les autres frappent de toute leur force, les soigneurs compris
 * (leur sort soigne, il ne frappe pas).
 */
function spellPower(def: { heal?: number; spellCost?: number }, mana: number | undefined): number {
  if (def.spellCost === undefined || def.heal !== undefined) return 1
  return canCast(def.spellCost, mana) ? 1 : STAFF_ATTACK
}

/**
 * Le mana d'un combattant après une manche : ceux qui ont lancé leur sort (`cast`) le paient, puis tous
 * les lanceurs présents (`present`) récupèrent MANA_PER_ROUND, sans dépasser le plein.
 */
function manaAfterRound<K extends string>(
  mana: Partial<Record<K, number>>,
  present: K[],
  cast: K[],
  cost: (id: K) => number,
): Partial<Record<K, number>> {
  const next: Partial<Record<K, number>> = {}
  for (const id of present) {
    const before = mana[id] ?? MANA_MAX
    const after = Math.min(MANA_MAX, before - (cast.includes(id) ? cost(id) : 0) + MANA_PER_ROUND)
    if (after < MANA_MAX) next[id] = after
  }
  return next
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
    if (effect.kind !== kind) continue
    if (effect.kind === 'production' && (!resource || !effect.resources.includes(resource))) continue
    total += 'amount' in effect ? effect.amount : 1
  }
  return total
}

/** Jusqu'à quand un sort cache la cité aux raids (la Brume d'oubli), ou null s'il n'y en a pas. */
export function raidsHeldUntil(state: GameState): number | null {
  const veils = state.spells.filter((active) => getSpell(active.spell).effect.kind === 'noRaids').map((active) => active.endsAt)
  return veils.length > 0 ? Math.max(...veils) : null
}

export function checkCast(state: GameState, spellId: SpellId): Check {
  const spell = getSpell(spellId)
  const tower = state.levels.mageTower
  if (tower === 0) return { ok: false, reason: 'Construis d’abord la Tour des mages' }
  if (tower < spell.towerLevel) return { ok: false, reason: `Nécessite la Tour des mages niveau ${spell.towerLevel}` }
  if (state.spells.some((active) => active.spell === spellId)) return { ok: false, reason: 'Ce sort agit déjà' }
  const ready = state.spellsReadyAt[spellId]
  if (ready !== undefined && state.updatedAt < ready) return { ok: false, reason: 'Ce sort se recharge' }
  return checkPay(state, spell.cost)
}

/** Lance un sort : il coûte du mana, et agit tout de suite, pour sa durée. */
export function castSpell(state: GameState, spellId: SpellId, now: number): GameState {
  const current = advance(state, now)
  const check = checkCast(current, spellId)
  if (!check.ok) throw new Error(check.reason)
  const spell = getSpell(spellId)
  const endsAt = now + spell.durationSeconds * SECOND
  return {
    ...current,
    resources: addResources(current.resources, spell.cost, -1),
    spells: [...current.spells, { spell: spellId, endsAt }],
    stats: { ...current.stats, spellsCast: current.stats.spellsCast + 1 },
    // Un sort qui se recharge ne pourra être relancé qu'un moment après sa fin.
    spellsReadyAt: spell.rechargeSeconds
      ? { ...current.spellsReadyAt, [spellId]: endsAt + spell.rechargeSeconds * SECOND }
      : current.spellsReadyAt,
  }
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
      return { current: allTroops(state)[goal.unit], target: goal.count }
    case 'heroes':
      return { current: state.heroes.length, target: goal.count }
    case 'heroLevel':
      return { current: Math.max(0, ...state.heroes.map((hero) => hero.level)), target: goal.level }
    case 'research':
      return { current: Object.values(state.techs).reduce((sum, level) => sum + level, 0), target: goal.levels }
    case 'victories':
      return { current: state.stats.victories, target: goal.count }
    case 'bands':
      return { current: state.stats.bandsDefeated, target: goal.count }
    case 'gathered':
      // Les petites quantités récoltées à chaque seconde s'additionnent avec des arrondis (379,9999…) :
      // on ne veut ni afficher 379 pour 380, ni bloquer l'objectif à un cheveu du but.
      return { current: Math.floor(state.stats.gathered + 1e-6), target: goal.amount }
    case 'raids':
      return { current: state.stats.raidsRepelled, target: goal.count }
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

/** Reçoit la récompense de l'objectif atteint : l'objectif suivant devient l'objectif du moment. */
export function claimQuest(state: GameState, questId: string, now: number): GameState {
  const current = advance(state, now)
  const check = checkClaim(current, questId)
  if (!check.ok) throw new Error(check.reason)
  const quest = getQuest(questId)
  // Un œuf de dragon : il attend dans la cité qu'on le couve.
  const egg: Dragon | null =
    quest.gift === 'dragonEgg' && current.dragon === null
      ? { stage: 'egg', hatchAt: null, xp: 0, restUntil: null, nature: null }
      : current.dragon
  return {
    ...current,
    resources: addResources(current.resources, quest.reward),
    travelStones: current.travelStones + (quest.stones ?? 0),
    quests: [...current.quests, questId],
    dragon: egg,
  }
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
function grantReward(state: GameState, reward: EventReward): GameState {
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
function recordActivity(state: GameState, activity: ActivityId, amount: number, at: number): GameState {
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
function workMinutes(seconds: number): number {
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
    work.kind === 'construction'
      ? constructionOf(state, work.building)
      : work.kind === 'research'
        ? state.research
        : state.healing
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

/** Peut-on donner ces ressources (au trésor de sa guilde) ? */
export function checkGift(state: GameState, gift: Partial<Resources>): Check {
  if (!RESOURCE_IDS.some((id) => (gift[id] ?? 0) > 0)) return { ok: false, reason: 'Choisis ce que tu donnes' }
  return checkPay(state, gift)
}

/** Donne ces ressources de la cité, à l'heure `now` (la partie avance d'abord jusque-là). */
export function giveResources(state: GameState, gift: Partial<Resources>, now: number): GameState {
  const current = advance(state, now)
  if (!checkGift(current, gift).ok) return current
  return { ...current, resources: addResources(current.resources, gift, -1) }
}

// --- Le dragon : on couve son œuf, il grandit en combattant, il accompagne une armée ---

/** L'expérience totale qu'il faut au dragon pour atteindre ce niveau. */
export function dragonXpForLevel(level: number): number {
  let xp = 0
  for (let l = 1; l < level; l++) xp += DRAGON_BASE_XP * DRAGON_XP_GROWTH ** (l - 1)
  return Math.round(xp)
}

/** Le niveau du dragon : celui que lui vaut son expérience, sans dépasser son aire (0 avant sa naissance). */
export function dragonLevel(state: GameState): number {
  const dragon = state.dragon
  if (!dragon || dragon.stage !== 'grown') return 0
  let level = 1
  while (level < DRAGON_MAX_LEVEL && dragon.xp >= dragonXpForLevel(level + 1)) level++
  return Math.max(1, Math.min(level, state.levels.dragonRoost))
}

/** L'attaque et la vie du dragon à ce niveau. */
export function dragonAttack(level: number): number {
  return DRAGON_ATTACK * DRAGON_GROWTH ** (level - 1)
}

export function dragonHealth(level: number): number {
  return DRAGON_HEALTH * DRAGON_GROWTH ** (level - 1)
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
  if (dragonArmy(state)) return { ok: false, reason: 'Le dragon accompagne déjà une armée' }
  if (dragonResting(state)) return { ok: false, reason: 'Le dragon, blessé, se repose dans son aire' }
  return { ok: true }
}

/** Le dragon est-il dans son aire, en forme, pour défendre la cité à l'instant `at` ? */
function dragonAtHome(state: GameState, at: number): boolean {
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

/** On couve l'œuf dans l'Aire du dragon : il éclora dans DRAGON_HATCH_SECONDS. */
export function hatchEgg(state: GameState, now: number): GameState {
  const current = advance(state, now)
  const check = checkHatch(current)
  if (!check.ok) throw new Error(check.reason)
  return {
    ...current,
    resources: addResources(current.resources, DRAGON_HATCH_COST, -1),
    dragon: { stage: 'hatching', hatchAt: now + DRAGON_HATCH_SECONDS * SECOND, xp: 0, restUntil: null, nature: null },
  }
}

/**
 * Le dragon d'une bataille gagne de l'expérience pour chaque monstre vaincu. S'il est tombé, il
 * regagne son aire pour se reposer. Renvoie la partie, et ce qu'il a gagné.
 */
function dragonAfterBattle(
  state: GameState,
  ally: AllyFighter,
  xp: number,
  at: number,
  outcome: Outcome,
): { state: GameState; gain: DragonGain | null } {
  if (!ally.dragon || !state.dragon) return { state, gain: null }
  // Tombé au combat, ou resté seul quand toute son escorte est tombée : il regagne son aire et s'y repose.
  return dragonGains(state, xp, ally.dragon.health <= 1e-9 || (ally.siege === null && outcome === 'defeat'), at)
}

/** Le dragon gagne cette expérience ; blessé (`wounded`), il se repose dans son aire. Renvoie la partie, et ce qu'il a gagné. */
function dragonGains(state: GameState, xp: number, wounded: boolean, at: number): { state: GameState; gain: DragonGain | null } {
  const dragon = state.dragon
  if (!dragon) return { state, gain: null }
  const before = dragonLevel(state)
  const next: GameState = {
    ...state,
    dragon: { ...dragon, xp: dragon.xp + xp, restUntil: wounded ? at + DRAGON_REST_SECONDS * SECOND : dragon.restUntil },
  }
  const level = dragonLevel(next)
  return { state: next, gain: { xp, level, levelsGained: level - before, wounded } }
}

/** L'œuf éclôt : le dragon naît, avec une nature tirée au sort. */
function hatch(state: GameState): GameState {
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
function battleDragon(state: GameState, healthFactor: number, home = false): BattleDragon {
  const health = dragonMaxHealth(state, home) * healthFactor
  return { attack: dragonAttack(dragonLevel(state)), start: health, health }
}

// --- Les héros : on les recrute, ils gagnent de l'expérience et apprennent des compétences ---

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

/** L'expérience qu'il faut pour passer du niveau `level` au suivant. */
export function xpToNextLevel(level: number): number {
  return Math.round(HERO_BASE_XP * HERO_XP_GROWTH ** (level - 1))
}

/** Les points de compétence qui restent à placer : un par niveau, le premier compris. */
export function skillPoints(hero: Hero): number {
  return hero.level - Object.values(hero.skills).reduce((sum, level) => sum + level, 0)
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

/**
 * Ce que les compétences d'un héros apportent à son armée, pour un type d'effet : 0.12 veut dire
 * +12 %. `family` dit quelles troupes sont concernées par un effet 'familyAttack'.
 */
export function heroBonus(
  state: GameState,
  heroId: HeroId | null,
  kind: SkillEffect['kind'],
  family?: Family,
): number {
  const hero = heroId === null ? undefined : getHero(state, heroId)
  if (!hero) return 0
  return getHeroDef(hero.id).skills.reduce((sum, skill) => {
    const effect = skill.effect
    if (effect.kind !== kind || (effect.kind === 'familyAttack' && effect.family !== family)) return sum
    return sum + effect.perLevel * (hero.skills[skill.id] ?? 0)
  }, 0)
}

/** Aucun point d'attribut placé. */
export function noAttributes(): Attributes {
  return { strength: 0, agility: 0, spirit: 0, vigor: 0 }
}

/** Ses attributs : ceux de sa naissance, ceux qu'il a placés, et ceux de son équipement. */
export function heroAttributes(hero: Hero): Attributes {
  const born = getHeroDef(hero.id).attributes
  const attributes = noAttributes()
  for (const id of ATTRIBUTE_IDS) attributes[id] = born[id] + (hero.attributes[id] ?? 0)
  for (const item of Object.values(hero.equipment)) {
    if (!item) continue
    const bonus = itemAttributes(item)
    for (const id of ATTRIBUTE_IDS) attributes[id] += bonus[id]
  }
  return attributes
}

/** Les points d'attributs qui restent à placer : HERO_ATTRIBUTE_POINTS par niveau, le premier compris. */
export function attributePoints(hero: Hero): number {
  return hero.level * HERO_ATTRIBUTE_POINTS - ATTRIBUTE_IDS.reduce((sum, id) => sum + (hero.attributes[id] ?? 0), 0)
}

export function checkAttribute(state: GameState, heroId: HeroId, attribute: AttributeId): Check {
  const hero = getHero(state, heroId)
  if (!hero) return { ok: false, reason: 'Recrute d’abord ce héros' }
  if (!ATTRIBUTE_IDS.includes(attribute)) return { ok: false, reason: 'Cet attribut n’existe pas' }
  if (attributePoints(hero) <= 0) return { ok: false, reason: 'Aucun point d’attribut : le héros doit gagner un niveau' }
  return { ok: true }
}

/** Place un point d'attribut : il compte aussitôt (pour la prochaine bataille du héros). */
export function raiseAttribute(state: GameState, heroId: HeroId, attribute: AttributeId, now: number): GameState {
  const current = advance(state, now)
  const check = checkAttribute(current, heroId, attribute)
  if (!check.ok) throw new Error(check.reason)
  const hero = getHero(current, heroId)!
  return updateHero(current, { ...hero, attributes: { ...hero.attributes, [attribute]: hero.attributes[attribute] + 1 } })
}

/** Ce que vaut un héros quand il se bat en personne, sans les bonus de son armée. */
export interface HeroFighting {
  family: Family
  attack: number
  health: number
  stats: CombatStats
}

/**
 * Le héros au combat : son attaque et sa vie grandissent avec son niveau (HERO_GROWTH), sa Force et
 * sa Vigueur ; ses caractéristiques sont celles de sa famille, avec son Adresse et sa Vigueur.
 */
export function heroFighting(hero: Hero): HeroFighting {
  const def = getHeroDef(hero.id)
  const attributes = heroAttributes(hero)
  const growth = HERO_GROWTH ** (hero.level - 1)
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

/** La puissance de sa compétence active : 1, plus SPIRIT_POWER par point d'Esprit (1.35 : +35 %). */
export function skillPower(hero: Hero): number {
  return 1 + SPIRIT_POWER * heroAttributes(hero).spirit
}

/** La part du moral que son armée ne perd pas, grâce à son Esprit (0.2 : 20 % de moins). */
export function heroSteadiness(hero: Hero): number {
  return Math.min(SPIRIT_MORALE_MAX, SPIRIT_MORALE * heroAttributes(hero).spirit)
}

/** Le héros se remet-il encore de ses blessures à cette heure ? (Il peut mener une armée, mais ne se bat pas en personne.) */
export function heroResting(state: GameState, heroId: HeroId, at: number): boolean {
  const restUntil = getHero(state, heroId)?.restUntil ?? null
  return restUntil !== null && restUntil > at
}

/** Le héros, tel qu'il entre dans une bataille avec son armée (sa vie suit les bonus de vie de l'armée) ; null s'il se repose. */
function battleHero(state: GameState, heroId: HeroId, healthFactor: number, at: number): BattleHero | null {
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
function itemDrop(state: GameState, battleId: number, foe: FoeFighter): Omit<Item, 'id'> | null {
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
  const key = [state.seed, battleId, foe.ref]
  if (chance(...key, 'objet') >= drop.chance) return null
  // La rareté, parmi celles qui ne sont pas en dessous du minimum, selon leurs chances.
  const rarities = RARITIES.slice(RARITIES.findIndex((rarity) => rarity.id === drop.min))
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
function stoneDrop(state: GameState, battleId: number, foe: FoeFighter): boolean {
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
  return odds > 0 && chance(state.seed, battleId, foe.ref, 'pierre') < odds
}

/** Des objets trouvés rejoignent le coffre de la cité ; plein (CHEST_MAX), chacun est fondu aussitôt en or. */
function stash(state: GameState, items: Item[]): GameState {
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

/** Un héros prend un objet du coffre ; celui qu'il portait au même emplacement y retourne. */
export function equipItem(state: GameState, itemId: number, heroId: HeroId, now: number): GameState {
  const current = advance(state, now)
  const check = checkEquip(current, itemId, heroId)
  if (!check.ok) throw new Error(check.reason)
  const item = current.items.find((candidate) => candidate.id === itemId)!
  const slot = getItemKind(item.kind).slot
  const hero = getHero(current, heroId)!
  const previous = hero.equipment[slot]
  const items = [...current.items.filter((candidate) => candidate.id !== itemId), ...(previous ? [previous] : [])]
  return updateHero({ ...current, items }, { ...hero, equipment: { ...hero.equipment, [slot]: item } })
}

export function checkUnequip(state: GameState, heroId: HeroId, slot: SlotId): Check {
  if (!getHero(state, heroId)?.equipment[slot]) return { ok: false, reason: 'Rien à retirer' }
  return checkAtHome(state, heroId)
}

/** Un héros rend un objet au coffre (même plein : rien ne se perd). */
export function unequipItem(state: GameState, heroId: HeroId, slot: SlotId, now: number): GameState {
  const current = advance(state, now)
  const check = checkUnequip(current, heroId, slot)
  if (!check.ok) throw new Error(check.reason)
  const hero = getHero(current, heroId)!
  const { [slot]: item, ...equipment } = hero.equipment
  return updateHero({ ...current, items: [...current.items, item!] }, { ...hero, equipment })
}

export function checkSalvage(state: GameState, itemId: number): Check {
  return state.items.some((item) => item.id === itemId) ? { ok: true } : { ok: false, reason: 'Cet objet n’est pas dans le coffre' }
}

/** Fond un objet du coffre : il disparaît, et son or rejoint les réserves. */
export function salvageItem(state: GameState, itemId: number, now: number): GameState {
  const current = advance(state, now)
  const check = checkSalvage(current, itemId)
  if (!check.ok) throw new Error(check.reason)
  const item = current.items.find((candidate) => candidate.id === itemId)!
  return {
    ...current,
    items: current.items.filter((candidate) => candidate.id !== itemId),
    resources: addResources(current.resources, salvageValue(item)),
  }
}

export function checkRecruit(state: GameState, heroId: HeroId): Check {
  const hero = getHeroDef(heroId)
  if (getHero(state, heroId)) return { ok: false, reason: 'Ce héros est déjà à ton service' }
  if (state.levels.castle < hero.castleLevel) {
    return { ok: false, reason: `Nécessite le Château niveau ${hero.castleLevel}` }
  }
  return checkPay(state, hero.cost)
}

/** Recrute un héros : il arrive au niveau 1, avec un point de compétence à placer. */
export function recruitHero(state: GameState, heroId: HeroId, now: number): GameState {
  const current = advance(state, now)
  const check = checkRecruit(current, heroId)
  if (!check.ok) throw new Error(check.reason)
  return {
    ...current,
    resources: addResources(current.resources, getHeroDef(heroId).cost, -1),
    heroes: [
      ...current.heroes,
      { id: heroId, level: 1, xp: 0, skills: {}, attributes: noAttributes(), restUntil: null, equipment: {} },
    ],
  }
}

export function checkSkill(state: GameState, heroId: HeroId, skillId: string): Check {
  const hero = getHero(state, heroId)
  if (!hero) return { ok: false, reason: 'Recrute d’abord ce héros' }
  if (!getHeroDef(heroId).skills.some((skill) => skill.id === skillId)) {
    return { ok: false, reason: 'Ce héros n’a pas cette compétence' }
  }
  if ((hero.skills[skillId] ?? 0) >= SKILL_MAX_LEVEL) return { ok: false, reason: 'Niveau maximum atteint' }
  if (skillPoints(hero) <= 0) {
    return { ok: false, reason: 'Aucun point de compétence : le héros doit gagner un niveau' }
  }
  return { ok: true }
}

/** Place un point de compétence : la compétence gagne un niveau, et son effet compte aussitôt. */
export function learnSkill(state: GameState, heroId: HeroId, skillId: string, now: number): GameState {
  const current = advance(state, now)
  const check = checkSkill(current, heroId, skillId)
  if (!check.ok) throw new Error(check.reason)
  const hero = getHero(current, heroId)!
  return updateHero(current, { ...hero, skills: { ...hero.skills, [skillId]: (hero.skills[skillId] ?? 0) + 1 } })
}

function updateHero(state: GameState, hero: Hero): GameState {
  return { ...state, heroes: state.heroes.map((h) => (h.id === hero.id ? hero : h)) }
}

// --- Les armées dehors : on les envoie, puis on leur donne des ordres ---

/** Nombre d'armées qui peuvent être dehors en même temps : 1, plus le Commandement. */
export function maxArmies(state: GameState): number {
  return 1 + techBonus(state, 'armies')
}

/** Vitesse de marche d'une armée, en unités de carte par seconde : la Marche forcée, son héros et les sorts l'augmentent. */
export function marchSpeed(state: GameState, hero: HeroId | null = null): number {
  const bonus = techBonus(state, 'marchSpeed') + heroBonus(state, hero, 'marchSpeed') + spellBonus(state, 'marchSpeed')
  return MARCH_SPEED / (1 - bonus)
}

/** Durée (en millisecondes) d'une marche de `from` à `to`, montagnes contournées, avec ce héros à sa tête. */
export function marchDuration(state: GameState, from: Point, to: Point, hero: HeroId | null = null): number {
  const route = routeBetween(state, from, to)
  return Math.round(((route ? routeLength(route) : distance(from, to)) / marchSpeed(state, hero)) * SECOND)
}

// --- Le relief : les montagnes, et les portes des grands campements ---

// Les montagnes et les portes fermées : un tableau par ensemble de portes fermées, gardé (les montagnes y
// sont rangées par cases une fois pour toutes), et les portes fermées seules, pour les chemins.
const OBSTACLES = new Map<string, { obstacles: Polygon[]; gates: Polygon[] }>()
/** Les montagnes et toutes les portes : aucune armée ne peut s'y arrêter. */
const WALLS: Polygon[] = [...MOUNTAINS, ...ENCAMPMENTS.map((def) => def.gate)]

/** Les portes fermées pour une armée partie de `from` (une armée au-delà d'une porte peut toujours revenir : elle s'ouvre de ce côté). */
function closedFrom(state: GameState, from: Point): { obstacles: Polygon[]; gates: Polygon[] } {
  const closed = ENCAMPMENTS.filter((def) => !state.encampments[def.id]?.gateOpen && !def.beyond(from))
  const key = closed.map((def) => def.id).join(' ')
  let set = OBSTACLES.get(key)
  if (!set) {
    const gates = closed.map((def) => def.gate)
    set = { obstacles: [...MOUNTAINS, ...gates], gates }
    OBSTACLES.set(key, set)
  }
  return set
}

/**
 * Ce qui barre le chemin d'une armée partie de `from` : les montagnes, et les portes des grands
 * campements tant qu'elles sont fermées. Une armée qui se trouve au-delà d'une porte peut toujours
 * revenir : la porte s'ouvre de ce côté.
 */
export function obstaclesFrom(state: GameState, from: Point): Polygon[] {
  return closedFrom(state, from).obstacles
}

/**
 * Le chemin de `from` à `to`, qui contourne les montagnes : [from, …détours, to], ou null si rien n'y
 * mène. Les détours passent par les coins des montagnes, calculés une fois pour toutes ; les portes
 * fermées barrent seulement les passages qu'elles ferment.
 */
export function routeBetween(state: GameState, from: Point, to: Point): Point[] | null {
  return findRoute(from, to, MOUNTAINS, WORLD, closedFrom(state, from).gates)
}

// --- Les zones d'activité : là où apparaissent bandes, gisements et camps ---

/** Une partie de la carte autour du joueur, et ce qu'elle peut accueillir de bandes, de gisements et de camps. */
interface ActivityArea {
  center: Point
  radius: number
  bands: number
  nodes: number
  camps: number
}

/**
 * Les zones d'activité : autour de la cité, et autour de chaque armée sortie qui s'en est éloignée.
 * Bandes, gisements et camps n'apparaissent que là, et disparaissent quand plus aucune ne les entoure.
 */
function activityAreas(state: GameState): ActivityArea[] {
  const city: ActivityArea = { center: state.city, radius: CITY_ACTIVITY_RADIUS, bands: MAX_BANDS, nodes: MAX_NODES, camps: CITY_CAMPS }
  const far = fieldArmies(state).filter((army) => distance(army.position, state.city) > CITY_ACTIVITY_RADIUS)
  return [
    city,
    ...far.map((army) => ({ center: army.position, radius: ARMY_ACTIVITY_RADIUS, bands: ARMY_BANDS, nodes: ARMY_NODES, camps: ARMY_CAMPS })),
  ]
}

/** Cet endroit est-il dans une zone d'activité (à `margin` près) ? */
function inActivity(areas: ActivityArea[], point: Point, margin = 0): boolean {
  return areas.some((area) => distance(area.center, point) <= area.radius + margin)
}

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

/** Ce qui donne plus de vie aux troupes d'une armée : les Armures, son héros, les sorts (et le mode d'essai). */
function armyHealthFactor(state: GameState, hero: HeroId | null): number {
  return (1 + techBonus(state, 'health') + heroBonus(state, hero, 'health') + spellBonus(state, 'health')) * trialBoost(state)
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
 * se déclenche : ses dégâts se répartissent entre les troupes selon leur nombre (les Armures, le héros
 * et les sorts les protègent), et il reste désarmé jusqu'au repeuplement. Ce que portaient les troupes
 * tombées reste sur place. Renvoie la partie, et l'armée, ou null si personne n'a survécu.
 */
function springTrap(state: GameState, army: FieldArmy, to: Point, at: number): { state: GameState; army: FieldArmy | null } {
  const found = trapOn(state, army.position, to)
  const camp = found && state.encampments[found.encampment]
  if (!found || !camp) return { state, army }
  const factor = armyHealthFactor(state, army.hero)
  const size = armySize(army.troops)
  const troops = { ...army.troops }
  const lost = emptyArmy()
  for (const id of UNIT_IDS) {
    const damage = (TRAP_DAMAGE * army.troops[id]) / size
    lost[id] = Math.min(army.troops[id], Math.floor(damage / (getUnit(id).health * factor) + 1e-9))
    troops[id] -= lost[id]
  }
  const wiped = armySize(troops) === 0
  const hurt = woundFallen(state, lost)
  // Resté seul, le dragon regagne son aire pour s'y reposer : il ne se bat jamais sans escorte.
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
    wounded: hurt.wounded,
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
    ...hurt.state,
    encampments: { ...state.encampments, [found.encampment]: { ...camp, sprung: [...camp.sprung, found.trap] } },
    reports: [report, ...state.reports].slice(0, MAX_REPORTS),
  }
  if (!wiped) return { state: next, army: { ...army, troops, load: fitLoad(army.load, carryCapacity(next, troops, army.hero)) } }
  next = removeArmy(next, army.id)
  if (dragonRests && next.dragon) next = { ...next, dragon: { ...next.dragon, restUntil: at + DRAGON_REST_SECONDS * SECOND } }
  // Personne pour porter ses clefs : elles retournent à leurs gardiens.
  return { state: returnKeys(next, army.keys, at), army: null }
}

/** Ce qu'une armée peut porter : le butin et la récolte. Son héros peut l'augmenter. */
export function carryCapacity(state: GameState, troops: Army, hero: HeroId | null = null): number {
  const base = UNIT_IDS.reduce((sum, id) => sum + troops[id] * getUnit(id).load, 0)
  return base * (1 + heroBonus(state, hero, 'load') + techBonus(state, 'load'))
}

/** Ce qu'une armée récolte par seconde sur un gisement de cette ressource. */
export function gatherRate(state: GameState, troops: Army, resource: ResourceId, hero: HeroId | null = null): number {
  return armySize(troops) * NODE_KINDS[resource].gatherRate * (1 + heroBonus(state, hero, 'gatherSpeed') + techBonus(state, 'gather'))
}

/** Ce qu'une armée porte déjà. */
export function loadSize(load: Partial<Resources>): number {
  return RESOURCE_IDS.reduce((sum, id) => sum + (load[id] ?? 0), 0)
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

/** Ces deux cibles sont-elles la même ? */
export function sameTarget(a: Target, b: Target): boolean {
  switch (a.type) {
    case 'point':
      return b.type === 'point' && a.x === b.x && a.y === b.y
    case 'camp':
      return b.type === 'camp' && a.camp === b.camp
    case 'band':
      return b.type === 'band' && a.band === b.band
    case 'node':
      return b.type === 'node' && a.node === b.node
    case 'place':
      return b.type === 'place' && a.place === b.place
    case 'city':
      return b.type === 'city'
  }
}

/** L'armée qui récolte ce gisement, ou qui est en route pour le faire. */
export function nodeGatherer(state: GameState, nodeId: number): FieldArmy | undefined {
  return state.armies.find((army) => army.order?.type === 'node' && army.order.node === nodeId)
}

/** Une cible valable ? (`armyId` : l'armée qui reçoit l'ordre, ou null pour une armée qui sort de la cité.) */
function checkTarget(state: GameState, target: Target, armyId: number | null): Check {
  const kind = checkTargetKind(state, target, armyId)
  if (!kind.ok || target.type === 'city') return kind
  // Encore faut-il qu'un chemin y mène, depuis la cité ou depuis là où se trouve l'armée.
  const origin = armyId === null ? state.city : getArmy(state, armyId)?.position
  const position = targetPosition(state, target)
  if (origin && position && !routeBetween(state, origin, position)) {
    return { ok: false, reason: 'Aucun chemin n’y mène : la porte d’un grand campement est fermée' }
  }
  return { ok: true }
}

function checkTargetKind(state: GameState, target: Target, armyId: number | null): Check {
  switch (target.type) {
    case 'point': {
      const inside = target.x >= 0 && target.x <= WORLD.width && target.y >= 0 && target.y <= WORLD.height
      if (!inside) return { ok: false, reason: 'Cet endroit est hors de la carte' }
      if (insideAny(target, WALLS)) return { ok: false, reason: 'Aucune armée ne peut franchir ces montagnes' }
      return { ok: true }
    }
    case 'camp':
      return getCamp(state, target.camp) ? { ok: true } : { ok: false, reason: 'Ce camp n’est plus là' }
    case 'place':
      return getPlace(target.place) ? { ok: true } : { ok: false, reason: 'Ce lieu saint n’existe pas' }
    case 'band':
      return getBand(state, target.band) ? { ok: true } : { ok: false, reason: 'Cette bande n’est plus là' }
    case 'node': {
      if (!getNode(state, target.node)) return { ok: false, reason: 'Ce gisement est épuisé' }
      const gatherer = nodeGatherer(state, target.node)
      if (gatherer && gatherer.id !== armyId) return { ok: false, reason: 'Une de tes armées récolte déjà ici' }
      return { ok: true }
    }
    case 'city':
      return armyId === null ? { ok: false, reason: 'Ton armée est déjà à la cité' } : { ok: true }
  }
}

/** Vérifie une sélection de troupes prises dans la cité. */
function checkSelection(state: GameState, troops: Army): Check {
  if (UNIT_IDS.some((id) => !Number.isInteger(troops[id]) || troops[id] < 0)) {
    return { ok: false, reason: 'Nombre de troupes invalide' }
  }
  if (armySize(troops) === 0) return { ok: false, reason: 'Choisis au moins une troupe' }
  if (UNIT_IDS.some((id) => troops[id] > state.troops[id])) {
    return { ok: false, reason: 'Tu n’as pas autant de troupes' }
  }
  return { ok: true }
}

/** Une nouvelle armée peut-elle sortir de la cité vers cette cible, quelles que soient ses troupes ? */
export function checkMarchSlot(state: GameState, target: Target): Check {
  const valid = checkTarget(state, target, null)
  if (!valid.ok) return valid
  if (siegeOf(state)) return { ok: false, reason: BESIEGED }
  const max = maxArmies(state)
  if (state.armies.length >= max) {
    return { ok: false, reason: max === 1 ? 'Ton armée est déjà dehors' : `Tes ${max} armées sont déjà dehors` }
  }
  return { ok: true }
}

/** Le héros choisi peut-il mener une nouvelle armée ? (null : l'armée part sans héros.) */
function checkHero(state: GameState, hero: HeroId | null): Check {
  if (hero === null) return { ok: true }
  if (!getHero(state, hero)) return { ok: false, reason: 'Recrute d’abord ce héros' }
  if (heroArmy(state, hero)) return { ok: false, reason: `${getHeroDef(hero).name} mène déjà une armée` }
  return { ok: true }
}

export function checkMarch(
  state: GameState,
  target: Target,
  troops: Army,
  hero: HeroId | null = null,
  dragon = false,
): Check {
  const slot = checkMarchSlot(state, target)
  if (!slot.ok) return slot
  const selection = checkSelection(state, troops)
  if (!selection.ok) return selection
  const leader = checkHero(state, hero)
  if (!leader.ok) return leader
  return dragon ? checkDragon(state) : { ok: true }
}

/** Une armée sort de la cité, avec un premier ordre : aller quelque part, attaquer ou récolter. Un héros peut la mener. */
export function startMarch(
  state: GameState,
  target: Target,
  troops: Army,
  now: number,
  hero: HeroId | null = null,
  dragon = false,
): GameState {
  const current = advance(state, now)
  const check = checkMarch(current, target, troops, hero, dragon)
  if (!check.ok) throw new Error(check.reason)

  const home = { ...current.troops }
  for (const id of UNIT_IDS) home[id] -= troops[id]
  const army: FieldArmy = {
    id: current.nextId,
    troops: { ...troops },
    position: { ...current.city },
    order: { ...target },
    status: 'marching',
    load: {},
    fought: [],
    escaped: [],
    hero,
    dragon,
    keys: [],
    // Ses lanceurs de sorts partent avec le mana qu'ils avaient dans la cité.
    mana: { points: manaNow(current.garrisonMana, castersIn(troops), now), at: now },
    war: null,
    post: null,
  }
  return {
    ...current,
    troops: home,
    armies: [...current.armies, army],
    nextId: current.nextId + 1,
    // L'armée peut s'éloigner : bandes, gisements et camps viendront aussi autour d'elle.
    nextBandAt: current.nextBandAt ?? now + BAND_SPAWN_SECONDS * SECOND,
    nextNodeAt: current.nextNodeAt ?? now + NODE_SPAWN_SECONDS * SECOND,
    nextCampAt: current.nextCampAt ?? now + CAMP_SPAWN_SECONDS * SECOND,
  }
}

/**
 * Une armée revient dans le monde (elle quitte sa garnison, ou sa marche de guerre s'achève), peut-être loin de la
 * cité : bandes, gisements et camps viendront autour d'elle, comme quand une armée sort.
 */
function wakeSpawns(state: GameState, at: number): GameState {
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
  return checkTarget(state, target, armyId)
}

/**
 * Un nouvel ordre pour une armée dehors. Si elle se bat, elle se tourne vers un autre adversaire de sa
 * mêlée, ou bat en retraite pour partir ailleurs.
 */
export function orderArmy(state: GameState, armyId: number, target: Target, now: number): GameState {
  const advanced = advance(state, now)
  const check = checkOrder(advanced, armyId, target)
  if (!check.ok) throw new Error(check.reason)

  // En marche sur une autre cité, elle renonce à son attaque (le serveur l'oublie) et part d'où elle est ; en garnison
  // (ou en chemin), elle quitte son poste.
  const marching = getArmy(advanced, armyId)
  const current =
    marching?.war || marching?.post
      ? wakeSpawns(updateArmy(advanced, { ...marching, war: null, post: null, position: armyPosition(marching, now) }), now)
      : advanced
  const fighting = armyBattle(current, armyId)
  const foe = fighting?.battle.foes.find((f) => f.ref === targetRef(target))
  if (fighting && foe) return switchTarget(current, fighting.battle, fighting.ally, foe, now)
  const next = fighting
    ? afterLeave(leave(current, fighting.battle.id, fighting.ally.ref, now, 'retreat'), fighting.battle.id, now)
    : current
  const army = getArmy(next, armyId)
  if (!army) return next
  return updateArmy(next, { ...army, order: { ...target }, status: 'marching' })
}

/**
 * Les bandes qui patrouillent près du chemin de `from` à `to` : l'armée risque d'y être attaquée.
 * Un raid compte quand il se trouve en ce moment près de ce chemin.
 */
export function bandsNearPath(state: GameState, from: Point, to: Point, except?: Target): Band[] {
  const center = (band: Band) => (band.raid || band.chase ? bandPosition(band, state.updatedAt) : band.home)
  // Une bande en patrouille voit passer l'armée, et la prend en chasse ; un chef attaque qui l'approche.
  const reach = (band: Band) =>
    band.still ? aggroRadius(band.level) : PATROL_RADIUS + (canChase(band) ? sightRadius(band.level) : aggroRadius(band.level))
  const route = routeBetween(state, from, to) ?? [from, to]
  const near = (band: Band) => route.some((point, i) => i > 0 && distanceToSegment(center(band), route[i - 1], point) <= reach(band))
  return state.bands
    .filter((band) => !(except?.type === 'band' && except.band === band.id))
    .filter(near)
    .sort((a, b) => distance(from, center(a)) - distance(from, center(b)))
}

function updateArmy(state: GameState, army: FieldArmy): GameState {
  return { ...state, armies: state.armies.map((a) => (a.id === army.id ? army : a)) }
}

function removeArmy(state: GameState, id: number): GameState {
  return { ...state, armies: state.armies.filter((a) => a.id !== id) }
}

/** Tout le butin que laisse un adversaire vaincu : un camp, une bande ou un raid (un piège n'en laisse aucun). */
export function foeLoot(foe: Foe): Partial<Resources> {
  // (Ce qu'on gagne contre un autre joueur est son pillage : voir warPlunder.)
  if (foe.type === 'trap' || foe.type === 'player' || foe.type === 'post') return {}
  if (foe.type === 'camp') return campLoot(foe.kind, foe.growth)
  if (foe.type === 'place') {
    const place = getPlace(foe.place)
    return place ? campLoot(guardianCamp(place), foe.growth) : {}
  }
  if (foe.raid) return raidLoot(foe.kind, foe.level)
  // Un envahisseur porte deux fois plus de butin qu'une bande.
  return foe.invasion ? scaled(bandLoot(foe.kind, foe.level), INVASION_LOOT) : bandLoot(foe.kind, foe.level)
}

/** Ce camp, tel qu'il apparaît dans une bataille et ses rapports. */
export function campFoe(camp: Camp): Foe {
  return { type: 'camp', camp: camp.id, kind: camp.kind, growth: camp.growth }
}

/**
 * La croissance d'une compagnie de gardiens de ce lieu saint, contre cette cité : celle des bandes qui naissent autour
 * d'elle (bandGrowth), fois la force de la sorte du lieu. Les défenseurs d'une sorte de camp valant à peu près une
 * bande de son niveau, une compagnie d'un sanctuaire vaut une bande de niveau 4, à la mesure de chaque cité : le tiers
 * d'un Antre du troll qui s'y installerait (CAMP_STRENGTH), qu'une bonne armée peut vaincre seule.
 */
export function placeGrowth(state: GameState, place: Place): number {
  return bandGrowth(state) * placeKind(place).strength
}

/** Les défenseurs d'une compagnie de gardiens : ceux du camp du niveau du lieu, autant de fois que le veut sa croissance. */
export function placeDefenders(place: Place, growth: number): Monsters {
  return scaled(getCampKind(guardianCamp(place)).defenders, growth)
}

/** Une compagnie des gardiens de ce lieu saint, telle qu'elle apparaît dans une bataille contre cette cité. */
export function placeFoe(state: GameState, place: Place): Foe {
  return { type: 'place', place: place.id, growth: placeGrowth(state, place) }
}

/** Le mode d'essai multiplie l'attaque et la vie des troupes du joueur (et de son dragon). */
export function trialBoost(state: GameState): number {
  return state.trial ? TRIAL_BOOST : 1
}

/** Active ou coupe le mode d'essai. (Le serveur refuse cet ordre : il ne sert qu'aux parties sans compte.) */
export function setTrial(state: GameState, on: boolean, now: number): GameState {
  return { ...advance(state, now), trial: on }
}

/** Le bouton « Terminer » du mode d'essai : y a-t-il quelque chose à achever ? */
export function checkFinish(state: GameState): Check {
  if (!state.trial) return { ok: false, reason: 'Seulement en mode d’essai' }
  const busy =
    state.constructions.length > 0 ||
    state.trainings.length > 0 ||
    state.research !== null ||
    state.healing !== null ||
    state.dragon?.stage === 'hatching'
  return busy ? { ok: true } : { ok: false, reason: 'Rien n’est en cours' }
}

/**
 * Le mode d'essai, pour tester sans attendre : les chantiers, la recherche, les entraînements, les
 * soins et l'éclosion en cours se terminent tout de suite, comme si leur heure était venue. Les sorts,
 * les marches et les batailles, eux, suivent leur cours.
 */
export function finishNow(state: GameState, now: number): GameState {
  const current = advance(state, now)
  const check = checkFinish(current)
  if (!check.ok) throw new Error(check.reason)
  const dragon = current.dragon
  return settle(
    {
      ...current,
      constructions: current.constructions.map((works) => ({ ...works, endsAt: now })),
      trainings: current.trainings.map((training) => ({ ...training, endsAt: now })),
      research: current.research && { ...current.research, endsAt: now },
      healing: current.healing && { ...current.healing, endsAt: now },
      dragon: dragon?.stage === 'hatching' ? { ...dragon, hatchAt: now } : dragon,
    },
    now,
  )
}

/** Ce qu'une armée emporte d'un butin quand elle n'a de place que pour `room` ressources : un peu de chaque. */
export function fitLoad(loot: Partial<Resources>, room: number): Partial<Resources> {
  const size = loadSize(loot)
  if (size <= room) return { ...loot }
  const share = Math.max(0, room) / size
  const taken: Partial<Resources> = {}
  for (const id of RESOURCE_IDS) {
    const amount = Math.floor((loot[id] ?? 0) * share + 1e-9)
    if (amount > 0) taken[id] = amount
  }
  return taken
}

function mergeLoot(a: Partial<Resources>, b: Partial<Resources>): Partial<Resources> {
  const total: Partial<Resources> = { ...a }
  for (const id of RESOURCE_IDS) if (b[id]) total[id] = (total[id] ?? 0) + (b[id] ?? 0)
  return total
}

// --- Le monde, seconde par seconde ---

/**
 * Un pas du monde, à l'instant `at` : d'abord les batailles (une manche quand c'est l'heure), puis
 * les armées (elles marchent, récoltent ou arrivent), puis les bandes lancées à leur poursuite ; une
 * bande au contact d'une armée l'attaque, et enfin les bandes repèrent les armées qu'elles voient.
 */
function worldTick(state: GameState, at: number): GameState {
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
  return spotArmies(checkAggro(openGate(next), at), at)
}

/**
 * Rien ne peut arriver dehors : aucune bataille, aucune bande lancée à une poursuite, et chaque armée
 * attend sur place, hors de vue des bandes. Le monde n'a alors pas besoin d'avancer seconde par
 * seconde. (Un raid arrive à la cité à une heure connue d'avance : sans armée dehors pour le croiser,
 * il n'a pas besoin de ces pas.)
 */
function worldIsQuiet(state: GameState): boolean {
  if (state.battles.length > 0) return false
  // Une bande qui poursuit une armée, ou qui regagne sa ronde, avance à chaque pas.
  if (state.bands.some((band) => band.chase !== null)) return false
  // Une armée en marche sur une autre cité n'a pas besoin de ces pas : sa place se lit sur son chemin, à l'heure.
  const armies = fieldArmies(state)
  if (armies.length === 0) return true
  // Un raid en marche peut croiser une armée, même immobile.
  if (state.bands.some((band) => band.raid)) return false
  const towers = towersByEncampment(state)
  return armies.every((army) => army.status === 'idle' && state.bands.every((band) => !threatens(state, band, army, towers)))
}

/**
 * Les armées dehors que le monde touche : toutes, sauf celles qui marchent sur une autre cité ou sur le poste d'une
 * autre guilde, et celles qui tiennent garnison ou s'y rendent (les bandes les laissent passer).
 */
function fieldArmies(state: GameState): FieldArmy[] {
  return state.armies.filter((army) => army.war === null && army.post === null)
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
  if (army.fought.includes(band.id)) return false
  const hunts = canChase(band) && !army.escaped.includes(band.id)
  const tower = band.encampment === null ? undefined : towers.get(band.encampment)
  if (hunts && tower && towerSees(state, tower, army.position)) return true
  const radius = hunts ? sightRadius(band.level) : aggroRadius(band.level)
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
  if (!army || army.war || army.post || army.status === 'fighting' || army.status === 'idle') return state
  if (army.status === 'gathering') return gather(state, army, at)

  const order = army.order
  const destination = order && targetPosition(state, order, at)
  // Plus d'ordre, ou la cible a disparu (bande vaincue, gisement épuisé) : l'armée s'arrête là.
  if (!order || !destination) return updateArmy(state, { ...army, order: null, status: 'idle' })

  // Une bande visée : l'armée l'attaque dès qu'elle est à portée (et pas derrière une montagne), en
  // rejoignant la mêlée si la bande se bat déjà ; s'il n'y a plus de place autour d'elle, elle attend.
  if (order.type === 'band') {
    const band = getBand(state, order.band)
    if (band && distance(army.position, destination) <= aggroRadius(band.level) && inSight(state, army.position, destination)) {
      return engage(state, armyRef(army.id), bandRef(band.id), at)
    }
  }
  // L'armée suit son chemin, en contournant les montagnes. Si plus rien n'y mène, elle s'arrête là.
  const route = routeBetween(state, army.position, destination)
  if (!route) return updateArmy(state, { ...army, order: null, status: 'idle' })
  const step = marchSpeed(state, army.hero) * WORLD_TICK_SECONDS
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
      if (!camp) return updateArmy(state, { ...army, order: null, status: 'idle' })
      return engage(state, armyRef(army.id), campRef(camp.id), at)
    }
    case 'place':
      // Une compagnie de gardiens l'attend toujours : vaincue, une autre la remplace à la bataille suivante.
      return engage(state, armyRef(army.id), placeRef(army.order.place), at)
    case 'node':
      return getNode(state, army.order.node)
        ? updateArmy(state, { ...army, status: 'gathering' })
        : updateArmy(state, { ...army, order: null, status: 'idle' })
    case 'band':
    case 'point':
      return updateArmy(state, { ...army, order: null, status: 'idle' })
  }
}

/**
 * L'armée rentre : ses troupes retrouvent la cité (ses lanceurs de sorts partagent leur mana avec ceux
 * de la garnison), et ce qu'elle porte rejoint les réserves.
 */
function disband(state: GameState, army: FieldArmy, at: number): GameState {
  const home = {
    ...removeArmy(state, army.id),
    troops: addArmies(state.troops, army.troops),
    garrisonMana: mergeMana(state.garrisonMana, state.troops, army.mana, army.troops, at),
    resources: addResources(state.resources, army.load),
  }
  // La clef d'un grand campement ne sert qu'à sa porte : rapportée à la cité, elle retourne à son gardien.
  return returnKeys(home, army.keys, at)
}

/**
 * Une seconde de récolte : chaque troupe ramasse un peu. Quand l'armée ne peut plus rien porter,
 * ou que le gisement est épuisé, elle rentre d'elle-même à la cité.
 */
function gather(state: GameState, army: FieldArmy, at: number): GameState {
  const node = army.order?.type === 'node' ? getNode(state, army.order.node) : undefined
  if (!node) return updateArmy(state, { ...army, order: null, status: 'idle' })
  const room = carryCapacity(state, army.troops, army.hero) - loadSize(army.load)
  const rate = gatherRate(state, army.troops, node.resource, army.hero) * WORLD_TICK_SECONDS
  const amount = Math.max(0, Math.min(rate, room, node.remaining))
  const remaining = node.remaining - amount
  const load = { ...army.load, [node.resource]: (army.load[node.resource] ?? 0) + amount }
  const exhausted = remaining <= 1e-9
  // Un gisement entier rapporte 10 points aux défis et aux contrats, quel que soit son niveau.
  const points = (amount / nodeAmount(node.resource, node.level)) * 10
  const counted = recordActivity({ ...state, stats: { ...state.stats, gathered: state.stats.gathered + amount } }, 'gather', points, at)
  const next = exhausted ? removeNode(counted, node.id, at) : updateNode(counted, { ...node, remaining })
  const done = exhausted || room - amount <= 1e-9
  return updateArmy(next, done ? { ...army, load, order: { type: 'city' }, status: 'marching' } : { ...army, load })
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
      next = targeted ? engage(next, armyRef(id), bandRef(band.id), at) : engage(next, bandRef(band.id), armyRef(id), at, true)
    }
  }
  return next
}

// --- Les batailles : des mêlées, manche par manche ---
//
// Chaque combattant (une de tes armées, la cité pendant un siège, une bande, un raid ou un camp)
// frappe une seule cible, dans l'autre camp, et regarde vers elle. Plusieurs peuvent frapper la même
// cible : chacun prend une des huit places autour d'elle (MAX_ATTACKERS), du côté d'où il arrive.
// Frapper de côté ou de dos donne un bonus ; une troupe frappée d'au moins trois côtés est encerclée,
// et son attaque baisse. La cité, derrière ses murs, n'a ni flancs ni dos.

/** Le nom de la cité dans une mêlée, et celui des autres combattants. */
const CITY_REF = 'city'

function armyRef(id: number): string {
  return `army:${id}`
}

function bandRef(id: number): string {
  return `band:${id}`
}

function campRef(id: CampId): string {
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

function updateBattle(state: GameState, battle: Battle): GameState {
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
function targetRef(target: Target): string | null {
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
 * attendent leur tour).
 */
export function frontLine(
  state: GameState,
  battle: Battle,
  fighter: AllyFighter | FoeFighter,
): { width: number; pans: number; melee: number; engaged: number } {
  const width = frontRank(state)
  const standing = (other: AllyFighter | FoeFighter) => fighterHealth(other).now > 1e-9
  const pans = opponentsOf(battle, fighter).filter(standing).length
  let melee = 0
  if (isAlly(fighter)) {
    const troops = allySurvivors(fighter).troops
    for (const id of UNIT_IDS) if (inFront(getUnit(id).family)) melee += troops[id]
  } else {
    const monsters = foeSurvivors(fighter)
    for (const id of Object.keys(monsters) as MonsterId[]) if (inFront(getMonster(id).family)) melee += monsters[id] ?? 0
  }
  return { width, pans, melee, engaged: Math.min(melee, pans * width) }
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
function flankBonus(relative: number): number {
  const flank = flankOf(relative)
  return flank === 'rear' ? REAR_ATTACK_BONUS : flank === 'side' ? SIDE_ATTACK_BONUS : 0
}

/** Le côté d'où frappe un assaillant : 0 devant, 1 à droite, 2 derrière, 3 à gauche. */
function sideOf(relative: number): number {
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
  if (fighter.siege) now += fighter.siege.guardHealth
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
    troops[id] = Math.max(0, Math.ceil(ally.health[id] / (getUnit(id).health * ally.healthFactor) - 1e-9))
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

/** Un combattant de ton camp est tombé : toutes ses troupes (dehors, le dragon ne se bat jamais seul), ou tous les défenseurs de la cité. */
function allyFallen(ally: AllyFighter): boolean {
  const { troops, guards, dragon } = allySurvivors(ally)
  return armySize(troops) === 0 && (ally.siege === null || (guards === 0 && !dragon))
}

// Les combattants qui entrent dans une mêlée.

function armyFighter(state: GameState, army: FieldArmy, at: number, ambush: boolean): AllyFighter {
  const healthFactor = armyHealthFactor(state, army.hero)
  const health = emptyArmy()
  for (const id of UNIT_IDS) health[id] = army.troops[id] * getUnit(id).health * healthFactor
  const fighter: AllyFighter = {
    ref: armyRef(army.id),
    joinedAt: at,
    target: null,
    slot: 0,
    start: 0,
    taken: 0,
    army: army.id,
    sent: { ...army.troops },
    health,
    healthFactor,
    starving: isStarving(state),
    ambush,
    siege: null,
    dragon: army.dragon && state.dragon ? battleDragon(state, healthFactor) : null,
    mana: manaNow(army.mana, castersIn(army.troops), at),
    rounds: [],
    met: [],
    loot: {},
    morale: MORALE_MAX,
    poison: null,
    hero: army.hero === null ? null : battleHero(state, army.hero, healthFactor, at),
    inspired: null,
    found: [],
  }
  return { ...fighter, start: fighterHealth(fighter).now }
}

/** La cité se défend : ses troupes, mieux protégées par les Remparts, leurs gardes, et le dragon s'il est dans son aire. */
function cityFighter(state: GameState, at: number): AllyFighter {
  const healthFactor =
    (1 +
      techBonus(state, 'health') +
      spellBonus(state, 'health') +
      spellBonus(state, 'siegeHealth') +
      wallHealthBonus(state.levels.walls)) *
    trialBoost(state)
  const health = emptyArmy()
  for (const id of UNIT_IDS) health[id] = state.troops[id] * getUnit(id).health * healthFactor
  const guards = wallGuards(state)
  const fighter: AllyFighter = {
    ref: CITY_REF,
    joinedAt: at,
    target: null,
    slot: 0,
    start: 0,
    taken: 0,
    army: null,
    sent: { ...state.troops },
    health,
    healthFactor,
    starving: isStarving(state),
    ambush: false,
    siege: { guards, guardHealth: guards * WALL_GUARD.health },
    dragon: dragonAtHome(state, at) ? battleDragon(state, healthFactor, true) : null,
    mana: manaNow(state.garrisonMana, castersIn(state.troops), at),
    rounds: [],
    met: [],
    loot: {},
    morale: MORALE_MAX,
    poison: null,
    hero: null,
    inspired: null,
    found: [],
  }
  return { ...fighter, start: fighterHealth(fighter).now }
}

/** Des monstres qui entrent dans la mêlée, avec le mana de leurs lanceurs de sorts (au plein, pour un camp). */
function monsterFighter(
  ref: string,
  foe: Foe,
  monsters: Monsters,
  at: number,
  mana = fullMana<MonsterId>(at),
  growth = 1,
): FoeFighter {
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
  // Une compagnie des gardiens d'un lieu saint : au complet, à la mesure de la cité qui l'attaque.
  if (kind === 'place') {
    const place = getPlace(id)
    if (!place) return undefined
    const foe = placeFoe(state, place)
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
    return army ? updateArmy(state, { ...army, status: 'fighting' }) : state
  }
  if (kind === 'band') {
    const band = getBand(state, Number(id))
    return band ? updateBand(state, { ...band, phase: bandPhase(band, at), since: null }) : state
  }
  return state
}

function withFighter(battle: Battle, fighter: AllyFighter | FoeFighter): Battle {
  return isAlly(fighter) ? { ...battle, allies: [...battle.allies, fighter] } : { ...battle, foes: [...battle.foes, fighter] }
}

function replaceFighter(battle: Battle, fighter: AllyFighter | FoeFighter): Battle {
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
function engage(state: GameState, attacker: string, target: string, at: number, ambush = false): GameState {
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
  next = existing ? updateBattle(next, noteMeetings(battle)) : { ...next, battles: [...next.battles, noteMeetings(battle)], nextId: next.nextId + 1 }
  return next
}

/** Une bande, telle qu'elle figure dans les batailles et les rapports. */
export function bandFoe(band: Band): Foe {
  const foe: Foe = { type: 'band', kind: band.kind, level: band.level }
  if (band.raid) foe.raid = true
  if (band.invasion) foe.invasion = band.invasion.theme
  if (band.assault) foe.assault = true
  return foe
}

/** L'expérience que rapportent des monstres vaincus, au héros comme au dragon. */
function battleXp(enemyLost: Monsters): number {
  return (Object.entries(enemyLost) as [MonsterId, number][]).reduce(
    (sum, [id, count]) => sum + count * getMonster(id).xp,
    0,
  )
}

/**
 * L'expérience d'un combat, manche par manche : chaque monstre abattu vaut son expérience divisée par la
 * taille de sa bande (FoeFighter.growth), si bien qu'une bande plus nombreuse n'en rapporte pas plus. Les
 * manches d'avant cette règle (sans `xp`) comptent leurs monstres abattus entiers.
 */
function roundsXp(rounds: BattleRound[]): number {
  return Math.round(rounds.reduce((sum, round) => sum + (round.xp ?? battleXp(round.enemyLost)), 0))
}

/** Les monstres présents : on oublie les sortes dont il ne reste personne. */
function standing(monsters: Monsters): Monsters {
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
 * Les groupes d'un combattant de ton camp, avec leurs forces du moment (la Forge, les compétences du
 * héros, les sorts et la faim comptent à chaque manche, et les mages à court de mana frappent de leur
 * bâton), et la vie qui leur reste. Après les troupes vient le héros, s'il se bat en personne ; pendant
 * un siège, les gardes des Remparts forment un groupe de plus ; puis vient le dragon (le dernier).
 */
function allyStacks(state: GameState, ally: AllyFighter): { stacks: Stack[]; health: number[] } {
  const hero = ally.army === null ? null : (getArmy(state, ally.army)?.hero ?? null)
  const hunger = (isStarving(state) ? 1 - STARVATION_ATTACK_MALUS : 1) * trialBoost(state)
  const attackBonus = techBonus(state, 'attack') + heroBonus(state, hero, 'attack') + spellBonus(state, 'attack')
  const stacks: Stack[] = UNIT_IDS.map((id) => {
    const unit = getUnit(id)
    const factor = (1 + attackBonus + heroBonus(state, hero, 'familyAttack', unit.family)) * hunger * spellPower(unit, ally.mana[id])
    return {
      family: unit.family,
      attack: unit.attack * factor,
      health: unit.health * ally.healthFactor,
      count: 0,
      stats: fightingStats(unit, ally.mana[id]),
      front: inFront(unit.family),
      exposed: inFront(unit.family),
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
  }
  if (ally.dragon) {
    stacks.push({
      family: DRAGON_FAMILY,
      attack: ally.dragon.attack * (1 + attackBonus) * hunger,
      health: ally.dragon.start,
      count: 0,
      stats: statsOf({ family: DRAGON_FAMILY, stats: DRAGON_STATS }),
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
function healTroops(
  ally: AllyFighter,
  standing: number[],
  health: number[],
  boost: number,
): { healed: number; casters: UnitId[] } {
  // UNITS est rangée comme UNIT_IDS : UNITS[i] est la troupe UNIT_IDS[i].
  const missing = UNIT_IDS.map((id, i) => Math.max(0, ally.sent[id] * UNITS[i].health * ally.healthFactor - health[i]))
  const wanted = total(missing)
  const casters = UNIT_IDS.filter(
    (id, i) => standing[i] > 0 && UNITS[i].heal !== undefined && canCast(UNITS[i].spellCost, ally.mana[id]),
  )
  if (wanted <= 0 || casters.length === 0) return { healed: 0, casters: [] }
  const power =
    UNIT_IDS.reduce((sum, id, i) => (casters.includes(id) ? sum + standing[i] * (UNITS[i].heal ?? 0) : sum), 0) *
    ally.healthFactor *
    boost
  const share = Math.min(1, power / wanted)
  UNIT_IDS.forEach((_, i) => (health[i] += missing[i] * share))
  return { healed: Math.min(power, wanted), casters }
}

/** Le dragon de ce combattant crache-t-il son cône de flammes à cette manche ? Toutes les DRAGON_BREATH_EVERY manches de son combat. */
function breathes(ally: AllyFighter): boolean {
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
 * Ce combattant fuit-il quand son moral tombe à zéro ? Pas la cité, ni un camp (qui défend son repaire),
 * ni un chef d'un grand campement, ni des monstres qui ne connaissent pas la peur.
 */
function fearless(state: GameState, fighter: AllyFighter | FoeFighter): boolean {
  if (isAlly(fighter)) return fighter.army === null
  if (fighter.camp !== null || fighter.foe.type === 'place') return true
  const band = fighter.band === null ? undefined : getBand(state, fighter.band)
  if (band?.still) return true
  const standing = (Object.keys(fighter.health) as MonsterId[]).filter((id) => (fighter.health[id] ?? 0) > 1e-9)
  return standing.length > 0 && standing.every((id) => getMonster(id).stats?.fearless === true)
}

/**
 * Le moral d'un combattant après une manche : ses pertes de la manche (une part de sa vie du début)
 * l'entament, l'encerclement aussi ; une manche sans pertes lui en rend un peu. Sans peur, il reste au
 * plein. `steadiness` : la part de ces pertes de moral qu'il ne subit pas (l'Esprit de son héros).
 */
function moraleAfter(morale: number, lostShare: number, surrounded: boolean, brave: boolean, steadiness = 0): number {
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
 * Partage `amount` entre plusieurs parts, selon leurs poids : des nombres entiers, qui font bien
 * `amount` au total (les plus gros restes reçoivent une unité de plus ; à égalité, le premier).
 */
function apportion(amount: number, weights: number[]): number[] {
  const whole = Math.round(amount)
  const sum = weights.reduce((a, b) => a + b, 0)
  if (sum <= 0 || whole <= 0) return weights.map(() => 0)
  const exact = weights.map((weight) => (whole * weight) / sum)
  const parts = exact.map((share) => Math.floor(share + 1e-9))
  let left = whole - parts.reduce((a, b) => a + b, 0)
  const order = exact.map((share, i) => ({ i, rest: share - parts[i] })).sort((a, b) => b.rest - a.rest || a.i - b.i)
  for (const { i } of order) {
    if (left <= 0) break
    parts[i]++
    left--
  }
  return parts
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
function playRound(state: GameState, battleId: number, at: number): GameState {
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
  const land = (blows: Blow[]) => {
    for (const { from, to, result, extra } of blows) {
      const health = current.get(to)!
      result.damage.forEach((damage, i) => (health[i] = Math.max(0, health[i] - damage)))
      hits.set(to, (hits.get(to) ?? result.damage.map(() => 0)).map((sum, i) => sum + result.damage[i]))
      strikes.push({ from, to, damage: total(result.damage), extra })
      add(crits, from, result.crits)
      add(evaded, to, result.dodged)
      if (result.poison > 0) add(poisoned, to, result.poison)
    }
  }

  // Les compétences actives des héros, au début de la manche. Elles changent le moral de chacun
  // (`morale`), étourdissent des monstres (`stunned`) et inspirent leur armée (`inspired`).
  const morale = new Map<string, number>()
  const stunned = new Set<string>()
  const inspired = new Map<string, { attack: number; until: number }>()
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
      const own = groups.get(ally.ref)!.stacks[index]
      const stats = own.stats ?? statsOf(own)
      const blow: Stack = {
        ...own,
        attack: own.attack * skill.strike.power * power,
        stats: {
          ...stats,
          magic: skill.strike.magic ?? stats.magic,
          pierce: skill.strike.pierce ?? stats.pierce,
          sure: skill.strike.sure ?? stats.sure,
        },
      }
      const blows = touched.map((foe) => {
        const luck = [state.seed, battle.id, round, ally.ref, 'compétence', foe.ref]
        const result = strike([blow], [current.get(ally.ref)![index]], groups.get(foe.ref)!.stacks, current.get(foe.ref)!, roundCap(foe.start), luck)
        return { from: ally.ref, to: foe.ref, result, extra: true }
      })
      land(blows)
      damage = blows.reduce((sum, blow) => sum + total(blow.result.damage), 0)
    }
    for (const foe of touched) {
      if (skill.stun) stunned.add(foe.ref)
      if (skill.fear && !fearless(state, foe)) morale.set(foe.ref, Math.max(0, (morale.get(foe.ref) ?? foe.morale) - skill.fear * power))
    }
    if (skill.rally) morale.set(ally.ref, Math.min(MORALE_MAX, (morale.get(ally.ref) ?? ally.morale) + skill.rally * power))
    if (skill.inspire) inspired.set(ally.ref, { attack: skill.inspire.attack * power, until: round + skill.inspire.rounds - 1 })
    skills.set(ally.ref, { foes: touched.length, damage })
  }

  // Le facteur des coups d'un combattant : sa place (`flank` : son bonus de côté ou de dos, sur sa cible ;
  // une riposte frappe de face, car l'assaillant regarde celui qu'il frappe), l'encerclement, le gel d'un
  // cône de Givre, le moral, et l'élan que lui donne la compétence de son héros.
  const factorOf = (fighter: AllyFighter | FoeFighter, flank: number) => {
    let factor = (1 + flank) * (encircled(battle, fighter.ref) ? 1 - ENCIRCLED_ATTACK_MALUS : 1)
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
  const presenceOf = (ref: string) => {
    const { stacks } = groups.get(ref)!
    return total(counts(stacks, current.get(ref)!).map((count, j) => count * (stacks[j].presence ?? 1)))
  }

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
      const people = total(weights)
      if (people <= 0) continue
      const from = groups.get(fighter.ref)!
      // Au corps à corps, seul le premier rang de chaque pan au contact se bat : `width` soldats au plus par
      // pan, partagés également entre les pans (chaque pan frappe l'ennemi qui lui fait face) ; les autres
      // attendent. Les archers, les mages, le héros, le dragon et les gardes tirent par-dessus : ils frappent
      // tous, et leurs coups se partagent entre les adversaires selon leur nombre.
      const standing = counts(from.stacks, current.get(fighter.ref)!)
      const pans = weights.filter((weight) => weight > 0).length
      const melee = total(from.stacks.map((stack, i) => (stack.front ? standing[i] : 0)))
      const engaged = melee > 0 ? Math.min(1, (pans * width) / melee) : 0
      // Le dragon qui crache son cône ne mord pas : c'est le dernier groupe de son camp.
      const bite = breathing.has(fighter.ref) ? from.stacks.length - 1 : -1
      opponents.forEach((opponent, k) => {
        if (weights[k] <= 0) return
        const aimed = opponent.ref === fighter.target
        const factor = factorOf(fighter, aimed ? flankBonus(relativeSlot(battle, fighter)) : 0)
        const striking = from.stacks.map((stack, i) => ({
          ...stack,
          attack: i === bite || (stack.stats?.speed ?? 2) !== speed ? 0 : stack.attack * factor,
        }))
        if (striking.every((stack) => stack.attack <= 0)) return
        const cap = Math.max(0, roundCap(opponent.start) - dealtTo(fighter.ref, opponent.ref))
        const luck = aimed
          ? [state.seed, battle.id, round, fighter.ref, speed]
          : [state.seed, battle.id, round, fighter.ref, speed, 'riposte', opponent.ref]
        const into = groups.get(opponent.ref)!.stacks
        const share = from.stacks.map((stack) => (stack.front ? engaged / pans : weights[k] / people))
        const result = strike(striking, current.get(fighter.ref)!, into, current.get(opponent.ref)!, cap, luck, share)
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
      const flames: Stack = { ...from.stacks[last], attack: from.stacks[last].attack * DRAGON_BREATH_POWER * (nature?.breath ?? 1) }
      const burned = coneTargets(state, battle, ally, at, DRAGON_BREATH_TARGETS + (nature?.extraTargets ?? 0))
      let dealt = 0
      for (const foe of burned) {
        const luck = [state.seed, battle.id, round, ally.ref, 'souffle', foe.ref]
        const result = strike([flames], [current.get(ally.ref)![last]], groups.get(foe.ref)!.stacks, current.get(foe.ref)!, roundCap(foe.start), luck)
        blows.push({ from: ally.ref, to: foe.ref, result, extra: true })
        dealt += total(result.damage)
      }
      breaths.set(ally.ref, { foes: burned.map((foe) => foe.ref), damage: dealt })
    }
    // Les coups de ce temps portent tous ensemble.
    land(blows)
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
      apportion(before[i] - struck[i], strikers.map((s) => s.damage)).forEach((count, k) => {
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
      const gained = Math.min(full - after[i], rate * living * each)
      if (gained > 0) {
        after[i] += gained
        regen += gained
      }
    })
    const damageBy = { ...spent.damageBy }
    for (const s of strikers) damageBy[s.from] = (damageBy[s.from] ?? 0) + s.damage
    const health: Monsters = {}
    ids.forEach((id, i) => (health[id] = after[i]))
    const taken = total(hits.get(spent.ref) ?? [])
    const lostShare = spent.start > 0 ? (total(group.health) - total(after)) / spent.start : 0
    const updated: FoeFighter = {
      ...spent,
      mana,
      health,
      taken,
      damageBy,
      crits: Math.round(crits.get(spent.ref) ?? 0),
      evaded: Math.round(evaded.get(spent.ref) ?? 0),
      regen: Math.round(regen),
    }
    if (stunned.has(spent.ref)) updated.stunned = round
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
    // Ses soigneurs encore debout, s'ils ont assez de mana, rendent de la vie à ses troupes : des tombés se relèvent.
    const { healed, casters: healers } = healTroops(ally, struck, after, 1 + techBonus(state, 'heal'))
    const left = counts(group.stacks, after)
    const health = emptyArmy()
    const lost: Partial<Army> = {}
    const raised: Partial<Army> = {}
    UNIT_IDS.forEach((id, i) => {
      health[id] = after[i]
      if (before[i] > struck[i]) lost[id] = before[i] - struck[i]
      if (left[i] > struck[i]) raised[id] = left[i] - struck[i]
    })
    // Ses lanceurs de sorts qui ont frappé de leur sort, ou soigné, le paient ; tous récupèrent un peu de mana.
    const strikers = strikingCasters(UNIT_IDS, UNITS, ally.mana, before, opponentsOf(battle, ally).length > 0)
    const spells = UNIT_IDS.filter((id) => strikers.includes(id) || healers.includes(id))
    const mana = manaAfterRound(ally.mana, castersIn(ally.sent), spells, (id) => getUnit(id).spellCost ?? 0)
    const drained = CASTER_IDS.filter((id) => before[UNIT_IDS.indexOf(id)] > 0 && !canCast(getUnit(id).spellCost, ally.mana[id]))
    const taken = total(hits.get(ally.ref) ?? []) + poisonDamage
    const played: BattleRound = {
      dealt: Math.round(strikes.reduce((sum, s) => (s.from === ally.ref && !s.extra ? sum + s.damage : sum), 0)),
      taken: Math.round(taken),
      lost,
      enemyLost: kills.get(ally.ref) ?? {},
    }
    if (kills.has(ally.ref)) played.xp = Math.round((xpBy.get(ally.ref) ?? 0) * 100) / 100
    const breath = breaths.get(ally.ref)
    if (breath) played.breath = { foes: breath.foes.length, damage: Math.round(breath.damage) }
    const skill = skills.get(ally.ref)
    if (skill) played.skill = { foes: skill.foes, damage: Math.round(skill.damage) }
    if (Math.round(healed) > 0) played.healed = Math.round(healed)
    if (Object.keys(raised).length > 0) played.raised = raised
    if (spells.length > 0) played.spells = spells
    if (drained.length > 0) played.drained = drained
    const critical = Math.round(crits.get(ally.ref) ?? 0)
    if (critical > 0) played.crits = critical
    const dodged = Math.round(evaded.get(ally.ref) ?? 0)
    if (dodged > 0) played.evaded = dodged
    if (Math.round(poisonDamage) > 0) played.poisoned = Math.round(poisonDamage)
    let index = UNIT_IDS.length
    let hero = ally.hero
    if (hero) {
      const standing = left[index] > 0
      if (before[index] > 0 && !standing) played.heroFell = true
      const rage = skill ? 0 : hero.rage
      hero = { ...hero, health: after[index], rage: standing ? Math.min(RAGE_MAX, rage + RAGE_PER_ROUND) : rage }
      index++
    }
    let siege = ally.siege
    if (siege) {
      played.guardsLost = before[index] - left[index]
      siege = { ...siege, guardHealth: after[index] }
      index++
    }
    let dragon = ally.dragon
    if (dragon) {
      if (before[index] > 0 && left[index] === 0) played.dragonFell = true
      dragon = { ...dragon, health: after[index] }
    }
    const flank = ally.target === null ? 'front' : flankOf(relativeSlot(battle, ally))
    if (flank !== 'front') played.flank = flank
    const attackers = battle.foes.filter((foe) => foe.target === ally.ref).length
    if (attackers > 1) played.attackers = attackers
    // Ceux contre qui elle a riposté (ceux qui la frappaient, sa cible mise à part), s'ils ont pris des coups.
    const riposte = new Set(strikes.filter((s) => s.from === ally.ref && !s.extra && s.to !== ally.target && s.damage > 0).map((s) => s.to))
    if (riposte.size > 0) played.riposte = riposte.size
    // Son premier rang : ceux de ses soldats au corps à corps qui se sont battus, quand d'autres attendaient leur tour.
    const melee = UNIT_IDS.reduce((sum, _, i) => (inFront(UNITS[i].family) ? sum + before[i] : sum), 0)
    const fronting = Math.min(melee, opponentsOf(battle, ally).length * width)
    if (fronting < melee) played.front = { engaged: fronting, melee }
    const surrounded = encircled(battle, ally.ref)
    if (surrounded) played.encircled = true
    // Les adversaires qu'elle combattait (sa cible, et ceux qui la frappaient) et qui s'enfuient.
    const fought = battle.foes.filter((foe) => fleeing.has(foe.ref) && (foe.ref === ally.target || foe.target === ally.ref))
    if (fought.length > 0) played.fled = fought.length
    // Le poison des coups de cette manche agira aux suivantes ; celui d'avant s'épuise.
    const fresh = poisoned.get(ally.ref) ?? 0
    const lasting = ally.poison && ally.poison.rounds > 1 ? { damage: ally.poison.damage, rounds: ally.poison.rounds - 1 } : null
    const poison =
      fresh > 1e-9 ? { damage: Math.max(fresh, lasting?.damage ?? 0), rounds: POISON_ROUNDS } : lasting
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
    // Le moral d'une armée (la cité n'en manque jamais) : ses pertes de la manche, soins compris, et
    // l'encerclement, dont l'Esprit de son héros lui épargne une part ; et la chute de son héros.
    if (ally.army !== null) {
      const lostShare = ally.start > 0 ? (total(group.health) - total(after)) / ally.start : 0
      const leaderId = getArmy(state, ally.army)?.hero ?? null
      const leader = leaderId === null ? undefined : getHero(state, leaderId)
      const steadiness = leader ? heroSteadiness(leader) : 0
      next.morale = moraleAfter(morale.get(ally.ref) ?? ally.morale, lostShare, surrounded, false, steadiness)
      if (played.heroFell) next.morale = Math.max(0, next.morale - HERO_FALL_MORALE)
      played.morale = Math.round(next.morale)
      if (next.morale <= 0 && !allyFallen(next)) {
        played.routed = true
        next.routed = true
      }
    }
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
function settleRound(state: GameState, battleId: number, at: number): GameState {
  const battle = getBattle(state, battleId)
  if (!battle) return state
  const fallen = battle.foes.filter((foe) => foe.routed || sumOf(foeSurvivors(foe)) === 0)
  let next = state
  for (const foe of fallen) next = foeFalls(next, battleId, foe.ref, at)
  if (fallen.length === battle.foes.length) {
    next = { ...next, stats: { ...next.stats, victories: next.stats.victories + 1 } }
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
  for (const ally of battle.allies) {
    if (ally.routed && !allyFallen(ally)) next = leave(next, battleId, ally.ref, at, 'retreat')
  }
  const current = getBattle(next, battleId)
  if (!current) return next
  if (current.allies.length === 0) return closeBattle(next, battleId, at)
  if (current.round >= MAX_BATTLE_ROUNDS) {
    for (const ally of current.allies) next = leave(next, battleId, ally.ref, at, 'draw')
    return closeBattle(next, battleId, at)
  }
  return retarget(next, battleId, at)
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
  const loot = foeLoot(foe.foe)
  const weights = battle.allies.map((ally) => foe.damageBy[ally.ref] ?? 0)
  const shares = battle.allies.map(() => ({}) as Partial<Resources>)
  for (const id of RESOURCE_IDS) {
    apportion(loot[id] ?? 0, weights.some((w) => w > 0) ? weights : weights.map((_, i) => (i === 0 ? 1 : 0))).forEach(
      (amount, i) => {
        if (amount > 0) shares[i][id] = amount
      },
    )
  }
  // Un objet, peut-être : il revient à celui des tiens qui l'a le plus frappé.
  const drop = itemDrop(state, battleId, foe)
  const finder = battle.allies.reduce<AllyFighter | undefined>(
    (best, ally) => (!best || (foe.damageBy[ally.ref] ?? 0) > (foe.damageBy[best.ref] ?? 0) ? ally : best),
    undefined,
  )
  const item: Item | null = drop && finder ? { id: state.nextId, ...drop } : null
  // Une pierre de passage, plus rarement : elle rejoint aussitôt la cité.
  const stones = state.travelStones + (stoneDrop(state, battleId, foe) ? 1 : 0)
  let next = updateBattle(item ? { ...state, nextId: state.nextId + 1, travelStones: stones } : { ...state, travelStones: stones }, {
    ...battle,
    foes: battle.foes.filter((f) => f.ref !== ref),
    allies: battle.allies.map((ally, i) => ({
      ...ally,
      loot: mergeLoot(ally.loot, shares[i]),
      found: item && ally.ref === finder?.ref ? [...ally.found, item] : ally.found,
    })),
  })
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
    const points = kind.raid
      ? HUNT_POINTS.raid
      : kind.invasion
        ? HUNT_POINTS.invader
        : encampment !== null
          ? HUNT_POINTS.chief
          : HUNT_POINTS.band
    next = recordActivity(next, 'hunt', points, at)
    // Chaque raid du grand assaut repoussé rapporte des heures de production, en plus de son butin.
    if (kind.assault) next = grantReward(next, { kind: 'assault', at, resources: productionReward(next, ASSAULT_REWARD_HOURS) })
    if (foe.band !== null) next = removeBand(next, foe.band, at)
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
function leave(state: GameState, battleId: number, ref: string, at: number, outcome: Outcome): GameState {
  const battle = getBattle(state, battleId)
  const ally = battle?.allies.find((a) => a.ref === ref)
  if (!battle || !ally) return state
  if (ally.army === null) return leaveCity(state, battle, ally, at, outcome)
  let next = updateBattle(state, { ...battle, allies: battle.allies.filter((a) => a.ref !== ref) })
  const { troops: survivors } = allySurvivors(ally)
  const lost = emptyArmy()
  for (const id of UNIT_IDS) lost[id] = ally.sent[id] - survivors[id]
  // Une part des tombés n'est que blessée : elle va à l'hôpital, s'il y reste des lits.
  const hurt = woundFallen(next, lost)
  next = hurt.state
  const enemyLost = addMonsters(ally.rounds.map((round) => round.enemyLost))
  const xp = roundsXp(ally.rounds)
  const withDragon = dragonAfterBattle(next, ally, xp, at, outcome)
  next = withDragon.state
  const army = getArmy(next, ally.army)
  const hero = army?.hero == null ? undefined : getHero(next, army.hero)
  let heroGain: HeroGain | null = null
  if (hero) {
    // Tombé au combat, ou toute son armée tombée autour de lui : il se repose avant de se battre de nouveau.
    const wounded = ally.hero !== null && (ally.hero.health <= 1e-9 || outcome === 'defeat')
    const after = gainXp(hero, xp)
    next = updateHero(next, wounded ? { ...after, restUntil: at + HERO_REST_SECONDS * SECOND } : after)
    heroGain = {
      hero: hero.id,
      xp,
      level: after.level,
      levelsGained: after.level - hero.level,
      ...(wounded ? { wounded: true as const } : {}),
    }
  }
  const room = army ? carryCapacity(next, survivors, army.hero) - loadSize(army.load) : 0
  const loot = outcome === 'defeat' ? {} : fitLoad(ally.loot, room)
  // Les objets trouvés partent au coffre de la cité ; anéantie, l'armée les perd.
  const items = outcome === 'defeat' ? [] : ally.found
  next = stash(next, items)
  const report = allyReport(ally, at, outcome, lost, hurt.wounded, enemyLost, loot, heroGain, withDragon.gain, null, items)
  next = { ...next, reports: [report, ...next.reports].slice(0, MAX_REPORTS) }
  if (!army) return next
  if (armySize(survivors) === 0) {
    // Personne pour porter ses clefs : elles retournent à leurs gardiens.
    return returnKeys(removeArmy(next, army.id), army.keys, at)
  }
  // Les bandes rencontrées ne l'attaqueront plus d'elles-mêmes.
  const met = ally.met.flatMap((m) => (m.ref.startsWith('band:') ? [Number(m.ref.slice(5))] : []))
  const fought = [...army.fought, ...met.filter((id) => !army.fought.includes(id))]
  // Blessé, le dragon quitte l'armée pour regagner son aire.
  const dragon = army.dragon && !withDragon.gain?.wounded
  // Ses lanceurs de sorts gardent le mana qui leur reste : il remontera hors combat.
  const mana: ManaPool = { points: keepMana(ally.mana, castersIn(survivors)), at }
  const after: FieldArmy = { ...army, troops: survivors, load: mergeLoot(army.load, loot), fought, dragon, mana }
  // En déroute, elle rentre à la cité.
  if (ally.routed) return updateArmy(next, { ...after, status: 'marching', order: { type: 'city' } })
  const resume = ally.ambush && army.order !== null
  return updateArmy(next, resume ? { ...after, status: 'marching' } : { ...after, status: 'idle', order: null })
}

/** Le rapport d'un des tiens qui quitte la mêlée. */
function allyReport(
  ally: AllyFighter,
  at: number,
  outcome: Outcome,
  lost: Army,
  wounded: Army,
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
    wounded,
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
  }
}

/**
 * Plus personne de ton camp dans la mêlée : elle se termine. Les bandes gardent leurs survivants, et
 * reprennent leur ronde (ou la regagnent, si elles avaient poursuivi une armée), ou leur marche sur la cité.
 */
function closeBattle(state: GameState, battleId: number, at: number): GameState {
  const battle = getBattle(state, battleId)
  if (!battle) return state
  let next = removeBattle(state, battleId)
  for (const foe of battle.foes) {
    const band = foe.band === null ? undefined : getBand(next, foe.band)
    if (!band) continue
    const monsters = foeSurvivors(foe)
    // Ses lanceurs de sorts gardent le mana qui leur reste : il remontera pendant sa ronde.
    const mana: ManaPool<MonsterId> = { points: keepMana(foe.mana, monsterCastersIn(monsters)), at }
    next = updateBand(
      next,
      band.chase
        ? { ...band, monsters, mana, chase: { army: null, position: band.chase.position } }
        : { ...band, monsters, mana, since: at },
    )
  }
  return next
}

/**
 * Ceux dont la cible est partie (tombée, en retraite) en choisissent une autre : d'abord un de leurs
 * assaillants, sinon l'adversaire le plus proche autour duquel il reste une place. Faute de place, ils attendent.
 */
function retarget(state: GameState, battleId: number, at: number): GameState {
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

/** Après le départ d'un des tiens (en retraite) : la mêlée continue sans lui, ou se termine. */
function afterLeave(state: GameState, battleId: number, at: number): GameState {
  const battle = getBattle(state, battleId)
  if (!battle) return state
  return battle.allies.length === 0 ? closeBattle(state, battleId, at) : retarget(state, battleId, at)
}

/** Ton armée se tourne vers un autre adversaire de sa mêlée, sans quitter le combat. */
function switchTarget(state: GameState, battle: Battle, ally: AllyFighter, foe: FoeFighter, at: number): GameState {
  const wanted = directionOf(fighterPosition(state, foe.ref, at), fighterPosition(state, ally.ref, at))
  const slot = freeSlot(battle, foe.ref, wanted)
  if (slot === null) return state
  return updateBattle(state, noteMeetings(replaceFighter(battle, { ...ally, target: foe.ref, slot })))
}

// --- Les bandes de monstres ---

/** Le plus haut palier des bandes. */
const TOP_TIER = Math.max(...BAND_KINDS.map((kind) => kind.tier))

/**
 * Le palier d'une bande du niveau que voit le joueur, et son niveau dans ce palier (le contraire de
 * `foeLevel`) : 1 à 5 au palier I, puis BAND_TIER_LEVELS de plus par palier (7 : le palier II, niveau 3).
 */
export function bandTierLevel(level: number): { tier: number; level: number } {
  const tier = level <= MAX_BAND_LEVEL ? 1 : Math.min(TOP_TIER, Math.ceil((level - MAX_BAND_LEVEL) / BAND_TIER_LEVELS) + 1)
  return { tier, level: level - BAND_TIER_LEVELS * (tier - 1) }
}

/**
 * Le niveau (que voit le joueur) d'une bande qui s'installe à cet endroit : celui de la carte, un de
 * plus si `up`, sans dépasser le plus fort de sa zone.
 */
function bandLevelAt(point: Point, up: boolean): number {
  return Math.min(levelRange(point)[1], levelOf(point) + (up ? 1 : 0))
}

/** Le niveau d'un gisement à cet endroit : un de plus tous les NODE_LEVEL_SPAN niveaux des monstres. */
export function nodeLevelAt(point: Point): number {
  return 1 + Math.floor((levelOf(point) - 1) / NODE_LEVEL_SPAN)
}

/**
 * La ressource d'un nouveau gisement, d'après un tirage entre 0 et 1 : celle du terrain de sa région
 * pour TERRAIN_NODE_SHARE des tirages, n'importe laquelle pour les autres.
 */
function nodeResource(point: Point, draw: number): ResourceId {
  const terrain = TERRAINS.find((def) => def.id === regionAt(point)?.region.terrain)
  if (terrain && draw < TERRAIN_NODE_SHARE) return terrain.resource
  const rest = terrain ? (draw - TERRAIN_NODE_SHARE) / (1 - TERRAIN_NODE_SHARE) : draw
  return RESOURCE_IDS[Math.min(RESOURCE_IDS.length - 1, Math.floor(rest * RESOURCE_IDS.length))]
}

/**
 * Le niveau d'une bande tel que le voit le joueur : son niveau, plus BAND_TIER_LEVELS par palier
 * au-dessus du premier (une bande du palier II de niveau 1 se montre au niveau 5, comme une bande du
 * palier I de niveau 5, qu'elle vaut à peu près).
 */
export function foeLevel(kind: BandKindId, level: number): number {
  return level + BAND_TIER_LEVELS * (getBandKind(kind).tier - 1)
}

/** Le palier des monstres que la cité attire : celui de son Château (le palier II du Château 11 au 20…). */
export function castleTier(state: GameState): number {
  return rankOfLevel(state.levels.castle)
}

/** Le rayon de la zone d'aggro d'une bande, en unités de carte : il grandit avec son niveau. */
export function aggroRadius(level: number): number {
  return BAND_AGGRO_RADIUS + BAND_AGGRO_PER_LEVEL * (Math.min(level, BAND_AGGRO_MAX_LEVEL) - 1)
}

/** Les monstres d'une bande au complet, selon sa sorte et son niveau. */
export function bandMonsters(kind: BandKindId, level: number): Monsters {
  return scaled(getBandKind(kind).monsters, BAND_GROWTH ** (level - 1))
}

/**
 * Combien de fois plus de monstres une cité de ce Château trouve autour d'elle qu'au Château 1 (MONSTER_CASTLE_POWER),
 * jusqu'au Château MONSTER_GROWTH_MAX_CASTLE.
 */
export function monsterGrowth(castle: number): number {
  return levelScale(Math.min(castle, MONSTER_GROWTH_MAX_CASTLE), MONSTER_CASTLE_POWER)
}

/**
 * Combien de fois plus de monstres que leur sorte et leur niveau comptent les monstres qui viennent autour de
 * cette cité : MONSTER_COUNT_SCALE, et la croissance de la cité.
 */
function cityMonsterGrowth(state: GameState): number {
  return MONSTER_COUNT_SCALE * monsterGrowth(state.levels.castle)
}

/** Combien de fois plus de monstres que leur sorte et leur niveau comptent les bandes qui viennent autour de cette cité (BAND_SIZE en plus). */
export function bandGrowth(state: GameState): number {
  return BAND_SIZE * cityMonsterGrowth(state)
}

/**
 * Combien de fois plus de défenseurs que sa sorte compte un camp qui s'installe autour de cette cité :
 * CAMP_STRENGTH fois la croissance des bandes de la cité. Il la garde ensuite.
 */
export function campGrowth(state: GameState): number {
  return CAMP_STRENGTH * bandGrowth(state)
}

/** La croissance d'un camp qui s'installe autour d'une cité au Château 1. */
export const CAMP_BASE_GROWTH = CAMP_STRENGTH * BAND_SIZE * MONSTER_COUNT_SCALE

/** Les défenseurs d'un camp : ceux de sa sorte, autant de fois plus que le veut sa croissance. */
export function campDefenders(camp: { kind: CampKindId; growth: number }): Monsters {
  return scaled(getCampKind(camp.kind).defenders, camp.growth)
}

/**
 * Le butin d'un camp : CAMP_LOOT fois celui de sa sorte pour un camp installé autour d'une cité au Château 1,
 * et davantage à mesure que la cité grandit, comme ses défenseurs.
 */
export function campLoot(kind: CampKindId, growth: number): Partial<Resources> {
  return scaled(getCampKind(kind).loot, (CAMP_LOOT * growth) / CAMP_BASE_GROWTH)
}

/**
 * Combien de fois plus de monstres que raidMonsters compte un raid de cette cité : il a RAID_SIZE fois les
 * monstres d'une bande de niveau 1 de son espèce, grandie avec la cité (sans BAND_SIZE, qui ne vaut que pour
 * les bandes qui patrouillent). Son niveau, qui suit déjà le Château, ne le fait pas grandir une seconde fois ;
 * seuls comptent les niveaux en plus du grand assaut.
 */
export function raidGrowth(state: GameState): number {
  return cityMonsterGrowth(state) / BAND_GROWTH ** (raidLevel(state) - 1)
}

/** Les monstres d'une bande au complet, telle qu'elle est arrivée (selon sa taille, Band.growth). */
export function fullBand(band: Band): Monsters {
  return scaled(band.raid ? raidMonsters(band.kind, band.level) : bandMonsters(band.kind, band.level), band.growth)
}

/** Ce que rapporte la victoire sur une bande. */
export function bandLoot(kind: BandKindId, level: number): Partial<Resources> {
  return scaled(getBandKind(kind).loot, BAND_LOOT_GROWTH ** (level - 1))
}

function scaled<K extends string>(base: Partial<Record<K, number>>, factor: number): Partial<Record<K, number>> {
  const result: Partial<Record<K, number>> = {}
  for (const [key, value] of Object.entries(base) as [K, number][]) {
    result[key] = Math.max(1, Math.round(value * factor))
  }
  return result
}

// La ronde d'une bande : un octogone autour de son repaire (0.7071 ≈ √2 / 2).
const LOOP_SHAPE: [number, number][] = [
  [0, -1],
  [0.7071, -0.7071],
  [1, 0],
  [0.7071, 0.7071],
  [0, 1],
  [-0.7071, 0.7071],
  [-1, 0],
  [-0.7071, -0.7071],
]

/** Les étapes de la ronde d'une bande autour de son repaire. */
export function patrolLoop(home: Point): Point[] {
  return LOOP_SHAPE.map(([x, y]) => ({ x: home.x + x * PATROL_RADIUS, y: home.y + y * PATROL_RADIUS }))
}

/** Au plus près, à quelle distance de `point` passe la ronde d'une bande dont le repaire est `home` ? */
export function patrolDistance(home: Point, point: Point): number {
  const loop = patrolLoop(home)
  return Math.min(...loop.map((from, i) => distanceToSegment(point, from, loop[(i + 1) % loop.length])))
}

function loopLength(loop: Point[]): number {
  return loop.reduce((sum, point, i) => sum + distance(point, loop[(i + 1) % loop.length]), 0)
}

/**
 * Le chemin parcouru par une bande à l'instant `at` : sur sa ronde, entre 0 et la longueur de la
 * ronde ; pour un raid, depuis son point de départ, jusqu'à la cité au plus.
 */
function bandPhase(band: Band, at: number): number {
  if (band.raid) {
    const walked = band.since === null ? 0 : (RAID_SPEED * Math.max(0, at - band.since)) / SECOND
    return Math.min(raidLength(band), band.phase + walked)
  }
  const length = loopLength(patrolLoop(band.home))
  const walked = band.since === null ? 0 : (band.direction * PATROL_SPEED * Math.max(0, at - band.since)) / SECOND
  return (((band.phase + walked) % length) + length) % length
}

/**
 * Où se trouve une bande à l'instant `at` : elle avance sur sa ronde (ou, pour un raid, vers la
 * cité), sauf pendant un combat ; ou bien elle a quitté sa ronde pour poursuivre une armée.
 */
export function bandPosition(band: Band, at: number): Point {
  if (band.chase) return { ...band.chase.position }
  if (band.still) return { ...band.home }
  if (band.raid) {
    const length = raidLength(band)
    return along(band.home, band.goal ?? band.home, length === 0 ? 1 : bandPhase(band, at) / length)
  }
  const loop = patrolLoop(band.home)
  let rest = bandPhase(band, at)
  for (let i = 0; i < loop.length; i++) {
    const from = loop[i]
    const to = loop[(i + 1) % loop.length]
    const side = distance(from, to)
    if (rest <= side) return along(from, to, side === 0 ? 0 : rest / side)
    rest -= side
  }
  return loop[0]
}

function updateBand(state: GameState, band: Band): GameState {
  return { ...state, bands: state.bands.map((b) => (b.id === band.id ? band : b)) }
}

// --- Les poursuites ---

/** Jusqu'où voit une bande en patrouille de ce niveau : plus loin que sa zone d'aggro. */
export function sightRadius(level: number): number {
  return aggroRadius(level) * BAND_SIGHT_FACTOR
}

/** Cette bande prend-elle en chasse les armées qu'elle voit ? Les chefs gardent leur place, et les raids leur route. */
export function canChase(band: Band): boolean {
  return !band.raid && !band.still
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
 * armée qu'elle a déjà combattue, ni une armée qui l'a semée.
 */
function spotArmies(state: GameState, at: number): GameState {
  // Les armées que voit la tour de guet de chaque campement.
  const watched = new Map<EncampmentId | null, number[]>()
  for (const tower of watchtowers(state)) {
    watched.set(tower.encampment, fieldArmies(state).filter((army) => towerSees(state, tower, army.position)).map((army) => army.id))
  }
  let next = state
  for (const { id } of state.bands) {
    const band = getBand(next, id)
    if (!band || !canChase(band) || band.chase !== null || bandFighting(next, band.id)) continue
    const position = bandPosition(band, at)
    let prey: FieldArmy | undefined
    for (const army of fieldArmies(next)) {
      if (army.fought.includes(band.id) || army.escaped.includes(band.id)) continue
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

/**
 * Les bandes qui ont quitté leur ronde avancent d'un pas : vers l'armée qu'elles poursuivent (elles
 * l'attaquent en l'atteignant : voir checkAggro), ou vers leur ronde, qu'elles reprennent en y arrivant.
 */
function stepChases(state: GameState, at: number): GameState {
  let next = state
  for (const { id } of state.bands) {
    const band = getBand(next, id)
    if (band?.chase && !bandFighting(next, band.id)) next = stepChase(next, band, band.chase, at)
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
    if (!army || army.war || army.post || army.fought.includes(band.id)) return giveUp(state, band, chase, undefined)
    // Elle l'a rattrapée : elle attaque (ou attend que l'armée ait fini le combat qu'elle livre).
    if (distance(chase.position, army.position) <= aggroRadius(band.level) && inSight(state, chase.position, army.position)) {
      return state
    }
    const route = distance(band.home, chase.position) > CHASE_LEASH ? null : routeBetween(state, chase.position, army.position)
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
 * Un tirage au hasard, mais reproductible : la même graine donne toujours le même nombre.
 * La graine est gardée dans la partie : le navigateur et le serveur tirent donc les mêmes
 * nombres, et la partie avance de la même façon d'un coup ou seconde par seconde.
 * Renvoie un nombre entre 0 (compris) et 1 (exclu), et la graine suivante (algorithme mulberry32).
 */
export function random(seed: number): { value: number; seed: number } {
  const next = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(next ^ (next >>> 15), next | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, seed: next }
}

/** Tire plusieurs nombres au hasard d'un coup, et renvoie la graine suivante. */
function draws(seed: number, count: number): { values: number[]; seed: number } {
  const values: number[] = []
  let current = seed
  for (let i = 0; i < count; i++) {
    const result = random(current)
    values.push(result.value)
    current = result.seed
  }
  return { values, seed: current }
}

/** Les bandes qui font leur ronde dans cette zone d'activité. */
function patrolsIn(state: GameState, area: ActivityArea): number {
  return state.bands.filter((band) => isPatrol(band) && distance(band.home, area.center) <= area.radius).length
}

/** Une bande de la carte, qui fait sa ronde : ni un raid, ni une bande d'un grand campement. */
function isPatrol(band: Band): boolean {
  return !band.raid && band.encampment === null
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
      !state.armies.some((army) => army.order?.type === 'band' && army.order.band === band.id),
  )
  return gone.length === 0 ? state : { ...state, bands: state.bands.filter((band) => !gone.includes(band)) }
}

/**
 * Une nouvelle bande s'installe sur un repaire libre, tiré au sort, dans la zone d'activité qui a le
 * plus de place (d'abord, les grands campements tout proches se peuplent, et les bandes qui se sont
 * trop éloignées du joueur disparaissent). Son niveau est celui de l'endroit (parfois un de plus, dans
 * les limites de sa zone) : il dit son palier, et sa sorte est tirée parmi celles de ce palier et de ce
 * niveau. Elle ne s'installe jamais assez près d'une armée pour l'attaquer aussitôt. Tant qu'une zone a
 * de la place, ou qu'une armée est dehors (elle peut s'éloigner), une autre viendra plus tard.
 */
function spawnBand(state: GameState, at: number): GameState {
  const areas = activityAreas(state)
  let next = despawnBands(wakeEncampments(state, at), areas)
  const current = next
  const freeIn = (area: ActivityArea) =>
    spotsIn(current, area, bandSpotsNear).filter((spot) => {
      if (current.bands.some((band) => distance(band.home, spot) < 1)) return false
      // Sa ronde ne passe pas sur un camp.
      if (nearCampOf(current, spot)) return false
      const radius = sightRadius(bandTierLevel(bandLevelAt(spot, true)).level)
      return fieldArmies(current).every((army) => patrolDistance(spot, army.position) > radius)
    })
  const free =
    byRoom(areas, (area) => patrolsIn(current, area), (area) => area.bands)
      .map(freeIn)
      .find((spots) => spots.length > 0) ?? []
  if (free.length > 0) {
    const { values, seed } = draws(current.seed, 5)
    const home = free[Math.floor(values[0] * free.length)]
    // Le niveau de l'endroit (parfois un de plus), qui dit son palier et son niveau dans ce palier.
    const { tier, level } = bandTierLevel(bandLevelAt(home, values[1] < BAND_LEVEL_UP_CHANCE))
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
    const growth = bandGrowth(current)
    const band: Band = {
      id: current.nextId,
      kind,
      level,
      home: { ...home },
      monsters: scaled(bandMonsters(kind, level), growth),
      growth,
      phase: values[3] * loopLength(patrolLoop(home)),
      since: at,
      direction: values[4] < 0.5 ? 1 : -1,
      raid: false,
      encampment: null,
      still: false,
      chase: null,
      goal: null,
      mana: fullMana(at),
      invasion: invader,
      assault: false,
    }
    next = { ...current, bands: [...current.bands, band], seed: nextSeed, nextId: current.nextId + 1 }
  }
  const room = areas.some((area) => area.bands > patrolsIn(next, area))
  return { ...next, nextBandAt: room || fieldArmies(next).length > 0 ? at + BAND_SPAWN_SECONDS * SECOND : null }
}

/**
 * Une bande vaincue disparaît. Si les zones d'activité étaient pleines, une autre bande viendra prendre
 * sa place, BAND_SPAWN_SECONDS plus tard (un raid, ou une bande d'un grand campement, ne libère aucun
 * repaire).
 */
function removeBand(state: GameState, id: number, at: number): GameState {
  const band = getBand(state, id)
  const rest = { ...state, bands: state.bands.filter((other) => other.id !== id) }
  if (!band || !isPatrol(band)) return rest
  const full = activityAreas(state).every((area) => patrolsIn(state, area) >= area.bands)
  return { ...rest, nextBandAt: full || state.nextBandAt === null ? at + BAND_SPAWN_SECONDS * SECOND : state.nextBandAt }
}

// --- Les grands campements ---

/**
 * Un grand campement se repeuple : ses patrouilles et ses chefs reviennent au complet, à leur place, sa
 * porte se referme, ses pièges sont tendus à nouveau, et sa clef retourne à son gardien. Une bande du
 * campement en pleine bataille la finit d'abord (elle garde sa place jusqu'au repeuplement suivant).
 */
function resetEncampment(state: GameState, id: EncampmentId, at: number): GameState {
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

function placeEncampmentBand(state: GameState, id: EncampmentId, def: EncampmentBandDef, at: number): GameState {
  const band: Band = {
    id: state.nextId,
    kind: def.kind,
    level: def.level,
    home: { ...def.home },
    monsters: scaled(bandMonsters(def.kind, def.level), MONSTER_COUNT_SCALE),
    growth: MONSTER_COUNT_SCALE,
    phase: 0,
    since: at,
    direction: 1,
    raid: false,
    encampment: id,
    still: def.still,
    chase: null,
    goal: null,
    mana: fullMana(at),
    invasion: null,
    assault: false,
  }
  return { ...state, bands: [...state.bands, band], nextId: state.nextId + 1 }
}

/**
 * La clef d'un grand campement est perdue (son armée est tombée, ou l'a rapportée à la cité) : elle
 * retourne à son gardien, qui revient la garder. (Sauf si la porte est déjà ouverte, ou une armée porte
 * encore cette clef, ou son gardien est là.)
 */
function returnKey(state: GameState, id: EncampmentId, at: number): GameState {
  const camp = state.encampments[id]
  if (!camp || camp.gateOpen) return state
  if (state.armies.some((army) => army.keys.includes(id))) return state
  if (state.bands.some((band) => band.encampment === id && band.kind === 'keeper')) return state
  const keeper = getEncampment(id).bands.find((def) => def.kind === 'keeper')
  return keeper ? placeEncampmentBand(state, id, keeper, at) : state
}

/** Les clefs d'une armée qui n'est plus là retournent à leurs gardiens. */
function returnKeys(state: GameState, keys: EncampmentId[], at: number): GameState {
  return keys.reduce((next, id) => returnKey(next, id, at), state)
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

// --- Les raids et la défense de la cité ---

const BESIEGED = 'La cité est assiégée : tes troupes défendent les remparts'

/**
 * Le niveau des raids qui visent la cité, dans le palier de son Château : il grandit avec le Château,
 * d'un niveau par niveau du Château au premier palier, puis d'un tous les RAID_LEVEL_EVERY niveaux.
 */
export function raidLevel(state: GameState): number {
  const castle = state.levels.castle
  const tier = castleTier(state)
  const level =
    tier === 1 ? castle - RAID_CASTLE_LEVEL + 1 : 1 + Math.floor((castle - RANK_STEP * (tier - 1) - 1) / RAID_LEVEL_EVERY)
  return Math.min(MAX_BAND_LEVEL, Math.max(1, level))
}

/** Les monstres d'un raid : plus nombreux que ceux d'une bande du même niveau. */
export function raidMonsters(kind: BandKindId, level: number): Monsters {
  return scaled(bandMonsters(kind, level), RAID_SIZE)
}

/** Ce que rapporte la victoire sur un raid : plus que sur une bande du même niveau. */
export function raidLoot(kind: BandKindId, level: number): Partial<Resources> {
  return scaled(bandLoot(kind, level), RAID_SIZE)
}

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

/** Le siège en cours, s'il y en a un : un raid se bat aux portes de la cité. */
export function siegeOf(state: GameState): Battle | undefined {
  return state.battles.find((battle) => battle.allies.some((ally) => ally.ref === CITY_REF))
}

/** La longueur du chemin d'un raid, de son point de départ à la cité qu'il vise. */
function raidLength(band: Band): number {
  return distance(band.home, band.goal ?? band.home)
}

/** Quand un raid atteindra la cité s'il n'est pas arrêté en chemin (null : il se bat). */
export function raidArrival(band: Band): number | null {
  if (!band.raid || band.since === null) return null
  const left = Math.max(0, raidLength(band) - band.phase)
  return band.since + Math.ceil((left / RAID_SPEED) * SECOND)
}

/**
 * Un raid part d'un des points autour de la cité d'où rien ne la cache (`raidGatesAround`), tiré au
 * sort, et marche droit sur elle. Sa sorte est tirée parmi celles de son niveau, au palier du Château.
 * Il ne part jamais d'assez près d'une armée pour l'attaquer aussitôt, ni tant que la Brume d'oubli
 * cache la cité.
 */
function spawnRaid(state: GameState, at: number): GameState {
  // Une brume cache la cité : le raid attendra qu'elle se lève.
  const veil = raidsHeldUntil(state)
  if (veil !== null && veil > at) return { ...state, nextRaidAt: veil }
  const level = raidLevel(state)
  const around = raidGatesAround(state.city)
  const far = around.filter((gate) => fieldArmies(state).every((army) => distance(gate, army.position) > aggroRadius(level)))
  const gates = far.length > 0 ? far : around
  const { values, seed } = draws(state.seed, 2)
  const gate = gates[Math.floor(values[0] * gates.length)]
  const tier = castleTier(state)
  const kinds = BAND_KINDS.filter((kind) => kind.tier === tier && kind.minLevel <= level)
  const kind = kinds[Math.floor(values[1] * kinds.length)].id
  const band: Band = {
    id: state.nextId,
    kind,
    level,
    home: { ...gate },
    monsters: scaled(raidMonsters(kind, level), raidGrowth(state)),
    growth: raidGrowth(state),
    phase: 0,
    since: at,
    direction: 1,
    raid: true,
    encampment: null,
    still: false,
    chase: null,
    goal: { ...state.city },
    mana: fullMana(at),
    invasion: null,
    assault: false,
  }
  return {
    ...state,
    bands: [...state.bands, band],
    seed,
    nextId: state.nextId + 1,
    nextRaidAt: at + RAID_INTERVAL_SECONDS * SECOND,
  }
}

/** Le temps de marche d'un raid, de la plus lointaine de ses portes jusqu'à la cité. */
const ASSAULT_MARCH = Math.ceil(RAID_GATE_DISTANCE / RAID_SPEED) * SECOND

/**
 * Le grand assaut de la semaine part : ASSAULT_RAIDS raids, d'un niveau de plus que les raids ordinaires,
 * marchent sur la cité depuis des portes bien réparties autour d'elle, pour l'atteindre tous ensemble à
 * l'heure annoncée (`state.assaultAt`). La Brume d'oubli ne le retient pas. Une cité trop petite pour
 * attirer les raids n'est pas attaquée. Le suivant est prévu la semaine d'après.
 */
function launchAssault(state: GameState, at: number): GameState {
  const arrival = state.assaultAt
  const next: GameState = { ...state, assaultAt: assaultAfter(arrival) }
  if (state.levels.castle < RAID_CASTLE_LEVEL) return next
  const level = Math.min(MAX_BAND_LEVEL, raidLevel(state) + ASSAULT_LEVEL_BONUS)
  const gates = raidGatesAround(state.city)
  const tier = castleTier(state)
  const kinds = BAND_KINDS.filter((kind) => kind.tier === tier && kind.minLevel <= level)
  const { values, seed } = draws(state.seed, 1 + ASSAULT_RAIDS)
  const first = Math.floor(values[0] * gates.length)
  const step = Math.max(1, Math.floor(gates.length / ASSAULT_RAIDS))
  const bands: Band[] = Array.from({ length: ASSAULT_RAIDS }, (_, k) => {
    const gate = gates[(first + k * step) % gates.length]
    const kind = kinds[Math.floor(values[1 + k] * kinds.length)].id
    // Chacun attend à sa porte, et se met en marche à temps pour arriver à l'heure annoncée.
    const since = arrival - Math.ceil((distance(gate, state.city) / RAID_SPEED) * SECOND)
    return {
      id: state.nextId + k,
      kind,
      level,
      home: { ...gate },
      monsters: scaled(raidMonsters(kind, level), raidGrowth(state)),
      growth: raidGrowth(state),
      phase: 0,
      since: Math.max(at, since),
      direction: 1,
      raid: true,
      encampment: null,
      still: false,
      chase: null,
      goal: { ...state.city },
      mana: fullMana(at),
      invasion: null,
      assault: true,
    }
  })
  return { ...next, bands: [...next.bands, ...bands], seed, nextId: state.nextId + ASSAULT_RAIDS }
}

/** Une bande d'invasion peut-elle s'en aller ? Pas pendant un combat, une poursuite, ni quand une armée marche sur elle. */
function canLeave(state: GameState, band: Band): boolean {
  return (
    band.chase === null &&
    !bandFighting(state, band.id) &&
    !state.armies.some((army) => army.order?.type === 'band' && army.order.band === band.id)
  )
}

/** Quand la prochaine bande d'invasion s'en ira (la fin de son invasion), ou null. */
function invasionEndAt(state: GameState): number | null {
  const ends = state.bands.filter((band) => band.invasion && canLeave(state, band)).map((band) => band.invasion!.endsAt)
  return ends.length > 0 ? Math.min(...ends) : null
}

/** L'invasion est finie : ses envahisseurs encore là s'en vont (sauf ceux qui se battent, poursuivent, ou sont visés). */
function endInvasions(state: GameState, at: number): GameState {
  let next = state
  for (const band of state.bands) {
    if (band.invasion && band.invasion.endsAt <= at && canLeave(next, band)) next = removeBand(next, band.id, at)
  }
  return next
}

/**
 * Un raid arrive aux portes : il attaque la cité. Les troupes présentes dans la cité se battent, mieux
 * protégées grâce aux Remparts, avec les gardes qui y veillent (et le dragon, s'il est dans son aire).
 * Un raid qui arrive pendant un siège s'y joint ; s'il n'y a plus de place autour de la cité, il
 * attend son tour aux portes. Une cité sans défenseur est pillée sans combat.
 */
function startSiege(state: GameState, bandId: number, at: number): GameState {
  const band = getBand(state, bandId)
  if (!band) return state
  const atGates = updateBand(state, { ...band, phase: raidLength(band), since: at })
  const besieged = siegeOf(atGates)
  const next = engage(atGates, bandRef(bandId), CITY_REF, at)
  if (next === atGates) return updateBand(state, { ...band, phase: raidLength(band), since: at + SIEGE_WAIT_SECONDS * SECOND })
  if (besieged) return next
  const siege = siegeOf(next)
  const city = siege?.allies.find((ally) => ally.ref === CITY_REF)
  if (!siege || !city) return next
  const nobody = armySize(city.sent) === 0 && (city.siege?.guards ?? 0) === 0 && city.dragon === null
  return nobody ? leave(next, siege.id, CITY_REF, at, 'defeat') : next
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
 * tranquille un moment. Une part des défenseurs tombés n'est que blessée : elle va à l'hôpital, s'il
 * y reste des lits. Les raids encore debout s'en vont, et les armées venues aider la cité repartent,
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
  const hurt = woundFallen(state, lost)
  const enemyLost = addMonsters(ally.rounds.map((round) => round.enemyLost))
  const plunder = outcome === 'defeat' ? plunderOf(state, addMonsters(battle.foes.map(foeSurvivors))) : {}
  const withDragon = dragonAfterBattle(state, ally, roundsXp(ally.rounds), at, outcome)
  const guards = ally.siege?.guards ?? 0
  const siege: SiegeReport = { guards, guardsLost: guards - guardsLeft, healed: emptyArmy(), plunder }
  const items = outcome === 'defeat' ? [] : ally.found
  const report = allyReport(ally, at, outcome, lost, hurt.wounded, enemyLost, ally.loot, null, withDragon.gain, siege, items)
  let next: GameState = {
    ...withDragon.state,
    troops,
    garrisonMana,
    wounded: hurt.state.wounded,
    resources: addResources(addResources(state.resources, ally.loot), plunder, -1),
    reports: [report, ...state.reports].slice(0, MAX_REPORTS),
    // Après un pillage, les monstres sont repus : le prochain raid attendra.
    nextRaidAt:
      outcome === 'defeat' ? Math.max(state.nextRaidAt ?? 0, at + RAID_RESPITE_SECONDS * SECOND) : state.nextRaidAt,
  }
  next = stash(next, items)
  next = updateBattle(next, { ...battle, allies: battle.allies.filter((a) => a.ref !== CITY_REF) })
  if (outcome === 'victory') return next
  for (const other of battle.allies) if (other.ref !== CITY_REF) next = leave(next, battle.id, other.ref, at, 'draw')
  for (const raid of battle.foes) if (raid.band !== null) next = removeBand(next, raid.band, at)
  return removeBattle(next, battle.id)
}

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
  const journey = army.war ?? army.post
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

/** Le poste d'une guilde, en quelques mots : « la tour de [LYS] », « le fort de [LYS] », ou le nom du lieu saint. */
export function postText(target: GuildPost): string {
  const { post, guild } = target
  if (post.type === 'place') return getPlace(post.place)?.name ?? 'un lieu saint'
  return `${post.kind === 'fort' ? 'le fort' : 'la tour'} de [${guild.tag}]`
}

/** Ce que vise une marche de guerre, en quelques mots : « la cité de Morgane », « la tour de [LYS] »… */
export function warGoalText(war: Pick<WarMarch, 'target' | 'post'>): string {
  if (war.post) {
    return war.post.post.type === 'place' ? `la garnison de [${war.post.guild.tag}] (${postText(war.post)})` : postText(war.post)
  }
  return `la cité de ${war.target?.name ?? 'un autre joueur'}`
}

/** Peut-on attaquer d'autres joueurs ? Il faut le Château du premier palier : avant, on n'attaque pas, et on n'est pas attaqué. */
export function checkWarReady(state: GameState): Check {
  if (state.levels.castle < WAR_CASTLE_LEVEL) {
    return { ok: false, reason: `Il faut le Château niveau ${WAR_CASTLE_LEVEL} pour attaquer un autre joueur` }
  }
  return { ok: true }
}

/** Cette cité peut-elle être attaquée à l'instant `at` ? (Le serveur la regarde avancée jusque-là.) */
export function checkWarTarget(state: GameState, at: number): Check {
  if (state.levels.castle < WAR_CASTLE_LEVEL) {
    return { ok: false, reason: `Cette cité est encore à l’abri : son Château n’a pas atteint le niveau ${WAR_CASTLE_LEVEL}` }
  }
  if (state.shieldUntil > at) {
    const minutes = Math.ceil((state.shieldUntil - at) / (60 * SECOND))
    return { ok: false, reason: `Cette cité vient d’être pillée : elle est à l’abri des attaques encore ${minutes} min` }
  }
  return { ok: true }
}

/** Le chemin d'une marche de guerre (ou vers une garnison) jusqu'à cette place, ou la raison qui l'empêche. */
function warRoute(state: GameState, from: Point, place: Point): Point[] | string {
  if (distance(place, state.city) < 1) return 'C’est ta propre cité'
  return routeBetween(state, from, place) ?? 'Aucun chemin n’y mène'
}

/** Une nouvelle armée peut-elle sortir de la cité pour marcher sur cette place (une cité, un poste) ? */
export function checkWarMarch(state: GameState, place: Point, troops: Army, hero: HeroId | null = null, dragon = false): Check {
  const ready = checkWarReady(state)
  if (!ready.ok) return ready
  return checkLeaving(state, place, troops, hero, dragon)
}

/** Une nouvelle armée peut-elle sortir de la cité avec ces troupes, et marcher jusqu'à cette place sans détour par les bandes ? */
function checkLeaving(state: GameState, place: Point, troops: Army, hero: HeroId | null, dragon: boolean): Check {
  if (siegeOf(state)) return { ok: false, reason: BESIEGED }
  const max = maxArmies(state)
  if (state.armies.length >= max) {
    return { ok: false, reason: max === 1 ? 'Ton armée est déjà dehors' : `Tes ${max} armées sont déjà dehors` }
  }
  const selection = checkSelection(state, troops)
  if (!selection.ok) return selection
  const leader = checkHero(state, hero)
  if (!leader.ok) return leader
  if (dragon) {
    const fit = checkDragon(state)
    if (!fit.ok) return fit
  }
  const route = warRoute(state, state.city, place)
  return typeof route === 'string' ? { ok: false, reason: route } : { ok: true }
}

/** Une armée déjà dehors peut-elle marcher sur cette place ? Pas pendant une bataille, ni quand elle marche déjà sur une cité. */
export function checkWarOrder(state: GameState, armyId: number, place: Point): Check {
  const ready = checkWarReady(state)
  if (!ready.ok) return ready
  const army = getArmy(state, armyId)
  if (!army) return { ok: false, reason: 'Cette armée n’est plus dehors' }
  if (army.war) return { ok: false, reason: `Elle marche déjà sur ${warGoalText(army.war)}` }
  if (armyBattle(state, armyId)) return { ok: false, reason: 'Elle se bat : fais-la d’abord battre en retraite' }
  const route = warRoute(state, armyPosition(army, state.updatedAt), place)
  return typeof route === 'string' ? { ok: false, reason: route } : { ok: true }
}

/** Le chemin d'une armée qui part de `from` à l'instant `now` vers cette place, avec ce héros (qui peut la presser). */
function journeyTo(state: GameState, from: Point, place: Point, hero: HeroId | null, now: number): Journey {
  const route = warRoute(state, from, place)
  if (typeof route === 'string') throw new Error(route)
  return { route, departAt: now, arriveAt: warArrival(now, routeLength(route), marchSpeed(state, hero)) }
}

/** La marche d'une armée qui part de `from` à l'instant `now` sur la cité ou le poste de `order`. */
function newWar(state: GameState, order: WarOrder, from: Point, hero: HeroId | null, now: number): WarMarch {
  return {
    id: order.id,
    target: order.target && { ...order.target },
    post: order.post && copyPost(order.post),
    place: { ...order.place },
    ...journeyTo(state, from, order.place, hero, now),
    result: null,
  }
}

function copyPost(target: GuildPost): GuildPost {
  return { post: { ...target.post }, guild: { ...target.guild } }
}

/** Une armée sort de la cité avec ces troupes (ses lanceurs de sorts emportent le mana qu'ils avaient dans la cité). */
function leaving(state: GameState, troops: Army, hero: HeroId | null, dragon: boolean, now: number, march: Partial<FieldArmy>): GameState {
  const home = { ...state.troops }
  for (const id of UNIT_IDS) home[id] -= troops[id]
  const army: FieldArmy = {
    id: state.nextId,
    troops: { ...troops },
    position: { ...state.city },
    order: null,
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
    ...march,
  }
  return { ...state, troops: home, armies: [...state.armies, army], nextId: state.nextId + 1 }
}

/**
 * Une nouvelle armée sort de la cité pour marcher sur la cité d'un autre joueur, ou sur le poste d'une autre guilde
 * (le serveur a noté l'attaque : `order`). Attaquer met fin au répit de sa propre cité, s'il durait encore.
 */
export function startWar(
  state: GameState,
  order: WarOrder,
  troops: Army,
  now: number,
  hero: HeroId | null = null,
  dragon = false,
): GameState {
  const current = advance(state, now)
  const check = checkWarMarch(current, order.place, troops, hero, dragon)
  if (!check.ok) throw new Error(check.reason)
  const war = newWar(current, order, current.city, hero, now)
  return { ...leaving(current, troops, hero, dragon, now, { war }), shieldUntil: 0 }
}

/** Une armée déjà dehors marche sur la cité d'un autre joueur (ou un poste), d'où elle est : elle cesse de récolter, ou quitte sa garnison. */
export function sendToWar(state: GameState, armyId: number, order: WarOrder, now: number): GameState {
  const current = advance(state, now)
  const check = checkWarOrder(current, armyId, order.place)
  if (!check.ok) throw new Error(check.reason)
  const army = getArmy(current, armyId)!
  const from = armyPosition(army, now)
  const war = newWar(current, order, from, army.hero, now)
  return { ...updateArmy(current, { ...army, position: from, order: null, status: 'marching', post: null, war }), shieldUntil: 0 }
}

/** Une nouvelle armée peut-elle sortir de la cité pour tenir garnison à cette place ? (Le Château des attaques, comme pour attaquer.) */
export function checkPostMarch(state: GameState, place: Point, troops: Army, hero: HeroId | null = null, dragon = false): Check {
  const ready = checkGarrisonReady(state)
  if (!ready.ok) return ready
  return checkLeaving(state, place, troops, hero, dragon)
}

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
  if (army.war) return { ok: false, reason: `Elle marche sur ${warGoalText(army.war)}` }
  if (army.post && samePost(army.post.post, target.post)) return { ok: false, reason: 'Elle tient déjà garnison ici' }
  if (armyBattle(state, armyId)) return { ok: false, reason: 'Elle se bat : fais-la d’abord battre en retraite' }
  const route = warRoute(state, armyPosition(army, state.updatedAt), target.place)
  return typeof route === 'string' ? { ok: false, reason: route } : { ok: true }
}

/** La garnison d'une armée qui part de `from` à l'instant `now` vers le poste de `order`. */
function newPosting(state: GameState, order: PostOrder, from: Point, hero: HeroId | null, now: number): Posting {
  return {
    ...copyPost(order),
    place: { ...order.place },
    ...journeyTo(state, from, order.place, hero, now),
    defenses: [],
    leaveAt: null,
  }
}

/** Une nouvelle armée sort de la cité pour tenir garnison à un poste de sa guilde (le serveur a vérifié le poste). */
export function startPosting(
  state: GameState,
  order: PostOrder,
  troops: Army,
  now: number,
  hero: HeroId | null = null,
  dragon = false,
): GameState {
  const current = advance(state, now)
  const check = checkPostMarch(current, order.place, troops, hero, dragon)
  if (!check.ok) throw new Error(check.reason)
  return leaving(current, troops, hero, dragon, now, { post: newPosting(current, order, current.city, hero, now) })
}

/** Une armée déjà dehors va tenir garnison à un poste de sa guilde, d'où elle est (elle quitte son ancien poste). */
export function sendToPost(state: GameState, armyId: number, order: PostOrder, now: number): GameState {
  const current = advance(state, now)
  const check = checkPostOrder(current, armyId, order)
  if (!check.ok) throw new Error(check.reason)
  const army = getArmy(current, armyId)!
  const from = armyPosition(army, now)
  const post = newPosting(current, order, from, army.hero, now)
  return updateArmy(current, { ...army, position: from, order: null, status: 'marching', post })
}

/**
 * Ce que vaut en expérience une troupe abattue : autant qu'un monstre de même force (WAR_XP_DIVISOR), et comme pour les
 * monstres, d'autant moins que les bandes de la cité de celui qui l'abat sont grandes (bandGrowth).
 */
function troopXp(state: GameState, id: UnitId): number {
  const unit = getUnit(id)
  return Math.sqrt(unit.attack * unit.health) / WAR_XP_DIVISOR / bandGrowth(state)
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
  let target = 1
  for (let round = 1; ; round++) {
    const active = sides.flatMap((side, i) => (i > 0 && side.left === null ? [i] : []))
    if (active.length === 0) return 'victory'
    if (!active.includes(target)) target = active[0]
    playWarRound(sides, active, target, chilled, width, warId, round)
    for (const i of active) {
      const fighter = sides[i].fighter
      if (allyFallen(fighter)) sides[i].left = 'defeat'
      else if (fighter.routed) sides[i].left = 'retreat'
    }
    const remaining = active.filter((i) => sides[i].left === null)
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
  const relative = (i: number) => (((sides[i].slot - sides[target].slot) % 8) + 8) % 8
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
      const self = groups[s].stacks[index]
      const stats = self.stats ?? statsOf(self)
      const blow: Stack = {
        ...self,
        attack: self.attack * skill.strike.power * power,
        stats: {
          ...stats,
          magic: skill.strike.magic ?? stats.magic,
          pierce: skill.strike.pierce ?? stats.pierce,
          sure: skill.strike.sure ?? stats.sure,
        },
      }
      const blows = touched.map((k) => {
        const luck = [warId, round, s, 'compétence', k]
        const result = strike([blow], [current[s][index]], groups[k].stacks, current[k], roundCap(sides[k].fighter.start), luck)
        return { from: s, to: k, result, extra: true }
      })
      land(blows)
      hit = blows.reduce((sum, blow) => sum + total(blow.result.damage), 0)
    }
    for (const k of touched) {
      if (skill.stun) stunned.add(k)
      if (skill.fear && sides[k].fighter.army !== null) morale[k] = Math.max(0, morale[k] - skill.fear * power)
    }
    if (skill.rally) morale[s] = Math.min(MORALE_MAX, morale[s] + skill.rally * power)
    if (skill.inspire) inspired[s] = { attack: skill.inspire.attack * power, until: round + skill.inspire.rounds - 1 }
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
  const presenceOf = (k: number) =>
    total(counts(groups[k].stacks, current[k]).map((count, j) => count * (groups[k].stacks[j].presence ?? 1)))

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
      const people = total(weights)
      if (people <= 0) continue
      const from = groups[s]
      // Au corps à corps, seul le premier rang de chaque pan au contact se bat ; les autres tirent tous.
      const standing = counts(from.stacks, current[s])
      const pans = weights.filter((weight) => weight > 0).length
      const melee = total(from.stacks.map((stack, i) => (stack.front ? standing[i] : 0)))
      const engaged = melee > 0 ? Math.min(1, (pans * width) / melee) : 0
      const last = from.stacks.length - 1
      const bite = breathing[s] ? last : -1
      opponents.forEach((k, j) => {
        if (weights[j] <= 0) return
        // Sa cible : un défenseur la frappe de sa place ; une riposte frappe de face.
        const aimed = j === 0
        const factor = factorOf(s, aimed && s !== 0 ? flankBonus(relative(s)) : 0)
        const striking = from.stacks.map((stack, i) => ({
          ...stack,
          attack: i === bite || (stack.stats?.speed ?? 2) !== speed ? 0 : stack.attack * factor,
        }))
        if (striking.every((stack) => stack.attack <= 0)) return
        const cap = Math.max(0, roundCap(sides[k].fighter.start) - dealt[s][k])
        const luck = aimed ? [warId, round, s, speed] : [warId, round, s, speed, 'riposte', k]
        const share = from.stacks.map((stack) => (stack.front ? engaged / pans : weights[j] / people))
        const result = strike(striking, current[s], groups[k].stacks, current[k], cap, luck, share)
        blows.push({ from: s, to: k, result, extra: false })
      })
      // Le cône de flammes, au temps du dragon : il touche la cible de son camp, puis les adversaires les plus proches,
      // chacun comme sous les coups d'un assaillant de plus.
      if (breathing[s] && (from.stacks[last].stats?.speed ?? 2) === speed) {
        const nature = dragonNature(sides[s].state)
        const flames: Stack = { ...from.stacks[last], attack: from.stacks[last].attack * DRAGON_BREATH_POWER * (nature?.breath ?? 1) }
        const burned = opponents.slice(0, 1 + DRAGON_BREATH_TARGETS + (nature?.extraTargets ?? 0))
        let flamed = 0
        for (const k of burned) {
          const luck = [warId, round, s, 'souffle', k]
          const result = strike([flames], [current[s][last]], groups[k].stacks, current[k], roundCap(sides[k].fighter.start), luck)
          blows.push({ from: s, to: k, result, extra: true })
          flamed += total(result.damage)
          const chill = nature?.chill ?? 0
          if (chill > 0) chilled[k] = { round: round + 1, chill: chilled[k].round === round + 1 ? Math.max(chill, chilled[k].chill) : chill }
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
  const credit = (killer: number, id: UnitId, count: number) => {
    kills[killer][id] = (kills[killer][id] ?? 0) + count
    xp[killer] += count * troopXp(sides[killer].state, id)
  }
  for (const k of active) {
    UNIT_IDS.forEach((id, i) => {
      const felled = before[k][i] - struck[k][i]
      if (felled > 0) credit(0, id, felled)
    })
  }
  const weights = active.map((k) => damage[k][0])
  UNIT_IDS.forEach((id, i) => {
    const felled = before[0][i] - struck[0][i]
    if (felled <= 0) return
    const shares = apportion(felled, weights.some((weight) => weight > 0) ? weights : weights.map((_, j) => (j === 0 ? 1 : 0)))
    shares.forEach((count, j) => {
      if (count > 0) credit(active[j], id, count)
    })
  })

  const routed = new Set<number>()
  for (const s of fighting) {
    const side = sides[s]
    const fighter = side.fighter
    const group = groups[s]
    const after = current[s]
    // Ses soigneurs encore debout, s'ils ont assez de mana, rendent de la vie à ses troupes.
    const { healed, casters: healers } = healTroops(fighter, struck[s], after, 1 + techBonus(side.state, 'heal'))
    const standing = counts(group.stacks, after)
    const health = emptyArmy()
    const lost: Partial<Army> = {}
    const raised: Partial<Army> = {}
    UNIT_IDS.forEach((id, i) => {
      health[id] = after[i]
      if (before[s][i] > struck[s][i]) lost[id] = before[s][i] - struck[s][i]
      if (standing[i] > struck[s][i]) raised[id] = standing[i] - struck[s][i]
    })
    // Étourdi, il n'a pas frappé : ses lanceurs de sorts n'ont rien lancé.
    const strikers = strikingCasters(UNIT_IDS, UNITS, fighter.mana, before[s], !stunned.has(s))
    const spells = UNIT_IDS.filter((id) => strikers.includes(id) || healers.includes(id))
    const mana = manaAfterRound(fighter.mana, castersIn(fighter.sent), spells, (id) => getUnit(id).spellCost ?? 0)
    const drained = CASTER_IDS.filter((id) => before[s][UNIT_IDS.indexOf(id)] > 0 && !canCast(getUnit(id).spellCost, fighter.mana[id]))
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
    const breath = breaths.get(s)
    if (breath) played.breath = { foes: breath.foes, damage: Math.round(breath.damage) }
    const skill = skills.get(s)
    if (skill) played.skill = { foes: skill.foes, damage: Math.round(skill.damage) }
    if (Math.round(healed) > 0) played.healed = Math.round(healed)
    if (Object.keys(raised).length > 0) played.raised = raised
    if (spells.length > 0) played.spells = spells
    if (drained.length > 0) played.drained = drained
    if (Math.round(crits[s]) > 0) played.crits = Math.round(crits[s])
    if (Math.round(evaded[s]) > 0) played.evaded = Math.round(evaded[s])
    let index = UNIT_IDS.length
    let hero = fighter.hero
    if (hero) {
      const up = standing[index] > 0
      if (before[s][index] > 0 && !up) played.heroFell = true
      const rage = skill ? 0 : hero.rage
      hero = { ...hero, health: after[index], rage: up ? Math.min(RAGE_MAX, rage + RAGE_PER_ROUND) : rage }
      index++
    }
    let siege = fighter.siege
    if (siege) {
      played.guardsLost = before[s][index] - standing[index]
      siege = { ...siege, guardHealth: after[index] }
      index++
    }
    let dragon = fighter.dragon
    if (dragon) {
      if (before[s][index] > 0 && standing[index] === 0) played.dragonFell = true
      dragon = { ...dragon, health: after[index] }
    }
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
    // Son premier rang, quand tous ses soldats au corps à corps ne pouvaient pas se battre.
    const melee = UNIT_IDS.reduce((sum, _, i) => (inFront(UNITS[i].family) ? sum + before[s][i] : sum), 0)
    const fronting = Math.min(melee, opponents.length * width)
    if (fronting < melee) played.front = { engaged: fronting, melee }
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
      rounds: [...fighter.rounds, played],
    }
    // Le moral d'une armée (la cité n'en manque jamais) : ses pertes de la manche, soins compris, et l'encerclement,
    // dont l'Esprit de son héros lui épargne une part ; et la chute de son héros.
    if (fighter.army !== null) {
      const lostShare = fighter.start > 0 ? (total(group.health) - total(after)) / fighter.start : 0
      // (Blessé, son héros la mène encore : son Esprit compte.)
      const leaderId = getArmy(side.state, fighter.army)?.hero ?? null
      const leader = leaderId === null ? undefined : getHero(side.state, leaderId)
      const steadiness = leader ? heroSteadiness(leader) : 0
      updated.morale = moraleAfter(morale[s], lostShare, s === 0 && surrounded, false, steadiness)
      if (played.heroFell) updated.morale = Math.max(0, updated.morale - HERO_FALL_MORALE)
      played.morale = Math.round(updated.morale)
      if (updated.morale <= 0 && !allyFallen(updated)) {
        played.routed = true
        updated.routed = true
        routed.add(s)
      }
    }
    side.fighter = updated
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
  const room = carryCapacity(attacker, survivors, army.hero) - loadSize(army.load)
  const plunder = outcome === 'victory' ? warPlunder(defender, room) : {}
  const guards = city.siege?.guards ?? 0
  const cityLost = fallenOf(city, defenders.troops)
  return {
    attack: {
      ...attackResult(own, outcome, survivors),
      defenders: {
        troops: { ...city.sent },
        lost: cityLost,
        hero: null,
        dragon: city.dragon !== null,
        guards,
        guardsLost: guards - defenders.guards,
      },
      plunder,
    },
    defense: {
      outcome: sides[1].left ?? 'victory',
      lost: cityLost,
      mana: keepMana(city.mana, castersIn(defenders.troops)),
      guards,
      guardsLost: guards - defenders.guards,
      dragonFought: city.dragon !== null,
      dragonFell: city.dragon !== null && city.dragon.health <= 1e-9,
      starving: city.starving,
      rounds: city.rounds,
      attackers: { troops: { ...own.sent }, lost: fallenOf(own, survivors), hero: army.hero, dragon: own.dragon !== null },
      plunder,
    },
  }
}

/** Ce que la bataille laisse à l'armée qui attaquait (sans ce qu'elle dit de l'autre camp). */
function attackResult(own: AllyFighter, outcome: Outcome, survivors: Army): Omit<WarResult, 'defenders' | 'plunder'> {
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
  const attackers: WarReport = { troops: { ...own.sent }, lost: fallenOf(own, survivors), hero: army.hero, dragon: own.dragon !== null }
  return {
    attack: {
      ...attackResult(own, outcome, survivors),
      defenders: {
        troops: listed.reduce((sum, entry) => addArmies(sum, entry.troops), emptyArmy()),
        lost: listed.reduce((sum, entry) => addArmies(sum, entry.lost), emptyArmy()),
        hero: listed[0]?.hero ?? null,
        dragon: listed.some((entry) => entry.dragon),
        armies: listed,
      },
      plunder: {},
    },
    defenses: defenders.map((side) => {
      const fighter = side.fighter
      const standing = allySurvivors(fighter).troops
      return {
        outcome: side.left ?? 'victory',
        survivors: standing,
        mana: keepMana(fighter.mana, castersIn(standing)),
        heroFought: fighter.hero !== null,
        heroFell: fighter.hero !== null && fighter.hero.health <= 1e-9,
        dragonFell: fighter.dragon !== null && fighter.dragon.health <= 1e-9,
        starving: fighter.starving,
        rounds: fighter.rounds,
        attackers,
      }
    }),
  }
}

/**
 * Une armée sort d'une bataille entre joueurs (l'assaillant, ou une armée d'une garnison) : ses morts et ses blessés
 * (à l'Hôpital de sa cité), l'expérience de son héros et de son dragon (blessés, ils se reposent), et son rapport, qui
 * nomme `foe`. Renvoie la partie, et ses survivants (bornés à ses troupes) avec ce qu'ont gagné son dragon.
 */
function afterWarBattle(
  state: GameState,
  army: FieldArmy,
  result: Pick<WarResult, 'outcome' | 'survivors' | 'heroFought' | 'heroFell' | 'dragonFell' | 'starving' | 'rounds'>,
  at: number,
  report: Pick<BattleReport, 'foe' | 'loot' | 'war' | 'post' | 'fate'>,
  missed: boolean,
): { state: GameState; survivors: Army; dragonGain: DragonGain | null } {
  const survivors = emptyArmy()
  const lost = emptyArmy()
  for (const id of UNIT_IDS) {
    survivors[id] = Math.max(0, Math.min(army.troops[id], result.survivors[id] ?? 0))
    lost[id] = army.troops[id] - survivors[id]
  }
  const hurt = woundFallen(state, lost)
  let next = hurt.state
  const xp = roundsXp(result.rounds)
  let dragonGain: DragonGain | null = null
  if (army.dragon && next.dragon && !missed) {
    const gained = dragonGains(next, xp, result.dragonFell || result.outcome === 'defeat', at)
    next = gained.state
    dragonGain = gained.gain
  }
  const hero = army.hero === null || missed ? undefined : getHero(next, army.hero)
  let heroGain: HeroGain | null = null
  if (hero) {
    // Tombé au combat, ou toute son armée tombée autour de lui : il se repose avant de se battre de nouveau.
    const wounded = result.heroFought && (result.heroFell || result.outcome === 'defeat')
    const after = gainXp(hero, xp)
    next = updateHero(next, wounded ? { ...after, restUntil: at + HERO_REST_SECONDS * SECOND } : after)
    heroGain = {
      hero: hero.id,
      xp,
      level: after.level,
      levelsGained: after.level - hero.level,
      ...(wounded ? { wounded: true as const } : {}),
    }
  }
  const written: BattleReport = {
    at,
    startedAt: at,
    army: army.id,
    foe: report.foe,
    foes: [report.foe],
    ambush: false,
    outcome: result.outcome,
    sent: { ...army.troops },
    lost,
    wounded: hurt.wounded,
    enemies: {},
    enemyLost: {},
    loot: { ...report.loot },
    starving: result.starving,
    rounds: result.rounds,
    hero: heroGain,
    siege: null,
    dragon: dragonGain,
    ...(result.outcome === 'retreat' ? { routed: true as const } : {}),
    ...(report.war ? { war: report.war } : {}),
    ...(report.post ? { post: report.post } : {}),
    ...(report.fate ? { fate: report.fate } : {}),
  }
  next = { ...next, reports: [written, ...next.reports].slice(0, MAX_REPORTS) }
  return { state: next, survivors, dragonGain }
}

/**
 * L'issue d'une attaque, pour l'armée qui attaquait, à l'heure de son arrivée (afterWarBattle). Contre une cité, elle
 * rentre ensuite avec son pillage ; contre un poste, elle reste où elle est (à fuir, elle rentre).
 */
function endWar(state: GameState, armyId: number, at: number): GameState {
  const army = getArmy(state, armyId)
  const war = army?.war
  const result = war?.result
  if (!army || !war || !result) return state
  const foe: Foe = war.post ? { type: 'post', ...copyPost(war.post) } : { type: 'player', ...war.target! }
  const after = afterWarBattle(
    state,
    army,
    result,
    at,
    { foe, loot: result.plunder, war: result.defenders, ...(result.fate ? { fate: result.fate } : {}) },
    result.missed === true,
  )
  let next = after.state
  const survivors = after.survivors
  if (result.outcome === 'victory' && !result.missed) {
    const stats = next.stats
    next = { ...next, stats: { ...stats, victories: stats.victories + 1, citiesPlundered: stats.citiesPlundered + (war.post ? 0 : 1) } }
  }
  // Personne n'en revient : ses clefs retournent à leurs gardiens.
  if (armySize(survivors) === 0) return returnKeys(removeArmy(next, army.id), army.keys, at)
  // Contre un poste, l'armée reste sur place (pour combattre ensuite les gardiens d'un lieu saint, par exemple).
  const stays = war.post !== null && result.outcome !== 'retreat'
  const back = updateArmy(next, {
    ...army,
    troops: survivors,
    load: mergeLoot(army.load, result.plunder),
    // Blessé, le dragon quitte l'armée pour regagner son aire.
    dragon: army.dragon && !after.dragonGain?.wounded,
    mana: { points: keepMana(result.mana, castersIn(survivors)), at },
    position: { ...war.place },
    order: stays ? null : { type: 'city' },
    status: stays ? 'idle' : 'marching',
    war: null,
  })
  return wakeSpawns(back, at)
}

/**
 * L'issue d'une attaque, pour la cité attaquée, à l'heure de l'arrivée de l'assaillant : ses morts et ses blessés (à
 * l'Hôpital), le mana de ses lanceurs de sorts, l'expérience de son dragon (tombé, il se repose), son rapport ; pillée,
 * elle perd ce que l'assaillant emporte, et elle est à l'abri des autres joueurs pendant WAR_RESPITE_SECONDS.
 */
function defendWar(state: GameState, attackId: number, at: number): GameState {
  const attack = state.incoming.find((entry) => entry.id === attackId)
  const result = attack?.result
  if (!attack || !result) return state
  const lost = emptyArmy()
  const troops = { ...state.troops }
  for (const id of UNIT_IDS) {
    lost[id] = Math.max(0, Math.min(state.troops[id], result.lost[id] ?? 0))
    troops[id] -= lost[id]
  }
  const hurt = woundFallen(state, lost)
  const resources = { ...state.resources }
  for (const id of RESOURCE_IDS) resources[id] = Math.max(0, resources[id] - (result.plunder[id] ?? 0))
  let next: GameState = {
    ...hurt.state,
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
  const siege: SiegeReport = { guards: result.guards, guardsLost: result.guardsLost, healed: emptyArmy(), plunder: { ...result.plunder } }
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
    wounded: hurt.wounded,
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
  if (result.outcome === 'victory') {
    next = { ...next, stats: { ...next.stats, victories: next.stats.victories + 1, attacksRepelled: next.stats.attacksRepelled + 1 } }
  }
  // Pillée, la cité est à l'abri des autres joueurs un moment.
  if (result.outcome === 'defeat') next = { ...next, shieldUntil: Math.max(next.shieldUntil, at + WAR_RESPITE_SECONDS * SECOND) }
  return next
}

/**
 * L'issue d'une attaque, pour une armée de la garnison du poste attaqué, à l'heure de l'arrivée de l'assaillant
 * (afterWarBattle). Victorieuse (ou sans vainqueur), elle garde le poste ; à fuir, elle rentre à la cité.
 */
function defendPost(state: GameState, armyId: number, attackId: number, at: number): GameState {
  const army = getArmy(state, armyId)
  const posting = army?.post
  const defense = posting?.defenses.find((entry) => entry.id === attackId)
  if (!army || !posting || !defense) return state
  const result = defense.result
  const after = afterWarBattle(
    state,
    army,
    result,
    at,
    { foe: { type: 'player', ...defense.attacker }, loot: {}, war: result.attackers, post: copyPost(posting) },
    false,
  )
  let next = after.state
  const survivors = after.survivors
  if (result.outcome === 'victory') {
    const stats = next.stats
    next = { ...next, stats: { ...stats, victories: stats.victories + 1, attacksRepelled: stats.attacksRepelled + 1 } }
  }
  if (armySize(survivors) === 0) return returnKeys(removeArmy(next, army.id), army.keys, at)
  const kept: FieldArmy = {
    ...army,
    troops: survivors,
    dragon: army.dragon && !after.dragonGain?.wounded,
    mana: { points: keepMana(result.mana, castersIn(survivors)), at },
    post: { ...posting, defenses: posting.defenses.filter((entry) => entry.id !== attackId) },
  }
  if (result.outcome !== 'retreat') return updateArmy(next, kept)
  // En fuite, elle quitte son poste et rentre.
  return wakeSpawns(updateArmy(next, { ...kept, post: null, position: { ...posting.place }, order: { type: 'city' }, status: 'marching' }), at)
}

/** Le poste est perdu pour cette armée (tombé, démoli, repris, ou sa guilde quittée) : elle rentre, d'où elle est. */
function leavePost(state: GameState, armyId: number, at: number): GameState {
  const army = getArmy(state, armyId)
  if (!army?.post) return state
  const position = armyPosition(army, at)
  return wakeSpawns(updateArmy(state, { ...army, post: null, position, order: { type: 'city' }, status: 'marching' }), at)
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
    mana: manaNow(army.mana, castersIn(army.troops), army.war?.arriveAt ?? army.mana.at),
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
    armies: state.armies.map((army) => (army.war?.id === attackId ? { ...army, war: { ...army.war, result } } : army)),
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

// --- Les éclaireurs et la brume de guerre ---
//
// La grande carte est sous la brume (fog.ts), sauf autour de la cité et là où ses armées et ses éclaireurs sont passés.
// Les éclaireurs partent du Relais des éclaireurs : les bandes les laissent passer, et leur place se lit à l'heure,
// comme une marche de guerre. Ils explorent un endroit (la brume s'y lève, et sur leur chemin), ou ils espionnent la
// cité d'un autre joueur, ou le poste d'une autre guilde. En ligne, le serveur note l'espionnage ; à l'arrivée de
// l'éclaireur, il regarde la cité (ou la garnison) telle qu'elle est, et écrit ce qu'il a vu dans la partie de celui
// qui l'a envoyé (withSpyResult), qui l'apprend à l'heure exacte ; le joueur espionné en est prévenu (withSpotted).

/** Les éclaireurs du Relais : un au niveau 1, puis un de plus tous les SCOUT_LEVEL_STEP niveaux ; aucun sans Relais. */
export function scoutCount(state: GameState): number {
  const level = state.levels.scoutRelay
  return level < 1 ? 0 : 1 + Math.floor((level - 1) / SCOUT_LEVEL_STEP)
}

/** Les éclaireurs au Relais, prêts à partir. */
export function freeScouts(state: GameState): number {
  return Math.max(0, scoutCount(state) - state.scouts.length)
}

/** La vitesse des éclaireurs, en unités de carte par seconde : chaque niveau du Relais au-dessus du premier les accélère. */
export function scoutSpeed(state: GameState): number {
  return SCOUT_SPEED * (1 + SCOUT_SPEED_PER_LEVEL * Math.max(0, state.levels.scoutRelay - 1))
}

/** Où se trouve un éclaireur à l'instant `at` : sur son chemin à l'aller, puis sur le même chemin au retour. */
export function scoutPosition(scout: Scout, at: number): Point {
  if (at <= scout.arriveAt) return warPosition(scout, at)
  const back = scout.returnAt - scout.arriveAt
  const share = back > 0 ? Math.min(1, (at - scout.arriveAt) / back) : 1
  return walk(scout.route, routeLength(scout.route) * (1 - share))
}

/**
 * La brume telle qu'elle est à l'instant `at` : celle de la partie, plus le chemin que ses éclaireurs en route ont déjà
 * parcouru (leur arrivée l'y inscrira pour de bon, avec l'endroit qu'ils explorent).
 */
export function exploredAt(state: GameState, at: number): string {
  let explored = state.explored
  for (const scout of state.scouts) {
    if (!scout.arrived) explored = revealRoute(explored, scout.route, SCOUT_SIGHT, warWalked(scout, at))
  }
  return explored
}

/** Cette place est-elle explorée à l'instant `at` ? Sinon, ni une armée ni un éclaireur ne peuvent la viser (une cité, un poste). */
export function checkExplored(state: GameState, place: Point, at: number): Check {
  if (isExplored(exploredAt(state, at), place)) return { ok: true }
  return { ok: false, reason: 'Cet endroit est encore sous la brume : explore-le d’abord' }
}

/** Un éclaireur peut-il partir ? Il faut le Relais, et un éclaireur qui ne soit pas déjà dehors. */
function checkScoutReady(state: GameState): Check {
  if (state.levels.scoutRelay < 1) return { ok: false, reason: 'Construis d’abord le Relais des éclaireurs' }
  if (freeScouts(state) > 0) return { ok: true }
  const count = scoutCount(state)
  return { ok: false, reason: count === 1 ? 'Ton éclaireur est déjà dehors' : `Tes ${count} éclaireurs sont déjà dehors` }
}

/** Un éclaireur peut-il aller explorer cet endroit ? Comme une armée, il contourne les montagnes. */
export function checkScout(state: GameState, place: Point): Check {
  const ready = checkScoutReady(state)
  if (!ready.ok) return ready
  const inside = place.x >= 0 && place.x <= WORLD.width && place.y >= 0 && place.y <= WORLD.height
  if (!inside) return { ok: false, reason: 'Cet endroit est hors de la carte' }
  if (insideAny(place, WALLS)) return { ok: false, reason: 'Aucun éclaireur ne peut franchir ces montagnes' }
  if (distance(place, state.city) < 1) return { ok: false, reason: 'C’est ta propre cité' }
  if (!routeBetween(state, state.city, place)) {
    return { ok: false, reason: 'Aucun chemin n’y mène : la porte d’un grand campement est fermée' }
  }
  return { ok: true }
}

/** Un éclaireur part explorer cet endroit. */
export function sendScout(state: GameState, place: Point, now: number): GameState {
  const current = advance(state, now)
  const check = checkScout(current, place)
  if (!check.ok) throw new Error(check.reason)
  return scoutLeaves(current, { type: 'point' }, null, place, now)
}

/** Peut-on espionner d'autres joueurs ? Il faut le Château des attaques : avant, on n'espionne pas, et on n'est pas espionné. */
export function checkSpyReady(state: GameState): Check {
  if (state.levels.castle < SPY_CASTLE_LEVEL) {
    return { ok: false, reason: `Il faut le Château niveau ${SPY_CASTLE_LEVEL} pour espionner un autre joueur` }
  }
  return checkScoutReady(state)
}

/** Un éclaireur peut-il aller espionner cette place (la cité d'un autre joueur, un poste) ? */
export function checkSpy(state: GameState, place: Point): Check {
  const ready = checkSpyReady(state)
  if (!ready.ok) return ready
  const route = warRoute(state, state.city, place)
  return typeof route === 'string' ? { ok: false, reason: route } : { ok: true }
}

/** Cette cité peut-elle être espionnée ? Comme pour les attaques, son Château doit avoir atteint SPY_CASTLE_LEVEL. */
export function checkSpyTarget(state: GameState): Check {
  if (state.levels.castle < SPY_CASTLE_LEVEL) {
    return { ok: false, reason: `Cette cité est encore à l’abri : son Château n’a pas atteint le niveau ${SPY_CASTLE_LEVEL}` }
  }
  return { ok: true }
}

/** Un espionnage que le serveur vient de noter : son numéro, la cité ou le poste que l'éclaireur va voir, et sa place. */
export interface SpyOrder {
  id: number
  target: Exclude<ScoutTarget, { type: 'point' }>
  place: Point
}

/** Un éclaireur part espionner la cité d'un autre joueur, ou le poste d'une autre guilde (le serveur a noté l'espionnage). */
export function startSpying(state: GameState, order: SpyOrder, now: number): GameState {
  const current = advance(state, now)
  const check = checkSpy(current, order.place)
  if (!check.ok) throw new Error(check.reason)
  return scoutLeaves(current, copyScoutTarget(order.target), order.id, order.place, now)
}

function copyScoutTarget(target: ScoutTarget): ScoutTarget {
  return target.type === 'post' ? { type: 'post', ...copyPost(target) } : { ...target }
}

/** Un éclaireur quitte le Relais vers cette place : il y arrive au milieu d'une seconde du monde, et rentre en autant de temps. */
function scoutLeaves(state: GameState, target: ScoutTarget, spy: number | null, place: Point, now: number): GameState {
  const route = routeBetween(state, state.city, place)
  if (!route) throw new Error('Aucun chemin n’y mène')
  const length = routeLength(route)
  const speed = scoutSpeed(state)
  const arriveAt = warArrival(now, length, speed)
  const scout: Scout = {
    id: state.nextId,
    target,
    spy,
    place: { ...place },
    route,
    departAt: now,
    arriveAt,
    arrived: false,
    returnAt: arriveAt + Math.round((length / speed) * SECOND),
    result: null,
  }
  return { ...state, scouts: [...state.scouts, scout], nextId: state.nextId + 1 }
}

/**
 * Un éclaireur arrive : la brume de son chemin se lève (et celle de l'endroit, s'il l'explore), et il écrit son
 * rapport : ce qu'il a vu en espionnant, ou les lieux saints et les grands campements qu'il a découverts.
 */
function scoutArrives(state: GameState, scoutId: number, at: number): GameState {
  const scout = state.scouts.find((entry) => entry.id === scoutId)
  if (!scout || scout.arrived) return state
  const before = state.explored
  let explored = revealRoute(before, scout.route, SCOUT_SIGHT)
  if (scout.target.type === 'point') explored = reveal(explored, scout.place, SCOUT_EXPLORE_RADIUS)
  const report: ScoutReport = {
    kind: 'scout',
    id: scout.id,
    at,
    target: copyScoutTarget(scout.target),
    place: { ...scout.place },
    result: scout.result,
    found: discovered(before, explored),
  }
  return {
    ...state,
    explored,
    scouts: state.scouts.map((entry) => (entry.id === scoutId ? { ...entry, arrived: true } : entry)),
    scoutReports: [report, ...state.scoutReports].slice(0, MAX_SCOUT_REPORTS),
    stats: { ...state.stats, scouted: state.stats.scouted + 1 },
  }
}

/** Les lieux saints et les grands campements sortis de la brume entre ces deux états de la brume. */
function discovered(before: string, after: string): { places: PlaceId[]; encampments: EncampmentId[] } {
  if (before === after) return { places: [], encampments: [] }
  const appears = (point: Point) => !isExplored(before, point) && isExplored(after, point)
  return {
    places: GEOGRAPHY.places.filter((place) => appears(place.position)).map((place) => place.id),
    encampments: ENCAMPMENTS.filter((def) => appears(def.center)).map((def) => def.id),
  }
}

/** Un éclaireur rentre au Relais : il peut repartir. */
function scoutReturns(state: GameState, scoutId: number): GameState {
  return { ...state, scouts: state.scouts.filter((entry) => entry.id !== scoutId) }
}

/** Un espion d'un autre joueur, à l'heure de son passage : il rejoint les rapports d'éclaireurs. */
function spotSpy(state: GameState, notice: SpyNotice): GameState {
  const report: ScoutReport = { kind: 'spied', id: notice.id, at: notice.at, spy: { ...notice.spy } }
  return {
    ...state,
    spotted: state.spotted.filter((entry) => entry.id !== notice.id),
    scoutReports: [report, ...state.scoutReports].slice(0, MAX_SCOUT_REPORTS),
  }
}

/** Ce qu'un éclaireur voit d'une cité, telle qu'elle est à l'instant `at` (le serveur l'a avancée jusque-là). */
export function spyCity(state: GameState, at: number): CitySpy {
  return {
    type: 'city',
    castle: state.levels.castle,
    troops: { ...state.troops },
    wounded: armySize(state.wounded),
    guards: wallGuards(state),
    walls: state.levels.walls,
    dragon: dragonAtHome(state, at) ? { level: dragonLevel(state), nature: state.dragon?.nature ?? null } : null,
    armiesOut: state.armies.length,
    plunder: warPlunder(state, Infinity),
    shieldUntil: state.shieldUntil > at ? state.shieldUntil : 0,
  }
}

/** Ce qu'un éclaireur voit d'un poste : sa garnison (le serveur la rassemble à son arrivée, comme pour une attaque), et ce qu'endure encore un fort. */
export function spyPost(garrison: GarrisonFighter[], hits: number | null): PostSpy {
  const armies: SpiedArmy[] = []
  for (const entry of garrison) {
    const army = getArmy(entry.state, entry.army)
    if (army) armies.push({ player: { ...entry.player }, troops: { ...army.troops }, hero: army.hero, dragon: army.dragon })
  }
  return { type: 'post', armies, hits }
}

/** Le serveur écrit ce qu'a vu un éclaireur dans la partie de celui qui l'a envoyé, telle qu'elle était enregistrée. */
export function withSpyResult(state: GameState, spyId: number, result: SpyResult): GameState {
  return {
    ...state,
    scouts: state.scouts.map((scout) => (scout.spy === spyId && !scout.arrived ? { ...scout, result } : scout)),
  }
}

/** Le serveur inscrit l'espion d'un autre joueur dans la partie de la cité espionnée, telle qu'elle était enregistrée. */
export function withSpotted(state: GameState, notice: SpyNotice): GameState {
  const spotted = [...state.spotted.filter((entry) => entry.id !== notice.id), notice]
  return { ...state, spotted: spotted.sort((a, b) => a.at - b.at || a.id - b.id) }
}

// --- Les gisements de ressources ---

/** Ce que contient un gisement neuf, selon sa ressource et son niveau. */
export function nodeAmount(resource: ResourceId, level: number): number {
  return Math.round(NODE_KINDS[resource].amount * NODE_GROWTH ** (level - 1))
}

/** Les gisements de cette zone d'activité. */
function nodesIn(state: GameState, area: ActivityArea): number {
  return state.nodes.filter((node) => distance(node.position, area.center) <= area.radius).length
}

/**
 * Les gisements trop loin du joueur disparaissent : ceux qui se trouvent hors de toute zone d'activité
 * (d'au moins ACTIVITY_MARGIN), sans qu'aucune armée ne les récolte ou ne s'y rende.
 */
function despawnNodes(state: GameState, areas: ActivityArea[]): GameState {
  const gone = state.nodes.filter((node) => !inActivity(areas, node.position, ACTIVITY_MARGIN) && !nodeGatherer(state, node.id))
  return gone.length === 0 ? state : { ...state, nodes: state.nodes.filter((node) => !gone.includes(node)) }
}

/**
 * Un nouveau gisement apparaît sur un endroit libre, tiré au sort, avec une ressource tirée au sort,
 * dans la zone d'activité qui a le plus de place (d'abord, ceux qui se sont trop éloignés du joueur
 * disparaissent). Tant qu'une zone a de la place, ou qu'une armée est dehors, un autre viendra plus tard.
 */
function spawnNode(state: GameState, at: number): GameState {
  const areas = activityAreas(state)
  let next = despawnNodes(state, areas)
  const current = next
  const freeIn = (area: ActivityArea) =>
    spotsIn(current, area, nodeSpotsNear).filter(
      (spot) => !current.nodes.some((node) => distance(node.position, spot) < 1) && !nearCampOf(current, spot),
    )
  const free =
    byRoom(areas, (area) => nodesIn(current, area), (area) => area.nodes)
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
    }
    next = { ...current, nodes: [...current.nodes, node], seed, nextId: current.nextId + 1 }
  }
  const room = areas.some((area) => area.nodes > nodesIn(next, area))
  return { ...next, nextNodeAt: room || fieldArmies(next).length > 0 ? at + NODE_SPAWN_SECONDS * SECOND : null }
}

function updateNode(state: GameState, node: ResourceNode): GameState {
  return { ...state, nodes: state.nodes.map((n) => (n.id === node.id ? node : n)) }
}

/**
 * Un gisement épuisé disparaît, et un autre viendra le remplacer (NODE_SPAWN_SECONDS plus tard, si les
 * zones d'activité étaient pleines).
 */
function removeNode(state: GameState, id: number, at: number): GameState {
  const full = activityAreas(state).every((area) => nodesIn(state, area) >= area.nodes)
  return {
    ...state,
    nodes: state.nodes.filter((node) => node.id !== id),
    nextNodeAt: full || state.nextNodeAt === null ? at + NODE_SPAWN_SECONDS * SECOND : state.nextNodeAt,
  }
}

// --- Les camps de monstres ---

/** Les camps de cette zone d'activité. */
function campsIn(state: GameState, area: ActivityArea): number {
  return state.camps.filter((camp) => distance(camp.position, area.center) <= area.radius).length
}

/** Un camp est-il trop près de cet endroit (à moins de CAMP_SPOT_CLEAR) pour y poser un repaire ou un gisement ? */
function nearCampOf(state: GameState, point: Point): boolean {
  return state.camps.some((camp) => distance(camp.position, point) < CAMP_SPOT_CLEAR)
}

/**
 * Un nouveau camp s'installe sur une place libre, tirée au sort, dans la zone d'activité qui a le plus de
 * place : jamais trop près d'un autre camp, du repaire d'une bande, d'un gisement ou d'une armée. Sa sorte
 * est celle du niveau de l'endroit, et il prend la force des monstres de la cité à cet instant
 * (campGrowth). Il reste ensuite jusqu'à ce qu'on le détruise, même loin du joueur. Tant qu'une zone a de
 * la place, ou qu'une armée est dehors, un autre viendra plus tard.
 */
function spawnCamp(state: GameState, at: number): GameState {
  const areas = activityAreas(state)
  let next = state
  const current = next
  const freeIn = (area: ActivityArea) =>
    spotsIn(current, area, campSpotsNear).filter(
      (spot) =>
        !nearCampOf(current, spot) &&
        current.bands.every((band) => band.encampment !== null || distance(band.home, spot) >= CAMP_SPOT_CLEAR) &&
        current.nodes.every((node) => distance(node.position, spot) >= CAMP_SPOT_CLEAR) &&
        fieldArmies(current).every((army) => distance(army.position, spot) >= CAMP_SPOT_CLEAR),
    )
  const free =
    byRoom(areas, (area) => campsIn(current, area), (area) => area.camps)
      .map(freeIn)
      .find((spots) => spots.length > 0) ?? []
  if (free.length > 0) {
    const { values, seed } = draws(current.seed, 1)
    const position = free[Math.floor(values[0] * free.length)]
    const camp: Camp = {
      id: `camp-${current.nextId}`,
      kind: campKindAt(position),
      position: { ...position },
      growth: campGrowth(current),
    }
    next = { ...current, camps: [...current.camps, camp], seed, nextId: current.nextId + 1 }
  }
  const room = areas.some((area) => area.camps > campsIn(next, area))
  return { ...next, nextCampAt: room || fieldArmies(next).length > 0 ? at + CAMP_SPAWN_SECONDS * SECOND : null }
}

/**
 * Un camp vaincu disparaît. Si les zones d'activité étaient pleines, un autre camp s'installera ailleurs,
 * CAMP_SPAWN_SECONDS plus tard.
 */
function removeCamp(state: GameState, id: CampId, at: number): GameState {
  const full = activityAreas(state).every((area) => campsIn(state, area) >= area.camps)
  return {
    ...state,
    camps: state.camps.filter((camp) => camp.id !== id),
    nextCampAt: full || state.nextCampAt === null ? at + CAMP_SPAWN_SECONDS * SECOND : state.nextCampAt,
  }
}

// --- La carte : distances et chemins en ligne droite ---

export function distance(a: Point, b: Point): number {
  // Math.sqrt donne exactement le même résultat sur tous les navigateurs (ce n'est pas le cas de Math.hypot).
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.sqrt(dx * dx + dy * dy)
}

/** Le point situé à la fraction `t` (de 0 à 1) du chemin de `from` à `to`. */
function along(from: Point, to: Point, t: number): Point {
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
}

/** La distance entre un point et le segment qui va de `a` à `b`. */
function distanceToSegment(point: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length2 = dx * dx + dy * dy
  const t = length2 === 0 ? 0 : Math.min(1, Math.max(0, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length2))
  return distance(point, along(a, b, t))
}

// --- Renvoi de troupes ---

export function checkDismiss(state: GameState, troops: Army): Check {
  if (siegeOf(state)) return { ok: false, reason: BESIEGED }
  return checkSelection(state, troops)
}

/** Renvoie des troupes chez elles : elles quittent l'armée et ne coûtent plus d'entretien. */
export function dismissTroops(state: GameState, troops: Army, now: number): GameState {
  const current = advance(state, now)
  const check = checkDismiss(current, troops)
  if (!check.ok) throw new Error(check.reason)

  const home = { ...current.troops }
  for (const id of UNIT_IDS) home[id] -= troops[id]
  return { ...current, troops: home }
}

// --- Le temps qui passe ---

interface PendingEvent {
  at: number
  apply: (state: GameState) => GameState
}

/**
 * Le prochain événement prévu : fin de chantier, de recherche, d'entraînement ou d'un sort,
 * apparition d'une bande, d'un gisement ou d'un camp, départ d'un raid ou son arrivée à la cité.
 */
function nextEvent(state: GameState): PendingEvent | null {
  const { constructions, research, spells, trainings, nextBandAt, nextNodeAt, nextCampAt, nextRaidAt } = state
  const events: PendingEvent[] = []
  for (const active of spells) {
    events.push({
      at: active.endsAt,
      apply: (s) => ({ ...s, spells: s.spells.filter((other) => other.spell !== active.spell) }),
    })
  }
  for (const construction of constructions) {
    events.push({ at: construction.endsAt, apply: (s) => finishConstruction(s, construction) })
  }
  // La guilde change, à l'heure prévue par le serveur : une entrée, un niveau de recherche, un départ.
  const guildChange = state.guildChanges[0]
  if (guildChange) {
    events.push({ at: guildChange.at, apply: (s) => ({ ...s, guild: guildChange.guild, guildChanges: s.guildChanges.slice(1) }) })
  }
  if (research) {
    const minutes = researchDuration(getTech(research.tech), research.targetLevel) / 60_000
    events.push({
      at: research.endsAt,
      apply: (s) =>
        recordActivity(
          { ...s, techs: { ...s.techs, [research.tech]: research.targetLevel }, research: null },
          'research',
          minutes,
          research.endsAt,
        ),
    })
  }
  for (const training of trainings) {
    const minutes = workMinutes(getUnit(training.unit).trainingSeconds * training.count)
    events.push({
      at: training.endsAt,
      apply: (s) =>
        recordActivity(
          {
            ...joinGarrison(s, armyOf({ [training.unit]: training.count }), training.endsAt),
            trainings: s.trainings.filter((t) => t.unit !== training.unit),
          },
          'train',
          minutes,
          training.endsAt,
        ),
    })
  }
  const healing = state.healing
  if (healing) {
    events.push({ at: healing.endsAt, apply: (s) => ({ ...joinGarrison(s, healing.troops, healing.endsAt), healing: null }) })
  }
  if (nextBandAt !== null) events.push({ at: nextBandAt, apply: (s) => spawnBand(s, nextBandAt) })
  if (nextNodeAt !== null) events.push({ at: nextNodeAt, apply: (s) => spawnNode(s, nextNodeAt) })
  if (nextCampAt !== null) events.push({ at: nextCampAt, apply: (s) => spawnCamp(s, nextCampAt) })
  if (nextRaidAt !== null) events.push({ at: nextRaidAt, apply: (s) => spawnRaid(s, nextRaidAt) })
  // Le grand assaut part à temps pour arriver à l'heure annoncée.
  const assaultLeaves = state.assaultAt - ASSAULT_MARCH
  events.push({ at: assaultLeaves, apply: (s) => launchAssault(s, assaultLeaves) })
  // Une invasion finie : ses envahisseurs s'en vont.
  const invasionEnd = invasionEndAt(state)
  if (invasionEnd !== null) events.push({ at: invasionEnd, apply: (s) => endInvasions(s, invasionEnd) })
  for (const def of ENCAMPMENTS) {
    const resetAt = state.encampments[def.id]?.resetAt
    if (resetAt !== undefined) events.push({ at: resetAt, apply: (s) => resetEncampment(s, def.id, resetAt) })
  }
  const hatchAt = state.dragon?.stage === 'hatching' ? state.dragon.hatchAt : null
  if (hatchAt !== null) {
    events.push({ at: hatchAt, apply: hatch })
  }
  // Les éclaireurs arrivent (un espionnage attend ce que le serveur a vu), puis rentrent au Relais.
  for (const scout of state.scouts) {
    if (!scout.arrived && (scout.spy === null || scout.result !== null)) {
      events.push({ at: scout.arriveAt, apply: (s) => scoutArrives(s, scout.id, scout.arriveAt) })
    }
    events.push({ at: scout.returnAt, apply: (s) => scoutReturns(s, scout.id) })
  }
  // Un espion d'un autre joueur, que le serveur a vu passer dans la cité.
  const notice = state.spotted[0]
  if (notice) events.push({ at: notice.at, apply: (s) => spotSpy(s, notice) })
  for (const band of state.bands) {
    const arrival = raidArrival(band)
    if (arrival !== null) events.push({ at: arrival, apply: (s) => startSiege(s, band.id, arrival) })
  }
  // Les batailles entre joueurs que le serveur a jouées, à l'heure de l'arrivée de l'assaillant : après tout ce qui
  // arrive au même instant (elles viennent en dernier), et entre elles dans l'ordre de leurs numéros, comme le serveur
  // les a jouées.
  // Les garnisons aussi ; et une armée que le serveur rappelle de son poste (tombé, démoli, repris, ou sa guilde
  // quittée) rentre à l'heure dite, après les batailles du même instant.
  const wars: (PendingEvent & { id: number })[] = []
  for (const army of state.armies) {
    const war = army.war
    if (war?.result) wars.push({ at: war.arriveAt, id: war.id, apply: (s) => endWar(s, army.id, war.arriveAt) })
    for (const defense of army.post?.defenses ?? []) {
      wars.push({ at: defense.at, id: defense.id, apply: (s) => defendPost(s, army.id, defense.id, defense.at) })
    }
    const leaveAt = army.post?.leaveAt ?? null
    if (leaveAt !== null) wars.push({ at: leaveAt, id: Number.MAX_SAFE_INTEGER, apply: (s) => leavePost(s, army.id, leaveAt) })
  }
  for (const attack of state.incoming) {
    if (attack.result) wars.push({ at: attack.arriveAt, id: attack.id, apply: (s) => defendWar(s, attack.id, attack.arriveAt) })
  }
  events.push(...wars.sort((a, b) => a.at - b.at || a.id - b.id))
  // À la même heure, le premier de la liste passe d'abord.
  return events.reduce<PendingEvent | null>((first, e) => (!first || e.at < first.at ? e : first), null)
}

/**
 * Un chantier se termine. Quand le Château atteint RAID_CASTLE_LEVEL, la cité est assez riche
 * pour attirer les monstres : un premier raid se prépare.
 */
function finishConstruction(state: GameState, construction: Construction): GameState {
  const building = getBuilding(construction.building)
  const minutes = workMinutes(building.baseDurationSeconds * levelDuration(construction.targetLevel))
  const next: GameState = recordActivity(
    {
      ...state,
      levels: { ...state.levels, [construction.building]: construction.targetLevel },
      constructions: state.constructions.filter((c) => c.building !== construction.building),
    },
    'build',
    minutes,
    construction.endsAt,
  )
  const attracts = construction.building === 'castle' && construction.targetLevel >= RAID_CASTLE_LEVEL
  return attracts && next.nextRaidAt === null
    ? { ...next, nextRaidAt: construction.endsAt + RAID_FIRST_SECONDS * SECOND }
    : next
}

/** Le prochain pas du monde (toujours à une seconde ronde), ou null si rien ne peut s'y passer. */
function nextTick(state: GameState): number | null {
  if (worldIsQuiet(state)) return null
  return Math.max(state.tickedAt + TICK, Math.ceil(state.updatedAt / TICK) * TICK)
}

/**
 * Fait avancer la partie jusqu'à l'instant `now` : les ressources s'accumulent, chaque événement
 * prévu (chantier, recherche, entraînement, apparition d'une bande ou d'un gisement, raid) arrive
 * à son heure, et tant que des armées sont dehors ou que la cité est assiégée, le monde avance
 * seconde par seconde (marches, batailles, récoltes, patrouilles). Tout cela même si personne ne regardait : c'est ce qui
 * permet au royaume de vivre hors connexion. Les secondes du monde tombent toujours aux mêmes
 * heures : avancer d'un coup ou seconde par seconde donne exactement le même résultat.
 */
export function advance(state: GameState, now: number): GameState {
  if (now <= state.updatedAt) return state
  return settle(state, now)
}

/** Joue tout ce qui arrive jusqu'à l'instant `now` (lui compris), puis la production jusque-là. */
function settle(state: GameState, now: number): GameState {
  let current = state
  let sameInstant = 0
  for (;;) {
    const event = nextEvent(current)
    const tick = nextTick(current)
    const at = Math.min(event?.at ?? Infinity, tick ?? Infinity)
    // Une heure qui n'est pas un nombre (une partie abîmée) ferait tourner la boucle sans fin.
    if (Number.isNaN(at)) throw new Error('Une heure de la partie n’est pas un nombre')
    if (at > now) break
    const before = current.updatedAt
    // On produit avec l'état actuel jusqu'à l'événement (ou le pas du monde), puis on l'applique.
    current = accrue(current, at)
    current = event && event.at === at ? event.apply(current) : worldTick(current, at)
    // Garde-fou : une erreur dans les règles ne doit jamais faire tourner le jeu en boucle.
    sameInstant = at === before ? sameInstant + 1 : 0
    if (sameInstant > 10_000) throw new Error('Trop d’événements au même instant')
  }
  return accrue(current, now)
}

/**
 * Ajoute la production gagnée (moins l'entretien) entre `state.updatedAt` et `until`. Les réserves n'ont
 * pas de limite.
 */
function accrue(state: GameState, until: number): GameState {
  const hours = Math.max(0, until - state.updatedAt) / HOUR
  const rates = netPerHour(state)
  const resources = { ...state.resources }
  for (const id of RESOURCE_IDS) {
    // Les réserves ne descendent jamais sous zéro. Quand la nourriture manque, les troupes ont faim (isStarving).
    resources[id] = Math.max(0, resources[id] + rates[id] * hours)
  }
  return { ...state, resources, updatedAt: Math.max(state.updatedAt, until) }
}
