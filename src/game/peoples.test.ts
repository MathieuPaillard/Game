import { describe, expect, it } from 'vitest'
import { BUILDINGS, QUESTS, RACES } from './config.ts'
import { buildingNameOf, inWordsOf } from './peoples.ts'

describe('les noms des bâtiments de chaque peuple', () => {
  it('les humains gardent les noms des règles', () => {
    expect(inWordsOf('humans', 'Construis d’abord la Caserne')).toBe('Construis d’abord la Caserne')
  })

  it('le petit mot d’avant s’accorde avec le nouveau nom', () => {
    expect(inWordsOf('elves', 'Améliore le Château au niveau 2.')).toBe('Améliore l’Arbre-Palais au niveau 2.')
    expect(inWordsOf('elves', 'une part du Château')).toBe('une part de l’Arbre-Palais')
    expect(inWordsOf('elves', 'Construis l’Entrepôt')).toBe('Construis les Celliers-racines')
    expect(inWordsOf('dwarves', 'Blessés à l’Hôpital')).toBe('Blessés aux Bains de vapeur')
    expect(inWordsOf('dwarves', 'niveaux d’Académie, puis de Caserne')).toBe('niveaux de Salle des plans, puis de Salle des haches')
    expect(inWordsOf('orcs', 'Nécessite l’Académie niveau 4')).toBe('Nécessite la Hutte des anciens niveau 4')
    expect(inWordsOf('orcs', 'les gardes des Remparts, sur ses Remparts')).toBe('les gardes de la Palissade d’os, sur sa Palissade d’os')
    expect(inWordsOf('orcs', 'Améliore ta Ferme')).toBe('Améliore ton Enclos à sangliers')
    expect(inWordsOf('orcs', 'Le Château grandit')).toBe('La Forteresse des crocs grandit')
  })

  it('les noms communs et les autres mots ne changent pas', () => {
    const text = 'Fermer. Les remparts et un entrepôt solide, à l’Hôtel'
    expect(inWordsOf('orcs', text)).toBe(text)
  })

  it('chaque bâtiment a son nom chez chaque peuple, et un seul', () => {
    for (const { id } of RACES) {
      const names = BUILDINGS.map((building) => buildingNameOf(id, building.id))
      expect(new Set(names).size).toBe(BUILDINGS.length)
      for (const building of BUILDINGS) expect(inWordsOf(id, building.name)).toBe(buildingNameOf(id, building.id))
    }
  })

  it('aucun objectif ne garde un nom des humains chez les orcs', () => {
    for (const quest of QUESTS)
      for (const text of [quest.name, quest.action, quest.description])
        for (const { name } of BUILDINGS) expect(inWordsOf('orcs', text)).not.toMatch(new RegExp(`${name}(?!\\p{L})`, 'u'))
  })
})
