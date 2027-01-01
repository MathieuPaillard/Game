"""Ce qu'occupe chaque troupe, en unités du modèle : blender -b -P scripts/mesure_echelle.py"""
import os, sys
sys.path.insert(0, 'C:/Users/lotha/essai-graphismes/scripts')
import numpy as np
from commun import lire, FORCE_OMBRE
from echelle import COTE
D = 'C:/Users/lotha/essai-graphismes/rendus/echelle/'
for f in sorted(os.listdir(D)):
    a = lire(D + f)[..., 3]; N = len(a); l, c = np.nonzero(a > .6)
    print('M', f[:-4].ljust(12), *(f'{v:6.2f}' for v in ((.5 - l.min() / N) * COTE, (.5 - l.max() / N) * COTE, (c.min() / N - .5) * COTE, (c.max() / N - .5) * COTE)))
