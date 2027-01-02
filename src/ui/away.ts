// Le résumé « Bon retour » : ce qui s'est passé pendant que le joueur n'était pas là.

import { FORT_HITS, GEAR_NAMES, GUILD_TECHS, RESOURCE_IDS, TRAVEL_STONE, type Resources } from '../game/config'
import {
  armySize,
  carePause,
  soloDragon,
  currentQuest,
  dragonLevel,
  dragonNature,
  emptyResources,
  getCampKind,
  getHeroDef,
  getRarity,
  getSpell,
  getTech,
  getUnit,
  itemName,
  postText,
  questDone,
  siegeOf,
  type BattleReport,
  type GameState,
} from '../game/rules'
import { getPlace } from '../game/holy'
import { OUTCOME_NAMES, bandLabel, foeName, foesName, wipedOut } from './battleLog'
import { buildingNameOf, inWordsOf } from '../game/peoples'
import { agree, of, playerName, plural } from '../game/words'
import { rewardTitle } from './events'
import { formatAmount, resourcesText } from './format'
import { conditionName, damagedOf, damageText } from './damage'
import { onCity } from './duels'
import { placeBonusText } from './holy'
import { dragonOfNature, outrunText, playersText, rescueText } from './world'
import { foundText, scoutGoalText } from './scouting'

// En dessous d'une minute d'absence, pas de résumé.
const AWAY_REPORT_MIN_MS = 60 * 1000

// Au-delà de ce nombre de récompenses d'événements, le résumé les compte au lieu de les citer.
const AWAY_REWARDS_LISTED = 4

export interface AwayReport {
  duration: number
  gains: Resources
  events: string[]
}

