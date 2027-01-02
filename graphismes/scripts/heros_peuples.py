"""Les héros de chaque peuple, en figurines sur leur socle, comme ceux de heros.py (Ysolde, Thalia, Faëlan, Durgan et Garrok).

  python scripts/heros_peuples.py aldric maelle      (Python avec bpy ; PIXELS, ECH) ; sans nom : les onze
→ rendus/carte/h_<nom>.png, puis src/ui/images/heros/<nom>.webp (384 pixels, sans ombre).
"""
import os
import subprocess
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from heros import *  # noqa: E402,F403
from heros import Corps, K, M, R, TAU, acier, bois, cadre, cuir, hache, socle, tresse  # noqa: E402


def debut(x=0.0):
    k = K(x, 0, 0, 1.0)
    socle(k)
    return k.ici(0, 0, 0.21)


def argent():
    return matiere('argentP', '#a4afc6', '#eaf0fa', 3, rugosite=0.25)


def etoile(k, q, r, mat, n=5):
    pts = [(rr * math.sin(TAU * i / (2 * n)), rr * math.cos(TAU * i / (2 * n))) for i in range(2 * n) for rr in ((r if i % 2 == 0 else r * 0.42),)]
    k.plaque(q, pts[::-1], 0.04, mat)


def soleil(k, q, r, mat=None, coeur=None):
    """Un soleil d'or, de face : douze rayons autour d'un disque."""
    mat = mat or or_()
    pts = [((r if i % 2 == 0 else r * 0.62) * math.sin(TAU * i / 24), (r if i % 2 == 0 else r * 0.62) * math.cos(TAU * i / 24)) for i in range(24)]
    k.plaque(q, pts[::-1], 0.035, mat)
    k.boule((q[0], q[1] - 0.025, q[2]), (r * 0.5, 0.03, r * 0.5), coeur or mat)


def meches(k, c, mat, bas=0.5, avant=-0.2, r=(0.06, 0.016)):
    """Deux longues mèches qui encadrent le visage."""
    z = c.z
    for s in (-1, 1):
        k.courbe([(0.01 * s, -0.17, z + 0.225), (0.15 * s, -0.185, z + 0.15), (0.22 * s, -0.11, z - 0.02), (0.22 * s, -0.15, z - 0.28), (0.19 * s, avant, z - bas)], r, mat, 5)


def robe_longue(k, mat, bord, l=0.54, h=1.06):
    onde = lambda a, i: 1 + (0.06 * math.sin(8 * a) if i < 2 else 0.02 * math.sin(8 * a) if i == 2 else 0)
    k.tour((0, 0.02, 0.01), [(l, 0), (l * 0.93, 0.12), (l * 0.66, h * 0.52), (l * 0.44, h * 0.86), (0.2, h)], mat, 36, onde)
    k.tour((0, 0.02, 0.0), [(l + 0.015, 0), (l - 0.005, 0.07)], bord, 36, onde)


def manches(k, mains, coudes, mat, bord, peau):
    for m, co in zip(mains, coudes):
        m, co = Vector(m), Vector(co)
        d = (m - co).normalized()
        k.baton(co, m - d * 0.03, 0.09, 0.16, mat, 18)
        k.baton(m - d * 0.05, m - d * 0.02, 0.166, 0.17, bord, 18)
        k.boule(m + d * 0.05, 0.075, peau)


# --- Les Humains ---


def aldric():
    """Le chevalier : toute l'armure d'or et d'azur, la grande lance au fanion, et l'écu au cheval."""
    k = debut()
    ac, o, nuit = matiere('acierA', '#8a94aa', '#cdd6e6', 3, rugosite=0.28), or_(), matiere('azurA', '#1d3a86', '#3560bc', 2.6)
    peau, chev = matiere('peauA', '#d8a684', '#f0c8a8', 3), matiere('chevA', '#b88434', '#e4b45c', 4)
    c = Corps(k, peau, 1.14, 1.02, 1.64, 2.03)
    c.jambes(ac, ac, ac, 0.21, 1.0, o)
    c.cape(nuit, 0.46, 0.05, -0.1)
    c.torse(ac, 0.235, nuit, o, 0.34)
    k.boule((0, -0.1, 1.43), (0.26, 0.21, 0.18), ac)
    soleil(k, (0, -0.33, 1.42), 0.1)
    c.ceinture(cuir())
    c.bras(((-0.66, -0.3, 1.24), (0.52, -0.32, 1.1)), ac, ac, cuir(), coudes=((-0.56, 0.0, 1.22), (0.54, 0, 1.24)), e=1.05)
    for s in (-1, 1):
        k.boule((0.36 * s, 0, 1.68), (0.21, 0.2, 0.15), ac)
        k.boule((0.41 * s, 0, 1.57), (0.185, 0.18, 0.13), ac)
        k.tour((0.36 * s, 0, 1.64), [(0.215, 0), (0.212, 0.04)], o, 20)
        k.baton((0.24 * s, 0.14, 0.12), (0.24 * s, 0.3, 0.14), 0.02, 0.02, o, 6)
        k.boule((0.24 * s, 0.33, 0.14), 0.045, o)
    c.tete(('#35689c', '#5c94cc'), chev, dur=0.012)
    z = c.z
    k.boule((0, 0.045, z + 0.06), (0.248, 0.23, 0.245), chev)
    for s in (-1, 1):
        k.courbe([(0.02 * s, -0.19, z + 0.22), (0.16 * s, -0.18, z + 0.14), (0.235 * s, -0.06, z - 0.02)], (0.065, 0.05), chev, 5)
        k.courbe([(0.02 * s, -0.25, z - 0.095), (0.08 * s, -0.25, z - 0.11), (0.14 * s, -0.215, z - 0.14)], (0.028, 0.01), chev, 4)
    k.tour((0, -0.13, z - 0.32), [(0.02, 0), (0.09, 0.07), (0.15, 0.17)], chev, 16)  # le bouc
    k.tour((0, 0.01, z + 0.12), [(0.262, 0), (0.262, 0.05)], o, 26)
    # La lance de joute, son fanion, et l'écu au cheval
    lance(k, (-0.7, -0.32, 0.0), (-0.64, -0.3, 2.75), r=0.036)
    k.tour((-0.672, -0.31, 1.02), [(0.04, 0), (0.17, 0.05), (0.04, 0.24)], o, 18)
    k.nappe([(-0.66, -0.31, 2.48), (-1.28, -0.26, 2.4), (-1.05, -0.3, 2.28), (-1.3, -0.3, 2.12), (-0.66, -0.31, 2.08)], [(0, 1, 2, 3, 4)], nuit, 0.025)
    soleil(k, (-0.85, -0.335, 2.28), 0.1)
    ecu(k, (0.58, -0.44, 1.0), 0.33, 0.9, nuit, o, 10, False)
    t = k.ici(0.58, -0.5, 0.98, R(10), 0, 0, e=0.34)
    t.plaque((0, -0.06, 0), [(-0.42, -0.5), (0.24, -0.5), (0.3, 0.02), (0.5, -0.12), (0.62, 0.1), (0.3, 0.52), (0.16, 0.74), (0.06, 0.56), (-0.24, 0.34), (-0.4, 0.0)], 0.06, o, biseau=0.01)
    return cadre(4.2, 1.55, 118)


