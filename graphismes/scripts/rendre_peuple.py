"""Les troupes d'un peuple aux rangs II à V, et leurs attaques, au cadre commun du jeu.

  python scripts/rendre_peuple.py elfes danselame2 danselame2@3     (Python avec bpy ; ou blender -b -P … -- elfes …)
  python scripts/rendre_peuple.py elfes tout                        tout ce qui manque encore dans rendus/echelle

Le module rangs_<peuple>.py donne une fonction par troupe (`danselame2`) et `GESTES`, le geste de chacune (`GESTES['danselame2'](i)`,
i de 0 à 5 : la première image est le repos). → rendus/echelle/<nom>.png et <nom>@<i>.png (PIXELS, ECH), puis exporter_peuples.py.
"""
import importlib
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import gestes as G  # noqa: E402
from commun import rendre, vider  # noqa: E402

SORTIE = os.path.abspath(os.path.join(G.MO.SORTIE, 'echelle'))


def image(module, nom):
    vider()
    G.SUIVI.clear()
    troupe, _, i = nom.partition('@')
    getattr(module, troupe)()
    bpy.context.view_layer.update()
    if i:
        module.GESTES[troupe](int(i))
    os.makedirs(SORTIE, exist_ok=True)
    rendre(os.path.join(SORTIE, nom + '.png'), pixels=int(os.environ.get('PIXELS', 720)), echantillons=int(os.environ.get('ECH', 10)), ombre_legere=True, **G.E.commune())


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else sys.argv[1:]
    module = importlib.import_module('rangs_' + args[0])
    noms = args[1:]
    if noms == ['tout']:
        noms = [n + s for n in module.GESTES for s in ('', *(f'@{i}' for i in range(6)))]
        noms = [n for n in noms if not os.path.exists(os.path.join(SORTIE, n + '.png'))]
    for nom in noms:
        try:
            image(module, nom)
            print('ok', nom, flush=True)
        except Exception:
            traceback.print_exc()
