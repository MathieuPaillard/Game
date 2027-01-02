// Relire une partie enregistrée, dans le navigateur ou sur le serveur, même si c'est une
// version plus ancienne du jeu qui l'a enregistrée.

import {
  ARMY_SIGHT,
  BAND_KINDS,
  BOSSES,
  BUILDINGS,
  CAMP_KINDS,
  CAMP_LOOT,
  CITY_SIGHT,
  DRAGON_NATURES,
  FAMILIES,
  GEAR_MAX_LEVEL,
  GEAR_PIECES,
  HEROES,
  PLAN_MAX_STEPS,
  GUILD_TECHS,
  ITEM_KINDS,
  RARITIES,
  RESOURCE_IDS,
  GUILD_TECH_MAX_LEVEL,
  HEAL_RESERVES,
  MORALE_MAX,
  QUESTS,
  RACES,
  RAID_CASTLE_LEVEL,
  RAID_FIRST_SECONDS,
  START_LEVELS,
  UNIT_IDS,
  WALL_GUARD,
  WORLD_TICK_SECONDS,
  BATTLE_ROUND_SECONDS,
  type Army,
  type Attributes,
  type CampId,
  type CampKindId,
  type EncampmentId,
  type Gear,
  type MonsterId,
  type Point,
  type RaceId,
  type Resources,
  type SlotId,
} from './config.ts'
import { assaultAfter } from './events.ts'
import { ENCAMPMENTS, GEOGRAPHY, soloStart } from './geography.ts'
import { isPlaceId, knownPlaces } from './holy.ts'
import { restorePlots } from './layout.ts'
import { isStructureKind } from './territory.ts'
import { emptyFog, isFog, reveal } from './fog.ts'
import {
  CAMP_BASE_GROWTH,
  INTACT,
  addResources,
  armySize,
  armyOf,
  emptyResources,
  emptyStats,
  emptyTechs,
  getItemKind,
  getMonster,
  getUnit,
  noAttributes,
  noGear,
  restoreTalents,
  relocateCity,
  type AllyFighter,
  type Band,
  type Battle,
  type BattleDragon,
  type BattleReport,
  type BattleRound,
  type Condition,
  type Construction,
  type Dragon,
  type EncampmentState,
  type FieldArmy,
  type FoeFighter,
  type Foe,
  type GameState,
  type GuildChange,
  type GuildLink,
  type GuildPost,
  type Healing,
  type HealingHelp,
  type Hero,
  type IncomingAttack,
  type Item,
  type ManaPool,
  type Duel,
  type Monsters,
  type Posting,
  type Rally,
  type RallyStart,
  type Convoy,
  type Rescue,
  type Scout,
  type ScoutReport,
  type ScoutTarget,
  type Siege,
  type SiegeReport,
  type SpyNotice,
  type SpyResult,
  type Stats,
  type Target,
  type Training,
  type WarMarch,
} from './rules.ts'

/**
 * Une armée enregistrée par une version d'avant les ordres sur la carte : elle allait vers une
 * cible puis revenait (`troops` et `loot`), ou plus anciennement encore, vers un camp (`result`).
 */
interface OldExpedition {
  troops: Army
  loot?: Partial<Resources>
  result?: { survivors: Army; loot: Partial<Resources> } | null
}

/** Une bande d'avant les patrouilles : elle restait immobile, à `position`. */
type SavedBand = Partial<Band> & { position?: { x: number; y: number } }

/**
 * Un adversaire enregistré : avant que les camps aient une sorte, un camp ne disait que son nom ; avant les
 * camps qui apparaissent au hasard, il n'avait pas de croissance.
 */
type SavedFoe = Exclude<Foe, { type: 'camp' }> | { type: 'camp'; camp: CampId; kind?: CampKindId; growth?: number }

/** Une bataille d'avant les mêlées : une armée (ou la cité) contre une seule bande, ou un camp. */
interface OldBattle {
  id: number
  army: number | null
  band: number | null
  foe: SavedFoe
  ambush?: boolean
  startedAt: number
  sent: Partial<Army>
  enemies: Monsters
  armyHealth: Partial<Army>
  foeHealth: Monsters
  healthFactor: number
  starving?: boolean
  rounds?: BattleRound[]
  siege?: Siege | null
  dragon?: BattleDragon | null
}

/** Un rapport d'une version plus ancienne : il nommait un camp, et disait seulement victoire ou non. */
type SavedReport = Partial<Omit<BattleReport, 'foe' | 'foes'>> & { foe?: SavedFoe; foes?: SavedFoe[]; camp?: CampId; victory?: boolean }

/**
 * Une armée enregistrée : avant qu'il y ait plusieurs grands campements, elle portait ou non la clef du
 * seul ; et avant le mana, elle n'en avait pas.
 */
type SavedArmy = Omit<FieldArmy, 'keys' | 'mana' | 'war' | 'post' | 'outrun'> & {
  outrun?: FieldArmy['outrun']
  keys?: EncampmentId[]
  key?: boolean
  mana?: ManaPool
  war?: unknown
  post?: unknown
}

/** Le seul grand campement d'avant qu'il y en ait plusieurs. */
const OLD_ENCAMPMENT: EncampmentId = 'crocs'

/** Une partie enregistrée, peut-être par une version plus ancienne du jeu. */
/** Un héros d'avant les attributs et les blessures. */
type SavedHero = Omit<Hero, 'talents' | 'attributes' | 'restUntil' | 'equipment' | 'formation'> & {
  /** Avant les arbres de talents, trois compétences de cinq niveaux. */
  skills?: unknown
  talents?: unknown
  formation?: unknown
  attributes?: Partial<Attributes>
  restUntil?: number | null
  equipment?: Partial<Record<SlotId, Item>>
}

/** Avant qu'un lit ne soigne qu'un blessé à la fois, un seul groupe était soigné, de toutes sortes de troupes, et guérissait d'un coup. */
interface OldHealing {
  troops: Army
  startedAt: number
  endsAt: number
}

type SavedState = Partial<
  Omit<GameState, 'healing' | 'reports' | 'bands' | 'battles' | 'armies' | 'heroes' | 'explored' | 'scouts' | 'scoutReports' | 'spotted'>
> & {
  heroes?: SavedHero[]
  healing?: Healing | OldHealing | null
  /** Avant le brouillard de guerre et les éclaireurs, rien de tout cela. */
  explored?: unknown
  scouts?: unknown
  scoutReports?: unknown
  spotted?: unknown
  battles?: (Battle | OldBattle)[]
  armies?: SavedArmy[]
  /** Avant qu'il y ait plusieurs grands campements, le seul (`resetAt` null : aucun, comme dans les tests). */
  encampment?: { resetAt: number | null; gateOpen?: boolean; sprung?: number[] }
  race: RaceId
  updatedAt: number
  reports?: SavedReport[]
  bands?: SavedBand[]
  /** Avant, un seul chantier à la fois. */
  construction?: Construction | null
  /** Avant, un seul entraînement à la fois. */
  training?: Training | null
  /** Avant les ordres sur la carte, les armées faisaient un aller-retour. */
  expeditions?: OldExpedition[]
  /** Et encore avant, une seule armée en campagne. */
  expedition?: OldExpedition | null
}

/** Une manche de bataille, en millisecondes. */
const ROUND = BATTLE_ROUND_SECONDS * 1000
const TICK = WORLD_TICK_SECONDS * 1000

/** La place de la cité sur les premiers alentours, avant qu'elle ait sa place dans la partie. */
const OLD_CITY: Point = { x: 800, y: 620 }

/** Les places de départ de la carte commune, pour reconnaître une partie qui s'y joue déjà. */
const STARTS = new Set(GEOGRAPHY.starts.map((start) => `${start.x},${start.y}`))

/**
 * Avant la carte commune, la partie se jouait sur les premiers alentours (sa cité n'est pas sur une
 * place de départ) : la cité gagne une place au bord des Marches (tirée de la graine du hasard de la
 * partie), les armées rentrent avec leurs survivants et ce qu'elles portaient, les batailles cessent, et
 * la carte se vide de ses monstres et de ses gisements, qui reviendront autour de la nouvelle place. Le
 * reste ne change pas : les bâtiments, les troupes, les héros, le dragon, les rapports, les objectifs.
 */