/** Compare la partie laissée par le joueur (`before`) à la partie d'aujourd'hui (`after`). */
export function makeAwayReport(before: GameState, after: GameState): AwayReport | null {
  const duration = after.updatedAt - before.updatedAt
  if (duration < AWAY_REPORT_MIN_MS) return null

  const gains = emptyResources()
  for (const id of RESOURCE_IDS) gains[id] = after.resources[id] - before.resources[id]

  const events: string[] = []
  for (const works of before.constructions) {
    const finished = !after.constructions.some((c) => c.building === works.building && c.startedAt === works.startedAt)
    if (finished) events.push(`${buildingNameOf(after.race, works.building)} : le niveau ${works.targetLevel} est terminé.`)
  }
  const research = before.research
  if (research && !after.research) {
    events.push(`Recherche terminée : ${getTech(research.tech).name}, niveau ${research.targetLevel}.`)
  }
  for (const training of before.trainings) {
    const finished = !after.trainings.some((t) => t.unit === training.unit && t.startedAt === training.startedAt)
    if (finished) events.push(`Entraînement terminé : ${inWordsOf(after.race, getUnit(training.unit).name)} +${training.count}.`)
  }
  const crafting = before.crafting
  if (crafting && after.crafting?.startedAt !== crafting.startedAt) {
    events.push(
      `${inWordsOf(after.race, 'La Forge')} a fini : ${GEAR_NAMES[crafting.family][crafting.piece].name}, niveau ${crafting.targetLevel}.`,
    )
  }
  // Les soins finis à l'hôpital.
  const cured = after.stats.healed - before.stats.healed
  if (cured > 0) events.push(`Soins terminés : ${formatAmount(cured)} blessé${cured > 1 ? 's ont' : ' a'} rejoint la garnison.`)
  for (const report of after.reports.filter((r) => r.at > before.updatedAt).reverse()) {
    // Une bataille pour un poste : ton armée contre la garnison d'une autre guilde, ou ta garnison attaquée.
    if (report.foe.type === 'post' || (report.foe.type === 'player' && report.post)) {
      events.push(postWarText(report))
      continue
    }
    // Une rencontre en pleine carte avec l'armée d'un autre joueur.
    if (report.foe.type === 'player' && report.field) {
      events.push(fieldText(report, playerName(report.foe)))
      continue
    }
    // Une bataille contre un autre joueur : sa cité attaquée par une de tes armées, ou ta cité attaquée.
    if (report.foe.type === 'player') {
      events.push(warText(report, playerName(report.foe)))
      continue
    }
    if (report.siege) {
      events.push(
        siegeText(report) + (report.comrades ? ` ${playersText(report.comrades)} t’${report.comrades.length > 1 ? 'ont' : 'a'} aidé.` : ''),
      )
      continue
    }
    if (report.foe.type === 'trap') {
      events.push(trapText(report))
      continue
    }
    const ambush = report.ambush ? ' (embuscade)' : ''
    // À bout de moral, l'armée a fui : elle rentre avec ses survivants.
    if (report.routed) {
      events.push(`Déroute contre : ${foesName(report)}${ambush}. À bout de moral, ton armée a fui vers la cité.`)
      continue
    }
    events.push(`${OUTCOME_NAMES[report.outcome]} contre : ${foesName(report)}${ambush}.`)
  }
  // Ce que les assauts ont abîmé, et où en est la cité.
  const worn = after.reports.filter((report) => report.at > before.updatedAt && report.siege?.damage?.length)
  if (worn.length > 0) {
    const left = damagedOf(after, after.updatedAt).map((one) => `${conditionName(after.race, one.id)} à ${one.percent} %`)
    const done = worn.length === 1 ? ` (${damageText(after.race, worn[0].siege?.damage)})` : ''
    events.push(
      `🧱 ${worn.length > 1 ? `${worn.length} assauts ont` : 'Un assaut a'} abîmé ta cité${done}${left.length ? `. Il reste à réparer : ${left.join(', ')}` : ''}.`,
    )
  }
  // Les réparations payées, finies pendant l'absence.
  for (const one of damagedOf(before, before.updatedAt)) {
    const until = before.conditions[one.id]?.repair?.endsAt
    if (one.repair && until !== undefined && until <= after.updatedAt) {
      events.push(`🧱 Réparation terminée : ${conditionName(after.race, one.id)}.`)
    }
  }
  // Une garnison rappelée : son poste est tombé, a été démoli ou repris, ou tu as quitté ta guilde.
  for (const army of before.armies) {
    const was = army.post
    const now = after.armies.find((a) => a.id === army.id)
    if (was && now && now.post === null && was.leaveAt !== null) {
      events.push(`🛡️ Ta garnison a quitté son poste (${postText(was)}) : il est perdu pour ta guilde. Ton armée rentre.`)
    }
  }
  for (const army of before.armies) {
    if (after.armies.some((a) => a.id === army.id)) continue
    // Anéantie (même dans une victoire, ou par un piège), l'armée n'est pas rentrée : son rapport le dit.
    const wiped = after.reports.some((r) => r.army === army.id && wipedOut(r))
    if (!wiped) {
      events.push(
        soloDragon(army)
          ? '🐉 Ton dragon est rentré à la cité, avec ce qu’il portait.'
          : 'Une de tes armées est rentrée à la cité, avec ce qu’elle portait.',
      )
    }
  }
  // Les blessés de ces combats, qui attendent à l'hôpital.
  const waiting = armySize(after.wounded)
  const pause = carePause(after)
  const wait = `${formatAmount(waiting)} blessé${waiting > 1 ? 's attendent' : ' attend'} ${inWordsOf(after.race, 'à l’Hôpital')}`
  if (pause) events.push(`🩹 Soins automatiques en pause : ${pause.reason.charAt(0).toLowerCase()}${pause.reason.slice(1)}. ${wait}.`)
  else if (after.autoHealing.on && waiting > 0) events.push(`${wait} qu’un lit se libère : les soins automatiques continuent.`)
  else if (waiting > armySize(before.wounded)) {
    events.push(`${wait} : soigne-les pour qu’ils reprennent du service.`)
  }
  // Ceux d'une armée entièrement vaincue, encore en chemin.
  const carried = after.stretchers.reduce((sum, group) => sum + armySize(group.troops), 0)
  if (carried > 0) events.push(inWordsOf(after.race, `🩹 On ramène ${plural(carried, 'blessé')} à l’Hôpital.`))
  for (const hero of after.heroes) {
    const was = before.heroes.find((h) => h.id === hero.id)
    if (was && hero.level > was.level) {
      events.push(`${getHeroDef(hero.id).name} atteint le niveau ${hero.level} : des points à placer.`)
    }
  }
  // Les objets trouvés par tes armées (et la cité), envoyés au coffre.
  const found = after.reports.filter((report) => report.at > before.updatedAt).flatMap((report) => report.items ?? [])
  if (found.length > 0) {
    const names = found.map((item) => `${itemName(item)} (${getRarity(item.rarity).name.toLowerCase()})`)
    events.push(`🎁 ${agree(found.length, 'Trouvé')}, au coffre : ${names.join(', ')}.`)
  }
  // Les pierres de passage gagnées (sur un camp ou un chef vaincu, à un palier, avec un objectif).
  const stones = after.travelStones - before.travelStones
  if (stones > 0) {
    events.push(
      `${TRAVEL_STONE.icon} ${stones > 1 ? `${stones} ${TRAVEL_STONE.plural.toLowerCase()} gagnées` : `Une ${TRAVEL_STONE.name.toLowerCase()} gagnée`} : de quoi rejoindre le territoire de ta guilde.`,
    )
  }
  // Le dragon : il est né, ou il a grandi.
  if (before.dragon?.stage !== 'grown' && after.dragon?.stage === 'grown') {
    const nature = dragonNature(after)
    events.push(`Ton dragon est né${nature ? ` : un ${dragonOfNature(nature)} ${nature.icon}` : ''} ! Il t’attend dans son aire.`)
  } else if (dragonLevel(after) > dragonLevel(before)) {
    events.push(`Ton dragon atteint le niveau ${dragonLevel(after)}.`)
  }
  // Les sorts : ceux qui ont pris fin, et les défenses qui ont veillé sur la cité pendant l'absence.
  for (const active of before.spells) {
    const spell = getSpell(active.spell)
    const ended = !after.spells.some((s) => s.spell === active.spell)
    if (spell.absence) events.push(`${spell.name} a veillé sur la cité pendant ton absence${ended ? ', puis a pris fin' : ''}.`)
    else if (ended) events.push(`Le sort ${spell.name} a pris fin.`)
  }
  // Les récompenses des événements (paliers, contrats, grand assaut), déjà dans les réserves.
  const rewards = after.eventRewards.filter((reward) => reward.at > before.updatedAt).reverse()
  if (rewards.length > AWAY_REWARDS_LISTED) {
    events.push(`${rewards.length} récompenses d’événements reçues : la page Événements les détaille.`)
  } else {
    for (const reward of rewards) events.push(`${rewardTitle(reward)} : ${resourcesText(reward.resources)}.`)
  }
  // La guilde : une demande d'entrée acceptée, un départ (une exclusion, une dissolution), une recherche finie.
  const wasIn = before.guild
  const isIn = after.guild
  if (!wasIn && isIn) events.push('Te voici dans une guilde : ta demande d’entrée a été acceptée.')
  else if (wasIn && !isIn) events.push('Tu ne fais plus partie de ta guilde.')
  else if (wasIn && isIn) {
    for (const tech of GUILD_TECHS) {
      const level = isIn.techs[tech.id] ?? 0
      if (level > (wasIn.techs[tech.id] ?? 0)) events.push(`Recherche de guilde terminée : ${tech.name}, niveau ${level}.`)
    }
    // Les lieux saints que la guilde a pris, ou perdus, pendant l'absence.
    const had = wasIn.places ?? []
    const has = isIn.places ?? []
    for (const id of has.filter((place) => !had.includes(place))) {
      const place = getPlace(id)
      if (place) events.push(`🏛️ Ta guilde a pris un lieu saint : ${place.name} (${placeBonusText(place)}).`)
    }
    for (const id of had.filter((place) => !has.includes(place))) {
      const place = getPlace(id)
      if (place) events.push(`Ta guilde a perdu un lieu saint : ${place.name}.`)
    }
  }
  // Les rapports d'éclaireurs : ce qu'ils ont vu, ce que leurs explorations ont découvert, et les espions repérés.
  const seenScouts = before.scoutReports[0]?.at ?? -Infinity
  for (const report of after.scoutReports.filter((entry) => entry.at > seenScouts).reverse()) {
    if (report.kind === 'spied') {
      events.push(`🔍 Un éclaireur ${of(playerName(report.spy))} a espionné ta cité.`)
    } else if (report.target.type !== 'point') {
      events.push(
        `🔍 Ton éclaireur a espionné ${scoutGoalText(report.target, report.place)} : son rapport t’attend (Rapports, Éclaireurs).`,
      )
    } else {
      const found = foundText(report)
      events.push(
        `🔭 Ton éclaireur a exploré un coin de la région ${scoutGoalText(report.target, report.place)}${found ? `, et découvert : ${found}` : ''}.`,
      )
    }
  }
  // Un gisement qu'un autre joueur a pris avant une armée.
  for (const army of after.armies) {
    const old = before.armies.find((one) => one.id === army.id)
    if (army.outrun && army.outrun.at !== old?.outrun?.at) events.push(`⛏️ ${outrunText(army.outrun)}`)
  }
  // Un objectif atteint pendant l'absence : sa récompense attend en haut de l'écran.
  const quest = currentQuest(after)
  if (quest && questDone(after, quest) && !questDone(before, quest)) {
    events.push(
      `Objectif atteint : ${inWordsOf(after.race, quest.name)}. Touche l’objectif, en haut de l’écran, pour recevoir ta récompense.`,
    )
  }
  // Les raids que la guilde a arrêtés sans toi.
  for (const rescue of after.rescues.filter((one) => one.at > before.updatedAt).reverse()) events.push(`🤝 ${rescueText(rescue)}.`)
  // Les convois de la guilde, arrivés ou en route.
  for (const convoy of after.convoys) {
    const old = before.convoys.find((one) => one.id === convoy.id && one.sentAt === convoy.sentAt)
    if (convoy.arrived && !old?.arrived) events.push(`🐎 Un convoi ${of(convoy.from)} est arrivé : ${resourcesText(convoy.resources)}.`)
    else if (!convoy.arrived) events.push(`🐎 Un convoi ${of(convoy.from)} est en route : ${resourcesText(convoy.resources)}.`)
  }
  const fresh = after.bands.filter((band) => !before.bands.some((b) => b.id === band.id))
  // (En ligne, les monstres sont à tous, comme les gisements, et reviennent d'eux-mêmes : rien à annoncer.)
  const newBands = after.commonMonsters ? 0 : fresh.filter((band) => !band.raid).length
  if (newBands === 1) events.push('Une nouvelle bande de monstres rôde aux alentours.')
  if (newBands > 1) events.push(`${newBands} nouvelles bandes de monstres rôdent aux alentours.`)
  // L'armée d'un autre joueur en marche sur la cité.
  for (const attack of after.incoming.filter((entry) => entry.result === null)) {
    const goal = onCity(attack) ? 'marche sur ta cité' : 'poursuit une de tes armées'
    const who = attack.rally ? 'Le ralliement' : attack.dragon ? 'Le dragon' : 'L’armée'
    events.push(`⚔️ ${who} ${of(playerName(attack.attacker))} ${goal} !`)
  }
  // Un raid encore en route : le joueur a peut-être le temps de l'arrêter.
  if (siegeOf(after)) events.push('En ce moment, un raid assiège ta cité !')
  else if (after.bands.some((band) => band.raid && !band.victim)) events.push('Un raid de monstres marche sur ta cité !')
  const newNodes = after.commonNodes ? 0 : after.nodes.filter((node) => !before.nodes.some((n) => n.id === node.id)).length
  if (newNodes === 1) events.push('Un nouveau gisement de ressources est apparu.')
  if (newNodes > 1) events.push(`${newNodes} nouveaux gisements de ressources sont apparus.`)
  // Les camps qui se sont installés : on les nomme (il en vient peu).
  const newCamps = after.commonMonsters ? [] : after.camps.filter((camp) => !before.camps.some((c) => c.id === camp.id))
  if (newCamps.length > 0) {
    const names = newCamps.map((camp) => getCampKind(camp.kind).name).join(', ')
    events.push(
      newCamps.length === 1 ? `Un camp de monstres s’est installé : ${names}.` : `Des camps de monstres se sont installés : ${names}.`,
    )
  }
  return { duration, gains, events }
}

