"""Les douze autres bâtiments des orcs (mêmes cadres que ceux des humains)."""
from peuples import *  # noqa: F401,F403
from peuples import PI, TAU  # noqa: F401


def or_brut():
    return matiere('orBrut', '#e09c1f', '#ffd957', 4, rugosite=0.35, lueur=0.22)


def roc_o(k=0):
    return matiere(f'rocO{k}', *(('#57504f', '#7d736d'), ('#6e6560', '#968a80'))[k], 2, bas=-0.4, haut=2.2)


def mana_mat(f=0.7):
    return matiere(f'mana{f}', '#7a3fd8', '#b77cff', 2.5, lueur=f, rugosite=0.25)


def hutte(x, y, rx, ry, h, ht, rng, porte_=True, toit=None, n=10, crane_=0.2, defenses=True):
    """Des troncs debout en ovale, un toit de peaux, une porte noire entre deux défenses."""
    t = tronc()
    k = round(TAU * (rx + ry) / 2 / 0.29)
    for i in range(k):
        a = TAU * i / k
        baton((x + rx * math.cos(a), y + ry * math.sin(a), 0), (x + 0.96 * rx * math.cos(a), y + 0.96 * ry * math.sin(a), h), 0.14, 0.13, t, 8)
    avant = len(bpy.context.scene.objects)
    cuir_tendu(0, 0, 0, 1.0, ht, rng, n, toit)
    for o in list(bpy.context.scene.objects)[avant:]:
        o.matrix_world = pose(x, y, h - 0.1) @ Matrix.Diagonal((rx * 1.34, ry * 1.34, 1, 1)) @ o.matrix_world
    f = y - ry - 0.12
    if porte_:
        plaque(pose(x, f + 0.02, 0), [(-0.33, 0), (0.33, 0), (0.28, h * 0.9), (-0.28, h * 0.9)], 0.1, noir())
        if defenses:
            for s in (-1, 1):
                defense(x + 0.45 * s, f - 0.06, 0, -s, h * 1.15, r=0.1)
    if crane_:
        crane_o(x, f - 0.12 - 0.2 * ry, h + 0.22, crane_)
    return f


def rondin_o(x, y, z, l, r, rz=0.0):
    c, s = math.cos(rz) * l / 2, math.sin(rz) * l / 2
    baton((x - c, y - s, z), (x + c, y + s, z), r, r, tronc(), 14)
    for q in (-1, 1):
        baton((x + c * q * 0.99, y + s * q * 0.99, z), (x + c * q * 1.015, y + s * q * 1.015, z), r * 0.84, r * 0.84, matiere('pointe', '#a87a48', '#cda069', 5), 14)


def torche(x, y, h=0.9, mat=None):
    baton((x, y, 0), (x, y, h), 0.05, 0.045, tronc(), 7)
    tour_de(pose(x, y, h - 0.06), [(0.06, 0), (0.12, 0.1), (0.1, 0.12)], fer(), n=10)
    flamme(x, y, h + 0.03, 0.12, 0.36, mat or braise())


def scierie_orc():
    """Le Fendoir : une hache énorme entre deux troncs, qu'on lâche sur le bois."""
    rng = hasard(5)
    tertre_o(13)
    t = tronc()
    X, Y = -0.55, 0.55
    for s in (-1, 1):
        baton((X + 0.85 * s, Y, 0), (X + 0.72 * s, Y, 2.55), 0.17, 0.14, t, 10)
        baton((X + 1.15 * s, Y + 0.75, 0), (X + 0.76 * s, Y + 0.05, 1.7), 0.08, 0.07, t, 8)
        defense(X + 0.74 * s, Y, 2.45, -s, 0.65, r=0.11)
    baton((X - 1.0, Y, 2.42), (X + 1.0, Y, 2.42), 0.14, 0.14, t, 10)
    crane_o(X, Y - 0.16, 2.5, 0.22)
    # Le fer, géant, et ses cordes
    m = pose(X, Y - 0.05, 1.05)
    plaque(m, [(-0.3, 0.75), (-0.42, 0.45), (-0.66, 0.15), (-0.45, 0.03), (0, -0.04), (0.45, 0.03), (0.66, 0.15), (0.42, 0.45), (0.3, 0.75)], 0.12, fer(), 0.02)
    plaque(m @ pose(0, -0.05, 0), [(-0.64, 0.14), (-0.45, 0.02), (0, -0.05), (0.45, 0.02), (0.64, 0.14), (0.45, 0.13), (0, 0.06), (-0.45, 0.13)], 0.06, matiere('tranchant', '#c9d2da', '#f2f6f9', 3, rugosite=0.3), 0)
    boite(pose(X, Y - 0.05, 1.72), 0.85, 0.24, 0.2, t, 0.03)
    for s in (-1, 1):
        baton((X + 0.28 * s, Y - 0.05, 1.85), (X + 0.28 * s, Y - 0.05, 2.4), 0.03, 0.03, corde(), 6)
    # Le billot, et le tronc fendu en deux
    rondin_o(X, Y - 0.15, 0.24, 1.35, 0.24, 0.0)
    for s in (-1, 1):
        rondin_o(X + 0.32 * s, Y - 0.2, 0.62, 0.55, 0.19, 0.0)
    # Le tas de rondins, les bûches, l'abri de peaux
    for dy, z, n in ((0, 0.24, 3), (0, 0.64, 2), (0, 1.03, 1)):
        for k in range(n):
            rondin_o(1.45, 0.95 - 0.47 * (k + 0.5 * (3 - n)), z, 1.15, 0.235, 0.0)
    for k in range(9):
        a, q = 2.4 * k, 0.12 + 0.05 * k
        rondin_o(0.75 + q * math.cos(a), -1.15 + 0.6 * q * math.sin(a), 0.08 + 0.1 * (k % 3 == 0), 0.42, 0.085, a)
    tour_de(pose(-1.5, -0.85, 0), [(0.27, 0), (0.25, 0.32)], t, n=14)
    hache(pose(-1.42, -0.86, 1.22, 0.3, 0, 2.75), 0.95, fer(), matiere('pointe', '#a87a48', '#cda069', 5))
    fanion(-1.95, 0.25, 1.5, 0, 0.36, 0.7)
    for x, y, a in ((-0.5, -0.75, 0.4), (-0.75, -1.3, 1.2), (0.05, -1.6, 2.2)):
        boite(pose(x, y, 0.01, a), 0.2, 0.08, 0.04, matiere('pointe', '#a87a48', '#cda069', 5), 0.01)
    herbe_o(rng, 2.25, 18)
    return B.fini(**CADRES['scierie'])


