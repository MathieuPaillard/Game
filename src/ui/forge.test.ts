import { expect, it } from 'vitest'
import { GEAR_POWER, RACES, SPECIALTIES } from '../game/config'
import { newGame, noGear } from '../game/rules'
import { forgedText, gearEffect, specialtyEffect } from './forge'
import { newsBetween } from './news'

const T0 = Date.UTC(2026, 0, 1)

it('une pièce dit ce qu’elle donne', () => {
  expect(gearEffect('weapon', 10)).toBe(`+${Math.round(GEAR_POWER * 1000)} % d’attaque`)
  expect(gearEffect('armor', 10)).toBe(`+${Math.round(GEAR_POWER * 1000)} % de vie`)
})

it('le savoir-faire de chaque peuple se dit en chiffres', () => {
  for (const { id } of RACES) expect(specialtyEffect(id, 1)).toMatch(/^\+\d/)
})

it('une troupe montre ce que la Forge lui donne, savoir-faire compris', () => {
  const game = newGame('elves', T0)
  expect(forgedText(game, 'archer')).toBeNull()
  const forged = { ...game, gear: { ...noGear(), archer: { weapon: 1, armor: 0 }, warrior: { weapon: 1, armor: 0 } } }
  expect(forgedText(forged, 'archer')).toContain(SPECIALTIES.elves.name)
  expect(forgedText(forged, 'warrior')).toBe(gearEffect('weapon', 1))
})

it('une pièce finie pendant qu’on joue s’annonce', () => {
  const before = {
    ...newGame('elves', T0),
    crafting: { family: 'mage', piece: 'armor', targetLevel: 3, startedAt: T0, endsAt: T0 + 1000 } as const,
  }
  const news = newsBetween(before, { ...before, crafting: null, updatedAt: T0 + 1000 })
  expect(news.map((one) => one.text)).toEqual([expect.stringContaining('niveau 3 forgé')])
})
