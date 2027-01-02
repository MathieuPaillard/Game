// Quel son jouer quand la partie change : des fonctions pures de deux états, comme news.ts et moments.ts, qu'on teste
// sans navigateur. Jouer les sons, c'est l'affaire d'audio.ts.

import type { MonsterId } from '../game/config'
import { duelOf, type GameState } from '../game/rules'
import { duelView } from './duels'
import { strikerFamily, strikerFamilyOf } from './melee'

/** Les effets sonores ; chacun a son fichier dans sons/. */
export type SoundId =
  'toucher' | 'refus' | 'chantier' | 'pieces' | 'niveau' | 'cor' | 'epees' | 'fleches' | 'feu' | 'soins' | 'victoire' | 'defaite'

/** Au-delà, la partie a rattrapé une absence : le « Bon retour » la raconte, les sons d'alors ne veulent plus rien dire. */
const CATCH_UP_MS = 10_000

const caughtUp = (before: GameState, state: GameState) => state.updatedAt - before.updatedAt > CATCH_UP_MS

/** Une armée est rentrée à la cité avec du butin ou une récolte (tombée, elle aurait laissé un rapport). */
function broughtLoot(before: GameState, state: GameState): boolean {
  const since = before.reports[0]?.at ?? -Infinity
  return before.armies.some(
    (army) =>
      Object.values(army.load).some((amount) => amount >= 1) &&
      !state.armies.some((other) => other.id === army.id) &&
      !state.reports.some((report) => report.at > since && report.army === army.id),
  )
}

/** Le son de ce qui vient d'arriver : un seul, le plus important, pour que deux fanfares ne se marchent pas dessus. */
export function eventSound(before: GameState, state: GameState): SoundId | null {
  if (caughtUp(before, state)) return null
  const raid = state.bands.some((band) => band.raid && band.victim?.ally !== false && !before.bands.some((other) => other.id === band.id))
  const attack = state.incoming.some((one) => one.result === null && !before.incoming.some((other) => other.id === one.id))
  if (raid || attack) return 'cor'
  if (state.levels.castle > before.levels.castle) return 'niveau'
  const since = before.reports[0]?.at ?? -Infinity
  const report = state.reports.find((one) => one.at > since && one.foe.type !== 'trap')
  if (report?.outcome === 'victory') return 'victoire'
  if (report && (report.outcome === 'defeat' || report.routed)) return 'defaite'
  if (state.quests.length > before.quests.length) return 'pieces'
  if ((state.eventRewards[0]?.at ?? 0) > (before.eventRewards[0]?.at ?? 0)) return 'pieces'
  if (before.constructions.some((works) => state.levels[works.building] > before.levels[works.building])) return 'chantier'
  return broughtLoot(before, state) ? 'pieces' : null
}

/** Les batailles qui viennent de jouer une manche sous les yeux du joueur : toutes sur la grande carte, le siège dans la cité. */
function playedBattles(before: GameState, state: GameState, all: boolean) {
  if (caughtUp(before, state)) return []
  return state.battles
    .filter((battle) => battle.round > (before.battles.find((other) => other.id === battle.id)?.round ?? 0))
    .filter((battle) => all || battle.allies.some((ally) => ally.army === null))
}

/** Les rencontres avec l'armée d'un autre joueur qui viennent de jouer une manche (seulement sur la grande carte). */
function playedDuels(before: GameState, state: GameState, all: boolean) {
  if (!all || caughtUp(before, state)) return []
  return state.armies.flatMap((army) => {
    const view = duelView(army, state.updatedAt)
    const was = before.armies.find((other) => other.id === army.id)
    const round = (was && duelView(was, before.updatedAt)?.round) ?? 0
    return view?.last && view.round > round ? [{ last: view.last, family: strikerFamilyOf(view.ours.left) }] : []
  })
}

/**
 * Le son de la dernière manche jouée, parmi les batailles qu'on voit (`all` : la grande carte). Le souffle du dragon passe
 * avant les soins, et les soins avant les coups.
 */
export function battleSound(before: GameState, state: GameState, all: boolean): SoundId | null {
  const fighters = playedBattles(before, state, all).flatMap((battle) => battle.allies)
  const duels = playedDuels(before, state, all)
  if (fighters.length + duels.length === 0) return null
  const last = [...fighters.map((ally) => ally.rounds[ally.rounds.length - 1]), ...duels.map((duel) => duel.last)]
  if (last.some((round) => round?.breath)) return 'feu'
  if (last.some((round) => round?.raised && Object.values(round.raised).some((count) => count > 0))) return 'soins'
  const families = [...fighters.map(strikerFamily), ...duels.map((duel) => duel.family)]
  return families.includes('archer') ? 'fleches' : 'epees'
}

// --- Les cris ---

/** Ceux qu'on entend crier : les familles de monstres, tes soldats, et ceux d'entre eux qui tombent. */
export type Voice = 'betes' | 'gobelins' | 'trolls' | 'sangliers' | 'morts' | 'ailes' | 'insectes' | 'geants' | 'soldats' | 'tombes'

