import { describe, expect, it } from 'vitest'
import { DRAGON_NATURES, FORT_HITS } from '../game/config'
import { ENCAMPMENTS } from '../game/geography'
import { getPlace } from '../game/holy'
import { armyOf, getHeroDef, type CitySpy, type GuildPost, type Scout, type ScoutReport, type ScoutTarget } from '../game/rules'
import { formatAmount, formatArmy, formatDuration, resourcesText } from './format'
import { foundText, lastSpyReport, scoutGoalText, scoutStatus, spyLines } from './scouting'

const MORGANE = { account: 2, name: 'Morgane', tag: 'LYS' }
const LYS = { id: 1, name: 'Les Lys', tag: 'LYS' }
const TOWER: GuildPost = { post: { type: 'structure', id: 7, kind: 'tower' }, guild: LYS }
const FORT: GuildPost = { post: { type: 'structure', id: 8, kind: 'fort' }, guild: LYS }
const SHRINE = getPlace('shrine-1-1')!
const MINUTE = 60_000

/** Une cité espionnée : rien dedans, sauf ce que le test y met. */
function city(spied: Partial<CitySpy> = {}): CitySpy {
  return {
    type: 'city',
    castle: 12,
    troops: armyOf(),
    wounded: 0,
    guards: 0,
    walls: 0,
    dragon: null,
    armiesOut: 0,
    plunder: {},
    shieldUntil: 0,
    ...spied,
  }
}

/** Un rapport d'éclaireur sur une cible. */
function report(id: number, target: ScoutTarget, done = true): Extract<ScoutReport, { kind: 'scout' }> {
  return {
    kind: 'scout',
    id,
    at: id * MINUTE,
    target,
    place: SHRINE.position,
    result: done ? { type: 'missed' } : null,
    found: { places: [], encampments: [] },
  }
}

describe('les éclaireurs, en mots', () => {
  it('ce que va voir un éclaireur : une cité, un poste, ou la région d’un endroit', () => {
    expect(scoutGoalText({ type: 'player', ...MORGANE }, SHRINE.position)).toBe('la cité de Morgane [LYS]')
    expect(scoutGoalText({ type: 'post', ...TOWER }, SHRINE.position)).toBe('la tour de [LYS]')
    expect(scoutGoalText({ type: 'post', ...FORT }, SHRINE.position)).toBe('le fort de [LYS]')
    expect(scoutGoalText({ type: 'post', post: { type: 'place', place: SHRINE.id }, guild: LYS }, SHRINE.position)).toBe(SHRINE.name)
    // Le nom d'un lieu saint porte celui de sa région : « Sanctuaire · Forêt des Murmures ».
    expect(scoutGoalText({ type: 'point' }, SHRINE.position)).toBe(SHRINE.name.split(' · ')[1])
  })

  it('où en est un éclaireur : en route, sur place, puis sur le retour', () => {
    const scout: Scout = {
      id: 1,
      target: { type: 'point' },
      spy: null,
      place: SHRINE.position,
      route: [],
      departAt: 0,
      arriveAt: 10 * MINUTE,
      arrived: false,
      returnAt: 20 * MINUTE,
      result: null,
    }
    expect(scoutStatus(scout, 4 * MINUTE)).toBe(`arrive dans ${formatDuration(6 * MINUTE)}`)
    expect(scoutStatus(scout, 10 * MINUTE)).toBe('arrivé, il regarde…')
    expect(scoutStatus({ ...scout, arrived: true }, 15 * MINUTE)).toBe(`rentre dans ${formatDuration(5 * MINUTE)}`)
  })
})

