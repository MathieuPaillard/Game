"""Les images de la carte du monde : les variantes d'arbres et de montagnes, et les camps de monstres.

  blender -b --factory-startup -P scripts/carte.py -- sapin2 feuillu1 loups ruines troll vouivre
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import modeles as M  # noqa: E402
from modeles import *  # noqa: E402,F403


# --- Les arbres ---


def sapin1():
    return arbre()


def sapin2():
    """Plus élancé."""
    return arbre(21, 0.8, 1.0)


def sapin3():
    """Plus jeune et plus trapu."""
    return arbre(33, 1.05, 0.88, [(1.14, 0.66, 1.15), (0.92, 1.18, 1.1), (0.66, 1.68, 1.1), (0.4, 2.15, 1.05)])


def feuillu(graine, masses, teinte=('#3f7a35', '#63a045')):
    """Un feuillu : un tronc qui fourche, et des masses de feuillage bosselées, plus claires vers le haut."""
    rng = hasard(graine)
    ecorce = matiere('ecorce', '#4a2f1e', '#6d4529', 6)
    tour_de(pose(0, 0, 0), [(0.36, 0), (0.22, 0.22), (0.16, 1.3)], ecorce, n=10, onde=lambda a, i: 1 + (0.25 * math.sin(4 * a) if i == 0 else 0))
    baton((0, 0, 0.75), (-0.5, -0.05, 1.4), 0.1, 0.06, ecorce, 7)
    baton((0, 0, 0.85), (0.48, -0.05, 1.45), 0.1, 0.06, ecorce, 7)
    bas = matiere('feuilles0', '#2d6231', '#437f38', 3)
    milieu = matiere('feuilles1', *teinte, 3)
    haut = matiere('feuilles2', '#5f9d42', '#8cc257', 3)
    for x, y, z, r in masses:
        mat = haut if z > 2.25 else milieu if z > 1.65 else bas
        n, m = 72, 36
        s, f = [], []
        for i in range(m + 1):
            t = math.pi * i / m
            for k in range(n):
                a = TAU * k / n
                v = Vector((math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t)))
                # Des bosses rondes : le feuillage se lit par paquets
                q = 1 + 0.16 * abs(noise.noise(v * 1.9 + Vector((graine, x * 5, z * 3)))) * 2 - 0.08
                s.append((x + v.x * r * q, y + v.y * r * q, z + v.z * r * q * 0.86))
        for i in range(m):
            for k in range(n):
                a, b = i * n + k, i * n + (k + 1) % n
                f.append((a, a + n, b + n, b))
        maillage('feuillage', s, f, mat, lisse=True)
    return dict(taille=3.85, centre_z=1.6, unites=72, aretes=False, trait=0.7)


def feuillu1():
    return feuillu(3, [(-0.68, 0.05, 1.5, 0.62), (0.68, 0.0, 1.48, 0.64), (0, 0.35, 1.6, 0.75), (-0.42, -0.2, 2.02, 0.66), (0.48, -0.15, 2.05, 0.64), (0.02, 0.0, 2.5, 0.66), (0.02, -0.5, 1.6, 0.55)])


def feuillu2():
    """Haut et étroit."""
    return feuillu(8, [(-0.42, 0, 1.4, 0.56), (0.45, 0, 1.5, 0.56), (0, -0.3, 1.75, 0.58), (-0.2, 0.05, 2.15, 0.6), (0.24, 0.05, 2.45, 0.52), (-0.04, 0, 2.85, 0.44)])


def feuillu3():
    """Large et bas, un peu penché."""
    return feuillu(14, [(-0.9, 0.05, 1.45, 0.55), (0.85, 0.05, 1.5, 0.6), (-0.3, -0.35, 1.55, 0.62), (0.4, -0.3, 1.75, 0.62), (-0.35, 0.1, 2.05, 0.66), (0.42, 0.1, 2.3, 0.6)], ('#4c7f33', '#76a848'))


# --- Les montagnes ---


def mont1():
    return montagne()


def mont2():
    """Deux pics jumeaux."""
    return montagne([(-0.5, 0.15, 2.35, 1.55, 5, 1.1), (0.72, 0.1, 2.0, 1.45, 4, 0.3), (-1.4, -0.1, 1.05, 0.9, 4, 2.2), (0.1, -0.65, 1.0, 1.0, 5, 0.6), (1.6, -0.15, 0.8, 0.75, 4, 1.4)], 5)


def mont3():
    """Un pic penché vers la gauche, et une longue épaule."""
    return montagne([(-0.35, 0.2, 2.6, 1.6, 4, 2.4), (0.65, 0.1, 1.6, 1.4, 5, 0.9), (1.45, -0.1, 1.05, 0.95, 4, 2.8), (-1.3, -0.3, 1.1, 0.95, 5, 0.2), (0.2, -0.75, 0.75, 0.8, 4, 1.7)], 11)


# --- Les camps de monstres ---


def rocher(x, y, z, rx, ry, rz, mat, graine):
    """Un rocher taillé en facettes."""
    ob = boule(pose(x, y, z), rx, ry, rz, mat, 0.75, graine)
    ob.data.polygons.foreach_set('use_smooth', [False] * len(ob.data.polygons))
    d = ob.modifiers.new('facettes', 'DECIMATE')
    d.ratio = 0.12
    return ob


def os_de(x, y, z, l, a, mat, e=1.0):
    dx, dy = l / 2 * math.cos(a), l / 2 * math.sin(a)
    baton((x - dx, y - dy, z), (x + dx, y + dy, z), 0.045 * e, 0.045 * e, mat, 7)
    for s in (-1, 1):
        for q in (-1, 1):
            boule(pose(x + s * dx - q * 0.05 * e * math.sin(a), y + s * dy + q * 0.05 * e * math.cos(a), z), 0.065 * e, 0.065 * e, 0.06 * e, mat)


def crane(x, y, z, r, mat, noir, rz=0.0):
    m = pose(x, y, z, rz)
    boule(m, r, r * 0.92, r * 0.92, mat)
    boite(m @ pose(0, -r * 0.45, -r * 1.15), r * 1.0, r * 0.7, r * 0.7, mat, 0.03)
    for s in (-1, 1):
        boule(m @ pose(0.4 * r * s, -r * 0.84, 0), r * 0.27, r * 0.16, r * 0.3, noir)


def grotte(x, y, w, h, noir, ep=0.5):
    """L'entrée sombre d'une caverne, tournée vers la caméra."""
    arc = [(w / 2 * math.cos(t) * (1 + 0.06 * math.sin(5 * t)), h * math.sin(t) ** 0.8 if math.sin(t) > 0 else 0) for t in [math.pi * i / 16 for i in range(17)]]
    plaque(pose(x, y, -0.02), arc, ep, noir)


def loup(x, y, rz, e, pelage, clair, noir, assis=False):
    """Un loup, tourné vers la droite pour rz = 0."""
    oeil = matiere('oeil', '#ffd23a', '#ffe66a', 3, lueur=0.7)
    m = pose(x, y, 0, rz) @ Matrix.Scale(e, 4)
    P = lambda a, b, c: m @ Vector((a, b, c))
    p = lambda *a: m @ pose(*a)
    boule(p(-0.05, 0, 0.62, 0, 0, math.radians(-6)), 0.56, 0.25, 0.27, pelage, 0.15, 2)
    boule(p(0.36, 0, 0.72), 0.32, 0.28, 0.33, clair, 0.3, 4)  # le poitrail, plus fourni
    for a, b in ((0.36, 0.15), (0.42, -0.15), (-0.42, 0.15), (-0.4, -0.15)):
        baton(P(a, b, 0.55), P(a + 0.02, b, 0.06), 0.1 * e, 0.06 * e, pelage, 8)
        boule(p(a + 0.07, b, 0.05), 0.11, 0.075, 0.055, clair)
    # La queue, touffue
    baton(P(-0.52, 0, 0.7), P(-0.85, 0, 0.5), 0.07 * e, 0.14 * e, pelage, 9)
    baton(P(-0.85, 0, 0.5), P(-1.08, 0, 0.28), 0.14 * e, 0.01 * e, clair, 9)
    # La tête, basse et en avant
    boule(p(0.7, -0.03, 0.98), 0.29, 0.27, 0.25, pelage)
    baton(P(0.82, -0.05, 0.93), P(1.16, -0.07, 0.85), 0.135 * e, 0.075 * e, clair, 10)
    boule(p(1.17, -0.07, 0.88), 0.055, 0.055, 0.05, noir)
    for s in (-1, 1):
        baton(P(0.6, 0.13 * s - 0.03, 1.12), P(0.53, 0.19 * s - 0.03, 1.55), 0.13 * e, 0.008 * e, pelage, 5)
        boule(p(0.86, 0.15 * s - 0.05, 1.06), 0.055, 0.05, 0.055, oeil)


def loups():
    """La tanière : un amas de rochers creusé d'une grotte, des os devant, et deux loups gris."""
    rng = hasard(5)
    herbe = matiere('herbe3', '#46562f', '#5d6f3b', 1.6)
    p1 = matiere('roc1', '#5f6472', '#858993', 1.5, bas=-0.4, haut=2.0)
    p2 = matiere('roc2', '#74777f', '#96989c', 1.8, bas=-0.4, haut=2.0)
    noir = matiere('noir', '#0e0d14', '#17151f', 2)
    os_ = matiere('os', '#e4d9bd', '#f7efd9', 3)
    pelage = matiere('pelage', '#565d6e', '#79808f', 4)
    clair = matiere('pelage2', '#a2a6ad', '#c4c6c6', 4)
    sombre = matiere('pelage3', '#3d3f4c', '#565866', 4)
    herbe2 = matiere('herbe2', '#6d8f3c', '#8dad4e', 2)
    butte(2.75, 0.3, herbe, 5, 0.86)
    for x, y, z, a, b, c, m, g in (
        (0.1, 1.1, 0.9, 1.35, 0.95, 1.35, p1, 1), (-1.3, 0.8, 0.5, 0.95, 0.8, 1.05, p2, 2), (1.45, 0.85, 0.45, 0.95, 0.8, 0.95, p2, 3),
        (-0.72, 0.25, 0.35, 0.42, 0.45, 0.8, p1, 4), (0.95, 0.25, 0.35, 0.45, 0.45, 0.75, p1, 5), (0.1, 0.42, 1.5, 0.95, 0.55, 0.42, p2, 6),
        (-2.15, 0.2, 0.15, 0.4, 0.35, 0.4, p1, 7), (2.2, 0.15, 0.12, 0.35, 0.3, 0.35, p1, 8),
    ):
        rocher(x, y, z, a, b, c, m, g)
    grotte(0.1, -0.02, 1.25, 1.22, noir, 0.7)
    oeil = matiere('oeil', '#ffd23a', '#ffe66a', 3, lueur=0.9)
    for s in (-1, 1):  # des yeux, au fond
        boule(pose(0.14 + 0.13 * s, -0.06, 0.62), 0.065, 0.03, 0.045, oeil)
    loup(0.7, -1.15, math.radians(-14), 1.35, pelage, clair, noir)
    loup(-1.2, -0.75, math.radians(196), 1.15, sombre, pelage, noir)
    for x, y, l, a in ((-0.3, -1.35, 0.42, 0.4), (-0.05, -1.75, 0.36, 2.2), (-0.55, -1.8, 0.4, 1.2)):
        os_de(x, y, 0.06, l, a, os_, 1.2)
    crane(-0.95, -1.75, 0.17, 0.17, os_, noir, 0.2)
    touffes(rng, 2.45, 0, herbe2, 26, lambda x, y: abs(x) < 1.7 and y < 0)
    return dict(taille=6.6, centre_z=1.0, unites=150, sol_z=-0.35, aretes=False)