function onSharedMap(state: GameState): GameState {
  const placed = STARTS.has(`${state.city.x},${state.city.y}`)
  if (placed && !onLostCamp(state)) return state
  return relocateCity(state, placed ? state.city : soloStart(state.seed))
}

/**
 * Un camp où se bat la partie n'est-il plus sur la carte ? Avant les camps qui apparaissent au hasard, les
 * camps avaient leur place sur la carte commune ; ils n'y sont plus. Ses armées rentrent alors, comme pour une
 * partie des premiers alentours, et la carte se remplit à nouveau autour de la cité, qui garde sa place (si
 * c'en est toujours une). (Une armée qui marchait vers un camp disparu, elle, s'arrête simplement là où elle est.)
 */
function onLostCamp(state: GameState): boolean {
  return state.battles.some((battle) => battle.foes.some((foe) => foe.camp !== null && !state.camps.some((camp) => camp.id === foe.camp)))
}

/**
 * Avant les natures, un dragon né n'en avait pas : il en reçoit une, toujours la même pour une même
 * partie (d'après sa graine du hasard). Un œuf n'en a pas encore, et une nature inconnue est remplacée.
 */
function withNature(dragon: Dragon, seed: number): Dragon {
  if (dragon.stage !== 'grown') return { ...dragon, nature: null }
  if (DRAGON_NATURES.some((nature) => nature.id === dragon.nature)) return dragon
  return { ...dragon, nature: DRAGON_NATURES[Math.abs(Math.floor(seed)) % DRAGON_NATURES.length].id }
}

/** Les Druides de ces troupes deviennent des Arcanistes (voir druidsBecomeArcanists). */
function arcanists<T>(army: T): T {
  if (!isObject(army) || !('druid' in army)) return army
  const { druid, ...rest } = army as Partial<Record<string, number>>
  return { ...rest, arcanist: (rest.arcanist ?? 0) + (druid ?? 0) } as T
}

/**
 * Avant les soigneurs, les Druides étaient la troupe de combat des elfes. Ce sont maintenant leurs
 * soigneurs, et les Arcanistes ont pris leur ancienne place, avec les mêmes chiffres : les Druides d'une
 * partie plus ancienne deviennent des Arcanistes, pour que son armée ne perde rien. On reconnaît une
 * telle partie à ses troupes, qui ne comptaient pas encore d'Arcanistes.
 */
function druidsBecomeArcanists(state: SavedState): SavedState {
  if (!isObject(state.troops) || 'arcanist' in state.troops) return state
  const rounds = (list: BattleRound[] | undefined) => list?.map((round) => ({ ...round, lost: arcanists(round.lost) }))
  const expedition = (old: OldExpedition): OldExpedition => ({
    ...old,
    troops: arcanists(old.troops),
    result: old.result ? { ...old.result, survivors: arcanists(old.result.survivors) } : old.result,
  })
  return {
    ...state,
    troops: arcanists(state.troops),
    wounded: arcanists(state.wounded),
    healing: state.healing && 'troops' in state.healing ? { ...state.healing, troops: arcanists(state.healing.troops) } : state.healing,
    trainings: state.trainings?.map((t) => (t.unit === 'druid' ? { ...t, unit: 'arcanist' } : t)),
    training: state.training?.unit === 'druid' ? { ...state.training, unit: 'arcanist' } : state.training,
    armies: state.armies?.map((army) => ({ ...army, troops: arcanists(army.troops) })),
    expeditions: state.expeditions?.map(expedition),
    expedition: state.expedition ? expedition(state.expedition) : state.expedition,
    battles: state.battles?.map((battle) =>
      'allies' in battle
        ? {
            ...battle,
            allies: battle.allies.map((ally) => ({
              ...ally,
              sent: arcanists(ally.sent),
              health: arcanists(ally.health),
              rounds: rounds(ally.rounds) ?? ally.rounds,
            })),
          }
        : { ...battle, sent: arcanists(battle.sent), armyHealth: arcanists(battle.armyHealth), rounds: rounds(battle.rounds) },
    ),
    reports: state.reports?.map((report) => ({
      ...report,
      sent: arcanists(report.sent),
      lost: arcanists(report.lost),
      wounded: arcanists(report.wounded),
      rounds: rounds(report.rounds),
    })),
  }
}

/**
 * Reconstruit la partie champ par champ : ce qui manque dans une partie enregistrée par une
 * version plus ancienne prend sa valeur par défaut, et ce qui n'existe plus dans le jeu est oublié.
 * Quand l'état de la partie gagne un champ, c'est ici qu'on lui donne sa valeur par défaut.
 * Renvoie null si ce n'est pas une partie.
 */
