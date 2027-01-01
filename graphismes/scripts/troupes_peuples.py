"""Les troupes de base des Elfes, des Nains et des Orcs (les Humains gardent celles de troupes.py), et l'éclaireur de chaque peuple.

  blender -b --factory-startup -P scripts/troupes_peuples.py -- danselame sentinelle cavalier_de_cerf chantelune eclaireur_elfe

Toutes à la même échelle, les pieds sur la même ligne : → rendus/peuples/<nom>.png (PIXELS, ECH).
Avec CADRE=jeu, pour les images du jeu : → rendus/echelle/<nom>.png, puis exporter_peuples.py.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rangs import *  # noqa: E402,F403
from troupes import K, M, PEAUX, R, TAILLE, TAILLE_ORC, SUIVI, TAU, acier, arc, bois, carquois, casque, cuir, en_selle, lance  # noqa: E402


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
    n = len(bpy.context.scene.objects)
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
    SUIVI['arme'] = (list(bpy.context.scene.objects)[n:], c, d)  # pour gestes_peuples.py
    return cadre(3.8, 1.2, 118)


# --- Les tireurs ---


def sentinelle():
    """Elfes : un grand arc plus haut qu'eux."""
    k = K(0.08, 0, 0, TAILLE)
    vert, arg = matiere('vertE', '#24604e', '#38876c', 2.6), matiere('argentE', '#a9b8c4', '#e6f0f4', 3, rugosite=0.3)
    h = Homme(k, 'elfe', habit=vert, manches=matiere('linE', '#cfc8a8', '#ece6cc', 3), jambes=matiere('jambesE', '#4a4038', '#6a5c4e', 4),
              bottes=matiere('bottesE', '#2c4a3c', '#3f6654', 4), mains=((-0.64, -0.34, 0.96), (-0.02, -0.42, 1.0)), yeux='#3a7a3a')
    chatain = matiere('chatainE', '#8c5a34', '#b88450', 4)
    h.cape(vert, 0.46, 0.34)
    h.cheveux(chatain, True)
    h.sourcils(chatain, -0.005)
    for x, l in ((-0.17, 0.34), (0.17, 0.34), (0, 0.42)):
        k.plume((x, -0.3, 0.6), (x * 0.5, -0.12, -1), l, 0.22, vert if x else matiere('feuille', '#6fae3c', '#9cd45a', 3))
    for s in (-1, 1):
        for i in range(3):
            k.plume((0.2 * s, -0.04, 1.08 - 0.05 * i), (s, -0.1, -0.15 - 0.38 * i), 0.25, 0.17, arg if i != 1 else or_(), (0, -0.5, 1))
    h.ceinture(or_())
    k.tour((0, 0, h.t + 0.13), [(0.335, 0), (0.335, 0.045)], arg, 24)
    k.plume((0.24, -0.2, h.t + 0.16), (0.6, 0, 1), 0.34, 0.1, ivoire())
    carquois(k, 0.24, 0.2, 0.66, '#6fae3c')
    arc(k, (-0.64, -0.36, 0.96), (-0.04, -0.44, 1.0), h=0.8, mat=matiere('boisB', '#b89a6c', '#e0c898', 4), r=0.04)
    for s in (-1, 1):  # les pointes de l'arc, en feuilles d'or
        k.plume((-0.4, -0.38, 0.96 + 0.82 * s), (0.5, 0, s), 0.18, 0.1, or_())
    return cadre(3.4, 1.05, 106)


def hachette(k, q, penche, fer, e=1.0):
    a = k.ici(*q, 0, 0, R(penche), e=e)
    a.baton((0, 0, -0.16), (0, 0, 0.44), 0.036, 0.034, bois(), 8)
    a.plaque((0, -0.035, 0.34), [(-0.05, -0.07), (-0.05, 0.07), (0.06, 0.07), (0.24, 0.17), (0.28, 0.0), (0.22, -0.2), (0.06, -0.07)], 0.07, fer, biseau=0.015)
    a.boite((-0.09, 0, 0.3), (0.1, 0.08, 0.09), fer, 0.015)


