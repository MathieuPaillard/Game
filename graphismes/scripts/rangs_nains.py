"""Les troupes de base des Nains aux rangs II à V : gardes de pierre, lanceurs de haches, cavaliers de bélier, souffle-forge.

  python scripts/rendre_peuple.py nains garde_pierre2 garde_pierre2@3     (voir rendre_peuple.py)

Le rang I est dans troupes_peuples.py. Les mains gardent à peu près les mêmes places : les gestes de gestes_peuples.py servent encore.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from troupes_peuples import *  # noqa: E402,F403
from troupes_peuples import K, PEAUX, R, SUIVI, TAILLE, TAU, acier, bois, casque, cuir, en_selle, selle  # noqa: E402
import gestes as G  # noqa: E402
import gestes_peuples as GP  # noqa: E402


# --- Les matières de la montagne ---


def bronze():
    return matiere('bronzeN', '#94602c', '#c98c48', 3, rugosite=0.4)


def bronze_vif():
    return matiere('bronzeV', '#b06a24', '#eaa850', 3, rugosite=0.3)


def ardoise():
    return matiere('ardoise', '#4a5260', '#6e7888', 2.2)


def pierre():
    return matiere('pierreN', '#77736c', '#a19b90', 1.9)


def granit():
    return matiere('granit', '#5c5a5e', '#8e8a8c', 2.4)


def granit_clair():
    return matiere('granitC', '#8d8a86', '#c0bab0', 2.2)


def basalte():
    return matiere('basalte', '#211d20', '#413a3e', 2.6)


def fer():
    return matiere('ferN', '#33343a', '#5a5c64', 3, rugosite=0.45)


def mailles():
    return matiere('mailles', '#6a7080', '#8d94a4', 5)


def neige():
    return matiere('neige', '#d4dde6', '#fbfdff', 2.5)


def ambre():
    return lueur('ambre', '#ff9c18', '#ffe07a', 1.4)


def braise():
    return matiere('braise', '#ff5a14', '#ffc850', 4, lueur=1.3)


def lave():
    return matiere('lave', '#f03408', '#ff9a20', 4, lueur=1.3)


def poil(nom, a, b):
    return matiere('poilN' + nom, a, b, 5)


BRUNE, ROUSSE, BLONDE, GRISE, BLANCHE, CUIVRE = ('#3c2a20', '#5e4432'), ('#a03c14', '#d46428'), ('#b8863a', '#deb058'), ('#77726c', '#aaa49a'), ('#c8c4bc', '#f4f0e6'), ('#8c2a14', '#c04c20')


# --- Ce qu'ils ont en commun ---


def barbu(k, barbe, mains, long=0.46, ample=0.3, tresse=0, colere=0.04, metal=None, **kw):
    """Un nain et sa barbe. `tresse` : les anneaux de la grosse natte du milieu (0 : pas de natte)."""
    h = Homme(k, 'nain', mains=mains, **kw)
    b = matiere('barbe' + barbe[0], *barbe, 4)
    natter(k, h, b, long, ample, tresse, metal)
    h.sourcils(b, colere)
    return h


def natter(k, h, b, long, large, tresse=0, metal=None):
    h.barbe(b, long, large, True)
    if tresse:
        z = h.t - 0.02 - long
        k.tube([(0, -0.46, z + 0.1), (0, -0.5, z - 0.06 * tresse), (0, -0.49, z - 0.11 * tresse - 0.04)], (0.11, 0.095, 0.05), b)
        for i in range(tresse):
            k.tour((0, -0.485, z - 0.02 - 0.11 * i), [(0.118 - 0.01 * i, 0), (0.118 - 0.01 * i, 0.05)], metal or bronze(), 14)


def col(k, mat, r=0.44, z=0.72, poils=0.0):
    """Le col, en métal, ou en fourrure si `poils`."""
    k.tour((0, 0, z), [(r, -0.06), (r - 0.07, 0.08), (0.2, 0.18)], mat, 26, lambda a, i: 1 + (poils * math.sin(11 * a) if i == 0 else 0))


def bandeau(k, h, mat, haut=0.075):
    k.tour((0, 0, h.t + 0.05), [(0.35, 0), (0.35, haut)], mat, 24)


def bloc(k, s, mat, bord, t=(0.36, 0.38, 0.24), x=0.45, z=0.74, tourne=20):
    """Une épaulière taillée dans le roc, cerclée de métal."""
    k.boite((x * s, 0, z), t, mat, 0.06, (0, 0, tourne * s))
    k.boite((x * s, 0, z - 0.01), (t[0] + 0.03, t[1] + 0.03, 0.05), bord, 0.012, (0, 0, tourne * s))


def pic(k, q, r, haut, mat, blanc=None, g=0, rot=(0, 0, 0)):
    """Un piton de roche à facettes, et sa neige."""
    al = hasard(g)
    b = [1 + 0.34 * (al.random() - 0.5) for _ in range(28)]
    f = lambda a, i: b[(int(a * 7 / TAU + 0.01) + 7 * i) % 28]
    k.tour(q, [(r, 0), (r * 0.72, haut * 0.4), (r * 0.36, haut * 0.76), (0.01, haut)], mat, 7, f, rot, False)
    if blanc:
        t = k.ici(*q, *[R(a) for a in rot])
        t.tour((0, 0, haut * 0.5), [(r * 0.72, 0), (r * 0.5, haut * 0.24), (0.015, haut * 0.55)], blanc, 7, lambda a, i: b[(int(a * 7 / TAU + 0.01) + 7 * (i + 1)) % 28], lisse=False)


def manche(k, main, penche, bas, haut, mat=None, r=0.046):
    """Le manche d'une arme, tenu en `main` ; on pose la tête dans le repère rendu."""
    m = k.ici(*main, 0, 0, R(penche))
    m.baton((0, 0, bas), (0, 0, haut), r, r, mat or bois(), 8)
    m.tour((0, 0, bas), [(r * 1.5, 0), (r * 1.5, 0.08)], bronze(), 12)
    return m


def maillet(m, z, l, r, mat, bord):
    """Une tête de marteau ronde, à deux têtes évasées."""
    m.tour((-l, 0, z), [(r * 0.84, 0), (r, 0.05), (r, 0.15), (r * 0.66, 0.22), (r * 0.66, 2 * l - 0.22), (r, 2 * l - 0.15), (r, 2 * l - 0.05), (r * 0.84, 2 * l)], mat, 8, rot=(0, 0, 90), lisse=False)
    m.boite((0, 0, z - r * 0.8), (0.13, r * 1.75, r * 1.6), bord, 0.02)


def fissure(k, pts, mat, r=0.022):
    """Une veine qui luit."""
    for a, b in zip(pts, pts[1:]):
        k.baton(a, b, r, r * 0.85, mat, 6)


# --- Gardes de pierre ---

MAINS_G = ((-0.64, -0.26, 0.64), (0.54, -0.3, 0.56))


def garde_pierre2():  # Marteaux de bronze
    k = K(0, 0, 0, TAILLE)
    br, vif = bronze(), bronze_vif()
    h = barbu(k, BRUNE, MAINS_G, 0.46, 0.3, 1, habit=ardoise(), manches=mailles(), jambes=ardoise(), large=1.08)
    plastron(k, h, br)
    col(k, br)
    epaules(k, h, br, 0.2, vif)
    h.ceinture()
    casque(h, br, nasal=True, bord=False)
    bandeau(k, h, vif)
    k.boule((0, 0.02, h.t + 0.2), (0.065, 0.38, 0.36), vif)  # une crête de bronze, d'avant en arrière
    m = manche(k, (-0.66, -0.3, 0.64), -7, -0.5, 0.8)
    maillet(m, 0.86, 0.35, 0.2, vif, br)
    # Un bouclier rond, tout en bronze
    p = k.ici(0.56, -0.48, 0.5, R(-16))
    p.tour((0, 0, 0), [(0.4, 0), (0.4, 0.06), (0.34, 0.09), (0.3, 0.07)], vif, 28, rot=(0, 90, 0))
    p.tour((0, -0.02, 0), [(0.32, 0), (0.31, 0.07), (0.2, 0.11)], ardoise(), 28, rot=(0, 90, 0))
    p.boule((0, -0.13, 0), (0.14, 0.09, 0.14), vif)
    for i in range(8):
        a = TAU * i / 8
        p.boule((0.36 * math.cos(a), -0.1, 0.36 * math.sin(a)), 0.034, acier())
    return cadre(3.4, 1.05, 106)


