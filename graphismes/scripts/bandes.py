"""Les monstres des bandes ennemies, un par sorte, tels que la grande carte les montre.

  blender -b --factory-startup -P scripts/bandes.py -- loup gobelin squelette
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import modeles as M  # noqa: E402
from modeles import *  # noqa: E402,F403
import carte as C  # noqa: E402
from carte import rocher, crane  # noqa: E402
from sol import lampe  # noqa: E402

R = math.radians
TAU = 2 * math.pi


class K:
    """Un repère : tout ce qu'on y pose suit la place, l'angle et la taille du personnage. Mesures en unités du modèle."""

    def __init__(self, x=0.0, y=0.0, rz=0.0, e=1.0, z=0.0, m=None):
        self.m = m or pose(x, y, z, R(rz)) @ Matrix.Scale(e, 4)
        self.e = e

    def ici(self, *a, e=1.0):
        return K(m=self.m @ pose(*a) @ Matrix.Scale(e, 4), e=self.e * e)

    def P(self, q):
        return self.m @ Vector(q)

    def boule(self, q, r, mat, bosses=0.0, g=0, rz=0.0, rx=0.0, ry=0.0):
        r = r if isinstance(r, tuple) else (r, r, r)
        return boule(self.m @ pose(*q, R(rz), R(rx), R(ry)), *r, mat, bosses, g)

    def roc(self, q, r, mat, g):
        ob = rocher(0, 0, 0, *r, mat, g)
        ob.matrix_world = self.m @ pose(*q)
        return ob

    def baton(self, a, b, r1, r2, mat, n=10):
        return baton(self.P(a), self.P(b), r1 * self.e, r2 * self.e, mat, n)

    def tube(self, pts, r, mat, n=12):
        """Une chaîne de segments arrondis : `r` donne un rayon par point, ou celui des deux bouts."""
        if len(r) != len(pts):
            r = [r[0] + (r[1] - r[0]) * i / (len(pts) - 1) for i in range(len(pts))]
        for i in range(len(pts) - 1):
            self.baton(pts[i], pts[i + 1], r[i], r[i + 1], mat, n)
            if i:
                self.boule(pts[i], r[i], mat)

    def courbe(self, pts, r, mat, pas=5, n=12):
        """Comme `tube`, en passant en douceur par les points."""
        v = [Vector(p) for p in pts]
        v = [2 * v[0] - v[1]] + v + [2 * v[-1] - v[-2]]
        s = []
        for i in range(1, len(v) - 2):
            for k in range(pas):
                t = k / pas
                a, b, c, d = v[i - 1 : i + 3]
                s.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        s.append(v[-2])
        self.tube([tuple(p) for p in s], r, mat, n)
        return s

    def tour(self, q, profil, mat, n=20, onde=None, rot=(0, 0, 0), lisse=True):
        return tour_de(self.m @ pose(*q, *[R(a) for a in rot]), profil, mat, n=n, onde=onde, lisse=lisse)

    def boite(self, q, t, mat, biseau=0.03, rot=(0, 0, 0)):
        return boite(self.m @ pose(*q, *[R(a) for a in rot]), *t, mat, biseau)

    def plaque(self, q, contour, ep, mat, rot=(0, 0, 0), biseau=0.0):
        return plaque(self.m @ pose(*q, *[R(a) for a in rot]), contour, ep, mat, biseau)

    def nappe(self, sommets, faces, mat, ep=0.03, lisse=False):
        ob = maillage('nappe', [self.P(s) for s in sommets], faces, mat, lisse=lisse)
        ob.modifiers.new('e', 'SOLIDIFY').thickness = ep * self.e
        return ob

    def oeil(self, q, r, mat, vers=(0, -1, 0), prunelle=True):
        """Un œil qui luit, et sa pupille tournée vers nous."""
        self.boule(q, r, mat)
        if prunelle:
            v = Vector(q) + Vector(vers).normalized() * r * 0.75
            self.boule(tuple(v), (r * 0.42, r * 0.42, r * 0.7), noir())

    def aile_peau(self, ep, co, po, bouts, fin_, os_, peau, r=0.09):
        """Une aile de chauve-souris : le bras, les doigts, et la peau festonnée entre eux."""
        ep, co, po, fin_ = Vector(ep), Vector(co), Vector(po), Vector(fin_)
        bouts = [Vector(b) for b in bouts]
        self.tube([ep, co, po], (r, r * 0.6), os_)
        for b in bouts:
            self.baton(po, b, r * 0.55, r * 0.14, os_, 8)
        bord = bouts + [fin_]
        s, f = [po, co, ep], []
        c = []
        for a, b in zip(bord, bord[1:]):
            for i in range(8):
                u = i / 8
                q = a.lerp(b, u)
                c.append(q.lerp(co.lerp(po, 0.5), 0.24 * math.sin(math.pi * u)))
        c.append(bord[-1])
        s += c
        mi = 8 * (len(bord) - 2)
        for i in range(len(c) - 1):
            f.append((0 if i < mi else 1, 3 + i, 4 + i))
        f += [(0, 1, 3 + mi), (1, 2, 3 + len(c) - 1)]
        self.nappe(s, f, peau, 0.03)

    def plume(self, a, d, l, w, mat, normale=(0, -1, 0)):
        """Une plume : une lame arrondie partant de `a` dans la direction `d`."""
        a, d = Vector(a), Vector(d).normalized()
        c = d.cross(Vector(normale)).normalized()
        s = [a + d * l * t + c * w * k for t, k in ((0, -0.3), (0.3, -0.5), (0.75, -0.48), (0.95, -0.22), (1, 0), (0.95, 0.22), (0.75, 0.48), (0.3, 0.5), (0, 0.3))]
        self.nappe(s, [tuple(range(len(s)))], mat, 0.035)

    def pattes(self, mat, sabot, places, r=(0.15, 0.1), h=0.6, pied=(0.13, 0.1, 0.07), genou=0.05, griffes=None):
        """Quatre pattes : (x, y, avance du pied)."""
        for x, y, a in places:
            s = 1 if x > 0 else -1
            self.tube([(x, y, h), (x + a * 0.5 + genou * s, y, h * 0.5), (x + a, y, 0.08)], (r[0], (r[0] + r[1]) / 2, r[1]), mat)
            self.boule((x + a + pied[0] * 0.3, y, pied[2]), pied, sabot)
            if griffes:
                for k in (-1, 0, 1):
                    self.baton((x + a + pied[0], y + 0.06 * k, 0.07), (x + a + pied[0] * 1.75, y + 0.075 * k, 0.015), 0.032, 0.006, griffes, 6)


def noir():
    return matiere('noir', '#0e0d14', '#17151f', 2)


def ivoire():
    return matiere('os', '#e4d9bd', '#f7efd9', 3)


def jaune():
    return matiere('oeil', '#ffd23a', '#ffe66a', 3, lueur=0.9)


def rouge_vif():
    return matiere('oeilR', '#ff4a2a', '#ff7a4a', 3, lueur=1.1)


def or_():
    return matiere('or', '#c8922a', '#f0c04e', 3, rugosite=0.4)


def cadre(taille, z, unites):
    return dict(taille=taille, centre_z=z, unites=unites, sol_z=0.0, aretes=False)


# --- Le palier I ---


def loup(phase=None, marche=False, dos=False):
    """Un loup gris, tête basse, l'échine hérissée. `phase` (de 0 à 1) : où il en est de son pas, ou de son souffle. `dos` : il s'éloigne."""
    p, c, f = matiere('pelage', '#565d6e', '#7d8494', 4), matiere('pelage2', '#a2a6ad', '#cdd0d0', 4), matiere('pelage3', '#3d3f4c', '#565866', 4)
    k = K(-0.02, 0, 40 if dos else -34, 1.45)
    t = TAU * (phase or 0)
    anime = phase is not None
    pas = anime and marche
    lent = anime and not marche
    # Ce qui bouge : le corps monte deux fois par pas ; à l'arrêt, le poitrail se gonfle et la queue balance
    dz = 0.028 * math.sin(2 * t) if pas else 0.0
    souffle = 1 + (0.028 * math.sin(t) if lent else 0)
    tz = dz + (0.03 * math.sin(2 * t + 0.9) if pas else 0.022 * math.sin(t - 0.6) if lent else 0)
    queue = 0.16 * math.sin(t) if pas else 0.17 * math.sin(t) if lent else 0
    oreille = 0.05 * max(0, math.sin(t + 2.2)) ** 4 if lent else 0
    pattes = ((0.36, 0.17, 0.1, 0.0), (0.42, -0.18, 0.04, 0.5), (-0.44, 0.17, -0.06, 0.75), (-0.4, -0.18, 0.04, 0.25))
    if not pas:
        k.pattes(p, c, tuple(q[:3] for q in pattes), (0.13, 0.075), 0.58, (0.12, 0.085, 0.06), 0.06, griffes=f)
    else:
        for x, y, _, d in pattes:
            u = (phase + d) % 1.0
            # Trois cinquièmes du pas au sol, vers l'arrière ; puis la patte se lève et revient
            if u < 0.6:
                a, l = 0.17 - 0.34 * u / 0.6, 0.0
            else:
                v = (u - 0.6) / 0.4
                a, l = -0.17 + 0.34 * (3 * v * v - 2 * v**3), 0.13 * math.sin(math.pi * v)
            s = 1 if x > 0 else -1
            k.tube([(x, y, 0.58 + dz), (x + a * 0.5 + 0.06 * s + 0.35 * l, y, 0.29 + 0.5 * l), (x + a, y, 0.08 + l)], (0.13, 0.1025, 0.075), p)
            k.boule((x + a + 0.036, y, 0.06 + l), (0.12, 0.085, 0.06), c)
            for g in (-1, 0, 1):
                k.baton((x + a + 0.12, y + 0.06 * g, 0.07 + l), (x + a + 0.21, y + 0.075 * g, 0.015 + l), 0.032, 0.006, f, 6)
    k = k.ici(0, 0, dz)
    for y in (0.15, -0.16):
        k.boule((-0.42, y, 0.6), (0.2, 0.12, 0.24), p)
    k.boule((-0.12, 0, 0.72), (0.56, 0.24 * souffle, 0.25 * souffle), p, 0.12, 2, ry=-5)
    k.boule((0.28, 0, 0.76), (0.34, 0.28 * souffle, 0.32 * souffle), p, 0.15, 4)
    k.boule((0.42, 0, 0.66), (0.22, 0.2 * souffle, 0.27 * souffle), c, 0.3, 7)
    for i in range(8):
        x = 0.42 - 0.13 * i
        for y in (-0.05, 0.05):
            z = 0.94 - 0.008 * i + 0.25 * (souffle - 1)
            k.baton((x, y, z), (x - 0.2, y * 2.2, z + 0.24 - 0.022 * i), 0.09, 0.005, f, 6)
    k.courbe([(-0.6, 0, 0.8), (-0.85, queue * 0.5, 0.78), (-1.05, queue, 0.58)], (0.08, 0.15), p, 3)
    k.baton((-1.03, queue, 0.6), (-1.2, queue * 1.6, 0.32), 0.15, 0.01, c, 10)
    k = k.ici(0, 0, tz - dz)
    k.boule((0.66, 0, 0.92), (0.26, 0.25, 0.23), p)
    for s in (-1, 1):  # les joues, en mèches
        for d in (-0.12, 0.02):
            k.baton((0.66, 0.17 * s, 0.88), (0.48 + d, 0.36 * s, 0.72 + d), 0.1, 0.005, c, 6)
        k.baton((0.6, 0.13 * s, 1.06), (0.54 - oreille, 0.2 * s, 1.36 - oreille), 0.115, 0.008, p, 6)
        k.baton((0.64, 0.13 * s, 1.08), (0.585 - oreille, 0.19 * s, 1.27 - oreille), 0.06, 0.006, f, 6)
        k.oeil((0.84, 0.13 * s, 0.99), 0.055, jaune(), (1, 0.4 * s, 0))
        k.baton((0.9, 0.05 * s, 1.03), (0.78, 0.2 * s, 1.11), 0.04, 0.035, f, 7)
        k.baton((1.06, 0.065 * s, 0.83), (1.07, 0.07 * s, 0.7), 0.026, 0.004, ivoire(), 6)
    k.baton((0.78, 0, 0.91), (1.13, 0, 0.86), 0.145, 0.085, c, 12)
    k.baton((0.78, 0, 0.8), (1.04, 0, 0.72), 0.1, 0.055, f, 10)
    k.boule((1.14, 0, 0.9), (0.055, 0.065, 0.05), noir())
    return cadre(3.4, 0.82, 78)


def gobelin():
    M.gobelin(0.05, 0, R(-8), 1.2)
    return cadre(3.1, 0.98, 72)


def squelette():
    """Un squelette archer : l'arc bandé, un carquois, une capuche en loques."""
    os_, n = ivoire(), noir()
    bois = matiere('arc', '#5a3a22', '#8a6036', 5)
    ame = matiere('ame', '#3fe08a', '#7df0a8', 3, lueur=0.9)
    drap = matiere('loques', '#4a3f5e', '#695a80', 3)
    corde = matiere('corde', '#d8cfae', '#efe8cc', 3)
    fer = matiere('rouille', '#6d6a70', '#96908c', 4)
    k = K(0, 0, 8, 1.25)
    for s in (-1, 1):
        k.tube([(0.12 * s, 0, 0.52), (0.18 * s, -0.05, 0.3), (0.2 * s, 0, 0.06)], (0.065, 0.055), os_, 8)
        k.boule((0.22 * s, -0.08, 0.05), (0.09, 0.16, 0.055), os_)
    k.boite((0, 0, 0.46), (0.34, 0.18, 0.13), os_, 0.04)
    k.tour((0, 0, 0.36), [(0.27, 0), (0.22, 0.2)], drap, onde=lambda a, i: 1 + (0.18 * math.sin(6 * a) if i == 0 else 0))
    k.baton((0, 0, 0.5), (0, 0, 1.05), 0.06, 0.06, os_, 8)
    for i, w in enumerate((0.2, 0.26, 0.28)):
        k.tour((0, -0.02, 0.66 + 0.12 * i), [(w, 0), (w * 1.06, 0.035), (w, 0.07)], os_, n=16)
    # Le carquois, dans le dos
    k.baton((0.28, 0.24, 0.62), (0.42, 0.28, 1.25), 0.11, 0.13, matiere('cuir', '#7a2f26', '#9c4030', 4))
    for i in range(3):
        a = (0.38 + 0.07 * i, 0.28, 1.25)
        k.baton(a, (a[0] + 0.05, 0.3, 1.52), 0.02, 0.02, bois, 6)
        k.boule((a[0] + 0.05, 0.3, 1.52), (0.035, 0.035, 0.09), matiere('empennage', '#b03a30', '#d85a48', 3))
    # L'arc, tendu devant lui vers la gauche
    main, tire = Vector((-0.72, -0.34, 0.95)), Vector((-0.12, -0.36, 0.98))
    k.tube([(-0.25, 0, 0.98), (-0.48, -0.14, 0.88), tuple(main)], (0.055, 0.05), os_, 8)
    k.tube([(0.25, 0, 0.98), (0.42, -0.24, 0.92), tuple(tire)], (0.055, 0.05), os_, 8)
    k.boule(tuple(main), 0.085, os_)
    k.boule(tuple(tire), 0.085, os_)
    haut, bas_ = main + Vector((0.2, 0, 0.72)), main + Vector((0.2, 0, -0.72))
    k.courbe([haut + Vector((0.07, 0, 0.05)), haut, main + Vector((-0.02, 0, 0.33)), main, main + Vector((-0.02, 0, -0.33)), bas_, bas_ + Vector((0.07, 0, -0.05))], [0.02, 0.05][::1], bois, 4)
    k.baton(haut, tire, 0.012, 0.012, corde, 5)
    k.baton(bas_, tire, 0.012, 0.012, corde, 5)
    k.baton(tire, main + Vector((-0.38, 0, 0)), 0.02, 0.02, bois, 6)
    k.tour(tuple(main + Vector((-0.36, 0, 0))), [(0.02, 0), (0.07, 0.03), (0.004, 0.2)], fer, n=4, rot=(0, 0, -90), lisse=False)
    # Le crâne et la capuche
    k.boule((0, -0.03, 1.36), (0.36, 0.33, 0.32), os_)
    k.boite((0, -0.15, 1.01), (0.32, 0.26, 0.2), os_, 0.05)
    for s in (-1, 1):
        k.boule((0.14 * s, -0.31, 1.35), (0.11, 0.07, 0.115), n)
        k.boule((0.14 * s, -0.375, 1.35), (0.05, 0.025, 0.055), ame)
        k.boite((0.055 * s, -0.285, 1.03), (0.02, 0.02, 0.13), n, 0)
    k.boite((0, -0.345, 1.17), (0.06, 0.04, 0.08), n, 0)
    k.boule((0, 0.1, 1.42), (0.42, 0.34, 0.38), drap)
    k.baton((0, 0.25, 1.6), (0.12, 0.62, 1.55), 0.24, 0.02, drap)
    k.tour((0, 0.03, 0.94), [(0.36, 0), (0.3, 0.12), (0.18, 0.2)], drap, onde=lambda a, i: 1 + (0.14 * math.sin(8 * a) if i == 0 else 0))
    return cadre(3.5, 0.98, 76)