def maelle():
    """La guérisseuse : robe blanche et or, voile, bâton au soleil, et une lumière au creux de la main."""
    k = debut()
    blanc, o = matiere('blancM', '#d8d2c4', '#fbf6ea', 2.4), or_()
    azur, peau, chev = matiere('azurM', '#2c5aa0', '#5588d0', 3), matiere('peauM', '#c08a68', '#deb08c', 3), matiere('chevM', '#4a2c1c', '#70462e', 4)
    lum = matiere('lumM', '#f0b93c', '#ffe48a', 3, lueur=0.55)
    c = Corps(k, peau, 0.92, 1.0, 1.58, 1.97)
    robe_longue(k, blanc, o)
    k.plaque((0, -0.4, 0.1), [(-0.13, 0), (0.13, 0), (0.1, 0.9), (-0.1, 0.9)], 0.03, azur, (0, -15, 0))
    for z in (0.28, 0.52):
        soleil(k, (0, -0.505 + 0.24 * z, z), 0.065)
    c.cape(azur, 0.42, 0.05, 0.02)
    c.torse(blanc, 0.19)
    k.boule((0, -0.09, 1.4), (0.21, 0.175, 0.15), blanc)
    k.tour((0, 0, 0.99), [(0.225, 0), (0.218, 0.08)], o, 24)
    mains, co = ((-0.58, -0.3, 1.3), (0.44, -0.48, 1.3)), ((-0.5, 0, 1.2), (0.46, -0.06, 1.2))
    c.bras(mains, blanc, blanc, coudes=co)
    manches(k, mains, co, blanc, o, peau)
    k.tour((0, 0, 1.54), [(0.27, 0), (0.22, 0.09), (0.12, 0.13)], azur, 26)
    soleil(k, (0, -0.25, 1.5), 0.075)
    c.tete(('#5c4024', '#8a6238'), chev, ('#a04a44', '#c8706a'), -0.005, 0.95, True)
    z = c.z
    for s in (-1, 1):
        k.courbe([(0.01 * s, -0.19, z + 0.21), (0.14 * s, -0.19, z + 0.13), (0.21 * s, -0.12, z - 0.06)], (0.055, 0.04), chev, 5)
    k.boule((0, 0.05, z + 0.07), (0.27, 0.25, 0.26), blanc)  # le voile
    for s in (-1, 1):
        k.courbe([(0.03 * s, -0.16, z + 0.28), (0.21 * s, -0.12, z + 0.16), (0.27 * s, -0.03, z - 0.1), (0.3 * s, 0.03, z - 0.4), (0.28 * s, 0.05, z - 0.66)], (0.06, 0.085), blanc, 5)
    k.boule((0, 0.16, z - 0.32), (0.3, 0.12, 0.42), blanc)
    k.tour((0, 0.0, z + 0.17), [(0.262, 0), (0.262, 0.035)], o, 26)
    k.boule((0, -0.262, z + 0.19), (0.035, 0.02, 0.04), lum)
    # Le bâton au soleil, et la lumière dans sa main
    k.baton((-0.64, -0.34, 0.0), (-0.6, -0.34, 2.2), 0.03, 0.034, matiere('boisM', '#8a6a42', '#b8925c', 5), 8)
    soleil(k, (-0.6, -0.34, 2.42), 0.27)
    k.boule((-0.6, -0.39, 2.42), (0.1, 0.05, 0.1), lum)
    k.boule((0.45, -0.56, 1.5), 0.11, lum)
    for i in range(5):
        a = TAU * i / 5
        k.boule((0.45 + 0.22 * math.cos(a), -0.56, 1.62 + 0.16 * math.sin(a) + 0.05 * (i % 2)), 0.028, lum)
    for q in ((0.45, -1.0, 1.55), (-0.6, -0.9, 2.42)):
        p = k.P(q)
        lampe(p.x, p.y, p.z, 4, (1, 0.85, 0.5))
    return cadre(4.0, 1.5, 118)


# --- Les Elfes ---


def lame_courbe(k, q, rz, l, mat, garde, sens=1):
    a = k.ici(*q, 0, 0, R(rz))
    a.baton((0, 0, -0.16), (0, 0, 0.1), 0.03, 0.03, cuir(), 8)
    a.boule((0, 0, -0.18), 0.045, garde)
    a.baton((-0.1, 0, 0.1), (0.1, 0, 0.12), 0.026, 0.026, garde, 8)
    pts = [(-0.045, 0.1), (0.05, 0.1), (0.14, 0.4 * l), (0.15, 0.72 * l), (0.02, 1.08 * l), (-0.01, 0.75 * l), (-0.04, 0.4 * l)]
    if sens < 0:
        pts = [(-x, z) for x, z in pts][::-1]
    a.plaque((0, 0.015, 0), pts, 0.035, mat, biseau=0.006)


def sylvaine():
    """La danseuse de lames : deux lames de lune, une cuirasse d'argent en feuilles, les cheveux au vent."""
    k = debut(0.02)
    vert, arg = matiere('vertS', '#2a6a52', '#4a9a78', 3), argent()
    peau, chev = matiere('peauS', '#dcb292', '#f4d4b6', 3), matiere('chevS', '#c8ccd8', '#f4f6fb', 4)
    lune = matiere('luneS', '#8cc4ec', '#d4eefc', 3, lueur=0.3)
    c = Corps(k, peau, 0.9, 1.08, 1.66, 2.05)
    c.jambes(vert, arg, arg, 0.24, 0.92, arg)
    for i in range(11):  # une jupe de feuilles
        a = R(-100 + 20 * i)
        k.plume((0.2 * math.sin(a), -0.19 * math.cos(a), 1.1), (0.55 * math.sin(a), -0.5 * math.cos(a), -1), 0.46, 0.19, vert if i % 2 else arg, (math.sin(a), -math.cos(a), 0))
    c.torse(vert, 0.19)
    k.tour((0, 0, 1.24), [(0.19, 0), (0.25, 0.14), (0.265, 0.26), (0.22, 0.38)], arg, 26)
    k.boule((0, -0.1, 1.44), (0.215, 0.175, 0.14), arg)
    k.boule((0, -0.275, 1.46), (0.04, 0.025, 0.055), lune)
    k.tour((0, 0, 1.08), [(0.21, 0), (0.205, 0.06)], arg, 24)
    c.bras(((-0.72, -0.34, 1.72), (0.66, -0.36, 1.06)), vert, arg, peau, coudes=((-0.56, -0.04, 1.46), (0.52, -0.04, 1.3)), e=0.94)
    for s in (-1, 1):
        for i in range(3):
            k.plume((0.24 * s, -0.02, 1.74 - 0.04 * i), (s, -0.2, 0.15 - 0.6 * i), 0.28, 0.15, arg, (0, -0.3, 1))
    lame_courbe(k, (-0.73, -0.38, 1.74), -24, 0.86, lune, arg, -1)
    lame_courbe(k, (0.68, -0.4, 1.04), 62, 0.86, lune, arg, 1)
    c.oreilles(True)
    c.tete(('#4a8ab0', '#84c0e0'), chev, ('#a85a5c', '#cc8480'), 0.016, 0.9, True)
    z = c.z
    k.boule((0, 0.05, z + 0.055), (0.248, 0.23, 0.245), chev)
    meches(k, c, chev, 0.46, -0.22)
    for i, (dx, dz) in enumerate(((0.62, -0.1), (0.72, -0.34), (0.5, -0.55))):  # la chevelure, emportée par la danse
        k.courbe([(0.02, 0.2, z + 0.16 - 0.1 * i), (0.24, 0.3, z + 0.1 - 0.12 * i), (0.44, 0.3, z - 0.0 + dz * 0.5), (dx, 0.24, z + dz)], (0.12, 0.02), chev, 5)
    k.tour((0, 0, z + 0.11), [(0.257, 0), (0.257, 0.028)], arg, 26)
    k.plaque((0, -0.262, z + 0.1), [(0, -0.03), (0.035, 0.03), (0, 0.12), (-0.035, 0.03)], 0.025, lune)
    p = k.P((-0.7, -1.0, 2.0))
    lampe(p.x, p.y, p.z, 3, (0.6, 0.85, 1))
    return cadre(4.2, 1.52, 118)


