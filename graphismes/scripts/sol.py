"""Le sol de la carte du monde : les cinq gisements, le décor des terrains (mares, champs, buttes, pierres levées)
et les motifs du sol, qui se répètent sans raccord visible.

  blender -b --factory-startup -P scripts/sol.py -- champs mare1 motif_herbe
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import modeles as M  # noqa: E402
from modeles import *  # noqa: E402,F403
from carte import rocher  # noqa: E402


def lampe(x, y, z, force, couleur, douceur=0.3):
    l = bpy.data.objects.new('lueur', bpy.data.lights.new('lueur', 'POINT'))
    l.data.energy, l.data.color, l.data.shadow_soft_size = force, couleur, douceur
    l.location = (x, y, z)
    bpy.context.scene.collection.objects.link(l)


class fin:
    """Ce qu'on construit là-dedans est trop fin pour un contour : herbes, tiges, épis."""

    def __enter__(self):
        self.avant = set(bpy.context.scene.objects)

    def __exit__(self, *_):
        for ob in set(bpy.context.scene.objects) - self.avant:
            ob['sans_trait'] = True


def cristal(x, y, z, h, r, mat, rx=0.0, ry=0.0, rz=0.0):
    tour_de(pose(x, y, z, rz, rx, ry), [(r * 0.75, 0), (r, h * 0.62), (0.01, h)], mat, n=6, lisse=False)


def buche(a, b, r, ecorce, coupe):
    baton(a, b, r, r, ecorce, 14)
    a, b = Vector(a), Vector(b)
    d = (b - a).normalized()
    for p, s in ((a, -1), (b, 1)):
        baton(p, p + d * 0.012 * s, r * 0.84, r * 0.84, coupe, 14)


# --- Les gisements ---

CADRE = dict(taille=5.4, unites=112, sol_z=-0.3)


def champs():
    """Des rangs de blé mûr, un épouvantail et une botte de paille."""
    rng = hasard(4)
    terre = matiere('terreC', '#6b4d2c', '#86643a', 2)
    ble = matiere('ble', '#c08a28', '#e6b64a', 3, bas=-0.3, haut=0.7)
    epi = matiere('epi', '#e0ab3c', '#ffd977', 5)
    bois = matiere('bois', '#5a3a22', '#7d5532', 5)
    paille = matiere('paille', '#d2a546', '#f0cd74', 6)
    tissu = matiere('tissu', '#8c3b2e', '#b1543c', 4)
    butte(2.25, 0.26, terre, 31, 0.9)
    with fin():
        for j in range(7):
            y = 1.35 - 0.42 * j
            for i in range(24):
                x = -1.85 + 0.16 * i + rng.uniform(-0.03, 0.03)
                if (x / 1.95) ** 2 + (y / 1.85) ** 2 > 1 or (x > 0.35 and y < -0.35):
                    continue
                h, dx = rng.uniform(0.5, 0.64), rng.uniform(-0.05, 0.1)
                for _ in range(2):
                    u = rng.uniform(-0.05, 0.05)
                    baton((x + u, y, 0), (x + dx + u, y, h), 0.034, 0.024, ble, 5)
                    boule(pose(x + dx + u, y, h + 0.07, 0, 0, dx), 0.05, 0.05, 0.12, epi)
    # L'épouvantail
    x, y = 0.15, 0.55
    baton((x, y, 0), (x, y, 1.75), 0.05, 0.045, bois, 7)
    baton((x - 0.62, y, 1.24), (x + 0.62, y, 1.3), 0.045, 0.04, bois, 7)
    tour_de(pose(x, y, 0.72), [(0.36, 0), (0.24, 0.35), (0.2, 0.62)], tissu, n=18, onde=lambda a, i: 1 + (0.12 * math.sin(7 * a) if i == 0 else 0))
    for s in (-1, 1):
        baton((x + 0.12 * s, y, 1.25), (x + 0.5 * s, y, 1.27), 0.13, 0.11, tissu, 9)
        for k in range(4):
            baton((x + 0.5 * s, y, 1.27), (x + 0.7 * s, y - 0.1 + 0.07 * k, 1.2 + 0.05 * k), 0.03, 0.008, paille, 5)
    boule(pose(x, y, 1.62), 0.24, 0.23, 0.24, paille)
    noir = matiere('noir', '#0e0d14', '#17151f', 2)
    for s in (-1, 1):
        boule(pose(x + 0.09 * s, y - 0.21, 1.65), 0.035, 0.03, 0.045, noir)
    tour_de(pose(x, y + 0.03, 1.82, 0, -0.12), [(0.38, 0), (0.4, 0.04), (0.2, 0.08), (0.16, 0.24), (0.02, 0.5)], bois, n=20)
    # La botte de paille, et une petite devant
    for bx, by, r, l, a in ((1.15, -0.65, 0.42, 0.7, 0.35), (0.75, -1.45, 0.27, 0.5, -0.5)):
        m = pose(bx, by, r, a, 0, math.pi / 2) @ pose(0, 0, -l / 2)
        tour_de(m, [(r * 0.93, 0), (r, 0.05), (r, l - 0.05), (r * 0.93, l)], paille, n=24)
        for q in (0.28, 0.72):
            tour_de(m @ pose(0, 0, l * q), [(r * 1.02, 0), (r * 1.02, 0.045)], bois, n=24)
    return dict(CADRE, centre_z=0.75, aretes=False)


