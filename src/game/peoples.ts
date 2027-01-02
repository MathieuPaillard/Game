// Chaque peuple a ses bâtiments et ses troupes de base, avec leurs noms : la Caserne des humains est la Fosse de guerre
// des orcs, et leurs Guerriers des Ravageurs. Seul le nom change, jamais ce que fait le bâtiment ou la troupe. Les règles
// et l'histoire s'écrivent avec les noms des humains, qui disent aussi le rôle de chacun ; `inWordsOf` les redit dans ceux
// d'un peuple, avec les bons articles.

import { BUILDINGS, UNITS, type BuildingId, type Family, type RaceId, type UnitDef } from './config.ts'

/** Un nom, et de quoi l'accorder (sans rien : un masculin singulier). */
interface Noun {
  name: string
  feminine?: true
  plural?: true
}

const NAMES: Record<Exclude<RaceId, 'humans'>, Record<BuildingId, Noun>> = {
  elves: {
    castle: { name: 'Arbre-Palais' },
    farm: { name: 'Verger de lune' },
    sawmill: { name: 'Maison du bois-chanté', feminine: true },
    quarry: { name: 'Jardin des pierres' },
    goldMine: { name: 'Ruisseau d’or' },
    manaWell: { name: 'Source d’étoiles', feminine: true },
    barracks: { name: 'Cour des lames', feminine: true },
    academy: { name: 'Bibliothèque des feuilles', feminine: true },
    mageTower: { name: 'Flèche des étoiles', feminine: true },
    walls: { name: 'Ronces gardiennes', feminine: true, plural: true },
    dragonRoost: { name: 'Nid du dragon' },
    warehouse: { name: 'Celliers-racines', plural: true },
    hospital: { name: 'Jardin de guérison' },
    guildHall: { name: 'Cercle des alliances' },
    scoutRelay: { name: 'Guet des cimes' },
    forge: { name: 'Forge de lune', feminine: true },
  },
  dwarves: {
    castle: { name: 'Bastion de la montagne' },
    farm: { name: 'Champignonnière', feminine: true },
    sawmill: { name: 'Scierie à vapeur', feminine: true },
    quarry: { name: 'Front de taille' },
    goldMine: { name: 'Filon profond' },
    manaWell: { name: 'Puits runique' },
    barracks: { name: 'Salle des haches', feminine: true },
    academy: { name: 'Salle des plans', feminine: true },
    mageTower: { name: 'Tour des runes', feminine: true },
    walls: { name: 'Murailles de granit', feminine: true, plural: true },
    dragonRoost: { name: 'Antre du dragon' },
    warehouse: { name: 'Chambre forte', feminine: true },
    hospital: { name: 'Bains de vapeur', plural: true },
    guildHall: { name: 'Taverne de la guilde', feminine: true },
    scoutRelay: { name: 'Vigie des crêtes', feminine: true },
    forge: { name: 'Forge profonde', feminine: true },
  },
  orcs: {
    castle: { name: 'Forteresse des crocs', feminine: true },
    farm: { name: 'Enclos à sangliers' },
    sawmill: { name: 'Fendoir' },
    quarry: { name: 'Casse-cailloux' },
    goldMine: { name: 'Trou à or' },
    manaWell: { name: 'Chaudron de mana' },
    barracks: { name: 'Fosse de guerre', feminine: true },
    academy: { name: 'Hutte des anciens', feminine: true },
    mageTower: { name: 'Totem des esprits' },
    walls: { name: 'Palissade d’os', feminine: true },
    dragonRoost: { name: 'Perchoir du dragon' },
    warehouse: { name: 'Cache à butin', feminine: true },
    hospital: { name: 'Hutte du guérisseur', feminine: true },
    guildHall: { name: 'Feu des clans' },
    scoutRelay: { name: 'Tanière des pisteurs', feminine: true },
    forge: { name: 'Fournaise', feminine: true },
  },
}