/** Une bataille contre un autre joueur, en une phrase : vue de ton armée qui attaquait, ou de ta cité attaquée. */
function warText(report: BattleReport, attacker: string): string {
  // Tout un ralliement attaquait la cité.
  const name = report.siege && (report.war?.armies?.length ?? 0) > 1 ? `Le ralliement ${of(attacker)}` : attacker
  const city = `la cité ${of(name)}`
  if (report.war?.missed) return `⚔️ Ton armée n’a pas trouvé ${city} : elle rentre sans combattre.`
  if (report.siege) {
    if (report.outcome === 'victory') return `⚔️ ${name} a attaqué ta cité : attaque repoussée !`
    if (report.outcome === 'defeat') {
      const plunder = resourcesText(report.siege.plunder)
      return `⚔️ ${name} a pillé ta cité${plunder ? ` : son armée a emporté ${plunder}` : ''}. Elle est à l’abri des attaques un moment.`
    }
    return `⚔️ ${name} a attaqué ta cité, sans vainqueur.`
  }
  if (report.outcome === 'victory') {
    const plunder = resourcesText(report.loot)
    return `⚔️ Victoire contre ${city}${plunder ? ` : ton armée rapporte ${plunder}` : ''}.`
  }
  if (report.routed) return `⚔️ Déroute devant ${city} : à bout de moral, ton armée a fui.`
  return `⚔️ ${OUTCOME_NAMES[report.outcome]} devant ${city}.`
}

