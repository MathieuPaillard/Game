import { h, ref, type FunctionalComponent } from 'vue'

// Les émojis des cartes, dessinés en images plutôt qu'en texte. Un texte, le navigateur le remet en page à
// chaque cran de zoom, pour choisir la taille de ses lettres à l'écran : avec des centaines d'émojis (les
// arbres, les camps, les bandes…), dézoomer saccadait, surtout sur téléphone. Une image (un petit dessin
// SVG qui contient l'émoji) se redessine simplement plus grande ou plus petite, et reste nette.

/** L'image est plus grande que la taille de l'émoji (sa taille de police), pour ne jamais le rogner. */
const BOX = 1.5

/** L'adresse de l'image de chaque émoji déjà dessiné : on ne la fabrique qu'une fois. */
const HREFS = new Map<string, string>()

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' }

/** L'adresse de l'image d'un émoji : un petit SVG qui le contient, au milieu. */
export function emojiHref(icon: string): string {
  let href = HREFS.get(icon)
  if (!href) {
    const text = icon.replace(/[&<>]/g, (c) => ENTITIES[c])
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-75 -75 150 150">` +
      `<text font-size="100" font-family="Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif" ` +
      `text-anchor="middle" dominant-baseline="central">${text}</text></svg>`
    href = `data:image/svg+xml,${encodeURIComponent(svg)}`
    HREFS.set(icon, href)
  }
  return href
}

/**
 * Les images d'émojis s'affichent-elles ? Une page qui interdirait les images « data: » les montrerait
 * vides : on l'essaie une fois au démarrage, et, s'il le faut, les émojis redeviennent du texte.
 */
const imagesWork = ref(true)
if (typeof Image !== 'undefined') {
  const probe = new Image()
  probe.onerror = () => (imagesWork.value = false)
  probe.src = emojiHref('🌲')
}

interface Props {
  /** L'émoji. */
  icon: string
  /** Sa taille : celle qu'aurait sa police s'il était écrit en texte. */
  size: number | string
  /** Son milieu (0 par défaut). */
  x?: number | string
  y?: number | string
}

/**
 * Un émoji de la carte, centré sur (x, y), aussi grand qu'un texte de cette taille de police. Ses classes
 * (ses animations) et son style passent à l'image.
 */
export const MapEmoji: FunctionalComponent<Props> = (props) => {
  if (!imagesWork.value) {
    // Le secours : l'émoji en texte, centré par la classe `emoji`.
    return h('text', { x: Number(props.x ?? 0), y: Number(props.y ?? 0), 'font-size': Number(props.size) }, props.icon)
  }
  const box = Number(props.size) * BOX
  return h('image', {
    href: emojiHref(props.icon),
    x: Number(props.x ?? 0) - box / 2,
    y: Number(props.y ?? 0) - box / 2,
    width: box,
    height: box,
  })
}
MapEmoji.props = ['icon', 'size', 'x', 'y']

export default MapEmoji