def elenwe():
    """L'astromancienne : une robe de nuit étoilée, un anneau d'étoiles derrière elle, et sa sphère céleste."""
    k = debut()
    robe, arg = matiere('robeE', '#1c4a5c', '#2f7488', 2.4), argent()
    peau, chev = matiere('peauE', '#e0bca0', '#f8dcc4', 3), matiere('chevE', '#d8a84c', '#f6d48a', 4)
    lum, voile = matiere('etoileE', '#8fd0f4', '#d8f2ff', 3, lueur=0.5), matiere('voileE', '#7ab4c8', '#b4e0ec', 3)
    c = Corps(k, peau, 0.88, 1.04, 1.62, 2.0)
    robe_longue(k, robe, arg, 0.56, 1.1)
    for a, z in ((-34, 0.22), (0, 0.26), (34, 0.22), (-18, 0.5), (18, 0.5), (0, 0.74)):
        r = 0.54 - 0.36 * (z - 0.1)
        t = k.ici(r * math.sin(R(a)), -r * math.cos(R(a)) + 0.0, z, R(a), R(-18))
        etoile(t, (0, 0, 0), 0.07, lum)
    c.cape(voile, 0.54, 0.04, 0.0)
    c.torse(robe, 0.185)
    k.boule((0, -0.09, 1.43), (0.21, 0.175, 0.145), robe)
    k.tour((0, 0, 1.02), [(0.218, 0), (0.21, 0.07)], arg, 24)
    k.tour((0, 0, 1.58), [(0.22, 0), (0.17, 0.06), (0.115, 0.085)], arg, 24)
    mains, co = ((-0.6, -0.34, 1.5), (0.46, -0.48, 1.24)), ((-0.5, -0.02, 1.3), (0.46, -0.06, 1.22))
    c.bras(mains, robe, robe, coudes=co)
    manches(k, mains, co, robe, arg, peau)
    # L'anneau d'étoiles
    n = 28
    an = [(0.72 * math.cos(TAU * i / n), 0.34, 2.02 + 0.72 * math.sin(TAU * i / n)) for i in range(n + 1)]
    for a, b in zip(an, an[1:]):
        k.baton(a, b, 0.018, 0.018, arg, 6)
    for i in range(9):
        a = math.pi * (-0.06 + 1.12 * i / 8)
        etoile(k, (0.72 * math.cos(a), 0.31, 2.02 + 0.72 * math.sin(a)), 0.13 if i % 2 == 0 else 0.085, lum)
    # Le bâton et sa sphère
    k.baton((-0.66, -0.38, 0.0), (-0.62, -0.38, 2.12), 0.028, 0.032, matiere('boisE', '#b8a888', '#e0d4b8', 5), 8)
    k.boule((-0.62, -0.38, 2.34), 0.15, lum)
    for rx, rz in ((0, 0), (62, 20), (-62, -20)):
        t = k.ici(-0.62, -0.38, 2.34, R(rz), R(rx))
        pts = [(0.23 * math.cos(TAU * i / 18), 0.23 * math.sin(TAU * i / 18), 0) for i in range(19)]
        for a, b in zip(pts, pts[1:]):
            t.baton(a, b, 0.014, 0.014, arg, 5)
    etoile(k, (0.47, -0.58, 1.5), 0.15, lum)
    for q, r in (((0.3, -0.56, 1.72), 0.06), ((0.64, -0.54, 1.74), 0.075), ((0.5, -0.52, 1.92), 0.05)):
        etoile(k, q, r, lum, 4)
    for q in ((0.47, -1.0, 1.6), (-0.62, -0.95, 2.34)):
        p = k.P(q)
        lampe(p.x, p.y, p.z, 4, (0.65, 0.88, 1))
    c.oreilles(True)
    c.tete(('#5a8ec0', '#9cc8ec'), chev, ('#b4646a', '#d48c8c'), -0.004, 0.9, True)
    z = c.z
    k.boule((0, 0.05, z + 0.055), (0.248, 0.23, 0.25), chev)
    k.boule((0, 0.16, z - 0.3), (0.24, 0.11, 0.48), chev)
    meches(k, c, chev, 0.72, -0.25, (0.065, 0.014))
    k.tour((0, 0.0, z + 0.12), [(0.256, 0), (0.256, 0.028)], arg, 26)
    etoile(k, (0, -0.268, z + 0.17), 0.07, lum)
    return cadre(4.1, 1.55, 118)