/** Une rencontre en pleine carte, en une phrase : ton armée en poursuivait une autre, ou a été attaquée. */
function fieldText(report: BattleReport, name: string): string {
  if (report.war?.missed) return `⚔️ L’armée ${of(name)} a échappé à la tienne, qui s’est arrêtée en chemin.`
  const start = report.field === 'attack' ? `Ton armée a attaqué celle ${of(name)}` : `${name} a attaqué une de tes armées`
  const taken = resourcesText(report.loot)
  const endings: Record<BattleReport['outcome'], string> = {
    victory: `victoire${taken ? `, et elle lui prend ${taken}` : ''} !`,
    defeat: 'elle est tombée, avec ce qu’elle portait.',
    retreat: report.withdrawn ? 'elle a battu en retraite, sans son chargement.' : 'à bout de moral, elle a fui, sans son chargement.',
    draw: 'sans vainqueur.',
  }
  return `⚔️ ${start} : ${endings[report.outcome]}`
}

/** Une bataille pour un poste, en une phrase : vue de ton armée qui attaquait sa garnison, ou de ta garnison attaquée. */
function postWarText(report: BattleReport): string {
  const foe = report.foe
  if (foe.type === 'player') {
    const name = playerName(foe)
    const post = report.post ? postText(report.post) : 'ton poste'
    if (report.outcome === 'victory') return `🛡️ ${name} a attaqué ${post} : ta garnison a repoussé son armée !`
    if (report.routed || report.outcome === 'retreat') return `🛡️ ${name} a attaqué ${post} : à bout de moral, ta garnison a fui.`
    if (report.outcome === 'defeat') return `🛡️ ${name} a vaincu ta garnison : ${post}.`
    return `🛡️ ${name} a attaqué ${post}, sans vainqueur.`
  }
  if (foe.type !== 'post') return ''
  const post = postText(foe)
  if (report.war?.missed) return `⚔️ Ton armée n’a pas trouvé ${post} : il était tombé, démoli ou repris.`
  if (report.outcome === 'victory') {
    const fate = report.fate
    if (foe.post.type === 'place') return `⚔️ Ton armée a chassé la garnison de [${foe.guild.tag}] : ${post}.`
    if (fate?.fell)
      return `⚔️ Ton armée a abattu ${post}${foe.post.kind === 'fort' ? ', et tout le territoire de sa guilde avec lui' : ''} !`
    return fate?.counted
      ? `⚔️ Ton armée a entamé ${post} : ${plural(fate.hits ?? 0, 'victoire')} sur ${FORT_HITS}.`
      : `⚔️ Victoire devant ${post}.`
  }
  if (report.routed) return `⚔️ Déroute devant ${post} : à bout de moral, ton armée a fui.`
  return `⚔️ ${OUTCOME_NAMES[report.outcome]} devant ${post}.`
}

