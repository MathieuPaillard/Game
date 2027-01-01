"""Les 12 troupes au rang I, et l'armée du joueur telle que la grande carte la montre.

  blender -b --factory-startup -P scripts/troupes.py -- guerrier archer armee
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bandes import *  # noqa: E402,F403
from bandes import K, M, R, TAU  # noqa: E402


def acier():
    return matiere('acier', '#6c778c', '#a4afc2', 3, rugosite=0.4)


def bleu():
    return matiere('bleu', '#25468c', '#3a68bc', 3)


def bois():
    return matiere('bois', '#5a3a22', '#7d5532', 5)


def cuir():
    return matiere('cuirB', '#5a3a26', '#7c5438', 4)


PEAUX = dict(humain=('#d49a70', '#eab890'), elfe=('#e2b896', '#f4d4b6'), nain=('#cf8f68', '#e6ac84'), orc=('#5d8a44', '#7fae5c'))


def pas(marche, s):
    """Un pied qui marche : de combien il est en avant, et de combien il se lève (les deux pieds se relaient)."""
    if marche is None:
        return 0.0, 0.0
    a = TAU * (marche + (0.5 if s > 0 else 0))
    return 0.2 * math.sin(a), 0.13 * max(0.0, math.cos(a))


SUIVI = {}  # ce que gestes.py doit retrouver : le personnage, sa monture, son arc


class Homme:
    """Un personnage trapu, tourné vers nous. `mains` : où sont la main gauche et la droite de l'image."""

    def __init__(self, k, race='humain', habit=None, manches=None, jambes=None, bottes=None, mains=((-0.5, -0.3, 0.8), (0.48, -0.26, 0.72)), robe=None, large=1.0, yeux='#2c4a6e'):
        self.k, self.race = k, race
        peau = self.peau = matiere('peau_' + race, *PEAUX[race], 3)
        habit = habit or bleu()
        manches = manches or habit
        nain, orc = race == 'nain', race == 'orc'
        w = self.w = large * (1.22 if nain else 1.18 if orc else 0.92 if race == 'elfe' else 1.0)
        self.b = b = -0.16 if nain else 0.06 if race == 'elfe' else 0.02 if orc else 0.0  # tout ce qui est au-dessus des jambes
        if robe:
            k.tour((0, 0, 0.01), [(0.43 * w, 0), (0.4 * w, 0.12), (0.29 * w, 0.52 + b), (0.24 * w, 0.72 + b)], robe, 30, lambda a, i: 1 + (0.06 * math.sin(9 * a) if i < 2 else 0))
        else:
            for s in (-1, 1):
                av, haut = pas(getattr(k, 'marche', None), s)
                k.tube([(0.14 * s * w, 0, 0.5 + b), (0.155 * s * w, -0.02 - 0.62 * av - 0.5 * haut, 0.3 + 0.5 * haut), (0.17 * s * w, -0.02 - av, 0.1 + haut)], (0.125 * w, 0.115 * w, 0.105 * w), jambes or cuir())
                k.boule((0.185 * s * w, -0.08 - av, 0.075 + haut), (0.12 * w, 0.19, 0.085), bottes or matiere('bottes', '#3b2719', '#54381f', 4))
        k.tour((0, 0, 0.38 + b), [(0.31 * w, 0), (0.27 * w, 0.18), (0.31 * w, 0.42), (0.27 * w, 0.58), (0.12, 0.68)], habit, 24, lambda a, i: 1 + (0.08 * math.sin(8 * a) if i == 0 else 0))
        self.manches, self.mains, self.pieces = manches, {-1: Vector(mains[0]), 1: Vector(mains[1])}, {}
        for s in (-1, 1):
            self.bras(s, mains[0 if s < 0 else 1])
        SUIVI['h'] = self
        # La tête
        t = self.t = 1.3 + b
        k.boule((0, -0.04, t), (0.29, 0.28, 0.29), peau)
        if nain or orc:
            k.boule((0, -0.12, t - 0.12), (0.25, 0.22, 0.17), peau)
        k.boule((0, -0.325, t - 0.045), (0.07, 0.06, 0.06) if nain else (0.045, 0.045, 0.05), peau)
        self.yeux(yeux)
        for s in (-1, 1):
            if race == 'elfe':
                k.baton((0.25 * s, 0, t), (0.52 * s, 0.05, t + 0.16), 0.08, 0.006, peau, 8)
            elif orc:
                k.baton((0.25 * s, 0, t + 0.02), (0.47 * s, 0.05, t + 0.08), 0.09, 0.008, peau, 8)
                k.baton((0.11 * s, -0.31, t - 0.17), (0.125 * s, -0.35, t - 0.02), 0.035, 0.005, ivoire(), 7)
            else:
                k.boule((0.285 * s, -0.02, t - 0.02), (0.045, 0.06, 0.075), peau)
        if race != 'nain':
            k.boite((0, -0.3, t - 0.16), (0.1, 0.03, 0.011), matiere('bouche', '#5c2a20', '#743a2c', 3), 0)

    def bras(self, s, m):
        """Le bras gauche (-1) ou droit (1) de l'image, jusqu'à la main en `m`. Rappelée, elle remplace le bras : voir gestes.py."""
        k, w, m = self.k, self.w, Vector(m)
        for ob in self.pieces.get(s, ()):
            bpy.data.objects.remove(ob)
        avant = set(bpy.context.scene.objects)
        ep = Vector((0.27 * s * w, 0, 0.92 + self.b))
        co = ep.lerp(m, 0.52) + Vector((0.09 * s, 0.05, -0.09))
        k.boule(tuple(ep), 0.125 * w, self.manches)
        k.tube([tuple(ep), tuple(co), tuple(m)], (0.11 * w, 0.085 * w), self.manches)
        k.boule(tuple(m), 0.095 * w, self.peau)
        self.pieces[s] = [ob for ob in bpy.context.scene.objects if ob not in avant]

    def yeux(self, couleur):
        blanc, iris = matiere('blanc', '#e8e6e0', '#ffffff', 3), matiere('iris' + couleur, couleur, couleur, 3)
        for s in (-1, 1):
            self.k.boule((0.115 * s, -0.285, self.t + 0.03), (0.06, 0.035, 0.068), blanc)
            self.k.boule((0.105 * s, -0.315, self.t + 0.025), (0.034, 0.02, 0.046), iris)

    def sourcils(self, mat, colere=0.03):
        for s in (-1, 1):
            self.k.baton((0.045 * s, -0.32, self.t + 0.115 - colere), (0.2 * s, -0.27, self.t + 0.125 + colere), 0.026, 0.02, mat, 7)

    def cheveux(self, mat, longs=False):
        k, t = self.k, self.t
        k.boule((0, 0.05, t + 0.07), (0.32, 0.3, 0.29), mat, 0.12, 3)
        for i in range(5):
            k.baton((0.11 * (i - 2), -0.2, t + 0.26), (0.13 * (i - 2) + 0.03, -0.32, t + 0.13), 0.075, 0.01, mat, 7)
        if longs:
            for s in (-1, 1):
                k.courbe([(0.25 * s, 0, t + 0.1), (0.31 * s, -0.05, t - 0.15), (0.25 * s, -0.14, t - 0.42)], (0.1, 0.02), mat, 4)
            k.boule((0, 0.18, t - 0.15), (0.29, 0.15, 0.36), mat)

    def barbe(self, mat, long=0.42, large=0.26, tresses=False):
        k, t = self.k, self.t
        ob = k.tour((0, -0.3 if self.race == 'nain' else -0.17, t - 0.1 - long), [(0.03, 0), (large * 0.6, long * 0.4), (large, long * 0.85), (large * 0.92, long * 1.05)], mat, 24, lambda a, i: 1 + 0.07 * math.sin(9 * a))
        for v in ob.data.vertices:
            v.co.y *= 0.62
        for s in (-1, 1):
            k.courbe([(0.02 * s, -0.36, t - 0.09), (0.13 * s, -0.36, t - 0.13), (0.25 * s, -0.3, t - 0.08)], (0.055, 0.015), mat, 4)
            if tresses:
                k.tube([(0.13 * s, -0.43, t - 0.35), (0.15 * s, -0.45, t - 0.58)], (0.06, 0.05), mat)
                k.boule((0.15 * s, -0.45, t - 0.6), 0.06, or_())

    def ceinture(self, mat=None, z=0.52):
        k = self.k
        k.tour((0, 0, z + self.b), [(0.295 * self.w, 0), (0.295 * self.w, 0.09)], mat or cuir(), 24)
        k.boite((0, -0.3 * self.w, z - 0.005 + self.b), (0.12, 0.05, 0.1), or_(), 0.015)

    def cape(self, mat, large=0.42, bas=0.08):
        k, b, w = self.k, self.b, self.w
        s, f, n = [], [], 10
        for j in range(5):
            t = j / 4
            for i in range(n + 1):
                u = 2 * i / n - 1
                s.append((u * w * (0.25 + (large - 0.25 + 0.06) * t), 0.13 + 0.17 * t - 0.12 * u * u + 0.03 * math.cos(4 * math.pi * u) * t, (1.05 + b) * (1 - t) + bas * t))
        for j in range(4):
            for i in range(n):
                a = j * (n + 1) + i
                f.append((a, a + 1, a + n + 2, a + n + 1))
        k.nappe(s, f, mat, 0.04, True)


