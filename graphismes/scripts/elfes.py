"""Les douze autres bâtiments des elfes (mêmes cadres que ceux des humains)."""
from peuples import *  # noqa: F401,F403
from peuples import PI, TAU  # noqa: F401


def mana_mat():
    return matiere('mana', '#7a3fd8', '#b77cff', 2.5, lueur=0.7, rugosite=0.25)


def violet_e():
    return matiere('violetE', '#5b3f9e', '#8f72d8', 2.5)


def arbre(x, y, h, r, rng, k=0.2, fruits=0):
    """Un arbre droit, avec ses racines."""
    e = vivant()
    courbe([(x, y, -0.05), (x + 0.06 * h, y, h * 0.4), (x, y, h)], k, k * 0.6, e, 11)
    for a in (-0.5, -2.4, 1.5):
        courbe([(x + k * 0.5 * math.cos(a), y + k * 0.5 * math.sin(a), k * 1.5), (x + k * 1.8 * math.cos(a), y + k * 1.8 * math.sin(a), 0.06), (x + k * 2.8 * math.cos(a), y + k * 2.8 * math.sin(a), -0.05)], k * 0.5, k * 0.2, e, 8)
    for s in (-1, 1):
        courbe([(x, y, h * 0.7), (x + 0.3 * r * s, y - 0.05, h * 0.9), (x + 0.6 * r * s, y - 0.05, h)], k * 0.45, k * 0.25, e, 8)
    couronne(x, y, h + r * 0.35, r, rng, fruits, 7, 0.75)


def arche(x, y, w, h, r=0.12, mat=None, rz=0.0):
    """Deux troncs qui se rejoignent en ogive."""
    m = pose(x, y, 0, rz)
    for s in (-1, 1):
        courbe([m @ Vector(p) for p in ((w / 2 * s, 0, -0.03), (w / 2 * 1.06 * s, 0, h * 0.4), (w / 2 * 0.72 * s, 0, h * 0.78), (0, 0, h), (-w / 2 * 0.3 * s, 0, h * 1.1))], r, r * 0.4, mat or vivant(), 10)


def cabane(x, y, r, h, ht, toit=None, porte_=-10, fen=(48,)):
    """Une maison ronde en bois clair, sous un toit en corolle."""
    tour_de(pose(x, y, 0), [(r * 1.02, 0), (r * 0.94, 0.14), (r * 0.9, h * 0.75), (r, h)], clair(), n=32)
    tour_de(pose(x, y, 0), [(r * 1.08, 0), (r, 0.14)], blanche(), n=32)
    tour_de(pose(x, y, h - 0.1), [(r * 1.02, 0), (r * 1.02, 0.07)], vivant(), n=32)
    toit_feuille(x, y, h - 0.03, r * 1.05, ht, toit)
    if porte_ is not None:
        v = math.radians(porte_)
        px, py = x + r * 0.93 * math.sin(v), y - r * 0.93 * math.cos(v)
        hp = min(0.85, h * 0.86)
        plaque(pose(px, py, 0, v) @ pose(0, -0.02, 0), ogive(hp * 0.64, hp * 1.08), 0.12, argent())
        plaque(pose(px, py, 0, v) @ pose(0, -0.06, 0), ogive(hp * 0.49, hp * 0.92), 0.12, matiere('porteE', '#1f5a52', '#2f7d6c', 3))
    for f in fen:
        v = math.radians(f)
        fenetre_e(x + r * 0.93 * math.sin(v), y - r * 0.93 * math.cos(v), h * 0.36, v, 0.18, h * 0.38)


def grume(x, y, z, l, r, rz, mat=None):
    """Un tronc couché, ses deux bouts clairs."""
    c, s = math.cos(rz) * l / 2, math.sin(rz) * l / 2
    baton((x - c, y - s, z), (x + c, y + s, z), r, r, mat or vivant(), 14)
    for q in (-1, 1):
        baton((x + c * q * 0.99, y + s * q * 0.99, z), (x + c * q * 1.012, y + s * q * 1.012, z), r * 0.86, r * 0.86, clair(), 14)


def etoile(x, y, z, r, mat, rz=0.0):
    c = [((r if i % 2 == 0 else r * 0.36) * math.cos(PI / 2 + TAU * i / 8), (r if i % 2 == 0 else r * 0.36) * math.sin(PI / 2 + TAU * i / 8)) for i in range(8)]
    plaque(pose(x, y, z, rz), c, r * 0.3, mat, 0.01)


def scierie_elfe():
    """La Maison du bois-chanté : on n'y scie pas, on y chante au bois la forme qu'il doit prendre."""
    rng = hasard(5)
    tertre_e(13)
    e, c = vivant(), clair()
    tour_de(pose(-0.55, 0.6, 0), [(1.3, 0), (1.3, 0.1)], blanche(), n=36)
    for k in range(6):
        a = TAU * (k + 0.5) / 6
        x, y = -0.55 + 1.08 * math.cos(a), 0.6 + 0.95 * math.sin(a)
        courbe([(x, y, 0), (x + 0.12 * math.cos(a), y + 0.1 * math.sin(a), 0.6), (x - 0.06 * math.cos(a), y, 1.3)], 0.11, 0.08, e, 9)
    toit_feuille(-0.55, 0.6, 1.25, 1.16, 1.35)
    # Le tronc qu'on façonne : il flotte, serti d'anneaux de lumière
    grume(-0.55, 0.15, 0.68, 1.5, 0.2, 0.1, c)
    for u in (-0.42, 0, 0.42):
        tour_de(pose(-0.55 + u, 0.15 + 0.1 * u, 0.68, 0.1, 0, PI / 2), [(0.27, -0.03), (0.31, -0.03), (0.31, 0.03), (0.27, 0.03), (0.27, -0.03)], lune(1.8), n=28)
    # La harpe qui le fait chanter
    X, Y = -1.55, -1.0
    courbe([(X + 0.32, Y, 0.02), (X + 0.4, Y, 0.55), (X + 0.15, Y, 1.02), (X - 0.3, Y, 1.05)], 0.06, 0.04, c, 9)
    courbe([(X + 0.34, Y, 0.05), (X - 0.05, Y, 0.35), (X - 0.3, Y, 1.05)], 0.05, 0.04, c, 9)
    for k in range(5):
        baton((X + 0.3 - 0.11 * k, Y, 0.16 + 0.16 * k), (X + 0.33 - 0.1 * k, Y, 0.84 + 0.05 * k), 0.01, 0.01, lune(1.6), 4)
    # Les troncs et les planches prêtes
    for dy, z, n in ((0, 0.24, 3), (0, 0.63, 2)):
        for k in range(n):
            grume(1.5, 0.75 - 0.46 * (k + 0.5 * (3 - n)), z, 1.15, 0.23, 0.0)
    for k in range(5):
        boite(pose(0.75 + 0.02 * (k % 2), -1.25, 0.02 + 0.085 * k, 0.12), 1.15, 0.5, 0.07, c, 0.02)
    courbe([(1.55, -0.95, 0), (1.62, -0.95, 0.35), (1.5, -0.95, 0.7)], 0.07, 0.03, e, 8)
    for a in (0.4, 2.3, -1.2):
        boule(pose(1.5 + 0.14 * math.cos(a), -0.95, 0.76 + 0.08 * math.sin(a)), 0.16, 0.14, 0.11, feuillage(2), 0.3, a)
    dalles([(-0.55, -0.95), (-0.45, -1.4), (-0.6, -1.85)], 0.2)
    herbe_e(rng, 2.25, 26)
    return B.fini(**CADRES['scierie'])


