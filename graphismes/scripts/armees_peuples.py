"""Les armées des Elfes, des Nains et des Orcs sur la grande carte : neuf soldats autour de l'étendard de leur peuple.

Mêmes places, même cadre et mêmes gestes que l'armée humaine (troupes.armee et armee_gestes.geste).

  python scripts/armees_peuples.py elfe nain@m3 orc@a5      (Python avec bpy ; ou blender -b --factory-startup -P … -- elfe …)
  python scripts/armees_peuples.py exporter ../src/ui/images/armees [elfe nain orc]

Sans @ : l'image fixe. @m la marche, @d la marche vue de dos, @r sur place, @a l'assaut, @x la défaite, @v la victoire,
huit images chacun (0 à 7). → rendus/carte/t_armee-<peuple>[_<image>].png (PIXELS, ECH ; SAUTE=1 garde ce qui est déjà rendu).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rangs import *  # noqa: E402,F403
from armee_gestes import HAUT, LARGE, PLACES  # noqa: E402
from attaques import COUP_DE_LANCE  # noqa: E402
from troupes import PEAUX, K, M, R, TAU, Homme, acier, arc, bois, carquois, casque, cuir, lance  # noqa: E402

SORTIE = os.path.abspath(os.path.join(M.SORTIE, 'carte'))
# L'échelle des soldats (les humains sont à 0.68) : des elfes élancés, des nains courts et larges, des orcs massifs
TAILLES = dict(elfe=0.7, nain=0.69, orc=0.75)


# --- Les matières ---


def vert_e():
    return matiere('vertE', '#24604e', '#38876c', 2.6)


def feuille_e():
    return matiere('feuille', '#6fae3c', '#9cd45a', 3)


def argent_e():
    return matiere('argentE', '#a9b8c4', '#e6f0f4', 3, rugosite=0.3)


def bois_e():
    return matiere('boisB', '#b89a6c', '#e0c898', 4)


def ardoise():
    return matiere('ardoise', '#4a5260', '#6e7888', 2.2)


def bronze():
    return matiere('bronzeN', '#94602c', '#c98c48', 3, rugosite=0.4)


def pierre():
    return matiere('pierreN', '#77736c', '#a19b90', 1.9)


def peau_o():
    return matiere('peau_orc', *PEAUX['orc'], 3)


def rouge_o():
    return matiere('rouge', '#8e1f1f', '#c03428', 3)


def fer_o():
    return matiere('ferO', '#4c4a52', '#7c7a84', 3, rugosite=0.5)


def fourrure_o():
    return matiere('fourrureO', '#4e3c30', '#705846', 5)


# --- Les armes ---


def en_main(k, q, d, sens=1):
    """Le repère d'une arme tenue en `q`, dressée vers `d` : son plat est toujours tourné vers nous, son tranchant vers la droite ou le bas."""
    z = (k.m.to_3x3() @ Vector(d)).normalized()
    x = Vector((0, math.cos(R(25)), -math.sin(R(25)))).cross(z)
    x = (x if x.length > 0.25 else Vector((1, 0, 0)) - z * z.x).normalized() * sens
    y = z.cross(x)
    m = Matrix((x, y, z)).transposed().to_4x4()
    m.translation = k.P(q)
    return K(m=m @ Matrix.Scale(k.e, 4), e=k.e)


def lame(a, long=1.0):
    """La lame courbe des danselames."""
    a.baton((0, 0, -0.17), (0, 0, 0.13), 0.04, 0.045, cuir(), 8)
    a.boule((0, 0, -0.19), 0.055, or_())
    dos, fil = [], []
    for i in range(9):
        t = i / 8
        x, l = 0.34 * t * t * long, (0.065 + 0.04 * math.sin(math.pi * t)) * min(1, 3.2 * (1 - t))
        dos.append((x - l, 0.13 + 0.86 * t * long))
        fil.append((x + l, 0.13 + 0.86 * t * long - 0.05 * t))
    a.plaque((0, -0.025, 0), fil + dos[::-1][1:], 0.05, argent_e())
    a.boite((0, 0, 0.11), (0.26, 0.08, 0.06), or_(), 0.015)


def marteau(a):
    a.baton((0, 0, -0.45), (0, 0, 0.75), 0.045, 0.045, bois(), 8)
    a.boite((0, 0, 0.66), (0.56, 0.28, 0.3), pierre(), 0.04)
    for s in (-1, 1):
        a.boite((0.215 * s, 0, 0.65), (0.075, 0.31, 0.32), bronze(), 0.012)


def hachette(a, e=1.0):
    a = a.ici(0, 0, 0, e=e)
    a.baton((0, 0, -0.16), (0, 0, 0.44), 0.04, 0.038, bois(), 8)
    a.plaque((0, -0.035, 0.34), [(-0.05, -0.07), (-0.05, 0.07), (0.06, 0.07), (0.24, 0.17), (0.28, 0.0), (0.22, -0.2), (0.06, -0.07)], 0.07, acier())


def grande_hache(a):
    """La hache à deux mains, son milieu entre les deux mains."""
    a.baton((0, 0, -0.62), (0, 0, 0.9), 0.05, 0.05, bois(), 8)
    a.boule((0, 0, -0.64), 0.07, fer_o())
    for s, e in ((-1, 0.58), (1, 0.84)):
        q = [(0.03, -0.11), (0.03, 0.11), (0.2, 0.17), (0.35, 0.33), (0.45, 0.14), (0.47, -0.06), (0.42, -0.24), (0.3, -0.36), (0.2, -0.17)]
        a.plaque((0, -0.04, 0.72), [(x * s * e, z * e) for x, z in q][:: -s], 0.08, fer_o())
        q = [(0.35, 0.33), (0.45, 0.14), (0.47, -0.06), (0.42, -0.24), (0.3, -0.36), (0.33, -0.21), (0.36, -0.05), (0.34, 0.12)]
        a.plaque((0, -0.055, 0.72), [(x * s * e, z * e) for x, z in q][:: -s], 0.11, poli())


