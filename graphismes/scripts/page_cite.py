"""Convertit les bâtiments en WebP pour dist-cite/."""
import os, sys
R = 'C:/Users/lotha/essai-graphismes/'
sys.path.insert(0, 'C:/Users/lotha/essai-graphismes/scripts')
from commun import lire, ecrire
def fondu(a):
    """L'ombre s'efface avant le bord droit, au lieu d'être coupée net."""
    import numpy as np
    w = a.shape[1]; r = np.clip((w - 2 - np.arange(w)) / (w * 0.13), 0, 1)[None, :]
    o = a[..., 3] < 0.6
    a[..., 3] = np.where(o, a[..., 3] * r, a[..., 3]); return a
N='ferme scierie carriere mine puits caserne academie tour_mages remparts aire entrepot hopital guilde relais'.split()
for n in N: ecrire(R + f'dist-cite/images/{n}.webp', fondu(lire(R + f'rendus/cite/{n}.png')), 'WEBP', 88)
ecrire(R + 'dist-cite/images/chateau.webp', fondu(lire(R + 'rendus/carte/chateau1.png')), 'WEBP', 88)