def scierie():
    """Une pile de grumes, une souche et sa hache, une scie sur son chevalet."""
    herbe = matiere('herbeS', '#4a6331', '#64803f', 1.8)
    ecorce = matiere('ecorce2', '#5c3b24', '#7f5636', 5)
    coupe = matiere('coupe', '#d9ab6a', '#edc88b', 5)
    bois = matiere('planche', '#b98549', '#d6a566', 4)
    fer = matiere('fer', '#8f96a5', '#c3c9d3', 3, rugosite=0.4)
    butte(2.25, 0.26, herbe, 34, 0.9)
    r = 0.27
    for n, z in ((4, 0), (3, 1), (2, 2)):
        for i in range(n):
            x = -0.75 + (i - (n - 1) / 2) * 2 * r * 1.02
            buche((x, -0.35, r + z * r * 1.74), (x, 1.35, r + z * r * 1.74), r, ecorce, coupe)
    for s in (-1, 1):  # les piquets qui retiennent la pile
        baton((-0.75 + s * 1.2, -0.2, 0), (-0.75 + s * 1.24, -0.2, 0.75), 0.06, 0.05, ecorce, 7)
    # La souche et la hache
    tour_de(pose(0.05, -1.2, 0), [(0.42, 0), (0.33, 0.14), (0.31, 0.42)], ecorce, n=16, onde=lambda a, i: 1 + (0.16 * math.sin(5 * a) if i == 0 else 0))
    tour_de(pose(0.05, -1.2, 0.42), [(0.27, 0), (0.27, 0.015)], coupe, n=16)
    baton((0.02, -1.22, 0.55), (0.62, -1.3, 1.12), 0.045, 0.04, bois, 7)
    plaque(pose(0.08, -1.25, 0.6, 0, 0, 0.8), [(-0.08, 0.1), (0.1, 0.1), (0.16, -0.22), (-0.14, -0.22)], 0.07, fer)
    # Le chevalet : une grume à moitié sciée en planches
    for x in (0.95, 1.65):
        for s in (-1, 1):
            baton((x, 0.45 + 0.34 * s, 0), (x, 0.45 - 0.12 * s, 0.82), 0.055, 0.05, bois, 7)
    buche((0.65, 0.45, 0.86), (1.95, 0.45, 0.86), 0.2, ecorce, coupe)
    plaque(pose(1.28, 0.2, 0.7), [(-0.06, 0), (0.06, 0), (0.1, 0.95), (-0.1, 0.95)], 0.02, fer)
    baton((1.05, 0.2, 1.66), (1.5, 0.2, 1.66), 0.05, 0.05, bois, 7)
    # Des planches, posées devant
    for k in range(4):
        boite(pose(1.15 + 0.03 * (k % 2), -0.85, 0.09 * k, 0.12 + 0.05 * (k % 2)), 1.1, 0.36, 0.08, bois, 0.012)
    with fin():
        touffes(hasard(3), 2.0, 0, matiere('herbe2', '#6d8f3c', '#8dad4e', 2), 16, lambda x, y: y > -0.6)
    return dict(CADRE, centre_z=0.75, aretes=False)


def carriere():
    """Des gradins taillés dans la roche, des blocs équarris, une pioche et une grue de bois."""
    sol = matiere('solQ', '#6a675f', '#827e74', 2)
    p = [matiere('q1', '#8d9099', '#b2b4b8', 1.6, bas=-0.4, haut=1.8), matiere('q2', '#a5a297', '#c4c0b2', 2, bas=-0.4, haut=1.8), matiere('q3', '#767a88', '#969aa6', 2, bas=-0.4, haut=1.8)]
    bois = matiere('bois2', '#7a5230', '#a27243', 5)
    corde = matiere('corde', '#c9b07c', '#e4d1a2', 6)
    fer = matiere('fer', '#8f96a5', '#c3c9d3', 3, rugosite=0.4)
    butte(2.25, 0.26, sol, 37, 0.9)
    rng = hasard(9)
    # Les gradins
    for z, y0, x0, x1 in ((0, 0.35, -1.65, 1.35), (0.5, 0.75, -1.65, 0.85), (1.0, 1.1, -1.5, 0.2)):
        x = x0
        while x < x1 - 0.1:
            l = min(rng.uniform(0.5, 0.75), x1 - x)
            boite(pose(x + l / 2, y0 + 0.5, z), l - 0.03, 1.0, 0.48 + rng.uniform(0, 0.05), rng.choice(p), 0.04)
            x += l
    # Des blocs prêts à partir
    for x, y, z, a in ((-1.05, -0.75, 0, 0.15), (-0.42, -0.85, 0, -0.1), (-0.76, -0.8, 0.42, 0.3), (0.35, -1.45, 0, 0.5)):
        boite(pose(x, y, z, a), 0.56, 0.46, 0.41, p[1], 0.045)
    for x, y, r in ((-1.7, -0.5, 0.15), (1.7, -0.75, 0.18), (-0.25, -1.65, 0.12), (1.35, -1.25, 0.12)):
        rocher(x, y, 0.05, r, r, r * 0.8, p[2], x)
    # La grue : un mât, un bras, et un bloc suspendu
    baton((1.35, 0.1, 0), (1.35, 0.1, 2.15), 0.09, 0.075, bois, 9)
    baton((1.62, 0.2, 1.75), (0.35, -0.25, 2.3), 0.07, 0.055, bois, 9)
    baton((1.35, 0.1, 1.2), (0.85, -0.08, 2.05), 0.045, 0.045, bois, 7)
    baton((0.42, -0.23, 2.27), (0.42, -0.23, 1.28), 0.022, 0.022, corde, 6)
    boite(pose(0.42, -0.23, 0.86, 0.4), 0.44, 0.38, 0.36, p[1], 0.04)
    for a in (0.4, 0.4 + math.pi / 2):
        boite(pose(0.42, -0.23, 0.85, a), 0.47, 0.045, 0.385, corde, 0.0)
    # La pioche, plantée
    baton((1.2, -1.05, 0.02), (0.92, -0.95, 0.92), 0.045, 0.04, bois, 7)
    plaque(pose(0.93, -0.98, 0.86, 0, 0, -0.3), [(-0.42, -0.1), (-0.2, 0.05), (0, 0.1), (0.2, 0.05), (0.42, -0.1), (0.2, -0.03), (0, 0.0), (-0.2, -0.03)], 0.07, fer)
    return dict(CADRE, centre_z=0.85, aretes=False)