def javelot(a):
    lance(a, (0, 0, -0.62), (0, 0, 0.42), fer=poli(), r=0.038)
    for s in (-1, 1):
        a.plume((0, -0.02, -0.56), (0.5 * s, 0, 0.7), 0.24, 0.11, rouge_o())


# --- Les Elfes ---


def danselame(k, n, g='repos', j=0.0):
    if g == 'a':
        mg = ((-0.58, -0.24, 0.94), (-0.58, -0.06, 1.2), (-0.48, 0.02, 1.34), (-0.3, -0.58, 1.02), (-0.24, -0.58, 0.78), (-0.52, -0.34, 0.92))[j]
        md = ((0.52, -0.34, 0.66), (0.54, -0.2, 0.78), (0.5, -0.08, 0.95), (0.4, -0.3, 1.1), (0.22, -0.62, 0.96), (0.5, -0.42, 0.7))[j]
        a, b = R((8, -12, -40, 66, 96, 30)[j]), R((20, -6, -24, -14, 70, 24)[j])
        dg, dd = (-0.16, -math.sin(a), math.cos(a)), (0.3, -math.sin(b), math.cos(b))
    elif g == 'v':
        mg, md = (-0.5, -0.2, 1.22 + 0.24 * j), (0.5, -0.2, 1.22 + 0.24 * j)
        dg, dd = (-0.55 + 0.75 * j, 0, 1), (0.55 - 0.75 * j, 0, 1)
    elif g == 'x':
        mg, md = (-0.58 - 0.12 * j, -0.24 + 0.34 * j, 0.94 - 0.1 * j), (0.52 + 0.14 * j, -0.34 + 0.4 * j, 0.66)
        dg, dd = (-0.24 - 0.4 * j, -0.1, 0.97), (0.42 + 0.5 * j, -0.1, 0.9 - 0.6 * j)
    else:
        mg, md, dg, dd = (-0.58, -0.24, 0.94), (0.52, -0.34, 0.66), (-0.2, -0.1, 0.97), (0.42, -0.1, 0.9)
    h = Homme(k, 'elfe', habit=vert_e(), manches=matiere('mancheE', '#3d8a4c', '#5cae62', 3), jambes=matiere('jambesE', '#4a4038', '#6a5c4e', 4), bottes=matiere('bottesE', '#2c4a3c', '#3f6654', 4), mains=(mg, md), yeux='#3a7a3a')
    blond = (matiere('blondE', '#c4a050', '#ecd08a', 4), matiere('blondP', '#cdbf96', '#f2e8c8', 4))[n % 2]
    h.cheveux(blond, True)
    h.sourcils(blond, -0.005)
    h.cape(vert_e(), 0.44, 0.42)
    # Un col d'argent taillé en feuilles, et les pans du tabard
    k.tour((0, 0, 0.94), [(0.35, -0.03), (0.29, 0.08), (0.17, 0.16)], argent_e(), 32, lambda a, i: 1 + (0.16 * math.cos(6 * a + 1.57) if i == 0 else 0))
    k.plume((0, -0.3, 0.6), (0, -0.12, -1), 0.44, 0.26, feuille_e())
    h.ceinture(or_())
    k.tour((0, 0, h.t + 0.12), [(0.34, 0), (0.34, 0.065)], or_(), 24)
    k.plume((0, -0.35, h.t + 0.13), (0, 0, 1), 0.24, 0.13, argent_e())
    lame(en_main(k, mg, dg), 1.05)
    lame(en_main(k, md, dd, -1 if g != 'a' else 1), 0.95)


def sentinelle(k, n, g='repos', j=0.0):
    tendu = True
    if g == 'a':
        mg, md = (-0.64, -0.34, 0.98), ((-0.04, -0.42, 1.0), (0.04, -0.4, 1.01), (0.12, -0.38, 1.02), (0.2, -0.34, 1.05), (0.1, -0.36, 1.02), (-0.04, -0.42, 1.0))[j]
        tendu = j not in (3, 4)
    elif g == 'v':
        mg, md, tendu = (-0.56, -0.2, 1.24 + 0.2 * j), (0.5, -0.16, 1.28 + 0.2 * j), False
    elif g == 'x':
        mg, md, tendu = (-0.64, -0.34 + 0.1 * j, 0.96 - 0.15 * j), (-0.02 + 0.5 * j, -0.42 + 0.3 * j, 1.0 - 0.25 * j), j == 0
    else:
        mg, md = (-0.64, -0.34, 0.96), (-0.04, -0.42, 1.0)
    h = Homme(k, 'elfe', habit=vert_e(), manches=matiere('linE', '#cfc8a8', '#ece6cc', 3), jambes=matiere('jambesE', '#4a4038', '#6a5c4e', 4), bottes=matiere('bottesE', '#2c4a3c', '#3f6654', 4), mains=(mg, md), yeux='#3a7a3a')
    chatain = matiere('chatainE', '#8c5a34', '#b88450', 4)
    h.cape(feuille_e(), 0.42, 0.34)
    h.cheveux(chatain, True)
    h.sourcils(chatain, -0.005)
    h.ceinture(or_())
    k.tour((0, 0.01, 0.94), [(0.37, -0.12), (0.3, 0.08), (0.17, 0.17)], feuille_e(), 32, lambda a, i: 1 + (0.13 * math.cos(8 * a) if i == 0 else 0))
    k.tour((0, 0, h.t + 0.12), [(0.34, 0), (0.34, 0.06)], argent_e(), 24)
    k.plume((0.24, -0.2, h.t + 0.15), (0.6, 0, 1), 0.36, 0.13, ivoire())
    carquois(k, 0.24, 0.2, 0.66, '#6fae3c')
    m = Vector(mg) + Vector((0, -0.02, 0))
    arc(k, m, Vector(md) + Vector((0, -0.02, 0)) if tendu else m + Vector((0.2, 0, 0)), h=0.8, mat=bois_e(), r=0.05)
    if not tendu:  # la flèche est partie : ses deux morceaux s'en vont
        for ob in list(bpy.context.scene.objects)[-2:]:
            bpy.data.objects.remove(ob)


