"""Les quatre modèles de l'essai : le château, le sapin, la montagne et le camp gobelin.

Lancer (depuis le dossier essai-graphismes) :
  blender -b --factory-startup -P scripts/modeles.py -- chateau arbre montagne camp
"""
import math
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)

import bpy  # noqa: E402
from mathutils import Vector, noise  # noqa: E402

from commun import *  # noqa: E402,F403

SORTIE = os.path.join(ICI, '..', 'rendus')
TAU = 2 * math.pi


# --- Le château : deux tours, bannières bleu nuit et or, sur une butte herbeuse (docs/graphismes.md) ---


def pierres():
    return [
        matiere('pierre', '#8d8f98', '#a9a9ac', 1.6, bas=-0.6, haut=3.2),
        matiere('pierre2', '#a8a39a', '#bdb8ac', 2.0, bas=-0.6, haut=3.2),
        matiere('pierre3', '#74788a', '#898c9a', 2.0, bas=-0.6, haut=3.2),
    ]


def tour_ronde(x, y, r, h, rng, toit=None, z0=0.0):
    p = pierres()
    tour_de(pose(x, y, z0), [(r * 1.16, 0), (r * 1.04, 0.35), (r, h)], p[0], n=32)
    # Le couronnement, plus large que la tour, et ses créneaux
    tour_de(pose(x, y, z0 + h - 0.05), [(r, 0), (r * 1.25, 0.2), (r * 1.25, 0.42)], p[1], n=32)
    n = 8
    for k in range(n):
        a = TAU * (k + 0.5) / n
        q = r * 1.13
        boite(pose(x + q * math.cos(a), y + q * math.sin(a), z0 + h + 0.34, a), r * 0.26, r * 0.52, 0.27, p[1], 0.03)
    # Quelques pierres en saillie
    for _ in range(int(26 * h * r)):
        a, z = rng.uniform(0, TAU), rng.uniform(0.35, h - 0.35)
        z = round(z / 0.2) * 0.2
        boite(pose(x + r * math.cos(a), y + r * math.sin(a), z0 + z, a), 0.07, rng.uniform(0.2, 0.32), 0.15, rng.choice(p[1:]), 0.02)
    if toit:
        ardoise = matiere('ardoise', '#2a3f86', '#3f5fb4', 2.5)
        rt, ht = r * 1.12, toit
        z = z0 + h + 0.4
        tour_de(pose(x, y, z), [(rt, 0), (rt * 0.98, 0.06), (rt * 0.52, ht * 0.42), (rt * 0.2, ht * 0.78), (0.015, ht)], ardoise, n=28)
        fleuron(x, y, z + ht)


def fleuron(x, y, z):
    ors = matiere('or', '#d99a2b', '#ffd35c', 3, rugosite=0.4)
    boule(pose(x, y, z + 0.03), 0.09, 0.09, 0.09, ors)
    baton((x, y, z), (x, y, z + 0.34), 0.035, 0.008, ors)


def meurtriere(x, y, z, rz, w=0.13, h=0.34):
    """Une fenêtre éclairée, dans le plan du mur (rz : vers où elle regarde, 0 = vers la caméra)."""
    lum = matiere('fenetre', '#ffb03a', '#ffe08a', 4, lueur=1.6)
    cadre = matiere('cadre', '#3a3c4a', '#4a4c5c', 3)
    arc = [(w / 2 * math.cos(t), h - w / 2 + w / 2 * math.sin(t)) for t in [math.pi * i / 8 for i in range(9)]]
    c = [(-w / 2, 0), (w / 2, 0), *arc]
    k = 1.7
    plaque(pose(x, y, z, rz), [(a * k, b * 1.18 - 0.03) for a, b in c], 0.06, cadre)
    plaque(pose(x + 0.03 * math.sin(rz), y - 0.03 * math.cos(rz), z, rz), c, 0.06, lum)


