// Les nouvelles qui s'annoncent pendant qu'on joue, en bas de la carte : un travail terminé, une bataille contre un autre
// joueur, un rapport d'éclaireur, une pierre de passage gagnée, un lieu saint que la guilde prend ou perd.

import { GEAR_NAMES, TRAVEL_STONE } from '../game/config'
import { getPlace } from '../game/holy'
import { armySize, getBandKind, getBuilding, getTech, getUnit, type GameState } from '../game/rules'
import { buildingNameOf, inWordsOf } from '../game/peoples'
import { agree, of, playerName, plural } from '../game/words'
import { conditionName, damagedOf } from './damage'
import { foeName, reportTitle } from './battleLog'
import { formatAmount, formatDuration, monsterCount, resourcesText } from './format'
import { bandName, comingToHelp, outrunText, rescueText } from './world'
import { foundText, scoutGoalText } from './scouting'

/** Une nouvelle : ce qu'elle dit, et si elle est bonne (le message se cerne d'or, sinon de rouge). */
export interface News {
  text: string
  good: boolean
}

/** Ce qui peut se terminer pendant qu'on joue, et ce qu'on en dit alors. */
function worksOf(state: GameState): { key: string; endsAt: number; done: string }[] {
  const list: { key: string; endsAt: number; done: string }[] = []
  for (const works of state.constructions) {
    const building = getBuilding(works.building)
    list.push({
      key: `build-${building.id}-${works.targetLevel}`,
      endsAt: works.endsAt,
      done: `🔨 ${buildingNameOf(state.race, building.id)} : niveau ${works.targetLevel} terminé`,
    })
  }
  if (state.research) {
    const tech = getTech(state.research.tech)
    list.push({
      key: `research-${tech.id}-${state.research.targetLevel}`,
      endsAt: state.research.endsAt,
      done: `📜 ${tech.name}${tech.maxLevel > 1 ? ` : niveau ${state.research.targetLevel}` : ''} trouvé`,
    })
  }
  for (const training of state.trainings) {
    const unit = getUnit(training.unit)
    list.push({
      key: `train-${unit.id}-${training.endsAt}`,
      endsAt: training.endsAt,
      done: `⚔️ ${inWordsOf(state.race, unit.name)} : +${formatAmount(training.count)}`,
    })
  }
  if (state.crafting) {
    const { family, piece, targetLevel, endsAt } = state.crafting
    list.push({
      key: `craft-${family}-${piece}-${targetLevel}`,
      endsAt,
      done: `⚒️ ${GEAR_NAMES[family][piece].name} : niveau ${targetLevel} forgé`,
    })
  }
  for (const { id, repair } of damagedOf(state, state.updatedAt)) {
    const endsAt = repair && state.conditions[id]?.repair?.endsAt
    if (endsAt) list.push({ key: `repair-${id}-${endsAt}`, endsAt, done: `🧱 ${conditionName(state.race, id)} : réparation terminée` })
  }
  return list
}

/**
 * Combien de blessés vient de guérir l'hôpital, une fois la guérison finie (sinon 0). Avec les soins automatiques, on
 * attend le dernier : faute de ressources, ils s'arrêtent et reprennent souvent.
 */
function curedBetween(before: GameState, state: GameState): number {
  if (!before.healing || state.healing?.startedAt === before.healing.startedAt) return 0
  if (state.autoHealing.on && armySize(state.wounded) > 0) return 0
  return before.healing.healed + Math.max(0, state.stats.healed - before.stats.healed)
}