def lanceur_de_haches():
    """Nains : une hache prête à partir, et les autres à la ceinture."""
    k = K(0, 0, 0, TAILLE)
    brique, bronze = matiere('brique', '#7c3428', '#a8503c', 3), matiere('bronzeN', '#94602c', '#c98c48', 3, rugosite=0.4)
    h = Homme(k, 'nain', habit=brique, manches=matiere('peau_nain', *PEAUX['nain'], 3), mains=((-0.68, -0.26, 1.16), (0.58, -0.36, 0.62)))
    ble = matiere('barbeH', '#b8863a', '#deb058', 4)
    h.barbe(ble, 0.42, 0.28, True)
    h.sourcils(ble, 0.04)
    k.tour((0, 0, 0.72), [(0.42, -0.05), (0.36, 0.08), (0.2, 0.18)], matiere('fourrureN', '#7a6a58', '#a0907a', 5), 26, lambda a, i: 1 + (0.1 * math.sin(11 * a) if i == 0 else 0))
    k.courbe([(-0.3, -0.16, 0.84), (-0.1, -0.42, 0.66), (0.14, -0.4, 0.5), (0.34, -0.16, 0.4)], (0.055, 0.055), cuir(), 4)
    h.ceinture()
    # Un bonnet de fer et de cuir, aux rabats sur les oreilles
    casque(h, cuir(), nasal=False, bord=False)
    k.tour((0, 0, h.t + 0.05), [(0.345, 0), (0.345, 0.075)], bronze, 24)
    k.boule((0, 0, h.t + 0.44), (0.07, 0.07, 0.07), bronze)
    for s in (-1, 1):
        k.boite((0.315 * s, -0.04, h.t - 0.17), (0.07, 0.2, 0.25), cuir(), 0.025)
        k.boule((0.57 * s if s > 0 else -0.645, -0.27, 0.68 if s > 0 else 1.1), (0.115, 0.1, 0.1), bronze)
    for x, a in ((-0.3, 160), (0.2, 200)):
        hachette(k, (x, -0.38, 0.6), a, acier(), 0.62)
    n = len(bpy.context.scene.objects)
    hachette(k, (-0.68, -0.3, 1.16), -24, acier(), 1.12)
    SUIVI['arme'] = list(bpy.context.scene.objects)[n:]
    hachette(k, (0.58, -0.42, 0.62), 38, acier(), 1.12)
    return cadre(3.3, 1.05, 104)


def lanceur_de_javelots():
    """Orcs : un javelot levé, un faisceau dans le dos."""
    k = K(0, 0, 0, TAILLE_ORC)
    peau, rouge, fer = matiere('peau_orc', *PEAUX['orc'], 3), matiere('rouge', '#8e1f1f', '#c03428', 3), matiere('ferO', '#4c4a52', '#7c7a84', 3, rugosite=0.5)
    h = Homme(k, 'orc', habit=cuir(), manches=peau, jambes=matiere('pagneO', '#8a5a34', '#b07c4c', 3), large=0.96, mains=((-0.68, -0.26, 1.16), (0.44, -0.4, 0.64)), yeux='#a06a1a')
    h.sourcils(peau, 0.045)
    # Le faisceau de javelots
    for i, (x, z) in enumerate(((0.1, 1.5), (0.26, 1.56), (0.42, 1.42))):
        lance(k, (x * 0.4 - 0.1, 0.3, 0.5), (x + 0.12, 0.3, z), fer=fer, r=0.028)
    k.baton((0.0, 0.3, 0.52), (0.2, 0.3, 1.1), 0.14, 0.17, cuir(), 12)
    # Un bandeau, et la queue de cheval
    k.tour((0, 0, h.t + 0.1), [(0.305, 0), (0.29, 0.075)], rouge, 24)
    k.boule((0, 0.03, h.t + 0.3), (0.1, 0.1, 0.07), noir())
    k.courbe([(0, 0.04, h.t + 0.32), (-0.06, 0.08, h.t + 0.52), (-0.24, 0.1, h.t + 0.5), (-0.36, 0.1, h.t + 0.3)], (0.09, 0.015), noir(), 4)
    for s in (-1, 1):
        k.baton((0.1 * s, -0.285, h.t - 0.04), (0.22 * s, -0.225, h.t - 0.1), 0.02, 0.016, ivoire(), 6)
    k.boule((-0.36, 0, 0.99), (0.17, 0.18, 0.13), fer)
    for i in range(5):  # un collier de crocs
        a = R(-44 + 22 * i)
        k.baton((0.3 * math.sin(a), -0.28 * math.cos(a) - 0.03, 0.92), (0.33 * math.sin(a), -0.34 * math.cos(a) - 0.03, 0.76), 0.035, 0.006, ivoire(), 7)
    h.ceinture(rouge)
    for x, l in ((-0.18, 0.25), (0, 0.33), (0.18, 0.25)):
        k.plume((x, -0.29, 0.54), (x * 0.5, -0.12, -1), l, 0.21, matiere('pagneO', '#8a5a34', '#b07c4c', 3))
    # Le javelot, prêt à partir
    d, m = Vector((-0.86, -0.1, 0.34)).normalized(), Vector((-0.68, -0.3, 1.17))
    n = len(bpy.context.scene.objects)
    lance(k, m - d * 0.66, m + d * 0.2, fer=fer, r=0.034)
    for s in (-1, 1):
        k.plume(tuple(m - d * 0.6), (0.7, 0, 0.5 * s - 0.2), 0.24, 0.1, rouge)
    SUIVI['arme'] = list(bpy.context.scene.objects)[n:]
    # Une targe de bois cloutée
    p = k.ici(0.44, -0.52, 0.64, R(-12), e=0.9)
    p.tour((0, 0.04, 0), [(0.27, 0), (0.27, 0.06), (0.25, 0.08)], fer, 24, rot=(0, 90, 0))
    p.tour((0, 0.0, 0), [(0.22, 0), (0.22, 0.06)], bois(), 24, rot=(0, 90, 0))
    p.boule((0, -0.07, 0), (0.08, 0.06, 0.08), fer)
    for i in range(6):
        a = TAU * i / 6
        p.baton((0.24 * math.cos(a), -0.02, 0.24 * math.sin(a)), (0.35 * math.cos(a), -0.05, 0.35 * math.sin(a)), 0.035, 0.005, ivoire(), 6)
    return cadre(3.6, 1.15, 114)


