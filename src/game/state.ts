// La forme d'une partie : l'état qu'elle garde (GameState) et tout ce qu'il contient, les armées, les bandes, les
// batailles, les rapports, les éclaireurs… Des types seulement : les règles qui font vivre cet état sont dans rules.ts,
// qui les reprend tous (on peut donc toujours les importer de rules.ts).

import type { PlaceId } from './holy.ts'
import type {
  ActivityId,
  Army,
  Attributes,
  BandKindId,
  BuildingId,
  CampId,
  CampKindId,
  DragonNature,
  EncampmentId,
  Family,
  Gear,
  GearPiece,
  GuildTechId,
  HeroId,
  InvasionThemeId,
  ItemKindId,
  MonsterId,
  Point,
  RaceId,
  RarityId,
  ResourceId,
  Resources,
  SlotId,
  SpellId,
  StructureKind,
  TechId,
  UnitId,
  BossId,
} from './config.ts'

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

/** Des blessés d'une même troupe, entrés ensemble dans des lits de l'hôpital : ils rejoignent la garnison à `endsAt`. */
export interface BedGroup {
  unit: UnitId
  count: number
  startedAt: number
  endsAt: number
}

/** La guérison en cours : du premier blessé entré dans un lit, jusqu'à ce que tous les lits soient vides. */
export interface Healing {
  startedAt: number
  /** Ceux qu'elle a déjà guéris. */
  healed: number
  /** Ceux qui sont dans les lits. */
  groups: BedGroup[]
}

/** Les soins automatiques : les lits libres prennent d'eux-mêmes les blessés suivants. */
export interface AutoHealing {
  on: boolean
  /** Ce qu'ils laissent de chaque ressource : cette part de ce que l'Entrepôt met à l'abri (HEAL_RESERVES). */
  reserve: number
}

