// Les éclaireurs, en mots : ce qu'ils vont voir, où ils en sont, et ce qu'ils ont vu (les rapports d'éclaireurs).

import { DRAGON_NATURES, FORT_HITS, type Point } from '../game/config'
import { ENCAMPMENTS, regionAt } from '../game/geography'
import { getPlace } from '../game/holy'
import {
  getBandKind,
  getHeroDef,
  postText,
  type Scout,
  type ScoutReport,
  type ScoutTarget,
  type SpiedArmy,
  type SpiedPower,
  type SpyResult,
} from '../game/rules'
import { of, playerName, plural } from '../game/words'
import { monsterCount, formatAmount, formatArmy, formatDuration, resourcesText } from './format'

/** Ce que va voir un éclaireur : une région (« Forêt des Murmures »), « la cité de Morgane [LYS] », « la tour de [LYS] ». */
export function scoutGoalText(target: ScoutTarget, place: Point): string {
  if (target.type === 'player') return `la cité ${of(playerName(target))}`
  if (target.type === 'post') return postText(target)
  return regionAt(place).region.name
}

/** Où en est un éclaireur : en route, sur place à attendre ce qu'il a vu (le serveur va l'écrire), ou sur le retour. */
export function scoutStatus(scout: Scout, now: number): string {
  if (now < scout.arriveAt) return `arrive dans ${formatDuration(scout.arriveAt - now)}`
  if (!scout.arrived) return 'arrivé, il regarde…'
  return `rentre dans ${formatDuration(Math.max(0, scout.returnAt - now))}`
}

/** La puissance vue dans une cité, et ce qui la compose : « ⚡ Puissance dans la cité : 1 250 (bâtiments et recherches 800 · troupes 450). » */
function powerLine(power: SpiedPower): string {
  const parts: [string, number][] = [
    ['bâtiments et recherches', power.city],
    ['troupes', power.troops],
    ['équipement des troupes', power.gear],
    ['héros', power.heroes],
    ['dragon', power.dragon],
  ]
  const total = parts.reduce((sum, [, points]) => sum + points, 0)
  const detail = parts.flatMap(([name, points]) => (points > 0 ? [`${name} ${formatAmount(points)}`] : []))
  return `⚡ Puissance dans la cité : ${formatAmount(total)} (${detail.join(' · ')}).`
}

/** La puissance de toute une garnison, quand elle compte plusieurs armées ; '' sinon, ou pour un vieux rapport. */
function garrisonPower(armies: SpiedArmy[]): string {
  if (armies.length < 2 || armies.some((army) => army.power === undefined)) return ''
  return `⚡ Puissance de la garnison : ${formatAmount(armies.reduce((sum, army) => sum + army.power!, 0))}.`
}

/** Ce qu'a vu un éclaireur en espionnant, ligne par ligne (`at` : l'heure où il l'a vu). */
export function spyLines(result: SpyResult, at: number): string[] {
  if (result.type === 'missed') return ['Il n’a trouvé personne : la cité avait changé de place, ou le poste était tombé.']
  if (result.type === 'post') {
    const lines =
      result.armies.length === 0
        ? ['Personne ne le garde.']
        : [
            `Sa garnison : ${plural(result.armies.length, 'armée')}.`,
            ...result.armies.map((army) => {
              const hero = army.hero ? ` + ${getHeroDef(army.hero).icon} ${getHeroDef(army.hero).name}` : ''
              const power = army.power === undefined ? '' : ` · ⚡ ${formatAmount(army.power)}`
              return `${playerName(army.player)} : ${formatArmy(army.troops) || 'personne'}${hero}${army.dragon ? ' + 🐉 son dragon' : ''}${power}`
            }),
            garrisonPower(result.armies),
          ]
    if (result.hits !== null) {
      lines.push(
        result.hits > 0
          ? `Le fort a déjà cédé ${plural(result.hits, 'victoire')} sur ${FORT_HITS}.`
          : `Le fort est intact : il tombe à la ${FORT_HITS}e victoire.`,
      )
    }
    return lines.filter(Boolean)
  }
  const nature = result.dragon?.nature ? DRAGON_NATURES.find((def) => def.id === result.dragon?.nature) : undefined
  return [
    `Château niveau ${result.castle}.`,
    result.power ? powerLine(result.power) : '',
    `Troupes dans la cité : ${formatArmy(result.troops) || 'aucune'}.`,
    result.wounded > 0 ? `Blessés à l’Hôpital : ${formatAmount(result.wounded)}.` : '',
    result.walls > 0 ? `Remparts niveau ${result.walls} : ${result.guards} gardes.` : 'Pas de Remparts.',
    result.golem ? '🗿 Un Golem de garde se tient aux portes : il se battra avec les défenseurs.' : '',
    result.condition
      ? `État : ${result.walls > 0 ? `murs à ${Math.ceil(result.condition.walls)} %, ` : ''}garnison à ${Math.ceil(result.condition.garrison)} %.`
      : '',
    result.dragon
      ? `🐉 Son dragon${nature ? ` (${nature.name})` : ''}, niveau ${result.dragon.level}, est dans son aire.`
      : 'Aucun dragon pour la défendre.',
    result.armiesOut > 0
      ? `${plural(result.armiesOut, 'armée')} dehors${result.power ? ' : sa puissance totale reste inconnue' : ''}.`
      : 'Toutes ses armées sont rentrées.',
    `À piller (si une armée victorieuse pouvait tout porter) : ${resourcesText(result.plunder) || 'rien'}.`,
    result.shieldUntil > at ? `Elle était à l’abri des attaques encore ${formatDuration(result.shieldUntil - at)}.` : '',
  ].filter(Boolean)
}

/** Ce qu'une exploration a fait sortir de la brume : les lieux saints, les grands campements, et les boss qu'il a étudiés. */
export function foundText(report: Extract<ScoutReport, { kind: 'scout' }>): string {
  const places = report.found.places.map((id) => {
    const place = getPlace(id)
    return place ? `${place.icon} ${place.name}` : ''
  })
  const camps = report.found.encampments.map((id) => {
    const def = ENCAMPMENTS.find((camp) => camp.id === id)
    return def ? `⛺ ${def.name}` : ''
  })
  const bosses = (report.bosses ?? []).map(({ kind, life }) => `💀 ${getBandKind(kind).name} (${monsterCount(kind, life)} de vie)`)
  return [...places, ...camps, ...bosses].filter(Boolean).join(' · ')
}

/** Le dernier rapport d'un éclaireur sur cette cible (une cité, par son compte ; ou un poste), s'il y en a un. */
export function lastSpyReport(
  reports: ScoutReport[],
  matches: (target: ScoutTarget) => boolean,
): Extract<ScoutReport, { kind: 'scout' }> | null {
  for (const report of reports) {
    if (report.kind === 'scout' && report.result && matches(report.target)) return report
  }
  return null
}
