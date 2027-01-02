// Une rencontre à l'écran : ton armée et celle d'un autre joueur se battent en pleine carte. Le serveur a déjà joué la
// bataille et l'a écrite, manche par manche : on n'en montre ici que ce qui s'est passé jusqu'à cet instant.

import { DRAGON_BREATH_EVERY, UNIT_IDS, type Army, type Point } from '../game/config'
import {
  armyOf,
  armySize,
  distance,
  duelOf,
  duelRound,
  getHeroDef,
  getUnit,
  type BattleRound,
  type Duel,
  type FieldArmy,
  type GameState,
  type IncomingAttack,
  type WarMarch,
} from '../game/rules'
import { strikerFamilyOf, type BattleMark, type Clash, type FightFx } from './melee'

/** Un camp à cet instant : ses troupes au début, celles qui sont debout, et celles tombées à la dernière manche. */
export interface DuelSide {
  sent: Army
  left: Army
  fallen: Partial<Army>
  /** Ce qu'il lui reste de sa vie du début, de 0 à 1 (d'après ses troupes debout). */
  ratio: number
}

/** Où en est une rencontre : la manche jouée (0 : aucune encore), son journal, et les deux camps. */
export interface DuelView {
  round: number
  last: BattleRound | null
  ours: DuelSide
  theirs: DuelSide
}

const health = (troops: Army) => UNIT_IDS.reduce((sum, id) => sum + troops[id] * getUnit(id).health, 0)

/** (`life` : pour un dragon parti seul, la part de sa vie après chaque manche.) */
function sideOf(sent: Army, standing: Partial<Army>[], round: number, life?: number[]): DuelSide {
  const after = (played: number) => (played === 0 ? sent : armyOf(standing[played - 1]))
  const left = after(round)
  const before = after(Math.max(0, round - 1))
  const start = health(sent)
  return {
    sent,
    left,
    fallen: Object.fromEntries(UNIT_IDS.filter((id) => before[id] > left[id]).map((id) => [id, before[id] - left[id]])),
    ratio: life ? (round === 0 ? 1 : (life[round - 1] ?? 0)) : start > 0 ? health(left) / start : 0,
  }
}

/** Où en est la rencontre de cette armée à cet instant ; null : elle n'en a pas. */
export function duelView(army: FieldArmy, now: number): DuelView | null {
  const duel = duelOf(army)
  if (!duel) return null
  const round = duelRound(duel, now)
  return {
    round,
    last: duel.result.rounds[round - 1] ?? null,
    ours: sideOf(army.troops, duel.ours, round, duel.ourLife),
    theirs: sideOf(duel.foes.troops, duel.theirs, round, duel.theirLife),
  }
}

/** Le dragon de cette armée est-il tombé, à cette manche ou avant ? */
const dragonFell = (army: FieldArmy, round: number) =>
  duelOf(army)
    ?.result.rounds.slice(0, round)
    .some((r) => r.dragonFell) ?? false

/** Ce que fait le dragon que l'autre joueur a envoyé seul : on connaît sa vie, et il crache toutes les DRAGON_BREATH_EVERY manches. */
function foeDragonMove(army: FieldArmy, { round, theirs }: DuelView): FightFx['dragon'] {
  if (!duelOf(army)?.foeDragon) return null
  return theirs.ratio <= 0 ? 'fallen' : round > 0 && round % DRAGON_BREATH_EVERY === 0 ? 'breath' : 'bite'
}

/** Ce qui anime un des deux camps sur la carte. (De l'autre, on ne connaît que les pertes et les coups reçus.) */
export function duelFx(army: FieldArmy, view: DuelView, side: 'ours' | 'theirs'): FightFx {
  const { last, round } = view
  const ours = side === 'ours'
  const own = ours ? last : null
  const active = army.hero === null ? null : getHeroDef(army.hero).active
  return {
    round,
    ratio: view[side].ratio,
    taken: (ours ? last?.taken : last?.dealt) ?? 0,
    healed: own?.healed ?? 0,
    burned: !ours && last?.breath !== undefined,
    chilled: false,
    spells: (own?.spells?.length ?? 0) > 0,
    crits: ours ? 0 : (last?.crits ?? 0),
    dodged: own?.evaded ?? 0,
    poisoned: own?.poisoned ?? 0,
    regen: 0,
    stunned: false,
    skill: own?.skill && active ? { icon: active.icon, name: active.name } : null,
    heroFell: own?.heroFell === true,
    fled: (own?.fled ?? 0) > 0,
    dragon: !ours ? foeDragonMove(army, view) : !army.dragon ? null : dragonFell(army, round) ? 'fallen' : own?.breath ? 'breath' : 'bite',
  }
}

