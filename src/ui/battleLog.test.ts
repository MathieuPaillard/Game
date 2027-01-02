import { describe, expect, it } from 'vitest'
import { isStrongAgainst } from '../game/battle'
import {
  BAND_TIER_LEVELS,
  COUNTER_BONUS,
  ENCIRCLED_ATTACK_MALUS,
  FORT_HITS,
  FORT_HIT_GAP_SECONDS,
  MONSTERS,
  MORALE_MAX,
  REAR_ATTACK_BONUS,
  SIDE_ATTACK_BONUS,
  UNITS,
} from '../game/config'
import { getInvasionTheme } from '../game/events'
import { getPlace } from '../game/holy'
import {
  armyOf,
  getBandKind,
  getCampKind,
  getHeroDef,
  getMonster,
  getUnit,
  type BattleReport,
  type BattleRound,
  type Foe,
  type GuildPost,
  type Outcome,
} from '../game/rules'
import { describeBattle, foeName, foesName, reportTitle } from './battleLog'
import { formatDuration } from './format'
import { MORGANE as PLAYER, SIEGE, WOLVES, report, round } from './testReports'

const LYS = { id: 1, name: 'Les Lys', tag: 'LYS' }
const SHRINE = getPlace('shrine-1-1')!
const TOWER: GuildPost = { post: { type: 'structure', id: 7, kind: 'tower' }, guild: LYS }
const FORT: GuildPost = { post: { type: 'structure', id: 8, kind: 'fort' }, guild: LYS }
const HOLY: GuildPost = { post: { type: 'place', place: SHRINE.id }, guild: LYS }
const MORGANE: Foe = { type: 'player', ...PLAYER }
const GOBLINS: Foe = { type: 'band', kind: 'goblins', level: 1 }
const WOLF = getMonster('wolf')
const WARRIORS = getUnit('warrior')
const ARCHERS = getUnit('archer')
const WOLVES_NAME = `${getBandKind('wolves').name} (niv. 2)`

/** Le récit de la première manche. */
function firstRound(changes: Partial<BattleRound>, reported: Partial<BattleReport> = {}): string {
  return describeBattle(report({ rounds: [round(changes)], ...reported })).rounds[0].text
}

/** La fin du récit d'une bataille, selon son issue (et ses manches : trois, par défaut). */
function ending(outcome: Outcome, changes: Partial<BattleReport> = {}): string {
  return describeBattle(report({ outcome, rounds: [round(), round(), round()], ...changes })).ending
}

describe('le titre d’un rapport', () => {
  it('une bataille dehors : son issue', () => {
    expect(reportTitle(report({ outcome: 'victory' }))).toBe('Victoire')
    expect(reportTitle(report({ outcome: 'defeat' }))).toBe('Défaite')
    expect(reportTitle(report({ outcome: 'retreat' }))).toBe('Retraite')
    expect(reportTitle(report({ outcome: 'draw' }))).toBe('Sans vainqueur')
    expect(reportTitle(report({ outcome: 'retreat', routed: true }))).toBe('Déroute')
    expect(reportTitle(report({ foe: { type: 'trap' }, outcome: 'defeat' }))).toBe('Piège')
  })

  it('un siège, vu de la cité : contre un raid, ou contre un autre joueur', () => {
    expect(reportTitle(report({ siege: SIEGE, outcome: 'victory' }))).toBe('Raid repoussé')
    expect(reportTitle(report({ siege: SIEGE, outcome: 'defeat' }))).toBe('Cité pillée')
    expect(reportTitle(report({ siege: SIEGE, outcome: 'draw' }))).toBe('Siège sans vainqueur')
    expect(reportTitle(report({ siege: SIEGE, foe: MORGANE, outcome: 'victory' }))).toBe('Attaque repoussée')
    expect(reportTitle(report({ siege: SIEGE, foe: MORGANE, outcome: 'defeat' }))).toBe('Cité pillée')
    expect(reportTitle(report({ siege: SIEGE, foe: MORGANE, outcome: 'draw' }))).toBe('Attaque sans vainqueur')
  })

  it('une garnison attaquée, et une armée qui n’a trouvé personne', () => {
    expect(reportTitle(report({ post: TOWER, foe: MORGANE, outcome: 'victory' }))).toBe('Poste défendu')
    expect(reportTitle(report({ post: TOWER, foe: MORGANE, outcome: 'defeat' }))).toBe('Garnison vaincue')
    const missed = { troops: armyOf(), lost: armyOf(), hero: null, dragon: false, missed: true as const }
    expect(reportTitle(report({ foe: MORGANE, war: missed }))).toBe('Cité introuvable')
    expect(reportTitle(report({ foe: { type: 'post', ...TOWER }, war: missed }))).toBe('Poste disparu')
  })

  it('l’assaillant d’un poste victorieux : ce qu’est devenu le poste', () => {
    const won = (post: GuildPost, fate: BattleReport['fate']) => reportTitle(report({ foe: { type: 'post', ...post }, fate }))
    expect(won(TOWER, { fell: true })).toBe('Tour abattue')
    expect(won(FORT, { fell: true })).toBe('Fort abattu')
    expect(won(FORT, { fell: false, hits: 2, counted: true })).toBe('Fort entamé')
    expect(won(FORT, { fell: false, hits: 2, counted: false })).toBe('Victoire')
    expect(won(HOLY, undefined)).toBe('Garnison vaincue')
  })
})

