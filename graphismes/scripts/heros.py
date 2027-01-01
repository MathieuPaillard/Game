"""Les héros en pied, des figurines sur leur socle : blender -b --factory-startup -P scripts/heros.py -- ysolde"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from troupes import *  # noqa: E402,F403
from troupes import K, M, R, TAU, acier, bois, cuir  # noqa: E402


def tour_bouclier(t, h, mat, creux):
    """Une tour crénelée, l'emblème de Valcourt."""
    t.plaque((0, 0, 0), [(-0.3 * h, -0.5 * h), (0.3 * h, -0.5 * h), (0.24 * h, 0.12 * h), (0.36 * h, 0.2 * h), (0.36 * h, 0.5 * h), (0.2 * h, 0.5 * h), (0.2 * h, 0.36 * h), (0.09 * h, 0.36 * h), (0.09 * h, 0.5 * h), (-0.09 * h, 0.5 * h), (-0.09 * h, 0.36 * h), (-0.2 * h, 0.36 * h), (-0.2 * h, 0.5 * h), (-0.36 * h, 0.5 * h), (-0.36 * h, 0.2 * h), (-0.24 * h, 0.12 * h)], 0.03, mat)
    t.plaque((0, -0.02, 0), [(-0.1 * h, -0.5 * h), (0.1 * h, -0.5 * h), (0.1 * h, -0.24 * h), (0, -0.12 * h), (-0.1 * h, -0.24 * h)], 0.03, creux)


def socle(k, herbe=True):
    pierre = matiere('socleP', '#5f626e', '#878b98', 2.2)
    k.tour((0, 0.05, 0), [(0.86, 0), (0.86, 0.1), (0.8, 0.14), (0.8, 0.2), (0.78, 0.22), (0.01, 0.22)], pierre, 40, lisse=False)
    k.tour((0, 0.05, 0.13), [(0.825, 0), (0.825, 0.045)], or_(), 40)


