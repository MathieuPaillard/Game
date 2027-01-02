"""La garnison et la statue des héros, pour les Elfes, les Nains et les Orcs (les Humains gardent celles de ville.py), au même cadre.

  python scripts/ville_peuples.py garnison-elfe heros-orc      (Python avec bpy ; PIXELS, ECH) ; sans nom : les six
→ rendus/cite/<nom>.png, puis src/ui/images/cite/<nom>.webp (300 pixels).

La garnison reprend les tentes du campement et la bannière de l'armée ; la statue, le guerrier de rang V du peuple.
"""
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import armees_peuples as A  # noqa: E402
import campement as C  # noqa: E402
import peuples as P  # noqa: E402
import rangs_elfes  # noqa: E402
import rangs_nains  # noqa: E402
import rangs_orcs  # noqa: E402
from troupes import K, R, bois  # noqa: E402
from ville import *  # noqa: E402,F403
from ville import M, PETIT  # noqa: E402


def scene():
    return set(bpy.context.scene.objects)


def place(faire, x, y, e=1.0, rz=0.0, z=0.0, de=(0, 0)):
    """Ce que dessine `faire` autour de `de`, posé en (x, y), à l'échelle `e`. Renvoie ses objets."""
    avant = scene()
    faire()
    bpy.context.view_layer.update()
    m = pose(x, y, z, R(rz)) @ Matrix.Scale(e, 4) @ Matrix.Translation((-de[0], -de[1], 0))
    obs = scene() - avant
    for ob in obs:
        ob.matrix_world = m @ ob.matrix_world
    return obs


def sol(mat, graine):
    butte(1.85, 0.26, mat, graine, 0.92)


def herbe(mat, graine, n=14, dedans=1.6):
    with fin():
        touffes(hasard(graine), 1.7, 0, mat, n, lambda x, y: x * x + y * y < dedans)


def banniere(p, x, y, e=0.6):
    place(lambda: A.etendard(p), x, y, e, de=(0, 0.35))


def ratelier(armes):
    """Deux montants, une traverse, et ce qu'on y appuie."""
    for x in (-1.45, -0.72):
        baton((x, -0.62, 0), (x, -0.62, 0.66), 0.05, 0.045, bois(), 7)
    baton((-1.54, -0.62, 0.56), (-0.63, -0.62, 0.56), 0.04, 0.04, bois(), 7)
    for i, x in enumerate((-1.3, -1.08, -0.87)):
        armes(K(x, -0.74, 0, 1.0), i)


# --- Les garnisons ---


def garnison_elfe():
    sol(matiere('mousseE', '#3f6a3c', '#5d8c50', 1.8), 81)
    place(lambda: C.tente_elfe(1), -0.68, 0.6, 0.72, de=(-0.8, 0.75))
    place(lambda: C.tente_elfe(1), 0.82, 0.72, 0.6, de=(-0.8, 0.75))
    banniere('elfe', 0.08, 1.05, 0.66)
    C.foyer(0.12, -0.5, 0.1, [matiere('lueurE', '#4ca8f0', '#b4e4ff', 2.5, lueur=0.7), matiere('lueurE2', '#7cc4fa', '#c8ecff', 2.5, lueur=0.85)], 0.28)
    arg = P.argent()

    def lame(k, i):
        k.baton((0, 0, 0.02), (0.01, 0.1, 0.3), 0.04, 0.04, bois(), 7)
        k.plaque((0.01, 0.11, 0.28), [(-0.05, 0), (0.05, 0), (0.1, 0.3), (0.14, 0.72), (0.02, 0.4)], 0.05, arg, (-8, 0, 0), 0.01)
    ratelier(lame)
    # Un arc et son carquois, contre une souche
    k = K(1.2, -0.5, 0, 1.0)
    k.tour((0, 0.05, 0), [(0.26, 0), (0.2, 0.08), (0.19, 0.26), (0.02, 0.27)], bois(), 14)
    k.courbe([(-0.1, -0.24, 0.02), (-0.3, -0.2, 0.3), (-0.3, -0.16, 0.66), (-0.08, -0.12, 0.96)], (0.035, 0.03), P.vivant(), 5, 8)
    k.baton((0.14, -0.2, 0.02), (0.2, -0.1, 0.5), 0.09, 0.1, matiere('cuirE', '#4f7a3c', '#74a256', 3), 12)
    for i in range(3):
        k.plume((0.17 + 0.05 * i, -0.11, 0.48), (0.1 * (i - 1), 0, 1), 0.24, 0.1, arg)
    herbe(P.feuillage(1), 5)
    return fini(centre_z=0.85, angle=-8, **PETIT)


