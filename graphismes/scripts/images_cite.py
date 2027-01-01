"""Les images de la cité pour le jeu : blender -b -P scripts/images_cite.py -- <dossier>  (bâtiments, chantiers, ouvriers)."""
import os, sys
R = 'C:/Users/lotha/essai-graphismes/'
sys.path.insert(0, R + 'scripts')
import numpy as np
from commun import lire, ecrire
from page_cite import fondu, N
def reduire(a, t):
    """Réduction par moyenne de surface, en alpha prémultiplié."""
    p = a.astype(np.float64); p[..., :3] *= p[..., 3:]; n = len(a); e = np.linspace(0, n, t + 1)
    def axe(x):
        c = np.concatenate([np.zeros((1, *x.shape[1:])), np.cumsum(x, 0)]); i = np.floor(e).astype(int).clip(0, n - 1)
        return np.diff(c[i] + (c[i + 1] - c[i]) * (e - i)[:, None, None], axis=0) / (n / t)
    p = axe(axe(p).swapaxes(0, 1)).swapaxes(0, 1)
    p[..., :3] /= np.maximum(p[..., 3:], 1e-4); return p.clip(0, 1)
O = sys.argv[sys.argv.index('--') + 1] + '/'; os.makedirs(O, exist_ok=True)
def image(a, b):
    if not os.path.exists(R + 'rendus/' + a): print('manque', a); return
    ecrire(O + b + '.webp', reduire(fondu(lire(R + 'rendus/' + a)), 400), 'WEBP', 84)
image('carte/chateau1.png', 'chateau')
for n in N: image(f'cite/{n}.png', n.replace('_', '-'))
for n in N + ['chateau']:
    for e in range(4): image(f'cite/{n}_chantier{e}.png', f"{n.replace('_', '-')}-{e}")
for q, n, nom in (('m', 6, 'ouvrier-cloue'), ('p', 8, 'ouvrier-porte')):
    ecrire(O + nom + '.webp', np.concatenate([reduire(lire(f'{R}rendus/cite/ouvrier_{q}{i}.png'), 128) for i in range(n)], 1), 'WEBP', 84)
