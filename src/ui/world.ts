// Les mots et les icônes de la carte des alentours : le nom des cibles et ce que font les armées.

import { NODE_KINDS, UNIT_IDS, type Family, type MonsterId } from '../game/config'
import { getPlace } from '../game/holy'
import {
  armyBattle,
  fighterHealth,
  fighterOf,
  getBand,
  getCamp,
  getCampKind,
  getHeroDef,
  getMonster,
  getNode,
  getUnit,
  inGarrison,
  opponentsOf,
  postText,
  raidArrival,
  warGoalText,
  type AllyFighter,
  type ArmyStatus,
  type Band,
  type Battle,
  type FoeFighter,
  type FieldArmy,
  type GameState,
  type Monsters,
  type Target,
} from '../game/rules'
import { foeName } from './battleLog'

/**
 * Ce qui est choisi sur la carte : une cible (camp, bande, gisement), une de tes armées, la cité d'un autre joueur
 * (par son compte), un fort ou une tour d'une guilde, ou un endroit (pour y bâtir, ou s'y installer).
 */
export type Selection =
  | { kind: 'target'; target: Target }
  | { kind: 'army'; id: number }
  | { kind: 'neighbour'; id: number }
  | { kind: 'structure'; id: number }
  | { kind: 'place'; x: number; y: number }

export const STATUS_ICONS: Record<ArmyStatus, string> = {
  marching: '🚩',
  idle: '⛺',
  fighting: '⚔️',
  gathering: '⛏️',
}

/** Le nom d'une bande : « Meute de loups (niv. 2) », ou « Raid : Meute de loups (niv. 2) ». */
export function bandName(band: Band): string {
  return foeName({
    type: 'band',
    kind: band.kind,
    level: band.level,
    raid: band.raid,
    invasion: band.invasion?.theme,
    assault: band.assault,
  })
}

/** Les bandes lancées à la poursuite de cette armée. */
export function chasers(state: GameState, armyId: number): Band[] {
  return state.bands.filter((band) => band.chase?.army === armyId)
}

/**
 * Les raids sur la carte, du premier qui atteindra la cité au dernier. `arrival` : l'heure de son
 * arrivée, ou null s'il se bat (contre une armée, ou aux portes de la cité).
 */
export function incomingRaids(state: GameState): { band: Band; arrival: number | null }[] {
  return state.bands
    .filter((band) => band.raid)
    .map((band) => ({ band, arrival: raidArrival(band) }))
    .sort((a, b) => (a.arrival ?? Infinity) - (b.arrival ?? Infinity))
}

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
  let best: Family = 'warrior'
  for (const [family, health] of share) if (health > (share.get(best) ?? 0)) best = family
  return best
}

/** Une flèche lancée vers sa cible : son angle (en degrés, depuis l'est, dans le sens des aiguilles d'une montre). */
export function aim(from: { x: number; y: number }, to: { x: number; y: number }): number {
  return (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI
}

/** « dragon de Braise », « dragon d’Orage » : le dragon d'une nature. */
export function dragonOfNature(nature: { name: string }): string {
  return /^[aeiouyéèêh]/i.test(nature.name) ? `dragon d’${nature.name}` : `dragon de ${nature.name}`
}

/** Le nom de l'adversaire qu'une de tes armées frappe en ce moment (null si elle attend une place). */
export function armyFoeName(state: GameState, armyId: number): string | null {
  const fighting = armyBattle(state, armyId)
  const target = fighting && fighterOf(fighting.battle, fighting.ally.target)
  return target && 'foe' in target ? foeName(target.foe) : null
}

/** Une étincelle lancée d'un combattant à l'autre : le chemin qu'elle parcourt, pour l'animation. */
export function shot(from: { x: number; y: number }, to: { x: number; y: number }): Record<string, string> {
  return { '--dx': `${to.x - from.x}px`, '--dy': `${to.y - from.y}px` }
}

/** L'icône d'un groupe de monstres : celle du premier monstre encore debout. */
export function monstersIcon(monsters: Monsters): string {
  const first = (Object.keys(monsters) as MonsterId[]).find((id) => (monsters[id] ?? 0) > 0)
  return first ? getMonster(first).icon : '❔'
}

/** Le nom d'une cible : « Tanière de loups », « Meute de loups (niv. 2) », « Champs (niv. 1) »… */
export function targetName(state: GameState, target: Target): string {
  switch (target.type) {
    case 'point':
      return 'cet endroit'
    case 'camp': {
      const camp = getCamp(state, target.camp)
      return camp ? getCampKind(camp.kind).name : 'un camp disparu'
    }
    case 'band': {
      const band = getBand(state, target.band)
      return band ? bandName(band) : 'une bande disparue'
    }
    case 'node': {
      const node = getNode(state, target.node)
      return node ? `${NODE_KINDS[node.resource].name} (niv. ${node.level})` : 'un gisement épuisé'
    }
    case 'place':
      return getPlace(target.place)?.name ?? 'un lieu saint'
    case 'city':
      return 'la cité'
  }
}

/** Un ordre, en quelques mots : « Attaquer Tanière de loups », « Récolter Champs (niv. 1) »… */
export function orderText(state: GameState, target: Target): string {
  switch (target.type) {
    case 'point':
      return 'Aller à cet endroit'
    case 'camp':
      return `Attaquer : ${targetName(state, target)}`
    case 'band':
      return `${getBand(state, target.band)?.raid ? 'Intercepter' : 'Attaquer'} : ${targetName(state, target)}`
    case 'node':
      return `Récolter : ${targetName(state, target)}`
    case 'place':
      return `Attaquer les gardiens : ${targetName(state, target)}`
    case 'city':
      return 'Rentrer à la cité'
  }
}

/** Ce que fait une armée en ce moment. */
export function armyStatusText(state: GameState, army: FieldArmy): string {
  const order = army.order
  // En marche sur la cité d'un autre joueur (ou un poste), puis aux portes, le temps que la bataille se joue.
  if (army.war) {
    const goal = warGoalText(army.war)
    return state.updatedAt < army.war.arriveAt ? `Marche sur ${goal}` : `À l’assaut : ${goal}`
  }
  // En garnison à un poste de sa guilde, ou en chemin.
  if (army.post) {
    const post = postText(army.post)
    return inGarrison(army, state.updatedAt) ? `En garnison : ${post}` : `Rejoint la garnison : ${post}`
  }
  switch (army.status) {
    case 'marching':
      if (!order) return 'En marche'
      if (order.type === 'city') return 'Rentre à la cité'
      if (order.type === 'point') return 'En route'
      return `En route pour : ${targetName(state, order)}`
    case 'idle':
      return 'Attend tes ordres'
    case 'fighting': {
      const foe = armyFoeName(state, army.id)
      return foe ? `Au combat contre : ${foe}` : 'Au combat, attend une place'
    }
    case 'gathering':
      return order ? `Récolte : ${targetName(state, order)}` : 'Récolte'
  }
}