def garde_pierre3():  # Briseurs de roc
    k = K(0, 0, 0, TAILLE)
    f, br, roc = fer(), bronze(), pierre()
    rouille = matiere('rouille', '#6e2c1c', '#9c4a2c', 3)
    h = barbu(k, ROUSSE, MAINS_G, 0.48, 0.31, 2, 0.06, habit=rouille, manches=f, jambes=f, large=1.12)
    h.cape(rouille, 0.48, 0.16)
    plastron(k, h, f, br)
    col(k, poil('F', '#4e3c30', '#7a604a'), 0.48, 0.74, 0.12)
    for s in (-1, 1):  # des épaulières à pointes
        k.boule((0.45 * s, 0, 0.84), (0.21, 0.21, 0.16), f)
        k.baton((0.5 * s, -0.02, 0.94), (0.62 * s, -0.04, 1.16), 0.085, 0.008, br, 8)
    h.ceinture(br)
    casque(h, f, nasal=True, bord=False)
    bandeau(k, h, br)
    k.boite((0, -0.3, h.t + 0.1), (0.2, 0.14, 0.24), br, 0.03)  # le frontal, pour cogner
    for s in (-1, 1):
        k.boite((0.315 * s, -0.06, h.t - 0.2), (0.07, 0.22, 0.28), f, 0.025)
    # Le brise-roc : une masse de pierre d'un côté, un pic de fer de l'autre
    m = manche(k, (-0.66, -0.3, 0.64), -4, -0.52, 0.84)
    m.boite((0.16, 0, 0.72), (0.34, 0.36, 0.38), roc, 0.05)
    m.boite((0.0, 0, 0.74), (0.16, 0.32, 0.32), br, 0.02)
    m.courbe([(-0.06, 0, 0.92), (-0.26, 0, 0.9), (-0.46, 0, 0.72)], (0.13, 0.012), f, 4, 6)
    m.baton((0, 0, 1.02), (0, 0, 1.26), 0.085, 0.008, f, 6)
    # Une dalle brute, bandée de fer
    p = k.ici(0.56, -0.5, 0.5, R(-16))
    p.plaque((0, 0, 0), [(-0.3, -0.44), (0.22, -0.46), (0.38, -0.2), (0.35, 0.28), (0.16, 0.47), (-0.2, 0.42), (-0.38, 0.16), (-0.37, -0.22)], 0.15, roc, biseau=0.04)
    p.plaque((0, -0.035, 0), [(-0.38, 0.0), (0.37, 0.0), (0.37, 0.12), (-0.38, 0.12)], 0.06, f, biseau=0.01)
    p.plaque((0, -0.03, 0), [(-0.07, -0.45), (0.07, -0.45), (0.07, 0.43), (-0.07, 0.43)], 0.06, f, biseau=0.01)
    p.baton((0, -0.03, 0.06), (0, -0.22, 0.06), 0.13, 0.01, br, 6)
    n = len(bpy.context.scene.objects)
    for x, y, r, g in ((-0.44, -0.26, 0.1, 1), (-0.27, -0.33, 0.065, 2), (0.06, -0.31, 0.075, 3)):  # les éclats de ce qu'il a brisé
        k.roc((x, y, 0.03), (r, r, r), roc, g)
    SUIVI['eclats'] = list(bpy.context.scene.objects)[n:]
    return cadre(3.5, 1.05, 108)


def garde_pierre4():  # Gardes de granit
    k = K(0, 0, 0, TAILLE)
    g, clair, br = granit(), granit_clair(), bronze_vif()
    mousse = matiere('mousse', '#2c4434', '#466650', 3)
    h = barbu(k, GRISE, MAINS_G, 0.5, 0.32, 2, 0.05, br, habit=g, manches=g, jambes=g, bottes=granit(), large=1.2)
    h.cape(mousse, 0.52, 0.06)
    plastron(k, h, clair, br)
    col(k, br, 0.5)
    for s in (-1, 1):  # deux blocs, l'un sur l'autre
        bloc(k, s, clair, br, (0.42, 0.44, 0.24), 0.5, 0.74, 16)
        k.boite((0.47 * s, 0, 0.97), (0.26, 0.3, 0.14), g, 0.04, (0, 0, 16 * s))
    h.ceinture(br)
    # Un heaume carré, taillé d'une pièce, ouvert sur le visage
    k.boite((0, 0.03, h.t + 0.1), (0.72, 0.68, 0.24), clair, 0.07)
    k.boite((0, 0.03, h.t + 0.32), (0.52, 0.5, 0.15), clair, 0.06)
    k.boite((0, 0.02, h.t + 0.08), (0.75, 0.72, 0.075), br, 0.02)
    k.boite((0, -0.36, h.t - 0.1), (0.075, 0.06, 0.26), br, 0.012)
    for s in (-1, 1):
        k.boite((0.33 * s, 0.0, h.t - 0.24), (0.1, 0.42, 0.36), clair, 0.03)
    k.plaque((0, -0.37, h.t + 0.17), [(-0.13, 0), (0.13, 0), (0, 0.24)], 0.08, br, biseau=0.015)
    # Le marteau : un bloc de granit cerclé
    m = manche(k, (-0.7, -0.3, 0.64), -3, -0.54, 0.76, fer(), 0.05)
    m.boite((0, 0, 0.68), (0.72, 0.4, 0.42), clair, 0.05)
    for s in (-1, 1):
        m.boite((0.23 * s, 0, 0.665), (0.09, 0.44, 0.45), br, 0.02)
    m.plaque((0, -0.22, 0.78), [(-0.1, 0), (0.1, 0), (0.1, 0.12), (0, 0.22), (-0.1, 0.12)], 0.05, br, biseau=0.01)
    # Le grand pavois, presque une porte
    p = k.ici(0.6, -0.5, 0.62, R(-14))
    f = lambda e: [(-0.36 * e, -0.56 * e), (0.36 * e, -0.56 * e), (0.38 * e, 0.4 * e), (0.0, 0.62 * e), (-0.38 * e, 0.4 * e)]
    p.plaque((0, 0, 0), f(1), 0.14, br, biseau=0.03)
    p.plaque((0, -0.05, -0.005), f(0.84), 0.08, clair, biseau=0.02)
    p.plaque((0, -0.09, -0.12), [(-0.27, -0.16), (0.27, -0.16), (0.14, 0.12), (0.08, 0.05), (-0.03, 0.34), (-0.13, 0.1), (-0.18, 0.16)], 0.06, br, biseau=0.012)
    for z in (-0.38,):
        p.boite((0, -0.06, z - 0.03), (0.6, 0.07, 0.07), br, 0.015)
    return cadre(3.6, 1.1, 110)


def garde_pierre5():  # Montagnes vivantes
    k = K(0, 0, 0, TAILLE)
    g, n, l, vif = matiere('roche5', '#454a56', '#737a88', 2.2), neige(), ambre(), bronze_vif()
    h = barbu(k, BLANCHE, ((-0.7, -0.28, 0.68), (0.58, -0.32, 0.58)), 0.52, 0.35, 3, 0.05, vif, habit=g, manches=g, jambes=g, bottes=g, large=1.3, yeux='#ffb020')
    h.cape(matiere('cape5', '#5a2f1c', '#8a4c2a', 3), 0.52, 0.04)
    plastron(k, h, g, vif)
    col(k, n, 0.54, 0.74, 0.1)
    for s in (-1, 1):  # ses épaules sont des sommets
        pic(k, (0.52 * s, 0.04, 0.72), 0.32, 0.72, g, n, 3 + s, (0, 0, 14 * s))
        pic(k, (0.74 * s, 0.02, 0.7), 0.17, 0.36, g, n, 8 + s, (0, 0, 34 * s))
        k.boule((0.1 * s, -0.4, 0.36), (0.13, 0.08, 0.12), g, 0.2, 2)
    h.ceinture(vif)
    # Le heaume est une cime enneigée, sur son cercle de runes
    k.tour((0, 0, h.t + 0.05), [(0.37, 0), (0.37, 0.11)], vif, 24)
    for i in range(5):
        a = R(-60 + 30 * i)
        k.boite((0.365 * math.sin(a), -0.365 * math.cos(a), h.t + 0.065), (0.08, 0.05, 0.08), l, 0.012, (math.degrees(a), 0, 0))
    pic(k, (0, 0.03, h.t + 0.14), 0.36, 0.64, g, n, 21)
    for s in (-1, 1):
        pic(k, (0.22 * s, 0.05, h.t + 0.13), 0.2, 0.38, g, n, 30 + s, (0, 0, 12 * s))
    # Un quartier de montagne au bout d'un manche, veiné d'or
    m = manche(k, (-0.72, -0.32, 0.68), -2, -0.56, 0.78, fer(), 0.055)
    m.boite((0, 0, 0.66), (0.7, 0.42, 0.44), g, 0.09)
    for s in (-1, 1):
        m.boite((0.31 * s, 0, 0.64), (0.12, 0.47, 0.48), vif, 0.03)
    runes = m.ici(0, -0.225, 0.72)
    for z in (0.0, 0.15):  # la rune des cimes : deux sommets, l'un sur l'autre
        fissure(runes, [(-0.17, 0, z), (0, 0, z + 0.17), (0.17, 0, z)], l, 0.034)
    # Le pavois a la forme de la montagne
    p = k.ici(0.59, -0.5, 0.54, R(-14))
    p.plaque((0, 0, 0), [(-0.4, -0.48), (0.4, -0.48), (0.43, 0.16), (0.27, 0.42), (0.17, 0.3), (0, 0.72), (-0.15, 0.36), (-0.25, 0.5), (-0.43, 0.16)], 0.15, vif, biseau=0.03)
    p.plaque((0, -0.05, -0.01), [(-0.33, -0.41), (0.33, -0.41), (0.36, 0.14), (0.26, 0.31), (0.16, 0.2), (0, 0.58), (-0.15, 0.25), (-0.25, 0.37), (-0.36, 0.14)], 0.09, g, biseau=0.02)
    p.plaque((0, -0.075, -0.01), [(0, 0.58), (-0.13, 0.26), (-0.05, 0.3), (0.0, 0.2), (0.06, 0.29), (0.12, 0.28)], 0.06, n, biseau=0.01)
    for z in (-0.33, -0.15):
        fissure(p, [(-0.22, -0.09, z), (0, -0.09, z + 0.21), (0.22, -0.09, z)], l, 0.038)
    halo(k, (0.2, -1.2, 0.8), (1, 0.75, 0.3), 9)
    return cadre(3.7, 1.15, 112)