def banniere(x, y, z, rz, w, h):
    ors = matiere('or', '#d99a2b', '#ffd35c', 3, rugosite=0.4)
    bleu = matiere('drap', '#20306e', '#2e479a', 3)
    forme = lambda a, b, c: [(-a, 0), (a, 0), (a, -b), (0, -b + c), (-a, -b)]
    dx, dy = math.sin(rz), -math.cos(rz)
    plaque(pose(x, y, z, rz), forme(w / 2, h, w * 0.4), 0.03, ors)
    plaque(pose(x + 0.03 * dx, y + 0.03 * dy, z - 0.05, rz), forme(w * 0.37, h - 0.14, w * 0.3), 0.03, bleu)
    # Une couronne d'or, très simple
    s = w * 0.26
    couronne = [(-s, 0), (s, 0), (s, s * 1.2), (s * 0.5, s * 0.6), (0, s * 1.4), (-s * 0.5, s * 0.6), (-s, s * 1.2)]
    plaque(pose(x + 0.06 * dx, y + 0.06 * dy, z - h * 0.5, rz), couronne, 0.03, ors)


def drapeau(x, y, z, l, h, mat, mat2=None):
    bois = matiere('hampe', '#4a3222', '#6b4a30', 4)
    baton((x, y, z), (x, y, z + h * 2.1), 0.035, 0.03, bois)
    n = 14
    s, f = [], []
    for i in range(n + 1):
        t = i / n
        for b in (0, 1):
            haut = h * (1 - 0.75 * t) / 2
            s.append((x + l * t, y + 0.12 * math.sin(t * 6) * t, z + h * 1.55 + 0.06 * math.sin(t * 5) + (haut if b else -haut)))
    for i in range(n):
        f.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    ob = maillage('drapeau', s, f, mat, lisse=True)
    ob.modifiers.new('e', 'SOLIDIFY').thickness = 0.03


def creneaux(x0, y0, x1, y1, z, mat, pas=0.36):
    L = math.hypot(x1 - x0, y1 - y0)
    n = max(2, round(L / pas))
    a = math.atan2(y1 - y0, x1 - x0)
    for k in range(n):
        t = (k + 0.5) / n
        boite(pose(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z, a), L / n * 0.58, 0.2, 0.25, mat, 0.03)


def mur(x0, y0, x1, y1, h, rng, ep=0.35):
    p = pierres()
    L, a = math.hypot(x1 - x0, y1 - y0), math.atan2(y1 - y0, x1 - x0)
    m = pose((x0 + x1) / 2, (y0 + y1) / 2, 0, a)
    boite(m, L, ep, h, p[0], 0.03)
    boite(m @ pose(0, 0, h - 0.12), L, ep + 0.14, 0.14, p[1], 0.02)
    # Les créneaux, sur le bord extérieur
    n = max(2, round(L / 0.36))
    for k in range(n):
        boite(m @ pose(-L / 2 + L * (k + 0.5) / n, -ep / 2 + 0.03, h), L / n * 0.58, 0.18, 0.25, p[1], 0.03)
    for _ in range(int(L * h * 5)):
        z = round(rng.uniform(0.15, h - 0.35) / 0.2) * 0.2
        boite(m @ pose(rng.uniform(-L / 2 + 0.2, L / 2 - 0.2), -ep / 2, z), rng.uniform(0.2, 0.34), 0.07, 0.15, rng.choice(p[1:]), 0.02)


def donjon(x, y, sx, sy, h, rng):
    p = pierres()
    ardoise = matiere('ardoise', '#2a3f86', '#3f5fb4', 2.5)
    boite(pose(x, y, 0), sx, sy, h, p[0], 0.05)
    boite(pose(x, y, h - 0.05), sx + 0.28, sy + 0.28, 0.32, p[1], 0.04)
    X, Y, z = sx / 2 + 0.06, sy / 2 + 0.06, h + 0.26
    for a in ((-X, -Y, X, -Y), (X, -Y, X, Y), (X, Y, -X, Y), (-X, Y, -X, -Y)):
        creneaux(x + a[0], y + a[1], x + a[2], y + a[3], z, p[1], 0.38)
    for _ in range(int(h * 16)):
        zz = round(rng.uniform(1.4, h - 0.4) / 0.2) * 0.2
        u = rng.uniform(-0.42, 0.42)
        if rng.random() < 0.5:
            boite(pose(x + u * sx, y - sy / 2, zz), rng.uniform(0.2, 0.34), 0.07, 0.15, rng.choice(p[1:]), 0.02)
        else:
            boite(pose(x + sx / 2, y + u * sy, zz, math.pi / 2), rng.uniform(0.2, 0.34), 0.07, 0.15, rng.choice(p[1:]), 0.02)
    # Le toit pointu, à quatre pans légèrement creusés
    a, b, zt, H = sx / 2 - 0.08, sy / 2 - 0.08, h + 0.27, 1.75
    niveaux = [(1, 0), (0.62, 0.36), (0.3, 0.7), (0.02, 1)]
    s, f = [], []
    for q, t in niveaux:
        s += [(-a * q, -b * q, H * t), (a * q, -b * q, H * t), (a * q, b * q, H * t), (-a * q, b * q, H * t)]
    for i in range(3):
        for k in range(4):
            f.append((4 * i + k, 4 * i + (k + 1) % 4, 4 * i + 4 + (k + 1) % 4, 4 * i + 4 + k))
    maillage('toit', s, f, ardoise, biseau=0.03, place=pose(x, y, zt))
    return zt + H