def ysolde():
    k = K(0, 0, 0, 1.0)
    socle(k)
    k = k.ici(0, 0, 0.21)
    ac = matiere('acierY', '#7a86a0', '#b8c3d8', 3, rugosite=0.32)
    sombre = matiere('mailleY', '#474f64', '#66708a', 6)
    nuit = matiere('nuit', '#1d2a58', '#31458a', 2.6)
    peau = matiere('peauY', '#dba582', '#f2c8a6', 3)
    chev = matiere('chevY', '#8a3f1c', '#b8622e', 4)
    o = or_()
    # Les jambes : une d'appui, l'autre un peu en avant
    for s, pied, gen in ((-1, (-0.22, -0.14, 0), (-0.19, -0.13, 0.52)), (1, (0.22, 0.06, 0), (0.18, -0.02, 0.52))):
        han = (0.13 * s, 0, 1.0)
        k.tube([han, gen], (0.15, 0.11), sombre)
        k.tube([gen, (pied[0], pied[1] + 0.02, 0.12)], (0.115, 0.09), ac)
        k.boule((gen[0], gen[1] - 0.06, gen[2]), (0.1, 0.08, 0.11), ac)
        k.boule((gen[0], gen[1] - 0.12, gen[2]), 0.035, o)
        k.boule((pied[0] + 0.02 * s, pied[1] - 0.09, 0.07), (0.1, 0.2, 0.08), ac)
        k.tour((pied[0], pied[1] + 0.02, 0.12), [(0.115, 0), (0.115, 0.045)], o, 16)
    # La cape, qui s'ouvre d'un côté
    s_, f_, n = [], [], 14
    for j in range(8):
        t = j / 7
        for i in range(n + 1):
            u = 2 * i / n - 1
            s_.append((u * (0.26 + 0.42 * t ** 0.8) + 0.12 * t * t, 0.15 + 0.3 * t - 0.12 * u * u + 0.045 * math.cos(3 * math.pi * u) * t, 1.7 * (1 - t) + 0.04 + 0.05 * abs(u) * t))
    for j in range(7):
        for i in range(n):
            a = j * (n + 1) + i
            f_.append((a, a + 1, a + n + 2, a + n + 1))
    k.nappe(s_, f_, nuit, 0.045, True)
    # Le corps : la cotte, la cuirasse, la taille marquée
    k.tour((0, 0, 0.72), [(0.36, 0), (0.29, 0.22), (0.22, 0.42)], nuit, 30, lambda a, i: 1 + (0.09 * math.sin(9 * a) if i == 0 else 0.03 * math.sin(9 * a) if i == 1 else 0))
    k.tour((0, 0, 0.72), [(0.37, -0.02), (0.355, 0.035)], o, 30, lambda a, i: 1 + 0.09 * math.sin(9 * a))
    k.tour((0, 0, 1.06), [(0.235, 0), (0.215, 0.1), (0.27, 0.3), (0.285, 0.42), (0.23, 0.58), (0.1, 0.66)], ac, 28)
    k.boule((0, -0.1, 1.42), (0.235, 0.2, 0.17), ac)
    k.tour((0, 0, 1.04), [(0.25, 0), (0.24, 0.085)], cuir(), 24)
    k.boite((0, -0.25, 1.035), (0.12, 0.05, 0.1), o, 0.015)
    for s in (-1, 1):  # les tassettes
        k.plaque((0.17 * s, -0.27, 0.78), [(-0.1, 0.05), (0, -0.03), (0.1, 0.05), (0.09, 0.27), (-0.09, 0.27)], 0.04, ac, (0, -14, 12 * s), biseau=0.01)
    t = k.ici(0, -0.305, 1.42, R(-4))
    tour_bouclier(t, 0.2, o, ac)
    k.tour((0, 0, 1.64), [(0.2, 0), (0.15, 0.06), (0.14, 0.12)], ac, 22)
    # Les bras
    mains = {-1: (-0.62, -0.26, 1.42), 1: (0.5, -0.32, 1.12)}
    for s, m in mains.items():
        ep, m = Vector((0.3 * s, 0, 1.6)), Vector(m)
        co = Vector((-0.55, -0.02, 1.2)) if s < 0 else Vector((0.5, -0.02, 1.24))
        k.tube([ep, co], (0.095, 0.08), sombre)
        k.tube([co, m], (0.09, 0.075), ac)
        k.boule(co, 0.095, ac)
        k.boule(m, 0.085, cuir())
        k.boule((0.325 * s, 0, 1.63), (0.175, 0.175, 0.13), ac)
        k.boule((0.36 * s, 0, 1.55), (0.155, 0.16, 0.12), ac)
        k.tour((0.325 * s, 0, 1.6), [(0.182, 0), (0.18, 0.035)], o, 20)
    for s in (-1, 1):  # les attaches de la cape
        k.boule((0.17 * s, -0.17, 1.66), 0.05, o)
    # La tête
    z = 2.0
    k.baton((0, 0, 1.68), (0, 0, 1.85), 0.09, 0.09, peau, 14)
    k.boule((0, -0.03, z), (0.225, 0.22, 0.25), peau)
    k.boule((0, -0.09, z - 0.13), (0.135, 0.13, 0.11), peau)
    k.boule((0, -0.255, z - 0.045), (0.022, 0.026, 0.034), peau)
    blanc, iris = matiere('blanc', '#e8e6e0', '#ffffff', 3), matiere('irisY', '#2e7a72', '#3f9c90', 3)
    for s in (-1, 1):
        k.boule((0.09 * s, -0.222, z + 0.02), (0.052, 0.028, 0.05), blanc)
        k.boule((0.086 * s, -0.244, z + 0.018), (0.027, 0.014, 0.034), iris)
        k.courbe([(0.035 * s, -0.245, z + 0.108), (0.1 * s, -0.235, z + 0.128), (0.165 * s, -0.185, z + 0.108)], (0.016, 0.008), chev, 4)
        k.courbe([(0.04 * s, -0.25, z + 0.056), (0.095 * s, -0.25, z + 0.072), (0.15 * s, -0.21, z + 0.052)], (0.007, 0.009), noir(), 4)
    k.boule((0, -0.232, z - 0.135), (0.042, 0.018, 0.013), matiere('levres', '#a8483e', '#c4645a', 3))
    # Les cheveux : tirés en arrière, une natte en couronne et une longue sur l'épaule
    k.boule((0, 0.045, z + 0.055), (0.25, 0.235, 0.25), chev)
    for s in (-1, 1):
        k.courbe([(0.01 * s, -0.19, z + 0.225), (0.15 * s, -0.19, z + 0.16), (0.225 * s, -0.09, z + 0.0), (0.21 * s, 0.0, z - 0.13)], (0.06, 0.045), chev, 5)
    for i in range(15):
        a = math.pi * i / 14
        k.boule((0.245 * math.cos(a), 0.02 - 0.03 * math.sin(a) + 0.018 * (-1) ** i, z + 0.075 + 0.205 * math.sin(a)), (0.055, 0.06, 0.05), chev)
    q = [(0.17, 0.1, z - 0.13), (0.24, -0.08, 1.76), (0.2, -0.25, 1.6), (0.17, -0.32, 1.42), (0.17, -0.31, 1.24)]
    for i in range(13):
        u = i / 12 * 4
        j = min(3, int(u))
        p = Vector(q[j]).lerp(Vector(q[j + 1]), u - j)
        r = 0.075 - 0.02 * i / 12
        k.boule((p.x + 0.022 * (-1) ** i, p.y, p.z), (r, r * 0.85, r * 0.95), chev)
    k.boule((0.17, -0.31, 1.2), (0.05, 0.05, 0.035), o)
    k.baton((0.17, -0.31, 1.19), (0.17, -0.31, 1.06), 0.045, 0.008, chev, 8)
    # La bannière de Valcourt, sur sa lance
    lance(k, (-0.66, -0.28, 0.0), (-0.61, -0.26, 2.62), r=0.03)
    k.baton((-0.6, -0.26, 2.53), (-1.3, -0.16, 2.53), 0.022, 0.022, bois(), 8)
    k.boule((-1.31, -0.16, 2.53), 0.04, o)
    def drap(x0, x1, h0, h1, y, mat, bas):
        n, s, f = 12, [], []
        for j in range(8):
            t = j / 7
            for i in range(n + 1):
                u = i / n
                s.append((x0 + (x1 - x0) * u, y + 0.1 * u + 0.05 * math.sin(2.2 * math.pi * u + 2.4 * t) * (0.25 + t), h0 + (h1 - h0) * t + bas * t * (1 - abs(2 * u - 1))))
        for j in range(7):
            for i in range(n):
                a = j * (n + 1) + i
                f.append((a, a + 1, a + n + 2, a + n + 1))
        k.nappe(s, f, mat, 0.022, True)
    drap(-0.64, -1.29, 2.52, 1.56, -0.28, o, 0.2)
    drap(-0.68, -1.25, 2.5, 1.64, -0.315, nuit, 0.2)
    tour_bouclier(k.ici(-0.965, -0.36, 2.2, 0, 0, R(8)), 0.34, o, nuit)
    # Le bouclier à la tour, tenu devant elle
    ecu(k, (0.56, -0.44, 1.0), 0.31, 0.92, nuit, ac, 10, False)
    tour_bouclier(k.ici(0.56, -0.44, 1.02, R(10)).ici(0, -0.06, 0), 0.36, o, nuit)
    return cadre(4.0, 1.52, 118)


