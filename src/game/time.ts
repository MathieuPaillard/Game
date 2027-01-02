// Le temps qui passe : advance rejoue tout jusqu'à l'heure dite, événement par événement (nextEvent), et le monde
// seconde par seconde entre eux.

import { RAID_CASTLE_LEVEL, RAID_FIRST_SECONDS, RESOURCE_IDS } from './config.ts'
import { ENCAMPMENTS } from './geography.ts'
import type { Construction, GameState } from './state.ts'
import { armyOf, getBuilding, getTech, getUnit, HOUR, SECOND, TICK } from './basics.ts'
import { joinGarrison } from './mana.ts'
import { levelDuration, netPerHour, recordActivity, researchDuration, workMinutes, admitWounded } from './city.ts'
import { careHelped, fillBeds, leaveBeds, nextCareAt, nextHealedAt } from './hospital.ts'
import { outputBends } from './condition.ts'
import { finishCrafting, gearDuration } from './forge.ts'
import { hatch } from './heroes.ts'
import { endSpell, resetEncampment, spawnBand, spawnCamp, spawnNode, worldIsQuiet, worldTick } from './world.ts'
import { ASSAULT_MARCH, endInvasions, invasionEndAt, launchAssault, raidArrival, spawnRaid, startSiege } from './raids.ts'
import { defendPost, defendWar, endWar, leavePost } from './wars.ts'
import { endDuel, idleReturn, idleReturnAt, startDuel } from './duels.ts'
import { joinCommonNodes, nodeNewsArrives } from './commons.ts'
import { joinCommonMonsters, monsterNewsArrives } from './commonMonsters.ts'
import { convoyArrives } from './convoys.ts'
import { restRound } from './camping.ts'
import { leaveRally, rallyArrives, rallyStarts } from './rallies.ts'
import { scoutArrives, scoutReturns, spotSpy } from './scouts.ts'

// --- Le temps qui passe ---

interface PendingEvent {
  at: number
  apply: (state: GameState) => GameState
}

/**
 * Le prochain événement prévu : fin de chantier, de recherche, d'entraînement ou d'un sort,
 * apparition d'une bande, d'un gisement ou d'un camp, départ d'un raid ou son arrivée à la cité.
 */
