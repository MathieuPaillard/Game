"""Les bâtiments au travail : chez chaque peuple, un forgeron, un mineur, un bûcheron, un paysan et un savant ; l'orbe de sa Tour
des mages ; et, pour tous, le mannequin d'entraînement et l'œuf de dragon.

  python scripts/activites.py forgeron-nain@3 oeuf@0     (Python avec bpy ; PIXELS, ECH)
  python scripts/activites.py tout                       : tout rendre, puis tout mettre dans src/ui/images/activites
Huit cases de 160 pixels par film (src/ui/activities.ts sait où chacun pose ses pieds).
"""
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import troupes as T  # noqa: E402
from armees_peuples import cellule  # noqa: E402
from commun import ecrire  # noqa: E402
from troupes_peuples import *  # noqa: E402,F403
from troupes_peuples import K, M, R, TAU  # noqa: E402

DOSSIER = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'ui', 'images', 'activites')
PEUPLES = ('humain', 'elfe', 'nain', 'orc')
METIERS = ('forgeron', 'mineur', 'bucheron', 'paysan', 'savant')
TEINTE = dict(humain=('#ffcf4a', '#fff2b0'), elfe=('#5ff0b0', '#d4ffe8'), nain=('#ff9a3c', '#ffe0a0'), orc=('#ff4a3a', '#ffb49a'))
# L'outil : il monte doucement, et tombe d'un coup. Degrés au-dessus de l'horizontale.
COUP = (-22, 5, 45, 82, 100, 88, 20, -26)


def lueur(p, force=1.3):
    return matiere('lueur_' + p, *TEINTE[p], 3, lueur=force)


def personne(k, p, mains, metier):
    """Un habitant de ce peuple, en tenue de travail."""
    savant = metier == 'savant'
    tissu = dict(humain=('#34507c', '#4c70a8'), elfe=('#3c6a34', '#5a9248'), nain=('#8a5a24', '#b87c38'), orc=('#6a4630', '#8e6244'))[p]
    if savant:
        tissu = dict(humain=('#2c3f78', '#4460a8'), elfe=('#2f6a5c', '#4a9a84'), nain=('#6a3458', '#94507c'), orc=('#5a2420', '#84382e'))[p]
    habit = matiere(f'habit_{p}_{savant}', *tissu, 3)
    lin = matiere('lin', '#b9a67e', '#d6c69e', 3)
    peau = matiere('peau_' + p, *T.PEAUX[p], 3)
    h = Homme(k, p, habit=habit, manches=habit if savant else peau if p == 'orc' else lin, mains=mains, robe=habit if savant else None)
    poil = dict(humain=('#6b4426', '#8c5f38'), elfe=('#c9b070', '#ecd898'), nain=('#a84c1c', '#d47030'), orc=('#1c1a1e', '#343038'))[p]
    poil = matiere('poil_' + p, *(('#b8b4ae', '#e2ded6') if savant and p != 'orc' else poil), 4)
    coiffe = metier in ('savant', 'paysan', 'mineur')
    if p == 'orc':
        if not coiffe:
            k.courbe([(0, 0.05, h.t + 0.26), (0, 0.16, h.t + 0.46), (0, 0.36, h.t + 0.4)], (0.1, 0.03), poil, 4)
    else:  # sous un chapeau, les cheveux restent bas
        k.boule((0, 0.07, h.t + (0.0 if coiffe else 0.07)), (0.315, 0.28, 0.25 if coiffe else 0.28), poil, 0.1, 3)
        if p == 'elfe':
            for s in (-1, 1):
                k.courbe([(0.25 * s, -0.08, h.t + 0.1), (0.31 * s, -0.1, h.t - 0.14), (0.27 * s, -0.16, h.t - 0.42)], (0.085, 0.03), poil, 4)
    h.sourcils(poil, 0.0)
    if p == 'nain' or (savant and p == 'humain'):
        h.barbe(poil, 0.42, 0.26, p == 'nain')
    h.ceinture()
    if metier == 'forgeron':  # le tablier de cuir
        k.boite((0, -0.3, 0.3 + h.b), (0.46, 0.05, 0.6), matiere('tablier', '#43291c', '#61402c', 4), 0.03)
    if metier == 'paysan':  # le chapeau de paille
        paille = matiere('paille', '#c89c48', '#ecca78', 5)
        k.tour((0, 0.02, h.t + 0.17), [(0.56, 0), (0.33, 0.05), (0.28, 0.2), (0.05, 0.26)], paille, 24)
    if metier == 'mineur':  # le casque et sa lampe
        casque(h, acier(), nasal=False, bord=False)
        k.boule((0, -0.3, h.t + 0.25), 0.08, matiere('flammeL', '#ffc23c', '#fff0a0', 3, lueur=1.6))
    if savant:
        k.tour((0, 0, h.t + 0.16), [(0.36, 0), (0.34, 0.07), (0.02, 0.1)], habit, 20)
        k.boite((0, 0, h.t + 0.27), (0.56, 0.56, 0.05), habit, 0.01, (0, 0, 0))
    return h


