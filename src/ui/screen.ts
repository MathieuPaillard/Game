// Ce que le joueur a touché sur l'écran de jeu, et le panneau ouvert à côté de la carte.

import type { BuildingId, Point } from '../game/config'
import type { Selection } from './world'

/**
 * Ce qu'on peut toucher sur la carte de la cité : un bâtiment, la garnison ou les héros. `upgrade` : le bâtiment s'ouvre sur
 * son amélioration, même construit (sans cela, il montre d'abord sa fonction).
 */
export type CitySelection = { kind: 'building'; id: BuildingId; upgrade?: boolean } | { kind: 'garrison' } | { kind: 'heroes' }

/**
 * On aménage la cité : `building`, le bâtiment qu'on déplace (null : aucun encore). `build` : on va le construire, et on
 * lui choisit d'abord sa place ; `at`, là où on l'a posé en attendant de confirmer (null : il n'a pas bougé).
 */
export interface Arranging {
  building: BuildingId | null
  build: boolean
  at: Point | null
}

/**
 * Le panneau ouvert à côté de la carte : ce qu'on vient de toucher (dans la cité ou aux alentours),
 * ou l'une des pages du jeu (l'objectif, la puissance, les rapports de bataille, le menu).
 */
export type Panel =
  | CitySelection
  | Selection
  | { kind: 'quest' }
  | { kind: 'power' }
  | { kind: 'reports' }
  | { kind: 'events' }
  | { kind: 'guild' }
  | { kind: 'menu' }
