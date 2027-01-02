"""Les bâtiments abîmés par un assaut, chez chaque peuple. Le modèle de chantier.py, sans échafaudage :

  python scripts/degats.py ferme:1 caserne_nain:2      (Python avec bpy, ou blender -b -P … -- … ; PIXELS, ECH)
:1, abîmé : des fissures, des trous, des gravats ; :2, très abîmé : un coin s'est effondré, et la charpente dépasse.
  python scripts/degats.py tout 0 4                    : la première de quatre parts de tous les rendus
  python scripts/degats.py exporter <dossier>          : les images du jeu (400 pixels), <nom>-abime.webp et <nom>-ruine.webp, et les
                                                         films de la fumée et de l'incendie (huit cases de 180 pixels)
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402
import bpy  # noqa: E402,F401  (avant bmesh, qui en dépend)
import chantier as C  # noqa: E402
from chantier import *  # noqa: E402,F403
from chantier import B, M, PLANS  # noqa: E402
from commun import ecrire, lire  # noqa: E402


def avec_fini(nom, action):
    """Construit ce bâtiment, et appelle `action(plan, peuple)` juste avant qu'il se tourne. Renvoie son cadre."""
    vrais = C.degager, C.couper, C.echafaudage, C.materiaux
    C.couper = C.echafaudage = C.materiaux = lambda *a, **k: None
    peuple = next((p for p in ('elfe', 'nain', 'orc') if nom.endswith('_' + p)), '')
    base = nom[: -len(peuple) - 1] if peuple else nom
    C.degager = lambda *a, **k: action(PLANS[base], peuple)
    try:
        return C.chantier(nom, 3)
    finally:
        C.degager, C.couper, C.echafaudage, C.materiaux = vrais


def touche(origine, direction):
    """Le premier point du bâtiment dans cette direction, et la perpendiculaire de sa surface."""
    dg = bpy.context.evaluated_depsgraph_get()
    ok, p, n, _, ob, _ = bpy.context.scene.ray_cast(dg, Vector(origine), Vector(direction).normalized())
    return (p, n, ob) if ok else None


def relies():
    """Les pièces reliées au sol, de proche en proche (par leurs boîtes)."""
    tous = list(C.boites())
    vus = {ob.name for ob, bas, _ in tous if bas[2] < 0.3}
    file = [x for x in tous if x[0].name in vus]
    while file:
        _, a, b = file.pop()
        for x in tous:
            if x[0].name not in vus and all(x[1][k] <= b[k] + 0.03 and x[2][k] >= a[k] - 0.03 for k in range(3)):
                vus.add(x[0].name)
                file.append(x)
    return vus