# --- Les Nains ---


def garde_pierre(k, n, g='repos', j=0.0):
    mg, d, bou = Vector((-0.62, -0.28, 0.62)), (-0.12, 0, 1), Vector((0.5, -0.48, 0.45))
    if g == 'a':
        mg += Vector(((0, 0, 0), (0, 0.14, 0.34), (0.06, 0.24, 0.5), (0.34, -0.34, 0.3), (0.38, -0.34, 0.14), (0.14, -0.1, 0.06))[j])
        a = R((6, -14, -40, 54, 84, 24)[j])
        d = (-0.1, -math.sin(a), math.cos(a))
    elif g == 'v':
        mg, d = mg + Vector((0.06, 0.06, 0.4 + 0.3 * j)), (-0.3 + 0.35 * j, 0, 1)
        bou += Vector((0.06, 0.06, 0.1 + 0.18 * j))
    elif g == 'x':
        mg, d = mg + Vector((-0.1, 0.38, 0.06)) * j, (-0.12 - 0.5 * j, 0.06 * j, 1)
    h = Homme(k, 'nain', habit=ardoise(), manches=matiere('mailles', '#6a7080', '#8d94a4', 5), jambes=ardoise(), large=1.1, mains=(tuple(mg), tuple(bou + Vector((0.04, 0.16, 0.08)))))
    poil = (matiere('roux', '#a84c1c', '#d47030', 4), matiere('barbeN1', '#4c3222', '#74523a', 4), matiere('barbeH', '#b8863a', '#deb058', 4))[n % 3]
    h.barbe(poil, 0.46, 0.31)
    h.sourcils(poil, 0.045)
    for s in (-1, 1):  # des épaulières taillées dans le roc
        k.boite((0.43 * s, 0, 0.76), (0.32, 0.36, 0.18), pierre(), 0.05, (0, 0, 20 * s))
    k.tour((0, 0, 0.72), [(0.45, -0.07), (0.38, 0.08), (0.2, 0.18)], bronze(), 24)
    h.ceinture()
    casque(h, acier(), nasal=True, bord=False)
    k.tour((0, 0, h.t + 0.04), [(0.35, 0), (0.35, 0.09)], bronze(), 24)
    for i in range(5):  # la crête de bronze, d'une oreille à l'autre
        a = R(-60 + 30 * i)
        k.plaque((0.27 * math.sin(a), -0.03, h.t + 0.1 + 0.27 * math.cos(a)), [(-0.07, 0), (0.07, 0), (0.1, 0.17), (0, 0.23), (-0.1, 0.17)], 0.08, bronze(), (0, 0, math.degrees(a)))
    marteau(en_main(k, tuple(mg + Vector((0, -0.03, 0))), d))
    # Le pavois : une dalle cerclée de bronze, et sa montagne
    p = k.ici(*bou, R(-12), e=0.86)
    f = lambda e: [(-0.36 * e, -0.46 * e), (0.36 * e, -0.46 * e), (0.42 * e, 0.1 * e), (0.33 * e, 0.47 * e), (0, 0.6 * e), (-0.33 * e, 0.47 * e), (-0.42 * e, 0.1 * e)]
    p.plaque((0, 0, 0), f(1), 0.1, bronze(), biseau=0.02)
    p.plaque((0, -0.04, 0), f(0.8), 0.07, ardoise())
    p.plaque((0, -0.07, -0.08), [(-0.27, -0.1), (0.27, -0.1), (0.13, 0.14), (0.08, 0.07), (-0.04, 0.34), (-0.13, 0.1), (-0.17, 0.16)], 0.05, bronze())


def lanceur_de_haches(k, n, g='repos', j=0.0):
    mg, d, en = Vector((-0.66, -0.26, 1.0)), (-0.38, 0, 0.92), True
    md, dd = Vector((0.56, -0.36, 0.6)), (0.5, -0.1, 0.8)
    if g == 'a':
        mg += Vector(((0, 0, 0), (0.06, 0.16, 0.16), (0.14, 0.3, 0.24), (0.2, -0.32, 0.12), (0.26, -0.3, -0.16), (0.04, -0.02, 0))[j])
        a = R((0, -16, -40, 0, 0, -4)[j])
        d, en = (-0.38, -math.sin(a), 0.92 * math.cos(a)), j not in (3, 4)
    elif g == 'v':
        mg, d = mg + Vector((0.08, 0.06, 0.1 + 0.26 * j)), (-0.5 + 0.6 * j, 0, 1)
        md, dd = md + Vector((-0.02, 0.14, 0.45 + 0.26 * j)), (0.5 - 0.6 * j, 0, 1)
    elif g == 'x':
        mg, d = mg + Vector((0, 0.2, -0.25)) * j, (-0.38 - 0.4 * j, 0, 0.92)
        md, dd = md + Vector((0.08, 0.36, 0)) * j, (0.5 - 0.4 * j, -0.1, 0.8 - 1.8 * j)
    brique = matiere('brique', '#7c3428', '#a8503c', 3)
    h = Homme(k, 'nain', habit=brique, manches=matiere('peau_nain', *PEAUX['nain'], 3), large=1.05, mains=(tuple(mg), tuple(md)))
    ble = (matiere('barbeH', '#b8863a', '#deb058', 4), matiere('barbeB2', '#8c8478', '#b8b0a2', 4))[n % 2]
    h.barbe(ble, 0.42, 0.3)
    h.sourcils(ble, 0.04)
    k.tour((0, 0, 0.72), [(0.44, -0.06), (0.37, 0.08), (0.2, 0.18)], matiere('fourrureN', '#7a6a58', '#a0907a', 5), 26, lambda a, i: 1 + (0.1 * math.sin(11 * a) if i == 0 else 0))
    h.ceinture()
    casque(h, cuir(), nasal=False, bord=False)
    k.tour((0, 0, h.t + 0.04), [(0.35, 0), (0.35, 0.09)], bronze(), 24)
    k.boule((0, 0, h.t + 0.42), 0.085, bronze())
    for s in (-1, 1):
        k.boite((0.315 * s, -0.04, h.t - 0.17), (0.07, 0.2, 0.25), cuir(), 0.025)
    if en:
        hachette(en_main(k, tuple(mg + Vector((0, -0.03, 0))), d, -1 if g != 'a' else 1), 1.2)
    hachette(en_main(k, tuple(md + Vector((0, -0.03, 0))), dd), 1.1)


