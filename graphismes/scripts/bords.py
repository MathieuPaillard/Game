"""Ce qui déborde du cadre dans les attaques, en pixels du jeu : blender -b -P scripts/bords.py"""
import os, sys
sys.path.insert(0, 'C:/Users/lotha/essai-graphismes/scripts')
import numpy as np
from commun import lire
from echelle import COTE
R = 'C:/Users/lotha/essai-graphismes/rendus/echelle/'
for n in ['guerrier', 'archer', 'cavalier'] + open('C:/Users/lotha/essai-graphismes/rendus/films-liste.txt').read().split():
    o = []
    for i in range(6):
        a = lire(R + f'{n}@{i}.png')[..., 3] > .6; u = len(a) / COTE; c = np.nonzero(a.any(0))[0]; l = np.nonzero(a.any(1))[0]
        g, d = (c.min() / u - COTE / 2 + .62 + 1.375) * 72, (-.62 - 1.375 + 4.125 - (c.max() / u - COTE / 2)) * 72
        b, h = ((l.min() / u - COTE / 2) + 1.9) * 72, (1.6 - (l.max() / u - COTE / 2)) * 72
        for k, v in zip('GDBH', (g, d, b, h)):
            if v < 1: o.append(f'{i}{k}{v:.0f}')
    if o: print('BORD', n, *o)