def chaman():
    """Un vieux gobelin au masque de bois, sa houppelande de plumes et son bâton de feu."""
    peau = matiere('peau', '#5f9a34', '#86c24a', 3)
    robe = matiere('robeC', '#6a2f52', '#8d4470', 3)
    bois = matiere('bois', '#5a3a22', '#7d5532', 5)
    masque = matiere('masque', '#b88a4a', '#d8ac66', 4)
    peint = matiere('peint', '#c03428', '#e05040', 3)
    k = K(0.08, 0, -6, 1.25)
    k.tour((0, 0, 0.02), [(0.46, 0), (0.42, 0.1), (0.32, 0.55), (0.2, 0.88)], robe, 28, lambda a, i: 1 + (0.09 * math.sin(9 * a) if i < 2 else 0))
    k.tour((0, 0, 0.72), [(0.42, 0), (0.3, 0.14), (0.16, 0.24)], ivoire(), 24, lambda a, i: 1 + (0.16 * math.sin(11 * a) if i == 0 else 0))
    k.tube([(-0.24, 0, 0.8), (-0.46, -0.16, 0.68), (-0.6, -0.3, 0.82)], (0.13, 0.08), robe)
    k.tube([(0.24, 0, 0.8), (0.44, -0.16, 0.62), (0.52, -0.36, 0.74)], (0.13, 0.08), robe)
    k.boule((-0.61, -0.32, 0.85), 0.1, peau)
    k.boule((0.53, -0.4, 0.77), 0.1, peau)
    k.baton((-0.64, -0.33, 0.02), (-0.58, -0.3, 1.6), 0.045, 0.055, bois, 8)
    crane(*[0, 0, 0], 0.17, ivoire(), noir())
    for ob in list(bpy.context.scene.objects)[-4:]:
        ob.matrix_world = k.m @ pose(-0.58, -0.32, 1.68) @ ob.matrix_world
    for i, (dx, h) in enumerate(((-0.08, 0.4), (0.09, 0.46), (0, 0.62))):
        q = k.P((-0.58 + dx, -0.28 - 0.02 * i, 1.78))
        flamme(q.x, q.y, q.z, 0.15, h, matiere('feu1', '#ef5a14', '#ff8420', 3, lueur=1.3), 0.05)
    q = k.P((-0.58, -0.36, 1.8))
    flamme(q.x, q.y, q.z, 0.09, 0.36, matiere('feu2', '#ffc030', '#ffe070', 3, lueur=1.6), 0.03)
    lampe(q.x, q.y - 0.4, q.z + 0.1, 30, (1, 0.45, 0.12))
    # La tête et le masque
    k.boule((0, -0.02, 1.2), (0.34, 0.32, 0.32), peau)
    for s in (-1, 1):
        ob = k.tour((0.28 * s, 0.02, 1.2), [(0.11, 0), (0.15, 0.16), (0.08, 0.42), (0.01, 0.68)], peau, 12, rot=(0, 0, 76 * s))
        for v in ob.data.vertices:
            v.co.y *= 0.45
    c = [(-0.3, 0.36), (-0.34, 0.1), (-0.24, -0.22), (0, -0.4), (0.24, -0.22), (0.34, 0.1), (0.3, 0.36), (0, 0.44)]
    k.plaque((0, -0.42, 1.2), c, 0.12, masque, biseau=0.03)
    for s in (-1, 1):
        k.boule((0.14 * s, -0.43, 1.27), (0.085, 0.03, 0.06), noir())
        k.boule((0.14 * s, -0.455, 1.27), (0.04, 0.02, 0.035), jaune())
        k.baton((0.2 * s, -0.43, 1.12), (0.1 * s, -0.44, 0.98), 0.03, 0.03, peint, 6)
        k.baton((0.06 * s, -0.44, 1.42), (0.24 * s, -0.42, 1.5), 0.03, 0.03, peint, 6)
    k.baton((0, -0.45, 1.24), (0, -0.52, 1.08), 0.03, 0.06, masque, 8)
    ramure = matiere('ramure', '#6b4f38', '#94714f', 5)
    for s in (-1, 1):  # une ramure de cerf, et de la mousse
        k.courbe([(0.14 * s, 0, 1.46), (0.34 * s, 0.02, 1.72), (0.4 * s, 0, 1.98), (0.3 * s, -0.04, 2.22)], (0.06, 0.012), ramure, 4)
        for a, b in (((0.31 * s, 0.01, 1.68), (0.6 * s, -0.04, 1.86)), ((0.39 * s, 0, 1.9), (0.62 * s, -0.04, 2.12)), ((0.24 * s, 0.01, 1.6), (0.14 * s, -0.1, 1.86))):
            k.baton(a, b, 0.045, 0.008, ramure, 7)
    k.boule((0, 0, 1.46), (0.27, 0.27, 0.13), matiere('mousse2', '#48653a', '#6f9050', 3), 0.5, 3)
    return cadre(3.7, 1.1, 78)


