// Les monstres communs à tous les joueurs, en ligne : les bandes, les camps et les grands campements (chaque cité garde
// ses raids). Comme pour les gisements (commons.ts), un numéro dit tout d'un monstre tel qu'il arrive : sa place, et
// combien de fois elle a servi. Tant que personne n'y touche, chaque partie le calcule donc pareil, sa ronde comprise.
//
// Une bande qui poursuit une armée, ou un adversaire qui se bat, vit dans la partie de ce joueur ; les autres le voient
// « occupé » (`taken`). Plusieurs joueurs peuvent combattre le même : chacun joue sa bataille dans sa partie, contre sa
// copie du monstre, et le serveur dit à chacune les coups que portent les autres (`Comrades`). Ses coups à lui se
// partagent entre tous ceux qui l'entourent, et son butin d'après ce que chacun lui a pris.
//
// Le serveur (server/monsters.ts) écrit d'avance dans chaque partie ce qui change autour de ses armées, à son heure
// (`monsterNews`) : rejouée plus tard, une absence donne le même résultat.
//
// Les raids restent à la cité qu'ils visent, et vivent dans la partie de son joueur ; les autres les voient marcher sur
// elle et l'assiéger (`Band.victim`, sous un numéro à part : raidNumber), et les membres de sa guilde peuvent les
// combattre, en chemin ou à ses portes, comme n'importe quel monstre commun.

import {
  BAND_KINDS,
  CAMP_RESPAWN_SECONDS,
  COMMON_BAND_CALM_SECONDS,
  INVASION_SHARE,
  MAX_RESCUES,
  MONSTER_COUNT_SCALE,
  type CampId,
  type EncampmentId,
} from './config.ts'
import { chance } from './chance.ts'
import { invasionAt } from './events.ts'
import { bossesAt, bossLairsAt, bossTrail, campKindAt, commonCampAt, commonLairsAt, ENCAMPMENTS, levelAround } from './geography.ts'
import type {
  Band,
  BandInvasion,
  Battle,
  Camp,
  FoeFighter,
  GameState,
  MonsterChanges,
  MonsterNews,
  Monsters,
  Rescue,
  WarPlayer,
} from './state.ts'
import { bossOf, getBand, SECOND } from './basics.ts'
import { noteBosses, withBossNews } from './bossNotes.ts'
import { bandGrowth, bandMonsters, bandTierLevel, campGrowth, patrolOf, trailLength, updateBand } from './monsters.ts'
import { campNumber, newBand, removeBand } from './spawns.ts'
import {
  assaultReward,
  bandFighting,
  bandRef,
  campRef,
  CITY_REF,
  closeBattle,
  fearless,
  foeSurvivors,
  isBrood,
  leave,
  moraleAfter,
  retarget,
  settleRound,
} from './melee.ts'

// --- Les numéros ---

/** Combien de fois une place peut servir avant que les numéros ne se mélangent. */
const RETURNS = 1e9
// Les places : d'abord celles des bandes, puis celles des camps, puis celles des bandes des grands campements, et celles des boss.
const BANDS = 1
const CAMPS = 1e5
const CHIEFS = 2e5
const BOSS_SPOTS = 3e5
/** Après elles, une « place » par joueur : celle des raids qui visent sa cité. */
const RAIDS = 1e6
/** Le numéro de place de chaque grand campement avance de tant ; et chaque repeuplement compte pour tant de retours. */
const CHIEFS_EACH = 100
const LIVES = 10

/** Une place de monstres, telle que son numéro la dit. */
export type Lair =
  | { type: 'band'; block: number }
  | { type: 'camp'; block: number }
  | { type: 'chief'; encampment: number; index: number }
  | { type: 'boss'; block: number }
  | { type: 'raid'; account: number }

export function lairOf(spot: number): Lair {
  if (spot >= RAIDS) return { type: 'raid', account: spot - RAIDS }
  if (spot >= BOSS_SPOTS) return { type: 'boss', block: spot - BOSS_SPOTS }
  if (spot >= CHIEFS) return { type: 'chief', encampment: Math.floor((spot - CHIEFS) / CHIEFS_EACH), index: (spot - CHIEFS) % CHIEFS_EACH }
  if (spot >= CAMPS) return { type: 'camp', block: spot - CAMPS }
  return { type: 'band', block: spot - BANDS }
}

