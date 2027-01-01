"""Les attaques des troupes, à l'échelle commune : blender -b --factory-startup -P scripts/gestes.py -- archer@0 cavalier@3
On garde le modèle fixe, on refait ses bras, puis on tourne ce qu'il tient, son corps et sa monture. Six images, la première est le repos.
Au combat, tes troupes sont à gauche : elles frappent vers la droite. → rendus/echelle/<nom>@<i>.png"""
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import echelle as E  # noqa: E402
import modeles as MO  # noqa: E402
import rangs  # noqa: E402
import rangs2  # noqa: E402
import troupes  # noqa: E402
from commun import *  # noqa: E402,F403
from troupes import SUIVI, R, ivoire, lampe  # noqa: E402

DECALAGE = -0.62  # le personnage est à gauche de son film : le coup part à droite


def appliquer(obs, t):
    for ob in obs:
        ob.matrix_world = t @ ob.matrix_world


def dans(k, t):
    """La transformation `t`, pensée dans le repère `k`, pour des objets du monde."""
    return k.m @ t @ k.m.inverted()


def autour(q, rx=0, ry=0, rz=0, d=(0, 0, 0), roule=0):
    """Tourne autour de `q` ; `roule` : d'abord sur lui-même, pour montrer le plat d'une lame."""
    return pose(*(Vector(q) + Vector(d)), R(rz), R(rx), R(ry)) @ pose(0, 0, 0, R(roule)) @ pose(*[-v for v in q])


def centre(ob, k):
    if ob.type != 'MESH':
        return k.m.inverted() @ ob.matrix_world.translation
    return k.m.inverted() @ (ob.matrix_world @ (sum((Vector(c) for c in ob.bound_box), Vector()) / 8))


def tenu(obs, k, s, x=0.38, y=-0.1):
    """Ce que la main `s` tient : ce qui est de son côté, devant le corps, et pas posé au sol."""
    return [ob for ob in obs if (q := centre(ob, k)).x * s > x and q.y < y and q.z > 0.06]


def bouger(h, obs, s, main, x=0.38, y=-0.1, **t):
    """La main `s` va en `main`, et ce qu'elle tient tourne avec elle."""
    objet = tenu([ob for ob in obs if ob not in h.pieces[-1] and ob not in h.pieces[1]], h.k, s, x, y)
    vieux, m0 = h.pieces[s], h.mains[s]
    obs = [ob for ob in obs if ob not in vieux]
    h.bras(s, main)
    appliquer(objet, dans(h.k, autour(m0, d=Vector(main) - m0, **t)))
    return obs + h.pieces[s]


def scene():
    return list(bpy.context.scene.objects)


def tir(i):
    """Il bande son arc, lâche la flèche, et en reprend une. Tout le modèle est retourné : il vise à droite."""
    h, a = SUIVI['h'], SUIVI['arc']
    k = h.k
    recul = (0, 0.13, 0.27, 0.16, 0.1, 0.03)[i]
    main = h.mains[1] + Vector((recul, (0, 0.02, 0.05, 0.1, 0.06, 0)[i], (0, 0.02, 0.05, 0.04, 0, 0)[i]))
    h.bras(1, main)
    for ob in a['corde']:
        bpy.data.objects.remove(ob)
    milieu = a['bouts'][0].lerp(a['bouts'][1], 0.5)
    tire = a['tire'] + Vector((recul, 0, 0)) if i in (0, 1, 2, 5) else milieu + Vector((-0.05 if i == 3 else 0, 0, 0))
    for q in a['bouts']:
        k.baton(q, tire, 0.012, 0.012, a.get('mat') or ivoire(), 5)
    vole = (0, recul, recul, -0.7, -1.0, recul)[i]
    g = 1.9 if i in (3, 4) else 1  # en vol, plus épaisse : elle doit se voir en petit
    y, z = a['tire'].y, a['tire'].z
    appliquer(a['fleche'], dans(k, pose(vole, y, z) @ Matrix.Diagonal((1, g, g, 1)) @ pose(0, -y, -z)))
    bpy.context.view_layer.update()
    tous = list(bpy.context.scene.objects)
    corps = [ob for ob in tous if i not in (3, 4) or ob not in a['fleche']]
    appliquer(corps, dans(k, autour((0, 0, 0), ry=(0, 3, 6, -4, -2, 0)[i], rz=(0, -9, -18, -18, -12, -4)[i], d=((0, 0.01, 0.02, -0.02, -0.01, 0)[i], 0, 0))))
    x = k.m.translation.x
    appliquer(tous, pose(DECALAGE, 0, 0) @ pose(x, 0, 0) @ Matrix.Scale(-1, 4, (1, 0, 0)) @ pose(-x, 0, 0))


