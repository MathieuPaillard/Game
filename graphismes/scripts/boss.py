"""Les boss de la grande carte : le sanglier titanesque, la reine araignée, le colosse de pierre et l'hydre à cinq têtes.

  python scripts/boss.py sanglier hydre@a3    (Python avec bpy ; PIXELS, ECH)
  python scripts/boss.py exporter [sanglier…] : l'image fixe (384) et les quatre films, dans src/ui/images/boss

@m0 à @m7 : en marche vers la droite ; @d0 à @d7 : de dos ; @r0 à @r7 : au repos ; @a0 à @a5 : son coup, vers la droite ; @x0 à @x7 : sa chute ; @v0 à @v7 : sa victoire.
Chaque geste est un jeu de nombres (`gestes`) que le modèle suit.
"""
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bandes import *  # noqa: E402,F403
from bandes import K, M, R, TAU, cadre, ivoire, lampe, noir, or_, rouge_vif  # noqa: E402

DOSSIER = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'ui', 'images', 'boss')


def gestes(q, i):
    """Où en est le geste : s et c, le souffle du repos ; coup, de -1 (l'élan) à 1 (l'impact) ; chute, de 0 à 1 ; joie."""
    t = TAU * i / 8
    g = dict(s=0.0, c=1.0, t=0.0, coup=0.0, chute=0.0, joie=0.0, marche=q in 'md' and q != '', dos=q == 'd', pas=t)
    if q in ('r', 'm', 'd'):
        g.update(s=math.sin(t), c=math.cos(t), t=t + 1e-6)
    elif q == 'a':
        g.update(coup=(0, -0.6, -1, 1, 0.75, 0.25)[i])
    elif q == 'x':
        g.update(chute=(0, 0.06, 0.25, 0.6, 0.93, 1, 1, 1)[i])
    elif q == 'v':
        g.update(joie=abs(math.sin(t)), s=math.sin(t), c=math.cos(t), t=t)
    return g


def bouge(avant, m):
    """Tout ce qui a été posé depuis `avant` suit ce mouvement."""
    bpy.context.view_layer.update()
    for ob in set(bpy.context.scene.objects) - avant:
        ob.matrix_world = m @ ob.matrix_world


def scene():
    return set(bpy.context.scene.objects)


def autour(k, q, rx=0.0, ry=0.0, rz=0.0, dx=0.0, dz=0.0):
    """Tourner autour du point `q` du repère `k` (degrés)."""
    a = k.m @ pose(*q)
    return Matrix.Translation(k.m.to_3x3() @ Vector((dx, 0, dz))) @ a @ pose(0, 0, 0, R(rz), R(rx), R(ry)) @ a.inverted()


# --- Le sanglier titanesque ---


def sapin(k, x, y, z, h, incline=0.0):
    """Un petit sapin, accroché à son dos."""
    a = k.ici(x, y, z, 0, 0, R(incline))
    a.baton((0, 0, -0.05), (0, 0, h * 0.35), 0.035, 0.03, matiere('troncB', '#4c3626', '#6b4c34', 4), 7)
    v = matiere('sapinB', '#2f5a38', '#4f8450', 3)
    for j, (r, b) in enumerate(((0.2, 0.18), (0.16, 0.42), (0.11, 0.66))):
        a.tour((0, 0, h * b), [(r * h * 1.6, 0), (0.01, h * 0.42)], v, 9, lisse=False)


