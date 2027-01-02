"""Les quatre troupes de base des Orcs aux rangs II à V, et leurs attaques :

  python scripts/rendre_peuple.py orcs ravageur2 ravageur2@3        (voir rendre_peuple.py)

Les mains et les armes gardent la place du rang I : les gestes de gestes_peuples.py s'y retrouvent.
Peaux, os, fer brut et rouge de guerre ; au rang V, les braises.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from troupes_peuples import *  # noqa: E402,F403
from troupes_peuples import K, PEAUX, R, SUIVI, TAILLE_ORC, TAU, bois, casque, cuir, en_selle, selle  # noqa: E402
import bpy  # noqa: E402
import gestes as G  # noqa: E402
import gestes_peuples as GP  # noqa: E402
from rangs import epaules, fer_noir, genoux, halo, lueur, plastron, poli  # noqa: E402
from rangs2 import peintures, rouge  # noqa: E402


# --- Les matières ---


def peau():
    return matiere('peau_orc', *PEAUX['orc'], 3)


def fer():
    return matiere('ferO', '#4c4a52', '#7c7a84', 3, rugosite=0.5)


def sombre():
    return matiere('ferS', '#34333c', '#5a5863', 3, rugosite=0.45)


def peint():
    return matiere('peint', '#c02a20', '#e84434', 3)


def brune():
    return matiere('fourrureO', '#4e3c30', '#705846', 5)


def pagne():
    return matiere('pagneO', '#8a5a34', '#b07c4c', 3)


def braise():
    return lueur('braise', '#ff5a14', '#ffc850', 1.3)


def lave():
    return lueur('lave', '#ff3c08', '#ff9a28', 1.5)


# --- Ce qu'ils portent ---


def crane(k, q, r, mat=None, yeux=None):
    """Un crâne face à nous, à la mâchoire carrée."""
    x, y, z = q
    k.boule(q, (r, r * 0.92, r * 0.92), mat or ivoire())
    k.boite((x, y - 0.3 * r, z - 1.35 * r), (1.05 * r, 0.9 * r, 0.75 * r), mat or ivoire(), 0.15 * r)
    for s in (-1, 1):
        k.boule((x + 0.4 * r * s, y - 0.82 * r, z - 0.05 * r), (0.29 * r, 0.22 * r, 0.33 * r), yeux or noir())


def pointe(k, q, d, l, r=0.06, mat=None):
    """Une pointe d'os ou de fer, qui part de `q`."""
    q = Vector(q)
    return k.baton(q, q + Vector(d).normalized() * l, r, 0.006, mat or ivoire(), 7)


def col(k, mat, r=0.46, onde=0.14, z=0.84):
    """La fourrure sur les épaules."""
    k.tour((0, 0, z), [(r, -0.04), (r * 0.83, 0.1), (0.2, 0.21)], mat, 30, lambda a, i: 1 + (onde * math.sin(10 * a) if i == 0 else 0))


def pans(k, mats, longs=(0.27, 0.36, 0.27), y=-0.31, large=0.23):
    """Les pans du pagne."""
    for i, l in enumerate(longs):
        x = 0.2 * (i - 1)
        k.plume((x, y, 0.54), (x * 0.5, -0.12, -1), l, large, mats[i % len(mats)])


def crete(k, h, mat, haut=0.34, n=5, large=0.17, z=0.22):
    """Une crête hirsute, dont les mèches partent de chaque côté."""
    for i in range(n):
        for s in (-1, 0, 1):
            k.baton((0.035 * s, -0.17 + 0.09 * i, h.t + z), ((large - 0.015 * i) * s, -0.2 + 0.15 * i, h.t + z + haut + (0.1 if not s else 0) - 0.045 * i), 0.08, 0.01, mat, 7)


def fissures(k, traits, mat=None, r=0.022):
    """Des fentes d'où sortent les braises : des lignes brisées."""
    for t in traits:
        k.tube(t, (r, r * 0.6), mat or lave(), 6)


def corne(k, h, pts, mat=None, r=0.1, s2=(-1, 1)):
    """Deux cornes : les points sont donnés pour le côté droit, depuis le centre de la tête."""
    for s in s2:
        k.courbe([(x * s, y, h.t + z) for x, y, z in pts], (r, 0.01), mat or ivoire(), 4)


def heaume(k, h, mat, bord, yeux=None, dents=True):
    """Un heaume de fer brut : une fente pour les yeux, une mâchoire à crocs."""
    t = h.t
    k.tour((0, -0.02, t - 0.1), [(0.335, 0), (0.35, 0.16), (0.31, 0.34), (0.17, 0.46), (0.02, 0.49)], mat, 26)
    k.tour((0, -0.02, t + 0.1), [(0.362, 0), (0.362, 0.06)], bord, 26)
    k.boite((0, -0.33, t - 0.03), (0.44, 0.08, 0.1), noir(), 0.01)
    for s in (-1, 1):
        k.boule((0.115 * s, -0.375, t + 0.02), (0.055, 0.025, 0.034), yeux or rouge_vif())
        k.boite((0.27 * s, -0.17, t - 0.28), (0.1, 0.28, 0.2), mat, 0.03)  # les joues
    k.boite((0, -0.36, t - 0.06), (0.075, 0.07, 0.19), mat, 0.015)
    k.boite((0, -0.3, t + 0.07), (0.4, 0.12, 0.1), mat, 0.03)
    if dents:
        k.plaque((0, -0.37, t - 0.3), [(-0.24, 0.13), (0.24, 0.13), (0.2, -0.03), (0, -0.1), (-0.2, -0.03)], 0.1, mat, biseau=0.02)
        for x in (-0.15, -0.05, 0.05, 0.15):
            k.baton((x, -0.385, t - 0.19), (x, -0.4, t - 0.06), 0.034, 0.006, ivoire(), 6)


def feu(k, q, e, mat, n=3):
    """Une flamme : une boule, et des langues qui montent."""
    f = k.ici(*q, e=e)
    f.boule((0, 0, 0.1), (0.15, 0.13, 0.16), mat)
    for x, z, r in ((0.02, 0.6, 0.11), (-0.12, 0.42, 0.09), (0.14, 0.38, 0.085), (-0.2, 0.26, 0.06), (0.21, 0.24, 0.06))[:n]:
        f.baton((x * 0.6, 0, 0.1), (x, 0, z), r, 0.005, mat, 8)


# --- Ravageurs : la grande arme tenue à deux mains ---


def corps_ravageur(k, mains, sourcils=True, **kw):
    p = peau()
    kw = dict(habit=p, manches=p, jambes=pagne(), large=1.1, yeux='#a02a1a') | kw
    h = Homme(k, 'orc', mains=mains, **kw)
    if sourcils:
        h.sourcils(p, 0.05)
    return h


def grande_arme(k, mains, tete, hampe, bout, bracelet, avant=1.02, arriere=0.72, ou=0.84, r=0.046):
    """La hampe passe par les deux mains ; `tete` pose le fer, dans un repère dont le haut suit la hampe."""
    g, d_ = Vector(mains[0]), Vector(mains[1])
    d, c = (g - d_).normalized(), (g + d_) / 2 + Vector((0, -0.04, 0))
    n = len(bpy.context.scene.objects)
    for m in mains:
        k.boule((m[0] * 1.03, m[1] + 0.09, m[2] + 0.02), (0.125, 0.105, 0.125), bracelet)
    k.baton(c - d * arriere, c + d * avant, r, r, hampe, 8)
    k.boule(c - d * (arriere + 0.02), r * 1.6, bout)
    tete(k.ici(*(c + d * ou), 0, 0, math.atan2(d.x, d.z)))
    SUIVI['arme'] = (list(bpy.context.scene.objects)[n:], c, d)


def lame(a, s, e, mat, fil, ep=0.08):
    """Un fer de hache en croissant, du côté `s`, et son tranchant clair."""
    q = [(0.03, -0.11), (0.03, 0.11), (0.2, 0.17), (0.35, 0.33), (0.45, 0.14), (0.47, -0.06), (0.42, -0.24), (0.3, -0.36), (0.2, -0.17)]
    a.plaque((0, -ep / 2, 0), [(x * s * e, z * e) for x, z in q][:: -s], ep, mat, biseau=0.02)
    q = [(0.35, 0.33), (0.45, 0.14), (0.47, -0.06), (0.42, -0.24), (0.3, -0.36), (0.35, -0.21), (0.39, -0.05), (0.37, 0.12)]
    a.plaque((0, -ep / 2 - 0.01, 0), [(x * s * e, z * e) for x, z in q][:: -s], ep + 0.02, fil)


