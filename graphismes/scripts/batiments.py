"""Les bâtiments de la cité : quatorze modèles fixes (le quinzième, le Château, est dans modeles.py).

Chacun tient seul sur son tertre, sans dépendre de sa place ni de ses voisins.
  blender -b --factory-startup -P scripts/batiments.py -- ferme caserne …      (PIXELS, ECH)
"""
import math
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)

from commun import *  # noqa: E402,F403
from modeles import *  # noqa: E402,F403
import modeles as M  # noqa: E402
from carte import rocher  # noqa: E402
from sol import buche, cristal, fin, lampe  # noqa: E402

PI = math.pi
CADRE = dict(taille=6.4, unites=150, sol_z=-0.3)


# --- Les matières et les morceaux communs ---


def toit_de(nom):
    return {
        'chaume': lambda: matiere('chaume', '#c39a45', '#e6c368', 5),
        'bois': lambda: matiere('bardeau', '#7a4a2b', '#9f6840', 5),
        'rouge': lambda: matiere('tuile', '#9c3527', '#c9553a', 4),
        'bleu': lambda: matiere('ardoise', '#2a3f86', '#3f5fb4', 2.5),
        'vert': lambda: matiere('tuileV', '#2f7a5c', '#4ba27b', 4),
        'ocre': lambda: matiere('tuileO', '#b5622a', '#dc8d45', 4),
        'violet': lambda: matiere('tuileM', '#5b2f9c', '#8450cf', 3),
        'cuivre': lambda: matiere('cuivre', '#3d9a8f', '#67c4b2', 3),
        'gris': lambda: matiere('lauze', '#596072', '#7c8496', 4),
    }[nom]()


def bois():
    return matiere('bois', '#5a3a22', '#7d5532', 5)


def planche():
    return matiere('planche', '#a87640', '#c99a5e', 4)


def platre():
    return matiere('platre', '#d8c8a4', '#efe3c6', 2, bas=-0.4, haut=2.4)


def ors():
    return matiere('or', '#d99a2b', '#ffd35c', 3, rugosite=0.4)


def fer():
    return matiere('fer', '#8f96a5', '#c3c9d3', 3, rugosite=0.4)


def noir():
    return matiere('noir', '#0e0d14', '#17151f', 2)


def corde():
    return matiere('corde', '#c9b07c', '#e4d1a2', 6)


def tertre(terre=False, graine=3, r=2.45):
    """Le socle : de l'herbe, ou de la terre battue ; un chemin en part, devant."""
    sol = matiere('terreB', '#7a6242', '#97805a', 2) if terre else matiere('herbe', '#4d6b30', '#6d8d3e', 1.3)
    butte(r, 0.28, sol, graine, 0.92)


def herbes(rng, n=26, evite=None, r=2.25):
    with fin():
        touffes(rng, r, 0, matiere('herbe2', '#6d8f3c', '#8dad4e', 2), n, evite)


def chemin(x, y0, large=0.34):
    plaque(pose(x, 0, 0.012, 0, PI / 2), [(-large, -y0), (large, -y0), (large * 1.25, 1.6), (large * 1.1, 2.1), (-large * 1.2, 2.15), (-large, 1.6)], 0.02, matiere('terre', '#8a7048', '#a88a5c', 2))


def porte(m, x, w, h, mat=None, arc=True):
    """Une porte sur la façade (le plan y = 0 du repère m, tourné vers la caméra)."""
    b = bois()
    a = [(w / 2 * math.cos(t), h - w / 2 + w / 2 * math.sin(t)) for t in [PI * i / 10 for i in range(11)]] if arc else [(w / 2, h), (-w / 2, h)]
    k = 1 + 0.16 / w
    plaque(m @ pose(x, -0.05, 0), [(-w / 2 * k, 0), (w / 2 * k, 0), *[(u * k, v + 0.07 if v > h / 2 else v) for u, v in a]], 0.1, b)
    plaque(m @ pose(x, -0.09, 0), [(-w / 2, 0), (w / 2, 0), *a], 0.1, mat or planche())
    for u in (-w / 6, w / 6):
        boite(m @ pose(x + u, -0.095, 0.03), 0.02, 0.02, h * 0.8, b, 0)
    boule(m @ pose(x + w * 0.3, -0.12, h * 0.45), 0.035, 0.035, 0.035, ors())


def fenetre(m, x, z, w=0.3, h=0.38, croix=True):
    lum = matiere('fenetre', '#ffb03a', '#ffe08a', 4, lueur=1.6)
    b = bois()
    boite(m @ pose(x, -0.02, z - 0.06), w + 0.14, 0.1, h + 0.12, b, 0.015)
    boite(m @ pose(x, -0.05, z), w, 0.08, h, lum, 0)
    if croix:
        boite(m @ pose(x, -0.09, z), 0.035, 0.03, h, b, 0)
        boite(m @ pose(x, -0.09, z + h / 2 - 0.02), w, 0.03, 0.035, b, 0)


def maison(x, y, rz, l, p, h, ht, mur, toit, rng, pans=True, deborde=0.2, pierre=0.28, tuiles=True):
    """Une maison, pignon vers la caméra (rz = 0). Rend les repères de la façade et du côté droit."""
    m = pose(x, y, 0, rz)
    b, pp = bois(), pierres()
    plaque(m @ pose(0, -p / 2, 0), [(-l / 2, 0), (l / 2, 0), (l / 2, h), (0, h + ht), (-l / 2, h)], p, mur, 0.02)
    if pierre:
        boite(m, l + 0.1, p + 0.1, pierre, pp[0], 0.03)
    # Le toit : un chevron épais, son faîte, et quelques rangs de tuiles en relief
    pente = ht / (l / 2)
    L, e, q = l / 2 + deborde, 0.13, p + 2 * deborde
    zb = h + ht - pente * L
    plaque(m @ pose(0, -q / 2, 0.02), [(-L, zb), (0, h + ht), (L, zb), (L, zb + e * 1.25), (0, h + ht + e * 1.45), (-L, zb + e * 1.25)], q, toit, 0.02)
    baton(m @ Vector((0, -q / 2 - 0.05, h + ht + e * 1.4)), m @ Vector((0, q / 2 + 0.05, h + ht + e * 1.4)), 0.07, 0.07, b if pans else toit, 8)
    if tuiles:
        a = math.atan(pente)
        for s in (-1, 1):
            for _ in range(int(q * L * 9)):
                u = (rng.randrange(1, 6) + 0.3) / 6 * L
                v = rng.uniform(-q / 2 + 0.16, q / 2 - 0.16)
                boite(m @ pose(s * u, v, h + ht - pente * u + e * 1.34, 0, 0, s * a), 0.17, rng.uniform(0.2, 0.3), 0.05, toit, 0.015)
    f, c = m @ pose(0, -p / 2, 0), m @ pose(l / 2, 0, 0, PI / 2)
    if pans:
        t = 0.09
        for s in (-1, 1):
            boite(f @ pose(s * (l / 2 - t / 2), -0.01, pierre), t, 0.08, h - pierre, b, 0.01)
            boite(c @ pose(s * (p / 2 - t / 2), -0.01, pierre), t, 0.08, h - pierre, b, 0.01)
            baton(f @ Vector((s * (l / 2 - 0.02), -0.02, h)), f @ Vector((0, -0.02, h + ht - 0.04)), 0.05, 0.05, b, 6)
        boite(f @ pose(0, -0.01, h - t), l, 0.08, t, b, 0.01)
        boite(c @ pose(0, -0.01, h - t), p, 0.08, t, b, 0.01)
        boite(f @ pose(0, -0.01, h), t, 0.08, ht - 0.1, b, 0.01)
    return f, c


def cheminee(x, y, z, h):
    pp = pierres()
    boite(pose(x, y, z), 0.32, 0.32, h, pp[2], 0.03)
    boite(pose(x, y, z + h), 0.42, 0.42, 0.1, pp[1], 0.02)


def caisse(x, y, z, a, t, mat=None):
    b = bois()
    boite(pose(x, y, z, a), t, t, t, mat or planche(), 0.015)
    for u in (-1, 1):
        for v in (-1, 1):
            boite(pose(x, y, z, a) @ pose(u * t * 0.46, v * t * 0.46, 0), t * 0.14, t * 0.14, t * 1.02, b, 0.01)
    for w in (0, t * 0.9):
        boite(pose(x, y, z + w, a), t * 1.05, t * 1.05, t * 0.11, b, 0.01)


def tonneau(x, y, z, r, h):
    tour_de(pose(x, y, z), [(r * 0.82, 0), (r, h * 0.5), (r * 0.82, h), (r * 0.7, h), (r * 0.7, h - 0.03)], planche(), n=18)
    for w in (0.2, 0.74):
        tour_de(pose(x, y, z + h * w), [(r * 0.97, 0), (r * 0.99, h * 0.08)], fer(), n=18)