# --- Les montures et leurs cavaliers ---


def selle(k, tapis, bord, jambe, botte, z=1.16, l=0.34):
    """Le tapis, et les jambes du cavalier."""
    k.boule((-0.08, 0, z), (0.35, l, 0.16), tapis)
    for s in (-1, 1):
        k.nappe([(0.2, (l - 0.05) * s, z + 0.03), (-0.38, (l - 0.05) * s, z + 0.03), (-0.4, (l + 0.04) * s, z - 0.38), (-0.09, (l + 0.05) * s, z - 0.52), (0.22, (l + 0.04) * s, z - 0.38)], [(0, 1, 2, 3, 4)], tapis, 0.03)
        k.tube([(0.22, (l + 0.05) * s, z - 0.38), (-0.09, (l + 0.06) * s, z - 0.52), (-0.4, (l + 0.05) * s, z - 0.38)], (0.022, 0.022), bord, 6)
        k.tube([(-0.02, 0.2 * s, z + 0.08), (0.14, (l + 0.04) * s, z - 0.14), (0.06, (l + 0.08) * s, z - 0.46)], (0.13, 0.09), jambe)
        k.boule((0.11, (l + 0.09) * s, z - 0.51), (0.16, 0.09, 0.08), botte)


def cerf(k):
    robe, clair, bois_ = matiere('robeCerf', '#8a5c38', '#b4804e', 3), matiere('clairCerf', '#d8c4a0', '#f0e2c8', 3), matiere('boisCerf', '#a89070', '#d8c4a0', 4)
    k.pattes(robe, matiere('sabotC', '#3a2c24', '#544236', 4), ((0.4, 0.15, 0.06), (0.44, -0.16, 0.14), (-0.46, 0.15, -0.06), (-0.42, -0.16, 0.02)), (0.12, 0.06), 0.74, (0.085, 0.075, 0.08))
    k.boule((-0.04, 0, 0.95), (0.62, 0.27, 0.29), robe)
    k.boule((-0.42, 0, 0.98), (0.29, 0.28, 0.3), robe)
    k.boule((0.4, 0, 1.0), (0.27, 0.27, 0.32), robe)
    k.boule((0.52, 0, 0.98), (0.19, 0.2, 0.27), clair, 0.2, 3)  # le poitrail
    k.courbe([(0.44, 0, 1.08), (0.74, 0, 1.28), (0.96, 0, 1.55)], (0.24, 0.13), robe, 4)
    t = k.ici(0.26, 0, -0.13)  # la tête, portée en avant pour laisser voir le cavalier
    t.boule((0.72, 0, 1.72), (0.18, 0.155, 0.165), robe)
    t.baton((0.76, 0, 1.7), (1.07, 0, 1.52), 0.135, 0.075, robe, 12)
    t.boule((1.08, 0, 1.52), (0.075, 0.075, 0.065), noir())
    k.boule((-0.7, 0, 1.08), (0.11, 0.09, 0.13), clair)
    for s in (-1, 1):
        t.boule((0.83, 0.125 * s, 1.75), (0.042, 0.03, 0.05), noir())
        t.baton((0.64, 0.12 * s, 1.78), (0.56, 0.34 * s, 1.86), 0.07, 0.01, robe, 7)
        # Les bois, qui montent en s'ouvrant
        tige = [(0.68, 0.07 * s, 1.84), (0.64, 0.3 * s, 1.98), (0.72, 0.46 * s, 2.2), (0.9, 0.46 * s, 2.42)]
        t.courbe(tige, (0.075, 0.03), bois_, 4, 8)
        for q, d in ((tige[1], (0.24, 0.0, 0.2)), (tige[2], (0.28, -0.04, 0.1)), (tige[2], (-0.1, 0.04, 0.26))):
            t.baton(q, (q[0] + d[0], q[1] + d[1] * s, q[2] + d[2]), 0.06, 0.016, bois_, 7)