def butte(r, h, mat, graine=0, aplat=0.72):
    """Une butte au sommet plat, au bord irrégulier."""
    n = 96
    def onde(a, i):
        v = Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, graine))
        return 1 + (0.10 * noise.noise(v) + 0.05 * noise.noise(v * 3)) * (1 if i < 3 else 0.6)
    profil = [(r, 0), (r * 0.97, h * 0.35), (r * 0.9, h * 0.75), (r * aplat, h), (0.01, h)]
    return tour_de(pose(0, 0, -h), profil, mat, n=n, onde=onde)


def touffes(rng, r, z, mat, n, evite=None):
    for _ in range(n):
        a, q = rng.uniform(0, TAU), r * math.sqrt(rng.uniform(0.55, 1))
        x, y = q * math.cos(a), q * math.sin(a)
        if evite and evite(x, y):
            continue
        for _ in range(4):
            u, v = rng.uniform(-0.1, 0.1), rng.uniform(-0.1, 0.1)
            baton((x + u, y + v, z - 0.05), (x + u * 2.2, y + v * 2.2, z + rng.uniform(0.14, 0.26)), 0.045, 0.006, mat, 5)


def chateau():
    rng = hasard(4)
    herbe = matiere('herbe', '#4d6b30', '#6d8d3e', 1.3)
    herbe2 = matiere('herbe2', '#6d8f3c', '#8dad4e', 2)
    terre = matiere('terre', '#8a7048', '#a88a5c', 2)
    bois = matiere('bois', '#5a3a22', '#7d5532', 5)
    noir = matiere('noir', '#0e0d14', '#17151f', 2)
    p = pierres()
    butte(3.05, 0.55, herbe, 3)
    # Le chemin qui descend de la porte
    plaque(pose(0, 0, 0.012, 0, math.pi / 2), [(-0.5, 1.0), (0.5, 1.0), (0.62, 2.0), (0.95, 2.62), (-0.35, 2.68), (-0.42, 2.0)], 0.02, terre)
    X, Y = 1.55, 1.05
    mur(-X, -Y, X, -Y, 1.35, rng)
    mur(X, -Y, X, Y + 0.3, 1.35, rng)
    mur(X, Y + 0.3, -X, Y + 0.3, 1.35, rng)
    mur(-X, Y + 0.3, -X, -Y, 1.35, rng)
    zt = donjon(0.1, 0.45, 1.45, 1.3, 3.0, rng)
    ors = matiere('or', '#d99a2b', '#ffd35c', 3, rugosite=0.4)
    drapeau(0.1, 0.45, zt - 0.06, 0.95, 0.42, ors)
    tour_ronde(-X, -Y, 0.58, 2.0, rng, 1.35)
    tour_ronde(X, -Y, 0.58, 2.0, rng, 1.35)
    tour_ronde(-X + 0.1, Y + 0.3, 0.46, 2.9, rng, 1.25)
    tour_ronde(X - 0.05, Y + 0.3, 0.44, 2.2, rng, 1.1)
    # Le châtelet : la porte en arc, sa herse, ses pierres de voûte
    yg = -Y - 0.32
    boite(pose(0, yg + 0.2, 0), 1.3, 0.75, 1.62, p[0], 0.04)
    boite(pose(0, yg + 0.2, 1.52), 1.46, 0.9, 0.16, p[1], 0.03)
    creneaux(-0.72, yg - 0.17, 0.72, yg - 0.17, 1.66, p[1], 0.34)
    creneaux(0.66, yg - 0.17, 0.66, yg + 0.6, 1.66, p[1], 0.34)
    w, h = 0.72, 1.12
    yf = yg - 0.18
    arc = [(w / 2 * math.cos(t), h - w / 2 + w / 2 * math.sin(t)) for t in [math.pi * i / 14 for i in range(15)]]
    plaque(pose(0, yf - 0.03, 0), [(-w / 2, 0), (w / 2, 0), *arc], 0.05, noir)
    for i in range(9):
        t = math.pi * i / 8
        q = w / 2 + 0.09
        boite(pose(q * math.cos(t), yf - 0.04, h - w / 2 + q * math.sin(t)) @ pose(0, 0, 0, 0, 0, math.pi / 2 - t) @ pose(0, 0, -0.09), 0.16, 0.14, 0.19, p[1], 0.02)
    for k in (-2, -1, 0, 1, 2):
        baton((k * 0.135, yf - 0.05, 0.5), (k * 0.135, yf - 0.05, 1.08 - 0.04 * k * k), 0.028, 0.028, bois, 6)
    for z in (0.62, 0.84):
        baton((-0.33, yf - 0.06, z), (0.33, yf - 0.06, z), 0.026, 0.026, bois, 6)
    # Une bannière sur chaque tour de devant, tournée vers la caméra
    v = math.radians(20)
    for sx in (-X, X):
        banniere(sx + 0.62 * math.sin(v), -Y - 0.62 * math.cos(v), 1.32, v, 0.46, 1.0)
    # Les fenêtres éclairées
    meurtriere(-0.22, 0.45 - 0.68, 2.25, 0, 0.2, 0.46)
    meurtriere(0.42, 0.45 - 0.68, 2.25, 0, 0.2, 0.46)
    meurtriere(0.1 + 0.75, 0.45, 2.2, math.pi / 2, 0.2, 0.46)
    for sx in (-X, X):
        meurtriere(sx + 0.57 * math.sin(v), -Y - 0.57 * math.cos(v), 1.46, v, 0.17, 0.36)
    touffes(rng, 2.75, 0, herbe2, 46, lambda x, y: abs(x - 0.2) < 0.7 and y < 0)
    roche = p[2]
    for x, y, r in ((-2.4, -1.0, 0.24), (-2.1, -1.45, 0.16), (2.35, -0.9, 0.2), (1.35, -2.1, 0.17)):
        boule(pose(x, y, 0.03), r, r * 0.8, r * 0.75, roche, 0.5, x)
    tourner_tout(math.radians(-20))
    return dict(taille=7.9, centre_z=2.1, unites=165, sol_z=-0.6)


