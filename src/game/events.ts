// Le calendrier des événements, commun à tous les joueurs : tout se calcule à partir de l'heure (en
// millisecondes, temps universel), sans hasard ni état. Le serveur et le navigateur trouvent donc le
// même calendrier, et une partie qui avance d'un coup vit les mêmes événements que seconde par seconde.

import {
  ASSAULT_HOUR,
  ASSAULT_WEEKDAY,
  CHALLENGE_DAYS,
  CHALLENGE_THEMES,
  CONTRACTS_PER_DAY,
  CONTRACT_DAYS,
  EVENT_EPOCH,
  FESTIVALS,
  INVASION_THEMES,
  LUNAR_NEW_YEAR,
  type ActivityId,
  type ChallengeThemeDef,
  type FestivalDef,
  type FestivalId,
  type InvasionThemeDef,
} from './config.ts'

export const DAY = 24 * 60 * 60 * 1000
const HOUR = 60 * 60 * 1000

/** Le jour (UTC) d'une heure : le nombre de jours depuis le 1er janvier 1970. */
export function dayOf(time: number): number {
  return Math.floor(time / DAY)
}

/** Le jour de la semaine d'un jour : 0 le dimanche, 6 le samedi (le 1er janvier 1970 était un jeudi). */
function weekday(day: number): number {
  return (((day + 4) % 7) + 7) % 7
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m
}

// --- Les défis à paliers ---

/** Un défi : son thème, et ses heures de début et de fin. Une fête a aussi le sien (`festival`). */
export interface ChallengeInstance {
  /** Son nom dans la partie : « defi-112 », ou « fete-pumpkins-2026 ». */
  id: string
  theme: ChallengeThemeDef
  festival: FestivalDef | null
  startsAt: number
  endsAt: number
}

/** Le défi de la période (hors fête) à cette heure : ils durent CHALLENGE_DAYS jours, et leurs thèmes tournent. */
export function challengeAt(time: number): ChallengeInstance {
  const length = CHALLENGE_DAYS * DAY
  const index = Math.floor((time - EVENT_EPOCH) / length)
  const startsAt = EVENT_EPOCH + index * length
  return {
    id: `defi-${index}`,
    theme: CHALLENGE_THEMES[mod(index, CHALLENGE_THEMES.length)],
    festival: null,
    startsAt,
    endsAt: startsAt + length,
  }
}

/** Le défi de la fête en cours à cette heure, s'il y en a une. */
export function festivalChallengeAt(time: number): ChallengeInstance | null {
  const festival = festivalAt(time)
  if (!festival) return null
  return {
    id: `fete-${festival.def.id}-${new Date(festival.startsAt).getUTCFullYear()}`,
    theme: getTheme(festival.def.theme),
    festival: festival.def,
    startsAt: festival.startsAt,
    endsAt: festival.endsAt,
  }
}

/** Les défis en cours à cette heure : celui de la période, et celui de la fête, s'il y en a une. */
export function challengesAt(time: number): ChallengeInstance[] {
  const festival = festivalChallengeAt(time)
  return festival ? [challengeAt(time), festival] : [challengeAt(time)]
}

export function getTheme(id: ActivityId): ChallengeThemeDef {
  return CHALLENGE_THEMES.find((theme) => theme.id === id)!
}

// --- Les fêtes ---

/** Une fête de l'année : laquelle, et ses heures de début et de fin. */
export interface FestivalInstance {
  def: FestivalDef
  startsAt: number
  endsAt: number
}

function getFestival(id: FestivalId): FestivalDef {
  return FESTIVALS.find((festival) => festival.id === id)!
}

/** Le dimanche de Pâques d'une année (l'algorithme de Meeus, Jones et Butcher), à minuit UTC. */
export function easter(year: number): number {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return Date.UTC(year, month - 1, day)
}

/** Les fêtes d'une année, dans l'ordre (les Feux de l'Hiver finissent l'année suivante). */
export function festivalsOf(year: number): FestivalInstance[] {
  const at = (month: number, day: number) => Date.UTC(year, month - 1, day)
  const list: FestivalInstance[] = []
  const lunar = LUNAR_NEW_YEAR[year]
  if (lunar) {
    const start = at(lunar[0], lunar[1])
    list.push({ def: getFestival('lanterns'), startsAt: start, endsAt: start + 7 * DAY })
  }
  const sunday = easter(year)
  list.push({ def: getFestival('eggs'), startsAt: sunday - 2 * DAY, endsAt: sunday + 2 * DAY })
  list.push({ def: getFestival('saintJean'), startsAt: at(6, 20), endsAt: at(6, 27) })
  list.push({ def: getFestival('harvest'), startsAt: at(9, 20), endsAt: at(9, 28) })
  list.push({ def: getFestival('pumpkins'), startsAt: at(10, 25), endsAt: at(11, 2) })
  list.push({ def: getFestival('winter'), startsAt: at(12, 20), endsAt: Date.UTC(year + 1, 0, 4) })
  return list
}