def cavalier_de_cerf():
    k = K(-0.06, 0.05, -34, 1.05)
    cerf(k)
    vert, arg = matiere('vertE', '#24604e', '#38876c', 2.6), matiere('argentE', '#a9b8c4', '#e6f0f4', 3, rugosite=0.3)
    selle(k, vert, or_(), matiere('jambesE', '#4a4038', '#6a5c4e', 4), matiere('bottesE', '#2c4a3c', '#3f6654', 4), 1.16, 0.3)
    for s in (-1, 1):
        k.baton((1.24, 0.08 * s, 1.43), (0.25, 0.14 * s, 1.44), 0.014, 0.014, or_(), 5)
    c, h = en_selle(k, 0.8, race='elfe', habit=vert, manches=matiere('linE', '#cfc8a8', '#ece6cc', 3), mains=((-0.48, -0.2, 0.84), (0.32, -0.42, 0.74)), yeux='#3a7a3a')
    noire = matiere('cheveuxCC', '#5a3424', '#844e34', 4)
    h.cheveux(noire, True)
    h.sourcils(noire, -0.005)
    h.cape(vert, 0.44, 0.5)
    for i in range(5):
        a = R(-56 + 28 * i)
        c.plume((0.26 * math.sin(a), -0.26 * math.cos(a), 1.0), (0.1 * math.sin(a), -0.16, -1), 0.26, 0.17, arg, (math.sin(a), -math.cos(a), 0))
    h.ceinture(or_())
    c.tour((0, 0, h.t + 0.13), [(0.335, 0), (0.335, 0.045)], or_(), 24)
    for s in (-1, 1):
        c.plume((0.27 * s, -0.1, h.t + 0.15), (0.5 * s, 0.2, 1), 0.32, 0.13, arg)
    # Une lance fine, au fer en feuille
    a, b = Vector((-0.56, 0.08, 0.1)), Vector((-0.46, -0.42, 1.88))
    c.baton(a, b, 0.032, 0.028, matiere('boisB', '#b89a6c', '#e0c898', 4), 8)
    c.plume(tuple(b - Vector((0, 0, 0.03))), tuple(b - a), 0.46, 0.17, arg)
    for s in (-1, 1):
        c.plume(tuple(b), (s, 0, 0.3), 0.16, 0.08, or_())
    return cadre(4.3, 1.45, 128)


def belier(k):
    laine, tete, corne = matiere('laine', '#cfc6b4', '#f2ebdc', 5), matiere('teteB', '#4a4038', '#6a5c50', 4), matiere('corneB', '#a8864e', '#d8b878', 5)
    k.pattes(tete, noir(), ((0.4, 0.2, 0.04), (0.44, -0.21, 0.1), (-0.46, 0.2, -0.05), (-0.42, -0.21, 0.03)), (0.15, 0.1), 0.6, (0.12, 0.11, 0.09))
    k.boule((-0.05, 0, 0.84), (0.66, 0.38, 0.38), laine, 0.1, 2)
    for i in range(26):  # les boucles
        a, b = 2.4 * i, -0.62 + 1.2 * i / 25
        k.boule((b, 0.34 * math.cos(a) * math.sqrt(max(0, 1 - (b / 0.72) ** 2)), 0.86 + 0.34 * math.sin(a) * math.sqrt(max(0, 1 - (b / 0.72) ** 2))), (0.16, 0.14, 0.14), laine)
    k.boule((0.52, 0, 0.98), (0.26, 0.28, 0.32), laine, 0.15, 5)
    k.boule((0.78, 0, 1.2), (0.22, 0.2, 0.22), tete)
    k.baton((0.82, 0, 1.18), (1.1, 0, 0.98), 0.18, 0.11, tete, 12)
    k.boule((1.1, 0, 0.98), (0.1, 0.11, 0.09), matiere('naseau', '#6a5048', '#84685c', 3))
    k.boule((0.68, 0, 1.4), (0.18, 0.2, 0.12), laine, 0.2, 7)
    for s in (-1, 1):
        k.oeil((0.93, 0.155 * s, 1.24), 0.045, jaune(), (1, 0.6 * s, 0))
        # Les cornes enroulées
        pts = []
        for i in range(10):
            a, r = R(75 + 44 * i), 0.27 - 0.016 * i
            pts.append((0.64 + r * math.cos(a), (0.2 + 0.032 * i) * s, 1.22 + r * math.sin(a)))
        k.courbe(pts, (0.115, 0.02), corne, 2, 10)


