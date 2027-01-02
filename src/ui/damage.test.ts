import { describe, expect, it } from 'vitest'
import { newGame, startRepair, type ConditionId, type GameState } from '../game/rules'
import { makeAwayReport } from './away'
import { conditionEffect, damagedOf, damageOf, damageStage, damageText } from './damage'
import { SIEGE, report } from './testReports'

const T0 = Date.UTC(2026, 0, 1)
const HOUR = 3_600_000

function game(values: Partial<Record<ConditionId, number>>): GameState {
  const base = newGame('humans', T0)
  const conditions: GameState['conditions'] = {}
  for (const [id, value] of Object.entries(values) as [ConditionId, number][]) {
    conditions[id] = { value, at: T0, repair: null, day: { floor: 0, until: T0 } }
  }
  return { ...base, levels: { ...base.levels, farm: 2, walls: 2 }, resources: { ...base.resources, wood: 1e6, stone: 1e6 }, conditions }
}

describe('l’état à l’écran', () => {
  it('trois paliers visuels', () => {
    expect([100, 80.1, 80, 50, 49.9, 0].map(damageStage)).toEqual(['intact', 'intact', 'worn', 'worn', 'ruined', 'ruined'])
  })

  it('dit l’état, le palier et l’avancement de la réparation ; un bâtiment pas construit est intact', () => {
    const hurt = game({ farm: 40, academy: 20 })
    expect(damageOf(hurt, 'farm', T0)).toEqual({ id: 'farm', condition: 40, percent: 40, stage: 'ruined', repair: null })
    expect(damageOf(hurt, 'academy', T0)).toMatchObject({ percent: 100, stage: 'intact' })
    expect(damageOf(game({ farm: 99.6 }), 'farm', T0).percent).toBe(99)
    const started = startRepair(hurt, 'farm', T0)
    const { endsAt } = started.conditions.farm!.repair!
    const half = damageOf(started, 'farm', (T0 + endsAt) / 2)
    expect(half.repair?.progress).toBeCloseTo(0.5)
    expect(half.repair?.left).toBe((endsAt - T0) / 2)
    expect(half.stage).toBe('worn')
    expect(damageOf(started, 'farm', endsAt)).toMatchObject({ percent: 100, repair: null })
    expect(damagedOf(started, T0).map((one) => one.id)).toEqual(['farm'])
  })

  it('dit ce que change l’état', () => {
    expect(conditionEffect('walls', 100)).toMatch(/125 %/)
    expect(conditionEffect('garrison', 60)).toMatch(/100 %/)
    expect(conditionEffect('farm', 100)).toBe('')
    expect(conditionEffect('farm', 40)).toMatch(/75 %/)
  })

  it('le résumé « Bon retour » dit les dégâts, ce qui reste à réparer, et les réparations finies', () => {
    const before = startRepair(game({ farm: 40 }), 'farm', T0)
    const damage = [{ id: 'walls' as const, from: 100, to: 60 }]
    const after: GameState = {
      ...before,
      updatedAt: T0 + 2 * HOUR,
      conditions: { ...before.conditions, walls: { value: 60, at: T0 + 2 * HOUR, repair: null, day: { floor: 50, until: T0 } } },
      reports: [report({ at: T0 + HOUR, outcome: 'defeat', army: null, siege: { ...SIEGE, damage } })],
    }
    const events = makeAwayReport(before, after)!.events
    expect(events).toContain('🧱 Un assaut a abîmé ta cité (Remparts −40 %). Il reste à réparer : Remparts à 60 %.')
    expect(events).toContain('🧱 Réparation terminée : Ferme.')
    expect(damageText('humans', undefined)).toBe('')
  })
})
