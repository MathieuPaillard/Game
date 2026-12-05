// Raconte une bataille à partir de son rapport : qui avait l'avantage, chaque manche, puis l'issue.

import { isStrongAgainst } from '../game/battle'
import {
  COUNTER_BONUS,
  DRAGON_FAMILY,
  ENCIRCLED_ATTACK_MALUS,
  MORALE_MAX,
  REAR_ATTACK_BONUS,
  SIDE_ATTACK_BONUS,
  UNIT_IDS,
  WALL_GUARD,
  type BandKindId,
  type MonsterId,
  type UnitId,
  type HeroDef,
} from '../game/config'
import {
  foeLevel,
  getBandKind,
  getCampKind,
  getHeroDef,
  getMonster,
  getUnit,
  type BattleReport,
  type Foe,
  type Outcome,
} from '../game/rules'
import { getInvasionTheme } from '../game/events'
import { getPlace } from '../game/holy'
import { formatAmount } from './format'

/** L'issue d'une bataille, pour le titre d'un rapport. */
export const OUTCOME_NAMES: Record<Outcome, string> = {
  victory: 'Victoire',
  defeat: 'Défaite',
  retreat: 'Retraite',
  draw: 'Sans vainqueur',
}

/** L'issue d'un siège, vue de la cité. */
const SIEGE_OUTCOME_NAMES: Record<Outcome, string> = {
  victory: 'Raid repoussé',
  defeat: 'Cité pillée',
  retreat: 'Retraite',
  draw: 'Siège sans vainqueur',
}

/**
 * Le titre d'un rapport : « Victoire », « Défaite »… ou, pour un siège, « Raid repoussé », « Cité pillée »…
 * (et « Piège », et « Déroute » pour une armée qui a fui, à bout de moral).
 */
export function reportTitle(report: BattleReport): string {
  if (report.foe.type === 'trap') return 'Piège'
  if (report.routed) return 'Déroute'
  return (report.siege ? SIEGE_OUTCOME_NAMES : OUTCOME_NAMES)[report.outcome]
}

/** « 3 coups critiques », « 1 coup esquivé » : un nombre et son nom, accordé. */
function counted(count: number, one: string, many: string): string {
  return `${formatAmount(count)} ${count > 1 ? many : one}`
}

/** Une sorte de bande et son niveau (tel que le voit le joueur, palier compris) : « Meute de loups (niv. 2) ». */
export function bandLabel(kind: BandKindId, level: number): string {
  return `${getBandKind(kind).name} (niv. ${foeLevel(kind, level)})`
}

/**
 * Le nom d'un adversaire : « Tanière de loups », « Meute de loups (niv. 2) », « Raid : Meute de loups
 * (niv. 2) », « Gardiens : Sanctuaire · Forêt des Murmures », ou un piège du grand campement.
 */
export function foeName(foe: Foe): string {
  if (foe.type === 'trap') return 'Piège du grand campement'
  if (foe.type === 'camp') return getCampKind(foe.kind).name
  if (foe.type === 'place') return `Gardiens : ${getPlace(foe.place)?.name ?? 'un lieu saint'}`
  if (foe.assault) return `Grand assaut : ${bandLabel(foe.kind, foe.level)}`
  if (foe.raid) return `Raid : ${bandLabel(foe.kind, foe.level)}`
  // Un envahisseur porte l'icône de son invasion.
  return foe.invasion ? `${getInvasionTheme(foe.invasion).icon} ${bandLabel(foe.kind, foe.level)}` : bandLabel(foe.kind, foe.level)
}

/** Tous les adversaires d'une bataille : « Patrouille des Crocs (niv. 6), Garde d’élite (niv. 6) ». */
export function foesName(report: BattleReport): string {
  const foes = report.foes.length > 0 ? report.foes : [report.foe]
  return foes.map(foeName).join(', ')
}

export interface BattleStory {
  advantages: string
  rounds: { title: string; text: string }[]
  ending: string
}