describe('le nom d’un adversaire', () => {
  it('une bande, avec le niveau que voit le joueur (palier compris)', () => {
    expect(foeName(WOLVES)).toBe(WOLVES_NAME)
    expect(foeName({ type: 'band', kind: 'bears', level: 1 })).toBe(`${getBandKind('bears').name} (niv. ${1 + BAND_TIER_LEVELS})`)
  })

  it('un raid, un raid du grand assaut, un envahisseur', () => {
    expect(foeName({ ...WOLVES, raid: true })).toBe(`Raid : ${WOLVES_NAME}`)
    expect(foeName({ ...WOLVES, raid: true, assault: true })).toBe(`Grand assaut : ${WOLVES_NAME}`)
    expect(foeName({ ...WOLVES, invasion: 'beasts' })).toBe(`${getInvasionTheme('beasts').icon} ${WOLVES_NAME}`)
  })

  it('un camp, des gardiens, un piège, un joueur, un poste', () => {
    expect(foeName({ type: 'camp', camp: 'camp-1', kind: 'wolfDen', growth: 1 })).toBe(getCampKind('wolfDen').name)
    expect(foeName({ type: 'place', place: SHRINE.id, growth: 1 })).toBe(`Gardiens : ${SHRINE.name}`)
    expect(foeName({ type: 'trap' })).toBe('Piège du grand campement')
    expect(foeName(MORGANE)).toBe('⚔️ Morgane [LYS]')
    expect(foeName({ type: 'post', ...TOWER })).toBe('⚔️ La tour de [LYS]')
    expect(foeName({ type: 'post', ...HOLY })).toBe(`⚔️ Garnison de [LYS] : ${SHRINE.name}`)
  })

  it('tous les adversaires d’une mêlée, ou le seul d’un vieux rapport', () => {
    expect(foesName(report({ foes: [WOLVES, GOBLINS] }))).toBe(`${WOLVES_NAME}, ${getBandKind('goblins').name} (niv. 1)`)
    expect(foesName(report({ foes: [] }))).toBe(WOLVES_NAME)
  })
})