def garnison_nain():
    sol(matiere('rocheN', '#57534e', '#77726a', 1.8), 81)
    place(lambda: C.tente_naine(1), -0.66, 0.58, 0.72, de=(-0.85, 0.72))
    place(lambda: C.tente_naine(1), 0.86, 0.72, 0.58, de=(-0.85, 0.72))
    banniere('nain', 0.1, 1.05, 0.66)
    C.foyer(0.12, -0.5, 0.1, [matiere('braiseC', '#ff7a1c', '#ffc24a', 2.5, lueur=0.75), matiere('braiseC2', '#ffa020', '#ffd860', 2.5, lueur=0.9)], 0.28)
    gr, br = matiere('tetesN', '#77736c', '#a19b90', 1.9), P.bronze()

    def maillet(k, i):
        k.baton((0, 0, 0.02), (0.01, 0.14, 0.92), 0.04, 0.04, bois(), 7)
        k.boite((0.01, 0.14, 0.94), (0.3, 0.17, 0.19), gr, 0.03)
        k.boite((0.01, 0.14, 0.94), (0.07, 0.19, 0.21), br, 0.01)
    ratelier(maillet)
    # Le pavois à la montagne, devant une enclume
    k = K(1.2, -0.52, 0, 1.0)
    f = lambda e: [(-0.3 * e, 0), (0.3 * e, 0), (0.34 * e, 0.42 * e), (0.2 * e, 0.68 * e), (-0.2 * e, 0.68 * e), (-0.34 * e, 0.42 * e)]
    k.plaque((0, -0.05, 0.02), f(1), 0.09, br, (-12, 0, 0), 0.02)
    k.plaque((0, -0.1, 0.075), f(0.82), 0.06, matiere('ardoise', '#4a5260', '#6e7888', 2.2), (-12, 0, 0), 0.02)
    k.plaque((0, -0.14, 0.15), [(-0.2, 0), (0.2, 0), (0.08, 0.2), (0.03, 0.14), (-0.05, 0.3)], 0.05, br, (-12, 0, 0), 0.01)
    place(lambda: P.enclume(0, 0, 0.8), 0.62, -0.95, 0.75)
    for i, (x, y, r) in enumerate(((-1.55, -0.1, 0.15), (1.62, 0.1, 0.17), (1.5, 0.28, 0.12), (-0.2, -1.25, 0.1))):
        rocher(x, y, 0.03, r, r * 0.9, r, pierres()[i % 3], i)
    return fini(centre_z=0.85, angle=-8, **PETIT)


def garnison_orc():
    sol(matiere('terreO', '#6b4f38', '#8d6b4a', 1.6), 81)
    place(lambda: C.tente_orc(1), -0.68, 0.6, 0.72, de=(-0.85, 0.75))
    place(lambda: C.tente_orc(1), 0.84, 0.74, 0.58, de=(-0.85, 0.75))
    banniere('orc', 0.1, 1.05, 0.66)
    C.foyer(0.12, -0.5, 0.1, [matiere('braiseC', '#ff7a1c', '#ffc24a', 2.5, lueur=0.75), matiere('braiseC2', '#ffa020', '#ffd860', 2.5, lueur=0.9)], 0.3)
    noirci = matiere('ferO', '#4c4a52', '#7c7a84', 3, rugosite=0.5)

    def cognee(k, i):
        k.baton((0, 0, 0.02), (0.01, 0.14, 1.0), 0.042, 0.042, P.tronc(), 7)
        for s in (-1, 1) if i == 1 else (1 if i else -1,):
            k.plaque((0.03 * s, 0.13, 0.82), [(0, -0.07), (0.2 * s, -0.19), (0.27 * s, 0.02), (0.2 * s, 0.21), (0, 0.07)][:: s], 0.06, noirci, (0, 0, 0), 0.012)
    ratelier(cognee)
    # Un bouclier de bois cerclé de fer, et des trophées
    k = K(1.24, -0.5, 0, 1.0)
    k.tour((0, 0.02, 0.34), [(0.02, 0), (0.33, 0), (0.33, 0.07), (0.02, 0.07)], noirci, 22, rot=(0, 78, 0))
    k.tour((0, -0.02, 0.34), [(0.02, 0), (0.26, 0), (0.26, 0.07), (0.02, 0.07)], P.rouge_o(), 22, rot=(0, 78, 0))
    k.boule((0, -0.12, 0.35), (0.09, 0.07, 0.09), P.osO())
    P.crane_o(0.72, -0.98, 0.12, 0.13)
    P.defense(-1.62, 0.1, 0, 1, 0.6)
    P.defense(1.66, 0.16, 0, -1, 0.6)
    herbe(matiere('herbeO', '#7d7a3c', '#a39a50', 2), 5, 10)
    return fini(centre_z=0.85, angle=-8, **PETIT)