def troll():
    C.trollus(0.1, 0, R(8), 1.15)
    return cadre(3.6, 1.12, 88)


def sanglier():
    """Un sanglier géant : tout en épaules, une crête de poils, et des défenses."""
    poil = matiere('soie', '#5a3d2c', '#7d583e', 4)
    sombre = matiere('soie2', '#33231c', '#4a342a', 4)
    clair = matiere('soie3', '#8d6b50', '#ab8868', 4)
    groin = matiere('groin', '#b07a70', '#cf9a8c', 3)
    k = K(-0.08, 0, -34, 1.2)
    k.pattes(sombre, noir(), ((0.42, 0.24, 0.02), (0.48, -0.24, 0.02), (-0.5, 0.22, 0), (-0.46, -0.24, 0)), (0.16, 0.08), 0.6, (0.1, 0.085, 0.07))
    k.boule((-0.12, 0, 0.8), (0.72, 0.42, 0.44), poil, 0.12, 3, ry=-8)
    k.boule((0.3, 0, 0.92), (0.48, 0.44, 0.5), poil, 0.15, 5)
    k.boule((-0.1, 0, 0.6), (0.6, 0.36, 0.28), clair)
    for i in range(10):  # la crête
        x = 0.62 - 0.14 * i
        z = 1.36 - 0.012 * (i - 1.5) ** 2
        for y in (-0.05, 0.05):
            k.baton((x, y, z - 0.1), (x - 0.2, y * 2.4, z + 0.24 - 0.012 * i), 0.09, 0.005, sombre, 6)
    k.courbe([(-0.8, 0, 0.92), (-0.98, 0, 0.98), (-1.05, 0.04, 0.8), (-1.02, 0, 0.68)], (0.05, 0.03), sombre)
    k.boule((-1.02, 0, 0.62), (0.06, 0.06, 0.1), sombre)
    # La tête, basse
    k.boule((0.74, 0, 0.84), (0.38, 0.33, 0.35), poil, 0.1, 2, ry=18)
    k.baton((0.84, 0, 0.76), (1.24, 0, 0.6), 0.26, 0.165, clair, 14)
    k.baton((1.22, 0, 0.61), (1.3, 0, 0.58), 0.185, 0.175, groin, 14)
    for s in (-1, 1):
        k.boule((1.305, 0.07 * s, 0.585), (0.02, 0.035, 0.05), noir())
        k.oeil((0.92, 0.215 * s, 0.96), 0.065, rouge_vif(), (1, 0.6 * s, 0))
        k.baton((0.82, 0.18 * s, 1.08), (1.04, 0.15 * s, 1.0), 0.06, 0.04, sombre, 7)
        k.baton((0.6, 0.22 * s, 1.08), (0.58, 0.38 * s, 1.4), 0.12, 0.01, sombre, 7)
        k.courbe([(1.08, 0.17 * s, 0.56), (1.2, 0.34 * s, 0.58), (1.22, 0.38 * s, 0.8), (1.12, 0.36 * s, 0.98)], [0.065, 0.006], ivoire())
    return cadre(3.6, 0.82, 84)


def vouivre():
    C.vouivrus(-0.05, 0.4, 1.0)
    return cadre(5.4, 1.65, 110)


# --- Le palier II ---


def ours():
    """Un ours des cavernes : une bosse, une grosse tête ronde, des griffes."""
    poil = matiere('ours', '#4f3526', '#6f4d36', 3.5)
    clair = matiere('ours2', '#a07a55', '#bd9770', 3.5)
    sombre = matiere('ours3', '#38251c', '#4c3528', 3.5)
    k = K(-0.1, 0, -36, 1.2)
    k.pattes(sombre, sombre, ((0.42, 0.28, 0.06), (0.5, -0.3, 0.08), (-0.52, 0.27, 0), (-0.48, -0.3, 0.02)), (0.24, 0.18), 0.65, (0.22, 0.19, 0.11), griffes=ivoire())
    k.boule((-0.15, 0, 0.88), (0.82, 0.52, 0.52), poil, 0.12, 6)
    k.boule((0.32, 0, 1.08), (0.5, 0.5, 0.48), poil, 0.12, 8)  # la bosse
    k.boule((-0.95, 0, 0.95), 0.13, sombre)
    k.boule((0.88, 0, 1.12), (0.38, 0.4, 0.36), poil, 0.08, 1)
    k.boule((0.74, 0, 0.86), (0.36, 0.4, 0.34), sombre, 0.2, 9)
    k.baton((1.02, 0, 1.05), (1.36, 0, 0.98), 0.22, 0.145, clair, 14)
    k.boule((1.36, 0, 0.98), 0.145, clair)
    k.boule((1.46, 0, 1.06), (0.07, 0.1, 0.07), noir())
    k.baton((1.05, 0, 0.88), (1.32, 0, 0.8), 0.17, 0.09, sombre, 12)
    for s in (-1, 1):
        k.boule((0.74, 0.31 * s, 1.44), (0.09, 0.15, 0.16), poil)
        k.boule((0.8, 0.31 * s, 1.44), (0.05, 0.09, 0.1), clair)
        k.oeil((1.17, 0.2 * s, 1.235), 0.06, jaune(), (1, 0.3 * s, 0))
        k.baton((1.2, 0.07 * s, 1.3), (1.1, 0.29 * s, 1.36), 0.045, 0.04, sombre, 7)
        k.baton((1.33, 0.08 * s, 0.93), (1.34, 0.085 * s, 0.77), 0.035, 0.005, ivoire(), 6)
    return cadre(4.0, 0.92, 88)