def sanglier(g):
    poil, sombre, clair = matiere('soieB', '#4d3528', '#705039', 3), matiere('soieB2', '#2c1f1a', '#433028', 4), matiere('soieB3', '#7d5d45', '#a07e60', 4)
    roche, mousse = matiere('rocB', '#5f6068', '#8b8c93', 2), matiere('mousseB', '#48653a', '#739654', 3)
    groin, rune = matiere('groinB', '#a86f64', '#cf9a8c', 3), matiere('runeB', '#ff8a2a', '#ffd070', 3, lueur=1.3)
    avant = scene()
    k = K(*((-0.1, 0.25, 40) if g['dos'] else (-0.25, 0.05, -38) if g['marche'] else (-0.25, 0.05, -34)), 1.5)
    va = lambda d: 0.24 * math.cos(g['pas'] + d) if g['marche'] else 0
    gratte = max(0, -g['coup'])
    k.pattes(sombre, noir(), ((0.5, 0.3, 0.02 - 0.2 * gratte + va(0)), (0.56, -0.3, 0.02 + 0.22 * max(0, g['coup']) + va(math.pi)), (-0.62, 0.28, va(math.pi)), (-0.56, -0.3, va(0))), (0.23, 0.13), 0.66, (0.15, 0.13, 0.09))
    corps = scene()
    k.boule((-0.18, 0, 0.92), (0.86, 0.54, 0.55), poil, 0.12, 3, ry=-8)
    k.boule((0.36, 0, 1.1), (0.6, 0.57, 0.64), poil, 0.15, 5)
    k.boule((-0.12, 0, 0.68), (0.72, 0.46, 0.34), clair)
    # Le dos : une colline, avec ses rochers, sa mousse et ses sapins
    for x, y, z, r, n in ((-0.72, 0.12, 1.32, 0.24, 1), (-0.36, -0.3, 1.42, 0.25, 2), (0.06, 0.24, 1.62, 0.28, 3), (0.34, -0.32, 1.62, 0.24, 4), (0.62, 0.1, 1.66, 0.2, 5)):
        k.roc((x, y, z), (r, r, r * 0.8), roche, n)
    for x, y, z, r in ((-0.5, 0, 1.43, 0.32), (0.16, -0.06, 1.7, 0.34), (-0.16, 0.06, 1.56, 0.3)):
        k.boule((x, y, z), (r, r * 0.9, 0.11), mousse, 0.5, 4)
    sapin(k, -0.52, 0.0, 1.5, 0.52, -10)
    sapin(k, -0.1, -0.06, 1.62, 0.7, -4)
    sapin(k, 0.26, 0.08, 1.76, 0.56, 5)
    for i in range(7):  # la crinière, devant la colline
        for y in (-0.16, 0, 0.16):
            x = 0.86 - 0.05 * i
            k.baton((x, y, 1.36 + 0.04 * i), (x - 0.2, y * 1.8, 1.68 + 0.045 * i), 0.1, 0.006, sombre, 6)
    k.courbe([(-1.0, 0, 1.05), (-1.22, 0, 1.12), (-1.3, 0.05 + 0.1 * g['s'], 0.9), (-1.26, 0.12 * g['s'], 0.72)], (0.06, 0.035), sombre)
    for s in (-1, 1):  # de vieilles lances plantées dans ses flancs
        k.baton((-0.5, 0.42 * s, 1.12), (-0.86, 0.95 * s, 1.5), 0.025, 0.025, clair, 6)
    # La tête, et ses défenses gravées
    tete = scene()
    k.boule((0.92, 0, 0.98), (0.47, 0.42, 0.44), poil, 0.1, 2, ry=18)
    k.baton((1.04, 0, 0.88), (1.5, 0, 0.68), 0.33, 0.21, clair, 14)
    k.baton((1.48, 0, 0.69), (1.58, 0, 0.65), 0.235, 0.22, groin, 14)
    k.boule((1.06, 0, 1.28), (0.24, 0.24, 0.13), roche, 0.5, 3)
    for s in (-1, 1):
        k.boule((1.6, 0.09 * s, 0.66), (0.025, 0.045, 0.065), noir())
        k.oeil((1.15, 0.28 * s, 1.1), 0.08, rune, (1, 0.6 * s, 0))
        k.baton((1.02, 0.24 * s, 1.26), (1.3, 0.2 * s, 1.15), 0.08, 0.05, sombre, 7)
        k.baton((0.74, 0.3 * s, 1.26), (0.7, 0.52 * s, 1.66), 0.15, 0.012, sombre, 7)
        k.courbe([(1.3, 0.22 * s, 0.62), (1.5, 0.46 * s, 0.58), (1.64, 0.56 * s, 0.84), (1.58, 0.54 * s, 1.14), (1.44, 0.48 * s, 1.34)], (0.125, 0.012), ivoire(), 5)
        k.courbe([(1.12, 0.3 * s, 0.66), (1.2, 0.56 * s, 0.6), (1.26, 0.62 * s, 0.82)], (0.07, 0.008), ivoire(), 5)
        for z in (0.78, 0.95, 1.12):
            k.boule((1.66 - 0.4 * (z - 0.85) ** 2, 0.63 * s, z), (0.035, 0.03, 0.04), rune)
    bouge(tete, autour(k, (0.72, 0, 1.0), ry=3 * g['s'] + 22 * max(0, -g['coup']) - 26 * max(0, g['coup']) - 24 * g['joie'] + 14 * g['chute']))
    bouge(corps, autour(k, (-0.5, 0, 0.6), ry=-5 * g['coup'] - 9 * g['joie'] + (2.2 * math.sin(2 * g['pas']) if g['marche'] else 0.6 * g['s']), dz=0.05 * abs(g['s']) if g['marche'] else 0.012 * g['s']))
    if g['chute']:
        bouge(avant, autour(k, (0, 0.34, 0.0), rx=-74 * g['chute'], dx=-0.3 * g['chute'], dz=0.16 * g['chute']))
    elif g['coup']:
        bouge(avant, Matrix.Translation((0.42 * g['coup'] if g['coup'] > 0 else 0.22 * g['coup'], 0, 0)))
    return cadre(6.0, 1.45, 210)


