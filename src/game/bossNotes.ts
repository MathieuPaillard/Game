// Le carnet des boss : ce qu'un joueur a découvert d'eux, au fil de ses explorations. Rien ne les annonce : un boss n'entre
// au carnet que si la cité, une armée ou un éclaireur l'a vu. Ses forces restent inconnues tant qu'un éclaireur n'est pas allé
// l'étudier (ou qu'une armée ne l'a pas combattu) ; la vie notée est celle de ce jour-là.
//
// Les membres d'une guilde partagent leurs découvertes : le serveur les ajoute au carnet de chacun (`BossNote.by`).
//
// Le serveur seul sait quels boss vivent où (server/monsters.ts) : il complète les rapports des éclaireurs (`bosses`), et
// dit ceux du carnet qui ne sont plus là. Un boss du carnet reste sur la carte là où on l'a vu la dernière fois, même si, depuis, il
// rôde ailleurs : pour le retrouver, on y renvoie un éclaireur, ou une armée, qui suit sa piste.

import { BOSS_NOTE_STEP, BOSS_PARTS, MAX_BOSS_NOTES, type BossId } from './config.ts'
import type { Band, BossNews, BossNote, GameState } from './state.ts'
import { bossOf, distance } from './basics.ts'
import { bandPosition } from './monsters.ts'

export const bossNote = (state: GameState, id: number): BossNote | undefined => state.bossNotes.find((note) => note.id === id)

/** Connaît-on les forces de cette espèce (son pouvoir, ses récompenses) ? */
export const knowsBoss = (state: GameState, kind: BossId): boolean => state.bossLore.includes(kind)

/** Cette note remplace celle du même boss, ou s'ajoute ; les plus anciennes s'oublient, celles des boss partis d'abord. */
function write(state: GameState, note: BossNote): GameState {
  const notes = [note, ...state.bossNotes.filter((other) => other.id !== note.id)]
  while (notes.length > MAX_BOSS_NOTES) {
    const gone = notes.map((other) => other.gone === true).lastIndexOf(true)
    notes.splice(gone > 0 ? gone : notes.length - 1, 1)
  }
  return { ...state, bossNotes: notes }
}

/** On a étudié ce boss (un éclaireur, ou un combat) : ses forces sont connues, et la vie qu'il avait alors. */
export function studyBoss(state: GameState, band: Band, life: number, at: number): GameState {
  const boss = bossOf(band.kind)
  if (!boss) return state
  const next = write(state, {
    id: band.id,
    kind: boss.id,
    place: bandPosition(band, at),
    seenAt: at,
    life,
    ...(life <= 0 && { gone: true as const }),
  })
  return knowsBoss(next, boss.id) ? next : { ...next, bossLore: [...next.bossLore, boss.id] }
}

/** Les boss parmi ces bandes, qu'on a sous les yeux : les nouveaux entrent au carnet ; la vie d'un boss déjà étudié s'y met à jour. */
export function noteBosses(state: GameState, bands: Band[], at: number): GameState {
  let next = state
  for (const band of bands) {
    const boss = bossOf(band.kind)
    if (!boss) continue
    const note = bossNote(next, band.id)
    const life = band.monsters[boss.id] ?? BOSS_PARTS
    const place = bandPosition(band, at)
    if (!note) next = write(next, { id: band.id, kind: boss.id, place, seenAt: at, life: null })
    else if ((note.life !== null && note.life !== life) || distance(note.place, place) > BOSS_NOTE_STEP) {
      const { by: _by, ...own } = note
      next = write(next, { ...own, place, life: note.life === null ? null : life, seenAt: at })
    }
  }
  return next
}

/** Ce que le serveur sait du carnet de ce joueur : ses notes les plus fraîches, et ce qu'ont trouvé ses éclaireurs. */
export function withBossNews(state: GameState, news: BossNews): GameState {
  let next: GameState = { ...state, bossLore: [...new Set([...state.bossLore, ...news.lore])] }
  // (De la plus ancienne à la plus récente : la dernière écrite est en tête.)
  for (const note of [...news.notes].reverse()) {
    const known = bossNote(next, note.id)
    if (!known || note.gone || note.seenAt >= known.seenAt) next = write(next, note)
  }
  const found = new Map(news.reports.map((report) => [report.id, report.bosses]))
  return {
    ...next,
    scoutReports: next.scoutReports.map((report) =>
      report.kind === 'scout' && found.has(report.id) ? { ...report, bosses: found.get(report.id)! } : report,
    ),
  }
}
