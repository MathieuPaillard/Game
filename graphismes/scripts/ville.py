"""Le reste de la cité : la garnison, le quartier des héros, l'enceinte et la rivière. À l'échelle des bâtiments : 29 unités de la carte pour 1.

  blender -b --factory-startup -P scripts/ville.py -- garnison heros palissade muraille muraille2 riviere      (PIXELS, ECH)
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import batiments as B  # noqa: E402
from batiments import *  # noqa: E402,F403
from batiments import M, PI  # noqa: E402
from sol import roseaux  # noqa: E402

U = 29  # unités de la carte pour une unité du modèle
SIN = math.sin(math.radians(25))
PETIT = dict(taille=4.8, unites=4.8 / 6.4 * 150, sol_z=-0.3, aretes=False)


def petit_tertre(terre, graine):
    sol = matiere('terreB', '#7a6242', '#97805a', 2) if terre else matiere('herbe', '#4d6b30', '#6d8d3e', 1.3)
    butte(1.85, 0.26, sol, graine, 0.92)


def canadienne(x, y, rz, l, p, h, toile, bande):
    """Une tente à deux pans, ouverte devant."""
    m = pose(x, y, 0, rz)
    c = [(-l / 2, 0), (0, h), (l / 2, 0)]
    plaque(m @ pose(0, -p / 2, 0), c, p, toile, 0.03)
    for v in (-p / 2 - 0.02, p / 2 - 0.1):
        plaque(m @ pose(0, v, 0), [(-l / 2 - 0.03, 0), (-l / 2 + 0.13, 0), (0, h - 0.17), (l / 2 - 0.13, 0), (l / 2 + 0.03, 0), (0, h + 0.05)], 0.12, bande)
    plaque(m @ pose(0, -p / 2 - 0.035, 0), [(-l * 0.25, 0), (l * 0.25, 0), (0, h * 0.72)], 0.06, noir())
    for s in (-1, 1):  # les pans relevés de l'entrée
        plaque(m @ pose(0, -p / 2 - 0.06, 0), [(0, h * 0.74), (l * 0.25 * s, 0), (l * 0.36 * s, 0.02), (l * 0.3 * s, h * 0.3)], 0.05, bande)
    baton(m @ Vector((0, -p / 2 - 0.12, h + 0.01)), m @ Vector((0, p / 2 + 0.12, h + 0.01)), 0.04, 0.04, bois(), 7)
    boule(m @ pose(0, -p / 2 - 0.14, h + 0.01), 0.07, 0.07, 0.07, ors())


def garnison():
    rng = hasard(5)
    petit_tertre(True, 81)
    toile, bleuT = matiere('toileG', '#d8c8a0', '#efe2c0', 3), matiere('drap', '#20306e', '#2e479a', 3)
    canadienne(-0.72, 0.62, -0.28, 1.35, 1.35, 1.15, toile, bleuT)
    canadienne(0.85, 0.72, 0.3, 1.2, 1.25, 1.05, toile, bleuT)
    # Le feu, sa marmite
    for k in range(8):
        a = TAU * k / 8
        rocher(0.1 + 0.33 * math.cos(a), -0.5 + 0.33 * math.sin(a), 0.03, 0.1, 0.09, 0.12, pierres()[k % 3], k)
    with fin():
        for a in (0.3, 1.5, 2.6):
            buche((0.1 - 0.22 * math.cos(a), -0.5 - 0.22 * math.sin(a), 0.07), (0.1 + 0.22 * math.cos(a), -0.5 + 0.22 * math.sin(a), 0.1), 0.05, bois(), planche())
    flamme(0.1, -0.5, 0.06, 0.16, 0.48, matiere('feu', '#ff8a1f', '#ffc245', 3, lueur=2.2))
    flamme(0.11, -0.56, 0.06, 0.08, 0.28, matiere('feu2', '#ffe17a', '#fff3b8', 3, lueur=2.5))
    lampe(0.1, -0.7, 0.5, 14, (1, 0.6, 0.25))
    # Le râtelier : deux montants, des lances, un écu
    for x in (-1.45, -0.72):
        baton((x, -0.62, 0), (x, -0.62, 0.72), 0.045, 0.04, bois(), 7)
    baton((-1.52, -0.62, 0.6), (-0.65, -0.62, 0.6), 0.035, 0.035, bois(), 7)
    for i, x in enumerate((-1.3, -1.08, -0.87)):
        baton((x, -0.78, 0), (x + 0.03, -0.58, 1.12), 0.026, 0.026, planche(), 7)
        baton((x + 0.03, -0.58, 1.1), (x + 0.036, -0.54, 1.36), 0.065, 0.005, fer(), 6)
    bouclier(pose(1.28, -0.42, 0, 0.25, -0.15), 0, 0.33, 0.31, bleuT)
    baton((1.3, -0.25, 0), (1.3, -0.25, 0.6), 0.04, 0.04, bois(), 7)
    caisse(0.95, -0.85, 0, 0.3, 0.34)
    etendard(0.08, 0.95, 2.15, bleuT, 0.8, 0.5)
    with fin():
        touffes(rng, 1.7, 0, matiere('herbe2', '#6d8f3c', '#8dad4e', 2), 12, lambda x, y: x * x + y * y < 1.6)
    return fini(centre_z=0.85, angle=-8, **{k: v for k, v in PETIT.items()})


def heros():
    """Une statue dorée de chevalier sur son piédestal, entre les bannières et les vasques."""
    from troupes import K, Homme, casque

    rng = hasard(8)
    petit_tertre(False, 83)
    pp, bleuT = pierres(), matiere('drap', '#20306e', '#2e479a', 3)
    for r, z, h, m in ((1.28, 0, 0.13, pp[2]), (1.0, 0.13, 0.13, pp[0])):
        tour_de(pose(0, 0.1, z), [(r, 0), (r, h * 0.7), (r - 0.04, h)], m, n=40)
    tour_de(pose(0, 0.1, 0.26), [(0.52, 0), (0.52, 0.1), (0.42, 0.17), (0.42, 0.3), (0.52, 0.37), (0.52, 0.45)], pp[1], n=8, lisse=False)
    avant = set(bpy.context.scene.objects)
    k = K(0, 0.1, 0, 0.92)
    h = Homme(k, mains=((-0.42, -0.24, 0.78), (0.5, -0.1, 1.42)))
    h.cape(ors(), 0.46, 0.06)
    h.ceinture()
    k.tour((0, 0, 0.88), [(0.36, -0.06), (0.3, 0.08), (0.17, 0.16)], ors(), 24)
    casque(h, ors())
    k.baton((0.5, -0.1, 1.3), (0.52, -0.12, 1.62), 0.035, 0.035, ors(), 8)
    k.boite((0.505, -0.11, 1.52), (0.3, 0.07, 0.05), ors(), 0.01)
    k.boite((0.52, -0.12, 1.56), (0.11, 0.035, 0.66), ors(), 0.01)
    k.baton((0.52, -0.12, 2.22), (0.52, -0.12, 2.36), 0.055, 0.004, ors(), 4)
    ob = [o for o in bpy.context.scene.objects if o not in avant]
    dore = matiere('statue', '#c98a24', '#f6c64e', 2.2, rugosite=0.35, bas=0.6, haut=3)
    for o in ob:
        o.matrix_world = Matrix.Translation((0, 0, 0.7)) @ o.matrix_world
        o.data.materials.clear()
        o.data.materials.append(dore)
    # L'écu d'azur, au pied de la statue
    bouclier(pose(0, 0.1 - 0.42, 0), 0, 0.5, 0.15, bleuT)
    for s in (-1, 1):
        etendard(1.12 * s, 0.35, 2.0, bleuT, 0.95, 0.5)
        x, y = 0.95 * s, -0.78
        tour_de(pose(x, y, 0), [(0.16, 0), (0.08, 0.1), (0.07, 0.42), (0.24, 0.56), (0.24, 0.62), (0.18, 0.6)], fer(), n=18)
        flamme(x, y, 0.56, 0.14, 0.42, matiere('feu', '#ff8a1f', '#ffc245', 3, lueur=2.2), 0.05)
        flamme(x, y - 0.06, 0.56, 0.07, 0.24, matiere('feu2', '#ffe17a', '#fff3b8', 3, lueur=2.5))
        lampe(x, y - 0.15, 0.95, 8, (1, 0.6, 0.25))
    herbes(rng, 18, lambda x, y: x * x + y * y < 2.0, 1.75)
    return fini(centre_z=1.0, angle=0, **{k: v for k, v in PETIT.items()})


# --- L'enceinte : une ellipse de 300 sur 225 unités de la carte ---

RX, RY = 520 / U, 385 / U / SIN
ENCEINTE = dict(taille=40, centre_z=0.0, unites=40 / 6.4 * 150, sol_z=0.0, aretes=False)


def tour_ellipse(n, depart=0.0):
    """n points, à la même distance l'un de l'autre à l'écran, en partant de la droite."""
    def le_long(v):  # entre l'ellipse et le rectangle arrondi, comme CITY_WALL
        return math.copysign(abs(v) ** (2 / 2.3), v)

    fins = [(RX * le_long(math.cos(t)), RY * le_long(math.sin(t))) for t in [depart + TAU * i / 3600 for i in range(3601)]]
    d = [0]
    for (a, b), (c, e) in zip(fins, fins[1:]):
        d.append(d[-1] + math.hypot(c - a, (e - b) * SIN * 1.35))
    pts, j = [], 0
    for i in range(n):
        while d[j] < d[-1] * i / n:
            j += 1
        pts.append(fins[j])
    return pts