def ruines():
    """Une chapelle effondrée, des tombes, une lueur verte, et un squelette."""
    rng = hasard(11)
    terre = matiere('terre2', '#3d4038', '#565a48', 1.8)
    pp = [matiere('ruine1', '#6f7486', '#9094a0', 1.6, bas=-0.6, haut=2.6), matiere('ruine2', '#8b8f9a', '#a9acb2', 2.0, bas=-0.6, haut=2.6), matiere('ruine3', '#595e72', '#747889', 2.0, bas=-0.6, haut=2.6)]
    mousse = matiere('mousse2', '#48653a', '#628049', 3)
    noir = matiere('noir', '#0e0d14', '#17151f', 2)
    os_ = matiere('os', '#e4d9bd', '#f7efd9', 3)
    ame = matiere('ame', '#3fe08a', '#7df0a8', 3, lueur=0.75)
    bois = matiere('boisMort', '#3c2f2a', '#57463c', 5)
    butte(2.75, 0.3, terre, 14, 0.86)
    # Le mur du fond, crevé : des assises de pierres de plus en plus courtes vers la droite
    def pan(x0, y0, a, haut):
        for k, h in enumerate(haut):
            for j in range(h):
                d = 0.21 * (j % 2)
                boite(pose(x0, y0, 0, a) @ pose(0.42 * k + d, 0, 0.27 * j), 0.4 + rng.uniform(-0.02, 0.01), 0.4 + rng.uniform(-0.04, 0.05), 0.26, rng.choice(pp), 0.035)
    pan(-1.75, 1.0, 0, [9, 10, 8, 3, 3, 9, 10, 7, 5])
    pan(-1.85, 0.85, -math.pi / 2, [7, 5, 4, 2])
    pan(1.95, 0.85, -math.pi / 2, [4, 3, 1])
    # L'arc brisé de la fenêtre, entre les deux pans
    for i in range(6):
        t = math.pi * (0.04 + 0.135 * i)
        boite(pose(0.0 + 0.62 * math.cos(math.pi - t), 1.0, 2.05 + 0.62 * math.sin(t)) @ pose(0, 0, 0, 0, 0, t - math.pi / 2) @ pose(0, 0, -0.13), 0.3, 0.42, 0.26, pp[1], 0.03)
    # Deux colonnes, l'une debout, l'autre tombée
    tour_de(pose(1.05, -0.2, 0), [(0.3, 0), (0.3, 0.14), (0.21, 0.2), (0.19, 1.25), (0.24, 1.32)], pp[1], n=14)
    tour_de(pose(1.35, -1.35, 0.2, 0.35, 0, math.pi / 2), [(0.2, 0), (0.18, 0.95)], pp[1], n=14)
    # Les tombes
    for x, y, a, h in ((-1.75, -0.95, 0.12, 0.72), (-0.95, -1.5, -0.1, 0.62)):
        w = 0.44
        c = [(-w / 2, 0), (w / 2, 0)] + [(w / 2 * math.cos(t), h - w / 2 + w / 2 * math.sin(t)) for t in [math.pi * i / 10 for i in range(11)]]
        plaque(pose(x, y, -0.03, a, 0, a * 0.7), c, 0.16, pp[1], 0.02)
        for l, hh, z in ((0.05, 0.3, h * 0.42), (0.2, 0.05, h * 0.42 + 0.17)):
            boite(pose(x, y - 0.02, z, a, 0, a * 0.7), l, 0.05, hh, pp[2], 0.0)
    for x, y, r in ((0.45, -1.9, 0.14), (2.2, -0.75, 0.2), (-2.2, -0.2, 0.18), (0.1, 0.45, 0.2), (1.6, 0.35, 0.22)):
        rocher(x, y, 0.06, r, r, r * 0.8, pp[0], x)
    for x, z, w in ((-1.45, 2.66, 0.5), (0.85, 2.66, 0.55)):
        boule(pose(x, 0.95, z), w, 0.24, 0.1, mousse, 0.6, x)
    # Un arbre mort
    baton((-2.0, 0.15, 0), (-2.1, 0.1, 1.2), 0.13, 0.08, bois, 8)
    for a, b, r in (((-2.1, 0.1, 1.15), (-2.55, 0.0, 1.95), 0.075), ((-2.1, 0.1, 1.15), (-1.75, 0.0, 2.05), 0.07), ((-2.35, 0.05, 1.6), (-2.2, 0, 2.2), 0.045), ((-1.92, 0.05, 1.65), (-1.5, 0, 1.85), 0.045)):
        baton(a, b, r, 0.012, bois, 7)
    # Les feux follets
    for x, y, z, r in ((0.02, 0.35, 0.75, 0.24), (0.55, -0.75, 1.65, 0.12), (-1.35, -0.6, 1.35, 0.11)):
        flamme(x, y, z - r, r, r * 3.0, ame, 0.08)
        lum = bpy.data.objects.new('lueur', bpy.data.lights.new('lueur', 'POINT'))
        lum.data.energy, lum.data.color, lum.data.shadow_soft_size = 190 * r, (0.25, 1, 0.45), 0.3
        lum.location = (x, y - 0.3, z)
        bpy.context.scene.collection.objects.link(lum)
    squelette(0.05, -1.05, math.radians(6), 1.2, os_, noir)
    return dict(taille=6.6, centre_z=1.15, unites=150, sol_z=-0.35)