# --- La reine araignée ---


def araignee(g):
    corps, poil = matiere('araB', '#3b2a4f', '#5f4580', 3.5), matiere('araB2', '#241a33', '#3d2e54', 4)
    venin, soie = matiere('veninB', '#7cff5a', '#d0ffa0', 3, lueur=1.2), matiere('soieA', '#cfc9dc', '#f4f0fb', 3)
    marque = matiere('marqueB', '#d02c62', '#ff6a92', 3, lueur=0.5)
    avant = scene()
    k = K(*((0.05, 0.1, 138) if g['dos'] else (-0.1, 0.3, 46) if g['marche'] else (-0.05, 0.3, 26)), 1.28)
    cabre = max(0, -g['coup']) + 0.8 * g['joie']
    frappe = max(0, g['coup'])
    mort = g['chute']
    corps_ = scene()
    k.boule((0, 0.82, 1.3), (0.9, 1.0, 0.82), corps, 0.05, 2, rx=-16 + 2 * g['s'])
    for z, y, r in ((1.95, 0.5, 0.2), (1.62, 0.02, 0.17), (1.3, -0.12, 0.13)):  # le sablier de la reine
        k.boule((0, y, z), (r, r * 0.6, r * 0.8), marque)
    for s in (-1, 1):
        for x, y, z, r in ((0.5, 0.25, 1.72, 0.14), (0.72, 0.62, 1.55, 0.12), (0.42, 0.9, 2.06, 0.13)):
            k.boule((x * s, y, z), (r, r, r * 0.9), venin)
        for j in range(5):  # des piquants
            a = R(30 + 28 * j)
            k.baton((0.55 * s * math.sin(a), 0.85 + 0.55 * math.cos(a), 1.85), (0.85 * s * math.sin(a), 0.9 + 0.95 * math.cos(a), 2.25), 0.07, 0.006, poil, 6)
    for x, y, z, r in ((0.0, 1.12, 2.1, 0.25), (-0.3, 0.98, 2.04, 0.2), (0.3, 1.0, 2.04, 0.21), (0.08, 1.42, 1.94, 0.2), (-0.24, 1.34, 1.94, 0.17)):  # ses œufs, sur son dos
        k.boule((x, y, z), (r, r, r * 1.1), soie, 0.08, 3)
        k.boule((x, y - r * 0.6, z + r * 0.5), (r * 0.45, r * 0.35, r * 0.45), venin)
    k.boule((0, -0.18, 0.86), (0.54, 0.54, 0.42), poil)
    k.boule((0, -0.64, 0.92), (0.4, 0.34, 0.33), corps)
    for x, z, r in ((0.12, 1.02, 0.11), (0.3, 1.0, 0.07), (0.09, 1.19, 0.06), (0.22, 1.16, 0.05)):
        for s in (-1, 1):
            k.boule((x * s, -0.9 + abs(x) * 0.45 + (0.1 if z > 1.1 else 0), z), r, venin)
    # Sa couronne d'os et d'or
    k.tour((0, -0.5, 1.2), [(0.27, 0), (0.29, 0.03), (0.27, 0.1)], or_(), 20)
    for i in range(7):
        a = TAU * i / 7 - math.pi / 2
        h = 0.42 if i == 0 else 0.3
        k.baton((0.27 * math.cos(a), -0.5 + 0.27 * math.sin(a), 1.27), (0.36 * math.cos(a), -0.5 + 0.36 * math.sin(a), 1.3 + h), 0.055, 0.006, or_(), 7)
    k.boule((0, -0.79, 1.26), (0.06, 0.05, 0.07), marque)
    for s in (-1, 1):  # les crochets
        o = 0.1 * (cabre + frappe)
        k.baton((0.15 * s, -0.88, 0.8), ((0.2 + o) * s, -1.04, 0.58), 0.13, 0.1, poil, 10)
        k.baton(((0.2 + o) * s, -1.04, 0.6), ((0.08 + o) * s, -1.1, 0.2), 0.075, 0.006, ivoire(), 8)
        k.boule(((0.08 + o) * s, -1.1, 0.2), 0.035, venin)
    bouge(corps_, autour(k, (0, 0.6, 0.6), rx=-22 * cabre + 15 * frappe, dz=0.03 * g['s'] - 0.45 * mort))
    dz = -0.5 * mort + 0.03 * g['s']
    for s in (-1, 1):
        for i, (a, h, l) in enumerate(((-58, 1.45, 1.75), (-18, 1.62, 1.72), (16, 1.75, 1.74), (46, 1.8, 1.72))):
            leve = (cabre if i == 0 else 0.25 * cabre if i == 1 else 0)
            c, d = math.cos(R(a)) * s, math.sin(R(a))
            pas = 0.05 * math.sin(g['t'] + 1.7 * i + (0 if s > 0 else 2)) if g['t'] else 0
            ap = 0.3 * frappe if i == 0 else 0
            if g['marche']:  # quatre pattes se lèvent pendant que les quatre autres poussent
                f = g['pas'] + (math.pi if (i % 2 == 0) == (s > 0) else 0)
                pas, ap = 0.3 * max(0, math.sin(f)), 0.26 * math.cos(f)
            replie = 1 - 0.5 * mort
            m1 = (0.34 * c, -0.18 + 0.32 * d, 0.86 + dz)
            m2 = (0.58 * l * c * replie, -0.18 + 0.58 * l * d - ap * 0.5, h + 0.6 * leve + dz * 0.4 + pas)
            m3 = (1.0 * l * c * replie ** 2, -0.18 + l * d - ap, 0.72 + 1.2 * leve + 0.5 * mort + pas)
            m4 = (1.1 * l * c * replie ** 3, -0.18 + 1.12 * l * d - ap * 1.4, 0.02 + 1.35 * leve + 0.75 * mort + max(0, pas))
            k.tube([m1, m2, m3, m4], (0.15, 0.135, 0.1, 0.02), poil if i % 2 else corps, 9)
            k.boule(m2, 0.16, marque)
            k.boule(m3, 0.115, poil)
    if mort:
        bouge(avant, autour(k, (0, 0.3, 0.55), ry=150 * max(0, mort - 0.25) / 0.75, dz=0.28 * mort))
    elif frappe:
        bouge(avant, Matrix.Translation((0.3 * frappe, -0.12 * frappe, 0)))
    return cadre(6.0, 1.35, 200)