# --- Les Orcs ---


def ravageur(k, n, g='repos', j=0.0):
    c, d = Vector((-0.3, -0.46, 0.74)), Vector((-0.42, 0, 0.91))
    if g == 'a':
        c = Vector(((-0.3, -0.46, 0.74), (-0.14, -0.4, 1.0), (-0.06, -0.3, 1.24), (-0.08, -0.5, 0.98), (-0.08, -0.52, 0.8), (-0.2, -0.48, 0.78))[j])
        d = Vector(((-0.42, 0, 0.91), (-0.45, 0.35, 0.8), (-0.2, 0.66, 0.72), (-0.12, -0.92, 0.38), (-0.08, -0.99, -0.06), (-0.5, -0.45, 0.72))[j])
    elif g == 'v':
        c, d = Vector((-0.04, -0.3, 1.3 + 0.26 * j)), Vector((-0.8, 0, 0.55 - 0.25 * j))
    elif g == 'x':
        c, d = c.lerp(Vector((-0.1, -0.42, 0.72)), j), d.lerp(Vector((-0.75, 0, 0.66)), j)
    d.normalize()
    w = 0.42 if g == 'v' else 0.24
    mg, md = c + d * w, c - d * w
    h = Homme(k, 'orc', habit=peau_o(), manches=peau_o(), jambes=matiere('pagneO', '#8a5a34', '#b07c4c', 3), large=1.1, mains=(tuple(mg), tuple(md)), yeux='#a02a1a')
    h.sourcils(peau_o(), 0.05)
    for i in range(5):  # la crête rouge, hirsute
        for s in (-1, 1):
            k.baton((0.035 * s, -0.17 + 0.09 * i, h.t + 0.2), ((0.14 - 0.015 * i) * s, -0.2 + 0.15 * i, h.t + 0.58 - 0.045 * i), 0.085, 0.012, rouge_o(), 7)
    for s in (-1, 1):  # les peintures de guerre
        k.baton((0.1 * s, -0.285, h.t - 0.05), (0.23 * s, -0.225, h.t - 0.11), 0.026, 0.02, rouge_o(), 6)
    k.tour((0, 0, 0.84), [(0.47, -0.05), (0.38, 0.1), (0.2, 0.21)], fourrure_o(), 30, lambda a, i: 1 + (0.13 * math.sin(10 * a) if i == 0 else 0))
    k.boule((0.42, 0, 1.0), (0.22, 0.22, 0.17), fer_o())
    for x, z, a in ((0.38, 1.11, 12), (0.56, 1.04, 58)):
        k.baton((x, -0.04, z), (x + 0.22 * math.sin(R(a)), -0.06, z + 0.22 * math.cos(R(a))), 0.065, 0.006, ivoire(), 7)
    h.ceinture(rouge_o())
    k.boule((0, -0.4, 0.58), (0.09, 0.05, 0.09), ivoire())
    for x, l in ((-0.2, 0.27), (0, 0.36), (0.2, 0.27)):
        k.plume((x, -0.33, 0.54), (x * 0.5, -0.12, -1), l, 0.24, cuir())
    grande_hache(en_main(k, tuple(c), d))


