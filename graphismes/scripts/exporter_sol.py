"""Le sol en WebP : exporter_sol.py -- dossier"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from commun import lire, ecrire, FORCE_OMBRE
R = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'rendus', 'carte'))
OUT = sys.argv[sys.argv.index('--') + 1]
T = dict(champs=288, scierie=288, carriere=288, mine=288, source=288, mare1=320, mare2=320, champ1=320, champ2=320, butte1=256, butte2=256, menhirs=192, bosquet1=256, bosquet2=256,
         **{f'motif_{m}': 768 for m in ('herbe', 'sousbois', 'cailloux', 'marais', 'anciennes', 'roche')})
total = 0
def bruit(t, k, s):
    """Un bruit doux de -1 à 1, périodique : k mailles par côté (étirées en largeur, comme un sol vu de biais)."""
    n = np.random.default_rng(s).uniform(-1, 1, (k, max(2, k // 2)))
    def axe(m):
        u = np.arange(t) / t * m; i = np.floor(u).astype(int); f = u - i; return i % m, (i + 1) % m, f * f * (3 - 2 * f)
    a, b, f = axe(n.shape[0]); c, d, g = axe(n.shape[1]); f = f[:, None]
    return (n[a][:, c] * (1 - g) + n[a][:, d] * g) * (1 - f) + (n[b][:, c] * (1 - g) + n[b][:, d] * g) * f
for n, t in T.items():
    if not os.path.exists(f'{R}/{n}.png'): print('manque', n); continue
    a = lire(f'{R}/{n}.png'); N = a.shape[0]; al = a[..., 3]; seul = al <= FORCE_OMBRE + 0.01
    motif = n.startswith('motif_')
    if not motif:
        al[seul] = np.clip((al[seul] / FORCE_OMBRE - 0.14) / 0.86, 0, 1) * FORCE_OMBRE
        u = np.arange(N) / N; b = np.clip(np.minimum(u, 1 - u) / 0.16, 0, 1); b = b * b * (3 - 2 * b)
        al[seul] *= np.minimum(b[None, :], b[:, None])[seul]
    p = a.copy(); p[..., :3] *= p[..., 3:]
    m = np.linspace(0, N, t + 1)
    def red(x):
        cs = np.concatenate([np.zeros((1,) + x.shape[1:]), np.cumsum(x.astype(np.float64), 0)]); i = np.floor(m).astype(int).clip(0, N); f = (m - i)[:, None, None]
        return np.diff(cs[i] * (1 - f) + cs[np.minimum(i + 1, N)] * f, axis=0) / (N / t)
    q = red(red(p).transpose(1, 0, 2)).transpose(1, 0, 2)
    q[..., :3] /= np.maximum(q[..., 3:], 1e-4); q[q[..., 3] < (0.02 if motif else 0.004)] = 0
    f = os.path.join(OUT, n + '.webp'); ecrire(f, q.astype(np.float32), 'WEBP', 80 if motif else 86); total += os.path.getsize(f); print(n, os.path.getsize(f))
# Le grain : des coups de pinceau doux, sombres et clairs, dans une petite image agrandie sous les objets de chaque motif
t = 160
g = sum(p * bruit(t, k, s) for p, k, s in ((0.5, 9, 1), (0.35, 21, 2), (0.3, 52, 3)))
sombre = np.clip(-g, 0, 1) * 0.26; clair = np.clip(g, 0, 1) * 0.16
r = np.zeros((t, t, 4)); r[..., 3] = sombre + clair
r[..., :3] = (np.array([14, 16, 10]) / 255 * sombre[..., None] + np.array([214, 206, 150]) / 255 * clair[..., None]) / np.maximum(r[..., 3:], 1e-4)
f = os.path.join(OUT, 'grain.webp'); ecrire(f, r.astype(np.float32), 'WEBP', 85); total += os.path.getsize(f); print('grain', os.path.getsize(f))
print('total', total)