# --- Les statues ---


def statue(module, nom, mat, z=0.7, e=0.77, garde=()):
    """Le guerrier de rang V, coulé d'une seule matière (sauf celles que `garde` nomme), debout sur son piédestal."""
    obs = place(getattr(module, nom), 0, 0.1, e, z=z)
    for ob in obs:
        if ob.type != 'MESH':
            bpy.data.objects.remove(ob)  # ses lumières
        elif not any(m and m.name.split('.')[0] in garde for m in ob.data.materials):
            ob.data.materials.clear()
            ob.data.materials.append(mat)


def heros_elfe():
    sol(matiere('mousseE', '#3f6a3c', '#5d8c50', 1.8), 83)
    bl, arg = P.blanche(), P.argent()
    for r, z, h, m in ((1.24, 0, 0.12, P.clair()), (0.96, 0.12, 0.12, bl)):
        tour_de(pose(0, 0.1, z), [(r, 0), (r, h * 0.7), (r - 0.05, h)], m, n=40)
    tour_de(pose(0, 0.1, 0.24), [(0.52, 0), (0.44, 0.1), (0.36, 0.26), (0.42, 0.38), (0.54, 0.46)], bl, n=32, onde=lambda a, i: 1 + 0.05 * math.cos(8 * a))
    tour_de(pose(0, 0.1, 0.66), [(0.55, 0), (0.55, 0.05)], arg, n=32)
    statue(rangs_elfes, 'danselame5', matiere('statueE', '#8fa4b4', '#eef6fa', 2.2, rugosite=0.25, bas=0.6, haut=3))
    for s in (-1, 1):
        banniere('elfe', 1.16 * s, 0.4, 0.58)
        P.lampadaire(0.98 * s, -0.72, 0.72, -s)
    for a in (-60, -25, 10, 40):  # des fleurs de lune au pied
        boule(pose(0.78 * math.sin(R(a)), 0.1 - 0.78 * math.cos(R(a)), 0.28), 0.07, 0.07, 0.06, P.lune(1.2))
    herbe(P.feuillage(1), 8, 18, 2.0)
    return fini(centre_z=1.0, angle=0, **PETIT)


def heros_nain():
    sol(matiere('rocheN', '#57534e', '#77726a', 1.8), 83)
    gr, br = matiere('granitS', '#5c5a58', '#8a8680', 2), P.bronze()
    for l, z, h in ((2.3, 0, 0.14), (1.75, 0.14, 0.14)):
        boite(pose(0, 0.1, z + h / 2), l, l * 0.86, h, gr, 0.03)
    boite(pose(0, 0.1, 0.48), 0.92, 0.84, 0.42, gr, 0.05)
    boite(pose(0, 0.1, 0.68), 1.04, 0.94, 0.08, br, 0.02)
    for i, x in enumerate((-0.27, 0, 0.27)):
        P.rune(pose(x, 0.1 - 0.43, 0.38), 0, 0, 0.19, i, matiere('runeS', '#ff9a2c', '#ffd060', 3, lueur=0.9))
    statue(rangs_nains, 'garde_pierre5', matiere('statueN', '#8a5626', '#dc9a50', 2.2, rugosite=0.35, bas=0.6, haut=3), z=0.72, e=0.8)
    for s in (-1, 1):
        banniere('nain', 1.16 * s, 0.4, 0.58)
        place(lambda: P.brasero(0, 0, 0.62), 0.98 * s, -0.78, 0.95)
        lampe(0.98 * s, -0.95, 0.95, 7, (1, 0.6, 0.25))
    for i, (x, y, r) in enumerate(((-1.5, -0.2, 0.14), (1.52, -0.14, 0.16), (-0.5, -1.2, 0.1), (0.62, -1.22, 0.12))):
        rocher(x, y, 0.03, r, r * 0.9, r, pierres()[i % 3], i)
    return fini(centre_z=1.0, angle=0, **PETIT)


