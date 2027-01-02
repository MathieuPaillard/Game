import { describe, expect, it } from 'vitest'
import { DRAGON_NATURES, FORT_HITS, GEAR_NAMES, GUILD_TECHS, QUESTS, SPELLS, TRAVEL_STONE } from '../game/config'
import { getPlace } from '../game/holy'
import {
  armyOf,
  dragonXpForLevel,
  getBandKind,
  getBuilding,
  getCampKind,
  getHeroDef,
  getRarity,
  getTech,
  getUnit,
  itemName,
  newGame,
  noAttributes,
  startMarch,
  type BattleReport,
  type EventReward,
  type FieldArmy,
  type Foe,
  type GameState,
  type GuildPost,
  type Hero,
  type Item,
} from '../game/rules'
import { makeAwayReport } from './away'
import { rewardTitle } from './events'
import { resourcesText } from './format'
import { placeBonusText } from './holy'
import { MORGANE, SIEGE, WOLVES, report } from './testReports'
import { dragonOfNature } from './world'

const T0 = Date.UTC(2026, 0, 1)
const MINUTE = 60_000
const HOUR = 60 * MINUTE
/** Le joueur revient une heure après être parti. */
const BACK = T0 + HOUR
/** Pendant son absence. */
const WHILE = BACK - MINUTE

const ARTHUR = { account: 3, name: 'Arthur', tag: null }
const LYS = { id: 1, name: 'Les Lys', tag: 'LYS' }
const ABC = { id: 2, name: 'Les Abeilles', tag: 'ABC' }
const SHRINE = getPlace('shrine-1-1')!
const OUR_TOWER: GuildPost = { post: { type: 'structure', id: 5, kind: 'tower' }, guild: ABC }
const TOWER: GuildPost = { post: { type: 'structure', id: 7, kind: 'tower' }, guild: LYS }
const FORT: GuildPost = { post: { type: 'structure', id: 8, kind: 'fort' }, guild: LYS }
const HOLY: GuildPost = { post: { type: 'place', place: SHRINE.id }, guild: LYS }
const WOLVES_NAME = `${getBandKind('wolves').name} (niv. 2)`

/** La partie que le joueur a laissée : une partie neuve, sauf ce que le test y change. */
function left(changes: Partial<GameState> = {}): GameState {
  return { ...newGame('humans', T0), ...changes }
}

/** Ce que dit le résumé quand le joueur retrouve, une heure plus tard, la partie `before` changée ainsi. */
function events(before: GameState, changes: Partial<GameState>): string[] {
  return makeAwayReport(before, { ...before, updatedAt: BACK, ...changes })?.events ?? []
}

/** Ce que dit le résumé d'une bataille dont le rapport est arrivé pendant l'absence. */
function told(changes: Partial<BattleReport>): string[] {
  return events(left(), { reports: [report({ at: WHILE, ...changes })] })
}

/** Une armée de dix guerriers, partie de la cité au départ du joueur. */
function armyOut(): FieldArmy {
  const game = left({ troops: armyOf({ warrior: 10 }) })
  return startMarch(game, { type: 'point', x: game.city.x + 50, y: game.city.y }, armyOf({ warrior: 10 }), T0).armies[0]
}

/** Un héros recruté, de ce niveau. */
function hero(level: number): Hero {
  return {
    id: 'ysolde',
    level,
    xp: 0,
    talents: {},
    attributes: noAttributes(),
    restUntil: null,
    equipment: {},
    formation: null,
    trophies: [],
  }
}

describe('le résumé « Bon retour »', () => {
  it('moins d’une minute d’absence : pas de résumé', () => {
    const before = left()
    expect(makeAwayReport(before, { ...before, updatedAt: T0 + MINUTE - 1 })).toBeNull()
    expect(makeAwayReport(before, { ...before, updatedAt: T0 + MINUTE })).toEqual({
      duration: MINUTE,
      gains: { food: 0, wood: 0, stone: 0, gold: 0, mana: 0 },
      events: [],
    })
  })

  it('ce que la cité a gagné, ressource par ressource', () => {
    const before = left()
    const after = { ...before, updatedAt: BACK, resources: { ...before.resources, food: before.resources.food + 500 } }
    expect(makeAwayReport(before, after)?.gains.food).toBe(500)
  })
})