export function restoreState(saved: unknown): GameState | null {
  if (typeof saved !== 'object' || saved === null) return null
  if (typeof (saved as SavedState).updatedAt !== 'number' || !RACES.some((race) => race.id === (saved as SavedState).race)) {
    return null
  }
  try {
    const state = druidsBecomeArcanists(saved as SavedState)
    // Les armées parties avec une version plus ancienne rentrent à la cité, avec ce qu'elles portaient.
    let troops = armyOf(state.troops)
    let resources = { ...emptyResources(), ...state.resources }
    for (const old of state.expeditions ?? (state.expedition ? [state.expedition] : [])) {
      const back = old.result?.survivors ?? old.troops
      troops = { ...troops }
      for (const id of Object.keys(troops) as (keyof Army)[]) troops[id] += back[id] ?? 0
      resources = addResources(resources, old.result?.loot ?? old.loot ?? {})
    }
    const levels = { ...START_LEVELS, ...state.levels }
    const restored: GameState = {
      race: state.race,
      // Avant que la cité ait sa place dans la partie, elle était toujours au même endroit.
      city: state.city ?? { ...OLD_CITY },
      resources,
      levels,
      // Avant les dégâts des assauts, tout était intact.
      conditions: restoreConditions(state.conditions),
      // Avant qu'on puisse déplacer les bâtiments, chacun était à sa place de départ.
      plots: restorePlots(state.plots),
      constructions: state.constructions ?? (state.construction ? [state.construction] : []),
      techs: { ...emptyTechs(), ...state.techs },
      research: state.research ?? null,
      // Avant la Forge, personne n'avait d'armes ni d'armures forgées.
      gear: restoreGear(state.gear),
      crafting: isCrafting(state.crafting) ? state.crafting! : null,
      spells: state.spells ?? [],
      // Avant les sorts qui se rechargent, chaque sort pouvait être relancé dès sa fin.
      spellsReadyAt: state.spellsReadyAt ?? {},
      troops,
      // Avant le mana, les lanceurs de sorts lançaient leur sort à chaque manche : ils sont au plein.
      garrisonMana: restoreMana(state.garrisonMana, state.updatedAt),
      // Avant l'hôpital, personne n'était blessé : les troupes tombées mouraient.
      wounded: armyOf(state.wounded),
      stretchers: (state.stretchers ?? []).map((group) => ({ ...group, troops: armyOf(group.troops) })),
      healing: restoreHealing(state.healing),
      // Avant les soins automatiques, le joueur choisissait toujours : ils restent éteints.
      autoHealing: {
        on: state.autoHealing?.on === true,
        reserve: HEAL_RESERVES.find((share) => share === state.autoHealing?.reserve) ?? 0,
      },
      healingHelps: Array.isArray(state.healingHelps) ? state.healingHelps.filter(isHealingHelp) : [],
      trainings: state.trainings ?? (state.training ? [state.training] : []),
      // Avant les attributs, aucun point n'était placé : le héros reçoit tous ceux de ses niveaux. Et personne n'était blessé.
      // Avant les arbres de talents, il avait des compétences : elles disparaissent, et leurs points sont à placer de nouveau.
      heroes: (state.heroes ?? []).map(({ skills: _skills, ...hero }) => ({
        ...hero,
        talents: restoreTalents(hero, hero.talents),
        attributes: { ...noAttributes(), ...hero.attributes },
        restUntil: hero.restUntil ?? null,
        // Avant les boss, personne n'avait de trophée.
        trophies: (hero.trophies ?? []).filter((id) => BOSSES.some((boss) => boss.id === id)),
        // Avant l'équipement, les héros ne portaient rien ; un objet qui n'existe plus est retiré.
        equipment: restoreEquipment(hero.equipment),
        // Avant le commandement, les héros ne retenaient pas la composition de leur armée.
        formation: isCounts(hero.formation) ? armyOf(hero.formation as Partial<Army>) : null,
      })),

      // Avant l'équipement, le coffre était vide.
      items: (state.items ?? []).filter(isItem),
      // Avant les pierres de passage, personne n'en avait.
      travelStones: state.travelStones ?? 0,
      // Avant les créatures légendaires, personne n'avait de dragon.
      dragon: state.dragon ? withNature(state.dragon, state.seed ?? state.updatedAt | 0) : null,
      // Avant les héros, les armées partaient sans héros. Et avant les troupes propres à chaque race,
      // une armée ne comptait que quatre types de troupes : les autres valent zéro.
      armies: (state.armies ?? []).map(({ key, ...army }) => ({
        ...army,
        troops: armyOf(army.troops),
        // Avant les blessés en campagne, ils partaient aussitôt à l'hôpital.
        wounded: armyOf(army.wounded ?? {}),
        supplies: { bandages: army.supplies?.bandages ?? 0, rations: army.supplies?.rations ?? 0 },
        rest: army.rest ?? null,
        hero: army.hero ?? null,
        dragon: army.dragon ?? false,
        // Avant le grand campement, personne ne portait de clef ; avant qu'il y en ait plusieurs, une armée
        // portait ou non celle du seul. Et avant les poursuites, aucune bande n'avait été semée.
        keys: (army.keys ?? (key ? [OLD_ENCAMPMENT] : [])).filter(isEncampment),
        escaped: army.escaped ?? [],
        outrun: isOutrun(army.outrun) ? army.outrun! : null,
        // Avant les plans de marche, une armée n'avait qu'un ordre ; une étape abîmée est retirée.
        plan: Array.isArray(army.plan) ? army.plan.filter(isTarget).slice(0, PLAN_MAX_STEPS) : [],
        mana: restoreMana(army.mana, state.updatedAt),
        // Avant les attaques entre joueurs, aucune armée ne marchait sur une autre cité ; une marche abîmée est oubliée.
        // Avant les garnisons, une armée ne marchait que sur une cité, et n'en tenait aucune.
        war: isWar(army.war) ? { ...army.war, post: army.war.post ?? null } : null,
        post: isPosting(army.post) ? army.post : null,
        rally: isRally(army.rally) ? army.rally : null,
        // Avant les batailles en pleine carte, aucune ; une rencontre abîmée est oubliée, et l'armée attend sur place.
        ...(isDuel(army.duel) || !army.duel
          ? { duel: army.duel ? restoreDuel(army.duel) : null }
          : { duel: null, ...(army.duel.started ? { status: 'idle' as const, order: null } : {}) }),
      })),
      // Avant elles aussi, on ne retenait pas la dernière visite du joueur.
      seenAt: finite(state.seenAt) ? (state.seenAt as number) : null,
      // Avant le brouillard de guerre, rien n'était exploré : la cité voit ses alentours, et ses armées autour d'elles.
      explored: isFog(state.explored) ? state.explored : startingFog(state.city ?? OLD_CITY, state.armies ?? []),
      // Avant les éclaireurs, personne n'en avait envoyé ; un éclaireur, un rapport ou un espion abîmé est oublié.
      scouts: Array.isArray(state.scouts) ? state.scouts.filter(isScout).map(restoreScout) : [],
      scoutReports: Array.isArray(state.scoutReports) ? state.scoutReports.filter(isScoutReport).map(restoreScoutReport) : [],
      spotted: Array.isArray(state.spotted) ? state.spotted.filter(isSpyNotice).sort((a, b) => a.at - b.at || a.id - b.id) : [],
      // Avant les attaques entre joueurs, personne ne marchait sur la cité, et elle n'avait jamais été pillée.
      incoming: Array.isArray(state.incoming) ? state.incoming.filter(isIncoming) : [],
      shieldUntil: finite(state.shieldUntil) ? (state.shieldUntil as number) : 0,
      battles: (state.battles ?? []).map((battle) => onPace(upgradeBattle(battle), state.updatedAt)),
      reports: (state.reports ?? [])
        .filter((report) => isObject(report) && (report.foe || report.camp))
        .map(upgradeReport)
        .filter(namesFoes),
      // Avant les quêtes, rien n'était compté : les compteurs partent de zéro (comme, avant la deuxième série
      // d'objectifs, les sorts lancés et les contrats remplis).
      // Avant les lieux saints, aucune compagnie de gardiens n'était vaincue.
      stats: { ...emptyStats(), ...state.stats, placeVictories: restorePlaceVictories(state.stats?.placeVictories) },
      quests: questChain(state.quests ?? []),
      // Avant que les objectifs ne comptent depuis leur apparition, tout comptait depuis le début de la partie : une
      // ancienne partie garde ce qu'elle avait déjà gagné pour l'objectif du moment.
      questFrom: restoreQuestFrom(state.questFrom),
      // Avant le mode d'essai, personne ne l'avait.
      trial: state.trial ?? false,
      // Avant les événements, personne n'avait de points ni de récompense ; le premier grand assaut vient au samedi suivant.
      challenges: state.challenges ?? [],
      contracts: state.contracts ?? [],
      eventRewards: state.eventRewards ?? [],
      assaultAt: state.assaultAt ?? assaultAfter(state.updatedAt),
      // Avant les guildes, personne n'en avait ; le serveur relie la partie à sa guilde quand il le faut.
      guild: restoreGuildLink(state.guild),
      guildChanges: restoreGuildChanges(state.guildChanges),
      encampments: restoreEncampments(state),
      // Une bande sans monstres (une ancienne version en laissait parfois) n'a plus rien à faire sur la carte,
      // ni une bande d'un grand campement qui n'existe plus.
      bands: (state.bands ?? [])
        .map((band) => upgradeBand(band, state.updatedAt, state.city ?? OLD_CITY))
        .filter((band) => hasMonsters(band) && (band.encampment === null || isEncampment(band.encampment))),
      // Avant les bandes et les gisements, la carte était vide : ils arrivent peu à peu.
      nextBandAt: state.nextBandAt === undefined ? state.updatedAt : state.nextBandAt,
      // Avant les raids, personne n'attaquait la cité : si son Château est déjà assez grand, un premier
      // raid se prépare, comme pour une cité qui vient d'atteindre ce niveau.
      nextRaidAt:
        state.nextRaidAt === undefined
          ? levels.castle >= RAID_CASTLE_LEVEL
            ? state.updatedAt + RAID_FIRST_SECONDS * 1000
            : null
          : state.nextRaidAt,
      // Avant les gisements communs, aucun n'était pris par un autre joueur ; une partie en ligne y passe à l'heure dite.
      nodes: (state.nodes ?? []).map((node) => ({ ...node, takenBy: isWarPlayer(node.takenBy) ? node.takenBy : null })),
      commonNodesAt: state.commonNodesAt ?? null,
      commonNodes: state.commonNodes ?? false,
      nodeNews: (state.nodeNews ?? []).filter(isNodeNews),
      harvested: state.harvested ?? {},
      // De même avant les monstres communs.
      commonMonstersAt: state.commonMonstersAt ?? null,
      commonMonsters: state.commonMonsters ?? false,
      monsterNews: (state.monsterNews ?? []).filter(isMonsterNews),
      felled: state.felled ?? [],
      // Avant le carnet des boss, il était vide.
      bossNotes: (state.bossNotes ?? []).filter((note) => note.place && BOSSES.some((boss) => boss.id === note.kind)),
      bossLore: (state.bossLore ?? []).filter((id) => BOSSES.some((boss) => boss.id === id)),
      rescues: (state.rescues ?? []).filter(isRescue),
      convoys: (state.convoys ?? []).filter(isConvoy),
      nextNodeAt: state.nextNodeAt === undefined ? state.updatedAt : state.nextNodeAt,
      // Avant les camps qui apparaissent au hasard, ils avaient leur place sur la carte : les nouveaux
      // s'installent dès la reprise, un à un. Un camp d'une sorte qui n'existe plus a disparu.
      camps: (state.camps ?? []).filter((camp) => isCampKind(camp.kind)),
      nextCampAt: state.nextCampAt === undefined ? state.updatedAt : state.nextCampAt,
      seed: state.seed ?? state.updatedAt | 0,
      nextId: state.nextId ?? 1,
      tickedAt: state.tickedAt ?? Math.floor(state.updatedAt / TICK) * TICK,
      updatedAt: state.updatedAt,
    }
    const shared = onSharedMap(restored)
    return isSound(shared) ? shared : null
  } catch {
    // Une partie abîmée (un champ qui n'a pas la bonne forme) : on ne peut pas la relire.
    return null
  }
}