def cavalier_de_belier():
    k = K(-0.04, 0.05, -34, 1.12)
    belier(k)
    ardoise, bronze = matiere('ardoise', '#4a5260', '#6e7888', 2.2), matiere('bronzeN', '#94602c', '#c98c48', 3, rugosite=0.4)
    selle(k, ardoise, bronze, ardoise, noir(), 1.1, 0.4)
    k.plaque((1.0, -0.1, 1.06), [(-0.02, -0.12), (0.03, -0.12), (0.03, 0.2), (-0.02, 0.2)], 0.2, bronze, (0, 0, -52), 0.01)  # le chanfrein
    c, h = en_selle(k, 0.72, race='nain', habit=ardoise, manches=matiere('mailles', '#6a7080', '#8d94a4', 5), mains=((-0.62, -0.2, 0.84), (0.36, -0.46, 0.6)))
    grise = matiere('barbeB2', '#8c8478', '#b8b0a2', 4)
    h.barbe(grise, 0.42, 0.28, True)
    h.sourcils(grise, 0.04)
    c.tour((0, 0, 0.72), [(0.43, -0.05), (0.37, 0.08), (0.2, 0.18)], acier(), 24)
    casque(h, acier(), nasal=True, bord=False)
    c.tour((0, 0, h.t + 0.05), [(0.345, 0), (0.345, 0.075)], bronze, 24)
    for s in (-1, 1):  # des ailes de bronze au casque
        for i in range(3):
            c.plume((0.3 * s, 0.0, h.t + 0.14), (0.75 * s, 0.1, 0.5 + 0.5 * i), 0.3 + 0.05 * i, 0.11, bronze)
    h.ceinture()
    # Le fléau de charge : un marteau long
    m = c.ici(-0.64, -0.24, 0.84, 0, 0, R(-10))
    m.baton((0, 0, -0.55), (0, 0, 0.86), 0.04, 0.04, bois(), 8)
    m.boite((0, 0, 0.78), (0.46, 0.24, 0.25), matiere('pierreN', '#77736c', '#a19b90', 1.9), 0.04)
    for s in (-1, 1):
        m.boite((0.18 * s, 0, 0.77), (0.06, 0.27, 0.27), bronze, 0.012)
    return cadre(4.2, 1.3, 126)


def sanglier_de_guerre(k):
    p, f, c = matiere('soieS', '#4e3a2e', '#745844', 4), matiere('soieS2', '#2c211c', '#443429', 4), matiere('groinS', '#a87060', '#c89484', 3)
    k.pattes(p, noir(), ((0.42, 0.2, 0.06), (0.48, -0.21, 0.12), (-0.5, 0.2, -0.06), (-0.46, -0.21, 0.03)), (0.17, 0.1), 0.58, (0.12, 0.11, 0.08))
    k.boule((-0.12, 0, 0.82), (0.66, 0.36, 0.38), p, 0.08, 2)
    k.boule((0.36, 0, 0.9), (0.44, 0.38, 0.44), p, 0.1, 4)
    k.boule((0.74, 0, 0.88), (0.34, 0.3, 0.31), p)
    k.baton((0.82, 0, 0.84), (1.22, 0, 0.68), 0.24, 0.145, p, 14)
    k.baton((1.2, 0, 0.69), (1.27, 0, 0.66), 0.15, 0.145, c, 14)
    for s in (-1, 1):
        k.boule((1.285, 0.055 * s, 0.67), (0.02, 0.025, 0.035), noir())
        k.oeil((0.98, 0.215 * s, 0.97), 0.05, rouge_vif(), (1, 0.7 * s, 0))
        k.baton((0.62, 0.18 * s, 1.08), (0.52, 0.32 * s, 1.34), 0.11, 0.01, p, 7)
        k.courbe([(1.08, 0.14 * s, 0.62), (1.2, 0.27 * s, 0.6), (1.26, 0.3 * s, 0.78), (1.18, 0.28 * s, 0.96)], (0.055, 0.006), ivoire(), 4)
    for i in range(6):  # la crinière hérissée, jusqu'à la selle
        k.baton((0.8 - 0.08 * i, 0, 1.13 + 0.025 * i), (0.66 - 0.09 * i, 0, 1.45 + 0.02 * i), 0.1, 0.006, f, 6)
    k.courbe([(-0.74, 0, 0.94), (-0.9, 0, 1.02), (-0.95, 0.04, 0.9), (-0.9, 0, 0.82)], (0.04, 0.015), p, 4)