def carriere_orc():
    """Le Casse-cailloux : un bloc suspendu qu'on laisse tomber sur la roche."""
    rng = hasard(9)
    tertre_o(37)
    t = tronc()
    for x, y, z, a, b, c, k, g in ((-1.05, 1.05, 0.5, 0.95, 0.7, 1.15, 0, 1), (-1.6, 0.5, 0.25, 0.6, 0.55, 0.7, 1, 2), (-0.3, 1.25, 0.35, 0.75, 0.55, 0.85, 1, 3), (-0.95, 0.35, 0.15, 0.55, 0.45, 0.45, 0, 4)):
        rocher(x, y, z, a, b, c, roc_o(k), g)
    # Le trépied et la masse : un rocher cerclé de fer
    X, Y = 0.75, 0.45
    som = (X, Y, 2.6)
    for a in (-2.6, -0.5, 1.5):
        baton((X + 1.0 * math.cos(a), Y + 0.8 * math.sin(a), 0), (X - 0.12 * math.cos(a), Y - 0.1 * math.sin(a), 2.85), 0.11, 0.07, t, 9)
    boule(pose(*som), 0.16, 0.16, 0.13, corde())
    baton(som, (X, Y, 1.85), 0.04, 0.04, corde(), 7)
    rocher(X, Y, 1.5, 0.48, 0.45, 0.42, roc_o(0), 9)
    for rx in (0, PI / 2):
        tour_de(pose(X, Y, 1.5, 0.3, rx), [(0.44, -0.05), (0.49, -0.05), (0.49, 0.05), (0.44, 0.05), (0.44, -0.05)], fer(), n=24)
    for k in range(6):
        a = TAU * k / 6
        baton((X + 0.36 * math.cos(a), Y + 0.34 * math.sin(a), 1.25), (X + 0.52 * math.cos(a), Y + 0.5 * math.sin(a), 0.98), 0.07, 0.01, fer(), 6)
    # Ce qui reste de la roche, dessous, et le tas de moellons
    for k in range(15):
        a, q = 2.4 * k, 0.13 * math.sqrt(k)
        rocher(X + q * 1.5 * math.cos(a), Y - 0.1 + q * math.sin(a), 0.12, 0.17, 0.15, 0.15, roc_o(k % 2), k)
    for k in range(16):
        a, q = 2.4 * k, 0.12 * math.sqrt(k)
        rocher(1.35 + q * 1.3 * math.cos(a), -1.0 + 0.8 * q * math.sin(a), 0.14 + 0.28 * max(0, 1 - q / 0.36), 0.17, 0.15, 0.15, roc_o((k + 1) % 2), k + 20)
    # Une hotte d'osier, des masses de pierre, un crâne
    tour_de(pose(-0.35, -1.05, 0), [(0.2, 0), (0.3, 0.42), (0.33, 0.44), (0.24, 0.42)], matiere('osier', '#a8834e', '#d2ad72', 6), n=18)
    for k in range(7):
        a = TAU * k / 6
        q = 0.15 if k < 6 else 0
        rocher(-0.35 + q * math.cos(a), -1.05 + q * math.sin(a), 0.47 + 0.08 * (k == 6), 0.12, 0.11, 0.11, roc_o(k % 2), k)
    for x, a in ((-1.35, 0.2), (-1.7, -0.1)):
        m = pose(x, -0.95, 0, 0, 0, a)
        baton(m @ Vector((0, 0, 0)), m @ Vector((0, 0, 0.95)), 0.045, 0.04, matiere('pointe', '#a87a48', '#cda069', 5), 7)
        boite(m @ pose(0, 0, 0.82), 0.48, 0.26, 0.26, roc_o(1), 0.05)
        for d in (-0.06, 0.06):
            boite(m @ pose(d, 0, 0.81), 0.04, 0.28, 0.28, corde(), 0)
    crane_o(-0.95, 0.0, 0.72, 0.17)
    fanion(1.9, 0.35, 1.4, 0, 0.34, 0.65)
    herbe_o(rng, 2.25, 16)
    return B.fini(**CADRES['carriere'])


def mine_orc():
    """Le Trou à or : on creuse droit vers le bas, et on remonte tout à la corde."""
    rng = hasard(6)
    tertre_o(41)
    t, fl = tronc(), or_brut()
    X, Y = -0.5, 0.35
    # Le trou, sa margelle de roches et de pépites
    tour_de(pose(X, Y, 0), [(1.1, 0), (1.05, 0.14), (0.85, 0.2), (0.78, 0.12)], matiere('terreF', '#4a3526', '#6a4d36', 2), n=36)
    tour_de(pose(X, Y, 0.1), [(0.8, 0), (0.8, 0.03)], noir(), n=36)
    for k in range(18):
        a = TAU * k / 18
        r = rng.uniform(0.15, 0.24)
        or_ = k % 5 == 2
        rocher(X + 1.05 * math.cos(a), Y + 0.98 * math.sin(a), 0.14, r, r, r * (1.5 if 0.4 < a < 2.8 else 0.8), fl if or_ else roc_o(k % 2), k)
    for x, y, z, r, k in ((-1.45, 1.3, 0.35, 0.5, 0), (-0.55, 1.6, 0.4, 0.55, 1), (0.4, 1.35, 0.3, 0.45, 0)):
        rocher(x, y, z, r, r * 0.8, r * 1.3, roc_o(k), x)
    for x, y, z in ((-1.3, 0.95, 0.75), (-0.5, 1.2, 0.85), (0.35, 1.02, 0.55)):
        rocher(x, y, z, 0.15, 0.11, 0.13, fl, x * 5)
    # Le treuil : deux fourches, un rondin, un baquet plein d'or
    for s in (-1, 1):
        baton((X + 1.15 * s, Y - 0.1, 0), (X + 0.98 * s, Y, 2.0), 0.12, 0.1, t, 9)
        baton((X + 0.98 * s, Y, 1.9), (X + 0.98 * s, Y - 0.18, 2.3), 0.07, 0.04, t, 7)
        baton((X + 0.98 * s, Y, 1.9), (X + 0.98 * s, Y + 0.18, 2.3), 0.07, 0.04, t, 7)
    baton((X - 1.25, Y, 2.05), (X + 1.25, Y, 2.05), 0.1, 0.1, matiere('pointe', '#a87a48', '#cda069', 5), 10)
    for k in range(7):
        tour_de(pose(X - 0.2 + 0.065 * k, Y, 2.05, 0, 0, PI / 2), [(0.1, -0.03), (0.15, -0.03), (0.15, 0.03), (0.1, 0.03)], corde(), n=14)
    baton((X + 1.25, Y, 2.05), (X + 1.3, Y - 0.1, 1.75), 0.035, 0.035, fer(), 6)
    baton((X, Y - 0.12, 2.0), (X, Y - 0.12, 1.3), 0.028, 0.028, corde(), 6)
    tour_de(pose(X, Y - 0.12, 0.72), [(0.24, 0), (0.33, 0.42), (0.28, 0.4)], t, n=16)
    tour_de(pose(X, Y - 0.12, 0.88), [(0.3, 0), (0.3, 0.07)], fer(), n=16)
    for s in (-1, 1):
        baton((X + 0.3 * s, Y - 0.12, 1.12), (X, Y - 0.12, 1.42), 0.02, 0.02, corde(), 5)
    for k in range(9):
        a = TAU * k / 6
        q = 0.18 if k < 6 else 0.06
        rocher(X + q * math.cos(a), Y - 0.12 + q * math.sin(a), 1.16 + 0.1 * (k >= 6), 0.12, 0.11, 0.11, fl, k)
    for s in (-1, 1):  # l'échelle qui sort du trou
        baton((X + 0.35 + 0.13 * s, Y - 0.55, 0), (X + 0.45 + 0.13 * s, Y - 0.8, 0.75), 0.035, 0.03, t, 6)
    for k in range(3):
        baton((X + 0.24 + 0.03 * k, Y - 0.6 - 0.07 * k, 0.18 + 0.2 * k), (X + 0.5 + 0.03 * k, Y - 0.6 - 0.07 * k, 0.18 + 0.2 * k), 0.025, 0.025, t, 6)
    # Le tas d'or, gardé par un crâne
    for k in range(24):
        a, q = 2.4 * k, 0.11 * math.sqrt(k)
        r = rng.uniform(0.1, 0.16)
        rocher(1.3 + q * 1.2 * math.cos(a), -0.75 + 0.8 * q * math.sin(a), 0.08 + 0.42 * max(0, 1 - q / 0.5), r, r, r, fl, k)
    crane_o(1.3, -1.28, 0.2, 0.19)
    m = pose(-1.35, -1.05, 0, 0, 0, 0.3)
    baton(m @ Vector((0, 0, 0)), m @ Vector((0, 0, 0.9)), 0.04, 0.035, matiere('pointe', '#a87a48', '#cda069', 5), 7)
    courbe([m @ Vector((-0.38, 0, 0.72)), m @ Vector((0, 0, 0.88)), m @ Vector((0.38, 0, 0.72))], 0.05, 0.03, osO(), 7)
    fanion(1.75, 0.5, 1.5, 0, 0.36, 0.7)
    torche(0.55, -1.2, 0.75)
    herbe_o(rng, 2.25, 14)
    return B.fini(**CADRES['mine'])