def sac(x, y, z, r, mat=None):
    boule(pose(x, y, z + r * 0.72), r, r * 0.85, r * 0.8, mat or matiere('jute', '#a98a56', '#c8aa74', 5), 0.25, x)
    baton((x, y, z + r * 1.3), (x + 0.02, y, z + r * 1.75), r * 0.22, r * 0.38, mat or matiere('jute', '#a98a56', '#c8aa74', 5), 8)


def etendard(x, y, h, mat, l=0.62, w=0.4):
    """Un étendard qui pend d'une traverse, bordé d'or."""
    baton((x, y, 0), (x, y, h), 0.045, 0.04, bois(), 8)
    boule(pose(x, y, h + 0.05), 0.07, 0.07, 0.07, ors())
    baton((x - w / 2 - 0.05, y - 0.04, h - 0.14), (x + w / 2 + 0.05, y - 0.04, h - 0.14), 0.028, 0.028, bois(), 6)
    f = lambda a, b, c: [(-a, 0), (a, 0), (a, -b), (0, -b - c), (-a, -b)]
    plaque(pose(x, y - 0.07, h - 0.14), f(w / 2, l, 0.14), 0.02, ors())
    plaque(pose(x, y - 0.1, h - 0.18), f(w / 2 - 0.05, l - 0.05, 0.11), 0.02, mat)


def cloture(points, h=0.42):
    b = planche()
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        n = max(1, round(math.hypot(x1 - x0, y1 - y0) / 0.45))
        for k in range(n + 1):
            x, y = x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n
            baton((x, y, 0), (x, y, h), 0.045, 0.035, b, 6)
        for z in (0.45, 0.8):
            baton((x0, y0, h * z), (x1, y1, h * z), 0.028, 0.028, b, 6)


def bouclier(m, x, z, r, mat):
    tour_de(m @ pose(x, -0.02, z, 0, PI / 2), [(r, 0), (r, 0.05), (r * 0.85, 0.07)], ors(), n=20)
    tour_de(m @ pose(x, -0.05, z, 0, PI / 2), [(r * 0.8, 0), (r * 0.7, 0.07)], mat, n=20)
    boule(m @ pose(x, -0.13, z), r * 0.25, r * 0.16, r * 0.25, ors())


def fini(angle=-20, **r):
    tourner_tout(math.radians(angle))
    return dict(CADRE, **{'centre_z': 1.15, 'aretes': False, **r})


# --- Les ressources ---


def ferme():
    rng = hasard(4)
    tertre(graine=3)
    f, c = maison(-0.75, 0.55, 0, 1.6, 1.9, 0.95, 0.95, platre(), toit_de('chaume'), rng, tuiles=False, deborde=0.26)
    porte(f, 0, 0.5, 0.82)
    fenetre(f, 0, 1.28, 0.26, 0.3)
    fenetre(c, -0.4, 0.42)
    fenetre(c, 0.45, 0.42)
    cheminee(-1.1, 1.0, 1.35, 0.75)
    # Le silo
    pp = pierres()
    tour_de(pose(1.05, 1.15, 0), [(0.55, 0), (0.5, 0.2), (0.5, 1.45)], platre(), n=24)
    for z in (0.1, 0.7, 1.3):
        tour_de(pose(1.05, 1.15, z), [(0.54, 0), (0.54, 0.09)], bois(), n=24)
    tour_de(pose(1.05, 1.15, 1.42), [(0.66, 0), (0.36, 0.42), (0.02, 0.85)], toit_de('chaume'), n=24)
    # Le blé mûr, derrière sa clôture
    ble = matiere('ble', '#c08a28', '#e6b64a', 3, bas=-0.3, haut=0.7)
    epi = matiere('epi', '#e0ab3c', '#ffd977', 5)
    boite(pose(1.1, -0.65, 0.0), 1.55, 1.5, 0.04, matiere('terreC', '#6b4d2c', '#86643a', 2), 0.01)
    with fin():
        for j in range(6):
            for i in range(11):
                x, y = 0.42 + 0.136 * i + rng.uniform(-0.03, 0.03), -0.05 - 0.245 * j
                h, dx = rng.uniform(0.42, 0.55), rng.uniform(-0.03, 0.09)
                for u in (-0.04, 0.04):
                    baton((x + u, y, 0), (x + dx + u, y, h), 0.032, 0.022, ble, 5)
                    boule(pose(x + dx + u, y, h + 0.06, 0, 0, dx), 0.048, 0.048, 0.11, epi)
    cloture([(0.28, 0.15), (0.28, -1.5), (1.72, -1.5)], 0.36)
    for x, y, r, l, a in ((-1.55, -1.0, 0.33, 0.5, 0.4), (-0.95, -1.5, 0.24, 0.4, -0.4)):
        m = pose(x, y, r, a, 0, PI / 2) @ pose(0, 0, -l / 2)
        tour_de(m, [(r * 0.93, 0), (r, 0.04), (r, l - 0.04), (r * 0.93, l)], toit_de('chaume'), n=22)
        tour_de(m @ pose(0, 0, l * 0.45), [(r * 1.03, 0), (r * 1.03, 0.05)], bois(), n=22)
    herbes(rng, 18, lambda x, y: x > 0 and y < 0.3)
    return fini()


def scierie():
    rng = hasard(5)
    tertre(graine=34)
    b, pl, coupe, ecorce = bois(), planche(), matiere('coupe', '#d9ab6a', '#edc88b', 5), matiere('ecorce2', '#5c3b24', '#7f5636', 5)
    # Le hangar ouvert, son toit de bardeaux
    m = pose(-0.25, 0.5, 0)
    for x in (-1.15, 0, 1.15):
        for y in (-0.75, 0.75):
            baton(m @ Vector((x, y, 0)), m @ Vector((x, y, 1.45)), 0.085, 0.075, b, 8)
    boite(m @ pose(0, 0.72, 0), 2.3, 0.08, 1.2, pl, 0.01)
    for s in (-1, 1):
        baton(m @ Vector((s * 1.15, -0.8, 1.45)), m @ Vector((s * 1.15, 0.8, 1.45)), 0.07, 0.07, b, 8)
        baton(m @ Vector((-1.25, s * 0.78, 1.42)), m @ Vector((1.25, s * 0.78, 1.42)), 0.07, 0.07, b, 8)
    t, n = toit_de('bois'), m @ pose(0, 0, 0, PI / 2)
    plaque(n @ pose(0, -1.5, 0), [(-1.1, 1.25), (0, 2.15), (1.1, 1.25), (1.1, 1.4), (0, 2.33), (-1.1, 1.4)], 3.0, t, 0.02)
    a = math.atan(0.9 / 1.1)
    for s in (-1, 1):
        for _ in range(34):
            u = (rng.randrange(1, 6) + 0.3) / 6 * 1.1
            boite(n @ pose(s * u, rng.uniform(-1.32, 1.32), 2.32 - 0.84 * u, 0, 0, s * a), 0.18, rng.uniform(0.2, 0.32), 0.05, t, 0.015)
    baton(n @ Vector((0, -1.55, 2.33)), n @ Vector((0, 1.55, 2.33)), 0.07, 0.07, b, 8)
    # Le banc, la grume à moitié sciée et la grande lame ronde
    boite(pose(-0.2, -0.15, 0.42), 2.1, 0.5, 0.1, pl, 0.02)
    for x in (-1.1, 0.7):
        for y in (-0.33, 0.03):
            baton((x, y, 0), (x, y, 0.44), 0.06, 0.06, b, 7)
    buche((-1.2, -0.1, 0.72), (0.15, -0.1, 0.72), 0.2, ecorce, coupe)
    dents = [((0.43 if i % 2 else 0.36) * math.cos(TAU * i / 32), (0.43 if i % 2 else 0.36) * math.sin(TAU * i / 32)) for i in range(32)]
    plaque(pose(0.4, -0.22, 0.66), dents, 0.04, fer())
    tour_de(pose(0.4, -0.2, 0.66, 0, PI / 2), [(0.09, 0), (0.09, 0.08)], b, n=14)
    # Les grumes et les planches
    r = 0.23
    for k, z in ((3, 0), (2, 1), (1, 2)):
        for i in range(k):
            x = 1.5 + (i - (k - 1) / 2) * 2.04 * r
            buche((x, -1.0, r + z * r * 1.74), (x, 0.3, r + z * r * 1.74), r, ecorce, coupe)
    for k in range(5):
        boite(pose(-1.0 + 0.04 * (k % 2), -1.25, 0.09 * k, 0.1 + 0.05 * (k % 2)), 1.25, 0.42, 0.075, pl, 0.012)
    tour_de(pose(0.35, -1.45, 0), [(0.32, 0), (0.25, 0.12), (0.24, 0.32)], ecorce, n=16, onde=lambda a, i: 1 + (0.14 * math.sin(5 * a) if i == 0 else 0))
    tour_de(pose(0.35, -1.45, 0.32), [(0.2, 0), (0.2, 0.012)], coupe, n=16)
    baton((0.33, -1.47, 0.42), (0.75, -1.5, 0.9), 0.04, 0.035, pl, 7)
    plaque(pose(0.38, -1.5, 0.45, 0, 0, 0.8), [(-0.06, 0.09), (0.09, 0.09), (0.14, -0.18), (-0.12, -0.18)], 0.06, fer())
    herbes(rng, 20)
    return fini()