# --- Le sapin ---


def arbre(graine=9, large=1.0, haut=1.0, etages=None):
    rng = hasard(graine)
    ecorce = matiere('ecorce', '#4a2f1e', '#6d4529', 6)
    tour_de(pose(0, 0, 0), [(0.34, 0), (0.22, 0.2), (0.17, 1.0)], ecorce, n=10, onde=lambda a, i: 1 + (0.25 * math.sin(4 * a) if i == 0 else 0))
    verts = [('#22552f', '#33763d'), ('#2a6636', '#418a45'), ('#33773b', '#549c4b'), ('#3d8840', '#69b052'), ('#4c9a47', '#80c45b')]
    etages = etages or [(1.2, 0.68, 1.1), (1.03, 1.14, 1.05), (0.84, 1.58, 1.0), (0.64, 2.0, 0.95), (0.42, 2.4, 0.95)]
    for i, (R, z, H) in enumerate(etages):
        mat = matiere(f'aiguilles{i}', *verts[i], 3.5)
        R, z, H = R * large, z * haut, H * haut
        n, pointes, anneaux = 180, 15 - 2 * i, 14
        ph = rng.uniform(0, TAU)
        long = [rng.uniform(0.86, 1.1) for _ in range(pointes)]
        s, f = [], []
        for k in range(anneaux + 1):
            t = k / anneaux
            for j in range(n):
                a = TAU * j / n
                u = (a / TAU * pointes) % 1
                c = 1 - abs(2 * u - 1)  # 1 au bout d'une branche, 0 dans le creux
                q = long[int(a / TAU * pointes) % pointes]
                creux = 1 - 0.3 * t**1.5 * (1 - c**0.8) + 0.035 * t**4 * math.sin(3 * TAU * u)
                r = R * (0.03 + 0.97 * t**0.88) * creux * (1 + (q - 1) * t)
                # Les branches retombent, et relèvent un peu leur pointe
                zz = z + H * (1 - t**0.85) - 0.13 * t**3 * c + 0.1 * t**2 * (1 - c)
                s.append((r * math.cos(a + ph), r * math.sin(a + ph), zz))
        for k in range(anneaux):
            for j in range(n):
                a, b = k * n + j, k * n + (j + 1) % n
                f.append((a, a + n, b + n, b))
        # Le dessous, refermé vers le tronc
        base = anneaux * n
        s.append((0, 0, z + 0.22))
        f += [(base + j, len(s) - 1, base + (j + 1) % n) for j in range(n)]
        maillage('etage', s, f, mat, lisse=True)
    return dict(taille=3.85, centre_z=1.6, unites=72, aretes=False, trait=0.7)