def chaudron(x, y, z, r, liquide, mat=None):
    f = mat or matiere('ferNoir', '#3a3c48', '#585b68', 3, rugosite=0.5)
    tour_de(pose(x, y, z), [(0.05, 0), (r * 0.62, r * 0.1), (r * 0.98, r * 0.5), (r * 0.94, r * 0.95), (r * 0.82, r * 1.08), (r * 1.0, r * 1.18), (r * 0.98, r * 1.25), (r * 0.78, r * 1.15)], f, n=36)
    tour_de(pose(x, y, z + r * 1.15), [(r * 0.84, 0), (r * 0.84, 0.03)], liquide, n=32)
    for s in (-1, 1):
        tour_de(pose(x + r * 1.0 * s, y, z + r * 0.72, 0, 0, 0) @ pose(0, 0, 0, 0, 0, PI / 2), [(r * 0.12, -0.03), (r * 0.18, -0.03), (r * 0.18, 0.03), (r * 0.12, 0.03), (r * 0.12, -0.03)], f, n=14)


def puits_orc():
    """Le Chaudron de mana : ils font bouillir la magie, comme le reste."""
    rng = hasard(12)
    tertre_o(45)
    mn, t = mana_mat(), tronc()
    onde = matiere('onde', '#d6b2ff', '#f2e4ff', 3, lueur=0.7)
    x, y = 0, 0.2
    # Le foyer de mana, sous la marmite
    for k in range(13):
        a = TAU * k / 13
        rocher(x + 1.1 * math.cos(a), y + 1.0 * math.sin(a), 0.12, 0.24, 0.22, 0.24, roc_o(k % 2), k)
    for k in range(8):
        a = TAU * k / 8 + 0.2
        flamme(x + 0.62 * math.cos(a), y + 0.58 * math.sin(a), 0.03, 0.17, 0.6, mana_mat(1.3))
    chaudron(x, y, 0.42, 1.0, mn)
    for r in (0.35, 0.58):
        tour_de(pose(x, y, 1.602), [(r, 0), (r, 0.012), (r - 0.05, 0.012), (r - 0.05, 0)], onde, n=32)
    for u, v, w, r in ((-0.35, -0.2, 1.62, 0.13), (0.3, 0.1, 1.64, 0.16), (0.1, -0.35, 1.6, 0.1), (-0.15, 0.2, 1.95, 0.1), (0.4, 0.0, 2.15, 0.08), (0.0, 0.0, 2.35, 0.07)):
        boule(pose(x + u, y + v, w), r, r, r, onde)
    # Les défenses géantes qui la tiennent, et le crâne sur la panse
    for a in (-2.55, -0.6, 0.55, 2.6):
        c, s = math.cos(a), math.sin(a)
        courbe([(x + 1.5 * c, y + 1.35 * s, -0.05), (x + 1.55 * c, y + 1.4 * s, 0.7), (x + 1.25 * c, y + 1.15 * s, 1.5), (x + 0.75 * c, y + 0.7 * s, 2.25)], 0.2, 0.02, osO(), 11)
    crane_o(x, y - 1.02, 1.0, 0.26)
    cr = [matiere('cr1', '#6d35c8', '#a566f2', 2.5, lueur=0.25, rugosite=0.3, bas=-0.3, haut=1.4), matiere('cr2', '#8f58e6', '#cfa4ff', 2.5, lueur=0.35, rugosite=0.3, bas=-0.3, haut=1.4)]
    for px, py, h, r, ry in ((-1.9, -0.45, 0.6, 0.14, -0.3), (1.9, -0.5, 0.7, 0.15, 0.25), (1.65, -0.85, 0.4, 0.11, 0.4)):
        cristal(px, py, -0.03, h, r, cr[int(h * 10) % 2], 0, ry, px)
    # La louche, appuyée au bord
    baton((x + 0.35, y - 0.35, 1.5), (x + 1.0, y - 0.95, 2.35), 0.05, 0.04, t, 8)
    for a, b in ((-0.9, -1.45), (-0.65, -1.5)):
        boule(pose(a, b, 0.1), 0.11, 0.11, 0.11, matiere('champV', '#7a4fb0', '#b690e6', 4))
    lampe(x, y - 0.6, 2.0, 40, (0.62, 0.3, 1))
    lampe(x, y - 1.3, 0.4, 10, (0.62, 0.3, 1))
    herbe_o(rng, 2.25, 16, lambda px, py: abs(px) < 0.5)
    return B.fini(**CADRES['puits'])


def peau_peinte(m, l, h, dessin):
    """Une peau tendue dans un cadre, peinte d'une scène de chasse."""
    t = tronc()
    for s in (-1, 1):
        baton(m @ Vector((l / 2 * s, 0, -0.15)), m @ Vector((l / 2 * s, 0, h + 0.12)), 0.045, 0.04, t, 7)
    for z in (0.0, h):
        baton(m @ Vector((-l / 2 - 0.1, 0, z)), m @ Vector((l / 2 + 0.1, 0, z)), 0.04, 0.04, t, 7)
    plaque(m @ pose(0, -0.01, 0), [(-l * 0.4, 0.06), (-l * 0.1, 0.1), (l * 0.2, 0.05), (l * 0.42, 0.1), (l * 0.38, h * 0.5), (l * 0.42, h - 0.07), (0, h - 0.11), (-l * 0.42, h - 0.06), (-l * 0.37, h * 0.5)], 0.03, matiere('peauC', '#b98d5c', '#dbb584', 3))
    for s0 in (-1, 1):
        for z in (0.12, h * 0.5, h - 0.12):
            baton(m @ Vector((l / 2 * s0, -0.01, z)), m @ Vector((l * 0.4 * s0, -0.02, z)), 0.012, 0.012, corde(), 4)
    r = rouge_o()
    for a, b in dessin:
        baton(m @ Vector((a[0] * l, -0.04, a[1] * h)), m @ Vector((b[0] * l, -0.04, b[1] * h)), 0.022, 0.022, r, 5)


