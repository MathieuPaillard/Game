"""Les monstres articulés : on garde le modèle fixe, on range ses pièces par os, et on tourne les os.
blender -b --factory-startup -P scripts/pantins.py -- squelette@m0 troll@a3
m : marche ; d : de dos ; r : sur place ; a : attaque (6 images) ; x : mort ; v : victoire (8 images chacune). Toujours tourné vers la droite."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bandes as B  # noqa: E402
from bandes import *  # noqa: E402,F403
from bandes import K, M, R, TAU  # noqa: E402


def suite(*blocs):
    s = []
    for b in blocs:
        s += list(range(b[0], b[1] + 1)) if isinstance(b, tuple) else [b]
    return s


# Pour chaque monstre : sa base (où, angle, échelle), et ses os : (parent, pivot, pièces dans l'ordre du modèle).
# g : à gauche de l'image quand il nous fait face. Les pièces qu'on ne range pas suivent le buste.
SQUELETTE = dict(
    base=(0, 0, 8, 1.25), miroir=True, large=1.55, haut=1.05,
    os=dict(cuisseG=('racine', (-0.12, 0, 0.52), [0]), tibiaG=('cuisseG', (-0.18, -0.05, 0.3), [1, 2]), piedG=('tibiaG', (-0.2, 0, 0.08), [3]),
            cuisseD=('racine', (0.12, 0, 0.52), [4]), tibiaD=('cuisseD', (0.18, -0.05, 0.3), [5, 6]), piedD=('tibiaD', (0.2, 0, 0.08), [7]),
            buste=('racine', (0, 0, 0.5), None), tete=('buste', (0, 0, 1.02), suite((80, 90))),
            arc=('buste', (-0.1, 0, 0.98), suite((21, 23), 27, (29, 75))), tire=('buste', (0.25, 0, 0.98), suite((24, 26), 28)), corde=('arc', (0, 0, 0.98), [76, 77]), fleche=('tire', (-0.12, -0.36, 0.98), [78, 79])))
CHAMAN = dict(
    base=(0.08, 0, -6, 1.25), large=1.5, haut=1.25,
    os=dict(buste=('racine', (0, 0, 0.05), None), brasG=('buste', (-0.24, 0, 0.8), suite((2, 4), 8)), baton=('brasG', (-0.61, -0.32, 0.85), suite((10, 14))), feu=('baton', (-0.58, -0.3, 1.78), suite((15, 19))),
            brasD=('buste', (0.24, 0, 0.8), suite((5, 7), 9)), tete=('buste', (0, 0, 0.95), suite((20, 85)))))
TROLL = dict(
    base=(0.1, 0, 8, 1.15), large=1.55, haut=1.3,
    os=dict(cuisseG=('racine', (-0.24, 0, 0.62), [0]), piedG=('cuisseG', (-0.3, -0.03, 0.14), [1]), cuisseD=('racine', (0.24, 0, 0.62), [2]), piedD=('cuisseD', (0.3, -0.03, 0.14), [3]),
            buste=('racine', (0, 0, 0.6), None), brasD=('buste', (0.6, 0, 1.3), suite((8, 10))), brasG=('buste', (-0.6, 0, 1.3), [11, 12, 14]), massue=('brasG', (-0.88, -0.42, 1.12), [13, 15, 16, 17]), tete=('buste', (0, -0.1, 1.38), suite((18, 35)))))


def poser(d, rz, pose_, x=0.0, z=0.0, chute=0.0, epais=0.25, cache=()):
    """Tourne les os. pose_ : {os: (rx, ry, rz[, échelle[, (dx, dy, dz)]])} ; rx > 0 penche en avant. chute : il bascule en arrière."""
    bpy.context.view_layer.update()
    pieces = list(bpy.context.scene.objects)
    bx, by, brz, e = d['base']
    avant = (pose(bx, by, 0, R(brz)) @ Matrix.Scale(e, 4)).inverted()
    c = math.sin(R(chute))
    if d.get('miroir'):
        x = -x
    apres = pose(bx + x, by, 0, R(-rz if d.get('miroir') else rz)) @ Matrix.Scale(e, 4) @ pose(0, 0.15 + 0.1 * c, z + epais * c, 0, -R(chute)) @ pose(0, -0.15, 0)
    if d.get('miroir'):
        apres = pose(2 * bx, 0, 0) @ Matrix.Scale(-1, 4, (1, 0, 0)) @ apres
    os_, range_ = {'racine': Matrix()}, {}

    def calcule(n):
        if n not in os_:
            parent, piv, _ = d['os'][n]
            a = tuple(pose_.get(n, (0, 0, 0))) + (1, (0, 0, 0))[max(0, len(pose_.get(n, (0, 0, 0))) - 3):]
            os_[n] = calcule(parent) @ pose(*(Vector(piv) + Vector(a[4])), R(a[2]), R(a[0]), R(a[1])) @ (Matrix.Diagonal((*a[3], 1)) if isinstance(a[3], tuple) else Matrix.Scale(a[3], 4)) @ pose(*[-q for q in piv])
        return os_[n]

    for n, (_, _, liste) in d['os'].items():
        for i in liste or ():
            range_[i] = n
    for i, ob in enumerate(pieces):
        n = range_.get(i, 'buste')
        ob.matrix_world = apres @ calcule(n) @ avant @ ob.matrix_world
        if n in cache:
            ob.hide_render = True
    if 'corde' in d['os']:  # la corde va des bouts de l'arc à la main qui tire, ou reste droite quand la flèche est partie
        for i in d['os']['corde'][2]:
            pieces[i].hide_render = True
        m = apres @ calcule('arc')
        bouts = [m @ Vector((-0.52, -0.34, 0.95 + 0.72 * q)) for q in (1, -1)]
        tire = (apres @ calcule('tire') @ Vector((-0.12, -0.36, 0.98))) if 'fleche' not in cache and tuple(pose_.get('fleche', ())[4:]) in ((), ((0, 0, 0),)) else bouts[0].lerp(bouts[1], 0.5)
        for b_ in bouts:
            baton(b_, tire, 0.015, 0.015, matiere('corde', '#d8cfae', '#efe8cc', 3), 5)
    return apres


def marche_deux_jambes(t, a=26, plie=34, corps=6, roule=4):
    """Un pas à deux jambes : la cuisse va et vient, le genou plie quand la jambe revient."""
    p = {}
    for s, f in (('G', 0.0), ('D', math.pi)):
        c = -a * math.cos(t + f)
        k = plie * max(0, -math.sin(t + f)) ** 1.0
        p['cuisse' + s] = (c - 0.35 * k, 0, 0)
        p['tibia' + s] = (k, 0, 0)
        p['pied' + s] = (-c * 0.8 - 0.5 * k, 0, 0)
    p['buste'] = (corps, roule * math.sin(t), -6 * math.cos(t))
    return p


def squelette(q, i):
    d, t = SQUELETTE, TAU * i / 8
    if q in 'md':
        p = marche_deux_jambes(t, 27, 40, 7, 4)
        p.update(tete=(-5, 3 * math.sin(t), 8 * math.cos(t)), arc=(14 + 3 * math.cos(2 * t), 0, 0), tire=(14 + 3 * math.cos(2 * t), 0, 0))
        poser(d, 30 if q == 'm' else 140, p, z=0.035 * math.cos(2 * t) - 0.015)
    elif q == 'r':
        p = dict(buste=(1.5 * math.sin(t), 0, 0), tete=(3 * math.sin(t - 0.8), 0, 8 * math.sin(t)), arc=(16 + 2 * math.sin(t), 0, 0), tire=(16 + 2 * math.sin(t), 0, 0))
        poser(d, 8, p, z=-0.008 + 0.008 * math.sin(t))
    elif q == 'a':
        # Il bande l'arc à fond, lâche la flèche, qui file, puis en reprend une
        recul = (0, 0.12, 0.24, 0, 0, 0)[i]
        p = dict(buste=((0, -3, -5, 4, 2, 0)[i], (0, 3, 5, -5, -3, 0)[i], 0), tete=(0, 0, (0, 8, 12, 12, 6, 0)[i]), tire=(0, 0, 0, 1, (recul if i < 3 else (0.34, 0.3, 0.1)[i - 3], 0, 0)),
                 fleche=(0, 0, 0, 1, (-0.95 if i == 3 else 0, 0, 0)), cuisseG=((0, -10, -14, -14, -8, 0)[i], 0, 0), cuisseD=((0, 8, 12, 12, 6, 0)[i], 0, 0))
        poser(d, 14, p, z=-0.01 * (i in (1, 2, 3)), cache=('fleche',) if i == 4 else ())
    elif q == 'x':
        # Il tombe à la renverse, et son crâne roule un peu plus loin
        f = (0, 0, 0.3, 0.72, 1, 0.94, 1, 1)[i]
        g = (0, 0, 0.1, 0.35, 0.65, 0.85, 1, 1)[i]
        p = dict(buste=((16, -12, -6, 0, 0, 0, 0, 0)[i], 0, 0), tete=((18, -14, -6, 0, 0, 0, 0, 0)[i], -70 * g, 48 * f, 1, (0, 0, 0.34 * g)), arc=(-26 * f, -40 * f, 0), tire=(-50 * f, 50 * f, 0),
                 cuisseG=(-22 * (i in (1, 2, 3)), 0, 12 * f), tibiaG=(26 * (i in (2, 3)), 0, 0), cuisseD=(-40 * f * (i < 6), 0, -14 * f), tibiaD=(30 * f, 0, 0))
        poser(d, (30, 36, 50, 64, 74, 74, 74, 74)[i], p, x=0.3 * f, chute=88 * f, epais=0.3, cache=('fleche',) if i else ())
    else:
        a = math.sin(t)
        p = dict(buste=(-6, 6 * a, 0), tete=(-14 + 6 * math.cos(2 * t), 10 * a, 0), arc=(-58 - 10 * math.cos(2 * t), 0, 0), tire=(-58 - 10 * math.cos(2 * t), 0, 0), cuisseG=(-26 * max(0, a), 0, 0), tibiaG=(44 * max(0, a), 0, 0), cuisseD=(-26 * max(0, -a), 0, 0), tibiaD=(44 * max(0, -a), 0, 0))
        poser(d, 6, p, z=0.09 * abs(a), cache=('fleche',))
    return d


def chaman(q, i):
    d, t = CHAMAN, TAU * i / 8
    feu = 1 + 0.1 * math.sin(2 * t)
    if q in 'md':
        # Sous sa robe, il se dandine, et plante son bâton un pas sur deux
        p = dict(buste=(7, 7 * math.sin(t), -7 * math.cos(t)), tete=(-5, -4 * math.sin(t), 5 * math.cos(t)), brasG=(-10 - 12 * math.cos(t), 0, 0, 1, (0, 0, 0.07 * max(0, math.sin(t)))), brasD=(14 * math.cos(t), 0, 0), feu=(-10, 0, 0, feu))
        poser(d, 38 if q == 'm' else 142, p, z=0.05 * abs(math.sin(t)) - (0 if q == 'm' else 0.09))
    elif q == 'r':
        poser(d, -6, dict(buste=(1.5 * math.sin(t), 1.5 * math.cos(t), 0), tete=(3 * math.sin(t - 0.7), 0, 9 * math.sin(t)), brasD=(-6 + 6 * math.sin(t), 0, 0), feu=(0, 0, 0, 1 + 0.14 * math.sin(2 * t))), z=0)
    elif q == 'a':
        # Il lève son bâton, la flamme enfle, et il la jette devant lui
        p = dict(buste=((0, -8, -12, 16, 12, 4)[i], 0, (0, -10, -16, 14, 10, 2)[i]), tete=((0, 4, 8, -10, -6, 0)[i], 0, 0), brasG=((0, -16, -26, -20, -14, -4)[i], 0, 0, 1, (0, 0, (0, 0.14, 0.24, 0.1, 0.05, 0)[i])), baton=((0, -6, -10, 62, 54, 14)[i], (0, 0, 0, -10, -8, 0)[i], 0),
                 brasD=((0, -40, -70, -50, -30, -8)[i], 0, 0), feu=((0, 10, 16, -20, -16, -6)[i], 0, 0, (1, 1.25, 1.6, 2.1, 1.4, 0.8)[i]))
        poser(d, 48, p, x=(0, -0.03, -0.05, 0.1, 0.08, 0.02)[i])
    elif q == 'x':
        f = (0, 0, 0.3, 0.72, 1, 0.94, 1, 1)[i]
        p = dict(buste=((18, -10, -4, 0, 0, 0, 0, 0)[i], 0, 0), tete=((20, -14, 6, 10, -4, 6, -2, -2)[i], 0, -44 * f), brasG=(-10 * f, 24 * f, 0), baton=(0, -46 * f, 0), brasD=(-30 * f, 62 * f, 0), feu=(0, 0, 0, max(0.02, 1 - 1.1 * i / 4)))
        poser(d, (40, 44, 56, 68, 76, 76, 76, 76)[i], p, x=0.32 * f, chute=90 * f, epais=0.3)
    else:
        s = abs(math.sin(t))
        p = dict(buste=(-5, 8 * math.sin(t), 0), tete=(-10, 8 * math.sin(t), 0), brasG=(-24 * s, 0, 0, 1, (0, 0, 0.1 + 0.16 * s)), brasD=(-120 - 20 * s, 0, 0), feu=(0, 0, 0, 1 + 0.5 * s))
        poser(d, -4, p, z=0.2 * s)
    return d


def troll(q, i):
    d, t = TROLL, TAU * i / 8
    if q in 'md':
        p = marche_deux_jambes(t, 21, 0, 8, 7)
        p.update(tete=(-6, -5 * math.sin(t), 6 * math.cos(t)), brasG=(8 + 10 * math.cos(t), 0, 0), brasD=(-20 * math.cos(t), 0, 0))
        poser(d, 40 if q == 'm' else 142, p, x=0 if q == 'm' else -0.3, z=0.05 * abs(math.sin(t)) - 0.02)
    elif q == 'r':
        s = math.sin(t)
        poser(d, 8, dict(buste=(2.5 * s, 0, 0, 1 + 0.012 * s), tete=(3 * math.sin(t - 0.8), 0, 9 * s), brasG=(-3 * s, 0, 0), brasD=(-3 * s, 2 * s, 0)))
    elif q == 'a':
        # Il arme sa massue par-dessus l'épaule et l'abat devant lui
        p = dict(buste=((0, -12, -18, 30, 26, 8)[i], 0, (0, -14, -22, 20, 16, 4)[i]), tete=((0, 8, 12, -22, -18, -4)[i], 0, (0, 10, 16, -12, -8, 0)[i]), brasG=((0, -40, -62, -22, -14, -4)[i], 0, (0, 0, 0, 24, 20, 4)[i]), massue=((0, -20, -34, 88, 84, 22)[i], 0, 0), brasD=((0, 16, 26, -34, -26, -8)[i], 0, 0),
                 cuisseG=((0, 10, 14, 20, 16, 4)[i], 0, 0), cuisseD=((0, -10, -14, -26, -22, -6)[i], 0, 0), piedG=((0, -10, -14, -20, -16, -4)[i], 0, 0), piedD=((0, 10, 14, 26, 22, 6)[i], 0, 0))
        poser(d, 50, p, x=(0, -0.05, -0.08, 0.06, 0.05, 0.02)[i], z=-0.03 * (i in (2, 3, 4)))
    elif q == 'x':
        f = (0, 0, 0.22, 0.62, 1, 0.94, 1, 1)[i]
        p = dict(buste=((20, -12, -6, 0, 0, 0, 0, 0)[i], 0, 0), tete=((20, -14, 6, 12, -4, 6, 0, 0)[i], 0, -36 * f), brasG=(-20 * (1 - f) if i else 0, 42 * f, 0), massue=(0, -84 * f, 0), brasD=(-30 * (1 - f) if i else 0, -34 * f, 0), cuisseG=(-16 * (1 - f) * (i > 0), 0, 0), cuisseD=(-34 * f * (i < 6), 0, 0))
        poser(d, (40, 44, 56, 68, 76, 76, 76, 76)[i], p, x=0.42 * f, chute=88 * f, epais=0.42)
    else:
        s = math.sin(t)
        p = dict(buste=(-8 + 4 * math.cos(2 * t), 7 * s, 0), tete=(-16, 6 * s, 0), brasG=(-52 - 14 * math.cos(2 * t), 0, 0), brasD=(-150 - 14 * math.cos(2 * t), 0, 0), cuisseG=(-24 * max(0, s), 0, 0), cuisseD=(-24 * max(0, -s), 0, 0))
        poser(d, 4, p, z=0.07 * abs(s))
    return d


# --- Les bêtes à quatre pattes : elles regardent vers +x. ry > 0 : le nez descend, la patte part en arrière. ---


def bete(base, pattes, queue, tete, cou, autres=None, hanche=None, **reste):
    """pattes : avant gauche, avant droite, arrière gauche, arrière droite : (x, y, haut, pièces du haut, pièces du bas)."""
    os_ = dict(buste=('racine', hanche or (pattes[2][0], 0, pattes[2][2]), None), tete=('buste', cou, tete))
    for n, (x, y, h, haut, bas) in zip(('avG', 'avD', 'arG', 'arD'), pattes):
        parent = 'buste' if n[1] == 'v' else 'racine'
        os_[n] = (parent, (x, y, h), haut)
        os_[n + '2'] = (n, (x + (0.05 if x > 0 else -0.05), y, h * 0.5), bas)
    if queue:
        os_['queue'] = ('buste', queue[0], queue[1])
    os_.update(autres or {})
    return dict(base=base, os=os_, quatre=True, **reste)


def quatre_pattes(i, d, a=19, plie=42, leve=0.0):
    p = {}
    for n, f in (('avG', 0.0), ('avD', 0.5), ('arG', 0.75), ('arD', 0.25)):
        u = (i / 8 + f) % 1.0
        if u < 0.6:
            c, k = a - 2 * a * u / 0.6, 0.0
        else:
            v = (u - 0.6) / 0.4
            c, k = -a + 2 * a * (3 * v * v - 2 * v**3), math.sin(math.pi * v)
        p[n] = (0, -c - plie * 0.4 * k, 0, 1, (0, 0, leve * k))
        p[n + '2'] = (0, plie * k, 0)
    t = TAU * i / 8
    p['buste'] = (2 * math.sin(t), 1.6 * math.sin(2 * t), 0)
    p['tete'] = (0, 4 * math.sin(2 * t + 0.9), 3 * math.sin(t))
    p['queue'] = (0, 4 * math.sin(2 * t), 14 * math.sin(t))
    return p


LOUP = bete((-0.02, 0, -34, 1.45), [(0.36, 0.17, 0.58, [0], suite((1, 6))), (0.42, -0.18, 0.58, [7], suite((8, 13))), (-0.44, 0.17, 0.58, [14], suite((15, 20))), (-0.4, -0.18, 0.58, [21], suite((22, 27)))],
            ((-0.62, 0, 0.8), suite((49, 60))), suite((61, 80)), (0.5, 0, 0.85), large=1.5, haut=1.15, epais=0.26, assaut='mord', fete='hurle')
SANGLIER = bete((-0.08, 0, -34, 1.2), [(0.45, 0.24, 0.5, [0], [1, 2, 3]), (0.51, -0.24, 0.5, [4], [5, 6, 7]), (-0.5, 0.22, 0.5, [8], [9, 10, 11]), (-0.48, -0.24, 0.5, [12], [13, 14, 15])],
                ((-0.84, 0, 0.9), suite((39, 68))), suite((69, 139)), (0.5, 0, 0.85), large=1.5, haut=1.15, epais=0.4, assaut='encorne', fete='cabre')
OURS = bete((-0.1, 0, -36, 1.2), [(0.46, 0.28, 0.58, [0], suite((1, 6))), (0.55, -0.3, 0.58, [7], suite((8, 13))), (-0.52, 0.27, 0.58, [14], suite((15, 20))), (-0.5, -0.3, 0.58, [21], suite((22, 27)))],
            None, suite((31, 48)), (0.6, 0, 1.0), large=1.6, haut=1.3, epais=0.46, assaut='griffe', fete='cabre')
MAMMOUTH = bete((-0.12, 0.1, -36, 1.15), [(0.42, 0.3, 0.75, suite((0, 3)), []), (0.48, -0.32, 0.75, suite((4, 7)), []), (-0.58, 0.3, 0.75, suite((8, 11)), []), (-0.54, -0.32, 0.75, suite((12, 15)), [])],
                ((-1.0, 0, 1.2), suite((52, 70))), suite((81, 212)), (0.6, 0, 1.4), autres=dict(trompe=('tete', (1.15, 0, 1.35), suite((90, 128)))), large=1.45, haut=1.15, epais=0.5, assaut='encorne', fete='cabre', raide=0.1)
BEHEMOTH = bete((-0.1, 0.1, -34, 1.1), [(0.6, 0.58, 1.2, [52], suite((53, 58))), (0.6, -0.58, 1.2, [43], suite((44, 49))), (-0.45, 0.42, 0.85, [23], suite((24, 30))), (-0.4, -0.45, 0.85, [31], suite((32, 38)))],
                ((-0.9, 0, 0.9), suite((0, 22))), suite((74, 150)), (0.75, 0, 1.5), large=1.5, haut=1.2, epais=0.5, assaut='griffe', fete='cabre')
CHIMERE = bete((-0.05, 0.05, -34, 1.15), [(0.42, 0.24, 0.6, [0], suite((1, 6))), (0.52, -0.26, 0.6, [7], suite((8, 13))), (-0.5, 0.24, 0.6, [14], suite((15, 20))), (-0.45, -0.26, 0.6, [21], suite((22, 27)))],
               ((-0.8, 0, 0.95), suite((147, 200))), suite((30, 75)), (0.4, 0, 1.0), autres=dict(chevre=('buste', (-0.2, 0, 1.1), suite((76, 146)))), large=1.45, haut=1.15, epais=0.36, assaut='mord', fete='hurle')


def quadrupede(d, q, i):
    t, cote = TAU * i / 8, d['base'][2]
    s = math.sin(t)
    if q in 'md':
        lourd = d.get('raide')
        p = quatre_pattes(i, d, 13 if lourd else 19, 0 if lourd else 42, lourd or 0)
        p['trompe'] = (0, 8 * math.sin(2 * t), 10 * s)
        p['chevre'] = (0, 6 * math.sin(2 * t + 2), 8 * s)
        poser(d, cote if q == 'm' else 40, p, z=0.022 * math.sin(2 * t))
    elif q == 'r':
        p = dict(buste=(0, 0.6 * s, 0, 1 + 0.01 * s), tete=(0, 3 * math.sin(t - 0.7), 6 * s), queue=(0, 0, 16 * s), trompe=(0, 8 * math.sin(t + 1), 8 * s), chevre=(0, 5 * math.sin(t + 2), -9 * s))
        for n in ('avG', 'avD'):
            p[n] = (0, -0.6 * s, 0)
        poser(d, cote, p)
    elif q == 'a':
        g = d['assaut']
        x = (0, -0.1, -0.17, 0.26, 0.2, 0.05)[i]
        p = dict(queue=(0, (0, 10, 16, -18, -12, 0)[i], 0), trompe=(0, (0, 10, 20, -60, -45, -10)[i], 0), chevre=(0, (0, -8, -12, 26, 18, 4)[i], 0))
        if g == 'griffe':
            # Il se dresse, puis abat ses pattes de devant
            b = (0, -26, -40, 9, 7, 2)[i]
            p.update(buste=(0, b, 0), tete=(0, (0, 12, 22, 6, 4, 0)[i], 0), avG=(0, (0, -16, -46, -40, -24, -4)[i], 0), avD=(0, (0, -30, -72, -52, -32, -6)[i], 0), avG2=(0, (0, 26, 20, 8, 4, 0)[i], 0), avD2=(0, (0, 36, 12, 6, 4, 0)[i], 0))
            x = (0, -0.02, 0.0, 0.16, 0.12, 0.03)[i]
        elif g == 'encorne':
            # Il baisse la tête, charge, et relève ses défenses
            p.update(buste=(0, (0, 5, 8, -3, -7, 0)[i], 0), tete=(0, (0, 22, 32, 14, -28, -8)[i], 0), avG=(0, (0, -8, -12, -34, -20, -4)[i], 0), avD=(0, (0, 6, 8, 26, 14, 0)[i], 0), arG=(0, (0, 12, 18, 30, 16, 4)[i], 0), arD=(0, (0, 2, 4, 34, 18, 4)[i], 0))
            x = (0, -0.12, -0.2, 0.26, 0.24, 0.06)[i]
        else:
            # Il se ramasse, bondit et mord
            p.update(buste=(0, (0, 8, 13, -14, -3, 0)[i], 0), tete=(0, (0, -10, -16, -8, 20, 4)[i], 0), avG=(0, (0, -22, -32, -58, -24, -4)[i], 0), avD=(0, (0, -14, -22, -44, -14, -2)[i], 0), avG2=(0, (0, 28, 40, 16, 4, 0)[i], 0), avD2=(0, (0, 24, 34, 12, 4, 0)[i], 0),
                     arG=(0, (0, -4, -8, 46, 20, 4)[i], 0), arD=(0, (0, -4, -8, 36, 14, 2)[i], 0))
        poser(d, cote + 12, p, x=x, z=(0, 0, 0, 0.12 if g == 'mord' else 0, 0, 0)[i])
    elif q == 'x':
        f = (0, 0, 0.25, 0.66, 1, 0.95, 1, 1)[i]
        g = (0, 0.5, 0.8, 1, 1, 1, 1, 1)[i]
        p = dict(buste=(0, 5 * g * (1 - f), 0), tete=(0, (16, -16, -8, 6, 14, 10, 14, 14)[i], -10 * f), queue=(0, -12 * f, 10 * f), trompe=(0, 20 * f, 0), chevre=(0, 24 * f, 0),
                 avG=(0, -26 * g, 0), avD=(0, -12 * g, 0), avG2=(0, 46 * g - 16 * f, 0), avD2=(0, 34 * g, 0), arG=(0, 18 * f, 0), arD=(0, 32 * f, 0), arG2=(0, -14 * f, 0), arD2=(0, -20 * f, 0))
        poser(d, cote + 8 * f, p, z=-0.05 * g * (1 - f), chute=97 * f, epais=d['epais'])
    elif d['fete'] == 'hurle':
        # Le museau au ciel
        h = (0.55, 0.85, 1, 1, 0.9, 1, 0.9, 0.7)[i]
        p = dict(buste=(0, -7 * h, 0), tete=(0, -62 * h + 3 * s, 0), queue=(0, -14, 24 * s), chevre=(0, -18 * h, 8 * s), avG=(0, 7 * h, 0), avD=(0, 7 * h, 0))
        poser(d, cote, p)
    else:
        h = abs(s)
        p = dict(buste=(0, -24 * h, 0), tete=(0, -16 * h, 0), queue=(0, -10 * h, 18 * s), trompe=(0, -70 * h - 20, 0), avG=(0, -18 * h - 16 * s, 0), avD=(0, -18 * h + 16 * s, 0), avG2=(0, 40 * h, 0), avD2=(0, 40 * h, 0))
        poser(d, cote, p)
    return d


def _faire(nom, d):
    globals()[nom] = lambda q, i: quadrupede(d, q, i)


for _nom in ('loup', 'sanglier', 'ours', 'mammouth', 'behemoth', 'chimere'):
    _faire(_nom, globals()[_nom.upper()])


# --- Ceux qui flottent, qui volent ou qui ont d'autres jambes. Ils nous regardent (−y). ---
# Bras : G est à gauche de l'image. ry > 0 lève le bras G, ry < 0 le bras D ; rz > 0 amène le bras G vers l'avant.

SPECTRE = dict(
    base=(0.05, 0, -8, 1.2), large=1.5, haut=1.2,
    os=dict(buste=('racine', (0, 0, 0.9), None), robe=('buste', (0, 0, 0.1), [0, 1]), tete=('buste', (0, 0, 1.2), suite((2, 6))),
            brasG=('buste', (-0.28, 0, 1.3), suite((7, 18))), lampe=('brasG', (-0.86, -0.6, 1.14), suite((31, 35))), brasD=('buste', (0.28, 0, 1.3), suite((19, 30)))))
LICHE = dict(
    base=(0.06, 0, -6, 1.2), large=1.5, haut=1.2,
    os=dict(buste=('racine', (0, 0, 0.1), None), robe=('buste', (0, 0, 0), suite((0, 12))), tete=('buste', (0, 0, 1.2), suite((85, 103))),
            brasG=('buste', (-0.3, 0, 1.12), suite((13, 16))), baton=('brasG', (-0.7, -0.44, 1.0), suite((22, 84))), brasD=('buste', (0.3, 0, 1.12), suite((17, 20))), feu=('brasD', (0.66, -0.52, 1.2), [21])))
GOLEM = dict(
    base=(0, 0, 10, 1.15), large=1.5, haut=1.25,
    os=dict(cuisseG=('racine', (-0.28, 0, 0.66), [1]), piedG=('cuisseG', (-0.3, 0, 0.2), [0]), cuisseD=('racine', (0.28, 0, 0.66), [3]), piedD=('cuisseD', (0.3, 0, 0.2), [2]), bassin=('racine', (0, 0, 0.7), [4]),
            buste=('racine', (0, 0, 0.8), None), tete=('buste', (0, -0.1, 1.5), suite((18, 22), 32)), brasG=('buste', (-0.7, 0, 1.45), [8, 28]), poingG=('brasG', (-0.8, -0.05, 0.92), suite((9, 12))), brasD=('buste', (0.7, 0, 1.45), [13, 29]), poingD=('brasD', (0.8, -0.05, 0.92), suite((14, 17)))))
VAMPIRE = dict(
    base=(0, 0, 6, 1.25), large=1.5, haut=1.2,
    os=dict(cuisseG=('racine', (-0.11, 0, 0.6), [0]), tibiaG=('cuisseG', (-0.13, -0.02, 0.3), [1, 2]), piedG=('tibiaG', (-0.14, 0, 0.08), [3]), cuisseD=('racine', (0.11, 0, 0.6), [4]), tibiaD=('cuisseD', (0.13, -0.02, 0.3), [5, 6]), piedD=('tibiaD', (0.14, 0, 0.08), [7]),
            buste=('racine', (0, 0, 0.6), None), cape=('buste', (0, 0.24, 1.2), [13, 14]), brasG=('buste', (-0.24, 0, 1.12), suite((17, 23))), brasD=('buste', (0.24, 0, 1.12), suite((26, 32))), tete=('buste', (0, 0, 1.25), suite((33, 45)))))
DEMON = dict(
    base=(0.05, 0, 8, 1.2), large=1.45, haut=1.15,
    os=dict(cuisseG=('racine', (-0.22, 0, 0.8), [0]), tibiaG=('cuisseG', (-0.3, -0.12, 0.5), suite((1, 4))), piedG=('tibiaG', (-0.3, 0, 0.15), [5]), cuisseD=('racine', (0.22, 0, 0.8), [6]), tibiaD=('cuisseD', (0.3, -0.12, 0.5), suite((7, 10))), piedD=('tibiaD', (0.3, 0, 0.15), [11]),
            buste=('racine', (0, 0, 0.75), None), queue=('buste', (0, 0.25, 0.75), suite((125, 154))), aileG=('buste', (-0.16, 0.14, 1.3), suite((19, 26))), aileD=('buste', (0.16, 0.14, 1.3), suite((31, 38))),
            brasD=('buste', (0.5, 0, 1.35), suite((40, 46))), brasG=('buste', (-0.5, 0, 1.35), suite((47, 50))), epee=('brasG', (-0.8, -0.44, 1.24), suite((51, 56))), tete=('buste', (0, -0.05, 1.45), suite((57, 124)))))
HARPIE = dict(
    base=(0, 0, 6, 1.15), large=1.3, haut=1.15,
    os=dict(buste=('racine', (0, 0, 0.9), None), jambeG=('buste', (-0.15, 0, 0.62), suite((0, 14))), jambeD=('buste', (0.15, 0, 0.62), suite((15, 29))), queue=('buste', (0, 0.2, 0.62), suite((30, 34))),
            aileG=('buste', (-0.24, 0.08, 1.12), suite((70, 92))), aileD=('buste', (0.24, 0.08, 1.12), suite((93, 115))), tete=('buste', (0, 0, 1.25), suite((53, 69)))))
VOUIVRE = dict(
    base=(-0.05, 0.4, 0, 1), miroir=True, large=1.3, haut=1.1,
    os=dict(buste=('racine', (0, 0, 1.4), None), cou=('buste', (0, -0.12, 1.75), suite((2, 9), (48, 51))), tete=('cou', (0, -0.34, 2.6), suite((21, 27), (36, 39))),
            aileG=('buste', (-0.28, 0.1, 1.68), suite((28, 35))), aileD=('buste', (0.28, 0.1, 1.68), suite((40, 47))), queue=('buste', (0.2, 0.1, 1.2), suite((10, 20))), pattes=('buste', (0, -0.1, 1.15), suite((52, 59)))))


def _pattes8(debuts, n, places):
    os_ = {}
    for (k, (x, y, z)), d0 in zip(enumerate(places), debuts):
        for cote, a in (('G', d0[0]), ('D', d0[1])):
            os_[f'p{k}{cote}'] = ('racine' if k else 'buste', (x * (-1 if cote == 'G' else 1), y, z), suite((a, a + n - 1)))
    return os_


ARAIGNEE = dict(base=(0, 0.15, 0, 1.1), large=1.35, haut=1.25,
                os=dict(buste=('racine', (0, 0.2, 0.6), None), abdomen=('buste', (0, 0.1, 0.65), suite((0, 4))), crocs=('buste', (0, -0.6, 0.55), [15, 16, 41, 42]),
                        **_pattes8([(17, 43), (23, 49), (29, 55), (35, 61)], 6, [(0.18, -0.4, 0.66), (0.24, -0.27, 0.66), (0.24, -0.1, 0.66), (0.18, 0.0, 0.66)])))
SCORPION = dict(base=(0, 0.15, 14, 1.1), large=1.35, haut=1.25,
                os=dict(buste=('racine', (0, 0.2, 0.4), None), queue=('buste', (0, 0.8, 0.45), suite((136, 142))), dard=('queue', (0, 1.3, 1.5), suite((143, 163))),
                        pinceG=('buste', (-0.28, -0.4, 0.5), suite((21, 47))), doigtG=('pinceG', (-0.75, -1.25, 0.5), suite((48, 70))), pinceD=('buste', (0.28, -0.4, 0.5), suite((86, 112))), doigtD=('pinceD', (0.75, -1.25, 0.5), suite((113, 135))),
                        **{k: ('racine', *v[1:]) for k, v in _pattes8([(9, 74), (12, 77), (15, 80), (18, 83)], 3, [(0.25, 0.05, 0.5), (0.3, 0.25, 0.5), (0.26, 0.45, 0.5), (0.2, 0.6, 0.5)]).items()}))


def spectre(q, i):
    d, t = SPECTRE, TAU * i / 8
    s, c = math.sin(t), math.cos(t)
    vol = 0.12 + 0.05 * s
    if q in 'mdr':
        vite = 1 if q != 'r' else 0.35
        p = dict(buste=(12 * vite, 5 * s * vite, 3 * c), robe=(10 * vite + 4 * c, 0, 0), tete=(-8 * vite + 3 * s, 0, 7 * c * (1.3 - vite)), brasG=(-14 * vite + 5 * s, 0, 0), brasD=(-10 * vite - 6 * s, 0, 0), lampe=(10 * c, 8 * s, 0))
        poser(d, {'m': 38, 'd': 140, 'r': -8}[q], p, z=vol)
    elif q == 'a':
        p = dict(buste=((0, -12, -16, 24, 18, 5)[i], 0, (0, 10, 14, -18, -12, -2)[i]), tete=((0, 6, 8, -14, -10, 0)[i], 0, 0), robe=((0, 8, 12, 24, 16, 4)[i], 0, 0), brasD=((0, -50, -85, -46, -30, -8)[i], (0, -20, -30, 0, 0, 0)[i], (0, 0, 0, -34, -24, -6)[i]), brasG=((0, -14, -24, 18, 12, 4)[i], 0, 0), lampe=((0, 12, 20, -30, -16, 0)[i], 0, 0))
        poser(d, 44, p, x=(0, -0.08, -0.14, 0.24, 0.18, 0.04)[i], z=(0.12, 0.18, 0.22, 0.08, 0.1, 0.12)[i])
    elif q == 'x':
        # L'âme s'en va : il ne reste qu'un drap par terre
        f = (0, 0, 0.25, 0.55, 0.85, 1, 1, 1)[i]
        g = (0, 1, 0.8, 0.4, 0, 0, 0, 0)[i]
        p = dict(buste=(-16 * g, 0, 0, (1 + 0.16 * f, 1 + 0.16 * f, 1 - 0.8 * f), (0, 0, -0.72 * f)), robe=(0, 0, 0), tete=(-24 * g + 30 * f, 0, 20 * f, 1, (0, -0.2 * f, -0.2 * f)), brasG=(-40 * g, 30 * g, 0), brasD=(-40 * g, -30 * g, 0))
        poser(d, 20, p, z=0.12 * (1 - f) + 0.1 * g)
    else:
        p = dict(buste=(-8, 6 * s, 20 * s), tete=(-12, 0, 0), robe=(6 * c, 0, 0), brasG=(-50 + 10 * c, 20, 0), brasD=(-80 - 10 * c, -20, 0), lampe=(0, 22 * s, 0))
        poser(d, 0, p, z=0.18 + 0.14 * abs(s))


def liche(q, i):
    d, t = LICHE, TAU * i / 8
    s, c = math.sin(t), math.cos(t)
    feu = 1 + 0.14 * math.sin(2 * t)
    if q in 'mdr':
        vite = 1 if q != 'r' else 0.3
        p = dict(buste=(8 * vite, 3 * s * vite, 0), robe=(5 * vite + 3 * c * vite, 0, 0), tete=(-6 * vite + 2 * s, 0, 8 * c * (1.2 - vite)), brasG=(-8 * vite + 3 * s, 0, 0), brasD=(-6 * s, 0, 0), feu=(0, 0, 0, feu))
        poser(d, {'m': 40, 'd': 140, 'r': -6}[q], p, z=(0.07 + 0.04 * s) * vite)
    elif q == 'a':
        p = dict(buste=((0, -7, -11, 14, 10, 3)[i], 0, (0, -12, -18, 12, 8, 2)[i]), tete=((0, 4, 6, -8, -5, 0)[i], 0, 0), brasG=((0, -18, -28, -22, -14, -4)[i], 0, 0, 1, (0, 0, (0, 0.1, 0.18, 0.08, 0.04, 0)[i])), baton=((0, -6, -12, 58, 48, 12)[i], (0, 0, 0, -8, -6, 0)[i], 0),
                 brasD=((0, -34, -62, -36, -22, -6)[i], 0, 0), feu=(0, 0, 0, (1, 1.4, 1.9, 2.3, 1.3, 0.8)[i]))
        poser(d, 46, p, x=(0, -0.03, -0.05, 0.08, 0.06, 0.02)[i], z=(0, 0.05, 0.08, 0.02, 0, 0)[i])
    elif q == 'x':
        # Sa robe s'affaisse, vide ; le crâne roule
        f = (0, 0, 0.25, 0.6, 1, 1, 1, 1)[i]
        g = (0, 0, 0, 0.3, 0.6, 0.85, 1, 1)[i]
        b = (0, -12, -8, 0, 0, 0, 0, 0)[i]
        p = dict(buste=(b, 0, 0), robe=(0, 0, 0, (1 + 0.2 * f, 1 + 0.2 * f, 1 - 0.82 * f)), tete=(-20 * (i in (1, 2)) + 10 * g, 60 * g, 0, 1, (0.5 * g, -0.45 * g, -0.98 * f + 0.1 * math.sin(math.pi * g))),
                 brasG=(-50 * f, 10 * f, 0, 1, (-0.05 * f, -0.1 * f, -0.94 * f)), baton=(50 * f, -82 * f, 0), brasD=(-50 * f, -10 * f, 0, 1, (0.05 * f, 0.05 * f, -0.94 * f)), feu=(0, 0, 0, max(0.02, 1 - 1.3 * f)))
        poser(d, 14, p)
    else:
        h = abs(s)
        p = dict(buste=(-6, 5 * s, 0), tete=(-16, 4 * s, 0), brasG=(-20 * h, 0, 0, 1, (0, 0, 0.14 + 0.16 * h)), brasD=(-86 - 16 * h, 0, 0), feu=(0, 0, 0, 1.2 + 0.7 * h))
        poser(d, -4, p, z=0.12 + 0.12 * h)


def golem(q, i):
    d, t = GOLEM, TAU * i / 8
    s, c = math.sin(t), math.cos(t)
    if q in 'md':
        p = marche_deux_jambes(t, 20, 0, 6, 7)
        p.update(tete=(-4, -5 * s, 4 * c), brasG=(18 * c, 0, 0), brasD=(-18 * c, 0, 0))
        poser(d, 40 if q == 'm' else 142, p, z=0.05 * abs(s) - 0.02)
    elif q == 'r':
        poser(d, 10, dict(buste=(1.5 * s, 0, 0, 1 + 0.01 * s), tete=(0, 0, 11 * s), brasG=(-3 * s, 2, 0), brasD=(-3 * s, -2, 0)))
    elif q == 'a':
        # Les deux poings levés, puis il écrase
        b = (0, -95, -150, -52, -44, -12)[i]
        p = dict(buste=((0, -10, -16, 30, 26, 8)[i], 0, 0), tete=((0, 6, 8, -20, -16, -4)[i], 0, 0), brasG=(b, 0, (0, 8, 12, 14, 10, 2)[i]), brasD=(b, 0, (0, -8, -12, -14, -10, -2)[i]), poingG=((0, -20, -24, -14, -10, 0)[i], 0, 0), poingD=((0, -20, -24, -14, -10, 0)[i], 0, 0),
                 cuisseG=((0, 8, 12, 18, 14, 4)[i], 0, 0), cuisseD=((0, -8, -12, -24, -20, -4)[i], 0, 0), piedG=((0, -8, -12, -18, -14, -4)[i], 0, 0), piedD=((0, 8, 12, 24, 20, 4)[i], 0, 0))
        poser(d, 48, p, x=(0, -0.03, -0.05, 0.06, 0.05, 0.02)[i], z=-0.03 * (i in (3, 4)))
    elif q == 'x':
        # La magie le quitte : il s'écroule en tas de pierres
        f = (0, 0, 0.2, 0.6, 1, 1, 1, 1)[i]
        g = (0, 0.5, 1, 0.5, 0, 0, 0, 0)[i]
        r_ = 0.05 * (i == 5)
        p = dict(buste=(-10 * g - 24 * f, 14 * f, 12 * f, 1, (0, 0.05 * f, -0.66 * f + r_)), tete=(-14 * g - 30 * f, 46 * f, 0, 1, (0.42 * f, -0.62 * f, -0.68 * f + r_)), brasG=(-20 * g - 40 * f, 34 * f, 0, 1, (-0.2 * f, -0.1 * f, -0.25 * f)), brasD=(-20 * g - 60 * f, -40 * f, 0, 1, (0.2 * f, -0.12 * f, -0.2 * f)),
                 poingG=(-30 * f, 20 * f, 0), poingD=(-20 * f, -30 * f, 0), bassin=(20 * f, 0, 0, 1, (0, 0.1 * f, -0.4 * f)), cuisseG=(-50 * f, 30 * f, 0, 1, (-0.12 * f, 0, -0.34 * f)), cuisseD=(-40 * f, -40 * f, 0, 1, (0.14 * f, 0, -0.34 * f)))
        poser(d, 20, p)
    else:
        h = abs(s)
        p = dict(buste=(-4, 7 * s, 0), tete=(-10, 0, 0), brasG=(-150 * h - 14, 0, 0), brasD=(-150 * (1 - h) - 14, 0, 0), cuisseG=(-22 * max(0, s), 0, 0), cuisseD=(-22 * max(0, -s), 0, 0))
        poser(d, 6, p, z=0.05 * h)


def vampire(q, i):
    d, t = VAMPIRE, TAU * i / 8
    s, c = math.sin(t), math.cos(t)
    if q in 'md':
        p = marche_deux_jambes(t, 26, 40, 7, 2)
        p.update(tete=(-5, 0, 4 * c), cape=(8 + 5 * math.sin(2 * t), 0, 4 * s), brasG=(4 * s, 0, 24), brasD=(-4 * s, 0, -24))
        p['cape'] = (*p['cape'], (0.86, 1, 1))
        poser(d, 38 if q == 'm' else 140, p, z=0.03 * math.cos(2 * t) - 0.01)
    elif q == 'r':
        poser(d, 6, dict(buste=(1.2 * s, 0, 0), tete=(2 * s, 0, 9 * s), cape=(2 * c, 0, 0, (1 + 0.03 * s, 1, 1)), brasG=(0, 4 * s, 0), brasD=(0, -4 * s, 0)))
    elif q == 'a':
        # La cape s'ouvre, et il frappe des deux griffes
        p = dict(buste=((0, -8, -14, 20, 14, 4)[i], 0, (0, 12, 18, -16, -10, -2)[i]), tete=((0, 4, 8, -14, -8, 0)[i], 0, 0), cape=((0, 6, 10, 26, 18, 4)[i], 0, 0, ((1, 1, 1), (1.05, 1, 1), (1.12, 1, 1.03), (0.9, 1, 1.02), (0.94, 1, 1), (1, 1, 1))[i]),
                 brasG=((0, -20, -30, 0, 0, 0)[i], (0, 34, 56, 4, -6, 0)[i], (0, -6, -10, 62, 50, 12)[i]), brasD=((0, -20, -30, 0, 0, 0)[i], (0, -34, -56, -4, 6, 0)[i], (0, 6, 10, -62, -50, -12)[i]), cuisseG=((0, 8, 14, 22, 16, 4)[i], 0, 0), cuisseD=((0, -8, -14, -30, -20, -4)[i], 0, 0), tibiaD=((0, 0, 0, 16, 10, 0)[i], 0, 0))
        poser(d, 46, p, x=(0, -0.08, -0.13, 0.22, 0.17, 0.04)[i], z=(0, 0, 0.02, 0.04, 0, 0)[i])
    elif q == 'x':
        f = (0, 0, 0.25, 0.66, 1, 0.95, 1, 1)[i]
        p = dict(buste=((18, -12, -6, 0, 0, 0, 0, 0)[i], 0, 0), tete=((20, -16, -4, 8, -4, 4, 0, 0)[i], 0, -40 * f), cape=(-8 * f, 0, 0), brasG=(-20 * (1 - f), 10 * f, 0), brasD=(-20 * (1 - f), -50 * f, 0), cuisseG=(-14 * (i in (1, 2, 3)), 0, 0), cuisseD=(-34 * f, 0, 0), tibiaD=(44 * f, 0, 0))
        poser(d, (30, 36, 50, 62, 70, 70, 70, 70)[i], p, x=0.34 * f, chute=86 * f, epais=0.2)
    else:
        h = abs(s)
        p = dict(buste=(-10, 4 * s, 0), tete=(-18 - 4 * h, 0, 6 * s), cape=(4, 0, 0, (1.04 + 0.1 * h, 1, 1)), brasG=(0, 26 + 24 * h, 0), brasD=(0, -26 - 24 * h, 0))
        poser(d, 2, p, z=0.05 * h)


def demon(q, i):
    d, t = DEMON, TAU * i / 8
    s, c = math.sin(t), math.cos(t)
    bat = lambda a, av=0: dict(aileG=(0, a, av), aileD=(0, -a, -av))
    if q in 'md':
        p = marche_deux_jambes(t, 22, 30, 8, 5)
        p.update(tete=(-6, 0, 5 * c), brasG=(14 * c, 0, 0), brasD=(-16 * c, 0, 0), queue=(0, 0, 14 * s), epee=(-6 * c, 0, 0), **bat(5 * math.sin(2 * t), -22))
        poser(d, 38 if q == 'm' else 140, p, z=0.04 * abs(s) - 0.015)
    elif q == 'r':
        poser(d, 8, dict(buste=(1.5 * s, 0, 0, 1 + 0.01 * s), tete=(2 * s, 0, 8 * s), queue=(0, 0, 16 * s), brasD=(-4 * s, 0, 0), brasG=(-2 * s, 0, 0), **bat(5 * s)))
    elif q == 'a':
        p = dict(buste=((0, -10, -16, 24, 18, 5)[i], 0, (0, -16, -26, 24, 18, 4)[i]), tete=((0, 6, 8, -16, -12, -2)[i], 0, (0, 12, 20, -18, -12, 0)[i]), brasG=((0, -50, -80, -30, -22, -6)[i], 0, (0, 0, 0, 26, 20, 4)[i]), epee=((0, -14, -24, 84, 76, 18)[i], 0, 0), brasD=((0, 12, 20, -30, -20, -4)[i], 0, 0), queue=(0, 0, (0, 14, 20, -18, -10, 0)[i]),
                 cuisseG=((0, 8, 12, 18, 14, 4)[i], 0, 0), cuisseD=((0, -8, -12, -26, -20, -4)[i], 0, 0), tibiaD=((0, 0, 0, 14, 10, 0)[i], 0, 0), **bat((0, 16, 24, -18, -10, 0)[i]))
        poser(d, 46, p, x=(0, -0.05, -0.08, 0.1, 0.08, 0.02)[i])
    elif q == 'x':
        f = (0, 0, 0.25, 0.66, 1, 0.95, 1, 1)[i]
        p = dict(buste=((18, -12, -6, 0, 0, 0, 0, 0)[i], 0, 0), tete=((20, -14, -4, 8, -4, 4, 0, 0)[i], 0, -38 * f), brasG=(-16 * (1 - f), 30 * f, 0), epee=(0, -70 * f, 0), brasD=(-20 * (1 - f), -36 * f, 0), queue=(30 * f, 0, 0), cuisseG=(-12 * (i in (1, 2, 3)), 0, 0), cuisseD=(-34 * f, 0, 0), tibiaD=(36 * f, 0, 0), **bat((0, 20, 10, 0, -12, -12, -12, -12)[i]))
        poser(d, (30, 36, 48, 60, 66, 66, 66, 66)[i], p, x=0.4 * f, chute=84 * f, epais=0.4)
    else:
        h = abs(s)
        p = dict(buste=(-8, 5 * s, 0), tete=(-18, 0, 0), brasG=(-50 - 20 * h, 0, 0), brasD=(-130 - 16 * h, 0, 0), queue=(0, 0, 20 * s), **bat(10 + 14 * h))
        poser(d, 4, p, z=0.08 * h)


def harpie(q, i):
    d, t = HARPIE, TAU * i / 8
    s, c = math.sin(t), math.cos(t)
    bat = lambda a, av=0: dict(aileG=(0, a, av), aileD=(0, -a, -av))
    if q in 'md':
        p = dict(buste=(24, 0, 0), tete=(-20, 0, 0), queue=(8 * c, 0, 0), jambeG=(26 + 5 * s, 0, 0), jambeD=(34 + 5 * s, 0, 0), **bat(-14 + 34 * s, 8 * c))
        poser(d, 34 if q == 'm' else 142, p, z=0.34 - 0.08 * c)
    elif q == 'r':
        poser(d, 6, dict(buste=(1.5 * s, 0, 0), tete=(2 * s, 9 * math.sin(t + 1), 10 * s), queue=(4 * s, 0, 0), **bat(-4 + 5 * s)))
    elif q == 'a':
        # Elle s'élève, puis fond, serres en avant
        p = dict(buste=((0, 10, 16, -26, -16, -2)[i], 0, 0), tete=((0, -8, -12, 20, 12, 0)[i], 0, 0), jambeG=((0, 14, 20, -52, -40, -6)[i], 0, 0), jambeD=((0, 14, 20, -66, -50, -8)[i], 0, 0), queue=((0, 0, 0, 24, 12, 0)[i], 0, 0), **bat((0, 26, 34, -30, 6, 4)[i], (0, 0, 0, 20, 8, 0)[i]))
        poser(d, 44, p, x=(0, -0.14, -0.2, 0.26, 0.2, 0.05)[i], z=(0, 0.25, 0.42, 0.2, 0.14, 0.03)[i])
    elif q == 'x':
        f = (0, 0, 0.25, 0.66, 1, 0.95, 1, 1)[i]
        p = dict(buste=((16, -12, -6, 0, 0, 0, 0, 0)[i], 0, 0), tete=((18, -14, -4, 8, -6, 4, 0, 0)[i], 0, -40 * f), jambeG=(-20 * f, 0, 0), jambeD=(-44 * f, 0, 0), **bat((0, 30, 20, 4, -16, -12, -16, -16)[i], -6 * f))
        poser(d, (24, 30, 42, 54, 60, 60, 60, 60)[i], p, x=0.5 * min(1, 1.6 * f), z=0.3 * (i == 1) + 0.15 * (i == 2), chute=84 * f, epais=0.3)
    else:
        p = dict(buste=(-8, 0, 0), tete=(-20 + 6 * c, 8 * s, 0), queue=(-8, 0, 0), jambeG=(10, 0, 0), jambeD=(10, 0, 0), **bat(-4 + 32 * s))
        poser(d, 4, p, z=0.2 - 0.14 * c)


def vouivre(q, i):
    d, t = VOUIVRE, TAU * i / 8
    s, c = math.sin(t), math.cos(t)
    bat = lambda a, av=0: dict(aileG=(0, a, av), aileD=(0, -a, -av))
    if q in 'mdr':
        vite = 1 if q != 'r' else 0.6
        p = dict(buste=(10 * vite, 0, 0), cou=(-4 + 4 * c * vite, 0, 4 * s), tete=(2 * s, 0, 5 * s), queue=(6 * c, 5 * s, 8 * s), pattes=(10 * vite + 5 * s, 0, 0), **bat(-8 + 24 * s * vite, 6 * c))
        poser(d, {'m': 22, 'd': 140, 'r': 0}[q], p, z=-0.1 * c * vite)
    elif q == 'a':
        # Le cou se ramasse, puis la gueule part en avant
        p = dict(buste=((0, -10, -16, 20, 12, 3)[i], 0, 0), cou=((0, -18, -30, 46, 36, 8)[i], 0, 0), tete=((0, 14, 24, -24, -16, -4)[i], 0, 0), queue=((0, -8, -14, 18, 10, 0)[i], 0, 0), pattes=((0, 10, 14, -30, -20, 0)[i], 0, 0), **bat((0, 20, 28, -24, -8, 2)[i]))
        poser(d, 30, p, x=(0, -0.1, -0.16, 0.24, 0.18, 0.04)[i], z=(0, 0.1, 0.16, -0.16, -0.1, 0)[i])
    elif q == 'x':
        # Les ailes la lâchent, elle s'écrase
        f = (0, 0, 0.2, 0.55, 1, 0.94, 1, 1)[i]
        p = dict(buste=((0, -20, -14, 0, 8, 8, 8, 8)[i], 16 * f, 0), cou=((0, -20, -24, 10, 62, 54, 62, 62)[i], 0, 26 * f), tete=((0, -10, 0, 0, -34, -28, -34, -34)[i], 0, 0), queue=(-56 * f, 0, 0), pattes=(50 * f, 0, 0), **bat((0, 30, 44, 30, -40, -32, -40, -40)[i], -10 * f))
        poser(d, 14, p, z=-0.84 * f)
    else:
        p = dict(buste=(-10, 0, 0), cou=(-16 + 4 * c, 0, 0), tete=(-26, 0, 8 * s), queue=(0, 10 * s, 12 * s), pattes=(10, 0, 0), **bat(-4 + 32 * s))
        poser(d, 2, p, z=0.06 - 0.16 * c)


def _marche8(t, a=15, l=16):
    p = {}
    for k in range(4):
        for cote, e in (('G', 1), ('D', -1)):
            f = t + math.pi * ((k + (cote == 'D')) % 2)
            p[f'p{k}{cote}'] = (0, e * l * max(0, math.sin(f)), -e * a * math.cos(f))
    return p


def _pattes_toutes(l, a=0):
    return {f'p{k}{cote}': (0, e * l, e * a) for k in range(4) for cote, e in (('G', 1), ('D', -1))}


def araignee(q, i):
    d, t = ARAIGNEE, TAU * i / 8
    s, c = math.sin(t), math.cos(t)
    if q in 'md':
        p = _marche8(t)
        p.update(buste=(1.5 * math.sin(2 * t), 2 * s, 0), abdomen=(4 * math.sin(2 * t + 1), 0, 4 * s), crocs=(6 * s, 0, 0))
        poser(d, 48 if q == 'm' else 138, p, z=0.02 * math.sin(2 * t))
    elif q == 'r':
        p = dict(buste=(0, 0, 0, 1, (0, 0, 0.02 * s)), abdomen=(3 * s, 0, 0, 1 + 0.015 * s), crocs=(8 * math.sin(2 * t), 0, 0), p0G=(-6 * max(0, s), 8 * max(0, s), 0), p0D=(-6 * max(0, -s), -8 * max(0, -s), 0))
        poser(d, 8, p)
    elif q == 'a':
        b = (0, -18, -27, 12, 8, 2)[i]
        l = (0, 20, 30, 2, 0, 0)[i]
        p = dict(buste=(b, 0, 0), abdomen=((0, 12, 18, -4, 0, 0)[i], 0, 0), crocs=((0, -20, -34, 20, 12, 0)[i], 0, 0), p0G=((0, -24, -36, 6, 4, 0)[i], l, (0, 0, 0, 16, 10, 0)[i]), p0D=((0, -24, -36, 6, 4, 0)[i], -l, (0, 0, 0, -16, -10, 0)[i]))
        poser(d, 50, p, x=(0, -0.12, -0.18, 0.26, 0.2, 0.05)[i], z=(0, 0, 0, 0.05, 0, 0)[i])
    elif q == 'x':
        # Sur le dos, les pattes repliées
        f = (0, 0, 0.25, 0.65, 1, 0.97, 1, 1)[i]
        g = (0, 0, 0, 0.3, 0.6, 0.85, 1, 1)[i]
        p = _pattes_toutes(8 * (i in (1, 2)) - 34 * g, 10 * g)
        p.update(buste=(-14 * (i == 1), 0, 0), crocs=(20 * g, 0, 0))
        poser(d, 40, p, z=1.3 * f, chute=172 * f, epais=0.5)
    else:
        h = abs(s)
        p = dict(buste=(-14 * h, 0, 8 * s), abdomen=(8 * h, 0, 10 * s), p0G=(-20, 18 + 22 * h, 0), p0D=(-20, -18 - 22 * h, 0))
        poser(d, 6, p, z=0.04 * h)


def scorpion(q, i):
    d, t = SCORPION, TAU * i / 8
    s, c = math.sin(t), math.cos(t)
    pinces = lambda rz, o, rx=0: dict(pinceG=(rx, 0, rz), pinceD=(rx, 0, -rz), doigtG=(0, 0, o), doigtD=(0, 0, -o))
    if q in 'md':
        p = _marche8(t)
        p.update(buste=(0, 1.5 * s, 2 * c), queue=(3 * math.sin(2 * t), 5 * s, 0), dard=(4 * math.sin(2 * t + 1), 0, 0), **pinces(5 * s, 4 + 4 * s, -4))
        poser(d, 48 if q == "m" else 132, p, x=-0.35, z=0.02 * math.sin(2 * t))
    elif q == 'r':
        poser(d, 14, dict(queue=(3 * s, 5 * c, 0), dard=(5 * s, 0, 0), **pinces(3 * s, 5 + 6 * s)))
    elif q == 'a':
        # Les pinces s'ouvrent, le dard part par-dessus la tête
        p = dict(buste=((0, -4, -7, 8, 6, 2)[i], 0, 0), queue=((0, -14, -22, 44, 36, 8)[i], 0, 0), dard=((0, -12, -18, 34, 26, 6)[i], 0, 0), **pinces((0, -10, -16, 10, 8, 2)[i], (0, 14, 22, 0, 0, 0)[i], (0, -10, -14, 0, 0, 0)[i]))
        poser(d, 48, p, x=(0, -0.1, -0.15, 0.2, 0.16, 0.04)[i])
    elif q == 'x':
        f = (0, 0.1, 0.3, 0.7, 1, 1, 1, 1)[i]
        g = (0, 0, 0.1, 0.35, 0.75, 1, 0.94, 1)[i]
        p = _pattes_toutes(30 * f, 0)
        p.update(buste=(-10 * (i == 1), 5 * f, 0), queue=(-30 * g - 10 * (i == 1), 78 * g, 0), dard=(-24 * g, 0, 0), **pinces(-14 * f, 16 * f, 6 * f))
        poser(d, 40, p, x=-0.2 * f, z=-0.25 * f)
    else:
        h = abs(s)
        p = dict(buste=(-6 * h, 0, 6 * s), queue=(6 * s, 10 * s, 0), dard=(8 * c, 0, 0), **pinces(-8 * h, 6 + 16 * h, -16 - 18 * h))
        poser(d, 10, p, z=0.03 * h)


if __name__ == '__main__':
    import traceback

    pixels, ech = int(os.environ.get('PIXELS', 448)), int(os.environ.get('ECH', 10))
    for mot in sys.argv[sys.argv.index('--') + 1 :]:
        vider()
        try:
            nom, im = mot.split('@')
            c = getattr(B, nom)()
            globals()[nom](im[0], int(im[1:]))
            d = globals()[nom.upper()]
            n = pixels
            if im[0] in 'axv':  # un cadre plus large, à la même échelle
                l = d['large']
                # La pose du sol ne bouge pas : même échelle, centre plus haut
                c = dict(c, taille=c['taille'] * l, unites=c['unites'] * l, centre_z=c['centre_z'] * d['haut'])
                n = round(pixels * l)
            rendre(os.path.abspath(os.path.join(M.SORTIE, 'carte', f'b_{nom}_{im}.png')), pixels=n, echantillons=ech, ombre_legere=True, **c)
        except Exception:
            traceback.print_exc()