def carriere_elfe():
    """Le Jardin des pierres : on y éveille la pierre blanche, et les racines la portent."""
    rng = hasard(9)
    tertre_e(37)
    b, b2 = blanche(), matiere('blancheE2', '#a9b8b4', '#d3dcd3', 1.8, bas=-0.4, haut=2.6)
    for x, y, h, r, g in ((-1.15, 0.95, 2.5, 0.55, 1), (-0.45, 1.2, 1.9, 0.5, 2), (-1.75, 0.5, 1.55, 0.42, 3), (-0.75, 0.45, 1.2, 0.4, 4)):
        tour_de(pose(x, y, -0.05, g, 0.05 * (-1) ** g, 0.06), [(r, 0), (r * 0.94, h * 0.45), (r * 0.72, h * 0.82), (r * 0.22, h)], b if g % 2 else b2, n=7, lisse=False)
    for pts in (((-1.9, -0.1, 0), (-1.5, 0.0, 0.65), (-0.9, 0.05, 0.95), (-0.35, 0.25, 0.55), (-0.1, 0.1, 0)), ((-1.6, 0.1, 0), (-1.45, 0.35, 1.1), (-0.95, 0.4, 1.75), (-0.5, 0.75, 1.9))):
        courbe(pts, 0.11, 0.07, vivant(), 9)
    for x, y, z in ((-1.5, 0.0, 0.75), (-0.75, 0.05, 1.0), (-1.0, 0.4, 1.85)):
        boule(pose(x, y, z), 0.2, 0.17, 0.12, feuillage(2), 0.3, x)
    # L'arche qu'on est en train de bâtir, et un bloc qui flotte vers sa place
    for s in (-1, 1):
        for k in range(4):
            boite(pose(1.05 + 0.58 * s, 0.85, 0.32 * k, 0.05 * s), 0.38 - 0.02 * k, 0.4, 0.31, b if k % 2 else b2, 0.04)
    boite(pose(0.6, 0.85, 1.28, 0, 0, 0.35), 0.4, 0.4, 0.3, b, 0.04)
    boite(pose(1.1, 0.8, 1.78, 0.2, 0, -0.15), 0.42, 0.4, 0.32, b, 0.04)
    for r in (0.34, 0.24):
        tour_de(pose(1.1, 0.8, 1.66 - (0.34 - r)), [(r, 0), (r + 0.04, 0.0), (r + 0.04, 0.03), (r, 0.03), (r, 0)], lune(1.8), n=28)
    # Une statue à demi sortie de son bloc
    X, Y = 0.35, -0.75
    boite(pose(X, Y, 0), 0.55, 0.5, 0.5, b2, 0.05)
    tour_de(pose(X, Y, 0.48), [(0.22, 0), (0.15, 0.25), (0.2, 0.5), (0.07, 0.6)], b, n=18)
    boule(pose(X, Y, 1.18), 0.12, 0.12, 0.15, b)
    for s in (-1, 1):
        plaque(pose(X, Y + 0.06, 0.72), [(0.08 * s, 0.0), (0.42 * s, 0.22), (0.5 * s, 0.62), (0.3 * s, 0.4), (0.1 * s, 0.28)], 0.06, b, 0.02)
    for x, y, z, a in ((1.55, -0.75, 0, 0.2), (1.1, -1.05, 0, -0.15), (1.35, -0.88, 0.34, 0.4), (-1.1, -1.05, 0, 0.3)):
        boite(pose(x, y, z, a), 0.44, 0.4, 0.33, b if z else b2, 0.045)
    for x, y, r in ((-0.35, -1.45, 0.13), (0.6, -1.6, 0.1), (1.95, -0.2, 0.13)):
        rocher(x, y, 0.04, r, r, r * 0.8, b, x)
    lampadaire(-1.65, -0.9, 0.8, -1)
    herbe_e(rng, 2.25, 26)
    return B.fini(**CADRES['carriere'])


