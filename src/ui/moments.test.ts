import { describe, expect, it } from 'vitest'
import { QUESTS } from '../game/config'
import { getHeroDef, newGame, type GameState } from '../game/rules'
import { CHAPTERS } from '../game/story'
import { foeName } from './battleLog'
import { momentsBetween } from './moments'
import { MORGANE, WOLVES, report } from './testReports'

const T0 = Date.UTC(2026, 0, 1)

function game(): GameState {
  return newGame('humans', T0)
}

describe('les moments forts', () => {
  it('rien de neuf : aucune bannière', () => {
    const before = game()
    expect(momentsBetween(before, { ...before, updatedAt: T0 + 1000 })).toEqual([])
  })

  it('le Château qui grandit a sa bannière, les autres bâtiments non', () => {
    const before = game()
    const castle = momentsBetween(before, { ...before, levels: { ...before.levels, castle: 4 } })
    expect(castle).toMatchObject([{ title: 'Niveau 4 !', subtitle: 'Le Château grandit', tone: 'gold' }])
    expect(momentsBetween(before, { ...before, levels: { ...before.levels, farm: 4 } })).toEqual([])
  })

  it('un objectif qui ouvre un chapitre annonce le chapitre, et le dernier l’épilogue', () => {
    const second = CHAPTERS[1]
    const index = QUESTS.findIndex((quest) => quest.id === second.first)
    const before = { ...game(), quests: QUESTS.slice(0, index - 1).map((quest) => quest.id) }
    const after = { ...before, quests: QUESTS.slice(0, index).map((quest) => quest.id) }
    expect(momentsBetween(before, after)).toMatchObject([{ title: 'Chapitre 2', subtitle: second.title, tone: 'story' }])
    // Au milieu d'un chapitre, rien.
    const middle = { ...after, quests: QUESTS.slice(0, index + 1).map((quest) => quest.id) }
    expect(momentsBetween(after, middle)).toEqual([])
    const all = { ...after, quests: QUESTS.map((quest) => quest.id) }
    const almost = { ...after, quests: all.quests.slice(0, -1) }
    expect(momentsBetween(almost, all)).toMatchObject([{ title: 'Épilogue' }])
  })

  it('un héros qui monte de niveau, et le dragon qui éclôt', () => {
    const hero = { id: 'ysolde' as const, level: 2 }
    const before = { ...game(), heroes: [hero] } as unknown as GameState
    const after = { ...before, heroes: [{ ...hero, level: 3 }] } as unknown as GameState
    expect(momentsBetween(before, after)).toMatchObject([{ title: 'Niveau 3 !', subtitle: getHeroDef('ysolde').name }])
    const egg = { ...game(), dragon: { stage: 'egg' as const, hatchAt: T0, xp: 0, restUntil: null, nature: null } }
    const born = { ...egg, dragon: { ...egg.dragon, stage: 'grown' as const, nature: 'ember' as const } } as unknown as GameState
    expect(momentsBetween(egg, born)).toMatchObject([{ title: 'Le dragon est né !' }])
  })

  it('une bataille contre des monstres : victoire, camp abattu, repli, siège tenu ou cité pillée', () => {
    const before = game()
    const after = (changes: Parameters<typeof report>[0]) => ({ ...before, reports: [report({ at: T0 + 5000, ...changes })] })
    expect(momentsBetween(before, after({}))).toMatchObject([{ title: 'Victoire !', subtitle: foeName(WOLVES), tone: 'gold' }])
    const camp = { type: 'camp' as const, camp: 'camp-1', kind: 'wolfDen' as const, growth: 1 }
    expect(momentsBetween(before, after({ foe: camp }))).toMatchObject([{ title: 'Camp abattu !' }])
    expect(momentsBetween(before, after({ outcome: 'defeat' }))).toMatchObject([{ title: 'Repli', tone: 'red' }])
    expect(momentsBetween(before, after({ outcome: 'retreat', routed: true }))).toMatchObject([{ title: 'Repli' }])
    expect(momentsBetween(before, after({ outcome: 'retreat' }))).toEqual([])
    expect(momentsBetween(before, after({ army: null }))).toMatchObject([{ title: 'La cité tient bon !' }])
    expect(momentsBetween(before, after({ army: null, outcome: 'defeat' }))).toMatchObject([{ title: 'La cité est pillée' }])
  })

  it('les batailles contre des joueurs gardent leurs nouvelles, et plusieurs batailles d’un coup restent au « Bon retour »', () => {
    const before = game()
    const war = report({ at: T0 + 5000, foe: { type: 'player', ...MORGANE } })
    expect(momentsBetween(before, { ...before, reports: [war] })).toEqual([])
    const two = [report({ at: T0 + 6000 }), report({ at: T0 + 5000 })]
    expect(momentsBetween(before, { ...before, reports: two })).toEqual([])
  })
})