export const bandSpot = (block: number) => BANDS + block
export const campSpot = (block: number) => CAMPS + block
export const bossSpot = (block: number) => BOSS_SPOTS + block
export const chiefSpot = (encampment: number, index: number) => CHIEFS + encampment * CHIEFS_EACH + index

/** Le numéro, chez les autres joueurs, du raid `band` de la partie de ce joueur. */
export const raidNumber = (account: number, band: number) => monsterId(RAIDS + account, band)

/** Le joueur que vise le raid de ce numéro, et son numéro dans sa partie ; null si ce n'est pas celui d'un raid. */
export function raidOf(id: number): { account: number; band: number } | null {
  const { spot, times } = monsterOf(id)
  return spot >= RAIDS ? { account: spot - RAIDS, band: times } : null
}

export function monsterId(spot: number, times: number): number {
  return spot * RETURNS + times
}

export function monsterOf(id: number): { spot: number; times: number } {
  return { spot: Math.floor(id / RETURNS), times: id % RETURNS }
}

/** Ce numéro est-il celui d'un monstre commun ? (Ceux d'une partie, des raids par exemple, sont bien plus petits.) */
export const isCommonMonster = (id: number) => id >= RETURNS

/** Le nom, dans une mêlée, du monstre commun de ce numéro. */
export function monsterRef(id: number): string {
  return lairOf(monsterOf(id).spot).type === 'camp' ? campRef(`camp-${id}`) : bandRef(id)
}

// --- Les grands campements : tous se repeuplent à des heures connues d'avance ---

const CYCLE = CAMP_RESPAWN_SECONDS * SECOND
/** Chacun à son tour, pour que tous ne se repeuplent pas à la même heure. */
const shiftOf = (encampment: number) => Math.floor((encampment * CYCLE) / ENCAMPMENTS.length)

/** Le repeuplement en cours de ce grand campement : son rang, son heure, et celle du suivant. */
export function encampmentCycle(encampment: number, now: number): { times: number; since: number; resetAt: number } {
  const rank = Math.floor((now - shiftOf(encampment)) / CYCLE)
  const since = rank * CYCLE + shiftOf(encampment)
  return { times: rank * LIVES, since, resetAt: since + CYCLE }
}

/** Le gardien d'un grand campement peut-il encore revenir avant le prochain repeuplement ? */
export const canReturn = (times: number) => times % LIVES < LIVES - 1

// --- Chaque monstre, tel qu'il arrive ---

const fresh = new Map<string, Band | null>()

/** L'invasion en cours à cette heure. (Le serveur la demande pour des centaines de bandes à la fois.) */
let invasionNow: { now: number; invasion: ReturnType<typeof invasionAt> } | null = null
function currentInvasion(now: number) {
  if (invasionNow?.now !== now) invasionNow = { now, invasion: invasionAt(now) }
  return invasionNow.invasion
}

/**
 * La bande commune de ce numéro, au complet et sur sa ronde à l'heure `now` ; null si sa place n'existe pas. `bornAt` :
 * quand elle est arrivée, pour remplacer une bande vaincue (null : elle est là depuis toujours).
 */
export function commonBand(id: number, now: number, bornAt: number | null = null): Band | null {
  const { spot, times } = monsterOf(id)
  const lair = lairOf(spot)
  if (lair.type === 'camp' || lair.type === 'raid') return null
  const invasion = lair.type === 'band' ? currentInvasion(now) : null
  const key = `${id}:${invasion?.id ?? ''}:${bornAt ?? ''}`
  let band = fresh.get(key)
  if (band === undefined) {
    band =
      lair.type === 'chief'
        ? chief(id, lair.encampment, lair.index)
        : lair.type === 'boss'
          ? bossAt(id, times, lair.block)
          : patrol(id, spot, times, lair.block, invasion, bornAt)
    // (La carte en a quelques milliers : on n'en garde que le plus utile.)
    if (fresh.size > 20_000) fresh.clear()
    fresh.set(key, band)
  }
  return band
}

function chief(id: number, encampment: number, index: number): Band | null {
  const camp = ENCAMPMENTS[encampment]
  const def = camp?.bands[index]
  if (!def) return null
  return {
    ...newBand(id, def.kind, def.level, def.home, bandMonsters(def.kind, def.level), MONSTER_COUNT_SCALE, 0),
    encampment: camp.id,
    still: def.still,
  }
}