def carriere():
    rng = hasard(9)
    tertre(True, 37)
    p = [matiere('q1', '#8d9099', '#b2b4b8', 1.6, bas=-0.4, haut=1.8), matiere('q2', '#a5a297', '#c4c0b2', 2, bas=-0.4, haut=1.8), matiere('q3', '#767a88', '#969aa6', 2, bas=-0.4, haut=1.8)]
    b, pl = bois(), planche()
    # Les gradins
    for z, y0, x0, x1 in ((0, 0.45, -2.0, 0.5), (0.5, 0.8, -1.9, 0.2), (1.0, 1.15, -1.7, -0.2), (1.5, 1.4, -1.5, -0.6)):
        x = x0
        while x < x1 - 0.1:
            l = min(rng.uniform(0.5, 0.75), x1 - x)
            boite(pose(x + l / 2, y0 + 0.45, z), l - 0.03, 0.95, 0.48 + rng.uniform(0, 0.06), rng.choice(p), 0.04)
            x += l
    # La loge des tailleurs de pierre
    f, c = maison(1.2, 0.85, 0, 1.15, 1.3, 0.85, 0.6, p[1], toit_de('gris'), rng, pans=False, deborde=0.16)
    porte(f, 0, 0.42, 0.7)
    fenetre(c, 0, 0.42)
    # La grue et sa roue
    x, y = -0.05, -0.25
    for s in (-1, 1):
        baton((x + 0.42 * s, y + 0.3, 0), (x, y, 2.35), 0.075, 0.06, b, 8)
    baton((x, y - 0.45, 0), (x, y, 2.35), 0.075, 0.06, b, 8)
    baton((x + 0.35, y + 0.1, 1.75), (x - 1.25, y - 0.35, 2.7), 0.075, 0.055, b, 8)
    roue = pose(x + 0.12, y - 0.12, 0.85, 0.3, PI / 2)
    for d in (0, 0.2):
        tour_de(roue @ pose(0, 0, d), [(0.42, 0), (0.42, 0.05), (0.34, 0.05), (0.34, 0)], pl, n=24)
    for k in range(4):
        v = TAU * k / 8
        baton(roue @ Vector((0.38 * math.cos(v), 0.38 * math.sin(v), 0.22)), roue @ Vector((-0.38 * math.cos(v), -0.38 * math.sin(v), 0.22)), 0.03, 0.03, b, 6)
    q = Vector((x - 1.17, y - 0.33, 2.64))
    baton(q, q - Vector((0, 0, 1.25)), 0.022, 0.022, corde(), 6)
    boite(pose(q.x, q.y, 0.97, 0.4), 0.46, 0.4, 0.38, p[1], 0.04)
    for a in (0.4, 0.4 + PI / 2):
        boite(pose(q.x, q.y, 0.96, a), 0.49, 0.045, 0.405, corde(), 0)
    # Les blocs équarris, et un bloc en train d'être taillé
    for x, y, z, a in ((-1.2, -1.25, 0, 0.15), (-0.62, -1.35, 0, -0.1), (-0.9, -1.3, 0.4, 0.3), (1.05, -0.95, 0, 0.4)):
        boite(pose(x, y, z, a), 0.54, 0.44, 0.39, p[1], 0.045)
    baton((1.1, -0.95, 0.42), (1.45, -1.05, 0.62), 0.03, 0.03, pl, 6)
    boite(pose(1.06, -0.94, 0.4, 0.4), 0.2, 0.13, 0.13, fer(), 0.02)
    for x, y, r in ((-1.9, -0.5, 0.17), (1.9, -0.5, 0.16), (0.15, -1.75, 0.13), (1.5, -1.45, 0.12), (0.5, -1.35, 0.1)):
        rocher(x, y, 0.05, r, r, r * 0.8, p[2], x)
    return fini()


def mine():
    rng = hasard(6)
    tertre(True, 41)
    p1, p2 = matiere('rocM', '#625a58', '#857a74', 1.5, bas=-0.4, haut=1.9), matiere('rocM2', '#746b66', '#988d85', 1.8, bas=-0.4, haut=1.9)
    filon = matiere('orBrut', '#e09c1f', '#ffd957', 4, rugosite=0.35, lueur=0.22)
    b, pl, nf = bois(), planche(), matiere('ferNoir', '#3a3c48', '#585b68', 3, rugosite=0.5)
    for x, y, z, a, c, d, m, g in ((-0.7, 0.95, 0.55, 1.3, 0.8, 1.1, p1, 31), (-1.65, 0.6, 0.3, 0.6, 0.6, 0.8, p2, 32), (0.3, 1.1, 0.3, 0.75, 0.6, 0.85, p2, 33), (-0.55, 0.6, 1.15, 0.7, 0.4, 0.45, p2, 34)):
        rocher(x, y, z, a, c, d, m, g)
    # La galerie, étayée, et sa lanterne
    plaque(pose(-0.75, -0.12, -0.02), [(-0.48, 0), (0.48, 0), (0.42, 1.0), (-0.42, 1.0)], 0.6, noir())
    for s in (-1, 1):
        boite(pose(-0.75 + 0.5 * s, -0.16, 0, 0, 0, -0.05 * s), 0.17, 0.2, 1.08, b, 0.03)
    boite(pose(-0.75, -0.18, 1.04), 1.36, 0.24, 0.18, b, 0.03)
    boule(pose(-0.75, -0.36, 0.88), 0.09, 0.09, 0.11, matiere('fenetre', '#ffb03a', '#ffe08a', 4, lueur=1.6))
    for x, y, z, r in ((-1.6, 0.05, 0.6, 0.13), (-1.35, 0.12, 0.98, 0.1), (0.05, 0.2, 0.95, 0.12), (-0.5, 0.18, 1.42, 0.13), (-1.0, 0.2, 1.5, 0.09), (0.25, 0.42, 0.55, 0.1)):
        rocher(x, y, z, r * 1.3, r, r, filon, x * 3)
    # Le chevalement : la tour de bois et sa grande roue
    X, Y = 1.15, 0.5
    for s in (-1, 1):
        for t in (-1, 1):
            baton((X + 0.5 * s, Y + 0.42 * t, 0), (X + 0.2 * s, Y + 0.16 * t, 2.4), 0.07, 0.055, b, 8)
        for z0, z1 in ((0.15, 1.15), (1.15, 2.1)):
            g = lambda z: 0.5 - 0.3 * z / 2.4
            baton((X - g(z0) * s, Y - g(z0) * 0.84, z0), (X + g(z1) * s, Y - g(z1) * 0.84, z1), 0.035, 0.035, pl, 6)
    for z in (1.15, 2.1):
        g = 0.5 - 0.3 * z / 2.4
        boite(pose(X, Y, z), 2 * g + 0.15, 1.7 * g + 0.15, 0.09, pl, 0.01)
    roue = pose(X, Y - 0.05, 2.72, 0, PI / 2)
    tour_de(roue, [(0.42, 0), (0.42, 0.1), (0.33, 0.1), (0.33, 0)], nf, n=26)
    for k in range(4):
        v = TAU * k / 8
        baton(roue @ Vector((0.36 * math.cos(v), 0.36 * math.sin(v), 0.05)), roue @ Vector((-0.36 * math.cos(v), -0.36 * math.sin(v), 0.05)), 0.028, 0.028, nf, 6)
    for s in (-1, 1):
        baton((X + 0.2 * s, Y + 0.05, 2.35), (X, Y + 0.05, 2.78), 0.05, 0.05, b, 7)
    baton((X - 0.4, Y - 0.1, 2.7), (X - 0.22, Y - 0.1, 0.2), 0.018, 0.018, corde(), 6)
    # Les rails, le wagonnet et les lingots
    for k in range(5):
        boite(pose(-0.75 + 0.07 * k, -0.35 - 0.34 * k, 0.01, 0.2), 0.72, 0.1, 0.05, b, 0.01)
    for s in (-1, 1):
        baton((-0.75 + 0.22 * s, -0.25, 0.09), (-0.4 + 0.22 * s, -1.95, 0.09), 0.03, 0.03, nf, 6)
    m = pose(-0.5, -1.25, 0.14, PI / 2 + 0.2)
    for u in (-0.2, 0.2):
        for v in (-1, 1):
            tour_de(m @ pose(u, 0.23 * v, 0.06, 0, PI / 2) @ pose(0, 0, -0.03), [(0.12, 0), (0.12, 0.06)], nf, n=16)
    s = [(-0.33, -0.23, 0.1), (0.33, -0.23, 0.1), (0.33, 0.23, 0.1), (-0.33, 0.23, 0.1), (-0.43, -0.33, 0.5), (0.43, -0.33, 0.5), (0.43, 0.33, 0.5), (-0.43, 0.33, 0.5)]
    maillage('wagonnet', s, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], nf, biseau=0.03, place=m)
    for k in range(15):
        u, v, r = rng.uniform(-0.32, 0.32), rng.uniform(-0.23, 0.23), rng.uniform(0.09, 0.14)
        c = m @ Vector((u, v, 0.54 + 0.15 * (1 - (u / 0.36) ** 2)))
        rocher(c.x, c.y, c.z, r, r, r, filon, k)
    for z, n in ((0, 3), (1, 2), (2, 1)):
        for i in range(n):
            boite(pose(1.1 + (i - (n - 1) / 2) * 0.33, -1.15, z * 0.15, 0.06), 0.3, 0.5, 0.14, ors(), 0.035)
    rocher(1.85, -0.6, 0.05, 0.17, 0.17, 0.14, p2, 3)
    rocher(-1.7, -0.9, 0.05, 0.15, 0.15, 0.12, p1, 5)
    return fini(centre_z=1.3)