def cavalier_de_sanglier():
    k = K(-0.04, 0.05, -34, 1.12)
    sanglier_de_guerre(k)
    peau, rouge, fer = matiere('peau_orc', *PEAUX['orc'], 3), matiere('rouge', '#8e1f1f', '#c03428', 3), matiere('ferO', '#4c4a52', '#7c7a84', 3, rugosite=0.5)
    selle(k, rouge, fer, cuir(), noir(), 1.06, 0.38)
    for s in (-1, 1):  # un poitrail de fer clouté
        k.boule((0.5, 0.3 * s, 0.84), (0.2, 0.12, 0.2), fer)
        k.baton((0.58, 0.38 * s, 0.86), (0.74, 0.58 * s, 0.9), 0.06, 0.006, ivoire(), 7)
    c, h = en_selle(k, 0.66, race='orc', habit=peau, manches=peau, mains=((-0.64, -0.16, 1.06), (0.34, -0.42, 0.7)), yeux='#a02a1a')
    h.sourcils(peau, 0.045)
    # Un casque de fer à deux grandes cornes
    casque(h, fer, nasal=True, bord=True)
    for s in (-1, 1):
        c.courbe([(0.28 * s, 0, h.t + 0.18), (0.52 * s, -0.02, h.t + 0.22), (0.6 * s, -0.06, h.t + 0.5)], (0.095, 0.01), ivoire(), 4)
        c.boule((0.38 * s, 0, 0.98), (0.2, 0.2, 0.14), fer)
    c.tour((0, 0, 0.84), [(0.42, -0.04), (0.35, 0.1), (0.2, 0.2)], matiere('fourrureO', '#4e3c30', '#705846', 5), 26, lambda a, i: 1 + (0.13 * math.sin(10 * a) if i == 0 else 0))
    h.ceinture(rouge)
    # La masse d'armes, brandie
    a = c.ici(-0.66, -0.2, 1.06, 0, 0, R(-14))
    a.baton((0, 0, -0.34), (0, 0, 0.6), 0.042, 0.042, bois(), 8)
    a.boule((0, 0, 0.7), 0.2, fer)
    for i in range(7):
        u = R(-120 + 40 * i)
        a.baton((0.16 * math.sin(u), -0.04, 0.7 + 0.16 * math.cos(u)), (0.34 * math.sin(u), -0.06, 0.7 + 0.34 * math.cos(u)), 0.06, 0.006, ivoire(), 7)
    a.baton((0, -0.16, 0.7), (0, -0.33, 0.67), 0.06, 0.006, ivoire(), 7)
    return cadre(4.3, 1.3, 128)


# --- Les mages ---


def chantelune():
    """Elfes : un croissant de lune au bout du bâton."""
    k = K(0.06, 0, 0, TAILLE)
    nuit, arg = matiere('nuitE', '#2c3a6c', '#465a9c', 2.6), matiere('argentE', '#a9b8c4', '#e6f0f4', 3, rugosite=0.3)
    lune = matiere('luneE', '#5c9cf0', '#b4dcff', 3, lueur=0.55)
    h = Homme(k, 'elfe', robe=nuit, habit=nuit, mains=((-0.56, -0.28, 0.9), (0.54, -0.38, 0.9)), yeux='#4a6ac0')
    h.cape(matiere('capeL', '#6c7cb4', '#94a4d8', 3), 0.5)
    noirs = matiere('cheveuxL', '#26263c', '#40405e', 4)
    h.cheveux(noirs, True)
    h.sourcils(noirs, -0.01)
    h.ceinture(arg)
    k.tour((0, 0, 0.04), [(0.425, 0), (0.415, 0.06)], arg, 30, lambda a, i: 1 + 0.06 * math.sin(9 * a))
    k.plaque((0, -0.4, 0.06), [(-0.1, 0), (0.1, 0), (0.07, 0.56), (-0.07, 0.56)], 0.05, arg, (0, -12, 0))
    k.tour((0, 0, 0.9), [(0.36, -0.03), (0.3, 0.1), (0.17, 0.2)], arg, 26)

    def croissant(t, q, r, mat, ep=0.07, rot=0):
        c = [(r * math.cos(R(a)), r * math.sin(R(a))) for a in range(40, 321, 20)]
        c += [(0.3 * r + 0.78 * r * math.cos(R(a)), 0.78 * r * math.sin(R(a))) for a in range(300, 59, -20)]
        t.plaque(q, c, ep, mat, (0, 0, rot), 0.01)

    k.tour((0, 0, h.t + 0.13), [(0.335, 0), (0.335, 0.045)], arg, 24)
    croissant(k, (0, -0.39, h.t + 0.2), 0.1, lune, 0.04, 90)
    k.baton((-0.6, -0.3, 0), (-0.57, -0.3, 1.5), 0.034, 0.038, arg, 8)
    croissant(k, (-0.56, -0.34, 1.74), 0.27, lune, rot=0)
    k.boule((-0.5, -0.31, 1.74), 0.065, lune)
    for i in range(7):  # un chant de lumière s'élève de sa main
        a = 1.15 * i
        k.boule((0.55 + (0.07 + 0.02 * i) * math.cos(a), -0.44, 1.06 + 0.1 * i), 0.055 - 0.004 * i, lune)
    q = k.P((-0.5, -0.8, 1.7))
    lampe(q.x, q.y, q.z, 9, (0.6, 0.8, 1))
    return cadre(3.6, 1.12, 110)