function nextEvent(state: GameState): PendingEvent | null {
  const { constructions, research, spells, trainings, nextBandAt, nextNodeAt, nextCampAt, nextRaidAt } = state
  const events: PendingEvent[] = []
  for (const active of spells) {
    events.push({
      at: active.endsAt,
      apply: (s) => endSpell(s, active.spell),
    })
  }
  for (const construction of constructions) {
    events.push({ at: construction.endsAt, apply: (s) => finishConstruction(s, construction) })
  }
  // La guilde change, à l'heure prévue par le serveur : une entrée, un niveau de recherche, un départ.
  const guildChange = state.guildChanges[0]
  if (guildChange) {
    events.push({ at: guildChange.at, apply: (s) => ({ ...s, guild: guildChange.guild, guildChanges: s.guildChanges.slice(1) }) })
  }
  if (research) {
    const minutes = researchDuration(getTech(research.tech), research.targetLevel) / 60_000
    events.push({
      at: research.endsAt,
      apply: (s) =>
        recordActivity(
          { ...s, techs: { ...s.techs, [research.tech]: research.targetLevel }, research: null },
          'research',
          minutes,
          research.endsAt,
        ),
    })
  }
  const { crafting } = state
  if (crafting) {
    const minutes = gearDuration(crafting.targetLevel) / 60_000
    events.push({ at: crafting.endsAt, apply: (s) => recordActivity(finishCrafting(s, crafting), 'train', minutes, crafting.endsAt) })
  }
  for (const training of trainings) {
    const minutes = workMinutes(getUnit(training.unit).trainingSeconds * training.count)
    events.push({
      at: training.endsAt,
      apply: (s) =>
        recordActivity(
          {
            ...joinGarrison(s, armyOf({ [training.unit]: training.count }), training.endsAt),
            trainings: s.trainings.filter((t) => t.unit !== training.unit),
          },
          'train',
          minutes,
          training.endsAt,
        ),
    })
  }
  for (const { id, rest } of state.armies) {
    if (rest) events.push({ at: rest.nextAt, apply: (s) => restRound(s, id, rest.nextAt) })
  }
  for (const group of state.stretchers) {
    events.push({
      at: group.arriveAt,
      apply: (s) => ({ ...admitWounded(s, group.troops), stretchers: s.stretchers.filter((one) => one !== group) }),
    })
  }
  // L'hôpital : des lits se libèrent, une aide de la guilde arrive, ou les soins automatiques remplissent les lits libres.
  const healedAt = nextHealedAt(state)
  if (healedAt !== null) events.push({ at: healedAt, apply: (s) => leaveBeds(s, healedAt) })
  if (state.healingHelps.length > 0) events.push({ at: state.healingHelps[0].at, apply: careHelped })
  const careAt = nextCareAt(state)
  if (careAt !== null) events.push({ at: careAt, apply: (s) => fillBeds(s, careAt) })
  if (nextBandAt !== null) events.push({ at: nextBandAt, apply: (s) => spawnBand(s, nextBandAt) })
  if (nextNodeAt !== null) events.push({ at: nextNodeAt, apply: (s) => spawnNode(s, nextNodeAt) })
  // Les gisements deviennent communs à tous les joueurs ; puis ce que le serveur dit de ceux que visent les armées.
  const { commonNodesAt } = state
  if (commonNodesAt !== null && !state.commonNodes) events.push({ at: commonNodesAt, apply: joinCommonNodes })
  for (const news of state.nodeNews) events.push({ at: news.at, apply: (s) => nodeNewsArrives(s, news) })
  const { commonMonstersAt } = state
  if (commonMonstersAt !== null && !state.commonMonsters) {
    events.push({ at: commonMonstersAt, apply: (s) => joinCommonMonsters(s, Math.max(s.updatedAt, commonMonstersAt)) })
  }
  const monsterNews = state.monsterNews[0]
  if (monsterNews) events.push({ at: monsterNews.at, apply: monsterNewsArrives })
  if (nextCampAt !== null) events.push({ at: nextCampAt, apply: (s) => spawnCamp(s, nextCampAt) })
  if (nextRaidAt !== null) events.push({ at: nextRaidAt, apply: (s) => spawnRaid(s, nextRaidAt) })
  // Le grand assaut part à temps pour arriver à l'heure annoncée.
  const assaultLeaves = state.assaultAt - ASSAULT_MARCH
  events.push({ at: assaultLeaves, apply: (s) => launchAssault(s, assaultLeaves) })
  // Une invasion finie : ses envahisseurs s'en vont.
  const invasionEnd = invasionEndAt(state)
  if (invasionEnd !== null) events.push({ at: invasionEnd, apply: (s) => endInvasions(s, invasionEnd) })
  for (const def of ENCAMPMENTS) {
    // (Communs à tous, c'est le serveur qui les repeuple.)
    const resetAt = state.commonMonsters ? undefined : state.encampments[def.id]?.resetAt
    if (resetAt !== undefined) events.push({ at: resetAt, apply: (s) => resetEncampment(s, def.id, resetAt) })
  }
  const hatchAt = state.dragon?.stage === 'hatching' ? state.dragon.hatchAt : null
  if (hatchAt !== null) {
    events.push({ at: hatchAt, apply: hatch })
  }
  // Les éclaireurs arrivent (un espionnage attend ce que le serveur a vu), puis rentrent au Relais.
  for (const scout of state.scouts) {
    if (!scout.arrived && (scout.spy === null || scout.result !== null)) {
      events.push({ at: scout.arriveAt, apply: (s) => scoutArrives(s, scout.id, scout.arriveAt) })
    }
    events.push({ at: scout.returnAt, apply: (s) => scoutReturns(s, scout.id) })
  }
  // Un convoi d'un membre de la guilde.
  for (const convoy of state.convoys) if (!convoy.arrived) events.push({ at: convoy.arriveAt, apply: (s) => convoyArrives(s, convoy) })
  // Un espion d'un autre joueur, que le serveur a vu passer dans la cité.
  const notice = state.spotted[0]
  if (notice) events.push({ at: notice.at, apply: (s) => spotSpy(s, notice) })
  for (const band of state.bands) {
    // (Le raid qui vise un autre joueur assiège sa cité dans sa partie à lui.)
    const arrival = band.victim ? null : raidArrival(band)
    if (arrival !== null) events.push({ at: arrival, apply: (s) => startSiege(s, band.id, arrival) })
  }
  // Les batailles entre joueurs que le serveur a jouées, à l'heure de l'arrivée de l'assaillant : après tout ce qui
  // arrive au même instant (elles viennent en dernier), et entre elles dans l'ordre de leurs numéros, comme le serveur
  // les a jouées.
  // Les garnisons aussi ; et une armée que le serveur rappelle de son poste (tombé, démoli, repris, ou sa guilde
  // quittée) rentre à l'heure dite, après les batailles du même instant.
  const wars: (PendingEvent & { id: number })[] = []
  for (const army of state.armies) {
    const war = army.war
    // Une rencontre avec l'armée d'un autre joueur : elle commence quand elles se touchent, puis s'achève.
    const duel = army.duel
    if (duel && !duel.started) wars.push({ at: duel.startAt, id: duel.id, apply: (s) => startDuel(s, army.id) })
    else if (duel) wars.push({ at: duel.endAt, id: duel.id, apply: (s) => endDuel(s, army.id, duel.endAt) })
    if (war?.result) wars.push({ at: war.arriveAt, id: war.id, apply: (s) => endWar(s, army.id, war.arriveAt) })
    for (const defense of army.post?.defenses ?? []) {
      wars.push({ at: defense.at, id: defense.id, apply: (s) => defendPost(s, army.id, defense.id, defense.at) })
    }
    const leaveAt = army.post?.leaveAt ?? null
    if (leaveAt !== null) wars.push({ at: leaveAt, id: Number.MAX_SAFE_INTEGER, apply: (s) => leavePost(s, army.id, leaveAt) })
  }
  // Les ralliements : le départ commun, l'arrivée devant la cible, ou l'annulation.
  for (const { id: army, rally } of state.armies) {
    if (!rally) continue
    const { id, next, leaveAt } = rally
    if (next) wars.push({ at: next.departAt, id, apply: (s) => rallyStarts(s, army) })
    else if (rally.started) wars.push({ at: rally.arriveAt, id, apply: (s) => rallyArrives(s, army, rally.arriveAt) })
    else if (leaveAt !== null) wars.push({ at: leaveAt, id, apply: (s) => leaveRally(s, army, leaveAt) })
  }
  for (const attack of state.incoming) {
    if (attack.result) wars.push({ at: attack.arriveAt, id: attack.id, apply: (s) => defendWar(s, attack.id, attack.arriveAt) })
  }
  // Le joueur absent depuis longtemps, ses armées qui attendent rentrent seules.
  const idle = idleReturnAt(state)
  if (idle !== null) events.push({ at: idle, apply: idleReturn })
  events.push(...wars.sort((a, b) => a.at - b.at || a.id - b.id))
  // À la même heure, le premier de la liste passe d'abord.
  return events.reduce<PendingEvent | null>((first, e) => (!first || e.at < first.at ? e : first), null)
}