def ravageur2():  # Fend-crânes
    k = K(0, 0, 0, TAILLE_ORC)
    mains = ((-0.5, -0.4, 0.98), (0.36, -0.46, 0.56))
    h = corps_ravageur(k, mains)
    os_, blanc = ivoire(), matiere('craie', '#d8cfb8', '#f2ead6', 3)
    crete(k, h, noir(), 0.36)
    # Le visage peint en tête de mort
    for s in (-1, 1):
        k.baton((0.09 * s, -0.31, h.t - 0.055), (0.25 * s, -0.225, h.t - 0.07), 0.034, 0.026, blanc, 6)
        k.baton((0.06 * s, -0.27, h.t + 0.2), (0.17 * s, -0.235, h.t + 0.19), 0.03, 0.025, blanc, 6)
        for i in range(2):  # des côtes peintes sur le torse
            k.baton((0.06 * s, -0.4, 0.74 - 0.1 * i), (0.24 * s, -0.33, 0.77 - 0.1 * i), 0.026, 0.018, blanc, 6)
    col(k, matiere('fourrureN2', '#3a3434', '#5a5250', 5))
    # Un crâne sur chaque épaule
    for s, r in ((-1, 0.17), (1, 0.22)):
        crane(k, (0.43 * s, -0.05, 1.04), r)
    pointe(k, (0.52, 0, 1.18), (0.5, 0, 1), 0.24)
    h.ceinture(rouge())
    for x, r in ((-0.21, 0.075), (0, 0.1), (0.21, 0.075)):
        crane(k, (x, -0.4 + 0.3 * abs(x), 0.57), r)
    pans(k, (cuir(), pagne()))
    genoux(k, h, os_)

    def tete(a):  # un couperet ébréché, et un pic d'os
        q = [(0.02, -0.17), (0.02, 0.14), (0.22, 0.2), (0.34, 0.36), (0.52, 0.27), (0.56, 0.1), (0.5, 0.04), (0.56, -0.03), (0.54, -0.2), (0.47, -0.25), (0.51, -0.33), (0.43, -0.46), (0.24, -0.27)]
        a.plaque((0, -0.045, 0), q[::-1], 0.09, fer(), biseau=0.02)
        a.plaque((0, -0.055, 0), [(0.34, 0.36), (0.52, 0.27), (0.56, 0.1), (0.5, 0.04), (0.56, -0.03), (0.54, -0.2), (0.47, -0.25), (0.51, -0.33), (0.43, -0.46), (0.41, -0.3), (0.43, -0.1), (0.42, 0.14)][::-1], 0.11, poli())
        a.baton((0, 0, 0), (-0.34, 0, -0.05), 0.085, 0.008, os_, 8)
        a.boite((0, 0, -0.18), (0.14, 0.14, 0.32), cuir(), 0.02)
        crane(a.ici(0.02, -0.1, 0.0, 0, 0, R(60)), (0, 0, 0), 0.1)

    grande_arme(k, mains, tete, bois(), os_, cuir())
    return cadre(3.8, 1.2, 118)


def ravageur3():  # Bras sanglants
    k = K(0, 0, 0, TAILLE_ORC)
    mains = ((-0.54, -0.4, 1.04), (0.33, -0.46, 0.52))
    r, p = rouge(), peint()
    h = corps_ravageur(k, mains, manches=p, jambes=r)
    h.peau = p  # les mains rouges, elles aussi, à tous les gestes
    for s in (-1, 1):
        h.bras(s, h.mains[s])
    crete(k, h, r, 0.46, 6, 0.27)
    peintures(k, h, p)
    k.boule((0, -0.3, h.t - 0.17), (0.14, 0.03, 0.035), p)
    # Deux épaulières de fer à pointes, sur un col de fourrure
    col(k, brune(), 0.45, 0.12, 0.88)
    for s in (-1, 1):
        k.boule((0.42 * s, 0, 1.0), (0.2, 0.21, 0.16), sombre())
        k.tour((0.42 * s, 0, 0.94), [(0.212, 0), (0.212, 0.045)], fer(), 20)
        for x, z, a in ((0.37, 1.11, 5), (0.5, 1.07, 45)):
            k.baton((x * s, -0.05, z), ((x + 0.23 * math.sin(R(a))) * s, -0.07, z + 0.23 * math.cos(R(a))), 0.065, 0.006, ivoire(), 7)
    h.ceinture(sombre())
    k.tour((0, 0, 0.44), [(0.4, 0), (0.39, 0.1)], r, 24, lambda a, i: 1 + 0.06 * math.sin(8 * a))
    crane(k, (0, -0.42, 0.57), 0.095)
    pans(k, (r, sombre()), (0.3, 0.42, 0.3), -0.37)
    genoux(k, h, sombre())

    def tete(a):  # une double hache aux longues cornes, nouée de rouge
        for s, e in ((-1, 0.92), (1, 1.05)):
            lame(a, s, e, rouge(), poli())
        pointe(a, (0, 0, 0.1), (0, 0, 1), 0.3, 0.075, fer())
        a.boite((0, 0, -0.14), (0.14, 0.14, 0.28), fer(), 0.02)
        for z in (-0.27, -0.2):
            a.tour((0, 0, z), [(0.085, 0), (0.085, 0.05)], rouge(), 12)

    grande_arme(k, mains, tete, bois(), fer(), sombre(), 0.96, 0.66, 0.76)
    return cadre(3.8, 1.2, 118)


def ravageur4():  # Brutes de fer
    k = K(0, 0, 0, TAILLE_ORC)
    mains = ((-0.54, -0.42, 1.06), (0.33, -0.48, 0.52))
    f, c = sombre(), fer()
    h = corps_ravageur(k, mains, habit=f, manches=f, jambes=f, bottes=c, large=1.18, sourcils=False)
    plastron(k, h, f, c)
    k.boite((0, -0.43, 0.66), (0.07, 0.05, 0.34), c, 0.015)
    for s in (-1, 1):
        for z in (0.68, 0.8, 0.92):  # les rivets
            k.boule((0.17 * s, -0.395 + 0.3 * (z - 0.68), z), 0.028, c)
        # Des épaulières carrées, deux plaques l'une sur l'autre
        k.boite((0.46 * s, 0, 0.94), (0.36, 0.42, 0.2), f, 0.05, (0, 0, 18 * s))
        k.boite((0.46 * s, 0, 0.89), (0.4, 0.46, 0.08), c, 0.02, (0, 0, 18 * s))
        for x in (0.36, 0.53):
            pointe(k, (x * s, -0.06, 1.1), (0.35 * s, 0, 1), 0.2, 0.06, c)
    genoux(k, h, c)
    for s in (-1, 1):
        pointe(k, (0.155 * s, -0.17, 0.37), (0.1 * s, -1, 0.35), 0.15, 0.055, f)
    h.ceinture(rouge())
    pans(k, (c, rouge()), (0.24, 0.36, 0.24), -0.36, 0.22)
    heaume(k, h, f, c)
    # De courtes cornes de taureau, et un cimier de fer en scie
    corne(k, h, ((0.3, 0, 0.22), (0.5, -0.03, 0.2), (0.56, -0.1, 0.4)), c, 0.1)
    for i in range(4):
        y = -0.24 + 0.14 * i
        k.nappe([(0, y, h.t + 0.3), (0, y + 0.17, h.t + 0.3), (0, y + 0.1, h.t + 0.6 - 0.03 * i)], [(0, 1, 2)], peint(), 0.09)

    def tete(a):  # le maillet : un bloc de fer hérissé
        a.boite((0, 0, -0.19), (0.66, 0.34, 0.38), f, 0.05)
        for s in (-1, 1):
            a.boite((0.27 * s, 0, -0.215), (0.1, 0.39, 0.43), c, 0.025)
            for y, z in ((-0.1, 0.1), (-0.1, -0.1), (0.1, 0.0)):
                pointe(a, (0.3 * s, y, z), (s, 0, 0), 0.15, 0.06, c)
        pointe(a, (0, 0, 0.17), (0, 0, 1), 0.2, 0.08, c)
        crane(a.ici(0, -0.19, 0.0, 0, 0, R(54)), (0, 0, 0.03), 0.12)

    grande_arme(k, mains, tete, sombre(), c, c, 0.84, 0.62, 0.74, 0.052)
    return cadre(3.9, 1.25, 120)


def ravageur5():  # Seigneurs de guerre
    k = K(0, 0, 0, TAILLE_ORC)
    mains = ((-0.56, -0.44, 1.08), (0.34, -0.5, 0.54))
    f, c, l, o = fer_noir(), fer(), lave(), ivoire()
    h = corps_ravageur(k, mains, habit=f, manches=f, jambes=f, bottes=f, large=1.24, yeux='#ff7a1a')
    h.cape(rouge(), 0.44, 0.06)
    plastron(k, h, f, c)
    col(k, matiere('crinR', '#6e1c1a', '#a43428', 5), 0.52, 0.12, 0.92)
    for s in (-1, 1):  # des épaulières en gueules, aux crocs d'os
        k.boule((0.5 * s, -0.02, 1.04), (0.25, 0.25, 0.19), f)
        k.tour((0.5 * s, -0.02, 0.97), [(0.262, 0), (0.262, 0.05)], c, 22)
        for x, z, a in ((0.4, 1.17, 0), (0.54, 1.14, 28), (0.61, 1.04, 50)):
            k.baton((x * s, -0.06, z), ((x + 0.22 * math.sin(R(a))) * s, -0.09, z + 0.25 * math.cos(R(a))), 0.075, 0.006, o, 7)
        fissures(k, [[(0.34 * s, -0.235, 1.02), (0.43 * s, -0.255, 1.1), (0.51 * s, -0.27, 1.02), (0.6 * s, -0.235, 1.1), (0.67 * s, -0.18, 1.03)]], r=0.028)
        pointe(k, (0.16 * s, -0.17, 0.37), (0.1 * s, -1, 0.35), 0.16, 0.06, o)
    genoux(k, h, f)
    h.ceinture(c)
    crane(k, (-0.22, -0.4, 0.5), 0.08)
    crane(k, (0.22, -0.4, 0.5), 0.08)
    pans(k, (f, rouge()), (0.26, 0.44, 0.26), -0.37, 0.24)
    # La couronne de fer : de grandes cornes, des pointes, une braise au front
    t = h.t
    k.boule((0, 0.04, t + 0.1), (0.315, 0.3, 0.26), noir())
    k.tour((0, 0, t + 0.1), [(0.335, 0), (0.35, 0.13)], f, 26)
    for i in range(7):
        a = R(-75 + 25 * i)
        k.baton((0.33 * math.sin(a), -0.33 * math.cos(a), t + 0.2), (0.39 * math.sin(a), -0.39 * math.cos(a), t + (0.5 if i % 2 else 0.38)), 0.065, 0.006, f, 6)
    k.boule((0, -0.355, t + 0.17), (0.065, 0.04, 0.065), l)
    corne(k, h, ((0.3, 0, 0.18), (0.56, 0, 0.24), (0.66, -0.04, 0.5), (0.54, -0.06, 0.78)), o, 0.12)

    def tete(a):  # la hache du seigneur : un cœur de braise
        for s, e in ((-1, 0.92), (1, 1.06)):
            lame(a, s, e, f, l, 0.1)
            a.baton((0.1 * s, -0.06, 0), (0.3 * s, -0.06, 0.07), 0.022, 0.014, l, 6)
            a.baton((0.1 * s, -0.06, 0), (0.28 * s, -0.06, -0.1), 0.022, 0.014, l, 6)
        pointe(a, (0, 0, 0.1), (0, 0, 1), 0.3, 0.085, c)
        a.boite((0, 0, -0.17), (0.16, 0.16, 0.34), c, 0.025)
        a.boule((0, -0.1, 0), 0.085, l)

    grande_arme(k, mains, tete, sombre(), o, c, 0.92, 0.66, 0.76, 0.052)
    halo(k, (-0.7, -0.9, 1.4), (1, 0.5, 0.2), 9)
    return cadre(4.0, 1.3, 122)


