import type { LineId } from '../game/config'
import arbaletrier from './images/troupes/arbaletrier.webp'
import arcaniste from './images/troupes/arcaniste.webp'
import archer from './images/troupes/archer.webp'
import cavalier from './images/troupes/cavalier.webp'
import chaman_orc from './images/troupes/chaman_orc.webp'
import chevaucheur from './images/troupes/chevaucheur.webp'
import druide from './images/troupes/druide.webp'
import guerrier from './images/troupes/guerrier.webp'
import mage from './images/troupes/mage.webp'
import paladin from './images/troupes/paladin.webp'
import pretre from './images/troupes/pretre.webp'
import runiste from './images/troupes/runiste.webp'

/** Les troupes, dans les menus et les scènes de combat : une image par troupe de base, la même pour tous ses rangs. */
export const UNIT_PICTURES: Record<LineId, string> = {
  warrior: guerrier,
  archer: archer,
  rider: cavalier,
  mage: mage,
  paladin: paladin,
  crossbowman: arbaletrier,
  wolfRider: chevaucheur,
  druid: druide,
  arcanist: arcaniste,
  priest: pretre,
  orcShaman: chaman_orc,
  runist: runiste,
}