def mine():
    """Un tertre percé d'une galerie étayée, des filons d'or, et un wagonnet plein."""
    terre = matiere('terreM', '#5b4a37', '#766149', 1.8)
    p1 = matiere('rocM', '#625a58', '#857a74', 1.5, bas=-0.4, haut=1.9)
    p2 = matiere('rocM2', '#746b66', '#988d85', 1.8, bas=-0.4, haut=1.9)
    ors = matiere('orBrut', '#e09c1f', '#ffd957', 4, rugosite=0.35, lueur=0.22)
    bois = matiere('bois2', '#7a5230', '#a27243', 5)
    fer = matiere('ferNoir', '#3a3c48', '#585b68', 3, rugosite=0.5)
    noir = matiere('noir', '#0e0d14', '#17151f', 2)
    butte(2.25, 0.26, terre, 41, 0.9)
    for x, y, z, a, b, c, m, g in (
        (0.0, 0.85, 0.7, 1.35, 0.85, 1.15, p1, 31), (-1.2, 0.65, 0.4, 0.75, 0.65, 0.95, p2, 32), (1.2, 0.7, 0.35, 0.75, 0.65, 0.85, p2, 33),
        (0.25, 0.5, 1.35, 0.75, 0.45, 0.45, p2, 34), (-1.75, 0.15, 0.1, 0.32, 0.3, 0.38, p1, 35), (1.8, 0.05, 0.1, 0.3, 0.28, 0.32, p1, 36),
    ):
        rocher(x, y, z, a, b, c, m, g)
    # La galerie et ses étais
    plaque(pose(-0.1, -0.2, -0.02), [(-0.5, 0), (0.5, 0), (0.44, 1.05), (-0.44, 1.05)], 0.6, noir)
    for s in (-1, 1):
        boite(pose(-0.1 + 0.53 * s, -0.24, 0, 0, 0, -0.05 * s), 0.17, 0.2, 1.14, bois, 0.03)
    boite(pose(-0.1, -0.26, 1.1), 1.42, 0.24, 0.19, bois, 0.03)
    # Les filons
    for x, y, z, r in ((-1.1, 0.02, 0.75, 0.13), (-0.88, 0.08, 1.02, 0.09), (0.75, 0.05, 1.05, 0.12), (1.0, 0.0, 0.8, 0.1), (0.3, 0.02, 1.55, 0.12), (1.35, 0.05, 0.5, 0.12), (-0.25, 0.1, 1.66, 0.09)):
        rocher(x, y, z, r * 1.3, r, r, ors, x * 3)
    # Les rails et le wagonnet
    d = Vector((0.75, -1.3, 0)).normalized()
    c = Vector((-d.y, d.x, 0))
    o = Vector((-0.1, -0.2, 0.03))
    for k in range(6):
        q = o + d * (0.12 + 0.33 * k)
        baton(q - c * 0.36, q + c * 0.36, 0.05, 0.05, bois, 6)
    for s in (-1, 1):
        baton(o + c * 0.22 * s + Vector((0, 0, 0.06)), o + c * 0.22 * s + d * 1.95 + Vector((0, 0, 0.06)), 0.032, 0.032, fer, 6)
    q = o + d * 1.3
    a = math.atan2(d.y, d.x)
    m = pose(q.x, q.y, 0.16, a)
    for u in (-0.22, 0.22):
        for v in (-1, 1):
            tour_de(m @ pose(u, 0.24 * v, 0.06, 0, math.pi / 2) @ pose(0, 0, -0.03), [(0.13, 0), (0.13, 0.06)], fer, n=16)
    s = [(-0.36, -0.24, 0.12), (0.36, -0.24, 0.12), (0.36, 0.24, 0.12), (-0.36, 0.24, 0.12), (-0.48, -0.34, 0.56), (0.48, -0.34, 0.56), (0.48, 0.34, 0.56), (-0.48, 0.34, 0.56)]
    maillage('wagonnet', s, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], fer, biseau=0.03, place=m)
    rng = hasard(6)
    for k in range(16):
        u, v = rng.uniform(-0.36, 0.36), rng.uniform(-0.24, 0.24)
        r = rng.uniform(0.09, 0.14)
        p = m @ Vector((u, v, 0.6 + 0.16 * (1 - (u / 0.4) ** 2)))
        rocher(p.x, p.y, p.z, r, r, r, ors, k)
    for x, y, r in ((-0.95, -1.05, 0.13), (-0.7, -1.3, 0.09), (-1.2, -0.75, 0.08)):
        rocher(x, y, 0.05, r, r, r * 0.8, ors, x)
    return dict(CADRE, centre_z=0.75, aretes=False)


