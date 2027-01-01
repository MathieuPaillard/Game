"""Le campement de repos d'une armée, un par peuple : sa tente, son feu, un soigneur penché sur un blessé, un autre qui se remet.

  blender -b --factory-startup -P scripts/campement.py -- humains@4 elfes@c1

@0 à @7 : la boucle du repos (le feu danse, le soigneur enroule son bandage, le blessé respire, la bannière flotte).
@c0 à @c2 : on le monte, les piquets et les sacs d'abord, puis la tente nue, puis tout le monde s'installe.
→ rendus/carte/b_campement-<peuple>_r<i>.png et _c<i>.png, puis exporter_campement.py (PIXELS, ECH).
"""
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import modeles as MO  # noqa: E402
import peuples as P  # noqa: E402
from troupes import *  # noqa: E402,F403
from troupes import K, R, TAU, Homme  # noqa: E402

N = 8  # les images de la boucle
COTE, MILIEU = 6.3, 1.0
blanc = lambda: matiere('bandage', '#d8d2c2', '#f6f2e6', 4)
paille = lambda: matiere('paille', '#a8853e', '#d2b062', 6)


def banniere(x, y, h, mat, orne, t, hampe):
    """Une bannière au vent : la toile ondule à chaque image."""
    baton((x, y, 0), (x, y, h), 0.045, 0.035, hampe, 8)
    boule(pose(x, y, h + 0.05), 0.075, 0.075, 0.09, orne)
    n, l, w = 8, 0.95, 0.56
    s, f = [], []
    for i in range(n + 1):
        u = i / n
        d = 0.13 * u * math.sin(TAU * (t - u * 0.9))
        for z in (0, -1):
            pointe = 0.2 * w * (u > 0.99) * (1 if z else -1)
            s.append((x + 0.04 + l * u, y + d, h - 0.08 + z * w + pointe - 0.05 * u))
    for i in range(n):
        f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    maillage('toile', s, f, mat, lisse=True).modifiers.new('e', 'SOLIDIFY').thickness = 0.035
    i = n // 2  # un disque brodé
    d = 0.13 * 0.5 * math.sin(TAU * (t - 0.45))
    boule(pose(x + 0.04 + l * 0.5, y + d - 0.03, h - 0.08 - w / 2), 0.13, 0.03, 0.13, orne)


def foyer(x, y, t, mats, r=0.3, bois_=None):
    """Un feu de camp : trois langues de flamme qui grandissent tour à tour."""
    for k in range(8):
        a = TAU * k / 8
        boule(pose(x + r * math.cos(a), y + r * math.sin(a), 0.05), 0.1, 0.09, 0.08, matiere('galet', '#5f5f69', '#85848c', 3), 0.3, k)
    for a in (0.3, 1.4, 2.5):
        baton((x - 0.24 * math.cos(a), y - 0.24 * math.sin(a), 0.06), (x + 0.24 * math.cos(a), y + 0.24 * math.sin(a), 0.17), 0.055, 0.045, bois_ or bois(), 7)
    for k, (dx, dy, e) in enumerate(((0, 0, 1), (-0.12, -0.05, 0.62), (0.12, -0.06, 0.55))):
        v = math.sin(TAU * (t * (1 if k else 2) + k / 3))
        MO.flamme(x + dx, y + dy, 0.1, r * 0.62 * e, r * 2.1 * e * (1 + 0.2 * v), mats[min(k, len(mats) - 1)], 0.12 * math.sin(TAU * (t + k / 3)))
    lampe(x, y - 0.3, 0.7, 9 + 2 * math.sin(TAU * 2 * t), (1, 0.55, 0.2))


def marmite(x, y, t, mat):
    """Une marmite sur son trépied, et sa vapeur."""
    for k in range(3):
        a = TAU * k / 3 + 0.5
        baton((x + 0.36 * math.cos(a), y + 0.36 * math.sin(a), 0), (x, y, 1.02), 0.03, 0.03, bois(), 6)
    baton((x, y, 1.0), (x, y, 0.72), 0.014, 0.014, mat, 5)
    tour_de(pose(x, y, 0.46), [(0.06, 0), (0.18, 0.06), (0.2, 0.17), (0.17, 0.24), (0.19, 0.27)], mat, n=18)