def pied_du_mur(rng, pts):
    with fin():
        h = matiere('herbe2', '#6d8f3c', '#8dad4e', 2)
        for x, y in pts:
            for s in (1.05, 0.955):
                if rng.random() < 0.6:
                    for _ in range(3):
                        a, b = x * s + rng.uniform(-0.2, 0.2), y * s + rng.uniform(-0.2, 0.2)
                        baton((a, b, 0), (a + rng.uniform(-0.08, 0.08), b, rng.uniform(0.16, 0.3)), 0.035, 0.004, h, 4)


def palissade():
    rng = hasard(3)
    pts = tour_ellipse(404)
    for x, y in pts:
        pieu(x, y, rng.uniform(0.62, 0.78), rng)
    for z in (0.28, 0.55):
        for (a, b), (c, d) in zip(pts, pts[1:] + pts[:1]):
            baton((a * 1.012, b * 1.007, z), (c * 1.012, d * 1.007, z), 0.045, 0.045, corde(), 5)
    pied_du_mur(rng, pts[::4])
    return ENCEINTE


def enceinte(h, r, ht, toit, ep):
    rng = hasard(6)
    k = 4  # des pans entre deux tours
    pts = tour_ellipse(22 * k)
    for i, (x0, y0) in enumerate(pts):
        x1, y1 = pts[(i + 1) % len(pts)]
        mur(x0, y0, x1, y1, h, rng, ep)
    for x, y in pts[::k]:
        tour_ronde(x, y, r, ht, rng, toit)
        if toit:
            drapeau(x, y, ht + toit + 0.3, 0.42, 0.18, matiere('orD', '#d99a2b', '#ffd35c', 3))
    pied_du_mur(rng, tour_ellipse(140))
    return ENCEINTE


