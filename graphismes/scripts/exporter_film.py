"""Un film : les images d'un mouvement côte à côte. exporter_film.py -- dossier loup m 8 marche [côté]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from commun import lire, ecrire, FORCE_OMBRE
R = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'rendus', 'carte'))
OUT, nom, quoi, n, suffixe, *reste = sys.argv[sys.argv.index('--') + 1 :]
n, t = int(n), int(reste[0]) if reste else 192; prefixe = reste[1] if len(reste) > 1 else "b"
def red(x, m, N):
    cs = np.concatenate([np.zeros((1,) + x.shape[1:]), np.cumsum(x.astype(np.float64), 0)]); i = np.floor(m).astype(int).clip(0, N); f = (m - i)[:, None, None]
    return np.diff(cs[i] * (1 - f) + cs[np.minimum(i + 1, N)] * f, axis=0) / (N / t)
images = []
for i in range(n):
    a = lire(f'{R}/{prefixe}_{nom}_{quoi}{i}.png'); N = a.shape[0]; al = a[..., 3]; seul = al <= FORCE_OMBRE + 0.01
    al[seul] = np.clip((al[seul] / FORCE_OMBRE - 0.14) / 0.86, 0, 1) * FORCE_OMBRE
    u = np.arange(N) / N; b = np.clip(np.minimum(u, 1 - u) / 0.16, 0, 1); b = b * b * (3 - 2 * b)
    al[seul] *= np.minimum(b[None, :], b[:, None])[seul]
    p = a.copy(); p[..., :3] *= p[..., 3:]; m = np.linspace(0, N, t + 1)
    q = red(red(p, m, N).transpose(1, 0, 2), m, N).transpose(1, 0, 2)
    q[..., :3] /= np.maximum(q[..., 3:], 1e-4); q[q[..., 3] < 0.004] = 0; images.append(q)
f = os.path.join(OUT, f'{nom}-{suffixe}.webp'); ecrire(f, np.concatenate(images, 1).astype(np.float32), 'WEBP', 84); print(f'taille {suffixe}', os.path.getsize(f))