def source():
    """Un bassin de pierres, une eau violette qui luit, et des cristaux de mana."""
    herbe = matiere('herbeM', '#3a4e49', '#50685c', 1.8)
    pp = [matiere('b1', '#6d6f86', '#8f91a6', 1.8, bas=-0.4, haut=1.2), matiere('b2', '#585a72', '#757892', 1.8, bas=-0.4, haut=1.2)]
    eau = matiere('mana', '#7a3fd8', '#b77cff', 2.5, lueur=0.55, rugosite=0.25)
    onde = matiere('onde', '#d6b2ff', '#f2e4ff', 3, lueur=0.6)
    cri = [matiere('cr1', '#6d35c8', '#a566f2', 2.5, lueur=0.25, rugosite=0.3, bas=-0.3, haut=1.4), matiere('cr2', '#8f58e6', '#cfa4ff', 2.5, lueur=0.3, rugosite=0.3, bas=-0.3, haut=1.4)]
    butte(2.25, 0.26, herbe, 45, 0.9)
    rng = hasard(12)
    cy = -0.35
    tour_de(pose(0, cy, 0.02), [(1.12, 0), (1.1, 0.13)], eau, n=40)
    for r in (0.38, 0.72):
        tour_de(pose(0.05, cy, 0.145), [(r, 0), (r + 0.035, 0.006)], onde, n=40)
        tour_de(pose(0.05, cy, 0.15), [(r - 0.03, 0), (r - 0.03, 0.008)], eau, n=40)
    n = 17
    for k in range(n):
        a = TAU * k / n + rng.uniform(-0.05, 0.05)
        h = rng.uniform(0.24, 0.36)
        rocher(1.27 * math.cos(a), cy + 1.27 * math.sin(a), h * 0.4, 0.27, 0.22, h, pp[k % 2], k)
    # Le bouquet de cristaux, au fond, et deux petits devant
    for x, y, h, r, rx, ry in ((0, 1.1, 2.0, 0.28, 0, 0.03), (-0.42, 1.0, 1.4, 0.21, 0, -0.32), (0.45, 1.0, 1.5, 0.22, 0, 0.3), (-0.8, 0.95, 0.9, 0.16, 0, -0.55), (0.82, 0.95, 0.85, 0.15, 0, 0.6), (0.18, 0.8, 0.8, 0.15, 0.2, 0.12), (-0.2, 0.78, 0.65, 0.13, 0.25, -0.15), (-1.55, -0.95, 0.6, 0.13, 0, -0.3), (-1.72, -0.75, 0.38, 0.1, 0, -0.5), (1.6, -0.9, 0.5, 0.12, 0, 0.35)):
        cristal(x, y, -0.03, h, r, cri[int(h * 10) % 2], rx, ry, x)
    for x, z, r in ((-0.35, 0.75, 0.06), (0.3, 0.6, 0.05), (0.55, 1.0, 0.045), (-0.6, 1.1, 0.04)):
        boule(pose(x, cy, z), r, r, r * 1.3, onde)
    lampe(0, cy - 0.2, 0.7, 42, (0.62, 0.3, 1))
    return dict(CADRE, centre_z=0.75, aretes=False)


# --- Le décor des terrains ---


def roseaux(x, y, n, rng, e=1.0):
    tige = matiere('tige', '#5f7a3a', '#86a24e', 4)
    epi = matiere('massette', '#5a3820', '#7a4f2e', 4)
    for _ in range(n):
        u, v, h = rng.uniform(-0.2, 0.2) * e, rng.uniform(-0.12, 0.12) * e, rng.uniform(0.6, 1.05) * e
        d = rng.uniform(-0.16, 0.16) * e
        baton((x + u, y + v, -0.03), (x + u + d, y + v, h), 0.032 * e, 0.018 * e, tige, 5)
        if rng.random() < 0.55:
            boule(pose(x + u + d * 0.94, y + v, h * 0.93), 0.052 * e, 0.052 * e, 0.14 * e, epi)


