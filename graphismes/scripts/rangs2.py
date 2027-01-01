"""Les rangs II à V des huit autres troupes, à l'échelle commune : voir echelle.py."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rangs import *  # noqa: E402,F403
from rangs import K, M, R, TAU, TAILLE, TAILLE_ORC, acier, bleu, bois, cuir, or_, noir, ivoire  # noqa: E402
import bpy  # noqa: E402
import troupes as T  # noqa: E402


def anneau(k, q, r, mat, e=0.03, n=28, plat=0.0):
    """Un cercle face à nous ; `plat` : de combien il se couche (1 : posé au sol)."""
    p = lambda a: (q[0] + r * math.cos(a), q[1] + r * math.sin(a) * plat, q[2] + r * math.sin(a) * (1 - plat))
    for i in range(n):
        k.baton(p(TAU * i / n), p(TAU * (i + 1) / n), e, e, mat, 6)


RUNES = (
    (((0, 0), (0, 1)), ((0, 1), (0.35, 0.7)), ((0, 0.6), (0.35, 0.3))),
    (((-0.25, 0), (-0.25, 1)), ((0.25, 0), (0.25, 1)), ((-0.25, 0.65), (0.25, 0.35))),
    (((0, 0), (0, 1)), ((0, 1), (-0.35, 0.65)), ((0, 1), (0.35, 0.65))),
    (((-0.25, 0), (-0.25, 1)), ((-0.25, 1), (0.2, 0.75)), ((0.2, 0.75), (-0.25, 0.5)), ((-0.25, 0.5), (0.25, 0))),
    (((-0.28, 0), (0.28, 1)), ((0.28, 0), (-0.28, 1))),
)


def rune(k, q, h, mat, i=0, e=0.022):
    """Une rune droite, face à nous, de hauteur `h`, posée en `q`."""
    for a, b in RUNES[i % len(RUNES)]:
        k.baton((q[0] + a[0] * h, q[1], q[2] + a[1] * h), (q[0] + b[0] * h, q[1], q[2] + b[1] * h), e, e, mat, 6)


# --- Paladins ---


def blanche():
    return matiere('blancT', '#d8d4e0', '#f4f0f8', 3)


def epee(k, lame, garde=None, long=1.05):
    e = k.ici(-0.52, -0.34, 0.74, 0, 0, R(-10))
    e.baton((0, 0, -0.16), (0, 0, 0.12), 0.035, 0.035, cuir(), 8)
    e.boule((0, 0, -0.19), 0.06, or_())
    e.boite((0, 0, 0.11), (0.38, 0.08, 0.08), garde or or_(), 0.02)
    e.plaque((0, 0.015, 0.17), [(-0.08, 0), (0.08, 0), (0.075, long * 0.8), (0, long), (-0.075, long * 0.8)], 0.05, lame, biseau=0.012)
    return e


def paladin_base(k, plate, cape, bord, tabard=None, large=1.14, longue=0.56):
    h = Homme(k, habit=plate, manches=plate, jambes=plate, bottes=plate, mains=((-0.52, -0.3, 0.74), (0.5, -0.3, 0.72)), large=large)
    h.cape(cape, longue)
    epaules(k, h, plate, 0.2, bord)
    if tabard:  # il descend de l'encolure aux genoux
        k.tour((0, 0, 0.56), [(0.335 * h.w, 0), (0.335 * h.w, 0.2), (0.3 * h.w, 0.36), (0.18, 0.44)], tabard, 26)
        k.plaque((0, -0.37, 0.56), [(-0.2, 0.02), (0.2, 0.02), (0.22, -0.4), (0, -0.48), (-0.22, -0.4)], 0.045, tabard)
        k.plaque((0, -0.36, 0.56), [(-0.23, 0.02), (0.23, 0.02), (0.25, -0.42), (0, -0.52), (-0.25, -0.42)], 0.03, bord)
    h.ceinture(bord)
    return h


def heaume_croix(k, h, plate, bord, fente=None):
    t = h.t
    k.tour((0, -0.02, t - 0.25), [(0.29, 0), (0.33, 0.1), (0.34, 0.36), (0.26, 0.55), (0.1, 0.64), (0.01, 0.655)], plate, 26)
    k.boite((0, -0.345, t - 0.01), (0.44, 0.06, 0.06), fente or noir(), 0.01)
    k.boite((0, -0.36, t - 0.22), (0.05, 0.05, 0.55), bord, 0.015)
    k.tour((0, -0.02, t + 0.09), [(0.352, 0), (0.352, 0.045)], bord, 26)


def ailes_heaume(k, h, mat):
    for s in (-1, 1):
        for i in range(4):
            k.plume((0.31 * s, 0.0 + 0.03 * i, h.t + 0.04 + 0.05 * i), (s * (0.85 - 0.2 * i), 0.1, 0.5 + 0.28 * i), 0.38 + 0.07 * i, 0.14, mat)


def paladin2():  # Paladins du serment
    k = K(0.02, 0, 0, TAILLE)
    p = matiere('plate', '#a9b0c0', '#dde2ea', 3, rugosite=0.35)
    h = paladin_base(k, p, matiere('capeP', '#8e1f2a', '#bc3440', 3), or_(), blanche())
    soleil_or(k, (0, -0.43, 0.8), 0.19, rot=(0, 0, 0))
    soleil_or(k, (0, -0.41, 0.3), 0.13, rot=(0, 0, 0))
    heaume_croix(k, h, p, or_())
    epee(k, matiere('lame', '#c4ccd8', '#f0f4fa', 3, rugosite=0.3))
    ecu(k, (0.46, -0.48, 0.66), 0.35, 0.98, matiere('capeP', '#8e1f2a', '#bc3440', 3), or_(), -8)
    return cadre(3.7, 1.12, 112)


def paladin3():  # Lames bénies
    k = K(0.02, 0, 0, TAILLE)
    p = matiere('plate', '#a9b0c0', '#dde2ea', 3, rugosite=0.35)
    lum = lueur('benie', '#ffcf58', '#fff2b8', 1.5)
    h = paladin_base(k, p, bleu(), or_(), bleu())
    soleil_or(k, (0, -0.43, 0.8), 0.18, lum, (0, 0, 0))
    heaume_croix(k, h, p, or_())
    genoux(k, h, p)
    epee(k, lum, long=1.2)
    ecu(k, (0.46, -0.48, 0.66), 0.35, 0.98, blanche(), or_(), -8)
    halo(k, (-0.7, -0.9, 1.5), (1, 0.8, 0.4), 18)
    return cadre(3.7, 1.12, 112)


def paladin4():  # Gardiens sacrés
    k = K(0.02, 0, 0, TAILLE)
    p, lum = argent(), lueur('benie', '#ffcf58', '#fff2b8', 1.5)
    h = paladin_base(k, p, matiere('capeP', '#8e1f2a', '#bc3440', 3), or_(), large=1.2, longue=0.6)
    plastron(k, h, p, or_())
    genoux(k, h, p)
    k.plaque((0, -0.39, 0.4), [(-0.15, 0.12), (0.15, 0.12), (0.12, -0.24), (0, -0.32), (-0.12, -0.24)], 0.04, blanche())
    soleil_or(k, (0, -0.42, 0.8), 0.16, rot=(0, 0, 0))
    heaume_croix(k, h, p, or_())
    ailes_heaume(k, h, or_())
    epee(k, lum, long=1.15)
    ecu(k, (0.48, -0.5, 0.64), 0.38, 1.08, blanche(), or_(), -8)
    halo(k, (-0.7, -0.9, 1.5), (1, 0.8, 0.4), 12)
    return cadre(3.7, 1.12, 112)


def paladin5():  # Champions de lumière
    k = K(0.02, 0, 0, TAILLE)
    p, lum = matiere('plateBl', '#d2cee0', '#fbf9ff', 3, rugosite=0.3), lueur('benie', '#ffcf58', '#fff2b8', 1.6)
    h = paladin_base(k, p, matiere('capeOr', '#c08a2c', '#ecc25c', 3), or_(), large=1.2, longue=0.64)
    plastron(k, h, p, or_())
    genoux(k, h, p)
    for s in (-1, 1):
        k.baton((0.42 * s, 0, 1.08), (0.62 * s, 0.02, 1.32), 0.08, 0.006, or_(), 7)
    k.plaque((0, -0.39, 0.4), [(-0.15, 0.12), (0.15, 0.12), (0.12, -0.24), (0, -0.32), (-0.12, -0.24)], 0.04, or_())
    soleil_or(k, (0, -0.42, 0.8), 0.19, lum, (0, 0, 0))
    heaume_croix(k, h, p, or_(), lum)
    ailes_heaume(k, h, or_())
    # Le halo, derrière la tête, et ses rayons
    anneau(k, (0, 0.3, h.t + 0.2), 0.6, lum, 0.04)
    for i in range(9):
        a = R(-10 + 200 * i / 8)
        k.baton((0.68 * math.cos(a), 0.3, h.t + 0.2 + 0.68 * math.sin(a)), (0.88 * math.cos(a), 0.3, h.t + 0.2 + 0.88 * math.sin(a)), 0.075, 0.03, lum, 6)
    epee(k, lum, long=1.2)
    ecu(k, (0.48, -0.5, 0.64), 0.38, 1.08, p, or_(), -8, False)
    soleil_or(k.ici(0.48, -0.57, 0.68, R(-8)), (0, 0, 0), 0.25, lum, (0, 0, 0))
    halo(k, (0, -1.2, 1.9), (1, 0.85, 0.5), 20)
    return cadre(3.7, 1.12, 112)


# --- Prêtres ---


def pretre_base(k, robe, bande, mains=((-0.54, -0.28, 0.86), (0.36, -0.42, 0.78)), etole=None, large=1.0):
    h = Homme(k, robe=robe, habit=robe, mains=mains, large=large)
    b = matiere('brun', '#4a2f1c', '#64422a', 4)
    h.sourcils(b, -0.015)
    h.cheveux(b)
    k.tour((0, 0, 0.86), [(0.4 * large, -0.04), (0.33 * large, 0.09), (0.17, 0.2)], bande, 26)
    for s in (-1, 1):
        k.plaque((0.14 * s, -0.34 * large, 0.3), [(-0.065, 0), (0.065, 0), (0.05, 0.62), (-0.05, 0.62)], 0.05, etole or bande, (0, -9, 0))
        k.boite((0.14 * s, -0.4 * large, 0.34), (0.1, 0.03, 0.05), or_(), 0)
    return h


def calotte(k, h, mat):
    k.tour((0, 0.05, h.t + 0.24), [(0.3, 0), (0.27, 0.12), (0.12, 0.19), (0.01, 0.2)], mat, 24)
    k.boule((0, 0.05, h.t + 0.45), 0.045, or_())


def cierge(k, n=1):
    flam = matiere('feu2', '#ffc030', '#ffe070', 3, lueur=1.6)
    k.baton((-0.6, -0.3, 0), (-0.57, -0.3, 1.42), 0.034, 0.034, or_(), 8)
    k.tour((-0.57, -0.3, 1.4), [(0.05, 0), (0.15 + 0.06 * (n > 1), 0.06), (0.15 + 0.06 * (n > 1), 0.1)], or_(), 16)
    for i in range(n):
        x, hh = -0.57 + 0.15 * (i - (n - 1) / 2), 0.28 if i == n // 2 else 0.17
        k.baton((x, -0.3, 1.48), (x, -0.3, 1.48 + hh), 0.07, 0.065, matiere('cire', '#e8dfc8', '#fbf6e8', 3), 12)
        q = k.P((x, -0.3, 1.49 + hh))
        flamme(q.x, q.y, q.z, 0.08, 0.3, flam, 0.02)
    halo(k, (-0.57, -0.8, 1.8), (1, 0.75, 0.35), 20)


def pretre2():  # Chapelains
    k = K(0.06, 0, 0, TAILLE)
    robe, bande = matiere('robeP', '#c4b898', '#ece2c6', 2.6), matiere('bandeP', '#9a2f3a', '#c24a52', 3)
    h = pretre_base(k, robe, bande, ((-0.54, -0.28, 0.86), (0.3, -0.48, 0.74)))
    calotte(k, h, bande)
    cierge(k)
    b = k.ici(0.28, -0.62, 0.78, R(-6), R(48))  # le livre de prières, ouvert
    for s in (-1, 1):
        b.boite((0.16 * s, 0, 0), (0.33, 0.44, 0.04), cuir(), 0.012, (0, 0, -14 * s))
        b.boite((0.155 * s, 0, 0.045), (0.29, 0.38, 0.055), ivoire(), 0.012, (0, 0, -14 * s))
        for i in range(4):
            b.boite((0.155 * s, 0.12 - 0.08 * i, 0.085), (0.19, 0.022, 0.012), cuir(), 0, (0, 0, -14 * s))
    b.boite((0.0, -0.26, 0.05), (0.05, 0.16, 0.015), bande, 0)
    return cadre(3.5, 1.08, 108)


def pretre3():  # Prieurs
    k = K(0.06, 0, 0, TAILLE)
    robe, bande = matiere('robeB', '#4a3a34', '#70584c', 2.4), matiere('bandeV', '#3e5a4a', '#5c8068', 3)
    h = pretre_base(k, robe, bande, ((-0.54, -0.28, 0.86), (0.5, -0.4, 0.98)), or_(), 1.12)
    k.boule((0, 0.08, h.t + 0.05), (0.38, 0.34, 0.37), robe)  # le capuchon, rabattu sur la nuque
    k.tour((0, -0.02, h.t - 0.32), [(0.38, 0), (0.37, 0.12), (0.26, 0.2)], robe, 26)
    k.boule((0, -0.1, h.t - 0.02), (0.285, 0.25, 0.28), h.peau)
    h.yeux('#2c4a6e')
    k.boule((0, -0.345, h.t - 0.045), (0.045, 0.045, 0.05), h.peau)
    b = matiere('brun', '#4a2f1c', '#64422a', 4)
    h.sourcils(b, -0.015)
    h.barbe(b, 0.24, 0.2)
    k.tour((0, 0, 0.5), [(0.335, 0), (0.335, 0.07)], ivoire(), 24)  # la corde
    cierge(k, 3)
    for z in range(5):  # la chaîne, l'encensoir et sa fumée
        k.boule((0.52, -0.46, 0.94 - 0.075 * z), 0.026, or_())
    k.tour((0.52, -0.46, 0.28), [(0.02, 0), (0.12, 0.05), (0.15, 0.15), (0.13, 0.2), (0.05, 0.3), (0.01, 0.34)], or_(), 16)
    k.tour((0.52, -0.46, 0.42), [(0.155, 0), (0.155, 0.035)], lueur('braise', '#ff7a20', '#ffc060', 1.5), 16)
    f = matiere('fumee', '#a8a8b4', '#dcdce6', 3)
    for x, z, r in ((0.72, 0.5, 0.075), (0.84, 0.68, 0.1), (0.76, 0.9, 0.12), (0.9, 1.1, 0.1), (0.8, 1.3, 0.075)):
        k.boule((x, -0.44, z), (r, r * 0.8, r * 0.9), f)
    return cadre(3.5, 1.08, 108)


def pretre4():  # Hauts-prêtres
    k = K(0.06, 0, 0, TAILLE)
    robe, bande = matiere('robeBl', '#d0c8c0', '#f8f4ec', 2.6), matiere('bandeP', '#9a2f3a', '#c24a52', 3)
    h = pretre_base(k, robe, bande, ((-0.54, -0.28, 0.9), (0.5, -0.38, 0.98)), or_())
    h.cape(bande, 0.58)
    k.tour((0, 0, 0.04), [(0.445, 0), (0.435, 0.07)], or_(), 30, lambda a, i: 1 + 0.06 * math.sin(9 * a))
    k.tour((0, 0, 0.83), [(0.42, 0), (0.41, 0.045)], or_(), 26)
    b = matiere('barbeH', '#a8a4a8', '#dcd8dc', 4)
    h.barbe(b, 0.36, 0.22)
    h.sourcils(b, -0.01)
    # La mitre
    for y, r in ((-0.16, 0), (0.18, 0)):
        k.plaque((0, y, h.t + 0.2), [(-0.3, 0), (0.3, 0), (0.33, 0.3), (0, 0.72), (-0.33, 0.3)], 0.12, robe, biseau=0.03)
        k.plaque((0, y - 0.065, h.t + 0.2), [(-0.045, 0), (0.045, 0), (0.045, 0.6), (0, 0.66), (-0.045, 0.6)], 0.02, or_())
    k.tour((0, 0.01, h.t + 0.17), [(0.325, 0), (0.325, 0.1)], or_(), 26)
    soleil_or(k, (0, -0.26, h.t + 0.5), 0.12, bande, (0, 0, 0))
    # La crosse dorée
    k.courbe([(-0.6, -0.3, 0), (-0.57, -0.3, 0.8), (-0.57, -0.3, 1.62), (-0.66, -0.3, 1.94), (-0.88, -0.3, 1.96), (-0.96, -0.3, 1.76), (-0.82, -0.3, 1.64), (-0.74, -0.3, 1.76)], (0.045, 0.035), or_(), 6)
    k.boule((-0.57, -0.3, 1.5), 0.085, or_())
    l = lueur('benie', '#ffcf58', '#fff2b8', 1.5)
    k.boule((-0.8, -0.31, 1.79), 0.06, l)
    for i in range(3):  # il bénit
        k.baton((0.5 + 0.05 * (i - 1), -0.44, 1.02), (0.5 + 0.06 * (i - 1), -0.46, 1.2), 0.03, 0.024, h.peau, 7)
    halo(k, (-0.8, -0.9, 1.9), (1, 0.85, 0.5), 10)
    return cadre(3.5, 1.08, 108)


def pretre5():  # Saints guérisseurs
    k = K(0.0, 0, 0, TAILLE)
    robe, lum = matiere('robeS', '#dcd6d8', '#fffdf8', 2.6), lueur('benie', '#ffcf58', '#fff2b8', 1.6)
    h = pretre_base(k, robe, or_(), ((-0.56, -0.42, 1.02), (0.56, -0.42, 1.02)), or_())
    h.cape(matiere('capeS', '#c8b070', '#f0dc9c', 3), 0.6)
    k.tour((0, 0, 0.04), [(0.445, 0), (0.435, 0.07)], or_(), 30, lambda a, i: 1 + 0.06 * math.sin(9 * a))
    soleil_or(k, (0, -0.37, 0.84), 0.13, lum, (0, 0, 0))
    b = matiere('barbeH', '#a8a4a8', '#dcd8dc', 4)
    h.cheveux(b, True)
    h.sourcils(b, -0.02)
    anneau(k, (0, 0.04, h.t + 0.56), 0.33, lum, 0.045, 28, 0.9)  # l'auréole
    for s in (-1, 1):  # les mains lumineuses
        k.boule((0.57 * s, -0.46, 1.08), 0.14, lum)
        for i in range(6):
            a = TAU * i / 6 + 0.3
            k.baton((0.57 * s + 0.19 * math.cos(a), -0.47, 1.08 + 0.19 * math.sin(a)), (0.57 * s + 0.3 * math.cos(a), -0.47, 1.08 + 0.3 * math.sin(a)), 0.05, 0.022, lum, 5)
        for x, z in ((0.5, 1.5), (0.68, 1.66)):  # des croix de soin qui montent
            k.boite((x * s * (1.12 if s > 0 else 1), -0.42, z), (0.2, 0.04, 0.075), lum, 0.01)
            k.boite((x * s * (1.12 if s > 0 else 1), -0.42, z - 0.0625), (0.075, 0.04, 0.2), lum, 0.01)
    halo(k, (0, -1.3, 1.2), (1, 0.88, 0.6), 22)
    return cadre(3.5, 1.08, 108)


# --- Arbalétriers nains ---


def nain_base(k, habit, manches, barbe, mains, plate, bord, long=0.4, **kw):
    h = Homme(k, 'nain', habit=habit, manches=manches, mains=mains, **kw)
    b = matiere('barbe' + barbe[0], *barbe, 4)
    h.barbe(b, long, 0.28, True)
    h.sourcils(b)
    k.tour((0, 0, 0.72), [(0.44, -0.05), (0.38, 0.08), (0.2, 0.18)], plate, 24)
    if bord:
        k.tour((0, 0, 0.66), [(0.45, 0), (0.44, 0.045)], bord, 24)
    return h


def arbalete(k, fut, arc_, trait, corde=None, arcs=1, large=0.56, pointe=None):
    a = k.ici(-0.02, -0.56, 0.7, R(-62), 0, R(-4))
    a.boite((0.05, 0, -0.05), (1.0, 0.14, 0.14), fut, 0.03)
    a.boite((-0.3, 0, -0.12), (0.3, 0.12, 0.17), fut, 0.03)
    for i in range(arcs):
        d, e = -0.3 * i, 1 - 0.16 * i
        a.courbe([(0.3 + d, -large * e, 0.05), (0.46 + d, -large * 0.57 * e, 0.05), (0.52 + d, 0, 0.05), (0.46 + d, large * 0.57 * e, 0.05), (0.3 + d, large * e, 0.05)], (0.046, 0.046), arc_, 4)
        for s in (-1, 1):
            a.baton((0.3 + d, large * e * s, 0.05), (-0.05 + d, 0, 0.09), 0.014, 0.014, corde or ivoire(), 5)
    n = len(bpy.context.scene.objects)
    a.baton((-0.05, 0, 0.12), (0.72, 0, 0.12), 0.03, 0.03, trait, 6)
    a.baton((0.7, 0, 0.12), (0.9, 0, 0.12), 0.075, 0.004, pointe or acier(), 4)
    T.SUIVI['trait'] = (a, list(bpy.context.scene.objects)[n:])
    a.tour((-0.22, 0.09, 0.02), [(0.11, 0), (0.11, 0.05)], or_(), 10, rot=(0, -90, 0), lisse=False)
    return a


MAINS_ARB = ((-0.18, -0.52, 0.66), (0.24, -0.44, 0.6))


def cornes(k, h, mat, haut=0.46):
    for s in (-1, 1):
        k.courbe([(0.3 * s, 0, h.t + 0.16), (0.52 * s, 0, h.t + 0.2), (0.58 * s, -0.04, h.t + haut)], (0.08, 0.008), mat, 4)


def arbaletrier2():  # Arbalètes de forge
    k = K(0.02, 0, 0, TAILLE)
    tablier = matiere('tablierF', '#3a2a22', '#5a4438', 3)
    h = nain_base(k, matiere('habitN2', '#6a3028', '#984a3c', 3), matiere('mailles', '#6a7080', '#8d94a4', 5), ('#a84c1c', '#d47030'), MAINS_ARB, acier(), None)
    k.plaque((0, -0.4, 0.42), [(-0.24, 0), (0.24, 0), (0.26, -0.3), (-0.26, -0.3)], 0.05, tablier)
    casque(h, fer_noir(), nasal=False, bord='or')
    for s in (-1, 1):  # des lunettes de forge, relevées sur le casque
        k.baton((0.13 * s, -0.27, h.t + 0.26), (0.13 * s, -0.36, h.t + 0.24), 0.1, 0.1, or_(), 14)
        k.baton((0.13 * s, -0.35, h.t + 0.24), (0.13 * s, -0.375, h.t + 0.235), 0.07, 0.07, lueur('verre', '#e87820', '#ffb850', 0.7), 14)
    arbalete(k, bois(), fer_noir(), matiere('fleche', '#a88a5c', '#c8aa78', 4), arcs=2, large=0.66)
    carquois(k, 0.3, 0.2, 0.42, '#d8a030')
    return cadre(3.1, 0.9, 102)


def arbaletrier3():  # Tireurs runiques
    k = K(0.02, 0, 0, TAILLE)
    l = lueur('rune', '#38b8ff', '#90e4ff', 1.5)
    h = nain_base(k, matiere('habitN3', '#2f3c5c', '#4a5c86', 3), poli(), ('#5c3a26', '#80563a'), MAINS_ARB, poli(), or_())
    casque(h, poli(), nasal=False, bord='or')
    rune(k, (0, -0.34, h.t + 0.13), 0.2, l, 2, 0.028)
    cornes(k, h, or_(), 0.42)
    a = arbalete(k, matiere('pierreB', '#4a5068', '#6c7490', 2), or_(), l, pointe=l)
    for x in (-0.35, 0.1, 0.35):
        a.boule((x, -0.08, -0.04), 0.04, l)
    carquois(k, 0.3, 0.2, 0.42, '#48b8ff')
    for i in range(3):  # des carreaux qui luisent
        k.boule((0.42 + 0.06 * i, 0.23, 1.2), (0.045, 0.04, 0.1), l)
    halo(k, (0.3, -1.1, 0.8), (0.4, 0.8, 1), 12)
    return cadre(3.1, 0.9, 102)


def arbaletrier4():  # Balistiers
    k = K(0.02, 0, 0, TAILLE)
    fer = fer_noir()
    h = nain_base(k, poli(), poli(), ('#a84c1c', '#d47030'), ((-0.34, -0.48, 0.62), (0.34, -0.48, 0.62)), poli(), or_(), 0.44, large=1.08)
    epaules(k, h, poli(), 0.2, or_())
    casque(h, poli(), nasal=True, bord='or')
    # La petite baliste, sur son dos : les bras dépassent de part et d'autre, le carreau pointe vers le ciel
    k.boite((0, 0.4, 1.0), (0.2, 0.18, 1.1), bois(), 0.03)
    k.boite((0, 0.38, 1.5), (0.5, 0.26, 0.2), fer, 0.03)
    for s in (-1, 1):
        k.boite((0.2 * s, 0.34, 1.5), (0.07, 0.28, 0.26), or_(), 0.015)
        k.courbe([(0.22 * s, 0.38, 1.52), (0.58 * s, 0.38, 1.58), (0.94 * s, 0.38, 1.34)], (0.085, 0.045), fer, 5)
        k.baton((0.92 * s, 0.38, 1.36), (0, 0.3, 1.1), 0.018, 0.018, ivoire(), 5)
    k.baton((0, 0.3, 1.1), (0, 0.3, 1.86), 0.05, 0.05, matiere('fleche', '#a88a5c', '#c8aa78', 4), 8)
    k.baton((0, 0.3, 1.84), (0, 0.3, 2.16), 0.13, 0.005, acier(), 4)
    # Un gros carreau, tenu à deux mains
    n = len(bpy.context.scene.objects)
    k.baton((-0.66, -0.56, 0.52), (0.5, -0.56, 0.72), 0.05, 0.05, matiere('fleche', '#a88a5c', '#c8aa78', 4), 8)
    k.baton((0.48, -0.56, 0.716), (0.78, -0.56, 0.768), 0.12, 0.005, acier(), 4)
    for s in (-1, 1):
        k.plume((-0.6, -0.57, 0.53), (-0.7, 0, 0.5 * s), 0.24, 0.12, matiere('rouge', '#8e1f1f', '#c03428', 3))
    T.SUIVI['trait'] = (k, list(bpy.context.scene.objects)[n:])
    return cadre(3.1, 0.9, 102)


def arbaletrier5():  # Foudres de la montagne
    k = K(0.02, 0, 0, TAILLE)
    a_, l = matiere('tonnerre', '#2c3352', '#56628e', 3, rugosite=0.35), lueur('foudre', '#2f8cff', '#9cd8ff', 1.3)
    h = nain_base(k, a_, a_, ('#b8bac4', '#e4e6ec'), MAINS_ARB, a_, or_(), 0.46, jambes=a_, bottes=a_, large=1.06, yeux='#48b0ff')
    epaules(k, h, a_, 0.2, or_())
    casque(h, a_, nasal=False, bord='or')
    cornes(k, h, l, 0.56)
    soleil_or(k, (0, -0.35, h.t + 0.2), 0.11, l, (0, 0, 0))
    a = arbalete(k, a_, or_(), l, l, 1, 0.68, l)
    for s in (-1, 1):
        a.boule((0.3, 0.68 * s, 0.05), 0.075, l)
    for p, q in (((-0.3, -0.66, 0.66), (-0.82, -0.6, 1.02)), ((0.34, -0.9, 0.56), (0.9, -0.84, 0.86)), ((0.3, -0.9, 0.46), (0.74, -0.94, 0.16)), ((-0.4, -0.66, 0.5), (-0.84, -0.66, 0.22))):
        eclair(k, p, q, l, 0.045, 0.08, 4)
    halo(k, (0.1, -1.2, 0.8), (0.45, 0.75, 1), 20)
    return cadre(3.1, 0.9, 102)


# --- Runistes ---


def marteau(k, tete, x=-0.6, manche=None, e=1.0):
    k.baton((x, -0.34, 0.3), (x, -0.3, 1.02), 0.04, 0.04, manche or bois(), 8)
    k.boite((x, -0.3, 1.1), (0.4 * e, 0.22 * e, 0.22 * e), tete, 0.03)
    k.boite((x, -0.3, 1.1), (0.1 * e, 0.24 * e, 0.24 * e), or_(), 0.015)


def stele(k, l, i=0, x=0.42):
    s = k.ici(x, -0.52, 0.42, R(-10))
    s.plaque((0, 0, 0), [(-0.23, 0), (0.23, 0), (0.25, 0.42), (0.12, 0.58), (-0.12, 0.58), (-0.25, 0.42)], 0.11, matiere('gol1', '#6f7078', '#92939a', 1.8), biseau=0.025)
    rune(s, (0, -0.07, 0.1), 0.36, l, i, 0.03)


def runiste_base(k, robe, col, barbe, mains=((-0.6, -0.26, 0.66), (0.42, -0.42, 0.62)), long=0.62, bonnet=True):
    h = Homme(k, 'nain', robe=robe, habit=robe, mains=mains)
    b = matiere('barbe' + barbe[0], *barbe, 4)
    h.barbe(b, long, 0.3, True)
    h.sourcils(b, 0.0)
    k.tour((0, 0, 0.72), [(0.46, -0.06), (0.38, 0.08), (0.2, 0.18)], col, 26, lambda a, i: 1 + (0.09 * math.sin(11 * a) if i == 0 else 0))
    if bonnet:
        k.boule((0, 0.05, h.t + 0.1), (0.33, 0.32, 0.27), robe)
        k.tour((0, 0, h.t + 0.1), [(0.335, 0), (0.335, 0.08)], or_(), 24)
    return h


BRUN, BLANC = ('#5c3a26', '#80563a'), ('#c4c6ce', '#f2f4f8')


def fourrure():
    return matiere('fourrure', '#7a6248', '#a08464', 5)


def runiste2():  # Graveurs de runes
    k = K(0.04, 0, 0, TAILLE)
    l = lueur('rune', '#38b8ff', '#90e4ff', 1.4)
    h = runiste_base(k, matiere('robeR2', '#5c3c34', '#84584a', 2.6), fourrure(), BRUN)
    k.boite((0, -0.35, h.t + 0.08), (0.11, 0.04, 0.13), l, 0.02)
    marteau(k, acier())
    # Le burin, posé sur la stèle
    stele(k, l, 0)
    k.baton((0.36, -0.68, 0.86), (0.4, -0.62, 1.1), 0.05, 0.055, bois(), 8)
    k.baton((0.3, -0.72, 0.66), (0.36, -0.68, 0.88), 0.008, 0.045, acier(), 6)
    halo(k, (0.42, -0.95, 0.75), (0.35, 0.8, 1), 7)
    return cadre(3.2, 0.92, 104)


def runiste3():  # Maîtres des runes
    k = K(0.04, 0, 0, TAILLE)
    l = lueur('rune', '#38b8ff', '#90e4ff', 1.6)
    h = runiste_base(k, matiere('robeR3', '#3f3a5c', '#5e5684', 2.6), fourrure(), BRUN, ((-0.6, -0.26, 0.66), (0.56, -0.3, 0.72)), 0.36)
    k.boite((0, -0.35, h.t + 0.08), (0.11, 0.04, 0.13), l, 0.02)
    t = matiere('tablierR', '#4a3424', '#6c4e38', 3)
    k.plaque((0, -0.48, 0.05), [(-0.3, 0), (0.3, 0), (0.26, 0.52), (-0.26, 0.52)], 0.05, t, (0, -12, 0), 0.01)
    for i, (x, z) in enumerate(((-0.17, 0.31), (0.0, 0.31), (0.17, 0.31), (-0.17, 0.09), (0.0, 0.09), (0.17, 0.09))):
        rune(k, (x, -0.545 + 0.21 * (z + 0.06), z), 0.16, l, i, 0.021)
    marteau(k, matiere('gol1', '#6f7078', '#92939a', 1.8), e=1.15)
    rune(k, (-0.75, -0.44, 1.08), 0.14, l, 2, 0.02)
    k.boule((0.58, -0.38, 0.84), 0.11, matiere('gol1', '#6f7078', '#92939a', 1.8))
    rune(k, (0.58, -0.5, 0.77), 0.14, l, 1, 0.02)
    halo(k, (0, -1.1, 0.4), (0.35, 0.8, 1), 12)
    return cadre(3.2, 0.92, 104)


def runiste4():  # Sages des profondeurs
    k = K(0.04, 0, 0, TAILLE)
    l, cri = lueur('rune', '#38b8ff', '#90e4ff', 1.6), lueur('cristal', '#20d0c0', '#a0fff0', 1.5)
    h = runiste_base(k, matiere('robeR4', '#1f4a50', '#35707a', 2.6), fourrure(), BLANC, ((-0.58, -0.3, 0.84), (0.5, -0.42, 0.9)), 0.68)
    h.cape(matiere('capeR4', '#3a2a4c', '#5a446e', 3), 0.5)
    k.boite((0, -0.35, h.t + 0.1), (0.14, 0.05, 0.16), cri, 0.03, (0, 0, 45))
    # Le bâton de pierre
    k.baton((-0.62, -0.32, 0), (-0.58, -0.32, 1.3), 0.045, 0.05, bois(), 8)
    k.boite((-0.58, -0.32, 1.42), (0.28, 0.2, 0.3), matiere('gol1', '#6f7078', '#92939a', 1.8), 0.04)
    rune(k, (-0.58, -0.44, 1.37), 0.2, l, 3, 0.028)
    # La lanterne de cristal
    k.courbe([(0.4, -0.5, 0.74), (0.51, -0.5, 0.92), (0.62, -0.5, 0.74)], (0.02, 0.02), or_(), 5)
    k.tour((0.51, -0.5, 0.3), [(0.14, 0), (0.15, 0.05)], or_(), 14)
    k.tour((0.51, -0.5, 0.68), [(0.16, 0), (0.12, 0.06), (0.02, 0.12)], or_(), 14)
    k.baton((0.51, -0.5, 0.5), (0.51, -0.5, 0.7), 0.11, 0.03, cri, 6)
    k.baton((0.51, -0.5, 0.5), (0.51, -0.5, 0.34), 0.11, 0.03, cri, 6)
    halo(k, (0.55, -0.95, 0.55), (0.3, 1, 0.9), 14)
    return cadre(3.2, 0.92, 104)


def runiste5():  # Anciens des runes
    k = K(0.0, 0, 0, TAILLE)
    l = lueur('rune', '#38b8ff', '#a8ecff', 1.7)
    robe = matiere('robeR5', '#22264a', '#3c4478', 2.6)
    h = runiste_base(k, robe, or_(), BLANC, ((-0.56, -0.4, 0.9), (0.56, -0.4, 0.9)), 0.72, False)
    h.cape(matiere('capeR5', '#6a4a1c', '#a07a34', 3), 0.54)
    k.boule((0, 0.05, h.t + 0.1), (0.33, 0.32, 0.27), robe)
    k.tour((0, 0, h.t + 0.1), [(0.34, 0), (0.34, 0.1)], or_(), 24)
    for i in range(7):  # la couronne
        a = R(-90 + 30 * i)
        k.boite((0.33 * math.sin(a), -0.33 * math.cos(a), h.t + 0.26), (0.09, 0.05, 0.16), or_(), 0.012, (math.degrees(a), 0, 0))
    k.boule((0, -0.36, h.t + 0.16), 0.06, l)
    rune(k, (0, -0.5, 0.06), 0.22, l, 2, 0.026)
    pierre = matiere('gol1', '#6f7078', '#92939a', 1.8)
    for i in range(7):  # les pierres gravées, en arc autour d'eux
        a = R(-18 + 216 * i / 6)
        x, z = 0.86 * math.cos(a), 1.06 + 0.86 * math.sin(a)
        k.plaque((x, -0.2, z - 0.15), [(-0.12, 0), (0.12, 0), (0.13, 0.2), (0.06, 0.31), (-0.06, 0.31), (-0.13, 0.2)], 0.07, pierre, biseau=0.015)
        rune(k, (x, -0.255, z - 0.1), 0.2, l, i, 0.024)
    for s in (-1, 1):
        k.boule((0.58 * s, -0.46, 0.97), 0.07, l)
    halo(k, (0, -1.2, 1.1), (0.35, 0.8, 1), 20)
    return cadre(3.2, 0.92, 104)


# --- Chevaucheurs de loups ---


def rouge():
    return matiere('rouge', '#8e1f1f', '#c03428', 3)


def monte_loup(poil, clair, echine, tapis, e=1.08, hurle=0, oeil=None, x=-0.04):
    k = K(x, 0.05, -34, e)
    T.grand_loup(k, matiere('pel' + poil[0], *poil, 4), matiere('pel' + clair[0], *clair, 4), matiere('pel' + echine[0], *echine, 4), hurle, oeil)
    k.boule((-0.1, 0, 1.12), (0.34, 0.33, 0.13), tapis)
    return k


def jambe_orc(k, mat, botte):
    for s in (-1, 1):
        k.tube([(-0.04, 0.22 * s, 1.18), (0.12, 0.39 * s, 0.96), (0.04, 0.42 * s, 0.62)], (0.15, 0.1), mat)
        k.boule((0.1, 0.43 * s, 0.57), (0.17, 0.1, 0.085), botte)


def orc_selle(k, habit, mains=((-0.62, -0.14, 1.12), (0.34, -0.42, 0.72)), crin=True, ep=None, z=0.72, **kw):
    p = matiere('peau_orc', *T.PEAUX['orc'], 3)
    c, h = T.en_selle(k, z, race='orc', habit=habit, manches=p, mains=mains, yeux='#a02a1a', **kw)
    h.sourcils(p, 0.045)
    for i in range(5 if crin else 0):
        c.baton((0, -0.12 + 0.1 * i, h.t + 0.24), (0, -0.1 + 0.16 * i, h.t + 0.56 - 0.05 * i), 0.09, 0.015, noir(), 7)
    for s in (-1, 1):
        c.boule((0.36 * s, 0, 0.98), (0.19, 0.19, 0.14), ep or acier())
        c.baton((0.4 * s, 0, 1.06), (0.5 * s, 0, 1.3), 0.06, 0.006, ivoire(), 7)
    h.ceinture(rouge())
    return c, h


def hache(c, fer, manche=None, e=1.0):
    a = c.ici(-0.64, -0.18, 1.12, 0, 0, R(-16))
    a.baton((0, 0, -0.4), (0, 0, 0.72), 0.04, 0.04, manche or bois(), 8)
    for s in (-1, 1):
        a.plaque((0, 0.03, 0.56), [(0.02 * s, -0.09), (0.02 * s, 0.09), (0.3 * s * e, 0.24 * e), (0.37 * s * e, 0.0), (0.3 * s * e, -0.24 * e)][:: s], 0.06, fer, biseau=0.015)
    return a


def peintures(c, h, mat):
    """Des traits de guerre, sur les joues et le front."""
    for s in (-1, 1):
        for i in range(2):
            c.baton((0.1 * s, -0.315 + 0.01 * i, h.t - 0.045 - 0.065 * i), (0.25 * s, -0.235, h.t - 0.07 - 0.065 * i), 0.024, 0.018, mat, 6)
    c.baton((0, -0.3, h.t + 0.1), (0, -0.2, h.t + 0.24), 0.03, 0.03, mat, 6)


def chevaucheur2():  # Chevaucheurs sauvages
    k = monte_loup(('#1a1a22', '#343644'), ('#3c3c48', '#5c5e6c'), ('#0c0c12', '#1e1e28'), matiere('pagneO', '#8a5a34', '#b07c4c', 3))
    peint = matiere('peint', '#d8302a', '#ff5040', 3)
    for s in (-1, 1):  # des traits de guerre sur les flancs du loup, et une main
        for i in range(3):
            k.tube([(-0.36 - 0.13 * i, 0.27 * s, 1.1), (-0.4 - 0.13 * i, 0.335 * s, 0.94), (-0.36 - 0.13 * i, 0.3 * s, 0.76)], (0.03, 0.025), peint, 6)
        k.baton((0.98, 0.2 * s, 1.12), (0.74, 0.3 * s, 1.06), 0.03, 0.025, peint, 6)
    jambe_orc(k, matiere('peau_orc', *T.PEAUX['orc'], 3), cuir())
    c, h = orc_selle(k, matiere('peau_orc', *T.PEAUX['orc'], 3), ep=matiere('fourrure', '#7a6248', '#a08464', 5))
    peintures(c, h, peint)
    for s in (-1, 1):
        c.baton((0.06 * s, -0.33, 0.72), (0.24 * s, -0.25, 0.86), 0.028, 0.02, peint, 6)
    hache(c, acier())
    return cadre(4.4, 1.32, 130)


def chevaucheur3():  # Hurleurs
    k = monte_loup(('#5c4a3c', '#846c58'), ('#a89880', '#cbbca2'), ('#33281f', '#4e4034'), rouge(), hurle=52)
    jambe_orc(k, cuir(), noir())
    c, h = orc_selle(k, cuir(), ((-0.5, -0.2, 0.74), (0.12, -0.6, 1.1)))
    # La corne de guerre, à ses lèvres
    c.courbe([(0.03, -0.38, 1.13), (0.1, -0.6, 1.08), (0.3, -0.8, 1.12), (0.52, -0.9, 1.36)], [0.035, 0.17], ivoire(), 5)
    c.boule((0.535, -0.905, 1.38), (0.15, 0.13, 0.06), noir(), ry=30)
    c.tour((0.2, -0.71, 1.02), [(0.1, 0), (0.1, 0.06)], or_(), 14, rot=(40, 0, 50))
    # L'étendard des Hurleurs, dans le dos
    c.baton((-0.3, 0.3, 0.4), (-0.36, 0.34, 1.72), 0.035, 0.035, bois(), 8)
    c.nappe([(-0.37, 0.33, 1.68), (-0.36, 0.33, 1.22), (-0.62, 0.36, 1.3), (-0.86, 0.38, 1.2), (-0.72, 0.38, 1.44), (-0.88, 0.38, 1.66)], [(0, 1, 2, 3, 4, 5)], rouge(), 0.03)
    return cadre(4.4, 1.32, 130)


def chevaucheur4():  # Fléaux des plaines
    k = monte_loup(('#3f3a40', '#5e5860'), ('#6a6058', '#8c8278'), ('#2a262c', '#3e3a42'), rouge(), x=0.02, oeil=lueur('oeilR', '#ff3a20', '#ff8a50', 1.2))
    fer, clous = fer_noir(), acier()
    k.boule((-0.47, 0, 0.92), (0.38, 0.36, 0.33), fer)  # la croupe, le poitrail et le front cuirassés
    k.boule((0.42, 0, 0.94), (0.38, 0.38, 0.37), fer)
    for x in (-0.3, 0.24):
        k.tour((x, 0, 0.93), [(0.38, 0), (0.38, 0.05)], rouge(), 24, rot=(0, 0, 90))
    k.boule((0.86, 0, 1.2), (0.27, 0.25, 0.22), fer)
    k.baton((1.0, 0, 1.2), (1.28, 0, 1.13), 0.15, 0.09, fer, 10)
    for s in (-1, 1):
        k.oeil((1.05, 0.15 * s, 1.24), 0.065, lueur('oeilR', '#ff3a20', '#ff8a50', 1.2), (1, 0.4 * s, 0))
        for x, z in ((-0.62, 1.1), (-0.42, 1.18), (0.4, 1.2), (0.62, 1.08)):
            k.baton((x, 0.2 * s, z), (x - 0.06, 0.32 * s, z + 0.2), 0.06, 0.005, clous, 7)
    k.baton((0.9, 0, 1.36), (0.98, 0, 1.64), 0.07, 0.005, clous, 7)
    jambe_orc(k, fer, fer)
    c, h = orc_selle(k, fer, crin=False, ep=fer)
    plastron(c, h, fer, rouge())
    casque(h, fer, nasal=True)
    for i in range(5):
        c.baton((0, -0.12 + 0.1 * i, h.t + 0.3), (0, -0.1 + 0.16 * i, h.t + 0.6 - 0.05 * i), 0.085, 0.015, rouge(), 7)
    hache(c, fer, e=1.08)
    return cadre(4.4, 1.32, 130)


def chevaucheur5():  # Rois-loups
    l = lueur('givre', '#48b8ff', '#b8ecff', 1.3)
    k = monte_loup(('#b8bcc8', '#eceef6'), ('#d8dae4', '#ffffff'), ('#8890a4', '#b4bccc'), matiere('royal', '#4a1c5c', '#74348c', 3), 1.17, oeil=l, x=0.06)
    k.tour((0.5, 0, 0.96), [(0.42, 0), (0.42, 0.08)], or_(), 24, rot=(0, 0, 90))
    for a in range(5):  # le collier de crocs
        an = R(-60 + 30 * a)
        k.baton((0.6, 0.4 * math.sin(an), 0.96 - 0.4 * math.cos(an)), (0.68, 0.47 * math.sin(an), 0.9 - 0.52 * math.cos(an)), 0.05, 0.005, ivoire(), 6)
    jambe_orc(k, cuir(), noir())
    c, h = orc_selle(k, cuir(), crin=False, ep=ivoire(), z=0.7)
    h.cape(matiere('royal', '#4a1c5c', '#74348c', 3), 0.6, 0.3)
    c.tour((0, 0, 0.88), [(0.4, -0.04), (0.34, 0.1), (0.2, 0.2)], matiere('hermine', '#d4ccc0', '#f8f4ec', 5), 24, lambda a, i: 1 + (0.1 * math.sin(10 * a) if i == 0 else 0))
    c.boule((0, 0.05, h.t + 0.1), (0.31, 0.3, 0.27), noir())
    c.tour((0, 0, h.t + 0.13), [(0.335, 0), (0.335, 0.1)], ivoire(), 24)  # la couronne d'os
    for i in range(9):
        a = TAU * i / 9
        q = (0.33 * math.sin(a), -0.33 * math.cos(a))
        c.baton((q[0], q[1], h.t + 0.2), (q[0] * 1.3, q[1] * 1.3, h.t + (0.56 if i % 2 == 0 else 0.42)), 0.06, 0.006, ivoire(), 7)
    c.boule((0, -0.35, h.t + 0.18), 0.05, l)
    hache(c, l, ivoire())
    halo(k, (1.2, -0.6, 1.4), (0.6, 0.85, 1), 10)
    return cadre(4.4, 1.32, 130)


# --- Chamans ---


def chaman_base(k, pagne, mains=((-0.62, -0.28, 0.86), (0.46, -0.42, 0.68)), crane=True, baton_=True, yeux='#a06a1a'):
    p = matiere('peau_orc', *T.PEAUX['orc'], 3)
    os_ = ivoire()
    h = Homme(k, 'orc', habit=pagne, manches=p, robe=pagne, mains=mains, yeux=yeux)
    h.sourcils(p, 0.02)
    k.tour((0, 0, 0.84), [(0.47, -0.05), (0.37, 0.1), (0.19, 0.22)], fourrure(), 26, lambda a, i: 1 + (0.13 * math.sin(10 * a) if i == 0 else 0))
    for i in range(5):
        a = R(-44 + 22 * i)
        k.baton((0.36 * math.sin(a), -0.35 * math.cos(a) - 0.03, 0.86), (0.38 * math.sin(a), -0.39 * math.cos(a) - 0.03, 0.66), 0.04, 0.008, os_, 7)
    t = h.t
    if crane:
        k.boule((0, 0.02, t + 0.2), (0.31, 0.31, 0.2), os_)
        k.baton((0, -0.2, t + 0.24), (0, -0.44, t + 0.14), 0.16, 0.09, os_, 10)
        for s in (-1, 1):
            k.boule((0.1 * s, -0.3, t + 0.27), (0.055, 0.04, 0.05), noir())
            k.courbe([(0.24 * s, 0, t + 0.28), (0.5 * s, -0.02, t + 0.34), (0.6 * s, -0.08, t + 0.62)], (0.1, 0.01), os_, 4)
    if baton_:
        k.baton((-0.68, -0.3, 0), (-0.64, -0.3, 1.55), 0.045, 0.045, bois(), 8)
        k.courbe([(-0.64, -0.3, 1.5), (-0.84, -0.3, 1.66), (-0.74, -0.3, 1.9), (-0.52, -0.3, 1.86), (-0.46, -0.3, 1.68)], (0.05, 0.03), bois(), 5)
        for x, z in ((-0.8, 1.56), (-0.63, 1.7), (-0.46, 1.56)):
            k.boule((x, -0.32, z), 0.075, or_())
    return h


def chaman_orc2():  # Diseurs d'os
    k = K(0.06, 0, 0, TAILLE_ORC)
    h = chaman_base(k, matiere('pagneO2', '#6a4a5c', '#94687e', 3), ((-0.62, -0.28, 0.86), (0.46, -0.46, 0.8)))
    o = ivoire()
    for i, (x, z, r) in enumerate(((0.3, 1.08, 20), (0.5, 1.22, -35), (0.7, 1.06, 60), (0.56, 0.98, -10), (0.4, 1.38, 80), (0.68, 1.4, 25))):  # les osselets lancés au-dessus de la paume
        d = Vector((math.cos(R(r)), 0, math.sin(R(r)))) * 0.085
        q = Vector((x, -0.48, z))
        k.baton(q - d, q + d, 0.03, 0.03, o, 7)
        for s in (-1, 1):
            k.boule(tuple(q + d * s), 0.046, o)
    k.boule((-0.66, -0.36, 1.22), (0.11, 0.1, 0.12), o)  # un petit crâne au bâton
    for s in (-1, 1):
        k.boule((-0.66 + 0.04 * s, -0.45, 1.24), (0.028, 0.02, 0.032), noir())
    return cadre(3.6, 1.1, 114)


def chaman_orc3():  # Voix des ancêtres
    k = K(0.0, 0, 0, TAILLE_ORC)
    h = chaman_base(k, matiere('pagneO3', '#2c4c50', '#44727a', 3), yeux='#40e0c8')
    e, o = lueur('esprit', '#38c8b0', '#a0ffe8', 0.75), matiere('creux', '#0c3c3c', '#145050', 3)
    k.boule((0.47, -0.45, 0.76), 0.09, e)
    for x, y, z, r, s in ((0.74, -0.1, 1.5, 0.19, 1), (-0.18, 0.42, 2.05, 0.18, -1), (0.72, -0.4, 0.98, 0.14, 1)):  # les esprits : une tête, et une traîne qui s'effile
        k.boule((x, y, z), (r, r * 0.8, r * 1.05), e)
        k.courbe([(x, y, z - r * 0.5), (x + 0.1 * s, y, z - r * 1.6), (x - 0.02 * s, y, z - r * 2.3), (x + 0.14 * s, y, z - r * 3.1)], (r * 0.8, 0.01), e, 4)
        for d in (-1, 1):
            k.boule((x + 0.4 * r * d, y - r * 0.72, z + 0.05 * r), (r * 0.2, r * 0.15, r * 0.28), o)
        k.boule((x, y - r * 0.75, z - 0.45 * r), (r * 0.16, r * 0.15, r * 0.25), o)
    halo(k, (0.5, -1, 1.3), (0.4, 1, 0.85), 14)
    return cadre(3.6, 1.1, 114)


def chaman_orc4():  # Chamans du sang
    k = K(0.06, 0, 0, TAILLE_ORC)
    h = chaman_base(k, matiere('pagneS', '#5a1c1c', '#8a2e2a', 3), ((-0.56, -0.42, 1.0), (0.28, -0.62, 0.78)), baton_=False)
    peint = matiere('peint', '#d8302a', '#ff5040', 3)
    for s in (-1, 1):
        for i in range(2):
            k.baton((0.09 * s, -0.33, h.t - 0.04 - 0.07 * i), (0.26 * s, -0.24, h.t - 0.07 - 0.07 * i), 0.03, 0.022, peint, 6)
        k.tour((0.5 * s, -0.15, 0.9), [(0.1, 0), (0.1, 0.05)], peint, 12)
    # Le tambour, et sa mailloche
    t = k.ici(0.3, -0.62, 0.5, R(8), R(-32))
    t.tour((0, 0, -0.16), [(0.27, 0), (0.33, 0.1), (0.33, 0.24), (0.3, 0.32)], bois(), 22)
    t.tour((0, 0, 0.15), [(0.31, 0), (0.3, 0.025), (0.01, 0.03)], ivoire(), 22)
    for z in (-0.14, 0.1):
        t.tour((0, 0, z), [(0.335, 0), (0.335, 0.05)], peint, 22)
    for i in range(8):
        a = TAU * i / 8
        t.baton((0.34 * math.cos(a), 0.34 * math.sin(a), 0.1), (0.3 * math.cos(a + 0.39), 0.3 * math.sin(a + 0.39), -0.12), 0.014, 0.014, ivoire(), 5)
    k.baton((-0.56, -0.48, 1.0), (-0.2, -0.66, 1.34), 0.036, 0.036, bois(), 8)
    k.boule((-0.17, -0.67, 1.37), 0.11, peint)
    k.baton((-0.56, -0.46, 1.0), (-0.72, -0.4, 0.86), 0.036, 0.036, bois(), 8)
    return cadre(3.6, 1.1, 114)


def chaman_orc5():  # Grands chamans
    k = K(0.02, 0, 0, TAILLE_ORC)
    h = chaman_base(k, matiere('pagneG', '#8a5a34', '#b07c4c', 3), crane=False, baton_=False)
    l, turq, creme = lueur('esprit', '#38c8b0', '#a0ffe8', 1.2), matiere('turq', '#1c7c80', '#34aaa8', 3), matiere('creme', '#d8ccb0', '#f8f0dc', 3)
    t = h.t
    for n, (r, y, l_, cols) in enumerate(((0.3, 0.22, 0.66, (rouge(), creme)), (0.28, 0.12, 0.46, (turq, or_())))):  # l'immense coiffe de plumes, en deux rangs
        for i in range(13 if n == 0 else 11):
            a = R(-112 + 224 * i / (12 if n == 0 else 10))
            k.plume((r * math.sin(a), y, t + 0.08 + r * math.cos(a)), (math.sin(a), 0.1, math.cos(a)), l_, 0.17, cols[i % 2])
    k.boule((0, 0.04, t + 0.08), (0.32, 0.3, 0.27), noir())
    k.tour((0, 0, t + 0.12), [(0.335, 0), (0.335, 0.12)], or_(), 24)
    for i in range(5):
        a = R(-60 + 30 * i)
        k.boule((0.345 * math.sin(a), -0.345 * math.cos(a), t + 0.18), 0.05, l if i % 2 == 0 else rouge())
    # Le totem : trois têtes sculptées
    b, cl = bois(), matiere('boisC', '#9a6a3a', '#c08c54', 3)
    k.baton((-0.72, -0.34, 0), (-0.72, -0.34, 0.5), 0.07, 0.07, b, 10)
    for i, (z, m) in enumerate(((0.58, turq), (0.98, rouge()), (1.38, cl))):
        k.boite((-0.72, -0.34, z), (0.34, 0.3, 0.36), m, 0.05)
        for s in (-1, 1):
            k.boule((-0.72 + 0.085 * s, -0.5, z + 0.07), (0.055, 0.03, 0.055), l if i == 2 else creme)
        k.boite((-0.72, -0.5, z - 0.09), (0.2, 0.04, 0.07), noir(), 0.01)
    k.baton((-0.72, -0.4, 1.3), (-0.72, -0.62, 1.24), 0.07, 0.02, or_(), 7)
    k.boule((0.48, -0.46, 0.78), 0.11, l)
    halo(k, (0.3, -1.1, 1.3), (0.4, 1, 0.85), 10)
    return cadre(3.6, 1.1, 114)


# --- Druides ---


def feuille():
    return matiere('feuille', '#6fae3c', '#9cd45a', 3)


def vie():
    return lueur('vie', '#7dff8a', '#d0ffd0', 1.2)


def druide_base(k, robe, mains=((-0.54, -0.28, 0.92), (0.5, -0.36, 0.98)), cheveu=('#b88a3c', '#dcb464'), couronne=True, **kw):
    h = Homme(k, 'elfe', robe=robe, habit=robe, mains=mains, yeux='#3a7a3a', **kw)
    b = matiere('chev' + cheveu[0], *cheveu, 4)
    h.cheveux(b, True)
    h.sourcils(b, -0.015)
    h.ceinture(bois())
    for i in range(13):
        a = TAU * i / 13
        k.plume((0.2 * math.sin(a), -0.17 * math.cos(a), 1.05), (math.sin(a), -math.cos(a), -0.75), 0.34, 0.18, feuille() if i % 2 else robe, (0, 0, 1))
    k.tour((0, 0, h.t + 0.14), [(0.33, 0), (0.33, 0.06)], bois(), 20)
    for i in range(7 if couronne else 0):
        a = R(-78 + 26 * i)
        k.plume((0.29 * math.sin(a), -0.27 * math.cos(a), h.t + 0.18), (math.sin(a) * 0.7, -0.2, 1), 0.24, 0.13, feuille())
    return h


def baton_vivant(k):
    k.courbe([(-0.6, -0.3, 0), (-0.56, -0.3, 0.6), (-0.6, -0.3, 1.2), (-0.52, -0.3, 1.62), (-0.68, -0.3, 1.92), (-0.86, -0.3, 1.76), (-0.76, -0.3, 1.6)], (0.045, 0.03), bois(), 5)
    for q, d in (((-0.53, -0.3, 1.66), (0.8, 0, 0.7)), ((-0.62, -0.3, 1.88), (0.2, 0, 1)), ((-0.84, -0.3, 1.84), (-0.8, 0, 0.6)), ((-0.59, -0.3, 1.3), (-0.9, 0, 0.5))):
        k.plume(q, d, 0.26, 0.15, feuille())


def fleur(k, q, r, mat, coeur=None):
    for i in range(5):
        a = TAU * i / 5 + 0.3
        k.plume((q[0], q[1], q[2]), (math.cos(a), 0, math.sin(a)), r, r * 0.8, mat)
    k.boule((q[0], q[1] - 0.03, q[2]), r * 0.34, coeur or or_())


def papillon(k, q, r, mat, rz=0):
    t = k.ici(*q, 0, 0, R(rz))
    for s in (-1, 1):
        t.plume((0, 0, 0), (s, 0, 0.8), r, r * 0.8, mat)
        t.plume((0, 0, 0), (s, 0, -0.7), r * 0.72, r * 0.62, mat)
    t.baton((0, -0.03, -r * 0.45), (0, -0.03, r * 0.5), 0.022, 0.016, noir(), 6)


def druide2():  # Druides des sources
    k = K(0.0, 0, 0, TAILLE)
    eau = lueur('eau', '#2c9cf0', '#98e0ff', 0.7)
    h = druide_base(k, matiere('robeD2', '#2f6a70', '#4c929a', 2.6), ((-0.54, -0.4, 1.0), (0.54, -0.4, 1.0)))
    for s in (-1, 1):  # l'eau qui coule de leurs mains
        k.boule((0.55 * s, -0.46, 1.04), (0.11, 0.09, 0.07), eau)
        k.courbe([(0.56 * s, -0.5, 1.02), (0.66 * s, -0.56, 0.78), (0.62 * s, -0.48, 0.45), (0.7 * s, -0.34, 0.06)], (0.055, 0.085), eau, 5)
        k.courbe([(0.52 * s, -0.5, 1.0), (0.54 * s, -0.56, 0.72), (0.5 * s, -0.48, 0.4), (0.56 * s, -0.34, 0.06)], (0.03, 0.045), eau, 5)
        k.tour((0.66 * s, -0.3, 0.01), [(0.24, 0), (0.22, 0.035), (0.01, 0.04)], eau, 22)
        for x, z, r in ((0.84, 0.3, 0.045), (0.42, 0.24, 0.035), (0.8, 1.12, 0.04)):
            k.boule((x * s, -0.6, z), (r, r, r * 1.35), eau)
    halo(k, (0, -1.2, 0.7), (0.4, 0.75, 1), 9)
    return cadre(3.6, 1.12, 110)


def druide3():  # Gardiens des bosquets
    k = K(0.06, 0, 0, TAILLE)
    h = druide_base(k, matiere('robeD3', '#5a4a28', '#82703e', 2.6), cheveu=('#6b4426', '#8c5f38'))
    b, t = bois(), h.t
    for s in (-1, 1):  # des branches dans les cheveux
        k.courbe([(0.2 * s, 0.02, t + 0.2), (0.34 * s, 0.02, t + 0.48), (0.3 * s, 0.02, t + 0.8)], (0.055, 0.014), b, 4)
        k.courbe([(0.31 * s, 0.02, t + 0.42), (0.52 * s, 0.02, t + 0.54), (0.62 * s, 0.02, t + 0.74)], (0.04, 0.01), b, 4)
        for q, d in (((0.3 * s, 0, t + 0.78), (0.1 * s, 0, 1)), ((0.34 * s, 0, t + 0.58), (-s, 0, 0.8)), ((0.6 * s, 0, t + 0.72), (0.6 * s, 0, 1)), ((0.5 * s, 0, t + 0.53), (s, 0, -0.1)), ((0.44 * s, 0, t + 0.52), (0, 0, 1))):
            k.plume(q, d, 0.2, 0.12, feuille())
    epaules(k, h, matiere('mousse', '#4c6a2c', '#74944a', 5), 0.17)
    baton_vivant(k)
    k.boule((-0.72, -0.32, 1.72), 0.075, vie())
    for i in range(6):
        a = 1.9 * i
        k.boule((0.5 + 0.11 * math.cos(a), -0.42 + 0.05 * math.sin(a), 1.12 + 0.09 * i), 0.045 - 0.004 * i, vie())
    halo(k, (0.5, -0.8, 1.3), (0.5, 1, 0.45), 8)
    return cadre(3.6, 1.12, 110)


def druide4():  # Chantres de la sève
    k = K(0.06, 0, 0, TAILLE)
    rose, blanc = matiere('petale', '#d8588c', '#ff9cc0', 3), matiere('petaleB', '#e8d8e0', '#fffafc', 3)
    l = lueur('papillon', '#58e0c0', '#d0fff0', 1.0)
    h = druide_base(k, matiere('robeD', '#3f6b34', '#5f9048', 2.6), couronne=False)
    for i in range(6):
        a = R(-75 + 30 * i)
        fleur(k, (0.34 * math.sin(a), -0.34 * math.cos(a), h.t + 0.2), 0.11, rose if i % 2 else blanc)
    baton_vivant(k)
    for q, r, m in (((-0.72, -0.38, 1.74), 0.2, rose), ((-0.52, -0.38, 1.52), 0.13, blanc), ((-0.88, -0.36, 1.98), 0.12, blanc), ((-0.6, -0.36, 1.16), 0.12, rose), ((-0.58, -0.36, 0.55), 0.1, blanc)):
        fleur(k, q, r, m)
    for q, r, z in (((0.6, -0.42, 1.24), 0.2, 14), ((0.84, -0.3, 1.62), 0.17, -18), ((0.46, -0.3, 1.9), 0.15, 10), ((0.84, -0.42, 0.72), 0.14, 20)):
        papillon(k, q, r, l, z)
    for i in range(5):
        a = R(-60 + 30 * i)
        fleur(k, (0.43 * math.sin(a), -0.43 * math.cos(a) - 0.02, 0.15), 0.085, rose if i % 2 else blanc)
    halo(k, (0.7, -1, 1.4), (0.5, 1, 0.85), 8)
    return cadre(3.6, 1.12, 110)


def druide5():  # Druides anciens
    k = K(0.06, 0, 0, TAILLE)
    peau = T.PEAUX['elfe']
    T.PEAUX['elfe'] = ('#6a4c30', '#94704a')  # la peau d'écorce
    try:
        h = druide_base(k, matiere('mousseR', '#3c5a2c', '#5c7e42', 2.2), cheveu=('#4c7a30', '#74a448'), couronne=False)
    finally:
        T.PEAUX['elfe'] = peau
    for s in (-1, 1):  # des yeux de sève, et les stries de l'écorce
        k.boule((0.11 * s, -0.315, h.t + 0.03), (0.062, 0.035, 0.066), vie())
        k.baton((0.16 * s, -0.305, h.t - 0.05), (0.2 * s, -0.25, h.t - 0.17), 0.016, 0.01, cuir(), 5)
        k.courbe([(0.17 * s, 0, h.t + 0.2), (0.38 * s, 0, h.t + 0.46), (0.5 * s, 0, h.t + 0.8), (0.4 * s, 0, h.t + 1.06)], (0.07, 0.014), ivoire(), 5)  # les bois de cerf
        for a, b in (((0.38, 0.46), (0.64, 0.56)), ((0.48, 0.7), (0.72, 0.86)), ((0.28, 0.34), (0.22, 0.62)), ((0.48, 0.8), (0.3, 0.84))):
            k.baton((a[0] * s, 0, h.t + a[1]), (b[0] * s, 0, h.t + b[1]), 0.045, 0.008, ivoire(), 7)
    h.barbe(matiere('mousse', '#4c6a2c', '#74944a', 5), 0.52, 0.25)
    epaules(k, h, matiere('ecorce', '#4a3422', '#6c5036', 2), 0.19)
    h.cape(matiere('capeD5', '#2c4424', '#466638', 3), 0.56)
    baton_vivant(k)
    k.boule((-0.72, -0.34, 1.74), 0.12, vie())
    k.boule((0.5, -0.44, 1.14), 0.1, vie())
    for i in range(7):  # une spirale de sève
        a = 1.1 * i
        k.boule((0.5 + (0.14 + 0.03 * i) * math.cos(a), -0.44, 1.2 + 0.08 * i + 0.05 * math.sin(a)), 0.045, vie())
    halo(k, (0.2, -1.1, 1.4), (0.5, 1, 0.45), 14)
    return cadre(3.6, 1.12, 110)


# --- Arcanistes ---


def etoile(k, q, r, mat, branches=4):
    c = []
    n = branches * 2
    for i in range(n):
        a = TAU * i / n
        e = r if i % 2 == 0 else r * 0.36
        c.append((e * math.sin(a), e * math.cos(a)))
    k.plaque(q, c, 0.05, mat, biseau=0.01)


def arcaniste_base(k, robe, bord, mains=((-0.46, -0.42, 1.0), (0.46, -0.42, 1.0)), yeux='#6a3ab0', cheveu=('#aeb4d0', '#dfe4f4'), **kw):
    h = Homme(k, 'elfe', robe=robe, habit=robe, mains=mains, yeux=yeux, **kw)
    a = matiere('argent' + cheveu[0], *cheveu, 4)
    h.cheveux(a, True)
    h.sourcils(a, -0.01)
    h.cape(bord, 0.52)
    h.ceinture(bord)
    k.plaque((0, -0.4, 0.05), [(-0.11, 0), (0.11, 0), (0.07, 0.62), (-0.07, 0.62)], 0.05, bord, (0, -12, 0))
    k.tour((0, 0, 0.88), [(0.38, -0.02), (0.31, 0.1), (0.17, 0.2)], bord, 26)
    k.tour((0, 0, 0.05), [(0.425, 0), (0.415, 0.06)], or_(), 30, lambda a, i: 1 + 0.06 * math.sin(9 * a))
    k.tour((0, 0, h.t + 0.15), [(0.335, 0), (0.335, 0.045)], or_(), 24)
    return h


def lumiere():
    return lueur('lumiere', '#ffd868', '#fff4c0', 1.5)


def arcaniste2():  # Tisseurs de lumière
    k = K(0, 0, 0, TAILLE)
    l, m = lumiere(), lueur('mana', '#a04cff', '#d49cff', 1.3)
    h = arcaniste_base(k, matiere('robeA2', '#a8b8dc', '#dce6f8', 2.6), matiere('bleuA', '#2c5a9c', '#4c84cc', 3), ((-0.6, -0.42, 1.04), (0.6, -0.42, 1.04)))
    etoile(k, (0, -0.37, h.t + 0.2), 0.1, l)
    for j, (mat, d, w) in enumerate(((l, 0, 0.06), (m, 2.1, 0.05), (l, 4.2, 0.04))):  # les rubans, d'une main à l'autre
        pts = [(-0.62 + 1.24 * i / 8, -0.6 - 0.06 * math.cos(d + i), 0.98 + 0.2 * math.sin(d + i * 1.05) * math.sin(math.pi * i / 8)) for i in range(9)]
        k.courbe(pts, (w, w), mat, 4)
    for s in (-1, 1):
        k.boule((0.62 * s, -0.48, 1.04), 0.11, l)
        k.courbe([(0.62 * s, -0.48, 1.04), (0.84 * s, -0.4, 1.24), (0.72 * s, -0.36, 1.5), (0.88 * s, -0.34, 1.74)], (0.055, 0.03), l if s > 0 else m, 5)
    halo(k, (0, -1.2, 1.0), (1, 0.85, 0.6), 14)
    return cadre(3.3, 0.98, 104)


def arcaniste3():  # Mages astraux
    k = K(0, 0, 0, TAILLE)
    l, m = lumiere(), lueur('astre', '#58a8ff', '#c8e8ff', 1.3)
    h = arcaniste_base(k, matiere('robeA3', '#28306c', '#4450a0', 2.6), matiere('violetA', '#5a3a96', '#8258c8', 3), ((-0.58, -0.4, 1.04), (0.58, -0.4, 1.04)))
    etoile(k, (0, -0.37, h.t + 0.2), 0.1, l)
    for s, pts in ((-1, ((0.5, 1.22), (0.78, 1.34), (0.92, 1.66), (0.68, 1.9), (0.96, 2.08))), (1, ((0.52, 1.24), (0.86, 1.28), (0.72, 1.58), (0.96, 1.78), (0.74, 2.06)))):  # une constellation autour de chaque main
        q = [(x * s, -0.42, z) for x, z in pts]
        for a, b in zip(q, q[1:]):
            k.baton(a, b, 0.036, 0.036, m, 6)
        for i, a in enumerate(q):
            etoile(k, (a[0], -0.46, a[2]), 0.13 if i % 2 == 0 else 0.1, l)
        k.boule((0.6 * s, -0.46, 1.06), 0.08, m)
    for a, z in ((-30, 0.2), (24, 0.3), (36, 0.12)):
        d = 0.44 - 0.2 * z
        etoile(k, (d * math.sin(R(a)), -d * math.cos(R(a)) - 0.03, z), 0.07, l)
    halo(k, (0, -1.1, 1.4), (0.6, 0.75, 1), 14)
    return cadre(3.3, 0.98, 104)


def arcaniste4():  # Veilleurs des étoiles
    k = K(0, 0, 0, TAILLE)
    l, m = lumiere(), lueur('mana', '#a04cff', '#d49cff', 1.3)
    bord = matiere('violetA', '#5a3a96', '#8258c8', 3)
    h = arcaniste_base(k, matiere('robeA4', '#d0cce4', '#f6f4ff', 2.6), bord, ((-0.56, -0.3, 0.92), (0.44, -0.44, 1.0)))
    epaules(k, h, or_(), 0.16)
    k.tour((0, 0, h.t + 0.13), [(0.34, 0), (0.34, 0.1)], or_(), 24)
    for i in range(7):  # le diadème d'étoiles
        a = R(-84 + 28 * i)
        z = 0.34 + 0.2 * math.cos(a)
        q = (0.35 * math.sin(a), -0.35 * math.cos(a), h.t + 0.2)
        b = (0.46 * math.sin(a), -0.36 * math.cos(a), h.t + 0.14 + z)
        k.baton(q, b, 0.022, 0.018, or_(), 6)
        etoile(k, b, 0.15 if i == 3 else 0.11, l)
    k.baton((-0.62, -0.32, 0), (-0.58, -0.32, 1.55), 0.034, 0.036, or_(), 8)  # le sceptre
    anneau(k, (-0.57, -0.32, 1.78), 0.2, or_(), 0.03, 20)
    etoile(k, (-0.57, -0.34, 1.78), 0.2, l)
    etoile(k, (0.48, -0.52, 1.24), 0.2, l)
    for x, z, r in ((0.74, 1.46, 0.09), (0.66, 1.0, 0.07), (0.84, 1.18, 0.07)):
        etoile(k, (x, -0.48, z), r, m)
    halo(k, (0, -1.1, 1.5), (1, 0.85, 0.7), 14)
    return cadre(3.3, 0.98, 104)


def arcaniste5():  # Lumières anciennes
    k = K(0, 0, 0, TAILLE)
    blanc, l = lueur('blancL', '#d8dcff', '#ffffff', 0.5), lumiere()
    peau = T.PEAUX['elfe']
    T.PEAUX['elfe'] = ('#e8d8cc', '#fff6ee')
    try:
        h = arcaniste_base(k, blanc, matiere('orA', '#d0a850', '#f4dc98', 3), ((-0.62, -0.36, 1.1), (0.62, -0.36, 1.1)), '#c89020', ('#dcdcf0', '#ffffff'))
    finally:
        T.PEAUX['elfe'] = peau
    etoile(k, (0, -0.38, h.t + 0.22), 0.14, l)
    etoile(k, (0, -0.44, 0.82), 0.17, l, 8)
    for i in range(13):  # la lumière rayonne dans leur dos
        a = R(-120 + 20 * i)
        r1, r2 = 0.62, 0.98 if i % 2 == 0 else 0.84
        k.baton((r1 * math.sin(a), 0.34, 1.32 + r1 * math.cos(a)), (r2 * math.sin(a), 0.34, 1.32 + r2 * math.cos(a)), 0.07, 0.03, l, 6)
    anneau(k, (0, 0.34, 1.32), 0.56, l, 0.04)
    for s in (-1, 1):
        k.boule((0.64 * s, -0.42, 1.14), 0.12, l)
    halo(k, (0, -1.4, 1.2), (1, 0.95, 0.85), 24)
    return cadre(3.3, 0.98, 104)
