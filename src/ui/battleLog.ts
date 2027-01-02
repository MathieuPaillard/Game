// Raconte une bataille à partir de son rapport : qui avait l'avantage, chaque manche, puis l'issue.

import { isStrongAgainst } from '../game/battle'
import {
  COUNTER_BONUS,
  DRAGON_FAMILY,
  ENCIRCLED_ATTACK_MALUS,
  FORT_HITS,
  FORT_HIT_GAP_SECONDS,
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
  armySize,
  foeLevel,
  getBandKind,
  getCampKind,
  getHeroDef,
  getMonster,
  getUnit,
  postText,
  type BattleReport,
  type Foe,
  type GuildPost,
  type Outcome,
} from '../game/rules'
import { getInvasionTheme } from '../game/events'
import { getPlace } from '../game/holy'
import { agree, of, playerName, plural } from '../game/words'
import { monsterCount, formatAmount, formatArmy, formatDuration } from './format'

/** Le dragon s'était-il battu dehors seul, sans troupes ? */
export function soloReport(report: BattleReport): boolean {
  return report.army !== null && armySize(report.sent) === 0
}

/** Personne n'est revenu de cette bataille : toute l'armée est tombée, ou le dragon parti seul. */
export function wipedOut(report: BattleReport): boolean {
  return soloReport(report) ? report.dragon?.wounded === true : armySize(report.lost) >= armySize(report.sent)
}

/** L'autre joueur n'avait-il envoyé que son dragon ? */
function foeSolo({ war, siege, field }: BattleReport): boolean {
  return war !== undefined && !war.missed && !war.armies && war.dragon && armySize(war.troops) === 0 && Boolean(siege || field)
}

/** Une phrase d'un rapport, où « ton armée » (ou celle de l'autre joueur) devient « ton dragon » quand il était parti seul. */
export function voiced(report: BattleReport, text: string): string {
  let said = text
  if (foeSolo(report)) {
    said = said
      .replace(/l’armée ((?:de |d’)[^:]*?) est tombée/g, 'le dragon $1 est tombé')
      .replace(/ à celle (?=de |d’)/g, ' au dragon ')
      .replace(/(l)’armée (?=de |d’)/gi, '$1e dragon ')
  }
  if (!soloReport(report)) return said
  return said
    .replace(/ à celle (?=de |d’)/g, ' à l’armée ')
    .replace(/à la tienne, qui s’est arrêtée là où elle/g, 'à ton dragon, qui s’est arrêté là où il')
    .replace(/à la tienne/g, 'à ton dragon')
    .replace(/attaqué la tienne/g, 'attaqué ton dragon')
    .replace(/on armée (est tombé|s’est retiré|s’est arrêté)e/g, 'on dragon $1')
    .replace(/on armée/g, 'on dragon')
    .replace(/arrêté là où elle était/g, 'arrêté là où il était')
    .replace(/Encerclée/g, 'Encerclé')
    .replace(/qui la frapp/g, 'qui le frapp')
    .replace(/(pour|par) tes troupes/g, '$1 ton dragon')
}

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

/** L'issue d'une attaque d'un autre joueur, vue de la cité. */
const DEFENSE_OUTCOME_NAMES: Record<Outcome, string> = {
  victory: 'Attaque repoussée',
  defeat: 'Cité pillée',
  retreat: 'Retraite',
  draw: 'Attaque sans vainqueur',
}

/** L'issue d'une attaque d'un autre joueur, vue d'une armée de la garnison du poste. */
const GARRISON_OUTCOME_NAMES: Record<Outcome, string> = {
  victory: 'Poste défendu',
  defeat: 'Garnison vaincue',
  retreat: 'Retraite',
  draw: 'Attaque sans vainqueur',
}

/**
 * Le titre d'un rapport : « Victoire », « Défaite »… ou, pour un siège, « Raid repoussé », « Cité pillée »…, et pour
 * l'attaque d'un autre joueur, « Attaque repoussée » ; « Poste défendu » pour une garnison, « Tour abattue », « Fort
 * entamé » pour l'assaillant d'un poste (et « Piège », « Déroute » pour une armée qui a fui, à bout de moral, et
 * « Cité introuvable », « Poste disparu » pour une armée qui n'a trouvé personne).
 */