def soleil_or(k, q, r, mat=None, rot=(0, 90, 0)):
    """Un soleil : l'emblème du royaume."""
    c = []
    for i in range(16):
        a = TAU * i / 16
        q_ = r if i % 2 == 0 else r * 0.52
        c.append((q_ * math.sin(a), q_ * math.cos(a)))
    k.plaque(q, c, 0.03, mat or or_(), rot)


def ecu(k, q, l, h, champ, bord, rz=0.0, embleme=True):
    """Un bouclier en amande, face à nous."""
    def forme(e):
        return [(-l * e, h * 0.42 * e), (-l * 0.55 * e, h * 0.5 * e), (0, h * 0.53 * e), (l * 0.55 * e, h * 0.5 * e), (l * e, h * 0.42 * e), (l * 0.96 * e, 0), (l * 0.62 * e, -h * 0.32 * e), (0, -h * 0.56 * e), (-l * 0.62 * e, -h * 0.32 * e), (-l * 0.96 * e, 0)]
    t = k.ici(*q, R(rz))
    t.plaque((0, 0, 0), forme(1), 0.07, bord, biseau=0.02)
    t.plaque((0, -0.03, 0), forme(0.83), 0.05, champ, biseau=0.01)
    if embleme:
        soleil_or(t, (0, -0.055, 0.03 * h), l * 0.55, rot=(0, 0, 0))


def lance(k, a, b, mat=None, fer=None, r=0.032):
    a, b = Vector(a), Vector(b)
    k.baton(a, b, r, r, mat or bois(), 8)
    d = (b - a).normalized()
    k.baton(b, b + d * 0.09, r * 1.2, 0.1, fer or acier(), 4)
    k.baton(b + d * 0.09, b + d * 0.36, 0.1, 0.004, fer or acier(), 4)


def casque(h, mat, nasal=True, bord=True, haut=0.0):
    k, t = h.k, h.t
    k.tour((0, 0, t + 0.06), [(0.325, 0), (0.325, 0.08), (0.27, 0.23 + haut * 0.4), (0.13, 0.33 + haut), (0.02, 0.37 + haut)], mat, 24)
    if bord:
        k.tour((0, 0, t + 0.05), [(0.34, 0), (0.34, 0.06)], or_() if bord == 'or' else mat, 24)
    if nasal:
        k.boite((0, -0.335, t - 0.06), (0.05, 0.035, 0.17), mat, 0.01)


# --- Les humains, et les troupes de tous ---


def pose_guerrier(k):
    h = Homme(k, mains=((-0.46, -0.22, 0.72), (0.46, -0.3, 0.74)))
    h.ceinture()
    k.tour((0, 0, 0.88), [(0.36, -0.06), (0.3, 0.08), (0.17, 0.16)], acier(), 24)
    casque(h, acier())
    h.sourcils(matiere('brun', '#4a2f1c', '#64422a', 4))
    lance(k, (-0.5, -0.25, 0.02), (-0.44, -0.24, 1.75))
    ecu(k, (0.4, -0.44, 0.68), 0.29, 0.78, bleu(), acier(), -8)


def guerrier():
    pose_guerrier(K(0.02, 0, 0, 1.2))
    return cadre(3.2, 1.02, 100)


def arc(k, main, tire, h=0.66, mat=None, r=0.042):
    main, tire = Vector(main), Vector(tire)
    x = 1 if tire.x > main.x else -1
    ht, bs = main + Vector((0.2 * x, 0, h)), main + Vector((0.2 * x, 0, -h))
    k.courbe([ht + Vector((0.06 * x, 0, 0.06)), ht, main + Vector((-0.02 * x, 0, h * 0.45)), main, main + Vector((-0.02 * x, 0, -h * 0.45)), bs, bs + Vector((0.06 * x, 0, -0.06))], [r * 0.5, r * 1.2, r * 0.5][:1] * 1 + [r], mat or bois(), 4)
    n = len(bpy.context.scene.objects)
    for q in (ht, bs):
        k.baton(q, tire, 0.01, 0.01, ivoire(), 5)
    k.baton(tire, main + Vector((-0.3 * x, 0, 0)), 0.018, 0.018, matiere('fleche', '#a88a5c', '#c8aa78', 4), 6)
    k.baton(main + Vector((-0.28 * x, 0, 0)), main + Vector((-0.46 * x, 0, 0)), 0.055, 0.004, acier(), 4)
    SUIVI['arc'] = dict(corde=list(bpy.context.scene.objects)[n : n + 2], fleche=list(bpy.context.scene.objects)[n + 2 :], bouts=(ht, bs), tire=tire)