def aerin():
    """Le cavalier du vent : manteau qui claque, bois de cerf au casque, longue lance, et son faucon."""
    k = debut()
    vent, cu, arg = matiere('ventA', '#2a7a80', '#4cb0b0', 3), matiere('cuirAe', '#7a5434', '#a87a50', 4), argent()
    peau, chev = matiere('peauAe', '#c89a74', '#e6be98', 3), matiere('chevAe', '#5a3420', '#865238', 4)
    os_, pl = matiere('boisCerf', '#c8b48c', '#ece0c0', 4), matiere('faucon', '#8a6844', '#bc966a', 4)
    c = Corps(k, peau, 0.98, 1.06, 1.66, 2.03)
    c.jambes(cu, cu, arg, 0.25, 0.98, arg)
    c.cape(vent, 0.5, 0.18, 0.5)
    c.torse(vent, 0.205, vent, arg, 0.36)
    k.tour((0, 0, 1.14), [(0.21, 0), (0.25, 0.16), (0.27, 0.3), (0.23, 0.42)], cu, 26)
    for i in range(3):
        k.boite((0, -0.26 - 0.01 * i, 1.22 + 0.09 * i), (0.14, 0.03, 0.025), arg, 0.005)
    c.ceinture(cu, arg)
    c.bras(((-0.68, -0.32, 1.36), (0.7, -0.3, 1.46)), vent, cu, cu, coudes=((-0.54, 0, 1.3), (0.56, -0.02, 1.28)))
    for s in (-1, 1):
        for i in range(2):
            k.plume((0.24 * s, -0.02, 1.74 - 0.05 * i), (s, -0.2, -0.1 - 0.6 * i), 0.3, 0.18, arg, (0, -0.3, 1))
    k.tour((0, 0, 1.6), [(0.28, 0), (0.25, 0.1), (0.16, 0.17)], vent, 24)
    # La lance à feuille d'argent, et ses rubans
    k.baton((-0.76, -0.36, 0.0), (-0.66, -0.34, 2.36), 0.03, 0.03, os_, 8)
    k.plaque((-0.655, -0.34, 2.34), [(-0.03, 0), (0.03, 0), (0.1, 0.16), (0.06, 0.36), (0, 0.5), (-0.06, 0.36), (-0.1, 0.16)], 0.035, arg, biseau=0.006)
    for i in range(2):
        k.courbe([(-0.66, -0.34, 2.28 - 0.05 * i), (-0.86, -0.3, 2.3 - 0.1 * i), (-1.02, -0.28, 2.16 - 0.12 * i), (-1.2, -0.28, 2.2 - 0.2 * i)], (0.03, 0.02), vent, 5)
    # Le faucon, sur son poing
    f = k.ici(0.74, -0.32, 1.56, R(18))
    f.boule((0, 0, 0.15), (0.1, 0.1, 0.17), pl)
    f.boule((0, -0.03, 0.35), (0.08, 0.085, 0.08), pl)
    f.boule((0, -0.06, 0.14), (0.07, 0.07, 0.13), os_)
    f.baton((0, -0.1, 0.35), (0, -0.17, 0.31), 0.03, 0.004, or_(), 7)
    for s in (-1, 1):
        f.boule((0.045 * s, -0.095, 0.375), 0.016, noir())
        f.plume((0.07 * s, 0.03, 0.26), (0.5 * s, 0.25, -1), 0.36, 0.14, pl, (s, -0.6, 0))
    c.oreilles(True)
    c.tete(('#4c8c58', '#7cc088'), chev, ('#a45c4c', '#c08070'), 0.018)
    z = c.z
    k.boule((0, 0.05, z + 0.05), (0.245, 0.23, 0.24), chev)
    for s in (-1, 1):
        k.courbe([(0.02 * s, -0.19, z + 0.2), (0.15 * s, -0.185, z + 0.13), (0.23 * s, -0.08, z - 0.04)], (0.055, 0.035), chev, 5)
        # le demi-casque d'argent et ses bois
        a = Vector((0.17 * s, 0.02, z + 0.24))
        pts = [a, a + Vector((0.12 * s, 0.02, 0.2)), a + Vector((0.3 * s, 0.02, 0.36)), a + Vector((0.34 * s, 0, 0.62))]
        k.courbe(pts, (0.04, 0.012), os_, 5)
        k.baton(pts[1], pts[1] + Vector((-0.02 * s, -0.06, 0.2)), 0.028, 0.006, os_, 7)
        k.baton(pts[2], pts[2] + Vector((0.2 * s, -0.03, 0.14)), 0.026, 0.006, os_, 7)
    k.tour((0, 0.01, z + 0.1), [(0.262, 0), (0.255, 0.08), (0.2, 0.18), (0.08, 0.235), (0.005, 0.24)], arg, 26)
    return cadre(4.2, 1.6, 118)


# --- Les Nains ---


def nain(peau, **kw):
    k = debut()
    return k, Corps(k, peau, kw.get('w', 1.45), 0.68, 1.25, 1.53, 0.3)


def tete_naine(k, c, t=0.84):
    """La tête, un peu réduite autour du cou."""
    c.k = k.ici(0, -0.06, 1.23 * (1 - t), e=t)
    return c.k


def brunhild():
    """La gardienne : casque ailé, longues tresses rousses, pavois à la montagne et marteau."""
    peau = matiere('peauB', '#d89c7c', '#f0c0a0', 3)
    k, c = nain(peau)
    fer, br, rouge = matiere('ferB', '#5c6674', '#94a0b2', 3, rugosite=0.35), matiere('bronzeB', '#a86a30', '#dc9c54', 3, rugosite=0.35), matiere('rougeB', '#7a2420', '#ac4034', 3)
    chev, blanc = matiere('chevB', '#a8441c', '#dc6c30', 4), matiere('plumeB', '#d8d4c8', '#fbf8f0', 3)
    c.jambes(fer, fer, fer, 0.19, 1.0, br)
    c.torse(fer, 0.25, rouge, br, 0.3)
    k.boule((0, -0.16, 1.06), (0.34, 0.27, 0.2), fer)
    k.tour((0, 0, 0.9), [(0.37, 0), (0.395, 0.05)], br, 26)
    c.ceinture(cuir(), br)
    c.bras(((-0.72, -0.34, 1.0), (0.56, -0.42, 0.84)), fer, fer, cuir(), e=1.4)
    for s in (-1, 1):
        k.boule((0.46 * s, 0, 1.3), (0.25, 0.23, 0.17), fer)
        k.tour((0.46 * s, 0, 1.24), [(0.255, 0), (0.252, 0.05)], br, 20)
    # Le marteau, dressé
    k.baton((-0.74, -0.4, 0.5), (-0.78, -0.36, 2.0), 0.045, 0.045, bois(), 8)
    k.boite((-0.78, -0.36, 1.84), (0.52, 0.28, 0.32), fer, 0.04)
    for s in (-1, 1):
        k.boite((-0.78 + 0.24 * s, -0.36, 1.82), (0.09, 0.32, 0.36), br, 0.02)
    # Le pavois
    b = k.ici(0.5, -0.56, 0.62, R(8))
    f = lambda e: [(-0.36 * e, -0.52 * e), (0.36 * e, -0.52 * e), (0.42 * e, 0.2 * e), (0.24 * e, 0.56 * e), (-0.24 * e, 0.56 * e), (-0.42 * e, 0.2 * e)]
    b.plaque((0, 0, 0), f(1), 0.1, br, biseau=0.02)
    b.plaque((0, -0.05, 0), f(0.86), 0.08, matiere('ardoiseB', '#44505e', '#66748a', 2.2), biseau=0.02)
    b.plaque((0, -0.1, -0.2), [(-0.26, 0), (0.26, 0), (0.1, 0.28), (0.04, 0.2), (-0.07, 0.44)], 0.05, br, biseau=0.01)
    b.plaque((0, -0.12, 0.13), [(-0.13, 0), (-0.02, -0.03), (0.01, 0.02), (-0.07, 0.115)], 0.04, blanc)
    h = tete_naine(k, c)
    c.oreilles(False)
    c.tete(('#3c7c58', '#64b484'), chev, ('#a8483e', '#cc6c5c'), 0.014, 1.15, True)
    z = c.z
    h.boule((0, 0.06, z + 0.03), (0.3, 0.28, 0.29), chev)
    for s in (-1, 1):
        h.courbe([(0.02 * s, -0.24, z + 0.22), (0.2 * s, -0.24, z + 0.12), (0.3 * s, -0.12, z - 0.1)], (0.075, 0.06), chev, 5)
        tresse(h, [(0.3 * s, -0.14, z - 0.16), (0.36 * s, -0.34, z - 0.42), (0.33 * s, -0.42, z - 0.72), (0.3 * s, -0.43, z - 0.98)], 10, 0.095, 0.06, chev, br)
    h.tour((0, 0, z + 0.14), [(0.325, 0), (0.315, 0.08), (0.25, 0.22), (0.12, 0.31), (0.01, 0.33)], fer, 28)
    h.tour((0, 0, z + 0.13), [(0.34, 0), (0.335, 0.06)], br, 28)
    h.baton((0, -0.33, z + 0.2), (0, -0.31, z - 0.02), 0.04, 0.028, br, 8)
    for s in (-1, 1):  # les ailes
        for i in range(4):
            h.plume((0.31 * s, 0.02, z + 0.24 - 0.02 * i), (0.55 * s + 0.16 * s * i, 0.1, 1 - 0.28 * i), 0.56 - 0.08 * i, 0.15, blanc, (0, -1, 0))
        h.boule((0.33 * s, 0.0, z + 0.24), 0.075, br)
    return cadre(4.0, 1.36, 118)