def lanceur_de_javelots(k, n, g='repos', j=0.0):
    mg, d, en = Vector((-0.64, -0.28, 1.02)), (-0.4, -0.05, 0.9), True
    t = Vector((0.46, -0.46, 0.64))
    if g == 'a':
        mg = Vector(((-0.64, -0.28, 1.02), (-0.5, -0.16, 1.2), (-0.34, -0.12, 1.3), (-0.82, -0.36, 1.16), (-0.78, -0.4, 0.98), (-0.64, -0.28, 1.04))[j])
        d, en = ((-0.4, -0.05, 0.9), (-0.8, -0.1, 0.5), (-0.95, -0.1, 0.3), (-1, 0, 0), (-1, 0, 0), (-0.6, -0.1, 0.8))[j], j not in (3, 4)
    elif g == 'v':
        mg, d = mg + Vector((0.08, 0.06, 0.16 + 0.26 * j)), (-0.5 + 0.5 * j, 0, 1)
        t += Vector((0.06, 0.1, 0.2 + 0.2 * j))
    elif g == 'x':
        mg, d = mg + Vector((-0.04, 0.16, -0.24)) * j, (-0.4 - 0.3 * j, 0, 0.9)
        t += Vector((0.14, 0.5, -0.06)) * j
    h = Homme(k, 'orc', habit=cuir(), manches=peau_o(), jambes=matiere('pagneO', '#8a5a34', '#b07c4c', 3), large=0.98, mains=(tuple(mg), tuple(t + Vector((0, 0.1, 0)))), yeux='#a06a1a')
    h.sourcils(peau_o(), 0.045)
    for x, z in ((0.08, 1.5), (0.28, 1.56), (0.46, 1.42)):  # le faisceau de javelots
        lance(k, (x * 0.4 - 0.1, 0.34, 0.6), (x + 0.1, 0.34, z), fer=fer_o(), r=0.032)
    k.baton((0.0, 0.32, 0.56), (0.18, 0.32, 1.08), 0.14, 0.17, cuir(), 12)
    k.tour((0, 0, h.t + 0.08), [(0.315, 0), (0.3, 0.1)], rouge_o(), 24)
    k.boule((0, 0.03, h.t + 0.3), (0.11, 0.11, 0.08), noir())
    k.courbe([(0, 0.04, h.t + 0.32), (-0.06, 0.08, h.t + 0.52), (-0.24, 0.1, h.t + 0.5), (-0.36, 0.1, h.t + 0.3)], (0.1, 0.02), noir(), 3)
    k.tour((0, 0, 0.86), [(0.43, -0.05), (0.35, 0.1), (0.2, 0.19)], fourrure_o(), 30, lambda a, i: 1 + (0.13 * math.sin(10 * a) if i == 0 else 0))
    h.ceinture(rouge_o())
    for x, l in ((-0.18, 0.25), (0, 0.33), (0.18, 0.25)):
        k.plume((x, -0.31, 0.54), (x * 0.5, -0.12, -1), l, 0.22, matiere('pagneO', '#8a5a34', '#b07c4c', 3))
    if en:
        javelot(en_main(k, tuple(mg + Vector((0, -0.03, 0))), d))
    p = k.ici(*(t + Vector((0, -0.06, 0))), R(-12))  # une targe de bois cerclée de fer
    p.tour((0, 0.04, 0), [(0.27, 0), (0.27, 0.06), (0.25, 0.08)], fer_o(), 24, rot=(0, 90, 0))
    p.tour((0, 0.0, 0), [(0.21, 0), (0.21, 0.06)], bois(), 24, rot=(0, 90, 0))
    p.boule((0, -0.07, 0), (0.09, 0.06, 0.09), ivoire())


# --- Les étendards ---


def pli(x, z, y, phase, vent):
    """L'ondulation de l'étoffe, la même que celle du drapeau humain : la doublure, le drap et l'emblème la suivent ensemble."""
    t, u = (3.03 - z) / 1.43, x / 0.55
    return (x, y - 0.06 * math.sin(math.pi * t) + (0.045 + vent) * math.sin(3 * math.pi * u + 1 - TAU * phase) * t, z + (0.03 + vent) * t * math.sin(math.pi * u + 2 - TAU * phase))


def etoffe(k, gauche, droite, haut, bas, y, mat, phase, vent, n=24, m=10):
    """Un pan de tissu : ses bords gauche(t) et droit(t), de haut(u) à bas(u), t de 0 (en haut) à 1, u de -1 à 1."""
    s, f = [], []
    for j in range(m):
        t = j / (m - 1)
        for i in range(n + 1):
            u = 2 * i / n - 1
            x = gauche(t) + (droite(t) - gauche(t)) * (u + 1) / 2
            s.append(pli(x, haut(u) + (bas(u) - haut(u)) * t, y, phase, vent))
    for j in range(m - 1):
        for i in range(n):
            a = j * (n + 1) + i
            f.append((a, a + 1, a + n + 2, a + n + 1))
    k.nappe(s, f, mat, 0.03, True)


def motif(k, a, b, mat, phase, vent, y=-0.13):
    """Un emblème cousu : la bande comprise entre deux lignes de points (x, z)."""
    # Redécoupé finement, pour épouser les plis sans que l'étoffe passe au travers
    lignes, m = [], 7
    for i in range(len(a) - 1):
        d = max(1, math.ceil(math.dist(a[i], a[i + 1]) / 0.05))
        lignes += [[tuple(p[i][c] + (p[i + 1][c] - p[i][c]) * j / d for c in (0, 1)) for p in (a, b)] for j in range(d)]
    lignes.append([a[-1], b[-1]])
    s = [pli(p[0] + (q[0] - p[0]) * j / (m - 1), p[1] + (q[1] - p[1]) * j / (m - 1), y, phase, vent) for p, q in lignes for j in range(m)]
    f = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(len(lignes) - 1) for j in range(m - 1)]
    k.nappe(s, f, mat, 0.03, False)


