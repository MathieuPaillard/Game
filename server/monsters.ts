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

import {
  COMMON_BAND_CITY_CLEAR,
  COMMON_BAND_HEAL_SECONDS,
  COMMON_BAND_RETURN_SECONDS,
  COMMON_CAMP_RETURN_SECONDS,
  COMMON_MONSTERS_ARMY_RADIUS,
  COMMON_MONSTERS_CITY_RADIUS,
  type EncampmentId,
  type MonsterId,
  type Point,
} from '../src/game/config.ts'
import { isExplored } from '../src/game/fog.ts'
import { bandBlocksNear, campBlocksNear, ENCAMPMENTS, levelOf } from '../src/game/geography.ts'
import {
  bandPosition,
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
  foeSurvivors,
  getBand,
  getCamp,
  holdsBand,
  isCommonMonster,
  lairOf,
  monsterId,
  monsterOf,
  monsterRef,
  pressureOn,
  withCommonMonsters,
  type Band,
  type Battle,
  type Camp,
  type EncampmentState,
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

export type Realm = ReturnType<typeof monsters>

export function monsters(store: Store) {
  const holds = new Map<number, Map<number, Hold>>()
  /** Ce que lui ont pris, dans la bataille en cours, les joueurs qui l'ont quittée. */
  const past = new Map<number, Monsters>()

  // Les joueurs cités à cette heure : le même revient pour chacun de ceux qui le voient.
  let named = { now: 0, players: new Map<number, WarPlayer | null>() }
  function playerNow(account: number, now: number): WarPlayer | null {
    if (named.now !== now) named = { now, players: new Map() }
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
    if (!band || band.encampment !== null) return band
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
    const back = left && !left.taken && !left.chase ? left : { ...hold.band, monsters: hold.monsters, chase: null, since: now }
    const { spot, times } = monsterOf(id)
    store.monsters.save({ spot, times, dead: false, band: back, renewsAt: now + COMMON_BAND_HEAL_SECONDS * SECOND })
  }

  /** Ce monstre est vaincu, pour tous. (Déjà vaincu, ou remplacé depuis : rien ne change.) */
  function fell(id: number, now: number) {
    if (!alive(id, now)) return
    const { spot, times } = monsterOf(id)
    const lair = lairOf(spot)
    const wait = lair.type === 'camp' ? COMMON_CAMP_RETURN_SECONDS : COMMON_BAND_RETURN_SECONDS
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
      monsters: foe ? foeSurvivors(foe) : (band?.monsters ?? {}),
      dealt: foe?.dealt ?? {},
      ...(battle && foe ? pressureOn(game, battle, foe) : { armies: 0, presence: 0 }),
    }
  }

  /** Les monstres communs que fait vivre cette partie en ce moment. */
  function heldBy(account: number, game: GameState, now: number): Map<number, Hold> {
    const held = new Map<number, Hold>()
    for (const battle of game.battles) {
      for (const foe of battle.foes) {
        const band = foe.band === null ? null : (getBand(game, foe.band) ?? null)
        const camp = foe.camp === null ? null : (getCamp(game, foe.camp) ?? null)
        const id = band ? band.id : camp ? campNumber(camp.id) : 0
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
  function report(account: number, game: GameState, now: number) {
    if (!game.commonMonsters) return
    for (const id of game.felled) fell(id, now)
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
        const id = foe.band ?? (foe.camp === null ? 0 : campNumber(foe.camp))
        if (!isCommonMonster(id)) return []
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
        return over || !same ? [{ ref: monsterRef(id), dealt, armies, presence, players, over }] : []
      }),
    )
  }

  /** Cette partie connaît-elle bien cette bande ? */
  function knows(copy: Band, truth: Band, now: number): boolean {
    if ((copy.taken?.by.account ?? null) !== (truth.taken?.by.account ?? null) || copy.taken?.fighting !== truth.taken?.fighting)
      return false
    if (copy.chase || copy.invasion?.id !== truth.invasion?.id || copy.kind !== truth.kind) return false
    if ((copy.regroupUntil ?? 0) !== (truth.regroupUntil ?? 0) || JSON.stringify(copy.monsters) !== JSON.stringify(truth.monsters))
      return false
    return copy.direction === truth.direction && distance(bandPosition(copy, now), bandPosition(truth, now)) < ASTRAY
  }

  const sameGate = (a: EncampmentState | undefined, b: EncampmentState) =>
    a !== undefined && a.resetAt === b.resetAt && a.gateOpen === b.gateOpen && a.sprung.length === b.sprung.length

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
    for (const army of fieldArmies(game)) look(army.position, COMMON_MONSTERS_ARMY_RADIUS, () => true)
    ENCAMPMENTS.forEach((def, index) => (seen.encampments[def.id as EncampmentId] = gateNow(index, now)))
    return { ...seen, bands: [...bands.values()], camps: [...camps.values()], own }
  }

  return {
    report,
    view,
    blowsFor,

    /** La partie d'un joueur, avancée jusqu'à maintenant : ses victoires et ses batailles comptées, et les monstres tels qu'ils sont. */
    settle(account: number, game: GameState, now: number): GameState {
      report(account, game, now)
      const joined = game.commonMonsters ? game : withCommonMonsters(game, nothing())
      const fresh = withCommonMonsters(joined, { ...view(account, joined, now), blows: blowsFor(account, joined, now) })
      return { ...fresh, felled: [] }
    },

    /** Ce que cette partie (sa copie vivante, à l'heure) ne sait pas encore des monstres autour de ses armées ; null : rien. */
    newsFor(account: number, game: GameState, now: number, margin = 0): MonsterChanges | null {
      const armies = fieldArmies(game)
      if (!game.commonMonsters || armies.length === 0) return null
      const news = nothing()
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
      for (const id of bands) {
        if (fighting.has(monsterRef(id))) continue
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
      const some = news.bands.length + news.camps.length + news.gone.length + news.blows.length + Object.keys(news.encampments).length
      return some > 0 ? news : null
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
    },
  }
}