/** Un objet relu : une sorte et une rareté qui existent, un numéro et un niveau entiers. */
/** Des soins d'avant les lits d'un seul blessé continuent, et finissent à l'heure prévue : un groupe par sorte de troupe. */
function restoreHealing(healing: Healing | OldHealing | null | undefined): Healing | null {
  if (!healing) return null
  if (!('troops' in healing)) return healing
  const { startedAt, endsAt } = healing
  const troops = armyOf(healing.troops)
  const groups = UNIT_IDS.filter((unit) => troops[unit] !== 0).map((unit) => ({ unit, count: troops[unit], startedAt, endsAt }))
  return groups.length > 0 ? { startedAt, healed: 0, groups } : null
}

function isHealingHelp(help: unknown): help is HealingHelp {
  return isObject(help) && finite(help.at) && finite(help.startedAt) && finite(help.cut)
}

function isItem(item: unknown): item is Item {
  if (!isObject(item)) return false
  const { id, kind, rarity, level } = item as Partial<Item>
  return (
    Number.isInteger(id) &&
    Number.isInteger(level) &&
    (level ?? 0) >= 1 &&
    ITEM_KINDS.some((def) => def.id === kind) &&
    RARITIES.some((def) => def.id === rarity)
  )
}

/** L'équipement d'un héros relu : seulement les objets qui existent encore, chacun à sa place. */
function restoreEquipment(equipment: Partial<Record<SlotId, Item>> | undefined): Partial<Record<SlotId, Item>> {
  const restored: Partial<Record<SlotId, Item>> = {}
  for (const [slot, item] of Object.entries(equipment ?? {}) as [SlotId, unknown][]) {
    if (isItem(item) && getItemKind(item.kind).slot === slot) restored[slot] = item
  }
  return restored
}

/**
 * La partie relue a-t-elle du sens ? Une heure, une position ou un nombre abîmé (pas un nombre, ou
 * un champ qui manque) ferait planter le jeu, ou tourner `advance` sans fin : mieux vaut ne pas la
 * reprendre que bloquer le joueur, ou le serveur.
 */
function isSound(state: GameState): boolean {
  const works = [
    ...state.constructions,
    ...state.trainings,
    ...state.spells,
    ...(state.research ? [state.research] : []),
    ...(state.crafting ? [state.crafting] : []),
    ...(state.healing?.groups ?? []),
  ]
  const dragon = state.dragon
  return (
    [state.updatedAt, state.tickedAt, state.seed, state.nextId].every(finite) &&
    isFog(state.explored) &&
    finite(state.travelStones) &&
    state.travelStones >= 0 &&
    isPoint(state.city) &&
    [state.commonNodesAt, state.commonMonstersAt, state.nextBandAt, state.nextNodeAt, state.nextCampAt, state.nextRaidAt].every(
      finiteOrNull,
    ) &&
    finite(state.assaultAt) &&
    state.guildChanges.every((change) => finite(change.at)) &&
    state.challenges.every((c) => isObject(c) && typeof c.id === 'string' && finite(c.points) && finite(c.tiers)) &&
    state.contracts.every((c) => isObject(c) && finite(c.day) && finite(c.progress)) &&
    Array.isArray(state.eventRewards) &&
    [state.resources, state.levels, state.techs, state.troops, state.wounded, state.spellsReadyAt, state.harvested].every(isCounts) &&
    isPool(state.garrisonMana) &&
    state.stretchers.every((group) => isCounts(group.troops) && finite(group.arriveAt)) &&
    state.armies.every(
      ({ wounded, supplies, rest }) =>
        isCounts(wounded) && isCounts(supplies) && (rest === null || [rest.since, rest.readyAt, rest.nextAt].every(finite)),
    ) &&
    (state.healing === null ||
      (finite(state.healing.startedAt) &&
        finite(state.healing.healed) &&
        state.healing.groups.length > 0 &&
        state.healing.groups.every(
          (group) => UNIT_IDS.includes(group.unit) && Number.isInteger(group.count) && group.count > 0 && finite(group.startedAt),
        ))) &&
    typeof state.trial === 'boolean' &&
    isObject(state.encampments) &&
    Object.values(state.encampments).every(
      (camp) =>
        isObject(camp) &&
        finite(camp.resetAt) &&
        typeof camp.gateOpen === 'boolean' &&
        Array.isArray(camp.sprung) &&
        camp.sprung.every(finite),
    ) &&
    works.every((work) => isObject(work) && finite(work.endsAt)) &&
    state.spells.every((active) => finiteIfAny(active.victories)) &&
    state.heroes.every(
      (hero) => isObject(hero) && finite(hero.level) && finite(hero.xp) && isCounts(hero.attributes) && finiteOrNull(hero.restUntil),
    ) &&
    state.armies.every(
      (army) =>
        finite(army.id) &&
        isPoint(army.position) &&
        (army.order === null || isTarget(army.order)) &&
        isCounts(army.troops) &&
        isCounts(army.load) &&
        Array.isArray(army.fought) &&
        Array.isArray(army.escaped) &&
        Array.isArray(army.keys) &&
        isPool(army.mana),
    ) &&
    state.battles.every(
      (battle) =>
        finite(battle.startedAt) &&
        finite(battle.round) &&
        finiteIfAny(battle.helpers) &&
        Array.isArray(battle.allies) &&
        Array.isArray(battle.foes) &&
        battle.allies.every(
          (ally) =>
            typeof ally.ref === 'string' &&
            [ally.start, ally.slot, ally.healthFactor, ally.morale].every(finite) &&
            (ally.poison === null || (isObject(ally.poison) && finite(ally.poison.damage) && finite(ally.poison.rounds))) &&
            (!ally.siege?.golem || [ally.siege.golem.attack, ally.siege.golem.start, ally.siege.golem.health].every(finite)) &&
            (ally.hero === null ||
              (isObject(ally.hero) && [ally.hero.attack, ally.hero.start, ally.hero.health, ally.hero.rage].every(finite))) &&
            (ally.inspired === null || (isObject(ally.inspired) && finite(ally.inspired.attack) && finite(ally.inspired.until))) &&
            [ally.sent, ally.health, ally.mana, ally.armor ?? {}].every(isCounts) &&
            Array.isArray(ally.rounds),
        ) &&
        battle.foes.every(
          (foe) =>
            typeof foe.ref === 'string' &&
            [foe.start, foe.slot, foe.morale, foe.growth].every(finite) &&
            foe.growth > 0 &&
            [foe.enemies, foe.health, foe.mana].every(isCounts) &&
            // Un camp en pleine bataille est sur la carte, et sa sorte connue (pour son butin).
            (foe.camp === null || state.camps.some((camp) => camp.id === foe.camp)) &&
            (foe.foe.type !== 'camp' || (isCampKind(foe.foe.kind) && finite(foe.foe.growth) && foe.foe.growth > 0)) &&
            // Les gardiens d'un lieu saint de la carte.
            (foe.foe.type !== 'place' || (isPlaceId(foe.foe.place) && finite(foe.foe.growth) && foe.foe.growth > 0)),
        ),
    ) &&
    state.bands.every(isBand) &&
    state.nodes.every(
      (node) => isObject(node) && finite(node.id) && isPoint(node.position) && finite(node.remaining) && finiteIfAny(node.sprung),
    ) &&
    state.camps.every(
      (camp) => isObject(camp) && typeof camp.id === 'string' && isPoint(camp.position) && finite(camp.growth) && camp.growth > 0,
    ) &&
    (dragon === null || (isObject(dragon) && finite(dragon.xp) && finiteOrNull(dragon.hatchAt) && finiteOrNull(dragon.restUntil)))
  )
}