def etendard_elfe(k, phase, vent):
    """Une grande feuille de drap vert, pendue à un bois vivant : un croissant d'argent et sa jeune pousse."""
    b = matiere('boisVif', '#6a5236', '#94764e', 5)
    k.courbe([(0, 0, 0), (0.035, 0, 0.9), (-0.035, 0, 1.9), (0.03, 0, 2.7), (0, 0, 3.2)], (0.065, 0.05), b, 4, 10)
    for s in (-1, 1):  # deux rameaux qui portent l'étoffe, et se redressent en feuilles
        k.courbe([(0, -0.02, 2.98), (0.3 * s, -0.02, 3.1), (0.56 * s, -0.02, 3.05), (0.7 * s, -0.02, 3.18)], (0.055, 0.03), b, 4, 9)
        k.plume((0.68 * s, -0.03, 3.14), (0.25 * s, 0, 1), 0.27, 0.16, feuille_e())
        k.plume((0.36 * s, -0.03, 3.1), (0.4 * s, 0, 1), 0.24, 0.14, feuille_e())
        k.plume((0.02 * s, -0.03, 3.14), (0.7 * s, 0, 1), 0.34, 0.17, feuille_e())
    k.plume((0, -0.05, 3.14), (0, 0, 1), 0.5, 0.22, argent_e())
    # La feuille : elle s'élargit un peu, puis finit en pointe
    large = lambda l: lambda t: l * (0.9 + 0.35 * t) * max(0.03, 1 - t ** 2.6) ** 0.8
    for l, z0, z1, y, mat in ((0.57, 3.04, 1.4, -0.04, argent_e()), (0.47, 3.01, 1.55, -0.085, matiere('drapE', '#17502c', '#2a7a40', 3))):
        d = large(l)
        etoffe(k, lambda t, d=d: -d(t), d, lambda u, z0=z0: z0 + 0.05 * math.sin(math.pi * abs(u)), lambda u, z1=z1: z1, y, mat, phase, vent, 24, 14)
    # Le croissant, ouvert vers le haut
    a, c = [], []
    for i in range(17):
        v = R(-212 + 244 * i / 16)
        a.append((0.33 * math.cos(v), 2.42 + 0.33 * math.sin(v)))
        w = R(-205 + 230 * i / 16)
        c.append((0.27 * math.cos(w), 2.515 + 0.27 * math.sin(w)))
    a[0] = c[0]
    a[-1] = c[-1]
    motif(k, a, c, argent_e(), phase, vent)
    g, d = [], []
    for i in range(9):  # la pousse, au creux du croissant
        t = i / 8
        l = 0.115 * math.sin(math.pi * t ** 0.8)
        g.append((-l, 2.34 + 0.48 * t))
        d.append((l, 2.34 + 0.48 * t))
    motif(k, g, d, feuille_e(), phase, vent, -0.15)


def etendard_nain(k, phase, vent):
    """Un drap d'ardoise coupé au carré, ferré de bronze, sur une hampe en marteau : la montagne."""
    b = matiere('boisNoir', '#4a3424', '#6a4c34', 5)
    k.boite((0, 0, 0), (0.12, 0.12, 3.1), b, 0.015)
    for z in (0.5, 1.35, 2.85):
        k.boite((0, 0, z), (0.17, 0.17, 0.09), bronze(), 0.015)
    k.boite((0, -0.02, 3.0), (1.3, 0.12, 0.11), b, 0.02)
    for s in (-1, 1):
        k.boite((0.62 * s, -0.02, 2.96), (0.14, 0.19, 0.19), bronze(), 0.025)
    k.boite((0, 0, 3.2), (0.56, 0.26, 0.3), pierre(), 0.04)  # la tête de marteau
    k.boite((0, 0, 3.1), (0.15, 0.15, 0.5), bronze(), 0.02)
    for s in (-1, 1):
        k.boite((0.21 * s, 0, 3.185), (0.09, 0.3, 0.33), bronze(), 0.015)
    pan = lambda x0, x1, z0, z1, y, mat, n=24, m=8: etoffe(k, lambda t: x0, lambda t: x1, lambda u: z0, lambda u: z1, y, mat, phase, vent, n, m)
    drap = matiere('drapN', '#39424f', '#566273', 2.4)
    pan(-0.56, 0.56, 3.03, 1.82, -0.04, bronze())
    pan(-0.47, 0.47, 3.0, 1.9, -0.085, drap)
    for x in (-0.42, 0, 0.42):  # trois pans carrés, comme des créneaux
        pan(x - 0.14, x + 0.14, 1.84, 1.48, -0.04, bronze(), 8, 5)
        pan(x - 0.065, x + 0.065, 1.92, 1.57, -0.085, drap, 8, 5)
    # La montagne, sa cime claire et le soubassement
    cimes = [(-0.38, 2.12), (-0.2, 2.45), (-0.11, 2.34), (0.05, 2.78), (0.2, 2.43), (0.26, 2.5), (0.38, 2.12)]
    cl = matiere('bronzeClair', '#c08440', '#efbc70', 3, rugosite=0.4)
    motif(k, cimes, [(x, 2.11) for x, _ in cimes], cl, phase, vent)
    motif(k, [(-0.04, 2.59), (0.05, 2.79), (0.13, 2.59)], [(-0.04, 2.57), (0.03, 2.5), (0.13, 2.57)], ivoire(), phase, vent, -0.15)
    motif(k, [(-0.38, 2.05), (0, 2.05), (0.38, 2.05)], [(-0.38, 1.98), (0, 1.98), (0.38, 1.98)], cl, phase, vent)