BETE = [((-0.25, 0.55), (0.1, 0.6)), ((-0.22, 0.55), (-0.25, 0.3)), ((-0.1, 0.56), (-0.1, 0.32)), ((0.08, 0.6), (0.06, 0.34)), ((0.1, 0.6), (0.25, 0.75)), ((0.22, 0.73), (0.2, 0.88)), ((0.22, 0.73), (0.32, 0.86))]
SOLEIL = [((0, 0.5), (0.2, 0.5)), ((0, 0.5), (-0.2, 0.5)), ((0, 0.5), (0, 0.78)), ((0, 0.5), (0, 0.24)), ((0, 0.5), (0.14, 0.7)), ((0, 0.5), (-0.14, 0.7)), ((0, 0.5), (0.14, 0.3)), ((0, 0.5), (-0.14, 0.3))]


def academie_orc():
    """La Hutte des anciens : le savoir y est peint sur des peaux, et gardé par un crâne énorme."""
    rng = hasard(8)
    tertre_o(17)
    t = tronc()
    hutte(0, 0.85, 1.45, 1.0, 1.25, 1.55, rng, n=12, crane_=0)
    # Le crâne de mammouth, au-dessus de la porte
    x, y = 0, -0.42
    boule(pose(x, y + 0.05, 1.62), 0.46, 0.36, 0.42, osO())
    boite(pose(x, y - 0.18, 1.18), 0.34, 0.26, 0.42, osO(), 0.08)
    for s in (-1, 1):
        boule(pose(x + 0.2 * s, y - 0.3, 1.58), 0.12, 0.08, 0.13, noir())
        courbe([(x + 0.22 * s, y - 0.2, 1.25), (x + 0.62 * s, y - 0.5, 0.95), (x + 1.0 * s, y - 0.65, 1.15), (x + 1.08 * s, y - 0.62, 1.6)], 0.11, 0.015, osO(), 10)
    for s in (-1, 1):  # les lanières et leurs plumes
        for k in range(3):
            u = (0.72 + 0.22 * k) * s
            baton((u, 0.02 + 0.1 * k, 1.3), (u, -0.05 + 0.1 * k, 0.85), 0.012, 0.012, corde(), 4)
            plaque(pose(u, -0.06 + 0.1 * k, 0.6), [(0, 0), (0.05, 0.1), (0.04, 0.27), (0, 0.3), (-0.04, 0.27), (-0.05, 0.1)], 0.02, rouge_o() if k % 2 else osO())
    peau_peinte(pose(-1.55, -0.75, 0.2, 0.3), 0.85, 0.85, BETE)
    peau_peinte(pose(1.55, -0.75, 0.2, -0.25), 0.8, 0.8, SOLEIL)
    # Le cercle d'écoute : un feu, des sièges de rondins
    feu(0.05, -1.25, 0.24)
    for a in (-2.75, -1.95, -1.15, -0.4):
        px, py = 0.05 + 0.75 * math.cos(a), -1.2 + 0.55 * math.sin(a)
        tour_de(pose(px, py, 0), [(0.15, 0), (0.14, 0.22)], t, n=12)
        tour_de(pose(px, py, 0.215), [(0.13, 0), (0.13, 0.02)], matiere('pointe', '#a87a48', '#cda069', 5), n=12)
    for px, py, h in ((-1.95, 0.35, 1.5), (1.95, 0.35, 1.5)):
        baton((px, py, 0), (px, py, h), 0.07, 0.055, t, 8)
        crane_o(px, py - 0.03, h + 0.1, 0.15)
    herbe_o(rng, 2.25, 16, lambda px, py: abs(px) < 1 and py < 0)
    return B.fini(**CADRES['academie'])


def visage(x, y, z, r, h, teinte, crocs=True):
    """Un étage de totem : un visage taillé dans le tronc."""
    m = matiere(*teinte)
    tour_de(pose(x, y, z), [(r * 0.94, 0), (r, 0.06), (r, h - 0.06), (r * 0.94, h)], m, n=20)
    boite(pose(x, y - r * 0.92, z + h * 0.66), r * 1.45, r * 0.34, h * 0.13, tronc(), 0.03)
    for s in (-1, 1):
        boule(pose(x + r * 0.4 * s, y - r * 0.95, z + h * 0.54), r * 0.21, r * 0.12, h * 0.1, mana_mat(1.3))
    boite(pose(x, y - r * 0.98, z + h * 0.36), r * 0.3, r * 0.34, h * 0.26, tronc(), 0.03)
    boite(pose(x, y - r * 0.93, z + h * 0.13), r * 1.05, r * 0.16, h * 0.15, noir(), 0.01)
    if crocs:
        for s in (-1, 1):
            courbe([(x + r * 0.42 * s, y - r * 1.0, z + h * 0.15), (x + r * 0.52 * s, y - r * 1.14, z + h * 0.24), (x + r * 0.46 * s, y - r * 1.14, z + h * 0.42)], r * 0.11, 0.01, osO(), 7)


def tour_mages_orc():
    """Le Totem des esprits : trois visages empilés, et un feu violet au sommet."""
    rng = hasard(21)
    tertre_o(23)
    x, y = 0, 0.45
    for k in range(11):
        a = TAU * k / 11
        rocher(x + 1.0 * math.cos(a), y + 0.9 * math.sin(a), 0.14, 0.27, 0.25, 0.25, roc_o(k % 2), k)
    tour_de(pose(x, y, 0), [(0.95, 0), (0.85, 0.28)], roc_o(1), n=14, lisse=False)
    visage(x, y, 0.25, 0.68, 1.15, ('tot1', '#7b2420', '#a93a2e', 3))
    visage(x, y, 1.4, 0.6, 1.05, ('tot2', '#6b4a30', '#94693f', 3))
    visage(x, y, 2.45, 0.54, 1.0, ('tot3', '#4f2f86', '#7a52c0', 3))
    for z, r in ((1.38, 0.68), (2.43, 0.6)):
        tour_de(pose(x, y, z), [(r + 0.02, -0.06), (r + 0.06, 0), (r + 0.02, 0.06)], corde(), n=28)
    # Les ailes du deuxième, les cornes du troisième, les bras du premier
    for s in (-1, 1):
        plaque(pose(x + 0.5 * s, y, 1.75), [(0, 0), (0.5 * s, 0.05), (1.05 * s, 0.45), (0.95 * s, 0.1), (1.0 * s, -0.1), (0.75 * s, -0.1), (0.72 * s, -0.3), (0.45 * s, -0.22), (0, -0.28)], 0.12, rouge_o(), 0.02)
        courbe([(x + 0.4 * s, y, 3.2), (x + 0.85 * s, y, 3.3), (x + 1.02 * s, y, 3.75), (x + 0.8 * s, y, 4.15)], 0.15, 0.015, osO(), 10)
    chaudron(x, y, 3.4, 0.42, mana_mat(1.3))
    flamme(x, y, 3.85, 0.32, 0.95, mana_mat(1.3))
    flamme(x - 0.15, y - 0.12, 3.85, 0.17, 0.55, matiere('onde', '#d6b2ff', '#f2e4ff', 3, lueur=0.7))
    lampe(x, y - 0.8, 4.2, 14, (0.62, 0.3, 1))
    for a, z, r in ((-2.5, 1.0, 0.1), (-0.5, 1.25, 0.1), (-2.8, 2.7, 0.08), (-0.3, 2.85, 0.09)):  # les feux follets
        px, py = x + 1.35 * math.cos(a), y + 1.0 * math.sin(a)
        flamme(px, py, z, r, r * 3.6, mana_mat(1.3))
    # Les offrandes
    for s in (-1, 1):
        torche(1.05 * s, -0.95, 0.75, mana_mat(1.3))
    crane(-0.35, -0.85, 0.16, 0.15, osO(), noir(), 0.2)
    crane(0.4, -0.95, 0.14, 0.13, osO(), noir(), -0.3)
    tour_de(pose(0.02, -1.0, 0), [(0.1, 0), (0.2, 0.1), (0.18, 0.1)], roc_o(1), n=14)
    for k in range(4):
        boule(pose(0.02 + 0.08 * math.cos(2 * k), -1.0 + 0.07 * math.sin(2 * k), 0.13), 0.06, 0.06, 0.06, matiere('viande', '#8a3d22', '#b8622f', 4))
    herbe_o(rng, 2.25, 18, lambda px, py: abs(px) < 0.6 and py < 0)
    return B.fini(**CADRES['tour_mages'])


