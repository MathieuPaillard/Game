"""La course des éclaireurs : le modèle de troupes_peuples.py, penché en avant, les jambes qui courent, de face et de dos.

  python scripts/eclaireurs_course.py humain elfe     (Python avec bpy ; PIXELS, ECH) ; sans nom : les quatre
→ src/ui/images/eclaireurs/<peuple>-course.webp et -course-dos.webp : 8 cases de 200 pixels, 1,125 fois plus larges que l'image
fixe, le sol à 0,82 de leur hauteur.
"""
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import troupes as T  # noqa: E402
import troupes_peuples as P  # noqa: E402
from armees_peuples import cellule, ecrire  # noqa: E402
from troupes_peuples import *  # noqa: E402,F403
from troupes_peuples import K, M, R, TAU  # noqa: E402

DOSSIER = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'ui', 'images', 'eclaireurs')
TAILLE_CASE = 3.6


def foulee(marche, s):
    """Une foulée : bien plus longue et plus haute que le pas des troupes."""
    if marche is None:
        return 0.0, 0.0
    a = TAU * (marche + (0.5 if s > 0 else 0))
    return 0.34 * math.sin(a), 0.26 * max(0.0, math.cos(a))


def court(phase, dos):
    """Le repère d'un coureur : tourné vers la droite, penché, qui rebondit à chaque pas et se balance un peu."""

    def repere(x=0.0, y=0.0, rz=0.0, e=1.0, *a, **kw):
        t = TAU * phase
        m = pose(x, y, 0.11 * abs(math.sin(t)), R(138 if dos else 44)) @ pose(0, 0, 0, 0, R(11), R(3.5 * math.sin(t))) @ Matrix.Scale(e, 4)
        k = K(m=m, e=e)
        k.marche = phase
        return k

    return repere


if __name__ == '__main__':
    peuples = (sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else sys.argv[1:]) or ['humain', 'elfe', 'nain', 'orc']
    T.pas = foulee
    for p in peuples:
        for q, dos in (('', False), ('-dos', True)):
            fichiers = []
            for i in range(8):
                vider()
                f = os.path.abspath(os.path.join(M.SORTIE, 'carte', f'course-{p}{q}_{i}.png'))
                try:
                    P.K = court(i / 8, dos)
                    getattr(P, 'eclaireur_' + p)()
                    c = dict(cadre(TAILLE_CASE, 1.27, 100))
                    rendre(f, pixels=int(os.environ.get('PIXELS', 480)), echantillons=int(os.environ.get('ECH', 10)), ombre_legere=True, **c)
                except Exception:
                    traceback.print_exc()
                fichiers.append(f)
            if 'BROUILLON' not in os.environ:
                g = os.path.abspath(os.path.join(DOSSIER, f'{p}-course{q}.webp'))
                ecrire(g, np.concatenate([cellule(f, 200, True) for f in fichiers], 1), 'WEBP', 82)
                print(os.path.basename(g), os.path.getsize(g))