# --- Lanceurs de haches ---


def fer_hache(a, z, f, fil, e=1.0, cotes=(-1, 1), barbe=0.0):
    """Le fer d'une hache : une lame par côté, et son tranchant clair. `barbe` : de combien il pend vers la main."""
    for s in cotes:
        q = [(0.03, -0.09), (0.03, 0.09), (0.17, 0.14), (0.3, 0.27), (0.37, 0.02), (0.31, -0.25 - barbe), (0.17, -0.13)]
        a.plaque((0, -0.04, z), [(x * s * e, v * e) for x, v in q], 0.08, f, biseau=0.015)
        q = [(0.3, 0.27), (0.37, 0.02), (0.31, -0.25 - barbe), (0.25, -0.16 - barbe * 0.6), (0.29, 0.02), (0.24, 0.19)]
        a.plaque((0, -0.055, z), [(x * s * e, v * e) for x, v in q], 0.11, fil, biseau=0.008)
    a.boite((0, 0, z - 0.11 * e), (0.13, 0.14, 0.22 * e), f, 0.02)


def double_hache(k, q, penche, f, fil, e=1.0, pointe=None, mat=None):
    a = k.ici(*q, 0, 0, R(penche), e=e)
    a.baton((0, 0, -0.2), (0, 0, 0.5), 0.04, 0.038, mat or bois(), 8)
    a.boule((0, 0, -0.21), 0.055, bronze())
    fer_hache(a, 0.38, f, fil)
    if pointe:
        a.baton((0, 0, 0.48), (0, 0, 0.66), 0.06, 0.006, pointe, 6)
    return a


def etoile_hache(k, q, penche, f, fil, e=1.0):
    """Trois lames courbes autour d'un moyeu : elle tournoie en vol."""
    a = k.ici(*q, 0, 0, R(penche), e=e)
    a.baton((0, 0, -0.2), (0, 0, 0.4), 0.042, 0.04, cuir(), 8)
    a.boule((0, 0, -0.21), 0.055, bronze())
    for i in range(3):
        b = a.ici(0, 0, 0.42, 0, 0, R(120 * i))
        b.plaque((0, -0.035, 0), [(-0.09, 0.02), (-0.08, 0.2), (0.0, 0.34), (0.2, 0.42), (0.32, 0.36), (0.16, 0.26), (0.11, 0.06)], 0.07, f, biseau=0.012)
        b.plaque((0, -0.05, 0), [(-0.08, 0.2), (0.0, 0.34), (0.2, 0.42), (0.32, 0.36), (0.18, 0.35), (0.04, 0.27), (-0.03, 0.18)], 0.1, fil, biseau=0.006)
    a.boule((0, -0.03, 0.42), (0.11, 0.1, 0.11), bronze_vif())


def hache_barbue(k, q, penche, f, fil, sens=1, e=1.0):
    """Une lourde hache : une grande lame qui pend, un pic derrière."""
    a = k.ici(*q, 0, 0, R(penche), e=e)
    a.baton((0, 0, -0.24), (0, 0, 0.6), 0.044, 0.042, fer(), 8)
    a.boule((0, 0, -0.25), 0.06, bronze_vif())
    fer_hache(a, 0.42, f, fil, 1.18, (sens,), 0.12)
    a.baton((-0.05 * sens, 0, 0.42), (-0.28 * sens, 0, 0.46), 0.08, 0.008, f, 6)
    a.boite((0, 0, 0.3), (0.15, 0.16, 0.06), bronze_vif(), 0.015)
    return a


def tenir(k, pose_hache, gauche, droite):
    """La hache qui part (main gauche de l'image), puis celle qui reste."""
    n = len(bpy.context.scene.objects)
    pose_hache(*gauche)
    SUIVI['arme'] = list(bpy.context.scene.objects)[n:]
    pose_hache(*droite)


def bracelets(k, mains, mat):
    for s, m in zip((-1, 1), mains):
        k.boule((m[0] * 0.95, m[1] + 0.1, m[2] - 0.06), (0.125, 0.11, 0.11), mat)


def lanceur_de_haches2():  # Haches jumelles
    k = K(0, 0, 0, TAILLE)
    mains = ((-0.64, -0.26, 1.1), (0.6, -0.34, 0.72))
    brique, br = matiere('brique', '#7c3428', '#a8503c', 3), bronze()
    h = barbu(k, BLONDE, mains, 0.44, 0.29, 1, habit=brique, manches=matiere('peau_nain', *PEAUX['nain'], 3))
    plastron(k, h, cuir(), br)
    col(k, matiere('fourrureN', '#7a6a58', '#a0907a', 5), 0.45, 0.72, 0.1)
    h.ceinture()
    casque(h, acier(), nasal=True, bord=False)
    bandeau(k, h, br)
    k.boite((0, 0, h.t + 0.1), (0.09, 0.68, 0.24), br, 0.03)
    k.tour((0, 0, h.t + 0.3), [(0.16, 0), (0.1, 0.1), (0.02, 0.2)], br, 12)
    for s in (-1, 1):
        k.boite((0.32 * s, -0.04, h.t - 0.17), (0.07, 0.2, 0.25), cuir(), 0.025)
    bracelets(k, mains, br)
    tenir(k, lambda q, p: double_hache(k, q, p, acier(), poli(), 1.03), ((-0.64, -0.32, 1.1), -12), ((0.6, -0.42, 0.72), 13))
    return cadre(3.3, 1.05, 104)


def lanceur_de_haches3():  # Lames tournoyantes
    k = K(0, 0, 0, TAILLE)
    mains = ((-0.62, -0.26, 1.06), (0.58, -0.34, 0.7))
    peau = matiere('peau_nain', *PEAUX['nain'], 3)
    olive, br = matiere('oliveN', '#4c4a22', '#747036', 3), bronze_vif()
    h = barbu(k, ROUSSE, mains, 0.46, 0.31, 2, 0.06, br, habit=olive, manches=peau, jambes=cuir(), large=1.05)
    roux = matiere('barbe' + ROUSSE[0], *ROUSSE, 4)
    col(k, poil('L', '#33261f', '#57443a'), 0.48, 0.73, 0.13)
    # Tête nue : une haute crête rousse, serrée dans un cercle de bronze
    k.boule((0, 0.02, h.t + 0.04), (0.3, 0.29, 0.28), peau)
    k.tour((0, 0, h.t + 0.13), [(0.325, 0), (0.315, 0.07)], br, 24)
    for i in range(6):
        a = R(-46 + 27 * i)
        k.baton((0, 0.2 * math.sin(a), h.t + 0.1 + 0.2 * math.cos(a)), (0, 0.5 * math.sin(a) + 0.07, h.t + 0.14 + 0.52 * math.cos(a)), 0.125, 0.03, roux, 8)
    # Le baudrier, et ses petites étoiles de jet
    k.courbe([(-0.34, -0.14, 0.86), (-0.16, -0.4, 0.7), (0.14, -0.42, 0.46), (0.36, -0.16, 0.36)], (0.07, 0.07), cuir(), 4)
    h.ceinture(br)
    for x, z in ((-0.27, 0.4), (0.25, 0.38)):
        for j in range(3):
            a = TAU * j / 3 + x
            k.baton((x, -0.42, z), (x + 0.15 * math.sin(a), -0.43, z + 0.15 * math.cos(a)), 0.05, 0.008, poli(), 5)
        k.boule((x, -0.45, z), 0.045, br)
    bracelets(k, mains, fer())
    tenir(k, lambda q, p: etoile_hache(k, q, p, fer(), poli(), 1.0), ((-0.62, -0.34, 1.06), -7), ((0.58, -0.44, 0.7), 6))
    return cadre(3.4, 1.05, 106)