def charge(i):
    """La monture se cabre, puis bondit ; la lance s'abaisse et frappe."""
    h, k, c = SUIVI['h'], SUIVI['monture'], SUIVI['h'].k
    d = Vector(((0, 0, 0), (-0.04, 0.2, 0.12), (-0.04, 0.16, 0.1), (0.06, -0.12, 0.14), (0.06, -0.08, 0.12), (0, -0.04, 0.04))[i])
    homme = bouger(h, scene()[SUIVI['n'] :], -1, h.mains[-1] + d, rx=(0, 26, 50, 69, 69, 34)[i], rz=(0, 0, 0, 6, 6, 0)[i])
    appliquer(homme, dans(c, autour((0, 0, 0.5), rx=(0, -4, -6, 14, 11, 3)[i], rz=(0, 10, 22, 26, 24, 8)[i])))
    bond(k, i)


def bond(k, i):
    bpy.context.view_layer.update()
    tout = scene()
    appliquer(tout, dans(k, autour((-0.5, 0, 0.1), ry=(0, -8, -13, 3, 1, 0)[i], rz=(0, 8, 16, 20, 18, 6)[i], d=((0, 0.04, 0.12, 0.28, 0.23, 0.08)[i], 0, (0, 0, 0, 0.05, 0, 0)[i]))))
    appliquer(tout, pose(DECALAGE, 0, 0))


def hache(i, haut=0):
    """Le loup bondit, et la hache s'abat."""
    h, k, c = SUIVI['h'], SUIVI['monture'], SUIVI['h'].k
    main = ((-0.62, -0.14, 1.12), (-0.54, 0.0, 1.28), (-0.48, 0.1, 1.34), (-0.4, -0.58, 1.0), (-0.38, -0.56, 0.84), (-0.56, -0.26, 1.06))[i]
    main = (*main[:2], main[2] - (haut if i in (1, 2) else 0))
    homme = bouger(h, scene()[SUIVI['n'] :], -1, main, rx=(0, -14, -34, 58, 84, 16)[i], roule=(0, 0, 0, 75, 75, 0)[i], ry=(0, 0, 8, 14, 14, 2)[i])
    appliquer(homme, dans(c, autour((0, 0, 0.5), rx=(0, -5, -9, 14, 14, 3)[i], rz=(0, 6, 10, 34, 34, 8)[i])))
    bond(k, i)


def cor(i):
    """Le loup hurle, l'orc souffle dans sa corne : le son part vers l'ennemi."""
    h, k, c = SUIVI['h'], SUIVI['monture'], SUIVI['h'].k
    appliquer(scene()[SUIVI['n'] :], dans(c, autour((0, 0, 0.5), rx=(0, -6, -11, 9, 7, 2)[i], rz=(0, 3, 5, 12, 10, 3)[i])))
    bond(k, i)
    onde = matiere('onde', '#e8dcb0', '#fff8dc', 3, lueur=0.9)
    for x, r in {2: ((0.5, 0.16),), 3: ((0.6, 0.22), (0.95, 0.34)), 4: ((0.95, 0.3), (1.35, 0.42))}.get(i, ()):
        p = [(x + r * math.cos(a) * 0.6, -0.7, 2.05 + r * 1.2 * math.sin(a)) for a in (-1.1, -0.7, -0.3, 0.1, 0.5, 0.9, 1.2)]
        for a, b in zip(p, p[1:]):
            baton(Vector(a), Vector(b), 0.05, 0.05, onde, 8)