def souffle_forge():
    """Nains : un tablier de forgeron, et la braise au bout du bâton."""
    k = K(0.06, 0, 0, TAILLE)
    suie, bronze = matiere('suie', '#4a3430', '#6a4c44', 2.6), matiere('bronzeN', '#94602c', '#c98c48', 3, rugosite=0.4)
    braise = matiere('braise', '#ff5a14', '#ffc850', 4, lueur=1.3)
    h = Homme(k, 'nain', robe=suie, habit=suie, mains=((-0.62, -0.28, 0.7), (0.56, -0.38, 0.72)))
    feu = matiere('barbeF', '#8c2a14', '#c04c20', 4)
    h.barbe(feu, 0.46, 0.3, True)
    h.sourcils(feu, 0.02)
    k.tour((0, 0, 0.04), [(0.53, 0), (0.515, 0.06)], bronze, 30, lambda a, i: 1 + 0.06 * math.sin(9 * a))
    k.tour((0, 0, 0.72), [(0.44, -0.05), (0.37, 0.08), (0.2, 0.18)], bronze, 24)
    h.ceinture(cuir())
    # Une capuche de cuir, et des lunettes de forge relevées
    k.boule((0, 0.06, h.t + 0.09), (0.345, 0.32, 0.3), cuir())
    k.tour((0, 0, h.t + 0.13), [(0.34, 0), (0.335, 0.05)], noir(), 24)
    for s in (-1, 1):
        k.baton((0.13 * s, -0.28, h.t + 0.19), (0.135 * s, -0.4, h.t + 0.2), 0.105, 0.11, bronze, 16)
        k.baton((0.135 * s, -0.4, h.t + 0.2), (0.135 * s, -0.415, h.t + 0.2), 0.08, 0.08, braise, 16)
    # Le bâton-creuset : une cage de bronze et sa braise
    k.baton((-0.64, -0.32, 0), (-0.62, -0.32, 1.22), 0.045, 0.045, bois(), 8)
    c = k.ici(-0.62, -0.32, 1.2)
    c.tour((0, 0, 0), [(0.07, 0), (0.19, 0.12), (0.21, 0.2)], bronze, 18)
    c.boule((0, 0, 0.26), (0.16, 0.16, 0.14), braise)
    for i in range(3):
        c.baton((0.09 * (i - 1), 0, 0.32), (0.13 * (i - 1), 0, 0.62 - 0.1 * abs(i - 1)), 0.085, 0.006, braise, 8)
    for s in (-1, 1):
        c.courbe([(0.2 * s, 0, 0.18), (0.26 * s, 0, 0.36), (0.17 * s, 0, 0.52)], (0.03, 0.012), bronze, 4, 7)
    # Une poignée de métal en fusion
    k.boule((0.58, -0.46, 0.86), (0.1, 0.09, 0.09), braise)
    for x, z, r in ((0.5, 1.04, 0.045), (0.64, 1.12, 0.035), (0.56, 1.24, 0.028)):
        k.boule((x, -0.44, z), r, braise)
    q = k.P((-0.55, -0.85, 1.5))
    lampe(q.x, q.y, q.z, 11, (1, 0.55, 0.2))
    return cadre(3.5, 1.1, 108)


