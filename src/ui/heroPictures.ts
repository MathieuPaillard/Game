import type { HeroId } from '../game/config'

const FILES = import.meta.glob<string>('./images/heros/*.webp', { eager: true, import: 'default' })

/** La figurine de ce héros (384 pixels, sans ombre), sur sa fiche : `heros/<son nom>.webp`. */
export const heroPicture = (id: HeroId): string => FILES[`./images/heros/${id}.webp`] ?? ''