def carquois(k, x, y, z, plume='#b03a30'):
    k.baton((x, y, z), (x + 0.12, y + 0.03, z + 0.55), 0.1, 0.115, cuir())
    for i in range(3):
        a = (x + 0.08 + 0.06 * i, y + 0.03, z + 0.52)
        k.baton(a, (a[0] + 0.04, a[1], z + 0.78), 0.016, 0.016, bois(), 6)
        k.boule((a[0] + 0.04, a[1], z + 0.78), (0.035, 0.03, 0.08), matiere('plume' + plume, plume, plume, 3))


def pose_archer(k):
    vert = matiere('ocreA', '#94602a', '#bf8440', 3)
    capuche = matiere('capuche', '#5c3a4a', '#7e5266', 3)
    h = Homme(k, habit=vert, manches=matiere('lin', '#b9a67e', '#d6c69e', 3), mains=((-0.62, -0.32, 0.92), (-0.04, -0.4, 0.95)))
    h.ceinture()
    carquois(k, 0.24, 0.2, 0.62)
    arc(k, (-0.62, -0.34, 0.92), (-0.06, -0.42, 0.95))
    h.cheveux(matiere('chatain', '#6b4426', '#8c5f38', 4))
    k.boule((0, 0.09, 1.36), (0.36, 0.32, 0.36), capuche)
    k.baton((0, 0.2, 1.52), (0.1, 0.52, 1.5), 0.2, 0.01, capuche)
    k.tour((0, 0.02, 0.88), [(0.36, 0), (0.29, 0.12), (0.17, 0.2)], capuche, 24, lambda a, i: 1 + (0.08 * math.sin(8 * a) if i == 0 else 0))


def archer():
    pose_archer(K(0.12, 0, 0, 1.2))
    return cadre(3.2, 1.0, 100)


def cheval(k, robe, crin, sabot=None):
    k.pattes(robe, sabot or noir(), ((0.42, 0.17, 0.04), (0.46, -0.18, 0.1), (-0.5, 0.17, -0.04), (-0.46, -0.18, 0.03)), (0.14, 0.075), 0.72, (0.1, 0.09, 0.08))
    k.boule((-0.04, 0, 0.94), (0.68, 0.31, 0.33), robe)
    k.boule((-0.45, 0, 0.97), (0.33, 0.32, 0.33), robe)
    k.boule((0.42, 0, 0.98), (0.3, 0.3, 0.34), robe)
    k.courbe([(0.45, 0, 1.08), (0.68, 0, 1.36), (0.8, 0, 1.62)], (0.27, 0.155), robe, 4)
    k.boule((0.83, 0, 1.66), (0.2, 0.17, 0.18), robe)
    k.baton((0.86, 0, 1.64), (1.18, 0, 1.4), 0.155, 0.1, robe, 12)
    k.boule((1.19, 0, 1.39), (0.11, 0.11, 0.1), matiere('naseau', '#6a5048', '#84685c', 3))
    for s in (-1, 1):
        k.baton((0.75, 0.1 * s, 1.78), (0.77, 0.13 * s, 2.0), 0.06, 0.006, robe, 7)
        k.boule((0.94, 0.135 * s, 1.67), (0.045, 0.03, 0.05), noir())
        k.boule((1.25, 0.055 * s, 1.42), (0.02, 0.02, 0.025), noir())
    for i in range(7):  # la crinière
        t = i / 6
        k.baton((0.4 + 0.36 * t, 0, 1.32 + 0.5 * t), (0.22 + 0.34 * t, 0.05 * (-1) ** i, 1.26 + 0.5 * t), 0.09, 0.02, crin, 7)
    k.courbe([(-0.72, 0, 1.12), (-0.95, 0, 1.05), (-1.02, 0, 0.72), (-0.98, 0, 0.42)], [0.06, 0.13][:1] + [0.02], crin, 4)


TAILLE = 1.2  # l'échelle de tous les personnages à pied
TAILLE_ORC = 1.32  # les orcs sont plus massifs


def en_selle(k, z, **kw):
    """Le cavalier : un personnage posé sur sa monture, tourné comme elle, un peu vers nous."""
    e = (TAILLE_ORC if kw.get('race') == 'orc' else TAILLE) / k.e  # l'homme garde la taille d'un fantassin, sur une monture un peu plus compacte ; ses hanches restent en selle
    c = k.ici(-0.08, 0, z + 0.5 * (1 - e), R(66), e=e)
    kw.setdefault('large', 0.95)
    SUIVI.update(monture=k, n=len(bpy.context.scene.objects))
    return c, Homme(c, **kw)


def cavalier():
    k = K(-0.08, 0.05, -34, 1.05)
    robe = matiere('alezan', '#7a4526', '#a0623a', 3)
    cheval(k, robe, matiere('crinC', '#33201a', '#4c3228', 4))
    k.boule((-0.08, 0, 1.16), (0.36, 0.34, 0.17), bleu())
    for s in (-1, 1):  # le tapis de selle
        k.nappe([(0.22, 0.28 * s, 1.2), (-0.4, 0.28 * s, 1.2), (-0.42, 0.36 * s, 0.78), (0.24, 0.36 * s, 0.78)], [(0, 1, 2, 3)], bleu(), 0.03)
        k.nappe([(0.24, 0.37 * s, 0.8), (-0.42, 0.37 * s, 0.8), (-0.42, 0.37 * s, 0.73), (0.24, 0.37 * s, 0.73)], [(0, 1, 2, 3)], or_(), 0.03)
        k.tube([(-0.02, 0.2 * s, 1.24), (0.14, 0.37 * s, 1.02), (0.06, 0.4 * s, 0.68)], (0.13, 0.09), cuir())
        k.boule((0.11, 0.41 * s, 0.63), (0.16, 0.09, 0.08), noir())
        k.baton((1.12, 0.09 * s, 1.46), (0.25, 0.14 * s, 1.48), 0.014, 0.014, cuir(), 5)
    c, h = en_selle(k, 0.82, mains=((-0.42, -0.2, 0.72), (0.3, -0.42, 0.72)))
    c.tour((0, 0, 0.88), [(0.36, -0.06), (0.3, 0.08), (0.17, 0.16)], acier(), 24)
    h.ceinture()
    casque(h, acier(), nasal=False)
    for i in range(5):
        c.baton((0, 0.02 + 0.05 * i, h.t + 0.4 - 0.02 * i), (0, 0.16 + 0.09 * i, h.t + 0.62 - 0.07 * i), 0.07, 0.01, matiere('rouge', '#8e1f1f', '#c03428', 3), 7)
    lance(c, (-0.5, 0.1, 0.05), (-0.42, -0.4, 2.0), r=0.036)
    c.nappe([(-0.425, -0.37, 1.94), (-0.44, -0.27, 1.6), (-0.7, 0.0, 1.68), (-0.95, 0.12, 1.66), (-0.72, 0.0, 1.78), (-0.98, 0.12, 1.92)], [(0, 1, 2, 3, 4, 5)], bleu(), 0.025)
    return cadre(4.3, 1.4, 128)