/** Les pièces de la Forge, famille par famille : des niveaux entiers qui existent ; une valeur abîmée repart de zéro. */
function restoreGear(saved: unknown): Gear {
  const gear = noGear()
  if (!isObject(saved)) return gear
  for (const family of FAMILIES) {
    const pieces = saved[family]
    if (!isObject(pieces)) continue
    for (const piece of GEAR_PIECES) {
      const level = pieces[piece]
      if (Number.isInteger(level)) gear[family][piece] = Math.min(GEAR_MAX_LEVEL, Math.max(0, level as number))
    }
  }
  return gear
}

/** L'état de ce que des assauts ont abîmé ; ce qui est inconnu ou abîmé dans la sauvegarde redevient intact. */
function restoreConditions(saved: unknown): GameState['conditions'] {
  const conditions: GameState['conditions'] = {}
  if (!isObject(saved)) return conditions
  for (const id of [...BUILDINGS.map((building) => building.id), 'garrison' as const]) {
    const condition = saved[id]
    if (isCondition(condition)) conditions[id] = condition
  }
  return conditions
}

function isCondition(value: unknown): value is Condition {
  if (!isObject(value) || !isObject(value.day)) return false
  const { repair, day } = value
  const percent = (part: unknown) => finite(part) && (part as number) >= 0 && (part as number) <= INTACT
  return (
    percent(value.value) &&
    [value.at, day.floor, day.until].every(finite) &&
    (repair === null ||
      (isObject(repair) &&
        percent(repair.target) &&
        [repair.startedAt, repair.endsAt].every(finite) &&
        (repair.target as number) >= (value.value as number) &&
        (repair.endsAt as number) > (value.at as number)))
  )
}

/** Ce qu'un siège a abîmé, dans un rapport : rien d'inconnu, pour que l'écran puisse le nommer. */
function restoreSiege(siege: SiegeReport | null | undefined): SiegeReport | null {
  if (!siege?.damage) return siege ?? null
  const known = (id: unknown) => id === 'garrison' || BUILDINGS.some((building) => building.id === id)
  const damage = Array.isArray(siege.damage)
    ? siege.damage.filter((one) => isObject(one) && known(one.id) && finite(one.from) && finite(one.to))
    : []
  return { ...siege, damage }
}

/** Une pièce en fabrication qui a du sens : connue, et dont les heures et le niveau sont des nombres. */
function isCrafting(value: unknown): boolean {
  return (
    isObject(value) &&
    FAMILIES.some((family) => family === value.family) &&
    GEAR_PIECES.some((piece) => piece === value.piece) &&
    Number.isInteger(value.targetLevel) &&
    finite(value.startedAt) &&
    finite(value.endsAt)
  )
}

/** Un joueur d'une attaque : un compte, un nom, un sigle ou null. */
function isWarPlayer(value: unknown): boolean {
  return isObject(value) && finite(value.account) && typeof value.name === 'string' && (value.tag === null || typeof value.tag === 'string')
}

/** Une nouvelle d'un gisement commun. */
function isNodeNews(value: unknown): boolean {
  return isObject(value) && [value.at, value.node, value.remaining].every(finite) && (value.takenBy === null || isWarPlayer(value.takenBy))
}

/** Une bande dont les nombres, les heures et les endroits ont du sens. */
function isBand(band: Band): boolean {
  return (
    finite(band.id) &&
    finite(band.level) &&
    isPoint(band.home) &&
    finite(band.phase) &&
    finiteOrNull(band.since) &&
    (band.chase === null ||
      (isObject(band.chase) && isPoint(band.chase.position) && finiteOrNull(band.chase.army) && finiteIfAny(band.chase.help))) &&
    finiteOrNull(band.regroupUntil) &&
    (band.goal === null || isPoint(band.goal)) &&
    isPool(band.mana) &&
    finite(band.growth) &&
    band.growth > 0 &&
    (band.invasion === null || (isObject(band.invasion) && finite(band.invasion.endsAt))) &&
    (band.taken === undefined || (isObject(band.taken) && isPoint(band.taken.position) && isWarPlayer(band.taken.by))) &&
    (band.victim === undefined || (isObject(band.victim) && isWarPlayer(band.victim.player)))
  )
}

/** Un convoi d'un membre de la guilde. */
function isConvoy(value: unknown): value is Convoy {
  return (
    isObject(value) &&
    [value.id, value.sentAt, value.arriveAt].every(finite) &&
    typeof value.from === 'string' &&
    typeof value.arrived === 'boolean' &&
    isObject(value.resources) &&
    Object.entries(value.resources).every(([id, amount]) => RESOURCE_IDS.some((known) => known === id) && finite(amount))
  )
}

/** Un raid arrêté par la guilde. */
function isRescue(value: unknown): value is Rescue {
  return (
    isObject(value) &&
    finite(value.at) &&
    finite(value.level) &&
    BAND_KINDS.some((kind) => kind.id === value.kind) &&
    Array.isArray(value.by) &&
    value.by.every(isWarPlayer)
  )
}

/** Une nouvelle des monstres communs. */
function isMonsterNews(value: unknown): boolean {
  return (
    isObject(value) &&
    finite(value.at) &&
    [value.bands, value.camps, value.gone, value.blows].every(Array.isArray) &&
    isObject(value.encampments) &&
    (value.bands as unknown[]).every((band) => isObject(band) && isBand(band as unknown as Band)) &&
    ((value.raids ?? []) as unknown[]).every((band) => isObject(band) && isBand(band as unknown as Band)) &&
    ((value.rescued ?? []) as unknown[]).every(
      (one) => isObject(one) && finite(one.band) && Array.isArray(one.by) && one.by.every(isWarPlayer),
    ) &&
    ((value.left ?? []) as unknown[]).every(finite) &&
    (value.camps as unknown[]).every((camp) => isObject(camp) && isPoint(camp.position) && isCampKind(camp.kind)) &&
    (value.blows as unknown[]).every((blow) => isObject(blow) && isCounts(blow.dealt) && finite(blow.armies) && finite(blow.presence))
  )
}

/** Le gisement qu'un autre joueur a pris avant une armée. */
function isOutrun(value: unknown): boolean {
  return isObject(value) && finite(value.at) && isWarPlayer(value.by) && RESOURCE_IDS.some((id) => id === value.resource)
}

/** Ce qu'une attaque a coûté à l'autre camp, pour les rapports. */
function isWarReport(value: unknown): boolean {
  return isObject(value) && isCounts(value.troops) && isCounts(value.lost)
}

/** L'issue d'une bataille entre joueurs, telle que le serveur l'a écrite. */
function isWarOutcome(value: unknown): boolean {
  return (
    isObject(value) &&
    typeof value.outcome === 'string' &&
    isCounts(value.mana) &&
    Array.isArray(value.rounds) &&
    isCounts(value.plunder) &&
    (isCounts(value.survivors) || isCounts(value.lost)) &&
    (isWarReport(value.defenders) || isWarReport(value.attackers))
  )
}

/** Un dragon vu de loin : une nature qui existe, et un âge. */
function isDragonLook(value: unknown): boolean {
  return isObject(value) && DRAGON_NATURES.some((nature) => nature.id === value.nature) && finite(value.age)
}

/** Une rencontre avec l'armée d'un autre joueur. */
function isDuel(value: unknown): boolean {
  if (!isObject(value) || !isObject(value.result)) return false
  const { result } = value
  return (
    [value.id, value.foeArmy, value.startAt, value.endAt].every(finite) &&
    (value.foeDragon === undefined || isDragonLook(value.foeDragon)) &&
    [value.ourLife, value.theirLife].every((life) => life === undefined || (Array.isArray(life) && life.every(finite))) &&
    isWarPlayer(value.foe) &&
    (value.foeRace === undefined || RACES.some((race) => race.id === value.foeRace)) &&
    isPoint(value.place) &&
    isPoint(value.foePlace) &&
    typeof result.outcome === 'string' &&
    isCounts(result.survivors) &&
    isCounts(result.mana) &&
    Array.isArray(result.rounds) &&
    isWarReport(value.foes) &&
    isCounts(value.loot) &&
    [value.ours, value.theirs].every(
      (side) => Array.isArray(side) && side.length === (result.rounds as unknown[]).length && side.every(isCounts),
    ) &&
    (value.then === null || isTarget(value.then as Target))
  )
}