def eclats(k, q, i, mat, n=7):
    """Ce qui jaillit sous le coup : des étincelles, des éclats de pierre ou des copeaux."""
    f = {7: 0.35, 0: 0.8, 1: 1.2}.get(i)
    if f is None:
        return
    rng = hasard(3)
    for _ in range(n):
        a, v = rng.random() * TAU, 0.5 + 0.6 * rng.random()
        d = Vector((math.cos(a) * 0.5, math.sin(a) * 0.5, 0.9)) * v
        p = Vector(q) + d * f * 0.62 - Vector((0, 0, 0.34 * f * f))
        k.baton(p, p + d * 0.13, 0.035, 0.008, mat, 5)


def frappe(k, p, metier, i):
    """Un coup d'outil, à deux mains, sur ce qu'il travaille."""
    a = R(COUP[i])
    d = Vector((0, -math.cos(a), math.sin(a)))
    n = Vector((0, -math.sin(a), -math.cos(a)))  # vers où va le coup
    forge = metier == 'forgeron'
    pivot = Vector((0.16 if forge else 0.02, -0.2, 1.0 if p != 'nain' else 0.88))
    prise = pivot + d * (0.24 if forge else 0.16)
    L = 0.5 if forge else 0.92
    loin = prise + d * (0.06 if forge else 0.34)
    g = (-0.4, -0.66, 0.72) if forge else tuple(loin + Vector((-0.05, 0, 0)))
    h = personne(k, p, (g, tuple(prise + Vector((0.06, 0, 0)))), metier)
    bout = prise + d * L
    k.baton(prise - d * 0.14, bout, 0.036, 0.036, bois(), 8)
    fer = acier() if p != 'orc' else matiere('ferO', '#4c4a52', '#7c7a84', 3)
    if forge:
        k.baton(bout - n * 0.15, bout + n * 0.17, 0.1, 0.1, fer, 10)
    elif metier == 'mineur':
        k.courbe([bout - n * 0.42 - d * 0.16, bout - n * 0.2, bout, bout + n * 0.2, bout + n * 0.44 - d * 0.16], (0.05, 0.05), fer, 3)
    else:
        v = Vector((0.03, 0, 0))
        s = [bout + d * 0.1, bout - d * 0.1, bout - d * 0.2 + n * 0.3, bout + d * 0.2 + n * 0.3]
        k.nappe([x - v for x in s] + [x + v for x in s], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], fer, 0.02)
    return h


def forgeron(k, p, i):
    frappe(k, p, 'forgeron', i)
    fer = matiere('enclume', '#33353e', '#565a66', 3, rugosite=0.5)
    k.tour((0, -0.95, 0), [(0.3, 0), (0.27, 0.24)], bois(), 14)
    k.boite((0, -0.95, 0.24), (0.3, 0.24, 0.14), fer, 0.03)
    k.boite((0.02, -0.95, 0.38), (0.66, 0.32, 0.15), fer, 0.04)
    k.baton((0.34, -0.95, 0.47), (0.6, -0.95, 0.49), 0.08, 0.01, fer, 9)
    chaud = matiere('chaud', '#ff7a1a', '#ffe070', 3, lueur=1.7 if i in (7, 0, 1) else 1.0)
    k.boite((-0.08, -0.95, 0.53), (0.44, 0.1, 0.05), chaud, 0.01)
    k.baton((-0.4, -0.68, 0.72), (-0.26, -0.93, 0.56), 0.03, 0.02, fer, 6)
    eclats(k, (0.08, -0.95, 0.62), i, chaud, 9)