def puits():
    rng = hasard(12)
    tertre(graine=45)
    pp = [matiere('b1', '#6d6f86', '#8f91a6', 1.8, bas=-0.4, haut=1.6), matiere('b2', '#585a72', '#757892', 1.8, bas=-0.4, haut=1.6)]
    eau, cri = matiere('mana', '#7a3fd8', '#b77cff', 2.5, lueur=0.7, rugosite=0.25), [matiere('cr1', '#6d35c8', '#a566f2', 2.5, lueur=0.25, rugosite=0.3, bas=-0.3, haut=1.4), matiere('cr2', '#8f58e6', '#cfa4ff', 2.5, lueur=0.35, rugosite=0.3, bas=-0.3, haut=1.4)]
    onde = matiere('onde', '#d6b2ff', '#f2e4ff', 3, lueur=0.7)
    # Deux marches rondes, la margelle et la source qui luit
    tour_de(pose(0, 0.1, 0), [(1.75, 0), (1.72, 0.16)], pp[1], n=8, lisse=False)
    tour_de(pose(0, 0.1, 0.16), [(1.42, 0), (1.4, 0.16)], pp[0], n=8, lisse=False)
    for z in (0, 1):
        for k in range(12):
            a = TAU * (k + 0.5 * z) / 12
            boite(pose(0.78 * math.cos(a), 0.1 + 0.78 * math.sin(a), 0.32 + 0.24 * z, a), 0.28, 0.39, 0.23, pp[(k + z) % 2], 0.035)
    tour_de(pose(0, 0.1, 0.6), [(0.68, 0), (0.68, 0.08)], eau, n=32)
    for r in (0.3, 0.5):
        tour_de(pose(0, 0.1, 0.685), [(r, 0), (r, 0.01), (r - 0.04, 0.01), (r - 0.04, 0)], onde, n=32)
    # Quatre piliers et le petit toit violet, coiffé d'un cristal
    for k in range(4):
        a = TAU * (k + 0.5) / 4
        x, y = 1.08 * math.cos(a), 0.1 + 1.08 * math.sin(a)
        boite(pose(x, y, 0.3, a), 0.34, 0.34, 0.2, pp[1], 0.03)
        baton((x, y, 0.5), (x, y, 1.95), 0.12, 0.1, pp[0], 12)
        boite(pose(x, y, 1.92, a), 0.34, 0.34, 0.14, pp[1], 0.03)
    tour_de(pose(0, 0.1, 2.05), [(1.36, 0), (1.36, 0.1), (1.28, 0.14)], ors(), n=8, lisse=False)
    tour_de(pose(0, 0.1, 2.17), [(1.32, 0), (0.78, 0.42), (0.3, 0.85), (0.14, 1.05)], toit_de('violet'), n=8, lisse=False)
    cristal(0, 0.1, 3.15, 0.62, 0.17, cri[1])
    for x, y, h, r, ry in ((-1.75, -0.55, 0.85, 0.16, -0.25), (-1.95, -0.3, 0.5, 0.12, -0.5), (1.75, -0.6, 0.95, 0.17, 0.2), (1.5, -0.85, 0.5, 0.12, 0.35), (1.6, 0.95, 0.9, 0.17, 0.3), (-1.55, 1.0, 1.1, 0.18, -0.2)):
        cristal(x, y, -0.03, h, r, cri[int(h * 10) % 2], 0, ry, x)
    for x, y, z, r in ((-0.25, -0.1, 1.0, 0.06), (0.2, 0.2, 1.3, 0.05), (0.35, -0.1, 0.95, 0.04), (-0.1, 0.1, 1.6, 0.04)):
        boule(pose(x, y, z), r, r, r * 1.3, onde)
    lampe(0, 0, 1.2, 55, (0.62, 0.3, 1))
    herbes(rng, 22, lambda x, y: abs(x) < 0.5 and y < 0)
    return fini(centre_z=1.4, angle=-12)


# --- L'armée, le savoir, la magie ---


def caserne():
    rng = hasard(7)
    tertre(True, 11)
    pp, bleu = pierres(), toit_de('bleu')
    # Une longue salle de pierre, et son corps de garde
    f, c = maison(-0.15, 0.85, PI / 2, 1.5, 3.1, 1.0, 0.85, pp[0], bleu, rng, pans=False, deborde=0.18)
    g, d = maison(-0.15, 0.2, 0, 1.25, 1.1, 1.25, 0.7, pp[1], bleu, rng, pans=False, deborde=0.15)
    porte(g, 0, 0.62, 0.98)
    bouclier(g, 0, 1.42, 0.24, matiere('drap', '#20306e', '#2e479a', 3))
    m = pose(0, 0.1, 0)
    for x in (-1.3, 1.02):
        fenetre(m, x, 0.48, 0.26, 0.36)
    cheminee(1.1, 1.15, 1.35, 0.85)
    etendard(-1.15, -0.35, 1.75, matiere('drap', '#20306e', '#2e479a', 3))
    etendard(0.85, -0.35, 1.75, matiere('drap', '#20306e', '#2e479a', 3))
    # La cour d'exercice : deux mannequins, une cible et un râtelier
    paille, b, pl = toit_de('chaume'), bois(), planche()
    for x, y in ((-1.55, -1.0), (-0.8, -1.45)):
        baton((x, y, 0), (x, y, 1.0), 0.05, 0.05, b, 7)
        baton((x - 0.34, y, 0.72), (x + 0.34, y, 0.72), 0.045, 0.045, b, 7)
        tour_de(pose(x, y, 0.38), [(0.13, 0), (0.2, 0.15), (0.19, 0.38), (0.08, 0.46)], paille, n=14)
        boule(pose(x, y, 1.02), 0.14, 0.14, 0.15, paille)
        for z in (0.5, 0.7):
            tour_de(pose(x, y, z), [(0.205, 0), (0.205, 0.04)], b, n=14)
    x, y = 1.85, -0.25
    for s in (-1, 1):
        baton((x + 0.25 * s, y + 0.05, 0), (x, y, 1.0), 0.04, 0.035, b, 6)
    for r, mat in ((0.34, paille), (0.24, matiere('rougeC', '#a8342a', '#cf4d3b', 3)), (0.14, paille), (0.06, matiere('rougeC', '#a8342a', '#cf4d3b', 3))):
        tour_de(pose(x, y - 0.04 - (0.34 - r) * 0.14, 0.68, 0, PI / 2), [(r, 0), (r, 0.06)], mat, n=22)
    for x in (0.75, 1.65):
        baton((x, -1.2, 0), (x, -1.2, 0.62), 0.05, 0.05, b, 7)
    for z in (0.25, 0.55):
        baton((0.68, -1.2, z), (1.72, -1.2, z), 0.035, 0.035, pl, 6)
    for k in range(3):
        u = 0.85 + 0.17 * k
        baton((u, -1.42, 0), (u, -1.12, 1.25), 0.025, 0.022, pl, 6)
        plaque(pose(u, -1.13, 1.2, 0, 0.22), [(-0.06, 0), (0.06, 0), (0, 0.24)], 0.025, fer())
    bouclier(pose(1.42, -1.3, 0), 0, 0.3, 0.24, matiere('rougeC', '#a8342a', '#cf4d3b', 3))
    return fini()