def cage_guet(x, y, h, rng):
    """Une tour de guet sur quatre perches."""
    t = tronc()
    for a in (-1, 1):
        for b in (-1, 1):
            baton((x + 0.4 * a, y + 0.36 * b, 0), (x + 0.3 * a, y + 0.27 * b, h), 0.1, 0.09, t, 8)
    for z in (0.5, 1.05):
        baton((x - 0.38, y - 0.35, z), (x + 0.36, y - 0.32, z + 0.32), 0.05, 0.05, t, 6)
    boite(pose(x, y, h - 0.06), 1.0, 0.92, 0.11, t, 0.02)
    for k in range(5):
        w = -0.44 + 0.22 * k
        baton((x + w, y - 0.45, h), (x + w, y - 0.5, h + 0.36), 0.07, 0.02, matiere('pointe', '#a87a48', '#cda069', 5), 7)
        baton((x + 0.47, y + w * 0.9, h), (x + 0.52, y + w * 0.9, h + 0.36), 0.07, 0.02, matiere('pointe', '#a87a48', '#cda069', 5), 7)
    for a in (-1, 1):
        for b in (-1, 1):
            baton((x + 0.34 * a, y + 0.3 * b, h), (x + 0.32 * a, y + 0.28 * b, h + 0.72), 0.055, 0.05, t, 7)
    cuir_tendu(x, y, h + 0.66, 0.68, 0.68, rng, 7)


def remparts_orc():
    """La Palissade d'os : des troncs taillés, des côtes géantes, une gueule pour porte."""
    rng = hasard(14)
    tertre_o(29)
    t = tronc()
    for s in (-1, 1):
        p = [(1.35 * s, 0.35), (2.15 * s, 0.5)]
        pieux(p if s > 0 else p[::-1], 1.15, rng, 0.14, 0.25)
        cage_guet(0.98 * s, 0.3, 1.5, rng)
        for k in range(3):  # les côtes, en avant du mur
            x = (1.42 + 0.3 * k) * s
            courbe([(x, 0.05, 0), (x + 0.05 * s, -0.25, 0.4), (x + 0.03 * s, -0.5, 0.85), (x, -0.5, 1.2)], 0.085, 0.012, osO(), 8)
        fanion(0.98 * s, -0.28, 1.35, 0, 0.4, 0.75)
    # La gueule : mâchoire et crocs autour de la porte
    plaque(pose(0, 0.25, 0), [(-0.56, 0), (0.56, 0), (0.56, 1.5), (-0.56, 1.5)], 0.2, noir())
    for s in (-1, 1):
        baton((0.58 * s, 0.1, 0), (0.55 * s, 0.1, 1.75), 0.14, 0.13, t, 9)
        defense(0.5 * s, -0.15, 0, -s, 1.0, r=0.13)
    baton((-0.75, 0.08, 1.62), (0.75, 0.08, 1.62), 0.14, 0.14, t, 9)
    for k in range(5):
        u = -0.36 + 0.18 * k
        baton((u, 0.02, 1.55), (u, -0.02, 1.12), 0.075, 0.008, osO(), 7)
    for k in range(4):
        u = -0.28 + 0.187 * k
        baton((u, 0.08, 0), (u, 0.08, 0.95 - 0.12 * (k % 2)), 0.055, 0.05, matiere('pointe', '#a87a48', '#cda069', 5), 7)
    boule(pose(0, 0.0, 1.98), 0.42, 0.32, 0.34, osO())
    for s in (-1, 1):
        boule(pose(0.18 * s, -0.28, 2.0), 0.11, 0.08, 0.11, braise(1.8))
        courbe([(0.34 * s, 0.0, 2.1), (0.7 * s, -0.02, 2.2), (0.85 * s, -0.02, 2.62)], 0.12, 0.012, osO(), 9)
    for s in (-1, 1):
        for k in range(2):
            x = s * (0.95 + 0.45 * k)
            baton((x, -0.75, 0), (x + 0.03, -1.25, 0.5), 0.075, 0.01, matiere('pointe', '#a87a48', '#cda069', 5), 8)
    torche(-0.62, -0.95, 0.7)
    torche(0.62, -0.95, 0.7)
    crane(1.45, -1.5, 0.14, 0.14, osO(), noir(), -0.3)
    plaque(pose(0, 0, 0.012, 0, PI / 2), [(-0.42, 0.1), (0.42, 0.1), (0.5, 1.2), (0.62, 1.95), (-0.4, 2.0), (-0.38, 1.2)], 0.02, matiere('terre', '#8a7048', '#a88a5c', 2))
    herbe_o(rng, 2.25, 22, lambda x, y: abs(x) < 0.7 and y < 0)
    return B.fini(**CADRES['remparts'])


