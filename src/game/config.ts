// Tous les chiffres du jeu sont réunis ici.
// Pour équilibrer le jeu (coûts, durées, production, combats), c'est ce fichier qu'on modifie.

// --- Ressources ---

export type ResourceId = 'food' | 'wood' | 'stone' | 'gold' | 'mana'
export type Resources = Record<ResourceId, number>

export const RESOURCE_IDS: ResourceId[] = ['food', 'wood', 'stone', 'gold', 'mana']

// Les icônes sont provisoires : elles seront remplacées par de vraies images.
export const RESOURCES: Record<ResourceId, { name: string; icon: string }> = {
  food: { name: 'Nourriture', icon: '🌾' },
  wood: { name: 'Bois', icon: '🪵' },
  stone: { name: 'Pierre', icon: '🪨' },
  gold: { name: 'Or', icon: '🪙' },
  mana: { name: 'Mana', icon: '🔮' },
}

// --- Races ---

export type RaceId = 'humans' | 'elves' | 'dwarves' | 'orcs'

export interface RaceDef {
  id: RaceId
  name: string
  style: string
  description: string
  /** Les bonus, tels qu'ils sont affichés au joueur. */
  bonuses: string[]
  /** Bonus de production par ressource : 0.1 = +10 %. */
  productionBonus: Partial<Resources>
  /** 0.1 = constructions 10 % plus rapides. */
  constructionSpeedBonus: number
  /** 0.1 = entraînement des troupes 10 % plus rapide. */
  trainingSpeedBonus: number
}

export const RACES: RaceDef[] = [
  {
    id: 'humans',
    name: 'Humains',
    style: 'Polyvalents',
    description: 'Bâtisseurs infatigables, ils prospèrent partout où ils posent une pierre.',
    bonuses: ['Constructions 10 % plus rapides'],
    productionBonus: {},
    constructionSpeedBonus: 0.1,
    trainingSpeedBonus: 0,
  },
  {
    id: 'elves',
    name: 'Elfes',
    style: 'Magie et archerie',
    description: 'Gardiens des forêts anciennes, ils puisent leur force dans la mana.',
    bonuses: ['+10 % de bois', '+10 % de mana'],
    productionBonus: { wood: 0.1, mana: 0.1 },
    constructionSpeedBonus: 0,
    trainingSpeedBonus: 0,
  },
  {
    id: 'dwarves',
    name: 'Nains',
    style: 'Défense et artisanat',
    description: 'Maîtres des profondeurs, ils taillent la roche et forgent l’or.',
    bonuses: ['+10 % de pierre', '+10 % d’or'],
    productionBonus: { stone: 0.1, gold: 0.1 },
    constructionSpeedBonus: 0,
    trainingSpeedBonus: 0,
  },
  {
    id: 'orcs',
    name: 'Orcs',
    style: 'Force brute et nombre',
    description: 'Une horde affamée que rien n’arrête.',
    bonuses: ['+10 % de nourriture', 'Entraînement 10 % plus rapide'],
    productionBonus: { food: 0.1 },
    constructionSpeedBonus: 0,
    trainingSpeedBonus: 0.1,
  },
]

// --- Bâtiments ---

export type BuildingId =
  | 'castle'
  | 'farm'
  | 'sawmill'
  | 'quarry'
  | 'goldMine'
  | 'manaWell'
  | 'barracks'
  | 'academy'
  | 'mageTower'
  | 'walls'
  | 'dragonRoost'
  | 'warehouse'
  | 'hospital'
  | 'guildHall'
  | 'scoutRelay'
  | 'forge'

export interface BuildingDef {
  id: BuildingId
  name: string
  icon: string
  description: string
  /** Ressource produite (bâtiments de production uniquement). */
  produces?: ResourceId
  /** Production par heure au niveau 1. */
  baseProductionPerHour?: number
  /** Niveau du Château à atteindre avant de pouvoir construire ce bâtiment. */
  unlockedAtCastleLevel: number
  /** Coût du niveau 1 (voir levelScale et COST_POWER pour les suivants). */
  baseCost: Partial<Resources>
  /** Durée du niveau 1, en secondes. Le niveau L dure L ^ DURATION_POWER fois plus. */
  baseDurationSeconds: number
  /** Un niveau maximum plus bas que MAX_LEVEL, quand les niveaux suivants ne changeraient plus rien. */
  maxLevel?: number
}

export const BUILDINGS: BuildingDef[] = [
  {
    id: 'castle',
    name: 'Château',
    icon: '🏰',
    description: 'Le cœur de ta cité. Aucun bâtiment ne peut dépasser son niveau.',
    unlockedAtCastleLevel: 0,
    baseCost: { food: 150, wood: 200, stone: 150, gold: 60, mana: 30 },
    baseDurationSeconds: 10,
  },
  {
    id: 'farm',
    name: 'Ferme',
    icon: '🌾',
    description: 'Nourrit ta population et tes troupes.',
    produces: 'food',
    baseProductionPerHour: 1800,
    unlockedAtCastleLevel: 1,
    baseCost: { wood: 50, stone: 30 },
    baseDurationSeconds: 3,
  },
  {
    id: 'sawmill',
    name: 'Scierie',
    icon: '🪵',
    description: 'Le bois entre dans presque toutes les constructions.',
    produces: 'wood',
    baseProductionPerHour: 1800,
    unlockedAtCastleLevel: 1,
    baseCost: { food: 50, stone: 30 },
    baseDurationSeconds: 3,
  },
  {
    id: 'quarry',
    name: 'Carrière',
    icon: '🪨',
    description: 'La pierre des bâtiments solides et, plus tard, des remparts.',
    produces: 'stone',
    baseProductionPerHour: 1500,
    unlockedAtCastleLevel: 1,
    baseCost: { food: 50, wood: 40 },
    baseDurationSeconds: 3,
  },
  {
    id: 'goldMine',
    name: 'Mine d’or',
    icon: '🪙',
    description: 'L’or paie le Château, les cavaliers et les mages.',
    produces: 'gold',
    baseProductionPerHour: 900,
    unlockedAtCastleLevel: 1,
    baseCost: { food: 60, wood: 80, stone: 40 },
    baseDurationSeconds: 4,
  },
  {
    id: 'manaWell',
    name: 'Puits de mana',
    icon: '🔮',
    description: 'Une source de magie pure, pour le Château et les mages.',
    produces: 'mana',
    baseProductionPerHour: 600,
    unlockedAtCastleLevel: 2,
    baseCost: { wood: 100, stone: 100, gold: 40 },
    baseDurationSeconds: 5,
  },
  {
    id: 'barracks',
    name: 'Caserne',
    icon: '⚔️',
    description: 'Entraîne tes troupes. Chaque niveau débloque des troupes et accélère l’entraînement.',
    unlockedAtCastleLevel: 2,
    baseCost: { food: 120, wood: 160, stone: 100 },
    baseDurationSeconds: 6,
  },
  {
    id: 'academy',
    name: 'Académie',
    icon: '📜',
    description: 'Tes savants y mènent les recherches. Chaque niveau en débloque de nouvelles.',
    unlockedAtCastleLevel: 3,
    baseCost: { food: 250, wood: 300, stone: 250, gold: 120, mana: 40 },
    baseDurationSeconds: 12,
  },
  {
    id: 'mageTower',
    name: 'Tour des mages',
    icon: '🪄',
    description:
      'Tes mages y lancent des sorts : contre du mana, un bienfait de plusieurs dizaines de minutes, ou une défense pour toute une nuit d’absence. Chaque niveau en débloque au moins un nouveau.',
    unlockedAtCastleLevel: 4,
    baseCost: { wood: 300, stone: 400, gold: 200, mana: 150 },
    baseDurationSeconds: 15,
    // Son dernier sort se débloque au niveau 7 : au-delà, rien ne changerait.
    maxLevel: 7,
  },
  {
    id: 'walls',
    name: 'Remparts',
    icon: '🧱',
    description: 'La cité s’y défend contre les raids : des gardes y veillent, et tes troupes s’y battent mieux.',
    unlockedAtCastleLevel: 3,
    baseCost: { wood: 200, stone: 350, gold: 60 },
    baseDurationSeconds: 10,
  },
  {
    id: 'dragonRoost',
    name: 'Aire du dragon',
    icon: '🌋',
    description: 'Un œuf de dragon y éclôt, et le dragon y vit. Le dragon ne dépasse jamais le niveau de son aire.',
    unlockedAtCastleLevel: 6,
    baseCost: { wood: 900, stone: 1200, gold: 500, mana: 300 },
    baseDurationSeconds: 30,
    // Le dragon ne dépasse pas le niveau 10 (DRAGON_MAX_LEVEL) : l'aire non plus.
    maxLevel: 10,
  },
  {
    id: 'warehouse',
    name: 'Entrepôt',
    icon: '📦',
    description: 'Une part de tes réserves y est à l’abri des pillards : un raid ne peut pas l’emporter. Chaque niveau protège davantage.',
    unlockedAtCastleLevel: 1,
    baseCost: { wood: 120, stone: 100 },
    baseDurationSeconds: 4,
  },
  {
    id: 'hospital',
    name: 'Hôpital',
    icon: '🏥',
    description:
      'Les troupes tombées au combat ne sont que blessées : rentrées à la cité, elles y attendent qu’on les soigne. Chaque niveau ajoute des lits, et soigne plus de blessés à la fois.',
    unlockedAtCastleLevel: 3,
    baseCost: { food: 150, wood: 200, stone: 150, gold: 50 },
    baseDurationSeconds: 8,
  },
  {
    id: 'guildHall',
    name: 'Maison de la guilde',
    icon: '🏛️',
    description:
      'Ne sert qu’en guilde : chaque niveau donne une aide de plus à chacune de tes demandes d’entraide, et renforce ce que t’apportent les recherches de ta guilde.',
    // Le niveau du Château qu'il faut pour fonder une guilde (GUILD_CASTLE_LEVEL).
    unlockedAtCastleLevel: 3,
    baseCost: { wood: 250, stone: 250, gold: 120 },
    baseDurationSeconds: 8,
    maxLevel: 20,
  },
  {
    id: 'scoutRelay',
    name: 'Relais des éclaireurs',
    icon: '🔭',
    description:
      'Tes éclaireurs en partent pour dissiper la brume de la grande carte, ou pour espionner la cité d’un autre joueur ou le poste d’une autre guilde. Un éclaireur de plus tous les 5 niveaux, et chaque niveau les rend plus rapides.',
    unlockedAtCastleLevel: 2,
    baseCost: { food: 100, wood: 150, stone: 80, gold: 40 },
    baseDurationSeconds: 5,
    // Son cinquième éclaireur arrive au niveau 21 : au-delà, seule leur vitesse grandirait encore un peu.
    maxLevel: 25,
  },
  {
    id: 'forge',
    name: 'Forge',
    icon: '⚒️',
    description:
      'Tes forgerons y fabriquent des armes et des armures pour chaque famille de troupes, avec le savoir-faire de ton peuple. Chaque rang de troupes la demande aussi, avec la Caserne.',
    unlockedAtCastleLevel: 4,
    baseCost: { food: 60, wood: 100, stone: 140, gold: 30 },
    baseDurationSeconds: 3,
    // La dernière pièce se fabrique au niveau 49 (GEAR_LEVEL_STEP) : au-delà, rien ne changerait.
    maxLevel: 49,
  },
]

// La progression se compte en mois, puis en années : cinquante niveaux. Les coûts, la production et
// la place des réserves grandissent comme ((niveau + LEVEL_OFFSET) / (1 + LEVEL_OFFSET)) ^ puissance :
// doucement au début, puis sans s'emballer (une croissance exponentielle exploserait sur 50 niveaux).
// Les durées, elles, grandissent comme niveau ^ DURATION_POWER : quelques secondes au début, des
// semaines vers la fin.

/** Niveau maximum des bâtiments. */
export const MAX_LEVEL = 50
/** Le décalage qui adoucit les premiers niveaux (voir levelScale). */
export const LEVEL_OFFSET = 4
/** Les coûts, et la place des réserves qui doit les contenir. */
export const COST_POWER = 3.3
/** Les durées des chantiers et des recherches : niveau ^ DURATION_POWER fois celle du niveau 1. */
export const DURATION_POWER = 3.4
/** La production des bâtiments, et les lits de l'hôpital (qui suivent le nombre de troupes). */
export const PRODUCTION_POWER = 2

// Les réserves n'ont pas de limite. L'Entrepôt met une part de chacune à l'abri des pillards (voir
// PROTECTED_BASE).

// L'hôpital : personne ne meurt au combat (dehors, pendant un siège ou dans un piège). Les troupes tombées sont
// blessées : elles suivent leur armée jusqu'à la cité, et l'hôpital les soigne contre des ressources et du temps, pour moins
// cher qu'un entraînement. Chaque lit soigne un blessé à la fois : plus il y en a, plus tout le monde guérit vite.
/** Les lits de l'hôpital au niveau 1 ; ils grandissent comme la production (levelScale, PRODUCTION_POWER). */
export const HOSPITAL_BEDS_BASE = 50
/** Soigner une troupe coûte cette part de son entraînement… */
export const HEAL_COST_SHARE = 0.3
/** …et occupe un lit ce nombre de fois le temps d'entraînement de sa troupe de base (un Guerrier : 12 s)… */
export const HEAL_TIME_PER_TRAINING = 4
/** …multiplié par ceci à chaque rang : l'hôpital gagne des lits bien plus vite que les troupes ne gagnent des rangs. */
export const HEAL_RANK_TIME = 3
/** Des blessés d'une même troupe entrés à moins de cette part de leur temps de lit d'intervalle guérissent ensemble, avec les premiers. */
export const HEAL_JOIN_SHARE = 0.1
/** Ce que les soins automatiques peuvent laisser de côté : ces parts de ce que l'Entrepôt met à l'abri, pour chaque ressource. */
export const HEAL_RESERVES = [0, 0.25, 0.5, 1]

// Les soins en campagne (camping.ts). Avant de partir, une armée emporte des bandages et des provisions ; arrêtée, elle monte
// un petit campement où ses blessés se relèvent peu à peu. C'est plus cher qu'à l'hôpital, mais l'armée reprend la route.
/** Ce que coûtent un bandage et une ration. Ce qui reste au retour est rendu. */
export const BANDAGE_COST: Partial<Record<ResourceId, number>> = { food: 5, wood: 15 }
export const RATION_COST: Partial<Record<ResourceId, number>> = { food: 10 }
/** Le temps entre deux tournées de soins. */
export const REST_ROUND_SECONDS = 60

/** Le campement de repos d'un peuple. Une réserve « pour toute l'armée » suffit toujours à la relever entière. */
export interface RestStyle {
  name: string
  icon: string
  /** En une phrase, pour le joueur : ce qu'il a de mieux, et ce qu'il coûte. */
  motto: string
  /** Le temps de le monter, en secondes. */
  setup: number
  /** La part de l'armée (ses blessés compris) qui se relève à chaque tournée, au plus. */
  share: number
  /** Les rations qu'il faut par soldat pour relever toute une armée. */
  appetite: number
  /** La plus grande réserve qu'on emporte : 1 pour toute l'armée. */
  kit: number
  /** Tant qu'elle porte plus de bandages que pour toute l'armée, elle transporte moins de butin (0.2 : 20 % de moins). */
  burden: number
  /** Ses lanceurs de sorts y retrouvent leur mana plus vite (1 : deux fois plus). */
  mana: number
  /** Attaquée dans son campement monté, elle a ces points d'armure de plus pour toute la bataille. */
  defense: number
}

const PLAIN_REST = { setup: 60, share: 0.05, appetite: 1, kit: 1, burden: 0, mana: 0, defense: 0 }

export const REST_STYLES: Record<RaceId, RestStyle> = {
  humans: {
    ...PLAIN_REST,
    name: 'Longue campagne',
    icon: '🎒',
    motto: 'Ils peuvent emporter de quoi se relever une fois et demie, mais ce surplus leur laisse moins de place pour le butin',
    kit: 1.5,
    burden: 0.2,
  },
  elves: {
    ...PLAIN_REST,
    name: 'Clairière',
    icon: '🌿',
    motto: 'Leur mana y revient deux fois plus vite, mais leurs blessés se relèvent plus lentement',
    share: 0.04,
    mana: 1,
  },
  dwarves: {
    ...PLAIN_REST,
    name: 'Camp retranché',
    icon: '🧱',
    motto: 'Attaqués dans leur camp, ils sont mieux protégés, mais ils mettent trois fois plus de temps à le monter',
    setup: 180,
    defense: 15,
  },
  orcs: {
    ...PLAIN_REST,
    name: 'Festin',
    icon: '🍖',
    motto: 'Leurs blessés se relèvent plus vite, mais ils mangent deux fois plus de provisions',
    share: 0.075,
    appetite: 2,
  },
}
/** Un seul chantier à la fois au début : un second s'ouvre à ce niveau du Château. */
export const SECOND_CONSTRUCTION_CASTLE_LEVEL = 5

// --- Les paliers ---
// Tous les 10 niveaux, une évolution majeure marque la différence. Les troupes gagnent un rang (de I à
// V), qui s'ouvre par une grande recherche de l'Académie, puis s'entraîne à la Caserne ; un nouveau
// cercle de recherches s'ouvre à l'Académie ; et les monstres grandissent. Le Château ne passe pas un
// palier (les niveaux 11, 21, 31 et 41) sans la grande recherche de son rang.

/** Le nombre de rangs de chaque troupe, et de cercles de recherches. */
export const MAX_RANK = 5
/** Un rang (et un cercle) tous les 10 niveaux : le rang II s'ouvre au niveau 10, le III au 20… */
export const RANK_STEP = 10
/** Les chiffres romains des rangs et des cercles. */
export const RANK_NUMERALS = ['I', 'II', 'III', 'IV', 'V']
/** Chaque rang au-dessus du premier multiplie l'attaque, la vie et les soins d'une troupe… */
export const RANK_STRENGTH = 2
/** … son coût et sa durée d'entraînement (un peu moins que sa force : un rang plus haut rapporte plus)… */
export const RANK_COST = 1.8
/** … et son entretien et sa charge. */
export const RANK_UPKEEP = 1.5
/**
 * Dans les cercles suivants, chaque niveau d'une recherche demande deux niveaux d'Académie de plus
 * (Forge II : Académie 10, 12, 14, 16 puis 18), et coûte et dure comme ce niveau d'Académie.
 */
export const CIRCLE_LEVEL_STEP = 2

// --- Sorts ---
// La Tour des mages lance des sorts : contre du mana, un bienfait pour toute la cité, ou pour
// toutes les armées, pendant plusieurs dizaines de minutes ; ou une défense qui veille sur la cité
// toute une nuit. Un même sort ne se lance pas deux fois à la fois.
// Les premiers sont à tous ; les suivants n'appartiennent qu'à un peuple (SpellDef.race) : chacun en a un pour sa cité
// (Tour niveau 3) et un pour ses armées (niveau 6), et aura un grand sort, lancé sur la carte (niveau 10).

export type SpellId =
  | 'harvest'
  | 'growth'
  | 'fury'
  | 'tailwind'
  | 'stoneskin'
  | 'aegis'
  | 'mist'
  | 'corvee'
  | 'oath'
  | 'sylvanSong'
  | 'mistwalk'
  | 'golem'
  | 'deepVein'
  | 'warFeast'
  | 'warDrums'

/** Ce que fait un sort tant qu'il agit : 0.25 veut dire +25 %. */
export type SpellEffect =
  | { kind: 'production'; resources: ResourceId[]; amount: number }
  | { kind: 'attack'; amount: number }
  /** La vie des troupes, pour les batailles qui commencent pendant le sort. */
  | { kind: 'health'; amount: number }
  /** Temps de marche en moins. */
  | { kind: 'marchSpeed'; amount: number }
  /** La vie des défenseurs de la cité (troupes, gardes, dragon), pour les sièges qui commencent pendant le sort. */
  | { kind: 'siegeHealth'; amount: number }
  /** Aucun raid ne part vers la cité tant que le sort agit (ceux qui marchent déjà arrivent quand même). */
  | { kind: 'noRaids' }
  /** Aussitôt lancé : chaque chantier en cours avance de cette part de sa durée, entre `min` et `max` (en secondes). */
  | { kind: 'works'; share: number; min: number; max: number }
  /** Le moral des armées ne descend pas sous ce seuil (de 0, la déroute, à MORALE_MAX). */
  | { kind: 'morale'; floor: number }
  /**
   * Un gisement d'une de ces ressources (tirée au sort) pousse près de la cité, pour elle seule, et se fane à la fin du
   * sort. Il contient ce que la cité en produit pendant tant d'heures.
   */
  | { kind: 'node'; resources: ResourceId[]; hours: number }
  /** Les autres joueurs ne voient plus tes armées dehors (voir ArmyTrace.hiddenUntil). */
  | { kind: 'veil' }
  /** Un golem de pierre (GOLEM) défend la cité, dans les sièges qui commencent pendant le sort. */
  | { kind: 'golem' }
  /** Les armées récoltent plus vite (`amount`), et rapportent cette part de plus, du même gisement (`yield`). */
  | { kind: 'gather'; amount: number; yield: number }
  /** Les troupes s'entraînent `speed` fois plus vite. */
  | { kind: 'training'; speed: number }
  /** Chaque victoire d'une armée, pendant le sort, ajoute `perVictory` à l'attaque de toutes, jusqu'à `max`. */
  | { kind: 'drums'; perVictory: number; max: number }

export interface SpellDef {
  id: SpellId
  /** Le seul peuple qui le connaît (absent : tous). */
  race?: RaceId
  name: string
  icon: string
  /** Son effet, tel qu'il est affiché au joueur. */
  description: string
  effect: SpellEffect
  /** Niveau de la Tour des mages nécessaire pour le lancer. */
  towerLevel: number
  cost: Partial<Resources>
  /** 0 : il agit d'un coup, et rien ne dure. */
  durationSeconds: number
  /** Un sort de défense, fait pour durer pendant que le joueur est absent (une nuit). */
  absence?: true
  /** Une fois le sort fini, le temps qu'il faut avant de pouvoir le relancer (rien : tout de suite). */
  rechargeSeconds?: number
}

/** Les sorts de la Tour des mages durent plusieurs dizaines de minutes ; ceux de défense, toute une nuit. */
const MINUTE = 60
const HOUR = 60 * MINUTE

export const SPELLS: SpellDef[] = [
  {
    id: 'harvest',
    name: 'Moisson abondante',
    icon: '🌾',
    description: '+25 % de nourriture',
    effect: { kind: 'production', resources: ['food'], amount: 0.25 },
    towerLevel: 1,
    cost: { mana: 180 },
    durationSeconds: 40 * MINUTE,
  },
  {
    id: 'growth',
    name: 'Sève vive',
    icon: '🌳',
    description: '+25 % de bois et de pierre',
    effect: { kind: 'production', resources: ['wood', 'stone'], amount: 0.25 },
    towerLevel: 2,
    cost: { mana: 300 },
    durationSeconds: 40 * MINUTE,
  },
  {
    id: 'fury',
    name: 'Fureur guerrière',
    icon: '🗡️',
    description: '+15 % d’attaque pour toutes tes armées',
    effect: { kind: 'attack', amount: 0.15 },
    towerLevel: 3,
    cost: { mana: 600 },
    durationSeconds: 30 * MINUTE,
  },
  {
    id: 'tailwind',
    name: 'Vent porteur',
    icon: '🌬️',
    description: '−20 % de temps de marche pour toutes tes armées',
    effect: { kind: 'marchSpeed', amount: 0.2 },
    towerLevel: 4,
    cost: { mana: 600 },
    durationSeconds: 30 * MINUTE,
  },
  {
    id: 'stoneskin',
    name: 'Peau de pierre',
    icon: '🗿',
    description: '+15 % de vie pour tes troupes, dans les batailles qui commencent',
    effect: { kind: 'health', amount: 0.15 },
    towerLevel: 5,
    cost: { mana: 800 },
    durationSeconds: 30 * MINUTE,
  },
  // Pour les absences : on les lance avant de partir, ils veillent toute la nuit.
  {
    id: 'aegis',
    name: 'Égide des remparts',
    icon: '🛡️',
    description: '+30 % de vie pour les défenseurs de la cité (troupes, gardes, dragon) pendant les sièges',
    effect: { kind: 'siegeHealth', amount: 0.3 },
    towerLevel: 6,
    cost: { mana: 1500 },
    durationSeconds: 8 * HOUR,
    absence: true,
  },
  {
    id: 'mist',
    name: 'Brume d’oubli',
    icon: '🌫️',
    description:
      'Une brume cache la cité : aucun raid ne part l’attaquer (ceux déjà en marche arrivent quand même). Dissipée, elle met 16 h à se reformer',
    effect: { kind: 'noRaids' },
    towerLevel: 7,
    cost: { mana: 2500, gold: 500 },
    durationSeconds: 8 * HOUR,
    absence: true,
    // Une nuit par jour, pas tout le temps : sinon les raids disparaîtraient du jeu.
    rechargeSeconds: 16 * HOUR,
  },
  // Les sorts des Humains.
  {
    id: 'corvee',
    race: 'humans',
    name: 'Corvée royale',
    icon: '🏗️',
    description: 'Tous tes chantiers avancent d’un coup de 10 % de leur durée (15 min au moins, 45 min au plus)',
    effect: { kind: 'works', share: 0.1, min: 15 * MINUTE, max: 45 * MINUTE },
    towerLevel: 3,
    cost: { mana: 300 },
    durationSeconds: 0,
    rechargeSeconds: 6 * HOUR,
  },
  {
    id: 'oath',
    race: 'humans',
    name: 'Serment du roi',
    icon: '👑',
    description: 'Le moral de tes armées ne descend plus sous 50 : elles ne faiblissent pas, et ne fuient jamais',
    effect: { kind: 'morale', floor: 50 },
    towerLevel: 6,
    cost: { mana: 500 },
    durationSeconds: 30 * MINUTE,
  },
  // Ceux des Elfes.
  {
    id: 'sylvanSong',
    race: 'elves',
    name: 'Chant de la sylve',
    icon: '🌱',
    description:
      'Un gisement de bois ou de mana pousse près de ta cité, pour toi seul : une heure de ta production. Il se fane à la fin du sort, qui met 4 h à revenir',
    effect: { kind: 'node', resources: ['wood', 'mana'], hours: 1 },
    towerLevel: 3,
    cost: { mana: 400 },
    durationSeconds: 4 * HOUR,
    rechargeSeconds: 4 * HOUR,
  },
  {
    id: 'mistwalk',
    race: 'elves',
    name: 'Pas de brume',
    icon: '👣',
    description:
      'Les autres joueurs ne voient plus tes armées dehors, et ne peuvent pas se lancer à leur poursuite. Qui tu attaques est toujours prévenu',
    effect: { kind: 'veil' },
    towerLevel: 6,
    cost: { mana: 600 },
    durationSeconds: HOUR,
  },
  // Ceux des Nains.
  {
    id: 'golem',
    race: 'dwarves',
    name: 'Golem de garde',
    icon: '🗿',
    description: 'Un géant de pierre se bat aux portes de ta cité, contre les raids et les autres joueurs, entier à chaque siège',
    effect: { kind: 'golem' },
    towerLevel: 3,
    cost: { mana: 900 },
    durationSeconds: 8 * HOUR,
    absence: true,
  },
  {
    id: 'deepVein',
    race: 'dwarves',
    name: 'Veine mère',
    icon: '⛏️',
    description: 'Tes armées récoltent 30 % plus vite, et rapportent 10 % de plus de chaque gisement',
    effect: { kind: 'gather', amount: 0.3, yield: 0.1 },
    towerLevel: 6,
    cost: { mana: 600 },
    durationSeconds: 30 * MINUTE,
  },
  // Et ceux des Orcs.
  {
    id: 'warFeast',
    race: 'orcs',
    name: 'Festin de guerre',
    icon: '🍖',
    description: 'Tes troupes s’entraînent trois fois plus vite',
    effect: { kind: 'training', speed: 3 },
    towerLevel: 3,
    cost: { mana: 150, food: 1500 },
    durationSeconds: 30 * MINUTE,
  },
  {
    id: 'warDrums',
    race: 'orcs',
    name: 'Tambours de guerre',
    icon: '🥁',
    description: 'Chaque victoire d’une de tes armées donne +5 % d’attaque à toutes, jusqu’à +25 %, tant que les tambours battent',
    effect: { kind: 'drums', perVictory: 0.05, max: 0.25 },
    towerLevel: 6,
    cost: { mana: 600 },
    durationSeconds: 30 * MINUTE,
  },
]

/** Un gisement qu'un sort fait pousser reste à cette distance, au moins, de ceux qui existent et des places des gisements communs. */
export const SPROUT_CLEAR = 60

// --- Recherches ---

/** Les domaines du premier cercle qui reviennent, plus puissants, dans chacun des cercles suivants. */
export type CircleDomain = 'agriculture' | 'tools' | 'alchemy' | 'forge' | 'armor' | 'stewardship' | 'leadership'

export type TechId =
  | 'agriculture'
  | 'tools'
  | 'forge'
  | 'command'
  | 'alchemy'
  | 'armor'
  | 'masonry'
  | 'forcedMarch'
  | 'stewardship'
  | 'leadership'
  // Les cercles suivants : les mêmes domaines (Forge II, `forge2`…), et quelques recherches nouvelles.
  | `${CircleDomain}${2 | 3 | 4 | 5}`
  | 'masonry2'
  | 'medicine'
  | 'drill'
  | 'logistics'
  | 'prospecting'
  | 'herbalism'
  | 'fortification'
  | 'vaults'
  | 'command2'
  // Les grandes recherches qui ouvrent un rang de troupes (`rank2` : le rang II).
  | `rank${2 | 3 | 4 | 5}`