# --- Lanceurs de javelots ---


def tige(k, b, d, e, hampe, fer_, barbes=None, r=0.034, arriere=0.66, avant=0.2):
    """Un javelot tenu en `b` : sa hampe, son large fer, et des barbes pour qu'il ne ressorte pas."""
    b, d = Vector(b), Vector(d).normalized()
    q = b + d * avant
    k.baton(b - d * arriere, q, r, r, hampe, 8)
    k.baton(q, q + d * 0.08 * e, r * 1.2, 0.1 * e, fer_, 4)
    k.baton(q + d * 0.08 * e, q + d * 0.36, 0.1 * e, 0.004, fer_, 4)
    if barbes:
        n = d.cross(Vector((0, 1, 0))).normalized()
        for s in (-1, 1):
            for j in (0.0, 0.13):
                k.baton(q - d * j, q - d * (j + 0.11) + n * s * 0.13, 0.035, 0.005, barbes, 6)


def javelot(k, e, hampe, fer_, plumes, barbes=None, r=0.036, arriere=0.66, avant=0.2):
    """Le javelot prêt à partir, dans la main levée."""
    d, m = Vector((-0.86, -0.1, 0.34)).normalized(), Vector((-0.68, -0.3, 1.17))
    n = len(bpy.context.scene.objects)
    tige(k, m, d, e, hampe, fer_, barbes, r, arriere, avant)
    for s in (-1, 1):
        k.plume(tuple(m - d * (arriere - 0.06)), (0.7, 0, 0.5 * s - 0.2), 0.26, 0.12, plumes)
    SUIVI['arme'] = list(bpy.context.scene.objects)[n:]


def faisceau(k, n, ecart, haut, hampe, fer_, e=1.1, etui=None, cranes=0, r=0.03, cote=0.0):
    """Les javelots de réserve, en éventail derrière l'épaule ; `cote` : de combien ceux des bords sont plus courts."""
    for i in range(n):
        a = R(ecart[0] + (ecart[1] - ecart[0]) * i / max(1, n - 1))
        d = Vector((math.sin(a), 0, math.cos(a)))
        b = Vector((0.06, 0.3 + 0.03 * (i % 2), 0.6))
        l = haut - 0.08 * (i % 2) - cote * (2 * i / max(1, n - 1) - 1) ** 2
        tige(k, b + d * l, d, e, hampe, fer_, None, r, l, 0.0)
        if i < cranes:
            crane(k, tuple(b + d * (l - 0.06) + Vector((0, -0.05, 0))), 0.115)
    k.baton((0.02, 0.3, 0.5), (0.14, 0.3, 1.1), 0.15, 0.19, etui or cuir(), 12)


def corps_lanceur(k, **kw):
    p = peau()
    h = Homme(k, 'orc', **(dict(habit=cuir(), manches=p, jambes=pagne(), large=0.98, mains=((-0.68, -0.26, 1.16), (0.44, -0.4, 0.64)), yeux='#a06a1a') | kw))
    h.sourcils(p, 0.045)
    return h


def crocs(k, n=5, l=0.16, mat=None):
    for i in range(n):  # un collier de crocs
        a = R(-44 + 88 * i / (n - 1))
        k.baton((0.3 * math.sin(a), -0.28 * math.cos(a) - 0.03, 0.92), (0.33 * math.sin(a), -0.34 * math.cos(a) - 0.05, 0.92 - l), 0.038, 0.006, mat or ivoire(), 7)


def lanceur_de_javelots2():  # Perce-cuirs
    k = K(0, 0, 0, TAILLE_ORC)
    o, poil = ivoire(), matiere('pelage', '#a87c48', '#d0a468', 4)
    h = corps_lanceur(k)
    faisceau(k, 4, (-22, 32), 1.06, bois(), o, 1.2)
    # Une tête de fauve sur le crâne, et sa peau sur les épaules
    t = h.t
    k.boule((0, 0.05, t + 0.15), (0.35, 0.33, 0.25), poil, 0.1, 3)
    k.baton((0, -0.2, t + 0.25), (0, -0.44, t + 0.2), 0.17, 0.11, poil, 12)
    k.boule((0, -0.46, t + 0.23), (0.06, 0.04, 0.045), noir())
    for s in (-1, 1):
        k.baton((0.06 * s, -0.33, t + 0.33), (0.2 * s, -0.27, t + 0.4), 0.035, 0.025, noir(), 6)
        k.baton((0.2 * s, 0.02, t + 0.3), (0.36 * s, 0.04, t + 0.58), 0.12, 0.01, poil, 7)
        k.baton((0.09 * s, -0.42, t + 0.14), (0.1 * s, -0.46, t - 0.03), 0.042, 0.005, o, 6)
        for i in range(3):  # son pelage rayé
            a = R(20 + 26 * i)
            k.baton((0.35 * math.sin(a) * s, -0.1, t + 0.15 + 0.26 * math.cos(a)), (0.35 * math.sin(a) * s, 0.12, t + 0.15 + 0.26 * math.cos(a)), 0.03, 0.02, matiere('rayure', '#3a2a1e', '#54402e', 4), 6)
    col(k, poil, 0.47, 0.12)
    crocs(k, 5, 0.18)
    for s in (-1, 1):
        k.baton((0.1 * s, -0.305, t - 0.05), (0.24 * s, -0.23, t - 0.09), 0.024, 0.018, peint(), 6)
    h.ceinture(rouge())
    pans(k, (poil, pagne()), (0.27, 0.36, 0.27), -0.3, 0.22)
    javelot(k, 1.25, bois(), o, rouge(), o)
    # Un bouclier de peau tendue, lacé sur un cadre d'os
    p = k.ici(0.44, -0.52, 0.62, R(-10))
    f = lambda e: [(e * 0.27 * math.sin(TAU * i / 14), e * 0.4 * math.cos(TAU * i / 14)) for i in range(14)]
    p.plaque((0, 0.02, 0), f(1.12), 0.07, bois(), biseau=0.02)
    p.plaque((0, -0.03, 0), f(0.94), 0.07, matiere('peauT', '#c09a68', '#e2c290', 3), biseau=0.02)
    for s in (-1, 1):
        p.baton((-0.14 * s, -0.045, 0.2), (0.14 * s, -0.045, -0.2), 0.035, 0.035, peint(), 6)
    for i in range(7):
        a = TAU * i / 7
        p.boule((0.285 * math.sin(a), -0.03, 0.425 * math.cos(a)), 0.035, o)
    return cadre(3.6, 1.15, 114)


def lanceur_de_javelots3():  # Javelots noirs
    k = K(0, 0, 0, TAILLE_ORC)
    n, f = matiere('drapN', '#24232c', '#3c3a48', 3), fer_noir()
    h = corps_lanceur(k, habit=n, jambes=n, yeux='#ff5a2a')
    faisceau(k, 5, (-34, 24), 1.08, sombre(), f, 1.4, n)
    # Une capuche noire, ourlée de rouge, et le visage barré de noir
    t = h.t
    k.boule((0, 0.08, t + 0.08), (0.36, 0.33, 0.33), n)
    for i in range(7):  # une gerbe de plumes de corbeau
        a = R(-54 + 18 * i)
        k.plume((0.1 * math.sin(a), 0.12, t + 0.3), (math.sin(a), 0.12, math.cos(a)), 0.5 if i % 2 else 0.4, 0.17, rouge() if i == 3 else f if i % 2 else n)
    k.tour((0, -0.02, t + 0.1), [(0.345, 0), (0.33, 0.14)], rouge(), 26)
    k.tour((0, -0.045, t - 0.03), [(0.296, 0), (0.296, 0.11)], matiere('suie', '#1c1a20', '#2e2a32', 3), 24)
    h.yeux('#ff5a2a')
    col(k, n, 0.46, 0.1)
    k.tour((0, 0, 0.8), [(0.455, 0), (0.455, 0.035)], rouge(), 28, lambda a, i: 1 + 0.1 * math.sin(10 * a))
    for s in (-1, 1):  # des plumes de corbeau sur les épaules
        for i in range(4):
            k.plume((0.33 * s, -0.08 + 0.02 * i, 1.0), (s, -0.25 + 0.12 * i, 0.62 - 0.42 * i), 0.34, 0.15, f if i % 2 else n, (0, -1, 0.6))
    crocs(k, 5, 0.18, fer())
    h.ceinture(rouge())
    pans(k, (n, rouge()), (0.3, 0.38, 0.3), -0.3, 0.22)
    genoux(k, h, f)
    javelot(k, 1.5, sombre(), f, rouge(), fer(), 0.042)
    # Une rondache de fer noir, griffée de rouge
    p = k.ici(0.43, -0.52, 0.64, R(-12), e=0.94)
    p.tour((0, 0.04, 0), [(0.3, 0), (0.3, 0.06), (0.27, 0.09)], fer(), 24, rot=(0, 90, 0))
    p.tour((0, 0.0, 0), [(0.25, 0), (0.25, 0.06), (0.1, 0.1)], f, 24, rot=(0, 90, 0))
    for i in range(3):
        p.baton((-0.15 + 0.12 * i, -0.09, 0.17), (-0.08 + 0.1 * i, -0.09, -0.17), 0.034, 0.012, peint(), 6)
    for i in range(8):
        a = TAU * i / 8
        p.baton((0.28 * math.cos(a), -0.02, 0.28 * math.sin(a)), (0.38 * math.cos(a), -0.05, 0.38 * math.sin(a)), 0.045, 0.005, fer(), 6)
    return cadre(3.6, 1.15, 114)