def squelette(x, y, rz, e, os_, noir):
    """Un squelette trapu : gros crâne, côtes, une épée ébréchée."""
    ame = matiere('ame', '#3fe08a', '#7df0a8', 3, lueur=0.75)
    fer = matiere('rouille', '#6d6a70', '#96908c', 4)
    m = pose(x, y, 0, rz) @ Matrix.Scale(e, 4)
    P = lambda a, b, c: m @ Vector((a, b, c))
    for s in (-1, 1):
        baton(P(0.12 * s, 0, 0.5), P(0.17 * s, -0.04, 0.06), 0.06, 0.05, os_, 7)
        boule(m @ pose(0.19 * s, -0.09, 0.05), 0.1, 0.16, 0.055, os_)
    boite(m @ pose(0, 0, 0.44), 0.34, 0.18, 0.13, os_, 0.04)
    baton(P(0, 0, 0.5), P(0, 0, 1.0), 0.06, 0.06, os_, 7)
    for i, w in enumerate((0.19, 0.25, 0.27)):
        z = 0.65 + 0.12 * i
        tour_de(m @ pose(0, -0.02, z), [(w, 0), (w * 1.06, 0.035), (w, 0.07)], os_, n=16)
    baton(P(-0.24, 0, 0.92), P(-0.48, -0.12, 0.7), 0.055, 0.045, os_, 7)
    baton(P(-0.48, -0.12, 0.7), P(-0.58, -0.3, 0.86), 0.045, 0.045, os_, 7)
    baton(P(0.24, 0, 0.92), P(0.46, -0.05, 0.68), 0.055, 0.045, os_, 7)
    baton(P(0.46, -0.05, 0.68), P(0.5, -0.18, 0.48), 0.045, 0.04, os_, 7)
    boule(m @ pose(-0.58, -0.32, 0.88), 0.09, 0.09, 0.09, os_)
    lame = [(-0.075, 0), (0.075, 0), (0.08, 0.35), (0.04, 0.42), (0.08, 0.5), (0.07, 0.85), (0, 1.02), (-0.075, 0.85)]
    plaque(m @ pose(-0.58, -0.33, 0.98, 0, 0, -0.15), lame, 0.04, fer)
    boite(m @ pose(-0.58, -0.32, 0.94, 0, 0, -0.15), 0.32, 0.08, 0.07, fer, 0.01)
    # Le crâne, les orbites où brûle une lueur verte
    boule(m @ pose(0, -0.03, 1.33), 0.36, 0.33, 0.32, os_)
    boite(m @ pose(0, -0.15, 0.98), 0.32, 0.26, 0.2, os_, 0.05)
    for s in (-1, 1):
        boule(m @ pose(0.14 * s, -0.31, 1.32), 0.11, 0.07, 0.115, noir)
        boule(m @ pose(0.14 * s, -0.375, 1.32), 0.045, 0.025, 0.05, ame)
        boite(m @ pose(0.055 * s, -0.285, 1.0), 0.02, 0.02, 0.13, noir, 0)
    boite(m @ pose(0, -0.345, 1.14), 0.06, 0.04, 0.08, noir, 0)


