// Les mots et les icônes de la carte des alentours : le nom des cibles et ce que font les armées.

import { BOSS_PARTS, CHASE_SPEED, NODE_KINDS, type MonsterId } from '../game/config'
import { getPlace } from '../game/holy'
import { of, playerName } from '../game/words'
import {
  armySize,
  soloDragon,
  bossNote,
  bossOf,
  bandBattle,
  aggroRadius,
  armyBattle,
  bandFighting,
  distance,
  fighterOf,
  getArmy,
  getBand,
  getCamp,
  getCampKind,
  getMonster,
  getNode,
  inGarrison,
  postText,
  raidArrival,
  warGoalText,
  type ArmyStatus,
  type Band,
  type FieldArmy,
  type GameState,
  type Monsters,
  type Outrun,
  type Rescue,
  type Taken,
  type Target,
  type WarPlayer,
} from '../game/rules'
import { bandLabel, foeName } from './battleLog'
import { formatClock } from './format'

/**
 * Ce qui est choisi sur la carte : une cible (camp, bande, gisement), une de tes armées ou plusieurs (`group`), la cité
 * d'un autre joueur (par son compte) ou l'une de ses armées (`foreign`, par sa clef), un fort ou une tour d'une guilde, ou un endroit (pour y bâtir, ou s'y installer).
 */
export type Selection =
  | { kind: 'target'; target: Target }
  | { kind: 'army'; id: number }
  | { kind: 'group'; ids: number[] }
  | { kind: 'neighbour'; id: number }
  | { kind: 'structure'; id: number }
  | { kind: 'foreign'; id: string }
  | { kind: 'place'; x: number; y: number }

export const STATUS_ICONS: Record<ArmyStatus, string> = {
  marching: '🚩',
  idle: '⛺',
  fighting: '⚔️',
  gathering: '⛏️',
  resting: '🏕️',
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
    victim: band.victim?.player,
  })
}