/** Ce que rapporte chaque niveau d'une recherche. */
export type TechEffect =
  | { kind: 'production'; resources: ResourceId[]; perLevel: number }
  | { kind: 'attack'; perLevel: number }
  | { kind: 'health'; perLevel: number }
  | { kind: 'armies'; perLevel: number }
  /** Commandement : des troupes en plus dans chaque armée (voir HeroDef.command). */
  | { kind: 'command'; perLevel: number }
  | { kind: 'marchSpeed'; perLevel: number }
  | { kind: 'constructionSpeed'; perLevel: number }
  /** Lits en plus à l'hôpital. */
  | { kind: 'beds'; perLevel: number }
  /** Entraînement (et soins) plus rapides. */
  | { kind: 'training'; perLevel: number }
  /** Charge en plus pour chaque troupe : le butin et la récolte. */
  | { kind: 'load'; perLevel: number }
  /** Récolte plus rapide sur les gisements. */
  | { kind: 'gather'; perLevel: number }
  /** Soins en plus pour les soigneurs, à chaque sort. */
  | { kind: 'heal'; perLevel: number }
  /** Gardes en plus sur les Remparts. */
  | { kind: 'guards'; perLevel: number }
  /** Réserves en plus à l'abri des pillards (voir PROTECTED_BASE). */
  | { kind: 'protected'; perLevel: number }
  /** Une grande recherche : elle ouvre ce rang de troupes, et le palier du Château qui va avec. */
  | { kind: 'rank'; rank: number }

export interface TechDef {
  id: TechId
  name: string
  icon: string
  /** L'effet d'un niveau, tel qu'il est affiché au joueur. */
  description: string
  effect: TechEffect
  maxLevel: number
  /** Son cercle, de 1 à MAX_RANK : le premier, puis un nouveau tous les RANK_STEP niveaux d'Académie. */
  circle: number
  /** Niveau d'Académie nécessaire pour commencer cette recherche. */
  unlockedAtAcademyLevel: number
  /** Une grande recherche demande aussi ces bâtiments, à ce niveau : la Caserne et la Forge (RANK_BUILDINGS). */
  buildings?: Partial<Record<BuildingId, number>>
  /** Coût du niveau 1 (voir levelScale et COST_POWER pour les suivants). */
  baseCost: Partial<Resources>
  /** Durée du niveau 1, en secondes. Le niveau L dure L ^ DURATION_POWER fois plus. */
  baseDurationSeconds: number
}

// Le premier cercle : une recherche ne peut pas dépasser le niveau de l'Académie.
const FIRST_CIRCLE: Omit<TechDef, 'circle'>[] = [
  {
    id: 'agriculture',
    name: 'Agriculture',
    icon: '🌱',
    description: '+10 % de nourriture par niveau',
    effect: { kind: 'production', resources: ['food'], perLevel: 0.1 },
    maxLevel: 5,
    unlockedAtAcademyLevel: 1,
    baseCost: { wood: 150, stone: 100, gold: 50 },
    baseDurationSeconds: 20,
  },
  {
    id: 'tools',
    name: 'Outils de qualité',
    icon: '🪓',
    description: '+10 % de bois et de pierre par niveau',
    effect: { kind: 'production', resources: ['wood', 'stone'], perLevel: 0.1 },
    maxLevel: 5,
    unlockedAtAcademyLevel: 1,
    baseCost: { food: 150, gold: 60 },
    baseDurationSeconds: 20,
  },
  {
    id: 'forge',
    name: 'Maniement des armes',
    icon: '🗡️',
    description: '+4 % d’attaque pour toutes les troupes, par niveau',
    effect: { kind: 'attack', perLevel: 0.04 },
    maxLevel: 5,
    unlockedAtAcademyLevel: 1,
    baseCost: { wood: 200, stone: 150, gold: 80 },
    baseDurationSeconds: 25,
  },
  {
    id: 'command',
    name: 'État-major',
    icon: '🚩',
    description: '+1 armée dehors en même temps, par niveau',
    effect: { kind: 'armies', perLevel: 1 },
    maxLevel: 2,
    unlockedAtAcademyLevel: 1,
    baseCost: { food: 400, wood: 300, gold: 150 },
    baseDurationSeconds: 40,
  },
  {
    id: 'alchemy',
    name: 'Alchimie',
    icon: '⚗️',
    description: '+10 % d’or et de mana par niveau',
    effect: { kind: 'production', resources: ['gold', 'mana'], perLevel: 0.1 },
    maxLevel: 5,
    unlockedAtAcademyLevel: 2,
    baseCost: { food: 200, wood: 200, mana: 40 },
    baseDurationSeconds: 30,
  },
  {
    id: 'armor',
    name: 'Endurance',
    icon: '💪',
    description: '+4 % de vie pour toutes les troupes, par niveau',
    effect: { kind: 'health', perLevel: 0.04 },
    maxLevel: 5,
    unlockedAtAcademyLevel: 2,
    baseCost: { stone: 200, gold: 100 },
    baseDurationSeconds: 25,
  },
  {
    id: 'masonry',
    name: 'Maçonnerie',
    icon: '🧱',
    description: '−5 % de durée de construction par niveau',
    effect: { kind: 'constructionSpeed', perLevel: 0.05 },
    maxLevel: 5,
    unlockedAtAcademyLevel: 2,
    baseCost: { wood: 250, stone: 250, gold: 60 },
    baseDurationSeconds: 25,
  },
  {
    id: 'forcedMarch',
    name: 'Marche forcée',
    icon: '🥾',
    description: '−10 % de temps de marche par niveau',
    effect: { kind: 'marchSpeed', perLevel: 0.1 },
    maxLevel: 3,
    unlockedAtAcademyLevel: 3,
    baseCost: { food: 300, gold: 120 },
    baseDurationSeconds: 30,
  },
  {
    id: 'stewardship',
    name: 'Intendance',
    icon: '🧮',
    description: '+10 % de réserves à l’abri des pillards, par niveau',
    effect: { kind: 'protected', perLevel: 0.1 },
    maxLevel: 5,
    unlockedAtAcademyLevel: 2,
    baseCost: { wood: 200, stone: 200, gold: 60 },
    baseDurationSeconds: 25,
  },
  {
    id: 'leadership',
    name: 'Autorité',
    icon: '📣',
    description: '+5 % de commandement par niveau : plus de troupes dans chaque armée',
    effect: { kind: 'command', perLevel: 0.05 },
    maxLevel: 5,
    unlockedAtAcademyLevel: 2,
    baseCost: { food: 250, wood: 150, gold: 100 },
    baseDurationSeconds: 25,
  },
]

// Les cercles suivants s'ouvrent tous les RANK_STEP niveaux d'Académie. Chaque niveau y demande
// CIRCLE_LEVEL_STEP niveaux d'Académie de plus, et coûte et dure comme ce niveau-là : des heures au
// deuxième cercle, des semaines au cinquième. Faire le tour de tous les cercles prend des années.

/** La durée d'un niveau 1 dans les cercles suivants, en secondes (avant la croissance des durées). */
const CIRCLE_DURATION_SECONDS = 3

/** Ce que rapporte un niveau de chaque domaine du premier cercle, du deuxième cercle au cinquième. */
const CIRCLE_POWER: Record<CircleDomain, number[]> = {
  agriculture: [0.12, 0.14, 0.16, 0.18],
  tools: [0.12, 0.14, 0.16, 0.18],
  alchemy: [0.12, 0.14, 0.16, 0.18],
  forge: [0.05, 0.06, 0.07, 0.08],
  armor: [0.05, 0.06, 0.07, 0.08],
  stewardship: [0.12, 0.14, 0.16, 0.18],
  leadership: [0.05, 0.05, 0.05, 0.05],
}

/** Le niveau d'Académie où s'ouvre ce cercle (le premier s'ouvre avec l'Académie). */
function circleStart(circle: number): number {
  return Math.max(1, RANK_STEP * (circle - 1))
}

/** Une recherche d'un cercle suivant, de la même famille qu'une autre : seuls son effet et ses durées changent. */
function circleTech(base: Omit<TechDef, 'circle'>, circle: number, id: TechId, perLevel: number): TechDef {
  const percent = `${Math.round(perLevel * 100)} %`
  return {
    ...base,
    id,
    name: `${base.name} ${RANK_NUMERALS[circle - 1]}`,
    description: base.description.replace(/\d+ %/, percent),
    effect: { ...base.effect, perLevel } as TechEffect,
    circle,
    unlockedAtAcademyLevel: circleStart(circle),
    baseDurationSeconds: CIRCLE_DURATION_SECONDS,
  }
}

function firstCircle(id: TechId): Omit<TechDef, 'circle'> {
  const tech = FIRST_CIRCLE.find((t) => t.id === id)
  if (!tech) throw new Error(`Recherche inconnue : ${id}`)
  return tech
}

/** Les sept domaines qui reviennent, à ce cercle. */
function domains(circle: number): TechDef[] {
  return (Object.keys(CIRCLE_POWER) as CircleDomain[]).map((domain) =>
    circleTech(firstCircle(domain), circle, `${domain}${circle}` as TechId, CIRCLE_POWER[domain][circle - 2]),
  )
}

/** Une recherche nouvelle d'un cercle suivant. */
function newTech(circle: number, tech: Omit<TechDef, 'circle' | 'unlockedAtAcademyLevel' | 'baseDurationSeconds'>): TechDef {
  return { ...tech, circle, unlockedAtAcademyLevel: circleStart(circle), baseDurationSeconds: CIRCLE_DURATION_SECONDS }
}

/**
 * Les bâtiments que demande chaque grande recherche, en plus de l'Académie, au niveau de son palier : la Caserne fait
 * le nombre, la Forge la qualité, et un nouveau rang a besoin des deux.
 */
export const RANK_BUILDINGS: BuildingId[] = ['barracks', 'forge']

/**
 * La grande recherche d'un rang : elle demande l'Académie, la Caserne et la Forge au niveau du palier, ouvre
 * ce rang pour toutes les troupes, et laisse le Château passer le palier.
 */
function rankTech(rank: number, name: string): TechDef {
  const level = RANK_STEP * (rank - 1)
  return {
    id: `rank${rank}` as TechId,
    name,
    icon: '🎖️',
    description: `Ouvre le rang ${RANK_NUMERALS[rank - 1]} de toutes tes troupes, deux fois plus fortes. Demande la Caserne et la Forge au niveau ${level}. Sans elle, le Château ne dépasse pas le niveau ${level}`,
    effect: { kind: 'rank', rank },
    maxLevel: 1,
    circle: rank,
    unlockedAtAcademyLevel: level,
    buildings: Object.fromEntries(RANK_BUILDINGS.map((id) => [id, level])),
    baseCost: { food: 300, wood: 250, stone: 250, gold: 150, mana: 100 },
    baseDurationSeconds: 10,
  }
}

export const TECHS: TechDef[] = [
  ...FIRST_CIRCLE.map((tech) => ({ ...tech, circle: 1 })),
  // Le deuxième cercle (Académie 10).
  rankTech(2, 'Rang II : les vétérans'),
  ...domains(2),
  circleTech(firstCircle('masonry'), 2, 'masonry2', 0.03),
  newTech(2, {
    id: 'medicine',
    name: 'Médecine',
    icon: '🩺',
    description: '+10 % de lits à l’Hôpital, par niveau',
    effect: { kind: 'beds', perLevel: 0.1 },
    maxLevel: 5,
    baseCost: { food: 200, gold: 100, mana: 50 },
  }),
  newTech(2, {
    id: 'drill',
    name: 'Instruction',
    icon: '🎯',
    description: '−5 % de durée d’entraînement et de soins, par niveau',
    effect: { kind: 'training', perLevel: 0.05 },
    maxLevel: 5,
    baseCost: { food: 250, wood: 150, gold: 80 },
  }),
  // Le troisième cercle (Académie 20).
  rankTech(3, 'Rang III : les maîtres d’armes'),
  ...domains(3),
  newTech(3, {
    id: 'logistics',
    name: 'Logistique',
    icon: '🎒',
    description: '+10 % de charge pour toutes les troupes, par niveau',
    effect: { kind: 'load', perLevel: 0.1 },
    maxLevel: 5,
    baseCost: { food: 200, wood: 200, gold: 80 },
  }),
  newTech(3, {
    id: 'prospecting',
    name: 'Prospection',
    icon: '⛏️',
    description: '+10 % de vitesse de récolte sur les gisements, par niveau',
    effect: { kind: 'gather', perLevel: 0.1 },
    maxLevel: 5,
    baseCost: { wood: 200, stone: 200, gold: 80 },
  }),
  // Le quatrième cercle (Académie 30).
  rankTech(4, 'Rang IV : les champions'),
  ...domains(4),
  newTech(4, {
    id: 'herbalism',
    name: 'Herboristerie',
    icon: '🌼',
    description: '+10 % de soins pour les soigneurs, par niveau',
    effect: { kind: 'heal', perLevel: 0.1 },
    maxLevel: 5,
    baseCost: { food: 200, gold: 100, mana: 80 },
  }),
  newTech(4, {
    id: 'fortification',
    name: 'Fortification',
    icon: '🏯',
    description: '+10 % de gardes sur les Remparts, par niveau',
    effect: { kind: 'guards', perLevel: 0.1 },
    maxLevel: 5,
    baseCost: { wood: 200, stone: 300, gold: 80 },
  }),
  // Le cinquième cercle (Académie 40).
  rankTech(5, 'Rang V : les légendes'),
  ...domains(5),
  newTech(5, {
    id: 'vaults',
    name: 'Coffres-forts',
    icon: '🔐',
    description: '+10 % de réserves à l’abri des pillards, par niveau',
    effect: { kind: 'protected', perLevel: 0.1 },
    maxLevel: 5,
    baseCost: { stone: 300, gold: 150 },
  }),
  newTech(5, {
    ...firstCircle('command'),
    id: 'command2',
    name: 'État-major II',
    maxLevel: 1,
  }),
]

// --- Troupes ---

/** Les quatre familles de troupes, chacune avec ses forces et ses faiblesses. */
export type Family = 'warrior' | 'archer' | 'rider' | 'mage'
/**
 * Les troupes de base : une par famille, plus, pour chaque race, une troupe de combat et des soigneurs
 * qui lui sont propres. Chacune a MAX_RANK rangs : `warrior` est le rang I des Guerriers, `warrior2`
 * leur rang II (les Porte-boucliers)… jusqu'à `warrior5`.
 */
export type LineId = Family | 'paladin' | 'crossbowman' | 'wolfRider' | 'druid' | 'arcanist' | 'priest' | 'orcShaman' | 'runist'
/** Une troupe : une troupe de base (son rang I), ou l'un de ses rangs suivants. */
export type UnitId = LineId | `${LineId}${2 | 3 | 4 | 5}`
/** Un nombre de troupes pour chaque type de troupe. */
export type Army = Record<UnitId, number>

export interface UnitDef {
  id: UnitId
  name: string
  icon: string
  description: string
  /** La troupe de base dont elle est un rang, et ce rang (de 1 à MAX_RANK). */
  line: LineId
  rank: number
  /** La famille dont elle a les forces et les faiblesses. */
  family: Family
  /** Une troupe propre à une race : elle seule peut l'entraîner. */
  race?: RaceId
  attack: number
  health: number
  /** Famille à laquelle cette troupe inflige COUNTER_BONUS fois plus de dégâts. */
  strongAgainst: Family
  /** Coût d'une seule troupe. */
  cost: Partial<Resources>
  /** Durée d'entraînement d'une seule troupe, en secondes. */
  trainingSeconds: number
  /** Niveau de Caserne nécessaire pour l'entraîner (un rang suivant demande aussi sa grande recherche). */
  barracksLevel: number
  /** Entretien : nourriture mangée par heure par une troupe, dans la cité comme sur la carte. */
  upkeepPerHour: number
  /** Ressources qu'une troupe peut porter : le butin et la récolte rapportés à la cité. */
  load: number
  /**
   * Un soigneur : la vie qu'il rend à son armée quand il lance son sort, avant les Armures, le héros et
   * les sorts (qui la grandissent comme la vie des troupes). Il se bat à peine.
   */
  heal?: number
  /**
   * Un lanceur de sorts (les soigneurs, les Mages, les Arcanistes) : ce que coûte son sort, en points de
   * mana (il en a MANA_MAX au plein). Un soigneur ne soigne qu'en lançant son sort ; un mage frappe de
   * toute son attaque en le lançant, et de son bâton sinon (STAFF_ATTACK).
   */
  spellCost?: number
  /** Ses caractéristiques de combat qui diffèrent de celles de sa famille (FAMILY_STATS). */
  stats?: Partial<CombatStats>
}

/** Une troupe de base : son rang I, et les noms de ses rangs II à V. */
type LineDef = Omit<UnitDef, 'id' | 'line' | 'rank'> & { id: LineId; rankNames: [string, string, string, string] }

// --- Le mana des lanceurs de sorts ---
// Les soigneurs, les Mages, les Arcanistes et les monstres qui lancent des sorts ont des points de mana.
// À chaque manche où il en a assez, un lanceur lance son sort (et le paie) ; sinon il reprend son
// souffle. Il en récupère un peu à chaque manche, et, hors combat, il se repose : deux batailles
// d'affilée épuisent ses réserves.

/** Les points de mana d'un lanceur de sorts au plein. */
export const MANA_MAX = 100
/**
 * En bataille, un lanceur de sorts récupère ces points de mana à chaque manche (qu'il ait lancé son sort
 * ou non) : bien moins qu'un sort, si bien que sa réserve du début compte beaucoup.
 */
export const MANA_PER_ROUND = 5
/** Hors combat, il se repose : parti de zéro, il retrouve tout son mana en 20 minutes. */
export const MANA_REFILL_SECONDS = 20 * 60
/** Le sort d'un soigneur : frais, il soigne trois manches de suite, puis environ une manche sur six. */
export const HEAL_SPELL_COST = 30
/** Le sort d'un mage, ou d'un monstre qui lance des sorts : frais, il en lance six de suite, puis un toutes les quatre manches. */
export const ATTACK_SPELL_COST = 20
/** À court de mana, un mage (ou un monstre lanceur de sorts) frappe de son bâton : cette part de son attaque (0.25 = un quart). */
export const STAFF_ATTACK = 0.25

// --- Les caractéristiques de combat ---
// En plus de son attaque et de sa vie, chaque troupe, chaque monstre (et le dragon, et les gardes des
// Remparts) a des caractéristiques, celles de sa famille (FAMILY_STATS) sauf celles qu'il change
// (`stats`). Elles décident de qui frappe le premier dans une manche, des coups qui portent, de ceux
// qu'on évite, de ceux qui frappent double, et de ce qu'arrête l'armure. Le hasard s'en mêle (chance.ts).

export interface CombatStats {
  /** L'armure : elle réduit les coups physiques à ARMOR_SCALE / (ARMOR_SCALE + défense) (50 : un tiers en moins). */
  defense: number
  /** La résistance à la magie : elle réduit de même les sorts. */
  resistance: number
  /** Ses coups sont des sorts : ils traversent l'armure, mais pas la résistance. */
  magic: boolean
  /** Sa vitesse, de 1 (lent) à 3 (rapide) : dans une manche, les plus rapides frappent les premiers. */
  speed: number
  /** Sa précision : la part de ses coups qui portent (0.9 : neuf sur dix), avant l'esquive de la cible. */
  precision: number
  /** Son esquive : la part des coups portés contre lui qu'il évite. */
  dodge: number
  /** Ses coups critiques : la part de ses coups qui frappent CRITICAL_POWER fois plus fort. */
  critical: number
  /** Ses coups critiques frappent tant de fois plus fort (CRITICAL_POWER sans précision : les armes forgées des Orcs l'augmentent). */
  criticalPower?: number
  /** Ses coups percent l'armure : cette part de la défense de sa cible ne compte pas. */
  pierce?: number
  /** Il vole : les Guerriers et les Cavaliers ne l'atteignent qu'avec FLYING_PRECISION de leur précision. */
  flying?: boolean
  /** Il ne connaît pas la peur : son moral ne baisse jamais. */
  fearless?: boolean
  /** Il se régénère : à chaque manche, chacun de ceux qui sont encore debout retrouve cette part de sa vie. */
  regen?: number
  /** Ses coups empoisonnent : sa cible perd encore cette part des dégâts reçus à chacune des POISON_ROUNDS manches suivantes. */
  poison?: number
  /** Ses coups ne manquent jamais, et rien ne les esquive (la Volée d'argent d'un héros). */
  sure?: boolean
}

/** Les caractéristiques de chaque famille : les Guerriers en armure, les Archers et les Cavaliers rapides, les Mages qui frappent par la magie. */
export const FAMILY_STATS: Record<Family, CombatStats> = {
  warrior: { defense: 40, resistance: 10, magic: false, speed: 2, precision: 0.9, dodge: 0.05, critical: 0.05 },
  archer: { defense: 10, resistance: 15, magic: false, speed: 3, precision: 0.95, dodge: 0.1, critical: 0.12 },
  rider: { defense: 25, resistance: 5, magic: false, speed: 3, precision: 0.85, dodge: 0.15, critical: 0.08 },
  mage: { defense: 5, resistance: 40, magic: true, speed: 1, precision: 0.95, dodge: 0.05, critical: 0.1 },
}
/** L'armure et la résistance réduisent les coups à ARMOR_SCALE / (ARMOR_SCALE + armure). */
export const ARMOR_SCALE = 100
/** Un coup critique frappe 1,5 fois plus fort. */
export const CRITICAL_POWER = 1.5
/** Contre un monstre qui vole, les Guerriers et les Cavaliers n'ont que la moitié de leur précision. */
export const FLYING_PRECISION = 0.5
/** Le poison agit pendant trois manches. */
export const POISON_ROUNDS = 3

// Le moral : chaque combattant d'une mêlée (une armée, une bande, un raid) en a MORALE_MAX en y entrant.
// Ses pertes et l'encerclement l'entament ; une manche sans pertes lui en rend un peu. Ébranlé (sous
// MORALE_SHAKEN), il frappe moins fort ; à zéro, il fuit : une armée rentre à la cité avec ses
// survivants, une bande ou un raid s'enfuit (c'est une victoire). La cité, les camps (qui défendent
// leur repaire) et les chefs des grands campements ne fuient jamais, ni les monstres sans peur.
export const MORALE_MAX = 100
/**
 * Perdre en une manche une part de sa vie du début ôte cette part de moral, fois MORALE_LOSS (10 % :
 * 12,5 points) : sans autre malus, un combattant fuit quand il a perdu les quatre cinquièmes de sa vie.
 */
export const MORALE_LOSS = 125
/** Encerclé, un combattant perd encore ces points de moral à chaque manche. */
export const MORALE_ENCIRCLED = 6
/** Une manche sans pertes lui en rend ces points. */
export const MORALE_REGAIN = 4
/** Sous ce moral, il est ébranlé : il perd cette part de son attaque (0.2 : 20 %). */
export const MORALE_SHAKEN = 50
export const MORALE_SHAKEN_MALUS = 0.2

// Les forces et faiblesses forment un cycle :
// Guerriers > Cavaliers > Archers > Mages > Guerriers.
/**
 * Les soigneurs de chaque race (Prêtres, Chamans, Druides, Runistes) ont les mêmes chiffres : ils se
 * battent à peine, mais rendent de la vie à leur armée quand ils lancent leur sort (voir UnitDef.heal).
 */
const HEALER: Omit<LineDef, 'id' | 'name' | 'rankNames' | 'icon' | 'description' | 'race'> = {
  family: 'mage',
  attack: 4,
  health: 40,
  strongAgainst: 'warrior',
  cost: { food: 40, gold: 20, mana: 25 },
  trainingSeconds: 7,
  barracksLevel: 3,
  upkeepPerHour: 6,
  load: 10,
  heal: 4,
  spellCost: HEAL_SPELL_COST,
}

const LINES: LineDef[] = [
  {
    id: 'warrior',
    name: 'Guerriers',
    rankNames: ['Porte-boucliers', 'Lances de fer', 'Gardes d’acier', 'Remparts vivants'],
    icon: '🛡️',
    description: 'Solides et bon marché. Leurs lances brisent les charges.',
    family: 'warrior',
    attack: 10,
    health: 50,
    strongAgainst: 'rider',
    cost: { food: 30, wood: 10 },
    trainingSeconds: 3,
    barracksLevel: 1,
    upkeepPerHour: 4,
    load: 20,
  },
  {
    id: 'archer',
    name: 'Archers',
    rankNames: ['Arcs-longs', 'Flèches noires', 'Yeux-de-faucon', 'Archers de l’aube'],
    icon: '🏹',
    description: 'Ils tirent de loin et abattent les mages avant qu’ils n’incantent.',
    family: 'archer',
    attack: 14,
    health: 30,
    strongAgainst: 'mage',
    cost: { food: 25, wood: 25 },
    trainingSeconds: 3,
    barracksLevel: 1,
    upkeepPerHour: 4,
    load: 15,
  },
  {
    id: 'rider',
    name: 'Cavaliers',
    rankNames: ['Coursiers', 'Lances d’argent', 'Cuirassiers', 'Cavaliers du tonnerre'],
    icon: '🐎',
    description: 'Rapides et puissants, ils balaient les lignes d’archers.',
    family: 'rider',
    attack: 20,
    health: 60,
    strongAgainst: 'archer',
    cost: { food: 40, wood: 10, gold: 10 },
    trainingSeconds: 5,
    barracksLevel: 2,
    upkeepPerHour: 8,
    load: 30,
  },
  {
    id: 'mage',
    name: 'Mages',
    rankNames: ['Invocateurs', 'Sorciers des braises', 'Mages de guerre', 'Maîtres des arcanes'],
    icon: '🧙',
    description: 'Fragiles, mais leurs sorts traversent les armures. À court de mana, ils frappent de leur bâton.',
    family: 'mage',
    attack: 36,
    health: 25,
    strongAgainst: 'warrior',
    cost: { food: 30, gold: 10, mana: 20 },
    trainingSeconds: 6,
    barracksLevel: 3,
    upkeepPerHour: 6,
    load: 10,
    spellCost: ATTACK_SPELL_COST,
  },
  // Les troupes propres à chaque race : plus fortes que celles de leur famille, mais plus chères.
  {
    id: 'paladin',
    name: 'Paladins',
    rankNames: ['Paladins du serment', 'Lames bénies', 'Gardiens sacrés', 'Champions de lumière'],
    icon: '⚜️',
    description: 'Les chevaliers sacrés des Humains : lourdement armés, ils tiennent la ligne comme personne.',
    family: 'warrior',
    race: 'humans',
    attack: 16,
    health: 90,
    strongAgainst: 'rider',
    stats: { defense: 60, resistance: 25 },
    cost: { food: 60, wood: 20, gold: 20, mana: 5 },
    trainingSeconds: 6,
    barracksLevel: 4,
    upkeepPerHour: 7,
    load: 25,
  },
  {
    id: 'crossbowman',
    name: 'Arbalétriers nains',
    rankNames: ['Arbalètes de forge', 'Tireurs runiques', 'Balistiers', 'Foudres de la montagne'],
    icon: '⚙️',
    description: 'Leurs arbalètes à manivelle percent les armures et abattent les mages de très loin.',
    family: 'archer',
    race: 'dwarves',
    attack: 22,
    health: 50,
    strongAgainst: 'mage',
    stats: { defense: 25, pierce: 0.5 },
    cost: { food: 40, wood: 40, stone: 20, gold: 10 },
    trainingSeconds: 6,
    barracksLevel: 4,
    upkeepPerHour: 6,
    load: 25,
  },
  {
    id: 'wolfRider',
    name: 'Chevaucheurs de loups',
    rankNames: ['Chevaucheurs sauvages', 'Hurleurs', 'Fléaux des plaines', 'Rois-loups'],
    icon: '🐾',
    description: 'Des orcs juchés sur des loups géants : ils fondent sur les archers avant qu’ils ne tirent.',
    family: 'rider',
    race: 'orcs',
    attack: 32,
    health: 95,
    strongAgainst: 'archer',
    stats: { dodge: 0.2, critical: 0.12 },
    cost: { food: 70, wood: 15, gold: 20 },
    trainingSeconds: 8,
    barracksLevel: 4,
    upkeepPerHour: 12,
    load: 30,
  },
  {
    id: 'druid',
    name: 'Druides',
    rankNames: ['Druides des sources', 'Gardiens des bosquets', 'Chantres de la sève', 'Druides anciens'],
    icon: '🌿',
    description: 'Les gardiens de la forêt elfique : pendant les batailles, leur sève et leurs chants referment les plaies de ton armée.',
    ...HEALER,
    race: 'elves',
  },
  {
    id: 'arcanist',
    name: 'Arcanistes',
    rankNames: ['Tisseurs de lumière', 'Mages astraux', 'Veilleurs des étoiles', 'Lumières anciennes'],
    icon: '💫',
    description: 'Des mages elfes qui tissent la lumière en traits brûlants : ils brisent les rangs des guerriers.',
    family: 'mage',
    race: 'elves',
    attack: 54,
    health: 45,
    strongAgainst: 'warrior',
    cost: { food: 45, wood: 20, gold: 15, mana: 35 },
    trainingSeconds: 9,
    barracksLevel: 4,
    upkeepPerHour: 8,
    load: 10,
    spellCost: ATTACK_SPELL_COST,
  },
  {
    id: 'priest',
    name: 'Prêtres',
    rankNames: ['Chapelains', 'Prieurs', 'Hauts-prêtres', 'Saints guérisseurs'],
    icon: '🕯️',
    description: 'Leurs prières referment les plaies de ton armée pendant les batailles.',
    ...HEALER,
    race: 'humans',
  },
  {
    id: 'orcShaman',
    name: 'Chamans',
    rankNames: ['Diseurs d’os', 'Voix des ancêtres', 'Chamans du sang', 'Grands chamans'],
    icon: '🪶',
    description: 'Leurs chants et leurs os sacrés remettent les orcs debout au cœur de la bataille.',
    ...HEALER,
    race: 'orcs',
  },
  {
    id: 'runist',
    name: 'Runistes',
    rankNames: ['Graveurs de runes', 'Maîtres des runes', 'Sages des profondeurs', 'Anciens des runes'],
    icon: '💠',
    description: 'Ils gravent des runes de guérison sur les armures et les boucliers de ton armée.',
    ...HEALER,
    race: 'dwarves',
  },
]