# --- La montagne ---


def montagne(sommets=None, graine=0):
    """Un relief en arêtes, taillé en facettes, avec sa neige."""
    n = 150
    sommets = sommets or [(0.05, 0.2, 2.75, 1.75, 5, 0.4), (-1.05, 0.0, 1.6, 1.15, 4, 1.7), (1.12, -0.05, 1.35, 1.1, 5, 2.9), (0.35, -0.7, 0.95, 0.9, 4, 0.9)]

    def hauteur(x, y):
        h = -1.0
        for sx, sy, H, R, k, ph in sommets:
            dx, dy = x - sx, (y - sy) * 1.12
            d, a = math.hypot(dx, dy), math.atan2(dy, dx)
            arete = abs(math.sin(k * a / 2 + ph + 0.35 * math.sin(d * 3)))  # 1 sur une arête, 0 dans un ravin
            r = R * (0.78 + 0.34 * arete)
            t = d / r
            h = max(h, H * (1 - t**0.86) if t < 1 else (1 - t) * 0.6)
        v = Vector((x, y, graine))
        return h + (0.16 * noise.noise(v * 2.1) + 0.09 * noise.noise(v * 5)) * min(1, max(0, h + 0.3))

    s, f = [], []
    L = 2.35
    for j in range(n):
        for i in range(n):
            x, y = -L + 2 * L * i / (n - 1), -L * 0.85 + 1.7 * L * j / (n - 1)
            s.append((x, y, max(-0.02, hauteur(x, y))))
    for j in range(n - 1):
        for i in range(n - 1):
            a = j * n + i
            q = (a, a + 1, a + 1 + n, a + n)
            if any(s[k][2] > 0 for k in q):
                f.append(q)
    roche = matiere('roche', '#5b5f70', '#80828f', 1.4, bas=-0.7, haut=1.6)
    neige = matiere('neige', '#c3cbdb', '#dedfe0', 2)
    mousse = matiere('mousse', '#3f4d30', '#52623a', 2.5)
    ob = maillage('mont', s, f, roche)
    d = ob.modifiers.new('facettes', 'DECIMATE')
    d.ratio = 0.028
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    ob.data = me
    me.materials.clear()
    for m in (roche, neige, mousse):
        me.materials.append(m)
    for p in me.polygons:
        c = p.center
        limite = 1.42 + 0.42 * noise.noise(Vector((c.x * 2.4, c.y * 2.4, 3)))
        if c.z > limite and (p.normal.z > 0.3 or c.z > 2.0):
            p.material_index = 1
        elif c.z < 0.17 and p.normal.z > 0.45:
            p.material_index = 2
    rng = hasard(2)
    for x, y, r in ((-1.75, -0.95, 0.2), (-1.4, -1.25, 0.13), (1.75, -1.0, 0.18), (0.95, -1.5, 0.14)):
        boule(pose(x, y, 0.04), r, r * 0.8, r * 0.8, roche, 0.6, rng.random() * 9)
    return dict(taille=5.0, centre_z=1.15, unites=150, aretes=False)