def troll():
    """L'antre : une caverne, un tronc en massue, un chaudron, et le troll devant."""
    rng = hasard(17)
    terre = matiere('terre3', '#5a4a38', '#75624a', 1.6)
    p1 = matiere('rocT', '#54505a', '#77737c', 1.5, bas=-0.4, haut=2.4)
    p2 = matiere('rocT2', '#6a6568', '#8b8686', 1.8, bas=-0.4, haut=2.4)
    noir = matiere('noir', '#0e0d14', '#17151f', 2)
    os_ = matiere('os', '#e4d9bd', '#f7efd9', 3)
    bois = matiere('bois', '#5a3a22', '#7d5532', 5)
    fer = matiere('ferNoir', '#2d2e38', '#474955', 3, rugosite=0.5)
    butte(2.75, 0.3, terre, 21, 0.86)
    for x, y, z, a, b, c, m, g in (
        (0.75, 1.15, 1.0, 1.45, 0.95, 1.75, p1, 11), (-1.0, 1.1, 0.7, 1.1, 0.8, 1.3, p2, 12), (2.05, 0.75, 0.4, 0.7, 0.7, 0.95, p2, 13),
        (-0.15, 0.4, 0.4, 0.42, 0.5, 1.0, p1, 14), (1.7, 0.3, 0.4, 0.45, 0.45, 0.9, p1, 15), (0.8, 0.5, 1.85, 1.05, 0.6, 0.5, p2, 16),
        (-2.1, 0.45, 0.2, 0.5, 0.45, 0.6, p1, 17),
    ):
        rocher(x, y, z, a, b, c, m, g)
    grotte(0.8, 0.0, 1.4, 1.5, noir, 0.8)
    # Deux pieux à crânes, de part et d'autre
    for x, y, h in ((1.95, -0.6, 1.25), (-2.1, -0.55, 1.1)):
        baton((x, y, 0), (x + 0.05, y, h), 0.07, 0.05, bois, 7)
        crane(x + 0.05, y, h + 0.14, 0.2, os_, noir)
    # Le chaudron sur son feu
    cx, cy = 1.25, -1.35
    for k in range(5):
        a = TAU * k / 5
        baton((cx + 0.42 * math.cos(a), cy + 0.42 * math.sin(a), 0.03), (cx, cy, 0.14), 0.07, 0.05, bois, 7)
    for k in range(5):
        a = TAU * k / 5 + 0.5
        flamme(cx + 0.28 * math.cos(a), cy + 0.28 * math.sin(a), 0.03, 0.13, 0.42, matiere('feu1', '#ef5a14', '#ff8420', 3, lueur=1.3), 0.03)
    tour_de(pose(cx, cy, 0.24), [(0.18, 0), (0.42, 0.14), (0.47, 0.34), (0.38, 0.52), (0.44, 0.58)], fer, n=24)
    tour_de(pose(cx, cy, 0.8), [(0.37, 0), (0.36, 0.035)], matiere('soupe', '#6f9a2c', '#a5c94a', 5, lueur=0.25), n=24)
    lum = bpy.data.objects.new('lueur', bpy.data.lights.new('lueur', 'POINT'))
    lum.data.energy, lum.data.color, lum.data.shadow_soft_size = 70, (1, 0.42, 0.12), 0.3
    lum.location = (cx - 0.2, cy - 0.6, 0.3)
    bpy.context.scene.collection.objects.link(lum)
    trollus(-0.75, -0.95, math.radians(10), 1.25)
    for x, y, l, a in ((0.3, -1.9, 0.4, 0.3), (0.1, -1.65, 0.36, 1.9), (2.1, -1.1, 0.34, 0.9)):
        os_de(x, y, 0.06, l, a, os_, 1.2)
    return dict(taille=6.6, centre_z=1.2, unites=150, sol_z=-0.35, aretes=False)