def estoc(i):
    """Le coup de lance à pied."""
    h = SUIVI['h']
    d = Vector(((0, 0, 0), (0, 0.06, 0.08), (0.02, 0.32, 0.08), (0.1, -0.3, 0.1), (0.08, -0.2, 0.1), (0, 0, 0.06))[i])
    obs = bouger(h, scene(), -1, h.mains[-1] + d, rx=(0, 46, 78, 72, 74, 43)[i])
    appliquer(obs, dans(h.k, autour((0, 0, 0), rz=(0, 38, 56, 58, 56, 30)[i])))
    appliquer(obs, pose(DECALAGE + (0, -0.04, -0.1, 0.34, 0.28, 0.08)[i], 0, 0))


def taille(i):
    """L'épée levée, puis abattue."""
    h = SUIVI['h']
    main = ((-0.52, -0.3, 0.74), (-0.54, -0.12, 1.1), (-0.46, 0.0, 1.3), (-0.3, -0.58, 1.0), (-0.26, -0.56, 0.76), (-0.46, -0.36, 0.78))[i]
    obs = bouger(h, scene(), -1, main, rx=(0, -12, -38, 58, 92, 24)[i], roule=(0, 0, 0, 75, 75, 0)[i], ry=(0, 4, 10, 10, 8, 2)[i])
    appliquer(obs, dans(h.k, autour((0, 0, 0), rx=(0, -2, -4, 7, 8, 2)[i], rz=(0, 10, 16, 56, 58, 22)[i])))
    appliquer(obs, pose(DECALAGE + (0, -0.05, -0.1, 0.3, 0.28, 0.08)[i], 0, 0))


def carreau(i, tourne=(0, 24, 48, 50, 46, 18)):
    """L'arbalète se tourne vers l'ennemi, et le carreau part."""
    h, (a, trait) = SUIVI['h'], SUIVI['trait']
    vole = (0, 0, -0.06, 0.62, 1.05, 0)[i]
    g = 1.7 if i in (3, 4) else 1
    appliquer(trait, dans(a, pose(vole, 0, 0.12) @ Matrix.Diagonal((1, g, g, 1)) @ pose(0, 0, -0.12)))
    bpy.context.view_layer.update()
    obs = scene()
    recul = (0, 0, 0.02, -0.07, -0.04, 0)[i]
    appliquer([ob for ob in obs if ob not in trait or i not in (3, 4)], dans(h.k, autour((0, 0, 0), rx=(0, 0, 3, -7, -4, 0)[i])))
    appliquer(obs, dans(h.k, autour((0, 0, 0), rz=tourne[i])))
    appliquer([ob for ob in obs if ob not in trait or i not in (3, 4)], pose(recul, 0, 0))
    appliquer(obs, pose(DECALAGE, 0, 0))


def lancer(i):
    """Le gros carreau, lancé à deux mains."""
    h, (k, trait) = SUIVI['h'], SUIVI['trait']
    d = Vector(((0, 0, 0), (-0.1, 0.04, 0.12), (-0.16, 0.08, 0.24), (0.14, -0.06, 0.2), (0.1, -0.04, 0.1), (-0.04, 0, 0.04))[i])
    for s in (-1, 1):
        h.bras(s, h.mains[s] + d)
    appliquer(trait, dans(k, pose(*(d + Vector(((0, 0, 0, 0.45, 0.95, 0)[i], 0, 0))))))
    bpy.context.view_layer.update()
    obs = scene()
    appliquer([ob for ob in obs if ob not in trait or i not in (3, 4)], dans(k, autour((0, 0, 0), ry=(0, -6, -11, 9, 6, 0)[i], rz=(0, 6, 10, 16, 12, 4)[i])))
    appliquer(obs, pose(DECALAGE, 0, 0))