/**
 * Un rang d'une troupe de base. Chaque rang au-dessus du premier multiplie son attaque, sa vie et ses
 * soins par RANK_STRENGTH, son coût et sa durée d'entraînement par RANK_COST, son entretien et sa
 * charge par RANK_UPKEEP. Il s'entraîne à partir de la Caserne niveau RANK_STEP × (rang − 1).
 */
function rankOf(line: LineDef, rank: number): UnitDef {
  const { rankNames, ...base } = line
  if (rank === 1) return { ...base, line: line.id, rank }
  const grown = (value: number, factor: number) => value * factor ** (rank - 1)
  const cost: Partial<Resources> = {}
  for (const id of RESOURCE_IDS) {
    const each = line.cost[id]
    if (each) cost[id] = Math.round(grown(each, RANK_COST))
  }
  return {
    ...base,
    id: `${line.id}${rank}` as UnitId,
    name: rankNames[rank - 2],
    line: line.id,
    rank,
    attack: grown(line.attack, RANK_STRENGTH),
    health: grown(line.health, RANK_STRENGTH),
    ...(line.heal === undefined ? {} : { heal: grown(line.heal, RANK_STRENGTH) }),
    cost,
    trainingSeconds: Math.round(grown(line.trainingSeconds, RANK_COST) * 10) / 10,
    barracksLevel: RANK_STEP * (rank - 1),
    upkeepPerHour: Math.round(grown(line.upkeepPerHour, RANK_UPKEEP)),
    load: Math.round(grown(line.load, RANK_UPKEEP)),
  }
}

/** Toutes les troupes : les rangs de chaque troupe de base, à la suite (Guerriers, Porte-boucliers… puis Archers…). */
export const UNITS: UnitDef[] = LINES.flatMap((line) => Array.from({ length: MAX_RANK }, (_, i) => rankOf(line, i + 1)))

export const UNIT_IDS: UnitId[] = UNITS.map((unit) => unit.id)

// --- La Forge ---
// Elle fabrique des armes (l'attaque) et des armures (la vie), une pièce à la fois, pour toute une famille de
// troupes : toutes les troupes de la famille, de tous les rangs, en profitent, où qu'elles soient. Chaque peuple y
// met aussi son savoir-faire (SPECIALTIES), qui change sa façon de se battre.

/** Une arme, ou une armure. */
export type GearPiece = 'weapon' | 'armor'
/** Les niveaux des armes et des armures de chaque famille de troupes. */
export type Gear = Record<Family, Record<GearPiece, number>>

export const GEAR_PIECES: GearPiece[] = ['weapon', 'armor']
export const FAMILIES: Family[] = ['warrior', 'archer', 'rider', 'mage']

/** Le nom de chaque pièce, famille par famille. */
export const GEAR_NAMES: Record<Family, Record<GearPiece, { name: string; icon: string }>> = {
  warrior: { weapon: { name: 'Lances et épées', icon: '⚔️' }, armor: { name: 'Cuirasses', icon: '🛡️' } },
  archer: { weapon: { name: 'Arcs et flèches', icon: '🏹' }, armor: { name: 'Gambisons', icon: '🧥' } },
  rider: { weapon: { name: 'Sabres de charge', icon: '🗡️' }, armor: { name: 'Bardes et hauberts', icon: '🐎' } },
  mage: { weapon: { name: 'Bâtons gravés', icon: '🪄' }, armor: { name: 'Robes tissées', icon: '👘' } },
}

/** Ce que chaque niveau ajoute : l'attaque de la famille pour une arme, sa vie pour une armure (0.03 : 3 %). */
export const GEAR_POWER = 0.03
/** Chaque niveau d'une pièce demande deux niveaux de Forge de plus (1, 3, 5, 7, 9… : cinq niveaux par palier)… */
export const GEAR_LEVEL_STEP = 2
/** … jusqu'au vingt-cinquième, à la Forge niveau 49. */
export const GEAR_MAX_LEVEL = 25
/** Le coût d'une pièce de niveau 1 ; il grandit comme celui d'un bâtiment du niveau de Forge qu'elle demande. */
export const GEAR_COST: Record<GearPiece, Partial<Resources>> = {
  weapon: { wood: 90, stone: 40, gold: 40 },
  armor: { food: 50, stone: 90, gold: 40 },
}
/** La durée d'une pièce de niveau 1, en secondes ; elle grandit de même (levelDuration). */
export const GEAR_SECONDS = 3

/**
 * Le savoir-faire d'un peuple, à la Forge. Il vient avec les premiers niveaux de chaque pièce : sa pleine force au
 * niveau SPECIALTY_LEVELS, puis il ne change plus (les pièces, elles, continuent de grandir).
 */
export type SpecialtyEffect =
  /** Derrière le premier rang plein, le deuxième frappe aussi, à cette part de sa force ; et le premier frappe plus fort (`edge`). */
  | { kind: 'reach'; share: number; edge: number }
  /** Des coups critiques plus fréquents (`chance` de plus), et plus forts (`power` de plus : 0.5 fait ×2 au lieu de ×1,5). */
  | { kind: 'critical'; chance: number; power: number }
  /** Des points d'armure en plus. */
  | { kind: 'defense'; points: number }
  /** Une arme encore plus forte : l'attaque de la famille, multipliée par 1 + `amount`. */
  | { kind: 'edge'; amount: number }

export interface SpecialtyDef {
  name: string
  icon: string
  /** Ce qu'il change, pour le joueur. */
  description: string
  /** La pièce qui le porte, et les familles qui en profitent. */
  piece: GearPiece
  families: Family[]
  effect: SpecialtyEffect
}

export const SPECIALTY_LEVELS = 5

export const SPECIALTIES: Record<RaceId, SpecialtyDef> = {
  humans: {
    name: 'Le mur de lances',
    icon: '🔱',
    description:
      'Tes guerriers se battent à la lance : ils frappent plus fort, et derrière un premier rang plein, le deuxième rang du pan se bat aussi',
    piece: 'weapon',
    families: ['warrior'],
    effect: { kind: 'reach', share: 0.15, edge: 0.12 },
  },
  orcs: {
    name: 'Lames barbelées',
    icon: '🩸',
    description: 'Les coups critiques de toutes tes troupes sont plus fréquents, et bien plus violents',
    piece: 'weapon',
    families: FAMILIES,
    effect: { kind: 'critical', chance: 0.03, power: 0.5 },
  },
  dwarves: {
    name: 'Acier des profondeurs',
    icon: '⛰️',
    description: 'Les armures de toutes tes troupes arrêtent mieux les coups physiques (mais pas les sorts)',
    piece: 'armor',
    families: FAMILIES,
    effect: { kind: 'defense', points: 10 },
  },
  elves: {
    name: 'Cordes de lune et cristaux',
    icon: '🌙',
    description: 'Les armes de tes archers et de tes mages frappent plus fort que celles des autres peuples',
    piece: 'weapon',
    families: ['archer', 'mage'],
    effect: { kind: 'edge', amount: 0.1 },
  },
}

// --- Le tempérament des peuples ---
// Chaque peuple mène une bataille à sa façon, dès la première partie, sans rien construire (temper.ts). Chaque force s'y
// paie. Mesuré par `npm run combats:factions -- temperaments`.
export type TemperEffect =
  /** Des troupes variées : l'attaque selon le nombre de familles (une, deux, trois, quatre) qui pèsent au moins `share` des combattants. */
  | { kind: 'mixed'; share: number; bonus: [number, number, number, number] }
  /** Archers et mages frappent plus fort pendant les premières manches, puis moins fort. */
  | { kind: 'volley'; rounds: number; bonus: number; malus: number }
  /** Des points d'armure de plus à chaque manche, jusqu'à `most`, contre une attaque plus faible. */
  | { kind: 'bulwark'; perRound: number; most: number; malus: number }
  /** L'attaque, d'abord plus faible, grandit avec la part de vie perdue (`bonus` de plus si toute était perdue). */
  | { kind: 'fury'; malus: number; bonus: number }

export interface TemperDef {
  name: string
  icon: string
  /** En une phrase, pour le joueur. */
  motto: string
  effect: TemperEffect
}

export const TEMPERS: Record<RaceId, TemperDef> = {
  humans: {
    name: 'Toutes armes',
    icon: '🤝',
    motto: 'Plus tes troupes sont variées, plus elles frappent fort',
    effect: { kind: 'mixed', share: 0.15, bonus: [-0.04, 0, 0.04, 0.07] },
  },
  elves: {
    name: 'Première salve',
    icon: '🌠',
    motto: 'Tes archers et tes mages ouvrent la bataille en force, puis s’essoufflent',
    effect: { kind: 'volley', rounds: 4, bonus: 0.25, malus: 0.1 },
  },
  dwarves: {
    name: 'La montagne tient',
    icon: '🏔️',
    motto: 'Plus la bataille dure, plus tes troupes résistent, mais elles frappent moins fort',
    effect: { kind: 'bulwark', perRound: 3, most: 24, malus: 0.1 },
  },
  orcs: {
    name: 'Soif de sang',
    icon: '💢',
    motto: 'Plus tes troupes prennent de coups, plus elles frappent fort',
    effect: { kind: 'fury', malus: 0.08, bonus: 0.3 },
  },
}

/** Une troupe inflige 2 fois plus de dégâts à la famille qu'elle domine. */
export const COUNTER_BONUS = 2
/** Quand les réserves de nourriture sont vides, les troupes ont faim : 0.3 = 30 % d'attaque en moins. */
export const STARVATION_ATTACK_MALUS = 0.3
/**
 * Une manche de bataille se joue toutes les 3 secondes : une bataille dure au moins une demi-minute, assez pour que
 * les bandes des alentours viennent s'en mêler (HELP_RADIUS), et pour battre en retraite. Ce rythme ne change ni les
 * pertes ni le vainqueur : le mana, la rage, le moral, les soins et le poison se comptent en manches, pas en secondes.
 */
export const BATTLE_ROUND_SECONDS = 3
/**
 * À chaque manche, une troupe n'inflige que cette part de son attaque (0.21 = 21 %) : les coups
 * se répartissent sur plusieurs manches. Les deux camps sont ralentis de la même façon, la bataille
 * dure plus longtemps sans changer qui l'emporte. (Les coups manqués, les esquives et l'armure en
 * retirent encore environ 30 % : c'était 15 % avant les caractéristiques de combat.)
 */
export const BATTLE_DAMAGE_SCALE = 0.21
/**
 * Une bataille dure au moins ce nombre de manches : en une manche, un camp ne perd jamais plus
 * d'un dixième de sa vie du début. Même une armée écrasante met un moment à finir le combat.
 */
export const MIN_BATTLE_ROUNDS = 10
/**
 * Dans une mêlée contre les monstres, personne ne perd plus de cette part de sa vie du début en une manche, quel que
 * soit le nombre de ceux qui le frappent (compétences des héros et flammes du dragon comprises). Sans cette limite,
 * trois armées abattaient une bande en trois ou quatre manches : ni les siens n'avaient le temps d'accourir, ni toi
 * celui de voir le combat. Elle vaut dans les deux sens : une armée encerclée tient aussi plus longtemps.
 */
export const MELEE_ROUND_LOSS = 0.15
/** Au-delà de ce nombre de manches, les deux camps se séparent sans vainqueur. */
export const MAX_BATTLE_ROUNDS = 150
/**
 * Une bataille est une mêlée : chaque troupe (une armée, une bande, un camp) frappe une seule cible,
 * mais plusieurs troupes peuvent frapper la même cible à la fois. Seul l'encombrement les limite :
 * autour d'une troupe, il n'y a de place que pour huit assaillants, un dans chaque direction
 * (devant, derrière, sur les côtés et en biais). La cité, elle, se défend derrière ses murs.
 */
export const MAX_ATTACKERS = 8
/** Frapper une troupe de côté, ou de dos, donne un bonus d'attaque (0.15 = 15 % de plus). */
export const SIDE_ATTACK_BONUS = 0.15
export const REAR_ATTACK_BONUS = 0.3
/**
 * Une troupe attaquée d'au moins ENCIRCLED_SIDES côtés (devant, à gauche, à droite, derrière) est
 * encerclée : elle perd cette part de son attaque.
 */
export const ENCIRCLED_SIDES = 3
export const ENCIRCLED_ATTACK_MALUS = 0.25
/**
 * Le premier rang : une troupe a huit pans, et tous ses soldats ne se battent jamais en même temps. Sur
 * chaque pan au contact d'un ennemi, seuls FRONT_RANK soldats au corps à corps (guerriers, cavaliers, et les
 * monstres de ces familles) se battent à la fois autour d'une cité au Château 1 ; la largeur d'un pan grandit
 * ensuite avec la cité, comme le nombre des monstres (monsterGrowth). Les autres attendent, et remplacent
 * ceux qui tombent. Les archers, les mages, le héros, le dragon et les gardes des Remparts frappent tous.
 */
export const FRONT_RANK = 40
/** Troupes maximum par entraînement, pour chaque niveau de Caserne. */
export const TRAINING_BATCH_PER_LEVEL = 20
/**
 * Chaque niveau de Caserne au-delà du premier accélère l'entraînement : il dure 1 / (1 + 0,1 × (niveau − 1))
 * de son temps (deux fois plus vite au niveau 11, six fois au niveau 51).
 */
export const BARRACKS_SPEED_PER_LEVEL = 0.1

// --- Héros ---
// Un héros se recrute avec de l'or, puis mène une armée. Il gagne de l'expérience pour chaque
// monstre vaincu, et ses niveaux lui donnent des points à placer dans ses arbres de talents.

export type HeroId =
  | 'ysolde'
  | 'maelle'
  | 'aldric'
  | 'thalia'
  | 'faelan'
  | 'sylvaine'
  | 'aerin'
  | 'elenwe'
  | 'durgan'
  | 'brunhild'
  | 'thorin'
  | 'hilda'
  | 'garrok'
  | 'morgha'
  | 'skarn'
  | 'zugtar'

/** Ce que rapporte chaque rang d'un talent, à l'armée que mène le héros (0.03 : 3 %). */
export type TalentEffect =
  /** Attaque de toute l'armée. */
  | { kind: 'attack'; perRank: number }
  /** Vie de toute l'armée. */
  | { kind: 'health'; perRank: number }
  /** Attaque d'une seule famille de troupes. */
  | { kind: 'familyAttack'; family: Family; perRank: number }
  /** Temps de marche en moins, comme la Marche forcée. */
  | { kind: 'marchSpeed'; perRank: number }
  /** Vitesse de récolte sur les gisements. */
  | { kind: 'gatherSpeed'; perRank: number }
  /** Ce que l'armée peut porter. */
  | { kind: 'load'; perRank: number }
  /** Les troupes que le héros peut mener (comme l'Autorité). */
  | { kind: 'command'; perRank: number }
  /** Le moral que son armée ne perd pas, en plus de ce que lui épargne son Esprit. */
  | { kind: 'steadiness'; perRank: number }
  /** La puissance de sa compétence active, en plus de son Esprit. */
  | { kind: 'skillPower'; perRank: number }
  /** Sa rage monte plus vite (0.36 : 34 par manche au lieu de 25). */
  | { kind: 'rage'; perRank: number }

export interface TalentDef {
  id: string
  name: string
  icon: string
  /** Les points qu'on peut y placer. */
  maxRank: number
  /** Le talent du même arbre qu'il faut d'abord compléter ; null pour la racine. */
  after: string | null
  effect: TalentEffect
}

/** Un arbre de talents. Ses talents vont de la racine aux sommets : chacun vient après celui dont il dépend (`after`). */
export interface TalentTree {
  id: string
  name: string
  icon: string
  talents: TalentDef[]
}

/** Les quatre attributs d'un héros (voir ATTRIBUTES). */
export type AttributeId = 'strength' | 'agility' | 'spirit' | 'vigor'
export type Attributes = Record<AttributeId, number>

/**
 * La compétence active d'un héros : il la lance quand sa rage est pleine (RAGE_MAX), au début d'une
 * manche, et elle agit aussitôt. Ses nombres grandissent avec son Esprit (SPIRIT_POWER).
 */
export interface ActiveSkillDef {
  id: string
  name: string
  icon: string
  /** Ce qu'elle fait, tel qu'il est affiché au joueur. */
  description: string
  /** Ce que dit le journal du combat quand il la lance (après le nom du héros). */
  verb: string
  /**
   * Son coup : `power` fois l'attaque du héros, sur la cible de son armée et sur `extra` autres
   * adversaires de la mêlée (les plus proches). `magic` : un sort ; `pierce` : la part de l'armure
   * qu'il traverse ; `sure` : il ne manque jamais, et rien ne l'esquive ; `boss` : il frappe un boss tant de fois plus
   * fort ; `wrath` : ce qu'il y gagne quand le héros est presque tombé (1 : deux fois plus fort), d'après la vie perdue.
   */
  strike?: { power: number; extra: number; magic?: boolean; pierce?: number; sure?: boolean; boss?: number; wrath?: number }
  /** Les adversaires qu'il frappe, étourdis, ne frappent pas de la manche. */
  stun?: boolean
  /** Les adversaires qu'il frappe perdent ce moral (sauf ceux qui ne connaissent pas la peur). */
  fear?: number
  /** Son armée retrouve ce moral. */
  rally?: number
  /** Son armée frappe plus fort (0.25 : +25 %) pendant ce nombre de manches, celle-ci comprise. */
  inspire?: { attack: number; rounds: number }
  /** Son armée (et lui) gagne cette armure, contre les coups et les sorts, et cette esquive, pendant ce nombre de manches. */
  shield?: { armor?: number; dodge?: number; rounds: number }
  /** À la fin de la manche, ses troupes retrouvent cette part de la vie qu'elles ont perdue : des tombés se relèvent. */
  heal?: number
  /** Ses lanceurs de sorts retrouvent cette part de leur mana. */
  mana?: number
  /** Ses troupes y laissent cette part de leur vie. */
  cost?: number
  /** Sa cible est marquée : tous ceux qui la frappent lui font plus mal (0.2 : +20 %), pendant ce nombre de manches. */
  mark?: { share: number; rounds: number }
}

/** Ce que l'Esprit du héros peut faire de ses compétences, au plus : l'esquive, les soins et la marque ne grandissent pas sans fin. */
export const SKILL_CAPS = { dodge: 0.45, heal: 0.5, mark: 0.5 }

export interface HeroDef {
  id: HeroId
  /** Son peuple : lui seul le recrute. */
  race: RaceId
  name: string
  title: string
  icon: string
  description: string
  /** Niveau du Château nécessaire pour le recruter. */
  castleLevel: number
  /** Ce que coûte son recrutement. */
  cost: Partial<Resources>
  /** Son arbre de talents à lui, en plus de ceux de tous les héros (SHARED_TREES). */
  tree: TalentTree
  /** La famille de ses armes : il se bat en personne comme elle (ses forces, ses caractéristiques). */
  family: Family
  /** Ses attributs de naissance ; chaque niveau lui en donne d'autres à répartir. */
  attributes: Attributes
  /** Son commandement : les troupes qu'il peut mener au niveau 1, au Château 1 (voir COMMAND_PER_LEVEL). */
  command: number
  /** Sa compétence active. */
  active: ActiveSkillDef
  /** Une héroïne : les textes s'accordent au féminin (« elle », « blessée »). */
  feminine?: boolean
}