/** L'aide d'un membre de la guilde, pour la guérison commencée à `startedAt` : à l'heure `at`, elle gagne `cut` millisecondes. */
export interface HealingHelp {
  at: number
  startedAt: number
  cut: number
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

/** Une pièce que fabrique la Forge, pour toute une famille de troupes. */
export interface Crafting {
  family: Family
  piece: GearPiece
  targetLevel: number
  startedAt: number
  endsAt: number
}

/** Un sort lancé : il agit jusqu'à `endsAt`. */
export interface ActiveSpell {
  spell: SpellId
  endsAt: number
  /** Les victoires de ses armées depuis qu'il agit, pour un sort qui les compte (les Tambours de guerre ; absent : aucune). */
  victories?: number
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
      /** Un raid qui visait la cité de cet autre joueur, qu'on est allé aider. */
      victim?: WarPlayer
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
  /**
   * Elle poursuit une armée du joueur visé, et non sa cité : le numéro de cette armée dans la partie de son joueur, et
   * l'allure de la poursuite. `place` est alors l'endroit où elle compte la rattraper : le serveur change son chemin
   * quand sa proie change le sien, et, une fois au contact, la marche devient une rencontre (`Duel`).
   */
  prey?: Prey
  /** Elle est partie avec un ralliement de sa guilde : son meneur. Toutes ses armées livrent la même bataille. */
  rally?: WarPlayer
  /** Le numéro de ce ralliement, et l'armée qu'elles forment ensemble. */
  rallyId?: number
  host?: HostPart[]
  /** L'issue de la bataille, une fois que le serveur l'a jouée ; null avant. */
  result: WarResult | null
}

export interface Prey {
  army: number
  /** En unités de carte par seconde. */
  speed: number
}

/**
 * Une rencontre : ton armée et celle d'un autre joueur se battent en pleine carte. Le serveur joue toute la bataille
 * quand elles se touchent, et l'écrit dans les deux parties ; elle se déroule ensuite à la même heure chez les deux, une
 * manche toutes les BATTLE_ROUND_SECONDS. Chacun peut battre en retraite avant la fin : la bataille s'arrête alors à la
 * manche en cours.
 */
export interface Duel {
  /** Le numéro de l'attaque, le même dans les deux parties. */
  id: number
  foe: WarPlayer
  /** Le peuple de l'autre joueur (absent des rencontres d'avant). */
  foeRace?: RaceId
  foeArmy: number
  /** C'est ton armée qui attaquait. */
  attacking: boolean
  /** Commencée : avant `startAt`, l'armée vit encore sa vie (une partie enregistrée peut être en retard sur la rencontre). */
  started: boolean
  startAt: number
  endAt: number
  /** Où se tiennent ton armée et l'autre. */
  place: Point
  foePlace: Point
  /** L'issue pour ton armée, telle qu'elle sera à la fin, avec ce qu'elle prendra à l'autre. */
  result: ArmyResult
  foes: WarReport
  loot: Partial<Resources>
  /** Les troupes debout après chaque manche, des deux côtés. */
  ours: Partial<Army>[]
  theirs: Partial<Army>[]
  /** L'autre armée n'est que son dragon, parti seul. */
  foeDragon?: DragonLook
  /** Pour un dragon parti seul, la part de sa vie (0 à 1) après chaque manche : le tien, celui d'en face. */
  ourLife?: number[]
  theirLife?: number[]
  /** L'un des deux a battu en retraite : plus personne ne peut changer la fin. */
  cut: boolean
  /** Ton armée bat en retraite : où elle ira ensuite. */
  then: Target | null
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

/**
 * Une armée qui participe à un ralliement de sa guilde (voir rallies.ts) : elle marche vers la cité du meneur et y attend,
 * puis part avec les autres. Son chemin (`route`, `departAt`, `arriveAt`) est celui de l'étape en cours ; les bandes la
 * laissent passer.
 */
export interface Rally extends Journey {
  /** Le numéro du ralliement, sur le serveur. */
  id: number
  leader: WarPlayer
  /** Ce qu'elles attaqueront toutes, son nom pour le joueur, et sa place. */
  target: RallyTarget
  name: string
  place: Point
  /** Le lieu de rassemblement, et l'heure prévue du départ. */
  meet: Point
  leavesAt: number
  /** Le chemin commun, écrit par le serveur à l'heure du départ ; puis l'armée est en route avec les autres (`started`). */
  next: RallyStart | null
  started: boolean
  /** Parti : l'armée qu'elles forment ensemble (absent des ralliements d'avant). */
  host?: HostPart[]
  /** Le ralliement est annulé : à cette heure, elle rentre. */
  leaveAt: number | null
}

/** Ce que vise un ralliement : des monstres qui ne bougent pas (voir rallyGoal), ou la cité d'un autre joueur. */
export type RallyTarget = Target | ({ type: 'player' } & WarPlayer)

/** Ce qu'un peuple met dans une armée de ralliement : ses troupes, toutes armées et tous joueurs confondus, à l'heure du départ. */
export interface HostPart {
  race: RaceId
  troops: number
}

/**
 * Le départ d'un ralliement : le chemin commun, l'armée qu'elles forment ensemble (`host`) ; et contre une cité, le numéro de l'attaque de cette armée, et son issue si
 * le serveur l'a déjà jouée. L'armée devient alors une armée en marche de guerre (`WarMarch`).
 */
export interface RallyStart extends Journey {
  host?: HostPart[]
  war?: { id: number; result: WarResult | null }
}

/** Une attaque qu'une armée en garnison a subie : son numéro, son heure, l'assaillant, et l'issue pour l'armée. */
export interface PostDefense {
  id: number
  at: number
  attacker: WarPlayer
  result: GarrisonResult
}

/** Ce qu'une bataille entre joueurs a donné pour une armée (l'assaillant, ou une armée d'une garnison). */
export interface ArmyResult {
  /** Victoire : l'autre camp est tombé ou a fui ; défaite : toute l'armée est tombée ; retraite : elle a fui. */
  outcome: Outcome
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
}

/** Ce qu'une attaque a donné pour une armée de la garnison. */
export interface GarrisonResult extends ArmyResult {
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

/** Ce qu'une attaque a donné pour l'armée qui attaquait (victoire : la cité est tombée, et l'armée la pille). */
export interface WarResult extends ArmyResult {
  /** La cité n'était plus là (partie, ou effacée) : l'armée rentre sans combattre. */
  missed?: true
  /** Les défenseurs de la cité (leurs troupes, leurs pertes, les gardes des Remparts, le dragon), ou la garnison du poste. */
  defenders: WarReport
  /** Ce qu'elle a pillé, déjà limité à ce que portent ses survivants. */
  plunder: Partial<Resources>
  /** Avec un ralliement : les autres joueurs qui s'y sont battus. */
  comrades?: WarPlayer[]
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
  /** Celle de tes armées qu'elle poursuit ; absent : elle marche sur la cité. */
  army?: number
  /** C'est son dragon, parti seul : celui qu'on voit venir. */
  dragon?: DragonLook
  /** Tout un ralliement vient : `attacker` est son meneur. */
  rally?: true
  /** Les groupes de ce ralliement, tels que la carte les dessine (voir hostGroups) : la cité visée ne sait pas les nombres. */
  host?: RaceId[]
  /** L'issue de la bataille, une fois que le serveur l'a jouée ; null avant (et toujours pour une poursuite : voir Duel). */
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
  /** Son golem de garde, s'il y en avait un. */
  golem?: GolemFate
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
  /** La part de leur vie qu'ont perdue les défenseurs, de 0 à 1 : repoussée, l'attaque abîme d'autant plus les murs (absente avant les dégâts : 0). */
  hurt?: number
}

/** L'autre camp d'une bataille entre joueurs, pour les rapports : ses troupes au début, ses pertes, son héros, son dragon. */
export interface WarReport {
  troops: Army
  lost: Army
  hero: HeroId | null
  dragon: boolean
  /** Son dragon est tombé. */
  dragonFell?: true
  /** Les gardes des Remparts de la cité, et ceux qui sont tombés (quand l'autre camp défendait sa cité). */
  guards?: number
  guardsLost?: number
  /** Son golem de garde, s'il y en avait un. */
  golem?: GolemFate
  /** L'armée n'a trouvé personne : la cité était partie, ou n'existait plus ; le poste était tombé, ou repris. */
  missed?: true
  /** L'autre camp comptait plusieurs armées, la garnison d'un poste ou un ralliement : chacune de ses armées (vide : personne ne le gardait). */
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
  /** Un golem de garde veille à ses portes. */
  golem?: true
  /** Son dragon, s'il est dans son aire et en forme pour la défendre ; null sinon. */
  dragon: { level: number; nature: DragonNature | null } | null
  /** L'état de ses murs et de sa garnison, de 0 à 100 (absent des rapports d'avant). */
  condition?: { walls: number; garrison: number }
  /** Ses armées dehors. */
  armiesOut: number
  /** Ce qu'une armée victorieuse emporterait, si elle pouvait tout porter (WAR_PLUNDER_SHARE de ce que l'Entrepôt ne protège pas). */
  plunder: Partial<Resources>
  /** Pillée, elle est à l'abri des attaques jusqu'à cette heure (0 : elle ne l'est pas). */
  shieldUntil: number
  /** La puissance de ce qui s'y trouvait (absente des rapports d'avant). Ce qui est dehors n'y compte pas. */
  power?: SpiedPower
}

/** La puissance qu'un éclaireur a vue dans une cité, composante par composante (power.ts). */
export interface SpiedPower {
  /** Ses bâtiments et ses recherches : la part que tous voient sur la carte. */
  city: number
  troops: number
  gear: number
  heroes: number
  dragon: number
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
  /** La puissance de ses troupes, de son héros et de son dragon (absente des rapports d'avant). */
  power?: number
}

/**
 * Un rapport d'éclaireur : ce qu'a vu ton éclaireur (en espionnant ; en explorant, les lieux saints et les grands
 * campements qu'il a découverts), ou un espion d'un autre joueur repéré dans ta cité.
 */
/** Un boss du carnet : où et quand on l'a vu, et la vie qu'il avait (en parts, BOSS_PARTS ; null tant qu'on ne l'a pas étudié). */
export interface BossNote {
  /** Son numéro, celui de sa bande : un boss qui revient en a un autre, et il est à découvrir de nouveau. */
  id: number
  kind: BossId
  place: Point
  seenAt: number
  life: number | null
  /** Le membre de la guilde qui l'a vu (absent : toi). */
  by?: string
  /** Il n'est plus là : vaincu, par toi ou par d'autres. */
  gone?: true
}

/** Ce que le serveur dit du carnet d'un joueur : voir bossNotes.ts. */
export interface BossNews {
  notes: BossNote[]
  lore: BossId[]
  reports: { id: number; bosses: SeenBoss[] }[]
}

/** Un boss qu'un éclaireur a étudié : son espèce, sa vie ce jour-là (en parts), et sa place. */
export interface SeenBoss {
  kind: BossId
  life: number
  place: Point
}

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
      /** En explorant, en ligne : les boss qu'il a étudiés ; null tant que le serveur ne l'a pas dit (absent des rapports d'avant). */
      bosses?: SeenBoss[] | null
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
  { kind: 'tier'; challenge: string; tier: number } | { kind: 'contract'; day: number; contract: ActivityId } | { kind: 'assault' }
)

/** Une bande lancée à la poursuite d'une armée, ou qui regagne sa ronde après l'avoir perdue de vue. */
export interface Chase {
  /** L'armée poursuivie ; null quand la bande regagne sa ronde. */
  army: number | null
  /** Là où se trouve la bande. */
  position: Point
  /** La bataille où elle court aider les siens (absent quand elle poursuit une armée qu'elle a vue). */
  help?: number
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
  /** Elle sort d'une bataille et se regroupe jusqu'à cette heure : elle n'attaque ni ne poursuit personne d'ici là. null sinon. */
  regroupUntil: number | null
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
  /** En ligne, elle a affaire aux armées d'un autre joueur (absent : non) : voir commonMonsters.ts. */
  taken?: Taken
  /** En ligne, un raid qui vise la cité d'un autre joueur (absent : la tienne). Il vit dans sa partie ; on peut l'aider à l'arrêter. */
  victim?: RaidVictim
}

/** La cité que vise le raid d'un autre : son joueur, et s'il est de ta guilde (seuls ses membres se portent secours). */
export interface RaidVictim {
  player: WarPlayer
  ally: boolean
}

/** Des ressources qu'un membre de ta guilde t'envoie (voir convoys.ts). On le garde un jour, pour compter ce que tu reçois. */
export interface Convoy {
  /** Son numéro, unique dans cette partie. */
  id: number
  from: string
  /** Ce qui arrivera : ce qui se perd en route n'y est plus. */
  resources: Partial<Resources>
  sentAt: number
  arriveAt: number
  arrived: boolean
}

/** Un raid qui marchait sur ta cité, arrêté en chemin par des membres de ta guilde. */
export interface Rescue {
  at: number
  kind: BandKindId
  level: number
  assault: boolean
  by: WarPlayer[]
}

/** Un autre joueur a affaire à cette bande : où elle est, et si elle se bat contre lui, ou le poursuit (ou en revient). */
export interface Taken {
  by: WarPlayer
  position: Point
  fighting: boolean
}

/**
 * Ce que d'autres joueurs font à un adversaire que l'on combat aussi, chacun dans sa partie : ce qu'ils lui ont pris, en
 * tout (points de vie par sorte de monstre), et le monde qu'ils ont en ce moment autour de lui.
 */
export interface Comrades {
  dealt: Monsters
  armies: number
  presence: number
  players: WarPlayer[]
}

/** Ce qui change des monstres communs, pour une partie : voir commonMonsters.ts. */
export interface MonsterChanges {
  /** Les bandes et les camps nouveaux, ou qui ont changé. */
  bands: Band[]
  camps: Camp[]
  /** Ceux qui ne sont plus là, par leur numéro (celui d'un camp : campNumber). */
  gone: number[]
  /** Les grands campements dont la porte ou les pièges ont changé, ou qui se sont repeuplés. */
  encampments: Partial<Record<EncampmentId, EncampmentState>>
  /** Les coups que d'autres joueurs portent à ses adversaires, par leur nom dans la mêlée ; `over` : il est tombé. */
  blows: (Comrades & { ref: string; over: boolean })[]
  /** Les bandes que fait vivre cette partie (elles la combattent, la poursuivent) : elle les connaît mieux que personne. */
  own?: number[]
  /** Ses propres raids, que d'autres membres de la guilde arrêtent en chemin, ou laissent repartir. */
  raids?: Band[]
  /** Ceux qu'ils ont vaincus sans elle, et qui les a vaincus. */
  rescued?: { band: number; by: WarPlayer[] }[]
  /** Les raids d'un autre qu'elle combattait, et qui s'en vont (la cité est tombée) : ses batailles contre eux cessent. */
  left?: number[]
  /** Son carnet des boss, tel que le serveur le complète (absent : rien de neuf). */
  bosses?: BossNews
}

/** Ce que le serveur a prévu de dire des monstres communs à une partie, à cette heure. */
export type MonsterNews = MonsterChanges & { at: number }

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
  /** En ligne, un autre joueur s'y bat en ce moment (absent : non). */
  taken?: { by: WarPlayer }
}

/** Un gisement de ressources : champs, scierie, carrière, mine d'or ou source de mana. */
export interface ResourceNode {
  id: number
  resource: ResourceId
  level: number
  position: Point
  /** Ce qu'il reste à récolter. */
  remaining: number
  /** En ligne, l'autre joueur dont une armée le récolte en ce moment : il est pris. null s'il est libre (ou à une de tes armées). */
  takenBy: WarPlayer | null
  /** Un sort l'a fait pousser, pour ce joueur seul (le serveur ne le connaît pas) : ce qu'il contenait alors. */
  sprung?: number
}

/** Une nouvelle d'un gisement commun que vise une armée, écrite par le serveur : pris, libéré, ou épuisé (il ne reste rien). */
export interface NodeNews {
  at: number
  node: number
  remaining: number
  takenBy: WarPlayer | null
}

/** Un autre joueur a pris avant cette armée le gisement qu'elle visait. */
export interface Outrun {
  at: number
  by: WarPlayer
  resource: ResourceId
}

/** Ce que fait une armée : elle marche, attend, se bat ou récolte. */
export type ArmyStatus = 'marching' | 'idle' | 'fighting' | 'gathering' | 'resting'

/** Ce qu'une armée emporte pour soigner ses blessés en route. */
export interface Supplies {
  bandages: number
  rations: number
}

/** Le campement de repos d'une armée : monté entre `since` et `readyAt`, il soigne à chaque tournée, la prochaine à `nextAt`. */
export interface RestCamp {
  since: number
  readyAt: number
  nextAt: number
}

/** Une armée sortie de la cité. Elle reste sur la carte et suit les ordres, jusqu'à ce qu'elle rentre. */
export interface FieldArmy {
  id: number
  /** Ses troupes en état de se battre. */
  troops: Army
  /** Ses blessés : ils la suivent sans se battre, rien porter ni manger, jusqu'à la cité, où l'Hôpital les accueille. */
  wounded: Army
  /** Ses bandages et ses provisions, pour soigner ses blessés en route. */
  supplies: Supplies
  /** Son campement de repos, pendant qu'elle se repose (`status` 'resting') ; sinon null. */
  rest: RestCamp | null
  position: Point
  /** Son ordre : où elle va, ce qu'elle attaque ou récolte. null quand elle attend sur place. */
  order: Target | null
  /** Son plan de marche : ses ordres suivants, l'un après l'autre, quand celui en cours est accompli (ou devenu impossible). */
  plan: Target[]
  status: ArmyStatus
  /** Ce qu'elle porte (butin et récolte), déposé dans les réserves quand elle rentre à la cité. */
  load: Partial<Resources>
  /** Les bandes qu'elle a combattues sans vainqueur : elles ne l'attaquent plus d'elles-mêmes. (Fuir, lui, ne protège pas.) */
  fought: number[]
  /** Les bandes qu'elle a semées : elles ne la poursuivent plus (mais l'attaquent encore si elle passe à leur portée). */
  escaped: number[]
  /** Le héros qui la mène, ou null. */
  hero: HeroId | null
  /** Le dragon l'accompagne ; sans aucune troupe, il est parti seul (soloDragon). */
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
  /** Le ralliement auquel elle participe, ou null. Sa place se lit de même. */
  rally: Rally | null
  /** La bataille contre l'armée d'un autre joueur, en pleine carte, ou null. Commencée, elle sort l'armée du monde : les bandes la laissent. */
  duel: Duel | null
  /** Le dernier gisement qu'un autre joueur a pris avant elle, jusqu'à son prochain ordre ; sinon null. */
  outrun: Outrun | null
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

/** Un dragon tel qu'on le voit de loin : sa nature, et son âge (dragonAge), pas son niveau. */
export interface DragonLook {
  nature: DragonNature
  age: number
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
  /** Le rang de chacun de ses talents appris, par identifiant. */
  talents: Record<string, number>
  /** Les points d'attributs qu'il a reçus et placés (en plus de ceux de sa naissance, HeroDef.attributes). */
  attributes: Attributes
  /** Tombé au combat, il se repose jusqu'à cette heure (il mène encore une armée, sans se battre en personne) ; null s'il est en forme. */
  restUntil: number | null
  /** Ce qu'il porte : un objet au plus par emplacement. */
  equipment: Partial<Record<SlotId, Item>>
  /** Les troupes de sa dernière sortie, proposées à la suivante (keepFormation) ; null s'il n'a encore rien mené. */
  formation: Army | null
  /** Les trophées des boss qu'il a vaincus, un de chaque au plus. */
  trophies: BossId[]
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
  /** Le trophée du boss vaincu, s'il ne l'avait pas encore. */
  trophy?: BossId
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
  /** Pendant un siège : le golem de garde s'est brisé pendant cette manche. */
  golemFell?: true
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
  /** Le golem de pierre qu'un sort a mis aux portes : son attaque, sa vie au début du siège et ce qu'il en reste (absent : aucun). */
  golem?: { attack: number; start: number; health: number }
}

/** Ce qu'un golem de garde est devenu dans une bataille : il a tenu, ou il s'est brisé (un autre se dressera au siège suivant). */
export type GolemFate = 'stood' | 'broken'

/**
 * Ce qu'ont en commun les combattants d'une mêlée. Chacun choisit une seule cible, dans l'autre camp ;
 * plusieurs peuvent frapper la même, chacun à sa place autour d'elle (MAX_ATTACKERS au plus). Frappé
 * par plusieurs, un combattant riposte contre chacun (opponentsOf).
 */
/** L'élan que donne à une armée la compétence de son héros, jusqu'à la manche `until` comprise : son attaque, son armure (contre les coups et les sorts) et son esquive. */
export interface Boost {
  attack: number
  armor?: number
  dodge?: number
  until: number
}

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
  /** Marqué par la compétence d'un héros : tous ses assaillants lui font plus mal, jusqu'à la manche `until` comprise. */
  marked?: { share: number; until: number }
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
  /** Ce que les armures de la Forge y ajoutent, famille par famille (rien : aucune, ou une bataille d'avant la Forge). */
  armor?: Partial<Record<Family, number>>
  /** Elle avait faim en entrant dans la mêlée. */
  starving: boolean
  /** Une bande l'a attaquée la première. */
  ambush: boolean
  /** Attaquée dans son campement retranché (les Nains) : des points d'armure de plus, pour toute la bataille. */
  entrenched?: number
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
  inspired: Boost | null
  /** Les objets qu'ont laissés les adversaires qu'elle a le plus frappés : ils rejoindront le coffre de la cité. */
  found: Item[]
  /** Le boss que cette armée vient de vaincre : son héros en gardera le trophée. */
  trophy?: BossId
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
  /** Un boss : la dernière manche où son pouvoir a joué (sa charge, ses petits, ses têtes qui repoussent). */
  power?: number
  /** Combien de fois plus de monstres que sa sorte et son niveau (Band.growth) : l'expérience qu'ils donnent en tient compte. */
  growth: number
  /** En ligne : ce que tes combattants lui ont pris en tout (points de vie par sorte), et ce que lui font d'autres joueurs. */
  dealt?: Monsters
  comrades?: Comrades
}

/** Une bataille en cours : une mêlée, avec une manche toutes les BATTLE_ROUND_SECONDS, jusqu'à ce qu'un camp tombe. */
export interface Battle {
  id: number
  startedAt: number
  /** Les manches déjà jouées. */
  round: number
  /** Les bandes déjà parties aider les leurs dans cette bataille, arrivées ou non (absent : aucune). */
  helpers?: number
  /** Les autres joueurs qui y ont combattu les mêmes adversaires, chacun dans sa partie (absent : aucun). */
  comrades?: WarPlayer[]
  /** Ton camp (tes armées, ou la cité et les armées venues l'aider), et celui des monstres. */
  allies: AllyFighter[]
  foes: FoeFighter[]
}

/** Comment une bataille s'est terminée, pour ton armée. */
export type Outcome = 'victory' | 'defeat' | 'retreat' | 'draw'

/** Les blessés d'une armée entièrement vaincue, en route vers la cité, et l'heure où ils y arriveront. */
export interface Stretchers {
  troops: Army
  arriveAt: number
}

/** Ce qui a un état : chaque bâtiment (les Remparts compris), et la garnison. */
export type ConditionId = BuildingId | 'garrison'

/**
 * L'état d'un bâtiment ou de la garnison (condition.ts) : `value` (de 0 à 100) à l'heure `at`. Il remonte ensuite tout seul, ou,
 * pendant une réparation payée, jusqu'à `target` à la fin de celle-ci.
 */
export interface Condition {
  value: number
  at: number
  repair: { target: number; startedAt: number; endsAt: number } | null
  /** Jusqu'à l'heure `until`, aucun assaut ne le fait descendre sous `floor` (DAMAGE_DAY_MAX). */
  day: { floor: number; until: number }
}

/** Ce qu'un assaut a abîmé : son état avant, et après. */
export interface Damage {
  id: ConditionId
  from: number
  to: number
}

/** Ce qu'un siège a coûté à la cité, pour le rapport. */
export interface SiegeReport {
  /** Les gardes des Remparts au début du siège, et ceux qui sont tombés (ils sont remplacés ensuite). */
  guards: number
  guardsLost: number
  /** Le golem de garde, s'il y en avait un. */
  golem?: GolemFate
  /**
   * Les troupes tombées pendant le siège qui se relevaient aussitôt, avant l'hôpital (les vieux rapports) ;
   * vide depuis : les blessés vont à l'hôpital (BattleReport.wounded).
   */
  healed: Army
  /** Ce que les monstres ont emporté, si la cité est tombée. */
  plunder: Partial<Resources>
  /** Ce que l'assaut a abîmé dans la cité (absent des rapports d'avant). */
  damage?: Damage[]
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
  /** Les autres joueurs qui ont combattu ces monstres avec toi (absent : aucun). */
  comrades?: WarPlayer[]
  /** Une bataille contre un autre joueur (`foe` le nomme) : ses troupes, ses pertes, son héros, son dragon et ses gardes. */
  war?: WarReport
  /** La garnison d'une de tes armées attaquée : le poste qu'elle gardait. */
  post?: GuildPost
  /** Une bataille en pleine carte contre l'armée de `foe` : la tienne l'attaquait, ou se défendait (absent : une cité, un poste). */
  field?: 'attack' | 'defense'
  /** Elle a battu en retraite sur ton ordre (et non en fuite, `routed`). */
  withdrawn?: true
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
  /** Les blessés que l'hôpital a guéris. */
  healed: number
}

/** Tout ce qu'il faut savoir sur une partie. Les heures sont en millisecondes (comme Date.now()). */
export interface GameState {
  race: RaceId
  /** La place de la cité sur la carte des alentours. */
  city: Point
  resources: Resources
  levels: Record<BuildingId, number>
  /** L'état des bâtiments et de la garnison que des assauts ont abîmés (condition.ts) ; les absents sont intacts. */
  conditions: Partial<Record<ConditionId, Condition>>
  /** La place des bâtiments que le joueur a déplacés dans la cité ; les autres sont à leur place de départ (layout.ts). */
  plots: Partial<Record<BuildingId, Point>>
  /** Les chantiers en cours : un seul au début, deux plus tard (maxConstructions). */
  constructions: Construction[]
  /** Niveau atteint dans chaque recherche. */
  techs: Record<TechId, number>
  research: Research | null
  /** Les armes et les armures que la Forge a fabriquées, pour chaque famille de troupes. */
  gear: Gear
  /** La pièce que la Forge fabrique, une seule à la fois ; null si son feu dort. */
  crafting: Crafting | null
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
  /** Les blessés des armées entièrement vaincues, qu'on ramène à l'hôpital. */
  stretchers: Stretchers[]
  /** Les blessés en soins ; null si tous les lits sont vides. */
  healing: Healing | null
  /** L'interrupteur des soins automatiques, et la réserve qu'ils ne touchent pas. */
  autoHealing: AutoHealing
  /** Les aides de la guilde pour les soins, qui attendent leur heure (le joueur aidé est absent). */
  healingHelps: HealingHelp[]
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
  /**
   * La dernière visite du joueur (en ligne ; null sans compte). Passé IDLE_RETURN_SECONDS sans lui, une armée qui attend
   * sans ordre rentre seule à la cité : en pleine carte, d'autres joueurs peuvent l'attaquer.
   */
  seenAt: number | null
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
  /**
   * Les compteurs au moment où l'objectif du moment est apparu (quand la récompense du précédent a été reçue) :
   * « Remporte 10 batailles » compte les victoires remportées depuis, pas celles d'avant (voir QUEST_COUNTED_FROM_START).
   */
  questFrom: Stats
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
  /**
   * En ligne, depuis quand les gisements sont communs à tous les joueurs (voir commons.ts) : à cette heure, ceux de cette
   * partie s'effacent, et c'est le serveur qui dit ce qu'il y a dans `nodes`. null sans compte : la partie a les siens.
   */
  commonNodesAt: number | null
  /** Ce passage est fait. */
  commonNodes: boolean
  /** Ce que le serveur a prévu de dire des gisements que visent les armées, chacune à son heure. */
  nodeNews: NodeNews[]
  /** Ce que cette partie a tiré de chaque gisement commun, en tout : le serveur le retire du gisement. */
  harvested: Record<number, number>
  /**
   * De même pour les monstres (voir commonMonsters.ts) : depuis quand ils sont communs à tous les joueurs (null sans
   * compte), si ce passage est fait, et ce que le serveur a prévu d'en dire, dans l'ordre des heures.
   */
  commonMonstersAt: number | null
  commonMonsters: boolean
  monsterNews: MonsterNews[]
  /** Les monstres communs que cette partie a vaincus depuis la dernière visite (leurs numéros) : le serveur les retire à tous. */
  felled: number[]
  /** Le carnet des boss : ceux qu'on a découverts, le dernier d'abord, et les espèces dont on connaît les forces. */
  bossNotes: BossNote[]
  bossLore: BossId[]
  /** Les raids qu'ont arrêtés pour toi les membres de ta guilde, le plus récent d'abord (MAX_RESCUES au plus). */
  rescues: Rescue[]
  /** Les convois des membres de ta guilde : ceux en route, et ceux d'il y a moins d'un jour. */
  convoys: Convoy[]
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
