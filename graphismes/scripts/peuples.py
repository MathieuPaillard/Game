"""Les bâtiments des elfes, des nains et des orcs (ceux des humains sont dans batiments.py et modeles.py).

Même tertre, même cadre et même tour que le bâtiment humain correspondant : seuls l'architecture et le nom changent.
  blender -b --factory-startup -P scripts/peuples.py -- chateau_elfe ferme_nain …      (PIXELS, ECH)
"""
import math
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)

from batiments import *  # noqa: E402,F403
from batiments import PI, TAU  # noqa: E402
import batiments as B  # noqa: E402
from carte import crane  # noqa: E402


def fin_chateau():
    tourner_tout(math.radians(-20))
    return dict(taille=7.9, centre_z=2.1, unites=165, sol_z=-0.6)


def courbe(points, r0, r1, mat, n=10):
    """Une branche, une racine, une défense : des bâtons mis bout à bout, qui s'affinent."""
    q = [Vector(p) for p in points]
    fins = []
    for i in range(len(q) - 1):  # une courbe passe par tous les points (Catmull-Rom)
        a, b, c, d = q[max(0, i - 1)], q[i], q[i + 1], q[min(len(q) - 1, i + 2)]
        for k in range(5):
            t = k / 5
            fins.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    fins.append(q[-1])
    m = len(fins) - 1
    for i in range(m):
        ra, rb = r0 + (r1 - r0) * i / m, r0 + (r1 - r0) * (i + 1) / m
        baton(fins[i], fins[i + 1], ra, rb, mat, n)
        if ra > 0.03:
            boule(Matrix.Translation(fins[i]), ra, ra, ra, mat)


# --- Les elfes : pierre blanche, bois vivant, toits en feuille, lanternes ---


def blanche():
    return matiere('blancheE', '#c3cdc6', '#eef1e6', 1.8, bas=-0.6, haut=3.2)


def clair():
    return matiere('clairE', '#c39c6a', '#f0d6a6', 2.2, bas=-0.6, haut=3.0)


def argent():
    return matiere('argentE', '#9fb0b8', '#dfe9ec', 3, rugosite=0.35)


def toit_e():
    return matiere('toitE', '#1f7a66', '#4cb890', 2.5)


def vivant():
    return matiere('vivant', '#6b4e38', '#94704f', 4)


def lune(force=2.2):
    return matiere('luneE', '#3fd0b4', '#b8ffe8', 4, lueur=force * 0.45)


def feuillage(k=0):
    return matiere(f'feuilleE{k}', *(('#2f7d4f', '#5cab62'), ('#3f9a63', '#83c977'), ('#67b87c', '#b4e39a'))[k], 4)


def toit_feuille(x, y, z, r, h, mat=None, petales=8):
    """Un toit en corolle : le bord se relève en pointes, la flèche s'élance."""
    onde = lambda a, i: 1 + (0.11 * abs(math.cos(petales / 2 * a)) ** 3 * 2 - 0.05 if i < 2 else 0.03 * math.cos(petales * a))
    tour_de(pose(x, y, z), [(r * 1.28, 0.02), (r * 1.2, 0.1), (r * 0.82, h * 0.26), (r * 0.5, h * 0.5), (r * 0.24, h * 0.76), (0.02, h)], mat or toit_e(), n=48, onde=onde)
    baton((x, y, z + h * 0.94), (x, y, z + h + 0.34), 0.035, 0.008, argent(), 8)
    boule(pose(x, y, z + h + 0.05), 0.075, 0.075, 0.1, argent())


def ogive(w, h, n=8):
    """Le contour d'une arche en pointe."""
    c = [(-w / 2, 0), (w / 2, 0), (w / 2, h * 0.5)]
    for i in range(1, n + 1):
        t = i / n
        c.append((w / 2 * math.cos(t * PI / 2) ** 0.9, h * (0.5 + 0.5 * math.sin(t * PI / 2) ** 1.25)))
    return c + [(-x, z) for x, z in reversed(c[2:-1])]


def fenetre_e(x, y, z, rz, w=0.16, h=0.44):
    dx, dy = math.sin(rz), -math.cos(rz)
    plaque(pose(x, y, z - 0.04, rz), ogive(w * 1.7, h * 1.3), 0.06, argent())
    plaque(pose(x + 0.03 * dx, y + 0.03 * dy, z, rz), ogive(w, h), 0.06, lune())


def tour_elfe(x, y, r, h, toit, fen=(0,), z0=0.0):
    b = blanche()
    tour_de(pose(x, y, z0), [(r * 1.3, 0), (r * 1.02, 0.28), (r * 0.9, h * 0.55), (r, h * 0.9), (r * 1.22, h)], clair(), n=28)
    tour_de(pose(x, y, z0), [(r * 1.36, 0), (r * 1.1, 0.24)], b, n=28)
    for z in (0.3, h - 0.12):
        tour_de(pose(x, y, z0 + z), [(r * 1.1, 0), (r * 1.1, 0.07)], argent(), n=28)
    for a in fen:
        v = math.radians(a)
        fenetre_e(x + r * 0.93 * math.sin(v), y - r * 0.93 * math.cos(v), z0 + h * 0.58, v)
    toit_feuille(x, y, z0 + h - 0.02, r * 1.05, toit)


def lanterne(x, y, z, r=0.07):
    boule(pose(x, y, z), r, r, r * 1.25, lune(3))
    tour_de(pose(x, y, z + r), [(r * 0.9, 0), (0.01, r * 0.9)], argent(), n=10)


def lampadaire(x, y, h=0.9, s=1):
    courbe([(x, y, 0), (x - 0.04 * s, y, h * 0.6), (x + 0.1 * s, y, h), (x + 0.24 * s, y, h * 0.88)], 0.035, 0.022, vivant(), 7)
    lanterne(x + 0.24 * s, y, h * 0.88 - 0.14)


def couronne(x, y, z, r, rng, fruits=None, n=9, plat=0.72):
    """Le houppier : des masses de feuilles, claires en haut."""
    masses = [(0, 0, 0, 1)] + [(0.78 * math.cos(TAU * i / n + 0.3), 0.7 * math.sin(TAU * i / n + 0.3), rng.uniform(-0.28, 0.12), rng.uniform(0.46, 0.6)) for i in range(n)] + [(0.35, -0.35, 0.42, 0.5), (-0.4, -0.25, 0.4, 0.5), (0, 0.2, 0.58, 0.5)]
    for i, (a, b, c, q) in enumerate(masses):
        boule(pose(x + a * r, y + b * r, z + c * r), q * r * (0.85 if i == 0 else 1), q * r * (0.85 if i == 0 else 1), q * r * plat, feuillage(0 if c < -0.08 or i == 0 else 1 if c < 0.3 else 2), 0.3, i + r)
    for _ in range(fruits or 0):
        i = rng.randrange(1, len(masses))
        a, b, c, q = masses[i]
        v = rng.uniform(-PI, 0)
        boule(pose(x + (a + q * 0.92 * math.cos(v)) * r, y + (b + q * 0.92 * math.sin(v)) * r, z + (c + rng.uniform(-0.1, 0.12)) * r), 0.075, 0.075, 0.08, matiere('fruitL', '#ffe9a0', '#fffbe0', 3, lueur=1.1))


def herbe_e(rng, r, n, evite=None):
    with fin():
        touffes(rng, r, 0, feuillage(1), n, evite)


def tertre_e(graine=3, r=2.45, h=0.28):
    butte(r, h, matiere('herbeE', '#3f7350', '#63a067', 1.3), graine, 0.92 if r < 3 else 0.72)


def dalles(points, r=0.24):
    for i, (x, y) in enumerate(points):
        tour_de(pose(x, y, -0.01, i), [(r, 0), (r * 0.93, 0.045)], blanche(), n=9, lisse=False)


