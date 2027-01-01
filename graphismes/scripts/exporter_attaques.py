"""Les attaques : six images côte à côte. exporter_attaques.py -- dossier-images guerrier …  Donne aussi la place du film autour de l'image fixe."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from commun import lire, ecrire, FORCE_OMBRE
R = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'rendus', 'carte'))
OUT, *noms = sys.argv[sys.argv.index('--') + 1 :]
def red(x, t):
    N = x.shape[0]; m = np.linspace(0, N, t + 1)
    cs = np.concatenate([np.zeros((1,) + x.shape[1:]), np.cumsum(x.astype(np.float64), 0)]); i = np.floor(m).astype(int).clip(0, N); f = (m - i)[:, None, None]
    return np.diff(cs[i] * (1 - f) + cs[np.minimum(i + 1, N)] * f, axis=0) / (N / t)
for nom in noms:
    im = []
    for i in range(6):
        a = lire(f'{R}/a_{nom}{i}.png'); a[a[..., 3] <= FORCE_OMBRE + 0.01] = 0; im.append(a)
    bord = [np.nonzero(a[..., 3] > 0.6) for a in im]; l, c = bord[0]
    s0 = int(max(np.ptp(l), np.ptp(c)) * 1.05) + 1; y0, x0 = (l.max() + l.min() - s0) // 2, (c.max() + c.min() - s0) // 2
    ha, ba = min(q[0].min() for q in bord), max(q[0].max() for q in bord); ga, dr = min(q[1].min() for q in bord), max(q[1].max() for q in bord)
    S = int(max(ba - ha, dr - ga) * 1.04) + 2; Y, X = (ha + ba - S) // 2, (ga + dr - S) // 2; t = round(160 * S / s0 / 8) * 8; bandes = []
    for a in im:
        b = np.zeros((S, S, 4), np.float32); ys, xs = np.arange(S) + Y, np.arange(S) + X; N = a.shape[0]; oy, ox = (ys >= 0) & (ys < N), (xs >= 0) & (xs < N)
        b[np.ix_(oy, ox)] = a[np.ix_(ys[oy], xs[ox])]; b[..., :3] *= b[..., 3:]
        q = red(red(b, t).transpose(1, 0, 2), t).transpose(1, 0, 2); q[..., :3] /= np.maximum(q[..., 3:], 1e-4); q[q[..., 3] < 0.004] = 0; bandes.append(q)
    f = f'{OUT}/troupes/{nom}-attaque.webp'; ecrire(f, np.concatenate(bandes, 1).astype(np.float32), 'WEBP', 84)
    print('film', nom, f'scale: {S / s0:.3f}, x: {(X - x0) / s0:.3f}, y: {(Y - y0) / s0:.3f}', 'case', t, 'octets', os.path.getsize(f))