describe('le récit d’une bataille', () => {
  it('chaque manche : les dégâts, et ce qu’il reste de chaque groupe', () => {
    const story = describeBattle(
      report({
        lost: armyOf({ warrior: 2 }),
        rounds: [
          round({ dealt: 120, taken: 30, lost: { warrior: 2 }, enemyLost: { wolf: 3 } }),
          round({ dealt: 80, enemyLost: { wolf: 2 } }),
        ],
      }),
    )
    expect(story.rounds).toEqual([
      {
        title: 'Manche 1',
        text: `Ton armée inflige 120 dégâts : ${WOLF.icon} ${WOLF.name} −3 (reste 2). Les monstres infligent 30 dégâts : ${WARRIORS.icon} ${WARRIORS.name} −2 (reste 8).`,
      },
      {
        title: 'Manche 2',
        text: `Ton armée inflige 80 dégâts : ${WOLF.icon} ${WOLF.name} −2 (reste 0). Les monstres infligent 0 dégâts, sans abattre personne.`,
      },
    ])
    expect(story.ending).toBe('Victoire en 2 manches.')
  })

  it('face à plusieurs adversaires, on ne dit pas ce qu’il en reste : d’autres en abattent aussi', () => {
    const text = firstRound({ enemyLost: { wolf: 3 } }, { foes: [WOLVES, GOBLINS] })
    expect(text).toContain(`: ${WOLF.icon} ${WOLF.name} −3.`)
    expect(text).not.toContain('(reste')
  })

  it('les forces en jeu : qui domine qui, et le bonus que cela donne', () => {
    // Une troupe et un monstre dont l'une domine l'autre, quels que soient les chiffres du jeu.
    const unit = UNITS.find((one) => MONSTERS.some((monster) => isStrongAgainst(one.family, monster.family)))!
    const monster = MONSTERS.find((one) => isStrongAgainst(unit.family, one.family))!
    const story = describeBattle(report({ sent: armyOf({ [unit.id]: 10 }), enemies: { [monster.id]: 5 } }))
    expect(story.advantages).toContain(`tes ${unit.name} dominent les ${monster.name}`)
    expect(story.advantages).toContain(`(+${Math.round((COUNTER_BONUS - 1) * 100)} % de dégâts)`)
    expect(describeBattle(report({ sent: armyOf(), enemies: {} })).advantages).toBe(
      'Avant la bataille : aucune troupe n’a l’avantage sur une autre.',
    )
  })

  it('d’où elle frappait, contre qui elle ripostait, et combien la frappaient', () => {
    expect(firstRound({ flank: 'rear' })).toContain(`Ton armée inflige 0 dégâts (de dos : +${Math.round(REAR_ATTACK_BONUS * 100)} %)`)
    expect(firstRound({ flank: 'side' })).toContain(`(de côté : +${Math.round(SIDE_ATTACK_BONUS * 100)} %)`)
    expect(firstRound({ riposte: 1 })).toContain(', en ripostant contre la troupe de monstres qui la frappe aussi')
    expect(firstRound({ riposte: 2 })).toContain(', en ripostant contre les 2 troupes de monstres qui la frappent aussi')
    expect(firstRound({ attackers: 3 })).toContain('Les 3 troupes de monstres qui la frappent infligent 0 dégâts')
    expect(firstRound({ encircled: true })).toContain(
      `Encerclée, ton armée frappe moins fort (−${Math.round(ENCIRCLED_ATTACK_MALUS * 100)} %).`,
    )
  })

  it('le premier rang se dit au début, puis seulement quand il change', () => {
    const front = { engaged: 20, melee: 50 }
    const text = ' Au premier rang, 20 de tes 50 soldats au corps à corps se battent ; les autres attendent leur tour.'
    const story = describeBattle(report({ rounds: [round({ front }), round({ front }), round({ front: { engaged: 12, melee: 12 } })] }))
    expect(story.rounds[0].text).toContain(text)
    expect(story.rounds[1].text).not.toContain('premier rang')
    expect(story.rounds[2].text).toContain('Au premier rang, 12 de tes 12 soldats')
  })

  it('les lanceurs de sorts : ceux qui lancent, ceux qui frappent de leur bâton, les soigneurs à court de mana', () => {
    const mages = getUnit('mage')
    const arcanists = getUnit('arcanist')
    const priests = getUnit('priest')
    const sent = armyOf({ mage: 5, arcanist: 5, priest: 5 })
    expect(firstRound({ spells: ['mage', 'arcanist'] }, { sent })).toContain(
      ` ✨ Tes ${mages.icon} ${mages.name} et ${arcanists.icon} ${arcanists.name} lancent leurs sorts.`,
    )
    expect(firstRound({ drained: ['mage', 'priest'] }, { sent })).toContain(
      ` 💤 À court de mana, tes ${mages.icon} ${mages.name} frappent de leur bâton ; tes ${priests.icon} ${priests.name} ne peuvent pas soigner.`,
    )
  })

  it('les soigneurs rendent de la vie, et relèvent des tombés', () => {
    const text = firstRound({ lost: { warrior: 3 }, healed: 300, raised: { warrior: 2 } })
    expect(text).toContain(`${WARRIORS.icon} ${WARRIORS.name} −3 (reste 7)`)
    expect(text).toContain(
      ` ✨ Tes soigneurs lancent leur sort : ils rendent 300 points de vie et relèvent : ${WARRIORS.icon} ${WARRIORS.name} +2 (reste 9).`,
    )
  })

  it('le hasard des coups, le poison et le moral', () => {
    expect(firstRound({ crits: 3, evaded: 1 })).toContain(' 💥 3 coups critiques pour tes troupes, 💨 1 coup esquivé par tes troupes.')
    expect(firstRound({ poisoned: 45 })).toContain(' ☠️ Le poison ronge ton armée : 45 points de vie.')
    expect(firstRound({ morale: 60 })).toContain(' Moral : 60.')
    expect(firstRound({ morale: MORALE_MAX })).not.toContain('Moral')
  })

  it('ceux qui fuient : des monstres démoralisés, ou ton armée à bout de moral', () => {
    expect(firstRound({ fled: 1 })).toContain(' 🏳️ Démoralisés, les monstres s’enfuient !')
    expect(firstRound({ fled: 2 })).toContain(' 🏳️ Démoralisés, 2 groupes de monstres s’enfuient !')
    expect(firstRound({ routed: true })).toContain(' 🏳️ À bout de moral, ton armée fuit vers la cité.')
  })

  it('le héros : sa compétence ouvre la manche, et sa chute se dit', () => {
    const durgan = getHeroDef('durgan')
    const ysolde = getHeroDef('ysolde')
    const led = (hero: 'durgan' | 'ysolde') => ({ hero: { hero, xp: 0, level: 1, levelsGained: 0 } })
    // La compétence se dit en premier, avant les coups de l'armée.
    const opening = (text: string, start: string) => text.slice(0, start.length)
    const rockfall = `${durgan.active.icon} ${durgan.name} ${durgan.active.verb} : 1 adversaire touché, 230 dégâts ; étourdi, il ne frappe pas de la manche. Ton armée`
    expect(opening(firstRound({ skill: { foes: 1, damage: 230 } }, led('durgan')), rockfall)).toBe(rockfall)
    const banner = `${ysolde.active.icon} ${ysolde.name} ${ysolde.active.verb} ; son armée reprend courage, et frappe plus fort. Ton armée`
    expect(opening(firstRound({ skill: { foes: 0, damage: 0 } }, led('ysolde')), banner)).toBe(banner)
    expect(firstRound({ heroFell: true }, led('ysolde'))).toContain(` 🤕 ${ysolde.name} tombe : son armée perd courage.`)
  })

  it('le dragon : son cône de flammes, et sa blessure', () => {
    expect(firstRound({ breath: { foes: 3, damage: 900 } })).toContain(
      ' 🔥 Le dragon crache un cône de flammes : 3 adversaires touchés, 900 dégâts.',
    )
    expect(firstRound({ breath: { foes: 1, damage: 90 } })).toContain(': 1 adversaire touché, 90 dégâts.')
    expect(firstRound({ dragonFell: true })).toContain(' Blessé, le dragon quitte le combat.')
  })

  it('un siège : les défenseurs, les gardes des Remparts, et les raids qui les frappent', () => {
    const text = firstRound({ guardsLost: 5, riposte: 1 }, { siege: SIEGE, army: null })
    expect(text).toContain('Tes défenseurs infligent 0 dégâts, en ripostant contre la troupe de monstres qui les frappe aussi')
    expect(text).toContain('🧱 gardes des Remparts −5 (reste 35)')
  })
})