/** Le boss de ce carré : l'un de ceux qui vivent sur la terre où il s'installe, à une autre place chaque fois qu'il revient. */
function bossAt(id: number, times: number, block: number): Band | null {
  const lairs = bossLairsAt(block)
  // (D'une place d'où il peut rôder : pas coincé entre deux cités, ou au pied d'une montagne. Un carré qui n'en a pas n'a pas de boss.)
  const drawn = Math.floor(chance('boss', block, times, 'place') * lairs.length)
  const turned = [...lairs.slice(drawn), ...lairs.slice(0, drawn)]
  const home = turned.find((place) => bossTrail(place).length >= 8)
  if (!home) return null
  const kinds = bossesAt(home)
  const kind = kinds[Math.floor(chance('boss', block, times, 'sorte') * kinds.length)]
  const phase = chance('boss', block, times, 'chemin') * trailLength(home)
  return { ...newBand(id, kind, bossOf(kind)!.level, home, bandMonsters(kind, 1), 1, 0), phase }
}

function patrol(
  id: number,
  spot: number,
  times: number,
  block: number,
  invasion: ReturnType<typeof invasionAt>,
  bornAt: number | null,
): Band | null {
  const lairs = commonLairsAt(block)
  if (lairs.length === 0) return null
  const draw = (what: string) => chance('bande', spot, times, what)
  const home = lairs[Math.floor(draw('repaire') * lairs.length)]
  const seen = levelAround(home, draw('niveau'))
  const { tier, level } = bandTierLevel(seen)
  const kinds = BAND_KINDS.filter((kind) => kind.tier === tier && kind.minLevel <= level)
  let pool = kinds
  // Pendant une invasion, une part des bandes sont des envahisseurs, d'une sorte de son thème s'il y en a à ce palier.
  let invader: BandInvasion | null = null
  if (invasion && chance('envahisseur', invasion.id, id) < INVASION_SHARE) {
    const themed = kinds.filter((kind) => invasion.theme.kinds.includes(kind.id))
    if (themed.length > 0) pool = themed
    invader = { id: invasion.id, theme: invasion.theme.id, endsAt: invasion.endsAt }
  }
  const kind = pool[Math.floor(draw('sorte') * pool.length)].id
  return {
    ...newBand(id, kind, level, home, bandMonsters(kind, level), bandGrowth(seen), 0),
    phase: draw('ronde') * patrolOf(home).length,
    direction: draw('sens') < 0.5 ? 1 : -1,
    invasion: invader,
    regroupUntil: bornAt === null ? null : bornAt + COMMON_BAND_CALM_SECONDS * SECOND,
  }
}

/** Le camp commun de ce numéro ; null si sa place n'existe pas. Sa sorte change chaque fois qu'il revient. */
export function commonCamp(id: number): Camp | null {
  const { spot, times } = monsterOf(id)
  const lair = lairOf(spot)
  const position = lair.type === 'camp' ? commonCampAt(lair.block) : null
  if (!position) return null
  const kind = campKindAt(position, chance('camp', spot, times))
  return { id: `camp-${id}`, kind, position, growth: campGrowth(kind) }
}

// --- La copie qu'en garde une partie ---

/**
 * Les bandes et les camps de cette partie s'effacent (sauf les raids), pour laisser la place à ceux de tous. Les batailles
 * contre eux cessent sans vainqueur ; les clefs des grands campements ne servent plus.
 */
export function joinCommonMonsters(state: GameState, at = state.updatedAt): GameState {
  let next = state
  const isRaid = (foe: FoeFighter) => foe.band !== null && state.bands.some((band) => band.id === foe.band && band.raid)
  for (const battle of state.battles) {
    if (battle.foes.every((foe) => isRaid(foe) || foe.foe.type === 'place')) continue
    if (battle.allies.some((ally) => ally.ref === CITY_REF)) {
      // Un siège continue, sans les bandes qui s'y étaient mêlées.
      const left: Battle = { ...battle, foes: battle.foes.filter(isRaid) }
      next = retarget({ ...next, battles: next.battles.map((other) => (other.id === battle.id ? left : other)) }, battle.id, at)
      continue
    }
    for (const ally of battle.allies) next = leave(next, battle.id, ally.ref, at, 'draw')
    next = closeBattle(next, battle.id, at)
  }
  return {
    ...next,
    bands: next.bands.filter((band) => band.raid),
    camps: [],
    encampments: {},
    armies: next.armies.map((army) => ({ ...army, keys: [], escaped: [] })),
    nextBandAt: null,
    nextCampAt: null,
    commonMonstersAt: state.commonMonstersAt ?? at,
    commonMonsters: true,
    monsterNews: [],
    felled: [],
  }
}