def mineur(k, p, i):
    frappe(k, p, 'mineur', i)
    roche = matiere('roche', '#5f6068', '#8f9098', 2)
    for x, y, r, g in ((0.0, -1.25, 0.34, 1), (0.36, -1.15, 0.22, 2), (-0.34, -1.2, 0.24, 3)):
        k.roc((x, y, r * 0.6), (r, r, r * 0.95), roche, g)
    k.boule((0.1, -1.42, 0.34), 0.08, or_())
    k.boule((-0.16, -1.44, 0.2), 0.07, or_())
    eclats(k, (0, -1.2, 0.5), i, roche)


def bucheron(k, p, i):
    frappe(k, p, 'bucheron', i)
    ecorce, coeur = matiere('ecorceB', '#4c3626', '#6b4c34', 4), matiere('coeurB', '#c89a5c', '#e8c48c', 4)
    k.baton((-0.62, -1.12, 0.24), (0.62, -1.12, 0.24), 0.23, 0.21, ecorce, 16)
    for s in (-1, 1):
        k.baton((0.6 * s, -1.12, 0.24), (0.64 * s, -1.12, 0.24), 0.2, 0.2, coeur, 16)
    k.boule((0.03, -1.12, 0.43), (0.13, 0.14, 0.06), coeur)
    eclats(k, (0, -1.1, 0.5), i, coeur)


def paysan(k, p, i):
    """Il fauche, de droite à gauche, et le blé se couche."""
    a = R((52, 56, 48, 24, -12, -42, -40, 6)[i])
    d = Vector((math.sin(a), -math.cos(a), 0))
    c = Vector((d.y, -d.x, 0))
    g, m = Vector((-0.14, -0.34, 0.86)) + d * 0.14, Vector((0.24, -0.32, 0.72)) + d * 0.1
    personne(k, p, (tuple(g), tuple(m)), 'paysan')
    bas = Vector((0, -0.28, 0.1)) + d * 0.98
    haut = Vector((0, -0.2, 1.06)) - d * 0.06
    k.baton(haut, bas, 0.034, 0.034, bois(), 8)
    k.courbe([bas, bas + c * 0.3 + d * 0.1, bas + c * 0.62 - d * 0.02], (0.06, 0.012), acier(), 5)
    ble, sec = matiere('ble', '#c99a34', '#f0cc66', 4), matiere('tige', '#a8883c', '#d0b058', 4)
    for j in range(7):  # des gerbes, plutôt que des brins : à cette taille, leurs traits se toucheraient
        x, y = -0.72 + 0.24 * j, -1.14 - 0.12 * (j % 2)
        o = 0.06 * math.sin(TAU * i / 8 + j)
        k.baton((x, y, 0), (x + o, y, 0.34), 0.07, 0.085, sec, 8)
        k.boule((x + 1.3 * o, y, 0.5), (0.115, 0.1, 0.2), ble, 0.25, j)