def mare(graine):
    """Une mare de marais : une eau sombre, ses reflets, des nénuphars et des roseaux. Pour 2 de large."""
    rng = hasard(graine)
    vase = matiere('vase', '#33453a', '#465a48', 2)
    eau = matiere('eau', '#234f5e', '#347284', 0.9, rugosite=0.2)
    clair = matiere('reflet', '#5d9aa6', '#7fb9bf', 2)
    nenu = matiere('nenuphar', '#4c8a45', '#73b058', 3)
    fleur = matiere('fleur', '#e7b9cf', '#f8e3ec', 3)

    def bord(q):
        def onde(a, i):
            v = Vector((math.cos(a) * 1.2, math.sin(a) * 1.2, graine * 3.1))
            return 1 + 0.2 * noise.noise(v) + 0.07 * noise.noise(v * 2.7)
        return onde

    ob = tour_de(pose(0, 0, -0.02), [(2.12, 0), (1.98, 0.05), (1.9, 0.05)], vase, n=90, onde=bord(1))
    ob2 = tour_de(pose(0, 0, 0.0), [(1.9, 0), (1.9, 0.045)], eau, n=90, onde=bord(1))
    for o in (ob, ob2):
        for v in o.data.vertices:
            v.co.y *= 1.02
    for x, y, l in ((-0.75, 0.75, 0.7), (-0.35, 0.45, 0.42), (0.6, -0.55, 0.5), (0.85, -0.85, 0.3)):
        boule(pose(x, y, 0.045), l, 0.05, 0.006, clair)
    for _ in range(7):
        a, q = rng.uniform(0, TAU), rng.uniform(0.5, 1.35)
        x, y, r = q * math.cos(a), q * math.sin(a), rng.uniform(0.13, 0.2)
        tour_de(pose(x, y, 0.045), [(r, 0), (r * 0.96, 0.02)], nenu, n=16)
        if rng.random() < 0.4:
            for k in range(6):
                boule(pose(x + 0.06 * math.cos(k), y + 0.06 * math.sin(k), 0.1), 0.045, 0.045, 0.06, fleur)
    for a in (0.25, 0.62, 2.7, 3.3, 5.4):
        a += rng.uniform(-0.2, 0.2)
        with fin():
            roseaux(1.85 * math.cos(a), 1.8 * math.sin(a), 7, rng)
    for a in (1.7, 4.4, 5.9):
        rocher(1.95 * math.cos(a), 1.95 * math.sin(a), 0.03, 0.2, 0.17, 0.15, matiere('galet', '#5d665f', '#7c857b', 2), a)
    return dict(taille=5.2, centre_z=0.2, unites=140, trait=0.75, aretes=False)


def mare1():
    return mare(3)


def mare2():
    return mare(8)


