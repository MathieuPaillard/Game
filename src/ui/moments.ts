// Les moments forts : ce qui mérite une bannière au milieu de l'écran, jouée une seule fois (pistes D7 et D8).
// Un Château qui monte de niveau, un héros qui grandit, un dragon qui éclôt, une bataille gagnée ou perdue, une
// cité qui tient ou qui est pillée, un nouveau chapitre de l'histoire. Les petites nouvelles restent des messages
// en bas de la carte (news.ts) ; ici, seulement ce qui fait date.
//
// Comme news.ts, c'est une fonction pure de deux états de la partie, qu'on teste sans navigateur.

import { currentQuest, getHeroDef, type BattleReport, type GameState } from '../game/rules'
import { inWordsOf } from '../game/peoples'
import { chapterOf } from '../game/story'
import { foeName } from './battleLog'

/** Le ton d'une bannière : dorée (une réussite), rouge (un revers), ou bleu nuit (l'histoire qui avance). */
export type MomentTone = 'gold' | 'red' | 'story'

export interface Moment {
  /** Une clef qui ne revient jamais deux fois pour le même moment (la file des bannières s'en sert). */
  key: string
  icon: string
  title: string
  subtitle: string
  tone: MomentTone
}

/** Le moment fort d'une bataille contre des monstres (les batailles contre des joueurs ont déjà leurs nouvelles). */
function battleMoment(report: BattleReport): Moment | null {
  if (report.foe.type === 'player' || report.foe.type === 'post' || report.foe.type === 'trap') return null
  const key = `battle-${report.at}-${report.army ?? 'city'}`
  const name = foeName(report.foe)
  if (report.army === null) {
    // Un siège : la cité tient, ou elle est pillée.
    if (report.outcome === 'victory') return { key, icon: '🏰', title: 'La cité tient bon !', subtitle: name, tone: 'gold' }
    if (report.outcome === 'defeat') return { key, icon: '🔥', title: 'La cité est pillée', subtitle: name, tone: 'red' }
    return null
  }
  if (report.outcome === 'victory') {
    // Un camp abattu vaut plus qu'une bande : on le dit.
    return { key, icon: '⚔️', title: report.foe.type === 'camp' ? 'Camp abattu !' : 'Victoire !', subtitle: name, tone: 'gold' }
  }
  if (report.outcome === 'defeat' || report.routed) return { key, icon: '🏳️', title: 'Repli', subtitle: name, tone: 'red' }
  return null
}

/** Ce qui fait date d'un état de la partie au suivant, dans l'ordre où on le montre. */
export function momentsBetween(before: GameState, state: GameState): Moment[] {
  const moments: Moment[] = []
  // Un nouveau chapitre : l'objectif qui vient d'apparaître en ouvre un.
  if (state.quests.length > before.quests.length) {
    const next = currentQuest(state)
    if (next) {
      const chapter = chapterOf(next.id)
      if (chapter.first === next.id)
        moments.push({
          key: `chapter-${chapter.number}`,
          icon: '📖',
          title: `Chapitre ${chapter.number}`,
          subtitle: chapter.title,
          tone: 'story',
        })
    } else moments.push({ key: 'epilogue', icon: '📖', title: 'Épilogue', subtitle: 'Le premier livre s’achève', tone: 'story' })
  }
  // Le Château grandit.
  if (state.levels.castle > before.levels.castle)
    moments.push({
      key: `castle-${state.levels.castle}`,
      icon: '🏰',
      title: `Niveau ${state.levels.castle} !`,
      subtitle: inWordsOf(state.race, 'Le Château grandit'),
      tone: 'gold',
    })
  // Un héros grandit (le premier qui l'a fait, s'ils sont plusieurs).
  for (const hero of state.heroes) {
    const was = before.heroes.find((h) => h.id === hero.id)
    if (was && hero.level > was.level) {
      const def = getHeroDef(hero.id)
      moments.push({
        key: `hero-${hero.id}-${hero.level}`,
        icon: def.icon,
        title: `Niveau ${hero.level} !`,
        subtitle: def.name,
        tone: 'gold',
      })
      break
    }
  }
  // Le dragon éclôt.
  if (before.dragon?.stage === 'egg' && state.dragon?.stage === 'grown')
    moments.push({
      key: 'dragon-hatched',
      icon: '🐉',
      title: 'Le dragon est né !',
      subtitle: 'Il veille désormais sur la cité',
      tone: 'gold',
    })
  // La dernière bataille finie depuis l'état d'avant (une seule : au retour d'une absence, le « Bon retour » les raconte).
  const since = before.reports[0]?.at ?? -Infinity
  const latest = state.reports.find((report) => report.at > since)
  if (latest && state.reports.filter((report) => report.at > since).length === 1) {
    const moment = battleMoment(latest)
    if (moment) moments.push(moment)
  }
  return moments
}
