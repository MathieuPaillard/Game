"""L'armée du joueur au combat : blender -b --factory-startup -P scripts/armee_gestes.py -- a0 x3 v5
a : l'assaut ; x : la défaite ; v : la victoire. Huit images chacune, l'ennemi à droite."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import troupes as T  # noqa: E402
from attaques import COUP_DE_LANCE  # noqa: E402
from troupes import *  # noqa: E402,F403
from troupes import K, M, R, TAU, Homme, acier, arc, bleu, carquois, casque, ecu, lance  # noqa: E402

LARGE, HAUT = 1.3, 1.1
# (x, y, archer ?) : les mêmes places qu'au repos
PLACES = [(-0.66, 0.62, True), (0.68, 0.6, True), (-1.08, 0.02, True), (-0.4, -0.06, False), (0.42, -0.06, False), (1.08, 0.02, False), (-0.74, -0.72, False), (0.0, -0.8, False), (0.74, -0.72, False)]


def guerrier(k, penche, main, bouclier=(0.4, -0.44, 0.68)):
    h = Homme(k, mains=(main, (bouclier[0] + 0.06, bouclier[1] + 0.14, bouclier[2] + 0.06)))
    h.ceinture()
    k.tour((0, 0, 0.88), [(0.36, -0.06), (0.3, 0.08), (0.17, 0.16)], acier(), 24)
    casque(h, acier())
    h.sourcils(matiere('brun', '#4a2f1c', '#64422a', 4))
    d, m = Vector((0, -math.sin(R(penche)), math.cos(R(penche)))), Vector(main) + Vector((0, -0.03, 0))
    lance(k, m - d * 0.7, m + d * 1.03)
    ecu(k, bouclier, 0.29, 0.78, bleu(), acier(), -8)


def archer(k, main, tire, fleche=True):
    vert, capuche = matiere('ocreA', '#94602a', '#bf8440', 3), matiere('capuche', '#5c3a4a', '#7e5266', 3)
    h = Homme(k, habit=vert, manches=matiere('lin', '#b9a67e', '#d6c69e', 3), mains=(main, tire))
    h.ceinture()
    carquois(k, 0.24, 0.2, 0.62)
    m = Vector(main) + Vector((0, -0.02, 0))
    arc(k, m, Vector(tire) + Vector((0, -0.02, 0)) if fleche else m + Vector((0.2, 0, 0)))
    if not fleche:  # la flèche est partie : ses deux morceaux s'en vont
        for ob in list(bpy.context.scene.objects)[-2:]:
            bpy.data.objects.remove(ob)
    h.cheveux(matiere('chatain', '#6b4426', '#8c5f38', 4))
    k.boule((0, 0.09, 1.36), (0.36, 0.32, 0.36), capuche)
    k.baton((0, 0.2, 1.52), (0.1, 0.52, 1.5), 0.2, 0.01, capuche)
    k.tour((0, 0.02, 0.88), [(0.36, 0), (0.29, 0.12), (0.17, 0.2)], capuche, 24, lambda a, i: 1 + (0.08 * math.sin(8 * a) if i == 0 else 0))


def banniere(phase, vent, mat):
    avant = set(bpy.context.scene.objects)
    T._etendard(phase, vent)
    bpy.context.view_layer.update()
    for ob in set(bpy.context.scene.objects) - avant:
        ob.matrix_world = mat @ ob.matrix_world


def geste(q, i):
    for n, (x, y, est_archer) in enumerate(PLACES):
        retard = (0, 1, 2, 1, 0, 1, 2, 0, 1)[n]
        if q == 'a':
            j = i - retard  # ils ne frappent pas tous ensemble
            j = j if 0 <= j < 6 else 0
            if est_archer:
                # Tourné de côté, l'arc vers l'ennemi
                tire = [(-0.04, -0.4, 0.95), (0.04, -0.38, 0.96), (0.12, -0.36, 0.97), (0.2, -0.34, 1.0), (0.1, -0.36, 0.98), (-0.04, -0.4, 0.95)][j]
                k = K(x, y, 20, 0.68)
                k.m = k.m @ Matrix.Scale(-1, 4, (1, 0, 0))
                archer(k, (-0.62, -0.32, 0.95), tire, j not in (3, 4))
            else:
                rz, dx, penche, main = COUP_DE_LANCE[j]
                k = K(x + 1.0 * dx, y, 24 + rz * 0.6, 0.68)
                guerrier(k, max(penche, 12), main)
        elif q == 'v':
            t = TAU * (i / 8 + 0.13 * (n % 3))
            h = abs(math.sin(t))
            k = K(x, y, 5 * x + 10 * math.sin(t), 0.68, 0.24 * h)
            if est_archer:
                archer(k, (-0.56, -0.2, 1.2 + 0.2 * h), (0.5, -0.16, 1.25 + 0.2 * h), False)
            else:
                guerrier(k, 8 * math.sin(t), (-0.5, -0.16, 1.08 + 0.22 * h), (0.5, -0.36, 0.8 + 0.2 * h))
        else:
            # Ils tombent l'un après l'autre, à la renverse, loin de l'ennemi
            j = i - (0, 1, 2, 1, 0, 0, 2, 1, 0)[n]
            f = 0 if j < 0 else (0.0, 0.25, 0.7, 1, 0.95, 1, 1, 1)[j]
            rz = 24 + (50 + 9 * (n % 3 - 1)) * f
            k = K(x + 0.3 * f, y, rz, 0.68, 0.16 * f)
            k.m = k.m @ pose(0, 0, 0, 0, R(-84 * f))
            if est_archer:
                archer(k, (-0.6, -0.3, 0.92 - 0.2 * f), (0.2 * f, -0.38, 0.95 - 0.2 * f), f == 0)
            else:
                guerrier(k, 12 + 4 * f, (-0.5 - 0.1 * f, -0.2, 0.74), (0.42 + 0.12 * f, -0.42, 0.66))
    if q == 'a':
        b = pose(0, 0, 0, 0, 0, R((0, 2, 4, 6, 5, 3, 1, 0)[i]))
    elif q == 'v':
        b = pose(0, 0, 0.18 * abs(math.sin(TAU * i / 8)), 0, 0, R(7 * math.sin(TAU * i / 8)))
    else:
        b = pose(0.24 * max(0, i - 2), 0.35, 0) @ pose(0, 0, 0, 0, 0, R((0, 0, -4, -14, -36, -66, -84, -82)[i])) @ pose(0, -0.35, 0)
    banniere(i / 8, 0.03, b)
    c = cadre(4.6, 1.42, 150)
    return dict(c, taille=c['taille'] * LARGE, unites=c['unites'] * LARGE, centre_z=c['centre_z'] * HAUT)


if __name__ == '__main__':
    import traceback

    for im in sys.argv[sys.argv.index('--') + 1 :]:
        vider()
        try:
            rendre(os.path.abspath(os.path.join(M.SORTIE, 'carte', f't_armee_{im}.png')), pixels=int(os.environ.get('PIXELS', 640)), echantillons=int(os.environ.get('ECH', 8)), ombre_legere=True, **geste(im[0], int(im[1:])))
        except Exception:
            traceback.print_exc()
