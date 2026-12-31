import type { HeroId } from '../game/config'
import durgan from './images/heros/durgan.webp'
import faelan from './images/heros/faelan.webp'
import garrok from './images/heros/garrok.webp'
import thalia from './images/heros/thalia.webp'
import ysolde from './images/heros/ysolde.webp'

/** La figurine de chaque héros (384 pixels, sans ombre), sur sa fiche. */
export const HERO_PICTURES: Record<HeroId, string> = { ysolde, durgan, faelan, garrok, thalia }