/** « A », « A et B », « A, B et C ». */
function andList(items: string[]): string {
  return items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`
}

/**
 * Les lanceurs de sorts d'une manche : ceux qui frappent de leur sort (les soins se disent avec la vie
 * rendue), et ceux qui sont à court de mana.
 */
function spellsText(round: BattleReport['rounds'][number]): string {
  const named = (ids: UnitId[]) => andList(ids.map((id) => `${getUnit(id).icon} ${getUnit(id).name}`))
  const isHealer = (id: UnitId) => getUnit(id).heal !== undefined
  const casting = (round.spells ?? []).filter((id) => !isHealer(id))
  const staff = (round.drained ?? []).filter((id) => !isHealer(id))
  const resting = (round.drained ?? []).filter(isHealer)
  const tired = [
    staff.length ? `tes ${named(staff)} frappent de leur bâton` : '',
    resting.length ? `tes ${named(resting)} ne peuvent pas soigner` : '',
  ].filter((text) => text !== '')
  return (
    (casting.length ? ` ✨ Tes ${named(casting)} lancent leurs sorts.` : '') +
    (tired.length ? ` 💤 À court de mana, ${tired.join(' ; ')}.` : '')
  )
}

/** La compétence active d'un héros, telle que la raconte le journal : « 🪨 Durgan fait crouler la roche : 1 adversaire touché, 230 dégâts ; étourdi, il ne frappe pas. » */
function skillText(hero: HeroDef, used: { foes: number; damage: number }): string {
  const skill = hero.active
  const plural = used.foes > 1
  const hit = skill.strike
    ? ` : ${used.foes} adversaire${plural ? 's' : ''} touché${plural ? 's' : ''}, ${formatAmount(used.damage)} dégâts`
    : ''
  const effects = [
    skill.stun ? (plural ? 'étourdis, ils ne frappent pas de la manche' : 'étourdi, il ne frappe pas de la manche') : '',
    skill.fear ? (plural ? 'effrayés, ils perdent courage' : 'effrayé, il perd courage') : '',
    skill.rally || skill.inspire ? 'son armée reprend courage, et frappe plus fort' : '',
  ].filter((text) => text !== '')
  return `${skill.icon} ${hero.name} ${skill.verb}${hit}${effects.length ? ` ; ${effects.join(' ; ')}` : ''}.`
}

export function describeBattle(report: BattleReport): BattleStory {
  const units = UNIT_IDS.filter((id) => report.sent[id] > 0)
  const monsters = (Object.keys(report.enemies) as MonsterId[]).filter((id) => (report.enemies[id] ?? 0) > 0)
  // Pendant un siège, les gardes des Remparts se battent aux côtés des troupes de la cité.
  const siege = report.siege
  let guards = siege?.guards ?? 0

  // Les forces et faiblesses en jeu dans cette bataille.
  const edges: string[] = []
  for (const unit of units) {
    for (const id of monsters) {
      const monster = getMonster(id)
      const family = getUnit(unit).family
      if (isStrongAgainst(family, monster.family)) edges.push(`tes ${getUnit(unit).name} dominent les ${monster.name}`)
      if (isStrongAgainst(monster.family, family)) edges.push(`les ${monster.name} dominent tes ${getUnit(unit).name}`)
    }
  }
  if (report.dragon) {
    for (const id of monsters) {
      const monster = getMonster(id)
      if (isStrongAgainst(DRAGON_FAMILY, monster.family)) edges.push(`ton dragon domine les ${monster.name}`)
      if (isStrongAgainst(monster.family, DRAGON_FAMILY)) edges.push(`les ${monster.name} dominent ton dragon`)
    }
  }
  if (guards > 0) {
    for (const id of monsters) {
      const monster = getMonster(id)
      if (isStrongAgainst(WALL_GUARD.family, monster.family)) edges.push(`les gardes des Remparts dominent les ${monster.name}`)
      if (isStrongAgainst(monster.family, WALL_GUARD.family)) edges.push(`les ${monster.name} dominent les gardes des Remparts`)
    }
  }
  const bonus = Math.round((COUNTER_BONUS - 1) * 100)
  const advantages = edges.length
    ? `Avant la bataille : ${edges.join(', ')} (+${bonus} % de dégâts).`
    : 'Avant la bataille : aucune troupe n’a l’avantage sur une autre.'

  // Chaque manche, avec ce qu'il reste de chaque groupe. (Face à plusieurs adversaires, d'autres de
  // tes troupes en abattent aussi : on ne dit alors que ceux que celle-ci a abattus.)
  const army = { ...report.sent }
  const foes = { ...report.enemies }
  const alone = report.foes.length <= 1
  // Le héros qui menait l'armée : sa compétence active, et sa chute.
  const leader = report.hero ? getHeroDef(report.hero.hero) : null
  // Le premier rang : on le dit quand le nombre de ceux qui s'y battent change (au début, puis quand des pans
  // s'ouvrent ou se ferment, ou que les rangs s'éclaircissent au point de ne plus le remplir).
  let fronting: number | null = null
  const rounds = report.rounds.map((round, i) => {
    const engaged = round.front?.engaged ?? null
    const frontText =
      round.front && engaged !== fronting
        ? ` Au premier rang, ${formatAmount(round.front.engaged)} de tes ${formatAmount(round.front.melee)} soldats au corps à corps se battent ; les autres attendent leur tour.`
        : ''
    fronting = engaged
    const foeLosses = monsters
      .filter((id) => (round.enemyLost[id] ?? 0) > 0)
      .map((id) => {
        const lost = round.enemyLost[id] ?? 0
        foes[id] = (foes[id] ?? 0) - lost
        const monster = getMonster(id)
        return `${monster.icon} ${monster.name} −${lost}${alone ? ` (reste ${foes[id]})` : ''}`
      })
    const ownLosses = units
      .filter((id) => (round.lost[id] ?? 0) > 0)
      .map((id) => {
        const lost = round.lost[id] ?? 0
        army[id] -= lost
        const unit = getUnit(id)
        return `${unit.icon} ${unit.name} −${lost} (reste ${army[id]})`
      })
    const guardsLost = round.guardsLost ?? 0
    if (guardsLost > 0) {
      guards -= guardsLost
      ownLosses.push(`🧱 gardes des Remparts −${guardsLost} (reste ${guards})`)
    }
    // Les soigneurs : la vie rendue, et les tombés relevés.
    const back = units
      .filter((id) => (round.raised?.[id] ?? 0) > 0)
      .map((id) => {
        const count = round.raised?.[id] ?? 0
        army[id] += count
        const unit = getUnit(id)
        return `${unit.icon} ${unit.name} +${count} (reste ${army[id]})`
      })
    const healing = round.healed
      ? ` ✨ Tes soigneurs lancent leur sort : ils rendent ${formatAmount(round.healed)} points de vie${back.length ? ` et relèvent : ${back.join(', ')}` : ''}.`
      : ''
    const dealt = foeLosses.length ? ` : ${foeLosses.join(', ')}` : ', sans abattre personne'
    const taken = ownLosses.length ? ` : ${ownLosses.join(', ')}` : ', sans abattre personne'
    const side = siege ? 'Tes défenseurs infligent' : 'Ton armée inflige'
    // D'où elle frappait, combien la frappaient, et si elle était encerclée.
    const flank =
      round.flank === 'rear'
        ? ` (de dos : +${Math.round(REAR_ATTACK_BONUS * 100)} %)`
        : round.flank === 'side'
          ? ` (de côté : +${Math.round(SIDE_ATTACK_BONUS * 100)} %)`
          : ''
    // Elle riposte contre ceux qui la frappent, sa cible mise à part.
    const riposte = round.riposte
      ? `, en ripostant contre ${round.riposte > 1 ? `les ${round.riposte} troupes de monstres` : 'la troupe de monstres'} qui ${siege ? 'les' : 'la'} ${round.riposte > 1 ? 'frappent' : 'frappe'} aussi`
      : ''
    const strikers = round.attackers ? `Les ${round.attackers} troupes de monstres qui la frappent` : 'Les monstres'
    const encircled = round.encircled
      ? ` Encerclée, ton armée frappe moins fort (−${Math.round(ENCIRCLED_ATTACK_MALUS * 100)} %).`
      : ''
    const dragonFell = round.dragonFell ? ' Blessé, le dragon quitte le combat.' : ''
    // Le hasard des coups, le poison, le moral, et ceux qui fuient.
    const luck = [
      round.crits ? `💥 ${counted(round.crits, 'coup critique', 'coups critiques')} pour tes troupes` : '',
      round.evaded ? `💨 ${counted(round.evaded, 'coup esquivé', 'coups esquivés')} par tes troupes` : '',
    ].filter((text) => text !== '')
    const chance = luck.length ? ` ${luck.join(', ')}.` : ''
    const poisoned = round.poisoned ? ` ☠️ Le poison ronge ton armée : ${formatAmount(round.poisoned)} points de vie.` : ''
    const morale = round.morale !== undefined && round.morale < MORALE_MAX ? ` Moral : ${round.morale}.` : ''
    const fled = round.fled
      ? round.fled > 1
        ? ` 🏳️ Démoralisés, ${round.fled} groupes de monstres s’enfuient !`
        : ' 🏳️ Démoralisés, les monstres s’enfuient !'
      : ''
    const routed = round.routed ? ' 🏳️ À bout de moral, ton armée fuit vers la cité.' : ''
    const breath = round.breath
      ? ` 🔥 Le dragon crache un cône de flammes : ${round.breath.foes} adversaire${round.breath.foes > 1 ? 's' : ''} touché${round.breath.foes > 1 ? 's' : ''}, ${formatAmount(round.breath.damage)} dégâts.`
      : ''
    const skill = round.skill && leader ? `${skillText(leader, round.skill)} ` : ''
    const heroFell = round.heroFell && leader ? ` 🤕 ${leader.name} tombe : son armée perd courage.` : ''
    return {
      title: `Manche ${i + 1}`,
      text:
        `${skill}${side} ${formatAmount(round.dealt)} dégâts${flank}${riposte}${dealt}.${frontText}${spellsText(round)}${breath} ` +
        `${strikers} infligent ${formatAmount(round.taken)} dégâts${taken}.${chance}${poisoned}${healing}${encircled}` +
        `${dragonFell}${heroFell}${morale}${fled}${routed}`,
    }
  })

  const count = report.rounds.length
  const length = `${count} manche${count > 1 ? 's' : ''}`
  const endings: Record<Outcome, string> = siege
    ? {
        victory: `Raid repoussé en ${length}.`,
        defeat:
          count === 0
            ? 'Personne ne défendait la cité : le raid l’a pillée sans combat.'
            : `Après ${length}, les défenseurs sont tombés : le raid a pillé la cité.`,
        retreat: `Après ${length}, les défenseurs se sont retirés.`,
        draw: `Après ${length}, le raid renonce et repart sans rien emporter.`,
      }
    : {
        victory: !UNIT_IDS.some((id) => report.sent[id] > report.lost[id])
          ? `Victoire en ${length}, mais aucun de tes soldats n’a survécu pour rapporter le butin.`
          : report.rounds.some((round) => round.fled)
            ? `Victoire en ${length} : démoralisés, les monstres ont fui.`
            : `Victoire en ${length}.`,
        defeat: report.dragon
          ? `Défaite en ${length} : ton escorte a été anéantie, et le dragon ne se bat jamais seul.`
          : `Défaite en ${length} : ton armée a été anéantie.`,
        retreat: report.routed
          ? `Après ${length}, à bout de moral, ton armée a fui vers la cité avec ses survivants.`
          : `Après ${length}, tu as ordonné la retraite.`,
        draw: `Après ${length}, les deux camps se séparent sans vainqueur.`,
      }
  const ending = endings[report.outcome]

  return { advantages, rounds, ending }
}