def lanceur_de_javelots4():  # Empaleurs
    k = K(0, 0, 0, TAILLE_ORC)
    f, c, o = sombre(), fer(), ivoire()
    h = corps_lanceur(k, habit=f, jambes=f, bottes=c, large=1.06, yeux='#a02a1a')
    faisceau(k, 4, (-42, 24), 1.24, bois(), c, 1.5, cranes=4)
    plastron(k, h, f, c)
    crocs(k, 5, 0.18)
    for s, e in ((-1, 0.9), (1, 1.1)):
        k.boule((0.4 * s, 0, 1.0), (0.2 * e, 0.2 * e, 0.16 * e), c)
        pointe(k, (0.44 * s, 0.02, 1.1), (0.55 * s, 0, 1), 0.24, 0.065)
    genoux(k, h, c)
    h.ceinture(rouge())
    pans(k, (c, rouge()), (0.24, 0.36, 0.24), -0.34, 0.22)
    # Un casque en pointe, et sa jugulaire de crocs
    casque(h, f, nasal=True, bord=False)
    k.tour((0, 0, h.t + 0.05), [(0.345, 0), (0.345, 0.08)], c, 24)
    k.baton((0, 0, h.t + 0.34), (0, 0, h.t + 0.64), 0.12, 0.006, c, 8)
    k.tour((0, 0, h.t + 0.36), [(0.14, 0), (0.14, 0.06)], peint(), 14)
    for s in (-1, 1):
        k.boite((0.3 * s, -0.06, h.t - 0.2), (0.07, 0.24, 0.26), f, 0.025)
        for i in range(2):
            pointe(k, (0.24 * s, -0.16 + 0.16 * i, h.t + 0.18), (s, -0.3 + 0.4 * i, 0.5), 0.24, 0.055)
    javelot(k, 1.7, bois(), c, peint(), c, 0.046)
    # Un haut bouclier de fer, aux dents de pieux, et son crâne
    p = k.ici(0.46, -0.54, 0.58, R(-12))
    forme = [(-0.27, -0.37), (0, -0.48), (0.27, -0.37), (0.31, 0.3), (0.2, 0.52), (0.1, 0.34), (0, 0.6), (-0.1, 0.34), (-0.2, 0.52), (-0.31, 0.3)]
    p.plaque((0, 0.02, 0), forme, 0.09, c, biseau=0.02)
    p.plaque((0, -0.03, -0.02), [(x * 0.8, min(z * 0.84, 0.25)) for x, z in forme if z != 0.34], 0.08, f, biseau=0.015)
    crane(p, (0, -0.09, 0.03), 0.14)
    for s in (-1, 1):
        p.baton((0.2 * s, -0.05, -0.34), (-0.2 * s, -0.06, 0.24), 0.03, 0.03, peint(), 6)
    return cadre(3.7, 1.2, 116)


def lanceur_de_javelots5():  # Pluies de fer
    k = K(0, 0, 0, TAILLE_ORC)
    f, c, o, l = fer_noir(), fer(), ivoire(), lave()
    h = corps_lanceur(k, habit=f, manches=peau(), jambes=f, bottes=f, large=1.1, yeux='#ff7a1a')
    faisceau(k, 7, (-46, 41), 1.28, sombre(), l, 1.4, f, cote=0.46)
    h.cape(rouge(), 0.56, 0.08)
    plastron(k, h, f, c)
    col(k, matiere('crinR', '#6e1c1a', '#a43428', 5), 0.45, 0.13, 0.9)
    crocs(k, 7, 0.17)
    for s in (-1, 1):
        k.boule((0.44 * s, -0.02, 1.02), (0.2, 0.2, 0.15), f)
        k.tour((0.44 * s, -0.02, 0.96), [(0.212, 0), (0.212, 0.045)], c, 20)
    genoux(k, h, c)
    h.ceinture(c)
    crane(k, (0, -0.4, 0.56), 0.095, yeux=l)
    pans(k, (f, rouge()), (0.28, 0.42, 0.28), -0.35, 0.23)
    # Un demi-masque de fer, et un cimier de pointes ardentes
    t = h.t
    casque(h, f, nasal=True, bord=False)
    k.tour((0, 0, t + 0.06), [(0.345, 0), (0.345, 0.08)], c, 24)
    for i in range(5):
        a = R(-60 + 30 * i)
        q = (0.25 * math.sin(a), -0.1, t + 0.12 + 0.25 * math.cos(a))
        k.baton(q, (0.5 * math.sin(a), -0.13, t + 0.12 + (0.5 if i % 2 else 0.62) * math.cos(a)), 0.08, 0.006, c if i % 2 else o, 7)
    k.boule((0, -0.35, t + 0.21), (0.06, 0.04, 0.065), l)
    javelot(k, 1.6, sombre(), l, peint(), None, 0.05, avant=0.12)
    # Une gueule de fer pour bouclier
    p = k.ici(0.46, -0.54, 0.6, R(-12))
    p.tour((0, 0.05, 0), [(0.33, 0), (0.33, 0.07), (0.3, 0.1)], c, 26, rot=(0, 90, 0))
    p.tour((0, 0.0, 0), [(0.28, 0), (0.28, 0.06), (0.12, 0.11)], f, 26, rot=(0, 90, 0))
    for s in (-1, 1):
        p.plaque((0, -0.11, 0.06), [(0.04 * s, 0), (0.19 * s, 0.1), (0.17 * s, -0.01)][:: s], 0.05, l)
        p.courbe([(0.2 * s, -0.04, 0.2), (0.31 * s, -0.08, 0.3), (0.29 * s, -0.1, 0.46)], (0.06, 0.008), o, 4)
    for i in range(5):
        x = -0.14 + 0.07 * i
        p.baton((x, -0.1, -0.06), (x, -0.13, -0.2 + 0.25 * abs(x)), 0.034, 0.005, o, 6)
    halo(k, (-0.3, -0.9, 1.7), (1, 0.5, 0.2), 9)
    return cadre(3.9, 1.3, 120)


# --- Cavaliers de sangliers ---


def sanglier(k, poil, soies, groin, defense, oeil=None, e=1.0, double=False, crin=1.0):
    """Le sanglier du rang I, avec ses couleurs et des défenses `e` fois plus grosses ; `double` : deux paires ; `crin` : la hauteur des soies."""
    oeil = oeil or rouge_vif()
    k.pattes(poil, noir(), ((0.42, 0.2, 0.06), (0.48, -0.21, 0.12), (-0.5, 0.2, -0.06), (-0.46, -0.21, 0.03)), (0.17, 0.1), 0.58, (0.12, 0.11, 0.08))
    k.boule((-0.12, 0, 0.82), (0.66, 0.36, 0.38), poil, 0.08, 2)
    k.boule((0.36, 0, 0.9), (0.44, 0.38, 0.44), poil, 0.1, 4)
    k.boule((0.74, 0, 0.88), (0.34, 0.3, 0.31), poil)
    k.baton((0.82, 0, 0.84), (1.22, 0, 0.68), 0.24, 0.145, poil, 14)
    k.baton((1.2, 0, 0.69), (1.27, 0, 0.66), 0.15, 0.145, groin, 14)
    for s in (-1, 1):
        k.boule((1.285, 0.055 * s, 0.67), (0.02, 0.025, 0.035), noir())
        k.oeil((0.98, 0.215 * s, 0.97), 0.055, oeil, (1, 0.7 * s, 0))
        k.baton((0.62, 0.18 * s, 1.08), (0.5, 0.34 * s, 1.34), 0.11, 0.01, poil, 7)
        k.courbe([(1.06, 0.13 * s, 0.62), (1.18, 0.28 * s, 0.58), (1.25, (0.27 + 0.06 * e) * s, 0.6 + 0.18 * e), (1.15, (0.24 + 0.06 * e) * s, 0.6 + 0.36 * e)], (0.06 * e, 0.008), defense, 4)
        if double:
            k.courbe([(0.94, 0.16 * s, 0.66), (1.0, 0.34 * s, 0.62), (1.04, 0.42 * s, 0.8), (0.96, 0.42 * s, 0.98)], (0.06, 0.007), defense, 4)
    for i in range(6):
        for d in (-0.05, 0.05):
            k.baton((0.8 - 0.08 * i, d, 1.12 + 0.025 * i), (0.66 - 0.09 * i, d * 2.4, 1.12 + 0.33 * crin + 0.02 * i), 0.09, 0.006, soies, 6)
    k.courbe([(-0.74, 0, 0.94), (-0.9, 0, 1.02), (-0.95, 0.04, 0.9), (-0.9, 0, 0.82)], (0.04, 0.015), poil, 4)


def chanfrein(k, mat, bord, oeil=None):
    """Le front et le museau du sanglier, sous le fer."""
    k.boule((0.79, 0, 0.95), (0.3, 0.285, 0.275), mat)
    k.baton((0.9, 0, 0.94), (1.19, 0, 0.78), 0.2, 0.105, mat, 12)
    k.tour((1.13, 0, 0.77), [(0.17, 0), (0.17, 0.045)], bord, 16, rot=(0, 0, 112))
    for s in (-1, 1):
        k.oeil((1.02, 0.2 * s, 1.0), 0.06, oeil or rouge_vif(), (1, 0.7 * s, 0))


