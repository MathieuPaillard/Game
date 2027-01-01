"""Les bâtiments en chantier, et leurs ouvriers.

  blender -b --factory-startup -P scripts/chantier.py -- ferme:0 ferme:1 ferme:2 ferme:3 m0 … m5 p0 … p7
ferme:0 à 2 : la construction, le bâtiment coupé de plus en plus haut derrière l'échafaudage qui monte avec lui ;
ferme:3 : le bâtiment entier sous son échafaudage (la fin d'une construction, et toute une amélioration).
m : un ouvrier qui cloue, six images ; p : un ouvrier qui porte une planche, huit images.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh  # noqa: E402
import bpy  # noqa: E402

import batiments as B  # noqa: E402
from batiments import *  # noqa: E402,F403
from batiments import M  # noqa: E402

# Pour chaque bâtiment : le mur de devant à couvrir (x0, x1, y), le côté droit (x, y0, y1) ou rien, et la hauteur
# (largeur de l'échafaudage, sa hauteur `haut`, celle du bâtiment `sommet`, et où poser les matériaux `tas`)
PLANS = {
    'ferme': dict(devant=(-1.72, 0.2, -0.6), cote=None, haut=2.3),
    'scierie': dict(devant=(-1.5, 0.95, -0.62), cote=None, haut=2.3, tas=(-1.6, -1.5)),
    'carriere': dict(devant=(0.55, 1.85, -0.05), cote=None, haut=1.5, sommet=2.3, tas=(0.0, -1.45)),
    'mine': dict(devant=(0.45, 1.85, -0.2), cote=None, haut=2.3, sommet=3.0, tas=(0.55, -1.2)),
    'puits': dict(devant=(-1.2, 1.2, -1.45), cote=None, haut=2.3, sommet=3.3, tas=(-1.5, -1.75)),
    'caserne': dict(devant=(-1.85, 1.5, -0.6), cote=None, haut=2.0, tas=(-1.2, -1.5)),
    'academie': dict(devant=(-1.5, 1.5, -0.72), cote=None, haut=2.3, sommet=3.1, tas=(-1.1, -1.6)),
    'tour_mages': dict(devant=(-1.15, 1.15, -0.62), cote=None, haut=3.1, sommet=4.6, tas=(-1.3, -1.35)),
    'remparts': dict(devant=(-1.6, 1.6, -0.5), cote=None, haut=2.3, sommet=2.5, tas=(-1.2, -1.35)),
    'aire': dict(devant=(-1.3, 1.3, -0.72), cote=None, haut=2.3, sommet=2.7, tas=(-1.1, -1.5)),
    'entrepot': dict(devant=(-1.5, 0.95, -0.68), cote=None, haut=2.3, tas=(-1.5, -1.45)),
    'hopital': dict(devant=(-1.3, 1.75, -0.58), cote=None, haut=2.2, tas=(-1.5, -1.45)),
    'guilde': dict(devant=(-1.9, 1.75, -0.7), cote=None, haut=2.6, sommet=4.0, tas=(-1.3, -1.55)),
    'relais': dict(devant=(-1.35, 0.45, -0.62), cote=None, haut=3.1, sommet=4.2, tas=(-1.1, -1.4)),
    'forge': dict(devant=(-1.8, 0.3, -0.5), cote=None, haut=2.2, tas=(-1.5, -1.5)),
    'chateau': dict(devant=(-1.9, 1.9, -1.95), cote=None, haut=3.1, sommet=4.6, tas=(-1.4, -2.45)),
}
B_FINI = B.fini
COUPES = (0.34, 0.95, 1.55)
ETAGE = 0.78


def boites():
    bpy.context.view_layer.update()
    for ob in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
        c = [ob.matrix_world @ Vector(v) for v in ob.bound_box]
        yield ob, [min(p[i] for p in c) for i in range(3)], [max(p[i] for p in c) for i in range(3)]


def couper(h):
    """Ne garde du bâtiment que ce qui est sous la hauteur h, refermé comme un mur en cours."""
    for ob, bas, haut in list(boites()):
        if haut[2] <= h:
            continue
        if bas[2] >= h - 0.02:
            bpy.data.objects.remove(ob)
            continue
        inv = ob.matrix_world.inverted()
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        n = (ob.matrix_world.to_3x3().transposed() @ Vector((0, 0, 1))).normalized()
        g = bm.verts[:] + bm.edges[:] + bm.faces[:]
        r = bmesh.ops.bisect_plane(bm, geom=g, plane_co=inv @ Vector((0, 0, h)), plane_no=n, clear_outer=True)
        bords = [e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        dessus = bmesh.ops.holes_fill(bm, edges=bords, sides=0)['faces']
        aire = sum(f.calc_area() for f in dessus)
        for f in dessus:
            f.smooth = False
        bm.to_mesh(ob.data)
        bm.free()
        l, p = haut[0] - bas[0], haut[1] - bas[1]
        if min(l, p) > 0.6 and aire > 0.55 * l * p:
            # Un volume plein : on le creuse, avec des poutres posées en travers
            x, y, creux = (bas[0] + haut[0]) / 2, (bas[1] + haut[1]) / 2, matiere('creux', '#2c2018', '#41301f', 3)
            if ob.name.startswith('tour'):
                tour_de(pose(x, y, h - 0.01), [(math.sqrt(aire / PI) - 0.09, 0), (math.sqrt(aire / PI) - 0.09, 0.02)], creux, n=24)
            else:
                boite(pose(x, y, h - 0.01), l - 0.24, p - 0.24, 0.02, creux, 0)
                for k in range(round(p / 0.55)):
                    boite(pose(x, bas[1] + (k + 0.5) * p / round(p / 0.55), h - 0.03), l + 0.06, 0.1, 0.1, bois(), 0.01)


def degager(x0, x1, y0, y1):
    """Enlève ce qui traîne dans la cour, là où l'échafaudage se pose."""
    for ob, bas, haut in list(boites()):
        if haut[2] > 0.1 and haut[2] < 1 and bas[0] < x1 and haut[0] > x0 and haut[1] < y1 and haut[1] > y0:
            bpy.data.objects.remove(ob)