def trollus(x, y, rz, e):
    """Un troll : épaules énormes, petite tête basse, gros nez, défenses, un tronc pour massue."""
    peau = matiere('peauT', '#54808a', '#76a3a6', 2.5)
    ventre = matiere('ventreT', '#87a9a0', '#a8c4b4', 3)
    pagne = matiere('pagne', '#5a3b26', '#7b5535', 4)
    os_ = matiere('os', '#e4d9bd', '#f7efd9', 3)
    oeil = matiere('oeilT', '#ff8a2a', '#ffb84a', 3, lueur=0.9)
    noir = matiere('noir', '#0e0d14', '#17151f', 2)
    bois = matiere('tronc', '#4f3423', '#745033', 5)
    crin = matiere('crin', '#3a2a2a', '#553c38', 5)
    m = pose(x, y, 0, rz) @ Matrix.Scale(e, 4)
    P = lambda a, b, c: m @ Vector((a, b, c))
    p = lambda *a: m @ pose(*a)
    for s in (-1, 1):
        baton(P(0.24 * s, 0, 0.6), P(0.3 * s, -0.03, 0.08), 0.22 * e, 0.17 * e, peau, 12)
        boule(p(0.32 * s, -0.12, 0.09), 0.2, 0.28, 0.11, peau)
    boule(p(0, 0, 0.9), 0.48, 0.38, 0.45, peau)
    boule(p(0, -0.14, 0.86), 0.38, 0.32, 0.36, ventre)
    tour_de(p(0, 0, 0.45), [(0.45, 0), (0.44, 0.22)], pagne, n=22, onde=lambda a, i: 1 + (0.12 * math.sin(8 * a) if i == 0 else 0))
    boule(p(0, 0.05, 1.3), 0.66, 0.38, 0.36, peau)  # les épaules
    # Le bras qui pend, et celui qui tient la massue
    baton(P(0.6, 0, 1.3), P(0.78, -0.1, 0.8), 0.2 * e, 0.15 * e, peau, 12)
    baton(P(0.78, -0.1, 0.8), P(0.72, -0.25, 0.42), 0.16 * e, 0.17 * e, peau, 12)
    boule(p(0.71, -0.28, 0.36), 0.19, 0.18, 0.17, peau)
    baton(P(-0.6, 0, 1.3), P(-0.86, -0.12, 0.92), 0.2 * e, 0.15 * e, peau, 12)
    baton(P(-0.86, -0.12, 0.92), P(-0.88, -0.38, 1.12), 0.15 * e, 0.15 * e, peau, 12)
    baton(P(-0.85, -0.42, 0.72), P(-1.02, -0.38, 2.15), 0.09 * e, 0.24 * e, bois, 11)
    boule(p(-0.88, -0.42, 1.12), 0.18, 0.18, 0.17, peau)
    for z, a in ((1.75, -0.5), (1.95, 0.5), (2.05, -0.1)):
        q = P(-0.95 - 0.04 * (z - 1.7) + 0.2 * math.sin(a), -0.38 - 0.2 * math.cos(a), z)
        baton(q, q + (m.to_3x3() @ Vector((0.18 * math.sin(a), -0.18 * math.cos(a), 0.04))), 0.055 * e, 0.006, os_, 7)
    # La tête, enfoncée entre les épaules
    boule(p(0, -0.3, 1.46), 0.33, 0.3, 0.3, peau)
    boule(p(0, -0.42, 1.31), 0.3, 0.22, 0.17, ventre)
    boule(p(0, -0.66, 1.43), 0.1, 0.13, 0.12, peau)
    plaque(p(0, -0.635, 1.27), [(-0.2, 0.02), (0, -0.025), (0.2, 0.02), (0, 0.02)], 0.03, noir)
    for s in (-1, 1):
        boule(p(0.15 * s, -0.57, 1.54), 0.07, 0.045, 0.06, oeil)
        baton(P(0.04 * s, -0.62, 1.58), P(0.27 * s, -0.5, 1.67), 0.05 * e, 0.045 * e, peau, 8)
        baton(P(0.15 * s, -0.6, 1.27), P(0.18 * s, -0.68, 1.47), 0.045 * e, 0.006, os_, 8)
        ob = tour_de(p(0.3 * s, -0.25, 1.5) @ pose(0, 0, 0, 0, 0, s * math.radians(65)), [(0.08, 0), (0.1, 0.1), (0.01, 0.38)], peau, n=10)
    for i in range(6):
        a = -0.3 + 0.12 * i
        baton(P(a, -0.22, 1.7), P(a * 1.5, -0.1, 2.0 - abs(a) * 0.4), 0.065 * e, 0.006, crin, 6)