/** Les héros : quatre par peuple, rangés par peuple puis par niveau de Château. */
export const HEROES: HeroDef[] = [
  {
    id: 'ysolde',
    race: 'humans',
    name: 'Ysolde de Valcourt',
    title: 'Capitaine de la garde',
    icon: '🤺',
    description: 'Elle a tenu seule la porte d’un fort assiégé. Ses guerriers la suivraient n’importe où.',
    castleLevel: 2,
    cost: { gold: 150 },
    tree: {
      id: 'valcourt',
      name: 'Garde de Valcourt',
      icon: '🔱',
      talents: [
        {
          id: 'spears',
          name: 'Lances dressées',
          icon: '🔱',
          maxRank: 2,
          after: null,
          effect: { kind: 'familyAttack', family: 'warrior', perRank: 0.05 },
        },
        { id: 'shieldWall', name: 'Mur de boucliers', icon: '🛡️', maxRank: 2, after: 'spears', effect: { kind: 'health', perRank: 0.03 } },
        { id: 'rampart', name: 'Rempart vivant', icon: '🏰', maxRank: 1, after: 'shieldWall', effect: { kind: 'health', perRank: 0.04 } },
        { id: 'rally', name: 'Cri de ralliement', icon: '📯', maxRank: 2, after: 'spears', effect: { kind: 'attack', perRank: 0.03 } },
        {
          id: 'oathGuard',
          name: 'Garde d’honneur',
          icon: '⚜️',
          maxRank: 1,
          after: 'rally',
          effect: { kind: 'familyAttack', family: 'warrior', perRank: 0.1 },
        },
      ],
    },
    feminine: true,
    family: 'warrior',
    attributes: { strength: 3, agility: 2, spirit: 3, vigor: 4 },
    command: 65,
    active: {
      id: 'banner',
      name: 'Bannière de Valcourt',
      icon: '🚩',
      description: 'Elle lève sa bannière : son armée retrouve 30 de moral, et frappe 25 % plus fort pendant deux manches.',
      verb: 'lève la bannière de Valcourt',
      rally: 30,
      inspire: { attack: 0.25, rounds: 2 },
    },
  },
  {
    id: 'maelle',
    race: 'humans',
    name: 'Sœur Maëlle',
    title: 'Gardienne de l’aube',
    icon: '👼',
    description: 'Elle a soigné deux armées ennemies la même nuit. Là où elle passe, les blessés se relèvent.',
    castleLevel: 3,
    cost: { gold: 300, mana: 40 },
    tree: {
      id: 'dawn',
      name: 'Lumière de l’aube',
      icon: '🌅',
      talents: [
        { id: 'balm', name: 'Baume sacré', icon: '🫙', maxRank: 2, after: null, effect: { kind: 'health', perRank: 0.03 } },
        { id: 'vigil', name: 'Veillée', icon: '🕯️', maxRank: 2, after: 'balm', effect: { kind: 'steadiness', perRank: 0.06 } },
        { id: 'sanctuary', name: 'Sanctuaire', icon: '⛪', maxRank: 1, after: 'vigil', effect: { kind: 'health', perRank: 0.05 } },
        { id: 'prayer', name: 'Prière ardente', icon: '🙏', maxRank: 2, after: 'balm', effect: { kind: 'skillPower', perRank: 0.12 } },
        { id: 'miracle', name: 'Miracle', icon: '🌟', maxRank: 1, after: 'prayer', effect: { kind: 'rage', perRank: 0.36 } },
      ],
    },
    feminine: true,
    family: 'mage',
    attributes: { strength: 1, agility: 2, spirit: 6, vigor: 3 },
    command: 50,
    active: {
      id: 'dawnLight',
      name: 'Lumière de l’aube',
      icon: '🌅',
      description:
        'La lumière baigne son armée : ses troupes retrouvent 4 % de la vie qu’elles ont perdue, des tombés se relèvent, et elle regagne 15 de moral.',
      verb: 'appelle la lumière de l’aube',
      heal: 0.04,
      rally: 15,
    },
  },
  {
    id: 'aldric',
    race: 'humans',
    name: 'Aldric le Juste',
    title: 'Chevalier du soleil',
    icon: '🏇',
    description: 'Il n’a jamais rompu un serment, ni refusé une charge. Ses cavaliers le suivent lance baissée.',
    castleLevel: 4,
    cost: { gold: 500 },
    tree: {
      id: 'chivalry',
      name: 'Chevalerie',
      icon: '🏇',
      talents: [
        {
          id: 'couched',
          name: 'Lances couchées',
          icon: '🔱',
          maxRank: 2,
          after: null,
          effect: { kind: 'familyAttack', family: 'rider', perRank: 0.05 },
        },
        { id: 'barding', name: 'Caparaçons', icon: '🐴', maxRank: 2, after: 'couched', effect: { kind: 'health', perRank: 0.03 } },
        {
          id: 'ironCharge',
          name: 'Charge de fer',
          icon: '💥',
          maxRank: 1,
          after: 'barding',
          effect: { kind: 'familyAttack', family: 'rider', perRank: 0.12 },
        },
        { id: 'vows', name: 'Serments', icon: '📜', maxRank: 2, after: 'couched', effect: { kind: 'steadiness', perRank: 0.06 } },
        { id: 'example', name: 'L’exemple', icon: '☀️', maxRank: 1, after: 'vows', effect: { kind: 'attack', perRank: 0.05 } },
      ],
    },
    family: 'rider',
    attributes: { strength: 5, agility: 2, spirit: 2, vigor: 3 },
    command: 70,
    active: {
      id: 'sunCharge',
      name: 'Charge du soleil',
      icon: '☀️',
      description:
        'Il charge la cible de son armée et l’adversaire le plus proche : 200 % de son attaque, et tous deux, étourdis, ne frappent pas de la manche.',
      verb: 'charge, le soleil dans le dos',
      strike: { power: 2, extra: 1 },
      stun: true,
    },
  },
  {
    id: 'thalia',
    race: 'humans',
    name: 'Thalia des Brumes',
    title: 'Archimage',
    icon: '🧙‍♀️',
    description: 'Elle a étudié la magie dans les tours oubliées du Nord. Ses mages frappent comme la foudre.',
    castleLevel: 5,
    cost: { gold: 800, mana: 150 },
    tree: {
      id: 'arcana',
      name: 'Arcanes des Brumes',
      icon: '🔮',
      talents: [
        {
          id: 'lightning',
          name: 'Foudre',
          icon: '⚡',
          maxRank: 2,
          after: null,
          effect: { kind: 'familyAttack', family: 'mage', perRank: 0.05 },
        },
        { id: 'ward', name: 'Bouclier arcanique', icon: '🔮', maxRank: 2, after: 'lightning', effect: { kind: 'health', perRank: 0.03 } },
        {
          id: 'mistFocus',
          name: 'Souffle des Brumes',
          icon: '🌫️',
          maxRank: 1,
          after: 'ward',
          effect: { kind: 'skillPower', perRank: 0.25 },
        },
        { id: 'lore', name: 'Savoir ancien', icon: '📖', maxRank: 2, after: 'lightning', effect: { kind: 'attack', perRank: 0.03 } },
        {
          id: 'storm',
          name: 'Tempête',
          icon: '🌩️',
          maxRank: 1,
          after: 'lore',
          effect: { kind: 'familyAttack', family: 'mage', perRank: 0.1 },
        },
      ],
    },
    feminine: true,
    family: 'mage',
    attributes: { strength: 1, agility: 2, spirit: 7, vigor: 2 },
    command: 45,
    active: {
      id: 'chainLightning',
      name: 'Foudre en chaîne',
      icon: '⚡',
      description: 'La foudre frappe la cible de son armée et jusqu’à trois autres adversaires : 200 % de son attaque, par la magie.',
      verb: 'déchaîne la foudre',
      strike: { power: 2, extra: 3, magic: true },
    },
  },
  {
    id: 'faelan',
    race: 'elves',
    name: 'Faëlan Flèche-d’Argent',
    title: 'Maître archer',
    icon: '🧝',
    description: 'Un archer elfe qui ne manque jamais sa cible, et qui connaît chaque sentier de la forêt.',
    castleLevel: 2,
    cost: { gold: 150 },
    tree: {
      id: 'bow',
      name: 'Voie de l’arc',
      icon: '🏹',
      talents: [
        {
          id: 'volley',
          name: 'Pluie de flèches',
          icon: '🏹',
          maxRank: 2,
          after: null,
          effect: { kind: 'familyAttack', family: 'archer', perRank: 0.05 },
        },
        { id: 'trails', name: 'Sentiers secrets', icon: '🍃', maxRank: 2, after: 'volley', effect: { kind: 'marchSpeed', perRank: 0.06 } },
        {
          id: 'forestShadow',
          name: 'Ombre des bois',
          icon: '🌲',
          maxRank: 1,
          after: 'trails',
          effect: { kind: 'marchSpeed', perRank: 0.1 },
        },
        { id: 'aim', name: 'Tir précis', icon: '🎯', maxRank: 2, after: 'volley', effect: { kind: 'attack', perRank: 0.03 } },
        {
          id: 'silverArrow',
          name: 'Flèche d’argent',
          icon: '🌙',
          maxRank: 1,
          after: 'aim',
          effect: { kind: 'familyAttack', family: 'archer', perRank: 0.1 },
        },
      ],
    },
    family: 'archer',
    attributes: { strength: 2, agility: 6, spirit: 2, vigor: 2 },
    command: 55,
    active: {
      id: 'silverVolley',
      name: 'Volée d’argent',
      icon: '🏹',
      description:
        'Ses flèches d’argent frappent la cible de son armée et les deux adversaires les plus proches : 250 % de son attaque, sans jamais manquer.',
      verb: 'décoche une volée d’argent',
      strike: { power: 2.5, extra: 2, sure: true },
    },
  },
  {
    id: 'sylvaine',
    race: 'elves',
    name: 'Sylvaine Lame-de-Lune',
    title: 'Danseuse de guerre',
    icon: '💃',
    description: 'On ne la voit pas frapper : on entend seulement les lames. Ses guerriers apprennent à danser avant de se battre.',
    castleLevel: 3,
    cost: { gold: 300 },
    tree: {
      id: 'bladeDance',
      name: 'Danse des lames',
      icon: '🌙',
      talents: [
        {
          id: 'steps',
          name: 'Premiers pas',
          icon: '👣',
          maxRank: 2,
          after: null,
          effect: { kind: 'familyAttack', family: 'warrior', perRank: 0.05 },
        },
        { id: 'breeze', name: 'Pas de brise', icon: '🍃', maxRank: 2, after: 'steps', effect: { kind: 'marchSpeed', perRank: 0.06 } },
        { id: 'moonlit', name: 'Nuit de lune', icon: '🌕', maxRank: 1, after: 'breeze', effect: { kind: 'attack', perRank: 0.05 } },
        { id: 'silk', name: 'Cottes de soie', icon: '🧵', maxRank: 2, after: 'steps', effect: { kind: 'health', perRank: 0.03 } },
        {
          id: 'lastDance',
          name: 'Dernière danse',
          icon: '🗡️',
          maxRank: 1,
          after: 'silk',
          effect: { kind: 'familyAttack', family: 'warrior', perRank: 0.12 },
        },
      ],
    },
    feminine: true,
    family: 'warrior',
    attributes: { strength: 3, agility: 5, spirit: 2, vigor: 2 },
    command: 60,
    active: {
      id: 'moonDance',
      name: 'Danse de la lune',
      icon: '🌙',
      description:
        'Elle frappe la cible de son armée, 200 % de son attaque, et entraîne les siens : son armée esquive 15 % de coups en plus pendant trois manches.',
      verb: 'danse, et ses lames avec elle',
      strike: { power: 2, extra: 0 },
      shield: { dodge: 0.15, rounds: 3 },
    },
  },
  {
    id: 'aerin',
    race: 'elves',
    name: 'Aerin Vent-d’Ouest',
    title: 'Coureur des lisières',
    icon: '🦅',
    description: 'Son faucon voit l’ennemi avant tout le monde. Quand on l’attaque, il est déjà ailleurs.',
    castleLevel: 4,
    cost: { gold: 500 },
    tree: {
      id: 'westWind',
      name: 'Vent d’ouest',
      icon: '🦅',
      talents: [
        { id: 'fleet', name: 'Cerfs rapides', icon: '🦌', maxRank: 2, after: null, effect: { kind: 'marchSpeed', perRank: 0.08 } },
        { id: 'pathless', name: 'Sans sentier', icon: '🌫️', maxRank: 2, after: 'fleet', effect: { kind: 'marchSpeed', perRank: 0.06 } },
        {
          id: 'windrider',
          name: 'Chevaucheur du vent',
          icon: '🌬️',
          maxRank: 1,
          after: 'pathless',
          effect: { kind: 'command', perRank: 0.08 },
        },
        {
          id: 'antlers',
          name: 'Bois dressés',
          icon: '🔱',
          maxRank: 2,
          after: 'fleet',
          effect: { kind: 'familyAttack', family: 'rider', perRank: 0.05 },
        },
        {
          id: 'stoop',
          name: 'Piqué du faucon',
          icon: '🪶',
          maxRank: 1,
          after: 'antlers',
          effect: { kind: 'familyAttack', family: 'rider', perRank: 0.12 },
        },
      ],
    },
    family: 'rider',
    attributes: { strength: 3, agility: 5, spirit: 2, vigor: 2 },
    command: 65,
    active: {
      id: 'hitAndRun',
      name: 'Frappe et dérobade',
      icon: '🌬️',
      description:
        'Il frappe la cible de son armée sans jamais manquer, 300 % de son attaque, et se dérobe : son armée esquive 25 % de coups en plus pendant cette manche.',
      verb: 'fond sur l’ennemi, et disparaît',
      strike: { power: 3, extra: 0, sure: true },
      shield: { dodge: 0.25, rounds: 1 },
    },
  },
  {
    id: 'elenwe',
    race: 'elves',
    name: 'Elenwë l’Étoilée',
    title: 'Astromancienne',
    icon: '🌟',
    description: 'Elle lit les batailles dans le ciel, et parfois, elle en fait tomber un morceau.',
    castleLevel: 5,
    cost: { gold: 800, mana: 150 },
    tree: {
      id: 'stars',
      name: 'Chant des étoiles',
      icon: '🌠',
      talents: [
        {
          id: 'starlight',
          name: 'Clarté stellaire',
          icon: '⭐',
          maxRank: 2,
          after: null,
          effect: { kind: 'familyAttack', family: 'mage', perRank: 0.05 },
        },
        {
          id: 'constellation',
          name: 'Constellation',
          icon: '🌌',
          maxRank: 2,
          after: 'starlight',
          effect: { kind: 'skillPower', perRank: 0.12 },
        },
        { id: 'eclipse', name: 'Éclipse', icon: '🌑', maxRank: 1, after: 'constellation', effect: { kind: 'rage', perRank: 0.36 } },
        { id: 'veil', name: 'Voile de nuit', icon: '🌃', maxRank: 2, after: 'starlight', effect: { kind: 'health', perRank: 0.03 } },
        {
          id: 'meteor',
          name: 'Météore',
          icon: '☄️',
          maxRank: 1,
          after: 'veil',
          effect: { kind: 'familyAttack', family: 'mage', perRank: 0.12 },
        },
      ],
    },
    feminine: true,
    family: 'mage',
    attributes: { strength: 1, agility: 3, spirit: 7, vigor: 1 },
    command: 45,
    active: {
      id: 'starfall',
      name: 'Pluie d’étoiles',
      icon: '🌠',
      description:
        'Des étoiles tombent sur la cible de son armée et deux autres adversaires : 180 % de son attaque, par la magie. Ses lanceurs de sorts retrouvent 30 % de leur mana.',
      verb: 'fait pleuvoir les étoiles',
      strike: { power: 1.8, extra: 2, magic: true },
      mana: 0.3,
    },
  },
  {
    id: 'durgan',
    race: 'dwarves',
    name: 'Durgan Barbe-de-Granite',
    title: 'Maître des mines',
    icon: '🧔',
    description: 'Un vieux nain qui flaire un filon à des lieues. Avec lui, une armée récolte plus vite et rapporte davantage.',
    castleLevel: 2,
    cost: { gold: 100 },
    tree: {
      id: 'mines',
      name: 'Secrets des mines',
      icon: '⛏️',
      talents: [
        { id: 'pickaxes', name: 'Pioches bénies', icon: '⛏️', maxRank: 2, after: null, effect: { kind: 'gatherSpeed', perRank: 0.12 } },
        { id: 'baskets', name: 'Hottes renforcées', icon: '🧺', maxRank: 2, after: 'pickaxes', effect: { kind: 'load', perRank: 0.12 } },
        { id: 'carts', name: 'Chariots nains', icon: '🛒', maxRank: 1, after: 'baskets', effect: { kind: 'load', perRank: 0.25 } },
        {
          id: 'shortcuts',
          name: 'Raccourcis de mineur',
          icon: '🥾',
          maxRank: 2,
          after: 'pickaxes',
          effect: { kind: 'marchSpeed', perRank: 0.06 },
        },
        {
          id: 'motherLode',
          name: 'Filon-mère',
          icon: '💎',
          maxRank: 1,
          after: 'shortcuts',
          effect: { kind: 'gatherSpeed', perRank: 0.25 },
        },
      ],
    },
    family: 'warrior',
    attributes: { strength: 4, agility: 1, spirit: 2, vigor: 5 },
    command: 50,
    active: {
      id: 'rockfall',
      name: 'Éboulement',
      icon: '🪨',
      description:
        'Il fait crouler la roche sur la cible de son armée : 300 % de son attaque, et la cible, étourdie, ne frappe pas de la manche.',
      verb: 'fait crouler la roche',
      strike: { power: 3, extra: 0 },
      stun: true,
    },
  },
  {
    id: 'brunhild',
    race: 'dwarves',
    name: 'Brunhild Poing-de-Fer',
    title: 'Gardienne des portes',
    icon: '🛡️',
    description: 'Trois jours et trois nuits, elle a tenu la Grande Porte. L’ennemi est parti ; elle, non.',
    castleLevel: 2,
    cost: { gold: 150 },
    tree: {
      id: 'greatGate',
      name: 'La Grande Porte',
      icon: '🚪',
      talents: [
        { id: 'anvil', name: 'Dos à l’enclume', icon: '🔨', maxRank: 2, after: null, effect: { kind: 'health', perRank: 0.04 } },
        { id: 'wall', name: 'Mur de pavois', icon: '🛡️', maxRank: 2, after: 'anvil', effect: { kind: 'steadiness', perRank: 0.06 } },
        { id: 'mountain', name: 'Cœur de montagne', icon: '⛰️', maxRank: 1, after: 'wall', effect: { kind: 'health', perRank: 0.06 } },
        {
          id: 'hammers',
          name: 'Marteaux lourds',
          icon: '⚒️',
          maxRank: 2,
          after: 'anvil',
          effect: { kind: 'familyAttack', family: 'warrior', perRank: 0.05 },
        },
        {
          id: 'ironFist',
          name: 'Poing de fer',
          icon: '👊',
          maxRank: 1,
          after: 'hammers',
          effect: { kind: 'familyAttack', family: 'warrior', perRank: 0.1 },
        },
      ],
    },
    feminine: true,
    family: 'warrior',
    attributes: { strength: 3, agility: 1, spirit: 2, vigor: 6 },
    command: 65,
    active: {
      id: 'pavise',
      name: 'Mur de pavois',
      icon: '🛡️',
      description:
        'Les pavois se referment : son armée gagne 45 d’armure, contre les coups et les sorts, pendant trois manches, et retrouve 10 de moral.',
      verb: 'referme le mur de pavois',
      shield: { armor: 45, rounds: 3 },
      rally: 10,
    },
  },
  {
    id: 'thorin',
    race: 'dwarves',
    name: 'Thorin Maître-Canon',
    title: 'Artificier royal',
    icon: '💣',
    description: 'Il a perdu deux sourcils et trois ateliers. Rien de ce qu’il vise ne reste debout, surtout les grosses bêtes.',
    castleLevel: 4,
    cost: { gold: 500 },
    tree: {
      id: 'gunpowder',
      name: 'Poudre et cuivre',
      icon: '🧨',
      talents: [
        {
          id: 'powder',
          name: 'Bonne poudre',
          icon: '🧨',
          maxRank: 2,
          after: null,
          effect: { kind: 'familyAttack', family: 'archer', perRank: 0.05 },
        },
        { id: 'rifling', name: 'Canons rayés', icon: '🎯', maxRank: 2, after: 'powder', effect: { kind: 'attack', perRank: 0.03 } },
        {
          id: 'bigShot',
          name: 'Gros calibre',
          icon: '💥',
          maxRank: 1,
          after: 'rifling',
          effect: { kind: 'familyAttack', family: 'archer', perRank: 0.12 },
        },
        { id: 'fuses', name: 'Mèches courtes', icon: '🕯️', maxRank: 2, after: 'powder', effect: { kind: 'skillPower', perRank: 0.12 } },
        { id: 'chainFire', name: 'Feu roulant', icon: '🔥', maxRank: 1, after: 'fuses', effect: { kind: 'rage', perRank: 0.36 } },
      ],
    },
    family: 'archer',
    attributes: { strength: 4, agility: 4, spirit: 1, vigor: 3 },
    command: 55,
    active: {
      id: 'cannonade',
      name: 'Coup de canon',
      icon: '💣',
      description:
        'Un boulet sur la cible de son armée : 350 % de son attaque, que l’armure n’arrête pas. Contre un boss, il frappe deux fois plus fort.',
      verb: 'met le feu à la mèche',
      strike: { power: 3.5, extra: 0, pierce: 1, boss: 2 },
    },
  },
  {
    id: 'hilda',
    race: 'dwarves',
    name: 'Hilda la Runiste',
    title: 'Gardienne des runes',
    icon: '🪬',
    description: 'Plus vieille que les galeries du bas. Elle grave encore, et les pierres l’écoutent.',
    castleLevel: 5,
    cost: { gold: 800, mana: 150 },
    tree: {
      id: 'runes',
      name: 'Art des runes',
      icon: '🪬',
      talents: [
        {
          id: 'carving',
          name: 'Gravure',
          icon: '🪨',
          maxRank: 2,
          after: null,
          effect: { kind: 'familyAttack', family: 'mage', perRank: 0.05 },
        },
        { id: 'warding', name: 'Runes de garde', icon: '🔶', maxRank: 2, after: 'carving', effect: { kind: 'health', perRank: 0.03 } },
        {
          id: 'deepRune',
          name: 'Rune des profondeurs',
          icon: '🌋',
          maxRank: 1,
          after: 'warding',
          effect: { kind: 'health', perRank: 0.05 },
        },
        { id: 'chisel', name: 'Burin d’or', icon: '🖋️', maxRank: 2, after: 'carving', effect: { kind: 'skillPower', perRank: 0.12 } },
        {
          id: 'awakening',
          name: 'Éveil des pierres',
          icon: '✨',
          maxRank: 1,
          after: 'chisel',
          effect: { kind: 'familyAttack', family: 'mage', perRank: 0.1 },
        },
      ],
    },
    feminine: true,
    family: 'mage',
    attributes: { strength: 1, agility: 1, spirit: 6, vigor: 4 },
    command: 45,
    active: {
      id: 'runeWard',
      name: 'Rune de garde',
      icon: '🪬',
      description:
        'Une rune s’allume au-dessus des siens : son armée gagne 20 d’armure, contre les coups et les sorts, pendant trois manches, et ses troupes retrouvent 2 % de la vie perdue.',
      verb: 'éveille une rune de garde',
      shield: { armor: 20, rounds: 3 },
      heal: 0.02,
    },
  },
  {
    id: 'garrok',
    race: 'orcs',
    name: 'Garrok aux Deux Haches',
    title: 'Chef de guerre',
    icon: '🪓',
    description: 'Un orc colossal qui mène ses cavaliers à la charge en hurlant.',
    castleLevel: 2,
    cost: { gold: 150 },
    tree: {
      id: 'horde',
      name: 'Fureur de la horde',
      icon: '🐎',
      talents: [
        {
          id: 'charge',
          name: 'Charge sauvage',
          icon: '🐎',
          maxRank: 2,
          after: null,
          effect: { kind: 'familyAttack', family: 'rider', perRank: 0.05 },
        },
        { id: 'thickHide', name: 'Cuir épais', icon: '🐗', maxRank: 2, after: 'charge', effect: { kind: 'health', perRank: 0.04 } },
        {
          id: 'stampede',
          name: 'Ruée dévastatrice',
          icon: '🌪️',
          maxRank: 1,
          after: 'thickHide',
          effect: { kind: 'familyAttack', family: 'rider', perRank: 0.12 },
        },
        { id: 'gallop', name: 'Galop furieux', icon: '💨', maxRank: 2, after: 'charge', effect: { kind: 'marchSpeed', perRank: 0.06 } },
        {
          id: 'steppeWind',
          name: 'Vent des steppes',
          icon: '🌾',
          maxRank: 1,
          after: 'gallop',
          effect: { kind: 'marchSpeed', perRank: 0.1 },
        },
      ],
    },
    family: 'rider',
    attributes: { strength: 6, agility: 2, spirit: 1, vigor: 3 },
    command: 75,
    active: {
      id: 'twinAxes',
      name: 'Charge des Deux Haches',
      icon: '🪓',
      description: 'Il charge la cible de son armée : 400 % de son attaque, que l’armure n’arrête pas, et la cible perd 20 de moral.',
      verb: 'charge, ses deux haches levées',
      strike: { power: 4, extra: 0, pierce: 1 },
      fear: 20,
    },
  },
  {
    id: 'morgha',
    race: 'orcs',
    name: 'Morgha la Sanglante',
    title: 'Championne des arènes',
    icon: '🩸',
    description: 'Quarante duels, quarante cicatrices. Plus elle saigne, plus elle rit.',
    castleLevel: 3,
    cost: { gold: 300 },
    tree: {
      id: 'arena',
      name: 'Sang de l’arène',
      icon: '🩸',
      talents: [
        {
          id: 'scars',
          name: 'Cicatrices',
          icon: '🩹',
          maxRank: 2,
          after: null,
          effect: { kind: 'familyAttack', family: 'warrior', perRank: 0.05 },
        },
        { id: 'grit', name: 'Serrer les crocs', icon: '🦷', maxRank: 2, after: 'scars', effect: { kind: 'health', perRank: 0.03 } },
        {
          id: 'frenzy',
          name: 'Frénésie',
          icon: '💢',
          maxRank: 1,
          after: 'grit',
          effect: { kind: 'familyAttack', family: 'warrior', perRank: 0.12 },
        },
        { id: 'roar', name: 'Rugissement', icon: '🗣️', maxRank: 2, after: 'scars', effect: { kind: 'attack', perRank: 0.03 } },
        { id: 'bloodLust', name: 'Ivresse du sang', icon: '🍷', maxRank: 1, after: 'roar', effect: { kind: 'rage', perRank: 0.36 } },
      ],
    },
    feminine: true,
    family: 'warrior',
    attributes: { strength: 6, agility: 2, spirit: 1, vigor: 3 },
    command: 65,
    active: {
      id: 'redCleaver',
      name: 'Couperet rouge',
      icon: '🩸',
      description:
        'Elle abat son couperet sur la cible de son armée : 250 % de son attaque, jusqu’à deux fois plus quand elle est blessée, et la cible perd 10 de moral.',
      verb: 'abat son couperet en riant',
      strike: { power: 2.5, extra: 0, wrath: 1 },
      fear: 10,
    },
  },
  {
    id: 'skarn',
    race: 'orcs',
    name: 'Skarn Œil-de-Traque',
    title: 'Maître de chasse',
    icon: '🐺',
    description: 'Un loup lui a pris un œil. Il porte le loup sur la tête.',
    castleLevel: 4,
    cost: { gold: 500 },
    tree: {
      id: 'hunt',
      name: 'La grande traque',
      icon: '🐾',
      talents: [
        {
          id: 'tracks',
          name: 'Pister',
          icon: '🐾',
          maxRank: 2,
          after: null,
          effect: { kind: 'familyAttack', family: 'archer', perRank: 0.05 },
        },
        { id: 'snares', name: 'Collets', icon: '🪤', maxRank: 2, after: 'tracks', effect: { kind: 'load', perRank: 0.12 } },
        { id: 'packLeader', name: 'Chef de meute', icon: '🐺', maxRank: 1, after: 'snares', effect: { kind: 'command', perRank: 0.08 } },
        { id: 'barbs', name: 'Pointes barbelées', icon: '🔻', maxRank: 2, after: 'tracks', effect: { kind: 'attack', perRank: 0.03 } },
        {
          id: 'killShot',
          name: 'Mise à mort',
          icon: '🎯',
          maxRank: 1,
          after: 'barbs',
          effect: { kind: 'familyAttack', family: 'archer', perRank: 0.12 },
        },
      ],
    },
    family: 'archer',
    attributes: { strength: 4, agility: 5, spirit: 1, vigor: 2 },
    command: 60,
    active: {
      id: 'huntersMark',
      name: 'Marque du chasseur',
      icon: '🎯',
      description:
        'Son javelot frappe la cible de son armée, 200 % de son attaque, et la marque : pendant trois manches, tous ceux qui la frappent lui font 20 % de dégâts en plus.',
      verb: 'marque sa proie',
      strike: { power: 2, extra: 0 },
      mark: { share: 0.2, rounds: 3 },
    },
  },
  {
    id: 'zugtar',
    race: 'orcs',
    name: 'Zug’tar le Chaman',
    title: 'Voix des ancêtres',
    icon: '💀',
    description: 'Les esprits lui parlent. Il leur répond, et ce sont ses ennemis qui entendent.',
    castleLevel: 5,
    cost: { gold: 800, mana: 150 },
    tree: {
      id: 'spirits',
      name: 'Voix des esprits',
      icon: '👻',
      talents: [
        {
          id: 'bones',
          name: 'Jeter les os',
          icon: '🦴',
          maxRank: 2,
          after: null,
          effect: { kind: 'familyAttack', family: 'mage', perRank: 0.05 },
        },
        { id: 'smoke', name: 'Fumées sacrées', icon: '💨', maxRank: 2, after: 'bones', effect: { kind: 'skillPower', perRank: 0.12 } },
        { id: 'ancestors', name: 'Colère des ancêtres', icon: '👹', maxRank: 1, after: 'smoke', effect: { kind: 'rage', perRank: 0.36 } },
        { id: 'totem', name: 'Totem de guerre', icon: '🗿', maxRank: 2, after: 'bones', effect: { kind: 'attack', perRank: 0.03 } },
        {
          id: 'possession',
          name: 'Possession',
          icon: '🟢',
          maxRank: 1,
          after: 'totem',
          effect: { kind: 'familyAttack', family: 'mage', perRank: 0.12 },
        },
      ],
    },
    family: 'mage',
    attributes: { strength: 2, agility: 1, spirit: 6, vigor: 3 },
    command: 50,
    active: {
      id: 'bloodTrance',
      name: 'Transe de sang',
      icon: '👻',
      description:
        'Les esprits entrent dans son armée : elle frappe 35 % plus fort pendant trois manches, mais ses troupes y laissent 3 % de leur vie.',
      verb: 'fait entrer les esprits dans les siens',
      inspire: { attack: 0.35, rounds: 3 },
      cost: 0.03,
    },
  },
]

// Les arbres de talents : trois par héros, deux communs à tous et le sien (HeroDef.tree). Chaque arbre a une racine, puis
// deux branches qui mènent chacune à un sommet ; un talent s'ouvre quand celui d'avant est complet. Un arbre demande 8
// points et un sommet 5 : les 10 points du niveau 10 donnent deux sommets, les 15 du niveau 30 presque deux arbres sur trois.

/** Les arbres que tous les héros partagent. */
export const SHARED_TREES: TalentTree[] = [
  {
    id: 'command',
    name: 'Commandement',
    icon: '📣',
    talents: [
      { id: 'presence', name: 'Prestance', icon: '📣', maxRank: 2, after: null, effect: { kind: 'command', perRank: 0.03 } },
      { id: 'discipline', name: 'Discipline', icon: '🥁', maxRank: 2, after: 'presence', effect: { kind: 'steadiness', perRank: 0.05 } },
      { id: 'unshaken', name: 'Cœur vaillant', icon: '🦁', maxRank: 1, after: 'discipline', effect: { kind: 'steadiness', perRank: 0.1 } },
      { id: 'cadence', name: 'Pas cadencé', icon: '👣', maxRank: 2, after: 'presence', effect: { kind: 'marchSpeed', perRank: 0.04 } },
      { id: 'greatHost', name: 'Grand ost', icon: '🏕️', maxRank: 1, after: 'cadence', effect: { kind: 'command', perRank: 0.06 } },
    ],
  },
  {
    id: 'combat',
    name: 'Combat',
    icon: '⚔️',
    talents: [
      { id: 'mastery', name: 'Maîtrise des armes', icon: '⚔️', maxRank: 2, after: null, effect: { kind: 'attack', perRank: 0.02 } },
      { id: 'endurance', name: 'Endurance', icon: '❤️', maxRank: 2, after: 'mastery', effect: { kind: 'health', perRank: 0.02 } },
      { id: 'ironSkin', name: 'Peau de fer', icon: '🪖', maxRank: 1, after: 'endurance', effect: { kind: 'health', perRank: 0.04 } },
      { id: 'focus', name: 'Concentration', icon: '✨', maxRank: 2, after: 'mastery', effect: { kind: 'skillPower', perRank: 0.1 } },
      { id: 'fury', name: 'Fureur', icon: '🔥', maxRank: 1, after: 'focus', effect: { kind: 'rage', perRank: 0.36 } },
    ],
  },
]

// Le commandement : une armée ne compte pas plus de troupes que son héros ne peut en mener. Cette limite grandit
// avec le niveau du héros (COMMAND_PER_LEVEL), avec le Château comme le nombre des monstres (monsterGrowth : sinon, un
// héros recruté tard ne servirait à rien), et avec l'Autorité. Pour sortir toutes ses troupes, il faut plusieurs héros.

/** Chaque niveau d'un héros au-dessus du premier : +6 % de son commandement de départ. */
export const COMMAND_PER_LEVEL = 0.06
/** Le commandement d'une armée sans héros, au Château 1 : moins que n'importe quel héros. */
export const NO_HERO_COMMAND = 30

// Les niveaux d'un héros ont deux temps. Jusqu'à HERO_YOUTH_LEVEL (le premier palier du royaume), il apprend vite, et
// chaque niveau compte beaucoup. Ensuite, chaque niveau demande des jours et rapporte moins : avec les mêmes courbes, le
// niveau 30 demanderait des dizaines de millions d'expérience, et un héros y vaudrait une armée à lui seul.

/** Niveau maximum d'un héros. */
export const HERO_MAX_LEVEL = 30
export const HERO_YOUTH_LEVEL = 10
/** Un point de talent par niveau jusqu'à HERO_YOUTH_LEVEL (le premier aussi), puis un tous les quatre niveaux : 15 au niveau 30. */
export const HERO_TALENT_LEVELS = 4
/** L'expérience pour passer du niveau 1 au niveau 2 ; chaque niveau suivant en demande 1,5 fois plus, puis 1,15 fois après HERO_YOUTH_LEVEL. */
export const HERO_BASE_XP = 100
export const HERO_XP_GROWTH = 1.5
export const HERO_LATE_XP_GROWTH = 1.15

// Le héros se bat en personne : un combattant de plus dans son armée, avec sa propre attaque et sa vie,
// qui grandissent avec son niveau et ses attributs. Sa rage monte à chaque manche ; pleine, il lance sa
// compétence active. S'il tombe, son armée perd du moral, et il se repose à la cité avant de se battre
// de nouveau (il peut encore mener une armée, sans se battre lui-même).

export interface AttributeDef {
  id: AttributeId
  name: string
  icon: string
  /** Ce que rapporte chaque point, tel qu'il est affiché au joueur. */
  description: string
}

export const ATTRIBUTES: AttributeDef[] = [
  { id: 'strength', name: 'Force', icon: '💪', description: '+5 % d’attaque pour le héros, par point' },
  {
    id: 'agility',
    name: 'Adresse',
    icon: '🎯',
    description: '+1 % de précision et de coups critiques, et +0,5 % d’esquive pour le héros, par point',
  },
  {
    id: 'spirit',
    name: 'Esprit',
    icon: '✨',
    description: '+5 % de puissance pour sa compétence active, et 2 % de moral perdu en moins pour son armée, par point',
  },
  { id: 'vigor', name: 'Vigueur', icon: '❤️', description: '+5 % de vie et +2 d’armure pour le héros, par point' },
]
export const ATTRIBUTE_IDS: AttributeId[] = ATTRIBUTES.map((attribute) => attribute.id)

/** Chaque niveau d'un héros (le premier aussi) lui donne ces points d'attributs à répartir. */
export const HERO_ATTRIBUTE_POINTS = 3
/** Après HERO_YOUTH_LEVEL, chaque niveau n'en donne plus qu'un. */
export const HERO_LATE_ATTRIBUTE_POINTS = 1
/** Un héros au niveau 1, sans attributs : son attaque et sa vie. Chaque niveau les multiplie par HERO_GROWTH, puis par HERO_LATE_GROWTH après HERO_YOUTH_LEVEL. */
export const HERO_ATTACK = 200
export const HERO_HEALTH = 1000
export const HERO_GROWTH = 1.25
export const HERO_LATE_GROWTH = 1.08
/** Chaque point de Force : +5 % d'attaque ; de Vigueur : +5 % de vie et +2 d'armure. */
export const STRENGTH_ATTACK = 0.05
export const VIGOR_HEALTH = 0.05
export const VIGOR_DEFENSE = 2
/** Chaque point d'Adresse : +1 % de précision (jusqu'à 100 %) et de coups critiques, +0,5 % d'esquive. */
export const AGILITY_PRECISION = 0.01
export const AGILITY_CRITICAL = 0.01
export const AGILITY_DODGE = 0.005
/** Chaque point d'Esprit : +5 % de puissance pour sa compétence active, et son armée perd 2 % de moral en moins (la moitié au plus). */
export const SPIRIT_POWER = 0.05
export const SPIRIT_MORALE = 0.02
export const SPIRIT_MORALE_MAX = 0.5
/**
 * Le héros attire les coups : quand les monstres répartissent les leurs, il compte comme autant de
 * soldats. Au milieu d'une petite armée, il est donc exposé ; dans une grande, bien moins.
 */
export const HERO_PRESENCE = 10
/** Sa rage : pleine à RAGE_MAX, elle monte de RAGE_PER_ROUND à chaque manche où il est debout (sa compétence, toutes les quatre manches). */
export const RAGE_MAX = 100
export const RAGE_PER_ROUND = 25
/** Quand le héros tombe, son armée perd ce moral d'un coup. */
export const HERO_FALL_MORALE = 25
/** Tombé (ou resté sans armée), il se repose à la cité tout ce temps avant de se battre de nouveau en personne. */
export const HERO_REST_SECONDS = 10 * 60

// --- L'équipement des héros ---
// Les monstres vaincus laissent parfois un objet : une arme, une armure ou un bijou, plus ou moins rare.
// Il rejoint le coffre de la cité, et un héros l'équipe (à la cité) : chaque objet donne des points
// d'attributs, d'autant plus qu'il est rare, et que les monstres qui le gardaient étaient forts.

export type SlotId = 'weapon' | 'armor' | 'jewel'

export interface SlotDef {
  id: SlotId
  name: string
  icon: string
  /** « Aucune arme », pour un emplacement vide. */
  empty: string
}

/** Les trois emplacements d'un héros. */
export const SLOTS: SlotDef[] = [
  { id: 'weapon', name: 'Arme', icon: '⚔️', empty: 'Aucune arme' },
  { id: 'armor', name: 'Armure', icon: '🛡️', empty: 'Aucune armure' },
  { id: 'jewel', name: 'Bijou', icon: '💍', empty: 'Aucun bijou' },
]