def mage():
    k = K(0.08, 0, 0, 1.2)
    robe = matiere('robeM', '#2a4a96', '#4270c8', 2.6)
    h = Homme(k, robe=robe, habit=robe, mains=((-0.52, -0.28, 0.86), (0.52, -0.34, 0.92)))
    h.ceinture(or_())
    gris = matiere('barbeG', '#b8bac4', '#e4e6ec', 4)
    h.barbe(gris, 0.5, 0.24)
    h.sourcils(gris, -0.01)
    k.tour((0, 0, 0.04), [(0.445, 0), (0.435, 0.06)], or_(), 30, lambda a, i: 1 + 0.06 * math.sin(9 * a))
    # Le chapeau pointu, plié au bout
    k.tour((0, 0.04, h.t + 0.2), [(0.52, -0.02), (0.54, 0.03), (0.32, 0.07)], robe, 32, lambda a, i: 1 + 0.05 * math.sin(3 * a))
    k.courbe([(0, 0.04, h.t + 0.22), (0, 0.06, h.t + 0.54), (0.09, 0.08, h.t + 0.82), (0.3, 0.08, h.t + 0.9)], (0.32, 0.03), robe, 4, 18)
    k.tour((0, 0.04, h.t + 0.25), [(0.335, 0), (0.31, 0.09)], or_(), 28)
    # Le bâton, et son orbe
    orbe = matiere('orbe', '#38a0ff', '#a0dcff', 3, lueur=1.2)
    k.baton((-0.58, -0.3, 0.0), (-0.54, -0.3, 1.5), 0.036, 0.045, bois(), 8)
    for s in (-1, 1):
        k.courbe([(-0.54, -0.3, 1.46), (-0.54 + 0.17 * s, -0.3, 1.62), (-0.54 + 0.11 * s, -0.3, 1.84)], (0.045, 0.012), bois(), 4, 7)
    k.boule((-0.54, -0.32, 1.7), 0.125, orbe)
    q = k.P((-0.54, -0.7, 1.7))
    lampe(q.x, q.y, q.z, 14, (0.35, 0.65, 1))
    for i in range(5):  # des étincelles au creux de la main
        a = TAU * i / 5
        k.boule((0.54 + 0.12 * math.cos(a), -0.42, 1.12 + 0.12 * math.sin(a)), 0.035, orbe)
    k.boule((0.54, -0.42, 1.12), 0.075, orbe)
    return cadre(3.6, 1.14, 110)


def paladin():
    k = K(0.02, 0, 0, 1.2)
    blanc = matiere('plate', '#a9b0c0', '#dde2ea', 3, rugosite=0.35)
    h = Homme(k, habit=blanc, manches=blanc, jambes=blanc, bottes=acier(), mains=((-0.52, -0.3, 0.74), (0.5, -0.3, 0.72)), large=1.14)
    h.cape(matiere('capeP', '#8e1f2a', '#bc3440', 3), 0.56)
    h.ceinture(or_())
    k.plaque((0, -0.355, 0.4), [(-0.13, 0.12), (0.13, 0.12), (0.1, -0.24), (0, -0.32), (-0.1, -0.24)], 0.04, matiere('blancT', '#d8d4e0', '#f4f0f8', 3))
    soleil_or(k, (0, -0.36, 0.78), 0.14, rot=(0, 0, 0))
    for s in (-1, 1):
        k.boule((0.38 * s, 0, 0.98), (0.2, 0.2, 0.15), blanc)
        k.tour((0.38 * s, 0, 0.9), [(0.205, 0), (0.205, 0.045)], or_(), 20)
    # Le heaume, fermé (ses ailes d'or viennent au rang IV)
    t = h.t
    k.tour((0, -0.02, t - 0.25), [(0.29, 0), (0.33, 0.1), (0.34, 0.36), (0.26, 0.55), (0.1, 0.64), (0.01, 0.655)], blanc, 26)
    k.boite((0, -0.345, t - 0.01), (0.44, 0.06, 0.06), noir(), 0.01)
    k.boite((0, -0.36, t - 0.22), (0.05, 0.05, 0.55), or_(), 0.015)
    for i in range(3):
        for s in (-1, 1):
            k.boule((0.1 * s, -0.33, t - 0.08 - 0.055 * i), (0.016, 0.02, 0.016), noir())
    # L'épée levée, et le grand écu
    e = k.ici(-0.52, -0.34, 0.74, 0, 0, R(-10))
    e.baton((0, 0, -0.16), (0, 0, 0.12), 0.035, 0.035, cuir(), 8)
    e.boule((0, 0, -0.19), 0.055, or_())
    e.boite((0, 0, 0.11), (0.36, 0.08, 0.07), or_(), 0.02)
    e.plaque((0, 0.015, 0.17), [(-0.075, 0), (0.075, 0), (0.07, 0.85), (0, 1.05), (-0.07, 0.85)], 0.045, matiere('lame', '#c4ccd8', '#f0f4fa', 3, rugosite=0.3), biseau=0.012)
    ecu(k, (0.46, -0.46, 0.68), 0.35, 0.98, matiere('blancT', '#d8d4e0', '#f4f0f8', 3), or_(), -8)
    return cadre(3.7, 1.12, 112)