def thorin():
    """Le maître-canon : des lunettes d'artificier, la barbe noire tressée de cuivre, et son canon à main."""
    peau = matiere('peauT2', '#b87e5c', '#dca47e', 3)
    k, c = nain(peau, w=1.5)
    cu, br, fer = matiere('cuirT2', '#4c3222', '#755038', 4), matiere('cuivreT', '#b0622c', '#ec9a56', 3, rugosite=0.3), matiere('ferT2', '#4a505c', '#767e8e', 3, rugosite=0.4)
    barbe, toile = matiere('barbeT', '#1e1a1c', '#3a3234', 4), matiere('toileT', '#3c5a5c', '#5c8486', 3)
    feu = matiere('feuT2', '#ff8a1f', '#ffe070', 3, lueur=2.0)
    c.jambes(cu, cu, fer, 0.2)
    c.torse(toile, 0.26, cu, br, 0.3)
    k.plaque((0, -0.42, 0.36), [(-0.24, 0), (0.24, 0), (0.28, 0.62), (-0.28, 0.62)], 0.05, cu, (0, -5, 0), biseau=0.015)
    c.ceinture(cu, br)
    for i in range(4):  # les charges, en bandoulière
        q = Vector((-0.27 + 0.17 * i, -0.45 + 0.02 * abs(i - 1.5), 1.16 - 0.1 * i))
        k.baton(q, q + Vector((0.02, 0, -0.14)), 0.045, 0.045, br, 10)
    k.courbe([(-0.42, -0.14, 1.34), (-0.14, -0.43, 1.12), (0.18, -0.43, 0.9), (0.42, -0.2, 0.74)], (0.045, 0.045), cu, 5)
    c.bras(((-0.44, -0.56, 0.92), (0.52, -0.5, 1.04)), toile, peau, cu, coudes=((-0.64, -0.12, 0.96), (0.68, -0.1, 1.0)), e=1.4)
    for s in (-1, 1):
        k.boule((0.45 * s, 0, 1.28), (0.23, 0.22, 0.15), cu)
        k.tour((0.45 * s, 0, 1.22), [(0.235, 0), (0.232, 0.045)], br, 20)
    # Le canon à main, pointé vers la gauche
    g = k.ici(0.06, -0.66, 0.97, 0, 0, R(-84))
    g.tour((0, 0, -0.56), [(0.1, 0), (0.17, 0.05), (0.165, 0.34), (0.13, 0.4), (0.12, 0.98), (0.19, 1.16), (0.2, 1.26), (0.12, 1.26)], br, 22)
    for z in (-0.5, -0.16, 0.22):
        g.tour((0, 0, z), [(0.185, 0), (0.185, 0.07)], fer, 20)
    g.boule((0, 0, 0.7), (0.115, 0.115, 0.03), feu)
    g.boite((-0.02, 0.02, -0.82), (0.16, 0.13, 0.34), bois(), 0.04)
    p = k.P((-0.9, -0.9, 1.1))
    lampe(p.x, p.y, p.z, 7, (1, 0.6, 0.2))
    for x, y, z in ((0.56, -0.3, 0.1), (0.72, -0.18, 0.1), (0.64, -0.25, 0.27)):  # des boulets
        k.boule((x, y, z), 0.105, fer)
    h = tete_naine(k, c)
    c.oreilles(False)
    c.tete(('#8a5a20', '#c08a3c'), barbe, None, 0.03, 1.9)
    z = c.z
    ob = h.tour((0, -0.16, z - 0.52), [(0.08, 0), (0.24, 0.14), (0.31, 0.34), (0.29, 0.46)], barbe, 26, lambda a, i: 1 + 0.07 * math.sin(9 * a))
    for v in ob.data.vertices:
        v.co.y *= 0.75
    for s in (-1, 1):
        h.courbe([(0.02 * s, -0.36, z - 0.1), (0.17 * s, -0.38, z - 0.1), (0.34 * s, -0.33, z + 0.02)], (0.07, 0.015), barbe, 5)
        tresse(h, [(0.12 * s, -0.36, z - 0.46), (0.14 * s, -0.42, z - 0.68)], 5, 0.085, 0.06, barbe, br)
        h.boule((0.27 * s, 0.05, z + 0.02), (0.09, 0.18, 0.2), barbe)
    h.boule((0, 0.04, z + 0.14), (0.305, 0.285, 0.2), cu)  # la calotte de cuir
    h.tour((0, 0, z + 0.14), [(0.31, 0), (0.308, 0.05)], br, 26)
    for s in (-1, 1):  # les lunettes, relevées
        h.tour((0.11 * s, -0.26, z + 0.25), [(0.1, 0), (0.105, 0.09), (0.085, 0.1)], br, 16, rot=(0, 76, 0))
        h.boule((0.11 * s, -0.35, z + 0.272), (0.072, 0.02, 0.072), matiere('verreT', '#4ac0d8', '#b8f4ff', 3, lueur=0.5))
    return cadre(3.9, 1.26, 118)