export type RarityId = 'common' | 'rare' | 'epic' | 'legendary'

export interface RarityDef {
  id: RarityId
  name: string
  /** Les points d'attributs d'un objet de niveau 1 ; chaque niveau au-dessus en ajoute ITEM_LEVEL_STEP fois autant. */
  points: number
  /** Sa chance, quand un objet tombe (sans rareté minimale). */
  chance: number
  /** L'or qu'il rapporte, fondu, au niveau 1 (il grandit comme ses points). */
  salvage: number
}

/** Les raretés, de la plus courante à la plus rare. */
export const RARITIES: RarityDef[] = [
  { id: 'common', name: 'Commun', points: 3, chance: 0.6, salvage: 40 },
  { id: 'rare', name: 'Rare', points: 6, chance: 0.28, salvage: 120 },
  { id: 'epic', name: 'Épique', points: 10, chance: 0.1, salvage: 300 },
  { id: 'legendary', name: 'Légendaire', points: 15, chance: 0.02, salvage: 800 },
]

export type ItemKindId = 'sword' | 'axe' | 'bow' | 'staff' | 'mail' | 'plate' | 'cloak' | 'robe' | 'ring' | 'amulet' | 'brooch' | 'talisman'

export interface ItemKindDef {
  id: ItemKindId
  name: string
  /** Le nom d'un objet légendaire de cette sorte : il n'y en a pas deux pareils. */
  legend: string
  icon: string
  slot: SlotId
  /** La part de ses points qui va à chaque attribut (leur somme fait 1). */
  weights: Partial<Attributes>
}

export const ITEM_KINDS: ItemKindDef[] = [
  // Les armes.
  { id: 'sword', name: 'Épée longue', legend: 'Lame de l’Aube', icon: '🗡️', slot: 'weapon', weights: { strength: 1 } },
  {
    id: 'axe',
    name: 'Hache de guerre',
    legend: 'Fendeuse de montagnes',
    icon: '🪓',
    slot: 'weapon',
    weights: { strength: 0.7, vigor: 0.3 },
  },
  { id: 'bow', name: 'Arc de frêne', legend: 'Arc du Vent d’Ouest', icon: '🏹', slot: 'weapon', weights: { agility: 1 } },
  { id: 'staff', name: 'Bâton runique', legend: 'Sceptre des Brumes', icon: '🪄', slot: 'weapon', weights: { spirit: 1 } },
  // Les armures.
  { id: 'mail', name: 'Cotte de mailles', legend: 'Haubert des Sept Forges', icon: '⛓️', slot: 'armor', weights: { vigor: 1 } },
  {
    id: 'plate',
    name: 'Cuirasse',
    legend: 'Cuirasse du Dragon d’airain',
    icon: '🛡️',
    slot: 'armor',
    weights: { vigor: 0.6, strength: 0.4 },
  },
  {
    id: 'cloak',
    name: 'Cape de rôdeur',
    legend: 'Manteau d’Ombrefeuille',
    icon: '🧥',
    slot: 'armor',
    weights: { agility: 0.6, vigor: 0.4 },
  },
  {
    id: 'robe',
    name: 'Robe d’arcaniste',
    legend: 'Robe des Étoiles filantes',
    icon: '👘',
    slot: 'armor',
    weights: { spirit: 0.7, vigor: 0.3 },
  },
  // Les bijoux.
  { id: 'ring', name: 'Anneau gravé', legend: 'Anneau de la Lune pâle', icon: '💍', slot: 'jewel', weights: { spirit: 1 } },
  {
    id: 'amulet',
    name: 'Amulette de vie',
    legend: 'Cœur de la Forêt',
    icon: '📿',
    slot: 'jewel',
    weights: { vigor: 0.5, spirit: 0.5 },
  },
  { id: 'brooch', name: 'Broche de faucon', legend: 'Plume du Grand Faucon', icon: '🪶', slot: 'jewel', weights: { agility: 1 } },
  {
    id: 'talisman',
    name: 'Talisman de guerre',
    legend: 'Talisman des Mille Batailles',
    icon: '🧿',
    slot: 'jewel',
    weights: { strength: 0.5, agility: 0.5 },
  },
]

/** Chaque niveau d'un objet au-dessus du premier ajoute cette part de ses points (et de sa valeur fondue). */
export const ITEM_LEVEL_STEP = 0.25
/**
 * La chance qu'un adversaire vaincu laisse un objet, et sa rareté minimale : une bande, un envahisseur,
 * un raid, un raid du grand assaut, un camp, un chef d'un grand campement (gardien, garde d'élite, tour),
 * et son seigneur.
 */
export const ITEM_DROPS: Record<
  'band' | 'invader' | 'raid' | 'assault' | 'camp' | 'guardians' | 'chief' | 'warlord',
  { chance: number; min: RarityId }
> = {
  band: { chance: 0.08, min: 'common' },
  invader: { chance: 0.25, min: 'common' },
  raid: { chance: 0.15, min: 'common' },
  assault: { chance: 1, min: 'rare' },
  camp: { chance: 0.4, min: 'common' },
  /** Une compagnie de gardiens d'un lieu saint. */
  guardians: { chance: 0.4, min: 'common' },
  chief: { chance: 1, min: 'rare' },
  warlord: { chance: 1, min: 'epic' },
}
/** Le coffre de la cité garde au plus ce nombre d'objets ; plein, un objet trouvé est fondu aussitôt en or. */
export const CHEST_MAX = 40

// --- La carte des alentours ---

/** Un point de la carte, en unités de carte. */
export interface Point {
  x: number
  y: number
}

// Les alentours de la cité sont la carte commune (sa taille : WORLD, plus bas) : ses montagnes, ses
// grands campements et ses camps sont calculés par geography.ts.

// --- La carte commune ---
// Le monde que partageront les joueurs, à l'échelle d'un royaume de Rise of Kingdoms : quelques milliers
// de cités. Ses zones forment des anneaux autour du centre, de plus en plus riches et dangereuses vers
// lui : les cités naissent dans la zone extérieure, et les meilleures terres sont au centre. Des barrières
// de montagnes séparent les zones ; chaque passage est gardé par un grand campement (une porte qu'ouvre la
// clef de son gardien). Chaque zone est partagée en régions, chacune avec son terrain, qui décide des
// gisements qu'on y trouve. Des lieux saints, dans toutes les zones, se capturent et se défendent : ils
// profitent à la guilde qui les tient. geography.ts calcule cette carte à partir de ces chiffres,
// toujours la même. Pour l'instant, chaque joueur y joue seul.

export type TerrainId = 'plains' | 'forest' | 'hills' | 'marsh' | 'ancient'

export interface TerrainDef {
  id: TerrainId
  name: string
  icon: string
  /** La ressource que ses gisements donnent le plus souvent. */
  resource: ResourceId
}

export const TERRAINS: TerrainDef[] = [
  { id: 'plains', name: 'Plaines', icon: '🌾', resource: 'food' },
  { id: 'forest', name: 'Forêts', icon: '🌲', resource: 'wood' },
  { id: 'hills', name: 'Collines', icon: '⛰️', resource: 'stone' },
  { id: 'marsh', name: 'Marais', icon: '🐸', resource: 'mana' },
  { id: 'ancient', name: 'Terres anciennes', icon: '✨', resource: 'gold' },
]

/** Une région : une part d'une zone, avec son nom et son terrain. */
export interface RegionDef {
  name: string
  terrain: TerrainId
}

export interface ZoneDef {
  id: number
  name: string
  /**
   * Ses régions, qui se partagent l'anneau à parts égales, dans le sens des aiguilles d'une montre à
   * partir de l'est.
   */
  regions: RegionDef[]
}

/** Les zones, de l'extérieur vers le centre. */
export const ZONES: ZoneDef[] = [
  {
    id: 1,
    name: 'Les Marches',
    regions: [
      { name: 'Plaines d’Aubeval', terrain: 'plains' },
      { name: 'Forêt des Murmures', terrain: 'forest' },
      { name: 'Collines Rousses', terrain: 'hills' },
      { name: 'Marais de Brumefonde', terrain: 'marsh' },
      { name: 'Plaines de Hautblé', terrain: 'plains' },
      { name: 'Forêt de Sombrebois', terrain: 'forest' },
      { name: 'Collines du Vent', terrain: 'hills' },
      { name: 'Marais des Saules', terrain: 'marsh' },
      { name: 'Plaines du Couchant', terrain: 'plains' },
      { name: 'Forêt de Chênefer', terrain: 'forest' },
      { name: 'Collines Grises', terrain: 'hills' },
      { name: 'Marais de Noirjonc', terrain: 'marsh' },
      { name: 'Plaines d’Orvalle', terrain: 'plains' },
      { name: 'Forêt des Lueurs', terrain: 'forest' },
      { name: 'Collines de Cendremont', terrain: 'hills' },
      { name: 'Marais des Lanternes', terrain: 'marsh' },
    ],
  },
  {
    id: 2,
    name: 'Les Terres sauvages',
    regions: [
      { name: 'Hauts de Pierrecendre', terrain: 'hills' },
      { name: 'Tourbières d’Ombre', terrain: 'marsh' },
      { name: 'Lande Dorée', terrain: 'plains' },
      { name: 'Bois Anciens', terrain: 'forest' },
      { name: 'Monts Brisés', terrain: 'hills' },
      { name: 'Fondrières de Brume', terrain: 'marsh' },
      { name: 'Steppe des Rois', terrain: 'plains' },
      { name: 'Sylve Profonde', terrain: 'forest' },
    ],
  },
  { id: 3, name: 'Le Cœur du royaume', regions: [{ name: 'Le Cœur du royaume', terrain: 'ancient' }] },
]

/** La carte commune est un carré de ce côté, en unités de carte (les premiers alentours faisaient 3 000 sur 1 200). */
export const MAP_SIZE = 16000
/** La taille de la carte, où marchent les armées. */
export const WORLD: { width: number; height: number } = { width: MAP_SIZE, height: MAP_SIZE }
/**
 * Le monde partagé : la carte montre les cités des autres joueurs jusqu'à cette distance de la sienne, et au plus
 * autant (les plus proches).
 */
export const NEIGHBOURS_RADIUS = 5000
export const NEIGHBOURS_MAX = 400

/** Les armées des autres joueurs, sur les terres explorées et jusqu'à NEIGHBOURS_RADIUS : au plus autant, les plus proches. */
export const SIGHTINGS_MAX = 100
/** Le navigateur relit ces armées à ce rythme ; entre deux lectures, il les fait avancer sur le bout de chemin reçu… */
export const SIGHT_REFRESH_SECONDS = 15
/** … qui ne va pas plus loin que cela : on voit passer une armée, sans connaître son but. */
export const SIGHT_HORIZON_SECONDS = 40
/** Une armée qui se bat ou récolte, sans nouvelles de son joueur depuis ce temps, ne se montre plus : on ne sait plus où elle est. */
export const TRACE_SECONDS = 10 * 60
/** Ce qu'on devine de la taille d'une armée qui passe, à partir de ce nombre de troupes ; pour en savoir plus, il faut espionner. */
export const ARMY_SIZES = [
  { id: 'small', name: 'Petite troupe', from: 0 },
  { id: 'medium', name: 'Armée', from: 50 },
  { id: 'large', name: 'Grande armée', from: 200 },
  { id: 'huge', name: 'Armée immense', from: 600 },
] as const
export type ArmySizeId = (typeof ARMY_SIZES)[number]['id']

/**
 * Les barrières de montagnes entre les zones, de l'extérieur vers le centre : l'anneau qu'elles
 * occupent (leurs rayons), leurs passages (un au milieu de chaque part égale de l'anneau) et le rayon du
 * cirque de chaque grand campement.
 */
export const BARRIERS: { inner: number; outer: number; passes: number; cirque: number }[] = [
  { inner: 4700, outer: 5000, passes: 16, cirque: 260 },
  { inner: 2000, outer: 2300, passes: 8, cirque: 300 },
]
/** Le mur d'un cirque : son épaisseur, et le nombre de ses côtés (l'entrée et la porte en prennent un chacune). */
export const CIRQUE_WALL = 140
export const CIRQUE_SIDES = 10

/**
 * Les barrières sont des chaînes sinueuses : de chaque côté, leur bord s'écarte du milieu de l'anneau
 * selon une somme de vagues (le nombre de vagues sur un tour de la barrière, et leur hauteur), sans
 * jamais s'en approcher à moins de BARRIER_MIN_REACH (la chaîne reste fermée) ni s'en éloigner de plus de
 * BARRIER_MAX_REACH. Près d'un passage, le bord revient doucement à l'anneau, sur BARRIER_TAPER (en tours),
 * pour s'appuyer sur le mur du cirque.
 */
export const BARRIER_WAVES: { counts: number[]; heights: number[] }[] = [
  { counts: [7, 17, 41], heights: [100, 55, 25] },
  { counts: [4, 9, 19], heights: [90, 50, 22] },
]
export const BARRIER_BASE_REACH = 170
export const BARRIER_MIN_REACH = 80
export const BARRIER_MAX_REACH = 360
export const BARRIER_TAPER = 0.012

/**
 * Entre deux régions voisines d'une même zone, une crête de montagnes, de la barrière qui borde la zone
 * vers l'extérieur : sa ligne de faîte serpente (RIDGE_SWAY : jusqu'où elle s'écarte de la limite, selon
 * la zone ; RIDGE_WAVES : la longueur de ses vagues), son épaisseur varie autour de 2 × RIDGE_HALF_WIDTH,
 * et des cols la coupent (RIDGE_COLS par crête, selon la zone, chacun large de COL_WIDTH) : on y passe
 * librement. La ligne de faîte compte un point tous les RIDGE_STEP.
 */
export const RIDGE_SWAY = [260, 180]
export const RIDGE_WAVES = [2300, 950]
export const RIDGE_HALF_WIDTH = 90
export const RIDGE_WIDTH_WAVE = 25
export const RIDGE_COLS = [3, 2]
export const COL_WIDTH = 300
export const RIDGE_STEP = 100
/** Aucune cité ne naît aussi près d'une montagne. */
export const START_MOUNTAIN_CLEAR = 150

/**
 * Les places de départ des cités : un nid d'abeilles sur toute la zone extérieure, une place tous les
 * START_SPACING (un peu décalée, START_JITTER au plus, pour ne pas faire de lignes droites). Aucune
 * place plus près du centre que START_INNER, ni à moins de START_MARGIN du bord, ni à moins de
 * START_CLEAR de l'entrée d'un grand campement ou d'un lieu saint : il reste de la place pour y aller.
 */
export const START_SPACING = 260
export const START_JITTER = 50
export const START_INNER = 5400
export const START_MARGIN = 250
export const START_CLEAR = 600

/** Les lieux saints : chacun se capture et se défend, et profite à la guilde qui le tient. */
export type ShrineKindId = 'shrine' | 'temple' | 'greatTemple' | 'altar'

export interface ShrineKindDef {
  id: ShrineKindId
  name: string
  icon: string
  /** Sa zone. */
  zone: number
  /**
   * Les compagnies de gardiens qui le tiennent : la première guilde dont les membres les ont toutes vaincues
   * (chacun avec ses armées, les victoires s'additionnent) prend le lieu.
   */
  companies: number
  /**
   * Ce que sont ses gardiens : les défenseurs de cette sorte de camp, les mêmes dans chaque lieu de cette sorte (ceux
   * d'un camp valent à peu près une bande de son niveau).
   */
  guardians: CampKindId
  /**
   * La force d'une compagnie : tant de fois ces défenseurs, grandis comme pour une cité du Château GUARDIANS_CASTLE
   * (placeGrowth), la même pour tous. À ce Château, une bonne armée vainc seule une compagnie d'un sanctuaire, plusieurs
   * armées plus sûrement.
   */
  strength: number
  /** Ce qu'il rapporte à chaque cité de la guilde qui le tient : en plus, cette part de la ressource de sa région… */
  regional: number
  /** …et ces effets, comme ceux des recherches (`perLevel` : ce qu'il donne). Les avantages des lieux s'additionnent. */
  effects: TechEffect[]
}

/** Le Château à la mesure duquel sont les gardiens des lieux saints. */
export const GUARDIANS_CASTLE = 8

export const SHRINE_KINDS: ShrineKindDef[] = [
  { id: 'shrine', name: 'Sanctuaire', icon: '🏛️', zone: 1, companies: 30, guardians: 'trollLair', strength: 1, regional: 0.1, effects: [] },
  { id: 'temple', name: 'Temple', icon: '🏛️', zone: 2, companies: 40, guardians: 'wyvernNest', strength: 2, regional: 0.2, effects: [] },
  {
    id: 'greatTemple',
    name: 'Grand temple',
    icon: '🏛️',
    zone: 3,
    companies: 50,
    guardians: 'wyvernNest',
    strength: 3,
    regional: 0,
    effects: [
      { kind: 'attack', perLevel: 0.05 },
      { kind: 'health', perLevel: 0.05 },
    ],
  },
  {
    id: 'altar',
    name: 'Autel des Anciens',
    icon: '🌟',
    zone: 3,
    companies: 60,
    guardians: 'wyvernNest',
    strength: 4,
    regional: 0,
    effects: [
      { kind: 'attack', perLevel: 0.1 },
      { kind: 'health', perLevel: 0.1 },
    ],
  },
]
/**
 * La guilde qui tient un lieu saint le défend en continuant d'y vaincre des gardiens : chaque victoire de ses
 * membres ajoute une compagnie à vaincre pour les autres guildes, jusqu'à tant de fois ses compagnies (le double).
 */
export const PLACE_REINFORCE_MAX = 2
/**
 * Où se dressent les lieux saints : un sanctuaire au milieu de chaque région des Marches (à ce rayon),
 * un temple au milieu de chaque région des Terres sauvages, et au Cœur, quatre grands temples autour
 * de l'Autel des Anciens, au centre.
 */
export const SHRINE_RING = 6800
export const TEMPLE_RING = 3500
export const GREAT_TEMPLE_RING = 1200
export const GREAT_TEMPLES = 4

/**
 * La force des monstres selon la zone, des Marches au Cœur (le niveau que voit le joueur). Dans chaque
 * zone, les plus faibles vivent au bord extérieur (pour les Marches, le bord de la carte), les plus
 * forts près de sa barrière.
 */
export const ZONE_LEVELS: [number, number][] = [
  [1, 8],
  [9, 15],
  [16, 21],
]

/**
 * Les repaires possibles des bandes, les places des gisements et celles des camps : un par case de ces
 * grilles, un peu déplacé (toujours le même), sur une terre libre. Les camps n'ont de places que dans les
 * Marches pour l'instant (les zones plus profondes auront les leurs, avec leurs monstres).
 */
export const BAND_CELL = 200
export const NODE_CELL = 240
export const CAMP_CELL = 300
/**
 * Ce qui reste libre autour : d'un lieu saint, d'une place de départ (chacune peut accueillir la cité d'un
 * joueur : ni camp, ni repaire de bande, ni gisement n'y viennent), d'un camp (pour une bande, un gisement, une
 * armée ou un autre camp).
 */
export const PLACE_CLEAR = 300
export const START_CAMP_CLEAR = 110
export const START_SPOT_CLEAR = 120
export const CAMP_SPOT_CLEAR = 150

/** Les grands campements de la carte commune : le niveau de leurs bandes, selon leur barrière (leur seigneur en a un de plus). */
export const ENCAMPMENT_LEVELS = [8, 15]

/** Les raids partent de points autour de la cité qu'ils visent, à cette distance, d'où rien ne les sépare d'elle. */
export const RAID_GATE_DISTANCE = 900
export const RAID_GATE_DIRECTIONS = 12

/** Vitesse de marche des armées, en unités de carte par seconde (Marche forcée l'augmente). */
export const MARCH_SPEED = 10
/** Un plan de marche compte au plus autant d'étapes, après l'ordre en cours. */
export const PLAN_MAX_STEPS = 8
/** Tant que des armées sont dehors, le monde avance par pas d'une seconde. */
export const WORLD_TICK_SECONDS = 1

// --- Monstres et camps ---

/** Les boss de la grande carte (en ligne) : d'énormes créatures, qui gardent leurs blessures d'un combat à l'autre. */
export type BossId = 'titanBoar' | 'spiderQueen' | 'stoneColossus' | 'hydra'

export type MonsterId =
  | 'wolf'
  | 'goblin'
  | 'skeleton'
  | 'shaman'
  | 'troll'
  | 'boar'
  | 'wyvern'
  // Les monstres des paliers suivants : ils n'apparaissent qu'avec le Château (voir BandKindDef.tier).
  | 'bear'
  | 'spider'
  | 'wraith'
  | 'golem'
  | 'harpy'
  | 'lich'
  | 'mammoth'
  | 'scorpion'
  | 'vampire'
  | 'behemoth'
  | 'chimera'
  | 'demon'
  // Les boss (voir BOSSES), et les petits que la Reine araignée appelle pendant le combat.
  | BossId
  | 'spiderling'

export interface MonsterDef {
  id: MonsterId
  name: string
  icon: string
  /** Famille de troupe dont le monstre a les forces et les faiblesses. */
  family: Family
  attack: number
  health: number
  /** L'expérience que gagne le héros d'une armée pour chacun de ces monstres vaincus. */
  xp: number
  /** Le palier où il apparaît : 1 dès le début, puis un de plus tous les RANK_STEP niveaux du Château. */
  tier: number
  /**
   * Un monstre qui lance des sorts : ce que coûte son sort, comme pour les mages (voir UnitDef.spellCost).
   * À court de mana, il ne frappe qu'à STAFF_ATTACK de son attaque.
   */
  spellCost?: number
  /**
   * Ses caractéristiques de combat qui diffèrent de celles de sa famille (FAMILY_STATS), et ses traits :
   * les squelettes en os résistent aux lames, les spectres ne craignent que la magie, les trolls se
   * régénèrent, les vouivres et les harpies volent, les araignées, les scorpions et les vouivres empoisonnent.
   */
  stats?: Partial<CombatStats>
}

/** Ce qu'ont en commun les monstres qui lancent des sorts. */
const SPELLCASTER = { family: 'mage', spellCost: ATTACK_SPELL_COST } as const

export const MONSTERS: MonsterDef[] = [
  { id: 'wolf', name: 'Loups', icon: '🐺', family: 'rider', attack: 12, health: 40, xp: 5, tier: 1, stats: { dodge: 0.2 } },
  {
    id: 'goblin',
    name: 'Gobelins',
    icon: '👺',
    family: 'warrior',
    attack: 8,
    health: 35,
    xp: 4,
    tier: 1,
    stats: { defense: 15, dodge: 0.1, critical: 0.08 },
  },
  {
    id: 'skeleton',
    name: 'Squelettes archers',
    icon: '💀',
    family: 'archer',
    attack: 11,
    health: 25,
    xp: 4,
    tier: 1,
    stats: { defense: 50, resistance: 0, fearless: true },
  },
  { id: 'shaman', name: 'Chamans', icon: '🔥', ...SPELLCASTER, attack: 27, health: 20, xp: 6, tier: 1 },
  {
    id: 'troll',
    name: 'Trolls',
    icon: '👹',
    family: 'warrior',
    attack: 40,
    health: 400,
    xp: 30,
    tier: 1,
    stats: { defense: 30, speed: 1, regen: 0.005 },
  },
  // Les monstres de la fin de partie : des sangliers énormes, qui chargent comme des cavaliers, et
  // les vouivres, des serpents ailés des vieilles légendes, dont le venin agit comme une magie.
  {
    id: 'boar',
    name: 'Sangliers géants',
    icon: '🐗',
    family: 'rider',
    attack: 20,
    health: 110,
    xp: 10,
    tier: 1,
    stats: { critical: 0.15 },
  },
  {
    id: 'wyvern',
    name: 'Vouivres',
    icon: '🐍',
    family: 'mage',
    attack: 55,
    health: 260,
    xp: 40,
    tier: 1,
    stats: { flying: true, poison: 0.3 },
  },
  // Les monstres du palier II (Château 11 à 20) : deux fois plus forts environ, comme les troupes d'un rang de plus.
  { id: 'bear', name: 'Ours des cavernes', icon: '🐻', family: 'rider', attack: 40, health: 220, xp: 21, tier: 2, stats: { defense: 35 } },
  {
    id: 'spider',
    name: 'Araignées géantes',
    icon: '🕷️',
    family: 'archer',
    attack: 30,
    health: 90,
    xp: 12,
    tier: 2,
    stats: { dodge: 0.15, poison: 0.4 },
  },
  {
    id: 'wraith',
    name: 'Spectres',
    icon: '👻',
    ...SPELLCASTER,
    attack: 90,
    health: 80,
    xp: 16,
    tier: 2,
    stats: { defense: 80, resistance: 0, dodge: 0.25, fearless: true },
  },
  // Le palier III (Château 21 à 30).
  {
    id: 'golem',
    name: 'Golems de pierre',
    icon: '🗿',
    family: 'warrior',
    attack: 80,
    health: 800,
    xp: 58,
    tier: 3,
    stats: { defense: 100, resistance: 30, speed: 1, fearless: true },
  },
  {
    id: 'harpy',
    name: 'Harpies',
    icon: '🦅',
    family: 'archer',
    attack: 60,
    health: 180,
    xp: 24,
    tier: 3,
    stats: { flying: true, dodge: 0.2 },
  },
  {
    id: 'lich',
    name: 'Liches',
    icon: '☠️',
    ...SPELLCASTER,
    attack: 180,
    health: 160,
    xp: 32,
    tier: 3,
    stats: { resistance: 60, fearless: true },
  },
  // Le palier IV (Château 31 à 40).
  {
    id: 'mammoth',
    name: 'Mammouths de guerre',
    icon: '🦣',
    family: 'rider',
    attack: 160,
    health: 880,
    xp: 86,
    tier: 4,
    stats: { defense: 40, speed: 2 },
  },
  {
    id: 'scorpion',
    name: 'Scorpions géants',
    icon: '🦂',
    family: 'archer',
    attack: 120,
    health: 360,
    xp: 48,
    tier: 4,
    stats: { defense: 60, poison: 0.4 },
  },
  {
    id: 'vampire',
    name: 'Seigneurs vampires',
    icon: '🧛',
    ...SPELLCASTER,
    attack: 360,
    health: 320,
    xp: 64,
    tier: 4,
    stats: { resistance: 50, regen: 0.005 },
  },
  // Le palier V (Château 41 à 50).
  {
    id: 'behemoth',
    name: 'Béhémoths',
    icon: '🦖',
    family: 'warrior',
    attack: 320,
    health: 3200,
    xp: 230,
    tier: 5,
    stats: { defense: 80, speed: 1 },
  },
  { id: 'chimera', name: 'Chimères', icon: '🦁', family: 'rider', attack: 320, health: 1760, xp: 172, tier: 5, stats: { critical: 0.2 } },
  {
    id: 'demon',
    name: 'Démons des abîmes',
    icon: '😈',
    ...SPELLCASTER,
    attack: 720,
    health: 640,
    xp: 127,
    tier: 5,
    stats: { resistance: 60, fearless: true },
  },
  // Les boss : chacun de ces « monstres » est un centième de la créature (BOSS_PARTS) : sa vie, et la force de ses coups,
  // qui baissent donc ensemble. Sa bande en compte cent quand elle est au complet.
  {
    id: 'titanBoar',
    name: 'Sanglier titanesque',
    icon: '🐗',
    family: 'rider',
    attack: 90,
    health: 600,
    xp: 6,
    tier: 1,
    stats: { defense: 30, dodge: 0, fearless: true },
  },
  {
    id: 'spiderQueen',
    name: 'Reine araignée',
    icon: '🕷️',
    family: 'archer',
    attack: 480,
    health: 8000,
    xp: 40,
    tier: 2,
    stats: { defense: 20, dodge: 0.1, poison: 0.5, fearless: true },
  },
  {
    id: 'stoneColossus',
    name: 'Colosse de pierre',
    icon: '🗿',
    family: 'warrior',
    attack: 2500,
    health: 40000,
    xp: 120,
    tier: 3,
    stats: { defense: 250, resistance: 0, speed: 1, dodge: 0, fearless: true },
  },
  {
    id: 'hydra',
    name: 'Hydre à cinq têtes',
    icon: '🐲',
    family: 'mage',
    attack: 5500,
    health: 200_000,
    xp: 800,
    tier: 5,
    stats: { defense: 60, resistance: 60, speed: 2, magic: false, dodge: 0, fearless: true },
  },
  {
    id: 'spiderling',
    name: 'Petites araignées',
    icon: '🕸️',
    family: 'archer',
    attack: 60,
    health: 250,
    xp: 1,
    tier: 2,
    stats: { poison: 0.3 },
  },
]

export type CampKindId = 'wolfDen' | 'goblinCamp' | 'hauntedRuins' | 'trollLair' | 'wyvernNest'

/** Une sorte de camp : sur la carte, chaque camp est d'une sorte, qui dit son nom, ses défenseurs et son butin. */
export interface CampKindDef {
  id: CampKindId
  name: string
  level: number
  defenders: Partial<Record<MonsterId, number>>
  /** Ce que l'armée rapporte en cas de victoire. */
  loot: Partial<Resources>
}

/**
 * Les sortes de camps. Les défenseurs d'une sorte valent à peu près une bande de son niveau (une Tanière de
 * loups, une Meute de loups ; un Nid de la vouivre, une bande de vouivres du niveau 5) : un camp en compte
 * CAMP_STRENGTH fois plus, grandis comme les bandes de ce niveau (campGrowth).
 */
