"""Les troupes de base des Elfes aux rangs II à V, et le geste de leur attaque.

  python scripts/rendre_peuple.py elfes danselame2 danselame2@3     (voir rendre_peuple.py, puis exporter_peuples.py)

Les mêmes elfes que dans troupes_peuples.py, et les mêmes matières : la feuille, le bois vivant, l'argent, le bleu de la lune.
À chaque rang sa silhouette : II le vent et les feuilles, III l'argent, IV l'écorce et les bois, V la lumière.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from troupes_peuples import *  # noqa: E402,F403
import bpy  # noqa: E402
import gestes as G  # noqa: E402
import gestes_peuples as GP  # noqa: E402
from rangs2 import anneau, etoile  # noqa: E402
from troupes_peuples import K, R, TAILLE, SUIVI, TAU, bois, carquois, chouette, cuir, en_selle, selle  # noqa: E402

# --- Les matières ---


def vert():
    return matiere('vertE', '#24604e', '#38876c', 2.6)


def feuille():
    return matiere('feuille', '#6fae3c', '#9cd45a', 3)


def argentE():
    return matiere('argentE', '#a9b8c4', '#e6f0f4', 3, rugosite=0.3)


def lin():
    return matiere('linE', '#cfc8a8', '#ece6cc', 3)


def ecorce():
    return matiere('ecorceE', '#5c3e26', '#8c6240', 5)


def bois_clair():
    return matiere('boisB', '#b89a6c', '#e0c898', 4)


def bleu_lune():
    return matiere('bleuLune', '#4468a4', '#7ea4dc', 3)


def nuit():
    return matiere('nuitE', '#232c62', '#3c4c94', 2.6)


def orpale():
    return matiere('orPale', '#d0a84c', '#f8e4a0', 3, rugosite=0.3)


def nacre():
    return matiere('nacreE', '#d4d2dc', '#fbf8f4', 3, rugosite=0.35)


def lune():
    return matiere('luneE', '#5c9cf0', '#b4dcff', 3, lueur=0.55)


def seve():
    return matiere('seve', '#58e070', '#d0ffa0', 3, lueur=1.1)


def aurore():
    return matiere('auroreE', '#ff8440', '#ffd470', 2.4, lueur=1.0)


# --- Ce que tiennent les mains ---

_tenu = G.tenu


def tenu(obs, k, s, x=0.38, y=-0.1):
    """Comme dans gestes.py, mais les objets marqués par `tient` savent déjà quelle main ils suivent."""
    return _tenu([ob for ob in obs if 'tient' not in ob], k, s, x, y) + [ob for ob in obs if ob.get('tient') == s]


G.tenu = tenu


class tient:
    """Ce qu'on construit là-dedans suit la main `s` (-1 ou 1), ou seulement le corps (0)."""

    def __init__(self, s):
        self.s = s

    def __enter__(self):
        self.avant = set(bpy.context.scene.objects)

    def __exit__(self, *_):
        for ob in bpy.context.scene.objects:
            if ob not in self.avant and 'tient' not in ob:
                ob['tient'] = self.s


def brassards(h, mat, bord):
    """Un canon d'avant-bras à chaque bras : il suit le bras quand un geste le refait."""
    nu, k = h.bras, h.k

    def bras(s, m):
        nu(s, m)
        avant = set(bpy.context.scene.objects)
        m = Vector(m)
        ep = Vector((0.27 * s * h.w, 0, 0.92 + h.b))
        co = ep.lerp(m, 0.52) + Vector((0.09 * s, 0.05, -0.09))
        k.baton(co.lerp(m, 0.12), co.lerp(m, 0.8), 0.125, 0.1, mat)
        k.baton(co.lerp(m, 0.72), co.lerp(m, 0.86), 0.115, 0.115, bord)
        h.pieces[s] += [ob for ob in bpy.context.scene.objects if ob not in avant]

    h.bras = bras
    for s in (-1, 1):
        bras(s, h.mains[s])


# --- L'armure et les parures ---


def pointue(k, a, d, l, w, mat, normale=(0, -1, 0)):
    """Comme `k.plume`, mais en feuille pointue."""
    a, d = Vector(a), Vector(d).normalized()
    c = d.cross(Vector(normale)).normalized()
    s = [a + d * l * t + c * w * g for t, g in ((0, -0.32), (0.25, -0.5), (0.5, -0.47), (0.78, -0.25), (1, 0), (0.78, 0.25), (0.5, 0.47), (0.25, 0.5), (0, 0.32))]
    k.nappe(s, [tuple(range(len(s)))], mat, 0.04)


def pans(k, mats, long=0.36, large=0.22, milieu=None):
    """Les pans du tabard, en feuilles."""
    for x in (-0.25, 0.25, -0.13, 0.13):
        pointue(k, (x, -0.25 if abs(x) > 0.2 else -0.3, 0.6), (x * 0.35, -0.1, -1), long, large, mats[0 if abs(x) > 0.2 else 1], (x * 2.4, -1, 0))
    pointue(k, (0, -0.335, 0.6), (0, -0.12, -1), long + 0.08, large, milieu or mats[-1])


def ecailles(k, mat, bord=None, rangs=((0.74, 5), (0.9, 5))):
    """Un plastron d'écailles en feuilles ; `bord` : la matière de la rangée du haut."""
    for z, n in rangs:
        for i in range(n):
            a = R(-56 + 112 * i / (n - 1))
            k.plume((0.26 * math.sin(a), -0.265 * math.cos(a), z + 0.13), (0.1 * math.sin(a), -0.16, -1), 0.24, 0.18, bord if bord and z > 0.85 else mat, (math.sin(a), -math.cos(a), 0))


def feuilles_epaules(k, mats, l=0.25, w=0.17, n=3, z=1.08, x=0.2):
    """Des épaulières en feuilles, l'une sur l'autre."""
    for s in (-1, 1):
        for i in range(n):
            pointue(k, (x * s, -0.05, z - 0.05 * i), (s, -0.1, 0.1 - 0.36 * i), l, w * 1.1, mats[i % len(mats)], (0, -0.5, 1))


def capuchon(k, h, mats, haut=1.0):
    """Un capuchon pointu, couvert de feuilles, qui laisse voir le visage."""
    t = h.t
    k.boule((0, 0.1, t + 0.07), (0.38, 0.33, 0.37), mats[1])
    k.courbe([(0, 0.12, t + 0.26), (0.04, 0.22, t + 0.26 + 0.24 * haut), (0.16, 0.3, t + 0.26 + 0.4 * haut)], (0.24, 0.02), mats[1], 4, 14)
    for i in range(7):
        a = R(-96 + 32 * i)
        pointue(k, (0.37 * math.sin(a), -0.16, t + 0.06 + 0.37 * math.cos(a)), (0.25 * math.sin(a), 0.75, 0.55 * max(0, math.cos(a)) - 0.2), 0.34, 0.24, mats[i % 2], (math.sin(a), -0.5, math.cos(a)))


def col_feuilles(k, mats, l=0.26, w=0.16, n=9, z=1.05):
    for i in range(n):
        a = R(-96 + 192 * i / (n - 1))
        pointue(k, (0.24 * math.sin(a), 0.02 - 0.24 * math.cos(a), z), (math.sin(a), -math.cos(a) * 0.6, -0.9), l, w, mats[i % len(mats)], (0, -0.6, 1))


def jambieres(k, h, mat, bord):
    """Des grèves, et une feuille sur chaque genou."""
    for s in (-1, 1):
        x = 0.155 * s * h.w
        k.baton((x, -0.02, 0.36), (0.17 * s * h.w, -0.02, 0.12), 0.13, 0.12, mat)
        k.plume((x, -0.16, 0.25), (0, -0.1, 1), 0.24, 0.16, bord)