def chateau_elfe():
    """L'Arbre-Palais : des tours blanches nées autour d'un arbre géant."""
    rng = hasard(4)
    tertre_e(3, 3.05, 0.55)
    e = vivant()
    tour_de(pose(0.05, 0.45, 0), [(1.2, 0), (0.86, 0.4), (0.68, 1.2), (0.6, 2.4), (0.72, 3.1)], e, n=36, onde=lambda a, i: 1 + 0.09 * math.sin(6 * a + i) + 0.04 * math.sin(11 * a))
    for a, l in ((-0.3, 2.0), (-0.95, 1.5), (-2.3, 1.6), (-2.85, 1.9), (0.7, 1.7), (2.4, 1.7)):
        c, s = math.cos(a), math.sin(a)
        courbe([(0.05 + 0.6 * c, 0.45 + 0.6 * s, 0.6), (0.05 + 1.1 * c, 0.45 + 1.1 * s, 0.24), (0.05 + l * c, 0.45 + l * s, 0.1), (0.05 + (l + 0.3) * c, 0.45 + (l + 0.3) * s, -0.1)], 0.24, 0.09, e)
    for a, l, z in ((-0.5, 1.5, 3.5), (-2.6, 1.5, 3.5), (0.4, 1.4, 3.6), (2.6, 1.4, 3.7), (-1.6, 0.9, 3.5)):
        c, s = math.cos(a), math.sin(a)
        courbe([(0.05, 0.45, 2.5), (0.05 + 0.5 * l * c, 0.45 + 0.5 * l * s, 3.0), (0.05 + l * c, 0.45 + l * s, z)], 0.27, 0.1, e)
    couronne(0.05, 0.55, 4.0, 1.5, rng, 16)
    # Les tours, et les passerelles qui les relient à l'arbre
    for x, y, r, h, t in ((-1.65, -0.75, 0.42, 1.55, 1.25), (1.65, -0.75, 0.42, 1.55, 1.25), (-1.75, 0.95, 0.36, 2.35, 1.3), (1.75, 0.95, 0.36, 2.1, 1.3)):
        tour_elfe(x, y, r, h, t, (20,) if y > 0 else (-28, 46))
        z = h * 0.84
        d = Vector((0.05 - x, 0.45 - y, 0))
        for k in range(8):
            q = Vector((x, y, 0)) + d * (0.14 + 0.58 * (k + 0.5) / 8)
            boite(pose(q.x, q.y, z + 0.16 * math.sin(PI * (k + 0.5) / 8), math.atan2(d.y, d.x)), d.length * 0.58 / 8 + 0.01, 0.3, 0.06, blanche(), 0.01)
    # Le balcon, à mi-tronc, et ses fenêtres
    tour_de(pose(0.05, 0.45, 1.9), [(0.66, 0), (1.02, 0.14), (1.05, 0.22)], blanche(), n=36)
    for k in range(20):
        a = TAU * k / 20
        baton((0.05 + 0.98 * math.cos(a), 0.45 + 0.98 * math.sin(a), 2.1), (0.05 + 0.98 * math.cos(a), 0.45 + 0.98 * math.sin(a), 2.32), 0.022, 0.022, argent(), 6)
    for k in range(36):
        a, b = TAU * k / 36, TAU * (k + 1) / 36
        baton((0.05 + 0.98 * math.cos(a), 0.45 + 0.98 * math.sin(a), 2.33), (0.05 + 0.98 * math.cos(b), 0.45 + 0.98 * math.sin(b), 2.33), 0.035, 0.035, argent(), 7)
    for a in (-22, 26):
        v = math.radians(a)
        fenetre_e(0.05 + 0.66 * math.sin(v), 0.45 - 0.66 * math.cos(v), 2.34, v, 0.19, 0.46)
    # Le portail
    y = -0.72
    plaque(pose(0.05, y, 0), ogive(1.3, 1.75), 0.55, blanche(), 0.03)
    plaque(pose(0.05, y - 0.05, 0), ogive(1.0, 1.42), 0.1, argent())
    plaque(pose(0.05, y - 0.08, 0), ogive(0.8, 1.2), 0.1, matiere('porteE', '#1f5a52', '#2f7d6c', 3))
    plaque(pose(0.05, y - 0.1, 0), ogive(0.045, 1.14), 0.1, argent())
    for s in (-1, 1):
        plaque(pose(0.05 + 0.2 * s, y - 0.1, 0.42), [(0, 0), (0.1, 0.16), (0, 0.42), (-0.1, 0.16)], 0.06, lune())
        tour_de(pose(0.05 + 0.74 * s, y + 0.1, 0), [(0.17, 0), (0.12, 0.14), (0.11, 1.25), (0.17, 1.35)], blanche(), n=16)
        boule(pose(0.05 + 0.74 * s, y + 0.1, 1.5), 0.13, 0.13, 0.15, lune(3))
    plaque(pose(0.05, y - 0.06, 1.44), [(0, -0.06), (0.11, 0.13), (0, 0.42), (-0.11, 0.13)], 0.05, feuillage(2))
    for k in range(3):
        boite(pose(0.05, y - 0.2 - 0.2 * k, 0), 1.2 + 0.18 * k, 0.24, 0.15 - 0.05 * k, blanche(), 0.02)
    dalles([(0.05, -1.55), (0.18, -1.98), (0.02, -2.4)], 0.27)
    lampadaire(-0.75, -1.75, 0.85, -1)
    lampadaire(0.95, -1.75, 0.85, 1)
    herbe_e(rng, 2.75, 46, lambda x, y: abs(x - 0.1) < 0.8 and y < 0)
    return fin_chateau()


def petit_arbre(x, y, h, r, rng, fruits):
    e = vivant()
    courbe([(x, y, 0), (x + 0.06, y, h * 0.5), (x - 0.02, y, h)], 0.13, 0.08, e, 9)
    for s in (-1, 1):
        courbe([(x + 0.04, y, h * 0.55), (x + 0.2 * s, y - 0.05, h * 0.85), (x + 0.36 * s, y - 0.06, h * 1.02)], 0.06, 0.035, e, 7)
    couronne(x, y, h + r * 0.35, r, rng, fruits, 6, 0.8)


def panier(x, y, r=0.2):
    o = matiere('osier', '#a8834e', '#d2ad72', 6)
    tour_de(pose(x, y, 0), [(r * 0.75, 0), (r, r * 1.1), (r * 1.08, r * 1.15), (r * 0.9, r * 1.1)], o, n=18)
    for k in range(6):
        a = TAU * k / 5
        q = 0 if k == 5 else r * 0.55
        boule(pose(x + q * math.cos(a), y + q * math.sin(a), r * (1.2 if k < 5 else 1.5)), 0.08, 0.08, 0.085, matiere('fruitL', '#ffe9a0', '#fffbe0', 3, lueur=1.1))


def ferme_elfe():
    """Le Verger de lune : des fruits d'argent, et la maison ronde de ceux qui les cueillent."""
    rng = hasard(4)
    tertre_e(3)
    tour_de(pose(-0.95, 0.65, 0), [(0.82, 0), (0.76, 0.14), (0.72, 0.75), (0.8, 0.95)], clair(), n=32)
    tour_de(pose(-0.95, 0.65, 0), [(0.86, 0), (0.8, 0.14)], blanche(), n=32)
    for z in (0.14, 0.86):
        tour_de(pose(-0.95, 0.65, z), [(0.81, 0), (0.81, 0.07)], vivant(), n=32)
    toit_feuille(-0.95, 0.65, 0.92, 0.84, 1.35)
    plaque(pose(-0.95, -0.16, 0), ogive(0.56, 0.95), 0.12, argent())
    plaque(pose(-0.95, -0.2, 0), ogive(0.42, 0.8), 0.12, matiere('porteE', '#1f5a52', '#2f7d6c', 3))
    v = math.radians(56)
    fenetre_e(-0.95 + 0.73 * math.sin(v), 0.65 - 0.73 * math.cos(v), 0.36, v, 0.2, 0.4)
    petit_arbre(0.85, 1.05, 1.15, 0.72, rng, 9)
    petit_arbre(1.55, -0.3, 0.95, 0.6, rng, 9)
    petit_arbre(0.35, -0.75, 0.85, 0.55, rng, 8)
    for x, y, r in ((-0.35, -1.45, 0.22), (1.05, -1.4, 0.2), (-1.75, -0.75, 0.2)):
        panier(x, y, r)
    # L'échelle des cueilleurs
    for s in (-1, 1):
        baton((1.02 + 0.13 * s, -0.95, 0), (1.3 + 0.1 * s, -0.5, 1.15), 0.03, 0.028, vivant(), 6)
    for k in range(5):
        t = (k + 0.6) / 5.4
        q = Vector((1.02, -0.95, 0)).lerp(Vector((1.3, -0.5, 1.15)), t)
        baton(q - Vector((0.13, 0, 0)), q + Vector((0.13, 0, 0)), 0.022, 0.022, vivant(), 6)
    dalles([(-0.95, -0.5), (-1.05, -0.95), (-0.9, -1.4), (-1.0, -1.85)], 0.2)
    lampadaire(-1.55, -1.3, 0.8, -1)
    herbe_e(rng, 2.25, 26)
    return fini()


def caserne_elfe():
    """La Cour des lames : un pavillon ouvert, les arcs et les lames courbes."""
    rng = hasard(7)
    tertre_e(11)
    b = blanche()
    for k, (r, h) in enumerate(((1.5, 0.1), (1.36, 0.2))):
        tour_de(pose(-0.2, 0.6, 0), [(r, 0), (r, h)], b, n=40)
    for k in range(8):
        a = TAU * (k + 0.5) / 8
        x, y = -0.2 + 1.13 * math.cos(a), 0.6 + 1.13 * math.sin(a)
        tour_de(pose(x, y, 0.2), [(0.13, 0), (0.085, 0.14), (0.075, 1.0), (0.14, 1.16)], clair(), n=14)
    tour_de(pose(-0.2, 0.6, 1.34), [(1.24, 0), (1.3, 0.1), (1.24, 0.16)], argent(), n=40)
    toit_feuille(-0.2, 0.6, 1.46, 1.2, 1.5)
    # Au milieu du pavillon : deux lames croisées, qui luisent
    for s in (-1, 1):
        p = [(0, 0), (0.1, 0.05), (0.2, 0.35), (0.2, 0.7), (0.08, 1.0), (0.09, 0.66), (0.06, 0.34)]
        plaque(pose(-0.2 - 0.2 * s, -0.1, 0.3, 0, 0, 0.5 * s), [(u * s, v) for u, v in p], 0.04, lune(1.2))
    boite(pose(-0.2, -0.02, 0.2), 0.7, 0.3, 0.14, argent(), 0.03)
    # Les cibles, les arcs au râtelier, les bannières
    paille, e = toit_de('chaume'), vivant()
    for x, y, z in ((1.72, -0.2, 0.72), (1.25, -1.15, 0.6)):
        for s in (-1, 1):
            baton((x + 0.24 * s, y + 0.06, 0), (x, y, z + 0.34), 0.04, 0.03, e, 6)
        for r, mat in ((0.34, paille), (0.25, b), (0.15, toit_e()), (0.06, argent())):
            tour_de(pose(x, y - 0.04 - (0.34 - r) * 0.14, z, 0, PI / 2), [(r, 0), (r, 0.06)], mat, n=22)
    baton((1.13, -1.28, 0.62), (1.02, -1.75, 0.68), 0.018, 0.018, e, 5)
    for x in (-1.75, -0.85):
        baton((x, -1.2, 0), (x, -1.2, 0.85), 0.045, 0.04, e, 7)
    for z in (0.3, 0.75):
        baton((-1.82, -1.2, z), (-0.78, -1.2, z), 0.032, 0.032, e, 6)
    for k in range(3):
        x = -1.58 + 0.28 * k
        courbe([(x, -1.27, 0.08), (x - 0.15, -1.3, 0.35), (x - 0.08, -1.3, 0.6), (x - 0.15, -1.3, 0.85), (x, -1.27, 1.12)], 0.028, 0.024, e, 6)
        baton((x, -1.27, 0.08), (x, -1.27, 1.12), 0.008, 0.008, argent(), 4)
    for x in (-1.75, 1.35):
        etendard(x, 0.0 if x < 0 else 0.7, 1.7, toit_e())
    dalles([(-0.2, -1.1), (-0.05, -1.55), (-0.2, -2.0)], 0.24)
    herbe_e(rng, 2.25, 30, lambda x, y: y < 0 and abs(x) < 0.5)
    return fini()