def corps_cavalier(k, sourcils=True, **kw):
    p = peau()
    c, h = en_selle(k, 0.66, race='orc', **(dict(habit=p, manches=p, mains=((-0.64, -0.16, 1.06), (0.34, -0.42, 0.7)), yeux='#a02a1a') | kw))
    if sourcils:
        h.sourcils(p, 0.045)
    return c, h


def masse_(c, hampe, penche=12, long=0.6, r=0.044):
    """Le manche de l'arme brandie ; le fer se pose à 0.7 de haut."""
    SUIVI['avant_arme'] = len(bpy.context.scene.objects)
    a = c.ici(-0.66, -0.2, 1.06, 0, 0, R(-penche))
    a.baton((0, 0, -0.36), (0, 0, long), r, r, hampe, 8)
    a.boule((0, 0, -0.38), r * 1.6, fer())
    return a


def saisie():
    """Tout ce qui a été posé depuis `avant_arme` est l'arme : le geste n'oubliera pas une pointe."""
    SUIVI['arme'] = list(bpy.context.scene.objects)[SUIVI['avant_arme'] :]


def cavalier_de_sanglier2():  # Défenses de fer
    k = K(-0.04, 0.05, -34, 1.12)
    f, c_ = fer(), sombre()
    sanglier(k, matiere('soieR', '#6e4226', '#96603a', 4), matiere('soieR2', '#3a2014', '#58321e', 4), matiere('groinS', '#a87060', '#c89484', 3), poli(), e=1.45)
    for s in (-1, 1):  # les défenses sont gainées de fer, et l'anneau au groin
        k.boule((1.08, 0.15 * s, 0.63), (0.1, 0.08, 0.1), c_)
        k.boule((0.5, 0.3 * s, 0.84), (0.21, 0.13, 0.22), f)
        k.baton((0.58, 0.38 * s, 0.86), (0.76, 0.6 * s, 0.9), 0.07, 0.006, ivoire(), 7)
    k.tour((1.3, 0, 0.56), [(0.075, -0.015), (0.075, 0.015)], or_(), 14, rot=(0, 0, 90))
    k.boule((0.84, 0, 1.06), (0.2, 0.2, 0.15), f)
    selle(k, pagne(), rouge(), cuir(), noir(), 1.06, 0.38)
    c, h = corps_cavalier(k)
    # Un bonnet de fer, deux défenses de sanglier sur les joues, une queue de crin rouge
    casque(h, f, nasal=True, bord=True)
    corne(c, h, ((0.3, -0.06, -0.06), (0.46, -0.18, -0.06), (0.5, -0.24, 0.14), (0.42, -0.24, 0.3)), None, 0.08)
    c.baton((0, 0, h.t + 0.36), (0, 0.02, h.t + 0.48), 0.06, 0.07, c_, 10)
    c.courbe([(0, 0.02, h.t + 0.46), (-0.1, 0.04, h.t + 0.55), (-0.3, 0.06, h.t + 0.48), (-0.46, 0.08, h.t + 0.22)], (0.12, 0.02), rouge(), 4)
    for s in (-1, 1):
        c.baton((0.1 * s, -0.31, h.t - 0.05), (0.24 * s, -0.23, h.t - 0.09), 0.024, 0.018, peint(), 6)
        c.boule((0.38 * s, 0, 0.98), (0.21, 0.21, 0.15), c_)
        pointe(c, (0.42 * s, 0, 1.06), (0.5 * s, 0, 1), 0.22)
    col(c, brune(), 0.43)
    h.ceinture(rouge())
    # Une masse à ailettes de fer
    a = masse_(c, bois())
    a.baton((0, 0, 0.5), (0, 0, 0.9), 0.1, 0.1, c_, 10)
    for i in range(6):
        u = TAU * i / 6
        m = a.ici(0, 0, 0.7, u)
        m.plaque((0, -0.03, 0), [(0.07, -0.2), (0.19, -0.13), (0.26, 0.04), (0.14, 0.2), (0.07, 0.2)], 0.06, f, biseau=0.01)
    pointe(a, (0, 0, 0.88), (0, 0, 1), 0.16, 0.08, f)
    saisie()
    return cadre(4.3, 1.3, 128)


def cavalier_de_sanglier3():  # Groins sanglants
    k = K(-0.04, 0.05, -34, 1.12)
    p, r, n = peint(), rouge(), matiere('soieN', '#2a2628', '#464044', 4)
    sanglier(k, n, r, p, ivoire(), jaune(), e=1.35, crin=1.1)
    k.baton((1.04, 0, 0.765), (1.215, 0, 0.695), 0.192, 0.155, p, 14)  # le groin peint, et les flancs
    for s in (-1, 1):
        k.tube([(1.08, 0.15 * s, 0.8), (0.92, 0.25 * s, 0.86), (0.72, 0.3 * s, 0.94)], (0.035, 0.025), p, 6)
        for i in range(3):
            k.tube([(-0.44 - 0.1 * i, 0.29 * s, 1.02), (-0.48 - 0.09 * i, 0.345 * s, 0.86), (-0.44 - 0.08 * i, 0.32 * s, 0.68)], (0.034, 0.028), p, 6)
        k.boule((0.5, 0.31 * s, 0.84), (0.2, 0.12, 0.2), sombre())
        k.baton((0.58, 0.38 * s, 0.86), (0.74, 0.6 * s, 0.9), 0.065, 0.006, ivoire(), 7)
    selle(k, r, ivoire(), cuir(), noir(), 1.06, 0.38)
    c, h = corps_cavalier(k)
    # La hure d'un sanglier sur la tête, le groin rouge
    t = h.t
    c.boule((0, 0.05, t + 0.16), (0.35, 0.33, 0.25), n, 0.08, 3)
    c.baton((0, -0.18, t + 0.27), (0, -0.46, t + 0.24), 0.19, 0.125, n, 12)
    c.baton((0, -0.44, t + 0.242), (0, -0.5, t + 0.236), 0.14, 0.135, p, 12)
    for s in (-1, 1):
        c.boule((0.05 * s, -0.505, t + 0.24), (0.025, 0.015, 0.035), noir())
        c.boule((0.14 * s, -0.27, t + 0.38), 0.04, jaune())
        c.baton((0.2 * s, 0, t + 0.3), (0.38 * s, 0.04, t + 0.48), 0.1, 0.01, n, 7)
        c.courbe([(0.13 * s, -0.38, t + 0.17), (0.26 * s, -0.42, t + 0.15), (0.29 * s, -0.43, t + 0.34)], (0.05, 0.006), ivoire(), 4)
        c.boule((0.38 * s, 0, 0.98), (0.2, 0.2, 0.15), sombre())
        pointe(c, (0.42 * s, 0, 1.06), (0.5 * s, 0, 1), 0.22)
        c.baton((0.05 * s, -0.36, 0.68), (0.25 * s, -0.27, 0.82), 0.032, 0.024, p, 6)
    for i in range(4):
        c.baton((0, -0.06 + 0.1 * i, t + 0.36 - 0.02 * i), (0, 0.06 + 0.13 * i, t + 0.53 - 0.05 * i), 0.08, 0.01, r, 7)
    peintures(c, h, p)
    col(c, n, 0.43)
    h.ceinture(r)
    # Un gourdin clouté, noué de drap rouge
    a = masse_(c, bois(), 9, 0.3)
    a.tour((0, 0, 0.18), [(0.06, 0), (0.13, 0.3), (0.19, 0.62), (0.15, 0.74), (0.05, 0.78)], bois(), 16)
    for z, q in ((0.46, 0.13), (0.72, 0.18)):
        a.tour((0, 0, z), [(q + 0.02, 0), (q + 0.03, 0.07)], p if z < 0.5 else sombre(), 16)
    for i in range(7):
        u = TAU * i / 7
        for z in (0.62, 0.85):
            v = u + (0.45 if z > 0.7 else 0)
            pointe(a, (0.14 * math.cos(v), 0.14 * math.sin(v), z), (math.cos(v), math.sin(v), 0.1), 0.16, 0.05, poli())
    saisie()
    return cadre(4.3, 1.3, 128)


def cavalier_de_sanglier4():  # Charges brutales
    k = K(-0.04, 0.05, -34, 1.12)
    f, c_ = sombre(), fer()
    sanglier(k, matiere('soieG', '#4c4038', '#6c5c50', 4), noir(), matiere('groinS', '#a87060', '#c89484', 3), c_, e=1.4, crin=0.7)
    # Le sanglier tout bardé de fer, un éperon au front
    k.boule((-0.46, 0, 0.84), (0.36, 0.39, 0.38), f)
    k.boule((0.38, 0, 0.9), (0.42, 0.42, 0.42), f)
    chanfrein(k, f, c_)
    k.baton((1.0, 0, 1.1), (1.3, 0, 1.36), 0.1, 0.006, poli(), 8)
    for s in (-1, 1):
        for x, z in ((0.34, 0.66), (0.5, 0.95)):
            k.baton((x, 0.36 * s, z), (x + 0.14, 0.64 * s, z + 0.04), 0.075, 0.006, c_, 7)
        for x in (-0.7, -0.5, -0.3):
            k.boule((x, 0.4 * s - (0.05 * s if x == -0.7 else 0), 0.84), 0.032, c_)
        for i in range(2):
            pointe(k, (-0.56 - 0.12 * i, 0.2 * s, 1.14 - 0.06 * i), (-0.5, 0.5 * s, 1), 0.2, 0.065, c_)
        k.boule((0.49, 0.2 * s, 0.3), (0.13, 0.13, 0.17), f)
    for x, q in ((-0.2, 0.395), (0.64, 0.39)):
        k.tour((x, 0, 0.86), [(q, 0), (q, 0.06)], c_, 24, rot=(0, 0, 90))
    selle(k, rouge(), c_, f, c_, 1.08, 0.4)
    c, h = corps_cavalier(k, habit=f, manches=f, large=1.0, sourcils=False)
    plastron(c, h, f, c_)
    for s in (-1, 1):
        c.boite((0.42 * s, 0, 0.94), (0.33, 0.38, 0.18), f, 0.05, (0, 0, 18 * s))
        c.boite((0.42 * s, 0, 0.9), (0.36, 0.41, 0.07), c_, 0.02, (0, 0, 18 * s))
        pointe(c, (0.48 * s, 0, 1.1), (0.5 * s, 0, 1), 0.2, 0.065, c_)
    h.ceinture(rouge())
    heaume(c, h, f, c_)
    # Des cornes de bélier en fer, basses sur les tempes
    corne(c, h, ((0.28, 0.02, 0.22), (0.5, 0.06, 0.28), (0.62, 0.0, 0.1), (0.54, -0.14, -0.04), (0.44, -0.2, 0.06)), c_, 0.11)
    for i in range(4):
        c.baton((0, -0.14 + 0.1 * i, h.t + 0.36 - 0.02 * i), (0, -0.08 + 0.17 * i, h.t + 0.6 - 0.05 * i), 0.085, 0.012, peint(), 7)
    # Le grand marteau
    a = masse_(c, f, 9, 0.62, 0.048)
    a.boite((0, 0, 0.56), (0.48, 0.3, 0.32), f, 0.045)
    for s in (-1, 1):
        a.boite((0.19 * s, 0, 0.54), (0.09, 0.34, 0.36), c_, 0.02)
        pointe(a, (0.22 * s, 0, 0.72), (s, 0, 0), 0.15, 0.09, c_)
    a.boite((0, -0.15, 0.66), (0.12, 0.05, 0.12), peint(), 0.01)
    pointe(a, (0, 0, 0.86), (0, 0, 1), 0.1, 0.08, c_)
    saisie()
    return cadre(4.3, 1.3, 128)


