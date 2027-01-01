// Les mots du peuple du joueur : l'écran de jeu dit lequel, et chaque panneau redit les noms des bâtiments avec les siens.

import { inject, provide, type InjectionKey } from 'vue'
import type { RaceId } from '../game/config'
import { inWordsOf } from '../game/peoples'

const RACE: InjectionKey<() => RaceId> = Symbol('peuple')

/** Tout ce qui s'affiche sous ce composant parle comme ce peuple. */
export function speakAs(race: () => RaceId): void {
  provide(RACE, race)
}

/** Le peuple du joueur (les humains, hors d'une partie) : pour les images de ses troupes. */
export function useRace(): () => RaceId {
  return inject(RACE, () => 'humans')
}

/** Redit un texte du jeu dans les mots du peuple du joueur (ceux des humains, hors d'une partie). */
export function useSpeech(): (text: string) => string {
  const race = useRace()
  return (text) => inWordsOf(race(), text)
}
