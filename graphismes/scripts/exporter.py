"""Les images pour le jeu : 512 et 256 pixels de côté, en WebP."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from commun import lire, ecrire, FORCE_OMBRE
R = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'rendus'))
os.makedirs(R + '/jeu', exist_ok=True)
for n in ('chateau', 'arbre', 'montagne', 'camp'):
    a = lire(f'{R}/{n}.png')
    al = a[..., 3]
    seul = al <= FORCE_OMBRE + 0.01
    al[seul] = np.clip((al[seul] / FORCE_OMBRE - 0.14) / 0.86, 0, 1) * FORCE_OMBRE
    # L'ombre s'efface avant le bord de l'image : sinon elle s'y arrête net.
    N = a.shape[0]
    u = np.arange(N) / N
    bord = np.clip(np.minimum(u, 1 - u) / 0.16, 0, 1)
    bord = bord * bord * (3 - 2 * bord)
    al[seul] *= np.minimum(bord[None, :], bord[:, None])[seul]
    p = a.copy(); p[..., :3] *= p[..., 3:]
    for t in (512, 256):
        k = a.shape[0] // t
        q = p.reshape(t, k, t, k, 4).mean((1, 3))
        q[..., :3] /= np.maximum(q[..., 3:], 1e-4)
        q[q[..., 3] < 0.004] = 0
        ecrire(f'{R}/jeu/{n}-{t}.webp', q, 'WEBP', 88)
        print(n, t, os.path.getsize(f'{R}/jeu/{n}-{t}.webp'))