def lanceur_de_haches4():  # Fendeurs d'acier
    k = K(0, 0, 0, TAILLE)
    mains = ((-0.63, -0.26, 1.0), (0.59, -0.34, 0.7))
    f, ac, br = fer(), poli(), bronze_vif()
    sang = matiere('sangN', '#5c1c1c', '#8a3028', 3)
    h = barbu(k, BRUNE, mains, 0.48, 0.32, 2, 0.07, br, habit=sang, manches=mailles(), jambes=f, large=1.14)
    h.cape(sang, 0.5, 0.1)
    plastron(k, h, ac, br)
    col(k, ac, 0.47)
    for s in (-1, 1):  # des lames sur les épaules
        k.boule((0.46 * s, 0, 0.84), (0.23, 0.23, 0.17), ac)
        k.tour((0.46 * s, 0, 0.77), [(0.24, 0), (0.24, 0.05)], br, 20)
    for x in (-0.17, 0, 0.17):  # la jupe de plates
        k.plaque((x, -0.41, 0.2), [(-0.09, 0), (0.09, 0), (0.09, 0.2), (-0.09, 0.2)], 0.05, f, (0, -6, 0), 0.01)
    h.ceinture(br)
    casque(h, ac, nasal=True, bord=False)
    bandeau(k, h, br)
    for s in (-1, 1):
        k.boite((0.32 * s, -0.08, h.t - 0.2), (0.08, 0.26, 0.28), ac, 0.025)
    # Le cimier : un fer de hache, tranchant au ciel
    k.plaque((0, -0.06, h.t + 0.3), [(-0.07, 0), (0.07, 0), (0.12, 0.13), (0.28, 0.24), (0.13, 0.34), (-0.13, 0.34), (-0.28, 0.24), (-0.12, 0.13)], 0.1, br, biseau=0.015)
    tenir(k, lambda q, p, s: hache_barbue(k, q, p, f, ac, s, 1.03), ((-0.63, -0.34, 1.0), -4, -1), ((0.59, -0.44, 0.7), 4, 1))
    return cadre(3.5, 1.08, 108)


def lanceur_de_haches5():  # Tempêtes de haches
    k = K(0, 0, 0, TAILLE)
    mains = ((-0.67, -0.28, 0.82), (0.65, -0.34, 0.7))
    n, l, vif = matiere('nuitN', '#2a2428', '#4e4448', 3, rugosite=0.4), ambre(), bronze_vif()
    tempete = matiere('tempete', '#3c4a4e', '#5e7074', 3)
    h = barbu(k, BLANCHE, mains, 0.54, 0.35, 3, 0.06, vif, habit=n, manches=n, jambes=n, bottes=n, large=1.2, yeux='#ffb020')
    h.cape(tempete, 0.56, 0.05)
    plastron(k, h, n, vif)
    col(k, poil('T', '#8a8a88', '#c4c2ba'), 0.52, 0.74, 0.13)
    epaules(k, h, vif, 0.23, l)
    for s in (-1, 1):
        k.plaque((0.16 * s, -0.43, 0.18), [(-0.12, 0), (0.12, 0), (0.12, 0.22), (-0.12, 0.22)], 0.05, n, (0, -6, 0), 0.01)
        k.boite((0.16 * s, -0.45, 0.17), (0.25, 0.05, 0.05), vif, 0.01)
    h.ceinture(vif)
    casque(h, n, nasal=True, bord=False)
    bandeau(k, h, vif, 0.1)
    for i in range(5):  # une couronne de petits fers
        a = R(-64 + 32 * i)
        t = k.ici(0.34 * math.sin(a), -0.34 * math.cos(a), h.t + 0.13, a)
        t.plaque((0, -0.02, 0), [(-0.04, 0), (0.04, 0), (0.1, 0.17), (0, 0.24), (-0.1, 0.17)], 0.06, l if i == 2 else vif, biseau=0.01)
    # Trois haches tournent au-dessus de lui, avec le vent
    SUIVI['essaim'] = []
    for j, a in enumerate((137, 90, 43)):
        x, z = 1.0 * math.cos(R(a)), 0.9 + 1.06 * math.sin(R(a))
        m = len(bpy.context.scene.objects)
        penche = 90 - a
        e = 0.8
        double_hache(k, (x - 0.3 * e * math.sin(R(penche)), 0.1, z - 0.3 * e * math.cos(R(penche))), penche, n, l, e, mat=vif)
        SUIVI['essaim'].append((k.P((x, 0.1, z)), list(bpy.context.scene.objects)[m:]))
    tenir(k, lambda q, p: double_hache(k, q, p, n, l, 1.06, l, vif), ((-0.66, -0.36, 0.82), -3), ((0.64, -0.44, 0.7), 4))
    halo(k, (0, -1.0, 1.5), (1, 0.75, 0.35), 12)
    return cadre(3.8, 1.2, 114)


# --- Cavaliers de bélier ---


def belier_de_guerre(k, laine, tete, corne, r=0.27, e=0.115, tours=10, nu=lambda x: True, bagues=None, yeux=None):
    """Le bélier du rang I, aux cornes plus ou moins grandes. `nu(x)` : là où sa laine boucle encore, hors de l'armure."""
    k.pattes(tete, noir(), ((0.4, 0.2, 0.04), (0.44, -0.21, 0.1), (-0.46, 0.2, -0.05), (-0.42, -0.21, 0.03)), (0.15, 0.1), 0.6, (0.12, 0.11, 0.09))
    k.boule((-0.05, 0, 0.84), (0.66, 0.38, 0.38), laine, 0.1, 2)
    for i in range(26):
        a, b = 2.4 * i, -0.62 + 1.2 * i / 25
        if nu(b):
            c = 0.34 * math.sqrt(max(0, 1 - (b / 0.72) ** 2))
            k.boule((b, c * math.cos(a), 0.86 + c * math.sin(a)), (0.16, 0.14, 0.14), laine)
    k.boule((0.52, 0, 0.98), (0.26, 0.28, 0.32), laine, 0.15, 5)
    k.boule((0.78, 0, 1.2), (0.22, 0.2, 0.22), tete)
    k.baton((0.82, 0, 1.18), (1.1, 0, 0.98), 0.18, 0.11, tete, 12)
    k.boule((1.1, 0, 0.98), (0.1, 0.11, 0.09), matiere('naseau', '#6a5048', '#84685c', 3))
    k.boule((0.68, 0, 1.4), (0.18, 0.2, 0.12), laine, 0.2, 7)
    for s in (-1, 1):
        k.oeil((0.93, 0.155 * s, 1.24), 0.05, yeux or jaune(), (1, 0.6 * s, 0))
        pts = []
        for i in range(tours):
            a, q = R(75 + 44 * i), r - 0.016 * i
            pts.append((0.64 + q * math.cos(a), (0.2 + 0.035 * i) * s, 1.22 + q * math.sin(a)))
        v = k.courbe(pts, (e, 0.02), corne, 2, 10)
        k.boule(pts[0], e * 1.02, corne)
        if bagues:  # des anneaux autour des cornes
            for j in (3, 7, 11):
                if j + 1 < len(v):
                    d = (v[j + 1] - v[j]).normalized()
                    q = e * (1 - j / len(v)) + 0.025
                    k.baton(v[j] - d * 0.035, v[j] + d * 0.035, q, q, bagues, 14)


def caparacon(k, mat, bord, croupe=True, flancs=False):
    """L'armure du bélier : le chanfrein, le poitrail, la croupe."""
    k.baton((0.86, 0, 1.28), (1.1, 0, 1.06), 0.15, 0.09, mat, 10)
    k.boule((0.5, 0, 0.9), (0.33, 0.39, 0.36), mat)
    k.tour((0.3, 0, 0.9), [(0.4, 0), (0.4, 0.06)], bord, 26, rot=(0, 0, 90))
    k.boule((0.8, 0, 0.84), (0.09, 0.12, 0.12), bord)
    if croupe:
        k.boule((-0.44, 0, 0.88), (0.37, 0.43, 0.4), mat)
        k.tour((-0.36, 0, 0.88), [(0.445, 0), (0.445, 0.06)], bord, 26, rot=(0, 0, 90))
    if flancs:
        for s in (-1, 1):  # des plaques qui descendent sur les pattes
            for x in (0.42, -0.5):
                k.boite((x, 0.35 * s, 0.48), (0.34, 0.1, 0.36), mat, 0.03)
                k.boite((x, 0.36 * s, 0.46), (0.34, 0.11, 0.06), bord, 0.015)


