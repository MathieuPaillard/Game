import {
  ATTRIBUTES,
  BOSS_PARTS,
  type AttributeId,
  RESOURCES,
  RESOURCE_IDS,
  TRAVEL_STONE,
  UNIT_IDS,
  type Army,
  type MonsterId,
  type Resources,
} from '../game/config'
import { bossOf, getMonster, getUnit } from '../game/rules'

const exact = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 })

/** 12345.6 → « 12 345 ». Arrondi vers le bas : on n'affiche que ce qu'on possède vraiment. */
export function formatAmount(value: number): string {
  return exact.format(Math.floor(value))
}

/**
 * Comme formatAmount, mais abrégé au-delà de 100 000 (« 123,4 k ») pour tenir dans la barre. Arrondi vers le bas lui
 * aussi, au dixième de ce qu'il montre (de millier, de million…) : 123 456 s'écrit « 123,4 k », pas « 123,5 k ».
 */
export function formatShort(value: number): string {
  if (value < 100_000) return formatAmount(value)
  // Le dixième de l'unité montrée : 100 pour les milliers (« k »), 100 000 pour les millions (« M »)…
  let step = 100
  while (value >= step * 10_000) step *= 1000
  return compact.format(Math.floor(value / step) * step)
}

/** Un débit par heure, avec son signe : « +1 800/h » ou « −120/h ». */
export function formatRate(perHour: number): string {
  const rounded = Math.round(perHour)
  return `${rounded < 0 ? '−' : '+'}${formatShort(Math.abs(rounded))}/h`
}

/** Des ressources en quelques mots : « 🌾 1 200 · 🪵 900 » (vide s'il n'y en a pas). */
export function resourcesText(resources: Partial<Resources>, stones = 0): string {
  return [
    ...RESOURCE_IDS.filter((id) => (resources[id] ?? 0) >= 1).map((id) => `${RESOURCES[id].icon} ${formatAmount(resources[id] ?? 0)}`),
    // Des pierres de passage, avec la récompense : « 🌀 1 ».
    ...(stones > 0 ? [`${TRAVEL_STONE.icon} ${stones}`] : []),
  ].join(' · ')
}

/** Une armée en texte : « 🛡️ Guerriers 12 · 🏹 Archers 3 ». */
export function formatArmy(army: Army): string {
  return UNIT_IDS.filter((id) => army[id] > 0)
    .map((id) => `${getUnit(id).icon} ${getUnit(id).name} ${army[id]}`)
    .join(' · ')
}

/** Combien de ces monstres, en texte : « 12 », ou pour un boss, la part de sa vie, « 63 % ». */
export function monsterCount(id: MonsterId, count: number): string {
  return bossOf(id) ? `${Math.round((count / BOSS_PARTS) * 100)} %` : String(count)
}

/** Des monstres en texte : « 🐺 Loups 12 · 👺 Gobelins 3 ». */
export function formatMonsters(monsters: Partial<Record<MonsterId, number>>): string {
  return (Object.entries(monsters) as [MonsterId, number][])
    .filter(([, count]) => count > 0)
    .map(([id, count]) => `${getMonster(id).icon} ${getMonster(id).name} ${monsterCount(id, count)}`)
    .join(' · ')
}

/** Temps écoulé depuis un événement : « à l’instant », « il y a 5 min », « il y a 2 h »… */
export function formatAgo(ms: number): string {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return 'à l’instant'
  if (minutes < 60) return `il y a ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `il y a ${hours} h`
  return `il y a ${Math.floor(hours / 24)} j`
}

/** « 3 j 4 h » : une durée d'au moins un jour, en jours et en heures. */
function days(total: number): string {
  const count = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  return hours ? `${count} j ${hours} h` : `${count} j`
}

/** Une durée découpée en heures, minutes et secondes. */
function clockParts(total: number) {
  return { hours: Math.floor(total / 3600), minutes: Math.floor((total % 3600) / 60), seconds: total % 60 }
}

/** Deux chiffres au moins : 5 → « 05 ». */
const twoDigits = (value: number) => String(value).padStart(2, '0')

/** Un compte à rebours court, pour les petites étiquettes : 75 000 ms → « 1:15 », 2 heures → « 2 h 00 », 3 jours → « 3 j ». */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  if (total >= 86400) return days(total)
  const { hours, minutes, seconds } = clockParts(total)
  if (hours > 0) return `${hours} h ${twoDigits(minutes)}`
  return `${minutes}:${twoDigits(seconds)}`
}

/** 75 000 ms → « 1 min 15 s » ; les longues durées en jours et en heures : « 9 j 3 h ». */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  if (total >= 86400) return days(total)
  const { hours, minutes, seconds } = clockParts(total)
  if (hours > 0) return minutes ? `${hours} h ${twoDigits(minutes)} min` : `${hours} h`
  if (minutes > 0) return seconds ? `${minutes} min ${twoDigits(seconds)} s` : `${minutes} min`
  return `${seconds} s`
}

/** Des points d'attributs, en texte : « +2 Force, +2 Vigueur ». */
export function attributesText(points: Partial<Record<AttributeId, number>>): string {
  return ATTRIBUTES.filter(({ id }) => points[id])
    .map(({ id, name }) => `+${points[id]} ${name}`)
    .join(', ')
}
