// Les monstres communs à tous les joueurs : le serveur sait lesquels sont là, lesquels sont vaincus, et qui a affaire à
// qui. Les règles sont dans src/game/commonMonsters.ts. Un monstre est soit libre (sa ronde se calcule, ou son état est en
// base s'il a changé), soit tenu par une partie ou plusieurs, qui le font vivre : elles le poursuivent ou le combattent.
// - `report` lit une partie à l'heure : ce qu'elle a vaincu, les monstres qu'elle tient, les coups qu'elle leur porte ;
// - `view` donne tout ce que voit un joueur, et `newsFor` ce que sa partie ne sait pas encore autour de ses armées.
//
// Qui tient quoi n'est pas enregistré : au redémarrage, les parties le redisent d'elles-mêmes (le cœur les fait vivre).
// Deux parties peuvent prendre la même bande à la même seconde : si l'une se bat, c'est elle qui la garde, sinon la
// première ; l'autre apprend que la bande est occupée, et sa poursuite cesse. Si les deux se battent, c'est une bataille à
// deux joueurs, comme si l'un avait rejoint l'autre.
//
// Les raids, eux, vivent dans la partie du joueur qu'ils visent (`raids`, relevés à chaque lecture de sa partie) : les
// autres les voient, et les membres de sa guilde peuvent les combattre. Ce qui en change pour lui est écrit dans sa partie
// comme le reste : arrêté en chemin, reparti, ou vaincu sans lui.

import {
  BOSS_HEAL_HOURS,
  BOSS_NOTE_STEP,
  COMMON_BAND_CITY_CLEAR,
  COMMON_BAND_HEAL_SECONDS,
  COMMON_BAND_RETURN_SECONDS,
  COMMON_CAMP_RETURN_SECONDS,
  COMMON_MONSTERS_ARMY_RADIUS,
  COMMON_MONSTERS_CITY_RADIUS,
  SCOUT_EXPLORE_RADIUS,
  type BossId,
  type EncampmentId,
  type MonsterId,
  type Point,
} from '../src/game/config.ts'
import { isExplored } from '../src/game/fog.ts'
import { bandBlocksNear, bossBlocksNear, campBlocksNear, ENCAMPMENTS, levelOf, regionAt } from '../src/game/geography.ts'
import {
  bandFighting,
  bandPosition,
  bandRef,
  bandSpot,
  campNumber,
  campSpot,
  canReturn,
  chiefSpot,
  commonBand,
  commonCamp,
  distance,
  encampmentCycle,
  exploredAt,
  fieldArmies,
  foeLevel,
  bossOf,
  bossSpot,
  foeLeft,
  getBand,
  getBandKind,
  getCamp,
  holdsBand,
  isCommonMonster,
  lairOf,
  monsterId,
  monsterOf,
  monsterRef,
  pressureOn,
  raidNumber,
  raidOf,
  withCommonMonsters,
  type Band,
  type BossNews,
  type BossNote,
  type Battle,
  type Camp,
  type EncampmentState,
  type FieldArmy,
  type FoeFighter,
  type GameState,
  type MonsterChanges,
  type Monsters,
  type WarPlayer,
} from '../src/game/rules.ts'
import { playerOf } from './commons.ts'
import type { Store } from './db.ts'

const SECOND = 1000
/** Autour de ses armées, une partie connaît les monstres d'aussi loin : plus que ne voit ou n'entend aucune bande. */
const NEWS_RADIUS = 560
/** Une bande occupée par un autre joueur, à plus que cela de là où la partie la croit : on lui redit où elle est. */
const ASTRAY = 15
/** Les places des cités sont relues à ce rythme. */
const CITIES_EVERY_MS = 10 * SECOND
/** Un boss découvert depuis moins longtemps que cela s'annonce à la guilde (pas ceux qu'apporte un nouveau membre). */
const FRESH_FIND_MS = 10 * 60 * SECOND
/** Un raid fini, on retient comment pendant ce temps : ceux qui le combattaient l'apprennent. */
const ENDS_KEPT_MS = 60 * SECOND

/** Un monstre que fait vivre la partie d'un joueur. */
interface Hold {
  account: number
  /** La bataille où il se bat, ou null : il poursuit une armée, ou en revient. */
  battle: number | null
  position: Point
  /** La bande telle que cette partie la connaît (ses monstres : ceux d'avant la bataille) ; null pour un camp. */
  band: Band | null
  /** Ses monstres encore debout. */
  monsters: Monsters
  /** Ce que cette partie lui a pris dans cette bataille, et le monde qu'elle a autour de lui. */
  dealt: Monsters
  armies: number
  presence: number
}

/** Un raid en route vers la cité de ce joueur, ou qui l'assiège, sous son numéro dans sa partie. */
interface RaidRow {
  account: number
  band: Band
  /** La bande lue dans sa partie (pour voir si elle a changé). */
  read: Band
  /** Ceux qui le combattaient l'ont laissé repartir, et la partie de ce joueur ne le sait pas encore. */
  loose: boolean
}

/**
 * Les armées autour desquelles une partie doit connaître les monstres : celles du monde, et celles d'un ralliement, comme si
 * elles étaient déjà devant leur cible. Leur partie la connaîtra donc à leur arrivée.
 */