MAINS_B = ((-0.62, -0.2, 0.84), (0.36, -0.46, 0.6))


def cavalier_de_belier2():  # Béliers cuirassés
    k = K(-0.04, 0.05, -34, 1.12)
    br, vif = bronze(), bronze_vif()
    belier_de_guerre(k, matiere('laine', '#cfc6b4', '#f2ebdc', 5), matiere('teteB', '#4a4038', '#6a5c50', 4), matiere('corneB', '#a8864e', '#d8b878', 5), nu=lambda x: -0.12 < x < 0.1)
    caparacon(k, br, vif)
    selle(k, cuir(), vif, ardoise(), noir(), 1.1, 0.42)
    c, h = en_selle(k, 0.72, race='nain', habit=ardoise(), manches=mailles(), mains=MAINS_B)
    b = matiere('barbe' + ROUSSE[0], *ROUSSE, 4)
    natter(c, h, b, 0.42, 0.29, 1)
    h.sourcils(b, 0.04)
    plastron(c, h, br)
    col(c, br)
    casque(h, br, nasal=True, bord=False)
    bandeau(c, h, vif)
    for s in (-1, 1):  # de petites cornes de bélier au casque
        c.courbe([(0.3 * s, 0.02, h.t + 0.2), (0.46 * s, 0.06, h.t + 0.24), (0.52 * s, 0, h.t + 0.06), (0.42 * s, -0.12, h.t + 0.0)], (0.095, 0.02), ivoire(), 4)
    h.ceinture()
    m = manche(c, (-0.64, -0.24, 0.84), -10, -0.55, 0.84)
    maillet(m, 0.86, 0.27, 0.16, vif, br)
    return cadre(4.2, 1.3, 126)


def cavalier_de_belier3():  # Cornes de fer
    k = K(-0.06, 0.05, -34, 1.12)
    f, br = fer(), bronze()
    ac = poli()
    belier_de_guerre(k, matiere('laineN', '#4a3c34', '#6e5a4c', 5), matiere('teteN', '#26201e', '#403632', 4), ac, 0.33, 0.155, 10, lambda x: x < 0.1, br, rouge_vif())
    k.baton((0.86, 0, 1.28), (1.1, 0, 1.06), 0.15, 0.09, f, 10)
    k.boule((0.5, 0, 0.9), (0.33, 0.39, 0.36), f)
    k.tour((0.3, 0, 0.9), [(0.4, 0), (0.4, 0.06)], br, 26, rot=(0, 0, 90))
    k.baton((0.96, 0, 1.24), (1.22, 0, 1.42), 0.075, 0.006, ac, 7)  # la pointe du front
    for s in (-1, 1):
        k.baton((0.7, 0.24 * s, 0.9), (0.9, 0.36 * s, 0.94), 0.07, 0.006, ac, 7)
    rouille = matiere('rouille', '#6e2c1c', '#9c4a2c', 3)
    selle(k, rouille, br, f, noir(), 1.1, 0.42)
    c, h = en_selle(k, 0.72, race='nain', habit=f, manches=mailles(), mains=MAINS_B, large=1.02)
    b = matiere('barbe' + BRUNE[0], *BRUNE, 4)
    natter(c, h, b, 0.44, 0.3, 2)
    h.sourcils(b, 0.06)
    h.cape(rouille, 0.42, 0.42)
    plastron(c, h, f, br)
    col(c, poil('F', '#4e3c30', '#7a604a'), 0.46, 0.73, 0.12)
    epaules(c, h, f, 0.19, br)
    casque(h, f, nasal=True, bord=False)
    bandeau(c, h, br)
    for s in (-1, 1):  # les mêmes cornes de fer, sur le casque
        c.courbe([(0.28 * s, 0.02, h.t + 0.2), (0.5 * s, 0.1, h.t + 0.3), (0.62 * s, 0.04, h.t + 0.12), (0.52 * s, -0.12, h.t - 0.02), (0.4 * s, -0.2, h.t + 0.08)], (0.12, 0.02), ac, 4)
    h.ceinture(br)
    # Une masse de fer à pointes
    m = manche(c, (-0.64, -0.24, 0.84), -8, -0.55, 0.78)
    m.boule((0, 0, 0.88), 0.2, f)
    m.tour((0, 0, 0.85), [(0.212, 0), (0.212, 0.06)], br, 20)
    for i in range(5):
        a = R(-90 + 45 * i)
        m.baton((0.16 * math.sin(a), 0, 0.88 + 0.16 * math.cos(a)), (0.33 * math.sin(a), 0, 0.88 + 0.33 * math.cos(a)), 0.07, 0.006, ac, 7)
    m.baton((0, -0.15, 0.88), (0, -0.32, 0.88), 0.07, 0.006, ac, 7)
    return cadre(4.2, 1.3, 126)


def cavalier_de_belier4():  # Enfonceurs
    k = K(-0.08, 0.05, -34, 1.14)
    g, clair, vif = granit(), granit_clair(), bronze_vif()
    mousse = matiere('mousse', '#2c4434', '#466650', 3)
    belier_de_guerre(k, matiere('laineG', '#8a857c', '#b4aea2', 5), matiere('teteN', '#26201e', '#403632', 4), vif, 0.32, 0.15, 9, lambda x: -0.1 < x < 0.05, fer())
    caparacon(k, clair, vif, True, True)
    # Le bélier de siège : un bloc de granit ferré, porté sur le front
    b_ = k.ici(0.9, 0, 1.16, 0, 0, R(-30))
    b_.boite((0.09, 0, 0), (0.26, 0.68, 0.46), g, 0.06)
    b_.boite((0.21, 0, 0.04), (0.08, 0.56, 0.37), vif, 0.03)
    b_.baton((0.23, 0, 0.22), (0.42, 0, 0.22), 0.17, 0.03, fer(), 4)
    selle(k, mousse, vif, g, noir(), 1.12, 0.44)
    c, h = en_selle(k, 0.74, race='nain', habit=g, manches=g, mains=((-0.64, -0.2, 0.82), (0.36, -0.46, 0.6)), large=1.08)
    b = matiere('barbe' + GRISE[0], *GRISE, 4)
    natter(c, h, b, 0.46, 0.31, 2, vif)
    h.sourcils(b, 0.06)
    h.cape(mousse, 0.46, 0.4)
    plastron(c, h, clair, vif)
    col(c, vif, 0.48)
    for s in (-1, 1):
        bloc(c, s, g, vif, (0.36, 0.38, 0.2), 0.47, 0.74, 16)
    h.ceinture(vif)
    # Un heaume bas et carré, à visière
    c.boite((0, 0.02, h.t + 0.09), (0.7, 0.66, 0.24), clair, 0.07)
    c.boite((0, 0.03, h.t + 0.3), (0.48, 0.46, 0.12), clair, 0.05)
    c.boite((0, 0.01, h.t + 0.07), (0.73, 0.7, 0.07), vif, 0.02)
    c.boite((0, -0.02, h.t + 0.22), (0.12, 0.66, 0.24), vif, 0.03)
    for s in (-1, 1):
        c.boite((0.32 * s, -0.03, h.t - 0.17), (0.09, 0.24, 0.27), clair, 0.03)
    # Un tronc ferré, en guise de marteau
    m = manche(c, (-0.66, -0.24, 0.82), -6, -0.56, 0.74, fer(), 0.05)
    m.tour((-0.36, 0, 0.86), [(0.19, 0), (0.19, 0.72)], bois(), 12, rot=(0, 0, 90))
    for x in (-0.38, -0.05, 0.28):
        m.tour((x, 0, 0.86), [(0.215, 0), (0.215, 0.1)], vif, 12, rot=(0, 0, 90))
    return cadre(4.3, 1.34, 128)


