// L'histoire du royaume : la chronique que raconte la suite d'objectifs.
//
// Chaque objectif a sa page : une réplique d'un personnage, qui dit pourquoi la cité en a besoin. Les objectifs se
// rangent en chapitres, et chaque chapitre s'ouvre sur quelques lignes du chroniqueur. Ce n'est que du texte : les
// règles n'en dépendent pas, et l'interface le montre sur la page de l'objectif (et dans la chronique, qui garde
// les pages déjà vécues).
//
// Le joueur peut être un homme ou une femme : les personnages le tutoient, sans jamais l'appeler « seigneur » ni
// « dame », et sans accorder d'adjectif avec lui.

import { QUESTS, type RaceId } from './config.ts'

export type CharacterId = 'aldebert' | 'ombeline' | 'corbin' | 'maelis' | 'veilleur'

/** Un personnage de l'histoire. */
export interface Character {
  id: CharacterId
  name: string
  /** Ce qu'il est pour la cité, sous son nom. */
  title: string
  icon: string
}

export const CHARACTERS: Record<CharacterId, Character> = {
  aldebert: { id: 'aldebert', name: 'Maître Aldebert', title: 'Le chroniqueur', icon: '📜' },
  ombeline: { id: 'ombeline', name: 'Ombeline', title: 'L’intendante', icon: '🧺' },
  corbin: { id: 'corbin', name: 'Corbin', title: 'Le vieux sergent', icon: '🛡️' },
  maelis: { id: 'maelis', name: 'Sœur Maëlis', title: 'La guérisseuse', icon: '🔮' },
  veilleur: { id: 'veilleur', name: 'Le Veilleur gris', title: 'Un voyageur sans nom', icon: '🕯️' },
}

/** Une page de la chronique : qui parle, et ce qu'il dit. */
export interface Tale {
  speaker: CharacterId
  text: string
}

/** Un chapitre : son titre, son premier objectif, et ce que le chroniqueur en dit en l'ouvrant. */
export interface Chapter {
  number: number
  title: string
  /** Le premier objectif du chapitre (il dure jusqu'au premier objectif du suivant). */
  first: string
  intro: string
}

/** D'où vient le peuple du joueur, pour la première page. */
const ORIGINS: Record<RaceId, string> = {
  humans: 'Ton peuple est venu des vallées du Couchant, avec des chariots, des outils et l’envie de bâtir.',
  elves: 'Ton peuple est descendu des forêts anciennes, là où la mana chante encore dans les racines.',
  dwarves: 'Ton peuple est remonté des profondeurs, ses pioches sur l’épaule et ses forges dans le cœur.',
  orcs: 'Ta horde, lasse d’errer, a planté ses étendards ici : elle ne reculera plus.',
}

export const CHAPTERS: Chapter[] = [
  {
    number: 1,
    title: 'Les premières pierres',
    first: 'goldMine',
    intro:
      'Il y eut jadis un royaume, et un trône au cœur de ce royaume. Le trône est vide depuis cent ans, et les monstres sont sortis des terres du Cœur pour se répandre jusqu’aux Marches. C’est au bord des Marches, sur une colline que personne ne voulait, que commence cette chronique.',
  },
  {
    number: 2,
    title: 'Les murs et le savoir',
    first: 'manaWell',
    intro:
      'La cité a survécu à son premier hiver. On en parle dans les villages voisins, et pas seulement en bien : dans les collines, les monstres aussi ont appris son nom. Il lui faut désormais des murs, des savants, et de quoi soigner ceux qui la défendent.',
  },
  {
    number: 3,
    title: 'La légende du dragon',
    first: 'castle6',
    intro:
      'Un soir d’orage, un voyageur en manteau gris frappa à la porte de la cité. Il ne dit pas son nom. Il dit seulement que les vouivres gardaient, quelque part dans les Marches, le dernier œuf des dragons du vieux royaume.',
  },
  {
    number: 4,
    title: 'Les forces du royaume',
    first: 'mageTower',
    intro:
      'Un dragon veille sur la cité, et les autres seigneurs des Marches commencent à compter avec elle. Mais le Veilleur gris le répète : ce qui a vidé le trône n’est pas mort. Pour le voir venir, il faut des mages, des éclaireurs, et une armée où chaque arme a sa place.',
  },
  {
    number: 5,
    title: 'Au seuil du palier',
    first: 'castle9',
    intro:
      'La cité est devenue une puissance des Marches. Pourtant, au-delà, les Terres sauvages restent fermées à qui n’a pas franchi le premier palier. Les savants de l’Académie l’ont trouvé dans les vieux grimoires : il faut que les troupes elles-mêmes changent.',
  },
]