def hilda():
    """La runiste : une vieille sage aux runes flottantes, et son maillet gravé."""
    peau = matiere('peauH', '#cc9a80', '#e8c0a6', 3)
    k, c = nain(peau, w=1.3)
    robe, br = matiere('robeH', '#45306a', '#6a4e98', 2.6), matiere('bronzeH', '#a86a30', '#dc9c54', 3, rugosite=0.35)
    chev, rune = matiere('chevH', '#b8b4b4', '#eeeaea', 4), matiere('runeH', '#f59a24', '#ffcf66', 3, lueur=0.9)
    pierre = matiere('pierreH', '#585c68', '#848894', 2)
    robe_longue(k, robe, br, 0.56, 0.78)
    c.torse(robe, 0.23)
    k.boule((0, -0.13, 1.05), (0.31, 0.25, 0.18), robe)
    k.tour((0, 0, 0.68), [(0.31, 0), (0.3, 0.09)], br, 24)
    c.cape(matiere('capeH', '#3c4450', '#5c6676', 3), 0.36, 0.05, 0.02)
    k.tour((0, 0, 1.16), [(0.42, 0), (0.34, 0.1), (0.16, 0.18)], matiere('fourH', '#8a7a68', '#b8a890', 5), 26, lambda a, i: 1 + 0.06 * math.sin(11 * a))
    mains, co = ((-0.64, -0.34, 0.98), (0.5, -0.5, 0.98)), ((-0.6, 0, 0.94), (0.58, -0.08, 0.92))
    c.bras(mains, robe, robe, coudes=co, e=1.25)
    manches(k, mains, co, robe, br, peau)
    # Le maillet gravé, plus haut qu'elle
    k.baton((-0.72, -0.38, 0.0), (-0.7, -0.36, 1.96), 0.042, 0.042, bois(), 8)
    k.boite((-0.7, -0.36, 1.94), (0.48, 0.3, 0.3), pierre, 0.05)
    for s in (-1, 1):
        k.boite((-0.7 + 0.22 * s, -0.36, 1.92), (0.07, 0.34, 0.34), br, 0.02)
    signes = ([((-0.05, -0.08), (-0.05, 0.08)), ((-0.05, 0.08), (0.05, 0.0)), ((0.05, 0.0), (-0.05, -0.02))], [((0, -0.08), (0, 0.08)), ((0, 0.08), (-0.06, 0.02)), ((0, 0.08), (0.06, 0.02))], [((-0.05, -0.08), (0.05, 0.08)), ((0.05, -0.08), (-0.05, 0.08))], [((0, -0.08), (0.06, 0)), ((0.06, 0), (0, 0.08)), ((0, 0.08), (-0.06, 0)), ((-0.06, 0), (0, -0.08))])

    def grave(t, i, e=1.0):
        for (a, b), (x, y) in signes[i % 4]:
            t.baton((a * e, 0, b * e), (x * e, 0, y * e), 0.016 * e, 0.016 * e, rune, 6)
    grave(k.ici(-0.7, -0.53, 2.09), 0, 1.1)
    for i, (x, y, z, rz) in enumerate(((0.3, -0.62, 1.36, -8), (0.62, -0.58, 1.52, 10), (0.86, -0.4, 1.26, 16), (0.52, -0.66, 1.82, 4))):  # les pierres de runes
        t = k.ici(x, y, z, R(rz), 0, R(6 * (-1) ** i))
        t.plaque((0, 0.03, 0), [(-0.1, -0.11), (0.08, -0.13), (0.12, 0.02), (0.07, 0.14), (-0.08, 0.12), (-0.12, 0.0)], 0.07, pierre, biseau=0.015)
        grave(t.ici(0, -0.025, 0), i + 1, 0.85)
    for q in ((0.6, -1.05, 1.5), (-0.7, -1.0, 2.1)):
        p = k.P(q)
        lampe(p.x, p.y, p.z, 5, (1, 0.72, 0.3))
    h = tete_naine(k, c)
    c.oreilles(False)
    c.tete(rune, chev, ('#9c5048', '#bc7468'), 0.0, 1.5)
    z = c.z
    h.boule((0, 0.05, z + 0.06), (0.3, 0.285, 0.3), chev)
    for s in (-1, 1):
        h.courbe([(0.0, -0.25, z + 0.27), (0.19 * s, -0.24, z + 0.17), (0.3 * s, -0.1, z - 0.06)], (0.08, 0.07), chev, 5)
        tresse(h, [(0.3 * s, -0.12, z - 0.12), (0.34 * s, -0.3, z - 0.36), (0.3 * s, -0.38, z - 0.6)], 7, 0.08, 0.055, chev, br)
    h.boule((0, 0.1, z + 0.4), (0.17, 0.17, 0.15), chev)  # le chignon, et ses deux burins
    for s in (-1, 1):
        h.baton((-0.24 * s, 0.06, z + 0.34), (0.26 * s, 0.08, z + 0.52), 0.02, 0.02, br, 6)
    h.tour((0, 0, z + 0.14), [(0.307, 0), (0.305, 0.045)], br, 26)
    h.boule((0, -0.31, z + 0.165), (0.045, 0.025, 0.05), rune)
    return cadre(4.0, 1.34, 118)


# --- Les Orcs ---


def orc(teinte=('#4d7a38', '#74a654'), w=1.4, **kw):
    k = debut()
    return k, matiere('peau' + teinte[0], *teinte, 3), kw


def defenses(k, c, e=1.0):
    z = c.z
    for s in (-1, 1):
        k.baton((0.095 * s, -0.27, z - 0.16), (0.125 * s, -0.33, z - 0.16 + 0.16 * e), 0.034 * e, 0.005, ivoire(), 8)