# --- Les nains : granit taillé, bronze et cuivre, forges rouges ---


def granit():
    return [matiere('granit', '#6e6a6c', '#8f8a88', 1.6, bas=-0.6, haut=3.2), matiere('granit2', '#8b837b', '#aaa196', 2, bas=-0.6, haut=3.2), matiere('granit3', '#56545d', '#73707a', 2, bas=-0.6, haut=3.2)]


def bronze():
    return matiere('bronze', '#9a5f26', '#d99746', 3, rugosite=0.4)


def toit_n():
    return matiere('toitN', '#8c4a2a', '#b96c3c', 3)


def braise(force=2.6):
    return matiere('braise', '#ff6a1a', '#ffc04a', 4, lueur=force)


def assises(m, l, h, rng, n):
    """Des pierres de taille en saillie sur une façade (le plan y = 0 du repère)."""
    for _ in range(n):
        z = round(rng.uniform(0.1, h - 0.3) / 0.24) * 0.24
        boite(m @ pose(rng.uniform(-l / 2 + 0.2, l / 2 - 0.2), 0, z), rng.uniform(0.26, 0.4), 0.07, 0.19, rng.choice(granit()), 0.025)


def pyramide(x, y, z, a, b, h, mat, haut=0.0):
    s = []
    for q, t in ((1, 0), (1, 0.08), (haut, 1)):
        s += [(-a * q, -b * q, h * t), (a * q, -b * q, h * t), (a * q, b * q, h * t), (-a * q, b * q, h * t)]
    f = [(4 * i + k, 4 * i + (k + 1) % 4, 4 * i + 4 + (k + 1) % 4, 4 * i + 4 + k) for i in range(2) for k in range(4)]
    return maillage('pyramide', s, f + [(3, 2, 1, 0), (8, 9, 10, 11)], mat, biseau=0.03, place=pose(x, y, z))


def rune(m, x, z, t, k=0, mat=None):
    """Une rune gravée, qui rougeoie, en traits droits."""
    # Trois signes inventés : la montagne, le marteau, le sablier
    T = [
        [((0, 0.38), (0.25, 1)), ((0.25, 1), (0.5, 0.38)), ((0, 0.38), (0.5, 0.38)), ((0, 0.08), (0.5, 0.08))],
        [((0.25, 1), (0.52, 0.72)), ((0.52, 0.72), (0.25, 0.44)), ((0.25, 0.44), (-0.02, 0.72)), ((-0.02, 0.72), (0.25, 1)), ((0.25, 0.44), (0.25, 0))],
        [((0, 1), (0.5, 1)), ((0, 1), (0.5, 0)), ((0.5, 1), (0, 0)), ((0, 0), (0.5, 0))],
    ][k % 3]
    for a, b in T:
        baton(m @ Vector((x + (a[0] - 0.25) * t, -0.03, z + a[1] * t)), m @ Vector((x + (b[0] - 0.25) * t, -0.03, z + b[1] * t)), t * 0.09, t * 0.09, mat or braise(), 6)


def meurtriere_n(m, x, z, w=0.14, h=0.34):
    boite(m @ pose(x, -0.02, z - 0.05), w + 0.14, 0.08, h + 0.1, granit()[2], 0.02)
    boite(m @ pose(x, -0.05, z), w, 0.06, h, braise(1.8), 0)


def tour_naine(x, y, l, h, rng, toit=0.7):
    g = granit()
    boite(pose(x, y, 0), l * 1.22, l * 1.22, 0.3, g[2], 0.05)
    boite(pose(x, y, 0.2), l, l, h - 0.2, g[0], 0.05)
    boite(pose(x, y, h * 0.62), l + 0.1, l + 0.1, 0.12, bronze(), 0.02)
    boite(pose(x, y, h - 0.06), l * 1.3, l * 1.3, 0.3, g[1], 0.05)
    for a in range(4):
        m = pose(x, y, 0, a * PI / 2)
        for u in (-0.42, 0, 0.42):
            boite(m @ pose(u * l * 1.1, -l * 0.57, h + 0.22), l * 0.26, 0.16, 0.2, g[1], 0.03)
    for m in (pose(x, y - l / 2, 0), pose(x + l / 2, y, 0, PI / 2)):
        assises(m, l, h * 0.6, rng, 3)
        meurtriere_n(m, 0, h * 0.72)
    pyramide(x, y, h + 0.22, l * 0.5, l * 0.5, toit, toit_n())
    boule(pose(x, y, h + 0.22 + toit), 0.09, 0.09, 0.09, ors())


def pic(x, y, r, h, graine, neige=True):
    """Un pic de roche, à facettes ; la neige en haut."""
    def onde(a, i):
        return 1 + 0.34 * noise.noise(Vector((math.cos(a) * 1.5, math.sin(a) * 1.5, graine + i * 0.55)))
    roc = matiere('rocN', '#5d5c66', '#83818a', 1.5, bas=-0.4, haut=3.6)
    p = [(r, -0.3), (r * 0.86, h * 0.2), (r * 0.6, h * 0.45), (r * 0.42, h * 0.66), (r * 0.2, h * 0.86), (0.03, h)]
    tour_de(pose(x, y, 0), p, roc, n=13, lisse=False, onde=onde)
    if neige:
        nv = lambda a, i: onde(a, i + 3) * (1 + (0.1 * math.sin(5 * a) if i == 0 else 0))
        tour_de(pose(x, y, 0.03), [(r * 0.45, h * 0.66), (r * 0.235, h * 0.86), (0.04, h * 1.02)], matiere('neigeN', '#d5dde8', '#f7f9fc', 2), n=13, lisse=False, onde=nv)


def brasero(x, y, h=0.62):
    for k in range(3):
        a = TAU * k / 3 + 0.5
        baton((x + 0.16 * math.cos(a), y + 0.16 * math.sin(a), 0), (x + 0.07 * math.cos(a), y + 0.07 * math.sin(a), h), 0.03, 0.03, bronze(), 6)
    tour_de(pose(x, y, h - 0.06), [(0.08, 0), (0.2, 0.14), (0.22, 0.18), (0.16, 0.16)], bronze(), n=16)
    flamme(x, y, h + 0.06, 0.13, 0.36, braise())


def gardien(x, y, e, s):
    """Une statue de nain, appuyée sur son marteau."""
    g = granit()
    m = pose(x, y, 0) @ Matrix.Scale(e, 4)
    boite(m, 0.72, 0.62, 0.26, g[2], 0.03)
    boite(m @ pose(0, 0, 0.26), 0.52, 0.42, 0.72, g[1], 0.08)
    boite(m @ pose(0, 0, 0.84), 0.68, 0.44, 0.22, g[1], 0.07)
    boule(m @ pose(0, -0.04, 1.2), 0.21, 0.2, 0.22, g[1])
    plaque(m @ pose(0, -0.3, 0.62), [(-0.2, 0.56), (0.2, 0.56), (0.15, 0.2), (0, -0.05), (-0.15, 0.2)], 0.14, g[0], 0.02)
    tour_de(m @ pose(0, -0.02, 1.26), [(0.25, 0), (0.24, 0.1), (0.14, 0.24), (0.02, 0.3)], bronze(), n=18)
    for q in (-1, 1):
        tour_de(m @ pose(0.22 * q, -0.02, 1.36, 0, 0, 0.9 * q), [(0.07, 0), (0.05, 0.14), (0.01, 0.28)], bronze(), n=10)
    baton(m @ Vector((0, -0.38, 0.26)), m @ Vector((0, -0.38, 0.9)), 0.04 * e, 0.04 * e, bronze(), 8)
    boite(m @ pose(0, -0.38, 0.26), 0.36, 0.2, 0.2, bronze(), 0.03)


def chateau_nain():
    """Le Bastion de la montagne : une porte de bronze dans un pic, entre deux tours de granit."""
    rng = hasard(5)
    butte(3.05, 0.55, matiere('herbeN', '#55604a', '#77805c', 1.3), 3)
    pic(0.05, 1.05, 1.95, 4.75, 2)
    pic(-1.55, 1.2, 1.15, 2.7, 5)
    pic(1.65, 1.15, 1.2, 3.1, 9)
    g = granit()
    Y = -0.85
    # La façade, en gradins
    for l, h, y, k in ((2.7, 1.75, Y, 0), (2.1, 2.3, Y + 0.28, 1), (1.5, 2.75, Y + 0.55, 0)):
        boite(pose(0.05, y + 0.9, 0), l, 1.8, h, g[k], 0.05)
        boite(pose(0.05, y + 0.9, h - 0.03), l + 0.16, 1.96, 0.17, g[2], 0.03)
    f = pose(0.05, Y, 0)
    assises(f, 2.6, 1.6, rng, 9)
    for s in (-1, 1):
        meurtriere_n(pose(0.05, Y + 0.28, 0), 0.78 * s, 1.84, 0.15, 0.3)
    c = pose(0.05, Y + 0.55, 0)
    for s in (-1, 1):
        meurtriere_n(c, 0.5 * s, 2.38, 0.13, 0.24)
    # La grande porte à pans coupés, et son marteau d'or
    pans = lambda w, h: [(-w / 2, 0), (w / 2, 0), (w / 2, h * 0.68), (w / 4, h), (-w / 4, h), (-w / 2, h * 0.68)]
    plaque(f @ pose(0, -0.24, 0), pans(1.66, 1.78), 0.3, g[1], 0.03)
    plaque(f @ pose(0, -0.3, 0), pans(1.36, 1.55), 0.3, g[2], 0.02)
    plaque(f @ pose(0, -0.34, 0), pans(1.14, 1.38), 0.3, bronze(), 0.01)
    boite(f @ pose(0, -0.36, 0), 0.04, 0.05, 1.36, noir(), 0)
    for s in (-1, 1):
        for z in (0.16, 0.52, 0.88):
            boite(f @ pose(0.3 * s, -0.36, z), 0.42, 0.05, 0.07, ors(), 0.01)
        rune(f @ pose(0, -0.3, 0), 0.74 * s, 0.55, 0.3, 1 if s > 0 else 0)
    boite(pose(0.05, Y + 0.18, 1.86), 0.62, 0.16, 0.26, ors(), 0.04)
    boite(pose(0.05, Y + 0.2, 1.55), 0.12, 0.14, 0.4, ors(), 0.02)
    for s in (-1, 1):
        tour_naine(0.05 + 1.85 * s, -0.55, 0.92, 1.95 if s < 0 else 1.95, rng, 0.72)
        gardien(0.05 + 1.03 * s, -1.55, 0.78, s)
        brasero(0.05 + 1.05 * s, -2.2)
    for k in range(4):
        boite(pose(0.05, Y - 0.42 - 0.21 * k, 0), 1.3, 0.24, 0.2 - 0.05 * k, g[1], 0.02)
    plaque(pose(0.05, 0, 0.012, 0, PI / 2), [(-0.5, 1.9), (0.5, 1.9), (0.62, 2.45), (-0.52, 2.5)], 0.03, g[1])
    for x, y, r in ((-2.5, -0.6, 0.26), (-2.2, -1.35, 0.18), (2.5, -0.7, 0.22), (1.75, -1.85, 0.16)):
        rocher(x, y, 0.05, r, r, r * 0.8, g[0], x)
    with fin():
        touffes(rng, 2.75, 0, matiere('herbeN2', '#6d7a4c', '#8d9a60', 2), 30, lambda x, y: abs(x) < 0.9 and y < 0)
    return fin_chateau()