def academie():
    rng = hasard(8)
    tertre(graine=17)
    clair, pp, cu = matiere('marbre', '#c3bda9', '#e6e0cc', 2, bas=-0.6, haut=2.6), pierres(), toit_de('cuivre')
    chemin(0, -0.9, 0.42)
    boite(pose(0, 0.45, 0), 3.2, 2.3, 0.14, pp[1], 0.03)
    boite(pose(0, 0.45, 0.14), 2.95, 2.05, 0.14, clair, 0.03)
    boite(pose(0, 0.7, 0.28), 2.6, 1.4, 1.2, clair, 0.03)
    boite(pose(0, 0.7, 1.46), 2.85, 1.65, 0.14, pp[1], 0.03)
    for s in (-1, 1):
        m = pose(s * 0.95, 0.0, 0)
        fenetre(m, 0, 0.62, 0.3, 0.56)
    # Le portique : quatre colonnes et un fronton
    for x in (-0.72, -0.26, 0.26, 0.72):
        boite(pose(x, -0.38, 0.28), 0.26, 0.26, 0.1, pp[1], 0.02)
        baton((x, -0.38, 0.38), (x, -0.38, 1.4), 0.1, 0.085, clair, 14)
        boite(pose(x, -0.38, 1.38), 0.26, 0.26, 0.1, pp[1], 0.02)
    boite(pose(0, -0.12, 1.47), 1.85, 0.8, 0.15, clair, 0.02)
    plaque(pose(0, -0.5, 1.62), [(-0.98, 0), (0.98, 0), (0, 0.55)], 0.85, cu, 0.02)
    plaque(pose(0, -0.54, 1.67), [(-0.72, 0), (0.72, 0), (0, 0.4)], 0.08, clair)
    porte(pose(0, 0.0, 0.28), 0, 0.5, 0.9, matiere('porteA', '#2f6f78', '#4797a0', 4))
    # Un livre ouvert, doré, au fronton
    for s in (-1, 1):
        plaque(pose(0, -0.6, 1.73), [(0, 0), (0.2 * s, 0.05), (0.2 * s, 0.21), (0, 0.16)], 0.05, ors())
    # La coupole, son tambour de fenêtres et sa flèche
    tour_de(pose(0, 0.75, 1.58), [(0.82, 0), (0.82, 0.45), (0.92, 0.47), (0.92, 0.57)], clair, n=32)
    for k in range(9):
        a = -PI / 2 + (k - 4) * 0.42
        meurtriere(0.81 * math.cos(a), 0.75 + 0.81 * math.sin(a), 1.68, a + PI / 2, 0.13, 0.27)
    tour_de(pose(0, 0.75, 2.14), [(0.85 * math.cos(t), 0.8 * math.sin(t)) for t in [PI / 2 * i / 9 for i in range(9)]] + [(0.12, 0.8)], cu, n=32)
    for k in range(12):
        a = TAU * k / 12
        with fin():
            for i in range(7):
                t0, t1 = PI / 2 * i / 7.6, PI / 2 * (i + 1) / 7.6
                P = lambda t: (0.87 * math.cos(t) * math.cos(a), 0.75 + 0.87 * math.cos(t) * math.sin(a), 2.14 + 0.82 * math.sin(t))
                baton(P(t0), P(t1), 0.022, 0.022, ors(), 5)
    tour_de(pose(0, 0.75, 2.9), [(0.17, 0), (0.15, 0.22), (0.2, 0.24)], clair, n=16)
    fleuron(0, 0.75, 3.14)
    # La sphère armillaire, et des livres sur un lutrin
    x, y = 1.55, -1.05
    boite(pose(x, y, 0), 0.4, 0.4, 0.42, pp[1], 0.04)
    for rx, ry in ((0, 0), (PI / 2, 0), (1.0, 0.5)):
        tour_de(pose(x, y, 0.78, 0.3, rx, ry) @ pose(0, 0, -0.02), [(0.34, 0), (0.34, 0.045), (0.29, 0.045), (0.29, 0)], ors(), n=28)
    boule(pose(x, y, 0.78), 0.13, 0.13, 0.13, matiere('globe', '#2f67a8', '#4f95d6', 5))
    for k, (co, a) in enumerate((('#7e2f2a', 0.2), ('#2c5f7e', -0.1), ('#7a6a2a', 0.35))):
        boite(pose(-1.5, -1.05, 0.11 * k, a), 0.5, 0.36, 0.1, matiere(f'livre{k}', co, co, 3), 0.015)
        boite(pose(-1.5, -1.05, 0.11 * k + 0.02, a) @ pose(0.02, -0.02, 0), 0.5, 0.36, 0.06, matiere('page', '#e7dcc0', '#f7efd8', 3), 0)
    herbes(rng, 26, lambda x, y: abs(x) < 0.8 and y < 0)
    return fini(centre_z=1.35)


def tour_mages():
    rng = hasard(21)
    tertre(graine=23)
    pp = [matiere('t1', '#6f6a8c', '#918cad', 1.6, bas=-0.6, haut=3.2), matiere('t2', '#8d88a6', '#aca8c2', 2, bas=-0.6, haut=3.2), matiere('t3', '#5b5678', '#747092', 2, bas=-0.6, haut=3.2)]
    vio, mana = toit_de('violet'), matiere('mana', '#7a3fd8', '#b77cff', 2.5, lueur=0.8, rugosite=0.25)
    chemin(0, -0.8, 0.32)
    x, y = 0, 0.45
    tour_de(pose(x, y, 0), [(1.05, 0), (0.82, 0.4), (0.7, 1.2), (0.66, 2.3), (0.72, 2.45)], pp[0], n=32)
    for _ in range(34):
        z = round(rng.uniform(0.5, 2.2) / 0.2) * 0.2
        a = rng.uniform(-PI, 0.2)
        r = 0.8 - 0.13 * min(1, (z - 0.4) / 0.8) - 0.03 * max(0, z - 1.2)
        boite(pose(x + r * math.cos(a), y + r * math.sin(a), z, a), 0.07, rng.uniform(0.2, 0.32), 0.15, rng.choice(pp[1:]), 0.02)
    # L'étage en surplomb, ses consoles, ses fenêtres et son grand chapeau tordu
    for k in range(12):
        a = TAU * k / 12
        baton((x + 0.66 * math.cos(a), y + 0.66 * math.sin(a), 2.05), (x + 0.95 * math.cos(a), y + 0.95 * math.sin(a), 2.45), 0.06, 0.07, pp[2], 6)
    tour_de(pose(x, y, 2.42), [(1.0, 0), (1.0, 0.12), (0.92, 0.14), (0.92, 0.75), (1.02, 0.78), (1.02, 0.86)], pp[1], n=12, lisse=False)
    for k in range(5):
        a = -PI / 2 + (k - 2) * TAU / 12 * 1.0
        r = 0.915
        meurtriere(x + r * math.cos(a), y + r * math.sin(a), 2.66, a + PI / 2, 0.19, 0.38)
    pts = [((0, 0, 3.26), 1.16), ((0.0, 0, 3.4), 0.98), ((0.02, 0, 3.85), 0.62), ((0.1, 0, 4.3), 0.34), ((0.27, 0, 4.62), 0.16), ((0.5, 0, 4.78), 0.03)]
    s, f, n = [], [], 24
    for (px, py, pz), r in pts:
        for k in range(n):
            a = TAU * k / n
            s.append((x + px + r * math.cos(a), y + py + r * math.sin(a), pz + (0.18 * (pz - 3.85) * math.cos(a) * -1 if pz > 3.9 else 0)))
    for i in range(len(pts) - 1):
        for k in range(n):
            f.append((i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k))
    f += [tuple(reversed(range(n))), tuple(range((len(pts) - 1) * n, len(pts) * n))]
    maillage('chapeau', s, f, vio, lisse=True)
    tour_de(pose(x, y, 3.34), [(1.08, 0), (1.03, 0.09)], ors(), n=24)
    boule(pose(x + 0.53, y, 4.78), 0.09, 0.09, 0.09, ors())
    for a, z, r in ((-1.9, 3.75, 0.72), (-1.1, 3.95, 0.57), (-1.45, 3.62, 0.83)):
        e = [(0.1 * (1 if i % 2 == 0 else 0.42) * math.cos(PI / 2 + TAU * i / 10), 0.1 * (1 if i % 2 == 0 else 0.42) * math.sin(PI / 2 + TAU * i / 10)) for i in range(10)]
        plaque(pose(x + r * math.cos(a), y + r * math.sin(a), z, a + PI / 2, -0.6), e, 0.05, ors())
    porte(pose(x, y - 0.8, 0), 0, 0.5, 0.88, matiere('porteM', '#4b2f86', '#6c49b4', 4))
    meurtriere(x + 0.67 * math.cos(-1.35), y + 0.67 * math.sin(-1.35), 1.35, -1.35 + PI / 2, 0.19, 0.42)
    # Trois cristaux qui flottent autour d'un cercle de runes
    for a, z, h in ((-2.5, 1.35, 0.5), (-0.55, 1.7, 0.55), (-0.15, 0.8, 0.45)):
        q = Vector((x + 1.5 * math.cos(a), y + 1.5 * math.sin(a), z))
        tour_de(pose(*q), [(0.01, 0), (0.13, h * 0.45), (0.01, h)], mana, n=6, lisse=False)
        lampe(q.x, q.y - 0.3, q.z + 0.2, 6, (0.62, 0.3, 1))
    boite(pose(-1.5, -0.95, 0), 0.34, 0.34, 0.4, pp[1], 0.04)
    boule(pose(-1.5, -0.95, 0.6), 0.2, 0.2, 0.2, mana)
    herbes(rng, 26, lambda x, y: abs(x) < 0.6 and y < 0)
    return fini(centre_z=2.05, taille=7.0, angle=-14)


