// Les mêlées, sur les cartes : où se tient chaque combattant autour de sa cible, ce qui l'anime à chaque manche (sa vie,
// les coups qu'il reçoit…), et les coups qui volent entre eux. Ce sont des choix d'affichage, à partir des règles.

import { UNIT_IDS, type Army, type Family, type MonsterId, type Point } from '../game/config'
import {
  bossFoe,
  distance,
  fighterHealth,
  fighterOf,
  fighterPosition,
  getBand,
  getHeroDef,
  getMonster,
  getUnit,
  opponentsOf,
  type AllyFighter,
  type Band,
  type Battle,
  type FoeFighter,
  type GameState,
} from '../game/rules'

/**
 * Ce qu'il faut pour animer un combattant d'une mêlée sur la carte : la vie qui lui reste (de 0 à 1),
 * le numéro de la dernière manche jouée, les dégâts qu'il vient de recevoir, et la vie que ses
 * soigneurs viennent de lui rendre ; et ce que racontent les chiffres : les coups critiques qu'il a
 * reçus, ceux qu'il a esquivés, le poison, la régénération, l'étourdissement, la compétence de son héros.
 */
export interface FightFx {
  round: number
  ratio: number
  taken: number
  healed: number
  /** Le cône du dragon vient de le toucher ; et il frappera moins fort à la prochaine manche (Givre). */
  burned: boolean
  chilled: boolean
  /** Ses lanceurs de sorts viennent de lancer leurs sorts. */
  spells: boolean
  /** Les coups critiques qu'il vient de recevoir, et les coups qu'il a esquivés. */
  crits: number
  dodged: number
  /** La vie que le poison vient de lui ôter (tes armées), ou que ses monstres ont regagnée (les trolls…). */
  poisoned: number
  regen: number
  /** Étourdi par la compétence d'un héros, il n'a pas frappé de la manche. */
  stunned: boolean
  /** La compétence que son héros vient de lancer : son icône et son nom. */
  skill: { icon: string; name: string } | null
  /** Son héros vient de tomber ; des monstres qu'il combattait viennent de fuir. */
  heroFell: boolean
  fled: boolean
  /** Ce que fait son dragon : il mord, il crache, ou il est tombé ; null sans dragon. */
  dragon: 'bite' | 'breath' | 'fallen' | null
}

/** Le dernier coup d'un combattant de la mêlée : ses coups critiques à la dernière manche. */
function critsOf(fighter: AllyFighter | FoeFighter): number {
  return 'rounds' in fighter ? (fighter.rounds[fighter.rounds.length - 1]?.crits ?? 0) : fighter.crits
}

export function fightFx(battle: Battle, fighter: AllyFighter | FoeFighter): FightFx {
  const health = fighterHealth(fighter)
  const ally = 'rounds' in fighter ? fighter : null
  const foe = 'foe' in fighter ? fighter : null
  const last = ally?.rounds[ally.rounds.length - 1]
  const played = battle.round > 0
  // Les coups critiques qu'il a reçus : ceux des combattants qui le frappent, et de sa cible, qui riposte.
  const strikers = opponentsOf(battle, fighter)
  const hero = ally?.hero ? getHeroDef(ally.hero.id).active : null
  return {
    round: battle.round,
    ratio: health.start > 0 ? health.now / health.start : 0,
    taken: played ? fighter.taken : 0,
    healed: played ? (last?.healed ?? 0) : 0,
    burned: foe !== null && played && foe.burned === battle.round,
    chilled: foe !== null && foe.chilled === battle.round + 1,
    spells: played && (last?.spells?.length ?? 0) > 0,
    crits: played ? strikers.reduce((sum, other) => sum + critsOf(other), 0) : 0,
    dodged: played ? (ally ? (last?.evaded ?? 0) : (foe?.evaded ?? 0)) : 0,
    poisoned: played ? (last?.poisoned ?? 0) : 0,
    regen: played ? (foe?.regen ?? 0) : 0,
    stunned: foe !== null && played && foe.stunned === battle.round,
    skill: played && last?.skill && hero ? { icon: hero.icon, name: hero.name } : null,
    heroFell: played && last?.heroFell === true,
    fled: played && (last?.fled ?? 0) > 0,
    dragon: !ally?.dragon ? null : ally.dragon.health <= 1e-9 ? 'fallen' : played && last?.breath ? 'breath' : 'bite',
  }
}

/**
 * La famille dont les coups dominent chez ce combattant (celle qui a le plus de vie encore debout) :
 * elle choisit l'allure de ses coups sur la carte (des flèches, une charge, un éclair, des étincelles).
 */