BLEU, FEU, VIOLET, OR = ('#2488f0', '#a8e0ff'), ('#ff6a10', '#ffd860'), ('#a04cff', '#dcb0ff'), ('#ffc040', '#fff2b8')
VERT, ESPRIT, RUNE, ROUGE, EAU = ('#50e060', '#d0ffc0'), ('#38c8b0', '#a0ffe8'), ('#38b8ff', '#a8ecff'), ('#e02820', '#ff8060'), ('#2c9cf0', '#98e0ff')
# Le sort de chacun : sa forme, sa couleur, et les mains qui bougent (le bâton à gauche de l'image, le reste à droite)
SORTS = {
    'mage': ('boule', BLEU, 'gd'), 'mage2': ('boule', BLEU, 'gd'), 'mage3': ('boule', FEU, 'gd'), 'mage4': ('eclat', VIOLET, 'gd'), 'mage5': ('etoile', VIOLET, 'g'),
    'druide': ('feuille', VERT, 'gd'), 'druide2': ('boule', EAU, ''), 'druide3': ('feuille', VERT, 'gd'), 'druide4': ('feuille', ('#ff70a8', '#ffc4dc'), 'g'), 'druide5': ('feuille', VERT, 'gd'),
    'pretre': ('etoile', OR, 'g'), 'pretre2': ('etoile', OR, 'g'), 'pretre3': ('boule', FEU, 'gd'), 'pretre4': ('etoile', OR, 'gd'), 'pretre5': ('etoile', OR, ''),
    'chaman_orc': ('boule', VERT, 'gd'), 'chaman_orc2': ('eclat', ('#e4d9bd', '#fff8e4'), 'gd'), 'chaman_orc3': ('esprit', ESPRIT, 'g'), 'chaman_orc4': ('onde', ROUGE, 'g'), 'chaman_orc5': ('esprit', ESPRIT, 'd'),
    'runiste': ('rune', RUNE, 'g'), 'runiste2': ('rune', RUNE, 'g'), 'runiste3': ('rune', RUNE, 'gd'), 'runiste4': ('rune', ('#20d0c0', '#a0fff0'), 'gd'), 'runiste5': ('rune', RUNE, ''),
    'arcaniste': ('etoile', OR, ''), 'arcaniste2': ('boule', VIOLET, ''), 'arcaniste3': ('etoile', ('#58a8ff', '#c8e8ff'), ''), 'arcaniste4': ('etoile', OR, 'gd'), 'arcaniste5': ('etoile', OR, ''),
}