function watched(game: GameState): FieldArmy[] {
  const rallied = game.armies.flatMap((army) =>
    army.rally && army.rally.target.type !== 'player'
      ? [
          {
            ...army,
            position: army.rally.next?.route.at(-1) ?? (army.rally.started ? army.rally.route.at(-1)! : army.rally.place),
            order: army.rally.target,
            plan: [],
          },
        ]
      : [],
  )
  return [...fieldArmies(game), ...rallied]
}

export type Realm = ReturnType<typeof monsters>

export function monsters(store: Store) {
  const holds = new Map<number, Map<number, Hold>>()
  /** Ce que lui ont pris, dans la bataille en cours, les joueurs qui l'ont quittée. */
  const past = new Map<number, Monsters>()
  /** Les raids de toutes les cités, par leur numéro commun (raidNumber) ; et ceux qui viennent de finir : vaincus (par qui), ou repartis. */
  const raids = new Map<number, RaidRow>()
  const ends = new Map<number, { at: number; beaten: boolean; by: WarPlayer[] }>()
  /** Les joueurs dont on a lu la partie depuis le démarrage : des autres, on ne sait pas encore s'ils ont un raid. */
  const known = new Set<number>()

  // Les joueurs cités à cette heure : le même revient pour chacun de ceux qui le voient.
  let named = { now: 0, players: new Map<number, WarPlayer | null>(), guilds: new Map<number, number | null>() }
  function guildNow(account: number, now: number): number | null {
    if (named.now !== now) named = { now, players: new Map(), guilds: new Map() }
    if (!named.guilds.has(account)) named.guilds.set(account, store.guilds.memberOf(account)?.guildId ?? null)
    return named.guilds.get(account)!
  }
  function allies(a: number, b: number, now: number): boolean {
    const guild = guildNow(a, now)
    return guild !== null && guild === guildNow(b, now)
  }
  function playerNow(account: number, now: number): WarPlayer | null {
    if (named.now !== now) named = { now, players: new Map(), guilds: new Map() }
    if (!named.players.has(account)) named.players.set(account, playerOf(store, account))
    return named.players.get(account)!
  }

  // --- Ce qu'il y a à chaque place ---

  /** Où en est cette place : le numéro de retour de son monstre, s'il est vaincu, son état s'il a changé, et depuis quand il est là. */
  function lairNow(spot: number, now: number): { times: number; dead: boolean; band: Band | null; bornAt: number | null } {
    const row = store.monsters.lair(spot)
    const lair = lairOf(spot)
    const held = row !== null && !row.dead && holds.has(monsterId(spot, row.times))
    if (lair.type === 'chief') {
      const { times } = encampmentCycle(lair.encampment, now)
      // Une bande du campement en pleine bataille la finit avant le repeuplement.
      if (!row || (row.times < times && !held)) {
        const last = monsterId(spot, times - 10)
        return { times: !row && holds.has(last) ? times - 10 : times, dead: false, band: null, bornAt: null }
      }
      const healed = row.renewsAt !== null && now >= row.renewsAt
      return { times: row.times, dead: row.dead, band: healed ? null : row.band, bornAt: null }
    }
    if (!row) return { times: 0, dead: false, band: null, bornAt: null }
    if (row.renewsAt === null || now < row.renewsAt || held) return { ...row, bornAt: null }
    return { times: row.times + (row.dead ? 1 : 0), dead: false, band: null, bornAt: row.dead ? row.renewsAt : null }
  }

  const alive = (id: number, now: number): boolean => {
    if (raidOf(id)) return raids.has(id)
    const { spot, times } = monsterOf(id)
    const lair = lairNow(spot, now)
    return lair.times === times && !lair.dead
  }

  // Près d'une cité, pas de bande plus forte que son endroit : les places des cités, par carrés.
  let cities = new Map<string, Point[]>()
  let citiesAt = -Infinity
  const square = (x: number, y: number) => `${Math.floor(x / COMMON_BAND_CITY_CLEAR)},${Math.floor(y / COMMON_BAND_CITY_CLEAR)}`

  function nearCity(point: Point, now: number): boolean {
    if (Math.abs(now - citiesAt) >= CITIES_EVERY_MS) {
      citiesAt = now
      cities = new Map()
      for (const key of store.takenPlaces()) {
        const [x, y] = key.split(',').map(Number)
        cities.set(square(x, y), [...(cities.get(square(x, y)) ?? []), { x, y }])
      }
    }
    for (const dx of [-1, 0, 1]) {
      for (const dy of [-1, 0, 1]) {
        const around = cities.get(square(point.x + dx * COMMON_BAND_CITY_CLEAR, point.y + dy * COMMON_BAND_CITY_CLEAR)) ?? []
        if (around.some((city) => distance(city, point) < COMMON_BAND_CITY_CLEAR)) return true
      }
    }
    return false
  }

  /** La bande libre de cette place, ou null (vaincue, tenue, ou trop forte pour si près d'une cité). */
  function freeBand(spot: number, now: number): Band | null {
    const lair = lairNow(spot, now)
    const id = monsterId(spot, lair.times)
    if (lair.dead || holds.has(id)) return null
    const fresh = commonBand(id, now, lair.bornAt)
    // (Une invasion finie, ses envahisseurs laissent la place.)
    const band = lair.band && !(lair.band.invasion && lair.band.invasion.endsAt <= now) ? lair.band : fresh
    if (!band || band.encampment !== null || bossOf(band.kind)) return band
    const strong = foeLevel(band.kind, band.level) > levelOf(band.home)
    return strong && nearCity(band.home, now) ? null : band
  }

  // --- Qui tient quoi ---

  /** Celui qui fait vivre ce monstre, aux yeux des autres : le premier qui le combat, sinon le premier qu'il poursuit. */
  function ownerOf(id: number): Hold | null {
    const all = [...(holds.get(id)?.values() ?? [])]
    return all.find((hold) => hold.battle !== null) ?? all[0] ?? null
  }

  const addUp = (sum: Monsters, more: Monsters): Monsters => {
    const next = { ...sum }
    for (const [id, amount] of Object.entries(more) as [MonsterId, number][]) next[id] = (next[id] ?? 0) + Math.max(0, amount)
    return next
  }

  /** Ce joueur quitte sa bataille contre ce monstre : si d'autres s'y battent encore, ses coups comptent toujours pour eux. */
  function bank(id: number, hold: Hold) {
    const others = [...(holds.get(id)?.values() ?? [])].some((other) => other !== hold && other.battle !== null)
    if (others) past.set(id, addUp(past.get(id) ?? {}, hold.dealt))
    else past.delete(id)
  }

  /** Cette partie ne fait plus vivre ce monstre. Plus personne ne le tient : il est de nouveau à tous, avec ses pertes. */
  function release(id: number, hold: Hold, left: Band | undefined, now: number) {
    if (hold.battle !== null) bank(id, hold)
    const all = holds.get(id)
    all?.delete(hold.account)
    store.monsters.touch()
    if (all && all.size > 0) return
    holds.delete(id)
    past.delete(id)
    if (!hold.band || !alive(id, now)) return
    const raid = raids.get(id)
    if (raid) {
      // Il reprend sa marche, avec ses pertes. (Celui qu'il vise en sait plus que nous sur ses propres batailles.)
      if (hold.account === raid.account) return
      const { monsters, mana, regroupUntil } = left ?? { ...hold.band, monsters: hold.monsters }
      raid.band = { ...raid.band, monsters, mana, regroupUntil, phase: hold.band.phase, since: now }
      raid.loose = true
      return
    }
    const back = left && !left.taken && !left.chase ? left : { ...hold.band, monsters: hold.monsters, chase: null, since: now }
    const { spot, times } = monsterOf(id)
    const heal = bossOf(back.kind) ? BOSS_HEAL_HOURS * 3600 : COMMON_BAND_HEAL_SECONDS
    store.monsters.save({ spot, times, dead: false, band: back, renewsAt: now + heal * SECOND })
  }

  /** Ce raid est fini : vaincu (par ces joueurs, si celui qu'il visait n'y était pas), ou reparti. */
  function endRaid(id: number, beaten: boolean, by: WarPlayer[], now: number) {
    raids.delete(id)
    holds.delete(id)
    past.delete(id)
    ends.set(id, { at: now, beaten, by })
    store.monsters.touch()
  }

  /** Relève les raids qui visent cette cité, d'après sa partie à l'heure. */
  function readRaids(account: number, game: GameState, now: number) {
    known.add(account)
    const here = new Set<number>()
    for (const band of game.bands) {
      if (!band.raid || band.victim) continue
      const id = raidNumber(account, band.id)
      here.add(id)
      if (ends.has(id)) continue
      const row = raids.get(id)
      const fighting = bandFighting(game, band.id)
      const helped = helpersOf(id, account).length > 0
      // D'autres l'ont arrêté, ou laissé repartir : tant que sa partie ne le sait pas, elle se trompe.
      if (row && !fighting && (helped || (row.loose && !knows(band, row.band, now)))) continue
      if (row?.read === band) continue
      const { taken, ...own } = band
      // (Après un redémarrage : elle le croit encore aux prises avec quelqu'un qui n'y est plus.)
      const loose = taken !== undefined && !fighting && !helped
      raids.set(id, { account, band: loose ? { ...own, since: now } : own, read: band, loose })
      store.monsters.touch()
    }
    for (const [id, row] of [...raids]) {
      if (row.account === account && !here.has(id)) endRaid(id, game.felled.includes(row.band.id), [], now)
    }
    for (const [id, end] of ends) {
      if (raidOf(id)!.account === account && !here.has(id) && now - end.at > ENDS_KEPT_MS) ends.delete(id)
    }
  }

  /** Ceux qui combattent ce monstre, à part ce joueur. */
  function helpersOf(id: number, account: number): Hold[] {
    return [...(holds.get(id)?.values() ?? [])].filter((hold) => hold.account !== account && hold.battle !== null)
  }

  /** Ce raid tel qu'il est : en marche, ou arrêté par l'un de ceux-là. */
  function raidNow(row: RaidRow, fighters: Hold[], now: number): Band | null {
    const fighter = fighters[0]
    const by = fighter && playerNow(fighter.account, now)
    if (!fighter?.band || !by) return row.band
    return { ...row.band, phase: fighter.band.phase, since: null, taken: { by, position: fighter.position, fighting: true } }
  }

  /** Ce raid, aux yeux d'un autre joueur que celui qu'il vise. */
  function raidSeenBy(account: number, id: number, now: number): Band | 'own' | null {
    const row = raids.get(id)
    if (!row || row.account === account) return null
    if ((holds.get(id)?.get(account)?.battle ?? null) !== null) return 'own'
    const band = raidNow(row, helpersOf(id, account), now)
    const player = playerNow(row.account, now)
    return band && player && { ...band, id, victim: { player, ally: allies(account, row.account, now) } }
  }

  /** Ce que la partie de ce joueur ne sait pas encore de ses propres raids. */
  function ownRaidNews(account: number, game: GameState, now: number): Pick<MonsterChanges, 'raids' | 'rescued'> {
    const changed: Band[] = []
    const rescued: NonNullable<MonsterChanges['rescued']> = []
    for (const band of game.bands) {
      if (!band.raid || band.victim || bandFighting(game, band.id)) continue
      const id = raidNumber(account, band.id)
      const end = ends.get(id)
      const row = raids.get(id)
      if (end?.beaten && end.by.length > 0) rescued.push({ band: band.id, by: end.by })
      const truth = row && raidNow(row, helpersOf(id, account), now)
      if (truth && !knows(band, truth, now)) changed.push(truth)
    }
    return { ...(changed.length > 0 && { raids: changed }), ...(rescued.length > 0 && { rescued }) }
  }

  /** Ce monstre est vaincu, pour tous, par ce joueur et ceux qui le combattaient avec lui. (Déjà vaincu, ou remplacé depuis : rien ne change.) */
  function fell(id: number, account: number, now: number) {
    if (!alive(id, now)) return
    if (raidOf(id)) {
      const victors = new Set([account, ...helpersOf(id, account).map((hold) => hold.account)])
      endRaid(
        id,
        true,
        [...victors].flatMap((one) => playerNow(one, now) ?? []),
        now,
      )
      return
    }
    const { spot, times } = monsterOf(id)
    const lair = lairOf(spot)
    const kind = lair.type === 'boss' ? commonBand(id, now)?.kind : undefined
    if (kind) store.bosses.remove(id)
    const boss = kind && bossOf(kind)
    const wait = boss ? boss.returnHours * 3600 : lair.type === 'camp' ? COMMON_CAMP_RETURN_SECONDS : COMMON_BAND_RETURN_SECONDS
    holds.delete(id)
    past.delete(id)
    store.monsters.save({ spot, times, dead: true, band: null, renewsAt: lair.type === 'chief' ? null : now + wait * SECOND })
  }

  function holdOf(
    account: number,
    game: GameState,
    battle: Battle | null,
    foe: FoeFighter | null,
    band: Band | null,
    camp: Camp | null,
    now: number,
  ): Hold {
    return {
      account,
      battle: battle?.id ?? null,
      position: band ? bandPosition(band, now) : camp!.position,
      band,
      monsters: foe ? foeLeft(foe) : (band?.monsters ?? {}),
      dealt: foe?.dealt ?? {},
      ...(battle && foe ? pressureOn(game, battle, foe) : { armies: 0, presence: 0 }),
    }
  }

  /** Le numéro de cette bande aux yeux de tous : le sien, sauf pour les raids qui visent ce joueur. */
  const numberOf = (account: number, band: Band) => (band.raid && !band.victim ? raidNumber(account, band.id) : band.id)

  /** Les monstres communs que fait vivre cette partie en ce moment. */
  function heldBy(account: number, game: GameState, now: number): Map<number, Hold> {
    const held = new Map<number, Hold>()
    for (const battle of game.battles) {
      for (const foe of battle.foes) {
        const band = foe.band === null ? null : (getBand(game, foe.band) ?? null)
        const camp = foe.camp === null ? null : (getCamp(game, foe.camp) ?? null)
        const id = band ? numberOf(account, band) : camp ? campNumber(camp.id) : 0
        if (isCommonMonster(id)) held.set(id, holdOf(account, game, battle, foe, band, camp, now))
      }
    }
    for (const band of game.bands) {
      if (isCommonMonster(band.id) && !held.has(band.id) && holdsBand(game, band)) {
        held.set(band.id, holdOf(account, game, null, null, band, null, now))
      }
    }
    return held
  }

  /** La porte et les pièges de ce grand campement en ce moment, tels que tous les joueurs les ont laissés. */
  function gateNow(index: number, now: number): EncampmentState {
    const { resetAt } = encampmentCycle(index, now)
    const row = store.monsters.gate(ENCAMPMENTS[index].id)
    return row && row.resetAt === resetAt ? { resetAt, gateOpen: row.open, sprung: row.sprung } : { resetAt, gateOpen: false, sprung: [] }
  }

  /** Lit cette partie, à l'heure : ses victoires, les monstres qu'elle tient (et ceux qu'elle laisse), les portes ouvertes, les pièges déclenchés. */
  function report(account: number, game: GameState, now: number, late = false) {
    if (!game.commonMonsters) return
    for (const id of game.felled) if (isCommonMonster(id)) fell(id, account, now)
    if (!late) shareBosses(account, game, now)
    // (Une partie qui rattrape son retard ne montre pas les raids d'hier.)
    if (!late) readRaids(account, game, now)
    const held = heldBy(account, game, now)
    for (const [id, all] of [...holds]) {
      const hold = all.get(account)
      if (hold && !held.has(id)) release(id, hold, getBand(game, id), now)
    }
    for (const [id, hold] of held) {
      if (!alive(id, now)) continue
      const all = holds.get(id) ?? new Map<number, Hold>()
      const before = all.get(account)
      if (before && before.battle !== null && before.battle !== hold.battle) bank(id, before)
      if (!before || before.battle !== hold.battle || distance(before.position, hold.position) > 0.01) store.monsters.touch()
      all.set(account, hold)
      holds.set(id, all)
    }
    ENCAMPMENTS.forEach((def, index) => {
      const own = game.encampments[def.id]
      if (!own || (!own.gateOpen && own.sprung.length === 0)) return
      const gate = gateNow(index, now)
      const more = (own.gateOpen && !gate.gateOpen) || own.sprung.some((trap) => !gate.sprung.includes(trap))
      if (own.resetAt !== gate.resetAt || !more) return
      const sprung = [...new Set([...gate.sprung, ...own.sprung])].sort((a, b) => a - b)
      store.monsters.saveGate({ encampment: def.id, resetAt: gate.resetAt, open: gate.gateOpen || own.gateOpen, sprung })
    })
  }

  // --- Ce que voit un joueur ---

  function bandSeenBy(account: number, id: number, now: number): Band | 'own' | null {
    if (raidOf(id)) return raidSeenBy(account, id, now)
    const owner = ownerOf(id)
    if (!owner) {
      const { spot, times } = monsterOf(id)
      const band = freeBand(spot, now)
      return band && lairNow(spot, now).times === times ? band : null
    }
    if (owner.account === account) return 'own'
    const by = playerNow(owner.account, now)
    if (!owner.band || !by) return null
    return { ...owner.band, chase: null, since: null, taken: { by, position: owner.position, fighting: owner.battle !== null } }
  }

  function campSeenBy(account: number, id: number, now: number): Camp | null {
    const camp = alive(id, now) ? commonCamp(id) : null
    const others = [...(holds.get(id)?.values() ?? [])].filter((hold) => hold.account !== account)
    const by = others.length > 0 ? playerNow(others[0].account, now) : null
    return camp && by ? { ...camp, taken: { by } } : camp
  }

  /** Ce boss tel qu'il est vraiment à cette heure : où il rôde (ou se bat), et la vie qui lui reste, en parts ; null s'il n'est plus là. */
  function bossNow(id: number, now: number): { id: number; band: Band; place: Point; life: number } | null {
    const fresh = alive(id, now) ? commonBand(id, now) : null
    if (!fresh) return null
    const owner = ownerOf(id)
    const band = owner?.band ?? lairNow(monsterOf(id).spot, now).band ?? fresh
    const place = owner ? { ...owner.position } : bandPosition(band, now)
    return { id, band, place, life: (owner?.monsters ?? band.monsters)[fresh.kind as BossId] ?? 0 }
  }

  /** Le boss de ce carré, s'il est là. */
  const bossIn = (block: number, now: number) => bossNow(monsterId(bossSpot(block), lairNow(bossSpot(block), now).times), now)

  /** Les numéros des monstres à moins de `radius` de ce point (bandes, puis camps), et les grands campements qu'il touche. */
  function around(center: Point, radius: number, now: number) {
    const bands = new Set<number>()
    const camps = new Set<number>()
    const encampments: number[] = []
    const add = (spot: number) => {
      const { times } = lairNow(spot, now)
      const id = monsterId(spot, times)
      const home = commonBand(id, now)?.home
      if (home && distance(home, center) <= radius) bands.add(id)
    }
    for (const block of bandBlocksNear(center, radius)) add(bandSpot(block))
    for (const block of bossBlocksNear(center, radius)) {
      const boss = bossIn(block, now)
      if (boss && distance(boss.place, center) <= radius) bands.add(boss.id)
    }
    ENCAMPMENTS.forEach((def, index) => {
      if (distance(def.center, center) > radius + def.radius) return
      encampments.push(index)
      def.bands.forEach((_, i) => add(chiefSpot(index, i)))
    })
    for (const block of campBlocksNear(center, radius)) {
      const id = monsterId(campSpot(block), lairNow(campSpot(block), now).times)
      const camp = commonCamp(id)
      if (camp && distance(camp.position, center) <= radius) camps.add(id)
    }
    for (const [id, { band }] of raids) if (distance(bandPosition(band, now), center) <= radius) bands.add(id)
    // Ceux qu'une poursuite a menés là.
    for (const id of holds.keys()) {
      const owner = ownerOf(id)
      if (owner?.band && distance(owner.position, center) <= radius) bands.add(id)
    }
    return { bands, camps, encampments }
  }

  const nothing = (): MonsterChanges => ({ bands: [], camps: [], gone: [], encampments: {}, blows: [] })

  /** Les coups que portent les autres joueurs aux adversaires de cette partie, s'ils ont changé depuis ce qu'elle en sait. */
  function blowsFor(account: number, game: GameState, now: number): MonsterChanges['blows'] {
    return game.battles.flatMap((battle) =>
      battle.foes.flatMap((foe) => {
        const band = foe.band === null ? undefined : getBand(game, foe.band)
        const id = band ? numberOf(account, band) : foe.camp === null ? 0 : campNumber(foe.camp)
        if (!isCommonMonster(id)) return []
        // (Un raid peut aussi repartir, la cité pillée : voir `left`, dans newsFor.)
        if (raidOf(id) && !alive(id, now) && !ends.get(id)?.beaten) return []
        const over = !alive(id, now)
        const others = [...(holds.get(id)?.values() ?? [])].filter((hold) => hold.account !== account && hold.battle !== null)
        const known = foe.comrades
        if (!over && others.length === 0 && !known) return []
        let dealt = past.get(id) ?? {}
        for (const hold of others) dealt = addUp(dealt, hold.dealt)
        const armies = others.reduce((sum, hold) => sum + hold.armies, 0)
        const presence = others.reduce((sum, hold) => sum + hold.presence, 0)
        const players = others.flatMap((hold) => playerNow(hold.account, now) ?? [])
        const same =
          known !== undefined &&
          known.armies === armies &&
          known.presence === presence &&
          JSON.stringify(known.players) === JSON.stringify(players) &&
          (Object.keys(dealt) as MonsterId[]).every((kind) => (dealt[kind] ?? 0) <= (known.dealt[kind] ?? 0) + 1e-6)
        return over || !same ? [{ ref: band ? bandRef(band.id) : monsterRef(id), dealt, armies, presence, players, over }] : []
      }),
    )
  }

  /** Cette partie connaît-elle bien cette bande ? */
  function knows(copy: Band, truth: Band, now: number): boolean {
    if ((copy.taken?.by.account ?? null) !== (truth.taken?.by.account ?? null) || copy.taken?.fighting !== truth.taken?.fighting)
      return false
    if (copy.chase || copy.still !== truth.still || copy.invasion?.id !== truth.invasion?.id || copy.kind !== truth.kind) return false
    if ((copy.regroupUntil ?? 0) !== (truth.regroupUntil ?? 0) || JSON.stringify(copy.monsters) !== JSON.stringify(truth.monsters))
      return false
    return copy.direction === truth.direction && distance(bandPosition(copy, now), bandPosition(truth, now)) < ASTRAY
  }

  const sameGate = (a: EncampmentState | undefined, b: EncampmentState) =>
    a !== undefined && a.resetAt === b.resetAt && a.gateOpen === b.gateOpen && a.sprung.length === b.sprung.length

  /**
   * Le carnet des boss de ce joueur, complété : ce qu'ont étudié les éclaireurs arrivés depuis la dernière fois (tous les boss
   * autour de l'endroit qu'ils exploraient), où sont ceux qu'il a sous les yeux, et ceux qui ne sont plus là. `changed` : sa
   * partie ne le sait pas encore.
   */
  function bossNews(account: number, game: GameState, now: number): { news: BossNews; changed: boolean } {
    let changed = false
    const armies = watched(game)
    const inSight = (place: Point) =>
      (distance(place, game.city) <= COMMON_MONSTERS_CITY_RADIUS && isExplored(game.explored, place)) ||
      armies.some((army) => distance(army.position, place) <= COMMON_MONSTERS_ARMY_RADIUS)
    const notes = new Map<number, BossNote>(
      game.bossNotes.map((note): [number, BossNote] => {
        if (note.gone) return [note.id, note]
        const boss = bossNow(note.id, now)
        if (!boss) {
          changed = true
          return [note.id, { ...note, gone: true }]
        }
        const life = note.life === null ? null : boss.life
        if (!inSight(boss.place) || (life === note.life && distance(boss.place, note.place) <= BOSS_NOTE_STEP)) return [note.id, note]
        changed = true
        const { by: _by, ...own } = note
        return [note.id, { ...own, place: boss.place, life, seenAt: now }]
      }),
    )
    const lore = new Set(game.bossLore)
    const reports = game.scoutReports.flatMap((report) => {
      if (report.kind !== 'scout' || report.bosses === undefined) return []
      if (report.bosses !== null) return [{ id: report.id, bosses: report.bosses }]
      changed = true
      const bosses = bossBlocksNear(report.place, SCOUT_EXPLORE_RADIUS).flatMap((block) => {
        const boss = bossIn(block, now)
        if (!boss || distance(boss.place, report.place) > SCOUT_EXPLORE_RADIUS) return []
        const seen = { kind: boss.band.kind as BossId, place: boss.place, life: boss.life }
        lore.add(seen.kind)
        notes.set(boss.id, { id: boss.id, ...seen, seenAt: now })
        return [seen]
      })
      return [{ id: report.id, bosses }]
    })
    // Ce qu'ont découvert les autres membres de la guilde : ce qui est plus frais, et la vie d'un boss que lui n'a pas étudié.
    const guild = guildNow(account, now)
    for (const found of guild === null ? [] : store.bosses.ofGuild(guild)) {
      if (!alive(found.boss, now)) continue
      const own = notes.get(found.boss)
      if (found.life !== null && !lore.has(found.kind)) {
        lore.add(found.kind)
        changed = true
      }
      const fresher = !own || found.seenAt > own.seenAt
      if (!fresher && (own.life !== null || found.life === null)) continue
      const { boss: id, kind, place, seenAt } = found
      const by = found.accountId === account || found.accountId === null ? undefined : playerNow(found.accountId, now)?.name
      const life = found.life ?? own?.life ?? null
      notes.set(id, fresher ? { id, kind, place, seenAt, life, ...(by && { by }) } : { ...own, life })
      changed = true
    }
    const all = [...notes.values()].sort((a, b) => b.seenAt - a.seenAt)
    return { news: { notes: all, lore: [...lore], reports }, changed }
  }

  /** Les boss que ce joueur a vus lui-même vont au carnet de sa guilde, s'il en sait plus qu'elle ; un nouveau s'annonce dans sa discussion. */
  function shareBosses(account: number, game: GameState, now: number) {
    const fresh = game.bossNotes.filter((note) => !note.gone && !note.by)
    const guild = fresh.length > 0 ? guildNow(account, now) : null
    if (guild === null) return
    const known = new Map(store.bosses.ofGuild(guild).map((found) => [found.boss, found]))
    for (const { id, kind, place, life, seenAt } of fresh) {
      const old = known.get(id)
      if ((old && seenAt <= old.seenAt && (life === null || old.life !== null)) || !alive(id, now)) continue
      const newer = !old || seenAt > old.seenAt
      store.bosses.save(guild, {
        boss: id,
        kind,
        place: newer ? place : old.place,
        life: life ?? old?.life ?? null,
        seenAt: newer ? seenAt : old.seenAt,
        accountId: newer ? account : old.accountId,
      })
      store.monsters.touch()
      const name = playerNow(account, now)?.name
      if (old || !name || now - seenAt > FRESH_FIND_MS) continue
      const text = `💀 ${name} a découvert une créature : ${getBandKind(kind).name}, ${regionAt(place).region.name}. Elle est dans vos carnets (Rapports, Boss).`
      store.guilds.addMessage(guild, null, text, now)
      store.changes.touchGuild(guild)
    }
  }

  /** Tout ce que voit ce joueur : autour de sa cité, sur les terres explorées, et autour de ses armées. */
  function view(account: number, game: GameState, now: number): MonsterChanges {
    const fog = exploredAt(game, now)
    const seen = nothing()
    const bands = new Map<number, Band>()
    const camps = new Map<number, Camp>()
    const own = [...holds].filter(([, all]) => all.has(account)).map(([id]) => id)
    const look = (center: Point, radius: number, visible: (point: Point) => boolean) => {
      const near = around(center, radius, now)
      for (const id of near.bands) {
        const band = bands.has(id) ? null : bandSeenBy(account, id, now)
        if (band && band !== 'own' && visible(bandPosition(band, now))) bands.set(id, band)
      }
      for (const id of near.camps) {
        const camp = camps.has(id) ? null : campSeenBy(account, id, now)
        if (camp && visible(camp.position)) camps.set(id, camp)
      }
    }
    look(game.city, COMMON_MONSTERS_CITY_RADIUS, (point) => isExplored(fog, point))
    for (const army of watched(game)) look(army.position, COMMON_MONSTERS_ARMY_RADIUS, () => true)
    // Les boss du carnet restent sur la carte, même hors de vue, là où on les a vus la dernière fois. Une armée lancée sur l'un
    // d'eux suit sa piste : on le voit alors où il est.
    const { news: bosses } = bossNews(account, game, now)
    const tracked = new Set(game.armies.flatMap(({ order }) => (order?.type === 'band' ? [order.band] : [])))
    for (const { id, gone, life, place } of bosses.notes) {
      if (gone || bands.has(id) || own.includes(id)) continue
      const seen = tracked.has(id) ? bandSeenBy(account, id, now) : null
      const band = commonBand(id, now)
      if (seen && seen !== 'own') bands.set(id, seen)
      else if (band)
        bands.set(id, { ...band, still: true, home: { ...place }, monsters: life === null ? band.monsters : { [band.kind]: life } })
    }
    // Les raids qui visent la guilde, où qu'ils soient : on peut aller aider.
    for (const [id, row] of raids) {
      const band = bands.has(id) || !allies(account, row.account, now) ? null : raidSeenBy(account, id, now)
      if (band && band !== 'own') bands.set(id, band)
    }
    ENCAMPMENTS.forEach((def, index) => (seen.encampments[def.id as EncampmentId] = gateNow(index, now)))
    return { ...seen, bands: [...bands.values()], camps: [...camps.values()], own, bosses }
  }

  return {
    report,
    view,
    blowsFor,

    /** Où sera ce boss à l'heure `at`, s'il continue de rôder ; null si ce n'en est pas un, ou s'il n'est plus là. */
    bossAt(id: number, now: number, at: number): Point | null {
      const boss = lairOf(monsterOf(id).spot).type === 'boss' ? bossNow(id, now) : null
      return boss && (ownerOf(id) ? boss.place : bandPosition(boss.band, at))
    },

    /** Ce monstre est-il là, et debout ? */
    standing: (id: number, now: number) => isCommonMonster(id) && alive(id, now),

    /** La partie d'un joueur, avancée jusqu'à maintenant : ses victoires et ses batailles comptées, et les monstres tels qu'ils sont. */
    settle(account: number, game: GameState, now: number): GameState {
      report(account, game, now)
      const joined = game.commonMonsters ? game : withCommonMonsters(game, nothing())
      const fresh = withCommonMonsters(joined, { ...view(account, joined, now), blows: blowsFor(account, joined, now) })
      shareBosses(account, fresh, now)
      return { ...fresh, felled: [] }
    },

    /** Ce que cette partie (sa copie vivante, à l'heure) ne sait pas encore des monstres autour de ses armées ; null : rien. */
    newsFor(account: number, game: GameState, now: number, margin = 0): MonsterChanges | null {
      if (!game.commonMonsters) return null
      const armies = watched(game)
      const news = { ...nothing(), ...ownRaidNews(account, game, now) }
      const bands = new Set<number>()
      const camps = new Set<number>()
      const encampments = new Set<number>()
      for (const army of armies) {
        const near = around(army.position, NEWS_RADIUS + margin, now)
        for (const id of near.bands) bands.add(id)
        for (const id of near.camps) camps.add(id)
        for (const index of near.encampments) encampments.add(index)
        for (const step of [...(army.order ? [army.order] : []), ...army.plan]) {
          if (step.type === 'band' && isCommonMonster(step.band)) bands.add(step.band)
          if (step.type === 'camp' && isCommonMonster(campNumber(step.camp))) camps.add(campNumber(step.camp))
        }
      }
      const close = (point: Point) => armies.some((army) => distance(army.position, point) <= NEWS_RADIUS + margin)
      for (const band of game.bands) if (isCommonMonster(band.id) && close(bandPosition(band, now))) bands.add(band.id)
      for (const camp of game.camps) if (close(camp.position)) camps.add(campNumber(camp.id))

      const fighting = new Set(game.battles.flatMap((battle) => battle.foes.map((foe) => foe.ref)))
      // Les raids d'un autre que combattent ses armées, et qui s'en vont sans être vaincus.
      const left = game.battles.flatMap((battle) =>
        battle.foes.flatMap(({ band }) => {
          const raid = band === null ? null : raidOf(band)
          return raid && known.has(raid.account) && !alive(band!, now) && !ends.get(band!)?.beaten ? [band!] : []
        }),
      )
      if (left.length > 0) news.left = left
      for (const id of bands) {
        if (fighting.has(monsterRef(id))) continue
        const raid = raidOf(id)
        if (raid && !known.has(raid.account)) continue
        const copy = getBand(game, id)
        const truth = bandSeenBy(account, id, now)
        if (truth === 'own') continue
        if (!truth) {
          if (copy) news.gone.push(id)
        } else if (!copy || !knows(copy, truth, now)) {
          news.bands.push(truth)
        }
      }
      for (const id of camps) {
        if (fighting.has(monsterRef(id))) continue
        const copy = getCamp(game, `camp-${id}`)
        const truth = campSeenBy(account, id, now)
        if (!truth) {
          if (copy) news.gone.push(id)
        } else if (!copy || copy.taken?.by.account !== truth.taken?.by.account) {
          news.camps.push(truth)
        }
      }
      for (const index of encampments) {
        const { id } = ENCAMPMENTS[index]
        const gate = gateNow(index, now)
        if (!sameGate(game.encampments[id], gate)) news.encampments[id] = gate
      }
      news.blows = blowsFor(account, game, now)
      const bosses = bossNews(account, game, now)
      if (bosses.changed) news.bosses = bosses.news
      const lists = [news.bands, news.camps, news.gone, news.blows, news.raids, news.rescued, news.left]
      const some = lists.reduce((sum, list) => sum + (list?.length ?? 0), Object.keys(news.encampments).length)
      return some > 0 || bosses.changed ? news : null
    },

    /**
     * La clef d'un grand campement est perdue (son armée est tombée, ou l'a rapportée) : son gardien revient la garder.
     * `games` : toutes les parties qui ont une armée dehors, à l'heure.
     */
    returnKeys(games: GameState[], now: number) {
      ENCAMPMENTS.forEach((def, index) => {
        const spot = chiefSpot(
          index,
          def.bands.findIndex((band) => band.kind === 'keeper'),
        )
        const row = store.monsters.lair(spot)
        if (!row?.dead || row.times < encampmentCycle(index, now).times || !canReturn(row.times) || gateNow(index, now).gateOpen) return
        if (games.some((game) => game.armies.some((army) => army.keys.includes(def.id)))) return
        store.monsters.save({ ...row, times: row.times + 1, dead: false, band: null, renewsAt: null })
      })
    },

    /** Les joueurs dont la partie fait vivre un monstre (une bande peut regagner sa ronde alors que l'armée est déjà rentrée). */
    holders: (): number[] => [...holds.values()].flatMap((all) => [...all.keys()]),

    /** Les monstres que tenaient des parties qui ne vivent plus (partie effacée, ou que les règles refusent) sont à tous. */
    sweep(lives: (account: number) => boolean, now: number) {
      for (const [id, all] of [...holds]) for (const hold of [...all.values()]) if (!lives(hold.account)) release(id, hold, undefined, now)
      for (const [id, raid] of [...raids]) if (!lives(raid.account)) endRaid(id, false, [], now)
    },
  }
}