# --- Le camp gobelin ---


def tente(x, y, r, h, rz, peau, rng, ouverte=True):
    """Des peaux tendues sur des perches qui se croisent au sommet."""
    bois = matiere('bois', '#5a3a22', '#7d5532', 5)
    noir = matiere('noir', '#0e0d14', '#17151f', 2)
    couture = matiere('couture', '#d8c49a', '#efe0ba', 4)
    n, k = 84, 7
    m = pose(x, y, 0, rz)
    def onde(a, i):
        u = (a / TAU * k) % 1
        return 1 - 0.13 * math.sin(math.pi * u) * (1 if i < 4 else 0.4)
    tour_de(m, [(r, 0), (r * 0.72, h * 0.25), (r * 0.46, h * 0.52), (r * 0.24, h * 0.78), (r * 0.1, h)], peau, n=n, onde=onde)
    for i in range(k):
        a = TAU * i / k
        p1 = m @ Vector((r * 1.02 * math.cos(a), r * 1.02 * math.sin(a), 0))
        q = m @ Vector((-0.2 * r * math.cos(a), -0.2 * r * math.sin(a), h * 1.22 + rng.uniform(-0.08, 0.1)))
        baton(p1, q, 0.05, 0.035, bois, 7)
    if ouverte:
        # L'entrée, plaquée sur la pente de la toile
        pente = math.atan2(r * 0.62, h * 0.6)
        ent = m @ pose(0, -r * 1.09, 0.0) @ pose(0, 0, 0, 0, -pente)
        w, hh = r * 0.62, h * 0.66
        plaque(ent, [(-w * 0.62, 0), (w * 0.62, 0), (0.0, hh * 1.1)], 0.12, couture)
        plaque(ent @ pose(0, -0.03, 0), [(-w / 2, 0), (w / 2, 0), (0, hh)], 0.12, noir)


def pieu(x, y, h, rng):
    bois = matiere('pieu', '#6a4628', '#8d6238', 4)
    pointe = matiere('pointe', '#c9a26a', '#e2c08a', 4)
    dx, dy = rng.uniform(-0.1, 0.1), rng.uniform(-0.08, 0.08)
    r = rng.uniform(0.13, 0.17)
    a, b = Vector((x, y, 0)), Vector((x + dx, y + dy, h))
    baton(a, b, r, r * 0.92, bois, 9)
    baton(b, b + (b - a).normalized() * 0.34, r * 0.92, 0.015, pointe, 9)


def flamme(x, y, z, r, h, mat, penche=0.0):
    n = 20
    prof = [(0.35, 0), (0.85, 0.14), (1, 0.3), (0.78, 0.52), (0.42, 0.74), (0.16, 0.9), (0.02, 1)]
    ob = tour_de(pose(x, y, z), [(r * a, h * b) for a, b in prof], mat, n=n)
    for v in ob.data.vertices:
        t = v.co.z / h
        v.co.x += penche * t * t + 0.05 * math.sin(t * 7)


