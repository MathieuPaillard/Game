"""Les rangs II à V : blender -b --factory-startup -P scripts/rangs.py -- guerrier2 archer5"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from troupes import *  # noqa: E402,F403
import bpy  # noqa: E402
from troupes import SUIVI, K, M, R, TAU, acier, bleu, bois, cuir  # noqa: E402


def poli():
    return matiere('poli', '#8d99b0', '#cdd6e4', 3, rugosite=0.3)


def fer_noir():
    return matiere('ferNoir', '#23252e', '#474b5a', 3, rugosite=0.4)


def argent():
    return matiere('argentR', '#a4afc6', '#e4eaf4', 3, rugosite=0.25)


def lueur(nom, a, b, f=1.3):
    return matiere(nom, a, b, 3, lueur=f)


def epaules(k, h, mat, r=0.17, bord=None):
    for s in (-1, 1):
        k.boule((0.33 * s * h.w, 0, 0.98 + h.b), (r, r, r * 0.78), mat)
        if bord:
            k.tour((0.33 * s * h.w, 0, 0.93 + h.b), [(r * 1.04, 0), (r * 1.03, 0.04)], bord, 18)


def plastron(k, h, mat, bord=None):
    w, b = h.w, h.b
    k.tour((0, 0, 0.6 + b), [(0.3 * w, 0), (0.325 * w, 0.16), (0.3 * w, 0.33), (0.17, 0.43)], mat, 26)
    if bord:
        k.tour((0, 0, 0.59 + b), [(0.31 * w, 0), (0.31 * w, 0.04)], bord, 26)


def genoux(k, h, mat):
    for s in (-1, 1):
        k.tube([(0.145 * s, -0.01, 0.4), (0.17 * s, -0.02, 0.13)], (0.135, 0.125), mat)
        k.boule((0.155 * s, -0.12, 0.36), (0.09, 0.06, 0.085), mat)


def panache(k, h, mat, haut=0.0):
    for i in range(6):
        k.baton((0, -0.08 + 0.07 * i, h.t + 0.38 + haut - 0.015 * i), (0, 0.02 + 0.12 * i, h.t + 0.68 + haut - 0.07 * i), 0.085, 0.015, mat, 8)


def halo(k, q, coul, force):
    p = k.P(q)
    lampe(p.x, p.y, p.z, force, coul)


def eclair(k, a, b, mat, r=0.022, g=0.1, n=5):
    a, b, prec = Vector(a), Vector(b), Vector(a)
    for i in range(1, n + 1):
        q = a.lerp(b, i / n) + (Vector((g * (-1) ** i, 0, g * 0.4 * (-1) ** i)) if i < n else Vector())
        k.baton(prec, q, r, r * (0.35 if i == n else 1), mat, 5)
        prec = q


# --- Guerriers ---


def guerrier2():  # Porte-boucliers
    k = K(0.02, 0, 0, 1.2)
    h = Homme(k, mains=((-0.46, -0.22, 0.72), (0.4, -0.34, 0.7)))
    h.ceinture()
    k.tour((0, 0, 0.88), [(0.37, -0.1), (0.31, 0.08), (0.17, 0.16)], matiere('mailles', '#6a7080', '#8d94a4', 5), 24)
    casque(h, acier())
    h.sourcils(matiere('brun', '#4a2f1c', '#64422a', 4))
    lance(k, (-0.52, -0.25, 0.02), (-0.46, -0.24, 1.8))
    p = k.ici(0.36, -0.5, 0.62, R(-8))
    forme = lambda e: [(-0.33 * e, -0.5 * e), (0.33 * e, -0.5 * e), (0.35 * e, 0.42 * e), (0.2 * e, 0.54 * e), (-0.2 * e, 0.54 * e), (-0.35 * e, 0.42 * e)]
    p.plaque((0, 0, 0), forme(1), 0.09, acier(), biseau=0.02)
    for i in range(4):  # les planches
        x = -0.225 + 0.15 * i
        p.boite((x, -0.05, -0.44), (0.142, 0.05, 0.82 if i in (0, 3) else 0.92), bois(), 0.012)
    p.boite((0, -0.085, 0), (0.66, 0.03, 0.08), acier(), 0.01)
    p.boule((0, -0.1, 0), (0.12, 0.08, 0.12), acier())
    for x in (-0.26, 0.26):
        p.boule((x, -0.105, 0), 0.026, or_())
    return cadre(3.2, 1.02, 100)


def guerrier3():  # Lances de fer
    k = K(0.02, 0, 0, 1.2)
    h = Homme(k, mains=((-0.48, -0.24, 0.74), (0.46, -0.3, 0.74)))
    plastron(k, h, acier(), or_())
    epaules(k, h, acier())
    h.ceinture()
    genoux(k, h, acier())
    casque(h, acier(), bord='or')
    panache(k, h, bleu())
    h.sourcils(matiere('brun', '#4a2f1c', '#64422a', 4))
    lance(k, (-0.54, -0.25, 0.02), (-0.46, -0.26, 1.74), r=0.036)
    d = k.ici(-0.458, -0.262, 1.72, 0, 0, R(3))
    d.plaque((0, -0.14, -0.03), [(-0.05, 0), (-0.17, 0.2), (0, 0.6), (0.17, 0.2), (0.05, 0)], 0.07, matiere('pointeN', '#2c2f3c', '#5a5f74', 3, rugosite=0.35), biseau=0.02)
    ecu(k, (0.4, -0.45, 0.68), 0.31, 0.84, bleu(), or_(), -8)
    return cadre(3.4, 1.12, 106)


def heaume(k, h, mat, bord):
    t = h.t
    k.tour((0, -0.02, t - 0.26), [(0.28, 0), (0.33, 0.1), (0.345, 0.38), (0.27, 0.56), (0.11, 0.65), (0.01, 0.665)], mat, 26)
    k.plaque((0, -0.33, t - 0.03), [(-0.25, 0.1), (0.25, 0.1), (0.24, -0.02), (0, -0.26), (-0.24, -0.02)], 0.1, mat, biseau=0.02)
    k.boite((0, -0.385, t + 0.015), (0.4, 0.04, 0.045), noir(), 0.008)
    k.tour((0, -0.02, t + 0.1), [(0.355, 0), (0.355, 0.045)], bord, 26)
    for s in (-1, 1):
        for i in range(3):
            k.boite((0.07 * s, -0.395, t - 0.07 - 0.045 * i), (0.06 - 0.012 * i, 0.03, 0.014), noir(), 0)


def guerrier4():  # Gardes d'acier
    k = K(0.02, 0, 0, 1.2)
    a = poli()
    h = Homme(k, habit=a, manches=a, jambes=a, bottes=acier(), large=1.08, mains=((-0.5, -0.24, 0.74), (0.48, -0.3, 0.74)))
    h.cape(bleu(), 0.5)
    plastron(k, h, a, or_())
    epaules(k, h, a, 0.2, or_())
    genoux(k, h, a)
    h.ceinture(or_())
    k.plaque((0, -0.35, 0.42), [(-0.14, 0.12), (0.14, 0.12), (0.11, -0.2), (0, -0.28), (-0.11, -0.2)], 0.04, bleu())
    heaume(k, h, a, or_())
    panache(k, h, bleu(), 0.02)
    lance(k, (-0.56, -0.25, 0.02), (-0.48, -0.26, 1.85), acier(), a, 0.036)
    ecu(k, (0.44, -0.46, 0.7), 0.34, 0.94, bleu(), a, -8)
    return cadre(3.5, 1.14, 110)


def guerrier5():  # Remparts vivants
    k = K(0.02, 0, 0, 1.2)
    a, l = matiere('rempart', '#4c5670', '#7d8aa8', 3, rugosite=0.35), lueur('lueurB', '#3aa8ff', '#a6e2ff', 1.5)
    h = Homme(k, habit=a, manches=a, jambes=a, bottes=a, large=1.24, mains=((-0.58, -0.24, 0.76), (0.46, -0.32, 0.74)))
    h.cape(bleu(), 0.56)
    plastron(k, h, a, or_())
    genoux(k, h, a)
    for s in (-1, 1):  # des épaulières crénelées, comme un mur
        k.boule((0.42 * s, 0, 0.99), (0.23, 0.23, 0.17), a)
        k.tour((0.42 * s, 0, 0.93), [(0.24, 0), (0.24, 0.05)], or_(), 20)
        for x in (-0.1, 0.03, 0.16):
            k.boite((0.42 * s + (x - 0.03), -0.02, 1.17), (0.09, 0.17, 0.1), a, 0.015)
    h.ceinture(or_())
    soleil_or(k, (0, -0.42, 0.78), 0.14, l, (0, 0, 0))
    heaume(k, h, a, or_())
    k.boite((0, -0.41, h.t + 0.015), (0.34, 0.03, 0.03), l, 0.005)
    for i in range(6):  # une couronne de créneaux
        an = TAU * i / 6 + 0.5236
        k.boite((0.27 * math.sin(an), -0.02 - 0.27 * math.cos(an), h.t + 0.3), (0.12, 0.09, 0.15), or_(), 0.015, (R(math.degrees(an)), 0, 0))
    lance(k, (-0.64, -0.25, 0.02), (-0.57, -0.26, 1.85), a, l, 0.042)
    p = k.ici(0.44, -0.54, 0.68, R(-8))
    f = lambda e: [(-0.38 * e, -0.58 * e), (0.38 * e, -0.58 * e), (0.4 * e, 0.62 * e), (0.24 * e, 0.62 * e), (0.24 * e, 0.5 * e), (0.09 * e, 0.5 * e), (0.09 * e, 0.62 * e), (-0.09 * e, 0.62 * e), (-0.09 * e, 0.5 * e), (-0.24 * e, 0.5 * e), (-0.24 * e, 0.62 * e), (-0.4 * e, 0.62 * e)]
    p.plaque((0, 0, 0), f(1), 0.1, or_(), biseau=0.02)
    p.plaque((0, -0.045, -0.01), f(0.86), 0.06, a, biseau=0.012)
    soleil_or(p, (0, -0.085, 0.05), 0.2, l, (0, 0, 0))
    for s in (-1, 1):
        for a_, b_ in (((0.25, -0.4), (0.25, -0.12)), ((0.25, -0.12), (0.16, -0.24)), ((0.25, -0.4), (0.1, -0.4))):
            p.baton((a_[0] * s, -0.08, a_[1]), (b_[0] * s, -0.08, b_[1]), 0.016, 0.016, l, 6)
    halo(p, (0, -0.5, 0.05), (0.4, 0.75, 1), 16)
    return cadre(3.6, 1.16, 114)


# --- Archers ---


def archer_base(k, habit, capuche, manches=None, large=1.0, cape=None, h_arc=0.66, mat_arc=None, fleche=True, plume='#b03a30', capuchon=True):
    h = Homme(k, habit=habit, manches=manches or matiere('lin', '#b9a67e', '#d6c69e', 3), mains=((-0.62, -0.32, 0.92), (-0.04, -0.4, 0.95)), large=large)
    h.ceinture()
    if cape:
        h.cape(cape, 0.48)
    carquois(k, 0.28 if cape else 0.24, 0.24 if cape else 0.2, 0.66, plume)
    if fleche:
        arc(k, (-0.62, -0.34, 0.92), (-0.06, -0.42, 0.95), h_arc, mat_arc)
    if capuchon:
        h.cheveux(matiere('chatain', '#6b4426', '#8c5f38', 4))
        k.boule((0, 0.09, 1.36), (0.36, 0.32, 0.36), capuche)
        k.baton((0, 0.2, 1.52), (0.1, 0.52, 1.5), 0.2, 0.01, capuche)
        k.tour((0, 0.02, 0.88), [(0.36, 0), (0.29, 0.12), (0.17, 0.2)], capuche, 24, lambda a, i: 1 + (0.08 * math.sin(8 * a) if i == 0 else 0))
    return h


def archer2():  # Arcs-longs
    k = K(0.12, 0, 0, 1.2)
    vert = matiere('foretA', '#2f5a4a', '#478068', 3)
    h = archer_base(k, matiere('ocreA', '#94602a', '#bf8440', 3), vert, h_arc=0.88)
    k.tour((0, 0, 0.6), [(0.315, 0), (0.33, 0.14), (0.31, 0.26)], cuir(), 24)
    for s in (-1, 1):
        k.boite((0.11 * s, -0.33, 0.74), (0.05, 0.03, 0.05), or_(), 0.01)
    k.tube([(-0.42, -0.2, 0.86), (-0.55, -0.29, 0.9)], (0.1, 0.1), cuir())
    return cadre(3.4, 1.08, 106)


def archer3():  # Flèches noires
    k = K(0.12, 0, 0, 1.2)
    n, g = matiere('capeN', '#1f2029', '#3d3f4e', 3), matiere('grisN', '#4c4f5e', '#6d7184', 3)
    h = archer_base(k, g, n, g, cape=n, h_arc=0.86, mat_arc=fer_noir(), plume='#17171d')
    plastron(k, h, cuir())
    h.sourcils(noir(), 0.02)
    for d in (-0.05, 0.05):  # l'empennage noir de la flèche encochée
        k.plume((-0.1, -0.44, 0.95), (1, -0.1, d * 8), 0.2, 0.08, noir(), (0, -1, 0))
    return cadre(3.4, 1.06, 106)


def archer4():  # Yeux-de-faucon
    k = K(0.12, 0, 0, 1.2)
    v, brun = matiere('capeF', '#5a2630', '#803c48', 3), matiere('plumeF', '#6e4a2c', '#96693f', 4)
    h = archer_base(k, matiere('mailles', '#6a7080', '#8d94a4', 5), v, cuir(), cape=v, h_arc=0.9, mat_arc=matiere('arcF', '#6a3a1e', '#94592e', 4), plume='#d8b060')
    plastron(k, h, cuir(), or_())
    epaules(k, h, cuir(), 0.155, or_())
    # Le masque de cuir
    k.boule((0, -0.13, h.t + 0.03), (0.265, 0.215, 0.1), cuir())
    for s in (-1, 1):
        k.boule((0.115 * s, -0.33, h.t + 0.03), (0.055, 0.025, 0.05), matiere('blanc', '#e8e6e0', '#ffffff', 3))
        k.boule((0.105 * s, -0.35, h.t + 0.025), (0.03, 0.014, 0.036), jaune())
    # Le faucon, sur l'épaule
    f = k.ici(0.42, -0.06, 1.1, R(-25))
    f.boule((0, 0, 0.16), (0.12, 0.13, 0.19), brun)
    f.boule((0, -0.1, 0.13), (0.085, 0.06, 0.13), ivoire())
    f.boule((0, -0.03, 0.38), (0.095, 0.1, 0.095), brun)
    f.baton((0, -0.11, 0.38), (0, -0.21, 0.33), 0.04, 0.004, or_(), 7)
    for s in (-1, 1):
        f.boule((0.055 * s, -0.1, 0.41), (0.02, 0.018, 0.022), jaune())
        f.plume((0.11 * s, 0.02, 0.27), (0.25 * s, 0.35, -1), 0.4, 0.15, brun, (s, 0, 0.2))
    return cadre(3.5, 1.1, 109)


def archer5():  # Archers de l'aube
    k = K(0.12, 0, 0, 1.2)
    b, o, l = matiere('aubeB', '#d8d0c4', '#fbf4e8', 3), or_(), lueur('aube', '#ffc848', '#fff0b0', 1.8)
    rose = matiere('aubeR', '#c4683c', '#eb9a5c', 2.6)
    h = archer_base(k, b, b, b, cape=rose, h_arc=0.92, fleche=False, plume='#ffd76a')
    plastron(k, h, o)
    epaules(k, h, o, 0.17, b)
    soleil_or(k, (0, -0.33, h.t + 0.27), 0.12, l, (0, 0, 0))
    m, t = Vector((-0.62, -0.34, 0.92)), Vector((-0.06, -0.42, 0.95))
    ht, bs = m + Vector((0.2, 0, 0.92)), m + Vector((0.2, 0, -0.86))
    k.courbe([ht + Vector((0.12, 0, 0.02)), ht, m + Vector((-0.03, 0, 0.42)), m, m + Vector((-0.03, 0, -0.42)), bs, bs + Vector((0.12, 0, -0.02))], (0.05, 0.05), o, 5)
    corde = []
    for q, s in ((ht, 1), (bs, -1)):
        k.baton(q, t, 0.011, 0.011, l, 5)
        corde += [list(bpy.context.scene.objects)[-1]]
        k.boule(q + Vector((-0.02, -0.01, -0.03 * s)), 0.065, o)
    for z in (0.3, -0.3):
        k.plume(m + Vector((-0.03, 0, z)), (-1, 0, 0.8 if z > 0 else -0.8), 0.28, 0.11, o)
    n = len(bpy.context.scene.objects)
    k.baton(t, m + Vector((-0.34, 0, 0)), 0.03, 0.03, l, 8)
    k.baton(m + Vector((-0.3, 0, 0)), m + Vector((-0.58, 0, 0)), 0.09, 0.004, l, 6)
    SUIVI['arc'] = dict(corde=corde, fleche=list(bpy.context.scene.objects)[n:], bouts=(ht, bs), tire=t, mat=l)
    halo(k, (-0.8, -0.9, 0.95), (1, 0.8, 0.4), 18)
    return cadre(3.6, 1.1, 112)


# --- Cavaliers ---


def monture(robe, crin, tapis, bord, sabot=None):
    k = K(-0.08, 0.05, -34, 1.05)
    cheval(k, robe, crin, sabot)
    k.boule((-0.08, 0, 1.16), (0.36, 0.34, 0.17), tapis)
    for s in (-1, 1):
        k.nappe([(0.22, 0.28 * s, 1.2), (-0.4, 0.28 * s, 1.2), (-0.42, 0.36 * s, 0.78), (0.24, 0.36 * s, 0.78)], [(0, 1, 2, 3)], tapis, 0.03)
        k.nappe([(0.24, 0.37 * s, 0.8), (-0.42, 0.37 * s, 0.8), (-0.42, 0.37 * s, 0.73), (0.24, 0.37 * s, 0.73)], [(0, 1, 2, 3)], bord, 0.03)
    return k


def jambe(k, mat, botte):
    for s in (-1, 1):
        k.tube([(-0.02, 0.2 * s, 1.24), (0.14, 0.37 * s, 1.02), (0.06, 0.4 * s, 0.68)], (0.13, 0.09), mat)
        k.boule((0.11, 0.41 * s, 0.63), (0.16, 0.09, 0.08), botte)
        k.baton((1.12, 0.09 * s, 1.46), (0.25, 0.14 * s, 1.48), 0.014, 0.014, cuir(), 5)


def fanion(c, mat, z=1.94, l=1.0):
    c.nappe([(-0.425, -0.37, z), (-0.44, -0.27, z - 0.34), (-0.44 - 0.26 * l, 0.0, z - 0.26), (-0.44 - 0.51 * l, 0.12, z - 0.28), (-0.44 - 0.28 * l, 0.0, z - 0.16), (-0.44 - 0.54 * l, 0.12, z - 0.02)], [(0, 1, 2, 3, 4, 5)], mat, 0.025)


def barde(k, mat, bord, plein=False):
    """Le cheval bardé : chanfrein, encolure, poitrail, et la croupe."""
    k.baton((0.88, 0, 1.75), (1.16, 0, 1.5), 0.13, 0.085, mat, 10)
    k.baton((0.86, 0, 1.8), (0.95, 0, 2.02), 0.045, 0.004, bord, 7)
    k.courbe([(0.42, 0, 1.12), (0.62, 0, 1.36), (0.73, 0, 1.55)], (0.3, 0.19), mat, 4)
    k.boule((0.5, 0, 0.98), (0.29, 0.34, 0.33), mat)
    if plein:
        k.boule((-0.47, 0, 1.0), (0.37, 0.36, 0.33), mat)
        for x in (0.32, -0.3):
            k.tour((x, 0, 1.0), [(0.365, 0), (0.365, 0.05)], bord, 24, rot=(0, 0, 90))


def cavalier2():  # Coursiers
    k = monture(matiere('gris', '#9a958e', '#c8c4bc', 2.2), matiere('crinG', '#5c5852', '#7e7a72', 4), bleu(), or_())
    jambe(k, cuir(), noir())
    c, h = en_selle(k, 0.82, mains=((-0.42, -0.2, 0.72), (0.3, -0.42, 0.72)), manches=matiere('lin', '#b9a67e', '#d6c69e', 3))
    plastron(c, h, cuir())
    h.cape(bleu(), 0.5, 0.45)
    h.ceinture()
    casque(h, acier(), nasal=False, bord='or')
    for s in (-1, 1):
        for i in range(2):
            c.plume((0.33 * s, 0.02, h.t + 0.13), (0.45 * s, 0.4, 1 - 0.5 * i), 0.34, 0.11, ivoire())
    lance(c, (-0.5, 0.1, 0.05), (-0.42, -0.4, 2.05), r=0.036)
    fanion(c, matiere('rouge', '#8e1f1f', '#c03428', 3), 2.0, 1.15)
    return cadre(4.4, 1.44, 130)


def cavalier3():  # Lances d'argent
    k = monture(matiere('blancC', '#b8b4b0', '#e8e6e2', 2.2), matiere('crinG', '#8c8a90', '#b4b2ba', 4), bleu(), argent())
    ar = argent()
    jambe(k, ar, acier())
    k.baton((0.88, 0, 1.75), (1.16, 0, 1.5), 0.13, 0.085, ar, 10)
    c, h = en_selle(k, 0.82, mains=((-0.42, -0.2, 0.72), (0.3, -0.42, 0.72)), habit=ar, manches=ar)
    plastron(c, h, ar, or_())
    epaules(c, h, ar)
    h.ceinture(bleu())
    casque(h, ar, bord='or')
    panache(c, h, matiere('blancP', '#cfd2de', '#f4f6fc', 3))
    lance(c, (-0.5, 0.1, 0.05), (-0.42, -0.4, 2.1), ar, ar, 0.042)
    fanion(c, bleu(), 2.02)
    return cadre(4.4, 1.46, 131)


def cavalier4():  # Cuirassiers
    a = poli()
    k = monture(matiere('bai', '#4a2c1e', '#6e4530', 3), matiere('crinC', '#241814', '#3a2822', 4), matiere('rouge', '#8e1f1f', '#c03428', 3), or_())
    barde(k, a, or_(), True)
    jambe(k, a, a)
    c, h = en_selle(k, 0.84, mains=((-0.46, -0.2, 0.74), (0.32, -0.42, 0.72)), habit=a, manches=a, large=1.1)
    h.cape(matiere('rouge', '#8e1f1f', '#c03428', 3), 0.5, 0.4)
    plastron(c, h, a, or_())
    epaules(c, h, a, 0.2, or_())
    h.ceinture(or_())
    heaume(c, h, a, or_())
    panache(c, h, matiere('rouge', '#8e1f1f', '#c03428', 3), 0.02)
    lance(c, (-0.54, 0.1, 0.05), (-0.46, -0.4, 2.1), acier(), a, 0.045)
    return cadre(4.5, 1.48, 134)


def cavalier5():  # Cavaliers du tonnerre
    l = lueur('foudre', '#2f8cff', '#8ccfff', 0.8)
    n, a = matiere('chevalN', '#15161f', '#2f3244', 3), matiere('tonnerre', '#2c3352', '#56628e', 3, rugosite=0.35)
    k = monture(n, l, a, or_(), l)
    barde(k, a, or_())
    jambe(k, a, a)
    for s in (-1, 1):  # les yeux du cheval
        k.boule((0.95, 0.15 * s, 1.68), (0.05, 0.03, 0.05), l)
    for i, (x, y) in enumerate(((0.46, 0.17), (0.56, -0.18), (-0.54, 0.17), (-0.43, -0.18))):  # la foudre aux sabots
        eclair(k, (x, y, 0.1), (x + 0.42, y - 0.1, 0.03), l, 0.05, 0.1, 4)
        eclair(k, (x, y - 0.03, 0.12), (x - 0.34, y - 0.12, 0.2), l, 0.045, 0.1, 4)
        k.tour((x, y, 0.13), [(0.11, 0), (0.11, 0.04)], l, 12)
    c, h = en_selle(k, 0.84, mains=((-0.5, -0.2, 0.86), (0.32, -0.42, 0.72)), habit=a, manches=a, large=1.1)
    h.cape(matiere('capeT', '#3a2c78', '#5c48ac', 3), 0.56, 0.35)
    plastron(c, h, a, or_())
    epaules(c, h, a, 0.2, or_())
    h.ceinture(or_())
    heaume(c, h, a, or_())
    c.boite((0, -0.41, h.t + 0.015), (0.34, 0.03, 0.035), l, 0.005)
    for s in (-1, 1):
        c.courbe([(0.3 * s, 0, h.t + 0.2), (0.46 * s, 0, h.t + 0.32), (0.44 * s, -0.02, h.t + 0.58)], (0.075, 0.01), or_(), 4)
    # Une lance de foudre
    c.baton((-0.56, 0.08, 0.2), (-0.5, -0.32, 1.5), 0.042, 0.042, or_(), 8)
    e = c.ici(-0.49, -0.35, 1.5, 0, R(12), R(4))
    e.plaque((0, 0, 0), [(-0.05, 0), (-0.17, 0.3), (-0.05, 0.27), (-0.13, 0.6), (0.17, 0.2), (0.04, 0.22), (0.11, 0)], 0.06, l)
    p = c.P((-0.5, -0.9, 1.8))
    lampe(p.x, p.y, p.z, 22, (0.5, 0.8, 1))
    lampe(0, -1.0, 0.25, 14, (0.45, 0.75, 1))
    return cadre(4.6, 1.5, 136)


# --- Mages ---


def mage_base(k, robe, bord, barbe=('#b8bac4', '#e4e6ec'), chapeau=True, mains=((-0.52, -0.28, 0.86), (0.52, -0.34, 0.92)), long=0.5):
    h = Homme(k, robe=robe, habit=robe, mains=mains)
    h.ceinture(bord)
    b = matiere('barbe' + barbe[0], *barbe, 4)
    h.barbe(b, long, 0.24)
    h.sourcils(b, -0.01)
    k.tour((0, 0, 0.04), [(0.445, 0), (0.435, 0.06)], bord, 30, lambda a, i: 1 + 0.06 * math.sin(9 * a))
    if chapeau:
        k.tour((0, 0.04, h.t + 0.2), [(0.52, -0.02), (0.54, 0.03), (0.32, 0.07)], robe, 32, lambda a, i: 1 + 0.05 * math.sin(3 * a))
        k.courbe([(0, 0.04, h.t + 0.22), (0, 0.06, h.t + 0.54), (0.09, 0.08, h.t + 0.82), (0.3, 0.08, h.t + 0.9)], (0.32, 0.03), robe, 4, 18)
        k.tour((0, 0.04, h.t + 0.25), [(0.335, 0), (0.31, 0.09)], bord, 28)
    return h


def baton_orbe(k, orbe, mat=None, r=0.125, h=1.5):
    m = mat or bois()
    k.baton((-0.58, -0.3, 0.0), (-0.54, -0.3, h), 0.036, 0.045, m, 8)
    for s in (-1, 1):
        k.courbe([(-0.54, -0.3, h - 0.04), (-0.54 + 0.17 * s, -0.3, h + 0.12), (-0.54 + 0.11 * s, -0.3, h + 0.34)], (0.045, 0.012), m, 4, 7)
    k.boule((-0.54, -0.32, h + 0.2), r, orbe)


def mage2():  # Invocateurs
    k = K(0.08, 0, 0, 1.2)
    robe, l = matiere('robeI', '#2c3f8e', '#4a63c4', 2.6), lueur('orbe', '#2488f0', '#74c4ff', 0.75)
    for r in (0.7, 0.5):  # le cercle, à leurs pieds
        for i in range(36):
            a, b = TAU * i / 36, TAU * (i + 1) / 36
            k.baton((r * math.cos(a), r * math.sin(a), 0.025), (r * math.cos(b), r * math.sin(b), 0.025), 0.034, 0.034, l, 6)
    for i in range(9):
        a = TAU * i / 9
        c, s = math.cos(a), math.sin(a)
        P = lambda u, v: (c * (0.6 + u) - s * v, s * (0.6 + u) + c * v, 0.03)
        k.baton(P(-0.06, 0), P(0.06, 0), 0.032, 0.032, l, 5)
        k.baton(P(0.06, 0), P(0, 0.08 * (-1) ** i), 0.032, 0.032, l, 5)
    h = mage_base(k, robe, or_())
    baton_orbe(k, l)
    for i in range(3):
        a = TAU * i / 3 + 0.5
        k.boule((0.54 + 0.2 * math.cos(a), -0.42, 1.2 + 0.2 * math.sin(a)), 0.07, l)
    k.boule((0.54, -0.42, 1.2), 0.13, l)
    halo(k, (0, -1.1, 0.3), (0.35, 0.65, 1), 14)
    return cadre(3.7, 1.14, 113)


def mage3():  # Sorciers des braises
    k = K(0.04, 0, 0, 1.2)
    robe, f = matiere('robeB', '#7e1f1c', '#b83a2c', 2.6), lueur('braise', '#f05a10', '#ffb63c', 0.9)
    h = mage_base(k, robe, or_(), ('#2c211e', '#4a3a34'), long=0.4)
    baton_orbe(k, f, matiere('brule', '#241a18', '#43322c', 4))
    p = k.P((0.54, -0.44, 1.16))
    k.boule((0.54, -0.44, 1.2), 0.17, f)
    flamme(p.x, p.y, p.z, 0.21, 0.62, f, 0.05)
    lampe(p.x, p.y - 0.7, p.z + 0.2, 24, (1, 0.5, 0.15))
    for q in ((0.3, -0.45, 1.5), (0.76, -0.45, 1.66), (0.62, -0.45, 1.98), (-0.4, -0.35, 2.0)):
        k.boule(q, 0.055, f)
    return cadre(3.7, 1.16, 113)


def mage4():  # Mages de guerre
    k = K(0.06, 0, 0, 1.2)
    robe, a, l = matiere('robeG', '#30305c', '#4e4e8c', 2.6), poli(), lueur('mana', '#a04cff', '#d49cff', 1.4)
    h = mage_base(k, robe, or_(), long=0.36)
    plastron(k, h, a, or_())
    epaules(k, h, a, 0.19, or_())
    h.barbe(matiere('barbeG', '#b8bac4', '#e4e6ec', 4), 0.34, 0.23)
    for s in (-1, 0, 1):  # des plaques sur la robe
        k.plaque((0.2 * s, -0.36 + 0.05 * abs(s), 0.2), [(-0.09, 0), (0, -0.06), (0.09, 0), (0.075, 0.3), (-0.075, 0.3)], 0.04, a, (0, -14, 24 * s), biseau=0.01)
    k.baton((-0.6, -0.3, 0), (-0.55, -0.3, 1.5), 0.04, 0.04, acier(), 8)
    k.boule((-0.548, -0.32, 1.55), 0.1, l)
    e = k.ici(-0.545, -0.3, 1.62, 0, 0, R(2))
    e.plaque((0, 0.02, 0), [(-0.06, 0), (-0.12, 0.16), (0, 0.6), (0.12, 0.16), (0.06, 0)], 0.05, a, biseau=0.012)
    for s in (-1, 1):
        k.courbe([(-0.55, -0.3, 1.48), (-0.55 + 0.19 * s, -0.3, 1.52), (-0.55 + 0.2 * s, -0.3, 1.74)], (0.045, 0.008), or_(), 4)
    for i in range(3):  # des éclats prêts à partir
        z = 1.08 + 0.17 * i
        k.baton((0.56 + 0.07 * i, -0.42, z), (0.92 + 0.07 * i, -0.46, z + 0.1), 0.05, 0.004, l, 5)
        k.baton((0.56 + 0.07 * i, -0.42, z), (0.48 + 0.07 * i, -0.41, z - 0.02), 0.05, 0.004, l, 5)
    halo(k, (0.6, -1, 1.3), (0.7, 0.4, 1), 14)
    return cadre(3.8, 1.2, 116)


def mage5():  # Maîtres des arcanes
    k = K(0.04, 0, 0, 1.2)
    robe, l, m = matiere('nuitM', '#141a48', '#2a3580', 2.6), lueur('etoile', '#ffd868', '#fff4c0', 1.6), lueur('mana', '#a04cff', '#d49cff', 1.5)
    h = mage_base(k, robe, or_(), ('#c8ccda', '#f4f6fc'), long=0.62, mains=((-0.54, -0.28, 0.9), (0.54, -0.3, 0.96)))
    h.cape(matiere('capeM', '#3a2c78', '#5c48ac', 3), 0.58)
    epaules(k, h, robe, 0.17, or_())
    for a, z, r in ((-38, 0.32, 0.05), (-14, 0.2, 0.065), (16, 0.36, 0.05), (36, 0.2, 0.06), (-26, 0.5, 0.04), (30, 0.52, 0.045)):  # la robe étoilée
        d = 0.425 - 0.2 * z
        soleil_or(k, (d * math.sin(R(a)), -d * math.cos(R(a)) - 0.02, z), r, l, (0, -12, a))
    for a, z in ((-20, 0.5), (18, 0.42), (2, 0.68)):
        d = 0.3 - 0.27 * (z - 0.42) / 0.5
        soleil_or(k, (d * math.sin(R(a)) + (0.04 if z > 0.6 else 0), 0.04 - d * math.cos(R(a)) - 0.03, h.t + z), 0.055, l, (0, -20, a))
    baton_orbe(k, m, or_(), 0.14, 1.52)
    # Le livre qui flotte devant eux
    b = k.ici(0.16, -0.82, 0.62, R(6), R(40))
    for s in (-1, 1):
        b.boite((0.19 * s, 0, 0), (0.38, 0.46, 0.035), matiere('cuirV', '#4a2068', '#6e3a96', 3), 0.012, (0, 0, -13 * s))
        b.boite((0.18 * s, 0, 0.045), (0.33, 0.4, 0.055), ivoire(), 0.012, (0, 0, -13 * s))
        for i in range(3):
            b.boite((0.18 * s, 0.1 - 0.1 * i, 0.088), (0.2, 0.025, 0.012), m, 0, (0, 0, -13 * s))
    for i, (x, z) in enumerate(((-0.02, 1.0), (0.34, 1.1), (0.72, 1.36), (0.5, 1.62), (0.8, 1.84))):
        soleil_or(k, (x, -0.8 if i < 2 else -0.4, z), 0.1 + 0.02 * (i % 2), l if i % 2 else m, (0, 0, 0))
    halo(k, (0.1, -1.4, 1.0), (0.8, 0.6, 1), 18)
    return cadre(3.8, 1.2, 116)


if __name__ == '__main__':
    import traceback

    for nom in sys.argv[sys.argv.index('--') + 1 :]:
        vider()
        try:
            reglage = globals()[nom]()
            rendre(os.path.abspath(os.path.join(M.SORTIE, 'carte', f'r_{nom}.png')), pixels=int(os.environ.get('PIXELS', 640)), echantillons=int(os.environ.get('ECH', 20)), **reglage)
        except Exception:
            traceback.print_exc()
