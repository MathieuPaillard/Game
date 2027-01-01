"""Les images du jeu des troupes de troupes_peuples.py, rendues avec CADRE=jeu. Avec Python et Pillow, sans Blender :

  python scripts/exporter_peuples.py [noms]

Une troupe : 198 × 252 pixels, à l'échelle de toutes les autres (voir exporter_echelle.py). Un éclaireur : un carré de
160 pixels pour la grande carte, les pieds à 0,86 de sa hauteur.
"""
import math
import os
import sys

from PIL import Image

ICI = os.path.dirname(os.path.abspath(__file__))
RENDUS = os.path.join(ICI, '..', 'rendus', 'echelle')
IMAGES = os.path.join(ICI, '..', '..', 'src', 'ui', 'images')
COTE, MILIEU, PENTE = 5.2, 1.75, math.cos(math.radians(25))  # comme echelle.py, et la caméra de commun.py
OMBRE = 110  # sous cette opacité, ce n'est que l'ombre : elle peut sortir du cadre


def cadrer(nom, large, haut, bas, taille):
    """Découpe `large` × `haut` unités du modèle, le bas à `bas` sous le milieu. Une arme qui en sortirait pousse la troupe de côté."""
    im = Image.open(os.path.join(RENDUS, nom + '.png')).convert('RGBA')
    u, n = im.width / COTE, im.width
    g, _, d, _ = im.getchannel('A').point(lambda a: 255 if a > OMBRE else 0).getbbox()
    g, d = (g - n / 2) / u, (d - n / 2) / u
    marge = 0.03
    if d - g > large - 2 * marge:
        print('TROP LARGE', nom, round(d - g, 2))
    x = -large / 2
    x = min(max(x, d + marge - large), g - marge)
    bas_px = n / 2 + bas * u
    boite = (n / 2 + x * u, bas_px - haut * u, n / 2 + (x + large) * u, bas_px)
    return im.resize(taille, Image.LANCZOS, box=boite)


noms = sys.argv[1:] or sorted(f[:-4] for f in os.listdir(RENDUS) if f.endswith('.png'))
for nom in noms:
    if nom.startswith('eclaireur'):
        pieds = MILIEU * PENTE  # le sol, sous le milieu du rendu
        im, dossier = cadrer(nom, 3.2, 3.2, pieds + 0.14 * 3.2, (160, 160)), 'eclaireurs'
    else:
        im, dossier = cadrer(nom, 2.75, 3.5, 1.9, (198, 252)), 'troupes'
    os.makedirs(os.path.join(IMAGES, dossier), exist_ok=True)
    f = os.path.join(IMAGES, dossier, nom.replace('eclaireur_', '') + '.webp')
    im.save(f, 'WEBP', quality=86, method=6)
    print(nom, im.size, os.path.getsize(f))