export function reportTitle(report: BattleReport): string {
  if (report.foe.type === 'trap') return 'Piège'
  if (report.war?.missed) return report.foe.type === 'post' ? 'Poste disparu' : report.field ? 'Armée échappée' : 'Cité introuvable'
  if (report.routed) return 'Déroute'
  if (report.siege && report.foe.type === 'player') return DEFENSE_OUTCOME_NAMES[report.outcome]
  if (report.post && report.foe.type === 'player') return GARRISON_OUTCOME_NAMES[report.outcome]
  if (report.foe.type === 'post' && report.outcome === 'victory') {
    const fate = report.fate
    if (report.foe.post.type === 'place') return 'Garnison vaincue'
    if (fate?.fell) return report.foe.post.kind === 'fort' ? 'Fort abattu' : 'Tour abattue'
    if (fate?.counted) return 'Fort entamé'
  }
  return (report.siege ? SIEGE_OUTCOME_NAMES : OUTCOME_NAMES)[report.outcome]
}

/** Ce que deviennent les troupes tombées : toutes blessées (dans un vieux rapport, une partie seulement) ; '' sans pertes. */
export function woundedNote(report: BattleReport): string {
  const lost = armySize(report.lost)
  const wounded = armySize(report.wounded)
  if (wounded === 0) return ''
  if (wounded < lost) return `Dont blessés, partis à l’Hôpital : ${formatArmy(report.wounded)}`
  if (report.siege) return 'Tous blessés : ils attendent des soins à l’Hôpital.'
  return lost >= armySize(report.sent)
    ? 'Tous blessés : on les ramène à l’Hôpital.'
    : 'Tous blessés : ils suivent ton armée jusqu’à la cité, où l’Hôpital les soignera.'
}

