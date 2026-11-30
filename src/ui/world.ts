// Les mots et les icônes de la carte des alentours : le nom des cibles et ce que font les armées.

import { NODE_KINDS, type MonsterId } from '../game/config'
import {
  armyBattle,
  fighterHealth,
  fighterOf,
  getBand,
  campKindOf,
  getMonster,
  getNode,
  raidArrival,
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

/** Ce qui est choisi sur la carte : une cible (camp, bande, gisement), ou une de tes armées. */
export type Selection = { kind: 'target'; target: Target } | { kind: 'army'; id: number }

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
 * soigneurs viennent de lui rendre.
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
}

export function fightFx(battle: Battle, fighter: AllyFighter | FoeFighter): FightFx {
  const health = fighterHealth(fighter)
  const last = 'rounds' in fighter ? fighter.rounds[fighter.rounds.length - 1] : undefined
  return {
    round: battle.round,
    ratio: health.start > 0 ? health.now / health.start : 0,
    taken: battle.round > 0 ? fighter.taken : 0,
    healed: battle.round > 0 ? (last?.healed ?? 0) : 0,
    burned: 'foe' in fighter && battle.round > 0 && fighter.burned === battle.round,
    chilled: 'foe' in fighter && fighter.chilled === battle.round + 1,
    spells: battle.round > 0 && (last?.spells?.length ?? 0) > 0,
  }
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
    case 'camp':
      return campKindOf(target.camp).name
    case 'band': {
      const band = getBand(state, target.band)
      return band ? bandName(band) : 'une bande disparue'
    }
    case 'node': {
      const node = getNode(state, target.node)
      return node ? `${NODE_KINDS[node.resource].name} (niv. ${node.level})` : 'un gisement épuisé'
    }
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
    case 'city':
      return 'Rentrer à la cité'
  }
}

/** Ce que fait une armée en ce moment. */
export function armyStatusText(state: GameState, army: FieldArmy): string {
  const order = army.order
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