def pretre():
    k = K(0.06, 0, 0, 1.2)
    robe, bande = matiere('robeP', '#c4b898', '#ece2c6', 2.6), matiere('bandeP', '#9a2f3a', '#c24a52', 3)
    h = Homme(k, robe=robe, habit=robe, mains=((-0.54, -0.28, 0.86), (0.36, -0.42, 0.78)))
    brun = matiere('brun', '#4a2f1c', '#64422a', 4)
    h.sourcils(brun, -0.015)
    k.tour((0, 0, 0.86), [(0.4, -0.04), (0.33, 0.09), (0.17, 0.2)], bande, 26)
    for s in (-1, 1):  # l'étole
        k.plaque((0.14 * s, -0.34, 0.3), [(-0.065, 0), (0.065, 0), (0.05, 0.62), (-0.05, 0.62)], 0.05, bande, (0, -9, 0))
        k.boite((0.14 * s, -0.4, 0.34), (0.1, 0.03, 0.05), or_(), 0)
    h.cheveux(brun)
    k.tour((0, 0.05, h.t + 0.24), [(0.3, 0), (0.27, 0.12), (0.12, 0.19), (0.01, 0.2)], bande, 24)  # la calotte
    k.boule((0, 0.05, h.t + 0.45), 0.045, or_())
    # Le bâton au cierge, et son halo
    flam = matiere('feu2', '#ffc030', '#ffe070', 3, lueur=1.6)
    k.baton((-0.6, -0.3, 0), (-0.57, -0.3, 1.42), 0.034, 0.034, or_(), 8)
    k.tour((-0.57, -0.3, 1.4), [(0.05, 0), (0.15, 0.06), (0.15, 0.1)], or_(), 16)
    k.baton((-0.57, -0.3, 1.48), (-0.57, -0.3, 1.76), 0.075, 0.07, matiere('cire', '#e8dfc8', '#fbf6e8', 3), 12)
    q = k.P((-0.57, -0.3, 1.77))
    flamme(q.x, q.y, q.z, 0.085, 0.34, flam, 0.02)
    lampe(q.x, q.y - 0.5, q.z + 0.1, 20, (1, 0.75, 0.35))
    # La lanterne, dans son autre main (le livre de prières vient au rang II)
    l = k.ici(0.4, -0.46, 0.34)
    l.courbe([(-0.1, 0, 0.3), (0, 0, 0.42), (0.1, 0, 0.3)], (0.02, 0.02), or_(), 5)
    l.tour((0, 0, 0.0), [(0.14, 0), (0.15, 0.05)], or_(), 14)
    l.tour((0, 0, 0.05), [(0.115, 0), (0.115, 0.2)], flam, 12)
    l.tour((0, 0, 0.24), [(0.155, 0), (0.12, 0.06), (0.02, 0.12)], or_(), 14)
    for i in range(4):
        a = R(45 + 90 * i)
        l.baton((0.125 * math.cos(a), 0.125 * math.sin(a), 0.04), (0.125 * math.cos(a), 0.125 * math.sin(a), 0.26), 0.022, 0.022, or_(), 6)
    return cadre(3.5, 1.08, 108)


# --- Les nains ---


def arbaletrier():
    k = K(0.02, 0, 0, TAILLE)
    habit = matiere('habitN', '#7a4a24', '#a06a38', 3)
    h = Homme(k, 'nain', habit=habit, manches=matiere('mailles', '#6a7080', '#8d94a4', 5), mains=((-0.18, -0.52, 0.66), (0.24, -0.44, 0.6)))
    roux = matiere('roux', '#a84c1c', '#d47030', 4)
    h.barbe(roux, 0.4, 0.28, True)
    h.sourcils(roux)
    k.tour((0, 0, 0.72), [(0.44, -0.05), (0.38, 0.08), (0.2, 0.18)], acier(), 24)
    casque(h, acier(), nasal=False, bord='or')
    for s in (-1, 1):
        k.courbe([(0.3 * s, 0, h.t + 0.16), (0.52 * s, 0, h.t + 0.2), (0.58 * s, -0.04, h.t + 0.46)], (0.08, 0.008), ivoire(), 4)
    # L'arbalète à manivelle, tenue devant lui
    a = k.ici(-0.02, -0.56, 0.7, R(-62), 0, R(-4))
    a.boite((0.05, 0, -0.05), (1.0, 0.13, 0.13), bois(), 0.03)
    a.boite((-0.3, 0, -0.12), (0.3, 0.12, 0.17), bois(), 0.03)
    a.courbe([(0.3, -0.56, 0.05), (0.46, -0.32, 0.05), (0.52, 0, 0.05), (0.46, 0.32, 0.05), (0.3, 0.56, 0.05)], [0.03, 0.045][1:] + [0.045], acier(), 4)
    for s in (-1, 1):
        a.baton((0.3, 0.56 * s, 0.05), (-0.05, 0, 0.09), 0.012, 0.012, ivoire(), 5)
    n = len(bpy.context.scene.objects)
    a.baton((-0.05, 0, 0.11), (0.72, 0, 0.11), 0.022, 0.022, matiere('fleche', '#a88a5c', '#c8aa78', 4), 6)
    a.baton((0.7, 0, 0.11), (0.86, 0, 0.11), 0.06, 0.004, acier(), 4)
    SUIVI['trait'] = (a, list(bpy.context.scene.objects)[n:])
    a.tour((-0.22, 0.09, 0.02), [(0.11, 0), (0.11, 0.05)], or_(), 10, rot=(0, -90, 0), lisse=False)
    a.baton((-0.22, 0.16, 0.02), (-0.34, 0.16, 0.12), 0.022, 0.022, acier(), 6)
    carquois(k, 0.3, 0.2, 0.42, '#d8a030')
    return cadre(3.1, 0.9, 102)


def runiste():
    k = K(0.04, 0, 0, TAILLE)
    robe = matiere('robeR', '#3f3a5c', '#5e5684', 2.6)
    rune = matiere('rune', '#38b8ff', '#90e4ff', 3, lueur=1.4)
    pierre = matiere('gol1', '#6f7078', '#92939a', 1.8)
    h = Homme(k, 'nain', robe=robe, habit=robe, mains=((-0.6, -0.26, 0.66), (0.42, -0.42, 0.62)))
    gris = matiere('barbeB', '#5c3a26', '#80563a', 4)
    h.barbe(gris, 0.62, 0.3, True)
    h.sourcils(gris, 0.0)
    k.tour((0, 0, 0.72), [(0.46, -0.06), (0.38, 0.08), (0.2, 0.18)], matiere('fourrure', '#7a6248', '#a08464', 5), 26, lambda a, i: 1 + (0.09 * math.sin(11 * a) if i == 0 else 0))
    k.boule((0, 0.05, h.t + 0.1), (0.33, 0.32, 0.27), robe)
    k.tour((0, 0, h.t + 0.1), [(0.335, 0), (0.335, 0.08)], or_(), 24)
    k.boite((0, -0.35, h.t + 0.08), (0.11, 0.04, 0.13), rune, 0.02)
    # Le burin, prêt à graver (le marteau vient au rang II)
    k.baton((-0.6, -0.42, 0.52), (-0.6, -0.27, 0.84), 0.045, 0.05, bois(), 8)
    k.baton((-0.6, -0.27, 0.84), (-0.6, -0.24, 0.92), 0.075, 0.075, acier(), 8)
    k.plaque((-0.6, -0.43, 0.5), [(-0.045, 0.03), (0.045, 0.03), (0.07, -0.22), (0, -0.3), (-0.07, -0.22)], 0.04, acier(), (0, -25, 0))
    # La stèle gravée
    s = k.ici(0.42, -0.52, 0.42, R(-10))
    s.plaque((0, 0, 0), [(-0.23, 0), (0.23, 0), (0.25, 0.42), (0.12, 0.58), (-0.12, 0.58), (-0.25, 0.42)], 0.11, pierre, biseau=0.025)
    for a, b in (((0, 0.1), (0, 0.46)), ((0, 0.46), (0.12, 0.34)), ((0, 0.3), (-0.12, 0.42)), ((0, 0.24), (0.12, 0.12))):
        s.baton((a[0], -0.02, a[1]), (b[0], -0.02, b[1]), 0.024, 0.024, rune, 6)
    q = s.P((0, -0.35, 0.3))
    lampe(q.x, q.y, q.z, 7, (0.35, 0.8, 1))
    return cadre(3.2, 0.92, 104)