/** Les troupes de base de chaque peuple, au rang I : leur nom (toujours au pluriel), et leur description, la même à tous les rangs. */
const TROOPS: Record<Exclude<RaceId, 'humans'>, Record<Family, Noun & { description: string }>> = {
  elves: {
    warrior: { name: 'Danselames', plural: true, description: 'Leurs deux lames courbes dansent au premier rang et brisent les charges.' },
    archer: {
      name: 'Sentinelles',
      feminine: true,
      plural: true,
      description: 'Leurs arcs sont plus hauts qu’elles : elles abattent les mages avant qu’ils n’incantent.',
    },
    rider: {
      name: 'Cavaliers de cerf',
      plural: true,
      description: 'Portés par les grands cerfs de la forêt, ils balaient les lignes d’archers.',
    },
    mage: {
      name: 'Chantelunes',
      plural: true,
      description: 'Leurs chants de lune traversent les armures. À court de mana, ils frappent de leur bâton.',
    },
  },
  dwarves: {
    warrior: {
      name: 'Gardes-pierre',
      plural: true,
      description: 'Un marteau, un pavois, et la montagne derrière eux : les charges s’y brisent.',
    },
    archer: {
      name: 'Lanceurs de haches',
      plural: true,
      description: 'Une hache dans chaque main : elles fendent l’air, et les mages avant qu’ils n’incantent.',
    },
    rider: {
      name: 'Cavaliers de bélier',
      plural: true,
      description: 'Les béliers des sommets ne craignent rien : ils enfoncent les lignes d’archers.',
    },
    mage: {
      name: 'Souffle-forges',
      plural: true,
      description: 'Leur feu de forge traverse les armures. À court de mana, ils frappent de leur bâton.',
    },
  },
  orcs: {
    warrior: {
      name: 'Ravageurs',
      plural: true,
      description: 'Une hache tenue à deux mains, et pas de bouclier : ils brisent les charges de front.',
    },
    archer: {
      name: 'Lanceurs de javelots',
      plural: true,
      description: 'Ils ont toujours un javelot de plus, et abattent les mages avant qu’ils n’incantent.',
    },
    rider: {
      name: 'Cavaliers de sanglier',
      plural: true,
      description: 'Leurs sangliers chargent tête baissée et piétinent les lignes d’archers.',
    },
    mage: {
      name: 'Crache-braises',
      plural: true,
      description: 'Leurs flammes traversent les armures. À court de mana, ils frappent de leur torche.',
    },
  },
}

/** Leurs noms aux rangs II à V. */
const RANKS: Record<Exclude<RaceId, 'humans'>, Record<Family, [Noun, Noun, Noun, Noun]>> = {
  elves: {
    warrior: [
      { name: 'Lames du vent', feminine: true, plural: true },
      { name: 'Danseurs d’argent', plural: true },
      { name: 'Gardes de l’orée', plural: true },
      { name: 'Lames de l’aurore', feminine: true, plural: true },
    ],
    archer: [
      { name: 'Sentinelles des cimes', feminine: true, plural: true },
      { name: 'Flèches d’argent', feminine: true, plural: true },
      { name: 'Yeux de la forêt', plural: true },
      { name: 'Archers d’étoiles', plural: true },
    ],
    rider: [
      { name: 'Coureurs des bois', plural: true },
      { name: 'Cerfs d’argent', plural: true },
      { name: 'Lances sylvestres', feminine: true, plural: true },
      { name: 'Seigneurs des cerfs', plural: true },
    ],
    mage: [
      { name: 'Chanteurs d’étoiles', plural: true },
      { name: 'Tisse-brumes', plural: true },
      { name: 'Voix de la lune', feminine: true, plural: true },
      { name: 'Oracles célestes', plural: true },
    ],
  },
  dwarves: {
    warrior: [
      { name: 'Marteaux de bronze', plural: true },
      { name: 'Briseurs de roc', plural: true },
      { name: 'Gardes de granit', plural: true },
      { name: 'Montagnes vivantes', feminine: true, plural: true },
    ],
    archer: [
      { name: 'Haches jumelles', feminine: true, plural: true },
      { name: 'Lames tournoyantes', feminine: true, plural: true },
      { name: 'Fendeurs d’acier', plural: true },
      { name: 'Tempêtes de haches', feminine: true, plural: true },
    ],
    rider: [
      { name: 'Béliers cuirassés', plural: true },
      { name: 'Cornes de fer', feminine: true, plural: true },
      { name: 'Enfonceurs', plural: true },
      { name: 'Avalanches', feminine: true, plural: true },
    ],
    mage: [
      { name: 'Attise-braises', plural: true },
      { name: 'Cracheurs de lave', plural: true },
      { name: 'Cœurs de magma', plural: true },
      { name: 'Volcans vivants', plural: true },
    ],
  },
  orcs: {
    warrior: [
      { name: 'Fend-crânes', plural: true },
      { name: 'Bras sanglants', plural: true },
      { name: 'Brutes de fer', feminine: true, plural: true },
      { name: 'Seigneurs de guerre', plural: true },
    ],
    archer: [
      { name: 'Perce-cuirs', plural: true },
      { name: 'Javelots noirs', plural: true },
      { name: 'Empaleurs', plural: true },
      { name: 'Pluies de fer', feminine: true, plural: true },
    ],
    rider: [
      { name: 'Défenses de fer', feminine: true, plural: true },
      { name: 'Groins sanglants', plural: true },
      { name: 'Charges brutales', feminine: true, plural: true },
      { name: 'Maîtres des hardes', plural: true },
    ],
    mage: [
      { name: 'Souffle-cendres', plural: true },
      { name: 'Langues de feu', feminine: true, plural: true },
      { name: 'Mange-flammes', plural: true },
      { name: 'Gueules du volcan', feminine: true, plural: true },
    ],
  },
}