/** Ce que dit le chroniqueur quand tous les objectifs sont faits. */
export const EPILOGUE =
  'Ainsi s’achève le premier livre de la chronique. La cité a ses murs, ses savants, son dragon et ses vétérans. Au loin, au-delà des Terres sauvages, le trône du Cœur attend toujours. Le Veilleur gris est reparti vers lui, sans un mot. Le second livre reste à écrire.'

export const TALES: Record<string, Tale> = {
  // I. Les premières pierres
  goldMine: {
    speaker: 'ombeline',
    text: 'Bienvenue chez toi ! Il y a de l’or sous la colline, les anciens le disaient déjà. Sans or, pas de bâtisseurs. Commençons par là.',
  },
  castle2: {
    speaker: 'ombeline',
    text: 'Le Château n’est encore qu’une grosse ferme avec une tour. Agrandissons-le : tout le reste de la cité grandira à son pas.',
  },
  farm2: {
    speaker: 'ombeline',
    text: 'Plus de bras, plus de bouches. Les greniers seront vides avant la lune prochaine si la Ferme ne s’agrandit pas.',
  },
  warehouse: {
    speaker: 'ombeline',
    text: 'J’ai vu des pillards rôder près du gué. Un entrepôt solide, et une part de nos réserves dormira à l’abri, quoi qu’il arrive.',
  },
  barracks: {
    speaker: 'corbin',
    text: 'Corbin, sergent, trente ans de service. Des murs sans soldats, ce sont des pierres posées les unes sur les autres. Donne-moi une caserne.',
  },
  warriors: {
    speaker: 'corbin',
    text: 'Vingt gaillards qui savent tenir un bouclier, et je te promets que les loups y réfléchiront à deux fois avant de venir rôder ici.',
  },
  hero: {
    speaker: 'corbin',
    text: 'Je sais dresser une recrue, pas mener une armée. Il nous faut un chef, quelqu’un dont on chantera le nom.',
  },
  victory: {
    speaker: 'corbin',
    text: 'Une bande de monstres campe à une heure de marche. Va les déloger : rien ne soude une garde comme une première victoire.',
  },
  gather: {
    speaker: 'ombeline',
    text: 'Les alentours regorgent de bois, de pierre et de minerai que personne ne réclame. Envoie une armée les récolter, avant que d’autres ne s’en chargent.',
  },
  // II. Les murs et le savoir
  manaWell: {
    speaker: 'maelis',
    text: 'Je suis Maëlis. Sous cette colline coule une source de mana : je la sens d’ici. Creuse un puits, et la cité pourra grandir plus loin que la pierre ne le permet.',
  },
  castle3: {
    speaker: 'ombeline',
    text: 'Avec le mana, les maçons promettent un Château digne de ce nom. Les villages voisins commencent à nous envoyer leurs cadets.',
  },
  walls: {
    speaker: 'corbin',
    text: 'Les monstres ont flairé nos greniers. Ils viendront, et pas pour faire du commerce. Des remparts, vite !',
  },
  hospital: {
    speaker: 'maelis',
    text: 'Tes soldats reviennent blessés, et personne ici ne sait les remettre debout. Avec un hôpital, tous ceux qui tombent pourront se relever.',
  },
  academy: {
    speaker: 'aldebert',
    text: 'Aldebert, pour te servir. J’écris la chronique de la cité, mais une chronique ne suffit pas : il lui faut des savants, qui cherchent ce que les anciens savaient.',
  },
  research: {
    speaker: 'aldebert',
    text: 'Chaque découverte de l’Académie est une page arrachée à l’oubli. La première est toujours la plus difficile.',
  },
  bands: {
    speaker: 'corbin',
    text: 'Les bandes rôdent toujours plus près. Il est temps de leur apprendre que ces terres ont un maître.',
  },
  heroLevel: {
    speaker: 'corbin',
    text: 'Un chef apprend sur le champ de bataille, pas dans les livres d’Aldebert. Mène ton héros au combat, encore et encore.',
  },
  raid: {
    speaker: 'corbin',
    text: 'Des feux dans les collines : un raid se prépare. Qu’ils viennent. Arrête-les en chemin, ou attends-les sur les remparts.',
  },
  castle5: {
    speaker: 'ombeline',
    text: 'La cité déborde de ses murs. Agrandissons le Château, et nous pourrons mener deux chantiers à la fois.',
  },
  victories: {
    speaker: 'corbin',
    text: 'Dix victoires de plus, et on ne parlera plus de « la cité de la colline », mais de la tienne.',
  },
  // III. La légende du dragon
  castle6: {
    speaker: 'veilleur',
    text: 'Tu ne me connais pas, et c’est très bien ainsi. Fais grandir encore ta cité : les vouivres ne respectent que la force.',
  },
  trollLair: {
    speaker: 'veilleur',
    text: 'Un troll garde le passage vers les collines. Tant qu’il tiendra son antre, aucune armée n’ira plus loin.',
  },
  walls3: {
    speaker: 'corbin',
    text: 'Ce voyageur ne me plaît pas. Pendant que tu cours après ses légendes, je veux des murs de pierre autour de nos greniers.',
  },
  dragonEgg: {
    speaker: 'veilleur',
    text: 'L’œuf est caché dans l’un des camps des Marches. Abats-les un à un : il finira par apparaître, chaud comme une braise.',
  },
  dragonRoost: {
    speaker: 'maelis',
    text: 'L’œuf bat comme un cœur. Il lui faut une aire, haute et chaude, ou il s’éteindra.',
  },
  dragonHatch: {
    speaker: 'veilleur',
    text: 'Le dernier dragon du vieux royaume va naître chez toi. Prends-en soin : il se souviendra de qui l’a couvé.',
  },
  raids3: {
    speaker: 'corbin',
    text: 'Les monstres ont senti le dragon : ils attaquent plus souvent. Tiens bon, la cité ne doit pas tomber.',
  },
  dragonLevel3: {
    speaker: 'maelis',
    text: 'Ton dragon apprend en combattant, mais jamais au-delà de ce que son aire lui permet. Emmène-le avec tes armées.',
  },
  // IV. Les forces du royaume
  mageTower: {
    speaker: 'maelis',
    text: 'Le mana coule à flots, mais personne ne sait le façonner. Bâtis une tour, et mes sœurs viendront y enseigner les sorts.',
  },
  spell: {
    speaker: 'maelis',
    text: 'Un sort bien lancé vaut cent bras. Essaie la Moisson abondante : Ombeline t’en sera reconnaissante.',
  },
  castle7: {
    speaker: 'ombeline',
    text: 'Les marchands des autres cités viennent désormais jusqu’ici. Montons encore le Château, qu’on nous voie de loin.',
  },
  forge: {
    speaker: 'corbin',
    text: 'Le courage, mes gars en ont à revendre. Ce qui leur manque, c’est du fer qui ne plie pas. Allume-moi une forge, et tu verras la différence au premier choc.',
  },
  command: {
    speaker: 'corbin',
    text: 'Une seule armée, c’est une seule bataille à la fois. Les savants doivent nous apprendre à en commander deux.',
  },
  hero2: {
    speaker: 'corbin',
    text: 'Deux armées, deux chefs. Trouve-moi quelqu’un d’aussi fiable que le premier, et un peu moins têtu.',
  },
  scout: {
    speaker: 'veilleur',
    text: 'La brume couvre la carte, et ce qui se cache dedans ne t’attendra pas. Envoie des éclaireurs : les lieux saints, les grands campements et les autres cités s’y trouvent.',
  },
  families: {
    speaker: 'corbin',
    text: 'Une armée de guerriers perd contre la première charge de cavaliers. Il me faut de tout : des guerriers, des archers, des cavaliers et des mages.',
  },
  raceTroops: {
    speaker: 'aldebert',
    text: 'Chaque peuple a ses soldats d’élite, ceux que chantent ses légendes. Les tiens attendent qu’on les appelle à la Caserne.',
  },
  castle8: {
    speaker: 'ombeline',
    text: 'Encore un étage au Château. Les maçons disent que c’est de la folie ; ils disaient la même chose au premier.',
  },
  camp3: {
    speaker: 'veilleur',
    text: 'Vers le cœur des Marches campent des monstres plus anciens : des ruines hantées, des trolls, des vouivres. Abats l’un d’eux, et le Cœur saura que tu existes.',
  },
  equipped: {
    speaker: 'corbin',
    text: 'Un héros en chemise reste un héros mort. Une arme, une armure et un bijou : les monstres en laissent parfois en tombant.',
  },
  contracts: {
    speaker: 'ombeline',
    text: 'Les villages des Marches proposent chaque jour des contrats. Remplis-les : la cité y gagne, et sa réputation aussi.',
  },
  // V. Au seuil du palier
  castle9: {
    speaker: 'ombeline',
    text: 'On ne compte plus les toits de la cité. Agrandissons le Château : il faut bien quelqu’un pour tenir tous ces registres.',
  },
  dragonLevel5: {
    speaker: 'veilleur',
    text: 'Ton dragon n’est plus un petit. Mène-le au combat : un dragon adulte fait trembler jusqu’aux Terres sauvages.',
  },
  heroLevel10: {
    speaker: 'aldebert',
    text: 'Je commence un nouveau chapitre de la chronique, consacré à un seul de tes héros. Encore faut-il qu’il mérite la légende.',
  },
  research15: {
    speaker: 'aldebert',
    text: 'Les vieux grimoires parlent d’un palier que les troupes doivent franchir. Pour les comprendre, il faut d’abord tout le reste du savoir des anciens.',
  },
  castle10: {
    speaker: 'ombeline',
    text: 'Le Château touche le ciel, ou presque. Pour monter plus haut, il faudra plus que des pierres.',
  },
  rank2: {
    speaker: 'veilleur',
    text: 'Voici le premier palier. Tes soldats deviendront des vétérans, et ta cité pourra enfin regarder vers le Cœur. Je t’y attendrai.',
  },
}