describe('les travaux finis pendant l’absence', () => {
  it('un chantier fini, pas celui qui continue', () => {
    const before = left({
      constructions: [
        { building: 'farm', targetLevel: 2, startedAt: T0, endsAt: WHILE },
        { building: 'sawmill', targetLevel: 3, startedAt: T0, endsAt: BACK + HOUR },
      ],
    })
    expect(events(before, { constructions: [before.constructions[1]] })).toEqual([`${getBuilding('farm').name} : le niveau 2 est terminé.`])
  })

  it('une recherche, un entraînement, une pièce de la Forge, des soins', () => {
    const before = left({
      research: { tech: 'agriculture', targetLevel: 1, startedAt: T0, endsAt: WHILE },
      trainings: [{ unit: 'archer', count: 12, startedAt: T0, endsAt: WHILE }],
      crafting: { family: 'archer', piece: 'weapon', targetLevel: 2, startedAt: T0, endsAt: WHILE },
    })
    const healed = (count: number) => ({ stats: { ...before.stats, healed: before.stats.healed + count } })
    expect(events(before, { research: null, trainings: [], crafting: null, ...healed(3) })).toEqual([
      `Recherche terminée : ${getTech('agriculture').name}, niveau 1.`,
      `Entraînement terminé : ${getUnit('archer').name} +12.`,
      `La Forge a fini : ${GEAR_NAMES.archer.weapon.name}, niveau 2.`,
      'Soins terminés : 3 blessés ont rejoint la garnison.',
    ])
    expect(events(left({}), healed(1))).toEqual(['Soins terminés : 1 blessé a rejoint la garnison.'])
  })

  it('les soins automatiques : en pause faute de ressources, ou qui continuent', () => {
    const before = left({ autoHealing: { on: true, reserve: 0 } })
    const hospital = { levels: { ...before.levels, hospital: 1 }, wounded: armyOf({ warrior: 2 }) }
    const poor = { ...before.resources, food: 0, wood: 0 }
    expect(events(before, { ...hospital, resources: poor })).toEqual([
      '🩹 Soins automatiques en pause : il manque 9 de nourriture et 3 de bois. 2 blessés attendent à l’Hôpital.',
    ])
    expect(events(before, hospital)).toEqual(['2 blessés attendent à l’Hôpital qu’un lit se libère : les soins automatiques continuent.'])
  })
})

describe('les batailles pendant l’absence', () => {
  it('une bataille dehors : son issue et ses adversaires, une embuscade, une déroute', () => {
    expect(told({ ambush: true })).toEqual([`Victoire contre : ${WOLVES_NAME} (embuscade).`])
    expect(told({ outcome: 'retreat', routed: true })).toEqual([
      `Déroute contre : ${WOLVES_NAME}. À bout de moral, ton armée a fui vers la cité.`,
    ])
  })

  it('seulement celles d’après le départ, de la plus ancienne à la plus récente', () => {
    const reports = [
      report({ at: WHILE, outcome: 'defeat' }),
      report({ at: WHILE - MINUTE, outcome: 'draw' }),
      report({ at: T0, outcome: 'victory' }),
    ]
    expect(events(left(), { reports })).toEqual([`Sans vainqueur contre : ${WOLVES_NAME}.`, `Défaite contre : ${WOLVES_NAME}.`])
  })

  it('un siège : un raid repoussé, des raids qui pillent, un raid qui renonce', () => {
    const raid: Foe = { ...WOLVES, raid: true }
    const other: Foe = { type: 'band', kind: 'goblins', level: 1, raid: true }
    const siege = { army: null, siege: SIEGE, foe: raid, foes: [raid] }
    expect(told({ ...siege, outcome: 'victory' })).toEqual([`Raid repoussé aux portes de la cité : ${WOLVES_NAME}.`])
    expect(told({ ...siege, foes: [raid, other], outcome: 'defeat', siege: { ...SIEGE, plunder: { food: 300 } } })).toEqual([
      `Des raids ont pillé ta cité : ${WOLVES_NAME}, ${getBandKind('goblins').name} (niv. 1). Ils ont emporté ${resourcesText({ food: 300 })}.`,
    ])
    expect(told({ ...siege, outcome: 'draw' })).toEqual([`Un raid a renoncé à prendre ta cité : ${WOLVES_NAME}.`])
  })

  it('un piège : les troupes perdues, ou toute l’armée', () => {
    const trap: Partial<BattleReport> = { foe: { type: 'trap' }, foes: [], outcome: 'defeat', enemies: {} }
    const lost = (warrior: number) => told({ ...trap, lost: armyOf({ warrior }) })[0]
    expect(lost(1)).toBe('Une de tes armées est tombée dans un piège du grand campement : 1 troupe perdue.')
    expect(lost(4)).toBe('Une de tes armées est tombée dans un piège du grand campement : 4 troupes perdues.')
    expect(lost(10)).toBe('Une de tes armées est tombée dans un piège du grand campement : toute l’armée est tombée.')
  })
})