def sort(i, nom):
    """Il prend son élan, le sort grandit devant lui, puis file vers l'ennemi."""
    forme, coul, mains = SORTS[nom]
    h, obs = SUIVI['h'], scene()
    if 'g' in mains:
        d = Vector(((0, 0, 0), (0, 0.04, 0.12), (0.02, 0.1, 0.24), (-0.1, -0.06, 0.2), (-0.08, -0.04, 0.12), (0, 0, 0.03))[i])
        obs = bouger(h, obs, -1, h.mains[-1] + d, rx=(0, -6, -12, 14, 11, 3)[i], ry=(0, -3, -6, -3, -2, 0)[i])
    if 'd' in mains:
        d = Vector(((0, 0, 0), (-0.02, 0, 0.1), (-0.04, 0.02, 0.18), (0.12, -0.1, 0.16), (0.1, -0.08, 0.1), (0, 0, 0.03))[i])
        obs = bouger(h, obs, 1, h.mains[1] + d, 0.34, -0.2)
    appliquer(obs, dans(h.k, autour((0, 0, 0), rx=(0, -3, -6, 7, 5, 1)[i], ry=(0, -3, -6, 8, 6, 1)[i], rz=(0, 6, 10, 12, 10, 4)[i])))
    appliquer(obs, pose(DECALAGE, 0, (0, 0.02, 0.05 if mains else 0.1, 0, 0, 0)[i]))
    if i in (0, 5):
        return
    x, r = ((0, 0), (0.25, 0.09), (0.3, 0.17), (0.85, 0.2), (1.55, 0.2))[i]
    k = troupes.K(x, -0.75, 0, 1, 1.15 if h.race == 'nain' else 1.4)
    l = matiere('sort', *coul, 3, lueur=1.3)
    if i > 2 and forme not in ('onde', 'eclat'):  # la traîne
        for z, u in ((0, 1), (0.1, 0.62), (-0.1, 0.62)):
            k.baton((-0.06, 0.04, z), (-0.06 - 0.5 * u, 0.04, z * 1.3), 0.075 * u + 0.02, 0.012, l, 8)
    if forme == 'etoile':
        rangs2.etoile(k, (0, 0, 0), r * 1.7, l)
    elif forme == 'rune':
        k.plaque((0, 0.03, -r * 1.25), [(-r, 0), (r, 0), (r * 1.1, r * 1.7), (r * 0.5, r * 2.5), (-r * 0.5, r * 2.5), (-r * 1.1, r * 1.7)], 0.08, matiere('gol1', '#6f7078', '#92939a', 1.8), biseau=0.015)
        rangs2.rune(k, (0, -0.06, -r * 0.85), r * 1.7, l, 2, 0.034)
    elif forme == 'feuille':
        for j in range(5):
            a = 2 * math.pi * j / 5 + 0.5 * i
            k.plume((0, 0, 0), (math.cos(a), 0, math.sin(a)), r * 1.6, r * 0.9, l)
        k.boule((0, -0.04, 0), r * 0.4, matiere('coeur', '#f0ffc0', '#ffffff', 3, lueur=1))
    elif forme == 'eclat':
        for z, dx in ((0, 0.1), (0.16, -0.08), (-0.16, -0.08)):
            k.baton((dx, 0, z), (dx + r * 1.7, 0, z), r * 0.34, 0.004, l, 6)
            k.baton((dx, 0, z), (dx - r * 1.1, 0, z), r * 0.34, 0.004, l, 6)
    elif forme == 'esprit':
        k.boule((0, 0, 0), (r * 1.1, r, r * 1.1), l)
        for s in (-1, 1):
            k.boule((0.1 * r + 0.42 * r * s, -r * 0.9, 0.15 * r), (r * 0.2, r * 0.16, r * 0.3), matiere('creux', '#0c3c3c', '#145050', 3))
    elif forme == 'onde':
        for dx, e in ((0, 1), (-0.3, 0.72)) if i > 2 else ((0, 1),):
            p = [(dx + r * 1.1 * e * math.cos(a), 0, r * 2 * e * math.sin(a)) for a in (-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2)]
            k.tube(p, (0.05, 0.05), l, 8)
    else:
        k.boule((0, 0, 0), r, l)
    lampe(x, -1.3, 1.4, 5, (1, 0.9, 0.8))


GESTES = {'guerrier': estoc, 'archer': tir, 'cavalier': charge, 'paladin': taille, 'arbaletrier': carreau, 'chevaucheur': hache}
PROPRES = {'arbaletrier4': lancer, 'chevaucheur3': cor, 'chevaucheur5': lambda i: hache(i, 0.17)}


def geste(nom, i):
    if nom in SORTS:
        return sort(i, nom)
    if nom == 'archer3':  # son empennage part avec la flèche
        SUIVI['arc']['fleche'] += scene()[-2:]
    return (PROPRES.get(nom) or GESTES[nom.rstrip('2345')])(i)


if __name__ == '__main__':
    troupes.cadre = rangs.cadre = rangs2.cadre = E.commune
    for nom in sys.argv[sys.argv.index('--') + 1 :]:
        vider()
        SUIVI.clear()
        try:
            n, i = nom.split('@')
            r = (getattr(rangs, n, None) or getattr(rangs2, n, None) or getattr(troupes, n))()
            bpy.context.view_layer.update()
            geste(n, int(i))
            rendre(os.path.abspath(os.path.join(MO.SORTIE, os.environ.get('DOSSIER', 'echelle'), nom + '.png')), pixels=int(os.environ.get('PIXELS', 260)), echantillons=int(os.environ.get('ECH', 4)), **r)
        except Exception:
            traceback.print_exc()
