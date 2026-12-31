import type { MonsterId } from '../game/config'
import type { Picture } from './MapPicture'
import araignee from './images/bandes/araignee.webp'
import behemoth from './images/bandes/behemoth.webp'
import chaman from './images/bandes/chaman.webp'
import chimere from './images/bandes/chimere.webp'
import demon from './images/bandes/demon.webp'
import gobelin from './images/bandes/gobelin.webp'
import golem from './images/bandes/golem.webp'
import harpie from './images/bandes/harpie.webp'
import liche from './images/bandes/liche.webp'
import loup from './images/bandes/loup.webp'
import mammouth from './images/bandes/mammouth.webp'
import ours from './images/bandes/ours.webp'
import sanglier from './images/bandes/sanglier.webp'
import scorpion from './images/bandes/scorpion.webp'
import spectre from './images/bandes/spectre.webp'
import squelette from './images/bandes/squelette.webp'
import troll from './images/bandes/troll.webp'
import vampire from './images/bandes/vampire.webp'
import vouivre from './images/bandes/vouivre.webp'

/**
 * Les monstres des bandes, sur la grande carte : l'image de chacun, et le côté qu'elle prend (en unités de la carte),
 * plus grand pour les plus gros. Une bande se montre sous les traits de son premier monstre (`monstersLead`).
 */
export const MONSTER_PICTURES: Record<MonsterId, { picture: Picture; size: number }> = {
  wolf: { picture: { href: loup, ground: 0.719 }, size: 89 },
  goblin: { picture: { href: gobelin, ground: 0.787 }, size: 82 },
  skeleton: { picture: { href: squelette, ground: 0.754 }, size: 87 },
  shaman: { picture: { href: chaman, ground: 0.769 }, size: 89 },
  troll: { picture: { href: troll, ground: 0.782 }, size: 100 },
  boar: { picture: { href: sanglier, ground: 0.706 }, size: 96 },
  wyvern: { picture: { href: vouivre, ground: 0.777 }, size: 125 },
  bear: { picture: { href: ours, ground: 0.708 }, size: 100 },
  spider: { picture: { href: araignee, ground: 0.648 }, size: 100 },
  wraith: { picture: { href: spectre, ground: 0.782 }, size: 96 },
  golem: { picture: { href: golem, ground: 0.752 }, size: 105 },
  harpy: { picture: { href: harpie, ground: 0.736 }, size: 109 },
  lich: { picture: { href: liche, ground: 0.774 }, size: 100 },
  mammoth: { picture: { href: mammouth, ground: 0.737 }, size: 125 },
  scorpion: { picture: { href: scorpion, ground: 0.661 }, size: 107 },
  vampire: { picture: { href: vampire, ground: 0.754 }, size: 100 },
  behemoth: { picture: { href: behemoth, ground: 0.708 }, size: 135 },
  chimera: { picture: { href: chimere, ground: 0.732 }, size: 123 },
  demon: { picture: { href: demon, ground: 0.761 }, size: 128 },
}