describe('la fin d’une bataille contre des monstres', () => {
  it('dehors', () => {
    expect(ending('victory', { lost: armyOf({ warrior: 3 }) })).toBe('Victoire en 3 manches.')
    expect(ending('victory', { lost: armyOf({ warrior: 10 }) })).toBe(
      'Victoire en 3 manches, mais aucun de tes soldats n’a survécu pour rapporter le butin.',
    )
    expect(ending('victory', { rounds: [round({ fled: 1 })] })).toBe('Victoire en 1 manche : démoralisés, les monstres ont fui.')
    expect(ending('defeat')).toBe('Défaite en 3 manches : ton armée a été anéantie.')
    expect(ending('defeat', { dragon: { xp: 0, level: 1, levelsGained: 0, wounded: true } })).toBe(
      'Défaite en 3 manches : ton escorte a été anéantie, et le dragon ne se bat pas sans elle.',
    )
    expect(ending('retreat')).toBe('Après 3 manches, tu as ordonné la retraite.')
    expect(ending('retreat', { routed: true })).toBe('Après 3 manches, à bout de moral, ton armée a fui vers la cité avec ses survivants.')
    expect(ending('draw')).toBe('Après 3 manches, les deux camps se séparent sans vainqueur.')
  })

  it('aux portes de la cité, face à un raid', () => {
    const siege = { siege: SIEGE, army: null }
    expect(ending('victory', siege)).toBe('Raid repoussé en 3 manches.')
    expect(ending('defeat', siege)).toBe('Après 3 manches, les défenseurs sont tombés : le raid a pillé la cité.')
    expect(ending('defeat', { ...siege, rounds: [] })).toBe('Personne ne défendait la cité : le raid l’a pillée sans combat.')
    expect(ending('draw', siege)).toBe('Après 3 manches, le raid renonce et repart sans rien emporter.')
  })
})