def cavalier_de_belier5():  # Avalanches
    k = K(-0.1, 0.14, -34, 1.16)
    n, glace, l, vif = neige(), matiere('glace', '#7ca8c4', '#c4e4f6', 3, rugosite=0.3), ambre(), bronze_vif()
    g = matiere('roche5', '#454a56', '#737a88', 2.2)
    belier_de_guerre(k, n, matiere('teteG', '#5a6470', '#808c98', 4), glace, 0.35, 0.165, 11, bagues=vif, yeux=l)
    k.baton((0.86, 0, 1.28), (1.1, 0, 1.06), 0.15, 0.09, g, 10)
    k.tour((0.26, 0, 0.9), [(0.43, 0), (0.43, 0.09)], vif, 26, rot=(0, 0, 90))
    b_ = k.ici(0.9, 0, 1.2, 0, 0, R(-36))  # une rune d'or au front
    b_.boite((0.1, 0, 0), (0.1, 0.24, 0.24), vif, 0.03)
    b_.boite((0.14, 0, 0.06), (0.08, 0.12, 0.12), l, 0.02)
    for i, (x, y, r) in enumerate(((-0.56, 0.2, 0.24), (-0.66, -0.16, 0.2), (-0.3, -0.34, 0.15))):  # des rochers pris dans la laine du dos
        pic(k, (x, y, 1.0), r, 0.44 - 0.07 * i, g, n, 40 + i, (0, 0, -34))
    al = hasard(5)
    for i in range(11):  # la neige déferle sous ses sabots, et des pierres roulent avec
        u = i / 10
        r = 0.27 - 0.13 * u
        for s in (-1, 1):
            k.boule((-0.78 + 1.36 * u + 0.05 * s, 0.26 * s + 0.08 * (al.random() - 0.5), r * 0.62), (r * 1.15, r, r * (0.85 + 0.35 * al.random())), n, 0.2, i)
    for x, y, z, r in ((-0.92, -0.3, 0.56, 0.085), (-0.74, -0.34, 0.68, 0.06), (-1.0, -0.2, 0.36, 0.07)):
        k.boule((x, y, z), r, n)
    for x, y, z, r in ((-0.62, -0.46, 0.34, 0.12), (-0.2, -0.46, 0.24, 0.1), (0.34, -0.4, 0.16, 0.09)):
        k.roc((x, y, z), (r, r, r), g, int(99 * r))
    selle(k, g, vif, g, g, 1.12, 0.44)
    c, h = en_selle(k, 0.74, race='nain', habit=g, manches=g, mains=((-0.64, -0.2, 0.82), (0.36, -0.46, 0.6)), large=1.12, yeux='#ffb020')
    b = matiere('barbe' + BLANCHE[0], *BLANCHE, 4)
    natter(c, h, b, 0.52, 0.34, 2, vif)
    h.sourcils(b, 0.06)
    h.cape(n, 0.54, 0.34)
    plastron(c, h, g, vif)
    col(c, n, 0.52, 0.74, 0.12)
    for s in (-1, 1):
        pic(c, (0.48 * s, 0.03, 0.74), 0.26, 0.5, g, n, 3 + s, (0, 0, 24 * s))
    h.ceinture(vif)
    casque(h, g, nasal=True, bord=False)
    bandeau(c, h, vif, 0.1)
    c.boite((0, -0.35, h.t + 0.055), (0.1, 0.05, 0.1), l, 0.015)
    for s in (-1, 1):  # de grandes cornes de glace
        c.courbe([(0.28 * s, 0.02, h.t + 0.22), (0.5 * s, 0.06, h.t + 0.3), (0.64 * s, 0.02, h.t + 0.12), (0.56 * s, -0.1, h.t - 0.04)], (0.12, 0.02), glace, 4)
    pic(c, (0, 0.02, h.t + 0.26), 0.2, 0.34, g, n, 12)
    # Un rocher enneigé au bout du manche
    m = manche(c, (-0.66, -0.24, 0.82), -6, -0.56, 0.72, vif, 0.05)
    m.boule((0, 0, 0.88), (0.34, 0.25, 0.25), g, 0.22, 4)
    m.boule((0, 0.01, 0.98), (0.3, 0.23, 0.18), n, 0.2, 6)
    m.boite((0, 0, 0.64), (0.2, 0.2, 0.1), vif, 0.02)
    fissure(m, [(-0.16, -0.27, 0.76), (0, -0.3, 0.93), (0.16, -0.27, 0.76)], l, 0.036)
    halo(c, (0.1, -1.1, 1.0), (1, 0.85, 0.5), 7)
    return cadre(4.5, 1.4, 132)


# --- Souffle-forge ---

MAINS_S = ((-0.62, -0.28, 0.7), (0.56, -0.38, 0.72))


def flammes(c, q, r, mat, haut=0.34, n=3):
    """Des langues de feu, plus hautes au milieu."""
    for i in range(n):
        u = i - (n - 1) / 2
        x = r * 1.5 * u / max(1, (n - 1) / 2)
        c.baton((q[0] + x * 0.6, q[1], q[2]), (q[0] + x, q[1], q[2] + haut * (1 - 0.3 * abs(u))), r, 0.006, mat, 8)


def forgeron(k, robe, barbe, bord, long=0.46, large=0.3, tresse=0, taille=1.0, **kw):
    h = barbu(k, barbe, kw.pop('mains', MAINS_S), long, large, tresse, 0.03, bord, robe=robe, habit=robe, large=taille, **kw)
    k.tour((0, 0, 0.04), [(0.53 * taille, 0), (0.515 * taille, 0.07)], bord, 30, lambda a, i: 1 + 0.06 * math.sin(9 * a))
    return h


def lunettes(k, h, z=0.2):
    for s in (-1, 1):
        k.baton((0.13 * s, -0.28, h.t + z - 0.01), (0.135 * s, -0.42, h.t + z), 0.11, 0.115, bronze(), 16)
        k.baton((0.135 * s, -0.42, h.t + z), (0.135 * s, -0.435, h.t + z), 0.085, 0.085, braise(), 16)


def souffle_forge2():  # Attise-braises
    k = K(0.04, 0, 0, TAILLE)
    br, vif, b = bronze(), bronze_vif(), braise()
    robe = matiere('robeF2', '#74301c', '#a44a2a', 2.6)
    h = forgeron(k, robe, CUIVRE, br, 0.46, 0.3, 1)
    k.plaque((0, -0.5, 0.08), [(-0.25, 0), (0.25, 0), (0.22, 0.44), (-0.22, 0.44)], 0.05, cuir(), (0, -14, 0), 0.01)
    col(k, br)
    epaules(k, h, cuir(), 0.17, br)
    h.ceinture(cuir())
    casque(h, br, nasal=False, bord=False)
    bandeau(k, h, cuir())
    for s in (-1, 1):
        k.boite((0.315 * s, -0.04, h.t - 0.18), (0.07, 0.22, 0.26), cuir(), 0.025)
    lunettes(k, h, 0.22)
    # Un brasero au bout du bâton
    k.baton((-0.64, -0.32, 0), (-0.62, -0.32, 1.22), 0.048, 0.048, bois(), 8)
    c = k.ici(-0.62, -0.32, 1.2)
    c.tour((0, 0, 0), [(0.08, 0), (0.22, 0.12), (0.27, 0.24), (0.27, 0.29)], vif, 18)
    c.boule((0, 0, 0.3), (0.23, 0.23, 0.11), b)
    flammes(c, (0, 0, 0.32), 0.1, b, 0.36)
    for i in range(6):  # ses dents
        a = TAU * i / 6
        c.baton((0.26 * math.cos(a), 0.26 * math.sin(a), 0.26), (0.3 * math.cos(a), 0.3 * math.sin(a), 0.42), 0.04, 0.012, vif, 6)
    # Le soufflet, tenu en main, qui crache des étincelles
    n = len(bpy.context.scene.objects)
    s = k.ici(0.6, -0.46, 0.66, 0, 0, R(24))
    for dx in (-1, 1):
        s.plaque((0.08 * dx - 0.02, 0.0, 0.1), [(-0.03, -0.26), (0.03, -0.26), (0.05, 0.1), (-0.05, 0.1)], 0.3, bois(), (0, 0, 9 * dx), 0.01)
    s.boite((0, 0.13, -0.1), (0.14, 0.24, 0.3), cuir(), 0.03)
    forme = [(-0.05, -0.34), (0.05, -0.34), (0.05, -0.2), (0.2, -0.1), (0.22, 0.1), (0.07, 0.28), (-0.07, 0.28), (-0.22, 0.1), (-0.2, -0.1), (-0.05, -0.2)]
    s.plaque((0, -0.1, 0.1), forme, 0.06, bois(), biseau=0.015)
    s.plaque((0, -0.04, 0.1), [(x * 0.88, z * 0.96) for x, z in forme[2:9]], 0.14, cuir())
    s.boule((0, -0.1, 0.12), (0.08, 0.04, 0.08), vif)
    s.baton((0, -0.05, 0.36), (0, -0.05, 0.56), 0.075, 0.04, vif, 10)
    for x, z, r in ((0.0, 0.66, 0.06), (-0.1, 0.78, 0.045), (0.07, 0.84, 0.04)):
        s.boule((x, -0.05, z), r, b)
    SUIVI['bouche'] = list(bpy.context.scene.objects)[n:]
    halo(k, (-0.5, -0.85, 1.5), (1, 0.55, 0.2), 13)
    return cadre(3.5, 1.1, 108)