describe('ce qu’a vu un éclaireur en espionnant', () => {
  it('personne : la cité était partie, ou le poste tombé', () => {
    expect(spyLines({ type: 'missed' }, 0)).toEqual(['Il n’a trouvé personne : la cité avait changé de place, ou le poste était tombé.'])
  })

  it('une cité vide, sans défense : chaque ligne le dit', () => {
    expect(spyLines(city(), 0)).toEqual([
      'Château niveau 12.',
      'Troupes dans la cité : aucune.',
      'Pas de Remparts.',
      'Aucun dragon pour la défendre.',
      'Toutes ses armées sont rentrées.',
      'À piller (si une armée victorieuse pouvait tout porter) : rien.',
    ])
  })

  it('une cité défendue : ses troupes, ses blessés, ses Remparts, son dragon, ses armées dehors, et son abri', () => {
    const troops = armyOf({ warrior: 40, archer: 10 })
    const nature = DRAGON_NATURES[0]
    const lines = spyLines(
      city({
        troops,
        wounded: 3,
        walls: 4,
        guards: 120,
        dragon: { level: 5, nature: nature.id },
        armiesOut: 2,
        plunder: { food: 500 },
        shieldUntil: 30 * MINUTE,
      }),
      10 * MINUTE,
    )
    expect(lines).toEqual([
      'Château niveau 12.',
      `Troupes dans la cité : ${formatArmy(troops)}.`,
      'Blessés à l’Hôpital : 3.',
      'Remparts niveau 4 : 120 gardes.',
      `🐉 Son dragon (${nature.name}), niveau 5, est dans son aire.`,
      '2 armées dehors.',
      `À piller (si une armée victorieuse pouvait tout porter) : ${resourcesText({ food: 500 })}.`,
      `Elle était à l’abri des attaques encore ${formatDuration(20 * MINUTE)}.`,
    ])
  })

  it('la puissance présente, avec son détail ; avec des armées dehors, le total reste inconnu', () => {
    const power = { city: 800, troops: 450, gear: 0, heroes: 200, dragon: 0 }
    const told = (armiesOut: number) => spyLines(city({ power, armiesOut }), 0)
    expect(told(0)[1]).toBe(
      `⚡ Puissance dans la cité : ${formatAmount(1450)} (bâtiments et recherches ${formatAmount(800)} · troupes 450 · héros 200).`,
    )
    expect(told(0)).toContain('Toutes ses armées sont rentrées.')
    expect(told(1)[1]).toBe(told(0)[1])
    expect(told(1)).toContain('1 armée dehors : sa puissance totale reste inconnue.')
  })

  it('une garnison : la puissance de chaque armée, puis de toutes', () => {
    const army = (name: string, power: number) => ({
      player: { account: 3, name, tag: 'LYS' },
      troops: armyOf({ rider: 25 }),
      hero: null,
      dragon: false,
      power,
    })
    const armies = [army('Morgane', 400), army('Perceval', 300)]
    const lines = spyLines({ type: 'post', armies, hits: null }, 0)
    expect(lines[1]).toBe(`Morgane [LYS] : ${formatArmy(armyOf({ rider: 25 }))} · ⚡ 400`)
    expect(lines.at(-1)).toBe('⚡ Puissance de la garnison : 700.')
    expect(spyLines({ type: 'post', armies: [armies[0]], hits: null }, 0)).toHaveLength(2)
  })

  it('un poste que personne ne garde ; un fort, et les victoires qui l’ont entamé', () => {
    expect(spyLines({ type: 'post', armies: [], hits: null }, 0)).toEqual(['Personne ne le garde.'])
    expect(spyLines({ type: 'post', armies: [], hits: 0 }, 0)).toEqual([
      'Personne ne le garde.',
      `Le fort est intact : il tombe à la ${FORT_HITS}e victoire.`,
    ])
    expect(spyLines({ type: 'post', armies: [], hits: 1 }, 0)[1]).toBe(`Le fort a déjà cédé 1 victoire sur ${FORT_HITS}.`)
  })

  it('la garnison d’un poste : chaque armée, son joueur, ses troupes, son héros et son dragon', () => {
    const troops = armyOf({ rider: 25 })
    const hero = getHeroDef('ysolde')
    const lines = spyLines(
      {
        type: 'post',
        armies: [
          { player: MORGANE, troops, hero: 'ysolde', dragon: true },
          { player: { account: 3, name: 'Perceval', tag: 'LYS' }, troops: armyOf(), hero: null, dragon: false },
        ],
        hits: null,
      },
      0,
    )
    expect(lines).toEqual([
      'Sa garnison : 2 armées.',
      `Morgane [LYS] : ${formatArmy(troops)} + ${hero.icon} ${hero.name} + 🐉 son dragon`,
      'Perceval [LYS] : personne',
    ])
  })
})

describe('les rapports d’éclaireurs', () => {
  it('ce qu’une exploration a découvert : les lieux saints, puis les grands campements', () => {
    const camp = ENCAMPMENTS[0]
    const found = { ...report(1, { type: 'point' }), found: { places: [SHRINE.id], encampments: [camp.id] } }
    expect(foundText(found)).toBe(`${SHRINE.icon} ${SHRINE.name} · ⛺ ${camp.name}`)
    expect(foundText(report(1, { type: 'point' }))).toBe('')
    // En ligne, les boss qu'il a étudiés, et leur vie ce jour-là.
    const studied = { ...report(1, { type: 'point' }), bosses: [{ kind: 'hydra' as const, life: 63, place: { x: 0, y: 0 } }] }
    expect(foundText(studied)).toBe('💀 Hydre à cinq têtes (63 % de vie)')
  })

  it('le dernier rapport sur une cible : le plus récent d’abord, et seulement s’il est écrit', () => {
    const morgane = { type: 'player' as const, ...MORGANE }
    const isMorgane = (target: ScoutTarget) => target.type === 'player' && target.account === MORGANE.account
    // Les rapports sont rangés du plus récent au plus ancien.
    const reports: ScoutReport[] = [
      report(4, morgane, false),
      { kind: 'spied', id: 3, at: 3 * MINUTE, spy: MORGANE },
      report(2, morgane),
      report(1, morgane),
    ]
    expect(lastSpyReport(reports, isMorgane)?.id).toBe(2)
    expect(lastSpyReport(reports, (target) => target.type === 'post')).toBeNull()
  })
})