describe('le récit d’une bataille contre un autre joueur', () => {
  const war = { troops: armyOf({ archer: 30 }), lost: armyOf(), hero: null, dragon: false }

  it('ses troupes abattues, et ce qu’il en reste ; sa cité qui frappe', () => {
    const text = firstRound({ enemyTroops: { archer: 5 } }, { foe: MORGANE, foes: [MORGANE], enemies: {}, war })
    expect(text).toContain(`${ARCHERS.icon} ${ARCHERS.name} adverses −5 (reste 25)`)
    expect(text).toContain('La cité de Morgane inflige 0 dégâts')
  })

  it('la fin, vue de ton armée qui attaquait sa cité', () => {
    const attack = { foe: MORGANE, foes: [MORGANE], enemies: {}, war }
    expect(ending('victory', attack)).toBe('Victoire en 3 manches : la cité de Morgane est tombée, et ton armée la pille.')
    expect(ending('victory', { ...attack, rounds: [] })).toBe(
      'Personne ne défendait la cité de Morgane : ton armée l’a pillée sans combat.',
    )
    expect(ending('victory', { ...attack, lost: armyOf({ warrior: 10 }) })).toBe(
      'Victoire en 3 manches, mais aucun de tes soldats n’a survécu pour emporter le pillage.',
    )
    expect(ending('defeat', attack)).toBe('Défaite en 3 manches : ton armée est tombée devant la cité de Morgane.')
    expect(ending('retreat', attack)).toBe('Après 3 manches, ton armée s’est retirée.')
    expect(ending('retreat', { ...attack, routed: true })).toBe(
      'Après 3 manches, à bout de moral, ton armée a fui vers ta cité avec ses survivants.',
    )
    expect(ending('draw', attack)).toBe('Après 3 manches, les deux camps se séparent sans vainqueur.')
    expect(ending('draw', { ...attack, rounds: [], war: { ...war, missed: true } })).toBe(
      'La cité de Morgane n’était plus là : ton armée rentre sans combattre.',
    )
  })

  it('la fin, vue de ta cité qu’il attaquait', () => {
    const defense = { foe: MORGANE, foes: [MORGANE], enemies: {}, war, siege: SIEGE, army: null }
    expect(ending('victory', defense)).toBe('Attaque repoussée en 3 manches : l’armée de Morgane est tombée.')
    expect(ending('victory', { ...defense, rounds: [round({ fled: 1 })] })).toBe(
      'Attaque repoussée en 1 manche : à bout de moral, l’armée de Morgane a fui.',
    )
    expect(ending('defeat', defense)).toBe('Après 3 manches, tes défenseurs sont tombés : l’armée de Morgane a pillé la cité.')
    expect(ending('defeat', { ...defense, rounds: [] })).toBe('Personne ne défendait la cité : l’armée de Morgane l’a pillée sans combat.')
    expect(ending('draw', defense)).toBe('Après 3 manches, l’armée de Morgane renonce et repart sans rien emporter.')
    expect(firstRound({}, defense)).toContain('L’armée de Morgane inflige 0 dégâts')
  })
})

describe('le récit d’une rencontre en pleine carte', () => {
  const foes = (lost: number) => ({ troops: armyOf({ archer: 5 }), lost: armyOf({ archer: lost }), hero: null, dragon: false })
  const field = { foe: MORGANE, foes: [MORGANE], enemies: {}, war: foes(2), field: 'attack' as const }

  it('dit qui frappe, et comment elle finit', () => {
    expect(firstRound({}, field)).toContain('L’armée de Morgane inflige')
    expect(ending('victory', { ...field, war: foes(5) })).toBe('Victoire en 3 manches : l’armée de Morgane est tombée.')
    expect(ending('victory', field)).toBe('Victoire en 3 manches : l’armée de Morgane a battu en retraite.')
    expect(ending('victory', { ...field, rounds: [round({ fled: 1 })] })).toBe('Victoire en 1 manche : l’armée de Morgane a fui.')
    expect(ending('retreat', { ...field, withdrawn: true })).toContain('Retraite après 3 manches')
    expect(ending('retreat', { ...field, routed: true })).toContain('Déroute après 3 manches')
  })

  it('une armée qui s’est échappée n’est pas une cité introuvable', () => {
    const missed = { ...field, war: { ...foes(0), missed: true as const } }
    expect(reportTitle(report(missed))).toBe('Armée échappée')
    expect(ending('draw', missed)).toContain('a échappé à la tienne')
  })
})