def morceaux(ob):
    """Sépare une pièce que la brèche a coupée en plusieurs."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    reste, groupes = set(bm.verts), []
    while reste:
        file, g = [reste.pop()], []
        while file:
            v = file.pop()
            g.append(v.index)
            for e in v.link_edges:
                w = e.other_vert(v)
                if w in reste:
                    reste.discard(w)
                    file.append(w)
        groupes.append(set(g))
    if 1 < len(groupes) < 40:
        for g in groupes:
            b = bm.copy()
            bmesh.ops.delete(b, geom=[v for v in b.verts if v.index not in g], context='VERTS')
            me = ob.data.copy()
            b.to_mesh(me)
            b.free()
            n = ob.copy()
            n.data = me
            n['coupe'] = 1
            bpy.context.scene.collection.objects.link(n)
        bm.free()
        bpy.data.objects.remove(ob)
        return
    bm.free()
    ob['coupe'] = 1


def tomber(avant):
    """Ce qui tenait, et que plus rien ne relie au sol, est tombé."""
    bpy.context.view_layer.update()
    apres = relies()
    for ob in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
        if ob.name not in apres and (ob.name in avant or ob.get('coupe')):
            bpy.data.objects.remove(ob)
    bpy.context.view_layer.update()


def breche(p, r, rng, bois_):
    """Une brèche : tout ce qui est dans cette boule bosselée a été emporté ; l'intérieur est noir, des poutres en dépassent."""
    outil = boule(pose(*p, 6 * rng.random(), 3 * rng.random()), r, r * 0.95, r * 0.9, suie(), 0.75, int(1000 * rng.random()))
    avant = relies()
    for ob, bas, haut in list(C.boites()):
        if ob == outil or haut[2] < 0.4:  # le terrain et la cour restent entiers
            continue
        proche = Vector([min(max(p[k], bas[k]), haut[k]) for k in range(3)])
        if (proche - p).length > r:
            continue
        if max((Vector((x, y, z)) - p).length for x in (bas[0], haut[0]) for y in (bas[1], haut[1]) for z in (bas[2], haut[2])) < 0.85 * r:
            bpy.data.objects.remove(ob)
            continue
        m = ob.modifiers.new('breche', 'BOOLEAN')
        m.object, m.operation, m.solver = outil, 'DIFFERENCE', 'EXACT'
        m.material_mode, m.use_hole_tolerant = 'TRANSFER', True
    dg = bpy.context.evaluated_depsgraph_get()
    for ob in [o for o in bpy.context.scene.objects if o.type == 'MESH' and any(m.type == 'BOOLEAN' and m.object == outil for m in o.modifiers)]:
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        ob.modifiers.clear()
        ob.data = me
        morceaux(ob)
    bpy.data.objects.remove(outil)
    tomber(avant)
    vue = Vector((0, math.cos(0.436), -math.sin(0.436)))
    poses = 0
    for i in range(14):  # les poutres cassées, accrochées à ce qui reste debout autour
        a = 2 * PI * rng.random()
        d = Vector((math.cos(a), 0, math.sin(a)))
        t = touche(p + d * r * (1.0 + 0.12 * rng.random()) - vue * 12, vue)
        if poses == 4 or not t or abs((t[0] - p).dot(vue)) > 0.9 * r or t[0].z < 0.4:
            continue
        poses += 1
        v = (-d + Vector((rng.random() - 0.5, 0, rng.random() - 0.5)) * 1.1).normalized()
        baton(t[0] - v * 0.06, t[0] + v * r * (0.45 + 0.5 * rng.random()) - vue * 0.1, 0.05, 0.028, bois_, 5)


def suie():
    return matiere('suie', '#2b2530', '#4d444e', 3)


def trou(p, n, r, rng, bois_):
    """Un trou noir aux bords cassés, d'où dépassent des planches."""
    a = n.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    a.translation = p - n * 0.02
    k = 9
    bord = [(r * (0.72 + 0.5 * rng.random()) * math.cos(2 * PI * i / k), r * (0.72 + 0.5 * rng.random()) * math.sin(2 * PI * i / k), 0.035) for i in range(k)]
    maillage('trou', [*bord, (0, 0, 0.03)], [(i, (i + 1) % k, k) for i in range(k)], suie(), place=a)
    for i in range(3):
        t = 2 * PI * rng.random()
        d = a.to_3x3() @ Vector((math.cos(t), math.sin(t), 0.5 * rng.random()))
        c = p + a.to_3x3() @ Vector((0.85 * r * math.cos(t), 0.85 * r * math.sin(t), 0.02))
        baton(c, c - d * r * (0.5 + 0.5 * rng.random()) + n * 0.07, 0.035, 0.012, bois_, 4)


def fissure(p, n, l, rng):
    """Une lézarde, qui descend en zigzag le long du mur."""
    cote = n.cross(Vector((0, 0, 1)))
    cote = cote.normalized() if cote.length > 0.2 else Vector((1, 0, 0))
    bas = cote.cross(n).normalized()
    bas = bas if bas.z < 0 else -bas
    q, r = p + n * 0.012, 0.03
    for i in range(5):
        s = q + bas * l / 5 + cote * 0.15 * (rng.random() - 0.5) * (1 if i % 2 else -1) * 2
        baton(q, s, r, r * 0.78, suie(), 4)
        if i == 2:
            baton(q, q + bas * l / 7 + cote * 0.17 * (1 if rng.random() > 0.5 else -1), r * 0.7, 0.004, suie(), 4)
        q, r = s, r * 0.78


