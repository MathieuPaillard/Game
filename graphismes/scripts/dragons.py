"""Le dragon du joueur : quatre natures (Braise, Givre, Orage, Écaille), et cinq âges (1 dragonnet, 2 jeune, 3 adulte, 4 grand, 5 ancien).

  python scripts/dragons.py braise3 givre5@b4     (Python avec bpy ; PIXELS, ECH)
  python scripts/dragons.py tout braise3          : toutes ses images (sauf celles déjà rendues)
  python scripts/dragons.py exporter [braise3…]   : l'image fixe (320) et les films, dans src/ui/images/dragons

@r0 à @r7 : au repos ; @m, @d : en route, de face et de dos (les deux premiers âges marchent, les autres volent) ; @a0 à @a5 : il mord,
vers la droite ; @b0 à @b7 : il crache ; @x0 à @x7 : il tombe ; @v0 à @v7 : il a gagné.
Chaque dragon remplit le même cadre : c'est le jeu qui donne sa taille, selon son niveau.
"""
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boss import autour, bouge, scene  # noqa: E402
from bandes import *  # noqa: E402,F403
from bandes import K, M, R, TAU, cadre, ivoire, noir  # noqa: E402

DOSSIER = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'ui', 'images', 'dragons')

# (sombre, clair) des écailles, du ventre, de la peau des ailes, du sombre, des cornes ; et ce qui luit, avec sa force.
TEINTES = dict(
    braise=dict(ec=('#8e2318', '#cc4a2a'), ve=('#d9903c', '#f4c46c'), pe=('#b8431f', '#f07a30'), fo=('#43140f', '#6d2416'), co=('#3a2420', '#5e4038'), lu=('#ff7a1a', '#ffd060', 1.5)),
    givre=dict(ec=('#4a80b4', '#86c0e2'), ve=('#cfe2ee', '#f6fcff'), pe=('#74b0d8', '#bce4f6'), fo=('#284a7c', '#4270a6'), co=('#9cdcf6', '#e6fbff'), lu=('#58d4ff', '#c8f8ff', 1.2)),
    orage=dict(ec=('#332c66', '#574da6'), ve=('#8f86c4', '#c0b9e8'), pe=('#54429c', '#8a72dc'), fo=('#1b1738', '#322b62'), co=('#d4ca92', '#f4ecc0'), lu=('#ffdc2a', '#fff49a', 1.5)),
    ecaille=dict(ec=('#3a5f34', '#668f4c'), ve=('#a8925c', '#d2be86'), pe=('#8a6c34', '#bc9a50'), fo=('#26401f', '#435f30'), co=('#857f72', '#b6b0a0'), lu=('#a4f03c', '#e4ff9a', 1.3)),
)
# tete, cou, ailes, queue, pattes, corps : leur taille ; e : l'échelle qui remplit le cadre.
AGES = {
    1: dict(tete=1.78, cou=0.34, aile=0.42, queue=0.5, patte=0.36, corps=0.8, ouvre=0.3, e=1.55),
    2: dict(tete=1.24, cou=0.76, aile=0.72, queue=0.8, patte=0.72, corps=0.82, ouvre=0.36, e=1.26),
    3: dict(tete=1.08, cou=1.0, aile=0.95, queue=1.0, patte=0.8, corps=1.0, ouvre=0.45, e=1.06),
    4: dict(tete=1.08, cou=1.16, aile=1.1, queue=1.1, patte=0.84, corps=1.2, ouvre=0.62, e=0.97),
    5: dict(tete=1.16, cou=1.3, aile=1.24, queue=1.2, patte=0.84, corps=1.38, ouvre=0.8, e=0.88),
}


def gestes(q, i, age):
    """Où en est le geste : s et c, le souffle du repos ; coup, de -1 (l'élan) à 1 ; feu, la force du cône ; chute et joie, de 0 à 1."""
    t = TAU * i / 8
    vol = q in ('m', 'd') and age >= 3
    g = dict(s=0.0, c=1.0, t=t, coup=0.0, feu=0.0, gorge=0.0, chute=0.0, joie=0.0, marche=q in ('m', 'd') and not vol, vol=vol, dos=q == 'd', i=i)
    if q in ('r', 'm', 'd', 'v'):
        g.update(s=math.sin(t), c=math.cos(t))
    if q == 'a':
        g.update(coup=(0, -0.6, -1, 1, 0.7, 0.25)[i])
    elif q == 'b':
        g.update(coup=(0, -0.55, -0.9, 0.3, 0.42, 0.36, 0.4, 0.15)[i], feu=(0, 0, 0, 0.55, 1, 0.95, 1, 0.3)[i], gorge=(0.1, 0.6, 1, 1, 0.9, 0.8, 0.6, 0.2)[i])
    elif q == 'x':
        g.update(chute=(0, 0.08, 0.28, 0.62, 0.92, 1, 1, 1)[i])
    elif q == 'v':
        g.update(joie=0.72 + 0.28 * math.sin(t))
    return g


