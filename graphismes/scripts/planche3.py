"""Assemble des images de rendus/carte sur un fond d'herbe : planche2.py sortie.png colonnes nom..."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from commun import lire, ecrire
R = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'rendus'))
sortie, col, *noms = sys.argv[sys.argv.index('--') + 1 :]
col = int(col); T = 384; lig = -(-len(noms) // col)
p = np.ones((lig * T, col * T, 4), np.float32); p[..., :3] = np.array([47, 77, 51]) / 255
for i, n in enumerate(noms):
    a = lire(f'{R}/carte/{n}.png'); k = a.shape[0] // T
    a[..., :3] *= a[..., 3:]; a = a.reshape(T, k, T, k, 4).mean((1, 3))
    l, c = lig - 1 - i // col, i % col
    z = p[l * T:(l + 1) * T, c * T:(c + 1) * T]
    z[..., :3] = a[..., :3] + z[..., :3] * (1 - a[..., 3:])
ecrire(f'{R}/{sortie}', p)