def gravats(x, y, n, rng, pierre, bois_, large=0.5):
    for i in range(n):
        a, d, r = 2 * PI * rng.random(), large * rng.random() ** 0.6, 0.07 + 0.1 * rng.random()
        ob = B.rocher(x + d * 1.4 * math.cos(a), y + 0.7 * d * math.sin(a), 0.03 + 0.1 * (1 - d / large), r, r, r * 0.8, pierre, i + int(50 * x)) if hasattr(B, 'rocher') else None
        if ob is None:
            boite(pose(x + d * 1.4 * math.cos(a), y + 0.7 * d * math.sin(a), 0.0, 3 * rng.random(), 0.5 * rng.random(), 0.5 * rng.random()), 1.7 * r, 1.4 * r, 1.3 * r, pierre, 0.025)
    for i in range(max(1, n // 4)):
        a, l = 2 * PI * rng.random(), 0.3 + 0.35 * rng.random()
        c = Vector((x + large * (rng.random() - 0.5) * 2, y + large * 0.6 * (rng.random() - 0.5), 0.07))
        baton(c, c + Vector((l * math.cos(a), 0.6 * l * math.sin(a), 0.22 * rng.random())), 0.04, 0.032, bois_, 5)


def abimer(stade, graine):
    def action(plan, peuple):
        rng = hasard(graine)
        x0, x1, y = plan['devant']
        sommet = plan.get('sommet', plan['haut'])
        import peuples as P

        pierre = {'': lambda: pierres()[1], 'elfe': P.blanche, 'nain': lambda: P.granit()[1], 'orc': P.tronc}[peuple]()
        bois_ = planche()
        milieu, large = (x0 + x1) / 2, x1 - x0
        bpy.context.view_layer.update()
        # Les brèches : sur ce que la caméra voit en haut du bâtiment, loin les unes des autres
        vue = Vector((0, math.cos(0.436), -math.sin(0.436)))
        vus = []
        for _ in range(160):
            x, z = milieu + large * 0.62 * (2 * rng.random() - 1), sommet * (0.35 + 0.85 * rng.random())
            t = touche(Vector((x, y, z)) - vue * 12, vue)
            if t and t[0].z > 0.42 * sommet and t[0].y < y + 2.4:
                vus.append(t[0].copy())
        vus.sort(key=lambda q: -q.z - 0.5 * rng.random())
        choisis = []
        for r in (0.34,) if stade == 1 else (0.62, 0.48, 0.4):
            q = next((q for q in vus if all((q - c).length > 1.0 for c in choisis)), None)
            if q:
                choisis.append(q)
                breche(q, r, rng, bois_)
        # Des trous : dans la façade, et dans le toit
        for i in range(1 if stade == 1 else 2):
            x = x0 + large * (0.12 + 0.76 * rng.random())
            t = touche((x, y - 6, sommet * (0.3 + 0.4 * rng.random())), (0, 1, 0)) if i % 2 == 0 else touche((x, y + 0.25 + 0.7 * rng.random(), sommet + 4), (0, -0.25, -1))
            if t and t[0].z > 0.35:
                trou(t[0], t[1], (0.2 if stade == 1 else 0.27) * (0.8 + 0.4 * rng.random()), rng, bois_)
        for i in range(4 if stade == 1 else 6):
            t = touche((x0 + large * (i + 0.2 + 0.6 * rng.random()) / (4 if stade == 1 else 6), y - 6, sommet * (0.4 + 0.3 * rng.random())), (0, 1, 0))
            if t and t[0].z > 0.5 and abs(t[1].z) < 0.8:
                fissure(t[0], t[1], 0.42 + 0.25 * rng.random(), rng)
        gravats(milieu + large * 0.3 * (1 if graine % 2 else -1), y - 0.75, 9 if stade == 1 else 20, rng, pierre, bois_, 0.5 if stade == 1 else 0.75)
        if stade == 2:
            gravats(milieu - large * 0.3 * (1 if graine % 2 else -1), y - 0.9, 7, rng, pierre, bois_, 0.4)

    return action


def garnison(nom, stade):
    """La garnison : ses tentes déchirées, ses gravats."""
    peuple = nom.partition('_')[2]
    import importlib

    f = getattr(importlib.import_module('ville_peuples' if peuple else 'ville'), nom)
    cadre_ = f()
    C.PLANS['garnison'] = dict(devant=(-1.45, 1.45, -0.55), cote=None, haut=1.1)
    abimer(stade, 11 + len(peuple))(C.PLANS['garnison'], peuple)
    return cadre_


def enceinte(nom, stade):
    """L'enceinte : des brèches et des éboulis, tout autour."""
    import ville as V

    rng = hasard(21 + stade)
    bois_, pierre = planche(), planche() if nom == 'palissade' else pierres()[1]
    cadre_ = getattr(V, nom)()
    bpy.context.view_layer.update()
    n = 9 if stade == 1 else 17
    pts = V.tour_ellipse(n, 0.35)
    for i, (x, y) in enumerate(pts):
        if y < 0 and abs(x) < 2.6:  # la porte sud a son propre bâtiment
            continue
        h = {'palissade': 0.7, 'muraille': 0.66, 'muraille2': 0.9}[nom]
        r = h * (0.75 if stade == 1 else 1.35) * (0.85 + 0.35 * rng.random())
        breche(Vector((x, y, h * (1.0 if stade == 1 else 0.85))), r, rng, bois_)
        gravats(x + 0.2, y - 0.45, 5 if stade == 1 else 9, rng, pierre, bois_, 0.34 if stade == 1 else 0.5)
    return cadre_


PAR_PEUPLE = ('', '_elfe', '_nain', '_orc')
ENCEINTES = ('palissade', 'muraille', 'muraille2')
NOMS = [n + p for n in PLANS for p in ('', '_elfe', '_nain', '_orc')]
SUFFIXES = {1: 'abime', 2: 'ruine'}


def fumee(i, feu):
    """La fumée d'un incendie, en huit images qui bouclent ; avec ses flammes, ou seule."""
    noires = [matiere(f'fumee{k}', a, b, 2.2) for k, (a, b) in enumerate((('#2c2a30', '#4a4750'), ('#45424a', '#67646d'), ('#63606a', '#86838c')))]
    rng = hasard(5)
    for j in range(9):
        u = (i / 8 + j / 9) % 1
        x, g = 0.32 * (rng.random() - 0.5), rng.random()
        r = 0.34 * math.sin(PI * min(1, 0.16 + 0.9 * u)) ** 0.8
        if r > 0.03:
            boule(pose(x + 0.85 * u * u + 0.1 * math.sin(6 * u + 6 * g), 0, 0.3 + 2.6 * u, 6 * g), r * 1.1, r, r, noires[min(2, int(u * 3))], 0.5, j)
    if feu:
        vif, clair = matiere('feuD', '#f0641a', '#ffb03a', 3, lueur=1.5), matiere('feuD2', '#ffe17a', '#fff3b8', 3, lueur=1.9)
        for j in range(7):
            h = 0.55 + 0.3 * math.sin(2 * PI * (i / 8 + j * 0.37))
            x = -0.45 + 0.15 * j
            M.flamme(x, -0.25 - 0.1 * (j % 2), 0.0, 0.15, h * (1.25 - abs(x) * 1.2), vif, 0.1 * math.sin(2 * PI * (i / 8 + j / 3)))
            if 0 < j < 6:
                M.flamme(x, -0.42, 0.0, 0.08, 0.55 * h, clair)
    return dict(taille=3.8, centre_z=1.55, unites=90, sol_z=-9, aretes=False)


def reduire(a, t):
    """Réduction par moyenne de surface, comme dans images_cite.py."""
    p = a.astype(np.float64)
    p[..., :3] *= p[..., 3:]
    n = len(a)
    e = np.linspace(0, n, t + 1)

    def axe(x):
        c = np.concatenate([np.zeros((1, *x.shape[1:])), np.cumsum(x, 0)])
        i = np.floor(e).astype(int).clip(0, n - 1)
        return np.diff(c[i] + (c[i + 1] - c[i]) * (e - i)[:, None, None], axis=0) / (n / t)

    p = axe(axe(p).swapaxes(0, 1)).swapaxes(0, 1)
    p[..., :3] /= np.maximum(p[..., 3:], 1e-4)
    return p.clip(0, 1).astype(np.float32)


def fondu(a):
    """L'ombre s'efface avant le bord droit, au lieu d'être coupée net (page_cite.py)."""
    w = a.shape[1]
    bord = np.clip((w - 2 - np.arange(w)) / (w * 0.13), 0, 1)[None, :]
    a[..., 3] = np.where(a[..., 3] < 0.6, a[..., 3] * bord, a[..., 3])
    return a


def exporter(dossier):
    os.makedirs(dossier, exist_ok=True)
    for nom in TOUS:
        for s, suffixe in SUFFIXES.items():
            f = fichier(nom, s)
            if not os.path.exists(f):
                print('manque', f)
                continue
            a = fondu(lire(f))
            jeu = 'muraille-haute' if nom == 'muraille2' else nom.replace('_', '-')
            if nom in ENCEINTES:
                ecrire(f'{dossier}/{jeu}-{suffixe}.webp', reduire(a, 1856)[186:1671], 'WEBP', 76)
            else:
                ecrire(f'{dossier}/{jeu}-{suffixe}.webp', reduire(a, 300 if nom.startswith('garnison') else 400), 'WEBP', 84)
    for nom in ('fumee', 'incendie'):
        ecrire(f'{dossier}/{nom}.webp', np.concatenate([reduire(lire(os.path.join(M.SORTIE, 'cite', f'{nom}_{i}.png')), 180) for i in range(8)], 1), 'WEBP', 82)


TOUS = [*NOMS, *(f'garnison{p}' for p in PAR_PEUPLE), *ENCEINTES]


def fichier(nom, stade):
    return os.path.abspath(os.path.join(M.SORTIE, 'cite', f'{nom}_{SUFFIXES[stade]}.png'))


if __name__ == '__main__':
    import traceback

    args = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else sys.argv[1:]
    if args[0] == 'exporter':
        vider()
        exporter(args[1])
        args = []
    if args and args[0] == 'tout':  # tout k n : la k-ième part sur n, sans refaire ce qui existe
        k, n = int(args[1]), int(args[2])
        args = [*(f'{x}:{s}' for x in reversed(TOUS) for s in (1, 2)), *(f'{x}@{i}' for x in ('fumee', 'incendie') for i in range(8))][k::n]
        args = [a for a in args if '@' in a or not os.path.exists(fichier(a.split(':')[0], int(a.split(':')[1])))]
    for nom in args:
        if '@' in nom:
            x, i = nom.split('@')
            vider()
            rendre(os.path.abspath(os.path.join(M.SORTIE, 'cite', f'{x}_{i}.png')), pixels=int(os.environ.get('PIXELS', 300)), echantillons=8, ombre=False, **fumee(int(i), x == 'incendie'))
            continue
        nom, _, stade = nom.partition(':')
        vider()
        try:
            special = enceinte if nom in ENCEINTES else garnison if nom.startswith('garnison') else None
            r = special(nom, int(stade)) if special else avec_fini(nom, abimer(int(stade), NOMS.index(nom) * 7 + 3))
            rendre(fichier(nom, int(stade)), pixels=int(os.environ.get('PIXELS', 2400 if special is enceinte else 800)), echantillons=int(os.environ.get('ECH', 24)), ombre_legere=True, **r)
        except Exception:
            traceback.print_exc()