export function strikerFamily(fighter: AllyFighter | FoeFighter): Family {
  const share = new Map<Family, number>()
  const add = (family: Family, health: number) => share.set(family, (share.get(family) ?? 0) + Math.max(0, health))
  if ('rounds' in fighter) {
    for (const id of UNIT_IDS) add(getUnit(id).family, fighter.health[id])
  } else {
    for (const id of Object.keys(fighter.health) as MonsterId[]) add(getMonster(id).family, fighter.health[id] ?? 0)
  }
  return strongest(share)
}

/** La famille qui pèse le plus dans des troupes (celles d'une rencontre entre deux joueurs). */
export function strikerFamilyOf(troops: Army): Family {
  const share = new Map<Family, number>()
  for (const id of UNIT_IDS) {
    const unit = getUnit(id)
    share.set(unit.family, (share.get(unit.family) ?? 0) + troops[id] * unit.health)
  }
  return strongest(share)
}

function strongest(share: Map<Family, number>): Family {
  let best: Family = 'warrior'
  for (const [family, health] of share) if (health > (share.get(best) ?? 0)) best = family
  return best
}

/** Une flèche lancée vers sa cible : son angle (en degrés, depuis l'est, dans le sens des aiguilles d'une montre). */
export function aim(from: { x: number; y: number }, to: { x: number; y: number }): number {
  return (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI
}

/** Une étincelle lancée d'un combattant à l'autre : le chemin qu'elle parcourt, pour l'animation. */
export function shot(from: { x: number; y: number }, to: { x: number; y: number }): Record<string, string> {
  return { '--dx': `${to.x - from.x}px`, '--dy': `${to.y - from.y}px` }
}

// --- Sur la grande carte : chacun à sa place autour de sa cible ---

/**
 * Pendant une mêlée, chacun se tient à sa place autour de sa cible (l'une des huit directions), à
 * cette distance : un peu plus loin en hauteur, pour que les noms (dessous) et les barres de vie
 * (dessus) ne se chevauchent pas. Autour de la cité, les raids se tiennent devant ses murs.
 */
function slotOffsets(width: number, height: number): Point[] {
  return [0, 1, 2, 3, 4, 5, 6, 7].map((slot) => ({
    x: Math.round(Math.cos((slot * Math.PI) / 4) * width),
    y: Math.round(Math.sin((slot * Math.PI) / 4) * height),
  }))
}
const SLOT_OFFSETS = slotOffsets(130, 160)
const CITY_SLOT_OFFSETS = slotOffsets(150, 150)
/** Un boss est énorme : on se tient bien plus loin de lui. */
const BOSS_SLOT_OFFSETS = slotOffsets(215, 190)

/**
 * Où dessiner chaque combattant d'une mêlée : chacun autour de sa cible, à sa place. Restent où ils
 * sont : la cité, ceux qui attendent une place, et le monstre qui riposte contre une de tes armées
 * (c'est elle qui se tient autour de lui).
 */
export function battleLayout(state: GameState, battle: Battle, now: number): Map<string, Point> {
  const layout = new Map<string, Point>()
  const place = (ref: string, visiting: Set<string>): Point => {
    const known = layout.get(ref)
    if (known) return known
    const fighter = fighterOf(battle, ref)
    const target = fighter && fighterOf(battle, fighter.target)
    let point = fighterPosition(state, ref, now)
    const band = fighter && 'band' in fighter && fighter.band !== null ? getBand(state, fighter.band) : undefined
    if (band?.victim) point = atTheGates(band, point)
    const stays =
      !fighter || !target || ref === 'city' || visiting.has(ref) || (target.target === ref && target.ref !== 'city' && 'foe' in fighter)
    if (!stays) {
      visiting.add(ref)
      const center = place(target.ref, visiting)
      const offsets = target.ref === 'city' ? CITY_SLOT_OFFSETS : 'foe' in target && bossFoe(target) ? BOSS_SLOT_OFFSETS : SLOT_OFFSETS
      const offset = offsets[fighter.slot]
      point = { x: center.x + offset.x, y: center.y + offset.y }
    }
    layout.set(ref, point)
    return point
  }
  for (const fighter of [...battle.allies, ...battle.foes]) place(fighter.ref, new Set())
  return layout
}

/** Un raid tout près de la cité qu'il vise (ou qui l'assiège) se dessine à cette distance, pour ne pas la cacher. */
const GATE_DISTANCE = 130

/** Où dessiner un raid qui est à cet endroit : aux portes de la cité, devant elle, du côté d'où il vient. */
export function atTheGates(raid: Band, position: Point): Point {
  const city = raid.goal
  if (!city || distance(position, city) >= GATE_DISTANCE) return position
  const length = distance(raid.home, city)
  if (length === 0) return position
  const along = GATE_DISTANCE / length
  return { x: city.x + (raid.home.x - city.x) * along, y: city.y + (raid.home.y - city.y) * along }
}

/** La place de chaque combattant de chaque mêlée, par son nom (`army:12`, `band:34`, `camp:wolfDen`, `city`). */
export function battlePlaces(state: GameState, now: number): Map<string, Point> {
  const all = new Map<string, Point>()
  for (const battle of state.battles) for (const [ref, point] of battleLayout(state, battle, now)) all.set(ref, point)
  return all
}

/** Un combattant qui en frappe un autre : la ligne entre eux, et l'allure de leurs coups (dans les deux sens). */
export interface Clash {
  key: string
  from: Point
  to: Point
  round: number
  /** Celui qui frappe : un des tiens, ou des monstres. */
  side: 'ally' | 'foe'
  /** L'allure de ses coups, et de ceux de sa cible, qui riposte : celle de la famille qui domine chez chacun. */
  family: Family
  back: Family
}

/**
 * Les coups de chaque mêlée : une ligne entre chaque combattant et sa cible (une seule pour deux
 * combattants qui se font face), où volent les étincelles. Les coups y volent dans les deux sens :
 * la cible riposte contre chacun de ceux qui la frappent.
 */
export function clashesOf(battles: Battle[], places: Map<string, Point>): Clash[] {
  return battles.flatMap((battle) =>
    [...battle.allies, ...battle.foes].flatMap((fighter) => {
      const target = fighterOf(battle, fighter.target)
      if (!target) return []
      // Deux combattants qui se font face : une seule ligne, tracée depuis le tien.
      if (target.target === fighter.ref && 'foe' in fighter) return []
      const from = places.get(fighter.ref)
      const to = places.get(target.ref)
      if (!from || !to) return []
      return [
        {
          key: `${battle.id}-${fighter.ref}`,
          from,
          to,
          round: battle.round,
          side: ('rounds' in fighter ? 'ally' : 'foe') as 'ally' | 'foe',
          family: strikerFamily(fighter),
          back: strikerFamily(target),
        },
      ]
    }),
  )
}

/** Les coups qui volent d'un combattant vers un autre, à une manche : ce que dessine ShotFlight. */
export interface Shot {
  key: string
  round: number
  from: Point
  to: Point
  /** Les tiens (dorés) ou les monstres (rouges). */
  side: 'ally' | 'foe'
  /** La famille qui domine chez celui qui frappe : l'allure de ses coups. */
  family: Family
  /** L'angle du trajet, en degrés. */
  angle: number
}

/**
 * Les coups qui volent à chaque manche, de chaque combattant vers sa cible, et de la cible qui riposte :
 * des flèches pour les archers, des traînées pour une charge de cavaliers, un éclair pour les mages,
 * des étincelles pour les guerriers ; dorés pour les tiens, rouges pour les monstres.
 */
export function shotsOf(clashes: Clash[]): Shot[] {
  return clashes
    .filter((clash) => clash.round > 0)
    .flatMap((clash) => {
      const first = {
        key: `${clash.key}-aller`,
        round: clash.round,
        from: clash.from,
        to: clash.to,
        side: clash.side,
        family: clash.family,
      }
      const side = clash.side === 'ally' ? ('foe' as const) : ('ally' as const)
      return [first, { key: `${clash.key}-retour`, round: clash.round, from: clash.to, to: clash.from, side, family: clash.back }]
    })
    .map((one) => ({ ...one, angle: aim(one.from, one.to) }))
}

/** Les épées croisées d'une mêlée, et le numéro de sa manche. */
export interface BattleMark {
  key: number
  x: number
  y: number
  round: number
}

/**
 * Les épées croisées de chaque mêlée, avec le numéro de la manche : entre ta première troupe et sa
 * cible (pendant un siège, le raid dit déjà où en est le siège).
 */
export function battleMarks(battles: Battle[], places: Map<string, Point>): BattleMark[] {
  return battles.flatMap((battle) => {
    const first = battle.allies[0]
    const target = first && fighterOf(battle, first.target)
    const from = first && places.get(first.ref)
    const to = target && places.get(target.ref)
    if (!first || first.army === null || !from || !to) return []
    return [{ key: battle.id, x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, round: battle.round }]
  })
}