def muraille():
    return enceinte(0.62, 0.46, 0.95, None, 0.36)


def muraille2():
    return enceinte(0.85, 0.54, 1.3, 0.85, 0.46)


# --- La rivière ---


def riviere():
    """Trois courbes, comme sur la carte (CITY_RIVER), prolongées au-delà de ses bords."""
    rng = hasard(9)
    courbes = [((-260, 1174), (-170, 1158), (-90, 1145), (0, 1130)), ((0, 1130), (330, 1075), (640, 1195), (900, 1150)), ((900, 1150), (1160, 1105), (1400, 1090), (1700, 1150)), ((1700, 1150), (1790, 1168), (1880, 1186), (1960, 1202))]
    pts = []
    for a, b, c, d in courbes:
        for i in range(60):
            t, u = i / 60, 1 - i / 60
            pts.append(tuple(u**3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t**3 * d[k] for k in (0, 1)))

    def ruban(l, z, mat, graine, bosse):
        s, f = [], []
        for i, (x, y) in enumerate(pts):
            (x0, y0), (x1, y1) = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
            q = math.hypot(x1 - x0, y1 - y0)
            nx, ny = -(y1 - y0) / q, (x1 - x0) / q
            for c in (-1, 1):
                e = c * l * (1 + bosse * noise.noise(Vector((x / 55, graine + c * 9, 0))) + bosse * 0.6 * noise.noise(Vector((x / 21, graine + c * 5, 4))))
                s.append(((x + nx * e - 850) / U, -(y + ny * e - 1131) / U / SIN, z))
        for i in range(len(pts) - 1):
            f.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
        maillage('ruban', s, f, mat)['sans_trait'] = z > 0
        return s

    ruban(30, 0.0, matiere('rive', '#6b5a38', '#8a774c', 2), 1, 0.16)
    eau = ruban(23, 0.03, matiere('eauR', '#17405a', '#1f5470', 0.5, rugosite=0.25), 1, 0.16)
    ruban(13, 0.04, matiere('eauC', '#1f5470', '#2c6a88', 0.6, rugosite=0.25), 5, 0.3)
    galets = [matiere('galet', '#6b7078', '#8e939a', 2), matiere('galet2', '#857c6c', '#a59b88', 2)]
    clair = matiere('reflet', '#5f9db4', '#86bfcd', 2)
    nenu, fleur = matiere('nenuphar', '#4c8a45', '#73b058', 3), matiere('fleur', '#e7b9cf', '#f8e3ec', 3)
    herbe = matiere('herbe2', '#6d8f3c', '#8dad4e', 2)
    for i in range(0, len(eau), 2):
        for c in (0, 1):
            x, y, _ = eau[i + c]
            dehors = 1 if c == 0 else -1  # la première rive est celle du haut
            dy = (1 if eau[i + c][1] > eau[i + 1 - c][1] else -1) * 0.35
            if rng.random() < 0.36:
                r = rng.uniform(0.13, 0.3)
                rocher(x + rng.uniform(-0.2, 0.2), y + dy * rng.uniform(0.2, 1.2), 0.0, r, r * 0.9, r * 0.8, galets[rng.randrange(2)], i)
            if rng.random() < 0.2:
                with fin():
                    roseaux(x, y + dy * 0.7, 6, rng, 0.8)
            if rng.random() < 0.55:
                with fin():
                    for _ in range(4):
                        a, b = x + rng.uniform(-0.25, 0.25), y + dy * rng.uniform(1.0, 2.6)
                        baton((a, b, 0), (a + rng.uniform(-0.08, 0.08), b, rng.uniform(0.18, 0.36)), 0.04, 0.004, herbe, 4)
    with fin():
        for i in range(6, len(eau) - 6, 7):
            (xa, ya, _), (xb, yb, _) = eau[i - i % 2], eau[i - i % 2 + 1]
            t = rng.uniform(0.22, 0.78)
            x, y = xa + (xb - xa) * t, ya + (yb - ya) * t
            if rng.random() < 0.55:
                boule(pose(x, y, 0.05), rng.uniform(0.3, 0.7), 0.07, 0.006, clair)
            elif rng.random() < 0.6:
                for _ in range(3):
                    a, b, r = x + rng.uniform(-0.4, 0.4), y + rng.uniform(-0.7, 0.7), rng.uniform(0.13, 0.21)
                    tour_de(pose(a, b, 0.045), [(r, 0), (r * 0.96, 0.02)], nenu, n=14)
                if rng.random() < 0.6:
                    boule(pose(a, b, 0.11), 0.08, 0.08, 0.07, fleur)
    return dict(taille=2160 / U, centre_z=0, unites=2160 / 186 * 150, sol_z=-0.01, aretes=False, bande=(0.43, 0.57))


if __name__ == '__main__':
    pixels, ech = int(os.environ.get('PIXELS', 600)), int(os.environ.get('ECH', 8))
    import traceback

    for nom in sys.argv[sys.argv.index('--') + 1 :]:
        vider()
        try:
            r = globals()[nom]()
            rendre(ombre_legere=True, chemin=os.path.abspath(os.path.join(M.SORTIE, 'cite', f'{nom}.png')), pixels=pixels, echantillons=ech, **r)
        except Exception:
            traceback.print_exc()