/** Une rencontre écrite avant de nouvelles troupes : elles comptent pour zéro. */
function restoreDuel(duel: Duel): Duel {
  return {
    ...duel,
    result: { ...duel.result, survivors: armyOf(duel.result.survivors) },
    foes: { ...duel.foes, troops: armyOf(duel.foes.troops), lost: armyOf(duel.foes.lost) },
  }
}

/** Un chemin : au moins un point. */
function isRoute(value: unknown): boolean {
  return Array.isArray(value) && value.length > 0 && value.every(isPoint)
}

/** La marche d'une armée sur une autre cité, ou sur le poste d'une autre guilde (avant les garnisons, sans `post`). */
function isWar(value: unknown): value is Omit<WarMarch, 'post'> & { post?: GuildPost | null } {
  if (!isObject(value)) return false
  const post = value.post ?? null
  const target = value.target ?? null
  return (
    [value.id, value.departAt, value.arriveAt].every(finite) &&
    (post === null ? isWarPlayer(target) : target === null && isGuildPost(post)) &&
    isPoint(value.place) &&
    isRoute(value.route) &&
    (value.rally === undefined || isWarPlayer(value.rally)) &&
    (value.prey === undefined || (isObject(value.prey) && finite(value.prey.army) && finite(value.prey.speed))) &&
    (value.result === null || isWarOutcome(value.result))
  )
}

/** Un poste d'une guilde, et la guilde : une tour ou un fort (son numéro), ou un lieu saint qui existe. */
function isGuildPost(value: unknown): value is GuildPost {
  if (!isObject(value) || !isObject(value.post) || !isObject(value.guild)) return false
  const { post, guild } = value
  const known = post.type === 'structure' ? finite(post.id) && isStructureKind(post.kind) : post.type === 'place' && isPlaceId(post.place)
  return known && finite(guild.id) && typeof guild.name === 'string' && typeof guild.tag === 'string'
}

/** Le ralliement auquel participe une armée : son meneur, sa cible, ses deux chemins. */
function isRally(value: unknown): value is Rally {
  const journey = (one: unknown) => isObject(one) && isRoute(one.route) && [one.departAt, one.arriveAt].every(finite)
  const isAttack = (war: unknown) =>
    war === undefined || (isObject(war) && finite(war.id) && (war.result === null || isWarOutcome(war.result)))
  return (
    isObject(value) &&
    journey(value) &&
    (value.next === null || (journey(value.next) && isAttack((value.next as RallyStart).war))) &&
    [value.id, value.leavesAt].every(finite) &&
    isWarPlayer(value.leader) &&
    isObject(value.target) &&
    (value.target.type === 'camp' || value.target.type === 'band' || (value.target.type === 'player' && isWarPlayer(value.target))) &&
    typeof value.name === 'string' &&
    isPoint(value.place) &&
    isPoint(value.meet) &&
    typeof value.started === 'boolean' &&
    (value.leaveAt === null || finite(value.leaveAt))
  )
}

/** La garnison d'une armée : son poste, son chemin, les attaques subies que la partie n'a pas encore appliquées. */
function isPosting(value: unknown): value is Posting {
  return (
    isGuildPost(value) &&
    isObject(value) &&
    [value.departAt, value.arriveAt].every(finite) &&
    isPoint(value.place) &&
    isRoute(value.route) &&
    Array.isArray(value.defenses) &&
    value.defenses.every(
      (defense) =>
        isObject(defense) &&
        [defense.id, defense.at].every(finite) &&
        isWarPlayer(defense.attacker) &&
        isObject(defense.result) &&
        typeof defense.result.outcome === 'string' &&
        isCounts(defense.result.mana) &&
        isCounts(defense.result.survivors) &&
        Array.isArray(defense.result.rounds) &&
        isWarReport(defense.result.attackers),
    ) &&
    (value.leaveAt === null || finite(value.leaveAt))
  )
}

/** La brume d'une partie d'avant le brouillard de guerre : la cité voit ses alentours, et ses armées dehors autour d'elles. */
function startingFog(city: Point, armies: SavedArmy[]): string {
  let fog = reveal(emptyFog(), city, CITY_SIGHT)
  for (const army of armies) if (isPoint(army.position)) fog = reveal(fog, army.position, ARMY_SIGHT)
  return fog
}

/** Ce qu'un éclaireur va voir : un endroit, la cité d'un autre joueur, ou un poste qui existe. */
function isScoutTarget(value: unknown): value is ScoutTarget {
  if (!isObject(value)) return false
  if (value.type === 'point') return true
  if (value.type === 'player') return isWarPlayer(value)
  return value.type === 'post' && isGuildPost(value)
}

/** Ce qu'un éclaireur a vu en espionnant : une cité, la garnison d'un poste (des héros et des natures qui existent), ou personne. */
function isSpyResult(value: unknown): value is SpyResult {
  if (!isObject(value)) return false
  if (value.type === 'missed') return true
  if (value.type === 'city') {
    const dragon = value.dragon
    return (
      [value.castle, value.wounded, value.guards, value.walls, value.armiesOut, value.shieldUntil].every(finite) &&
      isCounts(value.troops) &&
      isCounts(value.plunder) &&
      (value.condition === undefined || (isObject(value.condition) && [value.condition.walls, value.condition.garrison].every(finite))) &&
      (value.power === undefined ||
        (isObject(value.power) &&
          [value.power.city, value.power.troops, value.power.gear, value.power.heroes, value.power.dragon].every(finite))) &&
      (dragon === null ||
        (isObject(dragon) &&
          finite(dragon.level) &&
          (dragon.nature === null || DRAGON_NATURES.some((nature) => nature.id === dragon.nature))))
    )
  }
  return (
    value.type === 'post' &&
    finiteOrNull(value.hits) &&
    Array.isArray(value.armies) &&
    value.armies.every(
      (army) =>
        isObject(army) &&
        isWarPlayer(army.player) &&
        isCounts(army.troops) &&
        typeof army.dragon === 'boolean' &&
        (army.power === undefined || finite(army.power)) &&
        (army.hero === null || HEROES.some((hero) => hero.id === army.hero)),
    )
  )
}

/** Ce qu'a vu un éclaireur, avec les troupes qu'une version plus ancienne ne comptait pas encore. */
function restoreSpyResult(result: SpyResult): SpyResult {
  if (result.type === 'city') return { ...result, troops: armyOf(result.troops) }
  if (result.type === 'post') return { ...result, armies: result.armies.map((army) => ({ ...army, troops: armyOf(army.troops) })) }
  return result
}

/** Un éclaireur dehors : ses heures, son chemin, ce qu'il va voir, et ce qu'il a vu. */
function isScout(value: unknown): value is Scout {
  return (
    isObject(value) &&
    [value.id, value.departAt, value.arriveAt, value.returnAt].every(finite) &&
    finiteOrNull(value.spy) &&
    isScoutTarget(value.target) &&
    isPoint(value.place) &&
    isRoute(value.route) &&
    typeof value.arrived === 'boolean' &&
    (value.result === null || isSpyResult(value.result))
  )
}

function restoreScout(scout: Scout): Scout {
  return scout.result ? { ...scout, result: restoreSpyResult(scout.result) } : scout
}

/** Un rapport d'éclaireur : ce qu'a vu un des tiens, ou un espion repéré. */
function isScoutReport(value: unknown): value is ScoutReport {
  if (!isObject(value) || !finite(value.id) || !finite(value.at)) return false
  if (value.kind === 'spied') return isWarPlayer(value.spy)
  return (
    value.kind === 'scout' &&
    isScoutTarget(value.target) &&
    isPoint(value.place) &&
    (value.result === null || isSpyResult(value.result)) &&
    isObject(value.found) &&
    Array.isArray(value.found.places) &&
    Array.isArray(value.found.encampments)
  )
}