# --- Les orcs ---


def grand_loup(k, p, c, f, hurle=0, oeil=None):
    """`hurle` : de combien il lève le museau, en degrés."""
    k.pattes(p, c, ((0.42, 0.21, 0.12), (0.48, -0.22, 0.04), (-0.52, 0.21, -0.06), (-0.48, -0.22, 0.04)), (0.17, 0.095), 0.7, (0.15, 0.11, 0.075), 0.06, griffes=ivoire())
    for y in (0.18, -0.19):
        k.boule((-0.5, y, 0.74), (0.24, 0.15, 0.3), p)
    k.boule((-0.12, 0, 0.88), (0.68, 0.31, 0.31), p, 0.12, 2)
    k.boule((0.34, 0, 0.92), (0.4, 0.34, 0.38), p, 0.15, 4)
    k.boule((0.5, 0, 0.8), (0.26, 0.24, 0.32), c, 0.3, 7)
    k.courbe([(-0.72, 0, 0.98), (-1.0, 0, 0.96), (-1.22, 0, 0.72)], (0.09, 0.17), p, 3)
    k.baton((-1.2, 0, 0.74), (-1.38, 0, 0.42), 0.17, 0.01, c, 10)
    for i in range(4):
        k.baton((0.58 - 0.09 * i, 0, 1.24), (0.4 - 0.1 * i, 0, 1.52 - 0.02 * i), 0.11, 0.006, f, 6)
    t = k.ici(0.62, 0, 1.0, 0, 0, R(-hurle)).ici(-0.62, 0, -1.0)  # la tête
    t.boule((0.82, 0, 1.12), (0.3, 0.29, 0.27), p)
    for s in (-1, 1):
        for d in (-0.12, 0.02):
            t.baton((0.82, 0.2 * s, 1.08), (0.62 + d, 0.42 * s, 0.9 + d), 0.11, 0.005, c, 6)
        t.baton((0.75, 0.15 * s, 1.28), (0.68, 0.23 * s, 1.62), 0.13, 0.008, p, 6)
        t.oeil((1.03, 0.15 * s, 1.2), 0.06, oeil or jaune(), (1, 0.4 * s, 0))
        t.baton((1.1, 0.06 * s, 1.25), (0.96, 0.23 * s, 1.34), 0.045, 0.04, f, 7)
        t.baton((1.28, 0.075 * s, 1.01), (1.29, 0.08 * s, 0.85), 0.03, 0.004, ivoire(), 6)
    t.baton((0.96, 0, 1.11), (1.36, 0, 1.05), 0.17, 0.1, c, 12)
    t.baton((0.96, 0, 0.98), (1.26, 0, 0.88), 0.115, 0.065, f, 10)
    t.boule((1.37, 0, 1.1), (0.062, 0.075, 0.058), noir())


def chevaucheur():
    k = K(-0.04, 0.05, -34, 1.08)
    grand_loup(k, matiere('pelN', '#3f3a40', '#5e5860', 4), matiere('pelN2', '#8a8078', '#aca298', 4), matiere('pelN3', '#2a262c', '#3e3a42', 4))
    rouge = matiere('rouge', '#8e1f1f', '#c03428', 3)
    k.boule((-0.1, 0, 1.12), (0.34, 0.33, 0.13), rouge)
    for s in (-1, 1):
        k.tube([(-0.04, 0.22 * s, 1.18), (0.12, 0.39 * s, 0.96), (0.04, 0.42 * s, 0.62)], (0.15, 0.1), cuir())
        k.boule((0.1, 0.43 * s, 0.57), (0.17, 0.1, 0.085), noir())
    c, h = en_selle(k, 0.72, race='orc', habit=cuir(), manches=matiere('peau_orc', *PEAUX['orc'], 3), mains=((-0.62, -0.14, 1.12), (0.34, -0.42, 0.72)), yeux='#a02a1a')
    h.sourcils(matiere('peau_orc', *PEAUX['orc'], 3), 0.045)
    crin = noir()
    for i in range(5):
        c.baton((0, -0.12 + 0.1 * i, h.t + 0.24), (0, -0.1 + 0.16 * i, h.t + 0.56 - 0.05 * i), 0.09, 0.015, crin, 7)
    for s in (-1, 1):
        c.boule((0.36 * s, 0, 0.98), (0.19, 0.19, 0.14), acier())
        c.baton((0.4 * s, 0, 1.06), (0.5 * s, 0, 1.3), 0.06, 0.006, ivoire(), 7)
    h.ceinture(rouge)
    # La hache, brandie
    a = c.ici(-0.64, -0.18, 1.12, 0, 0, R(-16))
    a.baton((0, 0, -0.4), (0, 0, 0.72), 0.04, 0.04, bois(), 8)
    for s in (-1, 1):
        a.plaque((0, 0.03, 0.56), [(0.02 * s, -0.09), (0.02 * s, 0.09), (0.3 * s, 0.24), (0.37 * s, 0.0), (0.3 * s, -0.24)][:: s], 0.06, acier(), biseau=0.015)
    return cadre(4.4, 1.32, 130)