def champignon(x, y, h, r, chapeau, penche=0.0):
    pied = matiere('pied', '#d2c3a2', '#efe5cb', 4)
    courbe([(x, y, 0), (x + penche * 0.4, y, h * 0.5), (x + penche, y, h)], 0.2 * r + 0.04, 0.17 * r + 0.02, pied, 10)
    m = pose(x + penche, y, h - 0.05, 0, 0, penche * 0.7)
    tour_de(m, [(r * 0.3, 0.02), (r * 0.97, -0.04), (r, 0.03), (r * 0.9, r * 0.28), (r * 0.6, r * 0.52), (r * 0.25, r * 0.64), (0.01, r * 0.67)], chapeau, n=28)
    for k in range(7):
        a, q = 2.4 * k + x, (0.3 + 0.09 * (k % 6)) * r
        z = r * 0.67 * math.sqrt(max(0, 1 - (q / r) ** 2)) * 0.98
        boule(m @ pose(q * math.cos(a), q * math.sin(a), z), 0.1 * r, 0.1 * r, 0.05 * r, pied)


def ferme_nain():
    """La Champignonnière : des champignons géants devant une cave creusée dans le roc."""
    rng = hasard(4)
    tertre(True, 3)
    g = granit()
    pic(-0.8, 1.0, 1.35, 1.95, 4, False)
    pic(0.45, 1.35, 0.9, 1.3, 7, False)
    f = pose(-0.8, 0.02, 0)
    boite(f @ pose(0, 0.45, 0), 1.45, 0.9, 1.12, g[0], 0.05)
    boite(f @ pose(0, 0.42, 1.08), 1.62, 1.05, 0.16, g[2], 0.03)
    pyramide(-0.8, 0.44, 1.22, 0.78, 0.5, 0.42, toit_n(), 0.45)
    assises(f, 1.4, 1.0, rng, 4)
    tour_de(f @ pose(0, -0.02, 0.46, 0, PI / 2), [(0.47, 0), (0.47, 0.07)], g[1], n=10, lisse=False)
    tour_de(f @ pose(0, -0.07, 0.46, 0, PI / 2), [(0.37, 0), (0.37, 0.05)], planche(), n=24)
    for u in (-0.12, 0.12):
        boite(f @ pose(u, -0.13, 0.14), 0.03, 0.02, 0.64, bois(), 0)
    boule(f @ pose(0.2, -0.15, 0.46), 0.045, 0.045, 0.045, ors())
    for s in (-1, 1):
        meurtriere_n(f, 0.58 * s, 0.62, 0.12, 0.24)
    cheminee(-1.25, 0.6, 1.3, 0.75)
    rouge, ocre, bleu = matiere('chapR', '#a5301f', '#d8573a', 4), matiere('chapO', '#b5722a', '#e3a24c', 4), matiere('chapB', '#2c7fae', '#7cd4ec', 4, lueur=0.5)
    for x, y, h, r, c, p in ((1.05, 0.55, 1.45, 0.72, rouge, 0.05), (1.75, -0.2, 0.95, 0.46, ocre, 0.08), (0.42, 0.15, 0.85, 0.42, ocre, -0.05)):
        champignon(x, y, h, r, c, p)
    # Les couches de terre noire, entre des pierres
    for x, y, l in ((0.95, -0.95, 1.5), (0.55, -1.6, 1.4)):
        boite(pose(x, y, 0), l + 0.12, 0.52, 0.13, g[1], 0.03)
        boite(pose(x, y, 0.06), l - 0.04, 0.36, 0.1, matiere('terreau', '#2f2420', '#4a382e', 4), 0.01)
        for k in range(5):
            c = (rouge, bleu, ocre)[(k + int(y * 3)) % 3]
            champignon(x - l / 2 + 0.2 + (l - 0.4) * k / 4, y + rng.uniform(-0.06, 0.06), 0.14 + rng.uniform(0.18, 0.32), rng.uniform(0.15, 0.2), c)
    for x, y, r, h in ((-1.75, -0.55, 0.26, 0.56), (-1.3, -0.95, 0.26, 0.56)):
        tonneau(x, y, 0, r, h)
    caisse(-1.85, -1.15, 0, 0.3, 0.36)
    boule(pose(-1.85, -1.15, 0.4), 0.14, 0.14, 0.1, rouge)
    return fini()


def hache(m, e, mat_lame, manche):
    """Une hache à deux tranchants, debout, manche en bas."""
    baton(m @ Vector((0, 0, 0)), m @ Vector((0, 0, 1.0 * e)), 0.04 * e, 0.035 * e, manche, 8)
    for s in (-1, 1):
        plaque(m @ pose(0, -0.03, 0.78 * e), [(0.02 * s * e, -0.1 * e), (0.3 * s * e, -0.24 * e), (0.36 * s * e, 0), (0.3 * s * e, 0.24 * e), (0.02 * s * e, 0.1 * e)], 0.06, mat_lame, 0.008)


def caserne_nain():
    """La Salle des haches : une halle de granit, sa forge et ses armes."""
    rng = hasard(7)
    tertre(True, 11)
    g = granit()
    X, Y = -0.2, 0.15
    boite(pose(X, 0.95, 0), 3.0, 1.6, 0.24, g[2], 0.04)
    boite(pose(X, 0.95, 0.1), 2.8, 1.45, 1.05, g[0], 0.05)
    boite(pose(X, 0.95, 1.1), 3.0, 1.66, 0.16, g[2], 0.03)
    pyramide(X, 0.95, 1.24, 1.46, 0.8, 0.78, toit_n(), 0.5)
    for x in (-1.0, -0.33, 0.33, 1.0):  # les nervures de bronze du toit
        baton((X + x * 1.3, 0.13, 1.36), (X + x * 0.68, 0.53, 2.03), 0.045, 0.045, bronze(), 7)
    boite(pose(X, 0.95, 1.99), 1.5, 0.84, 0.09, bronze(), 0.02)
    f = pose(X, 0.95 - 0.725, 0)
    assises(f, 2.7, 1.0, rng, 7)
    for s in (-1, 1):
        meurtriere_n(f, 1.05 * s, 0.5, 0.17, 0.32)
    # Le porche, et deux haches croisées au-dessus de la porte
    p = pose(X, Y - 0.25, 0)
    plaque(p, [(-0.72, 0), (0.72, 0), (0.72, 1.25), (0.4, 1.72), (-0.4, 1.72), (-0.72, 1.25)], 0.9, g[1], 0.04)
    plaque(p @ pose(0, -0.06, 0), [(-0.44, 0), (0.44, 0), (0.44, 0.7), (0.24, 1.0), (-0.24, 1.0), (-0.44, 0.7)], 0.1, g[2], 0.02)
    plaque(p @ pose(0, -0.1, 0), [(-0.34, 0), (0.34, 0), (0.34, 0.64), (0.18, 0.88), (-0.18, 0.88), (-0.34, 0.64)], 0.1, bronze(), 0.01)
    boite(p @ pose(0, -0.12, 0), 0.03, 0.03, 0.88, noir(), 0)
    for s in (-1, 1):
        hache(p @ pose(-0.34 * s, -0.1 - 0.05 * (s > 0), 1.02, 0, 0, 0.72 * s), 0.92, fer(), bois())
    # La forge, à droite : la cheminée, le foyer, l'enclume
    boite(pose(1.5, 0.75, 0), 0.72, 0.72, 1.15, g[2], 0.05)
    pyramide(1.5, 0.75, 1.13, 0.36, 0.36, 0.5, g[0], 0.55)
    boite(pose(1.5, 0.75, 1.5), 0.42, 0.42, 0.95, g[0], 0.04)
    boite(pose(1.5, 0.75, 2.42), 0.54, 0.54, 0.13, bronze(), 0.02)
    boite(pose(1.5, 0.4, 0.28), 0.46, 0.14, 0.44, braise(), 0.02)
    lampe(1.5, -0.3, 0.6, 12, (1, 0.5, 0.15))
    tour_de(pose(1.45, -0.5, 0), [(0.22, 0), (0.18, 0.3)], bois(), n=14)
    boite(pose(1.45, -0.5, 0.3), 0.26, 0.2, 0.1, fer(), 0.02)
    boite(pose(1.45, -0.5, 0.39), 0.5, 0.24, 0.11, fer(), 0.02)
    # Le râtelier, et un mannequin de bois cerclé de fer
    b = bois()
    for x in (0.35, 1.35):
        baton((x, -1.35, 0), (x, -1.35, 0.62), 0.05, 0.05, b, 7)
    for z in (0.25, 0.55):
        baton((0.28, -1.35, z), (1.42, -1.35, z), 0.035, 0.035, planche(), 6)
    for k in range(3):
        hache(pose(0.5 + 0.35 * k, -1.52, 0, 0, -0.14), 0.95, fer(), b)
    for x, y in ((-1.55, -0.85), (-0.85, -1.4)):
        tonneau(x, y, 0.25, 0.22, 0.55)
        baton((x, y, 0), (x, y, 1.0), 0.05, 0.05, b, 7)
        tour_de(pose(x, y, 0.92), [(0.17, 0), (0.16, 0.1), (0.02, 0.24)], fer(), n=14)
        baton((x - 0.36, y, 0.66), (x + 0.36, y, 0.66), 0.045, 0.045, b, 7)
    return fini()


