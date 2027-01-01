"""Les images de dist-chantier/ : la ferme en chantier et les films des ouvriers."""
import os, sys
R = 'C:/Users/lotha/essai-graphismes/'
sys.path.insert(0, R + 'scripts')
import numpy as np
from commun import lire, ecrire
from page_cite import fondu
O = R + 'dist-chantier/images/'; os.makedirs(O, exist_ok=True)
for e in range(4): ecrire(f'{O}ferme{e}.webp', fondu(lire(f'{R}rendus/cite/ferme_chantier{e}.png')), 'WEBP', 88)
ecrire(O + 'ferme.webp', fondu(lire(R + 'rendus/cite/ferme.png')), 'WEBP', 88)
for q, n, nom in (('m', 6, 'cloue'), ('p', 8, 'porte')): ecrire(f'{O}{nom}.webp', np.concatenate([fondu(lire(f'{R}rendus/cite/ouvrier_{q}{i}.png')) for i in range(n)], 1), 'WEBP', 88)