describe('les batailles contre d’autres joueurs pendant l’absence', () => {
  const war = { troops: armyOf({ archer: 30 }), lost: armyOf(), hero: null, dragon: false }
  const against = (player: typeof MORGANE | typeof ARTHUR): Partial<BattleReport> => ({
    foe: { type: 'player', ...player },
    foes: [{ type: 'player', ...player }],
    enemies: {},
    war,
  })

  it('ton armée contre la cité d’un autre joueur', () => {
    expect(told({ ...against(MORGANE), loot: { gold: 250 } })).toEqual([
      `⚔️ Victoire contre la cité de Morgane [LYS] : ton armée rapporte ${resourcesText({ gold: 250 })}.`,
    ])
    expect(told({ ...against(ARTHUR), outcome: 'defeat' })).toEqual(['⚔️ Défaite devant la cité d’Arthur.'])
    expect(told({ ...against(ARTHUR), outcome: 'retreat', routed: true })).toEqual([
      '⚔️ Déroute devant la cité d’Arthur : à bout de moral, ton armée a fui.',
    ])
    expect(told({ ...against(ARTHUR), war: { ...war, missed: true } })).toEqual([
      '⚔️ Ton armée n’a pas trouvé la cité d’Arthur : elle rentre sans combattre.',
    ])
  })

  it('ta cité attaquée par un autre joueur', () => {
    const defense = { ...against(MORGANE), army: null, siege: SIEGE }
    expect(told({ ...defense, outcome: 'victory' })).toEqual(['⚔️ Morgane [LYS] a attaqué ta cité : attaque repoussée !'])
    expect(told({ ...defense, outcome: 'defeat', siege: { ...SIEGE, plunder: { food: 300 } } })).toEqual([
      `⚔️ Morgane [LYS] a pillé ta cité : son armée a emporté ${resourcesText({ food: 300 })}. Elle est à l’abri des attaques un moment.`,
    ])
    expect(told({ ...defense, outcome: 'draw' })).toEqual(['⚔️ Morgane [LYS] a attaqué ta cité, sans vainqueur.'])
  })

  it('ta garnison attaquée', () => {
    const defense = { ...against(MORGANE), post: OUR_TOWER }
    expect(told({ ...defense, outcome: 'victory' })).toEqual([
      '🛡️ Morgane [LYS] a attaqué la tour de [ABC] : ta garnison a repoussé son armée !',
    ])
    expect(told({ ...defense, outcome: 'retreat', routed: true })).toEqual([
      '🛡️ Morgane [LYS] a attaqué la tour de [ABC] : à bout de moral, ta garnison a fui.',
    ])
    expect(told({ ...defense, outcome: 'defeat' })).toEqual(['🛡️ Morgane [LYS] a vaincu ta garnison : la tour de [ABC].'])
    expect(told({ ...defense, outcome: 'draw' })).toEqual(['🛡️ Morgane [LYS] a attaqué la tour de [ABC], sans vainqueur.'])
  })

  it('ton armée contre le poste d’une autre guilde : ce qu’il est devenu', () => {
    const attack = (post: GuildPost, changes: Partial<BattleReport> = {}) =>
      told({ foe: { type: 'post', ...post }, foes: [], enemies: {}, war, ...changes })[0]
    expect(attack(TOWER, { fate: { fell: true } })).toBe('⚔️ Ton armée a abattu la tour de [LYS] !')
    expect(attack(FORT, { fate: { fell: true } })).toBe(
      '⚔️ Ton armée a abattu le fort de [LYS], et tout le territoire de sa guilde avec lui !',
    )
    expect(attack(FORT, { fate: { fell: false, hits: 2, counted: true } })).toBe(
      `⚔️ Ton armée a entamé le fort de [LYS] : 2 victoires sur ${FORT_HITS}.`,
    )
    expect(attack(FORT, { fate: { fell: false, hits: 2, counted: false } })).toBe('⚔️ Victoire devant le fort de [LYS].')
    expect(attack(HOLY)).toBe(`⚔️ Ton armée a chassé la garnison de [LYS] : ${SHRINE.name}.`)
    expect(attack(TOWER, { outcome: 'defeat' })).toBe('⚔️ Défaite devant la tour de [LYS].')
    expect(attack(TOWER, { outcome: 'retreat', routed: true })).toBe(
      '⚔️ Déroute devant la tour de [LYS] : à bout de moral, ton armée a fui.',
    )
    expect(attack(TOWER, { war: { ...war, missed: true } })).toBe(
      '⚔️ Ton armée n’a pas trouvé la tour de [LYS] : il était tombé, démoli ou repris.',
    )
  })

  it('l’armée d’un autre joueur en marche sur la cité', () => {
    const incoming = [{ id: 1, attacker: MORGANE, route: [], departAt: WHILE, arriveAt: BACK + HOUR, result: null }]
    expect(events(left(), { incoming })).toEqual(['⚔️ L’armée de Morgane [LYS] marche sur ta cité !'])
  })
})