def chaman_orc():
    k = K(0.06, 0, 0, TAILLE_ORC)
    peau = matiere('peau_orc', *PEAUX['orc'], 3)
    pagne = matiere('pagneO', '#8a5a34', '#b07c4c', 3)
    os_, rouge = ivoire(), matiere('rouge', '#8e1f1f', '#c03428', 3)
    h = Homme(k, 'orc', habit=pagne, manches=peau, robe=pagne, mains=((-0.62, -0.28, 0.86), (0.46, -0.42, 0.68)), yeux='#a06a1a')
    h.sourcils(peau, 0.02)
    k.tour((0, 0, 0.84), [(0.47, -0.05), (0.37, 0.1), (0.19, 0.22)], matiere('fourrure', '#7a6248', '#a08464', 5), 26, lambda a, i: 1 + (0.13 * math.sin(10 * a) if i == 0 else 0))
    for i in range(5):  # le collier d'os
        a = R(-44 + 22 * i)
        k.baton((0.36 * math.sin(a), -0.35 * math.cos(a) - 0.03, 0.86), (0.38 * math.sin(a), -0.39 * math.cos(a) - 0.03, 0.66), 0.04, 0.008, os_, 7)
    # Une coiffe d'os : un crâne de bête et ses cornes
    t = h.t
    k.boule((0, 0.02, t + 0.2), (0.31, 0.31, 0.2), os_)
    k.baton((0, -0.2, t + 0.24), (0, -0.44, t + 0.14), 0.16, 0.09, os_, 10)
    for s in (-1, 1):
        k.boule((0.1 * s, -0.3, t + 0.27), (0.055, 0.04, 0.05), noir())
        k.courbe([(0.24 * s, 0, t + 0.28), (0.5 * s, -0.02, t + 0.34), (0.6 * s, -0.08, t + 0.62)], (0.1, 0.01), os_, 4)
        k.baton((0.08 * s, -0.29, t - 0.03), (0.2 * s, -0.25, t - 0.12), 0.02, 0.02, rouge, 6)
    # Le bâton à grelots, ses plumes et ses rubans (le tambour et le totem viennent plus tard)
    k.baton((-0.68, -0.3, 0), (-0.64, -0.3, 1.55), 0.045, 0.045, bois(), 8)
    k.courbe([(-0.64, -0.3, 1.5), (-0.84, -0.3, 1.66), (-0.74, -0.3, 1.9), (-0.52, -0.3, 1.86), (-0.46, -0.3, 1.68)], (0.05, 0.03), bois(), 5)
    for x, z in ((-0.8, 1.56), (-0.63, 1.7), (-0.46, 1.56)):
        k.boule((x, -0.32, z), 0.075, or_())
    for i, m in enumerate((rouge, ivoire(), rouge)):
        k.plume((-0.65, -0.35, 1.36), ((i - 1) * 0.55, -0.1, -1), 0.4, 0.13, m)
    # Une poignée d'herbes qui fume
    k.boule((0.48, -0.44, 0.74), (0.1, 0.09, 0.07), matiere('herbes', '#4c7a30', '#74a448', 4))
    fumee = matiere('fumee', '#8fa89a', '#c4d4c8', 3)
    for x, z, r in ((0.5, 0.92, 0.09), (0.6, 1.1, 0.12), (0.52, 1.32, 0.145), (0.66, 1.52, 0.11)):
        k.boule((x, -0.42, z), (r, r * 0.8, r * 0.9), fumee)
    return cadre(3.6, 1.1, 114)


# --- Les elfes ---


def druide():
    k = K(0.06, 0, 0, 1.2)
    robe, clair = matiere('robeD', '#3f6b34', '#5f9048', 2.6), matiere('feuille', '#6fae3c', '#9cd45a', 3)
    h = Homme(k, 'elfe', robe=robe, habit=robe, mains=((-0.54, -0.28, 0.92), (0.5, -0.36, 0.98)), yeux='#3a7a3a')
    blond = matiere('blond', '#b88a3c', '#dcb464', 4)
    h.cheveux(blond, True)
    h.sourcils(blond, -0.015)
    h.ceinture(bois())
    for i in range(13):  # un col de feuilles
        a = TAU * i / 13
        k.plume((0.2 * math.sin(a), -0.17 * math.cos(a), 1.05), (math.sin(a), -math.cos(a), -0.75), 0.34, 0.18, clair if i % 2 else robe, (0, 0, 1))
    for i in range(7):  # la couronne
        a = R(-78 + 26 * i)
        k.plume((0.29 * math.sin(a), -0.27 * math.cos(a), h.t + 0.18), (math.sin(a) * 0.7, -0.2, 1), 0.24, 0.13, clair)
    k.tour((0, 0, h.t + 0.14), [(0.33, 0), (0.33, 0.06)], bois(), 20)
    # Le bâton vivant
    k.courbe([(-0.6, -0.3, 0), (-0.56, -0.3, 0.6), (-0.6, -0.3, 1.2), (-0.52, -0.3, 1.62), (-0.68, -0.3, 1.92), (-0.86, -0.3, 1.76), (-0.76, -0.3, 1.6)], (0.045, 0.03), bois(), 5)
    for q, d in (((-0.53, -0.3, 1.66), (0.8, 0, 0.7)), ((-0.62, -0.3, 1.88), (0.2, 0, 1)), ((-0.84, -0.3, 1.84), (-0.8, 0, 0.6)), ((-0.59, -0.3, 1.3), (-0.9, 0, 0.5))):
        k.plume(q, d, 0.26, 0.15, clair)
    vie = matiere('vie', '#7dff8a', '#d0ffd0', 3, lueur=1.1)
    k.boule((-0.72, -0.32, 1.72), 0.075, vie)
    for i in range(6):  # une pousse qui s'enroule au-dessus de la main
        a = 1.9 * i
        k.boule((0.5 + 0.11 * math.cos(a), -0.42 + 0.05 * math.sin(a), 1.12 + 0.09 * i), 0.045 - 0.004 * i, vie)
    q = k.P((0.5, -0.8, 1.3))
    lampe(q.x, q.y, q.z, 10, (0.5, 1, 0.45))
    return cadre(3.6, 1.12, 110)


