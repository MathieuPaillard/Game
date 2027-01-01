"""Les images du jeu, en WebP : exporter_carte.py dossier"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from commun import lire, ecrire, FORCE_OMBRE
R = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'rendus', 'carte'))
OUT = sys.argv[sys.argv.index('--') + 1]; os.makedirs(OUT, exist_ok=True)
T = dict(chateau1=512, sapin1=192, sapin2=192, sapin3=192, feuillu1=192, feuillu2=192, feuillu3=192, mont1=256, mont2=256, mont3=256, loups=384, gobelins=384, ruines=384, troll=384, vouivre=384)
total = 0
for n, t in T.items():
    a = lire(f'{R}/{n}.png'); N = a.shape[0]; al = a[..., 3]; seul = al <= FORCE_OMBRE + 0.01
    al[seul] = np.clip((al[seul] / FORCE_OMBRE - 0.14) / 0.86, 0, 1) * FORCE_OMBRE
    u = np.arange(N) / N; b = np.clip(np.minimum(u, 1 - u) / 0.16, 0, 1); b = b * b * (3 - 2 * b)
    al[seul] *= np.minimum(b[None, :], b[:, None])[seul]
    p = a.copy(); p[..., :3] *= p[..., 3:]
    # Réduction par moyenne, en passant par un multiple entier
    m = np.linspace(0, N, t + 1)
    def red(x):
        cs = np.concatenate([np.zeros((1,) + x.shape[1:]), np.cumsum(x.astype(np.float64), 0)]); i = np.floor(m).astype(int).clip(0, N); f = (m - i)[:, None, None]
        v = cs[i] * (1 - f) + cs[np.minimum(i + 1, N)] * f
        return np.diff(v, axis=0) / (N / t)
    q = red(red(p).transpose(1, 0, 2)).transpose(1, 0, 2)
    q[..., :3] /= np.maximum(q[..., 3:], 1e-4); q[q[..., 3] < 0.004] = 0
    f = os.path.join(OUT, ('chateau' if n == 'chateau1' else n) + '.webp'); ecrire(f, q.astype(np.float32), 'WEBP', 86); total += os.path.getsize(f); print(n, os.path.getsize(f))
print('total', total)