def morgha():
    """La sanglante : crête rouge, peintures de sang, épaulière de crâne, et un couperet plus grand qu'elle."""
    k, peau, _ = orc(('#5a8444', '#82b262'))
    cu, fer, sang, os_ = matiere('cuirMo', '#43291c', '#694530', 4), matiere('ferMo', '#565a66', '#888e9e', 3, rugosite=0.4), matiere('sangMo', '#9c1a18', '#dc3a2c', 3), ivoire()
    c = Corps(k, peau, 1.2, 1.0, 1.66, 2.02, 0.255)
    c.jambes(cu, fer, cu, 0.25, 1.0, os_)
    c.torse(peau, 0.215, cu, sang, 0.3)
    k.tour((0, 0, 1.28), [(0.27, 0), (0.33, 0.1), (0.34, 0.2), (0.29, 0.28)], cu, 26)
    k.boule((0, -0.12, 1.44), (0.29, 0.22, 0.15), cu)
    for i in range(2):
        for s in (-1, 1):
            k.boule((0.07 * s, -0.235, 1.2 - 0.1 * i), (0.07, 0.045, 0.055), peau)
    for i, (x, l) in enumerate(((-0.14, 0.2), (0.0, 0.25), (0.14, 0.18))):  # trois traits de sang
        k.baton((x, -0.265, 1.22), (x + 0.03, -0.25, 1.22 - l * 0.7), 0.014, 0.01, sang, 6)
    c.ceinture(cu, os_)
    k.nappe([(-0.13, -0.34, 0.98), (0.13, -0.34, 0.98), (0.12, -0.42, 0.48), (0, -0.45, 0.38), (-0.12, -0.42, 0.48)], [(0, 1, 2, 3, 4)], sang, 0.03)
    c.bras(((-0.52, -0.5, 1.3), (0.5, -0.52, 0.98)), peau, cu, peau, coudes=((-0.66, -0.08, 1.3), (0.66, -0.06, 1.2)), e=1.25)
    for s in (-1, 1):
        k.tour((0.66 * s - 0.03 * s, -0.16, 1.24), [(0.13, 0), (0.135, 0.07)], sang, 16, rot=(0, 40, 0))
    av = set(bpy.context.scene.objects)
    crane(0, 0, 0, 0.23, os_, noir())
    bpy.context.view_layer.update()
    for ob in set(bpy.context.scene.objects) - av:
        ob.matrix_world = k.m @ pose(0.47, -0.08, 1.64, R(18)) @ ob.matrix_world
    k.tour((0.42, 0, 1.6), [(0.27, -0.06), (0.25, 0.08), (0.1, 0.17)], cu, 22)
    k.tour((-0.42, 0, 1.62), [(0.27, -0.08), (0.24, 0.07), (0.1, 0.17)], fer, 22)
    for a in (-0.6, 0.1, 0.8):
        q = Vector((-0.44 + 0.13 * math.sin(a), -0.06, 1.74))
        k.baton(q, q + Vector((0.16 * math.sin(a) - 0.05, -0.05, 0.22)), 0.05, 0.005, os_, 7)
    # Le couperet, tenu à deux mains en travers
    a = k.ici(-0.02, -0.56, 1.14, 0, 0, R(-56))
    a.baton((0, 0, -0.85), (0, 0, 0.75), 0.045, 0.045, bois(), 8)
    a.boule((0, 0, -0.88), 0.075, fer)
    a.plaque((0, 0.03, 0), [(0.03, 0.5), (0.34, 0.44), (0.46, 0.78), (0.4, 1.22), (0.16, 1.42), (0.03, 1.3), (-0.07, 1.1), (-0.07, 0.6)], 0.07, fer, biseau=0.012)
    a.plaque((0, 0.04, 0), [(0.3, 0.42), (0.38, 0.41), (0.52, 0.78), (0.46, 1.27), (0.16, 1.5), (0.13, 1.42), (0.38, 1.2), (0.43, 0.78)], 0.045, sang, biseau=0.006)
    c.oreilles(True)
    c.tete(('#b8741c', '#f0b040'), noir(), ('#5c2a24', '#844038'), 0.03, 1.15, True)
    z = c.z
    k.boule((0, -0.1, z - 0.15), (0.17, 0.15, 0.11), peau)
    defenses(k, c, 0.8)
    k.baton((-0.2, -0.2, z + 0.03), (0.2, -0.2, z + 0.03), 0.0, 0.0, sang, 4)
    for s in (-1, 1):
        k.baton((0.09 * s, -0.262, z - 0.05), (0.1 * s, -0.235, z - 0.17), 0.026, 0.014, sang, 6)
        k.boule((0.27 * s, 0.01, z - 0.04), 0.032, or_())
    for i in range(7):  # la crête
        t = i / 6
        q = Vector((0, -0.17 + 0.4 * t, z + 0.22 + 0.06 * math.sin(math.pi * t)))
        k.baton(q, q + Vector((0, 0.1 * t, 0.34 - 0.08 * t)), 0.085, 0.02, sang, 7)
    tresse(k, [(0, 0.24, z + 0.16), (-0.14, 0.3, z - 0.14), (-0.3, 0.2, z - 0.42)], 7, 0.08, 0.05, sang, os_)
    return cadre(4.2, 1.52, 122)


def zugtar():
    """Le chaman : un masque de crâne à cornes, des plumes, des fumées vertes, et son bâton aux esprits."""
    k, peau, _ = orc(('#3f6a4a', '#64966a'))
    cu, os_, four = matiere('cuirZ', '#5a3c28', '#86603e', 4), ivoire(), matiere('fourZ', '#4c4038', '#74645a', 5)
    vert, ocre = matiere('espritZ', '#2ccc54', '#90f48c', 3, lueur=0.6), matiere('ocreZ', '#b4562a', '#e0844a', 3)
    pl = [matiere('plumeZ1', '#9c2a20', '#d04c38', 3), matiere('plumeZ2', '#2a6a70', '#48a0a4', 3)]
    c = Corps(k, peau, 1.15, 0.96, 1.56, 1.92, 0.255)
    robe_longue(k, cu, four, 0.5, 1.0)
    for i in range(9):  # un pagne de plumes et d'os
        a = R(-72 + 18 * i)
        k.plume((0.3 * math.sin(a), -0.28 * math.cos(a), 0.92), (0.35 * math.sin(a), -0.35 * math.cos(a), -1), 0.44, 0.14, pl[i % 2], (math.sin(a), -math.cos(a), 0))
    c.torse(peau, 0.225)
    c.ceinture(cu, os_)
    for i in range(7):  # un collier de crocs
        a = R(-60 + 20 * i)
        q = Vector((0.27 * math.sin(a), -0.3 * math.cos(a), 1.47 - 0.1 * math.cos(a)))
        k.baton(q, q + Vector((0, -0.02, -0.14)), 0.032, 0.005, os_, 7)
    for s in (-1, 1):
        k.courbe([(0.1 * s, -0.27, 1.34), (0.17 * s, -0.25, 1.24), (0.08 * s, -0.25, 1.16)], (0.018, 0.018), ocre, 4)
    k.tour((0, 0, 1.44), [(0.47, 0), (0.4, 0.1), (0.24, 0.2), (0.14, 0.24)], four, 26, lambda a, i: 1 + 0.08 * math.sin(11 * a))
    c.bras(((-0.68, -0.34, 1.28), (0.56, -0.5, 1.26)), peau, cu, peau, coudes=((-0.62, 0, 1.2), (0.62, -0.06, 1.14)), e=1.15)
    # Le bâton : un crâne cornu où brûle un esprit
    k.courbe([(-0.74, -0.38, 0.0), (-0.7, -0.38, 0.8), (-0.76, -0.38, 1.5), (-0.7, -0.38, 2.14)], (0.05, 0.05), matiere('boisZ', '#4c3626', '#72533a', 5), 4)
    av = set(bpy.context.scene.objects)
    crane(0, 0, 0, 0.21, os_, vert)
    bpy.context.view_layer.update()
    for ob in set(bpy.context.scene.objects) - av:
        ob.matrix_world = k.m @ pose(-0.7, -0.4, 2.2) @ ob.matrix_world
    for s in (-1, 1):
        k.courbe([(-0.7 + 0.15 * s, -0.36, 2.34), (-0.7 + 0.36 * s, -0.36, 2.42), (-0.7 + 0.4 * s, -0.38, 2.66)], (0.06, 0.008), os_, 5)
        k.plume((-0.7 + 0.06 * s, -0.36, 2.06), (0.5 * s, -0.1, -1), 0.4, 0.13, pl[0 if s < 0 else 1], (0, -1, 0))
    for q, rx, h in (((-0.7, -0.38, 2.5), 0.1, 0.4),):
        k.tour(q, [(0.02, 0), (rx, h * 0.28), (rx * 0.7, h * 0.6), (0.005, h)], vert, 14)
    for i in range(9):  # l'esprit qui monte de sa main
        t = i / 8
        k.boule((0.58 + 0.17 * math.sin(6 * t) * (0.3 + t), -0.56, 1.4 + 0.8 * t), 0.12 * (1 - 0.75 * t), vert)
    for q in ((0.6, -1.05, 1.6), (-0.7, -1.0, 2.5)):
        p = k.P(q)
        lampe(p.x, p.y, p.z, 4.5, (0.4, 1, 0.5))
    c.oreilles(True)
    c.tete(vert, noir(), None, 0.03, 1.2)
    z = c.z
    k.boule((0, -0.12, z - 0.16), (0.19, 0.16, 0.11), peau)
    defenses(k, c, 1.1)
    # Le masque, relevé sur le front
    k.boule((0, -0.06, z + 0.2), (0.27, 0.25, 0.17), os_)
    k.boite((0, -0.29, z + 0.12), (0.16, 0.08, 0.13), os_, 0.03)
    for s in (-1, 1):
        k.boule((0.1 * s, -0.285, z + 0.24), (0.055, 0.03, 0.045), noir())
        k.courbe([(0.2 * s, 0.0, z + 0.28), (0.42 * s, 0.0, z + 0.34), (0.52 * s, -0.06, z + 0.6), (0.42 * s, -0.1, z + 0.78)], (0.08, 0.008), os_, 5)
    for i in range(5):
        a = -0.7 + 0.35 * i
        k.plume((0.14 * math.sin(a), 0.12, z + 0.3), (math.sin(a), 0.15, 1), 0.52, 0.13, pl[i % 2], (0, -1, 0))
    return cadre(4.3, 1.58, 122)