def gobelin(x, y, rz, e):
    """Un gobelin trapu : une grosse tête, de longues oreilles ; il doit se reconnaître à 30 pixels."""
    peau = matiere('peau', '#5f9a34', '#86c24a', 3)
    clair = matiere('peau2', '#7fb545', '#a2d65e', 3)
    cuir = matiere('cuir', '#7a2f26', '#9c4030', 4)
    ceint = matiere('ceinture', '#3b2719', '#54381f', 4)
    oeil = matiere('oeil', '#ffd23a', '#ffe66a', 3, lueur=0.7)
    noir = matiere('noir', '#0e0d14', '#17151f', 2)
    os_ = matiere('os', '#e4d9bd', '#f7efd9', 3)
    fer = matiere('fer', '#8f96a6', '#bcc2cc', 3, rugosite=0.45)
    bois = matiere('bois', '#5a3a22', '#7d5532', 5)
    debut = set(bpy.context.scene.objects)
    for s in (-1, 1):
        baton((0.15 * s, 0, 0.42), (0.2 * s, -0.02, 0.06), 0.12, 0.09, peau)
        boule(pose(0.22 * s, -0.09, 0.07), 0.13, 0.2, 0.08, ceint)
    tour_de(pose(0, 0, 0.32), [(0.33, 0), (0.31, 0.2), (0.29, 0.42), (0.17, 0.62)], cuir, n=20, onde=lambda a, i: 1 + (0.12 * math.sin(7 * a) if i == 0 else 0))
    tour_de(pose(0, 0, 0.5), [(0.325, 0), (0.325, 0.1)], ceint, n=20)
    # Les bras : l'un tient la lance
    baton((-0.26, 0, 0.82), (-0.5, -0.12, 0.6), 0.09, 0.075, peau)
    baton((-0.5, -0.12, 0.6), (-0.6, -0.3, 0.78), 0.075, 0.07, peau)
    boule(pose(-0.61, -0.31, 0.8), 0.1, 0.1, 0.1, clair)
    baton((0.26, 0, 0.82), (0.46, -0.05, 0.55), 0.09, 0.075, peau)
    boule(pose(0.47, -0.08, 0.5), 0.1, 0.1, 0.1, clair)
    baton((-0.63, -0.32, 0.02), (-0.6, -0.3, 1.75), 0.035, 0.035, bois, 7)
    tour_de(pose(-0.6, -0.3, 1.72), [(0.02, 0), (0.11, 0.1), (0.005, 0.42)], fer, n=4, lisse=False)
    # La tête
    boule(pose(0, -0.05, 1.18), 0.42, 0.36, 0.34, peau)
    boule(pose(0, -0.13, 1.0), 0.3, 0.28, 0.18, clair)
    for s in (-1, 1):
        o = pose(0.34 * s, 0.0, 1.22) @ pose(0, 0, 0, 0, 0, s * math.radians(72))
        ob = tour_de(o, [(0.13, 0), (0.17, 0.18), (0.1, 0.48), (0.01, 0.78)], peau, n=12)
        for v in ob.data.vertices:
            v.co.y *= 0.45
        ob = tour_de(o @ pose(0, -0.05, 0.05), [(0.05, 0), (0.1, 0.15), (0.05, 0.4), (0.005, 0.58)], cuir, n=12)
        for v in ob.data.vertices:
            v.co.y *= 0.35
        boule(pose(0.17 * s, -0.355, 1.24), 0.105, 0.06, 0.085, oeil)
        boule(pose(0.155 * s, -0.41, 1.23), 0.035, 0.025, 0.055, noir)
        # Le sourcil, froncé
        baton((0.04 * s, -0.42, 1.28), (0.3 * s, -0.32, 1.39), 0.045, 0.035, peau, 7)
        tour_de(pose(0.13 * s, -0.39, 0.96), [(0.035, 0), (0.004, 0.14)], os_, n=7)
    tour_de(pose(0, -0.36, 1.17) @ pose(0, 0, 0, 0, math.radians(108)), [(0.09, 0), (0.07, 0.12), (0.015, 0.3)], clair, n=10)
    plaque(pose(0, -0.405, 0.95), [(-0.2, 0.05), (0, -0.015), (0.2, 0.05), (0, 0.03)], 0.03, noir)
    m = pose(x, y, 0, rz) @ Matrix.Scale(e, 4)
    for ob in set(bpy.context.scene.objects) - debut:
        ob.matrix_world = m @ ob.matrix_world