def echafaudage(m, l, h):
    """Le long d'un mur de longueur l (le repère m est au pied du mur, tourné vers la caméra), jusqu'à la hauteur h."""
    b, pl, co = bois(), planche(), corde()
    n = max(1, round(l / 0.95))
    p = 0.36
    w = lambda x, y, z: m @ Vector((x, y, z))
    etages = max(1, round(h / ETAGE))
    for i in range(n + 1):
        x = -l / 2 + l * i / n
        for y in (0, -p):
            sommet = etages * ETAGE + (0.34 if y else 0.12) + 0.06 * (i % 2)
            baton(w(x, y, 0), w(x, y, sommet), 0.045, 0.04, b, 7)
        for e in range(etages):
            z = (e + 1) * ETAGE
            baton(w(x, 0.06, z - 0.05), w(x, -p - 0.08, z - 0.05), 0.033, 0.033, b, 6)
            boule(m @ pose(x, -p, z - 0.05), 0.062, 0.062, 0.05, co)
    for e in range(etages):
        z = (e + 1) * ETAGE
        for k in range(3):
            boite(m @ pose(0.03 * (k - 1), -0.05 - 0.125 * k, z), l + 0.24 - 0.06 * k, 0.11, 0.045, pl, 0.008)
        if e < etages - 1 or h > 2:
            baton(w(-l / 2 - 0.05, -p - 0.03, z + 0.26), w(l / 2 + 0.05, -p - 0.03, z + 0.26), 0.026, 0.026, b, 6)
    for e in range(etages):  # les croix, une travée sur deux
        i = e % n
        x0, x1 = -l / 2 + l * i / n, -l / 2 + l * (i + 1) / n
        baton(w(x0, -p - 0.04, e * ETAGE + 0.06), w(x1, -p - 0.04, (e + 1) * ETAGE - 0.08), 0.026, 0.026, b, 6)
    # L'échelle
    for s in (-1, 1):
        baton(w(l / 2 - 0.3 + 0.1 * s, -p - 0.3, 0), w(l / 2 - 0.3 + 0.1 * s, -p - 0.05, ETAGE + 0.24), 0.026, 0.026, pl, 6)
    for k in range(6):
        t = (k + 0.6) / 6.6
        baton(w(l / 2 - 0.4, -p - 0.3 + 0.25 * t, (ETAGE + 0.24) * t), w(l / 2 - 0.2, -p - 0.3 + 0.25 * t, (ETAGE + 0.24) * t), 0.02, 0.02, pl, 6)


