import { describe, expect, it } from 'vitest'
import { QUESTS, RACES } from './config.ts'
import { CHAPTERS, CHARACTERS, EPILOGUE, TALES, chapterOf, chronicle, originOf } from './story.ts'

describe('l’histoire du royaume', () => {
  it('chaque objectif a sa page, dite par un personnage connu, et aucune page ne parle d’un objectif disparu', () => {
    for (const quest of QUESTS) {
      expect(TALES[quest.id], quest.id).toBeDefined()
      expect(CHARACTERS[TALES[quest.id].speaker], quest.id).toBeDefined()
      expect(TALES[quest.id].text.length, quest.id).toBeGreaterThan(20)
    }
    const ids = new Set(QUESTS.map((quest) => quest.id))
    for (const id of Object.keys(TALES)) expect(ids.has(id), id).toBe(true)
  })

  it('les chapitres se suivent dans l’ordre des objectifs, le premier ouvre la suite', () => {
    const starts = CHAPTERS.map((chapter) => QUESTS.findIndex((quest) => quest.id === chapter.first))
    expect(starts[0]).toBe(0)
    for (let i = 1; i < starts.length; i++) expect(starts[i]).toBeGreaterThan(starts[i - 1])
    expect(CHAPTERS.map((chapter) => chapter.number)).toEqual(CHAPTERS.map((_, i) => i + 1))
    expect(chapterOf(QUESTS[0].id).number).toBe(1)
    expect(chapterOf('castle6').title).toBe('La légende du dragon')
    expect(chapterOf('dragonLevel3').number).toBe(3)
    expect(chapterOf(QUESTS[QUESTS.length - 1].id).number).toBe(CHAPTERS.length)
  })

  it('la chronique garde les pages vécues, chapitre par chapitre', () => {
    expect(chronicle([])).toEqual([{ chapter: CHAPTERS[0], pages: [] }])
    const firstTen = QUESTS.slice(0, 10).map((quest) => quest.id)
    const book = chronicle(firstTen)
    // Les neuf objectifs du chapitre I, et le premier du II : deux chapitres ouverts.
    expect(book.map((part) => part.chapter.number)).toEqual([1, 2])
    expect(book.flatMap((part) => part.pages.map((page) => page.questId))).toEqual(firstTen)
    expect(chronicle(QUESTS.map((quest) => quest.id))).toHaveLength(CHAPTERS.length)
    expect(EPILOGUE.length).toBeGreaterThan(0)
  })

  it('chaque peuple a sa première page', () => {
    for (const race of RACES) expect(originOf(race.id).length, race.id).toBeGreaterThan(20)
  })
})