def casque_elfe(h, mat, bord, pointe=0.5):
    """Un casque ouvert, à la pointe élancée ; une feuille descend sur le front, deux sur les joues."""
    k, t = h.k, h.t
    k.tour((0, 0.02, t + 0.1), [(0.345, 0), (0.35, 0.07), (0.3, 0.21), (0.16, 0.33), (0.05, pointe * 0.9), (0.008, pointe)], mat, 24)
    k.tour((0, 0.02, t + 0.09), [(0.362, 0), (0.362, 0.055)], bord, 24)
    pointue(k, (0, -0.33, t + 0.36), (0, -0.12, -1), 0.24, 0.15, bord)
    for s in (-1, 1):
        k.plume((0.29 * s, -0.17, t + 0.14), (-0.12 * s, -0.08, -1), 0.36, 0.16, mat, (s, -0.8, 0))


def ailettes(k, h, mat, l=0.34, n=3, z=0.14, w=0.13):
    """Des ailes aux tempes."""
    for s in (-1, 1):
        for i in range(n):
            k.plume((0.31 * s, -0.04 + 0.04 * i, h.t + z + 0.04 * i), (s * (0.75 - 0.25 * i), 0.1, 0.6 + 0.3 * i), l + 0.07 * i, w, mat)


def ramure(k, tige, mat, r=0.05, cors=(), bouts=None):
    """Une branche, et ses cors : (où sur la tige, direction)."""
    k.courbe(tige, (r, r * 0.6), mat, 4, 8)
    a, b = Vector(tige[-2]), Vector(tige[-1])
    k.baton(b, b + (b - a).normalized() * r * 2.4, r * 0.6, 0.004, mat, 7)
    for j, d in cors:
        q = Vector(tige[j])
        k.baton(q, q + Vector(d), r * 0.8, r * 0.25, mat, 7)
        if bouts:
            pointue(k, q + Vector(d) * 0.75, d, 0.26, 0.17, bouts)


def bois_de_tete(k, h, mat, e=1.0, feuilles=None, r=0.05):
    """Des bois de cerf, portés en couronne."""
    for s in (-1, 1):
        p = [(0.2 * s, -0.02, h.t + 0.28), (0.2 * s + 0.2 * s * e, 0.02, h.t + 0.28 + 0.14 * e), (0.2 * s + 0.26 * s * e, 0.02, h.t + 0.28 + 0.44 * e)]
        ramure(k, p, mat, r, ((1, (0.2 * s * e, 0, 0.1 * e)), (1, (-0.06 * s * e, 0, 0.24 * e))), feuilles)


def rayons(k, q, mat, r=0.34, l=0.34, w=0.13, n=9, ouvre=100):
    """Une gloire derrière la tête : des rayons en éventail, un long, un court."""
    for i in range(n):
        a = R(-ouvre + 2 * ouvre * i / (n - 1))
        d = (math.sin(a), 0, math.cos(a))
        k.plume((q[0] + r * d[0], q[1], q[2] + r * d[2]), d, l if i % 2 == 0 else l * 0.6, w, mat)


def ruban(k, a, b, onde, l, mat, tours=1.0, n=14):
    """Un pan d'étoffe que le vent emporte de `a` vers `b` ; `l` : sa largeur aux deux bouts."""
    a, b, s = Vector(a), Vector(b), []
    for i in range(n + 1):
        t = i / n
        q = a.lerp(b, t) + Vector((0, 0.05 * math.sin(7 * t), onde * math.sin(TAU * tours * t) * t ** 0.5))
        e = (l[0] + (l[1] - l[0]) * t) / 2
        s += [q + Vector((0, 0, e)), q - Vector((0, 0, e))]
    k.nappe(s, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], mat, 0.03, True)


def croissant(k, q, r, mat, ep=0.07, rot=0):
    """Un croissant de lune, face à nous."""
    c = [(r * math.cos(R(a)), r * math.sin(R(a))) for a in range(40, 321, 20)]
    c += [(0.3 * r + 0.78 * r * math.cos(R(a)), 0.78 * r * math.sin(R(a))) for a in range(300, 59, -20)]
    k.plaque(q, c, ep, mat, (0, 0, rot), 0.01)


