// Les animations du jeu, réglées dans le Menu : pleines, économes ou aucune.
// « Économes » arrête les boucles du décor (nuages, rivière, feux de camp, troupes qui marchent, fumées…), qui
// occupent un téléphone modeste sans arrêt, et garde ce qui renseigne : les combats et les alertes. « Aucune »
// arrête tout mouvement, comme le réglage « réduire les animations » du téléphone.
// Le choix vit dans ce navigateur ; sans choix, le jeu en prend un selon l'appareil. La page porte le mode
// (`data-motion` sur <html>), que les règles de style.css lisent.

import { ref } from 'vue'

export type Motion = 'full' | 'light' | 'none'

export const MOTIONS: { id: Motion; label: string; hint: string }[] = [
  { id: 'full', label: 'Pleines', hint: 'Tout bouge : le décor vit, les combats s’animent.' },
  { id: 'light', label: 'Économes', hint: 'Le décor se fige ; les combats et les alertes s’animent encore.' },
  { id: 'none', label: 'Aucune', hint: 'Plus rien ne bouge ; les dégâts de chaque manche restent affichés.' },
]

const KEY = 'royaume-animations'

function isMotion(value: unknown): value is Motion {
  return value === 'full' || value === 'light' || value === 'none'
}

/**
 * Sans choix du joueur : aucune animation si le téléphone en demande moins, économes sur un appareil modeste
 * (quatre cœurs ou moins, ou 4 Go de mémoire ou moins), pleines sinon.
 */
export function defaultMotion(): Motion {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'none'
  const device = typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { deviceMemory?: number })
  const cores = device?.hardwareConcurrency ?? 8
  const memory = device?.deviceMemory ?? 8
  return cores <= 4 || memory <= 4 ? 'light' : 'full'
}

/** Le choix gardé dans ce navigateur (null : aucun, ou le navigateur refuse de le lire). */
function savedMotion(): Motion | null {
  try {
    const value = localStorage.getItem(KEY)
    return isMotion(value) ? value : null
  } catch {
    return null
  }
}

/** Le mode du moment, pour le Menu. */
export const motion = ref<Motion>(savedMotion() ?? defaultMotion())

/** Pose le mode sur la page. */
export function applyMotion(value: Motion = motion.value): void {
  document.documentElement.dataset.motion = value
}

/** Le joueur choisit : la page change aussitôt, et le choix est gardé (s'il peut l'être). */
export function chooseMotion(value: Motion): void {
  motion.value = value
  applyMotion(value)
  try {
    localStorage.setItem(KEY, value)
  } catch {
    // Un navigateur qui refuse de garder le choix : il vaut pour cette visite.
  }
}