/** Cette bande vit-elle dans cette partie : se bat-elle contre ses armées, les poursuit-elle, ou en revient-elle ? */
export function holdsBand(state: GameState, band: Band): boolean {
  return !band.taken && (band.chase !== null || bandFighting(state, band.id))
}

/** Un camp que combattent ses armées en ce moment. */
export function holdsCamp(state: GameState, id: CampId): boolean {
  return state.battles.some((battle) => battle.foes.some((foe) => foe.camp === id))
}

/** La partie, avec ces changements. Une bataille en cours n'est touchée que par les coups des autres (`blows`). */
export function withMonsterChanges(state: GameState, changes: MonsterChanges, at = state.updatedAt): GameState {
  const gone = new Set(changes.gone)
  for (const id of state.felled) gone.add(id)
  const isNew = (id: number) => !gone.has(id)
  const bands = new Map(changes.bands.filter((band) => isNew(band.id)).map((band) => [band.id, band]))
  const camps = new Map(changes.camps.filter((camp) => isNew(campNumber(camp.id))).map((camp) => [camp.id, camp]))
  const kept = state.bands.flatMap((band) => {
    const fresh = bands.get(band.id)
    bands.delete(band.id)
    if (bandFighting(state, band.id)) return [band]
    return fresh ? [fresh] : gone.has(band.id) ? [] : [band]
  })
  const keptCamps = state.camps.flatMap((camp) => {
    const fresh = camps.get(camp.id)
    camps.delete(camp.id)
    return fresh ? [fresh] : gone.has(campNumber(camp.id)) && !holdsCamp(state, camp.id) ? [] : [camp]
  })
  let next: GameState = { ...state, bands: [...kept, ...bands.values()], camps: [...keptCamps, ...camps.values()] }
  // Un grand campement repeuplé : sa porte s'est refermée, et la clef qu'on portait ne vaut plus rien.
  for (const [id, camp] of Object.entries(changes.encampments) as [EncampmentId, NonNullable<GameState['encampments'][EncampmentId]>][]) {
    const before = next.encampments[id]
    if (before && before.resetAt !== camp.resetAt) {
      next = { ...next, armies: next.armies.map((army) => ({ ...army, keys: army.keys.filter((key) => key !== id) })) }
    }
    next = { ...next, encampments: { ...next.encampments, [id]: camp } }
  }
  for (const blow of changes.blows) next = takeBlows(next, blow, at)
  // Tes raids, que ta guilde combat en chemin : arrêtés un moment, ou vaincus.
  for (const raid of changes.raids ?? []) if (!bandFighting(next, raid.id)) next = updateBand(next, raid)
  for (const { band, by } of changes.rescued ?? []) next = rescued(next, band, by, at)
  for (const id of changes.left ?? []) next = raidLeaves(next, id, at)
  if (changes.bosses) next = withBossNews(next, changes.bosses)
  return noteBosses(next, changes.bands, at)
}

/** Des membres de la guilde ont vaincu ce raid sans toi : il est repoussé, comme si tu l'avais fait (son butin est à eux). */
function rescued(state: GameState, id: number, by: WarPlayer[], at: number): GameState {
  const band = getBand(state, id)
  if (!band || bandFighting(state, id)) return state
  const rescue: Rescue = { at, kind: band.kind, level: band.level, assault: band.assault, by }
  const next: GameState = {
    ...removeBand(state, id, at),
    stats: { ...state.stats, raidsRepelled: state.stats.raidsRepelled + 1 },
    rescues: [rescue, ...state.rescues].slice(0, MAX_RESCUES),
  }
  return band.assault ? assaultReward(next, at) : next
}