def corde(k, pts, rayons, mat, pas=5, n=16):
    """Un corps d'une pièce : une courbe douce par ces points, dont le rayon suit `rayons`. Renvoie ses points et ses rayons."""
    fin = (len(pts) - 1) * pas
    r = []
    for i in range(fin + 1):
        u = i / pas
        a = min(int(u), len(pts) - 2)
        v = u - a
        v = v * v * (3 - 2 * v)
        r.append(rayons[a] + (rayons[a + 1] - rayons[a]) * v)
    return [Vector(p) for p in k.courbe(pts, r, mat, pas, n)], r


def dos_de(pts, i):
    """Vers où est le dos, en ce point de l'échine (qui va de la queue à la tête)."""
    t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
    return Vector((-t.z, 0, t.x)).normalized() if abs(t.y) < 0.98 else Vector((0, 0, 1))


def cristal(k, a, b, r, mat):
    """Un éclat de glace : une pointe à cinq pans."""
    a, b = Vector(a), Vector(b)
    m = a.lerp(b, 0.28)
    k.baton(a, m, r * 0.65, r, mat, 5)
    k.baton(m, b, r, r * 0.04, mat, 5)


def eclair(k, pts, r, mat):
    for a, b in zip(pts, pts[1:]):
        k.baton(a, b, r, r * 0.8, mat, 6)
    k.baton(pts[-1], Vector(pts[-1]) + (Vector(pts[-1]) - Vector(pts[-2])) * 0.5, r * 0.8, 0.004, mat, 6)


def cone(k, nature, lu, g, long, gros=1.0):
    """Ce qu'il crache, depuis la gueule, vers l'avant (x)."""
    f, n = g['feu'], g['i']
    rng = hasard(40 + n)
    if f <= 0:
        return
    L = long * (0.35 + 0.65 * f)
    if nature == 'orage':
        for j in range(5):
            y, z, q = 0.0, 0.0, [(0.0, 0.0, 0.0)]
            a, b = gros * 0.34 * (rng.random() - 0.5) * 2, gros * 0.3 * (j - 2) / 2
            for i in range(1, 7):
                u = i / 6
                q.append((L * u, a * L * u * 0.5 + 0.2 * gros * (rng.random() - 0.5), b * L * u * 0.9 + 0.3 * gros * (rng.random() - 0.5)))
            eclair(k, q, gros * (0.05 if j % 2 else 0.075), lu)
            i = 2 + int(rng.random() * 3)
            eclair(k, [q[i], *(tuple(Vector(q[i]) + Vector((a_, -0.2, a_ * 2 * (rng.random() - 0.5))) * gros) for a_ in (0.3, 0.5))], 0.035 * gros, lu)
        k.boule((0.12, 0, 0), gros * (0.17 * f + 0.04), lu, 0.3, n)
        k.boule((L, 0, 0), 0.2 * f * gros, lu, 0.5, n)
        return
    clair = matiere('coeur_' + nature, *dict(braise=('#ffd65a', '#fff4b8'), givre=('#dff8ff', '#ffffff'), ecaille=('#e6ff8a', '#fbffd8'))[nature], 3, lueur=1.6)
    vif = matiere('bord_' + nature, *dict(braise=('#e8380e', '#ff7420'), givre=('#4cb4ea', '#9ce4ff'), ecaille=('#4f9c1c', '#8ed43a'))[nature], 2.5, lueur=1.0)
    for i in range(11):
        u = (i + 0.5 + 0.4 * (n % 2)) / 11
        r = gros * (0.1 + 0.44 * u ** 0.85) * (1 - 0.55 * max(0, u - 0.78) / 0.22) * (0.55 + 0.45 * f)
        o = 0.12 * u * math.sin(2.4 * i + 1.7 * n)
        mat = vif if u > 0.62 else lu
        k.boule((L * u, 0.1 * u * math.cos(1.9 * i + n), o + 0.1 * u), (r * 1.25, r, r), mat, 0.35, i + n)
        if u < 0.72:
            k.boule((L * u, -r * 0.62, o + 0.1 * u), (r * 0.95, r * 0.55, r * 0.6), clair, 0.2, i)
    for i in range(12):
        a, u = TAU * (i / 12 + 0.13 * n), 0.45 + 0.5 * rng.random()
        r = 0.42 * u * gros
        q, d = Vector((L * u, r * math.cos(a) * 0.8, r * math.sin(a) + 0.08)), Vector((0.42, 0.24 * math.cos(a), 0.26 * math.sin(a) + 0.05)) * gros
        if nature == 'givre':
            cristal(k, q, q + d * (0.8 + 0.5 * rng.random()), 0.075, clair if i % 2 else lu)
        elif nature == 'ecaille' and i % 2:
            k.roc(tuple(q + d * 0.7), (0.1, 0.09, 0.09), matiere('pierreD', '#5c584c', '#8e8876', 3), i)
        else:
            k.baton(q, q + d * (0.9 + 0.5 * rng.random()), 0.13 * u + 0.03, 0.005, vif if i % 3 else lu, 7)


