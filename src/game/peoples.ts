// Chaque peuple a ses bâtiments, avec leurs noms : la Caserne des humains est la Fosse de guerre des orcs. Seul le nom
// change, jamais ce que fait le bâtiment. Les règles et l'histoire s'écrivent avec les noms des humains, qui disent
// aussi le rôle de chaque bâtiment ; `inWordsOf` les redit dans ceux d'un peuple, avec les bons articles.

import { BUILDINGS, type BuildingId, type RaceId } from './config.ts'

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

const IDS = new Map(BUILDINGS.map(({ id, name }) => [name, id]))

/** Ce qui peut précéder un nom, et changer avec lui. Les plus longs d'abord : « de la » avant « de ». */
const BEFORE = 'à l’|à la |au |aux |de l’|de la |du |des |d’|de |l’|la |le |les |une? |[mts](?:on|a|es) '
const NAMED = new RegExp(`(^|[^\\p{L}])(${BEFORE})?(${[...IDS.keys()].join('|')})(?![\\p{L}-])`, 'giu')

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

/** Un texte du jeu, dans les mots d'un peuple : « Construis d’abord la Caserne » devient « … la Fosse de guerre ». */
export function inWordsOf(race: RaceId, text: string): string {
  if (race === 'humans') return text
  return text.replace(NAMED, (whole, edge: string, before: string | undefined, name: string) => {
    // Seul un nom propre désigne le bâtiment : « les remparts » sont ceux de tout le monde.
    const id = IDS.get(name)
    if (!id) return whole
    const noun = NAMES[race][id]
    if (!before) return edge + noun.name
    const word = agreed(before, noun)
    return edge + (/^\p{Lu}/u.test(before) ? word[0].toUpperCase() + word.slice(1) : word) + noun.name
  })
}

/** Le nom d'un bâtiment chez un peuple. */
export function buildingNameOf(race: RaceId, id: BuildingId): string {
  return race === 'humans' ? BUILDINGS.find((building) => building.id === id)!.name : NAMES[race][id].name
}