def mine_elfe():
    """Le Ruisseau d'or : une cascade descend des roches blanches et charrie des pépites."""
    rng = hasard(6)
    tertre_e(41)
    b, b2 = blanche(), matiere('blancheE2', '#a9b8b4', '#d3dcd3', 1.8, bas=-0.4, haut=2.6)
    eau, ecume = matiere('eauE', '#2f97b8', '#7fdcea', 2.5, lueur=0.25, rugosite=0.2), matiere('ecume', '#d8f6f4', '#ffffff', 3, lueur=0.3)
    filon = matiere('orBrut', '#e09c1f', '#ffd957', 4, rugosite=0.35, lueur=0.22)
    for x, y, z, a, c, d, m, g in ((-0.95, 0.95, 0.6, 0.95, 0.75, 1.25, b, 31), (0.55, 1.05, 0.5, 0.9, 0.7, 1.05, b2, 32), (-0.2, 1.3, 1.0, 0.8, 0.5, 1.1, b, 33), (-1.75, 0.55, 0.25, 0.5, 0.5, 0.6, b2, 35)):
        rocher(x, y, z, a, c, d, m, g)
    # La cascade, le bassin et le ruisseau
    for i, (x0, w, z0, z1, y0, y1) in enumerate(((-0.15, 0.5, 1.75, 1.05, 0.75, 0.35), (-0.15, 0.6, 1.05, 0.06, 0.35, 0.05))):
        s = [(x0 - w / 2, y0, z0), (x0 + w / 2, y0, z0), (x0 + w / 2 + 0.06, y1, z1), (x0 - w / 2 - 0.06, y1, z1)]
        o = maillage('cascade', s, [(3, 2, 1, 0)], eau)
        o.modifiers.new('e', 'SOLIDIFY').thickness = 0.12
        for u in (-0.3, 0.05, 0.32):
            baton((x0 + u * w, y0 - 0.08, z0), (x0 + u * w * 1.15, y1 - 0.09, z1), 0.025, 0.03, ecume, 5)
    tour_de(pose(-0.15, -0.3, 0), [(0.7, 0), (0.68, 0.05)], eau, n=32)
    for k in range(9):
        a = rng.uniform(0.2, PI - 0.2)
        boule(pose(-0.15 + 0.42 * math.cos(a), -0.05 + 0.14 * math.sin(a), 0.07), 0.11, 0.1, 0.08, ecume)
    pts = [(-0.05, -0.75), (0.25, -1.15), (0.1, -1.55), (0.35, -2.05)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        a = math.atan2(y1 - y0, x1 - x0)
        boite(pose((x0 + x1) / 2, (y0 + y1) / 2, 0, a), math.hypot(x1 - x0, y1 - y0) + 0.25, 0.46, 0.085, eau, 0.02)
    for x, y in ((-0.75, -0.35), (0.42, -0.5), (-0.3, -0.85), (0.5, -1.2), (-0.15, -1.3), (0.35, -1.65), (-0.2, -1.65), (0.05, -0.95), (0.15, -1.4)):
        r = rng.uniform(0.07, 0.12)
        rocher(x, y, 0.05, r * 1.2, r, r, filon, x * 7)
    for x, y, z, r in ((-1.25, 0.25, 0.7, 0.13), (-0.85, 0.28, 1.25, 0.11), (0.55, 0.42, 0.8, 0.14), (0.95, 0.55, 0.4, 0.11), (0.35, 0.6, 1.35, 0.1)):
        rocher(x, y, z, r * 1.3, r, r, filon, x * 3)
    # La roue à aubes qui lave l'or
    m = pose(1.25, -0.25, 0.72, -0.25, PI / 2)
    for r0, r1 in ((0.5, 0.56), (0.2, 0.25)):
        tour_de(m, [(r0, -0.05), (r1, -0.05), (r1, 0.05), (r0, 0.05), (r0, -0.05)], clair(), n=32)
    for k in range(8):
        a = TAU * k / 8
        baton(m @ Vector((0, 0, 0)), m @ Vector((0.66 * math.cos(a), 0.66 * math.sin(a), 0)), 0.03, 0.03, vivant(), 6)
        boite(m @ pose(0.62 * math.cos(a), 0.62 * math.sin(a), -0.12, a), 0.16, 0.05, 0.24, clair(), 0.01)
    for s in (-1, 1):
        baton((1.25 + 0.3 * s, -0.25, 0), (1.25, -0.2, 0.74), 0.05, 0.045, vivant(), 8)
    for x, y in ((1.35, -1.15), (-1.35, -0.85)):
        tour_de(pose(x, y, 0), [(0.17, 0), (0.24, 0.24), (0.26, 0.26), (0.2, 0.24)], matiere('osier', '#a8834e', '#d2ad72', 6), n=18)
        for k in range(9):
            a = TAU * k / 6
            q = 0.13 if k < 6 else 0.04
            rocher(x + q * math.cos(a), y + q * math.sin(a), 0.27 + (0.08 if k >= 6 else 0), 0.09, 0.08, 0.08, filon, k)
    arbre(-1.75, 1.1, 1.1, 0.5, rng, 0.1)
    herbe_e(rng, 2.25, 26, lambda x, y: abs(x) < 0.7 and y < 0)
    return B.fini(**CADRES['mine'])


def puits_elfe():
    """La Source d'étoiles : une vasque sous un croissant, où les étoiles viennent boire."""
    rng = hasard(12)
    tertre_e(45)
    b, mn = blanche(), mana_mat()
    onde = matiere('onde', '#d6b2ff', '#f2e4ff', 3, lueur=0.7)
    for r, h in ((1.72, 0.1), (1.42, 0.2)):
        tour_de(pose(0, 0.1, 0), [(r, 0), (r, h)], b, n=44)
    tour_de(pose(0, 0.1, 0.18), [(0.5, 0), (0.4, 0.12), (0.5, 0.25), (1.02, 0.42), (1.08, 0.52), (0.95, 0.5)], b, n=44)
    tour_de(pose(0, 0.1, 0.62), [(0.97, 0), (0.97, 0.06)], mn, n=40)
    for r in (0.35, 0.65):
        tour_de(pose(0, 0.1, 0.685), [(r, 0), (r, 0.01), (r - 0.04, 0.01), (r - 0.04, 0)], onde, n=36)
    # Le croissant de bois vivant, et l'étoile pendue à sa pointe
    R = 1.25
    pts = []
    for k in range(9):
        a = math.radians(-118 - 205 * k / 8)
        pts.append((0.1 + R * math.cos(a), 0.55, 1.75 + R * math.sin(a)))
    courbe(pts[:5], 0.1, 0.2, argent(), 12)
    courbe(pts[4:], 0.2, 0.03, argent(), 12)
    baton((0.28, 0.5, 2.92), (0.28, 0.27, 2.0), 0.018, 0.018, corde(), 4)
    etoile(0.28, 0.25, 1.72, 0.34, onde)
    for x, y, z, r in ((-0.45, 0.0, 1.2, 0.19), (0.72, 0.0, 1.35, 0.17), (-0.5, 0.1, 2.0, 0.14)):
        etoile(x, y, z, r, onde)
    cri = [matiere('cr1', '#6d35c8', '#a566f2', 2.5, lueur=0.25, rugosite=0.3, bas=-0.3, haut=1.4), matiere('cr2', '#8f58e6', '#cfa4ff', 2.5, lueur=0.35, rugosite=0.3, bas=-0.3, haut=1.4)]
    for x, y, h, r, ry in ((-1.8, -0.5, 0.75, 0.15, -0.25), (-1.98, -0.22, 0.45, 0.11, -0.5), (1.8, -0.55, 0.85, 0.16, 0.2), (1.55, -0.85, 0.45, 0.11, 0.35)):
        cristal(x, y, -0.03, h, r, cri[int(h * 10) % 2], 0, ry, x)
    lampe(0, -0.3, 1.2, 45, (0.62, 0.3, 1))
    dalles([(0, -1.9), (0.15, -2.3)], 0.2)
    herbe_e(rng, 2.25, 24)
    return B.fini(**CADRES['puits'])


def livre(m, l=0.3, co='#2c5f7e', k=0):
    """Un livre ouvert, les pages vers le ciel."""
    for s in (-1, 1):
        boite(m @ pose(0, 0, 0, 0, 0, -0.25 * s) @ pose(l * 0.5 * s, 0, 0), l, l * 1.3, 0.035, matiere(f'livreE{co}', co, co, 3), 0.01)
        boite(m @ pose(0, 0, 0.03, 0, 0, -0.25 * s) @ pose(l * 0.48 * s, 0, 0), l * 0.9, l * 1.18, 0.05, matiere('page', '#e7dcc0', '#f7efd8', 3), 0.01)


def academie_elfe():
    """La Bibliothèque des feuilles : des rayonnages autour d'un arbre savant."""
    rng = hasard(8)
    tertre_e(17)
    b, c = blanche(), clair()
    for r, h in ((1.75, 0.1), (1.55, 0.22)):
        tour_de(pose(0, 0.6, 0), [(r, 0), (r, h)], b, n=44)
    tour_de(pose(0, 0.7, 0.2), [(1.2, 0), (1.15, 1.15), (1.28, 1.25)], c, n=40)
    # Les rayonnages, entre les colonnes
    dos = [matiere(f'dos{k}', co, co, 3) for k, co in enumerate(('#2c5f7e', '#7e2f4a', '#b08a2e', '#2f7d5a', '#6b4a8f'))]
    for a in (-62, -31, 31, 62):
        v = math.radians(a)
        m = pose(1.16 * math.sin(v), 0.7 - 1.16 * math.cos(v), 0.3, v)
        boite(m, 0.5, 0.1, 0.98, vivant(), 0.02)
        for z in range(3):
            boite(m @ pose(0, -0.05, 0.06 + 0.31 * z), 0.42, 0.05, 0.26, noir(), 0)
            u = -0.18
            while u < 0.17:
                w = rng.uniform(0.045, 0.075)
                boite(m @ pose(u + w / 2, -0.08, 0.06 + 0.31 * z), w * 0.9, 0.07, rng.uniform(0.17, 0.24), rng.choice(dos), 0.008)
                u += w
    for a in (-77, -46.5, -16, 16, 46.5, 77):
        v = math.radians(a)
        x, y = 1.42 * math.sin(v), 0.7 - 1.42 * math.cos(v)
        tour_de(pose(x, y, 0.2), [(0.11, 0), (0.07, 0.12), (0.06, 1.1), (0.12, 1.25)], b, n=14)
    plaque(pose(0, -0.45, 0.2), ogive(0.62, 1.06), 0.12, argent())
    plaque(pose(0, -0.49, 0.2), ogive(0.46, 0.9), 0.12, matiere('porteE', '#1f5a52', '#2f7d6c', 3))
    toit_feuille(0, 0.7, 1.45, 1.42, 0.95)
    tour_de(pose(0, 0.7, 1.85), [(0.72, 0), (0.66, 0.55), (0.75, 0.62)], c, n=32)
    for a in (-60, -20, 20, 60):
        v = math.radians(a)
        fenetre_e(0.69 * math.sin(v), 0.7 - 0.69 * math.cos(v), 2.02, v, 0.16, 0.34)
    toit_feuille(0, 0.7, 2.44, 0.78, 1.15)
    # Le lutrin, et des livres qui volent
    tour_de(pose(1.55, -0.95, 0), [(0.2, 0), (0.07, 0.12), (0.06, 0.55), (0.16, 0.62)], b, n=16)
    livre(pose(1.55, -0.97, 0.66, 0, 0.45), 0.27)
    for x, y, z, a, co in ((-1.6, -0.7, 0.85, 0.5, '#7e2f4a'), (-1.25, -1.1, 0.45, -0.3, '#b08a2e'), (-1.85, -0.3, 1.45, 0.9, '#2f7d5a')):
        livre(pose(x, y, z, a, 0.5), 0.2, co)
    dalles([(0, -1.25), (0.12, -1.65), (0, -2.05)], 0.23)
    herbe_e(rng, 2.25, 26, lambda x, y: abs(x) < 0.5 and y < 0)
    return B.fini(**CADRES['academie'])


def tour_mages_elfe():
    """La Flèche des étoiles : une tour torse, un croissant et des étoiles qui tournent autour."""
    rng = hasard(21)
    tertre_e(23)
    b, vio = blanche(), violet_e()
    x, y = 0, 0.45
    tour_de(pose(x, y, 0), [(1.05, 0), (0.72, 0.3), (0.52, 1.1), (0.46, 2.2), (0.6, 2.75), (0.86, 3.0)], b, n=40)
    for q in range(3):  # trois lianes qui montent en vis
        pts = []
        for k in range(13):
            a = TAU * (q / 3 + k / 12 * 1.15)
            z = 0.05 + 2.75 * k / 12
            r = 1.0 - 0.62 * min(1, z / 1.0) + 0.12 if z < 1 else 0.55
            pts.append((x + r * math.cos(a), y + r * math.sin(a), z))
        courbe(pts, 0.1, 0.045, vivant(), 8)
        for k in range(3, 12, 3):
            p = pts[k]
            boule(pose(*p), 0.15, 0.13, 0.1, feuillage(2), 0.3, k + q)
    tour_de(pose(x, y, 2.98), [(0.88, 0), (0.92, 0.08), (0.86, 0.1)], argent(), n=36)
    for k in range(8):
        a = TAU * (k + 0.5) / 8
        tour_de(pose(x + 0.72 * math.cos(a), y + 0.72 * math.sin(a), 3.05), [(0.07, 0), (0.045, 0.08), (0.045, 0.52), (0.08, 0.6)], b, n=10)
    boule(pose(x, y, 3.38), 0.27, 0.27, 0.27, mana_mat())
    lampe(x, y - 0.5, 3.4, 10, (0.62, 0.3, 1))
    toit_feuille(x, y, 3.62, 0.82, 1.2, vio)
    plaque(pose(x, y - 0.79, 0), ogive(0.6, 1.0), 0.12, argent())
    plaque(pose(x, y - 0.83, 0), ogive(0.45, 0.84), 0.12, matiere('porteM', '#4b2f86', '#6c49b4', 4))
    for a, z in ((0.25, 1.35), (-0.3, 2.05)):
        fenetre_e(x + 0.5 * math.sin(a), y - 0.5 * math.cos(a), z, a, 0.17, 0.4)
    onde = matiere('onde', '#d6b2ff', '#f2e4ff', 3, lueur=0.7)
    for a, z, r in ((-2.5, 1.5, 0.25), (-0.55, 1.95, 0.27), (-2.8, 2.5, 0.2)):
        etoile(x + 1.45 * math.cos(a), y + 1.1 * math.sin(a), z, r, onde)
    tour_de(pose(-1.5, -0.95, 0), [(0.2, 0), (0.1, 0.12), (0.1, 0.35), (0.22, 0.45)], b, n=16)
    boule(pose(-1.5, -0.95, 0.63), 0.2, 0.2, 0.2, mana_mat())
    dalles([(0, -0.95), (0.13, -1.35), (-0.02, -1.75)], 0.22)
    lampadaire(1.35, -1.1, 0.85, 1)
    herbe_e(rng, 2.25, 26, lambda x, y: abs(x) < 0.5 and y < 0)
    return B.fini(**CADRES['tour_mages'])


def ronce(x0, y0, x1, y1, h, rng, n=4):
    """Une haie de ronces géantes, entrelacées, hérissées d'épines."""
    L = math.hypot(x1 - x0, y1 - y0)
    ux, uy = (x1 - x0) / L, (y1 - y0) / L
    for q in range(n):
        pts = []
        N = max(5, round(L / 0.2))
        for k in range(N + 1):
            t = k / N
            t0 = min(1, 5 * t, 5 * (1 - t))  # les deux bouts plongent dans la terre
            z = h * (0.18 + 0.27 * q) * t0 + t0 * 0.2 * math.sin(PI * 2 * t * L / 1.1 + q * 2.1)
            w = 0.17 * math.cos(PI * 2 * t * L / 1.1 + q * 2.1)
            pts.append((x0 + ux * L * t - uy * w, y0 + uy * L * t + ux * w, max(0.05, z)))
        courbe(pts, 0.11, 0.09, vivant(), 9)
        for p in pts[1:-1]:
            a = rng.uniform(-PI, 0)
            d = Vector((math.cos(a) * 0.5, math.sin(a) * 0.6, rng.uniform(0.2, 1))).normalized()
            baton(Vector(p) + d * 0.08, Vector(p) + d * 0.36, 0.06, 0.004, matiere('epineE', '#c9b48a', '#ecdcb4', 4), 7)
    for k in range(round(L / 0.27)):
        t = (k + 0.5) / round(L / 0.27)
        boule(pose(x0 + ux * L * t, y0 + uy * L * t - 0.02, h * rng.uniform(0.25, 1.0)), 0.25, 0.22, 0.18, feuillage(k % 3), 0.35, k)


def remparts_elfe():
    """Les Ronces gardiennes : une haie vivante, deux tours blanches et un portail d'argent."""
    rng = hasard(14)
    tertre_e(29)
    for s in (-1, 1):
        ronce(1.0 * s, 0.45, 2.35 * s, 0.4, 1.3, rng)
        tour_elfe(0.95 * s, 0.25, 0.42, 1.75, 1.15, (-22, 40) if s > 0 else (-38, 14))
        baton((1.35 * s, -0.5, 0), (1.5 * s, -0.95, 0.5), 0.07, 0.005, matiere('epineE', '#c9b48a', '#ecdcb4', 4), 8)
        baton((1.8 * s, -0.4, 0), (1.95 * s, -0.85, 0.45), 0.07, 0.005, matiere('epineE', '#c9b48a', '#ecdcb4', 4), 8)
    plaque(pose(0, 0.1, 0), ogive(1.25, 2.0), 0.4, blanche(), 0.03)
    plaque(pose(0, 0.04, 0), ogive(0.95, 1.6), 0.4, argent())
    plaque(pose(0, 0.0, 0), ogive(0.78, 1.38), 0.4, matiere('porteE', '#1f5a52', '#2f7d6c', 3))
    plaque(pose(0, -0.02, 0), ogive(0.05, 1.3), 0.4, argent())
    for s in (-1, 1):
        courbe([(0.05 * s, -0.24, 0.5), (0.28 * s, -0.24, 0.7), (0.24 * s, -0.24, 1.0), (0.08 * s, -0.24, 1.15)], 0.03, 0.02, argent(), 7)
        lanterne(0.62 * s, -0.25, 1.05, 0.1)
    boule(pose(0, 0.1, 2.08), 0.12, 0.12, 0.15, lune(2.5))
    dalles([(0, -0.5), (0.12, -0.95), (-0.05, -1.4), (0.08, -1.85)], 0.26)
    herbe_e(rng, 2.25, 32, lambda x, y: abs(x) < 0.6 and y < 0)
    return B.fini(**CADRES['remparts'])


def aire_elfe():
    """Le Nid du dragon : un très vieil arbre ouvre ses branches comme une main."""
    rng = hasard(33)
    tertre_e(51)
    e = vivant()
    tour_de(pose(0.05, 0.55, 0), [(1.1, 0), (0.78, 0.35), (0.66, 0.95), (0.85, 1.6), (0.6, 1.85)], e, n=36, onde=lambda a, i: 1 + 0.1 * math.sin(6 * a + 0.6 * i) + 0.04 * math.sin(11 * a))
    for k in range(7):
        a = TAU * k / 7 + 0.25
        c, s = math.cos(a), math.sin(a)
        P = lambda r, z: (0.05 + r * c, 0.55 + 0.9 * r * s, z)
        haut = 3.0 if s > 0 else 2.35
        courbe([P(0.55, 1.1), P(0.95, 1.65), P(1.3, 2.2), P(1.15, haut)], 0.22, 0.05, e, 10)
        if s > -0.2:
            couronne(*P(1.2, haut + 0.05), 0.42, rng, 0, 5, 0.75)
        else:
            boule(pose(*P(1.18, haut)), 0.2, 0.18, 0.14, feuillage(2), 0.3, k)
        courbe([P(0.8, 0.35), P(1.3, 0.14), P(1.85, -0.05)], 0.2, 0.06, e, 9)
    N = Vector((0.05, 0.5, 1.92))
    tour_de(pose(*N), [(0.62, 0), (0.78, 0.18), (0.66, 0.2), (0.5, 0.08)], matiere('mousseE', '#6f9a4a', '#a6c86a', 5), n=28)
    for k in range(34):
        a = TAU * k / 34 + rng.uniform(-0.1, 0.1)
        q = 0.7 + rng.uniform(-0.03, 0.08)
        P = N + Vector((q * math.cos(a), q * math.sin(a), rng.uniform(0.02, 0.24)))
        T = Vector((-math.sin(a), math.cos(a), rng.uniform(-0.25, 0.25))) * 0.34
        baton(P - T, P + T, 0.04, 0.025, clair() if k % 3 == 0 else e, 6)
    # Le creux du tronc, qui luit, et l'offrande
    plaque(pose(0.05, -0.28, 0), ogive(0.72, 0.98), 0.3, lune(1.5))
    plaque(pose(0.05, -0.31, 0), ogive(0.55, 0.82), 0.3, noir())
    for x, y in ((-0.75, -1.0), (0.85, -1.0)):
        tour_de(pose(x, y, 0), [(0.2, 0), (0.09, 0.12), (0.09, 0.3), (0.24, 0.42), (0.2, 0.4)], blanche(), n=18)
        flamme(x, y, 0.42, 0.13, 0.4, lune(2))
    for k, (x, y) in enumerate(((-1.5, -0.95), (1.5, -0.95), (-1.75, -0.35), (1.85, -0.3))):
        cristal(x, y, -0.03, 0.55 + 0.15 * (k % 2), 0.12, matiere('cristalE', '#2fa68e', '#8ff0d4', 2.5, lueur=0.35, rugosite=0.3), 0, 0.2 * (1 if x > 0 else -1), k)
    lampe(0, -0.75, 0.6, 10, (0.5, 1, 0.85))
    dalles([(0.05, -0.85), (0.15, -1.3), (0, -1.75)], 0.22)
    herbe_e(rng, 2.25, 26, lambda x, y: abs(x) < 0.5 and y < 0)
    return B.fini(**CADRES['aire'])


def entrepot_elfe():
    """Les Celliers-racines : des réserves rondes creusées sous un vieil arbre."""
    rng = hasard(15)
    tertre_e(57)
    e, c = vivant(), clair()
    tour_de(pose(-0.3, 0.75, 0), [(1.65, 0), (1.55, 0.45), (1.2, 0.95), (0.6, 1.25), (0.01, 1.32)], matiere('herbeE', '#3f7350', '#63a067', 1.3), n=40, onde=lambda a, i: 1 + 0.03 * math.sin(5 * a))
    arbre(-0.35, 0.85, 2.0, 0.85, rng, 0.26)
    for a, l in ((-0.5, 1.55), (-1.15, 1.45), (-2.0, 1.45), (-2.65, 1.6)):
        cc, s = math.cos(a), math.sin(a)
        courbe([(-0.35 + 0.2 * cc, 0.85 + 0.2 * s, 1.5), (-0.33 + 0.75 * cc, 0.8 + 0.75 * s, 1.18), (-0.3 + 1.3 * cc, 0.75 + 1.3 * s, 0.75), (-0.3 + 1.68 * cc, 0.75 + 1.68 * s, 0.02)], 0.15, 0.08, e, 9)
    for a, r, ou in ((-3, 0.5, True), (-55, 0.36, False), (50, 0.38, False)):
        v = math.radians(a)
        m = pose(-0.3 + 1.48 * math.sin(v), 0.75 - 1.48 * math.cos(v), 0, v)
        boite(m @ pose(0, 0.14, 0), r * 1.9, 0.3, r * 1.3, blanche(), 0.04)
        tour_de(m @ pose(0, 0.02, r * 0.98, 0, PI / 2), [(r, 0), (r, 0.12)], blanche(), n=30)
        tour_de(m @ pose(0, -0.07, r * 0.98, 0, PI / 2), [(r * 0.8, 0), (r * 0.8, 0.06)], noir() if ou else c, n=30)
        if not ou:
            boule(m @ pose(r * 0.45, -0.15, r), 0.045, 0.045, 0.045, argent())
            for u in (-0.3, 0.3):
                boite(m @ pose(u * r, -0.135, r * 0.3), 0.03, 0.02, r * 1.35, e, 0)
        else:  # la porte ouverte, sur le côté
            tour_de(m @ pose(-0.78, -0.3, r * 0.9, 0.9, PI / 2), [(r * 0.8, 0), (r * 0.8, 0.07)], c, n=30)
            boule(m @ pose(0.05, -0.1, 0.2), 0.16, 0.1, 0.16, matiere('sacE', '#b9a27a', '#dccaa0', 4))
    osier = matiere('osier', '#a8834e', '#d2ad72', 6)
    for x, y, r, h in ((1.55, -0.35, 0.28, 0.55), (1.15, -0.85, 0.25, 0.48), (1.75, -0.95, 0.22, 0.42)):  # des jarres et des paniers clos
        tour_de(pose(x, y, 0), [(r * 0.7, 0), (r, h * 0.45), (r * 0.8, h * 0.9), (r * 0.5, h), (r * 0.55, h * 1.1)], osier if x != 1.15 else toit_e(), n=22)
    for k, (x, y, z) in enumerate(((0.35, -1.35, 0), (0.75, -1.4, 0), (0.55, -1.38, 0.33))):
        boite(pose(x, y, z, 0.1 * k), 0.36, 0.36, 0.32, c, 0.03)
        boite(pose(x, y, z + 0.13, 0.1 * k), 0.375, 0.375, 0.05, e, 0.01)
    for z, n in ((0, 3), (1, 2)):
        for i in range(n):
            boite(pose(-0.85 + (i - (n - 1) / 2) * 0.27, -1.55, z * 0.13, 0.05), 0.24, 0.42, 0.12, ors(), 0.03)
    lampadaire(-1.75, -0.95, 0.85, -1)
    herbe_e(rng, 2.25, 26)
    return B.fini(**CADRES['entrepot'])


def hopital_elfe():
    """Le Jardin de guérison : un bassin tiède, des fleurs de soin et des hamacs."""
    rng = hasard(18)
    tertre_e(61)
    b, e = blanche(), vivant()
    cabane(-0.85, 0.85, 0.92, 1.1, 1.35, toit=matiere('toitH', '#2f9a6a', '#7ddb9a', 2.5), porte_=-4, fen=(50,))
    courbe([(-1.55, -0.3, 0), (-1.58, -0.3, 0.8), (-1.4, -0.32, 1.15), (-1.15, -0.34, 1.1)], 0.05, 0.03, e, 8)
    plaque(pose(-1.2, -0.38, 0.72), [(0, -0.2), (0.17, -0.02), (0.13, 0.2), (0, 0.34), (-0.13, 0.2), (-0.17, -0.02)], 0.07, lune(1.4))
    # Le bassin
    X, Y = 0.95, -0.75
    tour_de(pose(X, Y, 0), [(0.92, 0), (0.92, 0.22), (0.74, 0.24), (0.74, 0.1)], b, n=40)
    tour_de(pose(X, Y, 0.1), [(0.76, 0), (0.76, 0.06)], matiere('eauS', '#3fc8a0', '#b4ffd8', 2.5, lueur=0.5, rugosite=0.2), n=36)
    for u, v, r in ((-0.35, 0.15, 0.16), (0.3, -0.2, 0.14), (0.15, 0.35, 0.12)):  # des nénuphars
        tour_de(pose(X + u, Y + v, 0.165), [(r, 0), (r, 0.02)], feuillage(1), n=16)
        for k in range(6):
            a = TAU * k / 6
            boule(pose(X + u + 0.05 * math.cos(a), Y + v + 0.05 * math.sin(a), 0.22), 0.05, 0.05, 0.06, matiere('petale', '#e9a8d8', '#ffe0f6', 3))
    lampe(X, Y - 0.2, 0.7, 7, (0.5, 1, 0.8))
    # Le hamac, entre deux arbres
    arbre(0.45, 1.25, 1.35, 0.55, rng, 0.12)
    arbre(1.75, 0.75, 1.25, 0.55, rng, 0.12)
    P = [(0.5 + 1.2 * t, 1.1 - 0.45 * t, 0.85 - 0.42 * math.sin(PI * t)) for t in [k / 10 for k in range(11)]]
    s = []
    for t, (x, y, z) in zip([k / 10 for k in range(11)], P):
        w = 0.05 + 0.26 * math.sin(PI * t)
        s += [(x - 0.3 * w, y - w, z + 0.06 * w), (x, y, z - 0.03), (x + 0.3 * w, y + w, z + 0.1 * w)]
    o = maillage('hamac', s, [(3 * i + k, 3 * i + k + 1, 3 * i + 4 + k, 3 * i + 3 + k) for i in range(10) for k in (0, 1)], matiere('toile', '#cfc4a4', '#ece3c8', 3), lisse=True)
    o.modifiers.new('e', 'SOLIDIFY').thickness = 0.04
    # Le carré des simples, en croissant
    fl = [matiere('fl1', '#b05cc8', '#d995ea', 3), matiere('fl2', '#e8d25a', '#fff0a0', 3), matiere('fl3', '#d9615a', '#f59a8c', 3)]
    with fin():
        for k in range(16):
            a = math.radians(195 + 11 * (k // 2))
            r = 1.0 + 0.28 * (k % 2)
            x, y = -1.0 + r * math.cos(a) * 0.95, -0.55 + r * math.sin(a)
            boule(pose(x, y, 0.1), 0.13, 0.13, 0.13, feuillage(k % 2), 0.3, k)
            boule(pose(x, y - 0.03, 0.27), 0.065, 0.065, 0.065, fl[k % 3])
    dalles([(-0.85, -0.35), (-0.75, -0.8), (-0.9, -1.2)], 0.2)
    herbe_e(rng, 2.25, 20, lambda x, y: y < -0.2)
    return B.fini(**CADRES['hopital'])


def guilde_elfe():
    """Le Cercle des alliances : des arches en rond, les bannières des alliés et la table commune."""
    rng = hasard(25)
    tertre_e(67)
    b, e = blanche(), vivant()
    for r, h in ((1.95, 0.08), (1.72, 0.18)):
        tour_de(pose(0, 0.3, 0), [(r, 0), (r * 0.99, h)], b, n=48)
    co = [matiere('drap', '#20306e', '#2e479a', 3), toit_e(), matiere('rougeC', '#a8342a', '#cf4d3b', 3), matiere('ocreB', '#b07a1e', '#dca742', 3), violet_e()]
    for k, a in enumerate((168, 129, 90, 51, 12)):
        v = math.radians(a)
        x, y = 1.5 * math.cos(v), 0.35 + 1.2 * math.sin(v)
        rz = v - PI / 2
        arche(x, y, 0.95, 1.9 + 0.5 * math.sin(v), 0.1, e, rz)
        m = pose(x, y, 1.45 + 0.42 * math.sin(v), rz)
        plaque(m @ pose(0, -0.05, 0), [(-0.19, 0), (0.19, 0), (0.19, -0.66), (0, -0.86), (-0.19, -0.66)], 0.03, co[k])
        plaque(m @ pose(0, -0.08, -0.45), [(0, 0), (0.08, 0.12), (0, 0.28), (-0.08, 0.12)], 0.02, argent())
        baton(m @ Vector((-0.3, -0.05, 0)), m @ Vector((0.3, -0.05, 0)), 0.025, 0.025, argent(), 6)
    # Le grand arbre au fond, qui abrite le cercle
    arbre(0, 1.75, 2.6, 1.05, rng, 0.3)
    # La table, les sièges et la flamme d'alliance
    tour_de(pose(0, 0.1, 0.16), [(0.3, 0), (0.14, 0.14), (0.14, 0.34), (0.68, 0.42), (0.7, 0.5), (0.6, 0.5)], clair(), n=36)
    tour_de(pose(0, 0.1, 0.65), [(0.2, 0), (0.24, 0.08), (0.16, 0.08)], argent(), n=24)
    flamme(0, 0.1, 0.7, 0.16, 0.55, lune(2.2))
    for a in (-160, -120, -60, -20, 30, 150):
        v = math.radians(a)
        x, y = 1.05 * math.cos(v), 0.1 + 0.9 * math.sin(v)
        tour_de(pose(x, y, 0.16), [(0.15, 0), (0.1, 0.14), (0.17, 0.3)], b, n=16)
        tour_de(pose(x, y, 0.45), [(0.16, 0), (0.14, 0.06)], co[a % 5], n=16)
    for s in (-1, 1):
        lampadaire(1.15 * s, -1.45, 0.95, s)
    dalles([(0, -1.25), (0.12, -1.7), (-0.03, -2.1)], 0.25)
    herbe_e(rng, 2.3, 22, lambda x, y: abs(x) < 0.5 and y < 0)
    return B.fini(**CADRES['guilde'])


def relais_elfe():
    """Le Guet des cimes : une plate-forme dans un grand arbre, et sa longue-vue."""
    rng = hasard(28)
    tertre_e(71)
    e, c = vivant(), clair()
    x, y = -0.35, 0.6
    tour_de(pose(x, y, 0), [(0.62, 0), (0.36, 0.3), (0.29, 1.1), (0.27, 2.2), (0.4, 2.55)], e, n=28, onde=lambda a, i: 1 + 0.09 * math.sin(5 * a + i))
    for a in (-0.4, -1.3, -2.5, 1.2):
        cc, s = math.cos(a), math.sin(a)
        courbe([(x + 0.3 * cc, y + 0.3 * s, 0.35), (x + 0.75 * cc, y + 0.75 * s, 0.1), (x + 1.15 * cc, y + 1.15 * s, -0.05)], 0.16, 0.06, e, 9)
    for k in range(5):
        a = TAU * k / 5 + 0.4
        courbe([(x, y, 1.75), (x + 0.45 * math.cos(a), y + 0.45 * math.sin(a), 2.1), (x + 0.85 * math.cos(a), y + 0.85 * math.sin(a), 2.45)], 0.11, 0.07, e, 8)
    # L'escalier en vis
    for k in range(17):
        a = -2.9 + 0.42 * k
        z = 0.1 + 0.138 * k
        boite(pose(x + 0.52 * math.cos(a), y + 0.52 * math.sin(a), z, a), 0.5, 0.2, 0.06, c, 0.015)
    tour_de(pose(x, y, 2.45), [(0.9, 0), (1.02, 0.07), (1.02, 0.14)], c, n=36)
    N = 16
    for k in range(N):
        a, a2 = TAU * k / N, TAU * (k + 1) / N
        P = lambda t, z: (x + 0.96 * math.cos(t), y + 0.96 * math.sin(t), z)
        baton(P(a, 2.56), P(a, 2.86), 0.022, 0.022, argent(), 5)
        baton(P(a, 2.87), P(a2, 2.87), 0.03, 0.03, argent(), 6)
    for k in range(5):
        a = TAU * (k + 0.25) / 5
        courbe([(x + 0.8 * math.cos(a), y + 0.8 * math.sin(a), 2.55), (x + 0.86 * math.cos(a), y + 0.86 * math.sin(a), 3.1), (x + 0.7 * math.cos(a), y + 0.7 * math.sin(a), 3.45)], 0.055, 0.045, e, 8)
    toit_feuille(x, y, 3.4, 0.92, 1.0)
    # La longue-vue
    baton((x + 0.35, y - 0.55, 2.58), (x + 0.35, y - 0.55, 2.95), 0.04, 0.03, argent(), 7)
    baton((x + 0.1, y - 0.42, 2.95), (x + 0.62, y - 0.72, 3.08), 0.06, 0.1, ors(), 14)
    drapeau(x, y, 4.35, 0.6, 0.42, toit_e())
    # Le camp : une tente en feuille, une table et sa carte, les flèches indicatrices
    toit_feuille(1.45, 0.35, 0.0, 0.62, 1.15)
    plaque(pose(1.38, -0.3, 0.02, 0, -0.45), ogive(0.44, 0.66), 0.05, noir())
    for u in (-0.3, 0.3):
        baton((1.05 + u, -1.0, 0), (1.05 + u * 0.8, -1.0, 0.36), 0.04, 0.035, e, 7)
    boite(pose(1.05, -1.0, 0.36), 0.85, 0.5, 0.06, c, 0.02)
    boite(pose(1.05, -1.02, 0.42, 0.1), 0.55, 0.34, 0.02, matiere('page', '#e7dcc0', '#f7efd8', 3), 0)
    boule(pose(1.3, -0.9, 0.48), 0.05, 0.05, 0.05, toit_e())
    baton((-1.65, -0.85, 0), (-1.65, -0.85, 1.0), 0.05, 0.04, e, 8)
    for z, s in ((0.84, 1), (0.6, -1)):
        plaque(pose(-1.65, -0.93, z), [(-0.24 * s, -0.07), (0.2 * s, -0.07), (0.34 * s, 0), (0.2 * s, 0.07), (-0.24 * s, 0.07)], 0.05, c)
    herbe_e(rng, 2.25, 28)
    return B.fini(**CADRES['relais'])
