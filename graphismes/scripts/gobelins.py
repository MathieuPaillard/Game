"""Les gobelins en mouvement, image par image : blender -b --factory-startup -P scripts/gobelins.py -- m0 d3 a2 x5 v1 r0
m : la marche ; d : la marche de dos ; r : sur place ; a : l'attaque ; x : la mort ; v : la victoire."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bandes import *  # noqa: E402,F403
from bandes import K, M, R, TAU  # noqa: E402

PIED = (0.2, -0.02)
MAIN_G, MAIN_D = (-0.61, -0.31, 0.8), (0.47, -0.08, 0.5)


def gobelin(rz=-8, x=0.0, y=0.0, z=0.0, penche=0.0, roule=0.0, tourne=0.0, bas=0.0, tete=(0.0, 0.0, 0.0), pieds=((0, 0), (0, 0)), main=MAIN_G, libre=MAIN_D, lance=(0, 0), tenue=0.78, au_sol=None,
            oreilles=0.0, chute=0.0, jupe=0.0, yeux='ouverts', gueule=0.0):
    """Le gobelin de la carte, dans une pose. Angles en degrés.
    penche, roule, tourne : le buste ; bas : les genoux plient ; pieds : (avance, hauteur) de chacun ; main : celle qui tient la lance ; lance : (vers l'avant, vers la droite de l'image) depuis la verticale ;
    tenue : la longueur de lance sous la main ; au_sol : les deux bouts de la lance lâchée ; chute : il bascule en arrière autour de ses talons."""
    peau, clair = matiere('peau', '#5f9a34', '#86c24a', 3), matiere('peau2', '#7fb545', '#a2d65e', 3)
    cuir, ceint = matiere('cuir', '#7a2f26', '#9c4030', 4), matiere('ceinture', '#3b2719', '#54381f', 4)
    oeil, n = matiere('oeil', '#ffd23a', '#ffe66a', 3, lueur=0.7), noir()
    fer, bois = matiere('fer', '#8f96a6', '#bcc2cc', 3, rugosite=0.45), matiere('bois', '#5a3a22', '#7d5532', 5)
    monde = K(0.05 + x, y, rz, 1.2)
    c = math.sin(R(chute))
    k = monde.ici(0, 0.16 + 0.1 * c, z + 0.24 * c, 0, -R(chute)).ici(0, -0.16, 0)
    hanche = 0.42 - bas
    for s, (av, haut) in zip((-1, 1), pieds):
        p = Vector((PIED[0] * s, PIED[1] - av, 0.06 + haut))
        h = Vector((0.15 * s, 0, hanche))
        g = h.lerp(p, 0.5) + Vector((0.03 * s, -0.05 - 0.5 * haut - 0.55 * bas, 0.02 + 0.25 * haut))
        k.tube([tuple(h), tuple(g), tuple(p)], (0.12, 0.105, 0.09), peau)
        k.boule((p.x + 0.02 * s, p.y - 0.07, p.z + 0.01), (0.13, 0.2, 0.08), ceint, rx=-120 * max(0, haut) if av < 0 else 0)
    b = k.ici(0, 0, hanche, R(tourne), R(penche), R(roule)).ici(0, 0, -0.42)
    b.tour((0, 0, 0.32), [(0.33 + 0.03 * bool(jupe), jupe), (0.31, 0.2), (0.29, 0.42), (0.17, 0.62)], cuir, 20, lambda a, i: 1 + (0.12 * math.sin(7 * a) if i == 0 else 0))
    b.tour((0, 0, 0.5), [(0.325, 0), (0.325, 0.1)], ceint, 20)
    for s, m in ((-1, main), (1, libre)):
        ep, m = Vector((0.26 * s, 0, 0.82)), Vector(m)
        co = ep.lerp(m, 0.52) + Vector((0.07 * s, 0.07, -0.1))
        b.tube([tuple(ep), tuple(co), tuple(m)], (0.09, 0.075, 0.07), peau)
        b.boule(tuple(m), 0.1, clair)
    # La lance : dans la main, ou lâchée par terre
    if au_sol:
        bas_, haut_ = Vector(au_sol[0]), Vector(au_sol[1])
        r = monde
    else:
        r = b
        d = Vector((math.sin(R(lance[1])), -math.sin(R(lance[0])) * math.cos(R(lance[1])), math.cos(R(lance[0])) * math.cos(R(lance[1])))).normalized()
        q = Vector(main) + Vector((-0.01, -0.01, 0))
        bas_, haut_ = q - d * tenue, q + d * (1.72 - tenue)
    r.baton(tuple(bas_), tuple(haut_), 0.035, 0.035, bois, 7)
    tour_de(Matrix.Translation(r.P(haut_)) @ (r.P(haut_) - r.P(bas_)).to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Scale(r.e, 4), [(0.02, 0), (0.11, 0.1), (0.005, 0.42)], fer, n=4, lisse=False)
    # La tête
    t = b.ici(0, 0, 0.95, R(tete[1]), R(tete[0]), R(tete[2])).ici(0, 0, -0.95)
    t.boule((0, -0.05, 1.18), (0.42, 0.36, 0.34), peau)
    t.boule((0, -0.13, 1.0 - 0.05 * gueule), (0.3, 0.28, 0.18), clair)
    for s in (-1, 1):
        o = t.ici(0.34 * s, 0, 1.22, 0, 0, s * R(72 - oreilles))
        for q, prof, mat, plat in (((0, 0, 0), [(0.13, 0), (0.17, 0.18), (0.1, 0.48), (0.01, 0.78)], peau, 0.45), ((0, -0.05, 0.05), [(0.05, 0), (0.1, 0.15), (0.05, 0.4), (0.005, 0.58)], cuir, 0.35)):
            ob = o.tour(q, prof, mat, 12)
            for v in ob.data.vertices:
                v.co.y *= plat
        if yeux == 'ouverts':
            t.boule((0.17 * s, -0.355, 1.24), (0.105, 0.06, 0.085), oeil)
            t.boule((0.155 * s, -0.41, 1.23), (0.035, 0.025, 0.055), n)
            t.baton((0.04 * s, -0.42, 1.28), (0.3 * s, -0.32, 1.39), 0.045, 0.035, peau, 7)
        elif yeux == 'rieurs':  # deux arcs
            t.courbe([(0.08 * s, -0.405, 1.21), (0.17 * s, -0.41, 1.29), (0.27 * s, -0.37, 1.21)], (0.028, 0.028), n, 4)
        else:  # deux croix : il est tombé
            for e in (-1, 1):
                t.baton((0.1 * s, -0.4, 1.24 - 0.07 * e), (0.25 * s, -0.37, 1.24 + 0.07 * e), 0.026, 0.026, n, 6)
        t.tour((0.13 * s, -0.39, 0.96 - 0.08 * gueule), [(0.035, 0), (0.004, 0.14)], ivoire(), 7)
    t.tour((0, -0.36, 1.17), [(0.09, 0), (0.07, 0.12), (0.015, 0.3)], clair, 10, rot=(0, 108, 0))
    if gueule:
        t.boule((0, -0.37, 0.95 - 0.03 * gueule), (0.15, 0.06, 0.035 + 0.055 * gueule), n)
    else:
        t.plaque((0, -0.405, 0.95), [(-0.2, 0.05), (0, -0.015), (0.2, 0.05), (0, 0.03)], 0.03, n)


def marche(i, dos):
    t = TAU * i / 8
    pieds = []
    for d in (0.0, 0.5):
        u = (i / 8 + d) % 1
        if u < 0.55:
            pieds.append((0.29 - 0.58 * u / 0.55, 0.0))
        else:
            v = (u - 0.55) / 0.45
            pieds.append((-0.29 + 0.58 * (3 * v * v - 2 * v**3), 0.21 * math.sin(math.pi * v)))
    a = math.cos(t)  # le pied gauche devant quand a = 1 : la main droite aussi
    gobelin(rz=142 if dos else 40, penche=13, roule=3.5 * math.sin(t), tourne=-9 * a, jupe=0.09, bas=0.02 + 0.05 * math.cos(2 * t), tete=(-9, 7 * a, -3 * math.sin(t)), pieds=pieds,
            main=(-0.66, -0.2 + 0.08 * a, 0.76 + 0.02 * math.cos(2 * t)), libre=(0.44, -0.06 - 0.24 * a, 0.56 + 0.05 * abs(a)), lance=(-9 + 3 * math.sin(2 * t), 4 if dos else -13), tenue=0.62, oreilles=7 * math.sin(2 * t - 0.8))


def repos(i):
    t = TAU * i / 8
    gobelin(rz=-8, bas=0.018 + 0.018 * math.sin(t), penche=2 * math.sin(t - 0.5), tete=(2.5 * math.sin(t - 0.9), 9 * math.sin(t), 0), libre=(0.47, -0.08, 0.5 + 0.018 * math.sin(t)),
            oreilles=(12 if i in (5, 6) else 0) + 3 * math.sin(t))


# Il prend son élan, pique devant lui, et se remet en garde
ATTAQUE = [
    dict(rz=34),
    dict(rz=52, tourne=-22, penche=-8, bas=0.1, pieds=((-0.06, 0), (0.1, 0)), main=(-0.56, 0.02, 0.62), lance=(74, -6), tenue=0.8, libre=(0.38, -0.34, 0.74), tete=(4, 16, 0), oreilles=-16),
    dict(rz=56, tourne=-32, penche=-12, bas=0.13, pieds=((-0.1, 0), (0.16, 0.05)), main=(-0.54, 0.18, 0.64), lance=(86, -8), tenue=0.85, libre=(0.34, -0.42, 0.82), tete=(6, 26, 0), oreilles=-22, gueule=0.5),
    dict(rz=58, x=0.04, tourne=26, penche=24, bas=0.1, pieds=((-0.3, 0.02), (0.34, 0)), main=(-0.26, -0.66, 0.84), lance=(64, 0), tenue=1.05, libre=(0.52, 0.16, 0.62), tete=(-20, -16, 0), oreilles=26, gueule=1),
    dict(rz=58, x=0.02, tourne=22, penche=20, bas=0.1, pieds=((-0.28, 0), (0.32, 0)), main=(-0.28, -0.6, 0.82), lance=(68, 0), tenue=1.05, libre=(0.52, 0.12, 0.6), tete=(-17, -14, 0), oreilles=14, gueule=0.8),
    dict(rz=46, x=0.04, tourne=4, penche=8, bas=0.05, pieds=((-0.06, 0), (0.12, 0.05)), main=(-0.5, -0.34, 0.8), lance=(22, -12), tenue=0.8, libre=(0.48, -0.06, 0.54), tete=(-6, 0, 0)),
]


def lachee(t, rz):
    """La lance lâchée : elle tombe devant lui, vers la droite de l'image, où qu'il regarde."""
    a, c, d = R(8 + 82 * t), math.cos(R(-rz)), math.sin(R(-rz))
    m = lambda x, y, z: (x * c - y * d, x * d + y * c, z)
    b = (-0.5 + 0.15 * t, -0.62, 0.04)
    return m(*b), m(b[0] + 1.7 * math.sin(a), b[1] - 0.25 * math.sin(a), b[2] + 1.72 * math.cos(a))


# Touché, il recule, bat des bras, tombe sur le dos, rebondit un peu et ne bouge plus
MORT = [
    dict(rz=34, penche=14, bas=0.1, tete=(18, 0, 0), main=(-0.5, -0.36, 0.72), libre=(0.2, -0.4, 0.66), lance=(8, -8), oreilles=-20, gueule=1),
    dict(rz=40, penche=-16, pieds=((0, 0), (0.18, 0.1)), tete=(-16, -4, 0), main=(-0.62, -0.1, 1.0), libre=(0.66, -0.12, 0.98), au_sol=lachee(0.05, 40), oreilles=20, gueule=1),
    dict(rz=54, chute=30, penche=-10, pieds=((0.06, 0), (0.24, 0.12)), tete=(6, -14, 0), main=(-0.62, -0.16, 1.16), libre=(0.66, -0.2, 1.12), au_sol=lachee(0.35, 54), oreilles=30, gueule=1, yeux='croix'),
    dict(rz=68, chute=66, penche=-4, pieds=((0.16, 0.08), (0.3, 0.16)), tete=(12, -28, 0), main=(-0.6, -0.2, 1.24), libre=(0.64, -0.24, 1.2), au_sol=lachee(0.8, 68), oreilles=34, gueule=1, yeux='croix'),
    dict(rz=76, chute=90, pieds=((0.26, 0.06), (0.34, 0.1)), tete=(-4, -42, 0), main=(-0.66, 0.02, 1.12), libre=(0.7, 0.02, 1.08), au_sol=lachee(1, 76), oreilles=10, gueule=0.8, yeux='croix'),
    dict(rz=76, chute=84, z=0.06, pieds=((0.16, 0.02), (0.22, 0.04)), tete=(8, -44, 0), main=(-0.64, -0.06, 1.04), libre=(0.68, -0.06, 1.0), au_sol=lachee(0.97, 76), oreilles=0, gueule=0.8, yeux='croix'),
    dict(rz=76, chute=90, pieds=((0.04, 0), (0.07, 0)), tete=(-2, -50, 0), main=(-0.66, 0.06, 1.0), libre=(0.7, 0.06, 0.94), au_sol=lachee(1, 76), oreilles=-8, gueule=0.7, yeux='croix'),
    dict(rz=76, chute=90, pieds=((0.02, 0), (0.05, 0)), tete=(-2, -54, 0), main=(-0.66, 0.08, 0.98), libre=(0.7, 0.08, 0.92), au_sol=lachee(1, 76), oreilles=-10, gueule=0.7, yeux='croix'),
]

# Il s'accroupit, saute la lance au ciel, retombe, et recommence
S = (0.0, 0.05, 0.3, 0.44, 0.44, 0.28, 0.03, 0.0)
F = (0.15, 0.06, 0.0, 0.0, 0.0, 0.0, 0.06, 0.13)
L = (0.35, 0.75, 1.0, 1.0, 1.0, 1.0, 0.75, 0.45)


def victoire(i):
    l, air = L[i], S[i] / 0.44
    gobelin(rz=-4, z=S[i], bas=F[i], penche=10 * (1 - l) - 5 * l, roule=5 * math.sin(TAU * i / 8), pieds=((0.1 * air, 0.1 * air), (-0.16 * air, 0.14 * air)), tete=(-12 * l, 0, 5 * math.sin(TAU * i / 8)),
            main=(-0.62, -0.24, 0.72 + 0.56 * l), libre=(0.62, -0.2, 0.62 + 0.6 * l), lance=(0, -6 - 12 * math.sin(TAU * i / 8)), tenue=0.8, oreilles=26 * air - 12 * (1 - l), yeux='rieurs', gueule=0.6 + 0.4 * l)


def image(q, i):
    """Sa pose, et son cadre : plus large pour les gestes qui débordent, à la même échelle."""
    if q in 'mdr':
        repos(i) if q == 'r' else marche(i, q == 'd')
        return cadre(3.1, 0.98, 72)
    victoire(i) if q == 'v' else gobelin(**(ATTAQUE if q == 'a' else MORT)[i])
    return cadre(4.6, 1.3, 72 * 4.6 / 3.1)


if __name__ == '__main__':
    import traceback

    pixels, ech = int(os.environ.get('PIXELS', 448)), int(os.environ.get('ECH', 10))
    for nom in sys.argv[sys.argv.index('--') + 1 :]:
        vider()
        try:
            rendre(os.path.abspath(os.path.join(M.SORTIE, 'carte', f'b_gobelin_{nom}.png')), pixels=pixels if nom[0] in 'mdr' else round(pixels * 4.6 / 3.1), echantillons=ech, **image(nom[0], int(nom[1:])))
        except Exception:
            traceback.print_exc()