# --- Les orcs : troncs taillés en pointe, peaux tendues, os et feu ---


def peau():
    return matiere('peauO', '#7d5234', '#a97a4e', 3)


def rouge_o():
    return matiere('rougeO', '#8e1f1f', '#bf3527', 3)


def tronc():
    return matiere('troncO', '#4d3423', '#73502f', 4)


def osO():
    return matiere('osO', '#cfc3a0', '#f2ead0', 3)


def pieux(points, h, rng, r=0.13, pas=0.24):
    """Une palissade de troncs pointus, reliés par une corde."""
    t, clair = tronc(), matiere('pointe', '#a87a48', '#cda069', 5)
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        L = math.hypot(x1 - x0, y1 - y0)
        n = max(1, round(L / pas))
        for k in range(n):
            u = (k + 0.5) / n
            x, y, q = x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, h * rng.uniform(0.88, 1.12)
            dx, dy = rng.uniform(-0.04, 0.04), rng.uniform(-0.04, 0.04)
            baton((x, y, 0), (x + dx, y + dy, q), r, r * 0.92, t, 9)
            baton((x + dx, y + dy, q), (x + dx * 1.3, y + dy * 1.3, q + 0.3), r * 0.92, 0.01, clair, 9)
        a = math.atan2(y1 - y0, x1 - x0)
        boite(pose((x0 + x1) / 2, (y0 + y1) / 2, h * 0.62, a) @ pose(0, 0, 0), L, r * 2.3, 0.09, corde(), 0.01)


def defense(x, y, z, s, h, mat=None, r=0.13):
    """Une grande défense plantée, courbée vers `s`."""
    courbe([(x, y, z), (x - 0.16 * h * s, y, z + 0.45 * h), (x - 0.06 * h * s, y, z + 0.8 * h), (x + 0.16 * h * s, y, z + h)], r, 0.012, mat or osO(), 10)


def crane_o(x, y, z, r, rz=0.0, cornes=True):
    crane(x, y, z, r, osO(), noir(), rz)
    if cornes:
        for s in (-1, 1):
            c, d = math.cos(rz), math.sin(rz)
            q = lambda u, w: (x + u * s * r * c, y + u * s * r * d, z + w * r)
            courbe([q(0.8, 0.5), q(1.5, 0.75), q(1.9, 1.35), q(1.75, 1.95)], r * 0.25, 0.012, osO(), 8)


def cuir_tendu(x, y, z, r, h, rng, n=9, mat=None):
    """Un toit de peaux cousues, sur des perches qui dépassent au sommet."""
    mat = mat or peau()
    ph = rng.uniform(0, 1)
    tour_de(pose(x, y, z), [(r, 0), (r * 0.97, 0.05), (r * 0.56, h * 0.46), (r * 0.25, h * 0.8), (r * 0.12, h)], mat, n=54, onde=lambda a, i: 1 + 0.06 * math.cos(n * (a + ph)) * (1.3 if i < 2 else 0.8))
    for k in range(n):
        a = TAU * k / n - ph
        c, s = math.cos(a), math.sin(a)
        baton((x + r * 1.06 * c, y + r * 1.06 * s, z - 0.02), (x + r * 0.58 * c, y + r * 0.58 * s, z + h * 0.47), 0.035, 0.03, corde(), 6)
        if k % 2 == 0:
            baton((x + 0.1 * r * c, y + 0.1 * r * s, z + h * 0.95), (x - 0.26 * r * c, y - 0.26 * r * s, z + h * 1.28), 0.045, 0.02, tronc(), 7)


def fanion(x, y, h, rz=0.0, w=0.44, l=0.85):
    """Un étendard rouge déchiré, pendu à une lance."""
    baton((x, y, 0), (x, y, h), 0.05, 0.04, tronc(), 8)
    tour_de(pose(x, y, h), [(0.02, 0), (0.09, 0.07), (0.01, 0.3)], fer(), n=4, lisse=False)
    m = pose(x, y, h - 0.16, rz)
    baton(m @ Vector((-w * 0.62, -0.05, 0)), m @ Vector((w * 0.62, -0.05, 0)), 0.03, 0.03, tronc(), 6)
    plaque(m @ pose(0, -0.09, 0), [(-w / 2, 0), (w / 2, 0), (w / 2, -l * 0.8), (w * 0.3, -l * 0.66), (w * 0.12, -l), (-w * 0.1, -l * 0.72), (-w * 0.3, -l * 0.95), (-w / 2, -l * 0.7)], 0.03, rouge_o())
    for s in (-1, 1):  # deux défenses peintes
        plaque(m @ pose(0, -0.11, -l * 0.5), [(0.04 * s, 0), (0.14 * s, 0.03), (0.16 * s, 0.22), (0.09 * s, 0.11)], 0.02, osO())


def feu(x, y, r=0.3):
    for k in range(8):
        a = TAU * k / 8
        boule(pose(x + r * math.cos(a), y + r * math.sin(a), 0.04), 0.1, 0.09, 0.08, matiere('galet', '#5f5f69', '#85848c', 3), 0.3, k)
    for a in (0.3, 1.4, 2.5):
        baton((x - 0.22 * math.cos(a), y - 0.22 * math.sin(a), 0.05), (x + 0.22 * math.cos(a), y + 0.22 * math.sin(a), 0.16), 0.05, 0.045, tronc(), 7)
    flamme(x, y, 0.08, r * 0.55, r * 1.9, braise())
    lampe(x, y - 0.3, 0.7, 9, (1, 0.5, 0.15))


def tertre_o(graine=3, r=2.45, h=0.28):
    butte(r, h, matiere('terreO', '#6b4f38', '#8d6b4a', 1.6), graine, 0.92 if r < 3 else 0.72)


def herbe_o(rng, r, n, evite=None):
    with fin():
        touffes(rng, r, 0, matiere('herbeO', '#7d7a3c', '#a39a50', 2), n, evite)


def chateau_orc():
    """La Forteresse des crocs : une halle de peaux et de troncs, derrière des pieux et des défenses."""
    rng = hasard(6)
    tertre_o(3, 3.05, 0.55)
    t = tronc()
    X, Y = 1.75, 1.15
    pieux([(-0.75, -Y - 0.1), (-X, -Y + 0.15), (-X - 0.1, Y), (0, Y + 0.45), (X + 0.1, Y), (X, -Y + 0.15), (0.75, -Y - 0.1)], 1.0, rng)
    # La grande halle : une enceinte de troncs debout, deux toits de peaux, et le crâne d'une bête énorme
    x, y = 0, 0.4
    for k in range(26):
        a = TAU * k / 26
        baton((x + 1.05 * math.cos(a), y + 0.95 * math.sin(a), 0), (x + 1.0 * math.cos(a), y + 0.9 * math.sin(a), 1.95), 0.14, 0.13, t, 9)
    tour_de(pose(x, y, 1.05), [(1.15, 0), (1.15, 0.13)], corde(), n=36)
    cuir_tendu(x, y, 1.85, 1.5, 1.35, rng, 11)
    for k in range(14):
        a = TAU * k / 14
        baton((x + 0.62 * math.cos(a), y + 0.58 * math.sin(a), 2.3), (x + 0.6 * math.cos(a), y + 0.56 * math.sin(a), 3.15), 0.12, 0.11, t, 8)
    cuir_tendu(x, y, 3.02, 0.92, 1.25, rng, 8, rouge_o())
    crane_o(0, -0.72, 2.42, 0.4)
    for s in (-1, 1):
        a = math.radians(-90 + 42 * s)
        m = pose(x + 1.14 * math.cos(a), y + 1.04 * math.sin(a), 1.3, a + PI / 2)
        boite(m @ pose(0, 0, 0), 0.24, 0.1, 0.36, braise(1.8), 0.02)
        boite(m @ pose(0, -0.03, 0.15), 0.3, 0.1, 0.05, t, 0.01)
    # Deux tours de guet
    for s in (-1, 1):
        u, v, h = 1.72 * s, -0.72, 2.0
        for a in (-1, 1):
            for b in (-1, 1):
                baton((u + 0.38 * a, v + 0.34 * b, 0), (u + 0.26 * a, v + 0.24 * b, h), 0.085, 0.075, t, 8)
        for z in (0.75, 1.35):
            baton((u - 0.36, v - 0.33, z), (u + 0.34, v - 0.3, z + 0.35), 0.045, 0.045, t, 6)
        boite(pose(u, v, h - 0.06), 0.95, 0.85, 0.1, t, 0.02)
        for k in range(5):
            w = -0.42 + 0.21 * k
            baton((u + w, v - 0.42, h), (u + w, v - 0.45, h + 0.34), 0.06, 0.055, t, 7)
            baton((u + 0.45, v + w * 0.9, h), (u + 0.48, v + w * 0.9, h + 0.34), 0.06, 0.055, t, 7)
        for a in (-1, 1):
            for b in (-1, 1):
                baton((u + 0.34 * a, v + 0.3 * b, h), (u + 0.32 * a, v + 0.28 * b, h + 0.78), 0.05, 0.05, t, 7)
        cuir_tendu(u, v, h + 0.72, 0.66, 0.72, rng, 7)
    # L'entrée, entre deux grandes défenses
    for s in (-1, 1):
        defense(0.72 * s, -1.42, 0, -s, 1.95, r=0.19)
        fanion(1.2 * s, -1.68, 1.6, 0, 0.46, 0.9)
        baton((0.55 * s, -1.3, 0), (0.5 * s, -1.3, 1.25), 0.13, 0.12, t, 9)
    baton((-0.75, -1.32, 1.25), (0.75, -1.32, 1.25), 0.12, 0.12, t, 9)
    crane_o(0, -1.46, 1.38, 0.2)
    plaque(pose(0, -1.25, 0), [(-0.45, 0), (0.45, 0), (0.45, 1.2), (-0.45, 1.2)], 0.05, noir())
    for k in range(4):
        baton((-0.33 + 0.22 * k, -1.3, 0.3), (-0.33 + 0.22 * k, -1.3, 1.2), 0.045, 0.05, t, 6)
    plaque(pose(0, 0, 0.012, 0, PI / 2), [(-0.45, 1.3), (0.45, 1.3), (0.6, 2.1), (0.8, 2.6), (-0.45, 2.65), (-0.45, 2.0)], 0.02, matiere('terre', '#8a7048', '#a88a5c', 2))
    feu(-1.05, -2.15, 0.25)
    for x, y, r in ((-2.5, -0.5, 0.2), (2.45, -0.75, 0.22), (1.6, -2.05, 0.15)):
        rocher(x, y, 0.05, r, r, r * 0.8, pierres()[2], x)
    herbe_o(rng, 2.75, 36, lambda x, y: abs(x) < 0.9 and y < 0)
    return fin_chateau()