export const CAMP_KINDS: CampKindDef[] = [
  {
    id: 'wolfDen',
    name: 'Tanière de loups',
    level: 1,
    defenders: { wolf: 5 },
    loot: { food: 250, wood: 150 },
  },
  {
    id: 'goblinCamp',
    name: 'Campement gobelin',
    level: 2,
    defenders: { goblin: 9, shaman: 3 },
    loot: { food: 400, wood: 400, stone: 250, gold: 80 },
  },
  {
    id: 'hauntedRuins',
    name: 'Ruines hantées',
    level: 3,
    defenders: { skeleton: 20, shaman: 5 },
    loot: { stone: 700, gold: 250, mana: 100 },
  },
  {
    id: 'trollLair',
    name: 'Antre du troll',
    level: 4,
    defenders: { troll: 2, goblin: 28, wolf: 12 },
    loot: { food: 1200, wood: 1200, stone: 900, gold: 450, mana: 200 },
  },
  {
    // Le plus redoutable des camps : les vouivres y gardent leur nid.
    id: 'wyvernNest',
    name: 'Nid de la vouivre',
    level: 5,
    defenders: { wyvern: 3, boar: 11, troll: 2 },
    loot: { food: 1500, wood: 1500, stone: 1500, gold: 800, mana: 500 },
  },
]

/** Le nom d'un camp de la carte : `camp-57` (son numéro, pris comme ceux des bandes et des gisements). */
export type CampId = string

/**
 * Les camps apparaissent au hasard autour du joueur, comme les bandes et les gisements : jusqu'à CITY_CAMPS
 * dans la zone d'activité de la cité (START_CAMPS dès le début de la partie), et ARMY_CAMPS de plus autour
 * de chaque armée qui s'en est éloignée. Tant qu'une zone a de la place, un nouveau camp s'installe toutes les
 * CAMP_SPAWN_SECONDS ; un camp vaincu disparaît, et un autre viendra s'installer ailleurs.
 */
export const START_CAMPS = 3
export const CITY_CAMPS = 3
export const ARMY_CAMPS = 1
export const CAMP_SPAWN_SECONDS = 30 * 60

/**
 * Un grand campement se repeuple toutes les 2 heures pendant les essais (toutes les 8 heures une fois le
 * jeu en ligne).
 */
export const CAMP_RESPAWN_SECONDS = 2 * 60 * 60

/**
 * Le mode d'essai, pour tester seul ce qui demande normalement plusieurs joueurs : les troupes du
 * joueur et son dragon frappent et encaissent autant de fois plus. Seulement sans compte.
 */
export const TRIAL_BOOST = 10

// --- Les bandes de monstres ---
// Elles apparaissent peu à peu sur la carte des alentours, d'autant plus fortes qu'elles sont loin
// de la cité, et patrouillent autour de leur repaire. Chacune a une zone autour d'elle (sa zone
// d'aggro) : elle attaque toute armée qui y entre.

export type BandKindId =
  | 'wolves'
  | 'goblins'
  | 'skeletons'
  | 'trolls'
  | 'boars'
  | 'wyverns'
  // Celles du grand campement, qu'on ne croise nulle part ailleurs.
  | 'crocs'
  | 'keeper'
  | 'eliteGuard'
  | 'warlord'
  | 'watchtower'
  | BossId
  // Celles des paliers suivants.
  | 'bears'
  | 'spiders'
  | 'wraiths'
  | 'golems'
  | 'harpies'
  | 'liches'
  | 'mammoths'
  | 'scorpions'
  | 'vampires'
  | 'behemoths'
  | 'chimeras'
  | 'demons'

/** La vie d'un boss est découpée en autant de parts : sa bande compte une « troupe » par part encore debout. */
export const BOSS_PARTS = 100

export interface BossDef {
  /** Le même nom pour sa bande (BAND_KINDS) et pour son monstre (MONSTERS). */
  id: BossId
  /** Son niveau, tel que le voit le joueur : celui des objets qu'il laisse. */
  level: number
  /** Où il vit, et ce qu'il fait, en quelques mots pour sa fiche. */
  home: string
  power: { icon: string; name: string; text: string }
  /** Une charge à la première manche, puis toutes les `every` manches : ses coups frappent `factor` fois plus fort. */
  charge?: { every: number; factor: number }
  /** Toutes les `every` manches, `count` petits viennent se battre, sans dépasser `max`. Ils s'en vont avec le combat. */
  brood?: { every: number; monster: MonsterId; count: number; max: number }
  /** Une manche où il perd moins que la part `below` de sa vie entière lui en rend la part `share`. */
  regrow?: { below: number; share: number }
  /** Vaincu, il revient ailleurs après ce temps, en heures. */
  returnHours: number
  /** La rareté minimale de son objet. */
  item: RarityId
  /** Le trophée du héros qui menait une armée à sa chute, une fois par héros : des points d'attributs, pour toujours. */
  trophy: { icon: string; name: string; attributes: Partial<Attributes> }
}

export const BOSSES: BossDef[] = [
  {
    id: 'titanBoar',
    level: 5,
    home: 'Il rôde dans les Marches, pas loin des cités. Un seul joueur peut en venir à bout.',
    power: { icon: '💢', name: 'Charge', text: 'À la première manche, puis toutes les 5 manches, ses coups frappent deux fois plus fort.' },
    charge: { every: 5, factor: 2 },
    returnHours: 6,
    item: 'rare',
    trophy: { icon: '🐗', name: 'Défense gravée', attributes: { strength: 2 } },
  },
  {
    id: 'spiderQueen',
    level: 11,
    home: 'Elle hante surtout les forêts, ses œufs sur le dos. Il faut un joueur fort, ou deux ou trois ensemble.',
    power: {
      icon: '🕸️',
      name: 'Couvée',
      text: 'Toutes les 4 manches, de petites araignées viennent la défendre. Son venin ronge tes troupes.',
    },
    brood: { every: 4, monster: 'spiderling', count: 20, max: 80 },
    returnHours: 24,
    item: 'rare',
    trophy: { icon: '🕷️', name: 'Crochet venimeux', attributes: { agility: 2 } },
  },
  {
    id: 'stoneColossus',
    level: 14,
    home: 'Il arpente surtout les collines. Un adversaire pour un ralliement.',
    power: {
      icon: '🪨',
      name: 'Peau de pierre',
      text: 'Son armure arrête près des trois quarts des coups physiques, mais rien contre la magie : amène des mages.',
    },
    returnHours: 48,
    item: 'epic',
    trophy: { icon: '🗿', name: 'Éclat du cœur', attributes: { vigor: 3 } },
  },
  {
    id: 'hydra',
    level: 21,
    home: 'Il n’y en a qu’une, et elle rôde au centre de la carte. Un adversaire pour un grand ralliement.',
    power: {
      icon: '🐲',
      name: 'Têtes qui repoussent',
      text: 'Une manche où elle perd moins de 1 % de sa vie, elle en regagne 0,5 %. Frappez fort, tous ensemble.',
    },
    regrow: { below: 0.01, share: 0.005 },
    returnHours: 72,
    item: 'epic',
    trophy: { icon: '🐲', name: 'Écaille de l’Hydre', attributes: { strength: 2, agility: 2, spirit: 2, vigor: 2 } },
  },
]
/** Laissé tranquille aussi longtemps, un boss blessé est de nouveau au complet. */
export const BOSS_HEAL_HOURS = 24
/** Une armée qui lui a pris cette part de sa vie dans le combat où il tombe est sûre d'avoir un objet ; moins, sa chance baisse d'autant. */
export const BOSS_ITEM_SHARE = 0.1
/** La carte est découpée en carrés de ce côté : un boss au plus dans chacun, qui revient chaque fois à une autre place (sur cette grille). */
export const BOSS_BLOCK = 1600
export const BOSS_CELL = 200
/** Un boss rôde à cette allure (une bande : PATROL_SPEED), d'une place de son carré à une autre à moins de BOSS_STRIDE, autant de fois avant de rentrer. */
export const BOSS_SPEED = 3
export const BOSS_STRIDE = 480
export const BOSS_STEPS = 16
/** En chemin, il passe au moins à cette distance des places des cités. */
export const BOSS_CITY_CLEAR = 75
/** Dans le carnet, l'endroit où l'on voit un boss se réécrit quand il s'en est éloigné d'autant. */
export const BOSS_NOTE_STEP = 150
/** L'Hydre vit à moins de cette distance du centre de la carte. */
export const HYDRA_RADIUS = 1500
/** Le carnet garde au plus autant de boss découverts. */
export const MAX_BOSS_NOTES = 60

export interface BandKindDef {
  id: BandKindId
  name: string
  /**
   * Les monstres d'une bande de niveau 1 : chaque niveau au-dessus multiplie leur nombre par
   * BAND_GROWTH. (Les sortes qui n'apparaissent qu'à un niveau élevé suivent le même calcul.)
   */
  monsters: Partial<Record<MonsterId, number>>
  /** Le butin d'une bande de niveau 1 : chaque niveau au-dessus le multiplie par BAND_LOOT_GROWTH. */
  loot: Partial<Resources>
  /** Cette sorte de bande n'apparaît qu'à partir de ce niveau. */
  minLevel: number
  /**
   * Son palier : 1 au bord de la carte ; les suivants vivent plus près du centre (le niveau de l'endroit).
   * Ses monstres sont calculés pour qu'une bande de niveau 1 vaille à peu près une bande du palier
   * d'avant de niveau 5.
   */
  tier: number
}

export const BAND_KINDS: BandKindDef[] = [
  { id: 'wolves', name: 'Meute de loups', monsters: { wolf: 5 }, loot: { food: 120, wood: 60 }, minLevel: 1, tier: 1 },
  {
    id: 'goblins',
    name: 'Pillards gobelins',
    monsters: { goblin: 8, shaman: 1 },
    loot: { food: 100, wood: 100, gold: 25 },
    minLevel: 1,
    tier: 1,
  },
  {
    id: 'skeletons',
    name: 'Patrouille de squelettes',
    monsters: { skeleton: 10, shaman: 2 },
    loot: { stone: 120, gold: 40, mana: 20 },
    minLevel: 2,
    tier: 1,
  },
  {
    id: 'trolls',
    name: 'Bande de trolls',
    monsters: { troll: 1, goblin: 12 },
    loot: { food: 300, wood: 200, stone: 200, gold: 80, mana: 40 },
    minLevel: 4,
    tier: 1,
  },
  {
    id: 'boars',
    name: 'Harde de sangliers',
    monsters: { boar: 4 },
    loot: { food: 260, wood: 120 },
    minLevel: 3,
    tier: 1,
  },
  {
    id: 'wyverns',
    name: 'Vol de vouivres',
    monsters: { wyvern: 1, boar: 3 },
    loot: { stone: 150, gold: 150, mana: 120 },
    minLevel: 5,
    tier: 1,
  },
  // Le grand campement : ses patrouilles et ses chefs. Ils n'apparaissent que là (d'où leur niveau
  // minimal, qu'aucune bande n'atteint ailleurs), et sont faits pour plusieurs armées à la fois.
  {
    id: 'crocs',
    name: 'Patrouille des Crocs',
    monsters: { troll: 1, boar: 3, wolf: 6 },
    loot: { food: 80, wood: 80, stone: 50, gold: 20 },
    minLevel: 99,
    tier: 1,
  },
  {
    id: 'keeper',
    name: 'Gardien de la clef',
    monsters: { troll: 3, wyvern: 1, goblin: 10 },
    loot: { gold: 60, mana: 30 },
    minLevel: 99,
    tier: 1,
  },
  {
    id: 'eliteGuard',
    name: 'Garde d’élite',
    monsters: { troll: 4, boar: 4 },
    loot: { food: 120, wood: 120, stone: 120 },
    minLevel: 99,
    tier: 1,
  },
  {
    id: 'warlord',
    name: 'Seigneur des Crocs',
    monsters: { troll: 6, wyvern: 3, boar: 6 },
    loot: { food: 300, wood: 300, stone: 300, gold: 150, mana: 80 },
    minLevel: 99,
    tier: 1,
  },
  {
    // Des archers postés sur une tour, qui voient venir de loin (WATCH_RADIUS).
    id: 'watchtower',
    name: 'Tour de guet',
    monsters: { skeleton: 6, goblin: 2 },
    loot: { wood: 100, stone: 100, gold: 20 },
    minLevel: 99,
    tier: 1,
  },
  // Les boss (voir BOSSES) : ni leur force ni leur butin ne grandissent avec leur niveau.
  {
    id: 'titanBoar',
    name: 'Sanglier titanesque',
    monsters: { titanBoar: BOSS_PARTS },
    loot: { food: 4000, wood: 4000, gold: 1000 },
    minLevel: 99,
    tier: 1,
  },
  {
    id: 'spiderQueen',
    name: 'Reine araignée',
    monsters: { spiderQueen: BOSS_PARTS },
    loot: { food: 15_000, wood: 15_000, gold: 5000, mana: 2000 },
    minLevel: 99,
    tier: 1,
  },
  {
    id: 'stoneColossus',
    name: 'Colosse de pierre',
    monsters: { stoneColossus: BOSS_PARTS },
    loot: { stone: 80_000, gold: 20_000, mana: 10_000 },
    minLevel: 99,
    tier: 1,
  },
  {
    id: 'hydra',
    name: 'Hydre à cinq têtes',
    monsters: { hydra: BOSS_PARTS },
    loot: { food: 200_000, wood: 200_000, stone: 200_000, gold: 80_000, mana: 40_000 },
    minLevel: 99,
    tier: 1,
  },
  // Le palier II (Château 11 à 20).
  { id: 'bears', name: 'Ours en maraude', monsters: { bear: 5 }, loot: { food: 1500, wood: 700 }, minLevel: 1, tier: 2 },
  {
    id: 'spiders',
    name: 'Nuée d’araignées',
    monsters: { spider: 9 },
    loot: { wood: 800, stone: 1000, gold: 300 },
    minLevel: 1,
    tier: 2,
  },
  {
    id: 'wraiths',
    name: 'Cortège de spectres',
    monsters: { wraith: 4, skeleton: 10 },
    loot: { stone: 900, gold: 400, mana: 300 },
    minLevel: 2,
    tier: 2,
  },
  // Le palier III (Château 21 à 30).
  { id: 'golems', name: 'Colonne de golems', monsters: { golem: 8 }, loot: { stone: 6000, gold: 1500 }, minLevel: 1, tier: 3 },
  {
    id: 'harpies',
    name: 'Volée de harpies',
    monsters: { harpy: 20 },
    loot: { food: 5000, wood: 4000, gold: 1200 },
    minLevel: 1,
    tier: 3,
  },
  {
    id: 'liches',
    name: 'Conclave des liches',
    monsters: { lich: 6, wraith: 12 },
    loot: { stone: 3000, gold: 2000, mana: 2000 },
    minLevel: 2,
    tier: 3,
  },
  // Le palier IV (Château 31 à 40).
  {
    id: 'mammoths',
    name: 'Troupeau de mammouths',
    monsters: { mammoth: 24 },
    loot: { food: 16000, wood: 10000 },
    minLevel: 1,
    tier: 4,
  },
  {
    id: 'scorpions',
    name: 'Essaim de scorpions',
    monsters: { scorpion: 44 },
    loot: { stone: 14000, gold: 4000 },
    minLevel: 1,
    tier: 4,
  },
  {
    id: 'vampires',
    name: 'Cour des vampires',
    monsters: { vampire: 20, harpy: 30 },
    loot: { stone: 6000, gold: 6000, mana: 6000 },
    minLevel: 2,
    tier: 4,
  },
  // Le palier V (Château 41 à 50).
  {
    id: 'behemoths',
    name: 'Béhémoths en marche',
    monsters: { behemoth: 40 },
    loot: { food: 34000, wood: 30000, stone: 20000 },
    minLevel: 1,
    tier: 5,
  },
  {
    id: 'chimeras',
    name: 'Meute de chimères',
    monsters: { chimera: 54 },
    loot: { food: 30000, gold: 12000 },
    minLevel: 1,
    tier: 5,
  },
  {
    id: 'demons',
    name: 'Légion démoniaque',
    monsters: { demon: 50, scorpion: 60 },
    loot: { gold: 15000, mana: 15000 },
    minLevel: 2,
    tier: 5,
  },
]

/** Une bande du grand campement : sa sorte, son repaire, son niveau, et si elle garde sa place. */
export interface EncampmentBandDef {
  kind: BandKindId
  home: Point
  level: number
  /** Un chef immobile : il attaque toute armée qui l'approche, mais ne fait pas de ronde. */
  still: boolean
}

/** Le nom d'un grand campement : sur la carte commune, celui de son passage. */
export type EncampmentId = string

/**
 * Un grand campement : un cirque dans une barrière de montagnes, fermé par une porte. Son gardien
 * garde la clef, ses patrouilles et ses chefs y vivent, des pièges sont cachés sur ses passages, et
 * tout revient toutes les CAMP_RESPAWN_SECONDS. `beyond` dit si un endroit se trouve au-delà de la
 * porte, du côté où elle mène : une armée qui s'y trouve peut toujours revenir, car la porte s'ouvre
 * de ce côté.
 */
export interface EncampmentDef {
  id: EncampmentId
  name: string
  /** La barrière qu'il permet de franchir (0 : celle qui entoure la zone extérieure). */
  barrier: number
  /** Le cirque : son centre et son rayon. */
  center: Point
  radius: number
  /** La porte, qui barre le chemin tant qu'elle est fermée. */
  gate: Point[]
  /** Le seuil de la porte, dans le cirque : l'armée qui porte la clef l'ouvre en arrivant à GATE_REACH de là. */
  gateFront: Point
  bands: EncampmentBandDef[]
  /** Les pièges, cachés : chacun blesse la première armée qui passe à TRAP_RADIUS de lui, puis reste désarmé jusqu'au repeuplement. */
  traps: Point[]
  beyond: (point: Point) => boolean
}

export const GATE_REACH = 60

/**
 * La tour de guet voit loin : tant qu'elle tient, toute armée qu'elle aperçoit à cette distance (sans
 * montagne entre elles) met les patrouilles du campement en alerte, et elles accourent.
 */
export const WATCH_RADIUS = 260

export const TRAP_RADIUS = 30
/** Les dégâts d'un piège, répartis entre les troupes de l'armée selon leur nombre (le dragon s'envole à temps). */
export const TRAP_DAMAGE = 2000

export const MAX_BAND_LEVEL = 5
/**
 * Un palier vaut quatre niveaux de bande : une bande du palier II de niveau 1 vaut à peu près une
 * bande du palier I de niveau 5. Le joueur voit donc ce niveau-là (5 pour elle), de 1 à 21.
 */
export const BAND_TIER_LEVELS = 4
export const BAND_GROWTH = 1.45

// --- La force des monstres ---
// Des réglages pour rendre les combats plus ou moins durs, sans toucher aux monstres un par un.
// `npm run combats` montre ce que coûtent les combats typiques de chaque moment de la partie.

/** Plus de monstres dans chaque bande, chaque camp, chaque raid et chaque grand campement : 2 = deux fois plus. */
export const MONSTER_COUNT_SCALE = 2
/** Les bandes qui patrouillent (et les envahisseurs) comptent encore autant de fois plus de monstres. */
export const BAND_SIZE = 1.5
/** Les monstres frappent plus fort : 1.5 = 50 % de dégâts en plus. */
export const MONSTER_ATTACK_SCALE = 1.5
/**
 * Les raids qui visent la cité grandissent avec elle, comme les armées qu'elle lève (les bandes et les camps, eux, ont la
 * force de leur niveau : LEVEL_CASTLES) : au Château n, ils comptent levelScale(n, MONSTER_CASTLE_POWER) fois plus de monstres qu'au Château 1 (en plus
 * de MONSTER_COUNT_SCALE). Avec 2.5 : ×1,6 au Château 2, ×2,3 au Château 3, ×4,3 au Château 5, ×5,7 au Château 6,
 * ×13 au Château 10. Un raid compte RAID_SIZE fois les monstres d'une bande de niveau 1 de son espèce, grandie
 * avec la cité : son niveau, qui suit déjà le Château, ne le fait pas grandir une seconde fois (seuls comptent les
 * niveaux en plus du grand assaut). L'expérience que donne un monstre est divisée d'autant : une bande plus
 * nombreuse ne rapporte pas plus d'expérience.
 */
export const MONSTER_CASTLE_POWER = 2.5
/**
 * Au-delà de ce Château, la fin du premier palier, les monstres ne grandissent plus avec la cité : chaque palier
 * amène des monstres plus forts, en bandes plus nombreuses, comme les rangs des troupes.
 */
export const MONSTER_GROWTH_MAX_CASTLE = RANK_STEP
/**
 * Un camp est une épreuve : il compte CAMP_STRENGTH fois les monstres d'une bande de son niveau. Une cité assez grande le
 * vainc seule, plusieurs armées bien plus tôt. Son butin : CAMP_LOOT fois celui de sa sorte, et davantage avec sa force.
 */
export const CAMP_STRENGTH = 3
export const CAMP_LOOT = 4
export const BAND_LOOT_GROWTH = 1.6
/**
 * La force d'une bande ou d'un camp appartient au monstre, et son niveau la dit : la même pour tous les joueurs, quel que
 * soit leur Château. Une bande du niveau n (1 à 5) compte autant de monstres qu'une bande de niveau 1 grandie pour une
 * cité de ce Château (MONSTER_CASTLE_POWER) : le niveau 3 est à la mesure du Château 5. Au-delà, les monstres des
 * paliers suivants prennent le relais, avec la croissance du Château 10.
 */
export const LEVEL_CASTLES = [1, 3, 5, 7, 10]
/**
 * Autour de chaque cité vivent des faibles et des forts : l'écart entre le niveau d'un monstre et celui de l'endroit, et
 * la part de chacun (sans sortir des niveaux de la zone). Au bord de la carte, près d'un monstre sur deux est du niveau 1.
 */
export const LEVEL_SPREAD: [number, number][] = [
  [-2, 0.1],
  [-1, 0.15],
  [0, 0.27],
  [1, 0.22],
  [2, 0.14],
  [3, 0.08],
  [4, 0.04],
]
/**
 * Rayon de la zone d'aggro d'une bande de niveau 1, et ce que chaque niveau y ajoute, jusqu'à ce
 * niveau : au-delà, elle ne grandit plus (un cirque de grand campement reste traversable).
 */
export const BAND_AGGRO_RADIUS = 55
export const BAND_AGGRO_PER_LEVEL = 12
export const BAND_AGGRO_MAX_LEVEL = 7
/** Aucun repaire ni gisement n'apparaît aussi près de la cité. */
export const CITY_SPOT_CLEAR = 250
/** La moitié des gisements d'une région donnent la ressource de son terrain ; les autres, n'importe laquelle. */
export const TERRAIN_NODE_SHARE = 0.5
/** Un gisement gagne un niveau tous les trois niveaux des monstres de l'endroit (du niveau 1 au bord de la carte au 7 au centre). */
export const NODE_LEVEL_SPAN = 3
/** Les bandes présentes au début de la partie, et le maximum sur la carte. */
export const START_BANDS = 4
export const MAX_BANDS = 8
/** Tant qu'il reste de la place, une nouvelle bande apparaît toutes les 90 secondes. */
export const BAND_SPAWN_SECONDS = 90
/**
 * Les bandes et les gisements n'apparaissent qu'autour du joueur : dans ce rayon autour de sa cité, et
 * dans celui-ci autour de chacune de ses armées qui s'en est éloignée (au-delà du premier rayon), qui
 * fait venir jusqu'à ARMY_BANDS bandes et ARMY_NODES gisements de plus. Plus loin que ces rayons, d'au
 * moins ACTIVITY_MARGIN, bandes et gisements disparaissent : la carte ne garde que ce qui entoure le
 * joueur. (La zone de la cité couvre tous les repaires et tous les gisements des alentours.)
 */
export const CITY_ACTIVITY_RADIUS = 1000
export const ARMY_ACTIVITY_RADIUS = 500
export const ACTIVITY_MARGIN = 200
export const ARMY_BANDS = 3
export const ARMY_NODES = 2
/** Une bande fait des rondes autour de son repaire, sur une boucle de ce rayon, à cette vitesse (par seconde). */
export const PATROL_RADIUS = 60
export const PATROL_SPEED = 4
/**
 * Une bande en patrouille voit plus loin que sa zone d'aggro (de ce facteur) : quand elle aperçoit
 * une armée, elle quitte sa ronde, la prend en chasse, et l'attaque en l'atteignant. Les chefs du
 * grand campement gardent leur place, et les raids leur route vers la cité.
 */
export const BAND_SIGHT_FACTOR = 2.15
/** Une bande qui poursuit une armée, ou qui regagne sa ronde, court à cette vitesse (par seconde) : un peu plus vite qu'une armée. */
export const CHASE_SPEED = 11
/** Une bande renonce à sa poursuite quand elle s'éloigne autant de son repaire : l'armée l'a semée. */
export const CHASE_LEASH = 330
/**
 * Les monstres se portent secours : quand une bande, un raid ou un camp se bat contre une de tes armées, les bandes en
 * patrouille à cette distance de la mêlée (sans montagne entre elles) accourent, même sans voir l'armée. Bien plus loin
 * que leur vue : à CHASE_SPEED, les plus lointaines arrivent au bout d'une trentaine de secondes. Les bandes des grands
 * campements n'ont que leur tour de guet pour les alerter, et les gardiens des lieux saints se battent seuls.
 */
export const HELP_RADIUS = 400
/**
 * Les secours suivent la taille de l'attaque : chacune de tes armées dans la mêlée au-delà de la première peut faire
 * accourir une bande, dès HELP_CASTLE_LEVEL (avant ce Château, on apprend d'abord à se battre). À partir de
 * HELP_ALONE_CASTLE_LEVEL, la première compte aussi : même une armée seule voit alors venir du renfort.
 */
export const HELP_CASTLE_LEVEL = 4
export const HELP_ALONE_CASTLE_LEVEL = 10
/**
 * Après une bataille qu'elle n'a pas perdue, une bande se regroupe pendant ces quelques secondes, sans attaquer
 * personne ; puis elle poursuit l'armée qui a battu en retraite. C'est l'avance de l'armée qui fuit : plus elle est
 * longue, plus la fuite est facile (0 : la bande reprend aussitôt le combat, et on ne peut plus fuir).
 */
export const REGROUP_SECONDS = 4

// --- Les créatures légendaires : le dragon ---
// Un œuf de dragon se gagne par une quête. Couvé dans l'Aire du dragon, il éclôt. Le dragon grandit
// en combattant (jamais au-delà du niveau de son aire), accompagne une armée ou défend la cité.
// Blessé, il regagne son aire et s'y repose un moment ; il ne meurt jamais.

/** Couver l'œuf coûte autant, et dure autant (en secondes). */
export const DRAGON_HATCH_COST: Partial<Resources> = { food: 800, mana: 600 }
export const DRAGON_HATCH_SECONDS = 15 * 60
/** Le dragon au niveau 1 : son attaque et sa vie. Chaque niveau les multiplie par DRAGON_GROWTH. */
export const DRAGON_ATTACK = 400
export const DRAGON_HEALTH = 3000
export const DRAGON_GROWTH = 1.3
/** Il crache le feu : il se bat avec les forces et les faiblesses des mages (les archers le dominent). */
export const DRAGON_FAMILY: Family = 'mage'
/** Le dragon au combat : des écailles épaisses, un feu magique, rapide, il vole et ne craint rien. */
export const DRAGON_STATS: Partial<CombatStats> = {
  defense: 50,
  resistance: 40,
  speed: 3,
  critical: 0.15,
  flying: true,
  fearless: true,
}
/** L'expérience pour passer au niveau 2, puis 1,6 fois plus à chaque niveau, jusqu'au niveau 10. */
export const DRAGON_BASE_XP = 300
export const DRAGON_XP_GROWTH = 1.6
export const DRAGON_MAX_LEVEL = 10
/** Il change d'âge, et de modèle, tous les deux niveaux : cinq âges. */
export const DRAGON_AGE_LEVELS = 2
/** Blessé au combat, il se repose ce temps dans son aire (en secondes). */
export const DRAGON_REST_SECONDS = 20 * 60

/** À partir de ce niveau, le dragon peut partir seul, sans troupes ni héros ; avant, il accompagne une armée. */
export const DRAGON_SOLO_LEVEL = 8
/** Seul, il vole autant de fois plus vite qu'une armée ne marche (et droit, par-dessus les montagnes)… */
export const DRAGON_SOLO_SPEED = 1.8
/** …il rapporte peu de butin : ce que portent ses griffes, pour chacun de ses niveaux… */
export const DRAGON_SOLO_LOAD = 150
/** …et s'il tombe, il se repose bien plus longtemps (en secondes). */
export const DRAGON_SOLO_REST_SECONDS = 60 * 60
/** Seul au milieu d'une mêlée, il attire les coups comme autant de soldats. (Parmi ses troupes, il n'en vaut qu'un.) */
export const DRAGON_SOLO_PRESENCE = 100
/** Un boss a la peau trop dure pour lui seul : ses coups et ses flammes n'y portent que cette part de leur force. */
export const DRAGON_SOLO_BOSS = 0.5
/** …et un boss aux abois lui tient tête : tant que personne d'autre ne le combat, il ne descend pas sous cette part de sa vie. */
export const DRAGON_SOLO_BOSS_FLOOR = 0.25

/** Il mange autant de nourriture par heure, pour chacun de ses niveaux. */
export const DRAGON_UPKEEP_PER_LEVEL = 25
/** Son icône, pour l'œuf et pour le dragon. */
export const DRAGON_ICON = '🐉'
export const DRAGON_EGG_ICON = '🥚'

/** Toutes les DRAGON_BREATH_EVERY manches de son combat, au lieu de mordre, le dragon crache un cône de flammes. */
export const DRAGON_BREATH_EVERY = 3
/** Le cône frappe chaque adversaire touché de cette part de l'attaque du dragon (1.5 = 150 %)… */
export const DRAGON_BREATH_POWER = 1.5
/** …et touche, en plus de la cible de son armée, jusqu'à ce nombre d'autres adversaires de la mêlée, les plus proches. */
export const DRAGON_BREATH_TARGETS = 2