def savant(k, p, i):
    """Un grand livre ouvert flotte devant lui ; une page se tourne, des signes s'élèvent."""
    t = TAU * i / 8
    o = 0.04 * math.sin(t)
    personne(k, p, ((-0.52, -0.5, 1.0 + o), (0.52, -0.5, 1.0 - o)), 'savant')
    cu, pa = matiere('reliure_' + p, *dict(humain=('#8e1f1f', '#c03428'), elfe=('#3c6a34', '#5a9248'), nain=('#6a4020', '#94602e'), orc=('#2a2428', '#463c42'))[p], 3), matiere('page', '#d8c8a0', '#f8eed0', 4)
    b = k.ici(0, -0.95, 0.62 + o, 0, R(38))
    for s in (-1, 1):
        b.boite((0.24 * s, 0, 0), (0.5, 0.6, 0.04), cu, 0.01, (0, 0, -10 * s))
        b.boite((0.23 * s, 0, 0.04), (0.44, 0.53, 0.06), pa, 0.02, (0, 0, -10 * s))
    a = math.pi * i / 8
    b.nappe([(0, -0.25, 0.1), (0, 0.25, 0.1), (0.42 * math.cos(a), 0.25, 0.1 + 0.34 * math.sin(a)), (0.42 * math.cos(a), -0.25, 0.1 + 0.34 * math.sin(a))], [(0, 1, 2, 3)], pa, 0.015)
    for j in range(4):
        u = (i / 8 + j / 4) % 1
        q = (0.3 * math.sin(2.1 * j + 3 * u), -0.95, 0.9 + 0.95 * u)
        r = 0.075 * math.sin(math.pi * min(1, 1.15 * u))
        if r > 0.012:
            (k.boule if j % 2 else lambda q_, r_, m_: k.boite(q_, (1.7 * r_, 0.4 * r_, 1.7 * r_), m_, 0, (0, 0, 45)))(q, r, lueur(p))


def orbe(k, p, i):
    """Au sommet de la Tour : une sphère de mana, et deux anneaux de signes qui tournent autour."""
    t = TAU * i / 8
    lu, coeur = lueur(p, 0.9), matiere('orbe_' + p, *dict(humain=('#e08a1a', '#ffd860'), elfe=('#1f9a78', '#8affd0'), nain=('#c8481a', '#ffb050'), orc=('#9a1420', '#ff6a50'))[p], 2, lueur=0.55)
    k.boule((0, 0, 1.3), 0.48 + 0.03 * math.sin(t), coeur, 0.1, 2)
    for rx, n, sens, r in ((24, 6, 1, 0.94), (-32, 5, -1, 1.22)):
        a = k.ici(0, 0, 1.3, sens * t / n, R(rx))
        for j in range(n):
            b = TAU * j / n
            q = (r * math.cos(b), r * math.sin(b), 0)
            a.boite((q[0], q[1], -0.08), (0.22, 0.08, 0.22) if j % 2 else (0.12, 0.08, 0.34), lu, 0.01, (math.degrees(b) + 90, 0, 0))
    for j in range(5):
        u = (i / 8 + j / 5) % 1
        k.boule((0.7 * math.cos(2.5 * j), 0.5 * math.sin(2.5 * j), 0.5 + 1.9 * u), 0.09 * math.sin(math.pi * u) + 0.004, lu)


def mannequin(k, p, i):
    """Le mannequin d'entraînement : il vacille sous le coup, à la quatrième case comme les troupes frappent."""
    b = k.ici(0, 0, 0, 0, 0, R((0, 0, 3, 24, -13, 7, -3, 0)[i]))
    jute, corde_ = matiere('jute', '#a5854e', '#d0b07a', 5), matiere('cordeM', '#6b4f2c', '#8e6c40', 5)
    k.tour((0, 0, 0), [(0.3, 0), (0.24, 0.1)], bois(), 12)
    b.baton((0, 0, 0), (0, 0, 1.2), 0.06, 0.055, bois(), 8)
    b.baton((-0.62, 0, 1.0), (0.62, 0, 1.0), 0.07, 0.07, bois(), 8)
    b.tour((0, 0, 0.48), [(0.2, 0), (0.31, 0.16), (0.34, 0.45), (0.22, 0.66)], jute, 18)
    b.boule((0, 0, 1.38), (0.25, 0.24, 0.27), jute)
    for z, r in ((0.66, 0.325), (0.9, 0.345), (1.17, 0.19)):
        b.tour((0, 0, z), [(r, 0), (r, 0.05)], corde_, 18)
    b.tour((0, -0.345, 0.84), [(0.17, 0), (0.17, 0.03)], matiere('rouge', '#8e1f1f', '#c03428', 3), 18, rot=(90, 0, 0))
    b.tour((0, -0.37, 0.84), [(0.07, 0), (0.07, 0.03)], ivoire(), 14, rot=(90, 0, 0))