def crache_braise():
    """Orcs : il souffle le feu de sa torche."""
    k = K(0.14, 0, 0, TAILLE_ORC)
    peau, rouge = matiere('peau_orc', *PEAUX['orc'], 3), matiere('rouge', '#8e1f1f', '#c03428', 3)
    robe, braise = matiere('robeO', '#5a2420', '#843830', 2.6), matiere('braise', '#ff5a14', '#ffc850', 4, lueur=1.3)
    h = Homme(k, 'orc', robe=robe, habit=robe, manches=peau, mains=((-0.66, -0.32, 0.84), (0.5, -0.4, 0.66)), yeux='#ff8a1a')
    h.sourcils(peau, 0.05)
    k.tour((0, 0, 0.04), [(0.525, 0), (0.51, 0.06)], noir(), 30, lambda a, i: 1 + 0.09 * math.sin(11 * a))
    k.tour((0, 0, 0.84), [(0.44, -0.05), (0.36, 0.1), (0.2, 0.2)], matiere('fourrureO', '#4e3c30', '#705846', 5), 26, lambda a, i: 1 + (0.13 * math.sin(10 * a) if i == 0 else 0))
    h.ceinture(rouge)
    for s in (-1, 1):  # des fioles d'huile à la ceinture
        k.boule((0.2 * s, -0.36, 0.46), (0.075, 0.065, 0.09), matiere('fiole', '#c87820', '#f0b040', 3, lueur=0.3))
        k.baton((0.2 * s, -0.36, 0.52), (0.2 * s, -0.36, 0.61), 0.03, 0.035, bois(), 8)
        k.baton((0.08 * s, -0.285, h.t + 0.2), (0.17 * s, -0.25, h.t + 0.12), 0.022, 0.016, noir(), 6)
        k.boule((0.255 * s, -0.02, 0.0 + h.t + 0.24), (0.07, 0.07, 0.07), ivoire())
    for i in range(5):  # une crinière de mèches qui fument
        a = R(-56 + 28 * i)
        k.courbe([(0.2 * math.sin(a), 0.04, h.t + 0.24 * math.cos(a) + 0.04), (0.36 * math.sin(a), 0.1, h.t + 0.42 * math.cos(a) + 0.06), (0.44 * math.sin(a) + 0.05, 0.1, h.t + 0.6 * math.cos(a) + 0.08)], (0.085, 0.03), noir(), 3)
        k.boule((0.44 * math.sin(a) + 0.05, 0.1, h.t + 0.6 * math.cos(a) + 0.09), 0.045, braise)
    # La torche, et la flamme
    k.baton((-0.66, -0.36, 0.5), (-0.7, -0.36, 1.18), 0.045, 0.06, bois(), 8)
    k.baton((-0.7, -0.36, 1.12), (-0.71, -0.36, 1.3), 0.1, 0.12, noir(), 12)
    f = k.ici(-0.71, -0.36, 1.28)
    f.boule((0, 0, 0.12), (0.15, 0.13, 0.16), braise)
    for x, z, r in ((-0.1, 0.4, 0.085), (0.02, 0.56, 0.1), (0.12, 0.36, 0.08)):
        f.baton((x * 0.6, 0, 0.12), (x, 0, z), r, 0.005, braise, 8)
    # Dans l'autre main, un crâne plein de braises
    k.boule((0.52, -0.48, 0.82), (0.15, 0.14, 0.14), ivoire())
    k.boite((0.52, -0.54, 0.65), (0.14, 0.1, 0.07), ivoire(), 0.02)
    for s in (-1, 1):
        k.boule((0.52 + 0.06 * s, -0.6, 0.83), (0.04, 0.03, 0.045), braise)
    for x, z in ((-0.07, 1.1), (0.02, 1.2), (0.09, 1.08)):
        k.baton((0.52 + x * 0.7, -0.47, 0.92), (0.52 + x, -0.47, z), 0.055, 0.005, braise, 7)
    q = k.P((-0.6, -0.9, 1.5))
    lampe(q.x, q.y, q.z, 11, (1, 0.55, 0.2))
    return cadre(3.7, 1.15, 116)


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

    import echelle

    # CADRE=jeu : le cadre commun à toutes les troupes du jeu (voir echelle.py), que recadre exporter_peuples.py.
    jeu = os.environ.get('CADRE') == 'jeu'
    for nom in sys.argv[sys.argv.index('--') + 1 :]:
        vider()
        try:
            reglage = globals()[nom]()
            if jeu:
                reglage = dict(echelle.commune(), ombre_legere=True)
            else:
                reglage.update(dict(taille=4.3, centre_z=1.42, unites=132) if nom.startswith('cavalier') else dict(taille=3.5, centre_z=1.12, unites=108))
            rendre(os.path.abspath(os.path.join(M.SORTIE, 'echelle' if jeu else 'peuples', nom + '.png')), pixels=int(os.environ.get('PIXELS', 640)), echantillons=int(os.environ.get('ECH', 32)), **reglage)
        except Exception:
            traceback.print_exc()