def araignee():
    """Une araignée géante : un gros abdomen marqué, huit pattes en arches, et huit yeux."""
    corps = matiere('arai', '#3a3148', '#564a69', 4)
    poil = matiere('arai2', '#2a2336', '#40364f', 4)
    marque = matiere('marque', '#b8322a', '#e85a3c', 3, lueur=0.25)
    k = K(0, 0.15, 0, 1.1)
    k.boule((0, 0.62, 0.95), (0.7, 0.78, 0.62), corps, 0.06, 2, rx=-14)
    for q in ((0, 0.0, 1.24), (0, -0.06, 1.02)):
        k.boule(q, (0.17, 0.1, 0.12), marque)
    for s in (-1, 1):
        k.boule((0.32 * s, 0.1, 1.2), (0.09, 0.07, 0.15), marque)
    k.boule((0, -0.2, 0.62), (0.42, 0.42, 0.32), poil)
    k.boule((0, -0.55, 0.62), (0.31, 0.26, 0.25), corps)
    for x, z, r in ((0.09, 0.72, 0.085), (0.24, 0.72, 0.055), (0.07, 0.86, 0.045), (0.18, 0.84, 0.04)):
        for s in (-1, 1):
            k.boule((x * s, -0.76 + abs(x) * 0.5 + (0.08 if z > 0.8 else 0), z), r, rouge_vif())
    for s in (-1, 1):
        k.baton((0.11 * s, -0.72, 0.52), (0.14 * s, -0.84, 0.36), 0.095, 0.075, poil, 10)
        k.baton((0.14 * s, -0.84, 0.37), (0.06 * s, -0.86, 0.12), 0.055, 0.005, ivoire(), 8)
        for i, (a, h, l) in enumerate(((-52, 1.0, 1.35), (-16, 1.18, 1.5), (18, 1.3, 1.5), (48, 1.35, 1.45))):
            c, d = math.cos(R(a)) * s, math.sin(R(a))
            k.tube([(0.3 * c, -0.2 + 0.3 * d, 0.62), (0.75 * l * c * 0.75, -0.2 + 0.56 * l * d, h), (1.02 * l * c, -0.2 + l * d, 0.5), (1.12 * l * c, -0.2 + 1.12 * l * d, 0.02)], (0.11, 0.1, 0.075, 0.015), poil if i % 2 else corps, 9)
            k.boule((0.75 * l * c * 0.75, -0.2 + 0.56 * l * d, h), 0.12, marque)
    return cadre(4.4, 0.72, 88)


def spectre():
    """Un spectre : un linceul en loques qui flotte, une capuche vide où brûlent deux yeux, une lanterne d'âme."""
    drap = matiere('linceul', '#5f8f9c', '#a4d0d2', 2.2, lueur=0.12, bas=0.1, haut=1.9)
    fonce = matiere('linceul2', '#33586a', '#4f7c8c', 2.2, bas=0.1, haut=1.6)
    froid = matiere('froid', '#6ff0f0', '#c0ffff', 3, lueur=1.3)
    fer = matiere('ferNoir', '#2d2e38', '#474955', 3, rugosite=0.5)
    k = K(0.05, 0, -8, 1.2)
    def bas(a, i):
        return 1 + (0.28 * math.sin(7 * a + 0.6) if i == 0 else 0.1 * math.sin(7 * a + 0.6) if i == 1 else 0)
    ob = k.tour((0, 0, 0.18), [(0.2, 0), (0.4, 0.26), (0.42, 0.55), (0.36, 0.95), (0.3, 1.2), (0.12, 1.35)], drap, 42, bas)
    for v in ob.data.vertices:  # la traîne part vers la droite, comme au vent
        t = max(0, 0.62 - v.co.z)
        v.co.x += 1.1 * t * t
        v.co.z += 0.16 * math.sin(5 * math.atan2(v.co.y, v.co.x)) * t
    k.tour((0, 0.02, 1.12), [(0.5, -0.12), (0.4, 0.1), (0.22, 0.28)], fonce, 30, lambda a, i: 1 + (0.13 * math.sin(9 * a) if i == 0 else 0))
    # La capuche, creuse : du noir devant
    k.boule((0, 0.04, 1.6), (0.36, 0.36, 0.4), drap)
    k.baton((0, 0.12, 1.84), (0.1, 0.42, 2.05), 0.22, 0.01, drap)
    k.boule((0, -0.16, 1.55), (0.27, 0.22, 0.31), noir())
    for s in (-1, 1):
        k.boule((0.11 * s, -0.36, 1.6), (0.065, 0.03, 0.045), froid, ry=-18 * s)
    # Les manches, et les mains d'os
    for s, main in ((-1, (-0.72, -0.42, 1.2)), (1, (0.66, -0.36, 0.86))):
        m = Vector(main)
        k.tube([(0.28 * s, 0, 1.3), (0.5 * s, -0.16, 1.1), tuple(m)], (0.13, 0.15, 0.2), drap)
        for i in (-1, 0, 1):
            k.tube([tuple(m + Vector((0.05 * i, -0.06, 0))), tuple(m + Vector((0.09 * i + 0.1 * s, -0.16, 0.02))), tuple(m + Vector((0.1 * i + 0.14 * s, -0.22, -0.14)))], (0.035, 0.015), ivoire(), 6)
    # La lanterne
    k.baton((-0.86, -0.6, 1.14), (-0.86, -0.6, 0.9), 0.018, 0.018, fer, 6)
    k.tour((-0.86, -0.6, 0.5), [(0.16, 0), (0.16, 0.06), (0.12, 0.07), (0.12, 0.08)], fer, 6, lisse=False)
    k.tour((-0.86, -0.6, 0.8), [(0.17, 0), (0.05, 0.14)], fer, 6, lisse=False)
    k.boule((-0.86, -0.6, 0.68), (0.11, 0.11, 0.13), froid)
    q = k.P((-0.86, -0.85, 0.7))
    lampe(q.x, q.y, q.z, 26, (0.35, 0.95, 1))
    return cadre(3.6, 1.12, 84)


# --- Le palier III ---


def golem():
    """Un golem : des blocs de roche tenus par des runes bleues."""
    p = [matiere('gol1', '#6f7078', '#92939a', 1.8, bas=-0.2, haut=2.3), matiere('gol2', '#5d5f69', '#7d808a', 1.8, bas=-0.2, haut=2.3)]
    rune = matiere('rune', '#38b8ff', '#90e4ff', 3, lueur=1.4)
    mousse = matiere('mousse2', '#48653a', '#6f9050', 3)
    k = K(0, 0, 10, 1.15)
    for s in (-1, 1):
        k.boite((0.32 * s, -0.04, 0), (0.42, 0.52, 0.26), p[1], 0.07)
        k.boite((0.3 * s, 0, 0.24), (0.34, 0.36, 0.42), p[0], 0.07, (0, 0, -4 * s))
    k.boite((0, 0, 0.6), (0.72, 0.5, 0.3), p[1], 0.08)
    k.boite((0, 0, 0.86), (1.12, 0.68, 0.72), p[0], 0.13)
    k.roc((-0.62, 0.02, 1.52), (0.38, 0.4, 0.33), p[1], 31)
    k.roc((0.62, 0.02, 1.52), (0.38, 0.4, 0.33), p[1], 32)
    for s in (-1, 1):
        k.boite((0.82 * s, -0.04, 0.88), (0.32, 0.36, 0.5), p[0], 0.08, (0, 0, -8 * s))
        k.boite((0.92 * s, -0.12, 0.3), (0.46, 0.5, 0.6), p[1], 0.11, (0, 0, -5 * s))
        for i in (-1, 0, 1):
            k.boite((0.92 * s + 0.14 * i, -0.36, 0.26), (0.13, 0.14, 0.24), p[0], 0.04)
    # La tête, sans cou
    k.boite((0, -0.16, 1.48), (0.56, 0.5, 0.46), p[0], 0.1)
    k.boite((0, -0.4, 1.78), (0.6, 0.16, 0.13), p[1], 0.04)
    for s in (-1, 1):
        k.boite((0.14 * s, -0.42, 1.65), (0.13, 0.05, 0.09), rune, 0.01)
    k.boite((0, -0.42, 1.52), (0.26, 0.04, 0.035), noir(), 0)
    # Les runes : la poitrine et les poings
    k.tour((0, -0.36, 1.2), [(0.2, 0), (0.2, 0.04)], rune, 6, rot=(0, 90, 0), lisse=False)
    k.tour((0, -0.39, 1.2), [(0.12, 0), (0.12, 0.04)], p[1], 6, rot=(0, 90, 0), lisse=False)
    for a, b in (((-0.42, -0.37, 1.42), (-0.24, -0.37, 1.3)), ((0.42, -0.37, 1.42), (0.24, -0.37, 1.3)), ((0, -0.37, 1.0), (0, -0.37, 0.9)), ((-0.84, -0.24, 1.3), (-0.8, -0.24, 1.02)), ((0.84, -0.24, 1.3), (0.8, -0.24, 1.02))):
        k.baton(a, b, 0.03, 0.03, rune, 6)
    for q, r in (((-0.66, 0, 1.82), (0.3, 0.3, 0.09)), ((0.5, 0.05, 1.8), (0.24, 0.26, 0.08)), ((0.06, 0, 1.95), (0.24, 0.2, 0.07))):
        k.boule(q, r, mousse, 0.6, 3)
    return cadre(3.6, 1.0, 92)