/** « Arthur », « Arthur et Morgane [LYS] », « Arthur, Bohort et Morgane » : ces joueurs, en une phrase. */
export function playersText(players: WarPlayer[]): string {
  const names = players.map(playerName)
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} et ${names.at(-1)}` : (names[0] ?? '')
}

/** Ce que fait une bande occupée par un autre joueur : « se bat contre Arthur ». */
export function takenText(taken: Taken): string {
  return taken.fighting ? `se bat contre ${playerName(taken.by)}` : `a affaire à l’armée ${of(playerName(taken.by))}`
}

/** Où en est un raid qui vise un autre joueur : « arrive dans 1:20 », « assiège sa cité », « se bat contre Morgane ». */
export function foreignRaidText(band: Band, now: number): string {
  const { victim, taken } = band
  if (taken) return taken.by.account === victim?.player.account ? 'assiège sa cité' : takenText(taken)
  const arrival = raidArrival(band)
  return arrival === null || arrival <= now ? 'à ses portes' : `arrive dans ${formatClock(arrival - now)}`
}

/** Un raid contre un membre de ta guilde, à annoncer : qui il vise, et où il en est. */
export interface AllyRaid {
  band: Band
  player: WarPlayer
  /** Il assiège déjà la cité. */
  siege: boolean
  /** Quand il l'atteindra (null : il se bat, ou l'assiège). */
  arrival: number | null
}

/** Les raids qui visent ta guilde et dont personne ne s'occupe encore, ou contre lesquels une cité se défend : les sièges d'abord. */
export function allyRaids(state: GameState): AllyRaid[] {
  return state.bands
    .flatMap((band) => {
      if (!band.victim?.ally || bandFighting(state, band.id)) return []
      const { player } = band.victim
      const siege = band.taken?.by.account === player.account
      return band.taken && !siege ? [] : [{ band, player, siege, arrival: raidArrival(band) }]
    })
    .sort((a, b) => Number(b.siege) - Number(a.siege) || (a.arrival ?? 0) - (b.arrival ?? 0))
}

/** « Morgane [LYS] a arrêté un raid qui marchait sur ta cité : Meute de loups (niv. 2) ». */
export function rescueText(rescue: Rescue): string {
  const many = rescue.by.length > 1 ? 'ont' : 'a'
  return `${playersText(rescue.by)} ${many} arrêté un raid qui marchait sur ta cité : ${bandLabel(rescue.kind, rescue.level)}`
}

/** Les autres joueurs qui combattent en ce moment cet adversaire, par son nom dans la mêlée. */
export function comradesOf(state: GameState, ref: string | null): WarPlayer[] {
  return state.battles.flatMap((battle) => battle.foes).find((foe) => foe.ref === ref)?.comrades?.players ?? []
}

/** Les bandes lancées à la poursuite de cette armée. */
export function chasers(state: GameState, armyId: number): Band[] {
  return state.bands.filter((band) => band.chase?.army === armyId)
}

/** Cette bande court-elle aider les siens contre une de tes armées ? (Arrivée, elle se bat : ce n'est plus un renfort en route.) */
export function comingToHelp(state: GameState, band: Band): boolean {
  return band.chase?.help !== undefined && band.chase.army !== null && !bandFighting(state, band.id)
}

/**
 * Les bandes qui accourent dans la mêlée où se bat cette armée, de la première arrivée à la dernière, et le temps qu'il
 * leur faut à peu près (à vol d'oiseau, en millisecondes).
 */
export function reinforcements(state: GameState, armyId: number): { band: Band; left: number }[] {
  const battle = armyBattle(state, armyId)?.battle
  if (!battle) return []
  return state.bands
    .flatMap((band) => {
      const prey = band.chase?.army == null ? undefined : getArmy(state, band.chase.army)
      if (!band.chase || band.chase.help !== battle.id || !prey || !comingToHelp(state, band)) return []
      const gap = distance(band.chase.position, prey.position) - aggroRadius(band.level)
      return [{ band, left: (Math.max(0, gap) / CHASE_SPEED) * 1000 }]
    })
    .sort((a, b) => a.left - b.left)
}

/**
 * Les raids qui visent ta cité, du premier qui atteindra la cité au dernier. `arrival` : l'heure de son
 * arrivée, ou null s'il se bat (contre une armée, ou aux portes de la cité).
 */
export function incomingRaids(state: GameState): { band: Band; arrival: number | null }[] {
  return state.bands
    .filter((band) => band.raid && !band.victim)
    .map((band) => ({ band, arrival: raidArrival(band) }))
    .sort((a, b) => (a.arrival ?? Infinity) - (b.arrival ?? Infinity))
}

/** « dragon de Braise », « dragon d’Orage » : le dragon d'une nature. */
export function dragonOfNature(nature: { name: string }): string {
  return `dragon ${of(nature.name)}`
}

/** Le nom de l'adversaire qu'une de tes armées frappe en ce moment (null si elle attend une place). */
export function armyFoeName(state: GameState, armyId: number): string | null {
  const fighting = armyBattle(state, armyId)
  const target = fighting && fighterOf(fighting.battle, fighting.ally.target)
  return target && 'foe' in target ? foeName(target.foe) : null
}

/** Le premier monstre encore debout d'un groupe : c'est sous ses traits qu'on le montre. */
export function monstersLead(monsters: Monsters): MonsterId | null {
  return (Object.keys(monsters) as MonsterId[]).find((id) => (monsters[id] ?? 0) > 0) ?? null
}

/** Les monstres qui montrent une bande, trois au plus : un de chaque sorte encore debout, puis les plus nombreux. */
export function monstersGroup(monsters: Monsters): MonsterId[] {
  const standing = (Object.keys(monsters) as MonsterId[]).filter((id) => (monsters[id] ?? 0) > 0)
  const group = standing.slice(0, 3)
  // (Un boss est seul de son espèce : ses « monstres » sont les parts de sa vie.)
  const left = (id: MonsterId) => (bossOf(id) ? 1 : (monsters[id] ?? 0)) - group.filter((shown) => shown === id).length
  while (group.length < 3) {
    const next = standing.filter((id) => left(id) > 0).sort((a, b) => left(b) - left(a))[0]
    if (!next) break
    group.push(next)
  }
  return group
}

/** L'icône d'un groupe de monstres. */
export function monstersIcon(monsters: Monsters): string {
  const lead = monstersLead(monsters)
  return lead ? getMonster(lead).icon : '❔'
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

/** Un autre joueur a pris avant cette armée le gisement qu'elle visait : « Trop tard : l’armée de Morgane récoltait déjà… ». */
export function outrunText({ by, resource }: Outrun): string {
  return `Trop tard : l’armée ${of(playerName(by))} était la première à ce gisement (${NODE_KINDS[resource].name}).`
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

/** L'icône de ce que fait une armée : en marche de guerre, les épées croisées ; en garnison, le bouclier ; en ralliement, la trompe. */
export function armyIcon(army: FieldArmy): string {
  return army.war ? '⚔️' : army.post ? '🛡️' : army.rally ? '📯' : STATUS_ICONS[army.status]
}

/** Le nombre de troupes d'une armée, sur son étiquette ; « Dragon » pour le dragon parti seul. */
export function armyCount(army: FieldArmy): string {
  return soloDragon(army) ? 'Dragon' : `${armySize(army.troops)}`
}

/** Ce que fait une armée en ce moment. */
export function armyStatusText(state: GameState, army: FieldArmy): string {
  const order = army.order
  // En marche sur la cité d'un autre joueur (ou un poste), puis aux portes, le temps que la bataille se joue.
  if (army.war) {
    const goal = warGoalText(army.war)
    if (army.war.prey) return `${state.updatedAt < army.war.arriveAt ? 'Poursuit' : 'A rejoint'} ${goal}`
    return state.updatedAt < army.war.arriveAt ? `Marche sur ${goal}` : `À l’assaut : ${goal}`
  }
  // En garnison à un poste de sa guilde, ou en chemin.
  if (army.post) {
    const post = postText(army.post)
    return inGarrison(army, state.updatedAt) ? `En garnison : ${post}` : `Rejoint la garnison : ${post}`
  }
  // Dans un ralliement de sa guilde : en chemin vers le rassemblement, au rendez-vous, puis en route avec les autres.
  const { rally } = army
  if (rally) {
    if (rally.started) return `En ralliement contre : ${rally.name}`
    return state.updatedAt < rally.arriveAt ? 'Rejoint un ralliement' : 'Au rendez-vous du ralliement'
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
      if (army.duel) return `Au combat contre : ${playerName(army.duel.foe)}`
      const foe = armyFoeName(state, army.id)
      return foe ? `Au combat contre : ${foe}` : 'Au combat, attend une place'
    }
    case 'gathering':
      return order ? `Récolte : ${targetName(state, order)}` : 'Récolte'
    case 'resting':
      return army.rest && state.updatedAt < army.rest.readyAt ? 'Monte son campement' : 'Soigne ses blessés'
  }
}

/** Ce qu'on sait d'un boss : la part de sa vie (0 à 1 ; null si on ne l'a pas étudié), et quand on l'a vue (null : en direct, au combat). */
export function bossLife(state: GameState, band: Band): { ratio: number | null; at: number | null } {
  const boss = bossOf(band.kind)
  const fighter = bandBattle(state, band.id)?.foe
  if (boss && fighter) return { ratio: (fighter.health[boss.id] ?? 0) / getMonster(boss.id).health / BOSS_PARTS, at: null }
  const note = bossNote(state, band.id)
  return note && note.life !== null ? { ratio: note.life / BOSS_PARTS, at: note.seenAt } : { ratio: null, at: note?.seenAt ?? null }
}