def sanglier(x, y, rz, e=1.0):
    poil, crin, groin = matiere('poilS', '#7a5540', '#a87c5c', 5), matiere('crinS', '#3a2620', '#54392c', 5), matiere('groinS', '#a8756a', '#c8948a', 4)
    m = pose(x, y, 0, rz) @ Matrix.Scale(e, 4)
    for a in (-0.24, 0.22):
        for b in (-0.12, 0.12):
            baton(m @ Vector((a, b, 0)), m @ Vector((a, b, 0.26)), 0.05 * e, 0.065 * e, crin, 7)
    boule(m @ pose(-0.03, 0, 0.4), 0.42, 0.25, 0.27, poil)
    boule(m @ pose(0.24, 0, 0.46), 0.27, 0.23, 0.26, poil)
    boule(m @ pose(0.48, 0, 0.4), 0.2, 0.15, 0.16, poil)
    baton(m @ Vector((0.56, 0, 0.36)), m @ Vector((0.74, 0, 0.33)), 0.1 * e, 0.085 * e, groin, 12)
    with fin():
        for k in range(9):
            u = -0.32 + 0.085 * k
            baton(m @ Vector((u, 0, 0.62 + 0.06 * math.sin(k / 3))), m @ Vector((u - 0.07, 0, 0.8 + 0.06 * math.sin(k / 3))), 0.05 * e, 0.008, crin, 5)
    for s in (-1, 1):
        courbe([m @ Vector((0.62, 0.08 * s, 0.3)), m @ Vector((0.7, 0.16 * s, 0.34)), m @ Vector((0.69, 0.17 * s, 0.47))], 0.035 * e, 0.006, osO(), 7)
        plaque(m @ pose(0.36, 0.13 * s, 0.55, PI / 2), [(-0.05, 0), (0.05, 0), (0, 0.16)], 0.03, crin)
        boule(m @ pose(0.56, 0.12 * s, 0.47), 0.028, 0.02, 0.03, matiere('oeilS', '#ffcf5a', '#ffe79a', 3, lueur=0.8))


def ferme_orc():
    """L'Enclos à sangliers : des bêtes derrière des pieux, et un quartier de viande sur le feu."""
    rng = hasard(4)
    tertre_o(3)
    t = tronc()
    for k in range(18):
        a = TAU * k / 18
        baton((-0.95 + 0.72 * math.cos(a), 0.85 + 0.68 * math.sin(a), 0), (-0.95 + 0.7 * math.cos(a), 0.85 + 0.66 * math.sin(a), 0.85), 0.125, 0.12, t, 8)
    plaque(pose(-0.95, 0.06, 0), [(-0.28, 0), (0.28, 0), (0.24, 0.72), (-0.24, 0.72)], 0.08, noir())
    cuir_tendu(-0.95, 0.85, 0.76, 1.12, 1.3, rng, 9)
    plaque(pose(-0.72, 0.0, 0, 0.1), [(-0.05, 0.02), (0.2, 0.02), (0.1, 0.74), (-0.05, 0.74)], 0.04, peau())
    crane_o(-0.95, -0.02, 1.02, 0.16)
    pieux([(0.3, 1.2), (0.25, -0.05), (0.2, -1.25)], 0.5, rng, 0.085, 0.25)
    pieux([(0.3, 1.2), (1.95, 1.05)], 0.55, rng, 0.085, 0.22)
    pieux([(1.95, 1.05), (2.0, -0.7)], 0.5, rng, 0.085, 0.25)
    for z in (0.18, 0.4):  # devant, deux perches : on voit les bêtes
        baton((0.2, -1.25, z), (2.0, -0.95, z), 0.045, 0.045, t, 7)
    for u in (0, 0.5, 1):
        baton((0.2 + 1.8 * u, -1.25 + 0.3 * u, 0), (0.2 + 1.8 * u, -1.25 + 0.3 * u, 0.62), 0.07, 0.06, t, 8)
    boite(pose(1.1, -0.05, 0), 1.6, 2.0, 0.03, matiere('boue', '#8a6a48', '#a88660', 3), 0.01)
    sanglier(1.0, -0.45, -0.35, 1.1)
    sanglier(1.2, 0.5, PI + 0.5, 1.0)
    boite(pose(1.55, -0.05, 0.02, 0.5), 0.1, 0.1, 0.02, t, 0)
    # Le feu et la broche
    feu(-0.95, -1.15, 0.28)
    for s in (-1, 1):
        baton((-0.95 + 0.5 * s, -1.15, 0), (-0.95 + 0.5 * s, -1.15, 0.78), 0.045, 0.04, t, 7)
    baton((-1.6, -1.15, 0.76), (-0.3, -1.15, 0.76), 0.028, 0.028, t, 6)
    boule(pose(-0.95, -1.15, 0.76), 0.3, 0.16, 0.17, matiere('viande', '#8a3d22', '#b8622f', 4), 0.15, 2)
    for s in (-1, 1):
        boule(pose(-0.95 + 0.34 * s, -1.15, 0.76), 0.07, 0.06, 0.06, osO())
    fanion(-1.85, -0.2, 1.4, 0, 0.36, 0.65)
    herbe_o(rng, 2.25, 22, lambda x, y: x > 0.1 and y < 1)
    return fini()


def caserne_orc():
    """La Fosse de guerre : une arène bordée de pieux, la hutte du maître d'armes et son tambour."""
    rng = hasard(7)
    tertre_o(11)
    t = tronc()
    # La hutte longue
    for k in range(20):
        a = TAU * k / 20
        baton((-0.35 + 1.15 * math.cos(a), 1.1 + 0.68 * math.sin(a), 0), (-0.35 + 1.1 * math.cos(a), 1.1 + 0.64 * math.sin(a), 0.95), 0.13, 0.12, t, 8)
    ob = len(bpy.context.scene.objects)
    cuir_tendu(0, 0, 0, 1.0, 1.25, rng, 10)
    for o in list(bpy.context.scene.objects)[ob:]:
        o.matrix_world = pose(-0.35, 1.1, 0.86) @ Matrix.Diagonal((1.55, 1.0, 1, 1)) @ o.matrix_world
    plaque(pose(-0.35, 0.36, 0), [(-0.34, 0), (0.34, 0), (0.3, 0.84), (-0.3, 0.84)], 0.1, noir())
    for s in (-1, 1):
        defense(-0.35 + 0.46 * s, 0.24, 0, -s, 1.15, r=0.11)
    crane_o(-0.35, 0.18, 1.22, 0.23)
    # La fosse : du sable, un anneau de pierres et des pieux penchés vers l'intérieur
    x, y = 0.05, -0.82
    tour_de(pose(x, y, 0), [(1.16, 0), (1.14, 0.05)], matiere('sable', '#a98453', '#cca873', 3), n=36)
    for k in range(20):
        a = TAU * k / 20
        rocher(x + 1.2 * math.cos(a), y + 0.98 * math.sin(a), 0.05, 0.16, 0.14, 0.12, pierres()[2 if k % 2 else 0], k)
    for k in range(13):
        a = math.radians(-20 + 220 * k / 12)
        c, s = math.cos(a), math.sin(a)
        baton((x + 1.35 * c, y + 1.1 * s, 0), (x + 1.2 * c, y + 0.95 * s, 0.5), 0.07, 0.01, matiere('pointe', '#a87a48', '#cda069', 5), 8)
    # Au milieu : le mannequin, percé de deux haches
    baton((x, y, 0), (x, y, 1.12), 0.07, 0.06, t, 8)
    baton((x - 0.42, y, 0.78), (x + 0.42, y, 0.78), 0.05, 0.05, t, 7)
    tour_de(pose(x, y, 0.32), [(0.16, 0), (0.25, 0.18), (0.23, 0.46), (0.1, 0.56)], peau(), n=16)
    crane(x, y - 0.02, 1.16, 0.17, osO(), noir(), 0)
    hache(pose(x + 0.62, y - 0.24, 0.84, 0.2, 0, -1.85), 0.62, fer(), t)
    # Le tambour de guerre, et les armes plantées
    m = pose(1.72, 0.45, 0.02)
    tour_de(m, [(0.34, 0), (0.42, 0.28), (0.37, 0.6)], rouge_o(), n=24)
    tour_de(m @ pose(0, 0, 0.58), [(0.4, 0), (0.4, 0.06), (0.02, 0.07)], osO(), n=24)
    for k in range(8):
        a = TAU * k / 8
        baton(m @ Vector((0.4 * math.cos(a), 0.4 * math.sin(a), 0.56)), m @ Vector((0.37 * math.cos(a + 0.35), 0.37 * math.sin(a + 0.35), 0.03)), 0.018, 0.018, corde(), 5)
    for d in (0.1, 0.5):
        baton((1.6 + d * 0.3, 0.3, 0.7), (1.9 + d * 0.3, 0.55, 0.74), 0.025, 0.03, t, 6)
    for px, py, a in ((1.68, -0.62, 0.2), (1.92, -0.35, -0.15)):
        hache(pose(px, py, 0, 0, 0, a), 1.05, fer(), t)
    fanion(-1.72, 0.2, 1.75, 0)
    fanion(1.15, 0.72, 1.75, 0)
    feu(-1.72, -0.75, 0.24)
    herbe_o(rng, 2.25, 20, lambda x, y: y < 0 and abs(x) < 1.5)
    return fini()