describe('les armées pendant l’absence', () => {
  it('une armée rentrée à la cité ; pas celle qu’un rapport montre anéantie', () => {
    const army = armyOut()
    const before = left({ armies: [army] })
    expect(events(before, { armies: [] })).toEqual(['Une de tes armées est rentrée à la cité, avec ce qu’elle portait.'])
    const wiped = report({ at: WHILE, army: army.id, outcome: 'defeat', lost: armyOf({ warrior: 10 }) })
    expect(events(before, { armies: [], reports: [wiped] })).toEqual([`Défaite contre : ${WOLVES_NAME}.`])
  })

  it('une garnison rappelée : son poste est perdu pour la guilde', () => {
    const army = armyOut()
    const posting = { ...OUR_TOWER, route: [], departAt: T0, arriveAt: T0 + MINUTE, place: army.position, defenses: [], leaveAt: WHILE }
    const before = left({ armies: [{ ...army, post: posting }] })
    expect(events(before, { armies: [{ ...army, post: null }] })).toEqual([
      '🛡️ Ta garnison a quitté son poste (la tour de [ABC]) : il est perdu pour ta guilde. Ton armée rentre.',
    ])
  })

  it('les blessés qui attendent à l’Hôpital, et ceux qu’on y ramène', () => {
    const before = left()
    expect(events(before, { wounded: armyOf({ warrior: 1 }) })).toEqual([
      '1 blessé attend à l’Hôpital : soigne-les pour qu’ils reprennent du service.',
    ])
    expect(events(before, { stretchers: [{ troops: armyOf({ warrior: 12 }), arriveAt: before.updatedAt + 1 }] })).toEqual([
      '🩹 On ramène 12 blessés à l’Hôpital.',
    ])
  })

  it('un héros qui a gagné des niveaux', () => {
    expect(events(left({ heroes: [hero(1)] }), { heroes: [hero(3)] })).toEqual([
      `${getHeroDef('ysolde').name} atteint le niveau 3 : des points à placer.`,
    ])
  })

  it('les objets trouvés, envoyés au coffre', () => {
    const sword: Item = { id: 1, kind: 'sword', rarity: 'rare', level: 3 }
    const ring: Item = { id: 2, kind: 'ring', rarity: 'common', level: 1 }
    const found = (items: Item[]) => told({ items }).filter((line) => line.startsWith('🎁'))
    const named = (item: Item) => `${itemName(item)} (${getRarity(item.rarity).name.toLowerCase()})`
    expect(found([sword])).toEqual([`🎁 Trouvé, au coffre : ${named(sword)}.`])
    expect(found([sword, ring])).toEqual([`🎁 Trouvés, au coffre : ${named(sword)}, ${named(ring)}.`])
  })
})