/** Une armée tombée dans un piège du grand campement. */
function trapText(report: BattleReport): string {
  const lost = armySize(report.lost)
  const what =
    lost >= armySize(report.sent) ? 'toute l’armée est tombée' : `${formatAmount(lost)} ${agree(lost, 'troupe')} ${agree(lost, 'perdue')}`
  return `Une de tes armées est tombée dans un piège du grand campement : ${what}.`
}

/** Ce qui s'est passé aux portes de la cité, face à un raid ou à plusieurs. */
function siegeText(report: BattleReport): string {
  const raids = report.foes.length > 0 ? report.foes : [report.foe]
  const name = raids.map((foe) => (foe.type === 'band' ? bandLabel(foe.kind, foe.level) : foeName(foe))).join(', ')
  const several = raids.length > 1
  if (report.outcome === 'victory') return `${several ? 'Raids repoussés' : 'Raid repoussé'} aux portes de la cité : ${name}.`
  if (report.outcome === 'defeat') {
    const taken = resourcesText(report.siege?.plunder ?? {})
    const carried = taken ? ` ${several ? 'Ils ont' : 'Il a'} emporté ${taken}.` : ''
    return `${several ? 'Des raids ont' : 'Un raid a'} pillé ta cité : ${name}.${carried}`
  }
  return `${several ? 'Des raids ont' : 'Un raid a'} renoncé à prendre ta cité : ${name}.`
}