def souffle_forge3():  # Cracheurs de lave
    k = K(0.02, 0, 0, TAILLE)
    f, vif, l = fer(), bronze_vif(), lave()
    robe = matiere('robeF3', '#3a2a2c', '#5a4244', 2.6)
    # La chaudière sur son dos, ses tuyaux, et sa gueule de feu
    k.tour((0, 0.34, 0.56), [(0.3, 0), (0.36, 0.1), (0.36, 0.7), (0.26, 0.9), (0.1, 0.98)], vif, 20)
    for z in (0.7, 1.16):
        k.tour((0, 0.34, z), [(0.375, 0), (0.375, 0.06)], f, 20)
    for s in (-1, 1):
        k.baton((0.46 * s, 0.32, 0.7), (0.46 * s, 0.32, 1.68), 0.11, 0.1, f, 12)
        k.tour((0.46 * s, 0.32, 1.3), [(0.125, 0), (0.125, 0.06)], vif, 14)
        k.tour((0.46 * s, 0.32, 1.64), [(0.12, 0), (0.16, 0.12)], vif, 14)
        k.boule((0.46 * s, 0.32, 1.76), (0.13, 0.13, 0.06), l)
        k.baton((0.46 * s, 0.32, 1.76), (0.46 * s, 0.32, 1.98), 0.08, 0.006, l, 8)
    h = forgeron(k, robe, BRUNE, vif, 0.48, 0.32, 2, 1.04, mains=((-0.62, -0.28, 0.7), (0.56, -0.4, 0.74)), manches=f)
    col(k, f, 0.46)
    epaules(k, h, vif, 0.19, f)
    h.ceinture(vif)
    # Un casque de fondeur, fermé sur le front, aux lunettes rouges
    casque(h, f, nasal=True, bord=False)
    bandeau(k, h, vif)
    lunettes(k, h, 0.22)
    # Le creuset renversé : la lave déborde
    k.baton((-0.64, -0.32, 0), (-0.62, -0.32, 1.18), 0.05, 0.05, f, 8)
    c = k.ici(-0.62, -0.32, 1.16)
    c.tour((0, 0, 0), [(0.1, 0), (0.22, 0.08), (0.25, 0.3), (0.28, 0.34)], f, 18)
    c.boule((0, 0, 0.33), (0.25, 0.25, 0.1), l)
    for x, z in ((-0.19, 0.02), (0.02, -0.06), (0.18, 0.1)):
        c.baton((x, -0.2, 0.34), (x * 1.05, -0.235, z), 0.065, 0.05, l, 8)
        c.boule((x * 1.05, -0.235, z), 0.06, l)
    # Le canon à lave, relié à la chaudière
    k.courbe([(0.3, 0.3, 0.8), (0.6, 0.2, 0.62), (0.68, -0.1, 0.5), (0.58, -0.3, 0.58)], (0.065, 0.065), cuir(), 4)
    j = len(bpy.context.scene.objects)
    n = k.ici(0.58, -0.46, 0.72, 0, 0, R(52))
    n.baton((0, 0, -0.18), (0, 0, 0.3), 0.1, 0.12, f, 12)
    n.tour((0, 0, 0.26), [(0.13, 0), (0.15, 0.04), (0.2, 0.16)], vif, 14)
    n.tour((0, 0, -0.04), [(0.125, 0), (0.125, 0.06)], vif, 14)
    n.boule((0, 0, 0.43), (0.15, 0.15, 0.07), l)
    for x, z, r in ((-0.04, 0.56, 0.06), (-0.14, 0.66, 0.045)):
        n.boule((x, 0, z), r, l)
    SUIVI['bouche'] = list(bpy.context.scene.objects)[j:]
    halo(k, (-0.5, -0.9, 1.35), (1, 0.45, 0.15), 14)
    return cadre(3.6, 1.12, 110)


def souffle_forge4():  # Cœurs de magma
    k = K(0.04, 0.08, 0, TAILLE)
    ba, vif, l, b = basalte(), bronze_vif(), lave(), braise()
    robe = matiere('robeF4', '#4c1814', '#782a20', 2.6)
    h = forgeron(k, robe, GRISE, vif, 0.34, 0.33, 0, 1.12, mains=((-0.66, -0.28, 0.7), (0.58, -0.38, 0.74)), manches=ba, yeux='#ff8a1a')
    h.cape(ba, 0.52, 0.06)
    col(k, vif, 0.5)
    for s in (-1, 1):  # des épaulières de basalte qui se fendent
        k.boule((0.46 * s, 0, 0.86), (0.25, 0.25, 0.19), ba, 0.2, 3 + s)
        fissure(k, [(0.34 * s, -0.235, 0.86), (0.45 * s, -0.25, 0.94), (0.52 * s, -0.25, 0.84), (0.64 * s, -0.17, 0.9)], l, 0.026)
    # Le cœur : une porte de four ouverte dans sa poitrine
    p = k.ici(0, -0.4, 0.42, 0, R(-12), e=1.1)
    p.tour((0, 0.03, 0), [(0.25, 0), (0.25, 0.1), (0.19, 0.12)], vif, 24, rot=(0, 90, 0))
    p.boule((0, -0.07, 0), (0.19, 0.1, 0.19), b)
    for x in (-0.085, 0.085):
        p.baton((x, -0.165, -0.19), (x, -0.165, 0.19), 0.024, 0.024, ba, 6)
    for i in range(8):
        a = TAU * i / 8
        p.boule((0.225 * math.cos(a), -0.1, 0.225 * math.sin(a)), 0.03, ba)
    for s in (-1, 1):  # le magma court dans la robe
        fissure(k, [(0.2 * s, -0.43, 0.26), (0.3 * s, -0.43, 0.18), (0.27 * s, -0.48, 0.1)], l, 0.028)
    # Une couronne de fer, ouverte, où le feu affleure
    casque(h, ba, nasal=False, bord=False)
    bandeau(k, h, vif, 0.1)
    k.boule((0, -0.345, h.t + 0.1), (0.07, 0.05, 0.07), b)
    for i in range(5):
        a = R(-70 + 35 * i)
        k.baton((0.28 * math.sin(a), -0.02, h.t + 0.12 + 0.24 * math.cos(a)), (0.46 * math.sin(a), 0.0, h.t + 0.16 + 0.44 * math.cos(a)), 0.085, 0.01, vif if i % 2 else l, 7)
    # Le bâton : une boule de magma serrée dans des griffes
    k.baton((-0.68, -0.32, 0), (-0.66, -0.32, 1.22), 0.05, 0.055, ba, 8)
    c = k.ici(-0.66, -0.32, 1.44)
    c.boule((0, 0, 0), 0.22, b)
    for i in range(3):
        a = R(-90 + 75 * (i - 1))
        c.courbe([(0, 0, -0.27), (0.22 * math.cos(a), 0.22 * math.sin(a), -0.12), (0.25 * math.cos(a), 0.25 * math.sin(a), 0.06), (0.12 * math.cos(a), 0.14 * math.sin(a), 0.27)], (0.06, 0.02), ba, 4, 7)
    c.tour((0, 0, -0.32), [(0.09, 0), (0.12, 0.06)], vif, 14)
    # Dans la main, un éclat du cœur
    k.boule((0.6, -0.46, 0.9), (0.12, 0.11, 0.12), b)
    flammes(k, (0.6, -0.46, 0.94), 0.07, l, 0.3)
    halo(k, (0, -1.1, 0.5), (1, 0.5, 0.18), 12)
    halo(k, (-0.6, -0.9, 1.5), (1, 0.55, 0.2), 8)
    return cadre(3.6, 1.12, 110)


