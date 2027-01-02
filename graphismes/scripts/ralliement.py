"""Le char du ralliement : deux chevaux, le grand cor d'or, un tambour de guerre, et l'étendard au soleil de toutes les bannières.

Au milieu de l'armée de ralliement, que la carte compose avec les armées de chaque peuple (src/ui/HostFigure.vue).

  python scripts/ralliement.py               (Python avec bpy) : l'image fixe et trois films (marche, de dos, au repos), puis l'export
  python scripts/ralliement.py fixe m2 d5    ces images seulement    (PIXELS, ECH ; BROUILLON=1 : sans l'export)
"""
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from armees_peuples import *  # noqa: E402,F403
from armees_peuples import SORTIE, cadre, cellule, ecrire, etoffe, motif  # noqa: E402
from troupes import K, R, bois, cheval, cuir, or_  # noqa: E402

DOSSIER = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'ui', 'images', 'armees')


def roue(k, x, y, r, tour):
    """Une roue pleine de rayons ; elle avance de deux rayons par tour de film."""
    b, f = matiere('boisR', '#5a3a22', '#7e5632', 5), matiere('ferR', '#4a4a50', '#77777e', 3)
    n = 24
    for rr, m, e in ((r, f, 0.045), (r - 0.06, b, 0.06)):
        pts = [(x + rr * math.cos(TAU * i / n), y, r + rr * math.sin(TAU * i / n)) for i in range(n + 1)]
        for p, q in zip(pts, pts[1:]):
            k.baton(p, q, e, e, m, 6)
    for i in range(8):
        a = TAU * i / 8 - tour * TAU / 4
        k.baton((x, y, r), (x + (r - 0.07) * math.cos(a), y, r + (r - 0.07) * math.sin(a)), 0.035, 0.03, b, 6)
    k.boule((x, y, r), (0.1, 0.12, 0.1), or_())