def remparts():
    rng = hasard(14)
    tertre(graine=29)
    pp, b = pierres(), bois()
    chemin(0, -0.5, 0.5)
    # Deux pans de mur, deux grosses tours à créneaux et la porte entre elles
    for s in (-1, 1):
        mur(-2.15 if s < 0 else 1.0, 0.45, -1.0 if s < 0 else 2.15, 0.45, 1.25, rng, 0.5)
        tour_ronde(s * 0.98, 0.25, 0.52, 1.95, rng)
        v = math.radians(20)
        banniere(s * 0.98 + 0.57 * math.sin(v * 0.6), 0.25 - 0.57 * math.cos(v * 0.6), 1.6, v * 0.6, 0.42, 0.9)
    boite(pose(0, 0.3, 0), 1.1, 0.8, 1.75, pp[0], 0.04)
    boite(pose(0, 0.3, 1.66), 1.2, 0.95, 0.15, pp[1], 0.03)
    creneaux(-0.55, -0.1, 0.55, -0.1, 1.8, pp[1], 0.33)
    w, h, yf = 0.74, 1.15, -0.12
    arc = [(w / 2 * math.cos(t), h - w / 2 + w / 2 * math.sin(t)) for t in [PI * i / 14 for i in range(15)]]
    plaque(pose(0, yf - 0.03, 0), [(-w / 2, 0), (w / 2, 0), *arc], 0.05, noir())
    for i in range(9):
        t, q = PI * i / 8, w / 2 + 0.09
        boite(pose(q * math.cos(t), yf - 0.04, h - w / 2 + q * math.sin(t)) @ pose(0, 0, 0, 0, 0, PI / 2 - t) @ pose(0, 0, -0.09), 0.16, 0.14, 0.19, pp[1], 0.02)
    for k in (-2, -1, 0, 1, 2):
        baton((k * 0.14, yf - 0.05, 0.4), (k * 0.14, yf - 0.05, 1.1 - 0.04 * k * k), 0.028, 0.028, b, 6)
    for z in (0.55, 0.8):
        baton((-0.34, yf - 0.06, z), (0.34, yf - 0.06, z), 0.026, 0.026, b, 6)
    bouclier(pose(0, -0.12, 0), 0, 1.44, 0.17, matiere('drap', '#20306e', '#2e479a', 3))
    # Les braseros des guetteurs, en haut des tours, et les pieux devant le mur
    feu, feu2 = matiere('feu', '#f07a1c', '#ffb43c', 3, lueur=1.3), matiere('feu2', '#ffd45a', '#fff0a8', 3, lueur=1.8)
    for s in (-1, 1):
        tour_de(pose(s * 0.98, 0.25, 2.3), [(0.1, 0), (0.06, 0.12), (0.22, 0.3), (0.19, 0.3)], matiere('ferNoir', '#3a3c48', '#585b68', 3, rugosite=0.5), n=16)
        flamme(s * 0.98, 0.25, 2.55, 0.15, 0.5, feu, 0.05)
        flamme(s * 0.98, 0.2, 2.55, 0.08, 0.3, feu2, 0.03)
        for k in range(3):
            x = s * (1.25 + 0.33 * k)
            baton((x, -0.35, 0), (x + 0.04, -0.95, 0.6), 0.065, 0.01, b, 8)
        baton((s * 1.12, -0.6, 0.22), (s * 2.05, -0.6, 0.22), 0.05, 0.05, b, 7)
    for x, y, r in ((-1.5, -1.35, 0.17), (1.35, -1.5, 0.14), (1.7, -1.25, 0.1)):
        boule(pose(x, y, 0.03), r, r * 0.8, r * 0.75, pp[2], 0.5, x)
    herbes(rng, 30, lambda x, y: abs(x) < 0.8 and y < 0)
    return fini()


def aire():
    rng = hasard(33)
    tertre(True, 51)
    r1, r2 = matiere('volc', '#4a3f45', '#6b5b5e', 1.5, bas=-0.4, haut=2.6), matiere('volc2', '#5d4e50', '#80706c', 1.8, bas=-0.4, haut=2.6)
    lave, lave2 = matiere('lave', '#e8551a', '#ffa030', 3, lueur=1.1), matiere('lave2', '#ffc04a', '#ffe9a0', 3, lueur=1.6)
    os_ = matiere('os', '#d8ccae', '#f1e8cf', 3)
    # Le piton, ses aiguilles et la grotte qui rougeoie
    for x, y, z, a, c, d, m, g in ((0, 0.75, 0.6, 1.35, 0.95, 1.25, r1, 61), (-1.25, 0.6, 0.35, 0.75, 0.7, 0.85, r2, 62), (1.3, 0.7, 0.35, 0.7, 0.65, 0.9, r2, 63), (0.1, 0.8, 1.35, 1.0, 0.75, 0.55, r2, 64)):
        rocher(x, y, z, a, c, d, m, g)
    for x, y, h, r, rx, ry in ((-1.15, 1.0, 2.35, 0.42, 0, -0.12), (1.15, 1.05, 2.6, 0.44, 0, 0.14), (-1.75, 0.5, 1.35, 0.3, 0, -0.25), (1.8, 0.45, 1.3, 0.3, 0, 0.25), (-0.55, 1.35, 2.7, 0.38, 0, -0.05), (0.5, 1.4, 2.9, 0.4, 0, 0.06)):
        tour_de(pose(x, y, 0, x, rx, ry), [(r, 0), (r * 0.8, h * 0.45), (r * 0.5, h * 0.75), (0.02, h)], r1, n=6, lisse=False)
    c = [(-0.5, 0), (0.5, 0), (0.46, 0.45), (0.22, 0.85), (-0.05, 0.95), (-0.35, 0.75), (-0.5, 0.4)]
    plaque(pose(0, -0.3, -0.02), [(u * 1.12, v * 1.08) for u, v in c], 0.7, lave)
    plaque(pose(0, -0.33, -0.02), [(u * 0.92, v * 0.92) for u, v in c], 0.5, noir())
    for k in range(4):  # les crocs de pierre
        u = -0.3 + 0.2 * k
        baton((u, -0.38, 0.84 - 0.25 * abs(u)), (u, -0.4, 0.5), 0.07, 0.008, r2, 6)
    # Le nid, au sommet, fait de branches : vide, pour l'œuf ou le dragon
    b = bois()
    N = Vector((0.05, 0.5, 1.92))
    tour_de(pose(*N), [(0.62, 0), (0.78, 0.18), (0.66, 0.2), (0.5, 0.08)], matiere('paille', '#a8823c', '#caa456', 5), n=24)
    for k in range(34):
        a = TAU * k / 34 + rng.uniform(-0.1, 0.1)
        z = rng.uniform(0.02, 0.24)
        q = 0.7 + rng.uniform(-0.03, 0.08)
        P = N + Vector((q * math.cos(a), q * math.sin(a), z))
        T = Vector((-math.sin(a), math.cos(a), rng.uniform(-0.25, 0.25))) * 0.34
        baton(P - T, P + T, 0.04, 0.025, b, 6)
    # La lave qui descend, les flaques, les os
    for pts in (((0.85, -0.1, 0.95), (0.95, -0.35, 0.55), (0.9, -0.7, 0.06), (1.15, -1.2, 0.03), (1.05, -1.65, 0.02)), ((-0.95, -0.1, 0.75), (-1.05, -0.4, 0.3), (-1.2, -0.8, 0.03), (-1.0, -1.15, 0.02))):
        for p, q in zip(pts, pts[1:]):
            baton(p, q, 0.11, 0.11, lave, 8)
            baton(Vector(p) + Vector((0, -0.05, 0.05)), Vector(q) + Vector((0, -0.05, 0.05)), 0.055, 0.055, lave2, 6)
            boule(pose(*q), 0.12, 0.12, 0.1, lave)
    tour_de(pose(1.0, -1.65, 0), [(0.34, 0), (0.3, 0.04)], lave, n=18, onde=lambda a, i: 1 + 0.15 * math.sin(3 * a))
    for k in range(4):  # une cage d'os géante
        y = -0.95 - 0.17 * k
        for s in (-1, 1):
            e = 0.28 - 0.03 * k
            baton((-0.15 + e * s, y, 0), (-0.15 + e * 1.25 * s, y, 0.3), 0.035, 0.032, os_, 7)
            baton((-0.15 + e * 1.25 * s, y, 0.3), (-0.15 + 0.05 * s, y, 0.52), 0.032, 0.025, os_, 7)
    baton((-0.15, -0.85, 0.52), (-0.15, -1.55, 0.5), 0.045, 0.035, os_, 8)
    for x, y, r in ((-1.75, -0.75, 0.2), (1.8, -0.6, 0.2), (0.45, -1.3, 0.1)):
        rocher(x, y, 0.05, r, r, r * 0.8, r1, x)
    lampe(0, -0.75, 0.45, 25, (1, 0.4, 0.1))
    return fini(centre_z=1.3, angle=-10)