/** Un rapport d'éclaireur relu : seulement les lieux saints et les grands campements qui existent encore. */
function restoreScoutReport(report: ScoutReport): ScoutReport {
  if (report.kind === 'spied') return report
  return {
    ...report,
    result: report.result && restoreSpyResult(report.result),
    found: { places: knownPlaces(report.found.places), encampments: report.found.encampments.filter(isEncampment) },
  }
}

/** Un espion repéré dans la cité, que la partie apprendra à son heure. */
function isSpyNotice(value: unknown): value is SpyNotice {
  return isObject(value) && finite(value.id) && finite(value.at) && isWarPlayer(value.spy)
}

/** Une armée d'un autre joueur en marche sur la cité. */
function isIncoming(value: unknown): value is IncomingAttack {
  return (
    isObject(value) &&
    [value.id, value.departAt, value.arriveAt].every(finite) &&
    isWarPlayer(value.attacker) &&
    isRoute(value.route) &&
    (value.dragon === undefined || isDragonLook(value.dragon)) &&
    (value.result === null || isWarOutcome(value.result))
  )
}

/** Le mana de lanceurs de sorts enregistré ; avant le mana, ils étaient tous au plein. */
function restoreMana<K extends string>(pool: ManaPool<K> | undefined, updatedAt: number): ManaPool<K> {
  return isObject(pool) ? { points: { ...pool.points }, at: pool.at } : { points: {}, at: updatedAt }
}

/** Le mana de lanceurs de sorts : des points, comptés à une heure. */
function isPool(value: unknown): boolean {
  return isObject(value) && finite(value.at) && isCounts(value.points)
}

/** Un nombre utilisable : ni « pas un nombre », ni l'infini. */
/** La guilde d'une partie : seulement les recherches de guilde qui existent, à un niveau possible. */
function restoreGuildLink(link: unknown): GuildLink | null {
  if (!isObject(link) || !isObject(link.techs)) return null
  const saved = link.techs
  const techs: GuildLink['techs'] = {}
  for (const tech of GUILD_TECHS) {
    const level = saved[tech.id]
    if (typeof level === 'number' && Number.isInteger(level) && level > 0) techs[tech.id] = Math.min(level, GUILD_TECH_MAX_LEVEL)
  }
  // Les lieux saints que tient la guilde : seulement ceux de la carte (avant les lieux saints, aucun).
  const places = Array.isArray(link.places) ? knownPlaces(link.places) : []
  return places.length > 0 ? { techs, places } : { techs }
}

/** Les compagnies vaincues à chaque lieu saint : seulement des lieux de la carte, et des nombres entiers. */
function restorePlaceVictories(saved: unknown): Stats['placeVictories'] {
  const victories: Stats['placeVictories'] = {}
  if (!isObject(saved)) return victories
  for (const [id, count] of Object.entries(saved)) {
    if (isPlaceId(id) && typeof count === 'number' && Number.isInteger(count) && count > 0) victories[id] = count
  }
  return victories
}

/** Les changements de guilde prévus, dans l'ordre de leurs heures. */
function restoreGuildChanges(changes: unknown): GuildChange[] {
  if (!Array.isArray(changes)) return []
  return changes
    .filter(isObject)
    .map((change) => ({ at: change.at as number, guild: restoreGuildLink(change.guild) }))
    .sort((a, b) => a.at - b.at)
}

function finite(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value)
}

function finiteOrNull(value: unknown): boolean {
  return value === null || finite(value)
}

/** Un champ ajouté depuis, que les plus vieilles parties n'ont pas. */
function finiteIfAny(value: unknown): boolean {
  return value === undefined || finite(value)
}