/** La nature d'un dragon, tirée au sort quand l'œuf éclôt : elle lui donne des bonus et des malus. */
export type DragonNature = 'ember' | 'frost' | 'storm' | 'scale'

export interface DragonNatureDef {
  id: DragonNature
  name: string
  icon: string
  /** Ses bonus et ses malus, tels qu'ils sont affichés au joueur. */
  description: string
  /** Multiplie la force de son cône. */
  breath: number
  /** Les adversaires que son cône touche en plus. */
  extraTargets: number
  /** Multiplie sa vie ; `homeHealth` la multiplie encore quand il défend la cité. */
  health: number
  homeHealth: number
  /** Les monstres que touche son cône perdent cette part de leur attaque à la manche suivante. */
  chill: number
}

export const DRAGON_NATURES: DragonNatureDef[] = [
  {
    id: 'ember',
    name: 'Braise',
    icon: '🔥',
    description: 'Son cône brûle plus fort (+30 %), mais il a moins de vie (−15 %).',
    breath: 1.3,
    extraTargets: 0,
    health: 0.85,
    homeHealth: 1,
    chill: 0,
  },
  {
    id: 'frost',
    name: 'Givre',
    icon: '❄️',
    description:
      'Les monstres que touche son cône perdent 30 % de leur attaque à la manche suivante, mais son cône est moins fort (−15 %).',
    breath: 0.85,
    extraTargets: 0,
    health: 1,
    homeHealth: 1,
    chill: 0.3,
  },
  {
    id: 'storm',
    name: 'Orage',
    icon: '⚡',
    description: 'Son cône touche un adversaire de plus, mais chaque coup est un peu plus faible (−15 %).',
    breath: 0.85,
    extraTargets: 1,
    health: 1,
    homeHealth: 1,
    chill: 0,
  },
  {
    id: 'scale',
    name: 'Écaille',
    icon: '🦎',
    description: 'Il a plus de vie (+30 %), et plus encore quand il défend la cité (+25 %), mais son cône est plus faible (−20 %).',
    breath: 0.8,
    extraTargets: 0,
    health: 1.3,
    homeHealth: 1.25,
    chill: 0,
  },
]

// --- Les raids et la défense de la cité ---
// Quand la cité a grandi, des monstres viennent la piller : un raid part du bord de la carte et
// marche droit sur elle. On peut l'intercepter avec une armée ; sinon, il assiège la cité, que
// défendent les troupes présentes et les gardes des Remparts.

/** Les raids commencent quand le Château atteint ce niveau. */
export const RAID_CASTLE_LEVEL = 3
/** Le premier raid part ce temps après, puis les suivants à cet intervalle (en secondes). */
export const RAID_FIRST_SECONDS = 5 * 60
export const RAID_INTERVAL_SECONDS = 30 * 60
/** Après un pillage, les monstres laissent la cité tranquille pendant ce temps (en secondes). */
export const RAID_RESPITE_SECONDS = 2 * 60 * 60
/** Vitesse de marche d'un raid, en unités de carte par seconde : on a le temps de le voir venir. */
export const RAID_SPEED = 6
/** Un raid compte une fois et demie plus de monstres qu'une bande du même niveau, et rapporte autant de plus. */
export const RAID_SIZE = 1.5
/**
 * Une cité en bon état se défend à 125 % : ses raids comptent plus de monstres, pour rester aussi durs. Les débutants gardent
 * leur avantage : rien jusqu'au Château `from`, puis un peu plus à chaque niveau, jusqu'à `most` en plus au Château `to`.
 */
export const RAID_TOUGHER = { from: 5, to: 10, most: 0.15 }
/**
 * Les raids sont du palier du Château. Au premier palier, leur niveau monte d'un par niveau du Château
 * (à partir de RAID_CASTLE_LEVEL) ; aux suivants, d'un tous les RAID_LEVEL_EVERY niveaux du Château.
 */
export const RAID_LEVEL_EVERY = 2

/** Chaque niveau de Remparts ajoute ce nombre de gardes, qui défendent la cité à chaque siège. */
export const WALL_GUARDS_PER_LEVEL = 8
/** Un garde des Remparts : il tire du haut des murs, comme un archer, à l'abri des créneaux. */
export const WALL_GUARD: { attack: number; health: number; family: Family; stats: Partial<CombatStats> } = {
  attack: 12,
  health: 45,
  family: 'archer',
  stats: { defense: 30 },
}
/**
 * Le golem de pierre des Nains (le Golem de garde), pour une cité au Château 1 : il grandit avec elle comme les monstres des
 * raids (golemPower). Il tient les portes et attire les coups comme `presence` soldats ; l'acier l'entame peu, la magie mieux.
 */
export const GOLEM: { attack: number; health: number; family: Family; presence: number; stats: Partial<CombatStats> } = {
  attack: 40,
  health: 700,
  family: 'warrior',
  presence: 30,
  stats: { defense: 60, resistance: 10, speed: 1, dodge: 0 },
}
/**
 * Le bonus de vie des troupes qui défendent la cité : WALL_HEALTH_MAX × niveau / (niveau +
 * WALL_HEALTH_HALF_LEVEL). Il grandit de moins en moins vite : la moitié du maximum au niveau 15.
 */
export const WALL_HEALTH_MAX = 1
export const WALL_HEALTH_HALF_LEVEL = 15
/** Un seul siège à la fois : un raid qui arrive pendant un siège attend ce temps aux portes (en secondes). */
export const SIEGE_WAIT_SECONDS = 10

/** Un raid victorieux emporte cette part des réserves… */
export const RAID_PLUNDER_SHARE = 0.2
/** En ligne, les raids d'une cité se montrent aux autres joueurs tant que le sien est venu depuis moins de tant de jours. */
export const RAID_SHOWN_DAYS = 14
/** Combien de raids arrêtés par la guilde la partie retient. */
export const MAX_RESCUES = 10
/**
 * … sauf ce que l'Entrepôt met à l'abri : autant de chaque ressource sans Entrepôt, puis autant de plus
 * que grandissent les coûts, à chaque niveau (au niveau L, PROTECTED_BASE × levelScale(L + 1, COST_POWER)).
 */
export const PROTECTED_BASE = 300
/** Et chaque monstre encore debout ne peut emporter que cette quantité… */
export const RAID_LOAD_PER_MONSTER = 40
/** … multipliée par autant à chaque palier du monstre : un raid de la fin de partie emporte gros. */
export const RAID_LOAD_GROWTH = 4

// --- Les dégâts des assauts ---
// Un assaut sur la cité (un siège de monstres, ou l'armée d'un autre joueur) abîme ses murs ; pillée, sa garnison et
// quelques bâtiments aussi. Chacun a un état, de 0 à 100 (condition.ts) ; tout se répare seul, lentement, ou en payant.

/** Au-dessus de cet état, tout va bien : les murs et la garnison défendent mieux, et un bâtiment produit tout. */
export const SOUND_CONDITION = 80
/** Ce que vaut la défense des murs et de la garnison au-dessus de SOUND_CONDITION (1.25 : 125 %). */
export const SOUND_DEFENSE = 1.25
/** En dessous de cet état, leur défense baisse, de 100 % jusqu'à RUINED_DEFENSE à l'état 0. */
export const WEAK_CONDITION = 50
export const RUINED_DEFENSE = 0.5
/** Ce que produit encore un bâtiment à l'état 0 (tout, au-dessus de SOUND_CONDITION). */
export const RUINED_OUTPUT = 0.5
/** Ce que l'Entrepôt met encore à l'abri à l'état 0. */
export const RUINED_SHELTER = 0.75

/** Un assaut repoussé : ce que perdent les murs, du combat le plus facile au plus dur (selon la vie perdue par les défenseurs). */
export const REPELLED_WALL_DAMAGE = { easy: 5, hard: 15 }
/**
 * Une cité pillée : ce que perdent les murs, la garnison, et chacun des bâtiments tirés au sort. En DAMAGE_DAY_HOURS heures,
 * plusieurs pillages n'abîment pas plus de PLUNDERED_BUILDINGS bâtiments en tout.
 */
export const PLUNDER_DAMAGE = { walls: 40, garrison: 30, building: 25 }
export const PLUNDERED_BUILDINGS = 3
/** Une petite cité est moins abîmée : tout compte à partir de ce niveau du Château, et la moitié à la moitié de ce niveau. */
export const FULL_DAMAGE_CASTLE_LEVEL = 10

/** Le Château ne descend jamais sous cet état. */
export const CASTLE_MIN_CONDITION = 50
/** Des murs qui ont tenu (un assaut repoussé) ne descendent jamais sous cet état… */
export const REPELLED_MIN_CONDITION = 50
/** … et un pillage ne laisse jamais rien sous celui-ci. */
export const PLUNDER_MIN_CONDITION = 25
/** En tant d'heures, rien ne descend de plus de tant de points sous son état au premier assaut. */
export const DAMAGE_DAY_HOURS = 24
export const DAMAGE_DAY_MAX = 50

/** Sans rien faire, tout se répare tout seul : tant de points par heure. */
export const NATURAL_REPAIR_PER_HOUR = 0.5
/** Réparer 100 points coûte cette part du niveau du bâtiment (toutes ressources comptées), moitié bois, moitié pierre… */
export const REPAIR_COST_SHARE = 0.5
/** … et dure tant de secondes par point et par niveau. */
export const REPAIR_SECONDS_PER_POINT = 3

// --- Les attaques entre joueurs ---
// En ligne, une armée peut marcher sur la cité d'un autre joueur. Les bandes la laissent passer : on sait dès son
// départ quand elle arrivera. À son arrivée, le serveur joue la bataille d'un coup, contre les troupes de la cité, les
// gardes de ses Remparts et son dragon, avec les mêmes règles que les sièges ; victorieuse, l'armée pille la cité.

/** On ne peut attaquer un autre joueur, ni être attaqué, qu'à partir de ce niveau du Château (le premier palier). */
export const WAR_CASTLE_LEVEL = 10
/** Une armée victorieuse emporte cette part de chaque ressource que l'Entrepôt ne met pas à l'abri (autant qu'un raid)… */
export const WAR_PLUNDER_SHARE = 0.2
/** … dans la limite de ce que portent ses survivants. Pillée, la cité est ensuite à l'abri des joueurs ce temps (en secondes). */
export const WAR_RESPITE_SECONDS = 2 * 60 * 60
/**
 * Chaque troupe abattue rapporte au héros et au dragon l'expérience d'un monstre de même force : la racine de son attaque
 * fois sa vie, divisée par ce nombre (un Guerrier vaut 5, comme un Loup), et comme pour les monstres, d'autant moins
 * que les bandes de la cité sont grandes (bandGrowth).
 */
export const WAR_XP_DIVISOR = 4.4

// --- Les batailles entre armées, en pleine carte (en ligne) ---
// Une armée attaque celle d'un autre joueur partout, si les deux cités ont le Château WAR_CASTLE_LEVEL et ne sont pas de
// la même guilde : elle la poursuit, et la bataille commence quand elle la touche.
/** À cette distance, elle l'a rattrapée. */
export const DUEL_REACH = 60
/** L'écart entre les deux armées pendant la bataille. */
export const DUEL_GAP = 46
/** Sa proie s'écarte de plus que cela de l'endroit où elle comptait la rattraper : le serveur corrige son chemin. */
export const HUNT_SLACK = 20
/** Elle attend que sa proie ait fini le combat qu'elle livre : elle regarde de nouveau à ce rythme. */
export const HUNT_WAIT_SECONDS = 3
/** Une armée qui attend sans ordre rentre seule à la cité quand son joueur n'est pas passé depuis ce temps. */
export const IDLE_RETURN_SECONDS = 30 * 60

// --- Le brouillard de guerre et les éclaireurs ---
// La grande carte est sous la brume, sauf là où la cité, ses armées et ses éclaireurs sont passés : une terre
// explorée le reste. Sous la brume, on ne voit ni les lieux saints, ni les grands campements, ni les cités des autres,
// ni leurs territoires. Les éclaireurs partent du Relais des éclaireurs : ils dissipent la brume là où on les envoie,
// et espionnent la cité d'un autre joueur ou le poste d'une autre guilde (le joueur espionné en est prévenu).

/** La carte commune se partage en cases de ce côté, en unités de carte : chacune est explorée, ou sous la brume. */
export const FOG_CELL = 100
/** Une cité voit ses alentours dès sa fondation (et quand elle s'installe ailleurs) : là où rôdent ses bandes. */
export const CITY_SIGHT = 1200
/** Une armée voit autour d'elle, là où elle marche (assez loin pour les bandes et les gisements qui viennent autour d'elle). */
export const ARMY_SIGHT = 600
/** Un éclaireur voit à cette distance le long de son chemin… */
export const SCOUT_SIGHT = 300
/** … et à celle-ci autour de l'endroit où on l'envoie explorer. */
export const SCOUT_EXPLORE_RADIUS = 1000
/** Un éclaireur file à cette vitesse, en unités de carte par seconde (une armée : MARCH_SPEED), sans que les bandes l'arrêtent… */
export const SCOUT_SPEED = 20
/** … et chaque niveau du Relais au-dessus du premier l'accélère encore de cette part. */
export const SCOUT_SPEED_PER_LEVEL = 0.02
/** Un éclaireur au niveau 1 du Relais, puis un de plus tous les SCOUT_LEVEL_STEP niveaux. */
export const SCOUT_LEVEL_STEP = 5
/** Pour espionner un autre joueur (sa cité, ou le poste d'une autre guilde), il faut le Château des attaques. */
export const SPY_CASTLE_LEVEL = WAR_CASTLE_LEVEL
/** Les rapports d'éclaireurs gardés (ceux de tes éclaireurs, et les espions repérés chez toi). */
export const MAX_SCOUT_REPORTS = 20

// --- Les gisements de ressources ---
// Des champs, des scieries, des carrières, des mines et des sources de mana, sur la carte des
// alentours. Une armée peut aller y récolter : chaque troupe récolte un peu chaque seconde, et
// l'armée rentre à la cité quand elle ne peut plus rien porter, ou que le gisement est épuisé.

export interface NodeKindDef {
  name: string
  icon: string
  /** Ce que contient un gisement de niveau 1 : chaque niveau au-dessus le multiplie par NODE_GROWTH. */
  amount: number
  /** Ce qu'une troupe récolte par seconde. */
  gatherRate: number
}

/** Une sorte de gisement par ressource. */
export const NODE_KINDS: Record<ResourceId, NodeKindDef> = {
  food: { name: 'Champs', icon: '🌾', amount: 1500, gatherRate: 0.3 },
  wood: { name: 'Scierie', icon: '🪵', amount: 1500, gatherRate: 0.3 },
  stone: { name: 'Carrière', icon: '🪨', amount: 1200, gatherRate: 0.25 },
  gold: { name: 'Mine d’or', icon: '⛏️', amount: 400, gatherRate: 0.1 },
  mana: { name: 'Source de mana', icon: '🔮', amount: 200, gatherRate: 0.06 },
}

export const NODE_GROWTH = 1.6
/** Les gisements présents au début de la partie, et le maximum sur la carte. */
export const START_NODES = 6
export const MAX_NODES = 10
/** Un gisement épuisé est remplacé : un nouveau apparaît toutes les 60 secondes, tant qu'il reste de la place. */
export const NODE_SPAWN_SECONDS = 60

// En ligne, les gisements sont communs à tous les joueurs (voir commons.ts) : il y en a un à chaque place d'une grille plus
// serrée, et il faut se les partager. Ils sont donc plus gros, et chacun revient à sa place.

/** Le côté des cases de la grille des gisements communs (celle d'une partie sans compte : NODE_CELL). */
export const COMMON_NODE_CELL = 145
/** Ce qui reste libre entre un gisement commun et une place de départ, ou une place où un camp peut s'installer. */
export const COMMON_NODE_START_CLEAR = 115
export const COMMON_NODE_CAMP_CLEAR = 90
/** Un gisement commun contient autant de fois ce que contient celui d'une partie sans compte. */
export const COMMON_NODE_RICHNESS = 5
/** Épuisé, il revient au bout de ce temps… */
export const COMMON_NODE_RETURN_SECONDS = 5 * 60
/** … et entamé puis laissé là, il se remplit au bout de celui-ci : la carte ne se couvre pas de restes. */
export const COMMON_NODE_REFILL_SECONDS = 60 * 60
/** Le joueur voit ceux qui sont à cette distance de sa cité, ou à celle-ci d'une de ses armées, sur les terres explorées. */
export const COMMON_NODES_CITY_RADIUS = 1000
export const COMMON_NODES_ARMY_RADIUS = 600

// --- Les monstres communs à tous les joueurs (en ligne) ---

/**
 * La carte est découpée en carrés de BAND_BLOCK de côté : chacun a au plus une bande à la fois, qui s'installe chaque fois
 * sur un de ses repaires. De même pour les camps (CAMP_BLOCK), toujours à la même place. BAND_BLOCK_SHARE et
 * CAMP_BLOCK_SHARE : la part des carrés qui en ont. (BAND_BLOCK est un multiple de BAND_CELL, CAMP_BLOCK de CAMP_CELL.)
 */
export const BAND_BLOCK = 400
export const BAND_BLOCK_SHARE = 0.85
export const CAMP_BLOCK = 600
export const CAMP_BLOCK_SHARE = 0.7
/** Vaincus, ils sont remplacés au bout de ce temps (une bande qui revient n'attaque personne pendant COMMON_BAND_CALM_SECONDS)… */
export const COMMON_BAND_RETURN_SECONDS = 5 * 60
export const COMMON_CAMP_RETURN_SECONDS = 20 * 60
export const COMMON_BAND_CALM_SECONDS = 30
/** … et une bande qui a perdu des monstres, puis qu'on laisse tranquille, est de nouveau au complet après celui-ci. */
export const COMMON_BAND_HEAL_SECONDS = 60 * 60
/** Près d'une cité (à moins de cette distance), pas de bande plus forte que son endroit. */
export const COMMON_BAND_CITY_CLEAR = 220
/** Une cité protège ses armées à ses portes : à moins de cette distance, les bandes communes ne les attaquent pas. */
export const GATE_SHELTER = 130
/** Ce que voit un joueur des monstres communs : à cette distance de sa cité, et de ses armées. */
export const COMMON_MONSTERS_CITY_RADIUS = 1000
export const COMMON_MONSTERS_ARMY_RADIUS = 600

/** Nombre de rapports de bataille conservés. */
export const MAX_REPORTS = 8

// --- Quêtes ---
// Une suite d'objectifs qui guide le joueur, du premier chantier aux grandes batailles : un
// objectif à la fois, dans l'ordre de la liste. Chaque objectif atteint rapporte une récompense.

export type QuestGoal =
  /** Un bâtiment atteint ce niveau. */
  | { kind: 'building'; building: BuildingId; level: number }
  /** Autant de troupes de cette famille, dans la cité et dehors. */
  | { kind: 'troops'; unit: UnitId; count: number }
  /** Autant de héros recrutés. */
  | { kind: 'heroes'; count: number }
  /** Un héros atteint ce niveau. */
  | { kind: 'heroLevel'; level: number }
  /** Autant de niveaux de recherche, toutes recherches confondues. */
  | { kind: 'research'; levels: number }
  /** Autant de batailles remportées. */
  | { kind: 'victories'; count: number }
  /** Autant de bandes de monstres vaincues. */
  | { kind: 'bands'; count: number }
  /** Autant de ressources récoltées sur les gisements. */
  | { kind: 'gathered'; amount: number }
  /** Autant de raids repoussés aux portes de la cité. */
  | { kind: 'raids'; count: number }
  /** Autant de victoires contre des camps de ce niveau ou plus (toutes sortes confondues). */
  | { kind: 'camps'; level: number; count: number }
  /** Le dragon atteint ce niveau (le niveau 1 : il vient d'éclore). */
  | { kind: 'dragonLevel'; level: number }
  /** Autant de sorts lancés depuis la Tour des mages. */
  | { kind: 'spells'; count: number }
  /** Une recherche atteint ce niveau (à l'Académie de la cité). */
  | { kind: 'tech'; tech: TechId; level: number }
  /** Autant de troupes de chacune des quatre familles, dans la cité et dehors (les soigneurs à part). */
  | { kind: 'families'; count: number }
  /** Autant de troupes de la troupe propre à la race du joueur (tous rangs), dans la cité et dehors. */
  | { kind: 'raceTroops'; count: number }
  /** Un héros porte un objet sur autant de ses emplacements. */
  | { kind: 'equipped'; count: number }
  /** Autant de contrats du jour remplis. */
  | { kind: 'contracts'; count: number }
  /** Autant d'éclaireurs arrivés là où on les avait envoyés (explorer, ou espionner). */
  | { kind: 'scouted'; count: number }

export interface QuestDef {
  id: string
  name: string
  /** Ce qu'il faut faire, en quelques mots : l'étiquette de l'objectif, sur l'écran de jeu. */
  action: string
  /** Ce qu'il faut faire, en entier : la page de l'objectif. */
  description: string
  goal: QuestGoal
  reward: Partial<Resources>
  /** Un présent de plus : un œuf de dragon. */
  gift?: 'dragonEgg'
  /** Des pierres de passage en plus (voir TRAVEL_STONE). */
  stones?: number
}

export const QUESTS: QuestDef[] = [
  {
    id: 'goldMine',
    name: 'De l’or sous la colline',
    action: 'Construis la Mine d’or',
    description: 'Construis la Mine d’or.',
    goal: { kind: 'building', building: 'goldMine', level: 1 },
    reward: { food: 150, wood: 150, gold: 60 },
  },
  {
    id: 'castle2',
    name: 'Un château qui grandit',
    action: 'Château au niveau 2',
    description: 'Améliore le Château au niveau 2.',
    goal: { kind: 'building', building: 'castle', level: 2 },
    reward: { food: 250, wood: 250, stone: 150 },
  },
  {
    id: 'farm2',
    name: 'Des greniers pleins',
    action: 'Ferme au niveau 2',
    description: 'Améliore la Ferme au niveau 2.',
    goal: { kind: 'building', building: 'farm', level: 2 },
    reward: { wood: 200, stone: 150 },
  },
  {
    id: 'warehouse',
    name: 'Un entrepôt pour tes réserves',
    action: 'Construis l’Entrepôt',
    description: 'Construis l’Entrepôt : une part de tes réserves y sera à l’abri des pillards.',
    goal: { kind: 'building', building: 'warehouse', level: 1 },
    reward: { wood: 200, stone: 200 },
  },
  {
    id: 'barracks',
    name: 'Une caserne pour la garde',
    action: 'Construis la Caserne',
    description: 'Construis la Caserne.',
    goal: { kind: 'building', building: 'barracks', level: 1 },
    reward: { food: 400, wood: 200 },
  },
  {
    id: 'warriors',
    name: 'Lever une garde',
    action: 'Rassemble 20 Guerriers',
    description: 'Rassemble 20 Guerriers.',
    goal: { kind: 'troops', unit: 'warrior', count: 20 },
    reward: { food: 500, wood: 100 },
  },
  {
    id: 'hero',
    name: 'Un chef pour tes troupes',
    action: 'Recrute un héros',
    description: 'Recrute un héros : touche « Héros », en bas à droite.',
    goal: { kind: 'heroes', count: 1 },
    reward: { gold: 150 },
  },
  {
    id: 'victory',
    name: 'Premier sang',
    action: 'Remporte une bataille',
    description: 'Remporte une bataille aux alentours.',
    goal: { kind: 'victories', count: 1 },
    reward: { food: 300, wood: 300, stone: 200 },
  },
  {
    id: 'gather',
    name: 'Les richesses des alentours',
    action: 'Récolte 500 ressources',
    description: 'Récolte 500 ressources sur les gisements.',
    goal: { kind: 'gathered', amount: 500 },
    reward: { gold: 200 },
  },
  {
    id: 'manaWell',
    name: 'La source des mages',
    action: 'Construis le Puits de mana',
    description: 'Construis le Puits de mana : le Château niveau 3 demande du mana.',
    goal: { kind: 'building', building: 'manaWell', level: 1 },
    reward: { food: 200, wood: 200, mana: 40 },
  },
  {
    id: 'castle3',
    name: 'La cité s’étend',
    action: 'Château au niveau 3',
    description: 'Améliore le Château au niveau 3.',
    goal: { kind: 'building', building: 'castle', level: 3 },
    reward: { stone: 500, gold: 200 },
    // Une pierre de passage, pour rejoindre le territoire d'une guilde.
    stones: 1,
  },
  {
    id: 'walls',
    name: 'Des murs pour la cité',
    action: 'Construis les Remparts',
    description: 'Construis les Remparts : des monstres viendront bientôt piller ta cité.',
    goal: { kind: 'building', building: 'walls', level: 1 },
    reward: { wood: 300, stone: 300 },
  },
  {
    id: 'hospital',
    name: 'Un hôpital pour tes blessés',
    action: 'Construis l’Hôpital',
    description: 'Construis l’Hôpital : il soignera les blessés que tes armées ramènent, et ils reprendront du service.',
    goal: { kind: 'building', building: 'hospital', level: 1 },
    reward: { food: 300, wood: 200 },
  },
  {
    id: 'academy',
    name: 'La maison des savants',
    action: 'Construis l’Académie',
    description: 'Construis l’Académie.',
    goal: { kind: 'building', building: 'academy', level: 1 },
    reward: { gold: 250, mana: 50 },
  },
  {
    id: 'research',
    name: 'Première découverte',
    action: 'Termine une recherche',
    description: 'Termine une recherche.',
    goal: { kind: 'research', levels: 1 },
    reward: { food: 500, wood: 500 },
  },
  {
    id: 'bands',
    name: 'Chasseurs de monstres',
    action: 'Vaincs 3 bandes',
    description: 'Vaincs 3 bandes de monstres.',
    goal: { kind: 'bands', count: 3 },
    reward: { gold: 400, mana: 100 },
  },
  {
    id: 'heroLevel',
    name: 'Un héros aguerri',
    action: 'Un héros au niveau 3',
    description: 'Fais monter un héros au niveau 3.',
    goal: { kind: 'heroLevel', level: 3 },
    reward: { gold: 500 },
  },
  {
    id: 'raid',
    name: 'La cité tient bon',
    action: 'Repousse un raid',
    description: 'Repousse un raid de monstres : aux portes de la cité, ou en l’arrêtant en chemin.',
    goal: { kind: 'raids', count: 1 },
    reward: { food: 600, stone: 600, gold: 300 },
  },
  {
    id: 'castle5',
    name: 'Une cité florissante',
    action: 'Château au niveau 5',
    description: 'Améliore le Château au niveau 5 : un second chantier s’ouvrira.',
    goal: { kind: 'building', building: 'castle', level: 5 },
    reward: { food: 1500, wood: 1500, stone: 1500, gold: 600, mana: 200 },
  },
  {
    id: 'victories',
    name: 'Seigneur de guerre',
    action: 'Remporte 10 batailles',
    description: 'Remporte 10 batailles.',
    goal: { kind: 'victories', count: 10 },
    reward: { gold: 1000, mana: 300 },
  },
  // La légende du dragon : de nouveaux défis, jusqu'à la première créature légendaire.
  {
    id: 'castle6',
    name: 'Une cité prospère',
    action: 'Château au niveau 6',
    description: 'Améliore le Château au niveau 6 : on parle de toi jusque dans les montagnes.',
    goal: { kind: 'building', building: 'castle', level: 6 },
    reward: { wood: 2000, stone: 2000, gold: 800 },
  },
  {
    id: 'trollLair',
    name: 'Un camp de monstres',
    action: 'Vaincs un camp',
    description:
      'Remporte une victoire contre un camp de monstres. Quand il s’installe, un camp est plus fort que toute ton armée ; mais il garde sa force, et ta cité grandit.',
    goal: { kind: 'camps', level: 1, count: 1 },
    reward: { food: 1500, gold: 600 },
  },
  {
    id: 'walls3',
    name: 'Des murs de pierre',
    action: 'Remparts au niveau 3',
    description: 'Améliore les Remparts au niveau 3.',
    goal: { kind: 'building', building: 'walls', level: 3 },
    reward: { stone: 1500, gold: 500 },
  },
  {
    id: 'dragonEgg',
    name: 'La légende du dragon',
    action: 'Vaincs 3 camps',
    description:
      'Les anciens parlent d’un œuf de dragon, caché dans un camp de monstres des alentours. Remporte trois victoires contre des camps : tu le trouveras.',
    goal: { kind: 'camps', level: 1, count: 3 },
    reward: { gold: 1000, mana: 800 },
    gift: 'dragonEgg',
  },
  {
    id: 'dragonRoost',
    name: 'Un nid pour le dragon',
    action: 'Construis l’Aire du dragon',
    description: 'Construis l’Aire du dragon, pour y couver l’œuf.',
    goal: { kind: 'building', building: 'dragonRoost', level: 1 },
    reward: { food: 1500, mana: 600 },
  },
  {
    id: 'dragonHatch',
    name: 'L’éclosion',
    action: 'Couve l’œuf de dragon',
    description: 'Couve l’œuf dans l’Aire du dragon : un dragon va naître.',
    goal: { kind: 'dragonLevel', level: 1 },
    reward: { gold: 1000 },
  },
  {
    id: 'raids3',
    name: 'Les gardiens de la cité',
    action: 'Repousse 3 raids',
    description: 'Repousse 3 raids de monstres.',
    goal: { kind: 'raids', count: 3 },
    reward: { food: 2000, stone: 2000 },
  },
  {
    id: 'dragonLevel3',
    name: 'Le dragon grandit',
    action: 'Dragon au niveau 3',
    description: 'Le dragon grandit en combattant, mais jamais au-delà du niveau de son aire : mène-le au niveau 3.',
    goal: { kind: 'dragonLevel', level: 3 },
    reward: { wood: 3000, stone: 3000, gold: 1500, mana: 1000 },
    // Une pierre de passage, pour rejoindre le territoire d'une guilde.
    stones: 1,
  },
  // Le premier palier : du Château 7 à la grande recherche du rang II, toutes les forces de la cité.
  {
    id: 'mageTower',
    name: 'La tour des mages',
    action: 'Construis la Tour des mages',
    description: 'Construis la Tour des mages : ses sorts aident toute ta cité, ou toutes tes armées.',
    goal: { kind: 'building', building: 'mageTower', level: 1 },
    reward: { wood: 1500, stone: 2000, mana: 800 },
  },
  {
    id: 'spell',
    name: 'Premier sortilège',
    action: 'Lance un sort',
    description: 'Lance un sort depuis la Tour des mages : la Moisson abondante, par exemple, donne plus de nourriture pendant 40 minutes.',
    goal: { kind: 'spells', count: 1 },
    reward: { food: 2500, mana: 1200 },
  },
  {
    id: 'castle7',
    name: 'Une cité qui s’élève',
    action: 'Château au niveau 7',
    description: 'Améliore le Château au niveau 7.',
    goal: { kind: 'building', building: 'castle', level: 7 },
    reward: { food: 3000, wood: 3000, stone: 3000, gold: 1200 },
  },
  {
    id: 'forge',
    name: 'Le feu de la Forge',
    action: 'Construis la Forge',
    description: 'Construis la Forge : elle fabrique des armes et des armures pour tes troupes, et chaque nouveau rang la demande.',
    goal: { kind: 'building', building: 'forge', level: 1 },
    reward: { wood: 2000, stone: 2500, gold: 1000 },
  },
  {
    id: 'command',
    name: 'Deux armées',
    action: 'Recherche : État-major',
    description: 'Termine la recherche État-major, à l’Académie : une armée de plus pourra sortir de la cité.',
    goal: { kind: 'tech', tech: 'command', level: 1 },
    reward: { gold: 2000, mana: 800 },
  },
  {
    id: 'hero2',
    name: 'Un second chef',
    action: 'Recrute un deuxième héros',
    description: 'Recrute un deuxième héros : il mènera ta seconde armée.',
    goal: { kind: 'heroes', count: 2 },
    reward: { gold: 2500 },
  },
  {
    id: 'scout',
    name: 'Par-delà la brume',
    action: 'Envoie un éclaireur',
    description:
      'Construis le Relais des éclaireurs, puis envoie un éclaireur explorer la grande carte : touche un endroit encore sous la brume. Lieux saints, grands campements et cités des autres joueurs s’y cachent.',
    goal: { kind: 'scouted', count: 1 },
    reward: { food: 2500, wood: 2500, gold: 1000 },
  },
  {
    id: 'families',
    name: 'Toutes les armes',
    action: '50 troupes par famille',
    description:
      'Rassemble au moins 50 troupes de chaque famille : guerriers, archers, cavaliers et mages (les troupes de ta race comptent dans leur famille). Chacune a ses proies : les cavaliers dominent les archers, les archers les mages, les mages les guerriers, et les guerriers les cavaliers.',
    goal: { kind: 'families', count: 50 },
    reward: { food: 4000, wood: 2000, gold: 1500 },
  },
  {
    id: 'raceTroops',
    name: 'Les troupes de ton peuple',
    action: '50 soldats de ta race',
    description: 'Rassemble 50 soldats de la troupe propre à ta race : elle s’entraîne à la Caserne niveau 4.',
    goal: { kind: 'raceTroops', count: 50 },
    reward: { food: 4000, gold: 2000, mana: 1000 },
  },
  {
    id: 'castle8',
    name: 'Une cité puissante',
    action: 'Château au niveau 8',
    description: 'Améliore le Château au niveau 8.',
    goal: { kind: 'building', building: 'castle', level: 8 },
    reward: { food: 4000, wood: 4000, stone: 4000, gold: 1600, mana: 800 },
  },
  {
    id: 'camp3',
    name: 'Un camp redoutable',
    action: 'Vaincs un camp de niveau 3',
    description:
      'Remporte une victoire contre un camp de niveau 3 ou plus : Ruines hantées, Antre du troll ou Nid de la vouivre. Les plus forts s’installent loin de ta cité, vers le cœur des Marches : une armée qui s’arrête au loin en fait venir un près d’elle. Deux armées qui l’entourent y apportent chacune leur premier rang.',
    goal: { kind: 'camps', level: 3, count: 1 },
    reward: { gold: 3000, mana: 1500 },
  },
  {
    id: 'equipped',
    name: 'Une panoplie',
    action: 'Équipe un héros de 3 objets',
    description:
      'Équipe un héros d’une arme, d’une armure et d’un bijou : les monstres en laissent parfois en tombant. Un héros change d’équipement à la cité.',
    goal: { kind: 'equipped', count: 3 },
    reward: { gold: 2500, mana: 1200 },
  },
  {
    id: 'contracts',
    name: 'Les contrats du jour',
    action: 'Remplis 6 contrats du jour',
    description: 'Remplis 6 contrats du jour : chaque jour en apporte trois nouveaux (touche « Événements »).',
    goal: { kind: 'contracts', count: 6 },
    reward: { food: 4000, wood: 4000, stone: 4000 },
  },
  {
    id: 'castle9',
    name: 'Une cité renommée',
    action: 'Château au niveau 9',
    description: 'Améliore le Château au niveau 9.',
    goal: { kind: 'building', building: 'castle', level: 9 },
    reward: { food: 5000, wood: 5000, stone: 5000, gold: 2000, mana: 1000 },
  },
  {
    id: 'dragonLevel5',
    name: 'Le dragon adulte',
    action: 'Dragon au niveau 5',
    description: 'Mène le dragon au niveau 5 : agrandis son aire, et emmène-le au combat.',
    goal: { kind: 'dragonLevel', level: 5 },
    reward: { wood: 6000, stone: 8000, gold: 3000, mana: 2000 },
  },
  {
    id: 'heroLevel10',
    name: 'Un héros de légende',
    action: 'Un héros au niveau 10',
    description: 'Fais monter un héros au niveau 10.',
    goal: { kind: 'heroLevel', level: 10 },
    reward: { gold: 3500, mana: 1500 },
  },
  {
    id: 'research15',
    name: 'Le savoir des anciens',
    action: '15 niveaux de recherche',
    description: 'Termine 15 niveaux de recherche, toutes recherches confondues.',
    goal: { kind: 'research', levels: 15 },
    reward: { food: 6000, gold: 3000, mana: 1000 },
  },
  {
    id: 'castle10',
    name: 'Au seuil du palier',
    action: 'Château au niveau 10',
    description: 'Améliore le Château au niveau 10 : pour aller plus loin, il lui faudra la grande recherche du rang II.',
    goal: { kind: 'building', building: 'castle', level: 10 },
    reward: { food: 6000, wood: 6000, stone: 6000, gold: 3000, mana: 1500 },
  },
  {
    id: 'rank2',
    name: 'Le premier palier',
    action: 'Grande recherche du rang II',
    description:
      'Termine la grande recherche du rang II, à l’Académie niveau 10, avec la Caserne et la Forge au niveau 10 : elle ouvre les troupes du rang II, deux fois plus fortes, et le Château 11.',
    goal: { kind: 'tech', tech: 'rank2', level: 1 },
    reward: { food: 10000, wood: 10000, stone: 10000, gold: 5000, mana: 3000 },
    // Une pierre de passage, pour rejoindre le territoire d'une guilde.
    stones: 1,
  },
]