def etendard_orc(k, phase, vent):
    """Une peau rouge déchirée, lacée à un tronc mal dégrossi : les défenses peintes, et un crâne cornu."""
    b = matiere('troncO', '#4c3626', '#72533a', 5)
    k.courbe([(0.02, 0, 0), (-0.05, 0, 0.8), (0.05, 0, 1.7), (-0.03, 0, 2.5), (0.0, 0, 3.2)], (0.1, 0.07), b, 3, 9)
    for z, s in ((0.95, 1), (1.4, -1)):  # des moignons de branches
        k.baton((0, -0.02, z), (0.2 * s, -0.05, z + 0.14), 0.05, 0.03, b, 7)
    k.baton((-0.72, -0.02, 2.96), (0.72, -0.02, 3.1), 0.06, 0.05, b, 9)
    for s in (-1, 1):
        k.baton((0.68 * s, -0.02, 3.03 + 0.065 * s), (0.86 * s, -0.02, 3.18 + 0.065 * s), 0.065, 0.006, ivoire(), 7)
    k.boule((0, -0.04, 3.02), (0.13, 0.13, 0.1), cuir())
    # Le crâne
    k.boule((0, -0.06, 3.36), (0.2, 0.19, 0.18), ivoire())
    k.boite((0, -0.13, 3.13), (0.19, 0.14, 0.13), ivoire(), 0.025)
    for s in (-1, 1):
        k.boule((0.08 * s, -0.22, 3.34), (0.058, 0.05, 0.062), noir())
        k.courbe([(0.16 * s, -0.04, 3.42), (0.34 * s, -0.05, 3.42), (0.4 * s, -0.06, 3.64)], (0.07, 0.008), ivoire(), 4, 9)
    # La peau : des bords irréguliers, un bas en lambeaux
    bord = lambda s, l: lambda t: s * (l + 0.05 * math.sin(7 * t + s) + 0.03 * math.sin(17 * t + 2 * s))
    dents = (1.62, 1.98, 1.5, 1.8, 1.72, 2.02, 1.44, 1.86, 1.66, 1.56, 1.96, 1.74, 1.52)
    bas = lambda plus: lambda u: dents[round((u + 1) * 6)] + plus
    haut = lambda u: 3.0 + 0.055 * u - 0.05 * (1 - math.cos(4 * math.pi * u)) / 2
    etoffe(k, bord(-1, 0.57), bord(1, 0.57), haut, bas(0), -0.04, matiere('bordO', '#3c1a16', '#5a2a20', 4), phase, vent, 12, 9)
    etoffe(k, bord(-1, 0.49), bord(1, 0.49), lambda u: haut(u) - 0.05, bas(0.11), -0.085, matiere('drapO', '#8c1a16', '#c43226', 3), phase, vent, 12, 9)
    # Les défenses peintes, et la gueule
    for s in (-1, 1):
        a, c = [], []
        for i in range(9):
            t = i / 8
            v = R(-95 + 120 * t)
            l = 0.085 * (1 - t) ** 0.7 + 0.004
            a.append((s * (0.08 + (0.27 + l) * math.cos(v)), 2.56 + (0.33 + l) * math.sin(v)))
            c.append((s * (0.08 + (0.27 - l) * math.cos(v)), 2.56 + (0.33 - l) * math.sin(v)))
        motif(k, a, c, ivoire(), phase, vent)
        motif(k, [(0.07 * s, 2.6), (0.15 * s, 2.68), (0.23 * s, 2.76)], [(0.09 * s, 2.55), (0.17 * s, 2.58), (0.23 * s, 2.74)], ivoire(), phase, vent)  # l'œil


ETENDARDS = dict(elfe=etendard_elfe, nain=etendard_nain, orc=etendard_orc)
GUERRIERS = dict(elfe=danselame, nain=garde_pierre, orc=ravageur)
TIREURS = dict(elfe=sentinelle, nain=lanceur_de_haches, orc=lanceur_de_javelots)


def etendard(p, phase=0.0, vent=0.0, mat=None):
    avant = set(bpy.context.scene.objects)
    ETENDARDS[p](K(0, 0.35, 0, 1.0, 0.4 * vent * (1 - math.cos(2 * TAU * phase))), phase, vent)
    if mat is not None:
        bpy.context.view_layer.update()
        for ob in set(bpy.context.scene.objects) - avant:
            ob.matrix_world = mat @ ob.matrix_world


# --- L'armée ---


def armee(p, phase=0.0, marche=False, dos=False):
    """Comme troupes.armee : sur place, ou en marche vers la droite, de face ou de dos."""
    e = TAILLES[p]
    for n, (x, y, tireur) in enumerate(PLACES):
        if marche:
            a = phase + 0.05 * x + 0.03 * y  # presque au pas
            k = K(x, -0.1 - y if dos else y, 140 if dos else 42, e, 0.03 * abs(math.cos(TAU * a)))
            k.marche = a
        else:
            k = K(x, y, 5 * x, e, 0.012 * (1 - math.cos(TAU * (phase + 0.3 * x + 0.2 * y))))
        (TIREURS if tireur else GUERRIERS)[p](k, n)
    etendard(p, phase, 0.05 if marche else 0.0)
    return cadre(4.6, 1.42, 150)


def projectile(p, x, y, j):
    """Ce qui vient d'être lancé, au-dessus des têtes : une flèche, une hache qui tournoie, un javelot."""
    q = Vector((x + (0.8 if j == 3 else 1.6), y, 1.34 if j == 3 else 1.4))
    k = K(q.x, q.y, 0, TAILLES[p], q.z)
    if p == 'nain':
        hachette(en_main(k, (0, 0, 0), ((0.7, 0, -0.7) if j == 3 else (-0.9, 0, 0.3))), 1.25)
    elif p == 'orc':
        javelot(en_main(k, (0, 0, 0), (1, 0, 0.16 if j == 3 else -0.06)))
    else:
        a = en_main(k, (0, 0, 0), (1, 0, 0.16 if j == 3 else -0.04))
        a.baton((0, 0, -0.4), (0, 0, 0.3), 0.024, 0.024, bois_e(), 6)
        a.baton((0, 0, 0.3), (0, 0, 0.48), 0.065, 0.004, acier(), 4)
        a.plume((0, 0, -0.36), (0, 0, -1), 0.17, 0.13, feuille_e())