def harpie():
    """Une harpie : un corps d'oiseau, de grandes ailes de plumes, des serres, un visage au bec crochu."""
    plume = matiere('plum1', '#6b4a7c', '#8d68a0', 3)
    fonce = matiere('plum2', '#43305a', '#5d4678', 3)
    clair = matiere('plum3', '#c9a8c8', '#e6cbe0', 3)
    peau = matiere('peauH', '#c49a80', '#ddb79c', 3)
    corne = matiere('bec', '#d89a30', '#f2bc50', 3)
    k = K(0, 0, 6, 1.15, z=0.12)
    for s in (-1, 1):
        k.tube([(0.15 * s, 0, 0.62), (0.2 * s, -0.08, 0.42), (0.2 * s, 0.04, 0.12)], (0.15, 0.09, 0.055), fonce if s else plume, 10)
        for a in (-35, 0, 35, 180):
            d = (math.sin(R(a)), -math.cos(R(a)))
            k.tube([(0.2 * s, 0.04, 0.1), (0.2 * s + 0.15 * d[0], 0.04 + 0.15 * d[1], 0.08), (0.2 * s + 0.24 * d[0], 0.04 + 0.24 * d[1], -0.08)], (0.045, 0.04, 0.006), corne, 7)
    for i in range(5):  # la queue
        k.plume((0.06 * (i - 2), 0.2, 0.62), (0.28 * (i - 2), 0.7, -0.55), 0.7, 0.2, fonce, (0, -0.6, -0.8))
    k.boule((0, 0, 0.86), (0.31, 0.28, 0.4), plume, 0.05, 1)
    k.boule((0, -0.08, 1.02), (0.3, 0.25, 0.27), clair, 0.05, 4)
    for j in range(3):  # le poitrail, en rangs de plumes
        for i in range(-2, 3):
            k.plume((0.105 * i, -0.27 + 0.03 * abs(i) + 0.01 * j, 1.08 - 0.14 * j), (0.05 * i, -0.12, -1), 0.19, 0.13, (clair, plume, fonce)[j], (0, -1, 0))
    # La tête
    k.baton((0, 0, 1.2), (0, -0.05, 1.42), 0.13, 0.12, peau)
    k.boule((0, -0.06, 1.56), (0.25, 0.25, 0.26), peau)
    k.tour((0, -0.27, 1.55), [(0.085, 0), (0.075, 0.1), (0.045, 0.2), (0.004, 0.32)], corne, 10, rot=(0, 122, 0))
    for s in (-1, 1):
        k.oeil((0.115 * s, -0.27, 1.61), 0.058, jaune())
        k.baton((0.03 * s, -0.31, 1.66), (0.21 * s, -0.24, 1.76), 0.035, 0.03, fonce, 7)
    for i in range(9):  # la crête de plumes
        a = R(-72 + 18 * i)
        k.plume((0.2 * math.sin(a), 0.02, 1.6 + 0.16 * math.cos(a)), (math.sin(a), 0.45, math.cos(a) + 0.1), 0.42, 0.15, (fonce, plume)[i % 2])
    # Les ailes, dressées
    for s in (-1, 1):
        ep, co, po = Vector((0.24 * s, 0.08, 1.12)), Vector((0.72 * s, 0.14, 1.02)), Vector((1.12 * s, 0.14, 1.6))
        n = 9
        for i in range(n):  # les longues plumes
            t = i / (n - 1)
            a = co.lerp(po, min(1, t * 1.15))
            ang = R(168 - 118 * t)
            k.plume(a + Vector((0, 0.05, 0)), (math.sin(ang) * s, 0.08, math.cos(ang)), 0.72 + 0.35 * t, 0.24, fonce if i % 2 else plume)
        for i in range(4):
            a = ep.lerp(co, i / 3.5)
            k.plume(a + Vector((0, 0.05, 0)), (0.18 * s, 0.05, -1), 0.6 + 0.06 * i, 0.24, plume if i % 2 else fonce)
        for i in range(7):  # les couvertures, plus claires
            t = i / 6
            a = ep.lerp(co, t * 2) if t < 0.5 else co.lerp(po, t * 2 - 1)
            ang = R(172 - 95 * t)
            k.plume(a + Vector((0, -0.04, 0.02)), (math.sin(ang) * s, -0.02, math.cos(ang)), 0.4, 0.2, clair)
        k.tube([ep, co, po], (0.12, 0.08), plume)
    return cadre(4.6, 1.2, 96)


def liche():
    """Une liche : une couronne, une robe brodée, un bâton au cristal violet."""
    robe = matiere('robeL', '#2c2a4e', '#454279', 2.5, bas=-0.2, haut=1.8)
    dedans = matiere('robeL2', '#5a2f86', '#7c48b0', 2.5)
    violet = matiere('mana', '#a04cff', '#d49cff', 3, lueur=1.2)
    os_ = ivoire()
    bois = matiere('boisMort', '#3c2f2a', '#57463c', 5)
    k = K(0.06, 0, -6, 1.2)
    k.tour((0, 0, 0), [(0.54, 0), (0.48, 0.16), (0.34, 0.75), (0.27, 1.15), (0.14, 1.3)], robe, 40, lambda a, i: 1 + (0.07 * math.sin(10 * a) if i < 2 else 0))
    k.plaque((0, -0.5, 0.04), [(-0.13, 0), (0.13, 0), (0.1, 1.1), (-0.1, 1.1)], 0.1, dedans, (0, -13, 0))
    for z in (0.22, 0.5, 0.78):
        k.tour((0, -0.53 + 0.23 * z, z + 0.06), [(0.055, 0), (0.055, 0.03)], or_(), 4, rot=(0, 78, 0), lisse=False)
    k.tour((0, 0, 0.74), [(0.35, 0), (0.33, 0.09)], or_(), 28)
    k.tour((0, 0.02, 1.06), [(0.52, -0.06), (0.44, 0.1), (0.2, 0.26)], dedans, 32, lambda a, i: 1 + (0.1 * math.sin(8 * a) if i == 0 else 0))
    for s in (-1, 1):
        k.boule((0.4 * s, 0, 1.18), (0.17, 0.17, 0.12), or_())
        k.baton((0.42 * s, 0, 1.24), (0.58 * s, 0.02, 1.52), 0.06, 0.005, os_, 7)
    # Le grand col
    for s in (-1, 1):
        k.nappe([(0.08 * s, 0.2, 1.2), (0.36 * s, 0.12, 1.2), (0.52 * s, 0.2, 1.82), (0.2 * s, 0.26, 1.62)], [(0, 1, 2, 3)], robe, 0.05)
    # Les manches
    for s, main in ((-1, Vector((-0.66, -0.36, 1.0))), (1, Vector((0.62, -0.42, 1.12)))):
        k.tube([(0.3 * s, 0, 1.12), (0.5 * s, -0.12, 0.9), tuple(main)], (0.12, 0.14, 0.17), robe)
        k.boule(tuple(main + Vector((0.02 * s, -0.08, 0.02))), 0.085, os_)
    # Dans la main droite, une flamme d'âme ; dans l'autre, le bâton
    q = k.P((0.66, -0.52, 1.2))
    flamme(q.x, q.y, q.z, 0.15, 0.5, violet, 0.04)
    k.baton((-0.72, -0.44, 0), (-0.68, -0.44, 1.85), 0.045, 0.05, bois, 8)
    for i in range(4):
        a = R(45 + 90 * i)
        k.courbe([(-0.68, -0.44, 1.8), (-0.68 + 0.2 * math.cos(a), -0.44 + 0.2 * math.sin(a), 1.98), (-0.68 + 0.13 * math.cos(a), -0.44 + 0.13 * math.sin(a), 2.22)], (0.045, 0.01), bois, 4, 7)
    k.tour((-0.68, -0.44, 1.86), [(0.02, 0), (0.13, 0.2), (0.005, 0.5)], violet, 6, lisse=False)
    q = k.P((-0.68, -0.8, 2.05))
    lampe(q.x, q.y, q.z, 28, (0.65, 0.3, 1))
    # Le crâne et la couronne
    k.boule((0, -0.06, 1.56), (0.29, 0.27, 0.27), os_)
    k.boite((0, -0.17, 1.25), (0.26, 0.2, 0.2), os_, 0.05)
    for s in (-1, 1):
        k.boule((0.115 * s, -0.29, 1.55), (0.085, 0.055, 0.09), noir())
        k.boule((0.115 * s, -0.34, 1.55), (0.042, 0.022, 0.046), violet)
        k.boite((0.045 * s, -0.275, 1.27), (0.016, 0.02, 0.11), noir(), 0)
    k.boite((0, -0.32, 1.4), (0.05, 0.04, 0.07), noir(), 0)
    k.tour((0, -0.02, 1.7), [(0.27, 0), (0.29, 0.1)], or_(), 24)
    for i in range(8):
        a = TAU * i / 8 - math.pi / 2
        k.baton((0.27 * math.cos(a), -0.02 + 0.27 * math.sin(a), 1.76), (0.33 * math.cos(a), -0.02 + 0.33 * math.sin(a), 2.08 if i % 2 == 0 else 1.96), 0.065, 0.006, or_(), 5)
    k.boule((0, -0.31, 1.76), 0.05, violet)
    return cadre(3.7, 1.12, 88)





# --- Le palier IV ---