describe('la cité pendant l’absence', () => {
  it('les pierres de passage gagnées', () => {
    const name = TRAVEL_STONE.name.toLowerCase()
    expect(events(left(), { travelStones: 1 })).toEqual([
      `${TRAVEL_STONE.icon} Une ${name} gagnée : de quoi rejoindre le territoire de ta guilde.`,
    ])
    expect(events(left(), { travelStones: 3 })).toEqual([
      `${TRAVEL_STONE.icon} 3 ${TRAVEL_STONE.plural.toLowerCase()} gagnées : de quoi rejoindre le territoire de ta guilde.`,
    ])
  })

  it('le dragon : sa naissance, avec sa nature, puis ses niveaux', () => {
    const nature = DRAGON_NATURES[0]
    const egg = { stage: 'hatching' as const, hatchAt: WHILE, xp: 0, restUntil: null, nature: null }
    const before = left({ dragon: egg })
    expect(events(before, { dragon: { ...egg, stage: 'grown', nature: nature.id } })).toEqual([
      `Ton dragon est né : un ${dragonOfNature(nature)} ${nature.icon} ! Il t’attend dans son aire.`,
    ])
    const grown = left({ levels: { ...before.levels, dragonRoost: 10 }, dragon: { ...egg, stage: 'grown', nature: nature.id } })
    expect(events(grown, { dragon: { ...grown.dragon!, xp: dragonXpForLevel(3) } })).toEqual(['Ton dragon atteint le niveau 3.'])
  })

  it('les sorts : ceux qui ont pris fin, et les défenses qui ont veillé sur la cité', () => {
    const boon = SPELLS.find((spell) => !spell.absence)!
    const defense = SPELLS.find((spell) => spell.absence)!
    const before = left({
      spells: [
        { spell: boon.id, endsAt: WHILE },
        { spell: defense.id, endsAt: BACK + HOUR },
      ],
    })
    expect(events(before, { spells: [before.spells[1]] })).toEqual([
      `Le sort ${boon.name} a pris fin.`,
      `${defense.name} a veillé sur la cité pendant ton absence.`,
    ])
    expect(events(before, { spells: [] })[1]).toBe(`${defense.name} a veillé sur la cité pendant ton absence, puis a pris fin.`)
  })

  it('les récompenses des événements : citées, ou comptées quand elles sont nombreuses', () => {
    const reward: EventReward = { at: WHILE, resources: { food: 1000 }, kind: 'assault' }
    expect(events(left(), { eventRewards: [reward] })).toEqual([`${rewardTitle(reward)} : ${resourcesText(reward.resources)}.`])
    expect(events(left(), { eventRewards: Array(5).fill(reward) })).toEqual([
      '5 récompenses d’événements reçues : la page Événements les détaille.',
    ])
    expect(events(left({ eventRewards: [{ ...reward, at: T0 }] }), {})).toEqual([])
  })

  it('un objectif atteint : sa récompense attend', () => {
    // Le premier objectif qui demande un bâtiment : les précédents ont été reçus, et le bâtiment atteint son niveau.
    const index = QUESTS.findIndex((quest) => quest.goal.kind === 'building')
    const quest = QUESTS[index]
    if (quest.goal.kind !== 'building') throw new Error('aucun objectif ne demande un bâtiment')
    const before = left({ quests: QUESTS.slice(0, index).map((q) => q.id) })
    const levels = { ...before.levels, [quest.goal.building]: quest.goal.level }
    expect(events(before, { levels })).toEqual([
      `Objectif atteint : ${quest.name}. Touche l’objectif, en haut de l’écran, pour recevoir ta récompense.`,
    ])
  })

  it('les nouvelles bandes, les nouveaux gisements, les camps installés, et les raids', () => {
    const before = left()
    const [band] = before.bands
    const bands = (count: number) => [...before.bands, ...Array.from({ length: count }, (_, i) => ({ ...band, id: 900 + i }))]
    expect(events(before, { bands: bands(1) })).toEqual(['Une nouvelle bande de monstres rôde aux alentours.'])
    expect(events(before, { bands: bands(2) })).toEqual(['2 nouvelles bandes de monstres rôdent aux alentours.'])
    expect(events(before, { bands: [...before.bands, { ...band, id: 900, raid: true }] })).toEqual([
      'Un raid de monstres marche sur ta cité !',
    ])
    const [node] = before.nodes
    expect(events(before, { nodes: [...before.nodes, { ...node, id: 901 }] })).toEqual(['Un nouveau gisement de ressources est apparu.'])
    expect(events(before, { nodes: [...before.nodes, { ...node, id: 901 }, { ...node, id: 902 }] })).toEqual([
      '2 nouveaux gisements de ressources sont apparus.',
    ])
    const wolfDen = { id: 'camp-901', kind: 'wolfDen' as const, position: band.home, growth: 1 }
    const trollLair = { ...wolfDen, id: 'camp-902', kind: 'trollLair' as const }
    expect(events(before, { camps: [...before.camps, wolfDen] })).toEqual([
      `Un camp de monstres s’est installé : ${getCampKind('wolfDen').name}.`,
    ])
    expect(events(before, { camps: [...before.camps, wolfDen, trollLair] })).toEqual([
      `Des camps de monstres se sont installés : ${getCampKind('wolfDen').name}, ${getCampKind('trollLair').name}.`,
    ])
  })
})

