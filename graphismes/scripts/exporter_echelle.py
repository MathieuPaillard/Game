"""Les troupes à la même échelle : blender -b -P scripts/exporter_echelle.py -- <dossier images/troupes> [noms]. 198 × 252 pixels, 72 pixels par unité du modèle."""
import os, sys
sys.path.insert(0, 'C:/Users/lotha/essai-graphismes/scripts')
import numpy as np
from commun import lire, ecrire, FORCE_OMBRE
from echelle import COTE
R = 'C:/Users/lotha/essai-graphismes/rendus/echelle/'
OUT, *noms = sys.argv[sys.argv.index('--') + 1:]
L, H, BAS, PAS = 2.75, 3.5, -1.9, 1 / 72  # le cadre commun, le bas de ce cadre sous le milieu du rendu, et un pixel
def axe(x, lo, hi, n):
    """Moyenne de surface de x entre lo et hi (en pixels du rendu, parfois dehors) sur n pixels."""
    N = len(x); c = np.concatenate([np.zeros((1, *x.shape[1:])), np.cumsum(x.astype(np.float64), 0)]); e = np.linspace(lo, hi, n + 1).clip(0, N); i = np.floor(e).astype(int).clip(0, N - 1)
    v = c[i] + (c[i + 1] - c[i]) * (e - i)[:, None, None]; return np.diff(v, axis=0) / ((hi - lo) / n)
def cadrer(nom, gauche=-L / 2, large=L):
    a = lire(R + nom + '.png').copy(); N = len(a); a[a[..., 3] <= FORCE_OMBRE + .01] = 0; a[..., :3] *= a[..., 3:]; u = N / COTE
    sens = SENS; ys = (N / 2 + BAS * u, N / 2 + (BAS + H) * u) if sens else (N / 2 - (BAS + H) * u, N / 2 - BAS * u)
    p = axe(a, *ys, round(H / PAS)); p = axe(p.swapaxes(0, 1), N / 2 + gauche * u, N / 2 + (gauche + large) * u, round(large / PAS)).swapaxes(0, 1)
    p[..., :3] /= np.maximum(p[..., 3:], 1e-4); p[p[..., 3] < .004] = 0; return p.clip(0, 1).astype(np.float32)
a = lire(R + 'cavalier.png')[..., 3] > .6; l = np.nonzero(a)[0]; SENS = len(a) / 2 - l.min() > l.max() - len(a) / 2  # les lignes de `lire` vont-elles de bas en haut ? (le cavalier descend plus bas qu'il ne monte)
os.makedirs(OUT, exist_ok=True); t = 0
def film(f):
    """Les six cases. Une arme qui sortirait à gauche pousse sa case à droite, et la troupe garde cette avance au coup, s'il y a la place."""
    bords = []
    for i in range(6):
        a = lire(R + f'{f}@{i}.png')[..., 3] > .6; c = np.nonzero(a.any(0))[0] / len(a) * COTE - COTE / 2
        bords += [(c.min() + .62 + L / 2, L - .62 - c.max())]  # la place à gauche, et à droite
    d = [max(0, .03 - g) for g, _ in bords]; d[3], d[4], d[5] = d[2] * 1.1, d[2] * 1.05, max(d[5], d[2] * .4)
    return np.concatenate([cadrer(f'{f}@{i}', -.62 - L / 2 - min(x, b[1] - .03), L * 1.5) for i, (x, b) in enumerate(zip(d, bords))], 1)
for f in noms or sorted({f[:-4] for f in os.listdir(R) if '@' not in f}):  # archer@ : le film de son attaque
    g = f"{OUT}/{f.replace('@', '-attaque')}.webp"; ecrire(g, film(f[:-1]) if f[-1] == '@' else cadrer(f), 'WEBP', 86); t += os.path.getsize(g)
print('SENS', SENS, 'total', t)