def arcaniste():
    k = K(0.0, 0, 0, 1.2)
    robe, bord = matiere('robeAr', '#b9b4d8', '#e6e2f6', 2.6), matiere('violetA', '#5a3a96', '#8258c8', 3)
    lum = matiere('lumiere', '#ffd868', '#fff4c0', 3, lueur=1.3)
    h = Homme(k, 'elfe', robe=robe, habit=robe, mains=((-0.46, -0.42, 1.0), (0.46, -0.42, 1.0)), yeux='#6a3ab0')
    arg = matiere('argent', '#aeb4d0', '#dfe4f4', 4)
    h.cheveux(arg, True)
    h.sourcils(arg, -0.01)
    h.cape(bord, 0.52)
    h.ceinture(bord)
    k.plaque((0, -0.4, 0.05), [(-0.11, 0), (0.11, 0), (0.07, 0.62), (-0.07, 0.62)], 0.05, bord, (0, -12, 0))
    k.tour((0, 0, 0.88), [(0.38, -0.02), (0.31, 0.1), (0.17, 0.2)], bord, 26)
    k.tour((0, 0, 0.05), [(0.425, 0), (0.415, 0.06)], or_(), 30, lambda a, i: 1 + 0.06 * math.sin(9 * a))
    # Le diadème
    k.tour((0, 0, h.t + 0.15), [(0.335, 0), (0.335, 0.045)], or_(), 24)
    soleil_or(k, (0, -0.37, h.t + 0.2), 0.1, lum, (0, 0, 0))
    # L'étoile de lumière entre les mains, dans son anneau
    c = []
    for i in range(16):
        a = TAU * i / 16
        r = (0.34 if i % 4 == 0 else 0.2) if i % 2 == 0 else 0.095
        c.append((r * math.sin(a), r * math.cos(a)))
    k.plaque((0, -0.6, 0.86), c, 0.07, lum, biseau=0.015)
    for i in range(24):  # l'anneau des astres
        a, b = TAU * i / 24, TAU * (i + 1) / 24
        p = lambda u: (0.56 * math.cos(u), -0.56 + 0.14 * math.sin(u), 0.86 + 0.2 * math.sin(u) + 0.12 * math.cos(u))
        k.baton(p(a), p(b), 0.02, 0.02, or_(), 6)
    for a in (0.4, 2.5, 4.4):
        k.boule((0.56 * math.cos(a), -0.56 + 0.14 * math.sin(a), 0.86 + 0.2 * math.sin(a) + 0.12 * math.cos(a)), 0.06, matiere('mana', '#a04cff', '#d49cff', 3, lueur=1.2))
    q = k.P((0, -1.0, 1.0))
    lampe(q.x, q.y, q.z, 14, (1, 0.85, 0.5))
    return cadre(3.3, 0.98, 104)


# --- L'armée sur la carte : quatre soldats autour d'une bannière ---


def armee(phase=0.0, marche=False, dos=False):
    """L'armée, à l'image `phase` (de 0 à 1) de son film : sur place, ou en marche vers la droite, de face ou de dos."""
    e = 0.68
    for x, y, fn in ((-0.66, 0.62, pose_archer), (0.68, 0.6, pose_archer), (-1.08, 0.02, pose_archer), (-0.4, -0.06, pose_guerrier), (0.42, -0.06, pose_guerrier), (1.08, 0.02, pose_guerrier), (-0.74, -0.72, pose_guerrier), (0.0, -0.8, pose_guerrier), (0.74, -0.72, pose_guerrier)):
        if marche:
            a = phase + 0.05 * x + 0.03 * y  # presque au pas
            k = K(x, -0.1 - y if dos else y, 140 if dos else 42, e, 0.03 * abs(math.cos(TAU * a)))
            k.marche = a
        else:
            k = K(x, y, 5 * x, e, 0.012 * (1 - math.cos(TAU * (phase + 0.3 * x + 0.2 * y))))
        fn(k)
    _etendard(phase, 0.05 if marche else 0.0)
    return cadre(4.6, 1.42, 150)


def armee4():
    for x, y, rz, e, fn in ((-0.98, 0.3, -6, 0.92, pose_archer), (0.98, 0.34, 6, 0.92, pose_guerrier), (-0.52, -0.62, -4, 1.0, pose_guerrier), (0.56, -0.66, 4, 1.0, pose_guerrier)):
        fn(K(x, y, rz, e))
    _etendard()
    return cadre(4.6, 1.42, 150)


def _etendard(phase=0.0, vent=0.0):
    k = K(0, 0.35, 0, 1.0, 0.4 * vent * (1 - math.cos(2 * TAU * phase)))
    k.baton((0, 0, 0), (0, 0, 3.3), 0.055, 0.05, bois(), 10)
    k.baton((-0.62, -0.02, 3.05), (0.62, -0.02, 3.05), 0.045, 0.045, bois(), 8)
    for s in (-1, 1):
        k.boule((0.64 * s, -0.02, 3.05), 0.07, or_())
    k.tour((0, 0, 3.28), [(0.05, 0), (0.12, 0.1), (0.005, 0.36)], or_(), 6, lisse=False)
    # L'étoffe : quelques plis doux, un bas en queue d'aronde, un liseré d'or
    def pli(x, z, y):
        # La même ondulation pour la doublure, le drap et le soleil : aucun ne traverse l'autre
        t, u = (3.03 - z) / 1.43, x / 0.55
        return (x, y - 0.06 * math.sin(math.pi * t) + (0.045 + vent) * math.sin(3 * math.pi * u + 1 - TAU * phase) * t, z + (0.03 + vent) * t * math.sin(math.pi * u + 2 - TAU * phase))

    def drap(l, h0, h1, y, mat, creux):
        n, s, f = 12, [], []
        for j in range(7):
            t = j / 6
            for i in range(n + 1):
                u = 2 * i / n - 1
                z = h0 + (h1 - h0) * t + (creux * (1 - abs(u)) * t)
                s.append(pli(u * l, z, y))
        for j in range(6):
            for i in range(n):
                a = j * (n + 1) + i
                f.append((a, a + 1, a + n + 2, a + n + 1))
        k.nappe(s, f, mat, 0.03, True)
    drap(0.55, 3.03, 1.6, -0.04, or_(), 0.3)
    drap(0.47, 3.0, 1.73, -0.085, bleu(), 0.29)
    q, f = [pli(0, 2.52, -0.13)], []
    for a in range(16):
        for part in (0.5, 1.0):
            d = (0.32 if a % 2 == 0 else 0.166) * part
            q.append(pli(d * math.sin(TAU * a / 16), 2.52 + d * math.cos(TAU * a / 16), -0.13))
    for a in range(16):
        c, e = 1 + 2 * a, 1 + 2 * ((a + 1) % 16)
        f += [(0, c, e), (c, c + 1, e + 1, e)]
    k.nappe(q, f, or_(), 0.03, False)


TOUS = 'guerrier archer cavalier mage paladin arbaletrier chevaucheur druide arcaniste pretre chaman_orc runiste armee'.split()

if __name__ == '__main__':
    import traceback

    noms = sys.argv[sys.argv.index('--') + 1 :]
    pixels, ech = int(os.environ.get('PIXELS', 1024)), int(os.environ.get('ECH', 96))
    for nom in noms:
        vider()
        try:
            # armee@m3/8 : la troisième des huit images de la marche ; @r : sur place ; @d : la marche, de dos
            nom, _, image = nom.partition('@')
            if image:
                i, n = map(int, image[1:].split('/'))
                reglage = globals()[nom](i / n, image[0] in 'md', image[0] == 'd')
                nom = f'{nom}_{image[0]}{i}'
            else:
                reglage = globals()[nom]()
            rendre(os.path.abspath(os.path.join(M.SORTIE, 'carte', f't_{nom}.png')), pixels=pixels, echantillons=ech, **reglage)
        except Exception:
            traceback.print_exc()