def vouivre():
    """Le nid : un piton de roche, un nid de branches et d'œufs, et la vouivre ailes ouvertes."""
    rng = hasard(23)
    terre = matiere('terre4', '#4e4a44', '#67625a', 1.6)
    p1 = matiere('rocV', '#4f5060', '#73748a', 1.5, bas=-0.4, haut=2.0)
    p2 = matiere('rocV2', '#66677a', '#87889a', 1.8, bas=-0.4, haut=2.0)
    bois = matiere('branche', '#4c3a2a', '#745a3e', 5)
    oeuf = matiere('oeuf', '#d8cfae', '#efe8cc', 6)
    os_ = matiere('os', '#e4d9bd', '#f7efd9', 3)
    noir = matiere('noir', '#0e0d14', '#17151f', 2)
    butte(2.75, 0.3, terre, 27, 0.86)
    for x, y, z, a, b, c, m, g in (
        (0.0, 0.5, 0.35, 1.55, 1.1, 0.95, p1, 21), (-1.45, 0.5, 0.35, 0.75, 0.7, 1.0, p2, 22), (1.5, 0.6, 0.3, 0.8, 0.7, 0.85, p2, 23),
        (-0.9, -0.45, 0.15, 0.6, 0.5, 0.5, p2, 24), (0.95, -0.4, 0.15, 0.6, 0.5, 0.55, p1, 25), (2.2, -0.1, 0.1, 0.35, 0.3, 0.45, p1, 26), (-2.25, -0.1, 0.1, 0.35, 0.3, 0.4, p1, 27),
    ):
        rocher(x, y, z, a, b, c, m, g)
    nz = 1.12
    for k in range(64):
        a = TAU * k / 64 + rng.uniform(-0.05, 0.05)
        r, h = rng.uniform(0.92, 1.12), rng.uniform(0, 0.3)
        d = rng.uniform(0.35, 0.6) * rng.choice((-1, 1))
        x, y = r * math.cos(a), 0.15 + r * 0.8 * math.sin(a)
        baton((x + d * math.sin(a), y - d * 0.8 * math.cos(a), nz + h), (x - d * math.sin(a), y + d * 0.8 * math.cos(a), nz + h + rng.uniform(-0.1, 0.12)), 0.05, 0.025, bois, 6)
    for x, y, a in ((-0.62, -0.2, -0.2), (0.62, -0.22, 0.25)):
        boule(pose(x, y, nz + 0.4, 0, 0, a), 0.2, 0.2, 0.28, oeuf)
    vouivrus(0, 0.35, nz + 0.12)
    crane(-1.35, -1.45, 0.2, 0.22, os_, noir, -0.2)
    for x, y, l, a in ((-0.65, -1.75, 0.45, 0.3), (0.9, -1.6, 0.5, 2.6), (1.35, -1.35, 0.4, 0.5)):
        os_de(x, y, 0.06, l, a, os_, 1.3)
    return dict(taille=6.9, centre_z=1.55, unites=157, sol_z=-0.35, aretes=False)