describe('la guilde pendant l’absence', () => {
  it('une demande d’entrée acceptée, un départ', () => {
    expect(events(left(), { guild: { techs: {} } })).toEqual(['Te voici dans une guilde : ta demande d’entrée a été acceptée.'])
    expect(events(left({ guild: { techs: {} } }), { guild: null })).toEqual(['Tu ne fais plus partie de ta guilde.'])
  })

  it('une recherche de guilde finie', () => {
    const tech = GUILD_TECHS[0]
    expect(events(left({ guild: { techs: { [tech.id]: 1 } } }), { guild: { techs: { [tech.id]: 2 } } })).toEqual([
      `Recherche de guilde terminée : ${tech.name}, niveau 2.`,
    ])
  })

  it('un lieu saint pris, et ce qu’il donne ; un lieu saint perdu', () => {
    const before = left({ guild: { techs: {} } })
    expect(events(before, { guild: { techs: {}, places: [SHRINE.id] } })).toEqual([
      `🏛️ Ta guilde a pris un lieu saint : ${SHRINE.name} (${placeBonusText(SHRINE)}).`,
    ])
    expect(events(left({ guild: { techs: {}, places: [SHRINE.id] } }), { guild: { techs: {} } })).toEqual([
      `Ta guilde a perdu un lieu saint : ${SHRINE.name}.`,
    ])
  })
})

describe('les éclaireurs pendant l’absence', () => {
  const explored = {
    kind: 'scout' as const,
    id: 2,
    at: WHILE,
    target: { type: 'point' as const },
    place: SHRINE.position,
    result: null,
    found: { places: [SHRINE.id], encampments: [] },
  }

  it('ce qu’ils ont exploré et découvert, espionné, et les espions repérés', () => {
    const region = SHRINE.name.split(' · ')[1]
    const spied = { ...explored, id: 3, target: { type: 'player' as const, ...MORGANE }, found: { places: [], encampments: [] } }
    expect(events(left(), { scoutReports: [spied, explored, { kind: 'spied', id: 1, at: WHILE - MINUTE, spy: ARTHUR }] })).toEqual([
      '🔍 Un éclaireur d’Arthur a espionné ta cité.',
      `🔭 Ton éclaireur a exploré un coin de la région ${region}, et découvert : ${SHRINE.icon} ${SHRINE.name}.`,
      '🔍 Ton éclaireur a espionné la cité de Morgane [LYS] : son rapport t’attend (Rapports, Éclaireurs).',
    ])
  })

  it('seulement les rapports plus récents que le dernier déjà là au départ', () => {
    const before = left({ scoutReports: [{ ...explored, at: T0 }] })
    expect(events(before, { scoutReports: [...before.scoutReports] })).toEqual([])
  })
})
