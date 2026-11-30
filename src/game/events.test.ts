import { describe, expect, it } from 'vitest'
import { ASSAULT_HOUR, CHALLENGE_DAYS, CHALLENGE_THEMES, CONTRACTS_PER_DAY, CONTRACT_DAYS, EVENT_EPOCH, FESTIVALS } from './config.ts'
import {
  DAY,
  assaultAfter,
  challengeAt,
  challengesAt,
  contractsOf,
  dayOf,
  easter,
  festivalAt,
  festivalChallengeAt,
  invasionAt,
  nextInvasion,
  openContractDays,
} from './events.ts'

const HOUR = 60 * 60 * 1000
/** Un lundi de mars, loin de toute fête : la semaine est calme jusqu'au samedi. */
const MONDAY = Date.UTC(2026, 2, 2)

describe('le calendrier des événements', () => {
  it('les défis à paliers se suivent sans pause, et leurs thèmes tournent', () => {
    const first = challengeAt(EVENT_EPOCH)
    expect(first.startsAt).toBe(EVENT_EPOCH)
    expect(first.endsAt - first.startsAt).toBe(CHALLENGE_DAYS * DAY)
    let current = first
    const themes = []
    for (let i = 0; i < CHALLENGE_THEMES.length; i++) {
      themes.push(current.theme.id)
      const next = challengeAt(current.endsAt)
      expect(next.startsAt).toBe(current.endsAt)
      expect(next.id).not.toBe(current.id)
      current = next
    }
    expect(new Set(themes).size).toBe(CHALLENGE_THEMES.length)
    expect(current.theme.id).toBe(first.theme.id)
    // Avant le début du calendrier aussi.
    expect(challengeAt(EVENT_EPOCH - 1).endsAt).toBe(EVENT_EPOCH)
  })

  it('Pâques tombe au bon dimanche', () => {
    expect(easter(2024)).toBe(Date.UTC(2024, 2, 31))
    expect(easter(2025)).toBe(Date.UTC(2025, 3, 20))
    expect(easter(2026)).toBe(Date.UTC(2026, 3, 5))
    expect(easter(2027)).toBe(Date.UTC(2027, 2, 28))
  })

  it('les fêtes suivent l’année : la Nuit des Citrouilles, les Lanternes, Pâques, l’hiver qui chevauche le Nouvel An', () => {
    expect(festivalAt(Date.UTC(2026, 9, 31, 20))?.def.id).toBe('pumpkins')
    expect(festivalAt(Date.UTC(2026, 1, 17, 12))?.def.id).toBe('lanterns')
    expect(festivalAt(Date.UTC(2026, 3, 5))?.def.id).toBe('eggs')
    expect(festivalAt(Date.UTC(2026, 11, 25))?.def.id).toBe('winter')
    expect(festivalAt(Date.UTC(2027, 0, 2))?.def.id).toBe('winter')
    expect(festivalAt(MONDAY)).toBeNull()
    // Chaque fête a son défi, nommé d'après l'année où elle commence.
    expect(festivalChallengeAt(Date.UTC(2027, 0, 2))?.id).toBe('fete-winter-2026')
    expect(festivalChallengeAt(Date.UTC(2026, 9, 31))?.theme.id).toBe(FESTIVALS.find((f) => f.id === 'pumpkins')!.theme)
    expect(challengesAt(Date.UTC(2026, 9, 31))).toHaveLength(2)
    expect(challengesAt(MONDAY)).toHaveLength(1)
  })

  it('les contrats du jour sont toujours les mêmes pour un même jour, et changent d’un jour à l’autre', () => {
    const day = dayOf(MONDAY)
    expect(contractsOf(day)).toEqual(contractsOf(day))
    expect(contractsOf(day)).toHaveLength(CONTRACTS_PER_DAY)
    expect(new Set(contractsOf(day)).size).toBe(CONTRACTS_PER_DAY)
    const sets = new Set(Array.from({ length: 10 }, (_, i) => contractsOf(day + i).join(',')))
    expect(sets.size).toBeGreaterThan(1)
    expect(openContractDays(MONDAY + 5 * HOUR)).toEqual(Array.from({ length: CONTRACT_DAYS }, (_, i) => day - CONTRACT_DAYS + 1 + i))
  })

  it('une invasion chaque week-end, du samedi au lundi, et pendant les fêtes', () => {
    expect(invasionAt(MONDAY)).toBeNull()
    const saturday = MONDAY + 5 * DAY
    const weekend = invasionAt(saturday + 3 * HOUR)!
    expect(weekend.startsAt).toBe(saturday)
    expect(weekend.endsAt).toBe(saturday + 2 * DAY)
    expect(invasionAt(saturday + 2 * DAY - 1)?.id).toBe(weekend.id)
    expect(invasionAt(saturday + 2 * DAY)).toBeNull()
    expect(nextInvasion(MONDAY).startsAt).toBe(saturday)
    // Le thème change d'un week-end à l'autre.
    expect(invasionAt(saturday + 7 * DAY)?.theme.id).not.toBe(weekend.theme.id)
    // Pendant une fête, c'est son invasion, aux couleurs de la fête.
    expect(invasionAt(Date.UTC(2026, 9, 28))?.theme.id).toBe('pumpkins')
  })

  it('le grand assaut vient chaque samedi à 18 h UTC', () => {
    const saturday = MONDAY + 5 * DAY
    expect(assaultAfter(MONDAY)).toBe(saturday + ASSAULT_HOUR * HOUR)
    expect(assaultAfter(saturday + ASSAULT_HOUR * HOUR - 1)).toBe(saturday + ASSAULT_HOUR * HOUR)
    expect(assaultAfter(saturday + ASSAULT_HOUR * HOUR)).toBe(saturday + 7 * DAY + ASSAULT_HOUR * HOUR)
  })
})
