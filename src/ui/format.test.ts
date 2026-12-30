import { describe, expect, it } from 'vitest'
import { RESOURCES, TRAVEL_STONE } from '../game/config'
import { armyOf, getMonster, getUnit } from '../game/rules'
import {
  formatAgo,
  formatAmount,
  formatArmy,
  formatClock,
  formatDuration,
  formatMonsters,
  formatRate,
  formatShort,
  resourcesText,
} from './format'

// Le français sépare les milliers par une espace fine insécable, et l'abréviation par une espace insécable.
const THIN = '\u202f'
const NBSP = '\u00a0'
const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

describe('les nombres', () => {
  it('une quantité s’arrondit vers le bas : on n’affiche que ce qu’on possède', () => {
    expect(formatAmount(12345.6)).toBe(`12${THIN}345`)
    expect(formatAmount(0.9)).toBe('0')
  })

  it('une grande quantité s’abrège, pour tenir dans la barre, arrondie vers le bas elle aussi', () => {
    expect(formatShort(99_999)).toBe(`99${THIN}999`)
    expect(formatShort(123_456)).toBe(`123,4${NBSP}k`)
    expect(formatShort(999_999)).toBe(`999,9${NBSP}k`)
    expect(formatShort(1_299_999)).toBe(`1,2${NBSP}M`)
    expect(formatShort(2_000_000)).toBe(`2${NBSP}M`)
  })

  it('un débit porte son signe', () => {
    expect(formatRate(1800.4)).toBe(`+1${THIN}800/h`)
    expect(formatRate(-120)).toBe('−120/h')
    expect(formatRate(0)).toBe('+0/h')
  })
})

describe('les ressources, les armées et les monstres', () => {
  it('des ressources : seulement celles dont on a au moins une, puis les pierres de passage', () => {
    const { food, gold } = RESOURCES
    expect(resourcesText({ food: 1200, wood: 0.5, gold: 30 })).toBe(`${food.icon} 1${THIN}200 · ${gold.icon} 30`)
    expect(resourcesText({}, 2)).toBe(`${TRAVEL_STONE.icon} 2`)
    expect(resourcesText({})).toBe('')
  })

  it('une armée : chaque troupe présente, avec son nom et son nombre', () => {
    const warrior = getUnit('warrior')
    const archer = getUnit('archer')
    expect(formatArmy(armyOf({ warrior: 12, archer: 3 }))).toBe(`${warrior.icon} ${warrior.name} 12 · ${archer.icon} ${archer.name} 3`)
    expect(formatArmy(armyOf())).toBe('')
  })

  it('des monstres : seulement ceux qui sont là', () => {
    const wolf = getMonster('wolf')
    expect(formatMonsters({ wolf: 12, goblin: 0 })).toBe(`${wolf.icon} ${wolf.name} 12`)
  })
})

describe('les durées', () => {
  it('le temps écoulé depuis un événement', () => {
    expect(formatAgo(59 * SECOND)).toBe('à l’instant')
    expect(formatAgo(5 * MINUTE)).toBe('il y a 5 min')
    expect(formatAgo(2 * HOUR + 59 * MINUTE)).toBe('il y a 2 h')
    expect(formatAgo(3 * DAY)).toBe('il y a 3 j')
  })

  it('un compte à rebours court arrondit à la seconde au-dessus', () => {
    expect(formatClock(75 * SECOND)).toBe('1:15')
    expect(formatClock(74.2 * SECOND)).toBe('1:15')
    expect(formatClock(2 * HOUR)).toBe('2 h 00')
    expect(formatClock(3 * DAY)).toBe('3 j')
    expect(formatClock(-5 * SECOND)).toBe('0:00')
  })

  it('une durée en mots, sans les unités nulles', () => {
    expect(formatDuration(75 * SECOND)).toBe('1 min 15 s')
    expect(formatDuration(2 * MINUTE)).toBe('2 min')
    expect(formatDuration(45 * SECOND)).toBe('45 s')
    expect(formatDuration(HOUR + 5 * MINUTE)).toBe('1 h 05 min')
    expect(formatDuration(3 * HOUR)).toBe('3 h')
    expect(formatDuration(9 * DAY + 3 * HOUR)).toBe('9 j 3 h')
    expect(formatDuration(2 * DAY)).toBe('2 j')
  })
})