/** La fête en cours à cette heure, ou null. */
export function festivalAt(time: number): FestivalInstance | null {
  const year = new Date(time).getUTCFullYear()
  for (const festival of [...festivalsOf(year - 1), ...festivalsOf(year)]) {
    if (festival.startsAt <= time && time < festival.endsAt) return festival
  }
  return null
}

/** La prochaine fête qui commence après cette heure. */
export function nextFestival(time: number): FestivalInstance {
  const year = new Date(time).getUTCFullYear()
  return [...festivalsOf(year), ...festivalsOf(year + 1)].find((festival) => festival.startsAt > time)!
}

// --- Les contrats du jour ---

/** Un nombre au hasard, mais toujours le même pour un même nombre (une graine). */
function hash01(seed: number): number {
  let t = (seed * 0x9e3779b1 + 0x6d2b79f5) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Les sortes des contrats d'un jour (les mêmes pour tous) : CONTRACTS_PER_DAY sortes différentes. */
export function contractsOf(day: number): ActivityId[] {
  const kinds = CHALLENGE_THEMES.map((theme) => theme.id)
  // Un mélange, toujours le même pour un même jour.
  const order = kinds.map((kind, i) => ({ kind, key: hash01(day * 31 + i) })).sort((a, b) => a.key - b.key)
  return order.slice(0, CONTRACTS_PER_DAY).map((entry) => entry.kind)
}

/** Les jours dont les contrats sont encore ouverts à cette heure, du plus ancien au plus récent. */
export function openContractDays(time: number): number[] {
  const today = dayOf(time)
  return Array.from({ length: CONTRACT_DAYS }, (_, i) => today - CONTRACT_DAYS + 1 + i)
}

// --- Les invasions de monstres ---

/** Une invasion : son thème, et ses heures de début et de fin. */
export interface InvasionInstance {
  id: string
  theme: InvasionThemeDef
  startsAt: number
  endsAt: number
}

/** Le thème d'une invasion, d'après son identifiant : celui d'un week-end, ou celui d'une fête. */
export function getInvasionTheme(id: InvasionThemeDef['id']): InvasionThemeDef {
  const weekly = INVASION_THEMES.find((theme) => theme.id === id)
  if (weekly) return weekly
  return festivalInvasion(getFestival(id as FestivalId))
}

/** Le thème de l'invasion d'une fête : ses couleurs, et (pour les Citrouilles) les morts-vivants. */
function festivalInvasion(festival: FestivalDef): InvasionThemeDef {
  const undead = INVASION_THEMES.find((theme) => theme.id === 'undead')!
  return { id: festival.id, name: festival.name, icon: festival.icon, kinds: festival.id === 'pumpkins' ? undead.kinds : [] }
}

/** L'invasion du week-end qui contient ce jour (du samedi au lundi, minuit UTC), ou null en semaine. */
function weekendAt(time: number): InvasionInstance | null {
  const day = dayOf(time)
  const saturday = day - mod(weekday(day) - 6, 7)
  if (day - saturday >= 2) return null
  const week = Math.floor((saturday * DAY - EVENT_EPOCH) / (7 * DAY))
  return {
    id: `invasion-${week}`,
    theme: INVASION_THEMES[mod(week, INVASION_THEMES.length)],
    startsAt: saturday * DAY,
    endsAt: (saturday + 2) * DAY,
  }
}

/** L'invasion en cours à cette heure : celle de la fête s'il y en a une, sinon celle du week-end, ou null. */
export function invasionAt(time: number): InvasionInstance | null {
  const festival = festivalAt(time)
  if (festival) {
    return {
      id: `invasion-${festival.def.id}-${new Date(festival.startsAt).getUTCFullYear()}`,
      theme: festivalInvasion(festival.def),
      startsAt: festival.startsAt,
      endsAt: festival.endsAt,
    }
  }
  return weekendAt(time)
}

/** La prochaine invasion qui commence après cette heure (celle d'un week-end ou d'une fête). */
export function nextInvasion(time: number): InvasionInstance {
  const current = invasionAt(time)
  let probe = current ? current.endsAt : time
  for (let i = 0; i < 60; i++) {
    const found = invasionAt(probe)
    if (found && found.startsAt >= time && found.id !== current?.id) return found
    // Le prochain minuit, ou le début de la prochaine fête s'il vient avant.
    probe = Math.min((dayOf(probe) + 1) * DAY, nextFestival(probe).startsAt)
  }
  throw new Error('Aucune invasion dans les deux mois')
}

// --- Le grand assaut ---

/** L'heure du prochain grand assaut, strictement après cette heure : un samedi à ASSAULT_HOUR h UTC. */
export function assaultAfter(time: number): number {
  const day = dayOf(time)
  // En huit jours, on trouve toujours un samedi dont l'heure de l'assaut n'est pas passée.
  for (let i = 0; ; i++) {
    const candidate = day + i
    const at = candidate * DAY + ASSAULT_HOUR * HOUR
    if (weekday(candidate) === ASSAULT_WEEKDAY && at > time) return at
  }
}