def char(phase=0.0, marche=False, dos=False):
    rz = (50 if dos else -48) if marche else -34
    saut = 0.02 * abs(math.sin(TAU * phase)) if marche else 0
    k = K(0, 0.1, rz, 1.0)
    planches, rouge = matiere('planchesC', '#6e4a2a', '#94683c', 4), matiere('caisseC', '#7c2020', '#ab3a2c', 3)
    # L'attelage
    for i, s in enumerate((-1, 1)):
        c = k.ici(1.12, 0.4 * s, 0, 0, e=0.82)
        if marche:
            c.marche = phase + 0.5 * i
        robe = matiere('alezanC', '#7a4526', '#a0623a', 3) if i else matiere('grisC', '#8b8680', '#bcb6ac', 3)
        cheval(c, robe, matiere('crinC', '#33201a', '#4c3228', 4))
        c.tour((0.5, 0, 1.0), [(0.33, -0.05), (0.36, 0), (0.33, 0.05)], rouge, 18, rot=(0, 62, 0))  # le collier
        k.baton((1.3, 0.62 * s, 0.72), (-0.1, 0.5 * s, 0.56), 0.035, 0.035, bois(), 7)
    k.baton((1.5, 0, 0.66), (-0.1, 0, 0.5), 0.045, 0.05, bois(), 8)
    # La caisse
    for x in (-0.15, -1.15):
        for s in (-1, 1):
            roue(k, x, 0.58 * s, 0.37, phase if marche else 0)
        k.baton((x, -0.55, 0.37), (x, 0.55, 0.37), 0.045, 0.045, bois(), 8)
    z = 0.52 + saut
    k.boite((-0.65, 0, z), (1.62, 0.92, 0.1), planches, 0.02)
    for s in (-1, 1):
        k.boite((-0.65, 0.46 * s, z + 0.17), (1.62, 0.07, 0.3), rouge, 0.02)
        k.boite((-0.65, 0.47 * s, z + 0.33), (1.68, 0.1, 0.06), or_(), 0.015)
        for x in (-1.25, -0.65, -0.05):  # les écus des flancs
            k.boule((x, 0.51 * s, z + 0.16), (0.1, 0.04, 0.1), or_())
    for x in (-1.46, 0.16):
        k.boite((x, 0, z + 0.17), (0.07, 0.92, 0.3), rouge, 0.02)
        k.boite((x, 0, z + 0.33), (0.1, 0.98, 0.06), or_(), 0.015)
    # Le tambour de guerre, à l'arrière
    k.tour((-1.08, 0, z + 0.06), [(0.34, 0), (0.39, 0.22), (0.34, 0.46)], matiere('tambourC', '#274a7e', '#3c68a6', 3), 24)
    k.tour((-1.08, 0, z + 0.5), [(0.36, 0), (0.36, 0.05), (0.02, 0.07)], matiere('peauC', '#d8c8a0', '#efe2c0', 3), 24)
    for h in (0.06, 0.48):
        k.tour((-1.08, 0, z + h), [(0.37, 0), (0.37, 0.05)], or_(), 24)
    # Le grand cor, dressé vers l'avant sur son chevalet
    for s in (-1, 1):
        k.baton((-0.2, 0.25 * s, z), (-0.1, 0, z + 0.86), 0.05, 0.045, bois(), 8)
    cor = matiere('corC', '#c98a24', '#f6c64e', 2.2, rugosite=0.35)
    pts = [(-0.72, 0, z + 0.42), (-0.5, 0, z + 0.52), (-0.24, 0, z + 0.72), (-0.02, 0, z + 1.02), (0.12, 0, z + 1.38)]
    k.courbe(pts, (0.05, 0.19), cor, 6, 14)
    k.tour((0.1, 0, z + 1.34), [(0.18, 0), (0.24, 0.12), (0.38, 0.25), (0.35, 0.26), (0.18, 0.1)], cor, 26, rot=(0, 22, 0))
    k.boule((0.14, 0, z + 1.46), (0.2, 0.2, 0.05), noir())
    for p, r in ((pts[1], 0.12), (pts[2], 0.155)):
        k.tour(p, [(r, -0.04), (r + 0.02, 0), (r, 0.04)], matiere('bagueC', '#a83024', '#d0503a', 3), 18, rot=(0, 52, 0))
    # L'étendard : un drap crème bordé d'or, et le soleil
    h = K(*k.ici(-0.62, 0, 0, 0).pt((0, 0, 0))[:2], 0, 1.0, saut) if hasattr(k, 'pt') else None
    if h is None:
        o = k.m @ Vector((-0.62, 0.12, 0))
        h = K(o.x, o.y, 0, 1.0, saut)
    h.baton((0, 0, 0.5), (0, 0, 3.25), 0.055, 0.045, bois(), 9)
    h.baton((-0.62, -0.02, 3.02), (0.62, -0.02, 3.02), 0.045, 0.045, or_(), 9)
    for s in (-1, 1):
        h.boule((0.64 * s, -0.02, 3.02), (0.075, 0.075, 0.075), or_())
    h.boule((0, 0, 3.32), (0.11, 0.11, 0.13), or_())
    v = 0.05 if marche else 0.02
    creme = matiere('drapC', '#d9c795', '#f4e8c4', 3)
    for l, z0, z1, y, mat in ((0.56, 3.0, 1.72, -0.04, or_()), (0.48, 2.97, 1.84, -0.085, creme)):
        etoffe(h, lambda t, l=l: -l, lambda t, l=l: l, lambda u, z0=z0: z0, lambda u, z1=z1: z1 + 0.24 * abs(u), y, mat, phase, v)
    sol = matiere('soleilC', '#d08a1c', '#f0b83c', 3)
    tourne = lambda r, n, a0=0.0: [(r * math.cos(a0 + TAU * i / n), 2.5 + r * math.sin(a0 + TAU * i / n)) for i in range(n + 1)]
    motif(h, tourne(0.15, 16), [(0.0, 2.5)] * 17, sol, phase, v)
    for i in range(8):
        a = TAU * i / 8
        p = lambda r, d: (r * math.cos(a + d), 2.5 + r * math.sin(a + d))
        motif(h, [p(0.19, -0.3), p(0.33, 0)], [p(0.19, 0.3), p(0.335, 0.01)], sol, phase, v)
    # Quatre rubans, un par peuple : bleu, vert, ardoise, rouge
    for i, (a, b) in enumerate((('#20306e', '#3a58b0'), ('#17502c', '#2f8a48'), ('#39424f', '#6a7688'), ('#8c1a16', '#c43226'))):
        x = (-0.6, -0.5, 0.5, 0.6)[i]
        s = 1 if x > 0 else -1
        b0 = 0.05 * math.sin(TAU * phase + i)
        h.courbe([(x, -0.06, 2.98), (x + 0.06 * s + b0, -0.08, 2.6), (x + 0.02 * s - b0, -0.08, 2.25), (x + 0.1 * s + b0, -0.08, 1.95)], (0.05, 0.03), matiere(f'ruban{i}', a, b, 3), 5, 8)
    return cadre(4.6, 1.42, 150)


FILMS_CHAR = dict(m=('marche', True, False), d=('marche-dos', True, True), r=('repos', False, False))


def exporter_char():
    ecrire(os.path.join(DOSSIER, 'ralliement.webp'), cellule(f'{SORTIE}/t_ralliement-fixe.png', 384, False), 'WEBP', 84)
    for q, (nom, _, _) in FILMS_CHAR.items():
        ecrire(os.path.join(DOSSIER, f'ralliement-{nom}.webp'), np.concatenate([cellule(f'{SORTIE}/t_ralliement-{q}{i}.png', 288, True) for i in range(8)], 1), 'WEBP', 80)


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else sys.argv[1:]
    if args != ['exporter']:
        for nom in args or ['fixe'] + [f'{q}{i}' for q in FILMS_CHAR for i in range(8)]:
            vider()
            try:
                if nom == 'fixe':
                    c = char()
                else:
                    _, marche, dos = FILMS_CHAR[nom[0]]
                    c = char(int(nom[1:]) / 8, marche, dos)
                rendre(f'{SORTIE}/t_ralliement-{nom}.png', pixels=int(os.environ.get('PIXELS', 768 if nom == 'fixe' else 576)), echantillons=int(os.environ.get('ECH', 12)), ombre_legere=nom != 'fixe', **c)
            except Exception:
                traceback.print_exc()
    if args == ['exporter'] or (not args and 'BROUILLON' not in os.environ):
        vider()
        exporter_char()
