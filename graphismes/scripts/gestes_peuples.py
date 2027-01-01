"""Les attaques des troupes de troupes_peuples.py, avec les gestes de gestes.py et quelques-uns de plus :

  blender -b --factory-startup -P scripts/gestes_peuples.py -- danselame@0 ravageur@3

Six images chacune, la première est le repos ; le coup part à droite. → rendus/echelle/<nom>@<i>.png
"""
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import gestes as G  # noqa: E402
import troupes_peuples as P  # noqa: E402
from commun import *  # noqa: E402,F403
from gestes import DECALAGE, SUIVI, appliquer, autour, bond, bouger, dans, scene  # noqa: E402

G.SORTS['chantelune'] = ('etoile', ('#4c90f0', '#c0e2ff'), 'gd')
G.SORTS['souffle_forge'] = ('boule', G.FEU, 'gd')


def deux_lames(i):
    """Il bondit : une lame s'abat, l'autre suit."""
    h = SUIVI['h']
    gauche = ((-0.62, -0.24, 1.0), (-0.58, -0.06, 1.2), (-0.48, 0.02, 1.32), (-0.3, -0.58, 1.02), (-0.24, -0.58, 0.78), (-0.52, -0.34, 0.92))[i]
    droite = ((0.56, -0.38, 0.6), (0.54, -0.24, 0.72), (0.5, -0.08, 0.9), (0.4, -0.3, 1.02), (0.22, -0.62, 0.96), (0.5, -0.42, 0.7))[i]
    obs = bouger(h, scene(), -1, gauche, rx=(0, -12, -36, 62, 92, 24)[i], roule=(0, 0, 0, 70, 70, 0)[i], ry=(0, 4, 12, 12, 8, 2)[i])
    obs = bouger(h, obs, 1, droite, rx=(0, -6, -20, -10, 66, 14)[i], roule=(0, 0, 0, 0, 60, 0)[i], ry=(0, -14, -34, -40, -52, -14)[i])
    appliquer(obs, dans(h.k, autour((0, 0, 0), rx=(0, -3, -6, 8, 10, 3)[i], rz=(0, 10, 18, 54, 60, 22)[i])))
    appliquer(obs, pose(DECALAGE + (0, -0.05, -0.1, 0.3, 0.34, 0.08)[i], 0, (0, 0, 0.08, 0.06, 0, 0)[i]))


def marteau(i):
    """Le marteau levé, puis abattu devant le pavois."""
    h = SUIVI['h']
    d = Vector(((0, 0, 0), (0, 0.14, 0.3), (0.06, 0.24, 0.42), (0.34, -0.34, 0.26), (0.38, -0.34, 0.14), (0.14, -0.1, 0.06))[i])
    obs = bouger(h, scene(), -1, h.mains[-1] + d, rx=(0, -12, -36, 52, 76, 18)[i], ry=(0, 4, 10, 8, 8, 2)[i])
    appliquer(obs, dans(h.k, autour((0, 0, 0), rx=(0, -2, -4, 7, 8, 2)[i], rz=(0, 10, 16, 56, 58, 18)[i])))
    appliquer(obs, pose(DECALAGE + (0, -0.05, -0.1, 0.3, 0.28, 0.08)[i], 0, 0))


def deux_mains(i):
    """La grande hache passe par-dessus l'épaule, puis s'abat : les deux mains suivent le manche."""
    h, (arme, c, d) = SUIVI['h'], SUIVI['arme']
    vers = ((-0.86, 0.06, 0.38), (-0.55, 0.4, 0.74), (-0.22, 0.62, 0.75), (-0.12, -0.94, 0.32), (-0.08, -0.96, -0.12), (-0.72, -0.34, 0.6))[i]
    vers = Vector(vers).normalized() if i else d
    saut = Vector(((0, 0, 0), (0.02, 0.02, 0.2), (0.06, 0.06, 0.36), (0, -0.14, 0.3), (0, -0.16, 0.06), (0, 0, 0.06))[i])
    t = Matrix.Translation(c + saut) @ d.rotation_difference(vers).to_matrix().to_4x4() @ Matrix.Translation(-c)
    for s in (-1, 1):
        h.bras(s, t @ h.mains[s])
    appliquer(arme, dans(h.k, t))
    bpy.context.view_layer.update()
    obs = scene()
    appliquer(obs, dans(h.k, autour((0, 0, 0), rx=(0, -4, -8, 9, 12, 3)[i], rz=(0, 10, 18, 52, 56, 20)[i])))
    appliquer(obs, pose(DECALAGE + (0, -0.05, -0.1, 0.22, 0.24, 0.06)[i], 0, 0))