/**
 * Un chantier se termine. Quand le Château atteint RAID_CASTLE_LEVEL, la cité est assez riche
 * pour attirer les monstres : un premier raid se prépare.
 */
function finishConstruction(state: GameState, construction: Construction): GameState {
  const building = getBuilding(construction.building)
  const minutes = workMinutes(building.baseDurationSeconds * levelDuration(construction.targetLevel))
  const next: GameState = recordActivity(
    {
      ...state,
      levels: { ...state.levels, [construction.building]: construction.targetLevel },
      constructions: state.constructions.filter((c) => c.building !== construction.building),
    },
    'build',
    minutes,
    construction.endsAt,
  )
  const attracts = construction.building === 'castle' && construction.targetLevel >= RAID_CASTLE_LEVEL
  return attracts && next.nextRaidAt === null ? { ...next, nextRaidAt: construction.endsAt + RAID_FIRST_SECONDS * SECOND } : next
}

/** Le prochain pas du monde (toujours à une seconde ronde), ou null si rien ne peut s'y passer. */
function nextTick(state: GameState): number | null {
  if (worldIsQuiet(state)) return null
  return Math.max(state.tickedAt + TICK, Math.ceil(state.updatedAt / TICK) * TICK)
}

/**
 * Fait avancer la partie jusqu'à l'instant `now` : les ressources s'accumulent, chaque événement
 * prévu (chantier, recherche, entraînement, apparition d'une bande ou d'un gisement, raid) arrive
 * à son heure, et tant que des armées sont dehors ou que la cité est assiégée, le monde avance
 * seconde par seconde (marches, batailles, récoltes, patrouilles). Tout cela même si personne ne regardait : c'est ce qui
 * permet au royaume de vivre hors connexion. Les secondes du monde tombent toujours aux mêmes
 * heures : avancer d'un coup ou seconde par seconde donne exactement le même résultat.
 */