# --- Les services ---


def entrepot():
    rng = hasard(15)
    tertre(True, 57)
    b, pl = bois(), planche()
    f, c = maison(-0.3, 0.6, 0, 2.3, 2.1, 1.2, 1.05, matiere('bardage', '#8c5f36', '#ab7a49', 4, bas=-0.4, haut=2.4), toit_de('ocre'), rng, deborde=0.24)
    for k in range(9):  # le bardage
        x = -1.0 + 0.25 * k
        boite(f @ pose(x, -0.012, 0.28), 0.025, 0.03, 0.85, b, 0)
    for k in range(8):
        boite(c @ pose(-0.9 + 0.26 * k, -0.012, 0.28), 0.025, 0.03, 0.85, b, 0)
    # La grande porte à deux battants, grande ouverte sur les caisses
    boite(f @ pose(0, -0.04, 0), 1.1, 0.08, 1.02, noir(), 0)
    for s in (-1, 1):
        m = f @ pose(0.55 * s, -0.05, 0.03, s * 0.55) @ pose(0.27 * s, 0, 0)
        boite(m, 0.54, 0.06, 0.98, pl, 0.01)
        for z in (0.08, 0.84):
            boite(m @ pose(0, -0.04, z), 0.54, 0.04, 0.08, b, 0.01)
        baton(m @ Vector((-0.22, -0.05, 0.14)), m @ Vector((0.22, -0.05, 0.84)), 0.035, 0.035, b, 6)
    boite(f @ pose(0, -0.05, 1.02), 1.3, 0.12, 0.12, b, 0.02)
    caisse(f.translation.x - 0.25, f.translation.y - 0.12, 0, 0.1, 0.4)
    caisse(f.translation.x + 0.22, f.translation.y - 0.12, 0, -0.1, 0.36)
    # La lucarne et le palan
    boite(f @ pose(0, -0.04, 1.4), 0.5, 0.08, 0.5, noir(), 0)
    boite(f @ pose(0, -0.06, 1.34), 0.64, 0.14, 0.07, b, 0.01)
    baton(f @ Vector((0, 0.1, 2.1)), f @ Vector((0, -0.75, 2.14)), 0.06, 0.05, b, 8)
    q = f @ Vector((0, -0.65, 2.1))
    baton(q, q - Vector((0, 0, 0.55)), 0.02, 0.02, corde(), 6)
    sac(q.x, q.y, q.z - 0.95, 0.24)
    # Ce qui attend d'être rangé
    caisse(1.45, 0.35, 0, 0.15, 0.62)
    caisse(1.5, 0.4, 0.63, -0.2, 0.44)
    caisse(1.3, -0.45, 0, -0.25, 0.5)
    for x, y in ((-1.75, -0.7), (-1.35, -1.05)):
        tonneau(x, y, 0, 0.27, 0.62)
    tonneau(1.9, -0.25, 0, 0.24, 0.56)
    for x, y, z in ((0.75, -1.25, 0), (1.15, -1.2, 0), (0.95, -1.2, 0.3)):
        sac(x, y, z, 0.25)
    for z, n in ((0, 3), (1, 2)):
        for i in range(n):
            boite(pose(-0.45 + (i - (n - 1) / 2) * 0.27, -1.65, z * 0.13, 0.05), 0.24, 0.42, 0.12, ors(), 0.03)
    return fini()


def hopital():
    rng = hasard(18)
    tertre(graine=61)
    chemin(-0.5, -0.5, 0.36)
    blanc, v = matiere('chaux', '#d6d6cd', '#f4f3ea', 2, bas=-0.4, haut=2.4), toit_de('vert')
    f2, c2 = maison(0.55, 0.95, PI / 2, 1.4, 2.5, 0.95, 0.75, blanc, v, rng, deborde=0.18)
    f, c = maison(-0.5, 0.6, 0, 1.45, 1.9, 1.15, 0.95, blanc, v, rng)
    porte(f, 0, 0.55, 0.9, matiere('porteH', '#3b8a68', '#5db48d', 4))
    for x in (0.95, 1.45):
        fenetre(pose(0, 0.25, 0), x, 0.45, 0.26, 0.34)
    # L'enseigne : une feuille de soin sur un médaillon
    feuille = matiere('feuille', '#2f9c5a', '#58c97c', 3)
    tour_de(f @ pose(0, -0.02, 1.52, 0, PI / 2), [(0.3, 0), (0.3, 0.06)], ors(), n=26)
    tour_de(f @ pose(0, -0.05, 1.52, 0, PI / 2), [(0.245, 0), (0.245, 0.06)], blanc, n=26)
    for s in (-1, 1):
        g = [(0, -0.14), (0.1 * s, -0.08), (0.17 * s, 0.03), (0.15 * s, 0.13), (0.05 * s, 0.05)]
        plaque(f @ pose(0, -0.15, 1.5), g, 0.05, feuille)
    cheminee(0.95, 1.35, 1.25, 0.75)
    # L'auvent des blessés : deux lits de camp sous une toile
    b, toile, drap = bois(), matiere('toile', '#cfc4a4', '#ece3c8', 3), matiere('couverture', '#3b8a68', '#5db48d', 4)
    X, Y = 1.25, -0.75
    for x in (-0.68, 0.68):
        baton((X + x, Y - 0.5, 0), (X + x, Y - 0.5, 0.88), 0.045, 0.04, b, 7)
        baton((X + x, Y + 0.55, 0), (X + x, Y + 0.55, 1.18), 0.045, 0.04, b, 7)
    n = 12
    s = [(X + 0.8 * (2 * i / n - 1), Y + y, z - 0.07 * math.sin(PI * i / n)) for y, z in ((-0.62, 0.86), (0, 1.0), (0.65, 1.22)) for i in range(n + 1)]
    o = maillage('auvent', s, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in (0, 1) for i in range(n)], toile, lisse=True)
    o.modifiers.new('e', 'SOLIDIFY').thickness = 0.04
    for x in (-0.34, 0.34):
        boite(pose(X + x, Y - 0.15, 0.16), 0.44, 0.95, 0.09, toile, 0.03)
        boite(pose(X + x, Y - 0.32, 0.22), 0.46, 0.62, 0.07, drap, 0.03)
        boite(pose(X + x, Y + 0.2, 0.25), 0.32, 0.18, 0.08, blanc, 0.04)
        for u in (-0.18, 0.18):
            for w in (-0.58, 0.28):
                baton((X + x + u, Y + w, 0), (X + x + u, Y + w, 0.18), 0.03, 0.03, b, 6)
    # Le carré des simples
    boite(pose(-1.5, -1.1, 0), 0.95, 0.75, 0.16, b, 0.02)
    boite(pose(-1.5, -1.1, 0.1), 0.85, 0.65, 0.09, matiere('terreC', '#6b4d2c', '#86643a', 2), 0.01)
    fl = [matiere('fl1', '#b05cc8', '#d995ea', 3), matiere('fl2', '#e8d25a', '#fff0a0', 3), matiere('fl3', '#d9615a', '#f59a8c', 3)]
    with fin():
        for i in range(4):
            for j in range(3):
                x, y = -1.82 + 0.21 * i, -1.32 + 0.21 * j
                boule(pose(x, y, 0.25), 0.1, 0.1, 0.1, feuille, 0.3, x)
                boule(pose(x, y - 0.02, 0.38), 0.05, 0.05, 0.05, fl[(i + j) % 3])
    herbes(rng, 22, lambda x, y: y < 0 and x > -1.1)
    return fini()


