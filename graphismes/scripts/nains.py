"""Les douze autres bâtiments des nains (mêmes cadres que ceux des humains)."""
from peuples import *  # noqa: F401,F403
from peuples import PI, TAU  # noqa: F401


def or_brut():
    return matiere('orBrut', '#e09c1f', '#ffd957', 4, rugosite=0.35, lueur=0.22)


def bleu_n(force=1.6):
    return matiere('runeB', '#2f8fe8', '#9fe2ff', 3, lueur=force)


def sol_n(graine):
    tertre(True, graine)


def bloc(x, y, a, b, h, rng, toit=0.5, haut=0.4, fen=(), n=6, z0=0.0):
    """Une salle de granit : un socle, des pierres en saillie, une corniche, un toit de cuivre. Rend sa façade."""
    g = granit()
    if not z0:
        boite(pose(x, y, 0), a + 0.2, b + 0.2, 0.2, g[2], 0.04)
    boite(pose(x, y, z0), a, b, h, g[0], 0.05)
    boite(pose(x, y, z0 + h - 0.02), a + 0.22, b + 0.22, 0.16, g[2], 0.03)
    if toit:
        pyramide(x, y, z0 + h + 0.13, a / 2 + 0.06, b / 2 + 0.06, toit, toit_n(), haut)
        if haut:
            boite(pose(x, y, z0 + h + 0.1 + toit), (a + 0.12) * haut + 0.1, (b + 0.12) * haut + 0.1, 0.08, bronze(), 0.02)
    f = pose(x, y - b / 2, z0)
    assises(f, a, h, rng, n)
    for u in fen:
        meurtriere_n(f, u, h * 0.42, 0.16, h * 0.32)
    c = pose(x + a / 2, y, z0, PI / 2)
    assises(c, b, h, rng, n // 2)
    return f


def porte_n(f, x=0.0, w=0.75, h=1.0, mat=None, runes=True):
    """Une porte à pans coupés, encadrée de granit."""
    g = granit()
    pans = lambda a, b: [(-a / 2, 0), (a / 2, 0), (a / 2, b * 0.68), (a / 4, b), (-a / 4, b), (-a / 2, b * 0.68)]
    m = f @ pose(x, 0, 0)
    plaque(m @ pose(0, -0.1, 0), pans(w * 1.5, h * 1.25), 0.22, g[1], 0.03)
    plaque(m @ pose(0, -0.15, 0), pans(w * 1.12, h * 1.07), 0.2, g[2], 0.02)
    plaque(m @ pose(0, -0.19, 0), pans(w * 0.94, h * 0.96), 0.2, mat or bronze(), 0.01)
    boite(m @ pose(0, -0.295, 0), 0.03, 0.02, h * 0.93, noir(), 0)
    for s in (-1, 1):
        boule(m @ pose(0.09 * s, -0.31, h * 0.42), 0.035, 0.035, 0.035, ors())
        if runes:
            rune(m @ pose(0, -0.21, 0), w * 0.66 * s, h * 0.35, 0.2, 1 if s > 0 else 0)


def tuyau(points, r=0.07, mat=None):
    """Un tuyau de cuivre, avec ses bagues."""
    for a, b in zip(points, points[1:]):
        baton(a, b, r, r, mat or bronze(), 12)
    for p in points:
        boule(pose(*p), r * 1.3, r * 1.3, r * 1.3, mat or bronze())


def vapeur(x, y, z, r, rng, n=5):
    v = matiere('vapeur', '#d9e2ea', '#ffffff', 2, lueur=0.2)
    for k in range(n):
        boule(pose(x + rng.uniform(-0.6, 0.6) * r + 0.35 * r * k / 2, y, z + 0.75 * r * k), r * (1.1 - 0.13 * k), r * (1.0 - 0.13 * k), r * (0.95 - 0.12 * k), v, 0.25, k + x)


def scie_ronde(m, r, mat=None):
    n = 18
    c = []
    for k in range(n):
        a = TAU * k / n
        c += [(r * math.cos(a), r * math.sin(a)), (r * 1.16 * math.cos(a + 0.05), r * 1.16 * math.sin(a + 0.05)), (r * math.cos(a + 0.2), r * math.sin(a + 0.2))]
    plaque(m, c, 0.05, mat or fer(), 0)
    tour_de(m @ pose(0, 0.02, 0, 0, PI / 2), [(r * 0.25, 0), (r * 0.25, 0.09)], bronze(), n=18)


def rondin(x, y, z, l, r, rz=0.0):
    c, s = math.cos(rz) * l / 2, math.sin(rz) * l / 2
    baton((x - c, y - s, z), (x + c, y + s, z), r, r, bois(), 14)
    for q in (-1, 1):
        baton((x + c * q * 0.99, y + s * q * 0.99, z), (x + c * q * 1.015, y + s * q * 1.015, z), r * 0.84, r * 0.84, matiere('coupeN', '#b98a52', '#dcb27a', 5), 14)


def herbe_n(rng, n=20, evite=None):
    with fin():
        touffes(rng, 2.25, 0, matiere('herbeN2', '#6d7a4c', '#8d9a60', 2), n, evite)


def scierie_nain():
    """La Scierie à vapeur : une chaudière de cuivre entraîne une grande lame ronde."""
    rng = hasard(5)
    sol_n(13)
    g = granit()
    X, Y = -0.55, 0.75
    boite(pose(X, Y, 0), 2.5, 1.7, 0.22, g[2], 0.04)
    for s in (-1, 1):
        for t in (-1, 1):
            boite(pose(X + 1.05 * s, Y + 0.65 * t, 0.2), 0.28, 0.28, 1.15, g[1], 0.04)
    boite(pose(X, Y + 0.65, 0.2), 2.0, 0.16, 1.1, g[0], 0.03)
    boite(pose(X, Y, 1.33), 2.5, 1.7, 0.16, g[2], 0.03)
    pyramide(X, Y, 1.47, 1.22, 0.84, 0.62, toit_n(), 0.5)
    boite(pose(X, Y, 2.07), 1.36, 0.96, 0.08, bronze(), 0.02)
    # La table, le rondin et la lame
    boite(pose(X, Y - 0.55, 0.2), 1.75, 0.5, 0.36, bronze(), 0.03)
    scie_ronde(pose(X + 0.15, Y - 0.72, 0.72), 0.42)
    rondin(X - 0.1, Y - 0.35, 0.72, 1.7, 0.17)
    # La chaudière, sa cheminée et sa vapeur
    x, y = 1.25, 0.6
    boite(pose(x, y, 0), 0.95, 0.85, 0.3, g[2], 0.04)
    tour_de(pose(x, y, 0.3), [(0.4, 0), (0.44, 0.1), (0.44, 0.85), (0.3, 1.08), (0.15, 1.15)], bronze(), n=28)
    for z in (0.45, 0.8, 1.1):
        tour_de(pose(x, y, z), [(0.46, 0), (0.46, 0.06)], fer(), n=28)
    tour_de(pose(x, y, 1.4), [(0.14, 0), (0.14, 0.95), (0.21, 1.0), (0.21, 1.1)], fer(), n=18)
    vapeur(x + 0.02, y, 2.65, 0.24, rng, 4)
    boite(pose(x, y - 0.43, 0.42), 0.32, 0.08, 0.28, braise(), 0.02)
    tuyau([(x - 0.35, y - 0.15, 1.0), (0.62, y - 0.15, 1.0), (0.62, y - 0.15, 0.55), (0.35, y - 0.25, 0.45)], 0.055)
    roue_dentee(pose(0.62, -0.05, 0.5), 0.2, 0.09, fer(), 9)
    # Les rondins en attente et les planches
    for k, (dx, z) in enumerate(((0, 0.2), (0.42, 0.2), (0.21, 0.55))):
        rondin(1.15 + dx, -0.95, z, 0.95, 0.2, PI / 2 - 0.1)
    for k in range(5):
        boite(pose(-0.95 + 0.03 * (k % 2), -1.1, 0.02 + 0.09 * k, 0.1), 1.25, 0.5, 0.075, planche(), 0.01)
    herbe_n(rng)
    return B.fini(**CADRES['scierie'])


def carriere_nain():
    """Le Front de taille : la roche coupée en gradins, et la grue de bronze."""
    rng = hasard(9)
    sol_n(37)
    g = granit()
    for x, y, a, b, h, k in ((-1.05, 1.15, 1.7, 1.0, 2.15, 2), (-1.35, 0.5, 1.15, 0.8, 1.4, 0), (-0.45, 0.65, 0.8, 0.8, 0.95, 1), (-1.5, -0.1, 0.8, 0.6, 0.65, 1), (0.25, 1.3, 1.1, 0.8, 1.35, 0)):
        boite(pose(x, y, -0.05), a, b, h, g[k], 0.06)
        f = pose(x, y - b / 2, 0)
        for z in range(1, int(h / 0.36)):
            boite(f @ pose(0, -0.005, 0.36 * z), a * 0.94, 0.03, 0.025, g[2] if k != 2 else noir(), 0)
        for u in (-0.25, 0.22):
            boite(f @ pose(u * a, -0.005, 0.03), 0.025, 0.03, h * 0.9, g[2] if k != 2 else noir(), 0)
    # La grue
    x, y = 0.95, 0.35
    boite(pose(x, y, 0), 0.8, 0.7, 0.28, g[2], 0.04)
    baton((x, y, 0.2), (x, y, 2.3), 0.11, 0.09, bronze(), 12)
    baton((x + 0.45, y, 1.75), (x - 1.05, y - 0.35, 2.55), 0.07, 0.06, bronze(), 10)
    baton((x, y, 2.3), (x - 0.75, y - 0.25, 2.4), 0.04, 0.04, fer(), 7)
    boite(pose(x + 0.5, y, 1.5), 0.34, 0.34, 0.34, g[1], 0.03)
    roue_dentee(pose(x, y - 0.2, 0.75), 0.33, 0.1, bronze())
    roue_dentee(pose(x + 0.42, y - 0.18, 0.48), 0.17, 0.1, fer(), 8)
    baton((x - 1.02, y - 0.35, 2.52), (x - 1.02, y - 0.4, 1.3), 0.018, 0.018, corde(), 5)
    boite(pose(x - 1.02, y - 0.4, 0.85, 0.2), 0.46, 0.42, 0.42, g[1], 0.04)
    for a in (0.2, 0.2 + PI / 2):
        boite(pose(x - 1.02, y - 0.4, 0.85, a), 0.05, 0.48, 0.44, corde(), 0)
    # Les blocs marqués, la pioche et le marteau
    for a, b, z, rz, k in ((1.35, -0.75, 0, 0.1, 1), (0.85, -0.95, 0, -0.15, 0), (1.12, -0.85, 0.42, 0.3, 1), (-0.55, -1.0, 0, 0.25, 1)):
        boite(pose(a, b, z, rz), 0.46, 0.42, 0.41, g[k], 0.045)
    rune(pose(1.35, -0.97, 0), 0, 0.1, 0.22, 2)
    rune(pose(-0.5, -1.22, 0, 0.25), 0, 0.1, 0.22, 0)
    m = pose(-1.35, -0.95, 0, 0, 0, 0.25)
    baton(m @ Vector((0, 0, 0)), m @ Vector((0, 0, 0.95)), 0.04, 0.035, planche(), 7)
    for s in (-1, 1):
        courbe([m @ Vector((0, 0, 0.9)), m @ Vector((0.2 * s, 0, 0.9)), m @ Vector((0.4 * s, 0, 0.78))], 0.05, 0.012, fer(), 7)
    for x, y, r in ((0.15, -0.6, 0.13), (0.2, -1.55, 0.12), (1.85, -0.3, 0.16), (-1.85, -0.75, 0.14), (-0.1, -1.35, 0.08)):
        rocher(x, y, 0.04, r, r, r * 0.8, g[1], x)
    herbe_n(rng, 14)
    return B.fini(**CADRES['carriere'])


def mine_nain():
    """Le Filon profond : un portail de bronze dans la montagne, des veines d'or partout."""
    rng = hasard(6)
    sol_n(41)
    g, fl = granit(), or_brut()
    pic(-0.75, 1.0, 1.5, 2.6, 4, False)
    pic(0.45, 1.3, 0.95, 1.75, 8, False)
    # Les veines d'or
    for pts in (((-1.55, 0.05, 0.5), (-1.3, 0.2, 1.0), (-1.2, 0.35, 1.45), (-0.95, 0.5, 1.8)), ((0.05, 0.15, 0.4), (0.0, 0.3, 0.95), (-0.25, 0.45, 1.5))):
        courbe(pts, 0.1, 0.06, fl, 6)
        for p in pts:
            rocher(*p, 0.15, 0.12, 0.13, fl, p[0] * 9)
    f = pose(-0.75, -0.02, 0)
    boite(f @ pose(0, 0.4, 0), 1.45, 0.9, 1.35, g[0], 0.05)
    boite(f @ pose(0, 0.38, 1.3), 1.65, 1.05, 0.18, g[2], 0.03)
    for s in (-1, 1):
        boite(f @ pose(0.6 * s, -0.08, 0), 0.26, 0.24, 1.35, g[1], 0.03)
        rune(f @ pose(0, -0.19, 0), 0.6 * s, 0.55, 0.28, 1 if s > 0 else 0)
    boite(f @ pose(0, -0.06, 0), 0.88, 0.1, 1.12, noir(), 0)
    boite(f @ pose(0, -0.12, 1.1), 1.0, 0.14, 0.16, bronze(), 0.02)
    boite(f @ pose(0, -0.17, 1.4), 0.4, 0.14, 0.3, ors(), 0.04)
    lanterne_n(-0.75, -0.2, 0.9)
    # Le treuil : deux piliers de bronze, deux roues dentées
    X, Y = 1.2, 0.4
    for s in (-1, 1):
        baton((X + 0.42 * s, Y, 0), (X + 0.2 * s, Y, 2.15), 0.1, 0.08, bronze(), 10)
        boite(pose(X + 0.42 * s, Y, 0), 0.34, 0.4, 0.2, g[2], 0.03)
    boite(pose(X, Y, 1.0), 0.72, 0.16, 0.1, bronze(), 0.02)
    roue_dentee(pose(X, Y - 0.1, 2.3), 0.42, 0.13, bronze(), 12)
    roue_dentee(pose(X + 0.12, Y - 0.18, 1.55), 0.2, 0.1, fer(), 8)
    baton((X - 0.4, Y - 0.1, 2.3), (X - 0.3, Y - 0.35, 0.5), 0.02, 0.02, corde(), 5)
    tour_de(pose(X - 0.3, Y - 0.35, 0.18), [(0.17, 0), (0.24, 0.32), (0.2, 0.3)], fer(), n=16)
    for k in range(6):
        rocher(X - 0.3 + 0.12 * math.cos(k), Y - 0.35 + 0.12 * math.sin(k), 0.5, 0.1, 0.09, 0.09, fl, k)
    # Les rails et le wagonnet
    for k in range(5):
        boite(pose(-0.72 + 0.07 * k, -0.45 - 0.32 * k, 0.01, 0.2), 0.68, 0.1, 0.05, bois(), 0.01)
    for s in (-1, 1):
        baton((-0.75 + 0.21 * s, -0.3, 0.09), (-0.4 + 0.21 * s, -1.95, 0.09), 0.03, 0.03, fer(), 6)
    m = pose(-0.52, -1.25, 0.14, PI / 2 + 0.2)
    boite(m @ pose(0, 0, 0.1), 0.72, 0.52, 0.36, bronze(), 0.05)
    for u in (-0.2, 0.2):
        for v in (-1, 1):
            tour_de(m @ pose(u, 0.25 * v, 0.07, 0, PI / 2) @ pose(0, 0, -0.03), [(0.12, 0), (0.12, 0.06)], fer(), n=16)
    for k in range(14):
        u, v = rng.uniform(-0.28, 0.28), rng.uniform(-0.19, 0.19)
        c = m @ Vector((u, v, 0.5 + 0.13 * (1 - (u / 0.3) ** 2)))
        rocher(c.x, c.y, c.z, 0.12, 0.11, 0.1, fl, k)
    for z, n in ((0, 4), (1, 3), (2, 2), (3, 1)):
        for i in range(n):
            boite(pose(1.15 + (i - (n - 1) / 2) * 0.28, -1.05, z * 0.13, 0.06), 0.25, 0.45, 0.12, ors(), 0.03)
    herbe_n(rng, 12)
    return B.fini(**CADRES['mine'])


def lanterne_n(x, y, z):
    boite(pose(x, y, z), 0.16, 0.16, 0.2, braise(1.8), 0.02)
    pyramide(x, y, z + 0.2, 0.12, 0.12, 0.1, bronze())
    boite(pose(x, y, z - 0.04), 0.2, 0.2, 0.05, bronze(), 0.01)


def puits_nain():
    """Le Puits runique : une margelle carrée, des runes de mana, quatre piliers de granit."""
    rng = hasard(12)
    sol_n(45)
    g = granit()
    mn = matiere('mana', '#7a3fd8', '#b77cff', 2.5, lueur=0.7, rugosite=0.25)
    rv = matiere('runeV', '#a566f2', '#e4c8ff', 3, lueur=1.6)
    for a, h in ((3.3, 0.14), (2.75, 0.28)):
        boite(pose(0, 0.1, 0), a, a * 0.92, h, g[2] if a > 3 else g[0], 0.05)
    for s in (-1, 1):
        boite(pose(0, 0.1 + 0.72 * s, 0.28), 1.85, 0.36, 0.5, g[1], 0.05)
        boite(pose(0.75 * s, 0.1, 0.28), 0.36, 1.1, 0.5, g[1], 0.05)
    boite(pose(0, 0.1, 0.3), 1.2, 1.15, 0.36, mn, 0.02)
    for k, u in enumerate((-0.6, -0.2, 0.2, 0.6)):
        rune(pose(0, -0.8, 0), u, 0.38, 0.28, k, rv)
    for k, u in enumerate((-0.25, 0.25)):
        rune(pose(0.93, 0.1, 0, PI / 2), u, 0.38, 0.28, k + 1, rv)
    for s in (-1, 1):
        for t in (-1, 1):
            x, y = 1.08 * s, 0.1 + 0.98 * t
            boite(pose(x, y, 0.25), 0.44, 0.44, 0.24, g[2], 0.04)
            boite(pose(x, y, 0.45), 0.3, 0.3, 1.5, g[0], 0.04)
            boite(pose(x, y, 1.1), 0.34, 0.34, 0.1, bronze(), 0.02)
            boite(pose(x, y, 1.85), 0.44, 0.44, 0.18, g[2], 0.04)
            if t < 0:
                rune(pose(x, y - 0.15, 0), 0, 1.35, 0.3, 0 if s < 0 else 2, rv)
    boite(pose(0, 0.1, 2.0), 2.75, 2.5, 0.2, g[1], 0.04)
    pyramide(0, 0.1, 2.18, 1.32, 1.2, 0.62, toit_n(), 0.36)
    boite(pose(0, 0.1, 2.76), 1.08, 0.98, 0.12, bronze(), 0.02)
    tour_de(pose(0, 0.1, 2.86), [(0.16, 0), (0.24, 0.3), (0.01, 0.75)], mn, n=4, lisse=False)
    lampe(0, -0.3, 1.2, 45, (0.62, 0.3, 1))
    for x, y, h in ((-1.95, -0.6, 0.6), (1.95, -0.55, 0.7), (1.75, -0.9, 0.4)):
        cristal(x, y, -0.03, h, 0.14, mn, 0, 0.2 if x > 0 else -0.25, x)
    for k in range(2):
        boite(pose(0, -1.3 - 0.24 * k, 0), 1.0, 0.3, 0.14 - 0.06 * k, g[1], 0.02)
    herbe_n(rng, 14, lambda x, y: abs(x) < 0.7)
    return B.fini(**CADRES['puits'])


def plan_bleu(m, l=0.6, h=0.42):
    boite(m, l, h, 0.02, matiere('planB', '#2b5d9a', '#3f7cc0', 3), 0)
    t = matiere('traitB', '#dceeff', '#ffffff', 3, lueur=0.2)
    for u, v, a, b in ((-0.15, 0, 0.16, 0.02), (-0.15, 0.1, 0.16, 0.02), (-0.23, 0.05, 0.02, 0.12), (-0.07, 0.05, 0.02, 0.12), (0.15, -0.05, 0.2, 0.02), (0.15, 0.06, 0.2, 0.02)):
        boite(m @ pose(u * l / 0.6, v * h / 0.42, 0.02), a * l / 0.6, b * h / 0.42, 0.008, t, 0)


def academie_nain():
    """La Salle des plans : une halle à coupole d'engrenages, où l'on dessine les machines."""
    rng = hasard(8)
    sol_n(17)
    g = granit()
    boite(pose(0, 0.6, 0), 3.3, 2.2, 0.14, g[2], 0.04)
    f = bloc(0, 0.8, 2.7, 1.5, 1.35, rng, toit=0, fen=(-1.0, 1.0), n=6)
    for s in (-1, 1):
        for u in (0.55, 1.28):
            boite(f @ pose(u * s, -0.1, 0), 0.2, 0.2, 1.35, g[1], 0.03)
            boite(f @ pose(u * s, -0.1, 1.2), 0.28, 0.28, 0.12, bronze(), 0.02)
    porte_n(f, 0, 0.66, 0.92, runes=False)
    # La coupole à pans, ses nervures et la grande roue au fronton
    boite(pose(0, 0.8, 1.48), 1.9, 1.4, 0.4, g[0], 0.04)
    tour_de(pose(0, 0.85, 1.86, PI / 8), [(0.95, 0), (0.95, 0.12), (0.86, 0.35), (0.62, 0.68), (0.3, 0.86), (0.16, 0.9)], toit_n(), n=8, lisse=False)
    for k in range(8):
        a = PI / 8 + TAU * k / 8
        c, s = math.cos(a), math.sin(a)
        q = [(0.95, 1.98), (0.86, 2.21), (0.62, 2.54), (0.3, 2.72), (0.14, 2.77)]
        for (r0, z0), (r1, z1) in zip(q, q[1:]):
            baton((r0 * c, 0.85 + r0 * s, z0), (r1 * c, 0.85 + r1 * s, z1), 0.045, 0.045, bronze(), 6)
    tour_de(pose(0, 0.85, 2.74), [(0.2, 0), (0.2, 0.16), (0.1, 0.2), (0.02, 0.5)], ors(), n=12)
    roue_dentee(pose(0, 0.02, 1.62), 0.38, 0.14, bronze(), 12)
    boule(pose(0, -0.1, 1.62), 0.13, 0.08, 0.13, braise(1.6))
    # La table à dessin, la sphère d'engrenages, l'équerre et les rouleaux
    for u in (-0.36, 0.36):
        boite(pose(1.45 + u, -1.0, 0), 0.09, 0.5, 0.45, bois(), 0.02)
    m = pose(1.45, -1.0, 0.45, 0, 0.35)
    boite(m, 1.0, 0.66, 0.07, planche(), 0.02)
    plan_bleu(m @ pose(0, 0, 0.07), 0.8, 0.5)
    x, y = -1.5, -0.95
    boite(pose(x, y, 0), 0.5, 0.5, 0.36, g[1], 0.04)
    for rz, rx in ((0.3, 0), (1.3, 0), (0.3, PI / 2 - 0.3)):
        mm = pose(x, y, 0.82, rz, rx)
        tour_de(mm @ pose(0, 0, 0, 0, PI / 2), [(0.36, -0.03), (0.42, -0.03), (0.42, 0.03), (0.36, 0.03), (0.36, -0.03)], bronze(), n=28)
    boule(pose(x, y, 0.82), 0.16, 0.16, 0.16, bleu_n(0.8))
    for k in range(3):
        baton((-0.75 + 0.1 * k, -1.35, 0.06), (-0.35 + 0.1 * k, -1.5, 0.06), 0.055, 0.055, matiere('page', '#e7dcc0', '#f7efd8', 3) if k != 1 else matiere('planB', '#2b5d9a', '#3f7cc0', 3), 10)
    herbe_n(rng, 16, lambda x, y: abs(x) < 0.7 and y < 0)
    return B.fini(**CADRES['academie'])


def tour_mages_nain():
    """La Tour des runes : un obélisque habité, gravé de haut en bas."""
    rng = hasard(21)
    sol_n(23)
    g = granit()
    rv = matiere('runeV', '#a566f2', '#e4c8ff', 3, lueur=1.6)
    mn = matiere('mana', '#7a3fd8', '#b77cff', 2.5, lueur=0.8, rugosite=0.25)
    x, y = 0, 0.45
    z = 0
    for a, h, k in ((1.75, 0.32, 2), (1.35, 1.05, 0), (1.14, 1.0, 1), (0.96, 0.85, 0)):
        boite(pose(x, y, z), a, a, h, g[k], 0.05)
        boite(pose(x, y, z + h - 0.06), a + 0.1, a + 0.1, 0.12, bronze(), 0.02)
        z += h
    assises(pose(x, y - 0.675, 0.32), 1.35, 1.0, rng, 4)
    f = pose(x, y - 0.675, 0.0)
    porte_n(f, 0, 0.5, 0.98, matiere('porteMN', '#4b2f86', '#6c49b4', 4), False)
    for m, k in ((pose(x, y - 0.57, 0), 0), (pose(x + 0.57, y, 0, PI / 2), 1)):
        for u in (-0.28, 0.28):
            rune(m, u, 1.6, 0.5, k + (u > 0), rv)
    for m, k in ((pose(x, y - 0.48, 0), 2), (pose(x + 0.48, y, 0, PI / 2), 0)):
        rune(m, 0, 2.52, 0.48, k, rv)
    rune(pose(x + 0.675, y, 0, PI / 2), 0, 0.55, 0.5, 2, rv)
    # Le sommet : quatre griffes de bronze tiennent un cristal
    z += 0.02
    for s in (-1, 1):
        for t in (-1, 1):
            courbe([(x + 0.4 * s, y + 0.4 * t, z), (x + 0.52 * s, y + 0.52 * t, z + 0.4), (x + 0.3 * s, y + 0.3 * t, z + 0.8)], 0.1, 0.03, bronze(), 8)
    tour_de(pose(x, y, z + 0.1), [(0.01, 0), (0.3, 0.45), (0.01, 1.25)], mn, n=6, lisse=False)
    lampe(x, y - 0.7, z + 0.5, 14, (0.62, 0.3, 1))
    for a, b, k in ((-1.45, -0.55, 0), (1.45, -0.55, 2), (-1.6, 0.6, 1)):  # les pierres levées
        boite(pose(a, b, -0.05, 0.1 * k, 0, 0.05 * (k - 1)), 0.42, 0.26, 0.95, g[1], 0.06)
        rune(pose(a, b - 0.13, 0), 0.02 * (k - 1), 0.35, 0.36, k, rv)
    for k in range(3):
        boite(pose(0, -0.65 - 0.25 * k, 0), 0.95, 0.28, 0.2 - 0.06 * k, g[1], 0.02)
    herbe_n(rng, 18, lambda x, y: abs(x) < 0.6 and y < 0)
    return B.fini(**CADRES['tour_mages'])


def remparts_nain():
    """Les Murailles de granit : deux bastions trapus, une herse de bronze, un marteau au linteau."""
    rng = hasard(14)
    sol_n(29)
    g = granit()
    for s in (-1, 1):
        boite(pose(1.75 * s, 0.5, 0), 1.0, 0.62, 1.15, g[0], 0.05)
        boite(pose(1.75 * s, 0.5, 1.12), 1.05, 0.74, 0.14, g[2], 0.03)
        assises(pose(1.75 * s, 0.19, 0), 0.9, 1.1, rng, 4)
        for u in (-0.3, 0.05, 0.4):
            boite(pose(1.75 * s + u * s, 0.25, 1.24), 0.2, 0.18, 0.2, g[1], 0.03)
        tour_naine(0.98 * s, 0.25, 0.95, 1.7, rng, 0.55)
        rune(pose(0.98 * s, -0.24, 0), 0, 0.32, 0.36, 0 if s < 0 else 1)
        for k in range(2):  # les chevaux de frise
            x = s * (1.55 + 0.38 * k)
            baton((x, -0.45, 0), (x + 0.03, -1.0, 0.5), 0.07, 0.01, fer(), 6)
    boite(pose(0, 0.35, 0), 1.1, 0.8, 1.6, g[1], 0.04)
    boite(pose(0, 0.35, 1.55), 1.2, 0.95, 0.18, g[2], 0.03)
    f = pose(0, -0.05, 0)
    pans = lambda a, b: [(-a / 2, 0), (a / 2, 0), (a / 2, b * 0.68), (a / 4, b), (-a / 4, b), (-a / 2, b * 0.68)]
    plaque(f @ pose(0, -0.04, 0), pans(0.95, 1.3), 0.1, g[2], 0.02)
    plaque(f @ pose(0, -0.06, 0), pans(0.8, 1.17), 0.12, noir())
    for k in range(5):
        u = -0.3 + 0.15 * k
        baton((u, -0.14, 0.02), (u, -0.14, 1.12 - 0.5 * max(0, abs(u) - 0.2)), 0.03, 0.03, bronze(), 6)
    for z in (0.3, 0.62, 0.92):
        baton((-0.38, -0.15, z), (0.38, -0.15, z), 0.028, 0.028, bronze(), 6)
    boite(pose(0, -0.12, 1.72), 0.62, 0.2, 0.26, ors(), 0.04)
    boite(pose(0, -0.12, 1.44), 0.11, 0.16, 0.34, ors(), 0.02)
    for s in (-1, 1):
        brasero(0.62 * s, -0.75, 0.5)
    for k in range(3):
        boite(pose(0.02 * k, -0.35 - 0.42 * k, 0), 0.95, 0.38, 0.05, g[1], 0.02)
    for x, y, r in ((-1.5, -1.35, 0.17), (1.35, -1.5, 0.14)):
        rocher(x, y, 0.04, r, r, r * 0.8, g[0], x)
    herbe_n(rng, 22, lambda x, y: abs(x) < 0.7 and y < 0)
    return B.fini(**CADRES['remparts'])


def aire_nain():
    """L'Antre du dragon : une caverne taillée, des chaînes de bronze, la lave canalisée."""
    rng = hasard(33)
    sol_n(51)
    g = granit()
    r1 = matiere('rocN', '#5d5c66', '#83818a', 1.5, bas=-0.4, haut=3.6)
    boite(pose(0.05, 0.85, 0), 2.9, 1.5, 0.95, g[0], 0.08)
    boite(pose(0.05, 0.75, 0.9), 2.2, 1.35, 0.55, g[2], 0.08)
    boite(pose(0.05, 0.6, 1.42), 1.65, 1.25, 0.5, g[0], 0.07)
    for x, y, h, r in ((-1.25, 1.2, 2.6, 0.5), (1.35, 1.2, 2.85, 0.5), (-0.5, 1.6, 3.0, 0.42), (0.6, 1.65, 3.2, 0.44)):
        tour_de(pose(x, y, 0, x), [(r, 0), (r * 0.8, h * 0.5), (r * 0.55, h * 0.8), (0.02, h)], r1, n=5, lisse=False)
    # La gueule : un fronton de bronze, des crocs de pierre
    f = pose(0.05, 0.1, 0)
    plaque(f @ pose(0, -0.15, 0), [(-0.95, 0), (0.95, 0), (0.95, 0.8), (0.5, 1.3), (-0.5, 1.3), (-0.95, 0.8)], 0.3, g[1], 0.03)
    plaque(f @ pose(0, -0.2, 0), [(-0.7, 0), (0.7, 0), (0.7, 0.68), (0.36, 1.05), (-0.36, 1.05), (-0.7, 0.68)], 0.3, braise(1.3), 0)
    plaque(f @ pose(0, -0.23, 0), [(-0.58, 0), (0.58, 0), (0.58, 0.6), (0.3, 0.92), (-0.3, 0.92), (-0.58, 0.6)], 0.3, noir(), 0)
    for k in range(5):
        u = -0.4 + 0.2 * k
        baton((u, -0.2, 0.98 - 0.35 * max(0, abs(u) - 0.25)), (u, -0.22, 0.62), 0.075, 0.008, bronze(), 6)
    for s in (-1, 1):
        rune(f @ pose(0, -0.3, 0), 0.83 * s, 0.3, 0.32, 0 if s < 0 else 1)
        # Les anneaux et les chaînes qui montent au nid
        P0, P1 = Vector((0.05 + 1.35 * s, -0.25, 0.25)), Vector((0.05 + 0.78 * s, 0.05, 1.85))
        boite(pose(0.05 + 1.35 * s, -0.25, 0), 0.42, 0.42, 0.25, g[2], 0.04)
        for k in range(9):
            t = k / 8
            q = P0.lerp(P1, t) - Vector((0, 0, 0.22 * math.sin(PI * t)))
            tour_de(pose(*q, 0.4 * s, PI / 2 if k % 2 else 0.5, 0.3), [(0.06, -0.025), (0.11, -0.025), (0.11, 0.025), (0.06, 0.025), (0.06, -0.025)], bronze(), n=12)
    # Le nid : une couronne de bronze garnie de paille
    N = Vector((0.05, 0.5, 1.92))
    tour_de(pose(*N), [(0.7, -0.05), (0.84, 0.16), (0.8, 0.24), (0.7, 0.2)], bronze(), n=10, lisse=False)
    tour_de(pose(*N), [(0.62, 0), (0.74, 0.2), (0.6, 0.2), (0.45, 0.1)], matiere('paille', '#a8823c', '#caa456', 5), n=24)
    for k in range(10):
        a = TAU * (k + 0.5) / 10
        baton(N + Vector((0.78 * math.cos(a), 0.78 * math.sin(a), 0.15)), N + Vector((0.95 * math.cos(a), 0.95 * math.sin(a), 0.42)), 0.06, 0.01, bronze(), 6)
    # La lave, dans ses rigoles
    for s, y1 in ((-1, -1.5), (1, -1.35)):
        boite(pose(1.0 * s, (-0.2 + y1) / 2, 0), 0.34, abs(y1 + 0.2), 0.1, g[2], 0.02)
        boite(pose(1.0 * s, (-0.2 + y1) / 2, 0.05), 0.18, abs(y1 + 0.2) - 0.05, 0.07, braise(), 0.01)
    for a in (-0.4, 0.45):
        for z, n in ((0, 2), (1, 1)):
            for i in range(n):
                boite(pose(a + (i - (n - 1) / 2) * 0.24, -1.45, z * 0.11, 0.1), 0.21, 0.36, 0.1, ors(), 0.025)
    for x, y, r in ((-1.8, -0.7, 0.2), (1.85, -0.6, 0.2)):
        rocher(x, y, 0.05, r, r, r * 0.8, r1, x)
    lampe(0, -0.75, 0.45, 20, (1, 0.45, 0.12))
    return B.fini(**CADRES['aire'])


def piece(x, y, z, rng, a=0.0):
    tour_de(pose(x, y, z, a, rng.uniform(-0.4, 0.4), rng.uniform(-0.4, 0.4)), [(0.075, 0), (0.075, 0.025)], ors(), n=12)


def coffre(x, y, rz, e=1.0, ouvert=False):
    m = pose(x, y, 0, rz) @ Matrix.Scale(e, 4)
    boite(m, 0.6, 0.4, 0.3, planche(), 0.03)
    for u in (-0.24, 0, 0.24):
        boite(m @ pose(u, 0, 0), 0.06, 0.43, 0.31, bronze(), 0.01)
    if ouvert:
        boite(m @ pose(0, 0, 0.27), 0.52, 0.32, 0.07, ors(), 0.03)
        boite(m @ pose(0, 0.22, 0.3, 0, -0.35), 0.6, 0.08, 0.34, planche(), 0.03)
    else:
        boite(m @ pose(0, 0, 0.3), 0.6, 0.4, 0.13, planche(), 0.05)
        boite(m @ pose(0, -0.2, 0.22), 0.12, 0.05, 0.14, ors(), 0.02)


def entrepot_nain():
    """La Chambre forte : une porte ronde, épaisse comme un bras, et ce qu'elle garde."""
    rng = hasard(15)
    sol_n(57)
    g = granit()
    f = bloc(-0.35, 0.75, 2.6, 1.6, 1.55, rng, 0.55, 0.55, n=4)
    for s in (-1, 1):
        boite(f @ pose(1.15 * s, -0.08, 0), 0.3, 0.24, 1.55, g[1], 0.03)
        for z in (0.35, 1.05):
            boite(f @ pose(1.15 * s, -0.1, z), 0.36, 0.28, 0.12, bronze(), 0.02)
    # L'ouverture ronde et la porte, ouverte sur l'or
    R = 0.62
    tour_de(f @ pose(0, 0.02, 0.78, 0, PI / 2), [(R * 1.25, 0), (R * 1.25, 0.16)], bronze(), n=36)
    tour_de(f @ pose(0, -0.13, 0.78, 0, PI / 2), [(R, 0), (R, 0.06)], noir(), n=32)
    for k in range(12):
        a = TAU * k / 12
        boule(f @ pose(R * 1.13 * math.cos(a), -0.15, 0.78 + R * 1.13 * math.sin(a)), 0.05, 0.05, 0.05, fer())
    for k in range(26):
        u = rng.uniform(-0.42, 0.42)
        piece(-0.35 + u, -0.28 - rng.uniform(0, 0.12), 0.26 + 0.3 * (1 - abs(u) / 0.45) * rng.random(), rng)
    boule(f @ pose(0, -0.1, 0.3), 0.42, 0.1, 0.25, ors(), 0.3, 3)
    m = f @ pose(-1.0, -0.5, 0.78, 1.0)
    tour_de(m @ pose(0, 0, 0, 0, PI / 2), [(R, 0), (R, 0.1), (R * 0.85, 0.1), (R * 0.85, 0.2)], bronze(), n=32)
    for k in range(4):
        a = TAU * k / 8
        baton(m @ Vector((0.34 * math.cos(a), -0.26, 0.34 * math.sin(a))), m @ Vector((-0.34 * math.cos(a), -0.26, -0.34 * math.sin(a))), 0.035, 0.035, fer(), 7)
    boule(m @ pose(0, -0.26, 0), 0.09, 0.09, 0.09, ors())
    # Dehors : coffres, lingots, tonneaux, caisses
    coffre(1.5, -0.35, -0.3, 1.0, True)
    coffre(1.15, -1.05, 0.2, 0.9)
    for x, y in ((1.75, 0.45), (1.4, 0.75)):
        tonneau(x, y, 0, 0.27, 0.62)
    caisse(1.55, 0.6, 0.63, 0.2, 0.38)
    for z, n in ((0, 4), (1, 3), (2, 2)):
        for i in range(n):
            boite(pose(0.1 + (i - (n - 1) / 2) * 0.27, -1.45, z * 0.13, 0.05), 0.24, 0.42, 0.12, ors(), 0.03)
    for x, y in ((1.15, -0.55), (1.3, -0.72), (0.75, -1.15), (-0.5, -1.25)):
        piece(x, y, 0.01, rng)
    herbe_n(rng, 14)
    return B.fini(**CADRES['entrepot'])


def hopital_nain():
    """Les Bains de vapeur : un bassin brûlant, des tuyaux de cuivre, et l'on ressort guéri."""
    rng = hasard(18)
    sol_n(61)
    g = granit()
    f = bloc(-0.75, 0.85, 1.85, 1.5, 1.2, rng, toit=0, fen=(-0.68, 0.68), n=4)
    vert = matiere('porteH', '#3b8a68', '#5db48d', 4)
    porte_n(f, 0, 0.56, 0.84, vert, False)
    # La coupole de cuivre verdi et l'enseigne : une feuille sur un bouclier
    tour_de(pose(-0.75, 0.85, 1.33), [(0.85 * math.cos(t), 0.75 * math.sin(t)) for t in [PI / 2 * i / 8 for i in range(8)]] + [(0.16, 0.75)], matiere('verdi', '#2f8f7a', '#6cc9ac', 2.5), n=28)
    tour_de(pose(-0.75, 0.85, 2.05), [(0.2, 0), (0.2, 0.2), (0.27, 0.22), (0.27, 0.3)], bronze(), n=18)
    vapeur(-0.75, 0.85, 2.5, 0.2, rng, 4)
    tour_de(f @ pose(0, -0.2, 1.38, 0, PI / 2), [(0.27, 0), (0.27, 0.07)], ors(), n=8, lisse=False)
    plaque(f @ pose(0, -0.3, 1.24), [(0, 0), (0.11, 0.08), (0.12, 0.2), (0, 0.3), (-0.12, 0.2), (-0.11, 0.08)], 0.05, matiere('feuille', '#2f9c5a', '#58c97c', 3))
    # Le bassin fumant
    X, Y = 1.05, -0.55
    boite(pose(X, Y, 0), 1.75, 1.5, 0.3, g[1], 0.05)
    boite(pose(X, Y, 0.2), 1.35, 1.1, 0.12, matiere('eauB', '#3fb0c8', '#b4f0f4', 2.5, lueur=0.4, rugosite=0.2), 0.02)
    for u, v, r in ((-0.35, 0.3, 0.2), (0.3, 0.1, 0.17), (0.05, -0.15, 0.14)):
        vapeur(X + u, Y + v, 0.5, r, rng, 3)
    boite(pose(X - 0.95, Y - 0.35, 0), 0.34, 0.6, 0.15, g[2], 0.02)
    # La tête de nain qui crache l'eau, et ses tuyaux
    boite(pose(X + 0.2, 0.55, 0), 0.9, 0.5, 1.05, g[0], 0.05)
    boule(pose(X + 0.2, 0.28, 0.72), 0.21, 0.13, 0.21, bronze())
    plaque(pose(X + 0.2, 0.18, 0.3), [(-0.2, 0.45), (0.2, 0.45), (0.13, 0.12), (0, -0.02), (-0.13, 0.12)], 0.1, bronze(), 0.01)
    baton((X + 0.2, 0.16, 0.55), (X + 0.2, -0.02, 0.28), 0.06, 0.08, matiere('eauB', '#3fb0c8', '#b4f0f4', 2.5, lueur=0.4, rugosite=0.2), 8)
    tuyau([(X + 0.2, 0.6, 1.0), (X + 0.2, 0.6, 1.35), (X - 0.9, 0.6, 1.35), (X - 0.9, 0.6, 1.0)], 0.07)
    tuyau([(X + 0.55, 0.55, 0.15), (X + 0.85, 0.55, 0.15), (X + 0.85, 0.55, 1.15)], 0.07)
    tour_de(pose(X + 0.85, 0.55, 1.1), [(0.1, 0), (0.16, 0.06), (0.16, 0.14)], bronze(), n=14)
    # Les serviettes, les flacons
    boite(pose(-1.55, -0.75, 0), 0.85, 0.36, 0.28, planche(), 0.03)
    for k in range(3):
        boite(pose(-1.75, -0.75, 0.28 + 0.08 * k), 0.32, 0.28, 0.075, matiere('toile', '#cfc4a4', '#ece3c8', 3) if k != 1 else vert, 0.03)
    for k, co in enumerate((('#a5301f', '#e86a4a'), ('#2f7d5a', '#6cd39a'))):
        tour_de(pose(-1.4 + 0.2 * k, -0.78, 0.28), [(0.07, 0), (0.08, 0.14), (0.03, 0.2), (0.04, 0.26)], matiere(f'flacon{k}', *co, 3, lueur=0.2), n=12)
    herbe_n(rng, 14, lambda x, y: y < 0 and x > 0)
    return B.fini(**CADRES['hopital'])


def guilde_nain():
    """La Taverne de la guilde : les affaires s'y traitent autour d'un tonneau."""
    rng = hasard(25)
    sol_n(67)
    g = granit()
    f = bloc(-0.1, 0.85, 2.9, 1.7, 1.3, rng, toit=0, fen=(-1.05, 1.05), n=7)
    f2 = bloc(-0.1, 0.9, 2.2, 1.35, 0.85, rng, 0.85, 0.4, (-0.7, 0.7), 3, 1.42)
    porte_n(f, 0, 0.78, 1.05, planche())
    # Le grand tonneau au fronton, avec son robinet, et la cheminée
    tour_de(f2 @ pose(0, 0.0, 0.5, 0, PI / 2), [(0.36, -0.1), (0.42, 0.12), (0.38, 0.34)], planche(), n=26)
    for z in (0.0, 0.24):
        tour_de(f2 @ pose(0, -z, 0.5, 0, PI / 2), [(0.44, 0), (0.44, 0.07)], fer(), n=26)
    baton(f2 @ Vector((0, -0.34, 0.35)), f2 @ Vector((0, -0.52, 0.35)), 0.045, 0.045, ors(), 8)
    boite(pose(-1.2, 1.3, 1.3), 0.5, 0.5, 2.0, g[0], 0.04)
    boite(pose(-1.2, 1.3, 3.25), 0.62, 0.62, 0.14, bronze(), 0.02)
    vapeur(-1.2, 1.3, 3.55, 0.2, rng, 3)
    # Les bannières des alliés, et la chope de l'enseigne
    co = [matiere('rougeC', '#a8342a', '#cf4d3b', 3), matiere('drap', '#20306e', '#2e479a', 3), matiere('drapV', '#256b45', '#38935f', 3)]
    etendard(-1.45, -0.55, 1.5, co[0])
    etendard(1.55, -0.45, 1.5, co[1])
    etendard(-1.95, -0.1, 1.35, co[2])
    baton(f @ Vector((0.72, -0.05, 1.18)), f @ Vector((0.72, -0.5, 1.18)), 0.04, 0.04, fer(), 7)
    X, Y, Z = 0.62, -0.42, 0.75
    tour_de(pose(X, Y, Z), [(0.14, 0), (0.15, 0.28)], bronze(), n=18)
    boule(pose(X, Y, Z + 0.3), 0.17, 0.17, 0.08, matiere('mousse', '#f3ead0', '#fffdf2', 3))
    # Les tables-tonneaux, les tabourets et les chopes
    for x, y in ((0.95, -1.2), (-0.75, -1.35)):
        tonneau(x, y, 0, 0.25, 0.48)
        tour_de(pose(x, y, 0.48), [(0.36, 0), (0.36, 0.06)], planche(), n=22)
        for a in (-0.15, 0.15):
            tour_de(pose(x + a, y - 0.05, 0.54), [(0.06, 0), (0.065, 0.13)], bronze(), n=12)
            boule(pose(x + a, y - 0.05, 0.68), 0.07, 0.07, 0.035, matiere('mousse', '#f3ead0', '#fffdf2', 3))
        for a in (0.3, 2.7):
            tour_de(pose(x + 0.58 * math.cos(a), y + 0.4 * math.sin(a), 0), [(0.14, 0), (0.12, 0.26), (0.16, 0.3)], bois(), n=14)
    for k in range(2):
        tonneau(1.75, 0.35 + 0.0 * k, 0.62 * k, 0.27, 0.6)
    herbe_n(rng, 14, lambda x, y: abs(x) < 0.6 and y < 0)
    return B.fini(**CADRES['guilde'])


def relais_nain():
    """La Vigie des crêtes : un piton rocheux, une tourelle de granit et un feu d'alarme."""
    rng = hasard(28)
    sol_n(71)
    g = granit()
    x, y = -0.4, 0.65
    roc = matiere('rocN', '#5d5c66', '#83818a', 1.5, bas=-0.4, haut=3.6)
    def onde(a, i):
        return 1 + 0.3 * noise.noise(Vector((math.cos(a) * 1.5, math.sin(a) * 1.5, 3 + i * 0.55)))
    tour_de(pose(x, y, 0), [(1.35, -0.2), (1.05, 0.45), (0.82, 1.1), (0.72, 1.75), (0.75, 2.0)], roc, n=11, lisse=False, onde=onde)
    for k in range(13):  # l'escalier taillé dans la roche
        a = -2.7 + 0.2 * k
        z = 0.12 + 0.145 * k
        r = 1.28 - 0.3 * z + 0.1
        boite(pose(x + r * math.cos(a), y + r * math.sin(a), z - 0.22, a), 0.5, 0.3, 0.26, g[1], 0.03)
    boite(pose(x, y, 1.95), 1.75, 1.6, 0.2, g[2], 0.04)
    boite(pose(x, y, 2.13), 1.05, 1.0, 1.0, g[0], 0.05)
    f = pose(x, y - 0.5, 2.13)
    assises(f, 1.0, 0.9, rng, 2)
    boite(f @ pose(-0.15, -0.02, 0), 0.36, 0.08, 0.62, bronze(), 0.02)
    meurtriere_n(f, 0.28, 0.35, 0.14, 0.28)
    meurtriere_n(pose(x + 0.525, y, 2.13, PI / 2), 0, 0.35, 0.16, 0.3)
    for s in (-1, 1):
        for u in (-0.75, -0.3, 0.3, 0.75):
            if s < 0 or abs(u) > 0.5:
                boite(pose(x + u, y + 0.72 * s, 2.13), 0.2, 0.16, 0.24, g[1], 0.03)
    boite(pose(x, y, 3.1), 1.3, 1.25, 0.15, g[2], 0.03)
    for s in (-1, 1):
        for t in (-1, 1):
            boite(pose(x + 0.5 * s, y + 0.48 * t, 3.22), 0.15, 0.15, 0.5, bronze(), 0.02)
    tour_de(pose(x, y, 3.24), [(0.14, 0), (0.33, 0.24), (0.28, 0.24)], bronze(), n=16)
    flamme(x, y, 3.42, 0.2, 0.5, braise())
    pyramide(x, y, 3.72, 0.72, 0.7, 0.62, toit_n())
    boule(pose(x, y, 4.36), 0.09, 0.09, 0.09, ors())
    # La longue-vue de bronze
    baton((x + 0.62, y - 0.62, 2.15), (x + 0.62, y - 0.62, 2.62), 0.045, 0.045, fer(), 7)
    baton((x + 0.4, y - 0.48, 2.6), (x + 1.1, y - 0.95, 2.82), 0.09, 0.15, bronze(), 14)
    # En bas : la table des cartes, la borne, les vivres
    for u in (-0.32, 0.32):
        boite(pose(1.25 + u, -0.85, 0), 0.12, 0.45, 0.4, g[1], 0.02)
    boite(pose(1.25, -0.85, 0.4), 0.95, 0.58, 0.08, g[2], 0.02)
    plan_bleu(pose(1.25, -0.87, 0.48, 0.08), 0.66, 0.42)
    boite(pose(-1.7, -0.9, -0.03), 0.4, 0.28, 0.85, g[1], 0.05)
    rune(pose(-1.7, -1.04, 0), 0, 0.3, 0.36, 2)
    tonneau(1.6, 0.35, 0, 0.27, 0.6)
    caisse(1.25, 0.6, 0, 0.2, 0.42)
    brasero(0.65, -1.35, 0.5)
    herbe_n(rng, 18)
    return B.fini(**CADRES['relais'])