def oeuf(k, p, i):
    """L'œuf de dragon : il remue, et ses fêlures rougeoient."""
    t = TAU * i / 8
    lu = matiere('feuO', '#ff8a2a', '#ffe070', 3, lueur=1.0 + 0.7 * max(0, math.sin(t)))
    ec, fo = matiere('oeufA', '#7a2430', '#b0404a', 2.6), matiere('oeufB', '#4c1420', '#74222e', 3)
    b = k.ici(0, 0, 0.06, 0, 0, R(7 * math.sin(2 * t) * (1 if i < 5 else 0.3)))
    b.tour((0, 0, 0), [(0.2, 0), (0.46, 0.2), (0.57, 0.52), (0.5, 0.9), (0.3, 1.22), (0.02, 1.36)], ec, 28)
    rayon = lambda z: 0.585 * math.sqrt(max(0.0, 1 - ((z - 0.52) / (0.86 if z > 0.52 else 0.72)) ** 2))
    for a, z, r in ((-20, 1.0, 0.15), (40, 0.86, 0.11), (-66, 0.72, 0.17), (62, 0.42, 0.18), (-32, 0.26, 0.14), (14, 1.16, 0.09)):  # de larges taches
        q = R(a)
        b.boule((0.93 * rayon(z) * math.sin(q), -0.93 * rayon(z) * math.cos(q), z), (r, 0.07, r * 1.15), fo, 0.3, a, rz=a)
    f = [(-0.3, -0.42, 1.02), (-0.14, -0.53, 0.86), (-0.2, -0.57, 0.66), (0.02, -0.63, 0.56), (0.1, -0.6, 0.76), (0.28, -0.5, 0.82)]
    for a, c in zip(f, f[1:]):
        b.baton(a, c, 0.05, 0.045, lu, 6)
    b.baton(f[3], (0.0, -0.6, 0.34), 0.03, 0.006, lu, 6)
    braise = matiere('nidO', '#3c2a20', '#5e4432', 4)
    for j in range(16):
        a = TAU * j / 16
        k.baton((0.62 * math.cos(a), 0.5 * math.sin(a), 0.04), (0.62 * math.cos(a + 0.7), 0.5 * math.sin(a + 0.7), 0.17), 0.05, 0.03, braise, 6)


UNIQUES = dict(orbe=orbe, mannequin=mannequin, oeuf=oeuf)
TOUS = [f'{m}-{p}' for m in (*METIERS, 'orbe') for p in PEUPLES] + ['mannequin', 'oeuf']


def fichier(nom, i):
    return os.path.abspath(os.path.join(M.SORTIE, 'carte', f'activite_{nom}_{i}.png'))


def rendre_case(nom, i):
    vider()
    m, _, p = nom.partition('-')
    if m in UNIQUES:
        k = K(0, 0, 0, 1.0)
    else:
        k = K(-0.42, 0.1, R(0) + 52, 1.0)  # tourné vers son ouvrage, à droite
    (UNIQUES.get(m) or globals()[m])(k, p, i)
    large, haut = (3.2, 0.94) if m in METIERS else (3.2, 1.3) if m == 'orbe' else (2.4, 0.78)
    r = dict(cadre(large, haut, 110 if m == 'orbe' else 78))
    rendre(fichier(nom, i), pixels=int(os.environ.get('PIXELS', 260)), echantillons=int(os.environ.get('ECH', 7)), ombre_legere=True, **dict(r, aretes=False))


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else sys.argv[1:]
    tout = args[0] == 'tout'
    noms = (args[1:] or TOUS) if tout else []
    for a in [f'{n}@{i}' for n in noms for i in range(8)] if tout else args:
        nom, i = a.split('@')
        try:
            rendre_case(nom, int(i))
        except Exception:
            traceback.print_exc()
    os.makedirs(DOSSIER, exist_ok=True)
    for n in noms:
        f = os.path.join(DOSSIER, n + '.webp')
        ecrire(f, np.concatenate([cellule(fichier(n, i), 160, True) for i in range(8)], 1), 'WEBP', 82)
        print(n, os.path.getsize(f), flush=True)