# --- Le colosse de pierre ---


def colosse(g):
    p = [matiere('colA', '#6d6a66', '#99948c', 1.6, bas=-0.2, haut=3.4), matiere('colB', '#565450', '#7f7a73', 1.6, bas=-0.2, haut=3.4)]
    marbre, rune = matiere('marbreB', '#a8a294', '#d8d2c2', 2), matiere('coeurB', '#28c8ff', '#a8f0ff', 3, lueur=1.5)
    mousse, lierre = matiere('mousseC', '#48653a', '#739654', 3), matiere('lierreC', '#3c6a34', '#5f9448', 4)
    avant = scene()
    k = K(*((0, 0.1, 140) if g['dos'] else (-0.1, 0.1, 40) if g['marche'] else (-0.1, 0.1, 14)), 1.28)
    frappe, elan = max(0, g['coup']), max(0, -g['coup'])
    mort = g['chute']
    for s in (-1, 1):
        f = g['pas'] + (math.pi if s > 0 else 0)
        y, z = (-0.3 * math.cos(f), 0.2 * max(0, -math.sin(f))) if g['marche'] else (0, 0)
        k.boite((0.42 * s, -0.06 + y, z), (0.58, 0.72, 0.32), p[1], 0.09)
        k.boite((0.4 * s, 0.5 * y, 0.3 + 0.7 * z), (0.46, 0.5, 0.52), p[0], 0.09, (0, 0, -4 * s))
    haut = scene()
    k.boite((0, 0, 0.76), (0.98, 0.66, 0.36), p[1], 0.1)
    k.boite((0, 0, 1.1), (1.5, 0.92, 0.9), p[0], 0.17)
    # Le cœur de mana, dans la poitrine ouverte
    k.tour((0, -0.47, 1.56), [(0.33, 0), (0.33, 0.07)], p[1], 8, rot=(0, 90, 0), lisse=False)
    k.boule((0, -0.5, 1.56), (0.22, 0.12, 0.22), rune)
    for a in range(8):
        x, z = math.cos(TAU * a / 8 + 0.39), math.sin(TAU * a / 8 + 0.39)
        k.baton((0.36 * x, -0.48, 1.56 + 0.36 * z), (0.56 * x, -0.48, 1.56 + 0.46 * z), 0.032, 0.02, rune, 6)
    # Sur ses épaules, les ruines d'un temple et des cristaux
    k.roc((-0.86, 0.02, 2.0), (0.52, 0.54, 0.44), p[1], 31)
    k.roc((0.86, 0.02, 2.0), (0.52, 0.54, 0.44), p[1], 32)
    for x, h in ((-1.05, 0.72), (-0.72, 0.42)):
        k.tour((x, 0.05, 2.3), [(0.15, 0), (0.15, 0.06), (0.11, 0.08), (0.1, h), (0.14, h + 0.05), (0.14, h + 0.1)], marbre, 12)
    k.boite((-1.05, 0.05, 2.3 + 0.82), (0.42, 0.3, 0.12), marbre, 0.02, (0, 0, 7))
    for x, y, h, i in ((0.82, 0.0, 0.8, 8), (1.04, 0.05, 0.56, 24), (0.62, -0.06, 0.5, -14), (0.9, -0.2, 0.4, 14)):
        c = k.ici(x, y, 2.28, 0, 0, R(i))
        c.tour((0, 0, 0), [(0.1, 0), (0.13, h * 0.6), (0.005, h)], rune, 6, lisse=False)
    for q, r in (((-0.9, -0.1, 2.38), (0.36, 0.36, 0.1)), ((0.2, 0.1, 2.02), (0.5, 0.4, 0.1)), ((0.78, 0, 2.38), (0.34, 0.34, 0.09))):
        k.boule(q, r, mousse, 0.6, 3)
    for x in (-0.58, 0.6):  # le lierre
        k.courbe([(x, -0.42, 2.0), (x * 1.06, -0.52, 1.7), (x * 0.9, -0.5, 1.4), (x * 1.02, -0.5, 1.14)], (0.04, 0.02), lierre)
        for z in (1.85, 1.62, 1.4, 1.2):
            k.boule((x + 0.06, -0.54, z), (0.08, 0.04, 0.07), lierre)
    tete = scene()
    k.boite((0, -0.2, 1.98), (0.74, 0.66, 0.62), p[0], 0.13)
    k.boite((0, -0.52, 2.38), (0.8, 0.22, 0.17), p[1], 0.05)
    k.boite((0, -0.5, 2.0), (0.5, 0.2, 0.2), p[1], 0.06)
    for s in (-1, 1):
        k.boite((0.19 * s, -0.55, 2.23), (0.18, 0.06, 0.12), rune, 0.015)
        k.boite((0.42 * s, -0.16, 2.44), (0.16, 0.3, 0.3), p[1], 0.05, (0, 0, 14 * s))
    k.boite((0, -0.14, 2.56), (0.3, 0.4, 0.22), marbre, 0.05)
    bouge(tete, autour(k, (0, -0.1, 2.0), rx=2 * g['s'] - 10 * elan + 14 * frappe - 14 * g['joie'] + 24 * mort, rz=5 * g['c'] * (1 if g['t'] else 0)))
    # Les bras : des poings gros comme des rochers
    for s in (-1, 1):
        bras = scene()
        k.boite((1.14 * s, -0.04, 1.2), (0.46, 0.5, 0.74), p[0], 0.11, (0, 0, -8 * s))
        k.boite((1.28 * s, -0.16, 0.42), (0.68, 0.74, 0.86), p[1], 0.16, (0, 0, -5 * s))
        for i in (-1, 0, 1):
            k.boite((1.28 * s + 0.2 * i, -0.52, 0.36), (0.19, 0.2, 0.36), p[0], 0.06)
        k.tour((1.28 * s, -0.55, 0.96), [(0.16, 0), (0.16, 0.05)], rune, 6, rot=(0, 90, 0), lisse=False)
        k.baton((1.12 * s, -0.31, 1.84), (1.16 * s, -0.31, 1.36), 0.035, 0.035, rune, 6)
        droit = s > 0
        a = (-150 * elan - 62 * frappe) if droit else (18 * elan - 12 * frappe)
        a += -150 * g['joie'] if g['joie'] else 0
        a += 24 * math.cos(g['pas']) * s if g['marche'] else 0
        bouge(bras, autour(k, (1.1 * s, 0, 1.95), rx=a + 3 * g['s'] * s, ry=-12 * mort * s))
    bouge(haut, autour(k, (0, 0, 0.8), rx=1.2 * g['s'] - 9 * elan + 20 * frappe, rz=(-14 * elan + 16 * frappe), ry=3.5 * g['c'] if g['marche'] else 0, dz=(0.06 * abs(g['s']) if g['marche'] else 0.015 * g['s']) - 0.1 * frappe))
    if mort:
        # Il tombe à genoux, puis en tas : ses blocs roulent
        bpy.context.view_layer.update()
        rng = hasard(7)
        for ob in scene() - avant:
            m = ob.matrix_world
            c = ob.matrix_world.translation.copy()
            f = max(0, mort - 0.12) / 0.88
            bas = 0.16 + 0.22 * rng.random()
            bouge_ = Vector((0.5 * (rng.random() - 0.5) + 0.16 * (c.x + 0.1), 0.5 * (rng.random() - 0.5), 0)) * f
            dz = -max(0, c.z - bas) * f * (0.62 + 0.3 * rng.random())
            ob.matrix_world = Matrix.Translation(Vector(bouge_) + Vector((0, 0, dz))) @ Matrix.Translation(c) @ pose(0, 0, 0, 0.7 * f * (rng.random() - 0.5), 0.9 * f * (rng.random() - 0.5), 0.9 * f * (rng.random() - 0.5)) @ Matrix.Translation(-c) @ m
    return cadre(6.2, 1.75, 225)