export function advance(state: GameState, now: number): GameState {
  if (now <= state.updatedAt) return state
  return settle(state, now)
}

/** Joue tout ce qui arrive jusqu'à l'instant `now` (lui compris), puis la production jusque-là. */
export function settle(state: GameState, now: number): GameState {
  let current = state
  let sameInstant = 0
  for (;;) {
    const event = nextEvent(current)
    const tick = nextTick(current)
    const at = Math.min(event?.at ?? Infinity, tick ?? Infinity)
    // Une heure qui n'est pas un nombre (une partie abîmée) ferait tourner la boucle sans fin.
    if (Number.isNaN(at)) throw new Error('Une heure de la partie n’est pas un nombre')
    if (at > now) break
    const before = current.updatedAt
    // On produit avec l'état actuel jusqu'à l'événement (ou le pas du monde), puis on l'applique.
    current = accrue(current, at)
    current = event && event.at === at ? event.apply(current) : worldTick(current, at)
    // Garde-fou : une erreur dans les règles ne doit jamais faire tourner le jeu en boucle.
    sameInstant = at === before ? sameInstant + 1 : 0
    if (sameInstant > 10_000) throw new Error('Trop d’événements au même instant')
  }
  return accrue(current, now)
}

/**
 * Ajoute la production gagnée (moins l'entretien) entre `state.updatedAt` et `until`. Les réserves n'ont
 * pas de limite.
 */
function accrue(state: GameState, until: number): GameState {
  const resources = { ...state.resources }
  let from = state.updatedAt
  let rates = netPerHour(state)
  // Pendant que des bâtiments abîmés se réparent, la production grandit en ligne droite entre ces instants : compter
  // chaque morceau d'après ses deux bouts donne le résultat exact, que l'on avance d'un coup ou pas à pas.
  const bends = until > from ? outputBends(state, from, until) : null
  for (const at of bends ? [...bends, until] : []) {
    const later = netPerHour(state, at)
    for (const id of RESOURCE_IDS) resources[id] = growing(resources[id], rates[id], later[id], (at - from) / HOUR)
    from = at
    rates = later
  }
  const hours = Math.max(0, until - from) / HOUR
  for (const id of RESOURCE_IDS) {
    // Les réserves ne descendent jamais sous zéro. Quand la nourriture manque, les troupes ont faim (isStarving).
    resources[id] = Math.max(0, resources[id] + rates[id] * hours)
  }
  return { ...state, resources, updatedAt: Math.max(state.updatedAt, until) }
}

/** Une réserve après `hours` heures, quand ce qu'elle gagne chaque heure passe en ligne droite de `first` à `last` (jamais moins). */
function growing(amount: number, first: number, last: number, hours: number): number {
  if (first >= 0 || last <= 0) return Math.max(0, amount + ((first + last) / 2) * hours)
  // Elle baisse d'abord (sans passer sous zéro), puis remonte.
  const turn = (hours * -first) / (last - first)
  return Math.max(0, amount + (first / 2) * turn) + (last / 2) * (hours - turn)
}
