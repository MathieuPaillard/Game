import { describe, expect, it } from 'vitest'
import { armyOf, newGame, type GameState } from '../game/rules'
import { readSettings } from './audio'
import { battleSound, battleVoices, CRIES, eventSound, fightMusic, nextCalm } from './sounds'
import { MORGANE, report, round } from './testReports'

const T0 = Date.UTC(2026, 0, 1)
const before = newGame('humans', T0)
/** La partie une seconde plus tard, avec ce que le test y change. */
const later = (changes: object, from: GameState = before) => ({ ...from, updatedAt: T0 + 1000, ...changes }) as GameState

describe('les sons des événements', () => {
  it('rien de neuf, rien à entendre', () => {
    expect(eventSound(before, later({}))).toBeNull()
  })

  it('le cor sonne quand un raid ou un autre joueur se met en marche, une seule fois', () => {
    const raid = later({ bands: [...before.bands, { ...before.bands[0], id: 9999, raid: true }] })
    expect(eventSound(before, raid)).toBe('cor')
    expect(eventSound(raid, { ...raid, updatedAt: T0 + 2000 })).toBeNull()
    const attack = { id: 1, attacker: MORGANE, route: [], departAt: T0, arriveAt: T0 + 60_000, result: null }
    expect(eventSound(before, later({ incoming: [attack] }))).toBe('cor')
  })

  it('un chantier fini donne le marteau, et le Château sa fanfare', () => {
    const levels = before.levels
    const works = (building: string) => later({ constructions: [{ building, targetLevel: 9, startedAt: T0, endsAt: T0 + 500 }] })
    expect(eventSound(works('farm'), later({ levels: { ...levels, farm: levels.farm + 1 } }))).toBe('chantier')
    expect(eventSound(works('castle'), later({ levels: { ...levels, castle: levels.castle + 1 } }))).toBe('niveau')
  })

  it('une bataille finie : victoire, défaite, ou rien pour une retraite et un piège', () => {
    const heard = (changes: Parameters<typeof report>[0]) => eventSound(before, later({ reports: [report({ at: T0 + 500, ...changes })] }))
    expect(heard({})).toBe('victoire')
    expect(heard({ outcome: 'defeat' })).toBe('defaite')
    expect(heard({ outcome: 'retreat', routed: true })).toBe('defaite')
    expect(heard({ outcome: 'retreat' })).toBeNull()
    expect(heard({ foe: { type: 'trap' } as never })).toBeNull()
  })

  it('un objectif réclamé ou un butin rapporté tinte, une armée rentrée à vide non', () => {
    expect(eventSound(before, later({ quests: ['premier'] }))).toBe('pieces')
    const outside = (wood: number) => ({ ...before, armies: [{ id: 1, load: { wood } }] }) as unknown as GameState
    expect(eventSound(outside(50), later({}))).toBe('pieces')
    expect(eventSound(outside(0), later({}))).toBeNull()
  })

  it('au retour d’une absence, tout se tait', () => {
    expect(eventSound(before, later({ quests: ['premier'], updatedAt: T0 + 60_000 }))).toBeNull()
  })
})

describe('les sons des combats', () => {
  /** Une bataille à sa première manche, menée par une armée (ou la cité, null). */
  const fight = (army: number | null, health: Parameters<typeof armyOf>[0], last = round()) =>
    later({ battles: [{ id: 1, round: 1, allies: [{ army, health: armyOf(health), rounds: [last] }], foes: [] }] })

  it('les coups suivent la troupe qui domine', () => {
    expect(battleSound(before, fight(1, { warrior: 100 }), true)).toBe('epees')
    expect(battleSound(before, fight(1, { archer: 100 }), true)).toBe('fleches')
  })

  it('le souffle du dragon passe avant les soins, et les soins avant les coups', () => {
    const raised = { warrior: 2 }
    expect(battleSound(before, fight(1, { warrior: 100 }, round({ raised })), true)).toBe('soins')
    expect(battleSound(before, fight(1, { warrior: 100 }, round({ raised, breath: { foes: 1, damage: 5 } })), true)).toBe('feu')
  })

  it('devant la cité, on n’entend que le siège, et chaque manche une seule fois', () => {
    expect(battleSound(before, fight(1, { warrior: 100 }), false)).toBeNull()
    const siege = fight(null, { warrior: 100 })
    expect(battleSound(before, siege, false)).toBe('epees')
    expect(battleSound(siege, { ...siege, updatedAt: T0 + 2000 }, false)).toBeNull()
  })
})