def mammouth():
    """Un mammouth de guerre : de longs poils, d'immenses défenses, un tapis rouge et un fanion."""
    poil = matiere('mam1', '#6a4128', '#8e5c3a', 3.5)
    fonce = matiere('mam2', '#4a2d1e', '#66412b', 3.5)
    tapis = matiere('rouge', '#8e1f1f', '#c03428', 3)
    bois = matiere('bois', '#5a3a22', '#7d5532', 5)
    rng = hasard(4)
    k = K(-0.12, 0.1, -36, 1.15)
    for x, y in ((0.42, 0.3), (0.48, -0.32), (-0.58, 0.3), (-0.54, -0.32)):
        k.tour((x, y, 0), [(0.25, 0), (0.24, 0.1), (0.21, 0.3), (0.26, 0.75)], fonce, 16)
        for i in (-1, 0, 1):
            k.boule((x + 0.21 * math.cos(0.7 * i), y + 0.21 * math.sin(0.7 * i), 0.06), (0.06, 0.07, 0.06), ivoire())
    k.boule((-0.18, 0, 1.12), (0.88, 0.55, 0.6), poil, 0.1, 2, ry=9)
    k.boule((0.32, 0, 1.36), (0.48, 0.48, 0.5), poil, 0.1, 5)
    for i in range(34):  # la toison, en longues mèches
        a = TAU * i / 34 + rng.uniform(-0.05, 0.05)
        x, y = -0.12 + 0.84 * math.cos(a), 0.52 * math.sin(a)
        k.baton((x * 0.96, y * 0.96, 1.02 + rng.uniform(-0.05, 0.08)), (x * 1.0, y * 1.03, 0.42 + rng.uniform(-0.08, 0.1)), 0.13, 0.01, (poil, fonce)[i % 2], 7)
    k.courbe([(-1.0, 0, 1.2), (-1.15, 0, 0.95), (-1.12, 0, 0.7)], (0.05, 0.03), fonce)
    # Le tapis de selle, bordé d'or, et le fanion
    for s in (-1, 1):
        g = []
        for i in range(7):
            a = R(15 * i)
            g.append((0.58 * math.sin(a) * s, 1.12 + 0.68 * math.cos(a)))
        g.append((0.61 * s, 0.86))
        for (x0, x1, mat, d) in ((-0.62, 0.0, tapis, 0.0), (-0.66, -0.58, or_(), 0.015), (-0.04, 0.04, or_(), 0.015)):
            sm = [(x, y * (1 + d), z + d - 0.1 * x) for x in (x0, x1) for y, z in g]
            n = len(g)
            k.nappe(sm, [(i, i + 1, i + 1 + n, i + n) for i in range(n - 1)], mat, 0.05, True)
        k.boite((-0.31, 0.62 * s, 0.84), (0.7, 0.05, 0.08), or_(), 0.02)
    k.baton((-0.5, 0, 1.75), (-0.55, 0, 2.75), 0.035, 0.03, bois, 7)
    k.nappe([(-0.55, 0, 2.72), (-0.55, 0, 2.3), (-0.9, -0.1, 2.36), (-1.2, 0.02, 2.44), (-0.95, -0.08, 2.52), (-1.22, 0, 2.66)], [(0, 1, 2, 3, 4, 5)], tapis, 0.03)
    # La tête, haute et bombée
    k.boule((0.86, 0, 1.52), (0.38, 0.38, 0.46), poil, 0.05, 3)
    k.boule((0.8, 0, 1.92), (0.25, 0.26, 0.2), fonce, 0.2, 6)
    for i in range(7):
        k.baton((0.86 + 0.06 * (i % 2), 0.09 * (i - 3), 1.95), (1.14, 0.1 * (i - 3), 1.72), 0.08, 0.006, fonce, 6)
    trompe = [(1.12, 0, 1.46), (1.3, 0, 1.15), (1.32, -0.02, 0.8), (1.36, -0.06, 0.5), (1.55, -0.12, 0.36), (1.68, -0.14, 0.5)]
    k.courbe(trompe, (0.2, 0.075), poil, 4)
    for s in (-1, 1):
        k.boule((0.62, 0.5 * s, 1.4), (0.24, 0.07, 0.34), fonce, rz=-28 * s, rx=14 * s)
        k.oeil((1.14, 0.25 * s, 1.6), 0.055, jaune(), (1, 0.4 * s, 0))
        k.courbe([(1.05, 0.2 * s, 1.22), (1.3, 0.38 * s, 0.86), (1.66, 0.46 * s, 0.74), (1.98, 0.36 * s, 0.98), (2.02, 0.16 * s, 1.3)], (0.105, 0.012), ivoire(), 5)
    return cadre(4.9, 1.28, 110)


def scorpion():
    """Un scorpion géant : deux grosses pinces, une queue dressée, un dard qui luit."""
    cara = matiere('scor', '#7a3a22', '#b0603a', 3)
    fonce = matiere('scor2', '#4c2318', '#6e3826', 3)
    venin = matiere('venin', '#9be03a', '#d0ff70', 3, lueur=0.9)
    k = K(0, 0.15, 14, 1.1)
    for i in range(5):  # le dos, en plaques
        t = i / 4
        k.boule((0, 0.75 - 0.95 * t, 0.46), (0.34 + 0.13 * math.sin(math.pi * (0.25 + 0.6 * t)), 0.24, 0.25), cara if i % 2 else fonce)
    k.boule((0, -0.38, 0.46), (0.42, 0.32, 0.25), cara)
    for s in (-1, 1):
        k.boule((0.1 * s, -0.6, 0.64), 0.06, venin)
        k.boule((0.24 * s, -0.55, 0.6), 0.038, venin)
        k.baton((0.1 * s, -0.62, 0.42), (0.05 * s, -0.8, 0.3), 0.075, 0.02, fonce, 8)
        for a, l in ((-22, 1.0), (4, 1.1), (30, 1.12), (54, 1.05)):  # les pattes
            c, d = math.cos(R(a)) * s, math.sin(R(a))
            k.tube([(0.3 * c, 0.15 + 0.35 * d, 0.45), (0.68 * l * c, 0.15 + 0.75 * l * d, 0.72), (1.0 * l * c, 0.15 + 1.1 * l * d, 0.02)], (0.085, 0.075, 0.012), fonce, 8)
        # La pince
        k.tube([(0.3 * s, -0.5, 0.46), (0.72 * s, -0.66, 0.6), (0.78 * s, -1.0, 0.52)], (0.11, 0.12, 0.13), cara)
        t = k.ici(0.8 * s, -1.05, 0.56, R(12 * s), R(16))
        t.boule((0, -0.12, 0), (0.29, 0.32, 0.22), cara)
        t.courbe([(0.16 * s, -0.25, 0), (0.42 * s, -0.55, 0.03), (0.3 * s, -0.9, 0.03), (0.08 * s, -1.02, 0.03)], (0.15, 0.012), cara, 4)
        t.courbe([(-0.15 * s, -0.25, 0), (-0.28 * s, -0.5, 0.03), (-0.2 * s, -0.78, 0.03), (-0.06 * s, -0.88, 0.03)], (0.12, 0.012), fonce, 4)
    # La queue, en anneaux, au-dessus du corps
    q = [(0, 0.95, 0.5), (0, 1.3, 0.72), (0, 1.48, 1.08), (0, 1.42, 1.46), (0, 1.14, 1.76), (0, 0.76, 1.86)]
    for i, p in enumerate(q):
        r = 0.23 - 0.018 * i
        k.boule(p, (r, r * 1.05, r), fonce if i % 2 else cara)
        if i:
            k.baton(q[i - 1], p, r * 0.75, r * 0.7, fonce)
    k.boule((0, 0.45, 1.86), (0.17, 0.22, 0.17), cara)
    k.courbe([(0, 0.3, 1.86), (0, 0.06, 1.8), (0, -0.04, 1.55)], (0.11, 0.008), venin, 4)
    p = k.P((0, -0.3, 1.6))
    lampe(p.x, p.y, p.z, 12, (0.6, 1, 0.25))
    return cadre(4.5, 0.8, 94)


def vampire():
    """Un seigneur vampire : une grande cape au col dressé, un visage pâle, un médaillon."""
    cape = matiere('cape', '#1f1a2a', '#363046', 2.5)
    doublure = matiere('doublure', '#8e1426', '#c4283c', 2.5)
    habit = matiere('habit', '#3a2f4a', '#54466a', 3)
    peau = matiere('pale', '#c9c4d2', '#e6e2ea', 3)
    k = K(0, 0, 6, 1.25)
    for s in (-1, 1):
        k.tube([(0.11 * s, 0, 0.62), (0.13 * s, -0.02, 0.3), (0.14 * s, 0, 0.08)], (0.12, 0.085), habit)
        k.boule((0.15 * s, -0.08, 0.06), (0.09, 0.17, 0.065), noir())
    k.tour((0, 0, 0.55), [(0.2, 0), (0.19, 0.15), (0.27, 0.48), (0.24, 0.62), (0.1, 0.7)], habit, 20)
    k.plaque((0, -0.29, 0.68), [(-0.06, 0), (0.06, 0), (0.12, 0.5), (-0.12, 0.5)], 0.08, matiere('jabot', '#d8d4e0', '#f0ecf4', 3))
    k.boule((0, -0.3, 1.1), 0.065, or_())
    k.boule((0, -0.35, 1.1), 0.036, rouge_vif())
    k.tour((0, 0, 0.62), [(0.215, 0), (0.215, 0.07)], or_(), 20)
    # La cape : ouverte, tenue par les bras écartés ; doublure rouge vers nous, dehors sombre
    n = 24
    for mat, dy in ((doublure, 0.0), (cape, 0.05)):
        s, f = [], []
        for j in range(7):
            t = j / 6
            for i in range(n + 1):
                u = 2 * i / n - 1
                large = 0.34 + 0.72 * math.sin(math.pi * min(1, t * 0.95 + 0.12) * 0.62)
                z = 1.24 - 1.2 * t + 0.2 * abs(u) ** 1.5 * math.sin(math.pi * t) + (0.12 * abs(math.sin(4 * math.pi * u)) if j == 6 else 0)
                y = 0.24 - 0.3 * u * u * (0.5 + 0.5 * t) + 0.05 * math.cos(9 * math.pi * u) * t + dy
                s.append((u * large, y, z))
        for j in range(6):
            for i in range(n):
                a = j * (n + 1) + i
                f.append((a, a + 1, a + n + 2, a + n + 1))
        k.nappe(s, f, mat, 0.03, True)
    for s in (-1, 1):  # le col
        for mat, d in ((doublure, 0.0), (cape, 0.045)):
            k.nappe([(0.1 * s, 0.2 + d, 1.16), (0.3 * s, 0.0 + d, 1.14), (0.5 * s, 0.05 + d, 1.72), (0.22 * s, 0.25 + d, 1.5)], [(0, 1, 2, 3)], mat, 0.035)
        k.tube([(0.24 * s, 0, 1.12), (0.52 * s, -0.08, 0.98), (0.78 * s, -0.2, 1.1)], (0.1, 0.07), habit)
        k.boule((0.81 * s, -0.22, 1.12), 0.075, peau)
        for i in (-1, 0, 1):
            k.baton((0.83 * s, -0.24, 1.13 + 0.03 * i), (0.98 * s, -0.3, 1.2 + 0.08 * i), 0.028, 0.006, peau, 6)
    # La tête : cheveux noirs en pointe sur le front
    k.boule((0, -0.04, 1.5), (0.24, 0.23, 0.28), peau)
    k.boule((0, 0.04, 1.6), (0.265, 0.25, 0.25), noir())
    k.plaque((0, -0.27, 1.68), [(-0.2, 0.06), (-0.1, -0.02), (0, -0.12), (0.1, -0.02), (0.2, 0.06), (0, 0.1)], 0.1, noir())
    for s in (-1, 1):
        k.boule((0.09 * s, -0.25, 1.51), (0.05, 0.025, 0.035), rouge_vif())
        k.baton((0.03 * s, -0.275, 1.55), (0.17 * s, -0.235, 1.62), 0.02, 0.016, noir(), 6)
        k.baton((0.22 * s, 0, 1.5), (0.34 * s, 0.05, 1.7), 0.06, 0.005, peau, 7)
        k.baton((0.045 * s, -0.255, 1.375), (0.045 * s, -0.27, 1.29), 0.02, 0.003, ivoire(), 6)
    k.boite((0, -0.25, 1.37), (0.13, 0.03, 0.02), doublure, 0)
    k.baton((0, -0.26, 1.52), (0, -0.3, 1.43), 0.02, 0.032, peau, 7)
    return cadre(3.5, 0.98, 88)


