import { describe, expect, it } from 'vitest'
import { NODE_KINDS, TRAVEL_STONE } from '../game/config'
import { armyOf, getBuilding, newGame, startMarch, type Band, type GameState } from '../game/rules'
import { makeAwayReport } from './away'
import { resourcesText } from './format'
import { newsBetween } from './news'
import { bandLabel } from './battleLog'
import { newBand } from '../game/spawns'
import { MORGANE } from './testReports'
import { allyRaids, bandName, incomingRaids } from './world'

const T0 = Date.UTC(2026, 0, 1)
const MINUTE = 60_000

/** Une partie neuve, avec un chantier en cours sur la Ferme, qui finit dans une minute. */
function building(): GameState {
  const game = newGame('humans', T0)
  return { ...game, constructions: [{ building: 'farm', targetLevel: 2, startedAt: T0, endsAt: T0 + MINUTE }] }
}

describe('les nouvelles qui s’annoncent pendant qu’on joue', () => {
  it('rien de neuf : rien à annoncer', () => {
    const game = building()
    expect(newsBetween(game, { ...game, updatedAt: T0 + 1000 })).toEqual([])
  })

  it('un convoi de la guilde s’annonce à son départ, puis à son arrivée, et au « Bon retour »', () => {
    const game = newGame('humans', T0)
    const convoy = { id: 1, from: 'Arthur', resources: { wood: 900 }, sentAt: T0, arriveAt: T0 + 60 * MINUTE, arrived: false }
    const coming = { ...game, convoys: [convoy] }
    const load = resourcesText(convoy.resources)
    expect(newsBetween(game, coming)).toEqual([{ text: `🐎 Arthur t’envoie un convoi : ${load}, dans 1 h`, good: true }])
    expect(newsBetween(coming, coming)).toEqual([])
    const arrived = { ...coming, convoys: [{ ...convoy, arrived: true }] }
    expect(newsBetween(coming, arrived)).toEqual([{ text: `🐎 Le convoi d’Arthur est arrivé : ${load}`, good: true }])
    const later = { ...arrived, updatedAt: T0 + 120 * MINUTE }
    expect(makeAwayReport(coming, later)?.events).toContain(`🐎 Un convoi d’Arthur est arrivé : ${load}.`)
    expect(makeAwayReport(later, { ...later, updatedAt: T0 + 240 * MINUTE })?.events ?? []).not.toContainEqual(
      expect.stringContaining('convoi'),
    )
  })

  it('un chantier terminé s’annonce, en bonne nouvelle', () => {
    const before = building()
    const after = { ...before, constructions: [], updatedAt: T0 + MINUTE }
    expect(newsBetween(before, after)).toEqual([{ text: `🔨 ${getBuilding('farm').name} : niveau 2 terminé`, good: true }])
  })

  it('un chantier qui disparaît avant sa fin (annulé, recommencé) ne s’annonce pas', () => {
    const before = building()
    expect(newsBetween(before, { ...before, constructions: [], updatedAt: T0 + 1000 })).toEqual([])
  })

  it('un gisement pris avant une armée s’annonce une fois, et se raconte au retour', () => {
    const game = { ...building(), constructions: [], nodes: [], troops: armyOf({ warrior: 10 }) }
    const before = startMarch(game, { type: 'point', x: game.city.x + 50, y: game.city.y }, armyOf({ warrior: 10 }), T0)
    const outrun = { at: T0 + 1000, by: { account: 2, name: 'Arthur', tag: null }, resource: 'wood' as const }
    const after = { ...before, armies: [{ ...before.armies[0], outrun }], updatedAt: T0 + 5 * MINUTE }
    const text = `⛏️ Trop tard : l’armée d’Arthur était la première à ce gisement (${NODE_KINDS.wood.name}).`
    expect(newsBetween(before, after)).toEqual([{ text, good: false }])
    expect(newsBetween(after, after)).toEqual([])
    expect(makeAwayReport(before, after)?.events).toContain(text)
  })

  it('une pierre de passage gagnée s’annonce ; plusieurs, avec leur nombre', () => {
    const before = building()
    expect(newsBetween(before, { ...before, travelStones: before.travelStones + 1 })).toEqual([
      { text: `${TRAVEL_STONE.icon} Une ${TRAVEL_STONE.name.toLowerCase()} !`, good: true },
    ])
    expect(newsBetween(before, { ...before, travelStones: before.travelStones + 2 })[0].text).toBe(
      `${TRAVEL_STONE.icon} 2 ${TRAVEL_STONE.plural.toLowerCase()} !`,
    )
  })

  it('un lieu saint pris par la guilde s’annonce ; perdu, en mauvaise nouvelle', () => {
    const before = { ...building(), guild: { techs: {} } }
    const holding = { ...before, guild: { techs: {}, places: ['altar'] } }
    const [taken] = newsBetween(before, holding)
    expect(taken.good).toBe(true)
    expect(taken.text).toContain('Ta guilde prend un lieu saint')
    const [lost] = newsBetween(holding, before)
    expect(lost.good).toBe(false)
    expect(lost.text).toContain('Ta guilde a perdu un lieu saint')
  })

  it('une bande qui part aider les siens s’annonce une fois, en mauvaise nouvelle', () => {
    const base = newGame('humans', T0)
    const band = base.bands[0]
    const quiet = { ...base, bands: [band] }
    const helping = { ...quiet, bands: [{ ...band, since: null, chase: { army: 1, position: band.home, help: 7 } }] }
    expect(newsBetween(quiet, helping)).toEqual([{ text: `📯 Renforts ennemis : ${bandName(band)} accourt !`, good: false }])
    expect(newsBetween(helping, helping)).toEqual([])
  })

  it('un raid arrêté par la guilde s’annonce une fois, et se raconte au retour', () => {
    const before = { ...building(), constructions: [] }
    const rescue = { at: T0 + 1000, kind: 'wolves' as const, level: 2, assault: false, by: [MORGANE] }
    const after = { ...before, rescues: [rescue], updatedAt: T0 + 5 * MINUTE }
    const text = `🤝 Morgane [LYS] a arrêté un raid qui marchait sur ta cité : ${bandLabel('wolves', 2)}`
    expect(newsBetween(before, after)).toEqual([{ text, good: true }])
    expect(newsBetween(after, { ...after, updatedAt: after.updatedAt + 1000 })).toEqual([])
    expect(makeAwayReport(before, after)?.events).toContain(`${text}.`)
  })

  it('le raid qui vise un allié s’annonce tant que personne ne l’arrête, et ne passe pas pour un raid contre soi', () => {
    const game = { ...building(), constructions: [] }
    const home = { x: 900, y: 0 }
    const band = { ...newBand(7, 'wolves', 2, home, { wolf: 9 }, 1, T0), raid: true, goal: { x: 0, y: 0 } }
    const raid = { ...band, victim: { player: MORGANE, ally: true } }
    const seen = (changes: Partial<Band>) => allyRaids({ ...game, bands: [{ ...raid, ...changes }] })
    expect(seen({})).toMatchObject([{ player: MORGANE, siege: false }])
    expect(seen({ taken: { by: MORGANE, position: home, fighting: true }, since: null })).toMatchObject([{ siege: true, arrival: null }])
    expect(seen({ taken: { by: { ...MORGANE, account: 3 }, position: home, fighting: true }, since: null })).toEqual([])
    expect(seen({ victim: { player: MORGANE, ally: false } })).toEqual([])
    expect(incomingRaids({ ...game, bands: [raid] })).toEqual([])
    expect(bandName(raid)).toBe(`Raid sur la cité de Morgane [LYS] : ${bandLabel('wolves', 2)}`)
  })
})