def champ(pousses=('#8d8a36', '#b5ab4a'), biais=0.32, graine=7):
    """Un champ cultivé : des sillons, de jeunes pousses, une clôture basse. Deux fois plus large que haut à l'écran."""
    rng = hasard(graine)
    terre = matiere('labour', '#5e4527', '#775a34', 3)
    pousse = matiere('pousse', *pousses, 4)
    bois = matiere('cloture', '#5e4630', '#7c5f42', 5)
    L, P = 1.95, 2.35
    # Un champ aux coins arrondis, au bord irrégulier
    def bord(a, i):
        c, s = abs(math.cos(a)), abs(math.sin(a))
        return (c**7 + s**7) ** (-1 / 7) * (1 + 0.05 * noise.noise(Vector((3 * math.cos(a), 3 * math.sin(a), 2))))

    ob = tour_de(pose(0, 0, -0.06), [(L * 1.03, 0), (L * 1.02, 0.07)], terre, n=120, onde=bord)
    for v in ob.data.vertices:
        v.co.y *= P / L
    n = 9
    for j in range(n):
        y = -P + 2 * P * (j + 0.5) / n
        baton((-L + 0.12, y, 0.0), (L - 0.12, y, 0.0), 0.15, 0.15, terre, 10)
        with fin():
            for i in range(26):
                x = -L + 0.25 + (2 * L - 0.5) * i / 25 + rng.uniform(-0.04, 0.04)
                for s in (-1, 1):
                    baton((x, y, 0.1), (x + 0.09 * s, y, 0.1 + rng.uniform(0.2, 0.32)), 0.045, 0.01, pousse, 5)
    for x0, y0, x1, y1, k in ((-L - 0.1, P + 0.1, L + 0.1, P + 0.1, 7), (-L - 0.1, -P - 0.1, -L - 0.1, P + 0.1, 5)):
        for i in range(k):
            t = i / (k - 1)
            baton((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, -0.05), (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0.42), 0.06, 0.05, bois, 6)
        baton((x0, y0, 0.28), (x1, y1, 0.28), 0.035, 0.035, bois, 6)
    # En biais : un champ suit le terrain, ce n'est pas un tapis
    s = Matrix(((1, biais, 0, 0), (0, 1, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))
    for o in bpy.context.scene.objects:
        # Le biais se met dans le maillage : un objet Blender ne sait pas le garder
        o.data.transform(s @ o.matrix_world)
        o.matrix_world = Matrix()
    return dict(taille=6.2, centre_z=0.1, unites=172, trait=0.7, aretes=False)


def champ1():
    return champ()


def champ2():
    return champ(('#4f7a35', '#76a04a'), -0.28, 13)


def tertre(graine, sommets):
    """Une butte herbeuse, usée par des affleurements de roche."""
    rng = hasard(graine)
    terre = matiere('tertre', '#6b5337', '#87704a', 1.6, bas=-0.6, haut=1.3)
    herbe = matiere('tertreH', '#6c6f38', '#8b8b4a', 2.2, bas=-0.6, haut=1.1)
    roc = matiere('tertreR', '#77716a', '#98928a', 2, bas=-0.4, haut=1.2)

    def h(x, y):
        v = Vector((x, y, graine * 1.7))
        z = max(H * math.exp(-(((x - a) / r) ** 2 + ((y - b) / (r * 0.95)) ** 2) * 1.6) for a, b, H, r in sommets)
        return z - 0.17 + 0.07 * noise.noise(v * 1.7) + 0.03 * noise.noise(v * 4)

    # Des anneaux, du milieu jusqu'au pied (là où la hauteur tombe à zéro) : un bord net
    n, m = 160, 44
    s, f = [], []
    for i in range(m + 1):
        for k in range(n):
            c, d = math.cos(TAU * k / n), math.sin(TAU * k / n)
            pied = next(q / 100 for q in range(260, 0, -1) if h(c * q / 100, d * q / 100) > 0)
            q = max(0.002, pied * i / m)
            s.append((q * c, q * d, h(q * c, q * d) if i < m else -0.03))
    for i in range(m):
        for k in range(n):
            a, b = i * n + k, i * n + (k + 1) % n
            f.append((a, a + n, b + n, b))
    ob = maillage('tertre', s, f, terre, lisse=True)
    ob.data.materials.append(herbe)
    for p in ob.data.polygons:
        c = p.center
        if c.z + 0.25 * noise.noise(Vector((c.x * 1.5, c.y * 1.5, 9))) > 0.42 or noise.noise(Vector((c.x * 1.1, c.y * 1.1, 4))) > 0.12:
            p.material_index = 1
    for a, b, H, r in sommets:
        for _ in range(3):
            t, q = rng.uniform(3.4, 6.0), r * rng.uniform(0.45, 0.85)
            x, y = a + q * math.cos(t), b + q * math.sin(t)
            k = rng.uniform(0.15, 0.27)
            rocher(x, y, h(x, y), k * 1.2, k, k, roc, rng.random() * 9)
    brin = matiere('brinSec', '#8f8a45', '#b0a659', 3)
    for _ in range(16):
        x, y = rng.uniform(-1.8, 1.8), rng.uniform(-1.6, 0.4)
        z = h(x, y)
        if z > 0.05:
            with fin():
                for _ in range(3):
                    u = rng.uniform(-0.07, 0.07)
                    baton((x + u, y, z - 0.04), (x + 2 * u, y, z + rng.uniform(0.12, 0.22)), 0.035, 0.006, brin, 5)
    return dict(taille=5.0, centre_z=0.45, unites=125, trait=0.8, aretes=False)


def butte1():
    return tertre(3, [(-0.25, 0.1, 1.35, 1.25), (0.95, -0.15, 0.85, 1.0)])


def butte2():
    return tertre(7, [(0.35, 0.15, 1.1, 1.2), (-0.95, 0.0, 0.95, 0.95), (0.1, -0.75, 0.55, 0.8)])


def menhirs():
    """Trois pierres levées, gravées d'un signe qui luit à peine."""
    pp = [matiere('men1', '#777a80', '#9da0a0', 2, bas=-0.5, haut=2.4), matiere('men2', '#868478', '#a9a695', 2, bas=-0.5, haut=2.4)]
    mousse = matiere('mousse2', '#4a5f38', '#637a44', 3)
    rune = matiere('rune', '#d9a53a', '#ffdc7a', 3, lueur=0.7)
    for x, y, w, h, a, r, g in ((-0.95, 0.05, 0.5, 1.75, 0.2, -0.08, 1), (0.05, 0.4, 0.58, 2.4, -0.1, 0.03, 2), (1.0, -0.05, 0.5, 1.45, -0.3, 0.12, 3)):
        m = pose(x, y, -0.1, a, 0, r)
        c = [(-w / 2, 0), (w / 2, 0), (w * 0.52, h * 0.5), (w * 0.36, h * 0.9), (w * 0.05, h), (-w * 0.38, h * 0.86), (-w * 0.55, h * 0.45)]
        plaque(m, c, w * 0.7, pp[g % 2], 0.06)
        z = h * 0.6
        with fin():
            for u0, v0, u1, v1 in ((0, -0.24, 0, 0.24), (0, 0.24, 0.13, 0.08), (0, 0.02, -0.13, 0.16)):
                baton(m @ Vector((u0, -0.01, z + v0)), m @ Vector((u1, -0.01, z + v1)), 0.03, 0.03, rune, 6)
        boule(pose(x - 0.1, y - 0.05, 0.02), w * 0.75, 0.3, 0.14, mousse, 0.6, g)
    for x, y, r in ((-0.35, -0.6, 0.17), (0.55, -0.75, 0.13), (1.45, -0.45, 0.12)):
        rocher(x, y, 0.04, r, r, r * 0.7, pp[0], x)
    return dict(taille=3.9, centre_z=0.95, unites=84, trait=0.8)


def bosquet(graine, arbres):
    """Un bosquet d'une pièce, pour la carte vue d'assez loin : (sorte, x, y, taille)."""
    from carte import feuillu1, feuillu3, sapin1, sapin2, sapin3
    sortes = dict(s1=sapin1, s2=sapin2, s3=sapin3, f1=feuillu1, f3=feuillu3)
    for k, x, y, e in sorted(arbres, key=lambda a: -a[2]):
        avant = set(bpy.context.scene.objects)
        sortes[k]()
        m = pose(x, y, 0, graine + x) @ Matrix.Scale(e, 4)
        for ob in set(bpy.context.scene.objects) - avant:
            ob.matrix_world = m @ ob.matrix_world
    return dict(taille=8.4, centre_z=1.0, unites=150, aretes=False, trait=0.8)


def bosquet1():
    return bosquet(1, [('s1', -2.3, 0.6, 1.0), ('s2', -0.9, 1.9, 1.1), ('f1', 0.7, 1.6, 1.05), ('s3', 2.3, 0.9, 1.0), ('f3', -1.3, -1.2, 0.95), ('s1', 0.4, -0.5, 1.1), ('s2', 1.9, -1.8, 0.95), ('s3', -0.2, -3.0, 0.85)])


def bosquet2():
    return bosquet(2, [('f1', -2.2, 0.9, 1.05), ('s3', -0.6, 1.9, 1.05), ('s1', 1.0, 1.4, 1.1), ('f3', 2.2, -0.2, 1.05), ('s2', -1.5, -1.4, 1.05), ('f1', 0.3, -1.2, 1.0), ('s1', 1.5, -2.9, 0.9)])


# --- Les motifs du sol : 512 unités de la carte de côté, qui se répètent. Les objets qui dépassent d'un bord
# reviennent par l'autre. ---

COTE = 25.6
PROFOND = COTE / math.sin(INCLINAISON)  # une image carrée montre un sol bien plus profond que large


def objet_de(fn):
    """Fait un seul maillage de ce que construit `fn`, à semer ensuite."""
    avant = set(bpy.context.scene.objects)
    fn()
    obs = [o for o in bpy.context.scene.objects if o not in avant]
    dg = bpy.context.evaluated_depsgraph_get()
    s, f, mats, idx = [], [], [], []
    for o in obs:
        me = o.evaluated_get(dg).to_mesh()
        k = len(s)
        s += [tuple(o.matrix_world @ v.co) for v in me.vertices]
        mat = o.data.materials[0]
        if mat not in mats:
            mats.append(mat)
        for p in me.polygons:
            f.append(tuple(k + i for i in p.vertices))
            idx.append(mats.index(mat))
    for o in obs:
        bpy.data.objects.remove(o)
    me = bpy.data.meshes.new('graine')
    me.from_pydata(s, [], f)
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set('material_index', idx)
    return me


def semer(rng, modeles, n, taille=(0.8, 1.2), ecart=2.0, tourne=0.5, pris=None):
    """Sème `n` objets, bien répartis, sans que rien ne se touche ni ne se coupe au bord."""
    pris = [] if pris is None else pris
    for _ in range(n):
        for _ in range(60):
            x, y = rng.uniform(-COTE / 2, COTE / 2), rng.uniform(-PROFOND / 2, PROFOND / 2)
            def loin(q):
                dx, dy = abs(x - q[0]), abs(y - q[1])
                dx, dy = min(dx, COTE - dx), min(dy, PROFOND - dy) * math.sin(INCLINAISON) * 1.5
                return math.hypot(dx, dy) > ecart
            if all(loin(q) for q in pris):
                break
        else:
            continue
        pris.append((x, y))
        me, e, a = rng.choice(modeles), rng.uniform(*taille), rng.uniform(-tourne, tourne)
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                X, Y = x + i * COTE, y + j * PROFOND
                if abs(X) < COTE / 2 + 2 and abs(Y) < PROFOND / 2 + 5:
                    ob = bpy.data.objects.new('semis', me)
                    ob.matrix_world = pose(X, Y, 0, a) @ Matrix.Scale(e, 4)
                    bpy.context.scene.collection.objects.link(ob)
    return pris


def touffe(rng, mat, n=5, h=0.5, large=0.3, r=0.05):
    def fn():
        for k in range(n):
            u = large * ((k + 0.5) / n - 0.5) * 2
            baton((u * 0.45, rng.uniform(-0.08, 0.08), -0.03), (u * 1.2, rng.uniform(-0.1, 0.1), h * rng.uniform(0.65, 1.1) * (1 - 0.35 * abs(u) / large)), r, 0.008, mat, 5)
    return objet_de(fn)


def caillou(mat, r, g):
    return objet_de(lambda: rocher(0, 0, r * 0.25, r * 1.2, r, r * 0.7, mat, g))


MOTIF = dict(taille=COTE, centre_z=0, unites=512, trait=0, aretes=False)


def motif_herbe():
    rng = hasard(1)
    v = [matiere('v1', '#5d7440', '#76904e', 3), matiere('v2', '#6d7f42', '#8b9a54', 3)]
    pris = semer(rng, [touffe(rng, rng.choice(v), 5, rng.uniform(0.45, 0.65), 0.3, 0.055) for _ in range(6)], 120, ecart=1.35)

    def fleur(c):
        p, coeur = matiere('p' + c[0], *c), matiere('coeur', '#e0b040', '#f0cc66', 3)
        def fn():
            for k in range(5):
                boule(pose(0.11 * math.cos(TAU * k / 5), 0.11 * math.sin(TAU * k / 5), 0.2), 0.075, 0.075, 0.04, p)
            boule(pose(0, 0, 0.22), 0.06, 0.06, 0.05, coeur)
            baton((0, 0, 0), (0, 0, 0.2), 0.025, 0.02, v[0], 5)
        return objet_de(fn)
    semer(rng, [fleur(('#b9b59a', '#d6d2b8')), fleur(('#b7a24a', '#d2bd62'))], 26, (0.8, 1.1), 1.1, pris=pris)
    semer(rng, [caillou(matiere('g', '#73756a', '#8e8f82', 2), 0.17, g) for g in (1, 2)], 12, ecart=1.2, tourne=3, pris=pris)
    return dict(MOTIF)


def motif_sousbois():
    rng = hasard(2)
    fg = [matiere('f1', '#2f5a36', '#447447', 3), matiere('f2', '#3a6339', '#557f49', 3)]
    def fougere(m):
        def fn():
            for k in range(7):
                a = TAU * k / 7 + rng.uniform(-0.2, 0.2)
                p = [Vector((q * math.cos(a), q * math.sin(a), z)) for q, z in ((0, 0), (0.25, 0.3), (0.52, 0.3), (0.72, 0.12))]
                for i, (r0, r1) in enumerate(((0.03, 0.09), (0.09, 0.07), (0.07, 0.005))):
                    baton(p[i], p[i + 1], r0, r1, m, 4)
        return objet_de(fn)
    pris = semer(rng, [fougere(rng.choice(fg)) for _ in range(5)], 62, (0.75, 1.1), 1.8)
    semer(rng, [touffe(rng, rng.choice(fg), 4, 0.4, 0.22, 0.045) for _ in range(4)], 60, ecart=1.2, pris=pris)
    rouge, pied = matiere('chapeau', '#8a4a34', '#a8624a', 3), matiere('pied', '#b7a98c', '#cfc2a4', 3)
    def champi():
        for x, e in ((0, 1), (0.22, 0.65)):
            baton((x, 0, 0), (x, 0, 0.2 * e), 0.05 * e, 0.045 * e, pied, 7)
            tour_de(pose(x, 0, 0.18 * e), [(0.15 * e, 0), (0.12 * e, 0.07 * e), (0.02, 0.13 * e)], rouge, n=12)
    semer(rng, [objet_de(champi)], 14, ecart=1.1, pris=pris)
    br = matiere('br', '#4a3a28', '#63503a', 4)
    semer(rng, [objet_de(lambda: (baton((-0.45, 0, 0.05), (0.45, 0.1, 0.05), 0.05, 0.03, br, 6), baton((0.05, 0.05, 0.05), (0.3, -0.25, 0.06), 0.03, 0.012, br, 5)))], 16, ecart=1.3, tourne=3, pris=pris)
    return dict(MOTIF)


def motif_cailloux():
    rng = hasard(3)
    r1, r2 = matiere('c1', '#6b5c48', '#806f56', 2), matiere('c2', '#5f574c', '#756b5e', 2)
    pris = semer(rng, [caillou(rng.choice((r1, r2)), rng.uniform(0.2, 0.34), g) for g in range(7)], 60, (0.6, 1.2), 1.5, 3)
    b = matiere('sec', '#8d7c48', '#a8965a', 3)
    semer(rng, [touffe(rng, b, 5, 0.42, 0.28, 0.045) for _ in range(4)], 58, ecart=1.3, pris=pris)
    return dict(MOTIF)


def motif_marais():
    rng = hasard(4)
    v = [matiere('m1', '#49684a', '#64845a', 3), matiere('m2', '#55704a', '#728c58', 3)]
    pris = semer(rng, [touffe(rng, rng.choice(v), 7, rng.uniform(0.6, 0.95), 0.32, 0.045) for _ in range(6)], 66, ecart=1.6)
    eau, clair = matiere('fl', '#1f3f47', '#2a5058', 2), matiere('fl2', '#456f76', '#568288', 2)
    def flaque(g):
        def fn():
            tour_de(pose(0, 0, 0.0), [(0.85, 0), (0.85, 0.015)], eau, n=40, onde=lambda a, i: 1 + 0.3 * noise.noise(Vector((math.cos(a), math.sin(a), g * 2.3))))
            boule(pose(-0.2, 0.25, 0.018), 0.3, 0.04, 0.004, clair)
        return objet_de(fn)
    semer(rng, [flaque(g) for g in range(4)], 15, (0.6, 1.0), 2.6, 0.4, pris)
    return dict(MOTIF)


def motif_anciennes():
    rng = hasard(5)
    d = [matiere('d1', '#6f6850', '#877e62', 2), matiere('d2', '#625d4b', '#79725c', 2)]
    def dalle(g):
        q = hasard(g)
        def fn():
            for _ in range(q.choice((1, 2, 3))):
                boite(pose(q.uniform(-0.5, 0.5), q.uniform(-0.6, 0.6), -0.05, q.uniform(-0.3, 0.3), q.uniform(-0.05, 0.05)), q.uniform(0.45, 0.8), q.uniform(0.5, 0.9), 0.12, q.choice(d), 0.03)
        return objet_de(fn)
    pris = semer(rng, [dalle(g) for g in range(7)], 34, (0.7, 1.0), 2.2)
    b = matiere('dore', '#97884a', '#b7a760', 3)
    semer(rng, [touffe(rng, b, 5, 0.5, 0.28, 0.045) for _ in range(5)], 70, ecart=1.3, pris=pris)
    return dict(MOTIF)


def motif_roche():
    """Le sol des massifs : des éboulis."""
    rng = hasard(6)
    m = [matiere('e1', '#5f636d', '#7b7f88', 2), matiere('e2', '#6d6f73', '#898b8e', 2), matiere('e3', '#50545f', '#676b76', 2)]
    pris = semer(rng, [caillou(m[g % 3], rng.uniform(0.35, 0.6), g) for g in range(9)], 85, (0.6, 1.25), 1.5, 3)
    semer(rng, [caillou(m[g % 3], 0.17, g + 20) for g in range(4)], 80, ecart=0.9, tourne=3, pris=pris)
    return dict(MOTIF)


if __name__ == '__main__':
    noms = sys.argv[sys.argv.index('--') + 1 :]
    pixels, ech = int(os.environ.get('PIXELS', 1024)), int(os.environ.get('ECH', 96))
    for nom in noms:
        vider()
        reglage = globals()[nom]()
        rendre(os.path.abspath(os.path.join(M.SORTIE, 'carte', f'{nom}.png')), pixels=pixels, echantillons=ech, **reglage)