def caisse(x, y, rz, mat, cercle, h=0.3):
    m = pose(x, y, h / 2, rz)
    boite(m, 0.46, 0.36, h, mat, 0.03)
    for s in (-1, 1):
        boite(m @ pose(0.15 * s, 0, 0), 0.05, 0.385, h + 0.02, cercle, 0.01)


def bandage(h, k, tete=True):
    if tete:
        k.tour((0, -0.03, h.t + 0.08), [(0.3, 0), (0.305, 0.06), (0.29, 0.13)], blanc(), 20)


def blesse(x, y, rz, race, e, t, habit, couche, poils=None):
    """Un blessé couché sur sa paillasse, la tête à gauche : sa couverture se soulève quand il respire."""
    souffle = 0.02 * math.sin(TAU * t)
    m = K(x, y, rz)
    m.boite((0.05, 0, 0.07), (1.66, 0.72, 0.13), paille(), 0.05)
    m.boite((-0.62, 0, 0.18), (0.34, 0.5, 0.13), blanc(), 0.05)
    # Couché sur le dos, la tête à gauche sur l'oreiller, un peu tourné vers nous.
    couche_ = Matrix(((0, 0, -1, 0), (1, 0, 0, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
    pieds = 0.62 if race != 'nain' else 0.46
    k = K(m=m.m @ pose(pieds, 0, 0.3) @ Matrix.Rotation(R(34), 4, 'X') @ couche_ @ Matrix.Scale(e, 4), e=e)
    h = Homme(k, race, habit=habit, mains=((-0.3, -0.34, 0.66), (0.3, -0.34, 0.72)))
    if poils:
        poils(h)
    bandage(h, k)
    m.boule((0.36, -0.02, 0.27 + souffle), (0.5, 0.39, 0.24 + souffle), couche)


def soigneur(x, y, rz, race, e, t, robe, orne, parure=None):
    """Penché sur le blessé, il enroule un bandage : sa main tourne, la bande se déroule."""
    a = TAU * t
    k = K(m=pose(x, y, 0, R(rz)) @ pose(0, 0, 0, 0, R(13 + 2.5 * math.sin(a))) @ Matrix.Scale(e, 4), e=e)
    main = (0.36 + 0.12 * math.cos(a), -0.52, 0.72 + 0.14 * math.sin(a))
    h = Homme(k, race, robe=robe, habit=robe, mains=((-0.26, -0.56, 0.62), main))
    h.ceinture(orne)
    k.tube([(-0.26, -0.6, 0.62), (0.05, -0.64, 0.58 + 0.03 * math.sin(a)), main], (0.035, 0.035), blanc())
    k.tour((main[0], main[1] - 0.06, main[2]), [(0.01, -0.07), (0.09, -0.07), (0.09, 0.07), (0.01, 0.07)], blanc(), 14, rot=(0, 90, 0))
    if parure:
        parure(h, k)


def assis(x, y, rz, race, e, t, habit, siege, parure=None):
    """Un soldat assis près du feu, le bras en écharpe ; il dodeline."""
    boule(pose(x, y, 0.14), 0.3, 0.28, 0.2, siege, 0.15, 3)
    k = K(m=pose(x, y, -0.16 * e, R(rz)) @ pose(0, 0, 0, 0, R(3 * math.sin(TAU * t)), R(2 * math.cos(TAU * t))) @ Matrix.Scale(e, 4), e=e)
    h = Homme(k, race, habit=habit, mains=((-0.12, -0.38, 0.72), (0.42, -0.36, 0.52)))
    k.tube([(0.2, -0.16, 1.02), (0.02, -0.4, 0.78), (-0.3, -0.24, 0.66), (-0.24, 0.1, 1.04)], (0.05, 0.05), blanc())
    if parure:
        parure(h, k)
    else:
        bandage(h, k)


# --- La tente de chaque peuple, avec ses piquets ---


def tente_humaine(nue):
    """Une tente de toile blanche et bleue, à deux pans."""
    toile, b, or__ = matiere('toileH', '#c8c0aa', '#ece6d4', 2.4), bleu(), or_()
    x, y, l, w, h = -0.85, 0.75, 1.9, 0.98, 1.75
    for s in (-1, 1):
        for k in (-1, 1):
            baton((x + w * k, y + l / 2 * s, 0), (x - 0.08 * k, y + l / 2 * s, h + 0.12), 0.045, 0.035, bois(), 7)
    baton((x, y - l / 2 - 0.1, h), (x, y + l / 2 + 0.1, h), 0.04, 0.04, bois(), 7)
    if nue == 0:
        return
    for s in (-1, 1):
        for i in range(5):  # des bandes, tour à tour blanches et bleues
            y0, y1 = y - l / 2 + l * i / 5, y - l / 2 + l * (i + 1) / 5
            c = [(x, y0, h), (x, y1, h), (x + w * 0.52 * s, y1, h * 0.43), (x + w * 0.52 * s, y0, h * 0.43), (x + w * 1.05 * s, y1, 0.02), (x + w * 1.05 * s, y0, 0.02)]
            maillage('pan', c, [(0, 1, 2, 3), (3, 2, 4, 5)], b if i % 2 else toile, lisse=True).modifiers.new('e', 'SOLIDIFY').thickness = 0.05
    m = pose(x, y - l / 2 - 0.02, 0)
    plaque(m, [(-w * 0.96, 0), (w * 0.96, 0), (0, h * 0.96)], 0.05, toile)
    plaque(m @ pose(0, -0.05, 0), [(-w * 0.42, 0), (w * 0.42, 0), (0.0, h * 0.72)], 0.05, noir())
    plaque(m @ pose(0, -0.08, 0), [(-w * 0.5, 0), (-w * 0.4, 0), (0, h * 0.72), (0, h * 0.84)], 0.04, or__)
    plaque(m @ pose(0, -0.08, 0), [(w * 0.4, 0), (w * 0.5, 0), (0, h * 0.84), (0, h * 0.72)], 0.04, or__)
    boule(pose(x, y - l / 2 - 0.1, h + 0.06), 0.09, 0.09, 0.11, or__)


def tente_elfe(nue):
    """Un abri de grandes feuilles, sur des branches courbées, et ses lanternes de lune."""
    x, y, r, h = -0.8, 0.75, 0.98, 1.0
    for k in range(6):
        a = TAU * k / 6 + 0.26
        c, s = math.cos(a), math.sin(a)
        P.courbe([(x + r * c, y + r * s, 0), (x + r * 1.12 * c, y + r * 1.12 * s, h * 0.55), (x + r * 0.82 * c, y + r * 0.82 * s, h * 1.05), (x, y, h * 1.42)], 0.05, 0.03, P.vivant(), 7)
    if nue == 0:
        return
    tour_de(pose(x, y, 0.02), [(r * 0.98, 0), (r * 1.08, h * 0.5), (r * 0.98, h * 0.98)], matiere('voileE', '#3f8a72', '#6cbc9c', 2.2), n=40, onde=lambda a, i: 1 + 0.03 * math.cos(12 * a))
    P.toit_feuille(x, y, h * 0.92, r * 0.98, 0.95, petales=8)
    m = pose(x + 0.1, y - r * 1.09, 0)
    plaque(m, P.ogive(0.86, 1.0), 0.07, P.argent())
    plaque(m @ pose(0, -0.05, 0), P.ogive(0.66, 0.86), 0.07, noir())
    for s in (-1, 1):
        P.lanterne(x + 0.1 + 0.58 * s, y - r * 1.02, 0.98, 0.075)


def tente_naine(nue):
    """Une tente basse et carrée, de cuir épais, cerclée de bronze et lestée de pierres."""
    x, y, w, h = -0.85, 0.72, 0.98, 0.72
    br, ard = P.bronze(), matiere('cuirN', '#6b4630', '#916444', 2.4)
    for a in (-1, 1):
        for b in (-1, 1):
            boite(pose(x + w * a, y + w * 0.86 * b, 0.36), 0.13, 0.13, 0.72, bois(), 0.02)
            boite(pose(x + w * a, y + w * 0.86 * b, 0.7), 0.17, 0.17, 0.09, br, 0.02)
    if nue == 0:
        return
    boite(pose(x, y, h / 2), 2 * w, 1.72 * w, h, ard, 0.04)
    P.pyramide(x, y, h, w * 1.16, w * 1.02, 0.86, matiere('toitNt', '#3f5668', '#5f7d92', 2.2), 0.16)
    for s in (-1, 1):
        baton((x + w * 1.15 * s, y - w * 1.02, h + 0.02), (x + 0.16 * s, y - 0.14, h + 0.86), 0.045, 0.045, br, 7)
    boite(pose(x, y - w * 1.0, h + 0.03), 2.34 * w, 0.07, 0.09, br, 0.015)
    boite(pose(x, y, h + 0.9), 0.36, 0.34, 0.1, br, 0.02)
    m = pose(x, y - w * 0.87, 0)
    plaque(m, [(-0.38, 0), (0.38, 0), (0.38, 0.5), (0.24, 0.66), (-0.24, 0.66), (-0.38, 0.5)], 0.06, br)
    plaque(m @ pose(0, -0.04, 0), [(-0.3, 0), (0.3, 0), (0.3, 0.45), (0.18, 0.57), (-0.18, 0.57), (-0.3, 0.45)], 0.06, noir())
    for i, (dx, dy) in enumerate(((-1.08, -0.72), (1.1, -0.6), (-1.1, 0.1), (-0.66, -0.98))):
        boule(pose(x + dx * w, y + dy * w, 0.1), 0.19, 0.16, 0.14, matiere('galet', '#5f5f69', '#85848c', 3), 0.25, i)


def tente_orc(nue):
    """Des peaux cousues sur des troncs, des défenses de part et d'autre de l'entrée."""
    x, y, r, h = -0.85, 0.75, 1.08, 1.62
    rng = hasard(7)
    if nue == 0:
        for k in range(7):
            a = TAU * k / 7
            c, s = math.cos(a), math.sin(a)
            baton((x + r * c, y + r * s, 0), (x - 0.24 * c, y - 0.24 * s, h * 1.25), 0.055, 0.035, P.tronc(), 7)
        return
    P.cuir_tendu(x, y, 0, r, h, rng, 9)
    m = pose(x + 0.06, y - r * 1.02, 0) @ pose(0, 0, 0, 0, R(-24))
    plaque(m, [(-0.4, 0), (0.4, 0), (0.06, 0.98), (-0.06, 0.98)], 0.1, P.rouge_o())
    plaque(m @ pose(0, -0.05, 0), [(-0.3, 0), (0.3, 0), (0, 0.84)], 0.1, noir())
    for s in (-1, 1):
        P.defense(x + 0.06 + 0.5 * s, y - r * 1.08, 0, -s, 0.72)
    P.crane_o(x + 0.06, y - r * 0.72, 1.06, 0.17)


def dessiner(peuple, t, etape):
    """`etape` : 0, 1 ou 2 pendant qu'on le monte ; None une fois monté."""
    monte = etape is None
    arrive = monte or etape == 2
    or__, blond = or_(), matiere('blondE', '#c4a050', '#ecd08a', 4)
    feu_ = [matiere('braiseC', '#ff7a1c', '#ffc24a', 2.5, lueur=0.75), matiere('braiseC2', '#ffa020', '#ffd860', 2.5, lueur=0.9)]
    sx, sy = 0.92, -0.18  # le foyer
    if peuple == 'humains':
        sol, tente, orne = matiere('terreH', '#5d4a34', '#7a6446', 1.8), tente_humaine, or__
        couleur, robe, race, e = bleu(), matiere('robeH', '#cfc8b6', '#f2ecdc', 3), 'humain', 0.72
        cheveux = lambda h: h.cheveux(matiere('brun', '#4a2f1e', '#6e4930', 4))
        parure = lambda h, k: (cheveux(h), k.tour((0, 0, 0.9), [(0.34, -0.03), (0.29, 0.1), (0.17, 0.2)], bleu(), 24))
        couche = matiere('couvH', '#8c3a34', '#b0524a', 3)
    elif peuple == 'elfes':
        sol, tente, orne = matiere('mousseE', '#3f6a3c', '#5d8c50', 1.8), tente_elfe, P.argent()
        couleur, robe, race, e = matiere('vertE', '#24604e', '#38876c', 2.6), matiere('nuitE', '#2c3a6c', '#465a9c', 2.6), 'elfe', 0.72
        cheveux = lambda h: h.cheveux(blond, True)
        parure = lambda h, k: (h.cheveux(matiere('cheveuxL', '#26263c', '#40405e', 4), True), k.tour((0, 0, h.t + 0.13), [(0.335, 0), (0.335, 0.045)], P.argent(), 24))
        couche = matiere('couvE', '#5f8f4a', '#88b868', 3)
        feu_ = [matiere('lueurE', '#4ca8f0', '#b4e4ff', 2.5, lueur=0.7), matiere('lueurE2', '#7cc4fa', '#c8ecff', 2.5, lueur=0.85)]
    elif peuple == 'nains':
        sol, tente, orne = matiere('rocheN', '#57534e', '#77726a', 1.8), tente_naine, P.bronze()
        couleur, robe, race, e = matiere('ardoise', '#4a5260', '#6e7888', 2.2), matiere('robeN', '#8c4a26', '#b4683a', 2.6), 'nain', 0.74
        barbe = matiere('barbeR', '#a4501e', '#d07a3a', 4)
        cheveux = lambda h: h.barbe(barbe, 0.3, 0.26, True)
        parure = lambda h, k: (h.barbe(matiere('barbeB', '#b8b4aa', '#e4e0d6', 4), 0.36, 0.28, True), k.tour((0, 0, h.t + 0.05), [(0.34, 0), (0.34, 0.07), (0.2, 0.27), (0.02, 0.32)], P.bronze(), 24))
        couche = matiere('couvN', '#4a6478', '#6c8ca4', 3)
    else:
        sol, tente, orne = matiere('terreO', '#6b4f38', '#8d6b4a', 1.6), tente_orc, ivoire()
        couleur, robe, race, e = P.rouge_o(), matiere('pagneO', '#8a5a34', '#b07c4c', 3), 'orc', 0.76
        cheveux = None
        parure = lambda h, k: [k.baton((0.06 * s, -0.04, h.t + 0.22), (0.2 * s, 0.02, h.t + 0.58), 0.07, 0.01, P.rouge_o(), 7) for s in (-1, 0, 1)]
        couche = matiere('couvO', '#5c5658', '#827a7a', 4)
    # Le sol foulé, plat, qui se fond dans la carte
    tour_de(pose(0, -0.05, -0.02), [(2.5, 0), (2.42, 0.03), (0.01, 0.05)], sol, n=48, onde=lambda a, i: 1 + 0.05 * math.sin(5 * a + 1) + 0.03 * math.sin(9 * a))
    tente(0 if etape == 0 else 1)
    # Les bagages arrivent les premiers
    caisse(1.72, 0.72, 0.3, bois(), orne)
    caisse(1.3, 1.02, -0.2, bois(), orne, 0.36)
    for dx, z in ((0, 0), (0.15, 0), (0.07, 0.11)):
        tour_de(pose(1.6 + dx, 0.66, 0.37 + z) @ pose(0, 0, 0, 0, math.pi / 2), [(0.01, -0.09), (0.065, -0.09), (0.065, 0.09), (0.01, 0.09)], blanc(), n=14)
    for i, (a, b) in enumerate(((1.95, 0.25), (1.78, 0.12))):
        boule(pose(a, b, 0.15), 0.19, 0.17, 0.2, matiere('sac', '#9a7c50', '#c0a070', 3), 0.1, i)
    if etape == 0:
        return
    banniere(0.62, 1.35, 2.25, couleur, orne, t, P.tronc() if peuple == 'orcs' else bois())
    if not arrive:
        return
    foyer(sx, sy, t, feu_)
    marmite(sx, sy + 0.02, t, P.bronze() if peuple == 'nains' else matiere('ferM', '#3c3e48', '#5a5e6a', 3, rugosite=0.5))
    blesse(-0.72, -1.25, 0, race, e, t if monte else 0, couleur, couche, cheveux)
    if monte:
        soigneur(-0.55, -0.62, 8, race, e, t, robe, orne, parure)
        assis(1.72, -0.95, -24, race, e, t, couleur, matiere('galetS', '#6a6a72', '#8e8e96', 3), (lambda h, k: (cheveux(h), bandage(h, k))) if cheveux else None)


if __name__ == '__main__':
    for nom in sys.argv[sys.argv.index('--') + 1 :]:
        vider()
        try:
            peuple, _, i = nom.partition('@')
            etape = int(i[1:]) if i[0] == 'c' else None
            dessiner(peuple, 0 if etape is not None else int(i) / N, etape)
            d = os.path.join(MO.SORTIE, 'carte')
            os.makedirs(d, exist_ok=True)
            f = os.path.join(d, f'b_campement-{peuple}_{i if etape is not None else "r" + i}.png')
            rendre(os.path.abspath(f), COTE, MILIEU, COTE * 31, pixels=int(os.environ.get('PIXELS', 640)), echantillons=int(os.environ.get('ECH', 12)), aretes=False, ombre_legere=True)
        except Exception:
            traceback.print_exc()