// --- Les événements ---
// Un calendrier commun à tous les joueurs, en temps universel (UTC) : des défis à paliers, des fêtes
// qui suivent les saisons, des contrats du jour, des invasions de monstres et un grand assaut chaque
// semaine. Tout se calcule à partir de l'heure (voir events.ts) : le serveur et le navigateur trouvent
// le même calendrier, et une partie hors connexion vit les événements qu'elle a manqués.

/** Ce qui rapporte des points aux défis et aux contrats : vaincre des monstres, récolter, bâtir, entraîner, chercher. */
export type ActivityId = 'hunt' | 'gather' | 'build' | 'train' | 'research'

export interface ChallengeThemeDef {
  id: ActivityId
  name: string
  icon: string
  /** Comment on y gagne des points. */
  description: string
  /** Les points de chacun des cinq paliers. */
  tiers: number[]
}

/** Le point de départ du calendrier : un lundi, à minuit UTC. */
export const EVENT_EPOCH = Date.UTC(2026, 0, 5)
/** Un défi à paliers dure 3 jours ; ils se suivent sans pause, et leurs thèmes tournent dans cet ordre. */
export const CHALLENGE_DAYS = 3
export const CHALLENGE_THEMES: ChallengeThemeDef[] = [
  {
    id: 'hunt',
    name: 'La Grande Chasse',
    icon: '🏹',
    description: 'Vaincs des monstres : 1 point par bande, 2 par camp, chef ou bande d’invasion, 3 par raid repoussé.',
    tiers: [3, 10, 25, 50, 90],
  },
  {
    id: 'gather',
    name: 'Les Récoltes',
    icon: '🧺',
    description: 'Récolte sur les gisements : 10 points par gisement entier, en proportion de ce que tu en récoltes.',
    tiers: [20, 60, 150, 300, 500],
  },
  {
    id: 'build',
    name: 'Les Bâtisseurs',
    icon: '🏗️',
    description: 'Termine des chantiers : 1 point par minute de travail (sans compter ce qui l’accélère).',
    tiers: [60, 240, 600, 1200, 2400],
  },
  {
    id: 'train',
    name: 'La Forge des armées',
    icon: '⚔️',
    description:
      'Entraîne des troupes, ou forge leurs armes et leurs armures : 1 point par minute de travail (sans compter ce qui l’accélère).',
    tiers: [60, 240, 600, 1200, 2400],
  },
  {
    id: 'research',
    name: 'Les Savants',
    icon: '📜',
    description: 'Termine des recherches : 1 point par minute de recherche.',
    tiers: [60, 240, 600, 1200, 2400],
  },
]
/** Les points de la Grande Chasse pour chaque adversaire vaincu. */
export const HUNT_POINTS = { band: 1, invader: 2, chief: 2, camp: 2, raid: 3, guardians: 2, boss: 5 }
/** La récompense de chaque palier : ce nombre d'heures de la production de la cité, de chaque ressource. */
export const TIER_REWARD_HOURS = [1, 2, 3, 5, 8]

/** Les fêtes de l'année. */
export type FestivalId = 'lanterns' | 'eggs' | 'saintJean' | 'harvest' | 'pumpkins' | 'winter'

export interface FestivalDef {
  id: FestivalId
  name: string
  /** La fête du calendrier qu'elle accompagne. */
  holiday: string
  icon: string
  /** Le thème de son défi (ce qui y rapporte des points). */
  theme: ActivityId
  /** Ses décorations dans la cité. */
  decorations: string[]
}

/**
 * Les fêtes : chacune a son défi (en plus du défi de la période), avec FESTIVAL_REWARD_BOOST de
 * récompense, et une invasion qui dure toute la fête. Leurs dates sont dans events.ts.
 */
export const FESTIVALS: FestivalDef[] = [
  {
    id: 'lanterns',
    name: 'La Fête des Lanternes',
    holiday: 'Nouvel An chinois',
    icon: '🏮',
    theme: 'build',
    decorations: ['🏮', '🧧', '🎆'],
  },
  { id: 'eggs', name: 'La Chasse aux œufs', holiday: 'Pâques', icon: '🥚', theme: 'gather', decorations: ['🥚', '🌷', '🐣'] },
  {
    id: 'saintJean',
    name: 'Les Feux de la Saint-Jean',
    holiday: 'Saint-Jean',
    icon: '🔥',
    theme: 'train',
    decorations: ['🔥', '🌻', '🎶'],
  },
  {
    id: 'harvest',
    name: 'La Fête des Moissons',
    holiday: 'équinoxe d’automne',
    icon: '🌾',
    theme: 'gather',
    decorations: ['🌾', '🍎', '🧺'],
  },
  { id: 'pumpkins', name: 'La Nuit des Citrouilles', holiday: 'Halloween', icon: '🎃', theme: 'hunt', decorations: ['🎃', '🕸️', '🦇'] },
  {
    id: 'winter',
    name: 'Les Feux de l’Hiver',
    holiday: 'Noël et Nouvel An',
    icon: '🎄',
    theme: 'research',
    decorations: ['🎄', '❄️', '🎁'],
  },
]
/** Les récompenses du défi d'une fête : 50 % de plus. */
export const FESTIVAL_REWARD_BOOST = 1.5
/** Le jour de l'an lunaire (Nouvel An chinois), [mois, jour] : il suit la lune. À prolonger après 2035. */
export const LUNAR_NEW_YEAR: Record<number, [number, number]> = {
  2025: [1, 29],
  2026: [2, 17],
  2027: [2, 6],
  2028: [1, 26],
  2029: [2, 13],
  2030: [2, 3],
  2031: [1, 23],
  2032: [2, 11],
  2033: [1, 31],
  2034: [2, 19],
  2035: [2, 8],
}

/** Les contrats du jour : trois par jour, les mêmes pour tous, ouverts trois jours. */
export const CONTRACTS_PER_DAY = 3
export const CONTRACT_DAYS = 3
/** Ce que demande chaque sorte de contrat, compté comme les points des défis. */
export const CONTRACT_GOALS: Record<ActivityId, number> = { hunt: 3, gather: 20, build: 30, train: 30, research: 30 }
/** Un contrat rempli : une heure de production. */
export const CONTRACT_REWARD_HOURS = 1

/** Les thèmes des invasions de monstres : ceux des week-ends (qui tournent), et ceux des fêtes. */
export type InvasionThemeId = 'undead' | 'ashGoblins' | 'beasts' | FestivalId

export interface InvasionThemeDef {
  id: InvasionThemeId
  name: string
  icon: string
  /** Les sortes de bandes qu'elle préfère, quand il en est de ce palier. */
  kinds: BandKindId[]
}

/** Les invasions des week-ends, une par semaine, dans cet ordre. */
export const INVASION_THEMES: InvasionThemeDef[] = [
  { id: 'undead', name: 'Les morts-vivants', icon: '💀', kinds: ['skeletons', 'wraiths', 'liches', 'vampires', 'demons'] },
  { id: 'ashGoblins', name: 'Les gobelins des cendres', icon: '🌋', kinds: ['goblins', 'trolls'] },
  {
    id: 'beasts',
    name: 'Les bêtes sauvages',
    icon: '🐾',
    kinds: ['wolves', 'boars', 'bears', 'spiders', 'harpies', 'mammoths', 'scorpions', 'chimeras', 'behemoths'],
  },
]
/** Pendant une invasion, cette part des bandes qui apparaissent sont des envahisseurs. */
export const INVASION_SHARE = 0.5
/** Le butin d'un envahisseur : deux fois celui d'une bande. */
export const INVASION_LOOT = 2

/** Le grand assaut : chaque samedi (jour 6) à 18 h UTC, annoncé 24 heures avant. */
export const ASSAULT_WEEKDAY = 6
export const ASSAULT_HOUR = 18
export const ASSAULT_NOTICE_HOURS = 24
/** Trois raids, d'un niveau de plus que les raids ordinaires. */
export const ASSAULT_RAIDS = 3
export const ASSAULT_LEVEL_BONUS = 1
/** Chaque raid de l'assaut repoussé : deux heures de production, en plus de son butin. */
export const ASSAULT_REWARD_HOURS = 2
/** Les dernières récompenses d'événements gardées dans la partie, pour les montrer. */
export const MAX_EVENT_REWARDS = 20

// --- Les guildes ---
// Elles vivent sur le serveur (les comptes, les membres, la discussion, le trésor) ; la partie de chaque
// membre ne garde que ce qui change ses règles : les niveaux des recherches de guilde (voir city.ts).

/** Les cinq rangs d'une guilde, du plus haut au plus bas. Chacun a les pouvoirs des rangs en dessous. */
export type GuildRankId = 'suzerain' | 'seneschal' | 'knight' | 'squire' | 'recruit'

export interface GuildRankDef {
  id: GuildRankId
  name: string
  /** Le nom de ceux de ce rang : « les Sénéchaux ». */
  plural: string
  icon: string
}

export const GUILD_RANKS: GuildRankDef[] = [
  { id: 'suzerain', name: 'Suzerain', plural: 'Suzerain', icon: '👑' },
  { id: 'seneschal', name: 'Sénéchal', plural: 'Sénéchaux', icon: '⚜️' },
  { id: 'knight', name: 'Chevalier', plural: 'Chevaliers', icon: '🛡️' },
  { id: 'squire', name: 'Écuyer', plural: 'Écuyers', icon: '🗡️' },
  { id: 'recruit', name: 'Recrue', plural: 'Recrues', icon: '🪖' },
]

/** Fonder une guilde : il faut le Château de ce niveau, et payer ce prix. */
export const GUILD_CASTLE_LEVEL = 3
/** Le Château qu'il faut pour donner au trésor de sa guilde : des comptes créés pour l'occasion n'y vident pas leurs réserves de départ. */
export const GIFT_CASTLE_LEVEL = 3
/** Un membre qui recommence sa partie attend un jour avant de donner de nouveau. */
export const GIFT_RESTART_HOURS = 24
export const GUILD_COST: Partial<Resources> = { gold: 500 }
/** Au plus 50 membres, et deux Sénéchaux. */
export const GUILD_MAX_MEMBERS = 50
export const GUILD_MAX_SENESCHALS = 2
/** Le nom d'une guilde (3 à 24 caractères), son sigle (3 lettres ou chiffres) et sa description. */
export const GUILD_NAME_MIN = 3
export const GUILD_NAME_MAX = 24
export const GUILD_TAG_LENGTH = 3
export const GUILD_DESCRIPTION_MAX = 300
/** Les blasons qu'une guilde peut choisir. */
export const GUILD_EMBLEMS = [
  '🦁',
  '🐺',
  '🦅',
  '🐉',
  '🦄',
  '🐻',
  '🦉',
  '🐍',
  '🦌',
  '🐗',
  '🌙',
  '☀️',
  '⭐',
  '🔥',
  '❄️',
  '🌲',
  '🌹',
  '🍀',
  '⚔️',
  '🛡️',
  '🏰',
  '👑',
  '⚓',
  '💀',
  '🗝️',
  '🪶',
  '🏹',
  '🔱',
  '🍷',
  '🐚',
]
/** Une demande d'entrée attend au plus une semaine ; un joueur en a au plus cinq en même temps. */
export const GUILD_REQUEST_DAYS = 7
export const GUILD_MAX_REQUESTS = 5

/** La discussion : des messages de 300 caractères au plus ; la guilde garde les 200 derniers. */
export const GUILD_MESSAGE_MAX = 300
export const GUILD_MESSAGES_KEPT = 200

/**
 * L'entraide : chaque aide raccourcit le travail de 1 % de sa durée, et d'au moins une minute, jusqu'à
 * 10 aides par demande (plus avec la recherche Mains secourables). Aider rapporte un point de contribution.
 */
export const HELP_SHARE = 0.01
export const HELP_MIN_SECONDS = 60
export const HELPS_PER_REQUEST = 10

/**
 * La Maison de la guilde, dans la cité d'un membre : chaque niveau donne une aide de plus à chacune de ses demandes
 * d'entraide, et renforce de 2,5 % ce que lui apportent les recherches de sa guilde (+50 % au niveau 20).
 */
export const GUILD_HALL_HELPS = 1
export const GUILD_HALL_BOOST = 0.025

/** Le trésor : chaque centaine de ressources données rapporte un point de contribution. */
export const GIFT_PER_CONTRIBUTION = 100

/**
 * Les convois entre membres d'une guilde : il faut ce Château pour en envoyer, et que les deux joueurs soient membres depuis
 * ces heures-là (on n'entre pas dans une guilde pour vider une cité dans une autre, et repartir).
 */
export const CONVOY_CASTLE_LEVEL = 5
export const CONVOY_MEMBER_HOURS = 24
/** Une cité reçoit par jour au plus ces heures de sa propre production, toutes ressources confondues, en CONVOYS_MAX convois. */
export const CONVOY_HOURS = 12
export const CONVOYS_MAX = 20
/** La part des ressources qui se perd en route (0.1 : 10 %). */
export const CONVOY_LOSS = 0.1

/** Les ralliements : les délais avant le départ que le meneur peut choisir, en minutes, et les troupes de toute l'armée réunie. */
export const RALLY_DELAYS = [5, 15, 30, 60]
export const RALLY_MAX_TROOPS = 20_000
/** Une armée de ralliement se dessine en groupes de soldats : combien, à partir de ce nombre de troupes réunies (et un au moins par peuple). */
export const HOST_GROUPS: [troops: number, groups: number][] = [
  [0, 1],
  [200, 2],
  [600, 3],
  [1500, 4],
  [4000, 6],
  [8000, 8],
  [14_000, 10],
]

/** Les recherches de guilde. */
export type GuildTechId = 'granaries' | 'brotherhood' | 'shields' | 'forges' | 'worksites' | 'roads' | 'helpingHands'

export interface GuildTechDef {
  id: GuildTechId
  name: string
  icon: string
  description: string
  /** Son effet dans la cité de chaque membre, comme une recherche de l'Académie ; ou des aides en plus. */
  effect: TechEffect | { kind: 'helps'; perLevel: number }
}

export const GUILD_TECHS: GuildTechDef[] = [
  {
    id: 'granaries',
    name: 'Greniers communs',
    icon: '🌾',
    description: '+2 % de production de toutes les ressources par niveau.',
    effect: { kind: 'production', resources: ['food', 'wood', 'stone', 'gold', 'mana'], perLevel: 0.02 },
  },
  {
    id: 'brotherhood',
    name: 'Fraternité d’armes',
    icon: '⚔️',
    description: '+1 % d’attaque par niveau.',
    effect: { kind: 'attack', perLevel: 0.01 },
  },
  {
    id: 'shields',
    name: 'Boucliers jumeaux',
    icon: '🛡️',
    description: '+1 % de vie par niveau.',
    effect: { kind: 'health', perLevel: 0.01 },
  },
  {
    id: 'forges',
    name: 'Forges communes',
    icon: '⚒️',
    description: '+2 % de vitesse d’entraînement par niveau.',
    effect: { kind: 'training', perLevel: 0.02 },
  },
  {
    id: 'worksites',
    name: 'Chantiers partagés',
    icon: '🏗️',
    description: '+2 % de vitesse de construction par niveau.',
    effect: { kind: 'constructionSpeed', perLevel: 0.02 },
  },
  {
    id: 'roads',
    name: 'Routes de la guilde',
    icon: '🛤️',
    description: '+2 % de vitesse de marche par niveau.',
    effect: { kind: 'marchSpeed', perLevel: 0.02 },
  },
  {
    id: 'helpingHands',
    name: 'Mains secourables',
    icon: '🤝',
    description: '+1 aide par demande d’entraide, par niveau.',
    effect: { kind: 'helps', perLevel: 1 },
  },
]
/** Chaque recherche de guilde va jusqu'au niveau 10. */
export const GUILD_TECH_MAX_LEVEL = 10
/** Le coût du niveau 1, puis multiplié par le niveau à la puissance 1,6 (le niveau 10 coûte 40 fois plus). */
export const GUILD_TECH_COST: Resources = { food: 20000, wood: 20000, stone: 15000, gold: 8000, mana: 3000 }
export const GUILD_TECH_COST_POWER = 1.6
/** Un niveau dure 2 heures de plus que le précédent : 2 heures pour le premier, 20 pour le dixième. */
export const GUILD_TECH_HOURS_PER_LEVEL = 2

// --- Le territoire des guildes ---

/**
 * Les bâtiments d'une guilde sur la carte : d'abord son fort, puis des tours, bâties sur son territoire, qui
 * l'agrandissent. Les Sénéchaux et le Suzerain les bâtissent avec le trésor ; un bâtiment ne tient sa terre qu'une
 * fois fini. Les territoires de deux guildes ne se chevauchent jamais. Voir territory.ts.
 */
export type StructureKind = 'fort' | 'tower'

export interface StructureDef {
  id: StructureKind
  name: string
  icon: string
  description: string
  /** Le rayon de la terre qu'il tient, une fois bâti. */
  radius: number
  /** Son coût, payé par le trésor de la guilde, et la durée de son chantier. */
  cost: Partial<Resources>
  buildSeconds: number
}

export const STRUCTURES: StructureDef[] = [
  {
    id: 'fort',
    name: 'Fort de la guilde',
    icon: '🏯',
    description: 'Le cœur du territoire de la guilde : on le bâtit en premier, et ses tours s’élèvent autour.',
    radius: 600,
    cost: { wood: 30000, stone: 30000, gold: 10000 },
    buildSeconds: 4 * 3600,
  },
  {
    id: 'tower',
    name: 'Tour de la guilde',
    icon: '🏴',
    description: 'Elle agrandit le territoire : on la bâtit sur la terre que tient déjà la guilde.',
    radius: 350,
    cost: { wood: 8000, stone: 12000, gold: 3000 },
    buildSeconds: 3600,
  },
]
/** Un fort et dix tours au plus par guilde. */
export const GUILD_MAX_TOWERS = 10
/**
 * Deux bâtiments d'une même guilde se tiennent au moins à cette distance ; chacun à cette distance des montagnes, et à
 * celle-ci des places des cités (moins que les bandes et les gisements : sinon, il ne resterait que de petits îlots
 * entre les places, à 260 les unes des autres).
 */
export const STRUCTURE_SPACING = 250
export const STRUCTURE_CLEAR = 60
export const STRUCTURE_START_CLEAR = 90
/**
 * Et à ces distances au moins des endroits où naissent les gisements et les camps (leurs grilles, NODE_CELL et
 * CAMP_CELL) : aucun ne vient se coller à un fort ou une tour, ni cacher son nom. Les bandes, elles, passent : on ne
 * les compte pas.
 */
export const STRUCTURE_NODE_CLEAR = 110
export const STRUCTURE_CAMP_CLEAR = 170

// --- Les garnisons ---

/**
 * Les membres d'une guilde postent des armées à ses bâtiments (finis ou en chantier), et à ses lieux saints : ce sont
 * leurs garnisons, qui les défendent quand l'armée d'un autre joueur les attaque. Une tour dont la garnison est vaincue
 * (ou qui n'en a pas) tombe aussitôt, avec sa terre. Le fort ne peut être attaqué que lorsque plus aucune tour de sa
 * guilde ne tient ; plus solide, il ne tombe qu'à la FORT_HITS-ième victoire, et ces victoires ne comptent qu'une par
 * FORT_HIT_GAP_SECONDS (une autre, plus tôt, ne l'entame pas davantage) ; laissé en paix, il en répare une toutes les
 * FORT_REPAIR_SECONDS. Tombé, il emporte tout le territoire. Tant qu'une garnison garde un lieu saint, les victoires
 * des autres guildes sur ses gardiens ne comptent pas. Comme les attaques, les garnisons attendent le Château
 * WAR_CASTLE_LEVEL. Au plus GARRISON_MAX_ARMIES armées par poste : autant qu'il en tient autour d'un assaillant.
 */
export const GARRISON_MAX_ARMIES = MAX_ATTACKERS
export const FORT_HITS = 6
export const FORT_HIT_GAP_SECONDS = 30 * 60
export const FORT_REPAIR_SECONDS = 4 * 60 * 60

// --- Les pierres de passage ---

/**
 * Une pierre de passage téléporte la cité sur le territoire de sa guilde, une seule fois. On en gagne avec certains
 * objectifs (QuestDef.stones), au dernier palier de chaque défi (TIER_STONES : les pierres de chaque palier), et
 * parfois sur un camp, un chef ou un seigneur d'un grand campement vaincu (STONE_DROPS : la chance d'en trouver une).
 */
export const TRAVEL_STONE = { name: 'Pierre de passage', plural: 'Pierres de passage', icon: '🌀' }
export const TIER_STONES = [0, 0, 0, 0, 1]
export const STONE_DROPS = { camp: 0.04, guardians: 0.04, chief: 0.1, warlord: 0.5 }

// --- La puissance ---
// Un score, calculé dans power.ts, qui dit en un nombre où en est une cité. Son étalon : un Guerrier de rang I vaut 10 points.
// Elle ne change rien aux combats.

/** Ce que valent, en points, un soigneur de rang I, un bâtiment, une recherche et une pièce de la Forge de niveau 1, un héros et un dragon de niveau 1. */
export const POWER_POINTS = { healer: 10, building: 150, research: 50, gear: 100, hero: 200, dragon: 490 }
/** Une troupe vaut √(attaque × vie), divisée par ce nombre : il met le Guerrier de rang I (10 d'attaque, 50 de vie) à 10 points. */
export const TROOP_POWER_DIVISOR = 2.236
/** Les bâtiments, les recherches et les pièces de la Forge valent de plus en plus avec leur niveau : levelScale, à cette puissance. */
export const POWER_LEVEL_GROWTH = 2.5
/** Chaque point d'attribut ou de talent d'un héros : +2,5 % de ce que vaut son niveau. */
export const HERO_POWER_PER_POINT = 0.025

// --- Départ ---

export const START_RESOURCES: Resources = { food: 500, wood: 500, stone: 400, gold: 150, mana: 60 }

export const START_LEVELS: Record<BuildingId, number> = {
  castle: 1,
  farm: 1,
  sawmill: 1,
  quarry: 1,
  goldMine: 0,
  manaWell: 0,
  barracks: 0,
  academy: 0,
  mageTower: 0,
  walls: 0,
  dragonRoost: 0,
  warehouse: 0,
  hospital: 0,
  guildHall: 0,
  scoutRelay: 0,
  forge: 0,
}