# --- L'hydre à cinq têtes ---


def hydre(g):
    ec, ventre, fonce = matiere('hydA', '#1f5f63', '#3c9390', 2.6), matiere('hydB', '#b8a468', '#dfd09a', 3), matiere('hydC', '#153c48', '#276070', 3)
    gueule, feu = matiere('hydG', '#8c1f3c', '#c8405c', 3), matiere('hydF', '#b45cff', '#ecb8ff', 3, lueur=1.4)
    k = K(*((-0.35, 0.1, 40) if g['dos'] else (-0.2, 0.55, -50) if g['marche'] else (-0.1, 0.55, -60)), 1.15)
    frappe, elan, mort = max(0, g['coup']), max(0, -g['coup']), g['chute']
    bas = 0.42 * mort
    k.courbe([(-0.9, 0.1, 0.7 - bas), (-1.5, 0.3, 0.5), (-1.75, 0.0, 0.3), (-1.5, -0.5, 0.25), (-1.0, -0.75 + 0.1 * g['s'], 0.35), (-0.75, -0.9, 0.6 + 0.12 * g['s'] - bas)], (0.42, 0.03), ec, 5)
    k.boule((-0.3, 0, 0.85 - bas), (1.0, 0.74, 0.72 + 0.012 * g['s']), ec, 0.05, 4)
    k.boule((0.36, 0, 0.98 - bas), (0.66, 0.66, 0.66), ec, 0.05, 6)
    k.boule((0.42, -0.02, 0.72 - bas), (0.64, 0.5, 0.5), ventre)
    for x, y in ((0.52, -0.58), (0.52, 0.58), (-0.72, -0.62), (-0.72, 0.6)):
        f = g['pas'] + (math.pi if (x > 0) == (y > 0) else 0)
        dx, h = (0.24 * math.cos(f), 0.18 * max(0, math.sin(-f))) if g['marche'] else (0, 0)
        k.tube([(x, y, 0.75 - bas), (x + 0.08 + 0.5 * dx, y * 1.25, 0.4 - 0.5 * bas + 0.6 * h), (x + 0.16 + dx, y * 1.2, 0.1 + h)], (0.3, 0.19), ec)
        x += dx
        k.boule((x + 0.26, y * 1.2, 0.1 + h), (0.26, 0.2, 0.11), fonce)
        for i in (-1, 0, 1):
            k.baton((x + 0.42, y * 1.2 + 0.1 * i, 0.1 + h), (x + 0.62, y * 1.2 + 0.13 * i, 0.03 + h), 0.055, 0.008, ivoire(), 7)
    for i in range(6):
        x = 0.1 - 0.24 * i
        h = (0.3, 0.42, 0.44, 0.36, 0.26, 0.18)[i]
        k.plaque((x, 0, 1.46 - 0.07 * i * i * 0.32 - bas), [(-0.14, 0), (0.14, 0), (-0.02, h * 0.6), (-0.16, h)], 0.07, feu if i % 2 else fonce, biseau=0.02)
    # Cinq cous : (écart de côté, avance, hauteur, retard)
    for j, (y, av, h, r) in enumerate(((0.0, 0.5, 2.85, 0.0), (-0.98, 0.5, 2.3, 1.3), (1.02, 0.4, 2.42, 2.4), (-1.42, 0.95, 1.35, 3.6), (1.5, 0.8, 1.5, 4.9))):
        o = 0.09 * math.sin(g['t'] + r) if g['t'] else 0.05 * math.sin(r)
        o2 = 0.09 * math.cos(g['t'] + r) if g['t'] else 0
        # Elles ne frappent pas toutes ensemble : trois plongent, deux guettent
        f = frappe * (1, 0.9, 0.25, 1, 0.3)[j]
        f2 = elan * (1, 0.9, 0.5, 0.8, 0.5)[j]
        tb = min(1, max(0, mort * 1.5 - 0.12 * j))
        cri = g['joie']
        ax = av + 0.7 * f - 0.4 * f2 + 0.15 * tb + o * 0.6
        az = h - 1.15 * f * (h / 2.6) + 0.14 * f2 + 0.16 * cri + o2 * 0.5
        az = az * (1 - tb) + 0.24 * tb
        ay = y * (1 + 0.14 * tb) + o + 0.7 * f - 0.3 * f2
        base = Vector((0.42, 0.34 * y, 1.18 - bas))
        bout = Vector((0.42 + ax, ay, az))
        m1 = base.lerp(bout, 0.34) + Vector((-0.36 - 0.1 * f2 + 0.4 * f + 0.3 * tb, 0.12 * y, 0.16 * (1 - tb)))
        m2 = base.lerp(bout, 0.72) + Vector((-0.34 + 0.25 * f + 0.25 * tb, 0.06 * y, 0.22 * (1 - tb)))
        pts = k.courbe([tuple(base), tuple(m1), tuple(m2), tuple(bout)], [0.3, 0.215, 0.18, 0.165], ec, 6, 12)
        for q in pts[2:-2:2]:  # une crête le long du cou
            k.baton((q[0] - 0.1, q[1], q[2] + 0.1), (q[0] - 0.3, q[1], q[2] + 0.28), 0.07, 0.006, feu if j == 0 else fonce, 6)
        # La tête
        pique = 6 + 26 * f - 16 * f2 - 30 * cri + 8 * tb
        t = k.ici(*bout, R(y * 16 + 30 * f + 10), 0, R(pique), e=1.16 if j == 0 else 1.0)
        ouvre = 16 + 20 * f2 + 14 * f + 16 * cri - 10 * tb + 4 * (o / 0.09 if g['t'] else 0)
        t.boule((0.02, 0, 0.03), (0.27, 0.23, 0.21), ec)
        t.baton((0.1, 0, 0.05), (0.52, 0, 0.0), 0.2, 0.125, ec, 13)
        t.boule((0.52, 0, 0.0), (0.12, 0.13, 0.11), ec)
        b = t.ici(0.02, 0, -0.06, 0, 0, R(ouvre))
        b.baton((0.06, 0, -0.03), (0.46, 0, -0.05), 0.15, 0.085, ventre, 12)
        b.boule((0.26, 0, 0.05), (0.22, 0.1, 0.04), gueule)
        t.boule((0.2, 0, -0.08), (0.14, 0.12, 0.07), feu if j in (0, 3) else gueule)
        for s in (-1, 1):
            t.oeil((0.2, 0.165 * s, 0.14), 0.055, feu if tb < 0.9 else noir(), (0.5, s, 0))
            t.baton((0.08, 0.14 * s, 0.22), (0.3, 0.15 * s, 0.16), 0.055, 0.035, fonce, 7)
            t.courbe([(-0.08, 0.13 * s, 0.14), (-0.3, 0.24 * s, 0.26), (-0.46, 0.25 * s, 0.46)], (0.075, 0.008), ivoire(), 4, 9)
            t.boule((0.62, 0.05 * s, 0.05), 0.02, noir())
            for i in range(3):
                t.baton((0.28 + 0.11 * i, 0.1 * s, -0.06), (0.29 + 0.11 * i, 0.1 * s, -0.19), 0.028, 0.003, ivoire(), 6)
            b.baton((0.4, 0.05 * s, 0.0), (0.42, 0.06 * s, 0.13), 0.026, 0.003, ivoire(), 6)
        if j == 0:  # la tête du milieu porte une crête de reine
            for a in (-40, -14, 14, 40):
                t.baton((-0.04, 0, 0.18), (-0.18, 0.34 * math.sin(R(a)), 0.18 + 0.4 * math.cos(R(a))), 0.05, 0.005, feu, 6)
    return cadre(6.6, 1.72, 250)


