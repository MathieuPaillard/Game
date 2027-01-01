"""Une planche de contrôle : les rendus posés sur le vert de la carte, en grand puis à leur taille de jeu."""
import sys
import bpy
import numpy as np
from pathlib import Path
R = Path(__file__).resolve().parent.parent / 'rendus'
def lire(p):
    im = bpy.data.images.load(str(p)); w, h = im.size
    a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a)
    return a.reshape(h, w, 4)[::-1]
def reduire(a, t):
    """Réduction par moyenne de surface, en alpha prémultiplié."""
    p = a.copy(); p[..., :3] *= p[..., 3:]
    n = a.shape[0]; e = np.linspace(0, n, t + 1)
    def axe(x):
        c = np.concatenate([np.zeros((1, *x.shape[1:])), np.cumsum(x, 0)])
        i = np.floor(e).astype(int).clip(0, n - 1); f = (e - i)[:, None, None]
        v = c[i] + (c[i + 1] - c[i]) * f
        return np.diff(v, axis=0) / (n / t)
    p = axe(p); p = axe(p.swapaxes(0, 1)).swapaxes(0, 1)
    return p
def poser(f, p, x, y):
    h, w = p.shape[:2]; z = f[y:y+h, x:x+w]
    f[y:y+h, x:x+w, :3] = z[..., :3] * (1 - p[..., 3:]) + p[..., :3]
if __name__ == '__main__':
    f = np.ones((1080, 1000, 4)); f[..., :3] = np.array([0x3b, 0x47, 0x32]) / 255
    noms = [('chateau', 165), ('arbre', 72), ('montagne', 150), ('camp', 150)]
    for i, (n, u) in enumerate(noms):
        a = lire(R / 'jeu' / f'{n}-512.webp')
        poser(f, reduire(a, 480), 10 + 500 * (i % 2), 5 + 450 * (i // 2))
        poser(f, reduire(a, u), 20 + 170 * i, 910)
        t = round(u * .45); poser(f, reduire(a, t), 700 + 72 * i, 960)
    im = bpy.data.images.new('p', 1000, 1080, alpha=True)
    im.pixels.foreach_set(f[::-1].astype(np.float32).ravel()); im.filepath_raw = str(R / 'planche.png'); im.file_format = 'PNG'; im.save()