def dans_axe(k, a, b):
    """Un repère posé en `b`, qui pointe dans le prolongement de `a` → `b`."""
    a, b = k.P(a), k.P(b)
    return K(m=Matrix.Translation(b) @ (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Scale(k.e, 4), e=k.e)


def lueur_en(k, q, force, coul):
    p = k.P(q)
    lampe(p.x, p.y, p.z, force, coul)


VERTE, BLEUE, DOREE = (0.5, 1, 0.5), (0.55, 0.78, 1), (1, 0.76, 0.42)


# --- Danselames ---


def lame(k, main, penche, sens, fer, garde, long=1.0, large=0.06, courbe=0.36, coeur=None, feuille_=False, poignee=None):
    """Une lame elfique plus large, tenue dans `main`. `coeur` : une gouttière d'une autre matière ; `feuille_` : un fer en feuille."""
    with tient(1 if main[0] > 0 else -1):
        a = k.ici(main[0], main[1] - 0.03, main[2], 0, 0, R(penche))
        a.baton((0, 0, -0.18), (0, 0, 0.13), 0.038, 0.042, poignee or cuir(), 8)
        a.boule((0, 0, -0.2), 0.055, garde)

        def contour(g, t0=0.0, t1=1.0):
            dos, fil = [], []
            for i in range(12):
                t = t0 + (t1 - t0) * i / 11
                u = i / 11
                x = courbe * t * t * long
                l = g * ((0.45 + 0.75 * math.sin(math.pi * u ** 0.75)) if feuille_ else (0.75 + 0.5 * math.sin(math.pi * u))) * min(1, 3.4 * (1 - u))
                dos.append((sens * (x - l), 0.13 + 0.86 * t * long))
                fil.append((sens * (x + l), 0.13 + 0.86 * t * long - 0.05 * t))
            return (fil + dos[::-1][1:])[::sens]

        a.plaque((0, -0.025, 0), contour(large), 0.05, fer, biseau=0.012)
        if coeur:
            a.plaque((0, -0.04, 0), contour(large * 0.36, 0.06, 0.8), 0.08, coeur)
        for s in (-1, 1):
            a.plume((0, -0.03, 0.12), (s, 0, 0.4), 0.2, 0.11, garde)
    return a


def danseur(habit, manches, jambes, bottes, cheveux, yeux='#3a7a3a', large=1.0):
    k = K(0, 0, 0, TAILLE)
    h = Homme(k, 'elfe', habit=habit, manches=manches, jambes=jambes, bottes=bottes, mains=((-0.62, -0.24, 1.0), (0.56, -0.38, 0.6)), yeux=yeux, large=large)
    h.cheveux(cheveux, True)
    h.sourcils(cheveux, -0.005)
    return k, h


def danselame2():  # Lames du vent
    ciel, blanc = matiere('cielE', '#5cb4a8', '#98e0cc', 2.6), matiere('blancE', '#d8e4e0', '#f8fffc', 3)
    k, h = danseur(vert(), lin(), matiere('jambesE', '#4a4038', '#6a5c4e', 4), matiere('bottesE', '#2c4a3c', '#3f6654', 4), matiere('blondE', '#c4a050', '#ecd08a', 4))
    h.cape(ciel, 0.56, 0.36)
    # L'écharpe, que le vent emporte
    k.tour((0, 0.01, 0.95), [(0.33, -0.02), (0.31, 0.08), (0.2, 0.18)], ciel, 24, lambda a, i: 1 + 0.05 * math.sin(5 * a))
    ruban(k, (0.1, 0.2, 1.06), (1.02, 0.3, 1.22), 0.09, (0.2, 0.3), ciel)
    ruban(k, (-0.06, 0.24, 1.0), (-0.72, 0.84, 1.0), 0.08, (0.18, 0.28), blanc, 1.2)  # celui-ci se voit quand il frappe
    ecailles(k, argentE(), None, ((0.72, 5), (0.86, 5)))
    pans(k, (ciel, vert()), 0.38, milieu=blanc)
    feuilles_epaules(k, (blanc, ciel), 0.32, 0.18)
    h.ceinture(argentE())
    brassards(h, ciel, argentE())
    k.tour((0, 0, h.t + 0.13), [(0.335, 0), (0.335, 0.055)], argentE(), 24)
    for i, m in enumerate((blanc, ciel, blanc)):  # l'aigrette, couchée par le vent
        pointue(k, (0.2, -0.16 + 0.05 * i, h.t + 0.22), (1, 0.15, 0.85 - 0.38 * i), 0.56 - 0.05 * i, 0.16, m)
    k.boule((0, -0.345, h.t + 0.17), (0.055, 0.03, 0.07), matiere('joyauV', '#50d8d0', '#c0fff4', 3, lueur=0.9))
    lame(k, (-0.62, -0.24, 1.0), -14, 1, argentE(), ciel, 1.04, 0.07, 0.42, ciel)
    lame(k, (0.56, -0.38, 0.6), 58, -1, argentE(), ciel, 0.94, 0.07, 0.42, ciel)
    corps()
    return cadre(3.4, 1.05, 106)


def danselame3():  # Danseurs d'argent
    a, b = argentE(), bleu_lune()
    k, h = danseur(b, a, a, a, matiere('blondE', '#c4a050', '#ecd08a', 4), '#4a6ac0')
    h.cape(nuit(), 0.58, 0.24)
    plastron(k, h, a, b)
    pans(k, (a, b), 0.4, milieu=a)
    jambieres(k, h, a, b)
    epaules(k, h, a, 0.16)
    feuilles_epaules(k, (a, b, a), 0.36, 0.2, 3, 1.12)
    h.ceinture(b)
    croissant(k, (0, -0.36, 0.86), 0.11, lune(), 0.04, 90)
    brassards(h, a, b)
    casque_elfe(h, a, b, 0.46)
    croissant(k, (0, -0.02, h.t + 0.66), 0.24, lune(), 0.08, -90)  # la lune au cimier
    ailettes(k, h, a, 0.36, 3, 0.16, 0.14)
    lame(k, (-0.62, -0.24, 1.0), -14, 1, a, b, 1.06, 0.085, 0.36, lune())
    lame(k, (0.56, -0.38, 0.6), 58, -1, a, b, 0.96, 0.085, 0.36, lune())
    corps()
    return cadre(3.4, 1.1, 106)


def danselame4():  # Gardes de l'orée
    e, f, v = ecorce(), feuille(), matiere('mousseE', '#3c6a2c', '#5c9440', 3)
    k, h = danseur(v, e, e, e, matiere('chatainE', '#8c5a34', '#b88450', 4), large=1.08)
    h.cape(v, 0.64, 0.1)
    for s in (-1, 1):  # la cape se termine en feuilles
        for i in range(5):
            t = i / 4
            k.plume((s * (0.34 + 0.3 * t), 0.14 + 0.05 * t, 0.96 - 0.72 * t), (s, 0, -0.8), 0.27, 0.19, f if i % 2 == 0 else v)
    plastron(k, h, e)
    ecailles(k, e, f, ((0.76, 5), (0.92, 5)))
    pans(k, (e, f), 0.42, 0.24, f)
    jambieres(k, h, e, f)
    epaules(k, h, e, 0.2)
    feuilles_epaules(k, (f, e, f), 0.38, 0.23, 3, 1.16)
    h.ceinture(bois_clair())
    k.boule((0, -0.37, 0.88), (0.085, 0.05, 0.1), seve())
    brassards(h, e, f)
    k.tour((0, 0, h.t + 0.11), [(0.34, 0), (0.345, 0.1)], e, 24, lambda a, i: 1 + 0.03 * math.sin(7 * a))
    for i in range(7):  # la couronne de feuilles
        a = R(-90 + 30 * i)
        k.plume((0.32 * math.sin(a), -0.32 * math.cos(a), h.t + 0.15), (0.4 * math.sin(a), -0.3 * math.cos(a), 1), 0.24, 0.16, f, (math.sin(a), -math.cos(a), 0))
    bois_de_tete(k, h, bois_clair(), 1.05, None, 0.06)
    fer = matiere('ferF', '#8cbc8c', '#d8f4cc', 3, rugosite=0.3)
    lame(k, (-0.62, -0.24, 1.0), -14, 1, fer, e, 1.06, 0.12, 0.26, seve(), True, e)
    lame(k, (0.56, -0.38, 0.6), 58, -1, fer, e, 0.96, 0.12, 0.26, seve(), True, e)
    lueur_en(k, (0, -0.9, 0.9), 6, VERTE)
    corps()
    return cadre(3.6, 1.1, 108)


def danselame5():  # Lames de l'aurore
    o, n, l = orpale(), nacre(), aurore()
    rose = matiere('roseE', '#d8785c', '#f8b488', 2.2)
    k, h = danseur(n, n, n, n, matiere('blondP', '#d0a04c', '#f4d488', 4), '#c07a30', 1.06)
    h.cape(rose, 0.68, 0.06)
    plastron(k, h, n, o)
    ecailles(k, n, o, ((0.76, 5), (0.92, 5)))
    pans(k, (n, o), 0.46, 0.24, rose)
    jambieres(k, h, n, o)
    epaules(k, h, o, 0.19)
    feuilles_epaules(k, (n, o, n), 0.42, 0.22, 3, 1.16)
    h.ceinture(o)
    soleil_or(k, (0, -0.39, 0.9), 0.14, l, (0, 0, 0))
    brassards(h, n, o)
    k.tour((0, 0, h.t + 0.12), [(0.34, 0), (0.345, 0.07)], o, 24)
    for i in range(5):  # la couronne, comme un soleil qui se lève
        a = R(-60 + 30 * i)
        k.plume((0.33 * math.sin(a), -0.33 * math.cos(a), h.t + 0.15), (0.5 * math.sin(a), 0, 1), 0.3 - 0.05 * abs(i - 2), 0.13, o, (math.sin(a), -math.cos(a), 0))
    k.boule((0, -0.36, h.t + 0.17), (0.055, 0.03, 0.07), l)
    rayons(k, (0, 0.3, h.t + 0.1), l, 0.34, 0.42, 0.17, 11, 100)
    lame(k, (-0.62, -0.24, 1.0), -14, 1, l, o, 1.08, 0.095, 0.4, nacre())
    lame(k, (0.56, -0.38, 0.6), 58, -1, l, o, 0.98, 0.095, 0.4, nacre())
    lueur_en(k, (-0.8, -0.9, 1.4), 9, DOREE)
    lueur_en(k, (0.7, -1.0, 0.7), 7, DOREE)
    corps()
    return cadre(3.6, 1.1, 110)


# --- Sentinelles ---


def grand_arc(k, h, mat, r=0.045, bout=None, corde=None, hampe=None, pointe=None, gros=1.0):
    """L'arc long : sa branche du haut monte plus que celle du bas. Il laisse dans SUIVI ce que le tir doit retrouver."""
    m, t = Vector((-0.64, -0.36, 0.96)), Vector((-0.04, -0.44, 1.0))
    ht, bs = m + Vector((0.22, 0, h)), m + Vector((0.22, 0, -0.82))
    k.courbe([ht + Vector((0.14, 0, 0.1)), ht, m + Vector((-0.04, 0, h * 0.5)), m, m + Vector((-0.04, 0, -0.42)), bs, bs + Vector((0.12, 0, -0.03))], (r, r), mat, 5)
    if bout:
        k.plume(ht + Vector((0.02, -0.03, 0)), (0.6, 0, 1), 0.24, 0.13, bout)
        k.plume(bs + Vector((0.02, -0.03, 0)), (0.9, 0, -0.5), 0.2, 0.12, bout)
    k.baton(m - Vector((0, 0, 0.13)), m + Vector((0, 0, 0.13)), r * 1.45, r * 1.45, cuir(), 10)
    fil = []
    for q in (ht, bs):
        k.baton(q, t, 0.012, 0.012, corde or ivoire(), 5)
        fil.append(list(bpy.context.scene.objects)[-1])
    n = len(bpy.context.scene.objects)
    k.baton(t, m + Vector((-0.28, 0, 0)), 0.02 * gros, 0.02 * gros, hampe or bois_clair(), 6)
    k.baton(m + Vector((-0.24, 0, 0)), m + Vector((-0.47, 0, 0)), 0.07 * gros ** 0.5, 0.004, pointe or argentE(), 6)
    for d in (-1, 1):
        k.plume(t + Vector((-0.02, -0.02, 0)), (1, 0, 0.45 * d), 0.14, 0.07, pointe or argentE())
    SUIVI['arc'] = dict(corde=fil, fleche=list(bpy.context.scene.objects)[n:], bouts=(ht, bs), tire=t, mat=corde or ivoire())
    return m, ht, bs


def tireur(habit, manches, jambes, bottes, cheveux, yeux='#3a7a3a', large=1.0):
    k = K(0.08, 0, 0, TAILLE)
    h = Homme(k, 'elfe', habit=habit, manches=manches, jambes=jambes, bottes=bottes, mains=((-0.64, -0.34, 0.96), (-0.02, -0.42, 1.0)), yeux=yeux, large=large)
    h.cheveux(cheveux, True)
    h.sourcils(cheveux, -0.005)
    return k, h


def sentinelle2():  # Sentinelles des cimes
    f, v = feuille(), matiere('vertF', '#3c6a34', '#5a9248', 2.6)
    k, h = tireur(vert(), lin(), matiere('jambesE', '#4a4038', '#6a5c4e', 4), matiere('bottesE', '#2c4a3c', '#3f6654', 4), matiere('chatainE', '#8c5a34', '#b88450', 4))
    h.cape(v, 0.54, 0.2)
    capuchon(k, h, (f, v))
    col_feuilles(k, (f, v), 0.28, 0.18)
    pans(k, (v, vert()), 0.36, milieu=f)
    h.ceinture(cuir())
    brassards(h, cuir(), f)
    carquois(k, 0.3, 0.24, 0.68, '#9cd45a')
    m, ht, bs = grand_arc(k, 0.94, ecorce(), 0.05, f, pointe=argentE())
    k.plume(m + Vector((-0.03, -0.02, 0.42)), (-1, 0, 0.7), 0.2, 0.13, f)
    k.plume(m + Vector((-0.03, -0.02, -0.4)), (-1, 0, 0.3), 0.18, 0.12, f)
    corps()
    return cadre(3.4, 1.08, 106)


def sentinelle3():  # Flèches d'argent
    a, b = argentE(), bleu_lune()
    k, h = tireur(b, b, a, a, matiere('chatainE', '#8c5a34', '#b88450', 4), '#4a6ac0')
    h.cape(nuit(), 0.56, 0.2)
    plastron(k, h, a, b)
    ecailles(k, a, None, ((0.9, 5),))
    pans(k, (b, a), 0.38, milieu=b)
    jambieres(k, h, a, b)
    epaules(k, h, a, 0.15)
    feuilles_epaules(k, (a, b), 0.31, 0.18, 2, 1.1)
    h.ceinture(b)
    brassards(h, a, b)
    casque_elfe(h, a, b, 0.44)
    for s, l in ((1, 0.56), (-1, 0.44)):  # deux longues plumes blanches
        for i in range(2):
            k.plume((0.26 * s, 0.06, h.t + 0.2), (s * (0.5 + 0.4 * i), 0.2, 1), l - 0.1 * i, 0.16, matiere('blancE', '#d8e4e0', '#f8fffc', 3))
    carquois(k, 0.3, 0.24, 0.68, '#dfe9f0')
    m, ht, bs = grand_arc(k, 0.96, a, 0.052, b, lune(), a, a, 1.3)
    for z in (0.34, -0.34):  # l'arc porte des ailes
        for i in range(2):
            k.plume(m + Vector((-0.04, -0.02, z * (1 - 0.3 * i))), (-1, 0, (1.1 - 0.5 * i) * (1 if z > 0 else -1)), 0.26 - 0.05 * i, 0.13, a)
    corps()
    return cadre(3.4, 1.1, 106)


def sentinelle4():  # Yeux de la forêt
    e, f, v, s_ = ecorce(), feuille(), matiere('mousseE', '#3c6a2c', '#5c9440', 3), seve()
    k, h = tireur(v, v, e, e, matiere('cheveuxF', '#3c2a20', '#5c4030', 4), '#3a7a3a', 1.06)
    h.cape(v, 0.64, 0.08)
    for s in (-1, 1):
        for i in range(5):
            t = i / 4
            k.plume((s * (0.34 + 0.3 * t), 0.14 + 0.05 * t, 0.92 - 0.7 * t), (s, 0, -0.9), 0.26, 0.19, v if i % 2 == 0 else f)
    plastron(k, h, e)
    col_feuilles(k, (v, f), 0.32, 0.2, 9, 1.08)
    pans(k, (e, v), 0.42, 0.24, f)
    jambieres(k, h, e, f)
    h.ceinture(bois_clair())
    brassards(h, e, f)
    # Le masque d'écorce, et ses yeux qui luisent
    k.boule((0, 0.09, h.t + 0.08), (0.37, 0.33, 0.35), v)
    k.plaque((0, -0.36, h.t + 0.02), [(-0.27, 0.2), (-0.13, 0.25), (0, 0.33), (0.13, 0.25), (0.27, 0.2), (0.28, 0.0), (0.16, -0.08), (0.06, -0.06), (0, -0.16), (-0.06, -0.06), (-0.16, -0.08), (-0.28, 0.0)], 0.09, e, biseau=0.02)
    for s in (-1, 1):
        k.boule((0.12 * s, -0.37, h.t + 0.06), (0.075, 0.03, 0.05), s_, ry=18 * s)
        k.plume((0.2 * s, -0.3, h.t + 0.22), (0.9 * s, 0, 0.6), 0.28, 0.16, f)
    bois_de_tete(k, h, bois_clair(), 1.0, None, 0.058)
    chouette(k, (0.42, -0.02, 1.08))
    carquois(k, 0.3, 0.26, 0.5, '#9cd45a')
    m, ht, bs = grand_arc(k, 0.98, e, 0.062, f, s_, bois_clair(), s_, 1.4)
    for z, d in ((0.5, 0.9), (0.25, 0.3), (-0.3, -0.3), (-0.55, -0.8)):
        k.plume(m + Vector((-0.03, -0.02, z)), (-1, 0, d), 0.22, 0.15, f)
    lueur_en(k, (-0.9, -0.9, 1.0), 6, VERTE)
    corps()
    return cadre(3.6, 1.1, 108)


def sentinelle5():  # Archers d'étoiles
    o, a, l, n = orpale(), argentE(), matiere('etoileE', '#78b8ff', '#d4ecff', 3, lueur=0.95), nuit()
    k, h = tireur(n, n, a, a, matiere('chatainCl', '#a06a3c', '#d09c60', 4), '#4a6ac0', 1.06)
    h.cape(n, 0.72, 0.05)
    for x, y, z, r in ((-0.56, 0.1, 0.62, 0.07), (-0.66, 0.16, 0.34, 0.055), (0.56, 0.1, 0.6, 0.075), (0.68, 0.16, 0.3, 0.06), (0.5, 0.12, 0.36, 0.045), (-0.48, 0.1, 0.24, 0.05)):
        etoile(k, (x, y, z), r, l)
    plastron(k, h, a, o)
    ecailles(k, a, o, ((0.76, 5), (0.92, 5)))
    pans(k, (a, n), 0.46, 0.24, o)
    jambieres(k, h, a, o)
    epaules(k, h, a, 0.19, o)
    feuilles_epaules(k, (a, o), 0.38, 0.21, 2, 1.16)
    h.ceinture(o)
    brassards(h, a, o)
    k.tour((0, 0, h.t + 0.12), [(0.34, 0), (0.345, 0.07)], o, 24)
    etoile(k, (0, -0.39, h.t + 0.22), 0.15, l)
    # Une constellation derrière la tête
    c = [(0.52 * math.sin(R(t)), 0.3, h.t + 0.1 + 0.52 * math.cos(R(t))) for t in (-100, -66, -33, 0, 33, 66, 100)]
    for p, q in zip(c, c[1:]):
        k.baton(p, q, 0.028, 0.028, o, 7)
    for i, q in enumerate(c):
        etoile(k, (q[0], q[1] - 0.04, q[2]), 0.2 if i == 3 else 0.15 if i % 2 else 0.11, l)
    m, ht, bs = grand_arc(k, 1.0, o, 0.058, l, l, l, l, 1.8)
    etoile(k, m + Vector((-0.02, -0.09, 0)), 0.16, l)
    for z in (0.46, -0.42):
        for i in range(2):
            k.plume(m + Vector((-0.04, -0.02, z * (1 - 0.35 * i))), (-1, 0, (1.1 - 0.5 * i) * (1 if z > 0 else -1)), 0.3 - 0.06 * i, 0.14, a)
    lueur_en(k, (-0.9, -0.9, 1.1), 11, BLEUE)
    corps()
    return cadre(3.6, 1.12, 110)


# --- Cavaliers de cerf ---


def grand_cerf(k, robe, clair, ram, sabot, e=1.0, cors=3, feuilles=None, oeil=None):
    """Le cerf de troupes_peuples.py, d'une autre robe ; `e` et `cors` : l'ampleur de sa ramure. Rend le repère de sa tête."""
    k.pattes(robe, sabot, ((0.4, 0.15, 0.06), (0.44, -0.16, 0.14), (-0.46, 0.15, -0.06), (-0.42, -0.16, 0.02)), (0.13, 0.066), 0.74, (0.09, 0.08, 0.085))
    k.boule((-0.04, 0, 0.95), (0.62, 0.27, 0.29), robe)
    k.boule((-0.42, 0, 0.98), (0.29, 0.28, 0.3), robe)
    k.boule((0.4, 0, 1.0), (0.27, 0.27, 0.32), robe)
    k.boule((0.52, 0, 0.98), (0.19, 0.2, 0.27), clair, 0.2, 3)
    k.courbe([(0.44, 0, 1.08), (0.74, 0, 1.28), (0.96, 0, 1.55)], (0.24, 0.13), robe, 4)
    k.boule((-0.7, 0, 1.08), (0.11, 0.09, 0.13), clair)
    t = k.ici(0.26, 0, -0.13)
    t.boule((0.72, 0, 1.72), (0.18, 0.155, 0.165), robe)
    t.baton((0.76, 0, 1.7), (1.07, 0, 1.52), 0.135, 0.075, robe, 12)
    t.boule((1.08, 0, 1.52), (0.075, 0.075, 0.065), noir())
    for s in (-1, 1):
        t.boule((0.83, 0.125 * s, 1.75), (0.045, 0.035, 0.052), oeil or noir())
        t.baton((0.64, 0.12 * s, 1.78), (0.56, 0.34 * s, 1.86), 0.07, 0.01, robe, 7)
        b = lambda x, y, z: (0.68 + (x - 0.68) * e, (0.07 + (y - 0.07) * e) * s, 1.84 + (z - 1.84) * e)
        tige = [b(0.68, 0.07, 1.84), b(0.64, 0.3, 1.98), b(0.72, 0.46, 2.2), b(0.9, 0.46, 2.42)]
        d = [(1, (0.26, 0, 0.2)), (2, (0.28, -0.04, 0.1)), (2, (-0.1, 0.04, 0.26)), (3, (0.02, -0.16, 0.16)), (1, (0.06, 0.16, 0.16)), (3, (0.2, 0.06, 0.02))][:cors]
        ramure(t, tige, ram, 0.07 + 0.012 * (e - 1) * 5, [(j, (q[0] * e, q[1] * s * e, q[2] * e)) for j, q in d], feuilles)
    return t


def collier(k, a, b, mats, r=0.24, l=0.25, w=0.17, n=12):
    """Un collier de feuilles au cou du cerf : il pointe de `a` vers `b`, les feuilles retombent en arrière."""
    c = dans_axe(k, a, b)
    c.tour((0, 0, -0.03), [(r, 0), (r * 0.97, 0.07)], mats[0], 20)
    for i in range(n):
        t = TAU * i / n
        x, y = math.cos(t), math.sin(t)
        pointue(c, (r * x, r * y, 0.03), (0.42 * x, 0.42 * y, -1), l, w, mats[i % len(mats)], (x, y, 0.4))


def harnais(k, t, mat, bord, plein=False):
    """L'armure du cerf : le chanfrein, l'encolure, le poitrail et ses colliers de feuilles ; `plein` : aussi la croupe."""
    t.baton((0.74, 0, 1.76), (1.0, 0, 1.585), 0.145, 0.095, mat, 10)
    pointue(t, (0.68, 0, 1.9), (1, 0, -0.62), 0.42, 0.15, bord, (0.6, 0, 1))
    k.boule((0.46, 0, 1.0), (0.27, 0.3, 0.3), mat)
    k.courbe([(0.46, 0, 1.1), (0.74, 0, 1.28), (0.93, 0, 1.51)], (0.255, 0.15), mat, 4)
    collier(k, (0.4, 0, 1.0), (0.58, 0, 1.15), (bord, mat), 0.275, 0.3, 0.19)
    if plein:
        collier(k, (0.7, 0, 1.24), (0.83, 0, 1.37), (bord,), 0.19, 0.2, 0.15, 9)
        k.boule((-0.45, 0, 1.0), (0.32, 0.31, 0.3), mat)
        for s in (-1, 1):
            for i in range(3):
                pointue(k, (-0.34 - 0.13 * i, 0.27 * s, 1.18 - 0.02 * i), (-0.3, 0.3 * s, -1), 0.5 - 0.04 * i, 0.24, bord if i % 2 == 0 else mat, (-0.1 * i, s, 0.2))


def renes(k, mat):
    for s in (-1, 1):
        k.baton((1.24, 0.08 * s, 1.43), (0.25, 0.14 * s, 1.44), 0.018, 0.018, mat, 5)


def cavalier_elfe(k, habit, manches, cheveux, yeux='#3a7a3a', large=0.95):
    c, h = en_selle(k, 0.8, race='elfe', habit=habit, manches=manches, mains=((-0.48, -0.2, 0.84), (0.32, -0.42, 0.74)), yeux=yeux, large=large)
    h.cheveux(cheveux, True)
    h.sourcils(cheveux, -0.005)
    return c, h


def lance_elfe(c, hampe, fer, garde, l=0.46, w=0.11, r=0.036, flamme_=None):
    """La lance : un fer en feuille, à quatre pans pour se voir de partout, et sa garde de deux feuilles."""
    with tient(-1):
        a, b = Vector((-0.56, 0.08, 0.1)), Vector((-0.46, -0.42, 1.84))
        c.baton(a, b, r, r, hampe, 8)
        f = dans_axe(c, a, b)
        f.tour((0, 0, -0.03), [(0.035, 0), (w, l * 0.36), (w * 0.72, l * 0.66), (0.004, l)], fer, 4, lisse=False, rot=(45, 0, 0))
        f.boule((0, 0, -0.04), r * 1.7, garde)
        for s in (-1, 1):
            f.plume((0, 0, -0.06), (s, 0, 0.5), 0.2, 0.11, garde)
        if flamme_:  # un fanion en forme de feuille
            u = (b - a).normalized()
            q = a + u * 1.62
            c.nappe([q, q - u * 0.34, q + Vector((-0.24, 0.2, -0.38)), q + Vector((-0.5, 0.36, -0.3)), q + Vector((-0.26, 0.2, -0.05))], [(0, 1, 2, 3, 4)], flamme_, 0.03)
    return f


def cavalier_de_cerf2():  # Coureurs des bois
    k = K(-0.06, 0.05, -34, 1.05)
    f, v = feuille(), matiere('vertF', '#3c6a34', '#5a9248', 2.6)
    clair = matiere('clairCerf', '#d8c4a0', '#f0e2c8', 3)
    t = grand_cerf(k, matiere('robeRousse', '#9c4e28', '#cc7a42', 3), clair, matiere('boisCerf', '#a89070', '#d8c4a0', 4), matiere('sabotC', '#3a2c24', '#544236', 4), 1.1, 4)
    for s in (-1, 1):  # des taches claires
        for x, z in ((-0.5, 1.12), (-0.6, 0.98), (-0.42, 0.96), (0.3, 1.12), (0.36, 0.96)):
            k.boule((x, 0.25 * s, z), (0.05, 0.035, 0.05), clair)
    collier(k, (0.5, 0, 1.08), (0.68, 0, 1.23), (f, v), 0.235, 0.27, 0.19)
    selle(k, v, f, matiere('jambesE', '#4a4038', '#6a5c4e', 4), matiere('bottesE', '#2c4a3c', '#3f6654', 4), 1.16, 0.3)
    renes(k, f)
    c, h = cavalier_elfe(k, vert(), lin(), matiere('cheveuxCC', '#5a3424', '#844e34', 4))
    h.cape(v, 0.5, 0.42)
    capuchon(c, h, (f, v), 0.45)
    col_feuilles(c, (f, v), 0.27, 0.18)
    h.ceinture(cuir())
    brassards(h, cuir(), f)
    lance_elfe(c, ecorce(), argentE(), f, 0.46, 0.11, 0.036, f)
    corps()
    return cadre(4.3, 1.45, 128)


def cavalier_de_cerf3():  # Cerfs d'argent
    k = K(-0.06, 0.05, -34, 1.05)
    a, b = argentE(), bleu_lune()
    t = grand_cerf(k, matiere('robeArgent', '#98a4b8', '#d4dce8', 2.4), matiere('blancE', '#d8e4e0', '#f8fffc', 3), a, nuit(), 1.15, 5)
    harnais(k, t, a, b)
    selle(k, b, a, a, a, 1.16, 0.3)
    renes(k, a)
    c, h = cavalier_elfe(k, b, a, matiere('cheveuxCC', '#5a3424', '#844e34', 4), '#4a6ac0')
    h.cape(nuit(), 0.54, 0.36)
    plastron(c, h, a, b)
    ecailles(c, a, None, ((0.9, 5),))
    epaules(c, h, a, 0.15)
    feuilles_epaules(c, (a, b), 0.3, 0.19, 2, 1.1)
    h.ceinture(b)
    brassards(h, a, b)
    casque_elfe(h, a, b, 0.42)
    ailettes(c, h, a, 0.28, 2, 0.16, 0.14)
    lance_elfe(c, a, a, b, 0.48, 0.12, 0.038, b)
    corps()
    return cadre(4.4, 1.46, 131)


def cavalier_de_cerf4():  # Lances sylvestres
    k = K(-0.06, 0.05, -34, 1.05)
    e, f, v = ecorce(), feuille(), matiere('mousseE', '#3c6a2c', '#5c9440', 3)
    t = grand_cerf(k, matiere('robeSombre', '#3e2a22', '#5e4234', 3), v, bois_clair(), e, 1.25, 5, f, seve())
    harnais(k, t, v, f, True)
    selle(k, v, f, e, e, 1.16, 0.32)
    renes(k, f)
    c, h = cavalier_elfe(k, v, e, matiere('chatainE', '#8c5a34', '#b88450', 4), large=1.02)
    h.cape(v, 0.6, 0.34)
    plastron(c, h, e)
    ecailles(c, e, f, ((0.76, 5), (0.92, 5)))
    epaules(c, h, e, 0.19)
    feuilles_epaules(c, (f, e, f), 0.34, 0.22, 3, 1.15)
    h.ceinture(bois_clair())
    brassards(h, e, f)
    casque_elfe(h, e, f, 0.36)
    for s in (-1, 1):
        ramure(c, [(0.22 * s, 0, h.t + 0.3), (0.4 * s, 0.02, h.t + 0.3), (0.48 * s, 0.02, h.t + 0.37)], bois_clair(), 0.055, ((1, (0.0, 0, 0.16)),))
    lance_elfe(c, e, seve(), f, 0.52, 0.15, 0.046)
    lueur_en(c, (-0.6, -0.9, 1.7), 6, VERTE)
    corps()
    return cadre(4.5, 1.48, 134)


def cavalier_de_cerf5():  # Seigneurs des cerfs
    k = K(-0.06, 0.05, -34, 1.05)
    o, n, a = orpale(), nacre(), argentE()
    l = matiere('ramureL', '#ffb43c', '#ffe48c', 3, lueur=0.8)
    mer = matiere('emeraudeE', '#0e6a58', '#24a080', 2.6)
    t = grand_cerf(k, matiere('robeNeige', '#d4d4dc', '#fcfcfa', 2.4), n, l, o, 1.24, 6, None, l)
    harnais(k, t, a, o, True)
    selle(k, mer, o, n, n, 1.16, 0.32)
    renes(k, o)
    c, h = cavalier_elfe(k, n, n, matiere('blondP', '#d0a04c', '#f4d488', 4), '#2c8a70', 1.02)
    h.cape(mer, 0.72, 0.1)
    plastron(c, h, a, o)
    ecailles(c, a, o, ((0.76, 5), (0.92, 5)))
    epaules(c, h, o, 0.18)
    feuilles_epaules(c, (a, o, a), 0.36, 0.21, 3, 1.15)
    h.ceinture(o)
    brassards(h, a, o)
    c.tour((0, 0, h.t + 0.12), [(0.34, 0), (0.345, 0.08)], o, 24)
    c.boule((0, -0.36, h.t + 0.17), (0.055, 0.03, 0.07), matiere('joyauE', '#38c890', '#a0ffd8', 3, lueur=0.9))
    for s in (-1, 1):  # la couronne, des bois d'or
        ramure(c, [(0.22 * s, -0.1, h.t + 0.18), (0.4 * s, -0.06, h.t + 0.28), (0.45 * s, -0.04, h.t + 0.4)], o, 0.055, ((1, (-0.1 * s, 0, 0.16)), (1, (0.16 * s, 0, 0.04))))
    f = lance_elfe(c, o, l, a, 0.54, 0.14, 0.046)
    lueur_en(c, (-0.6, -0.9, 1.8), 7, DOREE)
    lueur_en(t, (1.2, -0.8, 2.2), 8, DOREE)
    corps()
    return cadre(4.6, 1.5, 136)


# --- Chantelunes ---


def chanteur(robe, bord, cheveux, yeux='#4a6ac0', large=1.0, manches=None):
    k = K(0.06, 0, 0, TAILLE)
    h = Homme(k, 'elfe', robe=robe, habit=robe, manches=manches or robe, mains=((-0.56, -0.28, 0.9), (0.54, -0.38, 0.9)), yeux=yeux, large=large)
    h.cheveux(cheveux, True)
    h.sourcils(cheveux, -0.01)
    h.ceinture(bord)
    k.tour((0, 0, 0.04), [(0.425 * large, 0), (0.415 * large, 0.07)], bord, 30, lambda a, i: 1 + 0.06 * math.sin(9 * a))
    return k, h


def sur_robe(z, a, large=1.0):
    """Un point de la robe, à la hauteur `z`, à l'angle `a` (degrés, 0 devant)."""
    d = (0.43 - 0.24 * z) * large * 0.96 + 0.035
    return (d * math.sin(R(a)), -d * math.cos(R(a)), z)


def baton_elfe(k, mat, haut=1.5, r=0.038):
    k.baton((-0.6, -0.3, 0), (-0.57, -0.3, haut), r, r * 1.1, mat, 8)


def chantelune2():  # Chanteurs d'étoiles
    l, a = matiere('etoileO', '#ffc440', '#ffec9c', 3, lueur=0.85), argentE()
    violet = matiere('violetE', '#3a2c78', '#5c48ac', 2.6)
    k, h = chanteur(violet, a, matiere('cheveuxL', '#26263c', '#40405e', 4))
    h.cape(nuit(), 0.58)
    for a_, z, r in ((-34, 0.34, 0.07), (-8, 0.22, 0.085), (22, 0.38, 0.075), (40, 0.2, 0.065), (4, 0.46, 0.055)):  # la robe semée d'étoiles
        etoile(k.ici(*sur_robe(z, a_), R(a_)), (0, -0.02, 0), r, l)
    k.tour((0, 0, 0.9), [(0.37, -0.04), (0.31, 0.1), (0.17, 0.2)], a, 26, lambda x, i: 1 + (0.09 * math.sin(8 * x) if i == 0 else 0))
    k.tour((0, 0, h.t + 0.13), [(0.335, 0), (0.335, 0.05)], a, 24)
    etoile(k, (0, -0.38, h.t + 0.22), 0.15, l)
    with tient(-1):
        baton_elfe(k, a)
        for s in (-1, 1):
            k.courbe([(-0.57, -0.3, 1.44), (-0.57 + 0.24 * s, -0.3, 1.58), (-0.57 + 0.2 * s, -0.3, 1.84)], (0.045, 0.015), a, 4, 8)
        etoile(k, (-0.565, -0.34, 1.76), 0.27, l)
        lueur_en(k, (-0.5, -0.8, 1.7), 8, DOREE)
    with tient(1):  # le chant : un essaim d'étoiles
        for i, (x, z, r) in enumerate(((0.56, 1.1, 0.085), (0.72, 1.24, 0.1), (0.6, 1.42, 0.115), (0.8, 1.56, 0.09), (0.68, 1.74, 0.075))):
            etoile(k, (x, -0.44, z), r, l)
    corps()
    return cadre(3.6, 1.12, 110)


def volute(k, pts, r, mat, cadrage=6):
    """Une écharpe de brume, qui s'effile."""
    k.courbe(pts, [r[0] + (r[1] - r[0]) * i / (cadrage * (len(pts) - 1)) for i in range(cadrage * (len(pts) - 1) + 1)], mat, cadrage, 10)


def chantelune3():  # Tisse-brumes
    b = matiere('brumeE', '#a8dce0', '#f0ffff', 2.2, lueur=0.4)
    a, robe, voile = argentE(), matiere('robeBr', '#4a8490', '#7cb8bc', 2.6), matiere('voileBr', '#a4c4c8', '#dceeee', 2.6)
    k, h = chanteur(robe, a, matiere('argentCh', '#b8c0d4', '#eef2fc', 4), '#3a8a98')
    h.cape(voile, 0.62, 0.04)
    k.boule((0, 0.1, h.t + 0.08), (0.39, 0.34, 0.38), voile)  # le voile
    k.baton((0, 0.2, h.t + 0.26), (0, 0.5, h.t + 0.3), 0.2, 0.01, voile)
    k.tour((0, 0.02, 0.93), [(0.4, -0.08), (0.32, 0.1), (0.17, 0.2)], voile, 26, lambda x, i: 1 + (0.07 * math.sin(7 * x) if i == 0 else 0))
    k.tour((0, 0.0, h.t + 0.2), [(0.345, 0), (0.33, 0.05)], a, 24)
    k.boule((0, -0.35, h.t + 0.2), (0.06, 0.035, 0.085), b)
    # La brume s'enroule autour de lui, du sol jusqu'à sa main
    tour = [(r * math.sin(R(t)), -r * math.cos(R(t)), z) for t, r, z in ((-150, 0.5, 0.12), (-100, 0.54, 0.15), (-50, 0.5, 0.2), (0, 0.47, 0.28), (50, 0.5, 0.4), (90, 0.52, 0.5))]
    volute(k, tour, (0.13, 0.06), b)
    for x, y, r in ((-0.5, -0.18, 0.17), (-0.32, -0.27, 0.12), (0.46, -0.16, 0.15), (0.22, -0.3, 0.1), (0.66, -0.04, 0.11), (-0.7, 0.0, 0.1)):
        k.boule((x, y, r * 0.62), (r * 1.25, r, r * 0.75), b)
    with tient(-1):  # un fuseau d'argent, où s'enroule la brume
        baton_elfe(k, a)
        anneau(k, (-0.565, -0.3, 1.74), 0.25, a, 0.035, 22)
        volute(k, [(-0.565 + (0.02 + 0.024 * i) * math.cos(0.9 * i), -0.31, 1.74 + (0.02 + 0.024 * i) * math.sin(0.9 * i)) for i in range(8)], (0.06, 0.035), b, 3)
        volute(k, [(-0.565, -0.4, 1.68), (-0.34, -0.36, 1.84), (-0.42, -0.3, 2.06), (-0.66, -0.3, 2.08)], (0.075, 0.015), b)
    with tient(1):
        volute(k, [(0.54, -0.44, 1.02), (0.74, -0.44, 1.14), (0.62, -0.44, 1.34), (0.46, -0.44, 1.26), (0.56, -0.44, 1.14)], (0.085, 0.03), b)
        volute(k, [(0.66, -0.42, 1.34), (0.86, -0.42, 1.46), (0.78, -0.42, 1.7)], (0.07, 0.015), b)
    corps()
    return cadre(3.6, 1.12, 110)


def chantelune4():  # Voix de la lune
    l, a, n = lune(), argentE(), nuit()
    blanche = matiere('robeLune', '#b8c4dc', '#f0f6ff', 2.6)
    k, h = chanteur(blanche, n, matiere('cheveuxL', '#26263c', '#40405e', 4), large=1.06, manches=n)
    h.cape(n, 0.72, 0.03)
    k.plaque((0, -0.45, 0.06), [(-0.13, 0), (0, -0.04), (0.13, 0), (0.09, 0.56), (-0.09, 0.56)], 0.05, n, (0, -12, 0))
    croissant(k.ici(*sur_robe(0.28, 0, 1.12)), (0, -0.05, 0), 0.1, l, 0.04, 90)
    plastron(k, h, a, n)
    epaules(k, h, a, 0.18, n)
    feuilles_epaules(k, (a, n), 0.36, 0.21, 2, 1.15)
    croissant(k, (0, -0.36, 0.86), 0.12, l, 0.04, 90)
    # La pleine lune se lève derrière sa tête
    k.tour((0, 0.34, h.t + 0.16), [(0.56, 0), (0.56, 0.05)], l, 36, rot=(0, 90, 0))
    k.tour((0, 0.36, h.t + 0.16), [(0.61, 0), (0.61, 0.05)], a, 36, rot=(0, 90, 0))
    k.tour((0, 0, h.t + 0.13), [(0.335, 0), (0.34, 0.06)], a, 24)
    croissant(k, (0, -0.39, h.t + 0.26), 0.15, a, 0.05, 90)
    with tient(-1):
        baton_elfe(k, a, 1.42, 0.042)
        croissant(k, (-0.56, -0.34, 1.76), 0.34, l, 0.08)
        k.boule((-0.49, -0.32, 1.76), 0.085, a)
        for x, z in ((-0.42, 1.4), (-0.7, 1.4)):  # des clochettes
            k.baton((-0.57, -0.3, 1.42), (x, -0.32, z), 0.025, 0.02, a, 6)
            k.tour((x, -0.32, z - 0.17), [(0.07, 0), (0.05, 0.06), (0.03, 0.13), (0.01, 0.16)], a, 12)
        lueur_en(k, (-0.5, -0.9, 1.7), 9, BLEUE)
    with tient(1):  # la voix : trois ondes qui s'élargissent
        k.boule((0.56, -0.43, 1.06), 0.07, l)
        for i, r in enumerate((0.16, 0.29, 0.42)):
            k.tube([(0.56 + r * math.sin(R(t)), -0.43, 1.06 + r * math.cos(R(t))) for t in range(-20, 91, 11)], (0.036, 0.036), l, 7)
    corps()
    return cadre(3.8, 1.15, 114)


def chantelune5():  # Oracles célestes
    o, n, ciel = orpale(), nacre(), matiere('cielN', '#141a48', '#2c3a88', 2.4)
    l, b = matiere('etoileO', '#ffc440', '#ffec9c', 3, lueur=0.85), matiere('etoileE', '#78b8ff', '#d4ecff', 3, lueur=0.95)
    k, h = chanteur(n, o, matiere('argentCh', '#b8c0d4', '#eef2fc', 4), '#5a8ae0', 1.08, ciel)
    h.cape(ciel, 0.76, 0.02)
    for x, y, z, r in ((-0.6, 0.12, 0.5, 0.06), (-0.7, 0.16, 0.24, 0.07), (0.62, 0.12, 0.46, 0.065), (0.7, 0.16, 0.2, 0.055)):
        etoile(k, (x, y, z), r, l)
    k.plaque((0, -0.455, 0.06), [(-0.15, 0), (0, -0.04), (0.15, 0), (0.1, 0.56), (-0.1, 0.56)], 0.05, ciel, (0, -12, 0))
    for z, r in ((0.17, 0.085), (0.38, 0.065)):
        etoile(k.ici(*sur_robe(z, 0, 1.14)), (0, -0.06, 0), r, l)
    k.tour((0, 0, 0.9), [(0.42, -0.06), (0.33, 0.1), (0.17, 0.2)], o, 26, lambda x, i: 1 + (0.1 * math.sin(8 * x) if i == 0 else 0))
    feuilles_epaules(k, (n, o, n), 0.38, 0.2, 3, 1.15)
    etoile(k, (0, -0.44, 0.87), 0.13, b)
    # La sphère des astres, derrière sa tête
    q = (0, 0.32, h.t + 0.14)
    anneau(k, q, 0.6, o, 0.036, 36)
    for i in range(8):
        t = R(45 * i)
        if i not in (3, 4, 5):
            etoile(k, (0.6 * math.sin(t), 0.28, q[2] + 0.6 * math.cos(t)), 0.19 if i == 0 else 0.13, l if i % 2 == 0 else b)
    for t, r, m in ((-62, 0.085, b), (66, 0.1, matiere('planeteE', '#d88a58', '#f8c890', 3)), (22, 0.065, b), (-24, 0.07, matiere('planeteV', '#48b090', '#a0e8c8', 3))):
        k.boule((0.46 * math.sin(R(t)), 0.24, q[2] + 0.44 * math.cos(R(t))), r, m)
    k.tour((0, 0, h.t + 0.12), [(0.34, 0), (0.345, 0.07)], o, 24)
    for i in range(5):
        t = R(-64 + 32 * i)
        k.plume((0.33 * math.sin(t), -0.33 * math.cos(t), h.t + 0.15), (0.5 * math.sin(t), 0, 1), 0.3 - 0.05 * abs(i - 2), 0.12, o, (math.sin(t), -math.cos(t), 0))
    k.boule((0, -0.35, h.t + 0.19), (0.05, 0.035, 0.07), b)  # le troisième œil
    with tient(-1):  # le bâton porte une étoile prise dans un anneau
        baton_elfe(k, o, 1.46, 0.042)
        anneau(k, (-0.565, -0.3, 1.76), 0.3, o, 0.034, 26)
        etoile(k, (-0.565, -0.36, 1.76), 0.25, l)
        lueur_en(k, (-0.5, -0.9, 1.7), 9, DOREE)
    with tient(1):  # un astre au creux de sa main
        k.boule((0.57, -0.43, 1.2), 0.13, b)
        anneau(k, (0.57, -0.43, 1.2), 0.24, l, 0.03, 24, 0.75)
        for x, z, r in ((0.8, 1.44, 0.09), (0.6, 1.6, 0.075)):
            etoile(k, (x, -0.43, z), r, l)
    corps()
    return cadre(3.8, 1.18, 116)


def corps():
    """La fin du modèle : tout ce qui n'a pas été mis dans une main suit le corps, même au bout d'une épaule."""
    for ob in bpy.context.scene.objects:
        if 'tient' not in ob:
            ob['tient'] = 0


# --- Les attaques ---

G.SORTS.update(
    chantelune2=('etoile', G.OR, 'gd'),
    chantelune3=('boule', ('#8cd4dc', '#f0ffff'), 'gd'),
    chantelune4=('onde', ('#5c9cf0', '#c8e6ff'), 'gd'),
    chantelune5=('etoile', ('#ffa820', '#ffd860'), 'gd'),
)


def sort(i, nom):
    """Le sort de gestes.py, et ce qui l'accompagne : des volutes pour la brume, un croissant pour la lune, une ronde d'astres pour les oracles."""
    G.sort(i, nom)
    if i in (0, 5):
        return
    x, r = ((0, 0), (0.25, 0.09), (0.3, 0.17), (0.85, 0.2), (1.55, 0.2))[i]
    k = K(x, -0.75, 0, 1, 1.4)
    if nom == 'chantelune3':
        b = matiere('sort', '#8cd4dc', '#f0ffff', 3, lueur=1.3)
        for j in range(5):
            t = TAU * j / 5 + i
            k.boule((-0.04 + r * 0.95 * math.cos(t), -0.02, r * 0.95 * math.sin(t)), r * 0.62, b)
        if i > 2:
            for j in range(3):
                k.boule((-0.34 - 0.2 * j, 0, 0.07 * (-1) ** j), 0.11 - 0.025 * j, b)
    elif nom == 'chantelune4':
        croissant(k, (-0.16, -0.03, 0), r * 1.3, matiere('sort', '#5c9cf0', '#c8e6ff', 3, lueur=1.3), 0.08, 180)
    elif nom == 'chantelune5':
        b = matiere('etoileE', '#78b8ff', '#d4ecff', 3, lueur=0.95)
        for j in range(3):
            t = TAU * j / 3 + 0.7 * i
            k.boule((r * 1.3 * math.cos(t), -0.05, r * 1.3 * math.sin(t)), r * 0.34, b)


GESTES = {
    **{f'danselame{n}': GP.deux_lames for n in range(2, 6)},
    **{f'sentinelle{n}': G.tir for n in range(2, 6)},
    **{f'cavalier_de_cerf{n}': G.charge for n in range(2, 6)},
    **{f'chantelune{n}': (lambda i, n=n: sort(i, f'chantelune{n}')) for n in range(2, 6)},
}