def cavalier_de_sanglier5():  # Maîtres des hardes
    k = K(-0.04, 0.05, -34, 1.12)
    f, c_, l, o = fer_noir(), fer(), lave(), ivoire()
    sanglier(k, matiere('soieB', '#2c2224', '#4a3a3a', 4), l, matiere('groinN', '#6a4038', '#8c5c50', 3), o, l, e=1.55, double=True, crin=1.05)
    # Une barde d'os et de fer noir, fendue de braises
    k.boule((-0.46, 0, 0.84), (0.35, 0.385, 0.37), f)
    k.boule((0.84, 0, 1.0), (0.24, 0.24, 0.22), o)
    k.baton((0.92, 0, 1.0), (1.16, 0, 0.82), 0.16, 0.09, o, 10)
    for s in (-1, 1):
        k.oeil((1.04, 0.19 * s, 0.99), 0.06, l, (1, 0.7 * s, 0))
        k.boule((0.44, 0.27 * s, 0.9), (0.28, 0.17, 0.3), f)
        fissures(k, [[(0.3, 0.445 * s, 0.82), (0.4, 0.455 * s, 0.94), (0.5, 0.45 * s, 0.86), (0.58, 0.41 * s, 0.98)],
                     [(-0.66, 0.34 * s, 0.78), (-0.56, 0.385 * s, 0.9), (-0.46, 0.4 * s, 0.8), (-0.36, 0.39 * s, 0.92)]], r=0.026)
        for i in range(3):
            k.baton((-0.36 - 0.15 * i, 0.22 * s, 1.14 - 0.06 * i), (-0.44 - 0.19 * i, 0.38 * s, 1.36 - 0.1 * i), 0.065, 0.006, o, 7)
    for i in range(5):  # un collier de crocs
        a = R(-64 + 32 * i)
        k.baton((0.66, 0.38 * math.sin(a), 0.86 - 0.38 * math.cos(a)), (0.72, 0.45 * math.sin(a), 0.82 - 0.5 * math.cos(a)), 0.055, 0.006, o, 6)
    selle(k, rouge(), or_(), f, f, 1.07, 0.38)
    c, h = corps_cavalier(k, habit=f, manches=peau(), large=1.02, yeux='#ff7a1a')
    h.cape(rouge(), 0.62, 0.3)
    plastron(c, h, f, c_)
    crane(c, (0, -0.4, 0.78), 0.1, yeux=l)
    col(c, matiere('crinR', '#6e1c1a', '#a43428', 5), 0.5, 0.13, 0.9)
    for s in (-1, 1):
        crane(c, (0.47 * s, -0.04, 1.05), 0.17, yeux=l)
        pointe(c, (0.5 * s, 0.02, 1.16), (0.6 * s, 0, 1), 0.2)
    h.ceinture(or_())
    # Un crâne de grand sanglier pour couronne, ses quatre défenses dressées
    t = h.t
    c.boule((0, 0.04, t + 0.17), (0.335, 0.32, 0.23), o)
    c.baton((0, -0.18, t + 0.26), (0, -0.46, t + 0.2), 0.18, 0.1, o, 12)
    for s in (-1, 1):
        c.boule((0.13 * s, -0.29, t + 0.31), (0.055, 0.04, 0.05), l)
        c.boule((0.045 * s, -0.46, t + 0.2), (0.025, 0.02, 0.035), noir())
        c.courbe([(0.26 * s, 0, t + 0.24), (0.5 * s, -0.02, t + 0.2), (0.6 * s, -0.06, t + 0.39)], (0.095, 0.01), o, 4)
        c.courbe([(0.13 * s, -0.38, t + 0.12), (0.26 * s, -0.43, t + 0.1), (0.29 * s, -0.44, t + 0.3)], (0.05, 0.006), o, 4)
    for i in range(4):
        c.baton((0, -0.08 + 0.1 * i, t + 0.34 - 0.02 * i), (0, 0.0 + 0.16 * i, t + 0.54 - 0.05 * i), 0.085, 0.01, rouge(), 7)
    # La masse : une boule de fer fendue, pleine de braises
    a = masse_(c, f, 8, 0.62, 0.05)
    a.boule((0, 0, 0.72), 0.2, l)
    for i in range(6):
        u = TAU * i / 6
        m = a.ici(0, 0, 0.72, u)
        m.plaque((0, -0.045, 0), [(0.06, -0.25), (0.2, -0.17), (0.27, 0), (0.2, 0.17), (0.06, 0.25)], 0.09, f, biseau=0.015)
        pointe(m, (0.25, 0, 0), (1, 0, 0), 0.11, 0.055, o)
    pointe(a, (0, 0, 0.93), (0, 0, 1), 0.13, 0.08, o)
    saisie()
    halo(k, (1.1, -0.8, 1.5), (1, 0.5, 0.2), 9)
    return cadre(4.4, 1.32, 130)


# --- Crache-braises ---


def corps_cracheur(k, robe, ourlet, large=1.0, **kw):
    """La robe et son ourlet dentelé, le corps d'un orc sans casque."""
    h = Homme(k, 'orc', **(dict(robe=robe, habit=robe, manches=peau(), mains=((-0.66, -0.32, 0.84), (0.5, -0.4, 0.66)), yeux='#ff8a1a', large=large) | kw))
    h.sourcils(kw.get('manches') or peau(), 0.05)
    k.tour((0, 0, 0.04), [(0.525 * large, 0), (0.51 * large, 0.07)], ourlet, 30, lambda a, i: 1 + 0.09 * math.sin(11 * a))
    return h


def brasero(k, mat, bord, z=1.2, e=1.0, pied=0.4):
    """Une hampe, et la coupe de fer où brûle le feu ; rend le repère de la coupe."""
    SUIVI['avant_arme'] = len(bpy.context.scene.objects)
    k.baton((-0.66, -0.36, pied), (-0.7, -0.36, z), 0.048, 0.055, bois(), 8)
    b = k.ici(-0.705, -0.36, z, e=e)
    b.tour((0, 0, -0.04), [(0.06, 0), (0.17, 0.08), (0.21, 0.2)], mat, 18)
    b.tour((0, 0, 0.13), [(0.225, 0), (0.225, 0.05)], bord, 18)
    return b


def fumee(k, q, e, mat):
    for x, z, r in ((0, 0, 0.13), (0.09, 0.15, 0.11), (-0.06, 0.28, 0.12), (0.05, 0.43, 0.085), (0.15, 0.53, 0.055)):
        k.boule((q[0] + x * e, q[1], q[2] + z * e), (r * e, r * e * 0.85, r * e * 0.9), mat, 0.15, 3)


def gris_fumee():
    return matiere('fumee', '#8c8680', '#c2bcb4', 4)


def crache_braise2():  # Souffle-cendres
    k = K(0.14, 0, 0, TAILLE_ORC)
    b, cendre = braise(), matiere('cendre', '#a8a29a', '#d8d2c8', 4)
    robe = matiere('robeC', '#4a4648', '#6e6a6a', 2.6)
    h = corps_cracheur(k, robe, cendre)
    t = h.t
    col(k, matiere('fourrureC', '#8c867e', '#bab4aa', 5), 0.46)
    # Des traits de cendre sur la peau, et une tignasse grise qui rougeoie
    for s in (-1, 1):
        k.baton((0.09 * s, -0.315, t - 0.05), (0.25 * s, -0.23, t - 0.08), 0.032, 0.026, cendre, 6)
        k.boule((0.27 * s, 0, t + 0.2), 0.07, ivoire())
    k.boule((0, -0.245, t + 0.19), (0.15, 0.05, 0.06), cendre)
    for i in range(7):
        a = R(-78 + 26 * i)
        l = 0.62 - 0.06 * (i % 2)
        k.courbe([(0.2 * math.sin(a), 0.04, t + 0.24 * math.cos(a) + 0.04), (0.4 * math.sin(a), 0.1, t + 0.44 * math.cos(a) + 0.06), (l * math.sin(a), 0.12, t + l * math.cos(a) + 0.04)], (0.11, 0.035), cendre if i % 2 else robe, 3)
        k.boule((l * math.sin(a), 0.12, t + l * math.cos(a) + 0.05), 0.045, b)
    h.ceinture(rouge())
    for x in (-0.2, 0.2):  # des sacs de cendre
        k.boule((x, -0.37, 0.43), (0.1, 0.08, 0.11), cuir())
        k.tour((x, -0.37, 0.51), [(0.045, 0), (0.07, 0.07)], cuir(), 12)
    k.plume((0, -0.34, 0.54), (0, -0.16, -1), 0.4, 0.2, cendre)
    # Un encensoir de fer, qui fume
    c = brasero(k, sombre(), fer())
    c.boule((0, 0, 0.17), (0.18, 0.18, 0.1), b)
    fumee(c, (0.0, 0, 0.3), 1.15, gris_fumee())
    saisie()
    # Une poignée de cendres chaudes
    k.boule((0.52, -0.46, 0.78), (0.15, 0.13, 0.08), b)
    fumee(k, (0.53, -0.47, 0.9), 0.75, gris_fumee())
    halo(k, (-0.5, -0.8, 1.2), (1, 0.6, 0.3), 5)
    return cadre(3.7, 1.15, 116)