# --- Le palier V ---


def behemoth():
    """Un béhémoth : une montagne d'écailles, des plaques sur le dos, de la lave sous la peau."""
    ec = matiere('beh1', '#3f5148', '#5f776a', 2.5)
    ventre = matiere('beh2', '#9a8a62', '#bba97c', 3)
    fonce = matiere('beh3', '#2a352f', '#405046', 2.5)
    lave = matiere('lave', '#ff6a1a', '#ffb040', 3, lueur=1.4)
    os_ = ivoire()
    k = K(-0.1, 0.1, -34, 1.1)
    k.courbe([(-0.8, 0, 0.95), (-1.3, 0.05, 0.7), (-1.65, 0.0, 0.4), (-1.95, -0.2, 0.35)], (0.4, 0.05), ec, 4)
    for x, y, a in ((-0.5, 0.42, 0.0), (-0.42, -0.45, 0.02)):  # les cuisses
        k.boule((x, y, 0.72), (0.4, 0.27, 0.44), ec)
        k.tube([(x, y, 0.55), (x - 0.12, y, 0.32), (x + 0.02, y, 0.1)], (0.24, 0.18), ec)
        k.boule((x + 0.12, y, 0.09), (0.28, 0.2, 0.11), fonce)
        for i in (-1, 0, 1):
            k.baton((x + 0.32, y + 0.1 * i, 0.09), (x + 0.5, y + 0.12 * i, 0.02), 0.055, 0.008, os_, 7)
    k.boule((-0.25, 0, 1.12), (0.86, 0.56, 0.58), ec, 0.06, 4, ry=-12)
    k.boule((0.36, 0, 1.38), (0.6, 0.56, 0.58), ec, 0.06, 6)
    k.boule((0.12, 0, 0.92), (0.72, 0.42, 0.42), ventre)
    for s in (-1, 1):  # les bras, énormes
        x, y = 0.55, 0.52 * s
        k.boule((x, y, 1.38), (0.34, 0.27, 0.34), ec)
        k.tube([(x, y, 1.35), (x + 0.12, y * 1.25, 0.85), (x + 0.3, y * 1.15, 0.2)], (0.27, 0.22, 0.24), ec)
        k.boule((x + 0.36, y * 1.15, 0.14), (0.28, 0.24, 0.16), fonce)
        for i in (-1, 0, 1):
            k.baton((x + 0.55, y * 1.15 + 0.12 * i, 0.12), (x + 0.76, y * 1.15 + 0.14 * i, 0.02), 0.06, 0.008, os_, 7)
        k.baton((x - 0.05, y * 1.2, 1.55), (x - 0.18, y * 1.75, 1.85), 0.12, 0.008, os_, 8)
    # Les plaques du dos
    for i in range(7):
        x = 0.62 - 0.3 * i
        z = (1.9, 1.95, 1.86, 1.7, 1.42, 1.08, 0.8)[i]
        h = (0.36, 0.5, 0.56, 0.5, 0.4, 0.3, 0.2)[i]
        k.plaque((x, -0.04, z - 0.12), [(-0.19, 0), (0.19, 0), (0.06, h * 0.7), (-0.12, h), (-0.2, h * 0.5)], 0.09, fonce, biseau=0.02)
        k.boule((x, -0.1, z - 0.04), (0.12, 0.07, 0.06), lave)
    # La tête, cornue, la gueule ouverte sur la braise
    t = k.ici(1.02, 0, 1.62, 0, 0, R(10))
    t.boule((0, 0, 0), (0.36, 0.34, 0.3), ec)
    t.baton((0.12, 0, 0.02), (0.62, 0, -0.02), 0.27, 0.19, ec, 14)
    t.boule((0.62, 0, -0.02), (0.17, 0.19, 0.17), ec)
    t.boule((0.3, 0, -0.2), (0.32, 0.18, 0.09), lave)
    t.baton((0.02, 0, -0.26), (0.52, 0, -0.42), 0.22, 0.13, fonce, 14)
    for s in (-1, 1):
        t.oeil((0.27, 0.235 * s, 0.13), 0.06, lave, (0.5, s, 0))
        t.baton((0.12, 0.2 * s, 0.26), (0.42, 0.21 * s, 0.17), 0.075, 0.05, fonce, 8)
        t.courbe([(-0.1, 0.2 * s, 0.18), (-0.15, 0.48 * s, 0.38), (0.12, 0.6 * s, 0.6), (0.36, 0.54 * s, 0.66)], (0.115, 0.01), os_, 4)
        t.boule((0.74, 0.08 * s, 0.06), 0.03, noir())
        for i in range(4):
            t.baton((0.3 + 0.11 * i, 0.17 * s, -0.13), (0.31 + 0.11 * i, 0.17 * s, -0.27), 0.034, 0.004, os_, 6)
            t.baton((0.24 + 0.1 * i, 0.14 * s, -0.31 - 0.02 * i), (0.25 + 0.1 * i, 0.15 * s, -0.18 - 0.02 * i), 0.03, 0.004, os_, 6)
    t.baton((0.52, 0, 0.13), (0.62, 0, 0.42), 0.09, 0.008, os_, 8)
    p = k.P((1.5, -0.3, 1.2))
    lampe(p.x, p.y, p.z, 14, (1, 0.4, 0.1))
    return cadre(5.0, 1.15, 118)


def chimere():
    """Une chimère : un lion, une chèvre qui lui pousse sur le dos, un serpent en guise de queue."""
    lion = matiere('lion', '#b87a34', '#dca050', 3)
    criniere = matiere('crin2', '#7a3318', '#a84c22', 4)
    clair = matiere('lion2', '#e0bc84', '#f2d6a4', 3)
    chevre = matiere('chevre', '#8f8a90', '#b4b0b4', 4)
    serp = matiere('serp', '#3f7a3a', '#62a850', 3)
    k = K(-0.05, 0.05, -34, 1.15)
    k.pattes(lion, clair, ((0.42, 0.24, 0.06), (0.5, -0.26, 0.1), (-0.52, 0.24, -0.02), (-0.48, -0.26, 0.02)), (0.19, 0.12), 0.68, (0.17, 0.14, 0.09), griffes=ivoire())
    k.boule((-0.12, 0, 0.88), (0.74, 0.38, 0.4), lion, 0.06, 3)
    k.boule((-0.5, 0, 0.86), (0.36, 0.37, 0.38), lion)
    # La crinière : des mèches en couronne, sur deux rangs
    k.boule((0.55, 0, 1.12), (0.4, 0.46, 0.48), criniere, 0.1, 2)
    for r, n, x, l in ((0.42, 17, 0.62, 0.34), (0.3, 13, 0.76, 0.28)):
        for i in range(n):
            a = TAU * i / n
            c, d = math.cos(a), math.sin(a)
            k.baton((x, r * c, 1.14 + r * d), (x - 0.12, (r + l) * c, 1.14 + (r + l) * d - 0.05), 0.12, 0.008, criniere, 6)
    # La tête du lion
    k.boule((0.88, 0, 1.16), (0.3, 0.29, 0.29), lion)
    k.boule((1.13, 0, 1.06), (0.18, 0.2, 0.14), clair)
    k.boule((1.08, 0, 0.94), (0.16, 0.15, 0.09), clair)
    k.baton((1.0, 0, 1.24), (1.24, 0, 1.15), 0.09, 0.08, lion, 10)
    k.boule((1.29, 0, 1.15), (0.05, 0.085, 0.055), noir())
    for s in (-1, 1):
        k.oeil((1.1, 0.15 * s, 1.27), 0.055, jaune(), (1, 0.2 * s, 0))
        k.baton((1.12, 0.05 * s, 1.33), (1.05, 0.25 * s, 1.41), 0.045, 0.035, criniere, 7)
        k.boule((0.8, 0.26 * s, 1.44), (0.06, 0.1, 0.11), lion)
        k.baton((1.21, 0.08 * s, 1.0), (1.22, 0.08 * s, 0.85), 0.032, 0.004, ivoire(), 6)
    # La chèvre
    k.courbe([(-0.2, 0, 1.1), (-0.22, 0, 1.5), (-0.1, 0, 1.78)], (0.24, 0.16), chevre, 4)
    t = k.ici(-0.02, 0, 1.9, R(-18), 0, R(16))
    t.boule((0, 0, 0), (0.21, 0.18, 0.19), chevre)
    t.baton((0.06, 0, -0.01), (0.4, 0, -0.06), 0.155, 0.095, chevre, 12)
    t.boule((0.4, 0, -0.06), 0.097, matiere('chevre2', '#cfc6c4', '#e6dedc', 3))
    t.baton((0.3, 0, -0.13), (0.28, 0, -0.42), 0.075, 0.006, matiere('chevre2', '#cfc6c4', '#e6dedc', 3), 7)
    for s in (-1, 1):
        t.oeil((0.13, 0.145 * s, 0.07), 0.05, jaune(), (0.6, s, 0))
        t.courbe([(-0.02, 0.09 * s, 0.14), (-0.12, 0.16 * s, 0.44), (-0.38, 0.24 * s, 0.52), (-0.52, 0.28 * s, 0.32)], (0.08, 0.01), matiere('corneC', '#4a4038', '#6b5e50', 5), 4)
        t.baton((-0.06, 0.15 * s, 0.03), (-0.14, 0.42 * s, -0.04), 0.07, 0.01, chevre, 7)
    # Le serpent
    s = k.courbe([(-0.8, 0, 0.95), (-1.15, 0, 0.95), (-1.35, -0.02, 1.25), (-1.12, -0.08, 1.55), (-1.22, -0.12, 1.88), (-1.0, -0.2, 2.02)], (0.12, 0.085), serp, 5)
    t = k.ici(-0.95, -0.22, 2.02, R(-12), 0, R(14))
    t.boule((0.06, 0, 0), (0.2, 0.15, 0.1), serp)
    for q in (-1, 1):
        t.boule((0.14, 0.1 * q, 0.06), 0.04, rouge_vif())
        t.baton((0.22, 0, -0.02), (0.44, 0.05 * q, -0.05), 0.014, 0.006, matiere('rouge', '#8e1f1f', '#c03428', 3), 5)
    return cadre(4.5, 1.15, 108)


