import type { HeroId } from '../game/config'
import ysolde from './images/heros/ysolde.webp'

/** Les héros qui ont leur figurine (384 pixels, sans ombre) ; les autres gardent leur émoji. */
export const HERO_PICTURES: Partial<Record<HeroId, string>> = { ysolde }