def materiaux(x, y, pierre=None):
    """Des pierres de taille, et des planches en attente."""
    pp = [None, pierre or pierres()[1]]
    for a, b, z, rz in ((0, 0, 0, 0.1), (0.3, 0.03, 0, -0.08), (0.14, 0.0, 0.2, 0.2)):
        boite(pose(x + a, y + b, z, rz), 0.27, 0.21, 0.19, pp[1], 0.03)
    for k in range(4):
        boite(pose(x + 0.95, y - 0.05, 0.05 * k, 0.12 + 0.07 * (k % 2)), 0.8, 0.24, 0.045, planche(), 0.01)


def chantier(nom, etape):
    nom, _, peuple = nom.partition('_') if nom.endswith(('_elfe', '_nain', '_orc')) and not nom.startswith('tour') else (nom, '', '')
    if nom.startswith('tour_mages_'):
        nom, peuple = 'tour_mages', nom[11:]
    plan, fini0 = PLANS[nom], B.fini
    pierre = None
    if peuple:
        import importlib

        import peuples as P

        modele = getattr(P, f'{nom}_{peuple}', None) or getattr(importlib.import_module({'elfe': 'elfes', 'nain': 'nains', 'orc': 'orcs'}[peuple]), f'{nom}_{peuple}')
        pierre = {'elfe': P.blanche, 'nain': lambda: P.granit()[1], 'orc': P.tronc}[peuple]()

    def fini(*a, **k):
        x0, x1, y = plan['devant']
        degager(x0 - 0.3, x1, y - 1.3, y + 0.15)
        if etape < 3:
            if peuple or nom == 'forge':  # ni feuillage, ni flamme, ni bannière tranchés net : ils viennent à la fin
                h = COUPES[etape] * plan.get('sommet', plan['haut']) / 2.3
                for ob, _, haut in list(boites()):
                    m = ob.data.materials[0].name if ob.data.materials else ''
                    if haut[2] > 0.7 * h and m.startswith(('feuilleE', 'fruitL', 'braise', 'rougeO', 'rougeC', 'drap', 'ocreB', 'violetO', 'violetE', 'vapeur', 'feu2', 'mana1.3', 'luneE3')):
                        bpy.data.objects.remove(ob)
            couper(COUPES[etape] * plan.get('sommet', plan['haut']) / 2.3)
        h = (0.78, 1.56, 2.34, 2.34)[etape] * plan['haut'] / 2.3
        echafaudage(pose((x0 + x1) / 2, y, 0), x1 - x0, h)
        if plan['cote']:
            X, a0, a1 = plan['cote']
            echafaudage(pose(X, (a0 + a1) / 2, 0, PI / 2), a1 - a0, h)
        materiaux(*plan.get('tas', (x0 + 0.15, y - 0.95)), pierre)
        if (peuple or nom == 'forge') and etape < 2:  # rien ne luit encore
            for o in [o for o in bpy.context.scene.objects if o.type == 'LIGHT' and o.data.type == 'POINT']:
                bpy.data.objects.remove(o)
        return fini0(*a, **k)

    if peuple:
        tourne = P.tourner_tout
        try:
            if nom == 'chateau':
                fini0, P.tourner_tout = (lambda a: tourne(a)), fini
            else:
                B.fini = P.fini = fini
            return modele()
        finally:
            P.tourner_tout = tourne
            B.fini = P.fini = B_FINI
    if nom == 'forge':  # celle des humains est avec celles des autres peuples
        import peuples as P

        P.fini = fini
        try:
            return P.forge()
        finally:
            P.fini = B_FINI
    if nom == 'chateau':  # il vient de modeles.py, et se tourne lui-même
        import modeles

        tourne = modeles.tourner_tout
        fini0, modeles.tourner_tout = (lambda a: tourne(a)), fini
        try:
            return modeles.chateau()
        finally:
            modeles.tourner_tout = tourne
    B.fini = fini
    try:
        return getattr(B, nom)()
    finally:
        B.fini = fini0