def demon():
    """Un démon des abîmes : des cornes, des ailes, une épée de feu."""
    peau = matiere('dem1', '#8a1f24', '#bc3a34', 2.8)
    fonce = matiere('dem2', '#4a141c', '#6b222a', 2.8)
    aile = matiere('dem3', '#3a1a2c', '#5c2a40', 2.5)
    fer = matiere('ferNoir', '#2d2e38', '#4c4e5c', 3, rugosite=0.5)
    corne = matiere('corneD', '#2a2228', '#4a3e44', 4)
    feu = matiere('feu1', '#ef5a14', '#ff8420', 3, lueur=1.3)
    vif = matiere('feu2', '#ffc030', '#ffe070', 3, lueur=1.6)
    k = K(0.05, 0, 8, 1.2)
    for s in (-1, 1):  # des pattes de bouc
        k.tube([(0.18 * s, 0.02, 0.8), (0.3 * s, -0.12, 0.52), (0.28 * s, 0.1, 0.26), (0.3 * s, -0.02, 0.08)], (0.21, 0.17, 0.1, 0.1), fonce)
        k.tour((0.3 * s, -0.05, 0), [(0.15, 0), (0.1, 0.16)], noir(), 12)
    k.tour((0, 0, 0.6), [(0.36, 0), (0.27, 0.26)], fer, 24, lambda a, i: 1 + (0.13 * math.sin(7 * a) if i == 0 else 0))
    k.boule((0, 0.02, 0.98), (0.31, 0.25, 0.3), peau)
    k.boule((0, 0, 1.24), (0.46, 0.31, 0.3), peau)
    for s in (-1, 1):
        k.boule((0.16 * s, -0.2, 1.26), (0.19, 0.12, 0.15), peau)
        k.boule((0.09 * s, -0.215, 0.98), (0.085, 0.05, 0.07), peau)
        k.boule((0.52 * s, 0, 1.36), (0.22, 0.22, 0.19), fer)
        k.baton((0.56 * s, 0, 1.46), (0.72 * s, 0, 1.76), 0.08, 0.006, corne, 8)
        k.aile_peau((0.2 * s, 0.22, 1.3), (0.72 * s, 0.4, 1.78), (1.08 * s, 0.42, 2.32), [(1.95 * s, 0.4, 2.0), (1.88 * s, 0.4, 1.2), (1.35 * s, 0.38, 0.72)], (0.3 * s, 0.3, 0.75), fonce, aile, 0.1)
        k.baton((1.08 * s, 0.42, 2.32), (1.14 * s, 0.36, 2.58), 0.055, 0.005, corne, 7)
    k.plaque((0, -0.32, 1.32), [(-0.05, 0.06), (0.05, 0.06), (0.07, -0.05), (0, -0.16), (-0.07, -0.05)], 0.04, feu)
    k.tube([(0.5, 0, 1.3), (0.74, -0.08, 0.98), (0.72, -0.32, 0.76)], (0.15, 0.12, 0.13), peau)
    k.boule((0.72, -0.36, 0.72), 0.14, peau)
    for i in (-1, 0, 1):
        k.baton((0.72 + 0.07 * i, -0.46, 0.7), (0.73 + 0.09 * i, -0.54, 0.54), 0.04, 0.005, corne, 6)
    k.tube([(-0.5, 0, 1.3), (-0.78, -0.12, 1.02), (-0.8, -0.38, 1.22)], (0.15, 0.12, 0.12), peau)
    k.boule((-0.8, -0.42, 1.24), 0.13, peau)
    # L'épée : une lame sombre, enveloppée de flammes
    e = k.ici(-0.8, -0.46, 1.24, 0, 0, R(-12))
    e.baton((0, 0, -0.24), (0, 0, 0.14), 0.045, 0.045, fer, 8)
    e.boule((0, 0, -0.27), 0.07, or_())
    e.boite((0, 0, 0.13), (0.42, 0.1, 0.08), or_(), 0.02)
    e.plaque((0, 0.02, 0.2), [(-0.1, 0), (0.1, 0), (0.13, 0.25), (0.09, 0.4), (0.14, 0.6), (0.08, 0.8), (0, 1.16), (-0.08, 0.8), (-0.14, 0.6), (-0.09, 0.4), (-0.13, 0.25)], 0.05, feu)
    e.plaque((0, -0.01, 0.2), [(-0.045, 0), (0.045, 0), (0.05, 0.6), (0, 0.95), (-0.05, 0.6)], 0.04, vif)
    q = e.P((0, -0.4, 0.8))
    lampe(q.x, q.y, q.z, 34, (1, 0.42, 0.1))
    # La tête
    k.boule((0, -0.12, 1.66), (0.24, 0.24, 0.26), peau)
    k.boule((0, -0.25, 1.52), (0.15, 0.13, 0.11), peau)
    k.baton((0, -0.28, 1.45), (0, -0.34, 1.28), 0.07, 0.006, corne, 8)
    k.plaque((0, -0.385, 1.54), [(-0.11, 0.03), (0, -0.01), (0.11, 0.03), (0, 0.02)], 0.03, vif)
    for s in (-1, 1):
        k.boule((0.095 * s, -0.33, 1.7), (0.058, 0.03, 0.036), vif)
        k.baton((0.03 * s, -0.355, 1.73), (0.2 * s, -0.29, 1.82), 0.04, 0.032, fonce, 7)
        k.courbe([(0.16 * s, -0.08, 1.8), (0.4 * s, -0.08, 1.95), (0.46 * s, -0.12, 2.2), (0.32 * s, -0.18, 2.4)], (0.095, 0.008), corne, 5)
        k.baton((0.22 * s, -0.08, 1.64), (0.42 * s, 0, 1.76), 0.07, 0.006, peau, 7)
    k.courbe([(0, 0.25, 0.75), (0.5, 0.45, 0.42), (0.95, 0.2, 0.4), (1.12, 0.0, 0.7)], (0.09, 0.03), peau, 5)
    k.plaque((1.13, -0.02, 0.66), [(-0.05, 0), (0.05, 0), (0.15, 0.1), (0, 0.32), (-0.15, 0.1)], 0.05, fonce, (0, 0, 18))
    return cadre(4.8, 1.38, 112)


TOUS = 'loup gobelin squelette chaman troll sanglier vouivre ours araignee spectre golem harpie liche mammouth scorpion vampire behemoth chimere demon'.split()

if __name__ == '__main__':
    import traceback

    noms = sys.argv[sys.argv.index('--') + 1 :]
    pixels, ech = int(os.environ.get('PIXELS', 1024)), int(os.environ.get('ECH', 96))
    for nom in noms:
        vider()
        try:
            # loup@m3/8 : la troisième des huit images de la marche ; loup@r… : au repos ; d et e : les mêmes, de dos
            nom, _, image = nom.partition('@')
            if image:
                i, n = map(int, image[1:].split('/'))
                reglage = globals()[nom](i / n, image[0] in 'md', image[0] in 'de')
                nom = f'{nom}_{image[0]}{i}'
            else:
                reglage = globals()[nom]()
            rendre(os.path.abspath(os.path.join(M.SORTIE, 'carte', f'b_{nom}.png')), pixels=pixels, echantillons=ech, **reglage)
        except Exception:
            traceback.print_exc()