/** La page de cet objectif (toujours présente : un test vérifie que chaque objectif a la sienne). */
export function taleOf(questId: string): Tale | undefined {
  return TALES[questId]
}

const QUEST_INDEX = new Map(QUESTS.map((quest, i) => [quest.id, i]))

/** Le chapitre d'un objectif : le dernier dont le premier objectif vient avant lui (ou est lui). */
export function chapterOf(questId: string): Chapter {
  const index = QUEST_INDEX.get(questId) ?? 0
  let found = CHAPTERS[0]
  for (const chapter of CHAPTERS) if ((QUEST_INDEX.get(chapter.first) ?? Infinity) <= index) found = chapter
  return found
}

/** La première page de la chronique, selon le peuple du joueur. */
export function originOf(race: RaceId): string {
  return ORIGINS[race]
}

/** La chronique telle que le joueur l'a vécue : les chapitres ouverts, et les pages des objectifs déjà accomplis. */
export interface ChronicleChapter {
  chapter: Chapter
  pages: { questId: string; quest: string; tale: Tale }[]
}

/** Les chapitres atteints, dans l'ordre, avec les pages des objectifs dont la récompense a été reçue. */
export function chronicle(claimed: readonly string[]): ChronicleChapter[] {
  const done = new Set(claimed)
  const current = QUESTS.find((quest) => !done.has(quest.id))
  const reached = current ? chapterOf(current.id).number : CHAPTERS.length
  return CHAPTERS.filter((chapter) => chapter.number <= reached).map((chapter) => ({
    chapter,
    pages: QUESTS.filter((quest) => done.has(quest.id) && chapterOf(quest.id) === chapter).map((quest) => ({
      questId: quest.id,
      quest: quest.name,
      tale: TALES[quest.id],
    })),
  }))
}