def crache_braise3():  # Langues de feu
    k = K(0.14, 0, 0, TAILLE_ORC)
    b, r = braise(), matiere('robeF', '#8a2a14', '#c44a20', 2.6)
    ocre = matiere('ocreF', '#c8741c', '#f0a438', 3)
    h = corps_cracheur(k, r, ocre)
    t = h.t
    for n, (z, l, q) in enumerate(((0.04, 0.36, 0.49), (0.06, 0.24, 0.5))):  # des flammes cousues au bas de la robe
        for i in range(18):
            a = R(20 * i) + (0.17 if n else 0)
            k.plume((q * math.sin(a), -q * math.cos(a) - 0.02, z), (-0.28 * math.sin(a), 0.28 * math.cos(a), 1), l, 0.16, rouge() if n else ocre, (math.sin(a), -math.cos(a), 0.3))
    col(k, brune(), 0.45)
    for i in range(7):
        a = R(-66 + 22 * i)
        k.plume((0.4 * math.sin(a), -0.4 * math.cos(a) - 0.03, 0.94), (0.28 * math.sin(a), -0.28 * math.cos(a), -1), 0.24, 0.14, ocre if i % 2 else rouge(), (math.sin(a), -math.cos(a), 0.2))
    peintures(k, h, peint())
    # Une chevelure de flammes
    k.tour((0, 0, t + 0.12), [(0.32, 0), (0.31, 0.09)], sombre(), 24)
    k.boule((0, 0.04, t + 0.2), (0.27, 0.25, 0.18), b)
    for i, (x, z, q) in enumerate(((0, 0.8, 0.14), (-0.17, 0.64, 0.12), (0.18, 0.66, 0.12), (-0.33, 0.46, 0.1), (0.35, 0.46, 0.1))):
        k.courbe([(x * 0.55, 0.03, t + 0.2), (x * 0.95, 0.06, t + 0.2 + 0.5 * (z - 0.2)), (x + 0.07, 0.08, t + z)], (q, 0.006), b, 4)
    h.ceinture(ocre)
    crane(k, (0, -0.35, 0.56), 0.09)
    # Une torche à trois langues
    c = brasero(k, sombre(), ocre, 1.16)
    for x, x2, z in ((0, 0.03, 0.72), (-0.1, -0.22, 0.5), (0.1, 0.24, 0.5)):
        c.courbe([(x, 0, 0.14), (x2, 0, 0.14 + 0.5 * (z - 0.14)), (x2 * 0.8 + 0.03, 0, z)], (0.12, 0.006), b, 4)
    saisie()
    # Une langue de feu qui danse dans la paume
    k.boule((0.52, -0.45, 0.8), 0.11, b)
    k.courbe([(0.52, -0.45, 0.8), (0.65, -0.45, 1.0), (0.52, -0.45, 1.16), (0.64, -0.45, 1.34)], (0.11, 0.008), b, 5)
    halo(k, (-0.4, -0.9, 1.6), (1, 0.55, 0.2), 9)
    return cadre(3.8, 1.25, 118)


def crache_braise4():  # Mange-flammes
    k = K(0.14, 0, 0, TAILLE_ORC)
    b, f, c_ = braise(), sombre(), fer()
    h = corps_cracheur(k, matiere('robeK', '#3a2a28', '#58423c', 2.6), f)
    t = h.t
    # Le ventre : une chaudière de fer, sa grille rouge de feu
    k.boule((0, -0.1, 0.62), (0.42, 0.38, 0.32), f)
    k.tour((0, -0.43, 0.6), [(0.2, 0), (0.2, 0.06), (0.17, 0.08)], c_, 22, rot=(0, 90, 0))
    k.tour((0, -0.46, 0.6), [(0.155, 0), (0.155, 0.07)], b, 20, rot=(0, 90, 0))
    for x in (-0.09, 0, 0.09):
        k.boite((x, -0.545, 0.46), (0.035, 0.03, 0.28), f, 0.008)
    for i in range(8):
        a = TAU * i / 8 + 0.39
        k.boule((0.2 * math.sin(a), -0.52, 0.6 + 0.2 * math.cos(a)), 0.025, poli())
    # Deux cheminées dans le dos, qui flambent
    for s in (-1, 1):
        k.baton((0.3 * s, 0.3, 0.6), (0.44 * s, 0.3, 1.58), 0.11, 0.1, f, 14)
        k.baton((0.425 * s, 0.3, 1.48), (0.445 * s, 0.3, 1.6), 0.13, 0.13, c_, 14)
        feu(k, (0.445 * s, 0.3, 1.58), 0.72, b)
        k.boule((0.41 * s, 0, 0.99), (0.22, 0.22, 0.16), c_)
    k.tour((0, 0, 0.9), [(0.37, -0.03), (0.32, 0.08), (0.19, 0.16)], rouge(), 24)
    # Une mâchoire de fer autour de la bouche ardente, et une calotte rivetée
    k.boule((0, -0.17, t - 0.16), (0.275, 0.235, 0.17), f)
    k.boule((0, -0.345, t - 0.12), (0.14, 0.075, 0.07), b)
    for i in range(4):
        x = -0.105 + 0.07 * i
        k.baton((x, -0.41, t - 0.2), (x, -0.42, t - 0.09), 0.034, 0.008, poli(), 6)
    for s in (-1, 1):
        k.baton((0.2 * s, -0.33, t - 0.2), (0.25 * s, -0.4, t + 0.03), 0.055, 0.006, ivoire(), 7)
    k.tour((0, 0.01, t + 0.12), [(0.325, 0), (0.3, 0.12), (0.17, 0.22), (0.02, 0.25)], f, 24)
    k.tour((0, 0.01, t + 0.11), [(0.34, 0), (0.34, 0.06)], c_, 24)
    for i in range(3):
        pointe(k, (0, -0.16 + 0.15 * i, t + 0.3), (0, 0.1 * i - 0.1, 1), 0.24, 0.07, c_)
    h.ceinture(rouge(), 0.28)
    # Une masse creuse où brûle le feu
    c = brasero(k, f, c_, 1.12, 1.12)
    feu(c, (0, 0, 0.14), 1.05, b, 5)
    for i in range(6):
        a = TAU * i / 6
        pointe(c, (0.2 * math.cos(a), 0.2 * math.sin(a), 0.14), (math.cos(a), math.sin(a), 0.5), 0.15, 0.05, c_)
    saisie()
    # Une grosse braise qu'il s'apprête à croquer
    k.boule((0.53, -0.47, 0.82), 0.16, b, 0.3, 4)
    for s in (-1, 0, 1):
        k.baton((0.53 + 0.07 * s, -0.47, 0.92), (0.53 + 0.12 * s, -0.47, 1.2 - 0.08 * abs(s)), 0.07, 0.006, b, 7)
    halo(k, (-0.3, -1.0, 1.3), (1, 0.55, 0.2), 10)
    return cadre(3.8, 1.25, 118)