def guilde():
    rng = hasard(25)
    tertre(graine=67)
    chemin(-0.25, -0.4, 0.42)
    r, rouge = toit_de('rouge'), matiere('rougeC', '#a8342a', '#cf4d3b', 3)
    # La grande salle, son aile, et le beffroi
    maison(0.35, 0.95, PI / 2, 1.6, 2.9, 1.15, 0.9, platre(), r, rng)
    f, c = maison(-0.25, 0.5, 0, 1.75, 1.9, 1.45, 1.15, platre(), r, rng, deborde=0.24)
    porte(f, 0, 0.72, 1.02)
    for s in (-1, 1):
        fenetre(f, 0.6 * s, 0.55, 0.24, 0.42)
        fenetre(f, 0.28 * s, 1.58, 0.24, 0.34)
        baton(f @ Vector((s * 0.83, -0.02, 0.95)), f @ Vector((s * 0.45, -0.02, 1.36)), 0.04, 0.04, bois(), 6)
    fenetre(pose(0, 0.15, 0), 1.15, 0.5, 0.28, 0.4)
    fenetre(pose(0, 0.15, 0), 1.55, 0.5, 0.2, 0.4)
    x, y, pp = -1.45, 1.05, pierres()
    boite(pose(x, y, 0), 0.85, 0.85, 2.3, pp[0], 0.04)
    for _ in range(18):
        z, u = round(rng.uniform(0.3, 2.0) / 0.2) * 0.2, rng.uniform(-0.28, 0.28)
        boite(pose(x + u, y - 0.425, z), rng.uniform(0.18, 0.28), 0.06, 0.14, rng.choice(pp[1:]), 0.02)
    boite(pose(x, y, 2.28), 1.0, 1.0, 0.12, pp[1], 0.03)
    for s in (-1, 1):
        for t in (-1, 1):
            boite(pose(x + 0.38 * s, y + 0.38 * t, 2.4), 0.12, 0.12, 0.62, bois(), 0.02)
    tour_de(pose(x, y, 2.48), [(0.24, 0), (0.2, 0.1), (0.14, 0.32), (0.05, 0.38)], ors(), n=20)
    boite(pose(x, y, 3.0), 1.0, 1.0, 0.09, bois(), 0.02)
    s, t = [], []
    for q, z in ((0.6, 0), (0.36, 0.32), (0.16, 0.72), (0.01, 1.05)):
        s += [(-q, -q, z), (q, -q, z), (q, q, z), (-q, q, z)]
    for i in range(3):
        for k in range(4):
            t.append((4 * i + k, 4 * i + (k + 1) % 4, 4 * i + 4 + (k + 1) % 4, 4 * i + 4 + k))
    maillage('fleche', s, t + [(3, 2, 1, 0)], r, biseau=0.02, place=pose(x, y, 3.08))
    fleuron(x, y, 4.1)
    # Les bannières des guildes alliées, et la table des chefs
    co = [matiere('drap', '#20306e', '#2e479a', 3), matiere('drapV', '#256b45', '#38935f', 3), rouge]
    etendard(-1.25, -0.75, 1.5, co[2])
    etendard(0.85, -0.75, 1.5, co[0])
    etendard(1.55, -0.55, 1.35, co[1])
    X, Y = 1.05, -1.4
    tour_de(pose(X, Y, 0), [(0.1, 0), (0.08, 0.36), (0.48, 0.38), (0.48, 0.45)], planche(), n=22)
    for a in (-2.9, -1.2, 0.1):
        baton((X + 0.68 * math.cos(a), Y + 0.5 * math.sin(a), 0), (X + 0.68 * math.cos(a), Y + 0.5 * math.sin(a), 0.24), 0.13, 0.14, bois(), 12)
    for u in (-0.15, 0.18):
        tour_de(pose(X + u, Y - 0.1, 0.45), [(0.045, 0), (0.06, 0.13)], ors(), n=10)
    herbes(rng, 20, lambda x, y: y < 0 and x > -1)
    return fini(centre_z=1.6, taille=6.7)


def relais():
    rng = hasard(28)
    tertre(graine=71)
    b, pl, vert = bois(), planche(), matiere('drapV', '#256b45', '#38935f', 3)
    X, Y = -0.45, 0.45
    g = lambda z: 0.78 - 0.24 * z / 2.3
    for s in (-1, 1):
        for t in (-1, 1):
            baton((X + 0.78 * s, Y + 0.78 * t, 0), (X + 0.54 * s, Y + 0.54 * t, 2.3), 0.09, 0.075, b, 8)
    for z0, z1 in ((0.15, 1.15), (1.15, 2.15)):
        for s in (-1, 1):
            baton((X - g(z0) * s, Y - g(z0), z0), (X + g(z1) * s, Y - g(z1), z1), 0.04, 0.04, pl, 6)
            baton((X + g(z0), Y - g(z0) * s, z0), (X + g(z1), Y + g(z1) * s, z1), 0.04, 0.04, pl, 6)
    for z in (1.15,):
        for a in ((-1, -1, 1, -1), (1, -1, 1, 1), (1, 1, -1, 1), (-1, 1, -1, -1)):
            baton((X + g(z) * a[0], Y + g(z) * a[1], z), (X + g(z) * a[2], Y + g(z) * a[3], z), 0.05, 0.05, b, 7)
    # La plateforme, son garde-corps, son toit sur quatre poteaux
    boite(pose(X, Y, 2.28), 1.7, 1.7, 0.12, pl, 0.02)
    for s in (-1, 1):
        for t in (-1, 1):
            baton((X + 0.76 * s, Y + 0.76 * t, 2.35), (X + 0.76 * s, Y + 0.76 * t, 3.6), 0.06, 0.05, b, 8)
    for a in ((-1, -1, 1, -1), (1, -1, 1, 1), (1, 1, -1, 1), (-1, 1, -1, -1)):
        for z in (2.58, 2.8):
            baton((X + 0.78 * a[0], Y + 0.78 * a[1], z), (X + 0.78 * a[2], Y + 0.78 * a[3], z), 0.04, 0.04, b, 7)
    s, f = [], []
    for q, z in ((0.98, 0), (0.5, 0.42), (0.03, 0.85)):
        s += [(-q, -q, z), (q, -q, z), (q, q, z), (-q, q, z)]
    for i in range(2):
        for k in range(4):
            f.append((4 * i + k, 4 * i + (k + 1) % 4, 4 * i + 4 + (k + 1) % 4, 4 * i + 4 + k))
    maillage('toit', s, f + [(3, 2, 1, 0)], matiere('toitR', '#3f6b3a', '#5f9350', 4), biseau=0.03, place=pose(X, Y, 3.55))
    drapeau(X, Y, 4.3, 0.75, 0.3, matiere('rougeC', '#a8342a', '#cf4d3b', 3))
    # La longue-vue, pointée vers l'horizon
    m = Vector((X + 0.2, Y - 0.72, 2.95))
    d = Vector((0.75, -0.55, 0.28)).normalized()
    baton(m - Vector((0, 0, 0.6)), m, 0.04, 0.04, b, 7)
    baton(m - d * 0.35, m + d * 0.15, 0.075, 0.085, ors(), 14)
    baton(m + d * 0.12, m + d * 0.8, 0.11, 0.14, matiere('cuir', '#7a3f24', '#9c5a36', 4), 14)
    baton(m + d * 0.78, m + d * 0.88, 0.165, 0.165, ors(), 14)
    # L'échelle
    for s in (-1, 1):
        baton((X + 0.16 * s - 0.25, Y - 1.25, 0), (X + 0.16 * s - 0.25, Y - 0.8, 2.4), 0.035, 0.035, pl, 6)
    for k in range(9):
        t = (k + 0.7) / 10
        baton((X - 0.43, Y - 1.25 + 0.45 * t, 2.4 * t), (X - 0.07, Y - 1.25 + 0.45 * t, 2.4 * t), 0.025, 0.025, pl, 6)
    # La tente, la table des cartes, le poteau indicateur
    tente(1.25, 0.55, 0.72, 1.25, 0.25, matiere('toileR', '#9a8a58', '#beae78', 3), rng)
    boite(pose(1.15, -0.95, 0.42, 0.15), 0.95, 0.55, 0.06, pl, 0.01)
    for u in (-0.38, 0.38):
        for v in (-0.2, 0.2):
            q = pose(1.15, -0.95, 0, 0.15) @ Vector((u, v, 0))
            baton(q, q + Vector((0, 0, 0.43)), 0.035, 0.035, b, 6)
    boite(pose(1.1, -0.96, 0.485, 0.05), 0.62, 0.4, 0.015, matiere('page', '#e7dcc0', '#f7efd8', 3), 0)
    boite(pose(1.2, -0.96, 0.5, 0.05), 0.16, 0.14, 0.012, vert, 0)
    baton((1.35, -1.08, 0.5), (1.55, -0.82, 0.52), 0.04, 0.04, matiere('page', '#e7dcc0', '#f7efd8', 3), 8)
    baton((-1.75, -0.65, 0), (-1.75, -0.65, 1.15), 0.05, 0.045, b, 7)
    for z, s in ((0.95, 1), (0.68, -1)):
        plaque(pose(-1.75, -0.72, z, 0.15 * s), [(-0.32 * s, -0.09), (0.25 * s, -0.09), (0.4 * s, 0), (0.25 * s, 0.09), (-0.32 * s, 0.09)], 0.04, pl)
    herbes(rng, 30, lambda x, y: y < 0 and x > 0.5)
    return fini(centre_z=2.05, taille=7.2)


TOUS = ['ferme', 'scierie', 'carriere', 'mine', 'puits', 'caserne', 'academie', 'tour_mages', 'remparts', 'aire', 'entrepot', 'hopital', 'guilde', 'relais']

if __name__ == '__main__':
    noms = sys.argv[sys.argv.index('--') + 1 :] or TOUS
    pixels, ech = int(os.environ.get('PIXELS', 1024)), int(os.environ.get('ECH', 96))
    import traceback

    for nom in noms:
        vider()
        try:
            reglage = globals()[nom]()
            rendre(ombre_legere=True, chemin=os.path.abspath(os.path.join(M.SORTIE, 'cite', f'{nom}.png')), pixels=pixels, echantillons=ech, **reglage)
        except Exception:
            traceback.print_exc()