class Corps:
    """Le corps d'un héros. han, ep, z : hauteurs des hanches, des épaules, du centre de la tête ; w : la carrure."""

    def __init__(self, k, peau, w=1.0, han=1.0, ep=1.6, z=2.0, r=0.24):
        self.k, self.peau, self.w, self.han, self.ep, self.z, self.r = k, peau, w, han, ep, z, r

    def jambes(self, haut, bas, botte, ecart=0.2, e=1.0, genou=None):
        k, w, h = self.k, self.w, self.han
        for s, py in ((-1, -0.14), (1, 0.05)):
            g = (ecart * 0.92 * s * w, py * 0.85 - 0.02, h * 0.52)
            k.tube([(0.13 * s * w, 0, h + 0.02), g], (0.155 * w * e, 0.12 * w * e), haut)
            k.tube([g, (ecart * 1.1 * s * w, py + 0.02, 0.12)], (0.12 * w * e, 0.095 * w * e), bas)
            k.boule((ecart * 1.16 * s * w, py - 0.08, 0.075), (0.105 * w * e, 0.2 * (0.5 + w / 2), 0.085), botte)
            k.tour((ecart * 1.05 * s * w, py + 0.02, h * 0.36), [(0.125 * w * e, 0), (0.13 * w * e, 0.05)], botte, 16)
            if genou:
                k.boule((g[0], g[1] - 0.07, g[2]), (0.105 * w * e, 0.08, 0.11), genou)

    def torse(self, mat, taille=0.215, jupe=None, bord=None, bas=0.28):
        k, w, h, e = self.k, self.w, self.han, self.ep
        d = e - h
        k.tour((0, 0, h - 0.02), [(0.235 * w, 0), (taille * w, d * 0.2), (0.27 * w, d * 0.6), (0.285 * w, d * 0.8), (0.22 * w, d * 1.05), (0.1, d * 1.2)], mat, 28)
        if jupe:
            k.tour((0, 0, h - bas), [(0.35 * w, 0), (0.29 * w, bas * 0.7), (0.22 * w, bas * 1.4)], jupe, 30, lambda a, i: 1 + (0.09 * math.sin(9 * a) if i == 0 else 0.03 * math.sin(9 * a) if i == 1 else 0))
            if bord:
                k.tour((0, 0, h - bas), [(0.36 * w, -0.02), (0.345 * w, 0.035)], bord, 30, lambda a, i: 1 + 0.09 * math.sin(9 * a))

    def ceinture(self, mat, boucle=None):
        self.k.tour((0, 0, self.han), [(0.25 * self.w, 0), (0.245 * self.w, 0.09)], mat, 24)
        self.k.boite((0, -0.25 * self.w, self.han), (0.12, 0.05, 0.1), boucle or or_(), 0.015)

    def bras(self, mains, haut, bas, gant=None, coudes=None, e=1.0, epaule=None, re=0.13):
        k, w = self.k, self.w
        for s, m in zip((-1, 1), mains):
            ep, m = Vector((0.29 * s * w, 0, self.ep)), Vector(m)
            co = Vector(coudes[(s + 1) // 2]) if coudes else ep.lerp(m, 0.5) + Vector((0.13 * s, 0.07, -0.13))
            k.boule(ep, re * e, epaule or haut)
            k.tube([ep, co], (0.105 * e, 0.09 * e), haut)
            k.boule(co, 0.092 * e, haut)
            k.tube([co, m], (0.092 * e, 0.075 * e), bas)
            k.boule(m, 0.085 * e, gant or self.peau)

    def cape(self, mat, large=0.42, bas=0.04, vent=0.12):
        k, s_, f_, n = self.k, [], [], 14
        for j in range(8):
            t = j / 7
            for i in range(n + 1):
                u = 2 * i / n - 1
                s_.append((u * (0.26 * self.w + large * t**0.8) + vent * t * t, 0.15 * self.w + 0.3 * t - 0.12 * u * u + 0.045 * math.cos(3 * math.pi * u) * t, (self.ep + 0.08) * (1 - t) + bas + 0.05 * abs(u) * t))
        for j in range(7):
            for i in range(n):
                a = j * (n + 1) + i
                f_.append((a, a + 1, a + n + 2, a + n + 1))
        k.nappe(s_, f_, mat, 0.045, True)

    def tete(self, iris, sourcil, levres=('#a8483e', '#c4645a'), dur=0.0, nez=1.0, cils=False, blanc=None):
        k, z, q = self.k, self.z, self.r / 0.24
        k.baton((0, 0, self.ep + 0.05), (0, 0, z - 0.12), 0.09 * q * (0.6 + 0.4 * self.w), 0.09 * q, self.peau, 14)
        k.boule((0, -0.03, z), (0.225 * q, 0.22 * q, 0.25 * q), self.peau)
        k.boule((0, -0.09 * q, z - 0.13 * q), (0.14 * q, 0.13 * q, 0.11 * q), self.peau)
        k.boule((0, -0.03 - 0.225 * q, z - 0.045 * q), (0.024 * nez * q, 0.028 * nez * q, 0.036 * nez * q), self.peau)
        bl, ir = blanc or matiere('blanc', '#e8e6e0', '#ffffff', 3), iris if not isinstance(iris, tuple) else matiere('iris' + iris[0], *iris, 3)
        for s in (-1, 1):
            k.boule((0.09 * s * q, -0.03 - 0.192 * q, z + 0.02 * q), (0.052 * q, 0.028 * q, 0.05 * q), bl)
            k.boule((0.086 * s * q, -0.03 - 0.214 * q, z + 0.018 * q), (0.027 * q, 0.014 * q, 0.034 * q), ir)
            k.courbe([(0.035 * s * q, -0.03 - 0.215 * q, z + (0.108 - dur) * q), (0.1 * s * q, -0.03 - 0.205 * q, z + 0.125 * q), (0.165 * s * q, -0.03 - 0.155 * q, z + (0.108 + dur * 0.6) * q)], (0.018 * q, 0.01 * q), sourcil, 4)
            if cils:
                k.courbe([(0.04 * s * q, -0.03 - 0.22 * q, z + 0.056 * q), (0.095 * s * q, -0.03 - 0.22 * q, z + 0.072 * q), (0.155 * s * q, -0.03 - 0.178 * q, z + 0.055 * q)], (0.007, 0.01), noir(), 4)
        if levres:
            k.boule((0, -0.03 - 0.202 * q, z - 0.135 * q), (0.042 * q, 0.018 * q, 0.012 * q), matiere('levres' + levres[0], *levres, 3))

    def oreilles(self, longues=True, mat=None):
        q = self.r / 0.24
        for s in (-1, 1):
            if longues:
                self.k.baton((0.2 * s * q, 0, self.z), (0.44 * s * q, 0.07, self.z + 0.17 * q), 0.06 * q, 0.005, mat or self.peau, 8)
            else:
                self.k.boule((0.225 * s * q, 0, self.z - 0.01), (0.04 * q, 0.05 * q, 0.07 * q), mat or self.peau)


def tresse(k, pts, n, r0, r1, mat, att=None):
    for i in range(n):
        u = i / (n - 1) * (len(pts) - 1)
        j = min(len(pts) - 2, int(u))
        p = Vector(pts[j]).lerp(Vector(pts[j + 1]), u - j)
        r = r0 + (r1 - r0) * i / (n - 1)
        k.boule((p.x + r * 0.3 * (-1) ** i, p.y, p.z), (r, r * 0.85, r * 0.95), mat)
    p = Vector(pts[-1])
    if att:
        k.boule((p.x, p.y, p.z - r1 * 0.8), (r1, r1, r1 * 0.7), att)
    k.baton(p + Vector((0, 0, -r1)), p + Vector((0, 0, -r1 * 3.6)), r1 * 0.85, 0.008, mat, 8)


def hache(k, q, rz, h=0.7, e=1.0, lame=None, manche=None, corne=True):
    """Une hache à double fer ; q : là où la main la tient, rz : son penchant."""
    a = k.ici(*q, 0, 0, R(rz))
    l, fil = lame or matiere('ferG', '#59606f', '#8b94a6', 3, rugosite=0.4), matiere('filG', '#c0c8d6', '#eef2f8', 3)
    a.baton((0, 0, -0.42 * e), (0, 0, (h + 0.22) * e), 0.036 * e, 0.04 * e, manche or bois(), 8)
    for z in (-0.4, h + 0.2):
        a.boule((0, 0, z * e), 0.055 * e, or_())
    for s in (-1, 1):
        f = lambda t, o: [((0.02 + o) * s * e, (h - 0.08 * t) * e), ((0.02 + o) * s * e, (h + 0.08 * t) * e), (0.27 * t * s * e, (h + 0.27 * t) * e), (0.36 * t * s * e, h * e), (0.27 * t * s * e, (h - 0.27 * t) * e)]
        a.plaque((0, 0.035, 0), f(1.12, 0)[::s], 0.045, fil, biseau=0.008)
        a.plaque((0, 0.02, 0), f(0.95, 0)[::s], 0.075, l, biseau=0.012)
    a.boule((0, 0, h * e), (0.08 * e, 0.08 * e, 0.12 * e), l)


def durgan():
    k = K(0, 0, 0, 1.0)
    socle(k)
    k = k.ici(0, 0, 0.21).ici(0, 0, 0)
    peau = matiere('peauD', '#c98a64', '#e4ac84', 3)
    ch, gris = matiere('cuirD', '#6a4022', '#925e36', 4), matiere('barbeD', '#73767f', '#a6a9b4', 4)
    fer, toile = matiere('ferD', '#58606e', '#8b95a6', 3, rugosite=0.4), matiere('toileD', '#8e4a22', '#bb6a34', 3)
    l = matiere('lanterne', '#ffc040', '#fff0a8', 3, lueur=1.8)
    c = Corps(k, peau, 1.5, 0.66, 1.24, 1.52, 0.31)
    c.jambes(ch, ch, fer, 0.19)
    c.torse(toile, 0.25, ch, or_(), 0.3)
    c.ceinture(ch)
    # Un tablier de cuir, des outils à la ceinture
    k.plaque((0, -0.42, 0.34), [(-0.2, 0), (0.2, 0), (0.24, 0.34), (-0.24, 0.34)], 0.05, ch, (0, -12, 0), biseau=0.015)
    k.baton((0.4, -0.2, 0.42), (0.36, -0.24, 0.76), 0.028, 0.028, bois(), 7)
    k.boite((0.41, -0.2, 0.4), (0.17, 0.09, 0.09), fer, 0.015)
    k.boule((-0.38, -0.16, 0.62), (0.13, 0.12, 0.14), matiere('sac', '#8a6a42', '#b08c5c', 4))
    for i, m in enumerate((or_(), matiere('gemme', '#38b0e0', '#90e4ff', 3), or_())):
        k.boule((-0.44 + 0.06 * i, -0.2, 0.74 + 0.02 * (i % 2)), 0.05, m)
    c.bras(((-0.62, -0.28, 1.06), (0.56, -0.36, 0.84)), toile, peau, ch, e=1.4)
    for s, m, co in ((-1, (-0.62, -0.28, 1.06), None), (1, (0.56, -0.36, 0.84), None)):
        k.boule((0.44 * s, 0, 1.27), (0.23, 0.22, 0.16), fer)
        k.tour((0.44 * s, 0, 1.21), [(0.235, 0), (0.235, 0.045)], or_(), 20)
    corps, t = k, 0.84  # la tête, la barbe et le casque, un peu réduits autour du cou
    k = c.k = k.ici(0, -0.06, 1.22 * (1 - t), e=t)
    c.oreilles(False)
    c.tete(('#4a6a8c', '#6c90b4'), gris, None, 0.02, 2.0)
    # La barbe de granite, en trois tresses
    z = c.z
    ob = k.tour((0, -0.16, z - 0.5), [(0.1, 0), (0.25, 0.14), (0.31, 0.34), (0.29, 0.44)], gris, 26, lambda a, i: 1 + 0.07 * math.sin(9 * a))
    for v in ob.data.vertices:
        v.co.y *= 0.75
    for s in (-1, 1):
        k.courbe([(0.02 * s, -0.36, z - 0.1), (0.15 * s, -0.37, z - 0.13), (0.27 * s, -0.31, z - 0.06)], (0.07, 0.02), gris, 5)
        tresse(k, [(0.17 * s, -0.36, z - 0.42), (0.2 * s, -0.42, z - 0.62), (0.18 * s, -0.45, z - 0.8)], 6, 0.075, 0.05, gris, or_())
    tresse(k, [(0, -0.38, z - 0.44), (0, -0.46, z - 0.72), (0, -0.48, z - 0.98)], 8, 0.09, 0.055, gris, or_())
    # Le casque de mineur et sa lanterne
    z += 0.035
    k.tour((0, 0, z + 0.12), [(0.35, 0), (0.34, 0.08), (0.27, 0.24), (0.13, 0.33), (0.01, 0.35)], fer, 28)
    k.tour((0, -0.02, z + 0.11), [(0.42, -0.01), (0.42, 0.03), (0.33, 0.06)], fer, 28)
    k.tour((0, 0, z + 0.17), [(0.355, 0), (0.35, 0.05)], or_(), 28)
    k.boite((0, -0.37, z + 0.2), (0.17, 0.12, 0.2), or_(), 0.02)
    k.boite((0, -0.425, z + 0.215), (0.11, 0.05, 0.13), l, 0.015)
    k.baton((0, -0.37, z + 0.39), (0, -0.37, z + 0.46), 0.09, 0.02, or_(), 8)
    p = k.P((0, -0.9, z + 0.25))
    lampe(p.x, p.y, p.z, 9, (1, 0.8, 0.4))
    k = corps
    # La pioche, sur l'épaule
    a, b = Vector((-0.63, -0.42, 0.86)), Vector((-0.66, 0.14, 2.02))
    k.baton(a, b, 0.045, 0.045, bois(), 8)
    k.courbe([(-1.12, 0.1, 1.78), (-0.92, 0.12, 1.94), (-0.66, 0.13, 2.0), (-0.4, 0.14, 1.96), (-0.2, 0.14, 1.82)], (0.025, 0.09), fer, 5)
    k.boule((-0.66, 0.13, 1.99), (0.12, 0.11, 0.1), or_())
    # Un filon, à ses pieds
    k.roc((0.58, -0.28, 0.08), (0.2, 0.17, 0.17), matiere('gol1', '#6f7078', '#92939a', 1.8), 5)
    for q in ((0.52, -0.42, 0.15), (0.64, -0.41, 0.09), (0.61, -0.34, 0.25)):
        k.boule(q, 0.045, or_())
    return cadre(3.7, 1.28, 118)


def faelan():
    k = K(0.05, 0, 0, 1.0)
    socle(k)
    k = k.ici(0, 0, 0.21)
    peau = matiere('peauF', '#dcae8c', '#f3d0b0', 3)
    vert, fonce = matiere('foretF', '#2c5636', '#447a4c', 3), matiere('foretF2', '#1c3a2a', '#2e563c', 2.6)
    ch, arg, chev = matiere('cuirF', '#5c3c26', '#835a3a', 4), matiere('argentF', '#a4afc6', '#eaf0fa', 3, rugosite=0.25), matiere('chevF', '#b4bccc', '#e8edf6', 4)
    lum = matiere('lumF', '#b8dcff', '#f4faff', 3, lueur=1.0)
    c = Corps(k, peau, 0.92, 1.06, 1.66, 2.04)
    c.jambes(fonce, ch, ch, 0.22)
    c.cape(fonce, 0.44, 0.05, 0.16)
    c.torse(vert, 0.2, vert, arg, 0.36)
    k.tour((0, 0, 1.12), [(0.205, 0), (0.235, 0.16), (0.262, 0.32), (0.23, 0.42)], ch, 26)
    for i in range(3):
        k.boite((0, -0.245 - 0.012 * i, 1.19 + 0.09 * i), (0.1, 0.03, 0.022), arg, 0.005)
    c.ceinture(ch, arg)
    carquois(k, 0.24, 0.24, 1.2, '#dfe6f2')
    m, t = Vector((-0.66, -0.34, 1.52)), Vector((0.08, -0.36, 1.6))
    c.bras((m, t), vert, ch, coudes=((-0.52, -0.12, 1.5), (0.52, -0.06, 1.52)))
    for s in (-1, 1):  # des épaulières en feuilles d'argent
        for i in range(3):
            k.plume((0.23 * s, -0.02, 1.72 - 0.03 * i), (s, -0.25, -0.25 - 0.55 * i), 0.27, 0.15, arg, (0, -0.2, 1))
    # L'arc, et la flèche à pointe d'argent
    ht, bs = m + Vector((0.22, 0, 0.92)), m + Vector((0.22, 0, -0.9))
    k.courbe([ht + Vector((0.13, 0, 0.05)), ht, m + Vector((0.0, 0, 0.46)), m, m + Vector((0.0, 0, -0.46)), bs, bs + Vector((0.13, 0, -0.05))], (0.042, 0.042), matiere('arcF', '#8a6a48', '#b8946a', 4), 5)
    for q in (ht, bs):
        k.baton(q, t, 0.009, 0.009, ivoire(), 5)
        k.boule(q, 0.055, arg)
    for z in (0.17, -0.17):
        k.tour(m + Vector((0, 0, z - 0.03)), [(0.055, 0), (0.055, 0.06)], arg, 10)
    k.baton(t, m + Vector((-0.36, 0, 0.0)), 0.018, 0.018, matiere('fleche', '#a88a5c', '#c8aa78', 4), 6)
    k.baton(m + Vector((-0.32, 0, 0)), m + Vector((-0.58, 0, 0)), 0.07, 0.004, lum, 4)
    for d in (-1, 1):
        k.plume(t + Vector((0.02, -0.02, 0)), (1, 0, 0.45 * d), 0.19, 0.075, arg, (0, -1, 0))
    c.oreilles(True)
    c.tete(('#3c7a4a', '#62a870'), chev, ('#a4584a', '#bc7464'), 0.02)
    z = c.z
    # De longs cheveux d'argent, sous la capuche rejetée
    k.boule((0, 0.05, z + 0.05), (0.245, 0.225, 0.24), chev)
    k.boule((0, 0.12, z - 0.18), (0.21, 0.12, 0.32), chev)
    for s in (-1, 1):
        k.courbe([(0.01 * s, -0.17, z + 0.22), (0.15 * s, -0.18, z + 0.15), (0.215 * s, -0.12, z - 0.02), (0.2 * s, -0.16, z - 0.28), (0.17 * s, -0.24, z - 0.5)], (0.055, 0.018), chev, 5)
    k.tour((0, 0.02, z + 0.1), [(0.25, 0), (0.25, 0.03)], arg, 26)
    k.boule((0, -0.235, z + 0.125), (0.03, 0.02, 0.04), matiere('emeraude', '#1f9a58', '#6ae0a0', 3))
    k.boule((0, 0.2, 1.72), (0.3, 0.19, 0.17), fonce)
    k.tour((0, 0, 1.6), [(0.27, 0), (0.24, 0.09), (0.16, 0.16)], fonce, 24)
    # Un peu de forêt sur le socle
    for x, y, a in ((0.5, -0.36, 0.3), (0.57, -0.3, -0.5), (0.45, -0.28, 0.9), (0.55, -0.4, 1.2)):
        k.plume((x, y, 0.01), (math.sin(a) * 0.7, -0.4, 1), 0.27, 0.1, vert, (0, -1, 0.3))
    k.boule((-0.5, -0.3, 0.04), (0.13, 0.1, 0.06), matiere('mousse', '#4c7a30', '#74a448', 4))
    return cadre(4.0, 1.5, 118)


def garrok():
    k = K(0, 0, 0, 1.0)
    socle(k)
    k = k.ici(0, 0, 0.21)
    peau = matiere('peauG', '#4d7a38', '#74a654', 3)
    ch, fer, rouge, os_ = matiere('cuirG', '#4a2e1e', '#6e4830', 4), matiere('ferG', '#59606f', '#8b94a6', 3, rugosite=0.4), matiere('sang', '#8e1a18', '#c83224', 3), ivoire()
    four = matiere('fourG', '#4a3a30', '#6e5846', 5)
    c = Corps(k, peau, 1.5, 0.92, 1.64, 1.92, 0.27)
    c.jambes(ch, fer, ch, 0.21, 0.95, fer)
    c.torse(peau, 0.235, ch, rouge, 0.32)
    for s in (-1, 1):  # le torse nu, puissant
        k.boule((0.17 * s, -0.24, 1.43), (0.2, 0.15, 0.15), peau)
        for i in range(2):
            k.boule((0.085 * s, -0.3, 1.21 - 0.12 * i), (0.09, 0.06, 0.065), peau)
        k.courbe([(0.42 * s, -0.08, 1.7), (0.18 * s, -0.37, 1.42), (-0.12 * s, -0.36, 1.16), (-0.34 * s, -0.2, 1.0)], (0.05, 0.045), ch, 4)
    k.boule((0, -0.4, 1.3), (0.1, 0.06, 0.1), fer)
    c.ceinture(ch, os_)
    crane(0, 0, 0, 0.13, os_, noir())
    for ob in list(bpy.context.scene.objects)[-4:]:
        ob.matrix_world = k.m @ pose(0, -0.44, 0.94) @ ob.matrix_world
    k.nappe([(-0.13, -0.42, 0.9), (0.13, -0.42, 0.9), (0.12, -0.5, 0.42), (0, -0.52, 0.34), (-0.12, -0.5, 0.42)], [(0, 1, 2, 3, 4)], rouge, 0.03)
    c.bras(((-0.82, -0.32, 1.28), (0.82, -0.32, 1.28)), peau, peau, coudes=((-0.8, -0.02, 1.32), (0.8, -0.02, 1.32)), e=1.55)
    for s in (-1, 1):
        k.boule((0.8 * s, -0.1, 1.33), (0.15, 0.16, 0.15), ch)
        k.tour((0.47 * s, 0, 1.62), [(0.31, -0.08), (0.27, 0.08), (0.13, 0.19)], four, 22, lambda a, i: 1 + (0.13 * math.sin(9 * a) if i == 0 else 0))
        k.boule((0.47 * s, -0.01, 1.76), (0.2, 0.2, 0.13), fer)
        for a in (-0.7, 0.0, 0.7):
            q = Vector((0.47 * s + 0.13 * math.sin(a), -0.08, 1.85))
            k.baton(q, q + Vector((0.15 * math.sin(a) + 0.05 * s, -0.08, 0.2)), 0.05, 0.005, os_, 7)
    # La tête : mâchoire forte, défenses, peintures de guerre
    c.oreilles(True)
    c.tete(('#a02a1a', '#d8502c'), noir(), None, 0.035, 1.5)
    z = c.z
    k.boule((0, -0.13, z - 0.15), (0.215, 0.17, 0.12), peau)
    k.boite((0, -0.297, z - 0.14), (0.2, 0.03, 0.022), noir(), 0.006)
    for s in (-1, 1):
        k.baton((0.1 * s, -0.28, z - 0.17), (0.13 * s, -0.34, z + 0.0), 0.036, 0.005, os_, 8)
        k.baton((0.1 * s, -0.285, z - 0.055), (0.21 * s, -0.215, z - 0.03), 0.02, 0.014, rouge, 6)
        k.baton((0.12 * s, -0.285, z - 0.095), (0.215 * s, -0.215, z - 0.08), 0.016, 0.012, rouge, 6)
        k.boule((0.29 * s, 0.02, z - 0.03), 0.032, or_())
    k.boite((0, -0.275, z + 0.13), (0.045, 0.03, 0.13), rouge, 0.008)
    k.boule((0, 0.05, z + 0.24), (0.14, 0.19, 0.09), noir())
    tresse(k, [(0, 0.12, z + 0.3), (0.1, 0.24, z + 0.42), (0.3, 0.26, z + 0.24), (0.38, 0.22, z - 0.04)], 9, 0.09, 0.05, noir(), or_())
    # Les deux haches, levées
    for s in (-1, 1):
        hache(k, (0.84 * s, -0.36, 1.28), 15 * s, 0.72, 1.12)
        k.nappe([(0.72 * s - 0.035, -0.38, 0.84), (0.72 * s + 0.035, -0.38, 0.84), (0.7 * s + 0.08, -0.42, 0.52), (0.7 * s, -0.42, 0.57), (0.7 * s - 0.07, -0.42, 0.5)], [(0, 1, 2, 3, 4)], rouge, 0.02)
    return cadre(4.2, 1.5, 124)


def thalia():
    k = K(0.02, 0, 0, 1.0)
    socle(k)
    k = k.ici(0, 0, 0.21)
    peau = matiere('peauT', '#d8b2a4', '#f2d6ca', 3)
    robe, arg = matiere('robeT', '#1c2558', '#30428e', 2.6), matiere('argentF', '#a4afc6', '#eaf0fa', 3, rugosite=0.25)
    chev = matiere('chevT', '#1e1a34', '#3c3460', 4)
    violet = matiere('brumeT', '#5c3aa8', '#9a74dc', 2, lueur=0.25)
    lum = matiere('yeuxT', '#b878ff', '#ecd4ff', 3, lueur=1.6)
    c = Corps(k, peau, 0.9, 1.02, 1.6, 1.98)
    # La robe, évasée et brodée
    onde = lambda a, i: 1 + (0.06 * math.sin(8 * a) if i < 2 else 0.02 * math.sin(8 * a) if i == 2 else 0)
    k.tour((0, 0.02, 0.01), [(0.56, 0), (0.52, 0.12), (0.36, 0.55), (0.235, 0.92), (0.2, 1.08)], robe, 36, onde)
    k.tour((0, 0.02, 0.0), [(0.575, 0), (0.555, 0.06)], arg, 36, onde)
    for a in (-32, 0, 32):  # des croissants et des étoiles d'argent
        for j, z in enumerate((0.24, 0.48, 0.7)):
            r = 0.52 - 0.37 * (z - 0.12) + 0.0
            if j == 1 and a:
                continue
            soleil_or(k, (r * math.sin(R(a)), 0.0 - r * math.cos(R(a)) - 0.015, z), 0.062 - 0.012 * j, arg, (0, -20, a))
    c.cape(matiere('capeT', '#3a2c78', '#5c48ac', 3), 0.5, 0.05, 0.02)
    c.torse(robe, 0.19)
    k.boule((0, -0.09, 1.42), (0.215, 0.18, 0.15), robe)
    k.tour((0, 0, 1.0), [(0.222, 0), (0.215, 0.07)], arg, 24)
    k.plaque((0, -0.235, 0.86), [(-0.05, 0.14), (0.05, 0.14), (0.045, -0.3), (0, -0.38), (-0.045, -0.3)], 0.03, arg, (0, -13, 0))
    k.boule((0, -0.26, 1.035), (0.045, 0.03, 0.05), lum)
    k.tour((0, 0, 1.58), [(0.2, 0.0), (0.16, 0.05), (0.115, 0.075)], arg, 24)
    m1, m2 = Vector((-0.6, -0.3, 1.36)), Vector((0.56, -0.4, 1.42))
    c.bras((m1, m2), robe, robe, coudes=((-0.5, -0.02, 1.24), (0.47, -0.06, 1.24)))
    for m, co in ((m1, Vector((-0.5, -0.02, 1.24))), (m2, Vector((0.47, -0.06, 1.24)))):  # de larges manches
        d = (m - co).normalized()
        k.baton(co, m - d * 0.03, 0.09, 0.17, robe, 18)
        k.baton(m - d * 0.05, m - d * 0.02, 0.176, 0.18, arg, 18)
        k.boule(m + d * 0.05, 0.075, peau)
    # Le bâton des tours du Nord : un croissant d'argent autour d'un éclat
    k.baton((-0.64, -0.34, 0.0), (-0.6, -0.34, 2.1), 0.03, 0.034, matiere('boisT', '#3a3048', '#584a6c', 5), 8)
    ext = [(0.3 * math.cos(R(u)), 0.3 * math.sin(R(u))) for u in range(50, 316, 14)]
    inte = [(0.09 + 0.245 * math.cos(R(u)), 0.245 * math.sin(R(u))) for u in range(302, 57, -14)]
    k.plaque((-0.6, -0.32, 2.4), ext + inte, 0.07, arg, biseau=0.015)
    k.baton((-0.57, -0.34, 2.4), (-0.57, -0.34, 2.6), 0.1, 0.004, lum, 6)
    k.baton((-0.57, -0.34, 2.4), (-0.57, -0.34, 2.22), 0.1, 0.004, lum, 6)
    p = k.P((-0.57, -0.9, 2.4))
    lampe(p.x, p.y, p.z, 12, (0.7, 0.45, 1))
    # La brume violette, qui monte de sa main et tourne autour d'elle
    for i in range(26):  # en nappe à ses pieds
        a = TAU * i / 26
        r = 0.66 + 0.05 * math.sin(3 * a)
        e = 0.1 + 0.04 * math.sin(5 * a + 1)
        k.boule((r * math.cos(a), 0.05 + r * math.sin(a), 0.045 + 0.4 * e), (e * 1.5, e * 1.2, e), violet)
    for i in range(7):  # une volute au creux de la main
        t = i / 6
        a = 5.5 * t
        k.boule((0.6 + 0.15 * math.sin(a) * (0.4 + t), -0.47, 1.5 + 0.62 * t), 0.1 * (1 - 0.72 * t), violet)
    p = k.P((0.6, -1.0, 1.6))
    lampe(p.x, p.y, p.z, 14, (0.7, 0.4, 1))
    c.tete(lum, chev, ('#8c3c58', '#b05c78'), 0.012, 0.95, True)
    z = c.z
    k.boule((0, 0.05, z + 0.055), (0.25, 0.23, 0.25), chev)
    k.boule((0, 0.15, z - 0.24), (0.25, 0.12, 0.42), chev)
    for s in (-1, 1):
        k.courbe([(0.01 * s, -0.18, z + 0.23), (0.15 * s, -0.19, z + 0.15), (0.225 * s, -0.11, z - 0.03), (0.23 * s, -0.15, z - 0.3), (0.2 * s, -0.25, z - 0.55), (0.24 * s, -0.25, z - 0.72)], (0.065, 0.012), chev, 5)
    k.tour((0, 0.01, z + 0.12), [(0.255, 0), (0.255, 0.03)], arg, 26)
    k.baton((0, -0.245, z + 0.1), (0, -0.23, z + 0.32), 0.045, 0.005, arg, 4)
    for s in (-1, 1):
        k.baton((0.09 * s, -0.22, z + 0.13), (0.1 * s, -0.21, z + 0.25), 0.03, 0.004, arg, 4)
    k.boule((0, -0.255, z + 0.13), (0.028, 0.02, 0.035), lum)
    return cadre(4.0, 1.52, 118)


if __name__ == '__main__':
    import traceback

    for nom in sys.argv[sys.argv.index('--') + 1 :]:
        vider()
        try:
            reglage = globals()[nom]()
            rendre(os.path.abspath(os.path.join(M.SORTIE, 'carte', f'h_{nom}.png')), pixels=int(os.environ.get('PIXELS', 1024)), echantillons=int(os.environ.get('ECH', 32)), **reglage)
        except Exception:
            traceback.print_exc()