def jet(i, tours):
    """Il lance son arme, qui file vers l'ennemi, puis en reprend une. `tours` : elle tournoie (une hache) ou file droit (un javelot)."""
    h, arme = SUIVI['h'], SUIVI['arme']
    k, m0 = h.k, h.mains[-1].copy()
    d = Vector(((0, 0, 0), (0.06, 0.16, 0.08), (0.14, 0.3, 0.1), (0.2, -0.3, 0.02), (0.26, -0.3, -0.24), (0.04, -0.02, 0))[i]) if tours else Vector(((0, 0, 0), (0.14, 0.06, 0.05), (0.3, 0.1, 0.1), (-0.14, -0.1, 0.06), (-0.08, -0.14, -0.14), (0.04, 0, 0))[i])
    h.bras(-1, m0 + d)
    vole = i in (3, 4)
    if not vole:
        appliquer(arme, dans(k, autour(m0, d=d, rx=(0, -14, -34, 0, 0, -4)[i] if tours else 0)))
    bpy.context.view_layer.update()
    corps = [ob for ob in scene() if ob not in arme] if vole else scene()
    if tours:
        appliquer(corps, dans(k, autour((0, 0, 0), rx=(0, -3, -6, 8, 9, 2)[i], rz=(0, 8, 14, 50, 54, 16)[i])))
        appliquer(corps, pose(DECALAGE + (0, -0.03, -0.06, 0.14, 0.12, 0.03)[i], 0, 0))
        if vole:  # en plein vol, de profil, un tour sur elle-même à chaque image
            q = k.P(m0)
            appliquer(arme, pose(0.75 if i == 3 else 1.6, -0.8, q.z + (0.16 if i == 3 else 0.0), 0, 0, R(130 if i == 3 else 250)) @ Matrix.Scale(1.15, 4) @ pose(-q.x, -q.y, -q.z))
        return
    appliquer(corps, dans(k, autour((0, 0, 0), ry=(0, 4, 8, -8, -8, -1)[i], rz=(0, -8, -16, 12, 14, 2)[i])))
    if vole:
        appliquer(arme, pose(*((-0.85, -0.3, 0.16) if i == 3 else (-1.6, -0.3, 0.1))) @ autour(tuple(k.P(m0)), ry=(14 if i == 3 else 24) * -1))
    # Comme l'archer, il est retourné : il vise à droite.
    x = k.m.translation.x
    appliquer(scene(), pose(DECALAGE, 0, 0) @ pose(x, 0, 0) @ Matrix.Scale(-1, 4, (1, 0, 0)) @ pose(-x, 0, 0))


R = G.R


def masse(i):
    """La monture bondit, et le marteau (ou la masse) s'abat."""
    h, k, c = SUIVI['h'], SUIVI['monture'], SUIVI['h'].k
    d = Vector(((0, 0, 0), (0.06, 0.14, 0.16), (0.12, 0.24, 0.22), (0.2, -0.4, 0.02), (0.22, -0.4, -0.14), (0.05, -0.1, 0))[i])
    homme = bouger(h, scene()[SUIVI['n'] :], -1, h.mains[-1] + d, rx=(0, -14, -34, 56, 82, 16)[i], ry=(0, 0, 8, 14, 14, 2)[i])
    appliquer(homme, dans(c, autour((0, 0, 0.5), rx=(0, -5, -9, 14, 14, 3)[i], rz=(0, 6, 10, 34, 34, 8)[i])))
    bond(k, i)


def crache(i):
    """Il lève sa torche, et souffle le feu sur l'ennemi."""
    h = SUIVI['h']
    torche = Vector(((0, 0, 0), (0.06, -0.04, 0.06), (0.16, -0.12, 0.1), (0.3, -0.34, 0.06), (0.3, -0.34, 0.04), (0.06, -0.06, 0.02))[i])
    obs = bouger(h, scene(), -1, h.mains[-1] + torche, rx=(0, 0, -6, 22, 20, 4)[i])
    appliquer(obs, dans(h.k, autour((0, 0, 0), rx=(0, -4, -9, 9, 8, 1)[i], rz=(0, 10, 18, 50, 50, 14)[i])))
    appliquer(obs, pose(DECALAGE + (0, -0.03, -0.06, 0.06, 0.05, 0)[i], 0, 0))
    if i not in (3, 4):
        return
    vif, pale = matiere('flammeJ', '#ff5410', '#ffb83c', 4, lueur=1.3), matiere('flammeP', '#ffc23c', '#fff4b0', 3, lueur=1.5)
    z, x0, long = 1.3 * h.k.e, DECALAGE + 0.52, 1.35 if i == 3 else 1.95
    for j in range(9):  # le jet s'élargit, et finit en volutes
        u = (j + 0.5) / 9
        r = 0.07 + (0.24 if i == 3 else 0.3) * u
        boule(pose(x0 + long * u, -0.85, z - 0.1 * u + 0.07 * math.sin(2.3 * j + i)), r, r * 0.8, r, vif if j % 3 else pale)
    baton(Vector((x0 - 0.06, -0.95, z)), Vector((x0 + long * 0.75, -1.1, z - 0.06)), 0.05, 0.15, pale, 12)
    for j in range(5):
        a = -0.9 + 0.45 * j
        q = Vector((x0 + long * 0.96, -0.85, z - 0.1))
        baton(q, q + Vector((0.42 * math.cos(a), 0, 0.42 * math.sin(a))), 0.13, 0.006, vif, 8)
    G.lampe(x0 + 0.8, -1.6, z, 14, (1, 0.6, 0.25))


GESTES = {
    'danselame': deux_lames, 'garde_pierre': marteau, 'ravageur': deux_mains,
    'sentinelle': G.tir, 'lanceur_de_haches': lambda i: jet(i, True), 'lanceur_de_javelots': lambda i: jet(i, False),
    'cavalier_de_cerf': G.charge, 'cavalier_de_belier': masse, 'cavalier_de_sanglier': masse,
    'chantelune': lambda i: G.sort(i, 'chantelune'), 'souffle_forge': lambda i: G.sort(i, 'souffle_forge'), 'crache_braise': crache,
}

if __name__ == '__main__':
    noms = sys.argv[sys.argv.index('--') + 1 :]
    for nom in [f'{n}@{i}' for n in GESTES for i in range(6)] if noms == ['tout'] else noms:
        vider()
        SUIVI.clear()
        try:
            n, i = nom.split('@')
            getattr(P, n)()
            bpy.context.view_layer.update()
            GESTES[n](int(i))
            rendre(os.path.abspath(os.path.join(G.MO.SORTIE, 'echelle', nom + '.png')), pixels=int(os.environ.get('PIXELS', 720)), echantillons=int(os.environ.get('ECH', 10)), ombre_legere=True, **G.E.commune())
        except Exception:
            traceback.print_exc()