def geste(p, q, i):
    """Comme armee_gestes.geste : l'assaut (a), la défaite (x), la victoire (v) ; l'ennemi est à droite."""
    e = TAILLES[p]
    for n, (x, y, tireur) in enumerate(PLACES):
        soldat = (TIREURS if tireur else GUERRIERS)[p]
        if q == 'a':
            j = i - (0, 1, 2, 1, 0, 1, 2, 0, 1)[n]  # ils ne frappent pas tous ensemble
            j = j if 0 <= j < 6 else 0
            if tireur and p == 'nain':  # il lance par-dessus l'épaule
                k = K(x, y, 24 + (0, 6, 10, 30, 32, 12)[j], e)
            elif tireur:  # tourné de côté, retourné pour viser l'ennemi
                k = K(x, y, 20 + ((0, 6, 12, -8, -10, 0)[j] if p == 'orc' else 0), e)
                k.m = k.m @ Matrix.Scale(-1, 4, (1, 0, 0))
            else:
                rz, dx, _, _ = COUP_DE_LANCE[j]
                k = K(x + dx, y, 24 + rz * 0.6, e, (0, 0, 0.07, 0, 0, 0)[j] if p == 'elfe' else 0)
                k.m = k.m @ pose(0, 0, 0, 0, R((0, -3, -6, 9, 10, 3)[j]))
            if j in (3, 4):  # bien campé, un pied en avant
                k.marche = 0.25
            soldat(k, n, 'a', j)
            if tireur and j in (3, 4):
                projectile(p, x, y, j)
        elif q == 'v':
            t = TAU * (i / 8 + 0.13 * (n % 3))
            h = abs(math.sin(t))
            soldat(K(x, y, 5 * x + 10 * math.sin(t), e, 0.24 * h), n, 'v', h)
        else:
            # Ils tombent l'un après l'autre, à la renverse, loin de l'ennemi
            j = i - (0, 1, 2, 1, 0, 0, 2, 1, 0)[n]
            f = 0 if j < 0 else (0.0, 0.25, 0.7, 1, 0.95, 1, 1, 1)[j]
            k = K(x + 0.3 * f, y, 24 + (50 + 9 * (n % 3 - 1)) * f, e, (0.24 if p == 'orc' else 0.19) * f)
            k.m = k.m @ pose(0, 0, 0, 0, R(-84 * f))
            soldat(k, n, 'x', f)
    if q == 'a':
        b = pose(0, 0, 0, 0, 0, R((0, 2, 4, 6, 5, 3, 1, 0)[i]))
    elif q == 'v':
        b = pose(0, 0, 0.18 * abs(math.sin(TAU * i / 8)), 0, 0, R(7 * math.sin(TAU * i / 8)))
    else:
        b = pose(0.24 * max(0, i - 2), 0.35, 0) @ pose(0, 0, 0, 0, 0, R((0, 0, -4, -14, -36, -66, -84, -82)[i])) @ pose(0, -0.35, 0)
    etendard(p, i / 8, 0.03, b)
    c = cadre(4.6, 1.42, 150)
    return dict(c, taille=c['taille'] * LARGE, unites=c['unites'] * LARGE, centre_z=c['centre_z'] * HAUT)


# --- L'export, avec les mêmes retouches que exporter_troupes.py et exporter_film.py ---

FILMS = dict(m=('marche', 288), d=('marche-dos', 288), r=('repos', 288), a=('attaque', 374), x=('mort', 374), v=('victoire', 374))


def cellule(chemin, t, film):
    """Une image réduite à `t` pixels : le voile de l'ombre nettoyé, et l'ombre fondue au bord."""
    a = lire(chemin)
    n, al = a.shape[0], a[..., 3]
    seul = al <= FORCE_OMBRE + 0.01
    al[seul] = np.clip((al[seul] / FORCE_OMBRE - 0.14) / 0.86, 0, 1) * FORCE_OMBRE
    u = np.arange(n) / n
    b = np.clip(np.minimum(u, 1 - u) / (0.16 if film else 0.1), 0, 1)
    if film:
        b = b * b * (3 - 2 * b)
    al[seul] *= np.minimum(b[None, :], b[:, None])[seul]
    m = np.linspace(0, n, t + 1)
    i = np.floor(m).astype(int).clip(0, n)
    f = (m - i)[:, None, None]

    def reduire(x):
        cs = np.concatenate([np.zeros((1,) + x.shape[1:]), np.cumsum(x.astype(np.float64), 0)])
        return np.diff(cs[i] * (1 - f) + cs[np.minimum(i + 1, n)] * f, axis=0) / (n / t)

    p = a.copy()
    p[..., :3] *= p[..., 3:]
    q = reduire(reduire(p).transpose(1, 0, 2)).transpose(1, 0, 2)
    q[..., :3] /= np.maximum(q[..., 3:], 1e-4)
    q[q[..., 3] < 0.004] = 0
    return q.astype(np.float32)


def exporter(dossier, peuples):
    os.makedirs(dossier, exist_ok=True)
    for p in peuples:
        fixe, film = (86, 84) if p == 'nain' else (76, 76)  # les lames et les crêtes pèsent plus lourd : on serre un peu plus
        f = os.path.join(dossier, f'armee-{p}.webp')
        ecrire(f, cellule(f'{SORTIE}/t_armee-{p}.png', 384, False), 'WEBP', fixe)
        print(os.path.basename(f), os.path.getsize(f))
        for q, (nom, t) in FILMS.items():
            f = os.path.join(dossier, f'armee-{p}-{nom}.webp')
            ecrire(f, np.concatenate([cellule(f'{SORTIE}/t_armee-{p}_{q}{i}.png', t, True) for i in range(8)], 1), 'WEBP', film)
            print(os.path.basename(f), os.path.getsize(f))


if __name__ == '__main__':
    import traceback

    noms = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else sys.argv[1:]
    if noms[0] == 'exporter':
        vider()
        exporter(os.path.abspath(noms[1]), noms[2:] or list(ETENDARDS))
        noms = []
    for nom in noms:
        p, _, im = nom.partition('@')
        f = os.path.join(SORTIE, f't_armee-{p}{"_" + im if im else ""}.png')
        if os.environ.get('SAUTE') and os.path.exists(f):
            continue
        vider()
        try:
            if not im:
                reglage = armee(p)
            elif im[0] in 'mdr':
                reglage = armee(p, int(im[1:]) / 8, im[0] in 'md', im[0] == 'd')
            else:
                reglage = geste(p, im[0], int(im[1:]))
            rendre(f, pixels=int(os.environ.get('PIXELS', 576)), echantillons=int(os.environ.get('ECH', 10)), ombre_legere=bool(im), **reglage)
        except Exception:
            traceback.print_exc()