BOSS = dict(sanglier=sanglier, araignee=araignee, colosse=colosse, hydre=hydre)
FILMS = dict(m=('marche', 8), d=('marche-dos', 8), r=('repos', 8), a=('attaque', 6), x=('mort', 8), v=('victoire', 8))


def exporter(noms):
    from armees_peuples import cellule
    from commun import ecrire

    os.makedirs(DOSSIER, exist_ok=True)
    for nom in noms:
        b = os.path.join(M.SORTIE, 'carte', f'boss_{nom}')
        f = os.path.join(DOSSIER, nom)
        ecrire(f'{f}.webp', cellule(f'{b}.png', 512, False), 'WEBP', 84)
        for q, (film, n) in FILMS.items():
            ecrire(f'{f}-{film}.webp', np.concatenate([cellule(f'{b}_{q}{i}.png', 400, True) for i in range(n)], 1), 'WEBP', 78)
        print(nom, sum(os.path.getsize(os.path.join(DOSSIER, x)) for x in os.listdir(DOSSIER) if x.startswith(nom)))


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else sys.argv[1:]
    if args[0] == 'exporter':
        vider()
        exporter(args[1:] or list(BOSS))
        args = []
    for nom in args:
        boss, _, image = nom.partition('@')
        f = os.path.abspath(os.path.join(M.SORTIE, 'carte', f'boss_{boss}{"_" + image if image else ""}.png'))
        vider()
        try:
            r = BOSS[boss](gestes(image[0], int(image[1:])) if image else gestes('', 0))
            rendre(f, pixels=int(os.environ.get('PIXELS', 800)), echantillons=int(os.environ.get('ECH', 12)), ombre_legere=bool(image), **r)
        except Exception:
            traceback.print_exc()