def souffle_forge5():  # Volcans vivants
    k = K(0.02, 0.2, 0, TAILLE)
    ba, vif, l, b = basalte(), bronze_vif(), lave(), braise()
    # Sa robe est un versant de basalte, où coulent des rivières de lave
    h = barbu(k, ('#e04410', '#ffa428'), ((-0.7, -0.3, 0.72), (0.66, -0.38, 0.8)), 0.5, 0.35, 2, 0.05, vif, robe=ba, habit=ba, manches=ba, large=1.24, yeux='#ffd040')
    feu = matiere('barbe#e04410', '#e04410', '#ffa428')
    bs = next(x for x in feu.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    rampe = next(x for x in feu.node_tree.nodes if x.type == 'VALTORGB')
    feu.node_tree.links.new(rampe.outputs['Color'], bs.inputs['Emission Color'])  # la barbe elle-même est en feu
    bs.inputs['Emission Strength'].default_value = 0.55
    h.cape(matiere('capeF5', '#5a1410', '#8c241a', 3), 0.54, 0.03)
    for i in range(9):  # les éboulis, au pied
        a = R(-100 + 25 * i)
        k.roc((0.56 * math.sin(a), -0.46 * math.cos(a), 0.07), (0.13, 0.12, 0.12), ba, i)
    for x0, x1, z in ((-0.3, -0.42, 0.5), (0.28, 0.4, 0.52), (-0.13, -0.17, 0.34), (0.13, 0.2, 0.3)):
        y = lambda z_: -0.36 - 0.18 * (1 - z_ / 0.55)
        fissure(k, [(x0, y(z) + abs(x0) * 0.25, z), ((x0 + x1) / 2 + 0.05, y(z * 0.6) + abs(x0) * 0.2, z * 0.6), (x1, y(0.06) + abs(x1) * 0.25, 0.05)], l, 0.042)
    col(k, vif, 0.52)
    for s in (-1, 1):  # un petit cratère sur chaque épaule
        k.tour((0.52 * s, 0.02, 0.74), [(0.3, 0), (0.22, 0.16), (0.14, 0.32), (0.11, 0.3)], ba, 9, lambda a, i: 1 + 0.08 * math.sin(5 * a + i), (0, 0, 12 * s), False)
        k.boule((0.585 * s, 0.02, 1.05), (0.125, 0.125, 0.06), l)
        k.baton((0.56 * s, -0.13, 1.03), (0.6 * s, -0.25, 0.8), 0.045, 0.035, l, 7)
        flammes(k, (0.59 * s, 0.02, 1.05), 0.065, b, 0.26)
    h.ceinture(vif)
    # Son heaume est le cratère : la lave déborde, et l'éruption monte
    k.tour((0, 0.02, h.t + 0.1), [(0.37, 0), (0.32, 0.12), (0.22, 0.34), (0.17, 0.42), (0.13, 0.38)], ba, 11, lambda a, i: 1 + 0.06 * math.sin(4 * a + i), lisse=False)
    bandeau(k, h, vif, 0.1)
    k.boule((0, 0.02, h.t + 0.5), (0.17, 0.17, 0.07), l)
    for x, z in ((-0.15, 0.24), (0.03, 0.17), (0.17, 0.3)):
        fissure(k, [(x * 0.7, -0.13, h.t + 0.5), (x, -0.24, h.t + 0.36), (x * 1.25, -0.31 + 0.3 * abs(x), h.t + z)], l, 0.045)
    for x, z, r in ((0, 0.98, 0.13), (-0.16, 0.84, 0.09), (0.16, 0.86, 0.09)):
        k.baton((x * 0.5, 0.02, h.t + 0.48), (x, 0.02, h.t + z), r, 0.008, b, 9)
    for x, z, r in ((-0.3, 0.86, 0.05), (0.32, 0.92, 0.055), (0.14, 1.1, 0.045), (-0.13, 1.12, 0.04)):  # les bombes de l'éruption
        k.roc((x, 0.05, h.t + z), (r, r, r), ba if r > 0.05 else l, int(900 * r))
    # Le bâton : un tronçon de basalte fendu par le feu
    k.baton((-0.72, -0.34, 0), (-0.7, -0.34, 1.18), 0.055, 0.06, ba, 7)
    c = k.ici(-0.7, -0.34, 1.16)
    c.tour((0, 0, 0), [(0.09, 0), (0.2, 0.1), (0.22, 0.24), (0.17, 0.3)], ba, 7, lisse=False)
    c.tour((0, 0, 0.0), [(0.12, 0), (0.15, 0.05)], vif, 14)
    c.boule((0, 0, 0.3), (0.19, 0.19, 0.13), l)
    flammes(c, (0, 0, 0.32), 0.1, b, 0.44)
    # Un bloc en fusion au-dessus de la paume
    k.boule((0.7, -0.46, 1.0), (0.15, 0.14, 0.14), l)
    for i in range(4):
        a = TAU * i / 4 + 0.5
        k.roc((0.7 + 0.11 * math.cos(a), -0.53, 1.0 + 0.11 * math.sin(a)), (0.07, 0.06, 0.07), ba, 60 + i)
    halo(k, (0, -1.1, 1.3), (1, 0.5, 0.18), 16)
    halo(k, (0, -1.1, 0.35), (1, 0.45, 0.15), 8)
    return cadre(3.9, 1.25, 116)


# --- Les attaques ---

LAVE, MAGMA = ('#f03408', '#ff9a20'), ('#ff4a08', '#ffd050')
G.SORTS['souffle_forge2'] = ('boule', G.FEU, 'gd')
G.SORTS['souffle_forge3'] = ('boule', LAVE, 'd')
G.SORTS['souffle_forge4'] = ('boule', MAGMA, 'gd')
G.SORTS['souffle_forge5'] = ('boule', LAVE, 'gd')


def viser(i, nom, tourne):
    """Ce qu'il tient à droite (le soufflet, le canon) se couche vers l'ennemi, puis le sort part."""
    h = SUIVI['h']
    G.appliquer(SUIVI['bouche'], G.dans(h.k, G.autour(h.mains[1], ry=tourne * (0, 0.2, 0.5, 1, 1, 0.3)[i])))
    G.sort(i, nom)
    sort_ = [ob for ob in G.scene() if ob.type == 'MESH' and ob.data.materials and ob.data.materials[0].name == 'sort']
    if i in (1, 2):  # rien ne grandit devant lui : tout sort de ce qu'il tient
        for ob in sort_:
            bpy.data.objects.remove(ob)
    elif i == 3:
        G.appliquer(sort_, pose(0.42, 0, -0.08))


def crache_lave(i):
    """Le canon crache un long trait de lave, qui s'égoutte."""
    viser(i, 'souffle_forge3', 42)
    if i != 4:
        return
    k, l = K(0, -0.75, 0, 1), lave()
    for j in range(6):
        u = j / 6
        x, z = 0.82 + 0.7 * u, 1.1 + 0.12 * math.sin(math.pi * u)
        k.boule((x, 0, z), 0.09 + 0.06 * u, l)
        if j % 2:
            k.boule((x - 0.03, 0, z - 0.28 - 0.1 * u), (0.045, 0.045, 0.065), l)


def brise(i):
    """Le coup de masse : les éclats de roche volent là où il tombe."""
    if i in (3, 4):
        for ob in SUIVI['eclats']:
            bpy.data.objects.remove(ob)
    GP.marteau(i)
    if i == 4:
        k = K(0, -0.5, 0, 1)
        for j, (x, z, r) in enumerate(((1.0, 0.12, 0.13), (1.3, 0.1, 0.11), (1.55, 0.3, 0.1), (1.72, 0.62, 0.075), (1.62, 0.95, 0.06))):
            k.roc((x, 0, z), (r, r, r), pierre(), j + 1)


def recule(geste, d):
    """Le même geste, mais au plus fort du coup il reste un peu en arrière : ses pieds ne sortent pas de l'image."""

    def f(i):
        geste(i)
        if i in (3, 4):
            G.appliquer(G.scene(), pose(0, d, 0))

    return f


def eruption(i, nom='souffle_forge5', n=6):
    """La boule de lave part entourée de blocs de basalte."""
    G.sort(i, nom)
    if i not in (3, 4):
        return
    x, k = (0.85, 1.55)[i - 3], K(0, -0.8, 0, 1)
    for j in range(n):
        a = TAU * j / n + 0.5 * i
        r = 0.3 if n > 4 else 0.25
        k.roc((x + r * math.cos(a), 0, 1.15 + r * math.sin(a)), (0.09, 0.08, 0.09), basalte(), 70 + j)


def tempete(i):
    """Il lance sa hache, et celles qui tournaient au-dessus de lui la suivent."""
    essaim = [(c, obs, [ob.matrix_world.copy() for ob in obs]) for c, obs in SUIVI['essaim']]
    GP.jet(i, True)
    if i not in (3, 4):
        return
    vols = (((0.35, 2.25, 60), (-0.15, 2.75, 10), (1.2, 2.6, 110)), ((0.9, 2.1, 170), (0.3, 2.65, 110), (1.45, 2.5, 230)))[i - 3]
    for (c, obs, avant), (x, z, a) in zip(essaim, vols):
        for ob, m in zip(obs, avant):
            ob.matrix_world = pose(x, -0.5, z, 0, 0, R(a)) @ pose(-c.x, -c.y, -c.z) @ m


GESTES = {}
for _r in '2345':
    GESTES['garde_pierre' + _r] = GP.marteau
    GESTES['lanceur_de_haches' + _r] = tempete if _r == '5' else lambda i: GP.jet(i, True)
    GESTES['cavalier_de_belier' + _r] = GP.masse
GESTES['garde_pierre3'] = brise
GESTES['garde_pierre5'] = recule(GP.marteau, 0.1)
GESTES['souffle_forge2'] = recule(lambda i: viser(i, 'souffle_forge2', 50), 0.16)
GESTES['souffle_forge3'] = recule(crache_lave, 0.16)
GESTES['souffle_forge4'] = recule(lambda i: eruption(i, 'souffle_forge4', 4), 0.16)
GESTES['souffle_forge5'] = recule(eruption, 0.16)
