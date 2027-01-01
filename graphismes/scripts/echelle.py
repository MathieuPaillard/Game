"""Toutes les troupes à la même échelle, les pieds sur la même ligne : blender -b -P scripts/echelle.py -- guerrier cavalier3 …   → rendus/echelle/<nom>.png (PIXELS, ECH)"""
import os, sys, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import troupes, rangs, rangs2, attaques
from commun import *  # noqa
import modeles as M
COTE, MILIEU = 5.2, 1.75  # le côté de l'image et la hauteur de son milieu, en unités du modèle
commune = lambda *a: dict(taille=COTE, centre_z=MILIEU, unites=COTE * 31, sol_z=0.0, aretes=False, bande=(0.13, 0.84))
if __name__ == '__main__':
    troupes.cadre = rangs.cadre = rangs2.cadre = attaques.cadre = commune
    for nom in sys.argv[sys.argv.index('--') + 1:]:
        vider()
        try:
            n, _, i = nom.partition('@')  # guerrier@3 : une image de son attaque
            r = getattr(attaques, n)(int(i)) if i else ((getattr(rangs, nom, None) or getattr(rangs2, nom)) if nom[-1].isdigit() else getattr(troupes, nom))()
            rendre(os.path.abspath(os.path.join(M.SORTIE, 'echelle', nom + '.png')), pixels=int(os.environ.get('PIXELS', 260)), echantillons=int(os.environ.get('ECH', 4)), **r)
        except Exception: traceback.print_exc()
