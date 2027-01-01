"""Les troupes en WebP, cadrées au plus près et sans ombre, et l'armée de la carte : exporter_rangs.py -- dossier-images"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from commun import lire, ecrire, FORCE_OMBRE
TOUS = [f'{n}{i}' for n in ('guerrier', 'archer', 'cavalier', 'mage') for i in (2, 3, 4, 5)]
R = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'rendus', 'carte'))
OUT = sys.argv[sys.argv.index('--') + 1]
def reduire(p, t):
    N = p.shape[0]; m = np.linspace(0, N, t + 1)
    def red(x):
        cs = np.concatenate([np.zeros((1,) + x.shape[1:]), np.cumsum(x.astype(np.float64), 0)]); i = np.floor(m).astype(int).clip(0, N); f = (m - i)[:, None, None]
        return np.diff(cs[i] * (1 - f) + cs[np.minimum(i + 1, N)] * f, axis=0) / (N / t)
    return red(red(p).transpose(1, 0, 2)).transpose(1, 0, 2)
total = 0
for n in TOUS:
    a = lire(f'{R}/r_{n}.png'); N = a.shape[0]; al = a[..., 3]; seul = al <= FORCE_OMBRE + 0.01
    if n == 'armee':
        al[seul] = np.clip((al[seul] / FORCE_OMBRE - 0.14) / 0.86, 0, 1) * FORCE_OMBRE
        u = np.arange(N) / N; b = np.clip(np.minimum(u, 1 - u) / 0.1, 0, 1); al[seul] *= np.minimum(b[None, :], b[:, None])[seul]
        t, f = 384, 'armee.webp'
    else:
        al[seul] = 0
        l, c = np.nonzero(al > 0.6)
        cote = int(max(l.max() - l.min(), c.max() - c.min()) * 1.05) + 1
        y0, x0 = (l.max() + l.min() - cote) // 2, (c.max() + c.min() - cote) // 2
        b = np.zeros((cote, cote, 4), np.float32); ys, xs = np.arange(cote) + y0, np.arange(cote) + x0
        oy, ox = (ys >= 0) & (ys < N), (xs >= 0) & (xs < N)
        b[np.ix_(oy, ox)] = a[np.ix_(ys[oy], xs[ox])]; a = b
        t, f = 160, f'troupes/{n}.webp'
    p = a.copy(); p[..., :3] *= p[..., 3:]; q = reduire(p, t)
    q[..., :3] /= np.maximum(q[..., 3:], 1e-4); q[q[..., 3] < 0.004] = 0
    f = os.path.join(OUT, f); os.makedirs(os.path.dirname(f), exist_ok=True); ecrire(f, q.astype(np.float32), 'WEBP', 86); total += os.path.getsize(f)
print('total', total)