describe('le récit d’une bataille pour un poste', () => {
  const war = { troops: armyOf({ archer: 30 }), lost: armyOf(), hero: null, dragon: false }

  it('ta garnison attaquée : la fin, vue de ton armée qui défendait le poste', () => {
    const defense = { foe: MORGANE, foes: [MORGANE], enemies: {}, war, post: TOWER }
    expect(ending('victory', defense)).toBe('Poste défendu en 3 manches : l’armée de Morgane est tombée.')
    expect(ending('defeat', defense)).toBe('Après 3 manches, ton armée est tombée : la garnison n’a pas tenu.')
    expect(ending('retreat', defense)).toBe('Après 3 manches, à bout de moral, ton armée a quitté son poste pour rentrer à ta cité.')
    expect(ending('draw', defense)).toBe('Après 3 manches, l’armée de Morgane renonce : ton armée garde son poste.')
    expect(firstRound({}, defense)).toContain('L’armée de Morgane inflige 0 dégâts')
  })

  it('la garnison d’une autre guilde : ses armées qui frappent, ripostent et fuient', () => {
    const attack = { foe: { type: 'post', ...TOWER } as Foe, enemies: {}, war }
    expect(firstRound({ attackers: 2, riposte: 1 }, attack)).toContain(
      'Ton armée inflige 0 dégâts, en ripostant contre l’autre armée qui la frappe aussi',
    )
    expect(firstRound({ attackers: 2 }, attack)).toContain('Les 2 armées de la garnison infligent 0 dégâts')
    expect(firstRound({}, attack)).toContain('La garnison inflige 0 dégâts')
    expect(firstRound({ fled: 1 }, attack)).toContain(' 🏳️ À bout de moral, une armée de la garnison s’enfuit !')
    expect(firstRound({ fled: 2 }, attack)).toContain(' 🏳️ À bout de moral, 2 armées de la garnison s’enfuient !')
  })

  it('la fin, vue de ton armée qui attaquait la garnison d’une tour, d’un fort ou d’un lieu saint', () => {
    const attack = (post: GuildPost, changes: Partial<BattleReport> = {}) => ({
      foe: { type: 'post', ...post } as Foe,
      enemies: {},
      war,
      ...changes,
    })
    expect(ending('victory', attack(TOWER, { fate: { fell: true } }))).toBe(
      'Victoire en 3 manches : sa garnison est vaincue. La tour est tombée, avec sa terre.',
    )
    expect(ending('victory', attack(FORT, { fate: { fell: true }, rounds: [] }))).toBe(
      'Personne ne gardait le fort de [LYS]. Le fort est tombé, et tout le territoire de sa guilde avec lui.',
    )
    expect(ending('victory', attack(FORT, { fate: { fell: false, hits: 1, counted: true } }))).toBe(
      `Victoire en 3 manches : sa garnison est vaincue. Le fort est entamé : 1 victoire sur ${FORT_HITS}.`,
    )
    expect(ending('victory', attack(FORT, { fate: { fell: false, hits: 1, counted: false } }))).toBe(
      `Victoire en 3 manches : sa garnison est vaincue. Le fort a déjà cédé une victoire il y a moins de ${formatDuration(FORT_HIT_GAP_SECONDS * 1000)} : il n’est pas entamé davantage.`,
    )
    expect(ending('victory', attack(HOLY))).toBe(`Victoire en 3 manches : la garnison de [LYS] est chassée de ${SHRINE.name}.`)
    expect(ending('victory', attack(HOLY, { rounds: [] }))).toBe(`Personne ne gardait ${SHRINE.name} : ton armée attend devant.`)
    expect(ending('defeat', attack(TOWER))).toBe('Défaite en 3 manches : ton armée est tombée devant la garnison de [LYS].')
    expect(ending('victory', attack(TOWER, { war: { ...war, missed: true } }))).toBe(
      'La tour de [LYS] n’était plus là (tombé, démoli ou repris) : ton armée attend sur place.',
    )
  })
})
