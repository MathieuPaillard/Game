import { describe, expect, it } from 'vitest'
import { BUILDINGS, FAMILIES, MONSTERS, QUESTS, RACES, UNITS } from './config.ts'
import { buildingNameOf, hasOwnLook, inWordsOf, unitDescriptionOf } from './peoples.ts'
import { getUnit } from './rules.ts'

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

describe('les troupes de base de chaque peuple', () => {
  const others = RACES.filter(({ id }) => id !== 'humans').map(({ id }) => id)

  it('un texte les nomme avec les mots du peuple', () => {
    expect(inWordsOf('humans', 'Rassemble 20 Guerriers')).toBe('Rassemble 20 Guerriers')
    expect(inWordsOf('elves', 'Rassemble 20 Guerriers')).toBe('Rassemble 20 Danselames')
    expect(inWordsOf('dwarves', 'la famille des Archers')).toBe('la famille des Lanceurs de haches')
    expect(inWordsOf('orcs', 'Tes Mages et tes Cavaliers')).toBe('Tes Crache-braises et tes Cavaliers de sanglier')
  })

  it('les troupes adverses, les noms communs et la Tour des mages ne s’y trompent pas', () => {
    expect(inWordsOf('orcs', 'tes Archers dominent les Mages adverses')).toBe('tes Lanceurs de javelots dominent les Mages adverses')
    expect(inWordsOf('elves', 'les archers et les mages')).toBe('les archers et les mages')
    expect(inWordsOf('elves', 'la Tour des mages')).toBe('la Flèche des étoiles')
  })

  it('chacune a son nom et sa description, et redire un texte ne le change plus', () => {
    const names = others.flatMap((race) => FAMILIES.map((family) => inWordsOf(race, getUnit(family).name)))
    expect(new Set([...names, ...FAMILIES.map((family) => getUnit(family).name)]).size).toBe(names.length + FAMILIES.length)
    for (const race of others) {
      for (const family of FAMILIES) {
        const unit = getUnit(family)
        const name = inWordsOf(race, unit.name)
        expect(inWordsOf(race, name)).toBe(name)
        expect(unitDescriptionOf(race, unit)).not.toBe(unit.description)
      }
    }
  })

  it('à chaque rang, chaque peuple a ses troupes de base à lui, avec un nom que personne d’autre ne porte', () => {
    const base = UNITS.filter((unit) => unit.line === unit.family)
    const names = others.flatMap((race) => base.map((unit) => inWordsOf(race, unit.name)))
    expect(new Set([...names, ...UNITS.map((unit) => unit.name)]).size).toBe(names.length + UNITS.length)
    for (const race of others) {
      for (const unit of base) {
        expect(hasOwnLook(race, unit)).toBe(true)
        const name = inWordsOf(race, unit.name)
        for (const again of others) expect(inWordsOf(again, name)).toBe(name)
        expect(unitDescriptionOf(race, unit)).toBe(unitDescriptionOf(race, getUnit(unit.family)))
      }
    }
  })

  it('les troupes propres et les monstres gardent leur nom', () => {
    for (const race of others) {
      for (const unit of UNITS.filter((one) => !hasOwnLook(race, one))) expect(inWordsOf(race, unit.name)).toBe(unit.name)
      for (const monster of MONSTERS) expect(inWordsOf(race, monster.name)).toBe(monster.name)
    }
  })
})