/** Le poste d'une guilde, avec une majuscule : « La tour de [LYS] », « Le fort de [LYS] », ou le nom du lieu saint. */
export function postTitle(target: GuildPost): string {
  const text = postText(target)
  return text[0].toUpperCase() + text.slice(1)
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
 * (niv. 2) », « Gardiens : Sanctuaire · Forêt des Murmures », un piège du grand campement, ou un autre joueur
 * (« ⚔️ Morgane [LYS] »).
 */
export function foeName(foe: Foe): string {
  if (foe.type === 'trap') return 'Piège du grand campement'
  if (foe.type === 'player') return `⚔️ ${playerName(foe)}`
  if (foe.type === 'post')
    return foe.post.type === 'place' ? `⚔️ Garnison de [${foe.guild.tag}] : ${postText(foe)}` : `⚔️ ${postTitle(foe)}`
  if (foe.type === 'camp') return getCampKind(foe.kind).name
  if (foe.type === 'place') return `Gardiens : ${getPlace(foe.place)?.name ?? 'un lieu saint'}`
  if (foe.victim) return `Raid sur la cité ${of(playerName(foe.victim))} : ${bandLabel(foe.kind, foe.level)}`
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

/** La fin d'une rencontre en pleine carte avec l'armée d'un autre joueur. */
function fieldEnding(report: BattleReport, name: string, length: string): string {
  if (report.war?.missed) return `L’armée ${of(name)} a échappé à la tienne, qui s’est arrêtée là où elle était.`
  const fled = report.rounds.some((round) => round.fled)
  const fallen = foeSolo(report)
    ? report.war?.dragonFell === true
    : report.war
      ? UNIT_IDS.every((id) => report.war!.lost[id] >= report.war!.troops[id])
      : false
  const endings: Record<Outcome, string> = {
    victory: `Victoire en ${length} : l’armée ${of(name)} ${fallen ? 'est tombée' : fled ? 'a fui' : 'a battu en retraite'}.`,
    defeat: `Défaite en ${length} : ton armée est tombée face à celle ${of(name)}.`,
    retreat: report.withdrawn
      ? `Retraite après ${length} : ton armée laisse son chargement à celle ${of(name)}.`
      : `Déroute après ${length} : à bout de moral, ton armée fuit vers la cité et laisse son chargement.`,
    draw: `Après ${length}, aucun camp ne l’emporte : chacun repart de son côté.`,
  }
  return endings[report.outcome]
}

/** La fin d'une bataille contre un autre joueur, vue de ton armée qui l'attaquait ou de ta cité qu'il attaquait. */
function warEnding(report: BattleReport, player: string, count: number, length: string): string {
  // Tout un ralliement attaquait la cité.
  const name = report.siege && (report.war?.armies?.length ?? 0) > 1 ? `${player} et de ses alliés` : player
  if (report.war?.missed) return `La cité ${of(name)} n’était plus là : ton armée rentre sans combattre.`
  if (report.siege) {
    const endings: Record<Outcome, string> = {
      victory: repelled('Attaque repoussée', report, name, length),
      defeat:
        count === 0
          ? `Personne ne défendait la cité : l’armée ${of(name)} l’a pillée sans combat.`
          : `Après ${length}, tes défenseurs sont tombés : l’armée ${of(name)} a pillé la cité.`,
      retreat: `Après ${length}, tes défenseurs se sont retirés.`,
      draw: `Après ${length}, l’armée ${of(name)} renonce et repart sans rien emporter.`,
    }
    return endings[report.outcome]
  }
  const survivors = !wipedOut(report)
  const endings: Record<Outcome, string> = {
    victory:
      count === 0
        ? `Personne ne défendait la cité ${of(name)} : ton armée l’a pillée sans combat.`
        : survivors
          ? `Victoire en ${length} : la cité ${of(name)} est tombée, et ton armée la pille.`
          : soloReport(report)
            ? `Victoire en ${length}, mais ton dragon est tombé : il n’emporte rien.`
            : `Victoire en ${length}, mais aucun de tes soldats n’a survécu pour emporter le pillage.`,
    defeat: `Défaite en ${length} : ton armée est tombée devant la cité ${of(name)}.`,
    retreat: withdrawn(report, length),
    draw: undecided(length),
  }
  return endings[report.outcome]
}

/** L'attaque d'un autre joueur repoussée (« Attaque repoussée », « Poste défendu ») : son armée est tombée, ou elle a fui. */
function repelled(title: string, report: BattleReport, name: string, length: string): string {
  return report.rounds.some((round) => round.fled)
    ? `${title} en ${length} : à bout de moral, l’armée ${of(name)} a fui.`
    : `${title} en ${length} : l’armée ${of(name)} est tombée.`
}

/** Ton armée qui attaquait un autre joueur s'est retirée, ou a fui à bout de moral. */
function withdrawn(report: BattleReport, length: string): string {
  return report.routed
    ? `Après ${length}, à bout de moral, ton armée a fui vers ta cité avec ses survivants.`
    : `Après ${length}, ton armée s’est retirée.`
}

/** Une bataille sans vainqueur. */
function undecided(length: string): string {
  return `Après ${length}, les deux camps se séparent sans vainqueur.`
}

/**
 * La fin d'une bataille pour un poste : vue de ton armée qui attaquait la garnison d'une autre guilde (`foe` : le poste),
 * ou de ton armée qui défendait le poste de la tienne (`report.post`, et l'assaillant, `name`).
 */
function postEnding(report: BattleReport, name: string, count: number, length: string): string {
  const foe = report.foe
  if (foe.type !== 'post') {
    const endings: Record<Outcome, string> = {
      victory: repelled('Poste défendu', report, name, length),
      defeat: `Après ${length}, ton armée est tombée : la garnison n’a pas tenu.`,
      retreat: `Après ${length}, à bout de moral, ton armée a quitté son poste pour rentrer à ta cité.`,
      draw: `Après ${length}, l’armée ${of(name)} renonce : ton armée garde son poste.`,
    }
    return endings[report.outcome]
  }
  const post = postText(foe)
  if (report.war?.missed) return `${postTitle(foe)} n’était plus là (tombé, démoli ou repris) : ton armée attend sur place.`
  const fate = report.fate
  let won: string
  if (foe.post.type === 'place')
    won =
      count === 0
        ? `Personne ne gardait ${post} : ton armée attend devant.`
        : `Victoire en ${length} : la garnison de [${foe.guild.tag}] est chassée ${of(post)}.`
  else {
    const fallen =
      foe.post.kind === 'fort' ? 'Le fort est tombé, et tout le territoire de sa guilde avec lui.' : 'La tour est tombée, avec sa terre.'
    const struck = fate?.fell
      ? fallen
      : fate?.counted
        ? `Le fort est entamé : ${plural(fate.hits ?? 0, 'victoire')} sur ${FORT_HITS}.`
        : `Le fort a déjà cédé une victoire il y a moins de ${formatDuration(FORT_HIT_GAP_SECONDS * 1000)} : il n’est pas entamé davantage.`
    won = count === 0 ? `Personne ne gardait ${post}. ${struck}` : `Victoire en ${length} : sa garnison est vaincue. ${struck}`
  }
  const endings: Record<Outcome, string> = {
    victory: won,
    defeat: `Défaite en ${length} : ton armée est tombée devant la garnison de [${foe.guild.tag}].`,
    retreat: withdrawn(report, length),
    draw: undecided(length),
  }
  return endings[report.outcome]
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
    skill.mark ? 'marqué, il recevra des coups plus forts' : '',
    skill.rally && skill.inspire ? 'son armée reprend courage, et frappe plus fort' : '',
    skill.rally && !skill.inspire ? 'son armée reprend courage' : '',
    skill.inspire && !skill.rally ? 'son armée frappe plus fort' : '',
    skill.shield?.armor ? 'son armée est mieux protégée' : '',
    skill.shield?.dodge ? 'son armée esquive mieux' : '',
    skill.heal ? 'des tombés se relèvent' : '',
    skill.mana ? 'ses lanceurs de sorts retrouvent du mana' : '',
    skill.cost ? 'ses troupes y laissent un peu de leur vie' : '',
  ].filter((text) => text !== '')
  return `${skill.icon} ${hero.name} ${skill.verb}${hit}${effects.length ? ` ; ${effects.join(' ; ')}` : ''}.`
}

/** Le récit d'une bataille, d'après son rapport. */
export function describeBattle(report: BattleReport): BattleStory {
  const { advantages, rounds, ending } = tell(report)
  return {
    advantages,
    rounds: rounds.map(({ title, text }) => ({ title, text: voiced(report, text) })),
    ending: voiced(report, ending),
  }
}

function tell(report: BattleReport): BattleStory {
  const units = UNIT_IDS.filter((id) => report.sent[id] > 0)
  const monsters = (Object.keys(report.enemies) as MonsterId[]).filter((id) => (report.enemies[id] ?? 0) > 0)
  // Pendant un siège, les gardes des Remparts se battent aux côtés des troupes de la cité.
  const siege = report.siege
  let guards = siege?.guards ?? 0
  // Contre un autre joueur (ou la garnison d'un poste) : ses troupes, au lieu de monstres.
  const opponent = report.foe.type === 'player' ? report.foe : null
  const garrison = report.foe.type === 'post' ? report.foe : null
  const war = report.war
  const theirs = war ? UNIT_IDS.filter((id) => war.troops[id] > 0) : []

  // Les forces et faiblesses en jeu dans cette bataille.
  const against = [
    ...monsters.map((id) => ({ name: getMonster(id).name, family: getMonster(id).family })),
    ...theirs.map((id) => ({ name: `${getUnit(id).name} adverses`, family: getUnit(id).family })),
  ]
  const edges: string[] = []
  for (const unit of units) {
    for (const foe of against) {
      const family = getUnit(unit).family
      if (isStrongAgainst(family, foe.family)) edges.push(`tes ${getUnit(unit).name} dominent les ${foe.name}`)
      if (isStrongAgainst(foe.family, family)) edges.push(`les ${foe.name} dominent tes ${getUnit(unit).name}`)
    }
  }
  if (report.dragon) {
    for (const foe of against) {
      if (isStrongAgainst(DRAGON_FAMILY, foe.family)) edges.push(`ton dragon domine les ${foe.name}`)
      if (isStrongAgainst(foe.family, DRAGON_FAMILY)) edges.push(`les ${foe.name} dominent ton dragon`)
    }
  }
  if (guards > 0) {
    for (const foe of against) {
      if (isStrongAgainst(WALL_GUARD.family, foe.family)) edges.push(`les gardes des Remparts dominent les ${foe.name}`)
      if (isStrongAgainst(foe.family, WALL_GUARD.family)) edges.push(`les ${foe.name} dominent les gardes des Remparts`)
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
  const enemyTroops = { ...(war?.troops ?? report.sent) }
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
        return `${monster.icon} ${monster.name} −${monsterCount(id, lost)}${alone ? ` (reste ${monsterCount(id, foes[id] ?? 0)})` : ''}`
      })
    // Les troupes de l'autre joueur abattues.
    for (const id of theirs) {
      const lost = round.enemyTroops?.[id] ?? 0
      if (lost <= 0) continue
      enemyTroops[id] -= lost
      const unit = getUnit(id)
      foeLosses.push(`${unit.icon} ${unit.name} adverses −${lost} (reste ${enemyTroops[id]})`)
    }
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
    const others = garrison ? ['l’autre armée', 'autres armées'] : ['la troupe de monstres', 'troupes de monstres']
    const riposte = round.riposte
      ? `, en ripostant contre ${round.riposte > 1 ? `les ${round.riposte} ${others[1]}` : others[0]} qui ${siege ? 'les' : 'la'} ${round.riposte > 1 ? 'frappent' : 'frappe'} aussi`
      : ''
    // Ceux qui frappent : l'armée ou la cité de l'autre joueur, la garnison d'un poste, ou les monstres.
    const strikers = garrison
      ? round.attackers
        ? `Les ${round.attackers} armées de la garnison infligent`
        : 'La garnison inflige'
      : opponent
        ? siege || report.post || report.field
          ? `L’armée ${of(opponent.name)} inflige`
          : `La cité ${of(opponent.name)} inflige`
        : `${round.attackers ? `Les ${round.attackers} troupes de monstres qui la frappent` : 'Les monstres'} infligent`
    const encircled = round.encircled ? ` Encerclée, ton armée frappe moins fort (−${Math.round(ENCIRCLED_ATTACK_MALUS * 100)} %).` : ''
    const golemFell = round.golemFell ? ' Le Golem de garde se brise.' : ''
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
      ? garrison
        ? round.fled > 1
          ? ` 🏳️ À bout de moral, ${round.fled} armées de la garnison s’enfuient !`
          : ' 🏳️ À bout de moral, une armée de la garnison s’enfuit !'
        : opponent
          ? ` 🏳️ À bout de moral, l’armée ${of(opponent.name)} s’enfuit !`
          : round.fled > 1
            ? ` 🏳️ Démoralisés, ${round.fled} groupes de monstres s’enfuient !`
            : ' 🏳️ Démoralisés, les monstres s’enfuient !'
      : ''
    const routed = round.routed ? ' 🏳️ À bout de moral, ton armée fuit vers la cité.' : ''
    const breath = round.breath
      ? ` 🔥 Le dragon crache un cône de flammes : ${plural(round.breath.foes, 'adversaire')} ${agree(round.breath.foes, 'touché')}, ${formatAmount(round.breath.damage)} dégâts.`
      : ''
    const skill = round.skill && leader ? `${skillText(leader, round.skill)} ` : ''
    const heroFell = round.heroFell && leader ? ` 🤕 ${leader.name} tombe : son armée perd courage.` : ''
    return {
      title: `Manche ${i + 1}`,
      text:
        `${skill}${side} ${formatAmount(round.dealt)} dégâts${flank}${riposte}${dealt}.${frontText}${spellsText(round)}${breath} ` +
        `${strikers} ${formatAmount(round.taken)} dégâts${taken}.${chance}${poisoned}${healing}${encircled}` +
        `${golemFell}${dragonFell}${heroFell}${morale}${fled}${routed}`,
    }
  })

  const count = report.rounds.length
  const length = plural(count, 'manche')
  if (garrison || (opponent && report.post)) return { advantages, rounds, ending: postEnding(report, opponent?.name ?? '', count, length) }
  if (opponent && report.field) return { advantages, rounds, ending: fieldEnding(report, opponent.name, length) }
  if (opponent) return { advantages, rounds, ending: warEnding(report, opponent.name, count, length) }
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
        victory: wipedOut(report)
          ? soloReport(report)
            ? `Victoire en ${length}, mais ton dragon est tombé : il ne rapporte rien.`
            : `Victoire en ${length}, mais aucun de tes soldats n’a survécu pour rapporter le butin.`
          : report.rounds.some((round) => round.fled)
            ? `Victoire en ${length} : démoralisés, les monstres ont fui.`
            : `Victoire en ${length}.`,
        defeat: soloReport(report)
          ? `Défaite en ${length} : ton dragon est tombé, et regagne son aire.`
          : report.dragon
            ? `Défaite en ${length} : ton escorte a été anéantie, et le dragon ne se bat pas sans elle.`
            : `Défaite en ${length} : ton armée a été anéantie.`,
        retreat: report.routed
          ? `Après ${length}, à bout de moral, ton armée a fui vers la cité avec ses survivants.`
          : `Après ${length}, tu as ordonné la retraite.`,
        draw: undecided(length),
      }
  const ending = endings[report.outcome]

  return { advantages, rounds, ending }
}