const IDS = new Map(BUILDINGS.map(({ id, name }) => [name, id]))
/** Les troupes de base (Guerriers, Archers, Cavaliers et Mages), à tous leurs rangs, par leur nom chez les humains. */
const LINES = new Map(UNITS.filter(({ line, family }) => line === family).map((unit) => [unit.name, unit]))

/** Les noms de troupes qui contiennent celui d'une autre, ou d'un bâtiment, sans le désigner : « Archers de l’aube », « Remparts vivants ». */
const KEPT = [
  ...UNITS,
  ...Object.values(TROOPS).flatMap((troops) => Object.values(troops)),
  ...Object.values(RANKS).flatMap((lines) => Object.values(lines).flat()),
]
  .map(({ name }) => name)
  .filter((name) => !LINES.has(name) && [...LINES.keys(), ...IDS.keys()].some((other) => name.includes(other)))

/** Ce qui peut précéder un nom, et changer avec lui. Les plus longs d'abord : « de la » avant « de ». */
const BEFORE = 'à l’|à la |au |aux |de l’|de la |du |des |d’|de |l’|la |le |les |une? |[mts](?:on|a|es) '
const NAMED = new RegExp(
  `(^|[^\\p{L}])(${BEFORE})?(${[...KEPT, ...IDS.keys(), ...LINES.keys()].sort((a, b) => b.length - a.length).join('|')})(?![\\p{L}-])(?! adverses)`,
  'giu',
)

/** Le petit mot d'un texte, accordé avec le nom qui le suit désormais. */
function agreed(before: string, { name, feminine, plural }: Noun): string {
  // Aucun de ces noms ne commence par un h muet : « la Hutte », « de la Hutte ».
  const elides = !plural && /^[aeiouy]/i.test(name.normalize('NFD'))
  const pick = (many: string, elided: string, she: string, he: string) => (plural ? many : elides ? elided : feminine ? she : he)
  const word = before.toLowerCase()
  if (/^(à l’|à la |aux? )$/.test(word)) return pick('aux ', 'à l’', 'à la ', 'au ')
  if (/^(de l’|de la |du |des )$/.test(word)) return pick('des ', 'de l’', 'de la ', 'du ')
  if (/^(d’|de )$/.test(word)) return elides ? 'd’' : 'de '
  if (/^(l’|la |le |les )$/.test(word)) return pick('les ', 'l’', 'la ', 'le ')
  if (/^une? $/.test(word)) return plural ? 'des ' : feminine ? 'une ' : 'un '
  return word[0] + pick('es ', 'on ', 'a ', 'on ')
}

/**
 * Un texte du jeu, dans les mots d'un peuple : « Construis d’abord la Caserne » devient « … la Fosse de guerre ». Redire
 * un texte déjà redit ne le change plus. Les troupes « adverses » gardent leur nom : elles sont peut-être d'un autre peuple.
 */
export function inWordsOf(race: RaceId, text: string): string {
  if (race === 'humans') return text
  return text.replace(NAMED, (whole, edge: string, before: string | undefined, name: string) => {
    // Seul un nom propre désigne le bâtiment ou la troupe : « les remparts » et « les archers » sont ceux de tout le monde.
    const building = IDS.get(name)
    const line = LINES.get(name)
    const noun = building ? NAMES[race][building] : line ? ownTroop(race, line) : null
    if (!noun) return whole
    if (!before) return edge + noun.name
    const word = agreed(before, noun)
    return edge + (/^\p{Lu}/u.test(before) ? word[0].toUpperCase() + word.slice(1) : word) + noun.name
  })
}

/** Le nom d'un bâtiment chez un peuple. */
export function buildingNameOf(race: RaceId, id: BuildingId): string {
  return race === 'humans' ? BUILDINGS.find((building) => building.id === id)!.name : NAMES[race][id].name
}

/** La troupe d'un peuple à la place de celle-ci, une troupe de base, à son rang ; null si c'est la même pour tous. */
function ownTroop(race: RaceId, { line, family, rank }: UnitDef): Noun | null {
  if (race === 'humans' || line !== family) return null
  return rank === 1 ? TROOPS[race][family] : RANKS[race][family][rank - 2]
}

/** Cette troupe a-t-elle, chez ce peuple, son nom et son image à lui ? */
export const hasOwnLook = (race: RaceId, unit: UnitDef): boolean => ownTroop(race, unit) !== null

/** La description d'une troupe chez un peuple. */
export const unitDescriptionOf = (race: RaceId, unit: UnitDef): string =>
  race !== 'humans' && hasOwnLook(race, unit) ? TROOPS[race][unit.family].description : unit.description
