"""Les bâtiments des elfes, des nains et des orcs pour le jeu, et la Forge des quatre peuples : python images_peuples.py <dossier src/ui/images>."""
import os, sys
R = 'C:/Users/lotha/essai-graphismes/'
sys.path.insert(0, R + 'scripts')
from images_cite_outils import reduire, fondu
import numpy as np
from commun import lire, ecrire
O = sys.argv[sys.argv.index('--') + 1] + '/'
N = 'chateau ferme caserne scierie carriere mine puits academie tour_mages remparts aire entrepot hopital guilde relais forge'.split()
t = {}
def image(a, b, c, q=84):
    ecrire(O + b + '.webp', reduire(fondu(lire(f'{R}rendus/cite/{a}.png')), c), 'WEBP', q); p = b.split('-')
    k = next((x for x in ('elfe', 'nain', 'orc') if x in p), 'humain'); t[k] = t.get(k, 0) + os.path.getsize(O + b + '.webp')
for p in ('', '_elfe', '_nain', '_orc'):
    for n in N if p else ['forge']:
        m = n.replace('_', '-') + p.replace('_', '-')
        image(n + p, 'cite/' + m, 400)
        for e in range(4): image(f'{n}{p}_chantier{e}', f'cite/{m}-{e}', 400)
    if p: image('chateau' + p, 'chateau' + p.replace('_', '-'), 512, 86)
print({k: round(v / 1024) for k, v in t.items()})