/** Sur la carte, l'armée qui attaquait se tient à cette distance de l'autre : plus près, leurs images se cacheraient. */
const APART = 130

/** Où dessiner les deux armées d'une rencontre : la même chose chez les deux joueurs. */
export function duelPlaces(duel: Duel): { ours: Point; theirs: Point } {
  const [attacker, attacked] = duel.attacking ? [duel.place, duel.foePlace] : [duel.foePlace, duel.place]
  const gap = distance(attacker, attacked)
  const beside =
    gap < 1
      ? { x: attacked.x - APART, y: attacked.y }
      : {
          x: attacked.x + ((attacker.x - attacked.x) / gap) * APART,
          y: attacked.y + ((attacker.y - attacked.y) / gap) * APART,
        }
  return duel.attacking ? { ours: beside, theirs: attacked } : { ours: attacked, theirs: beside }
}

const duelsOf = (state: GameState): { army: FieldArmy; duel: Duel }[] =>
  state.armies.flatMap((army) => {
    const duel = duelOf(army)
    return duel ? [{ army, duel }] : []
  })

/** Les armées d'autres joueurs contre qui les tiennes se battent : la clef de chacune (comme ForeignArmy), et sa place. */
export function duelFoes(state: GameState, now: number) {
  return duelsOf(state).map(({ army, duel }) => {
    const view = duelView(army, now)!
    const places = duelPlaces(duel)
    return {
      key: `${duel.foe.account}-${duel.foeArmy}`,
      foe: duel.foe,
      race: duel.foeRace ?? ('humans' as const),
      place: places.theirs,
      size: armySize(view.theirs.left),
      dragon: duel.foeDragon ?? null,
      fight: duelFx(army, view, 'theirs'),
      foeOnLeft: places.ours.x < places.theirs.x,
    }
  })
}

/** Les coups échangés dans chaque rencontre, comme dans une mêlée (clashesOf). */
export function duelClashes(state: GameState, now: number): Clash[] {
  return duelsOf(state).map(({ army, duel }) => {
    const view = duelView(army, now)!
    const places = duelPlaces(duel)
    return {
      key: `duel-${duel.id}`,
      from: places.ours,
      to: places.theirs,
      round: view.round,
      side: 'ally',
      family: strikerFamilyOf(view.ours.left),
      back: strikerFamilyOf(view.theirs.left),
    }
  })
}

/** Les épées croisées de chaque rencontre, entre les deux armées, et sa manche (battleMarks). */
export function duelMarks(state: GameState, now: number): BattleMark[] {
  return duelsOf(state).map(({ duel }) => {
    const { ours, theirs } = duelPlaces(duel)
    const middle: Point = { x: (ours.x + theirs.x) / 2, y: (ours.y + theirs.y) / 2 }
    return { key: -duel.id, ...middle, round: duelRound(duel, now) }
  })
}

/** Cette attaque vise-t-elle la cité (et pas une de tes armées dehors) ? */
export const onCity = (attack: IncomingAttack): boolean => attack.army === undefined

/** Cette marche de guerre vise-t-elle la cité de ce joueur (et pas une de ses armées) ? */
export const aimsAtCity = (war: WarMarch, account: number): boolean => war.target?.account === account && !war.prey

/** Les armées d'autres joueurs qui poursuivent celle-ci. */
export const huntersOf = (state: GameState, army: number): IncomingAttack[] =>
  state.incoming.filter((attack) => attack.army === army && attack.result === null)