def cornes(t, nature, age, co, lu):
    """Ses cornes : deux de plus à chaque âge, et leur forme dit sa nature."""
    n = (0.2, 0.46, 0.8, 1.12, 1.45)[age - 1]
    for s in (-1, 1):
        a = Vector((-0.12, 0.13 * s, 0.17))
        if nature == 'braise':
            t.courbe([a, a + Vector((-0.24, 0.1 * s, 0.14)) * n, a + Vector((-0.56, 0.16 * s, 0.16)) * n, a + Vector((-0.86, 0.12 * s, 0.36)) * n], (0.085, 0.008), co, 4, 9)
            if age >= 4:
                t.courbe([(-0.2, 0.19 * s, 0.02), (-0.44, 0.3 * s, 0.0), (-0.66, 0.34 * s, 0.14)], (0.06, 0.006), co, 4, 8)
        elif nature == 'givre':
            cristal(t, a, a + Vector((-0.6, 0.14 * s, 0.5)) * n, 0.085, co)
            if age >= 2:
                cristal(t, a + Vector((-0.05, 0.05 * s, -0.08)), a + Vector((-0.6, 0.3 * s, 0.14)) * n, 0.065, co)
            if age >= 4:
                cristal(t, a + Vector((0.06, -0.03 * s, 0.02)), a + Vector((-0.18, 0.02 * s, 0.56)) * n, 0.055, co)
        elif nature == 'orage':
            p = [a, a + Vector((-0.24, 0.06 * s, 0.3)) * n, a + Vector((-0.46, 0.12 * s, 0.24)) * n, a + Vector((-0.66, 0.16 * s, 0.62)) * n]
            eclair(t, p, 0.055, co)
            if age >= 3:
                eclair(t, [p[1], p[1] + Vector((0.06, 0.06 * s, 0.24)) * n], 0.035, co)
            if age >= 4:
                eclair(t, [p[2], p[2] + Vector((-0.28, 0.06 * s, 0.04)) * n], 0.035, lu)
        else:
            t.courbe([a, a + Vector((-0.24, 0.14 * s, 0.1)) * n, a + Vector((-0.36, 0.26 * s, -0.16)) * n, a + Vector((-0.12, 0.34 * s, -0.36)) * n, a + Vector((0.14, 0.34 * s, -0.2)) * n], (0.11, 0.012), co, 5, 9)
    if age == 5:  # la couronne de l'ancien
        for j in range(5):
            a = R(-60 + 30 * j)
            q = Vector((-0.06, 0.2 * math.sin(a), 0.2))
            (cristal(t, q, q + Vector((-0.12, 0.2 * math.sin(a), 0.34)), 0.045, lu) if nature == 'givre' else t.baton(q, q + Vector((-0.12, 0.2 * math.sin(a), 0.32)), 0.04, 0.005, lu, 6))