/** Le raid d'un autre que combattaient tes armées s'en va, la cité pillée : elles cessent le combat, sans vainqueur. */
function raidLeaves(state: GameState, id: number, at: number): GameState {
  const battle = state.battles.find((other) => other.foes.some((foe) => foe.band === id))
  let next = state
  if (battle && battle.foes.length > 1) {
    const rest: Battle = { ...battle, foes: battle.foes.filter((foe) => foe.band !== id) }
    next = retarget({ ...next, battles: next.battles.map((other) => (other.id === battle.id ? rest : other)) }, battle.id, at)
  } else if (battle) {
    for (const ally of battle.allies) next = leave(next, battle.id, ally.ref, at, 'draw')
    next = closeBattle(next, battle.id, at)
  }
  return { ...next, bands: next.bands.filter((band) => band.id !== id) }
}

/** La partie, avec les monstres communs tels que le serveur les connaît en ce moment (`view` : tous ceux que voit le joueur). */
export function withCommonMonsters(state: GameState, view: MonsterChanges): GameState {
  const joined = state.commonMonsters ? state : joinCommonMonsters(state)
  const seen = new Set([...(view.own ?? []), ...view.bands.map((band) => band.id), ...view.camps.map((camp) => campNumber(camp.id))])
  const gone = [
    ...joined.bands.filter((band) => (!band.raid || band.victim) && !holdsBand(joined, band)).map((band) => band.id),
    ...joined.camps.map((camp) => campNumber(camp.id)),
  ].filter((id) => !seen.has(id))
  return withMonsterChanges(joined, { ...view, gone: [...view.gone, ...gone] })
}

/** La partie, prévenue de ce qui arrivera aux monstres communs (écrit par le serveur ; voir monsterNewsArrives). */
export function withMonsterNews(state: GameState, news: MonsterNews): GameState {
  return { ...state, monsterNews: [...state.monsterNews, news] }
}

/** À son heure, la première des nouvelles. */
export function monsterNewsArrives(state: GameState): GameState {
  const [news, ...monsterNews] = state.monsterNews
  return withMonsterChanges({ ...state, monsterNews }, news, news.at)
}

/**
 * D'autres joueurs frappent, chacun dans sa partie, un adversaire que tes armées combattent : il perd ce qu'ils lui ont pris
 * depuis la dernière fois (`dealt` compte tout depuis le début), et son moral baisse d'autant. Tombé (ou en fuite, `over`),
 * il quitte aussitôt la mêlée, vaincu pour toi aussi.
 */
function takeBlows(state: GameState, blow: MonsterChanges['blows'][number], at: number): GameState {
  const battle = state.battles.find((other) => other.foes.some((foe) => foe.ref === blow.ref))
  const foe = battle?.foes.find((other) => other.ref === blow.ref)
  if (!battle || !foe) return state
  const known = foe.comrades?.dealt ?? {}
  const dealt: Monsters = { ...known }
  const health: Monsters = { ...foe.health }
  let lost = 0
  for (const id of Object.keys(foe.enemies) as (keyof Monsters)[]) {
    // (Les petits d'un boss ne viennent que dans la partie de celui qui le combat : chacun a les siens.)
    if (!blow.over && isBrood(foe, id)) continue
    const before = known[id] ?? 0
    const more = Math.max(0, (blow.dealt[id] ?? 0) - before)
    const bite = Math.min(health[id] ?? 0, more)
    dealt[id] = before + more
    health[id] = blow.over ? 0 : (health[id] ?? 0) - bite
    lost += bite
  }
  const { armies, presence, players } = blow
  const struck: FoeFighter = { ...foe, health, comrades: { dealt, armies, presence, players } }
  // (À bout de moral, il fuira à la fin de la manche suivante.)
  if (lost > 0 && !fearless(state, struck)) struck.morale = Math.max(1, moraleAfter(foe.morale, lost / foe.start, false, false))
  const met = battle.comrades ?? []
  const comrades = [...met, ...players.filter((player) => !met.some((other) => other.account === player.account))]
  const next: GameState = {
    ...state,
    battles: state.battles.map((other) =>
      other.id === battle.id
        ? { ...battle, ...(comrades.length > 0 && { comrades }), foes: battle.foes.map((one) => (one.ref === foe.ref ? struck : one)) }
        : other,
    ),
  }
  const fallen = Object.values(foeSurvivors(struck)).every((count) => !count)
  return fallen ? settleRound(next, battle.id, at) : next
}