def aire_orc():
    """Le Perchoir du dragon : une tour de troncs et d'os, une charogne au pied."""
    rng = hasard(33)
    tertre_o(51)
    t = tronc()
    x, y = 0.05, 0.6
    for a in (-2.4, -0.75, 0.75, 2.4):
        c, s = math.cos(a), math.sin(a)
        baton((x + 1.25 * c, y + 1.0 * s, 0), (x + 0.68 * c, y + 0.6 * s, 1.95), 0.17, 0.14, t, 10)
    for z, q in ((0.65, 1.06), (1.3, 0.87)):
        for s in (-1, 1):
            baton((x - 0.92 * q - 0.15, y + 0.68 * q * s, z), (x + 0.92 * q + 0.15, y + 0.68 * q * s, z), 0.085, 0.085, t, 8)
            baton((x + 0.92 * q * s, y - 0.68 * q - 0.12, z), (x + 0.92 * q * s, y + 0.68 * q + 0.12, z), 0.085, 0.085, t, 8)
    for s in (-1, 1):
        baton((x - 0.95 * s, y - 0.72, 0.65), (x + 0.75 * s, y - 0.58, 1.35), 0.06, 0.06, t, 7)
    tour_de(pose(x, y, 1.78), [(0.95, 0), (0.95, 0.12)], t, n=14, lisse=False)
    # Le nid : de la paille, des pieux tournés vers le dehors, des côtes dressées derrière
    N = Vector((0.05, 0.5, 1.92))
    tour_de(pose(*N), [(0.66, 0), (0.82, 0.2), (0.68, 0.22), (0.5, 0.1)], matiere('paille', '#a8823c', '#caa456', 5), n=24)
    for k in range(18):
        a = TAU * k / 18
        c, s = math.cos(a), math.sin(a)
        baton(N + Vector((0.68 * c, 0.68 * s, 0.02)), N + Vector((1.12 * c, 1.05 * s, 0.34)), 0.065, 0.01, matiere('pointe', '#a87a48', '#cda069', 5), 7)
    for a in (0.5, 1.1, 2.05, 2.65):
        c, s = math.cos(a), math.sin(a)
        courbe([N + Vector((0.85 * c, 0.75 * s, -0.1)), N + Vector((1.2 * c, 1.0 * s, 0.55)), N + Vector((1.05 * c, 0.9 * s, 1.15)), N + Vector((0.55 * c, 0.5 * s, 1.5))], 0.13, 0.015, osO(), 10)
    crane_o(x, y - 0.95, 1.75, 0.25)
    # Le foyer sous la tour, la charogne, les os
    feu(x, y + 0.05, 0.34)
    for k in range(5):
        py = -0.85 - 0.16 * k
        e = 0.33 - 0.03 * k
        for s in (-1, 1):
            courbe([(-0.65 + 0.04 * s, py, 0.5), (-0.65 + e * 1.2 * s, py, 0.4), (-0.65 + e * s, py, 0.0)], 0.04, 0.03, osO(), 7)
    baton((-0.65, -0.7, 0.5), (-0.65, -1.65, 0.46), 0.055, 0.04, osO(), 8)
    crane_o(-0.65, -1.72, 0.25, 0.19)
    for px, py, a in ((0.7, -1.25, 0.4), (1.05, -1.0, -0.5), (1.5, -0.75, 1.2)):
        baton((px - 0.2 * math.cos(a), py - 0.2 * math.sin(a), 0.07), (px + 0.2 * math.cos(a), py + 0.2 * math.sin(a), 0.07), 0.045, 0.045, osO(), 7)
        for s in (-1, 1):
            boule(pose(px + 0.22 * s * math.cos(a), py + 0.22 * s * math.sin(a), 0.07), 0.07, 0.07, 0.065, osO())
    for s in (-1, 1):
        fanion(1.75 * s, -0.1, 1.5, 0, 0.38, 0.75)
    for px, py, r in ((-1.75, -0.75, 0.2), (1.85, -0.55, 0.18), (1.6, 0.9, 0.35), (-1.6, 0.95, 0.35)):
        rocher(px, py, 0.05, r, r, r, roc_o(0), px)
    herbe_o(rng, 2.25, 14)
    return B.fini(**CADRES['aire'])


def entrepot_orc():
    """La Cache à butin : une tanière sous des peaux, où s'entasse ce qui a été pris."""
    rng = hasard(15)
    tertre_o(57)
    t = tronc()
    # Une longue tente-tunnel, sur des arceaux d'os
    X, n = -0.4, 16
    s, f = [], []
    arcs = []
    for j in range(6):
        y = -0.15 + 0.4 * j
        b = 0.06 * (j % 2)
        arcs.append([(X + (1.28 - b) * math.cos(PI * i / n), y, (1.62 - b) * math.sin(PI * i / n) ** 0.85 if 0 < i < n else 0) for i in range(n + 1)])
        s += arcs[-1]
    for j in range(5):
        for i in range(n):
            a = j * (n + 1) + i
            f.append((a, a + n + 1, a + n + 2, a + 1))
    o = maillage('tunnel', s, f, peau(), lisse=True)
    o.modifiers.new('e', 'SOLIDIFY').thickness = 0.06
    for j in (0, 2, 4):
        q = arcs[j]
        pts = [Vector(p) + (Vector(p) - Vector((X, p[1], 0))).normalized() * 0.05 for p in q[::4]]
        for k in range(len(pts) - 1):
            pass
        courbe(pts[:3], 0.12, 0.08, osO(), 9)
        courbe(pts[:1:-1], 0.12, 0.08, osO(), 9)
    plaque(pose(X, 1.85, 0), [(1.25 * math.cos(PI * i / 12), 1.58 * math.sin(PI * i / 12)) for i in range(13)], 0.05, noir())
    crane_o(X, -0.25, 1.78, 0.26)
    # Le butin : un tas d'or, un coffre, des boucliers, une statue, des sacs
    for k in range(40):
        a, q = 2.4 * k, 0.11 * math.sqrt(k)
        z = 0.55 * max(0, 1 - q / 0.7)
        tour_de(pose(X + q * 1.2 * math.cos(a), 0.2 + 0.7 * q * math.sin(a), z + 0.05, a, rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6)), [(0.11, 0), (0.11, 0.035)], ors(), n=12)
    boule(pose(X, 0.3, 0.1), 0.78, 0.45, 0.5, ors(), 0.3, 2)
    m = pose(X - 0.55, -0.35, 0, 0.3)
    boite(m, 0.62, 0.42, 0.32, planche(), 0.03)
    for u in (-0.25, 0.25):
        boite(m @ pose(u, 0, 0), 0.06, 0.45, 0.33, fer(), 0.01)
    boite(m @ pose(0, 0, 0.28), 0.52, 0.34, 0.08, ors(), 0.03)
    boite(m @ pose(0, 0.24, 0.32, 0, -0.35), 0.62, 0.08, 0.34, planche(), 0.03)
    for x, y, rx, mat in ((X + 0.75, -0.42, -0.25, matiere('drap', '#20306e', '#2e479a', 3)), (X + 0.45, -0.52, -0.5, matiere('drapV', '#256b45', '#38935f', 3))):
        bouclier(pose(x, y, 0, 0, rx), 0, 0.3, 0.28, mat)
    for x, y, r, h in ((1.35, 0.35, 0.28, 0.62), (1.8, 0.05, 0.25, 0.56)):
        tonneau(x, y, 0, r, h)
    caisse(1.45, -0.55, 0, 0.3, 0.5)
    caisse(1.45, -0.55, 0.51, -0.1, 0.36)
    for x, y, z in ((0.95, -1.1, 0), (1.35, -1.2, 0), (1.15, -1.13, 0.28)):
        sac(x, y, z, 0.24)
    epee(-1.6, -0.75, 0.02, 1.0, 0.1)
    for s in (-1, 1):
        torche(X + 1.05 * s - 0.15 * (s < 0), -0.85 - 0.1 * s, 0.75)
    for x, y in ((-0.35, -1.25), (-0.1, -1.05), (-0.6, -1.1), (0.25, -1.35)):
        tour_de(pose(x, y, 0.01, x), [(0.09, 0), (0.09, 0.03)], ors(), n=12)
    herbe_o(rng, 2.25, 16)
    return B.fini(**CADRES['entrepot'])