def heros_orc():
    sol(matiere('terreO', '#6b4f38', '#8d6b4a', 1.6), 83)
    brut = matiere('rocO', '#4e4844', '#776e66', 1.8)
    tour_de(pose(0, 0.1, 0), [(1.22, 0), (1.16, 0.14), (0.9, 0.2)], brut, n=11, lisse=False)
    for i in range(9):  # un tertre de blocs mal taillés
        a = TAU * i / 9 + 0.2
        rocher(0.44 * math.cos(a), 0.1 + 0.4 * math.sin(a), 0.32, 0.26, 0.25, 0.24, brut, i)
    rocher(0, 0.1, 0.44, 0.52, 0.48, 0.28, brut, 20)
    statue(rangs_orcs, 'ravageur5', matiere('statueO', '#6e665f', '#c4b8aa', 1.8, bas=0.6, haut=3), z=0.66, e=0.77)
    for x, y, z, r in ((0, -0.5, 0.34, 0.17), (-0.48, -0.4, 0.26, 0.13), (0.48, -0.4, 0.26, 0.13)):
        P.crane_o(x, y, z, r)
    for s in (-1, 1):
        banniere('orc', 1.16 * s, 0.4, 0.58)
        x, y = 1.0 * s, -0.78
        baton((x, y, 0), (x, y, 0.5), 0.07, 0.09, P.tronc(), 8)
        tour_de(pose(x, y, 0.46), [(0.08, 0), (0.21, 0.12), (0.19, 0.16)], matiere('ferO', '#4c4a52', '#7c7a84', 3, rugosite=0.5), n=14)
        flamme(x, y, 0.55, 0.14, 0.44, matiere('braiseC', '#ff7a1c', '#ffc24a', 2.5, lueur=0.75), 0.05)
        lampe(x, y - 0.15, 0.95, 7, (1, 0.55, 0.2))
    herbe(matiere('herbeO', '#7d7a3c', '#a39a50', 2), 8, 12, 2.0)
    return fini(centre_z=1.0, angle=0, **PETIT)


TOUS = [f'{q}-{p}' for q in ('garnison', 'heros') for p in ('elfe', 'nain', 'orc')]


def exporter(nom):
    """Comme images_ville.py : l'ombre s'efface avant le bord droit, et l'image est réduite à 300 pixels."""
    import images_cite_outils as O
    from commun import ecrire, lire

    O.np = np
    f = os.path.join(M.SORTIE, '..', '..', 'src', 'ui', 'images', 'cite', nom + '.webp')
    ecrire(os.path.abspath(f), O.reduire(O.fondu(lire(os.path.abspath(os.path.join(M.SORTIE, 'cite', nom + '.png')))), 300).astype(np.float32), 'WEBP', 86)
    print(nom, os.path.getsize(f))


if __name__ == '__main__':
    noms = (sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else sys.argv[1:]) or TOUS
    os.makedirs(os.path.join(M.SORTIE, 'cite'), exist_ok=True)
    for nom in noms:
        vider()
        try:
            r = globals()[nom.replace('-', '_')]()
            rendre(ombre_legere=True, chemin=os.path.abspath(os.path.join(M.SORTIE, 'cite', nom + '.png')), pixels=int(os.environ.get('PIXELS', 600)), echantillons=int(os.environ.get('ECH', 16)), **r)
            if 'BROUILLON' not in os.environ:
                exporter(nom)
        except Exception:
            traceback.print_exc()