def ouvrier(quoi, i):
    from troupes import K, Homme, TAU, casque

    k = K(0, 0, -38 if quoi == 'm' else 52, 1.2)
    if quoi == 'p':
        k.marche = i / 8
    lin, tablier, paille = matiere('linO', '#b98a4e', '#dbb070', 3), matiere('tablier', '#6a4428', '#8d6040', 4), matiere('pailleO', '#d2a546', '#f0cd74', 6)
    if quoi == 'm':
        # Il lève son marteau, l'abat, et le coup rebondit
        main, tete = [((0.46, -0.3, 1.2), (0.2, 0.25, 1.0)), ((0.5, -0.12, 1.42), (0.05, 0.3, 1.0)), ((0.5, -0.16, 1.4), (0.08, 0.28, 1.0)), ((0.36, -0.52, 0.86), (-0.1, -1.0, 0.05)), ((0.35, -0.54, 0.78), (-0.1, -1.0, -0.15)), ((0.38, -0.48, 0.92), (0.0, -0.8, 0.45))][i]
        h = Homme(k, habit=lin, manches=lin, mains=((-0.22, -0.56, 0.66), main))
    else:
        h = Homme(k, habit=lin, manches=lin, mains=((-0.42, -0.2, 1.08), (0.44, -0.24, 0.62)))
    h.ceinture()
    k.boite((0, -0.3, 0.36), (0.36, 0.05, 0.5), tablier, 0.02)
    k.boule((0, 0.06, h.t - 0.02), (0.31, 0.28, 0.28), matiere('chatain', '#6b4426', '#8c5f38', 4))
    h.sourcils(matiere('brun', '#4a2f1c', '#64422a', 4), 0)
    k.tour((0, 0, h.t + 0.17), [(0.46, 0), (0.47, 0.035), (0.31, 0.07), (0.27, 0.22), (0.05, 0.28)], paille, 24)
    if quoi == 'm':
        a, d = Vector(main) + Vector((0, -0.04, 0)), Vector(tete).normalized()
        k.baton(a - d * 0.12, a + d * 0.44, 0.035, 0.032, bois(), 8)
        t = a + d * 0.42
        q = Vector((0, d.z, -d.y)).normalized()
        k.baton(t - q * 0.15, t + q * 0.15, 0.1, 0.1, fer(), 10)
    else:
        k.boite((-0.36, 0.0, 1.16), (0.24, 1.9, 0.08), planche(), 0.01)
    return dict(taille=3.2, centre_z=1.02, unites=100, sol_z=0, aretes=False)


if __name__ == '__main__':
    pixels, ech = int(os.environ.get('PIXELS', 420)), int(os.environ.get('ECH', 8))
    import traceback

    for nom in sys.argv[sys.argv.index('--') + 1 :]:
        vider()
        try:
            r = chantier(*[f(x) for f, x in zip((str, int), nom.split(':'))]) if ':' in nom else ouvrier(nom[0], int(nom[1:]))
            f = nom.replace(':', '_chantier') if ':' in nom else f'ouvrier_{nom}'
            rendre(os.path.abspath(os.path.join(M.SORTIE, 'cite', f + '.png')), pixels=pixels, echantillons=ech, ombre_legere=True, **r)
        except Exception:
            traceback.print_exc()