# --- La Forge, dans les quatre styles ---


def enclume(x, y, e=1.0, mat=None, socle=None, rz=0.0):
    f = mat or fer()
    tour_de(pose(x, y, 0), [(0.24 * e, 0), (0.19 * e, 0.3 * e)], socle or bois(), n=14)
    m = pose(x, y, 0.3 * e, rz)
    boite(m, 0.28 * e, 0.22 * e, 0.11 * e, f, 0.02)
    boite(m @ pose(0, 0, 0.1 * e), 0.5 * e, 0.25 * e, 0.12 * e, f, 0.02)
    baton(m @ Vector((-0.24 * e, 0, 0.16 * e)), m @ Vector((-0.5 * e, 0, 0.19 * e)), 0.085 * e, 0.01, f, 10)


def marteau(x, y, z, rz, e=1.0, mat=None):
    m = pose(x, y, z, rz)
    baton(m @ Vector((-0.28 * e, 0, 0.06 * e)), m @ Vector((0.1 * e, 0, 0.06 * e)), 0.025 * e, 0.025 * e, planche(), 6)
    boite(m @ pose(0.12 * e, 0, 0), 0.12 * e, 0.26 * e, 0.13 * e, mat or fer(), 0.015)


def armure(x, y, torse, orne, casque='rond'):
    """Une armure sur son support."""
    b = bois()
    baton((x, y, 0), (x, y, 1.0), 0.045, 0.045, b, 7)
    for a in (0.3, 0.3 + PI / 2):
        boite(pose(x, y, 0, a), 0.5, 0.07, 0.06, b, 0.01)
    tour_de(pose(x, y, 0.42), [(0.2, 0), (0.17, 0.12), (0.25, 0.36), (0.2, 0.46), (0.09, 0.5)], torse, n=20)
    tour_de(pose(x, y, 0.5), [(0.2, 0), (0.2, 0.05)], orne, n=20)
    for s in (-1, 1):
        boule(pose(x + 0.27 * s, y, 0.82), 0.11, 0.11, 0.1, orne)
    tour_de(pose(x, y, 1.0), [(0.15, 0), (0.155, 0.1), (0.1, 0.21), (0.01, 0.26)], torse, n=18)
    boite(pose(x, y - 0.14, 1.05), 0.17, 0.05, 0.04, noir(), 0)
    if casque == 'cornes':
        for s in (-1, 1):
            courbe([(x + 0.13 * s, y, 1.12), (x + 0.26 * s, y, 1.18), (x + 0.3 * s, y, 1.34)], 0.045, 0.008, osO(), 7)
    elif casque == 'pointe':
        plaque(pose(x, y - 0.02, 1.2), [(-0.03, 0), (0.05, 0), (0.0, 0.3)], 0.04, orne)


def epee(x, y, z, h, rx=-0.15):
    m = pose(x, y, z, 0, rx)
    plaque(m, [(0, 0), (0.05, 0.1), (0.05, h * 0.72), (-0.05, h * 0.72), (-0.05, 0.1)], 0.025, fer())
    boite(m @ pose(0, 0.01, h * 0.72), 0.24, 0.05, 0.05, ors(), 0.01)
    baton(m @ Vector((0, 0.01, h * 0.76)), m @ Vector((0, 0.01, h * 0.96)), 0.025, 0.025, bois(), 6)
    boule(m @ pose(0, 0.01, h), 0.04, 0.04, 0.04, ors())


def forge():
    """Humains : l'atelier du forgeron, son foyer de briques et son auvent."""
    rng = hasard(12)
    tertre(True, 17)
    pp, b, bleu = pierres(), bois(), toit_de('bleu')
    f, c = maison(-0.95, 0.75, 0, 1.45, 1.7, 1.05, 0.85, pp[0], bleu, rng, pans=False, deborde=0.18)
    porte(f, 0, 0.5, 0.84)
    fenetre(f, 0, 1.22, 0.24, 0.26)
    # L'auvent
    for x in (0.1, 1.75):
        baton((x, -0.45, 0), (x, -0.45, 1.5), 0.075, 0.065, b, 8)
    plaque(pose(-0.2, 0, 0, PI / 2), [(-0.72, 1.46), (1.5, 1.95), (1.5, 2.08), (-0.72, 1.59)], -2.15, bleu, 0.02)
    boite(pose(0.92, 1.35, 0), 1.9, 0.14, 1.75, pp[0], 0.03)
    # Le foyer et sa cheminée
    briq = matiere('brique', '#8a4432', '#b3634a', 5)
    boite(pose(1.1, 0.95, 0), 1.0, 0.75, 0.62, briq, 0.04)
    boite(pose(1.1, 0.9, 0.58), 0.78, 0.6, 0.1, braise(), 0.02)
    for dx, h in ((-0.2, 0.36), (0.05, 0.48), (0.24, 0.32)):
        flamme(1.1 + dx, 0.78, 0.64, 0.13, h, braise())
    boite(pose(1.1, 1.2, 0), 0.85, 0.5, 2.5, briq, 0.05)
    boite(pose(1.1, 1.2, 2.45), 0.98, 0.62, 0.14, pp[1], 0.03)
    lampe(1.1, 0.0, 0.9, 16, (1, 0.5, 0.15))
    enclume(0.85, -0.55, 1.1)
    marteau(0.88, -0.58, 0.58, 0.5)
    tonneau(1.6, -0.1, 0, 0.24, 0.5)
    tour_de(pose(1.6, -0.1, 0.46), [(0.19, 0), (0.19, 0.02)], matiere('eauF', '#2f6f9c', '#5aa6cc', 3), n=16)
    armure(-1.65, -0.85, fer(), ors(), 'pointe')
    for x in (-0.85, 0.05):
        baton((x, -1.4, 0), (x, -1.4, 0.72), 0.05, 0.05, b, 7)
    baton((-0.92, -1.4, 0.62), (0.12, -1.4, 0.62), 0.035, 0.035, planche(), 6)
    for k in range(3):
        epee(-0.66 + 0.26 * k, -1.56, 0.03, 0.95)
    bouclier(pose(1.55, -1.25, 0, 0, -0.2), 0, 0.28, 0.26, matiere('drap', '#20306e', '#2e479a', 3))
    return fini()


def forge_elfe():
    """La Forge de lune : un arbre creux où brûle un feu pâle."""
    rng = hasard(12)
    tertre_e(17)
    e, a = vivant(), argent()
    # L'arbre : deux troncs qui se rejoignent en ogive au-dessus du foyer
    for s in (-1, 1):
        courbe([(0.1 + 1.05 * s, 0.75, -0.05), (0.1 + 0.98 * s, 0.75, 0.7), (0.1 + 0.66 * s, 0.75, 1.35), (0.1 + 0.12 * s, 0.75, 1.85), (0.1 - 0.4 * s, 0.75, 2.2)], 0.3, 0.13, e, 12)
        courbe([(0.1 + 1.05 * s, 0.7, 0.2), (0.1 + 1.4 * s, 0.5, 0.06), (0.1 + 1.75 * s, 0.4, -0.06)], 0.17, 0.06, e)
        courbe([(0.1 + 0.9 * s, 0.75, 0.95), (0.1 + 1.25 * s, 0.7, 1.4), (0.1 + 1.35 * s, 0.7, 1.9)], 0.13, 0.06, e)
    couronne(0.1, 0.85, 2.45, 1.05, rng, 0, 9, 0.62)
    for s in (-1, 1):
        couronne(0.1 + 1.35 * s, 0.75, 1.95, 0.45, rng, 0, 5, 0.75)
    tour_de(pose(0.1, 0.7, 0), [(1.0, 0), (1.0, 0.1)], blanche(), n=36)
    tour_de(pose(0.1, 0.75, 0.08), [(0.3, 0), (0.2, 0.14), (0.2, 0.34), (0.46, 0.5), (0.5, 0.6), (0.4, 0.58)], blanche(), n=28)
    tour_de(pose(0.1, 0.75, 0.56), [(0.51, 0), (0.51, 0.07)], a, n=28)
    for dx, h in ((-0.2, 0.46), (0.03, 0.72), (0.22, 0.42)):
        flamme(0.1 + dx, 0.7, 0.66, 0.16, h, lune(2.4))
    lampe(0.1, 0.0, 1.0, 14, (0.5, 1, 0.88))
    enclume(0.3, -0.6, 1.05, a, blanche())
    marteau(0.33, -0.63, 0.55, 0.5, 1, a)
    # Les lames courbes pendues à une branche
    courbe([(-1.75, -0.45, 0), (-1.72, -0.45, 0.8), (-1.4, -0.5, 1.2), (-0.75, -0.55, 1.15)], 0.07, 0.035, e, 9)
    for k in range(3):
        x = -1.38 + 0.27 * k
        baton((x, -0.53, 1.16), (x, -0.55, 0.98), 0.012, 0.012, corde(), 4)
        plaque(pose(x, -0.56, 0.3), [(0, 0.68), (-0.05, 0.5), (-0.02, 0.2), (0.1, 0.0), (0.07, 0.25), (0.05, 0.5)], 0.025, a)
        baton((x, -0.55, 0.78), (x, -0.55, 0.98), 0.025, 0.025, clair(), 6)
    armure(1.6, -0.6, a, toit_e(), 'pointe')
    panier(-0.75, -1.4, 0.2)
    lampadaire(1.0, -1.45, 0.8, 1)
    dalles([(0.2, -1.15), (0.05, -1.55), (0.2, -1.98)], 0.22)
    herbe_e(rng, 2.25, 28)
    return fini()