/** Les compteurs à l'apparition de l'objectif : un nombre abîmé, ou absent, compte depuis zéro. */
function restoreQuestFrom(value: unknown): Stats {
  const stats = emptyStats()
  if (!isObject(value)) return stats
  for (const key of ['victories', 'bandsDefeated', 'gathered', 'raidsRepelled'] as const)
    if (finite(value[key]) && (value[key] as number) >= 0) stats[key] = value[key] as number
  return stats
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isPoint(value: unknown): boolean {
  return isObject(value) && finite(value.x) && finite(value.y)
}

/** Des nombres rangés par nom (ressources, troupes, monstres…), tous utilisables. */
function isCounts(value: unknown): boolean {
  return isObject(value) && Object.values(value).every(finite)
}

/** Un ordre d'armée complet : un endroit, un camp, une bande, un gisement ou la cité. */
function isTarget(value: unknown): value is Target {
  if (!isObject(value)) return false
  switch (value.type) {
    case 'point':
      return finite(value.x) && finite(value.y)
    case 'band':
      return finite(value.band)
    case 'node':
      return finite(value.node)
    case 'camp':
      return typeof value.camp === 'string'
    case 'place':
      return isPlaceId(value.place)
    case 'city':
      return true
    default:
      return false
  }
}

/** Un grand campement de la carte (celui d'une partie plus ancienne a pu disparaître). */
function isEncampment(id: unknown): id is EncampmentId {
  return ENCAMPMENTS.some((def) => def.id === id)
}

/**
 * Les grands campements peuplés, parmi ceux de la carte. Avant qu'il y en ait plusieurs, la partie
 * n'en avait qu'un, peut-être aucun ; avant ses pièges, aucun n'était déclenché ; et avant le grand
 * campement, aucun n'est peuplé : ils le seront quand une armée s'en approchera.
 */
function restoreEncampments(state: SavedState): Partial<Record<EncampmentId, EncampmentState>> {
  const saved = state.encampments
  if (isObject(saved)) {
    return Object.fromEntries(
      Object.entries(saved).flatMap(([id, camp]) => (isEncampment(id) && camp ? [[id, { ...camp, sprung: camp.sprung ?? [] }]] : [])),
    )
  }
  const old = state.encampment
  if (!old) return {}
  if (old.resetAt === null || !isEncampment(OLD_ENCAMPMENT)) return {}
  return { [OLD_ENCAMPMENT]: { resetAt: old.resetAt, gateOpen: old.gateOpen ?? false, sprung: old.sprung ?? [] } }
}

/**
 * Les objectifs réclamés. Ils forment une chaîne, qu'on réclame dans l'ordre : un objectif ajouté plus
 * tard au milieu de la chaîne compte comme réclamé quand un objectif qui le suit l'est déjà.
 */
function questChain(claimed: string[]): string[] {
  const last = Math.max(-1, ...claimed.map((id) => QUESTS.findIndex((quest) => quest.id === id)))
  return QUESTS.slice(0, last + 1).map((quest) => quest.id)
}

function hasMonsters(band: Band): boolean {
  return isCounts(band.monsters) && Object.values(band.monsters).some((count) => (count ?? 0) > 0)
}

/**
 * Une bande d'avant les patrouilles se met à faire sa ronde autour de l'endroit où elle était.
 * Avant les raids, toutes les bandes faisaient des rondes ; et avant les poursuites, aucune ne
 * poursuivait personne. Un raid d'avant que la cité ait sa place dans la partie visait sa place d'alors.
 * Avant qu'il y ait plusieurs grands campements, une bande était (true) ou non du seul. Avant le mana,
 * ses lanceurs de sorts sont au plein.
 */
function upgradeBand(band: SavedBand, updatedAt: number, city: Point): Band {
  if (band.home) {
    const encampment: unknown = band.encampment
    return {
      ...band,
      raid: band.raid ?? false,
      encampment: encampment === true ? OLD_ENCAMPMENT : typeof encampment === 'string' ? encampment : null,
      still: band.still ?? false,
      chase: band.chase ?? null,
      // Avant qu'une bande ne poursuive l'armée qui fuit le combat, elle ne se regroupait pas.
      regroupUntil: band.regroupUntil ?? null,
      goal: band.goal ?? (band.raid ? { ...city } : null),
      mana: restoreMana(band.mana, updatedAt),
      // Avant les événements, aucune bande n'était un envahisseur, ni un raid du grand assaut.
      invasion: band.invasion ?? null,
      assault: band.assault ?? false,
      // Avant que les monstres grandissent avec la cité, une bande comptait les monstres de sa sorte et de son niveau.
      growth: band.growth ?? 1,
    } as Band
  }
  return {
    id: band.id ?? 0,
    kind: band.kind ?? 'wolves',
    level: band.level ?? 1,
    home: { x: band.position?.x ?? 0, y: band.position?.y ?? 0 },
    monsters: band.monsters ?? {},
    phase: 0,
    since: updatedAt,
    direction: 1,
    raid: false,
    encampment: null,
    still: false,
    chase: null,
    regroupUntil: null,
    goal: null,
    mana: { points: {}, at: updatedAt },
    invasion: null,
    assault: false,
    growth: 1,
  }
}

/**
 * Une bataille commencée quand les manches étaient plus courtes : sa prochaine manche vient au plus tard une manche
 * après maintenant (sans cela, elle attendrait que l'heure rattrape les manches déjà jouées).
 */
function onPace(battle: Battle, updatedAt: number): Battle {
  return { ...battle, startedAt: Math.min(battle.startedAt, updatedAt - battle.round * ROUND) }
}

/**
 * Une bataille d'avant les mêlées devient une mêlée à deux : l'armée (ou la cité) et son adversaire,
 * face à face. Celles d'avant les raids se livraient dehors, et celles d'avant le dragon, sans lui.
 * Une mêlée récente garde tout, et les troupes ajoutées depuis y comptent zéro ; dans une mêlée d'avant
 * le mana, les lanceurs de sorts sont au plein ; dans une mêlée d'avant le moral, chacun l'a au plein,
 * et personne n'est empoisonné ; dans une mêlée d'avant les héros qui se battent en personne, le héros
 * ne fait que commander.
 */
function upgradeBattle(battle: Battle | OldBattle): Battle {
  if ('allies' in battle) {
    return {
      ...battle,
      allies: battle.allies.map((ally) => ({
        ...ally,
        sent: armyOf(ally.sent),
        health: armyOf(ally.health),
        mana: ally.mana ?? {},
        met: (ally.met ?? []).map((met) => ({ ...met, foe: upgradeFoe(met.foe) })),
        loot: ally.loot ?? {},
        morale: ally.morale ?? MORALE_MAX,
        poison: ally.poison ?? null,
        hero: ally.hero ?? null,
        inspired: ally.inspired ?? null,
        found: (ally.found ?? []).filter(isItem),
      })),
      foes: battle.foes.map((foe) => ({
        ...foe,
        foe: upgradeFoe(foe.foe),
        mana: foe.mana ?? {},
        damageBy: foe.damageBy ?? {},
        morale: foe.morale ?? MORALE_MAX,
        crits: foe.crits ?? 0,
        evaded: foe.evaded ?? 0,
        regen: foe.regen ?? 0,
        growth: foe.growth ?? 1,
      })),
    }
  }
  const allyRef = battle.army === null ? 'city' : `army:${battle.army}`
  const camp = battle.foe.type === 'camp' ? battle.foe.camp : null
  const foeRef = battle.band !== null ? `band:${battle.band}` : `camp:${camp}`
  const rounds = battle.rounds ?? []
  const last = rounds[rounds.length - 1]
  const sent = armyOf(battle.sent)
  const siege = battle.siege ?? null
  const dragon = battle.dragon ?? null
  let start = UNIT_IDS.reduce((sum, id) => sum + sent[id] * getUnit(id).health * battle.healthFactor, 0)
  if (siege) start += siege.guards * WALL_GUARD.health
  if (dragon) start += dragon.start
  const ally: AllyFighter = {
    ref: allyRef,
    joinedAt: battle.startedAt,
    target: foeRef,
    slot: 4,
    start,
    taken: last?.taken ?? 0,
    army: battle.army,
    sent,
    health: armyOf(battle.armyHealth),
    healthFactor: battle.healthFactor,
    starving: battle.starving ?? false,
    ambush: battle.ambush ?? false,
    siege,
    dragon,
    mana: {},
    rounds,
    met: [{ ref: foeRef, foe: upgradeFoe(battle.foe), monsters: battle.enemies }],
    loot: {},
    morale: MORALE_MAX,
    poison: null,
    hero: null,
    inspired: null,
    found: [],
  }
  const foe: FoeFighter = {
    ref: foeRef,
    joinedAt: battle.startedAt,
    target: allyRef,
    slot: 0,
    start: (Object.entries(battle.enemies) as [MonsterId, number][]).reduce((sum, [id, count]) => sum + count * getMonster(id).health, 0),
    taken: last?.dealt ?? 0,
    band: battle.band,
    camp,
    foe: upgradeFoe(battle.foe),
    enemies: battle.enemies,
    health: battle.foeHealth,
    mana: {},
    damageBy: { [allyRef]: rounds.reduce((sum, round) => sum + round.dealt, 0) },
    morale: MORALE_MAX,
    crits: 0,
    evaded: 0,
    regen: 0,
    growth: 1,
  }
  return { id: battle.id, startedAt: battle.startedAt, round: rounds.length, allies: [ally], foes: [foe] }
}

/**
 * La croissance d'un camp d'avant les camps qui apparaissent au hasard : celle qui lui donne le butin qu'il
 * laissait alors (celui de sa sorte).
 */
const OLD_CAMP_GROWTH = CAMP_BASE_GROWTH / CAMP_LOOT

/**
 * Avant que les camps aient une sorte, un camp n'était désigné que par son nom : chacun était alors
 * seul de sa sorte, et portait le nom de sa sorte. Avant les camps qui apparaissent au hasard, un camp
 * n'avait pas de croissance : il laissait le butin de sa sorte.
 */
function upgradeFoe(foe: SavedFoe): Foe {
  if (foe.type !== 'camp') return foe
  return { ...foe, kind: foe.kind ?? (foe.camp as CampKindId), growth: foe.growth ?? OLD_CAMP_GROWTH }
}

/** Une sorte de camp connue (un camp d'un rapport ancien a pu disparaître, et sa sorte avec lui). */
function isCampKind(id: unknown): boolean {
  return CAMP_KINDS.some((kind) => kind.id === id)
}

/** Chaque adversaire de ce rapport peut être nommé : un camp, par sa sorte ; des gardiens, par leur lieu saint. */
function namesFoes(report: BattleReport): boolean {
  return (
    [report.foe, ...report.foes].every(
      (foe) =>
        (foe.type !== 'camp' || isCampKind(foe.kind)) &&
        (foe.type !== 'place' || isPlaceId(foe.place)) &&
        (foe.type !== 'player' || isWarPlayer(foe)) &&
        (foe.type !== 'post' || isGuildPost(foe)) &&
        (foe.type !== 'band' || foe.victim === undefined || isWarPlayer(foe.victim)),
    ) &&
    (report.comrades === undefined || report.comrades.every(isWarPlayer)) &&
    (report.post === undefined || isGuildPost(report.post))
  )
}

function upgradeReport(report: SavedReport): BattleReport {
  const { camp, victory, ...rest } = report
  const sent = armyOf(report.sent)
  const lost = armyOf(report.lost)
  const outcome = report.outcome ?? (victory ? 'victory' : armySize(sent) > armySize(lost) ? 'draw' : 'defeat')
  return {
    ...rest,
    sent,
    lost,
    // Avant l'hôpital, aucune troupe tombée n'était seulement blessée.
    wounded: armyOf(report.wounded),
    startedAt: report.startedAt ?? report.at ?? 0,
    // null : le rapport d'un siège. Les très vieux rapports, eux, ne disaient pas quelle armée s'était battue.
    army: report.army === undefined ? 0 : report.army,
    foe: upgradeFoe(report.foe ?? { type: 'camp', camp: camp ?? '' }),
    // Avant les mêlées, une bataille n'avait qu'un adversaire.
    foes: (report.foes ?? [report.foe ?? { type: 'camp', camp: camp ?? '' }]).map(upgradeFoe),
    ambush: report.ambush ?? false,
    outcome,
    // Les rapports d'avant le journal du combat n'ont ni manches ni liste des monstres.
    enemies: report.enemies ?? {},
    enemyLost: report.enemyLost ?? {},
    loot: report.loot ?? {},
    starving: report.starving ?? false,
    rounds: report.rounds ?? [],
    hero: report.hero ?? null,
    siege: restoreSiege(report.siege),
    dragon: report.dragon ?? null,
  } as BattleReport
}