def camp():
    rng = hasard(12)
    terre = matiere('boue', '#4f3d2e', '#67503a', 1.6)
    peau1 = matiere('toile', '#96683c', '#b98650', 2.2, bas=-0.8, haut=1.8)
    peau2 = matiere('toile2', '#7c5a48', '#9b7359', 2.2, bas=-0.8, haut=1.6)
    bois = matiere('bois', '#5a3a22', '#7d5532', 5)
    os_ = matiere('os', '#e4d9bd', '#f7efd9', 3)
    noir = matiere('noir', '#0e0d14', '#17151f', 2)
    rouge = matiere('rouge', '#8e1f1f', '#c03428', 3)
    pierre = matiere('caillou', '#666a76', '#8a8c94', 2)
    butte(2.75, 0.3, terre, 8, 0.86)
    # La palissade, en arc derrière le camp
    for k in range(19):
        a = math.radians(-8 + 196 * k / 18)
        pieu(2.3 * math.cos(a), 1.75 * math.sin(a) + 0.1, 1.15 + rng.uniform(-0.15, 0.2), rng)
    tente(-0.55, 0.55, 1.2, 2.15, 0.15, peau1, rng)
    tente(1.35, 0.55, 0.85, 1.45, -0.25, peau2, rng)
    # La bannière rouge, et son crâne
    baton((0.62, 1.1, 0), (0.62, 1.1, 3.1), 0.06, 0.05, bois)
    baton((0.2, 1.05, 2.8), (1.04, 1.05, 2.8), 0.045, 0.045, bois)
    plaque(pose(0.62, 0.98, 2.8), [(-0.36, 0), (0.36, 0), (0.36, -0.95), (0.2, -0.75), (0.08, -1.1), (-0.1, -0.8), (-0.24, -1.05), (-0.36, -0.7)], 0.04, rouge)
    boule(pose(0.62, 0.95, 3.2), 0.23, 0.21, 0.21, os_)
    boite(pose(0.62, 0.85, 2.93), 0.24, 0.16, 0.16, os_, 0.03)
    for s in (-1, 1):
        boule(pose(0.62 + 0.09 * s, 0.755, 3.2), 0.065, 0.04, 0.07, noir)
    # Trois coups de griffe
    for k in (-1, 0, 1):
        plaque(pose(0.62 + 0.17 * k, 0.94, 2.3), [(-0.07, 0), (-0.02, 0), (0.09, 0.34), (0.03, 0.34)], 0.03, noir)
    # Le feu
    fx, fy = 0.72, -1.15
    for k in range(9):
        a = TAU * k / 9
        boule(pose(fx + 0.46 * math.cos(a), fy + 0.46 * math.sin(a), 0.05), 0.14, 0.13, 0.12, pierre, 0.5, k)
    for k in range(4):
        a = math.pi * k / 4 + 0.3
        baton((fx + 0.36 * math.cos(a), fy + 0.36 * math.sin(a), 0.04), (fx - 0.2 * math.cos(a), fy - 0.2 * math.sin(a), 0.32), 0.07, 0.06, bois)
    flamme(fx, fy, 0.08, 0.33, 1.05, matiere('feu1', '#ef5a14', '#ff8420', 3, lueur=1.3), 0.12)
    flamme(fx - 0.03, fy - 0.2, 0.08, 0.22, 0.68, matiere('feu2', '#ffb01f', '#ffd04a', 3, lueur=1.5), -0.06)
    flamme(fx, fy - 0.33, 0.08, 0.11, 0.38, matiere('feu3', '#fff0a0', '#fff8d0', 3, lueur=1.6))
    lum = bpy.data.objects.new('lueur', bpy.data.lights.new('lueur', 'POINT'))
    lum.data.energy, lum.data.color, lum.data.shadow_soft_size = 90, (1, 0.42, 0.12), 0.3
    lum.location = (fx - 0.1, fy - 0.35, 0.75)
    bpy.context.scene.collection.objects.link(lum)
    gobelin(-0.75, -1.3, math.radians(14), 1.25)
    # Un tas d'os
    for k in range(4):
        a = rng.uniform(0, TAU)
        x, y = 1.75 + rng.uniform(-0.2, 0.2), -0.75 + rng.uniform(-0.15, 0.15)
        baton((x, y, 0.05 + 0.05 * k), (x + 0.32 * math.cos(a), y + 0.32 * math.sin(a), 0.07 + 0.05 * k), 0.04, 0.04, os_, 7)
    return dict(taille=6.6, centre_z=1.3, unites=150, sol_z=-0.35)


if __name__ == '__main__':
    noms = sys.argv[sys.argv.index('--') + 1 :]
    pixels = int(os.environ.get('PIXELS', 1024))
    ech = int(os.environ.get('ECH', 96))
    for nom in noms:
        vider()
        reglage = globals()[nom]()
        rendre(os.path.abspath(os.path.join(SORTIE, f'{nom}.png')), pixels=pixels, echantillons=ech, **reglage)