def crache_braise5():  # Gueules du volcan
    k = K(0.14, 0, 0, TAILLE_ORC)
    b, l, roche, o = braise(), lave(), matiere('basalte', '#2e2a2e', '#504a4c', 2.4), ivoire()
    robe = matiere('robeV', '#3c1a1c', '#642a28', 2.6)
    h = corps_cracheur(k, robe, l, yeux='#ffb02a')
    t = h.t
    h.cape(rouge(), 0.6, 0.04)
    for x0, s in ((-0.26, -1), (0.27, 1), (0.06, -1)):  # la lave coule le long de la robe
        k.tube([(x0 * 0.72, -0.385, 0.46), (x0 + 0.05 * s, -0.43, 0.32), (x0, -0.47, 0.2), (x0 + 0.06 * s, -0.5, 0.07)], (0.026, 0.045), l, 7)
    # Un manteau de basalte sur les épaules
    for i in range(9):
        a = R(-112 + 28 * i)
        k.roc((0.43 * math.sin(a), -0.33 * math.cos(a) + 0.02, 0.9 + 0.02 * (i % 2)), (0.17, 0.15, 0.14), roche, i)
    for s in (-1, 1):
        k.roc((0.48 * s, 0.02, 1.04), (0.25, 0.22, 0.2), roche, 20 + s)
        k.baton((0.5 * s, 0.02, 1.12), (0.58 * s, 0.02, 1.34), 0.13, 0.085, roche, 9)
        k.boule((0.582 * s, 0.02, 1.34), (0.07, 0.07, 0.035), l)
        k.tube([(0.57 * s, -0.08, 1.31), (0.5 * s, -0.17, 1.17), (0.53 * s, -0.22, 1.04)], (0.032, 0.026), l, 6)
    k.tour((0, 0, 0.88), [(0.36, -0.02), (0.3, 0.1)], l, 24)
    # La tête sous un volcan : le cône, les coulées, et l'éruption
    k.tour((0, 0.03, t + 0.12), [(0.42, 0), (0.39, 0.07), (0.31, 0.24), (0.27, 0.39), (0.2, 0.39)], roche, 13, lambda a, i: 1 + 0.07 * math.sin(5 * a + i), lisse=False)
    k.boule((0, 0.03, t + 0.51), (0.24, 0.24, 0.05), l)
    for a, n in ((-38, 3), (4, 2), (44, 3)):
        a = R(a)
        q = [(0.27, 0.505), (0.305, 0.38), (0.36, 0.25), (0.42, 0.14)][: n + 1]
        k.tube([(u * math.sin(a + 0.09 * (-1) ** j), 0.03 - u * math.cos(a), t + z) for j, (u, z) in enumerate(q)], (0.045, 0.034), l, 7)
    for x, z, q in ((0, 0.95, 0.12), (-0.14, 0.82, 0.09), (0.15, 0.8, 0.09)):
        k.courbe([(x * 0.5, 0.03, t + 0.56), (x, 0.03, t + 0.56 + 0.5 * (z - 0.56)), (x * 1.9, 0.03, t + z)], (q, 0.02), b, 3)
    for x, z, q in ((-0.34, 0.8, 0.05), (0.36, 0.76, 0.055), (0.24, 0.95, 0.04)):
        k.boule((x, 0.03, t + z), q, b)
    # La gueule ardente, et une barbe de braises
    k.boule((0, -0.325, t - 0.155), (0.13, 0.05, 0.05), l)
    for i in range(5):
        x = -0.16 + 0.08 * i
        k.baton((x, -0.27, t - 0.24), (x * 1.2, -0.42, t - 0.42 + 0.9 * abs(x)), 0.05, 0.006, b, 7)
    h.ceinture(roche)
    crane(k, (0, -0.36, 0.55), 0.1, yeux=l)
    # Un bâton de basalte, et sa gueule de lave
    SUIVI['avant_arme'] = len(bpy.context.scene.objects)
    k.baton((-0.64, -0.36, 0.02), (-0.7, -0.36, 1.2), 0.055, 0.065, roche, 8)
    c = k.ici(-0.705, -0.36, 1.3)
    c.boule((0, 0, 0.06), 0.16, l)
    for s in (-1, 1):  # deux crocs de roche l'enserrent
        c.courbe([(0.05 * s, 0, -0.16), (0.23 * s, -0.02, 0.0), (0.22 * s, -0.02, 0.2), (0.1 * s, -0.02, 0.36)], (0.085, 0.01), roche, 4)
    feu(c, (0, 0, 0.12), 0.85, b)
    saisie()
    # Une bombe de lave au-dessus de la paume
    k.roc((0.53, -0.48, 0.88), (0.19, 0.18, 0.18), roche, 5)
    k.boule((0.53, -0.49, 0.88), (0.163, 0.16, 0.155), l)
    for x, z in ((-0.08, 1.14), (0.03, 1.22), (0.11, 1.11)):
        k.baton((0.53 + x * 0.6, -0.48, 0.98), (0.53 + x, -0.48, z), 0.065, 0.006, b, 7)
    halo(k, (-0.4, -1.0, 1.6), (1, 0.5, 0.2), 11)
    return cadre(3.9, 1.3, 120)


# --- Les gestes ---


def decale(i, dx=(0, 0, 0, 0, 0, 0), dz=0.0):
    """Tout se décale un peu, image par image : une grande arme doit rester dans le cadre."""
    bpy.context.view_layer.update()
    G.appliquer(G.scene(), pose(dx[i], 0, dz))


def arme_en_main(geste, i):
    """Le geste prend l'arme que le modèle a notée, au lieu de la deviner d'après la place des objets."""
    devine, arme = G.tenu, SUIVI['arme']
    G.tenu = lambda obs, *_: [ob for ob in obs if ob in arme]
    try:
        geste(i)
    finally:
        G.tenu = devine


def frappe(d3=0.0, d4=0.0):
    def geste(i):
        GP.deux_mains(i)
        decale(i, (0, 0, 0, -d3, -d4, 0))
    return geste


def charge(d3=0.0, d4=0.0):
    def geste(i):
        arme_en_main(GP.masse, i)
        decale(i, (0, 0.12, 0.3, -d3, -d4, 0))
    return geste


def lancer(d4=0.0, pluie=0):
    """Le javelot part ; `pluie` : combien d'autres volent avec lui."""
    def geste(i):
        arme = SUIVI['arme']
        GP.jet(i, False)
        if i not in (3, 4):
            return
        bpy.context.view_layer.update()
        if i == 4:
            G.appliquer(arme, pose(-d4, 0, 0))
        for x, z in ((-0.22, 0.42), (-0.3, -0.4), (-0.05, 0.8))[:pluie]:
            for ob in arme:
                n = ob.copy()
                bpy.context.scene.collection.objects.link(n)
                n.matrix_world = pose(x, 0, z) @ ob.matrix_world
    return geste


def souffle(nom):
    """Le souffle de feu, à la couleur du rang, et ce qu'il emporte."""
    vif, pale = {
        'cendres': (('#77706a', '#b4aca2', 4), ('#ff7a28', '#ffb040', 3)), 'langues': (('#f03c08', '#ff8418', 4), ('#ffa820', '#ffd250', 3)),
        'fournaise': (('#ff6a10', '#ffc43c', 4), ('#ffb830', '#ffe070', 3)), 'volcan': (('#e82c06', '#ff7a18', 4), ('#ff9a20', '#ffd050', 3)),
    }[nom]

    def geste(i):
        if i in (3, 4):  # le geste du rang I prendra ces matières-là
            a = matiere('flammeJ', *vif, lueur=0.12 if nom == 'cendres' else 1.3)
            matiere('flammeP', *pale, lueur=1.0)
        arme_en_main(GP.crache, i)
        if i not in (3, 4):
            return
        decale(i, dz=0.06)  # penché en avant, l'ourlet passerait sous le sol
        z, x0, long = 1.3 * SUIVI['h'].k.e + 0.06, G.DECALAGE + 0.52, 1.3 if i == 3 else 1.82
        rng = hasard(7 + i)
        if nom == 'cendres':  # un nuage gris, piqué d'escarbilles
            for j in range(7):
                u = (j + 1) / 7
                boule(pose(x0 + long * u * 0.95, -0.8, z + 0.3 * u * math.sin(1.9 * j)), 0.12 + 0.12 * u, 0.15, 0.12 + 0.12 * u, a, 0.2, j)
            for j in range(12):
                u = (j + 1) / 12
                boule(pose(x0 + long * u, -1.15, z + 0.36 * u * math.sin(2.7 * j)), 0.045, 0.045, 0.045, matiere('flammeP', *pale))
        elif nom == 'langues':  # trois longues langues
            for dz, e in ((0.72, 0.86), (-0.62, 0.84), (0.06, 1.06)):
                p = [Vector((x0 + long * e * u, -1.0, z + dz * u + 0.09 * math.sin(6 * u + i))) for u in (0.05, 0.3, 0.55, 0.8, 1.0)]
                for q, (s, t) in enumerate(zip(p, p[1:])):
                    baton(s, t, (0.13, 0.15, 0.12, 0.07)[q], (0.15, 0.12, 0.07, 0.005)[q], a, 10)
                    boule(pose(*s), *[(0.13, 0.15, 0.12, 0.07)[q]] * 3, a)
        elif nom == 'fournaise':  # un jet deux fois plus gros
            for j in range(8):
                u = (j + 1) / 8
                r = 0.12 + 0.28 * u
                boule(pose(x0 + long * 0.88 * u, -0.7, z + 0.1 * math.sin(2.1 * j + i)), r, r * 0.7, r, a)
            for j in range(7):
                w = -1.35 + 0.45 * j
                q = Vector((x0 + long * 0.84, -0.8, z))
                d = Vector((math.cos(w), 0, math.sin(w)))
                baton(q + d * 0.2, q + d * (0.5 if math.cos(w) > 0.7 else 0.62), 0.14, 0.006, a, 8)
        else:  # des blocs de roche et de lave, dans le feu
            roche = matiere('basalte', '#2e2a2e', '#504a4c', 2.4)
            for j, (u, dz, r) in enumerate(((0.35, 0.22, 0.1), (0.58, -0.24, 0.13), (0.74, 0.32, 0.15), (0.92, -0.04, 0.17), (0.5, 0.42, 0.07), (0.84, -0.4, 0.09))):
                q = (x0 + long * u, -1.1, z + dz)
                ob = k_roc(q, r, roche, 30 + j)
                baton(Vector(q) + Vector((-r * 2.6, 0.1, -dz * 0.5)), Vector(q) + Vector((0, 0.06, 0)), 0.01, r * 1.05, a, 8)
            for j in range(5):
                u = (j + 1) / 5
                boule(pose(x0 + long * 0.85 * u, -0.72, z + 0.16 * math.sin(2.6 * j + i)), 0.14 + 0.2 * u, 0.16, 0.14 + 0.2 * u, a)
    return geste


def k_roc(q, r, mat, g):
    return K().roc(q, (r, r, r * 0.9), mat, g)


GESTES = {
    'ravageur2': frappe(0.05, 0.1), 'ravageur3': frappe(0.05, 0.1), 'ravageur4': frappe(0.05, 0.1), 'ravageur5': frappe(0.1, 0.15),
    'lanceur_de_javelots2': lancer(0.05), 'lanceur_de_javelots3': lancer(0.05), 'lanceur_de_javelots4': lancer(0.05), 'lanceur_de_javelots5': lancer(0.05, 3),
    'cavalier_de_sanglier2': charge(0.05, 0.08), 'cavalier_de_sanglier3': charge(0.05, 0.08), 'cavalier_de_sanglier4': charge(0.05, 0.08), 'cavalier_de_sanglier5': charge(0.08, 0.1),
    'crache_braise2': souffle('cendres'), 'crache_braise3': souffle('langues'), 'crache_braise4': souffle('fournaise'), 'crache_braise5': souffle('volcan'),
}
