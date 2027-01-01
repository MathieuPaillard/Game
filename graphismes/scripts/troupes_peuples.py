"""Les troupes de base des Elfes, des Nains et des Orcs (les Humains gardent celles de troupes.py), et l'éclaireur de chaque peuple.

  blender -b --factory-startup -P scripts/troupes_peuples.py -- danselame garde_pierre ravageur eclaireur_elfe

Toutes à la même échelle, les pieds sur la même ligne : → rendus/peuples/<nom>.png (PIXELS, ECH).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rangs import *  # noqa: E402,F403
from troupes import K, M, PEAUX, R, TAILLE, TAILLE_ORC, TAU, acier, bois, cuir  # noqa: E402


# --- Les Elfes ---


def lame_courbe(k, main, penche, sens, fer, garde, long=1.0):
    """Une lame elfique tenue dans `main`, penchée de `penche` degrés, qui se courbe vers la droite (1) ou la gauche (-1)."""
    a = k.ici(main[0], main[1] - 0.03, main[2], 0, 0, R(penche))
    a.baton((0, 0, -0.17), (0, 0, 0.13), 0.035, 0.04, cuir(), 8)
    a.boule((0, 0, -0.19), 0.05, garde)
    dos, fil = [], []
    for i in range(10):
        t = i / 9
        x = 0.36 * t * t * long
        large = (0.05 + 0.035 * math.sin(math.pi * t)) * min(1, 3.2 * (1 - t))
        dos.append((sens * (x - large), 0.13 + 0.86 * t * long))
        fil.append((sens * (x + large), 0.13 + 0.86 * t * long - 0.05 * t))
    a.plaque((0, -0.025, 0), (fil + dos[::-1][1:])[:: sens], 0.05, fer, biseau=0.012)
    for s in (-1, 1):  # la garde : deux feuilles
        a.plume((0, -0.03, 0.12), (s, 0, 0.35), 0.17, 0.09, garde)


def danselame():
    k = K(0, 0, 0, TAILLE)
    vert, feuille = matiere('vertE', '#24604e', '#38876c', 2.6), matiere('feuille', '#6fae3c', '#9cd45a', 3)
    arg, orE = matiere('argentE', '#a9b8c4', '#e6f0f4', 3, rugosite=0.3), or_()
    h = Homme(k, 'elfe', habit=vert, manches=matiere('linE', '#cfc8a8', '#ece6cc', 3), jambes=matiere('jambesE', '#4a4038', '#6a5c4e', 4),
              bottes=matiere('bottesE', '#2c4a3c', '#3f6654', 4), mains=((-0.62, -0.24, 1.0), (0.56, -0.38, 0.6)), yeux='#3a7a3a')
    blond = matiere('blondE', '#c4a050', '#ecd08a', 4)
    h.cheveux(blond, True)
    h.sourcils(blond, -0.005)
    # Une cape courte qui s'envole, et les pans du tabard, en feuilles
    h.cape(vert, 0.5, 0.42)
    for x, mat, l in ((-0.17, vert, 0.36), (0.17, vert, 0.36), (0, feuille, 0.44)):
        k.plume((x, -0.3, 0.6), (x * 0.5, -0.12, -1), l, 0.22, mat)
    # Un plastron léger, fait d'écailles d'argent en feuilles
    for z, n in ((0.74, 5), (0.9, 5)):
        for i in range(n):
            a = R(-56 + 28 * i)
            k.plume((0.25 * math.sin(a), -0.255 * math.cos(a), z + 0.13), (0.1 * math.sin(a), -0.16, -1), 0.23, 0.17, arg, (math.sin(a), -math.cos(a), 0))
    for s in (-1, 1):
        for i in range(3):
            k.plume((0.2 * s, -0.04, 1.08 - 0.05 * i), (s, -0.1, -0.15 - 0.38 * i), 0.25, 0.17, arg if i != 1 else orE, (0, -0.5, 1))
    h.ceinture(orE)
    # Le diadème et son joyau
    k.tour((0, 0, h.t + 0.13), [(0.335, 0), (0.335, 0.05)], orE, 24)
    for s in (-1, 1):
        k.plume((0.1 * s, -0.33, h.t + 0.17), (0.75 * s, 0, 1), 0.2, 0.09, orE)
    k.boule((0, -0.345, h.t + 0.18), (0.05, 0.03, 0.065), matiere('joyauE', '#38c890', '#a0ffd8', 3, lueur=0.9))
    lame_courbe(k, (-0.62, -0.24, 1.0), -14, 1, arg, orE)
    lame_courbe(k, (0.56, -0.38, 0.6), 62, -1, arg, orE, 0.92)
    return cadre(3.4, 1.05, 106)


# --- Les Nains ---


def garde_pierre():
    k = K(0, 0, 0, TAILLE)
    ardoise, bronze = matiere('ardoise', '#4a5260', '#6e7888', 2.2), matiere('bronzeN', '#94602c', '#c98c48', 3, rugosite=0.4)
    pierre = matiere('pierreN', '#77736c', '#a19b90', 1.9)
    h = Homme(k, 'nain', habit=ardoise, manches=matiere('mailles', '#6a7080', '#8d94a4', 5), jambes=ardoise, large=1.06, mains=((-0.64, -0.26, 0.64), (0.54, -0.3, 0.56)))
    noire = matiere('barbeG', '#3c2a20', '#5e4432', 4)
    h.barbe(noire, 0.46, 0.3, True)
    h.sourcils(noire, 0.045)
    for s in (-1, 1):  # des épaulières taillées dans le roc
        k.boite((0.43 * s, 0, 0.74), (0.33, 0.36, 0.2), pierre, 0.055, (0, 0, 20 * s))
        k.boite((0.43 * s, 0, 0.73), (0.35, 0.38, 0.045), bronze, 0.012, (0, 0, 20 * s))
    k.tour((0, 0, 0.72), [(0.44, -0.06), (0.37, 0.08), (0.2, 0.18)], acier(), 24)
    h.ceinture()
    # Un casque rond à crête, sans cornes : elles sont aux arbalétriers
    casque(h, acier(), nasal=True, bord=False)
    k.tour((0, 0, h.t + 0.05), [(0.345, 0), (0.345, 0.075)], bronze, 24)
    for i in range(7):  # la crête, en éventail d'une oreille à l'autre
        a = R(-66 + 22 * i)
        k.plaque((0.27 * math.sin(a), -0.03, h.t + 0.1 + 0.27 * math.cos(a)), [(-0.06, 0), (0.06, 0), (0.085, 0.17), (0, 0.23), (-0.085, 0.17)], 0.07, bronze if i % 2 else acier(), (0, 0, math.degrees(a)), 0.012)
    # Le marteau de guerre
    m = k.ici(-0.66, -0.3, 0.64, 0, 0, R(-7))
    m.baton((0, 0, -0.5), (0, 0, 0.78), 0.042, 0.042, bois(), 8)
    for z in (-0.5, 0.56):
        m.tour((0, 0, z), [(0.06, 0), (0.06, 0.07)], bronze, 12)
    m.boite((0, 0, 0.72), (0.62, 0.29, 0.31), pierre, 0.045)
    for s in (-1, 1):
        m.boite((0.24 * s, 0, 0.71), (0.075, 0.32, 0.33), bronze, 0.015)
    # Le pavois : une dalle cerclée de bronze, et sa montagne
    p = k.ici(0.54, -0.5, 0.47, R(-16), e=0.84)
    f = lambda e: [(-0.36 * e, -0.46 * e), (0.36 * e, -0.46 * e), (0.42 * e, 0.1 * e), (0.33 * e, 0.47 * e), (0, 0.6 * e), (-0.33 * e, 0.47 * e), (-0.42 * e, 0.1 * e)]
    p.plaque((0, 0, 0), f(1), 0.11, bronze, biseau=0.025)
    p.plaque((0, -0.045, 0), f(0.84), 0.07, pierre, biseau=0.02)
    p.plaque((0, -0.075, -0.06), [(-0.25, -0.1), (0.25, -0.1), (0.13, 0.13), (0.07, 0.06), (-0.04, 0.3), (-0.13, 0.1), (-0.17, 0.15)], 0.05, bronze, biseau=0.01)
    for x, z in ((-0.33, 0.1), (0.33, 0.1), (-0.27, -0.38), (0.27, -0.38), (0, 0.49)):
        p.boule((x * 1.06, -0.03, z * 1.06), 0.034, acier())
    return cadre(3.4, 1.05, 106)


# --- Les Orcs ---


def ravageur():
    k = K(0, 0, 0, TAILLE_ORC)
    peau, rouge = matiere('peau_orc', *PEAUX['orc'], 3), matiere('rouge', '#8e1f1f', '#c03428', 3)
    fer = matiere('ferO', '#4c4a52', '#7c7a84', 3, rugosite=0.5)
    h = Homme(k, 'orc', habit=peau, manches=peau, jambes=matiere('pagneO', '#8a5a34', '#b07c4c', 3), large=1.1, mains=((-0.5, -0.4, 0.94), (0.36, -0.46, 0.56)), yeux='#a02a1a')
    h.sourcils(peau, 0.05)
    for i in range(5):  # la crête, hirsute : ses mèches partent de chaque côté
        for s in (-1, 0, 1):
            k.baton((0.035 * s, -0.17 + 0.09 * i, h.t + 0.22), ((0.17 - 0.015 * i) * s, -0.2 + 0.15 * i, h.t + (0.56 if s else 0.66) - 0.045 * i), 0.075, 0.01, rouge, 7)
    for s in (-1, 1):  # les peintures de guerre
        k.baton((0.1 * s, -0.285, h.t - 0.04), (0.22 * s, -0.225, h.t - 0.1), 0.02, 0.016, rouge, 6)
    # La fourrure sur les épaules, et une épaulière de fer à pointes
    k.tour((0, 0, 0.84), [(0.46, -0.04), (0.38, 0.1), (0.2, 0.21)], matiere('fourrureO', '#4e3c30', '#705846', 5), 26, lambda a, i: 1 + (0.14 * math.sin(10 * a) if i == 0 else 0))
    k.boule((0.42, 0, 1.0), (0.23, 0.23, 0.18), fer)
    for x, z, a in ((0.34, 1.12, 8), (0.5, 1.08, 42), (0.6, 0.98, 75)):
        k.baton((x, -0.04, z), (x + 0.24 * math.sin(R(a)), -0.06, z + 0.24 * math.cos(R(a))), 0.06, 0.006, ivoire(), 7)
    # Le baudrier, la ceinture et le pagne de peaux
    k.courbe([(0.3, -0.16, 1.0), (0.1, -0.38, 0.82), (-0.14, -0.37, 0.64), (-0.33, -0.16, 0.54)], (0.055, 0.055), cuir(), 4)
    h.ceinture(rouge)
    k.boule((0, -0.38, 0.58), (0.085, 0.05, 0.09), ivoire())
    for s in (-1, 1):
        k.boule((0.032 * s, -0.43, 0.59), (0.02, 0.015, 0.024), noir())
    for x, l in ((-0.2, 0.27), (0, 0.36), (0.2, 0.27)):
        k.plume((x, -0.31, 0.54), (x * 0.5, -0.12, -1), l, 0.23, cuir())
    for m in ((-0.5, -0.4, 0.94), (0.36, -0.46, 0.56)):  # les bracelets
        k.boule((m[0] * 1.03, m[1] + 0.09, m[2] + 0.02), (0.12, 0.1, 0.12), fer)
    # La grande hache, tenue à deux mains en travers du corps
    d = Vector((-0.86, 0.06, 0.38)).normalized()
    c = Vector((-0.07, -0.47, 0.75))
    k.baton(c - d * 0.72, c + d * 1.02, 0.046, 0.046, bois(), 8)
    k.boule(c - d * 0.74, 0.07, fer)
    a = k.ici(*(c + d * 0.84), 0, 0, math.atan2(d.x, d.z))
    for s, e in ((-1, 0.82), (1, 1.1)):
        q = [(0.03, -0.11), (0.03, 0.11), (0.2, 0.17), (0.35, 0.33), (0.45, 0.14), (0.47, -0.06), (0.42, -0.24), (0.3, -0.36), (0.2, -0.17)]
        a.plaque((0, -0.04, 0), [(x * s * e, z * e) for x, z in q][:: -s], 0.08, fer, biseau=0.02)
        q = [(0.35, 0.33), (0.45, 0.14), (0.47, -0.06), (0.42, -0.24), (0.3, -0.36), (0.35, -0.21), (0.39, -0.05), (0.37, 0.12)]
        a.plaque((0, -0.05, 0), [(x * s * e, z * e) for x, z in q][:: -s], 0.1, poli())
    a.boite((0, 0, -0.12), (0.13, 0.13, 0.24), fer, 0.02)
    return cadre(3.8, 1.2, 118)


# --- Les éclaireurs : un par peuple, sans armure, avec ce qui leur sert à voir ou à trouver leur chemin ---


def capuche(k, h, mat, pointe=0.52):
    """Un capuchon relevé, qui laisse voir le visage, et son col."""
    k.boule((0, 0.09, h.t + 0.06), (0.37, 0.33, 0.36), mat)
    k.baton((0, 0.2, h.t + 0.22), (0.08, pointe, h.t + 0.16), 0.2, 0.01, mat)
    k.tour((0, 0.02, 0.88 + h.b), [(0.37, -0.03), (0.3, 0.11), (0.17, 0.2)], mat, 24, lambda a, i: 1 + (0.08 * math.sin(8 * a) if i == 0 else 0))


def sacoche(k, x, z, mat):
    k.courbe([(-0.24 * (1 if x > 0 else -1), -0.2, 1.0), (0, -0.35, 0.84), (x * 0.8, -0.3, z + 0.14)], (0.035, 0.035), mat, 4)
    k.boite((x, -0.3, z - 0.12), (0.25, 0.15, 0.22), mat, 0.035)
    k.boite((x, -0.385, z - 0.02), (0.05, 0.03, 0.07), or_(), 0.01)


def eclaireur_humain():
    k = K(0, 0, 0, TAILLE)
    gris = matiere('capeEH', '#34507c', '#4c70a8', 2.6)
    h = Homme(k, habit=matiere('tuniqueEH', '#8a6a42', '#b08c5c', 3), manches=matiere('lin', '#b9a67e', '#d6c69e', 3), mains=((-0.34, -0.5, 1.16), (0.54, -0.34, 0.74)))
    h.cape(gris, 0.5, 0.2)
    h.cheveux(matiere('chatain', '#6b4426', '#8c5f38', 4))
    h.sourcils(matiere('brun', '#4a2f1c', '#64422a', 4), 0.0)
    capuche(k, h, gris)
    h.ceinture()
    sacoche(k, 0.3, 0.5, cuir())
    # La longue-vue, devant l'œil
    a, d = Vector((-0.12, -0.36, h.t + 0.03)), Vector((-0.62, -0.5, 0.2)).normalized()
    for de, a_, r, m in ((0, 0.24, 0.058, or_()), (0.2, 0.46, 0.074, cuir()), (0.44, 0.66, 0.092, or_())):
        k.baton(a + d * de, a + d * a_, r, r, m, 14)
    k.baton(a + d * 0.655, a + d * 0.675, 0.078, 0.078, matiere('verre', '#7cc4ec', '#d4f0ff', 3, lueur=0.5), 14)
    # La carte roulée, scellée
    k.baton((0.38, -0.44, 0.64), (0.74, -0.42, 0.88), 0.065, 0.065, matiere('parchemin', '#d0b680', '#f0deb0', 4), 12)
    k.baton((0.53, -0.43, 0.74), (0.59, -0.43, 0.78), 0.074, 0.074, matiere('rouge', '#8e1f1f', '#c03428', 3), 12)
    return cadre(3.2, 1.0, 100)


def chouette(k, q):
    """Une chouette perchée, les ailes à demi ouvertes."""
    c = k.ici(*q)
    p, v = matiere('plumeC', '#8c7454', '#b49a74', 5), matiere('plumeC2', '#e4dac4', '#fbf5e6', 4)
    c.boule((0, 0, 0.17), (0.13, 0.11, 0.18), p)
    c.boule((0, -0.05, 0.15), (0.095, 0.08, 0.135), v)
    c.boule((0, -0.02, 0.38), (0.15, 0.125, 0.13), p)
    for s in (-1, 1):
        c.boule((0.06 * s, -0.105, 0.385), (0.068, 0.035, 0.072), v)
        c.oeil((0.06 * s, -0.135, 0.385), 0.034, jaune())
        c.baton((0.09 * s, -0.02, 0.47), (0.14 * s, -0.02, 0.57), 0.04, 0.004, p, 6)
        for i in range(3):
            c.plume((0.1 * s, 0.02, 0.27 - 0.05 * i), (s, 0, 0.5 - 0.45 * i), 0.34 - 0.05 * i, 0.12, p if i % 2 == 0 else v)
    c.baton((0, -0.12, 0.365), (0, -0.18, 0.32), 0.026, 0.004, or_(), 6)


def eclaireur_elfe():
    k = K(0, 0, 0, TAILLE)
    vert, feuille = matiere('vertF', '#3c6a34', '#5a9248', 2.6), matiere('feuille', '#6fae3c', '#9cd45a', 3)
    h = Homme(k, 'elfe', habit=matiere('tuniqueEE', '#6c5a40', '#8e7856', 3), manches=matiere('linE', '#cfc8a8', '#ece6cc', 3), jambes=matiere('jambesE', '#4a4038', '#6a5c4e', 4),
              bottes=matiere('bottesE', '#2c4a3c', '#3f6654', 4), mains=((-0.6, -0.28, 0.84), (0.6, -0.34, 0.98)), yeux='#3a7a3a')
    argente = matiere('cheveuxEE', '#a89c8c', '#dcd2c0', 4)
    h.cape(vert, 0.52, 0.16)
    h.cheveux(argente, True)
    h.sourcils(argente, -0.005)
    capuche(k, h, vert)
    for i in range(9):  # le col et la cape sont cousus de feuilles
        a = R(-80 + 20 * i)
        k.plume((0.27 * math.sin(a), -0.25 * math.cos(a), 1.03), (math.sin(a), -math.cos(a) * 0.6, -0.9), 0.26, 0.16, feuille if i % 2 else vert, (0, -0.6, 1))
    h.ceinture(bois())
    # Le bâton de marche, où pousse une feuille
    k.courbe([(-0.62, -0.3, 0), (-0.58, -0.3, 0.7), (-0.62, -0.3, 1.3), (-0.55, -0.3, 1.62), (-0.7, -0.3, 1.74)], (0.04, 0.028), bois(), 5)
    for q, d in (((-0.58, -0.3, 1.58), (0.8, 0, 0.6)), ((-0.68, -0.3, 1.72), (-0.5, 0, 0.9))):
        k.plume(q, d, 0.24, 0.14, feuille)
    k.boule((0.6, -0.36, 1.0), (0.115, 0.11, 0.1), cuir())
    chouette(k, (0.61, -0.36, 1.08))
    return cadre(3.2, 1.05, 100)


def eclaireur_nain():
    k = K(0, 0, 0, TAILLE)
    ocre = matiere('ocreN', '#8a5a24', '#b87c38', 3)
    h = Homme(k, 'nain', habit=ocre, manches=matiere('lainN', '#4e5a4a', '#6e7c66', 4), mains=((-0.66, -0.3, 0.86), (0.56, -0.34, 0.6)))
    roux = matiere('roux', '#a84c1c', '#d47030', 4)
    # Le sac, plus gros que lui, et sa couverture roulée
    k.boite((0, 0.3, 0.42), (0.86, 0.4, 0.78), cuir(), 0.1)
    k.baton((-0.5, 0.3, 1.3), (0.5, 0.3, 1.3), 0.15, 0.15, matiere('couverture', '#3c5a78', '#56799c', 4), 16)
    for s in (-1, 1):
        k.baton((0.3 * s, 0.3, 1.3), (0.34 * s, 0.3, 1.3), 0.162, 0.162, bois(), 16)
        k.courbe([(0.27 * s, 0.1, 0.9), (0.27 * s, -0.24, 0.82), (0.3 * s, -0.3, 0.6)], (0.045, 0.045), bois(), 4)
    h.barbe(roux, 0.46, 0.3, True)
    h.sourcils(roux, 0.0)
    h.ceinture()
    # Le casque de mineur et sa lampe
    casque(h, matiere('cuivre', '#a05c30', '#d08a50', 3, rugosite=0.4), nasal=False, bord=False, haut=0.06)
    k.tour((0, 0.03, h.t + 0.15), [(0.395, 0), (0.38, 0.04), (0.32, 0.07)], matiere('cuivre', '#a05c30', '#d08a50', 3), 24)
    feu = matiere('flammeL', '#ffc23c', '#fff0a0', 3, lueur=1.6)
    k.baton((0, -0.25, h.t + 0.29), (0, -0.38, h.t + 0.28), 0.085, 0.1, acier(), 14)
    k.baton((0, -0.38, h.t + 0.28), (0, -0.4, h.t + 0.28), 0.078, 0.078, feu, 14)
    # La lanterne, au bout de sa perche
    k.baton((-0.68, -0.32, 0), (-0.66, -0.32, 1.62), 0.04, 0.036, bois(), 8)
    k.courbe([(-0.66, -0.32, 1.58), (-0.72, -0.32, 1.74), (-0.9, -0.32, 1.68), (-0.93, -0.32, 1.52)], (0.028, 0.022), acier(), 4)
    l = k.ici(-0.93, -0.32, 1.18)
    l.boule((0, 0, 0.14), (0.085, 0.085, 0.13), feu)
    for z in (0, 0.27):
        l.tour((0, 0, z), [(0.13, 0), (0.13, 0.05)], acier(), 12)
    l.tour((0, 0, 0.32), [(0.1, 0), (0.02, 0.08)], acier(), 12)
    for i in range(4):
        a = R(45 + 90 * i)
        l.baton((0.11 * math.cos(a), 0.11 * math.sin(a), 0.03), (0.11 * math.cos(a), 0.11 * math.sin(a), 0.28), 0.014, 0.014, acier(), 6)
    q = k.P((-0.9, -0.75, 1.3))
    lampe(q.x, q.y, q.z, 7, (1, 0.75, 0.35))
    # Le piolet
    p = k.ici(0.57, -0.38, 0.6, 0, 0, R(28))
    p.baton((0, 0, -0.34), (0, 0, 0.46), 0.036, 0.036, bois(), 8)
    p.courbe([(-0.3, 0, 0.34), (-0.13, 0, 0.45), (0.05, 0, 0.47), (0.2, 0, 0.42)], (0.02, 0.055), acier(), 4)
    return cadre(3.3, 1.05, 104)


def eclaireur_orc():
    k = K(0, 0, 0, TAILLE_ORC)
    peau, poil, clair = matiere('peau_orc', *PEAUX['orc'], 3), matiere('pelE', '#5c5658', '#827a7a', 4), matiere('pelE2', '#a89c90', '#ccc0b2', 4)
    rouge = matiere('rouge', '#8e1f1f', '#c03428', 3)
    h = Homme(k, 'orc', habit=cuir(), manches=peau, jambes=matiere('pagneO', '#8a5a34', '#b07c4c', 3), large=0.94, mains=((-0.6, -0.3, 0.84), (0.44, -0.46, 0.86)), yeux='#a06a1a')
    h.cape(poil, 0.54, 0.22)
    h.sourcils(peau, 0.03)
    # La peau de loup : la gueule de la bête lui sert de capuchon
    t = h.t
    k.boule((0, 0.07, t + 0.12), (0.37, 0.34, 0.31), poil, 0.12, 2)
    k.baton((0, -0.16, t + 0.31), (0, -0.5, t + 0.25), 0.19, 0.1, clair, 12)
    k.boule((0, -0.52, t + 0.27), (0.06, 0.05, 0.05), noir())
    for s in (-1, 1):
        k.baton((0.2 * s, 0.05, t + 0.32), (0.29 * s, 0.07, t + 0.64), 0.12, 0.008, poil, 7)
        k.oeil((0.14 * s, -0.25, t + 0.37), 0.045, jaune())
        k.baton((0.075 * s, -0.44, t + 0.2), (0.08 * s, -0.45, t + 0.08), 0.028, 0.004, ivoire(), 6)
        k.boule((0.29 * s, -0.27, 0.78), (0.1, 0.07, 0.12), clair)  # les pattes, nouées sur la poitrine
    k.tour((0, 0, 0.86), [(0.44, -0.04), (0.36, 0.09), (0.2, 0.18)], poil, 26, lambda a, i: 1 + (0.13 * math.sin(10 * a) if i == 0 else 0))
    for s in (-1, 1):
        k.baton((0.1 * s, -0.305, t - 0.045), (0.23 * s, -0.24, t - 0.07), 0.022, 0.018, rouge, 6)
    h.ceinture(rouge)
    # Le javelot du pisteur, ses plumes et ses os
    lance(k, (-0.66, -0.34, 0), (-0.6, -0.34, 1.6), fer=matiere('ferO', '#4c4a52', '#7c7a84', 3, rugosite=0.5))
    for i, m in enumerate((rouge, ivoire(), rouge)):
        k.plume((-0.61, -0.38, 1.46), ((i - 1) * 0.55, -0.1, -1), 0.34, 0.11, m)
    # La corne d'alarme, prête à sonner
    k.courbe([(0.2, -0.46, 0.94), (0.42, -0.52, 0.84), (0.62, -0.5, 0.92), (0.74, -0.48, 1.14)], (0.03, 0.12), ivoire(), 5)
    k.baton((0.73, -0.48, 1.12), (0.755, -0.478, 1.18), 0.13, 0.135, matiere('ferO', '#4c4a52', '#7c7a84', 3), 14)
    k.boule((0.755, -0.5, 1.175), (0.105, 0.1, 0.03), noir())
    return cadre(3.6, 1.1, 112)


if __name__ == '__main__':
    import traceback

    for nom in sys.argv[sys.argv.index('--') + 1 :]:
        vider()
        try:
            reglage = {**globals()[nom](), 'taille': 3.5, 'centre_z': 1.12, 'unites': 108}
            rendre(os.path.abspath(os.path.join(M.SORTIE, 'peuples', nom + '.png')), pixels=int(os.environ.get('PIXELS', 640)), echantillons=int(os.environ.get('ECH', 32)), **reglage)
        except Exception:
            traceback.print_exc()