/** Un cri : son fichier dans sons/cris/, et sa vitesse (plus lent, il devient plus grave : une bête plus grosse). */
export interface Cry {
  file: string
  speed: number
}
const cry = (file: string, speed = 1): Cry => ({ file, speed })

/** Les cris choisis à l'écoute par le propriétaire ; on les tire au sort. */
export const CRIES: Record<Voice, Cry[]> = {
  betes: [cry('roar_04'), cry('roar_05'), cry('roar_06'), cry('monster_09')],
  gobelins: [cry('monster_08'), cry('monster_10'), cry('misc_18'), cry('misc_15')],
  trolls: [cry('grunt_06'), cry('grunt_07'), cry('grunt_09'), cry('monster_12'), cry('monster_09', 0.75), cry('misc_10', 0.8)],
  sangliers: [cry('snore_02'), cry('roar_06', 0.75), cry('grunt_06', 0.75)],
  morts: [cry('monster_13'), cry('monster_17'), cry('monster_18'), cry('monster_19')],
  ailes: [cry('monster_14'), cry('monster_16'), cry('attack_04'), cry('alien_09'), cry('alien_10')],
  insectes: [cry('bug_05'), cry('bug_07'), cry('bug_08'), cry('bug_09'), cry('bug_12'), cry('bug_13')],
  geants: [cry('monster_20'), cry('monster_20', 0.7), cry('roar_04', 0.7), cry('roar_05', 0.7), cry('roar_06', 0.65), cry('stomp_01')],
  soldats: [cry('human_01'), cry('human_02'), cry('human_03'), cry('human_04'), cry('human_05'), cry('human_07')],
  tombes: [cry('die_01'), cry('die_02')],
}

/** La voix de chaque monstre. Un monstre ajouté au jeu sans voix est une erreur de compilation. */
const VOICE_OF: Record<MonsterId, Voice> = {
  wolf: 'betes',
  bear: 'betes',
  goblin: 'gobelins',
  shaman: 'gobelins',
  troll: 'trolls',
  golem: 'trolls',
  boar: 'sangliers',
  mammoth: 'sangliers',
  skeleton: 'morts',
  wraith: 'morts',
  lich: 'morts',
  vampire: 'morts',
  wyvern: 'ailes',
  harpy: 'ailes',
  chimera: 'ailes',
  spider: 'insectes',
  scorpion: 'insectes',
  behemoth: 'geants',
  demon: 'geants',
  titanBoar: 'sangliers',
  spiderQueen: 'insectes',
  stoneColossus: 'geants',
  hydra: 'ailes',
  spiderling: 'insectes',
}

/**
 * Qui peut crier à la dernière manche des batailles qu'on voit, chacun une fois : les monstres encore debout, tes soldats,
 * ceux qui viennent de tomber, et ton dragon.
 */
export function battleVoices(before: GameState, state: GameState, all: boolean): Voice[] {
  const voices = new Set<Voice>()
  for (const battle of playedBattles(before, state, all)) {
    for (const foe of battle.foes)
      for (const [id, health] of Object.entries(foe.health)) if (health > 0) voices.add(VOICE_OF[id as MonsterId])
    for (const ally of battle.allies) {
      voices.add('soldats')
      if (Object.values(ally.rounds[ally.rounds.length - 1]?.lost ?? {}).some((count) => count > 0)) voices.add('tombes')
      if (ally.dragon && ally.dragon.health > 0) voices.add('geants')
    }
  }
  for (const { last } of playedDuels(before, state, all)) {
    voices.add('soldats')
    if (Object.keys(last.lost).length > 0) voices.add('tombes')
  }
  return [...voices]
}

// --- La musique ---

/** Un combat hors de l'écran garde sa musique un moment : en promenant la carte, elle ne change pas à chaque geste. */
const LINGER_MS = 8_000

/**
 * Faut-il la musique de combat ? Pendant un siège de la cité, toujours ; sinon quand une bataille est à l'écran, ou vient
 * d'en sortir (`seenAt` : la dernière fois qu'on en a vu une). La bataille finie, elle s'arrête aussitôt.
 */
export function fightMusic(state: GameState, seenAt: number, now: number): boolean {
  if (state.battles.some((battle) => battle.allies.some((ally) => ally.army === null))) return true
  return (state.battles.length > 0 || state.armies.some((army) => duelOf(army) !== null)) && now - seenAt < LINGER_MS
}

/** Les deux musiques de paix : la harpe, qui ne joue que devant la cité, et la brume du matin. */
export type CalmId = 'harpe' | 'brume'

/** La prochaine musique de paix : devant la cité, les deux alternent, la harpe d'abord. */
export const nextCalm = (scene: 'city' | 'world', last: CalmId | null): CalmId => (scene === 'city' && last !== 'harpe' ? 'harpe' : 'brume')