def dragon(nature, age, g):
    c = TEINTES[nature]
    m = lambda x, e=3, **kw: matiere(f'{x}_{nature}', *c[x], e, **kw)
    ec, ve, pe, fo, co = m('ec', 2.8), m('ve', 3), m('pe', 2.2), m('fo', 3), m('co', 3)
    lu = matiere('lu_' + nature, *c['lu'][:2], 3, lueur=c['lu'][2])
    A = AGES[age]
    trapu = 1.16 if nature == 'ecaille' else 0.88 if nature == 'orage' else 1.0
    frappe, elan, mort, joie, vol = max(0, g['coup']), max(0, -g['coup']), g['chute'], g['joie'], g['vol']
    rz = (140 if g['dos'] else -36) if g['marche'] or vol else -30
    avant = scene()
    k = K(-0.45 if not (vol or g['marche']) else -0.1, 0.25, rz, A['e'], z=(0.5 + 0.1 * g['c']) if vol else 0)
    B, N, Q = A['corps'], A['cou'], A['queue']
    h = A['patte'] + 0.34 * B  # la hauteur de l'échine
    bas = (h - 0.34 * B) * mort
    hz = h - bas + (0.02 * g['s'] if not g['marche'] else 0.035 * abs(g['c']))
    st = lambda d: math.sin(g['t'] + d)
    # --- L'échine, d'une pièce : la queue, le corps, le cou
    if vol:
        queue = [(-2.75 * Q, 0.26 * st(2.4), hz - 0.1 + 0.3 * st(0.9)), (-2.1 * Q, 0.16 * st(1.6), hz - 0.06 + 0.2 * st(0.3)), (-1.4 * Q, 0, hz + 0.0 + 0.08 * st(-0.4))]
    else:
        o = 0.16 * (g['s'] if not mort else 0) + 0.3 * frappe - 0.2 * elan
        queue = [(-2.05 * Q, -1.0 * Q + o, 0.2 + 0.1 * g['c'] * (1 - mort)), (-2.25 * Q, -0.35 * Q + 0.5 * o, 0.17), (-1.55 * Q, 0.12, 0.3 + 0.34 * (hz - 0.3))]
    corps = [(-0.66 * B, 0, hz), (-0.02, 0, hz + 0.04 * B), (0.5 * B, 0, hz + 0.12 * B)]
    b = Vector(corps[-1])
    tete = b + Vector((0.62 * N + 0.12, 0, 1.18 * N + 0.04))
    if vol:
        tete = b + Vector((1.15 * N + 0.1, 0, 0.42 * N + 0.03 * g['c']))
    tete += Vector((-0.34 * elan + 0.72 * frappe * N, 0, 0.14 * elan - 0.62 * frappe * N + 0.03 * g['c'] * (0 if vol else 1)))
    tete += Vector((0.1 * joie, 0, 0.16 * joie))
    if mort:
        tete = tete.lerp(Vector((b.x + 1.0 * N + 0.25, -0.5 * N, 0.24 * A['tete'] + 0.02)), mort)
    d = tete - b
    plie = (1 - 0.8 * frappe) * (1 - 0.7 * mort) * (0.5 if vol else 1)
    c1 = b + d * 0.34 + Vector((0.26 * N * plie, 0, -0.06 * N * plie))
    c2 = b + d * 0.7 + Vector((-0.12 * N * plie - 0.1 * elan, 0, 0.04))
    ep = trapu * B
    rc = (0.045, 0.1, 0.19, 0.4 * ep, 0.43 * ep, 0.42 * ep, 0.27 * (0.7 + 0.3 * B) * trapu, 0.195 * trapu, 0.17 * trapu)
    pts, r = corde(k, [*queue, *corps, tuple(c1), tuple(c2), tuple(tete)], rc, ec)
    n = len(pts)
    # Le ventre, à larges écailles, de la queue à la gorge
    for i in range(11, n - 1):
        v = -dos_de(pts, i)
        q = pts[i] + v * r[i] * 0.3
        k.boule(tuple(q), (r[i] * 0.86, r[i] * 0.86, r[i] * 0.86), ve)
    if g['gorge'] > 0.15:  # le feu qui monte
        for i in range(25, n - 1, 2):
            if (i - 25) / (n - 26) < g['gorge']:
                q = pts[i] - dos_de(pts, i) * r[i] * 0.66
                k.boule(tuple(q), (r[i] * 0.62, r[i] * 0.66, r[i] * 0.62), lu)
    # La crête
    pas = {1: 4, 2: 3, 3: 2, 4: 2, 5: 2}[age]
    for i in range(3, n - 2, pas):
        v, t = dos_de(pts, i), (pts[i + 1] - pts[i - 1]).normalized()
        H = (0.1 + 0.62 * r[i]) * (0.4 + 0.22 * age)
        q = pts[i] + v * r[i] * 0.85
        if nature == 'givre':
            cristal(k, q, q + (v * 1.25 - t * 0.7) * H, 0.065 + 0.07 * r[i], co if i % 4 else lu)
        elif nature == 'orage':
            k.baton(q, q + (v * 1.5 - t * 0.9) * H, 0.05, 0.004, lu if (i // pas) % 2 else fo, 6)
        elif nature == 'ecaille':
            l = 0.07 + 0.42 * r[i]
            k.nappe([q - t * l, q + t * l, q + t * l * 0.7 + v * H * 0.9, q - t * 0.1 * l + v * H * 1.3, q - t * l * 1.1 + v * H * 0.85], [(0, 1, 2, 3, 4)], fo if (i // pas) % 2 else co, 0.07)
        else:
            k.baton(q, q + (v * 1.2 - t * 1.0) * H, 0.055 + 0.13 * r[i], 0.005, fo, 7)
    # Le bout de la queue
    q, t = pts[0], (pts[0] - pts[2]).normalized()
    w = 0.55 + 0.13 * age
    lat = Vector((-t.y, t.x, 0))
    if nature == 'braise':
        for j, (a, l) in enumerate(((0, 0.55), (0.5, 0.38), (-0.5, 0.38), (0.2, 0.3))):
            e = q + (t * 0.8 + lat * a * 0.5 + Vector((0, 0, 0.55 + 0.12 * st(j)))) * l * w
            k.baton(q - t * 0.05, e, 0.12 * w, 0.005, lu, 8)
        k.boule(tuple(q), 0.13 * w, lu)
    elif nature == 'givre':
        for a, z, l in ((0, 0.1, 0.6), (0.7, 0.1, 0.42), (-0.7, 0.1, 0.42), (0, 0.9, 0.4)):
            cristal(k, q - t * 0.04, q + (t + lat * a + Vector((0, 0, z))) * l * w, 0.09 * w, co)
    elif nature == 'orage':
        for s in (-1, 1):
            e = q + (t * 0.3 + lat * 0.22 * s + Vector((0, 0, 0.1))) * w
            eclair(k, [q, e, e + (t * 0.16 - lat * 0.1 * s + Vector((0, 0, 0.1))) * w, e + (t * 0.45 + lat * 0.12 * s + Vector((0, 0, 0.16))) * w], 0.045, lu)
    else:
        k.boule(tuple(q + t * 0.1), 0.2 * w, co, 0.15, 2)
        for j in range(7):
            a = TAU * j / 7
            v = Vector((math.cos(a), 0.3 * math.sin(3 * a), math.sin(a)))
            k.baton(q + t * 0.1 + v * 0.15 * w, q + t * 0.1 + v * 0.36 * w, 0.06 * w, 0.005, fo, 6)
    # --- Les pattes
    for x, s, arr in ((0.42 * B, 1, 0), (-0.5 * B, 1, 1), (0.42 * B, -1, 0), (-0.5 * B, -1, 1)):
        y = (0.34 if not arr else 0.38) * ep * s
        f = g['t'] + (math.pi if (arr == 1) == (s > 0) else 0)
        R1 = (0.25 if arr else 0.19) * B * (0.9 if age < 3 else 1)
        k.boule((x, y * 0.92, hz - 0.1 * B), (R1 * 1.25, R1 * 0.95, R1 * 1.35), ec)
        if vol:
            ge, pi = (x - 0.1, y * 1.15, hz - 0.42 * B), (x - 0.48 * B, y * 1.15, hz - 0.52 * B + 0.03 * st(1))
        elif mort > 0.3:
            ge, pi = (x + 0.28, y * 1.7, 0.2), (x + 0.5, y * 2.1, 0.09)
        else:
            dx, dh = (0.24 * B * math.cos(f), 0.2 * B * max(0, -math.sin(f))) if g['marche'] else (0, 0)
            leve = (not arr) * (0.55 * joie * (1.15 + 0.3 * s * g['s']) * A['patte'])
            pi = (x + 0.06 + dx + 0.3 * bool(leve) * B, y * 1.22, 0.09 + dh + leve)
            ge = (x + (-0.13 if arr else 0.1) * B + 0.4 * dx, y * 1.22, 0.5 * (hz - 0.1) + 0.6 * dh + 0.6 * leve)
        k.tube([(x, y, hz - 0.14 * B), ge, pi], (R1 * 0.95, R1 * 0.66, R1 * 0.5), ec)
        P = R1 * 0.62
        k.boule((pi[0] + P * 0.6, pi[1], pi[2]), (P * 1.35, P * 1.05, P * 0.62), fo if age > 1 else ec)
        for j in (-1, 0, 1):
            k.baton((pi[0] + P * 1.5, pi[1] + 0.55 * P * j, pi[2]), (pi[0] + P * 2.3, pi[1] + 0.7 * P * j, pi[2] - P * 0.5), 0.3 * P, 0.006, ivoire(), 6)
    # L'armure de la nature Écaille, et les fêlures qui luisent chez les plus vieux
    if nature == 'ecaille' and age >= 2:
        for s in (-1, 1):
            for i in range(4):
                k.boule(((-0.55 + 0.33 * i) * B, 0.36 * ep * s, hz + 0.12 * B), (0.2 * B, 0.1, 0.17 * B), fo if i % 2 else co, 0.1, i, rx=-25 * s)
    if age >= 4 or (age == 3 and nature == 'orage'):
        for s in (-1, 1):
            for i in range(3 if age < 5 else 4):
                x = (-0.52 + 0.3 * i) * B
                y = (0.435 if nature != 'ecaille' else 0.5) * ep * s
                eclair(k, [(x, y * 0.86, hz + 0.24 * B), (x + 0.07, y * 1.0, hz + 0.08 * B), (x - 0.01, y * 1.0, hz - 0.05 * B)], 0.024, lu)
    # --- Les ailes : repliées (u = 0) ou déployées (1), et levées de `a` degrés
    if vol:
        u, a, lag = 1.0, 8 + (34 if age < 5 else 29) * g['c'], 0.3 * g['s']
    elif mort:
        u, a, lag = 0.45 + 0.35 * mort, 44 - 58 * mort, 0
    else:
        u = min(1, A['ouvre'] + 0.03 * g['s'] + 0.5 * joie + 0.3 * frappe + 0.42 * elan + 0.25 * g['feu'])
        a, lag = 44 + 3 * (age - 3) + 4 * g['s'] + 14 * g['s'] * (joie > 0) + 14 * elan - 8 * frappe, 0
    W = A['aile']
    for s in (-1, 1):
        ai = k.ici(0.3 * B, 0.24 * ep * s, hz + 0.26 * B, 0, R(a * s), 0, e=W)
        pli = [Vector(p) for p in ((-0.3, 0.42, 0.42), (0.12, 0.82, 0.86), (-1.25, 1.35, 0.5), (-1.45, 1.0, 0.16), (-1.2, 0.62, -0.06), (-0.82, 0.05, -0.05))]
        ouv = [Vector(p) for p in ((-0.12, 0.86, 0.2), (0.3, 1.75, 0.3), (-0.3, 3.05, 0.0), (-1.05, 2.5, -0.1), (-1.4, 1.55, -0.12), (-0.95, 0.08, -0.05))]
        p = [x.lerp(y, u) for x, y in zip(pli, ouv)]
        p = [Vector((v.x, v.y * s, v.z + lag * (v.y / 2.4) ** 2)) for v in p]
        ai.aile_peau(p[0] * 0.0, p[0], p[1], p[2:5], p[5], ec if age < 4 else fo, pe, 0.1)
        g_ = p[1] + Vector((0.16, 0.05 * s, 0.24))
        cristal(ai, p[1], g_, 0.07, co) if nature == 'givre' else ai.baton(p[1], g_, 0.07, 0.006, co, 7)
        if age == 5:
            for j, v in enumerate(p[2:5]):
                ai.boule(tuple(v), 0.05, lu)
    # --- La tête
    roule = 0
    if vol:
        pique = 10
    else:
        pique = 12 + 2.5 * g['s'] + 10 * frappe - 16 * elan - 42 * joie + 4 * mort
        if g['feu']:
            pique = -3 + 3 * math.sin(2.1 * g['i'])
    t = k.ici(*tete, R(-34 * mort - 6 * (not vol)), R(roule), R(pique), e=A['tete'] * (1.0 + 0.06 * (trapu - 1)))
    ouvre = 6 + 24 * elan + (30 if g['feu'] else 26 * (g['i'] == 3 and frappe > 0) + 4 * frappe) + 24 * joie - 2 * mort + 2 * g['s']
    bebe = age == 1
    mus = (0.27, 0.46, 0.54, 0.58, 0.6)[age - 1]  # la longueur du museau
    t.boule((0.0, 0, 0.05), (0.27, 0.235 * trapu ** 0.5, 0.235 if bebe else 0.205), ec)
    t.baton((0.08, 0, 0.05), (mus, 0, -0.01), 0.195, 0.115, ec, 14)
    t.boule((mus, 0, -0.01), (0.115, 0.125, 0.1), ec)
    ma = t.ici(0.0, 0, -0.07, 0, 0, R(ouvre))
    ma.baton((0.02, 0, -0.03), (mus - 0.05, 0, -0.045), 0.15, 0.08, ve, 13)
    ma.boule((mus - 0.05, 0, -0.045), (0.085, 0.085, 0.065), ve)
    ma.boule((0.24, 0, 0.035), (0.2, 0.09, 0.04), matiere('gueuleD', '#8c1f3c', '#c8405c', 3))
    t.boule((0.14, 0, -0.07), (0.13, 0.11, 0.06), lu if g['gorge'] > 0.5 else matiere('gueuleD', '#8c1f3c', '#c8405c', 3))
    for s in (-1, 1):
        ferme = mort > 0.85
        oe = 0.11 if bebe else 0.072 if age == 2 else 0.055
        qo = (0.13, (0.19 if bebe else 0.17) * s, 0.14)
        if ferme:
            t.baton((0.07, 0.215 * s, 0.13), (0.2, 0.19 * s, 0.11), 0.018, 0.018, noir(), 6)
        elif bebe or age == 2:
            # De grands yeux, posés bien à plat sur la tête, tournés vers l'avant
            v = Vector((0.5, 0.86 * s, 0.1)).normalized()
            q = Vector((0.115, 0.15 * s, 0.1))
            for dist, ray, m_ in ((0.045, oe, noir()), (0.062, oe * 0.9, lu), (0.085, oe * 0.72, noir())):
                t.boule(tuple(q + v * dist), (ray * 0.9, ray * 0.8, ray), m_)
            t.boule(tuple(q + v * (0.085 + oe * 0.6) + Vector((0.0, 0, oe * 0.34))), oe * 0.24, matiere('blanc', '#f4f2ea', '#ffffff', 3, lueur=0.8))
        else:
            t.oeil(qo, oe, lu, (0.45, s, 0))
        t.boule((mus + 0.06, 0.055 * s, 0.05), 0.022, noir())
        if not bebe:
            t.baton((0.02, 0.16 * s, 0.23), (0.27, 0.145 * s, 0.155), 0.06, 0.03, fo, 7)
        for i in range(1 if bebe else 3):
            x = mus - 0.02 - 0.1 * i
            t.baton((x, 0.095 * s, -0.06), (x + 0.01, 0.1 * s, -0.16 - 0.03 * (i == 0)), 0.024, 0.003, ivoire(), 6)
            if not bebe:
                ma.baton((x - 0.1, 0.07 * s, 0.01), (x - 0.09, 0.075 * s, 0.1), 0.02, 0.003, ivoire(), 6)
        # Les joues : une collerette qui s'étoffe avec l'âge
        for j in range(min(age, 4)):
            q = Vector((-0.1, 0.19 * s, 0.06 - 0.07 * j))
            e = q + Vector((-0.2, 0.16 * s, 0.06 - 0.08 * j)) * (0.5 + 0.16 * age)
            cristal(t, q, e, 0.045, co) if nature == 'givre' else t.baton(q, e, 0.045, 0.005, fo if nature != 'orage' else co, 6)
    cornes(t, nature, age, co, lu)
    if age >= 3:  # la corne du nez
        cristal(t, (mus - 0.06, 0, 0.08), (mus - 0.06, 0, 0.3), 0.05, co) if nature == 'givre' else t.baton((mus - 0.06, 0, 0.08), (mus - 0.12, 0, 0.14 + 0.05 * age), 0.05, 0.005, co, 7)
    if age == 5:  # la barbe de l'ancien
        for j in range(4):
            ma.baton((mus - 0.1 - 0.09 * j, 0, -0.1), (mus - 0.2 - 0.1 * j, 0, -0.36 + 0.04 * j), 0.045, 0.004, co, 6)
    if bebe:  # un morceau de sa coquille, sur la tête
        co_ = matiere('coquille_' + nature, *dict(braise=('#e8c49a', '#fbe6c6'), givre=('#c4dcec', '#eefaff'), orage=('#b8aede', '#e0daf8'), ecaille=('#c6c89a', '#eceec8'))[nature], 4)
        cq = t.ici(-0.07, 0, 0.19, 0, 0, R(-20), e=0.86)
        cq.tour((0, 0, 0), [(0.235, 0), (0.22, 0.08), (0.15, 0.17), (0.02, 0.215)], co_, 14, lambda a, i: 1 + (0.13 * (1 if int(a / TAU * 14 + 0.5) % 2 else -0.4) if i == 0 else 0))
    if g['feu']:
        cone(t.ici(mus * 0.72, 0, -0.1, 0, 0, R(ouvre * 0.35)), nature, lu, g, (0.8, 1.3, 1.65, 1.85, 1.95)[age - 1] / A['tete'], (0.42, 0.72, 0.95, 1.05, 1.08)[age - 1])
    elif joie > 0.9:
        cone(t.ici(mus * 0.72, 0, -0.1, 0, 0, R(ouvre * 0.35)), nature, lu, dict(g, feu=0.16), 1.0, 0.5)
    # --- Tout le corps suit
    if joie:
        bouge(avant, autour(k, (-0.5 * B, 0, 0.2), ry=-(13 + 9 * joie)))
    elif mort:
        bouge(avant, autour(k, (0, 0.2, 0.1), rx=-16 * mort))
    elif g['coup']:
        bouge(avant, Matrix.Translation((0.34 * g['coup'] * (0.25 if g['feu'] else 1) if g['coup'] > 0 else 0.2 * g['coup'], 0, 0)))
    elif vol:
        bouge(avant, autour(k, (0, 0, hz), ry=-3 * g['s']))
    return cadre(6.9, 1.72, (110, 140, 180, 220, 260)[age - 1])


FILMS = dict(r=('repos', 8), m=('route', 8), d=('route-dos', 8), a=('attaque', 6), b=('souffle', 8), x=('mort', 8), v=('victoire', 8))
TOUS = [f'{n}{a}' for n in TEINTES for a in AGES]


def fichier(nom, image):
    return os.path.abspath(os.path.join(M.SORTIE, 'carte', f'dragon_{nom}{"_" + image if image else ""}.png'))


def exporter(noms):
    from armees_peuples import cellule
    from commun import ecrire

    os.makedirs(DOSSIER, exist_ok=True)
    for nom in noms:
        f = os.path.join(DOSSIER, nom)
        ecrire(f'{f}.webp', cellule(fichier(nom, 'r0'), 320, False), 'WEBP', 84)
        for q, (film, n) in FILMS.items():
            ecrire(f'{f}-{film}.webp', np.concatenate([cellule(fichier(nom, f'{q}{i}'), 300, True) for i in range(n)], 1), 'WEBP', 76)
        print(nom, sum(os.path.getsize(os.path.join(DOSSIER, x)) for x in os.listdir(DOSSIER) if x.startswith(nom)), flush=True)


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else sys.argv[1:]
    if args[0] == 'exporter':
        vider()
        exporter(args[1:] or TOUS)
        args = []
    elif args[0] == 'tout':
        args = [f'{nom}@{q}{i}' for nom in args[1:] or TOUS for q, (_, n) in FILMS.items() for i in range(n)]
        args = [a for a in args if not os.path.exists(fichier(*a.split('@')))]
    for nom in args:
        d, _, image = nom.partition('@')
        vider()
        try:
            r = dragon(d[:-1], int(d[-1]), gestes(image[:1] or 'r', int(image[1:] or 0), int(d[-1])))
            rendre(fichier(d, image), pixels=int(os.environ.get('PIXELS', 440)), echantillons=int(os.environ.get('ECH', 7)), ombre_legere=True, **r)
        except Exception:
            traceback.print_exc()