def hopital_orc():
    """La Hutte du guérisseur : des herbes qui sèchent, une marmite verte, et on serre les dents."""
    rng = hasard(18)
    tertre_o(61)
    t = tronc()
    verte, feuille = matiere('potion', '#3fa54a', '#a5ec7a', 2.5, lueur=0.6), matiere('feuille', '#2f9c5a', '#58c97c', 3)
    hutte(-0.65, 0.8, 1.05, 0.85, 1.05, 1.35, rng, n=10, crane_=0.0, toit=matiere('peauV', '#5f6b38', '#8f9a58', 3))
    # L'enseigne : une feuille peinte sur une peau ronde
    tour_de(pose(-0.65, -0.32, 1.32, 0, PI / 2), [(0.34, 0), (0.34, 0.06)], t, n=22)
    tour_de(pose(-0.65, -0.37, 1.32, 0, PI / 2), [(0.28, 0), (0.28, 0.05)], matiere('peauC', '#b98d5c', '#dbb584', 3), n=22)
    plaque(pose(-0.65, -0.44, 1.14), [(0, 0), (0.13, 0.1), (0.14, 0.24), (0, 0.38), (-0.14, 0.24), (-0.13, 0.1)], 0.04, feuille)
    for s in (-1, 1):
        courbe([(-0.65 + 0.3 * s, -0.33, 1.5), (-0.65 + 0.52 * s, -0.35, 1.62), (-0.65 + 0.55 * s, -0.35, 1.86)], 0.07, 0.01, osO(), 8)
    # Les herbes qui sèchent, entre deux perches
    for x in (0.55, 1.95):
        baton((x, 0.75, 0), (x, 0.7, 1.5), 0.075, 0.06, t, 8)
    baton((0.4, 0.7, 1.42), (2.1, 0.7, 1.42), 0.05, 0.05, t, 7)
    for k in range(5):
        x = 0.72 + 0.27 * k
        baton((x, 0.68, 1.42), (x, 0.66, 1.18), 0.012, 0.012, corde(), 4)
        plaque(pose(x, 0.64, 0.72, 0, 0, 0.06 * (-1) ** k), [(0, 0), (0.11, 0.12), (0.08, 0.34), (0.02, 0.48), (-0.02, 0.48), (-0.08, 0.34), (-0.11, 0.12)], 0.06, feuille if k % 2 == 0 else matiere('fl1', '#b05cc8', '#d995ea', 3), 0.02)
    # La marmite de potion
    X, Y = 1.25, -0.25
    for k in range(7):
        a = TAU * k / 7
        rocher(X + 0.46 * math.cos(a), Y + 0.42 * math.sin(a), 0.07, 0.13, 0.12, 0.12, roc_o(k % 2), k)
    flamme(X, Y - 0.1, 0.03, 0.2, 0.4, braise())
    chaudron(X, Y, 0.24, 0.48, verte)
    for u, v, w, r in ((-0.15, -0.05, 0.84, 0.08), (0.14, 0.06, 0.86, 0.1), (0.02, -0.12, 0.98, 0.06), (0.1, 0.0, 1.14, 0.05)):
        boule(pose(X + u, Y + v, w), r, r, r, verte)
    lampe(X, Y - 0.4, 1.1, 6, (0.5, 1, 0.4))
    # Le lit de fourrures du blessé
    for u in (-0.5, 0.5):
        for v in (-0.25, 0.25):
            baton((0.35 + u, -1.3 + v, 0), (0.35 + u, -1.3 + v, 0.24), 0.05, 0.05, t, 7)
    boite(pose(0.35, -1.3, 0.2), 1.25, 0.62, 0.08, t, 0.02)
    boite(pose(0.35, -1.3, 0.27), 1.15, 0.55, 0.11, peau(), 0.05)
    boule(pose(-0.08, -1.3, 0.42), 0.16, 0.22, 0.09, osO())
    boite(pose(0.55, -1.3, 0.33), 0.65, 0.58, 0.09, rouge_o(), 0.04)
    # Le billot aux fioles
    tour_de(pose(-1.5, -0.85, 0), [(0.27, 0), (0.25, 0.36)], t, n=14)
    for k, (co, x) in enumerate(((('#a5301f', '#e86a4a'), -0.12), (('#2f7d5a', '#6cd39a'), 0.03), (('#8a5bc0', '#c9a0f0'), 0.15))):
        tour_de(pose(-1.5 + x, -0.9 + 0.1 * (k % 2), 0.36), [(0.065, 0), (0.08, 0.1), (0.03, 0.17), (0.04, 0.23)], matiere(f'fiole{k}', *co, 3, lueur=0.2), n=12)
    baton((-1.95, -0.1, 0), (-1.95, -0.1, 1.3), 0.06, 0.05, t, 7)
    crane_o(-1.95, -0.13, 1.4, 0.14)
    herbe_o(rng, 2.25, 16)
    return B.fini(**CADRES['hopital'])