def roue_dentee(m, r, e, mat, n=10):
    c = []
    for k in range(n):
        for d, q in ((-0.3, 1), (-0.18, 1.22), (0.18, 1.22), (0.3, 1)):
            a = TAU * (k + d) / n
            c.append((r * q * math.cos(a), r * q * math.sin(a)))
    plaque(m, c, e, mat, 0.01)
    tour_de(m @ pose(0, 0.0, 0, 0, PI / 2), [(r * 0.3, 0), (r * 0.3, 0.06)], fer(), n=14)


def forge_nain():
    """La Forge profonde : un haut fourneau, sa coulée de métal et son marteau à bascule."""
    rng = hasard(12)
    tertre(True, 17)
    g = granit()
    # Le haut fourneau
    boite(pose(-0.55, 0.85, 0), 2.0, 1.7, 0.26, g[2], 0.05)
    pyramide(-0.55, 0.85, 0.24, 0.85, 0.72, 1.75, g[0], 0.6)
    boite(pose(-0.55, 0.85, 1.95), 1.2, 1.04, 0.2, g[2], 0.04)
    boite(pose(-0.55, 0.85, 2.1), 0.72, 0.64, 0.75, g[0], 0.05)
    boite(pose(-0.55, 0.85, 2.8), 0.9, 0.82, 0.16, bronze(), 0.03)
    boite(pose(-0.55, 0.85, 2.92), 0.58, 0.5, 0.08, braise(), 0.01)
    for z, q in ((0.62, 0.95), (1.45, 0.78)):
        boite(pose(-0.55, 0.85, z), 1.76 * q, 1.5 * q, 0.1, bronze(), 0.02)
    # La gueule, en visage de nain : deux yeux de braise, une barbe de bronze, la coulée
    f = pose(-0.55, 0.16, 0)
    plaque(f @ pose(0, -0.08, 0.2), [(-0.42, 0), (0.42, 0), (0.42, 0.5), (0.22, 0.74), (-0.22, 0.74), (-0.42, 0.5)], 0.25, bronze(), 0.02)
    plaque(f @ pose(0, -0.13, 0.22), [(-0.29, 0), (0.29, 0), (0.29, 0.4), (0.15, 0.56), (-0.15, 0.56), (-0.29, 0.4)], 0.2, braise(), 0)
    for s in (-1, 1):
        rune(pose(-0.55, 0.27, 0), 0.34 * s, 1.08, 0.3, 1 if s > 0 else 0)
    lampe(-0.55, -0.6, 0.6, 16, (1, 0.5, 0.15))
    boite(pose(-0.55, -0.35, 0), 0.42, 0.95, 0.24, g[1], 0.03)
    boite(pose(-0.55, -0.37, 0.2), 0.2, 1.0, 0.06, braise(), 0.01)
    boite(pose(-0.55, -1.05, 0), 0.85, 0.5, 0.2, g[1], 0.03)
    boite(pose(-0.55, -1.05, 0.16), 0.62, 0.28, 0.06, braise(), 0.01)
    # Le toit de l'atelier, à droite, la roue et le marteau à bascule
    for x in (0.65, 1.85):
        for y in (0.15, 1.35):
            boite(pose(x, y, 0), 0.2, 0.2, 1.15, g[1], 0.03)
    pyramide(1.25, 0.75, 1.13, 0.85, 0.85, 0.55, toit_n(), 0.35)
    boite(pose(1.25, 0.75, 1.64), 0.62, 0.62, 0.08, bronze(), 0.02)
    roue_dentee(pose(0.62, 0.0, 0.72), 0.34, 0.1, bronze())
    roue_dentee(pose(1.13, 0.03, 0.44), 0.2, 0.1, fer(), 8)
    baton((1.95, 0.3, 0.95), (1.1, -0.35, 0.95), 0.07, 0.07, bois(), 8)
    boite(pose(1.1, -0.4, 0.66), 0.36, 0.34, 0.34, fer(), 0.04)
    enclume(1.12, -0.42, 1.1)
    armure(1.7, -0.95, fer(), bronze(), 'cornes')
    hache(pose(-1.6, -0.85, 0, 0, -0.12), 1.05, fer(), bois())
    bouclier(pose(-1.25, -1.35, 0, 0, -0.2), 0, 0.28, 0.25, toit_n())
    for k, (dx, z) in enumerate(((0, 0), (0.28, 0), (0.14, 0.13))):  # les lingots
        boite(pose(0.45 + dx, -1.5, z, 0.1), 0.25, 0.42, 0.12, ors(), 0.03)
    return fini()


def forge_orc():
    """La Fournaise : un four de rochers, une gueule de bête, un soufflet de peau."""
    rng = hasard(12)
    tertre_o(17)
    t, roc = tronc(), matiere('rocO', '#57504f', '#7d736d', 2, bas=-0.4, haut=2.2)
    x, y = -0.45, 0.8
    for z, q, n in ((0.25, 1.0, 11), (0.72, 0.86, 10), (1.18, 0.68, 8), (1.6, 0.5, 7)):
        for k in range(n):
            a = TAU * (k + 0.5 * (n % 2)) / n
            rocher(x + q * math.cos(a), y + 0.85 * q * math.sin(a), z, 0.4, 0.36, 0.36, roc, k + z)
    tour_de(pose(x, y, 0), [(0.95, 0), (0.45, 1.8)], roc, n=14)
    tour_de(pose(x, y, 1.72), [(0.4, 0), (0.36, 0.06)], braise(), n=14)
    flamme(x, y, 1.72, 0.34, 0.95, braise())
    flamme(x - 0.22, y - 0.1, 1.72, 0.2, 0.55, braise())
    # La gueule : un crâne énorme, le feu entre les crocs
    plaque(pose(x, -0.16, 0.06), [(-0.5, 0), (0.5, 0), (0.46, 0.42), (-0.46, 0.42)], 0.3, braise(), 0)
    for s in (-1, 1):
        courbe([(x + 0.62 * s, -0.2, -0.02), (x + 0.66 * s, -0.28, 0.3), (x + 0.42 * s, -0.32, 0.56)], 0.13, 0.015, osO())
        for u in (0.12, 0.3):
            baton((x + u * s, -0.3, 0.56), (x + u * s, -0.34, 0.3), 0.065, 0.008, osO(), 7)
    boule(pose(x, -0.04, 0.84), 0.56, 0.34, 0.36, osO())
    for s in (-1, 1):
        boule(pose(x + 0.24 * s, -0.33, 0.88), 0.14, 0.09, 0.13, braise(1.8))
        courbe([(x + 0.45 * s, -0.05, 1.0), (x + 0.85 * s, -0.1, 1.15), (x + 1.0 * s, -0.1, 1.6)], 0.14, 0.015, osO())
    lampe(x, -0.9, 0.6, 18, (1, 0.45, 0.12))
    # Le soufflet, l'auvent de peau et l'établi
    plaque(pose(0.85, 0.35, 0.25, 0.35), [(-0.5, 0.1), (0.35, 0), (0.45, 0.25), (0.35, 0.5), (-0.5, 0.2)], 0.5, peau(), 0.03)
    baton((1.2, 0.6, 0.65), (1.75, 0.8, 0.9), 0.045, 0.04, t, 7)
    for px, py, h in ((0.8, 1.45, 1.55), (1.95, 1.05, 1.55), (1.95, -0.05, 1.2), (0.85, -0.05, 1.2)):
        baton((px, py, 0), (px, py, h), 0.07, 0.06, t, 8)
    q = [(0.62, 1.55, 1.6), (2.05, 1.2, 1.6), (2.08, -0.22, 1.14), (0.7, -0.2, 1.18)]
    ob = maillage('auvent', [*q, (1.35, 0.6, 1.24)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], peau())
    ob.modifiers.new('e', 'SOLIDIFY').thickness = 0.05
    enclume(0.45, -0.95, 1.15, None, t)
    marteau(0.48, -0.98, 0.62, 0.5, 1.2)
    armure(-1.7, -0.6, peau(), fer(), 'cornes')
    for px, a in ((1.3, 0.12), (1.62, -0.08), (1.92, 0.15)):
        hache(pose(px, -0.85, 0, 0, 0, a), 1.0, fer(), t)
    fanion(-1.75, 0.5, 1.75, 0, 0.4, 0.75)
    crane(-0.75, -1.55, 0.16, 0.16, osO(), noir(), 0.3)
    herbe_o(rng, 2.25, 20, lambda x, y: y < 0 and abs(x) < 1.5)
    return fini()


# Le cadre de chaque bâtiment humain, repris tel quel
CADRES = {
    'ferme': dict(),
    'scierie': dict(),
    'carriere': dict(),
    'mine': dict(centre_z=1.3),
    'puits': dict(centre_z=1.4, angle=-12),
    'caserne': dict(),
    'academie': dict(centre_z=1.35),
    'tour_mages': dict(centre_z=2.05, taille=7.0, angle=-14),
    'remparts': dict(),
    'aire': dict(centre_z=1.3, angle=-10),
    'entrepot': dict(),
    'hopital': dict(),
    'guilde': dict(centre_z=1.6, taille=6.7),
    'relais': dict(centre_z=2.05, taille=7.2),
}
TOUS = ['forge'] + [f'{b}_{p}' for b in ('chateau', 'ferme', 'caserne', 'forge') for p in ('elfe', 'nain', 'orc')]

if __name__ == '__main__':
    noms = sys.argv[sys.argv.index('--') + 1 :] or TOUS
    pixels, ech = int(os.environ.get('PIXELS', 1024)), int(os.environ.get('ECH', 96))
    import traceback

    import importlib

    modeles = dict(globals())
    for f in ('elfes', 'nains', 'orcs'):
        if os.path.exists(os.path.join(ICI, f + '.py')):
            modeles.update({k: v for k, v in vars(importlib.import_module(f)).items() if k.endswith(('_elfe', '_nain', '_orc'))})
    for nom in noms:
        vider()
        try:
            reglage = modeles[nom]()
            rendre(ombre_legere=True, chemin=os.path.abspath(os.path.join(M.SORTIE, 'cite', f'{nom}.png')), pixels=pixels, echantillons=ech, **reglage)
        except Exception:
            traceback.print_exc()