describe('les cris', () => {
  const fight = (army: number | null, foes: object[], last = round(), dragon: object | null = null) =>
    later({ battles: [{ id: 1, round: 1, allies: [{ army, rounds: [last], dragon }], foes }] })

  it('les monstres encore debout et tes soldats crient, pas les monstres tombés', () => {
    const foes = [{ health: { wolf: 12, goblin: 0 } }, { health: { bear: 5, spider: 3 } }]
    expect(battleVoices(before, fight(1, foes), true).sort()).toEqual(['betes', 'insectes', 'soldats'])
  })

  it('on entend tomber tes soldats, et rugir ton dragon tant qu’il se bat', () => {
    const lost = round({ lost: { warrior: 3 } })
    expect(battleVoices(before, fight(1, [], lost, { health: 10 }), true).sort()).toEqual(['geants', 'soldats', 'tombes'])
    expect(battleVoices(before, fight(1, [], round(), { health: 0 }), true)).toEqual(['soldats'])
  })

  it('devant la cité, seul le siège crie, et chaque manche une seule fois', () => {
    expect(battleVoices(before, fight(1, []), false)).toEqual([])
    const siege = fight(null, [])
    expect(battleVoices(before, siege, false)).toEqual(['soldats'])
    expect(battleVoices(siege, { ...siege, updatedAt: T0 + 2000 }, false)).toEqual([])
  })

  it('chaque voix a au moins deux cris, et chaque cri son fichier', () => {
    const files = Object.keys(import.meta.glob('./sons/cris/*.mp3'))
    for (const cries of Object.values(CRIES)) {
      expect(cries.length).toBeGreaterThan(1)
      for (const { file } of cries) expect(files).toContain(`./sons/cris/${file}.mp3`)
    }
  })
})

describe('la musique', () => {
  const battle = (army: number | null) => later({ battles: [{ id: 1, round: 1, allies: [{ army }], foes: [] }] })

  it('passe au combat quand une bataille est à l’écran, et s’attarde un peu quand elle en sort', () => {
    expect(fightMusic(battle(1), T0, T0)).toBe(true)
    expect(fightMusic(battle(1), T0, T0 + 5000)).toBe(true)
    expect(fightMusic(battle(1), T0, T0 + 60_000)).toBe(false)
  })

  it('une bataille qu’on n’a pas vue ne la change pas, un siège toujours', () => {
    expect(fightMusic(battle(1), -Infinity, T0)).toBe(false)
    expect(fightMusic(battle(null), -Infinity, T0)).toBe(true)
  })

  it('la bataille finie, la paix revient aussitôt', () => {
    expect(fightMusic(later({ battles: [] }), T0, T0)).toBe(false)
  })

  it('devant la cité, la harpe et la brume alternent ; ailleurs, la brume seule', () => {
    expect([nextCalm('city', null), nextCalm('city', 'harpe'), nextCalm('city', 'brume')]).toEqual(['harpe', 'brume', 'harpe'])
    expect([nextCalm('world', null), nextCalm('world', 'brume')]).toEqual(['brume', 'brume'])
  })
})

describe('les réglages du son', () => {
  it('garde ce qui a un sens, et remplace le reste', () => {
    const usual = readSettings(null)
    expect(readSettings('{abîmé')).toEqual(usual)
    expect(readSettings('null')).toEqual(usual)
    expect(readSettings(JSON.stringify({ on: false, effects: 20, music: 900 }))).toEqual({ ...usual, on: false, effects: 20 })
  })
})