def skarn():
    """Le traqueur : un œil crevé, une peau de loup, des javelots plein le dos, et un piège à la ceinture."""
    k, peau, _ = orc(('#56702c', '#809c48'))
    cu, fer, os_ = matiere('cuirSk', '#4e3420', '#7a5436', 4), matiere('ferSk', '#50545e', '#848a98', 3, rugosite=0.4), ivoire()
    loup, loup2, rouge = matiere('loupS', '#5c5a5e', '#8c8a90', 5), matiere('loupS2', '#a8a4a0', '#d8d4cc', 5), matiere('rougeS', '#8e1a18', '#c83224', 3)
    c = Corps(k, peau, 1.2, 0.98, 1.6, 1.95, 0.25)
    c.jambes(cu, cu, fer, 0.24, 1.02)
    c.cape(loup, 0.4, 0.3, 0.1)
    c.torse(cu, 0.225, cu, loup2, 0.32)
    k.courbe([(0.34, -0.1, 1.66), (0.1, -0.33, 1.4), (-0.14, -0.32, 1.16), (-0.28, -0.2, 1.02)], (0.045, 0.045), fer, 5)
    c.ceinture(cu, fer)
    for i in range(8):  # le piège à mâchoires
        a = math.pi * i / 7
        q = Vector((0.33 + 0.15 * math.cos(a), -0.3, 0.84 + 0.13 * math.sin(a)))
        k.baton(q, Vector((0.33, -0.3, 0.84)).lerp(q, 0.6), 0.024, 0.004, fer, 6)
    k.tour((0.33, -0.28, 0.84), [(0.15, 0), (0.165, 0.03)], fer, 18, rot=(0, 90, 0))
    for i, a in enumerate((-30, -16, -2, 12)):  # les javelots, dans le dos
        q = Vector((0.16, 0.26, 1.3))
        d = Vector((math.sin(R(-a + 14)), 0.06, math.cos(R(-a + 14))))
        k.baton(q, q + d * 1.25, 0.026, 0.026, bois(), 7)
        k.baton(q + d * 1.22, q + d * 1.56, 0.08, 0.004, fer if i % 2 else os_, 4)
    m, g = Vector((-0.74, -0.3, 1.78)), Vector((0.56, -0.46, 1.12))
    c.bras((m, g), peau, cu, peau, coudes=((-0.7, 0.02, 1.46), (0.64, -0.04, 1.2)), e=1.22)
    d = Vector((-0.94, -0.16, 0.2)).normalized()
    k.baton(m - d * 0.85, m + d * 0.5, 0.032, 0.032, bois(), 8)  # celui qu'il va lancer
    k.baton(m + d * 0.48, m + d * 0.94, 0.1, 0.004, fer, 4)
    k.boule(m + d * 0.46, 0.06, rouge)
    # La peau de loup : sa tête en capuche
    k.tour((0, 0, 1.52), [(0.43, 0), (0.36, 0.11), (0.2, 0.2)], loup, 26, lambda a, i: 1 + 0.09 * math.sin(11 * a))
    c.oreilles(True)
    c.tete(('#c8a01c', '#ffe04a'), noir(), None, 0.034, 1.3)
    z = c.z
    k.boule((0, -0.12, z - 0.15), (0.19, 0.16, 0.115), peau)
    defenses(k, c, 1.0)
    k.boule((0.088, -0.262, z + 0.022), (0.072, 0.03, 0.062), cu)  # le bandeau
    k.courbe([(0.2, -0.2, z + 0.1), (0.02, -0.262, z + 0.06), (-0.14, -0.235, z + 0.16)], (0.016, 0.016), cu, 5)
    k.baton((0.1, -0.285, z + 0.13), (0.07, -0.29, z - 0.1), 0.014, 0.012, matiere('cicatrice', '#a86a5c', '#c88878', 3), 6)
    k.boule((0, 0.04, z + 0.13), (0.285, 0.27, 0.22), loup)
    k.boule((0, -0.17, z + 0.27), (0.17, 0.19, 0.115), loup)
    k.baton((0, -0.24, z + 0.26), (0, -0.42, z + 0.2), 0.11, 0.07, loup2, 12)
    k.boule((0, -0.47, z + 0.21), (0.045, 0.035, 0.035), noir())
    for s in (-1, 1):
        k.baton((0.15 * s, -0.02, z + 0.3), (0.2 * s, 0.0, z + 0.5), 0.085, 0.008, loup, 7)
        k.boule((0.085 * s, -0.33, z + 0.33), 0.026, matiere('oeilLoup', '#ffb020', '#ffe070', 3, lueur=0.6))
        k.baton((0.055 * s, -0.42, z + 0.16), (0.06 * s, -0.43, z + 0.07), 0.02, 0.003, os_, 6)
        k.boule((0.27 * s, 0.03, z - 0.1), (0.08, 0.14, 0.24), loup)
    return cadre(4.3, 1.56, 122)


NOUVEAUX = 'aldric maelle sylvaine elenwe aerin brunhild thorin hilda morgha zugtar skarn'.split()

if __name__ == '__main__':
    noms = (sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else sys.argv[1:]) or NOUVEAUX
    for nom in noms:
        vider()
        try:
            r = globals()[nom]()
            rendre(os.path.abspath(os.path.join(M.SORTIE, 'carte', f'h_{nom}.png')), pixels=int(os.environ.get('PIXELS', 1024)), echantillons=int(os.environ.get('ECH', 24)), **r)
        except Exception:
            traceback.print_exc()
    if 'BROUILLON' not in os.environ:
        ici = os.path.dirname(os.path.abspath(__file__))
        subprocess.run([sys.executable, os.path.join(ici, 'exporter_heros.py'), '--', os.path.join(ici, '..', '..', 'src', 'ui', 'images'), *noms])
