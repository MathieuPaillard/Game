"""Les attaques des troupes, image par image : blender -b --factory-startup -P scripts/attaques.py -- guerrier@0 guerrier@3
La première image est la pose de repos. Au combat, tes troupes sont à gauche : elles frappent vers la droite."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from troupes import *  # noqa: E402,F403
from troupes import K, M, R, acier, bleu  # noqa: E402

# (rotation du corps, avancée, penchant de la lance depuis la verticale, main qui la tient)
COUP_DE_LANCE = [
    (0, 0.0, 2, (-0.46, -0.22, 0.72)),
    (38, -0.04, 48, (-0.46, -0.16, 0.8)),
    (56, -0.1, 80, (-0.44, 0.1, 0.8)),
    (58, 0.34, 74, (-0.36, -0.52, 0.82)),
    (56, 0.28, 76, (-0.38, -0.42, 0.82)),
    (30, 0.08, 45, (-0.46, -0.22, 0.78)),
]


def guerrier(i):
    rz, dx, penche, main = COUP_DE_LANCE[i]
    k = K(-0.6 + dx, 0, rz, 1.2)
    h = Homme(k, mains=(main, (0.46, -0.3, 0.74)))
    h.ceinture()
    k.tour((0, 0, 0.88), [(0.36, -0.06), (0.3, 0.08), (0.17, 0.16)], acier(), 24)
    casque(h, acier())
    h.sourcils(matiere('brun', '#4a2f1c', '#64422a', 4))
    d, m = Vector((0, -math.sin(R(penche)), math.cos(R(penche)))), Vector(main) + Vector((0, -0.03, 0))
    lance(k, m - d * 0.7, m + d * 1.03)
    ecu(k, (0.4, -0.44, 0.68), 0.29, 0.78, bleu(), acier(), -8)
    return cadre(4.8, 1.02, 150)


if __name__ == '__main__':
    import traceback

    for nom in sys.argv[sys.argv.index('--') + 1 :]:
        vider()
        try:
            n, i = nom.split('@')
            rendre(os.path.abspath(os.path.join(M.SORTIE, 'carte', f'a_{n}{i}.png')), pixels=int(os.environ.get('PIXELS', 640)), echantillons=int(os.environ.get('ECH', 10)), **globals()[n](int(i)))
        except Exception:
            traceback.print_exc()