def vouivrus(x, y, z):
    """La vouivre : un long cou en S, deux grandes ailes de peau, une queue à dard."""
    ec = matiere('ecaille', '#7a2a3c', '#a83e4a', 3)
    ventre = matiere('ventreV', '#d29a5c', '#e8bc7c', 4)
    peau = matiere('aile', '#8f4038', '#c0644a', 2.5)
    corne = matiere('corne', '#cfc09a', '#eadfbe', 3)
    oeil = matiere('oeil', '#ffd23a', '#ffe66a', 3, lueur=0.9)
    noir = matiere('noir', '#0e0d14', '#17151f', 2)
    P = lambda a, b, c: Vector((x + a, y + b, z + c))
    boule(pose(x, y, z + 0.42), 0.42, 0.45, 0.48, ec)
    boule(pose(x, y - 0.16, z + 0.42), 0.3, 0.35, 0.42, ventre)

    def tube(points, r0, r1, mat, pics=False):
        n = len(points) - 1
        for i in range(n):
            a, b = r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n
            baton(points[i], points[i + 1], a, b, mat, 12)
            boule(Matrix.Translation(points[i + 1]), b, b, b, mat)

    cou = [P(0, -0.12, 0.7), P(0.02, -0.12, 0.98), P(0.1, -0.12, 1.2), P(0.12, -0.2, 1.42), P(0.02, -0.34, 1.6)]
    tube(cou, 0.24, 0.16, ec)
    queue = [P(0.2, 0.1, 0.2), P(0.75, -0.1, 0.12), P(1.12, -0.5, -0.02), P(1.4, -0.95, -0.25), P(1.42, -1.25, -0.6), P(1.2, -1.45, -0.88)]
    tube(queue, 0.2, 0.05, ec)
    plaque(pose(x + 1.22, y - 1.47, z - 0.86, 0, 0, -2.2), [(-0.05, 0), (0.05, 0), (0.15, 0.14), (0, 0.42), (-0.15, 0.14)], 0.06, corne)
    # La tête, tournée vers la gauche et vers nous
    t = pose(x - 0.02, y - 0.4, z + 1.68, math.radians(-38), math.radians(12))
    boule(t, 0.23, 0.26, 0.19, ec)
    baton(t @ Vector((0, -0.12, 0.0)), t @ Vector((0, -0.56, -0.05)), 0.165, 0.085, ec, 12)
    baton(t @ Vector((0, -0.12, -0.1)), t @ Vector((0, -0.48, -0.17)), 0.12, 0.05, ventre, 12)
    for s in (-1, 1):
        boule(t @ pose(0.15 * s, -0.17, 0.09), 0.06, 0.06, 0.055, oeil)
        boule(t @ pose(0.175 * s, -0.215, 0.095), 0.024, 0.024, 0.04, noir)
        baton(t @ Vector((0.13 * s, 0.1, 0.12)), t @ Vector((0.27 * s, 0.42, 0.36)), 0.065, 0.006, corne, 8)
        baton(t @ Vector((0.06 * s, -0.5, -0.06)), t @ Vector((0.065 * s, -0.53, -0.2)), 0.025, 0.004, corne, 6)
        # L'aile : un bras, puis trois doigts, et la peau tendue entre eux, festonnée
        ep, co, po = P(0.28 * s, 0.1, 0.68), P(0.8 * s, 0.22, 1.12), P(1.18 * s, 0.22, 1.75)
        bouts = [P(2.35 * s, 0.1, 1.72), P(2.3 * s, 0.0, 0.92), P(1.65 * s, -0.02, 0.4)]
        baton(ep, co, 0.12, 0.09, ec, 10)
        baton(co, po, 0.09, 0.07, ec, 10)
        boule(Matrix.Translation(co), 0.1, 0.1, 0.1, ec)
        baton(po, po + Vector((0.04 * s, -0.05, 0.28)), 0.06, 0.006, corne, 7)
        for b in bouts:
            baton(po, b, 0.06, 0.015, ec, 8)
        bord = [bouts[0], bouts[1], bouts[2], P(0.35 * s, 0.05, 0.3)]
        sm, fm = [po, co, ep], []
        contour = []
        for a, b in zip(bord, bord[1:]):
            for i in range(8):
                u = i / 8
                q = a.lerp(b, u)
                contour.append(q.lerp(co.lerp(po, 0.5), 0.24 * math.sin(math.pi * u)))
        contour.append(bord[-1])
        sm += contour
        k0 = 3
        for i in range(len(contour) - 1):
            pivot = 0 if i < 16 else 1
            fm.append((pivot, k0 + i, k0 + i + 1))
        fm.append((0, 1, k0 + 16))
        fm.append((1, 2, k0 + len(contour) - 1))
        ob = maillage('aile', sm, fm, peau)
        ob.modifiers.new('e', 'SOLIDIFY').thickness = 0.03
    # Les épines du cou
    for i, q in enumerate(cou[1:]):
        baton(q + Vector((0.05, 0.12, 0.05)), q + Vector((0.12, 0.32, 0.18)), 0.05, 0.005, corne, 6)
    for s in (-1, 1):
        boule(pose(x + 0.3 * s, y - 0.25, z + 0.18), 0.17, 0.2, 0.22, ec)
        for k in (-1, 0, 1):
            baton((x + 0.3 * s + 0.08 * k, y - 0.4, z + 0.08), (x + 0.3 * s + 0.1 * k, y - 0.55, z), 0.045, 0.006, corne, 6)


def chateau1():
    return chateau()


def gobelins():
    return camp()


if __name__ == '__main__':
    noms = sys.argv[sys.argv.index('--') + 1 :]
    pixels, ech = int(os.environ.get('PIXELS', 1024)), int(os.environ.get('ECH', 96))
    for nom in noms:
        vider()
        reglage = globals()[nom]()
        rendre(os.path.abspath(os.path.join(M.SORTIE, 'carte', f'{nom}.png')), pixels=pixels, echantillons=ech, **reglage)
