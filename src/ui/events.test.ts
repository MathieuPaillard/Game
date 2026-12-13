import { describe, expect, it } from 'vitest'
import { CHALLENGE_THEMES, FESTIVALS, type ActivityId } from '../game/config'
import { CONTRACT_TEXTS, challengeName, ofEvent, rewardTitle } from './events'

describe('les événements, en mots', () => {
  it('le nom d’un défi : son thème, tour à tour, même avant le premier ; ou sa fête', () => {
    const count = CHALLENGE_THEMES.length
    expect(challengeName('defi-0')).toEqual({ name: CHALLENGE_THEMES[0].name, icon: CHALLENGE_THEMES[0].icon })
    expect(challengeName(`defi-${count + 1}`).name).toBe(CHALLENGE_THEMES[1 % count].name)
    expect(challengeName('defi--1').name).toBe(CHALLENGE_THEMES[count - 1].name)
    const festival = FESTIVALS[0]
    expect(challengeName(`fete-${festival.id}-2026`)).toEqual({ name: festival.name, icon: festival.icon })
    expect(challengeName('inconnu')).toEqual({ name: 'Défi', icon: '🏆' })
  })

  it('le complément du nom d’un événement : son article se contracte', () => {
    expect(ofEvent('Les Récoltes')).toBe('des Récoltes')
    expect(ofEvent('Le Grand Tournoi')).toBe('du Grand Tournoi')
    expect(ofEvent('La Grande Chasse')).toBe('de La Grande Chasse')
    expect(ofEvent('Assaut des ombres')).toBe('d’Assaut des ombres')
  })

  it('d’où vient une récompense : un palier d’un défi, un contrat, le grand assaut', () => {
    const { name, icon } = challengeName('defi-0')
    expect(rewardTitle({ at: 0, resources: {}, kind: 'tier', challenge: 'defi-0', tier: 2 })).toBe(`${icon} Palier 2 ${ofEvent(name)}`)
    for (const kind of Object.keys(CONTRACT_TEXTS) as ActivityId[]) {
      expect(rewardTitle({ at: 0, resources: {}, kind: 'contract', day: 1, contract: kind })).toBe(
        `${CONTRACT_TEXTS[kind].icon} Contrat du jour rempli`,
      )
    }
    expect(rewardTitle({ at: 0, resources: {}, kind: 'assault' })).toBe('⚔️ Un raid du grand assaut repoussé')
  })
})