def guilde_orc():
    """Le Feu des clans : un brasier, et la bannière de chaque clan plantée autour."""
    rng = hasard(25)
    tertre_o(67)
    t = tronc()
    x, y = 0, 0.1
    tour_de(pose(x, y, 0), [(1.75, 0), (1.72, 0.04)], matiere('sable', '#a98453', '#cca873', 3), n=40)
    # Le brasier
    for k in range(14):
        a = TAU * k / 14
        rocher(x + 0.72 * math.cos(a), y + 0.66 * math.sin(a), 0.1, 0.2, 0.18, 0.18, roc_o(k % 2), k)
    for k in range(9):
        a = TAU * k / 9
        baton((x + 0.55 * math.cos(a), y + 0.5 * math.sin(a), 0.02), (x - 0.06 * math.cos(a), y - 0.06 * math.sin(a), 1.15), 0.09, 0.07, t, 8)
    flamme(x, y, 0.15, 0.5, 1.95, braise())
    flamme(x - 0.25, y - 0.2, 0.12, 0.28, 1.05, braise())
    flamme(x + 0.27, y - 0.15, 0.12, 0.25, 0.85, matiere('feu2', '#ffd45a', '#fff0a8', 3, lueur=1.8))
    lampe(x, y - 0.9, 1.0, 45, (1, 0.5, 0.15))
    # Les bannières des clans, chacune sa couleur, sur de grands mâts d'os et de bois
    co = [rouge_o(), matiere('drap', '#20306e', '#2e479a', 3), matiere('ocreB', '#b07a1e', '#dca742', 3), matiere('drapV', '#256b45', '#38935f', 3), matiere('violetO', '#5b3f9e', '#8f72d8', 3)]
    for k, a in enumerate((172, 131, 90, 49, 8)):
        v = math.radians(a)
        px, py = x + 1.72 * math.cos(v), 0.3 + 1.35 * math.sin(v)
        h = 2.25 + 0.75 * math.sin(v)
        baton((px, py, 0), (px, py, h), 0.085, 0.065, t, 9)
        for s in (-1, 1):
            courbe([(px, py, h - 0.1), (px + 0.32 * s, py, h - 0.02), (px + 0.42 * s, py, h + 0.36)], 0.07, 0.01, osO(), 8)
        crane(px, py - 0.08, h + 0.02, 0.15, osO(), noir(), 0)
        w, l = 0.62, 1.15
        plaque(pose(px, py - 0.1, h - 0.28), [(-w / 2, 0), (w / 2, 0), (w / 2, -l * 0.8), (w * 0.3, -l * 0.66), (w * 0.12, -l), (-w * 0.1, -l * 0.72), (-w * 0.3, -l * 0.95), (-w / 2, -l * 0.7)], 0.03, co[k])
        baton((px - 0.38, py - 0.07, h - 0.27), (px + 0.38, py - 0.07, h - 0.27), 0.035, 0.035, t, 6)
        m = pose(px, py - 0.13, h - 0.62)
        for s in (-1, 1):
            plaque(m, [(0.05 * s, -0.16), (0.17 * s, -0.12), (0.19 * s, 0.14), (0.1 * s, 0.0)], 0.02, osO())
    # Les sièges de rondins, le trône du chef, les tambours
    for a in (-160, -125, -55, -20):
        v = math.radians(a)
        px, py = x + 1.35 * math.cos(v), y + 1.15 * math.sin(v)
        rondin_o(px, py, 0.17, 0.62, 0.16, v + PI / 2)
    for px, py, r in ((1.62, -1.0, 0.27), (-1.65, -0.95, 0.24)):
        tour_de(pose(px, py, 0), [(r * 0.85, 0), (r * 1.08, 0.22), (r * 0.95, 0.5)], rouge_o(), n=20)
        tour_de(pose(px, py, 0.49), [(r, 0), (r, 0.05), (0.02, 0.06)], osO(), n=20)
    herbe_o(rng, 2.3, 16, lambda px, py: math.hypot(px, py) < 1.8)
    return B.fini(**CADRES['guilde'])


def relais_orc():
    """La Tanière des pisteurs : un mirador de troncs, une tente, et les loups qui attendent."""
    rng = hasard(28)
    tertre_o(71)
    t, clair_o = tronc(), matiere('pointe', '#a87a48', '#cda069', 5)
    X, Y = -0.45, 0.55
    H = 2.45
    for a in (-1, 1):
        for b in (-1, 1):
            baton((X + 0.8 * a, Y + 0.75 * b, 0), (X - 0.05 * a + 0.45 * a, Y + 0.42 * b, H), 0.12, 0.1, t, 9)
    for z0, z1, q0, q1 in ((0.15, 1.2, 0.77, 0.6), (1.25, 2.25, 0.6, 0.45)):
        baton((X - q0, Y - q0 * 0.95, z0), (X + q1, Y - q1 * 0.95, z1), 0.055, 0.055, t, 7)
        baton((X + q0, Y - q0 * 0.95, z0), (X - q1, Y - q1 * 0.95, z1), 0.055, 0.055, t, 7)
        baton((X + q0, Y - q0 * 0.9, z0), (X + q1, Y + q1 * 0.9, z1), 0.055, 0.055, t, 7)
    for k in range(7):
        boite(pose(X - 0.66 + 0.22 * k, Y, H - 0.05), 0.21, 1.45, 0.11, t if k % 2 else clair_o, 0.02)
    for k in range(7):
        w = -0.7 + 0.233 * k
        baton((X + w, Y - 0.7, H), (X + w, Y - 0.78, H + 0.45), 0.07, 0.015, clair_o, 7)
        if k < 6:
            baton((X + 0.74, Y + w, H), (X + 0.82, Y + w, H + 0.45), 0.07, 0.015, clair_o, 7)
    for a in (-1, 1):
        for b in (-1, 1):
            baton((X + 0.6 * a, Y + 0.58 * b, H), (X + 0.55 * a, Y + 0.53 * b, H + 1.05), 0.07, 0.06, t, 8)
    cuir_tendu(X, Y, H + 0.95, 1.02, 0.95, rng, 8)
    crane_o(X, Y - 0.78, H + 0.62, 0.17)
    # La corne d'alarme, et l'échelle de corde
    courbe([(X + 0.35, Y - 0.72, H + 0.55), (X + 0.62, Y - 0.95, H + 0.5), (X + 0.95, Y - 1.1, H + 0.68)], 0.04, 0.15, osO(), 12)
    for s in (-1, 1):
        baton((X - 0.28 + 0.16 * s, Y - 1.1, 0), (X - 0.28 + 0.14 * s, Y - 0.76, H), 0.028, 0.028, corde(), 6)
    for k in range(9):
        u = (k + 0.6) / 10
        baton((X - 0.47, Y - 1.1 + 0.34 * u, H * u), (X - 0.09, Y - 1.1 + 0.34 * u, H * u), 0.035, 0.035, clair_o, 6)
    # La tanière : une petite tente basse, deux yeux dans le noir
    cuir_tendu(1.35, 0.5, 0, 0.82, 1.05, rng, 8)
    plaque(pose(1.3, -0.28, 0.0, 0, -0.45), [(-0.26, 0), (0.26, 0), (0.16, 0.44), (0, 0.54), (-0.16, 0.44)], 0.08, noir())
    for s in (-1, 1):
        boule(pose(1.3 + 0.07 * s, -0.3, 0.24), 0.032, 0.02, 0.028, matiere('oeilS', '#ffcf5a', '#ffe79a', 3, lueur=0.8))
    # La peau de carte, l'os rongé, le poteau indicateur
    m = pose(1.0, -1.15, 0.12, 0.15, 0.0)
    boite(m, 0.95, 0.6, 0.03, matiere('peauC', '#b98d5c', '#dbb584', 3), 0.01)
    for a, b in (((-0.35, -0.1), (-0.1, 0.1)), ((-0.1, 0.1), (0.1, -0.05)), ((0.1, -0.05), (0.3, 0.12))):
        baton(m @ Vector((*a, 0.04)), m @ Vector((*b, 0.04)), 0.015, 0.015, rouge_o(), 5)
    for a in (-0.42, 0.42):
        for b in (-0.25, 0.25):
            baton(m @ Vector((a, b, -0.12)), m @ Vector((a, b, 0.1)), 0.035, 0.02, clair_o, 6)
    baton((-1.75, -0.8, 0), (-1.75, -0.8, 1.15), 0.06, 0.05, t, 7)
    for z, s in ((0.95, 1), (0.66, -1)):
        plaque(pose(-1.75, -0.88, z), [(-0.28 * s, -0.09), (0.22 * s, -0.09), (0.38 * s, 0), (0.22 * s, 0.09), (-0.28 * s, 0.09)], 0.05, clair_o)
    fanion(1.95, -0.35, 1.3, 0, 0.32, 0.6)
    herbe_o(rng, 2.25, 20)
    return B.fini(**CADRES['relais'])