/** Ce qui s'est passé d'un état de la partie au suivant, dans l'ordre où on l'annonce. */
export function newsBetween(before: GameState, state: GameState): News[] {
  const news: News[] = []
  // Un travail qui se termine pendant qu'on joue s'annonce : « 🔨 Ferme : niveau 3 terminé ».
  const left = new Set(worksOf(state).map((work) => work.key))
  const done = worksOf(before)
    .filter((work) => !left.has(work.key) && work.endsAt <= state.updatedAt)
    .map((work) => work.done)
  const cured = curedBetween(before, state)
  if (cured > 0) done.push(`🩹 ${plural(cured, 'blessé')} ${agree(cured, 'guéri')}`)
  if (done.length) news.push({ text: done.join(' · '), good: true })
  // Des bandes partent aider les leurs contre une de tes armées : il est encore temps de réagir.
  const coming = state.bands.filter(
    (band) => comingToHelp(state, band) && before.bands.find((old) => old.id === band.id)?.chase?.help !== band.chase?.help,
  )
  if (coming.length)
    news.push({
      text: `📯 Renforts ennemis : ${coming.map(bandName).join(', ')} ${coming.length > 1 ? 'accourent' : 'accourt'} !`,
      good: false,
    })
  // Un autre joueur est arrivé avant une de tes armées sur son gisement.
  for (const army of state.armies) {
    const old = before.armies.find((one) => one.id === army.id)
    if (army.outrun && army.outrun.at !== old?.outrun?.at) news.push({ text: `⛏️ ${outrunText(army.outrun)}`, good: false })
  }
  // Un campement levé, ses blessés soignés (ou ses réserves épuisées).
  for (const army of state.armies) {
    if (army.status !== 'idle' || !before.armies.find((one) => one.id === army.id)?.rest) continue
    const hurt = armySize(army.wounded)
    const rest = hurt > 0 ? ` : il lui reste ${plural(hurt, 'blessé')}` : ' : plus aucun blessé'
    news.push({ text: `🏕️ Ton armée a levé son campement${rest}`, good: true })
  }
  // Une bataille contre un autre joueur, jouée par le serveur : son issue s'annonce.
  const since = before.reports[0]?.at ?? -Infinity
  const wars = state.reports.filter((r) => r.at > since && (r.foe.type === 'player' || r.foe.type === 'post')).slice(0, 2)
  for (const report of wars) {
    const name = report.foe.type === 'player' ? playerName(report.foe) : foeName(report.foe)
    news.push({
      text: `${report.post ? '🛡️' : '⚔️'} ${reportTitle(report)} : ${name.replace(/^⚔️ /, '')}`,
      good: report.outcome === 'victory',
    })
  }
  // Un raid que la guilde a arrêté en chemin.
  const last = before.rescues[0]?.at ?? -Infinity
  for (const rescue of state.rescues.filter((one) => one.at > last).slice(0, 2)) news.push({ text: `🤝 ${rescueText(rescue)}`, good: true })
  // Un convoi de la guilde : il part, puis il arrive.
  for (const convoy of state.convoys) {
    const old = before.convoys.find((one) => one.id === convoy.id && one.sentAt === convoy.sentAt)
    if (old?.arrived === false && convoy.arrived) {
      news.push({ text: `🐎 Le convoi ${of(convoy.from)} est arrivé : ${resourcesText(convoy.resources)}`, good: true })
    } else if (!old && !convoy.arrived) {
      const left = formatDuration(Math.max(0, convoy.arriveAt - state.updatedAt))
      news.push({ text: `🐎 ${convoy.from} t’envoie un convoi : ${resourcesText(convoy.resources)}, dans ${left}`, good: true })
    }
  }
  // Un rapport d'éclaireur : ce qu'il a vu, ou un espion repéré dans la cité.
  const seen = before.scoutReports[0]?.at ?? -Infinity
  const scouting = state.scoutReports.filter((r) => r.at > seen).slice(0, 2)
  for (const report of scouting) {
    if (report.kind === 'spied') news.push({ text: `🔍 Un éclaireur ${of(playerName(report.spy))} a espionné ta cité.`, good: false })
    else if (report.target.type !== 'point')
      news.push({ text: `🔍 Rapport d’éclaireur : ${scoutGoalText(report.target, report.place)}`, good: true })
    else
      news.push({
        text: `🔭 La brume se lève : ${scoutGoalText(report.target, report.place)}${foundText(report) ? ` · ${foundText(report)}` : ''}`,
        good: true,
      })
  }
  // Un boss entre au carnet, ou on apprend ses forces.
  for (const note of state.bossNotes) {
    const old = before.bossNotes.find((other) => other.id === note.id)
    const { name } = getBandKind(note.kind)
    if (note.gone) continue
    if (note.life !== null && (!old || old.life === null)) {
      news.push({
        text: `💀 ${name} : ${monsterCount(note.kind, note.life)} de vie. Ses forces sont dans ton carnet (Rapports, Boss).`,
        good: true,
      })
    } else if (!old) news.push({ text: `💀 ${note.by ?? 'Tu'} ${note.by ? 'a' : 'as'} découvert une créature : ${name} !`, good: true })
  }
  // Une pierre de passage gagnée (un objectif, un palier, un camp vaincu) s'annonce aussi.
  const found = state.travelStones - before.travelStones
  if (found > 0)
    news.push({
      text: `${TRAVEL_STONE.icon} ${found > 1 ? `${found} ${TRAVEL_STONE.plural.toLowerCase()}` : `Une ${TRAVEL_STONE.name.toLowerCase()}`} !`,
      good: true,
    })
  // Un lieu saint pris ou perdu par la guilde (le même membre, toujours dans la même guilde).
  if (before.guild && state.guild) {
    const had = before.guild.places ?? []
    const has = state.guild.places ?? []
    const taken = has.filter((id) => !had.includes(id)).map((id) => getPlace(id)?.name)
    const lost = had.filter((id) => !has.includes(id)).map((id) => getPlace(id)?.name)
    if (taken.length) news.push({ text: `🏛️ Ta guilde prend un lieu saint : ${taken.join(', ')} !`, good: true })
    else if (lost.length) news.push({ text: `Ta guilde a perdu un lieu saint : ${lost.join(', ')}.`, good: false })
  }
  return news
}
