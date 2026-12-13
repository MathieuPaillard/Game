import { describe, expect, it } from 'vitest'
import { agree, of, ofResource, playerName, plural } from './words.ts'

describe('les petites règles de français', () => {
  it('« de » s’élide devant une voyelle ou un h, accentués ou non, en majuscule ou non', () => {
    expect(of('Morgane')).toBe('de Morgane')
    expect(of('Arthur')).toBe('d’Arthur')
    expect(of('Ysolde')).toBe('d’Ysolde')
    expect(of('Hélène')).toBe('d’Hélène')
    expect(of('élan')).toBe('d’élan')
    expect(of('Ásgeir')).toBe('d’Ásgeir')
    expect(of('Œdipe')).toBe('d’Œdipe')
    expect(of('Ç')).toBe('de Ç')
  })

  it('le nom d’une ressource, après « de »', () => {
    expect(ofResource('gold')).toBe('d’or')
    expect(ofResource('stone')).toBe('de pierre')
  })

  it('un mot s’accorde au-delà de 1, pas à 0 ni à 1', () => {
    expect(agree(0, 'jouée')).toBe('jouée')
    expect(agree(1, 'jouée')).toBe('jouée')
    expect(agree(2, 'jouée')).toBe('jouées')
    expect(plural(1, 'armée')).toBe('1 armée')
    expect(plural(3, 'armée')).toBe('3 armées')
  })

  it('un joueur porte le sigle de sa guilde, s’il en a une', () => {
    expect(playerName({ name: 'Morgane', tag: 'LYS' })).toBe('Morgane [LYS]')
    expect(playerName({ name: 'Arthur', tag: null })).toBe('Arthur')
  })
})
