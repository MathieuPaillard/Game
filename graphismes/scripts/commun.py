"""Outils communs aux quatre modèles : matières, formes simples, caméra, lumière et rendu.

Tout est construit par le code : aucun modèle, aucune texture téléchargée.
Repère : x vers la droite, y vers le fond, z vers le haut.
"""
import math
import os
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

# La carte du jeu dessine ses socles en ellipses d'environ 0,4 de rapport : une caméra inclinée d'autant tombe juste.
INCLINAISON = math.radians(25)


def vider():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATIERES.clear()


def rgb(hexa):
    """Une couleur « #rrggbb », en valeurs linéaires (celles que Blender attend)."""
    h = hexa.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i : i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


MATIERES = {}


def matiere(nom, sombre, clair, echelle=3.0, lueur=0.0, rugosite=0.85, bas=None, haut=None):
    """Une matière « peinte » : deux teintes mêlées par taches, et le bas de l'objet plus sombre (de z=bas à z=haut)."""
    if nom in MATIERES:
        return MATIERES[nom]
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    nt = m.node_tree
    n, l = nt.nodes, nt.links
    bsdf = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Roughness'].default_value = rugosite
    bsdf.inputs['Specular IOR Level'].default_value = 0.15
    geo = n.new('ShaderNodeNewGeometry')
    bruit = n.new('ShaderNodeTexNoise')
    bruit.inputs['Scale'].default_value = echelle
    bruit.inputs['Detail'].default_value = 3
    l.new(geo.outputs['Position'], bruit.inputs['Vector'])
    rampe = n.new('ShaderNodeValToRGB')
    rampe.color_ramp.elements[0].position = 0.38
    rampe.color_ramp.elements[1].position = 0.62
    rampe.color_ramp.elements[0].color = rgb(sombre)
    rampe.color_ramp.elements[1].color = rgb(clair)
    l.new(bruit.outputs[0], rampe.inputs['Fac'])
    sortie = rampe.outputs['Color']

    def assombrir(facteur, entree):
        mul = n.new('ShaderNodeVectorMath')
        mul.operation = 'SCALE'
        l.new(entree, mul.inputs[0])
        l.new(facteur, mul.inputs['Scale'])
        return mul.outputs[0]

    if bas is not None:
        sep = n.new('ShaderNodeSeparateXYZ')
        l.new(geo.outputs['Position'], sep.inputs[0])
        mr = n.new('ShaderNodeMapRange')
        mr.inputs['From Min'].default_value = bas
        mr.inputs['From Max'].default_value = haut
        mr.inputs['To Min'].default_value = 0.5
        mr.inputs['To Max'].default_value = 1.15
        l.new(sep.outputs['Z'], mr.inputs['Value'])
        sortie = assombrir(mr.outputs[0], sortie)
    # Les creux plus sombres : le relief se lit même en tout petit.
    ao = n.new('ShaderNodeAmbientOcclusion')
    ao.inputs['Distance'].default_value = 0.5
    mr2 = n.new('ShaderNodeMapRange')
    mr2.inputs['From Min'].default_value = 0.25
    mr2.inputs['From Max'].default_value = 0.95
    mr2.inputs['To Min'].default_value = 0.45
    l.new(ao.outputs['AO'], mr2.inputs['Value'])
    sortie = assombrir(mr2.outputs[0], sortie)
    l.new(sortie, bsdf.inputs['Base Color'])
    if lueur:
        l.new(rampe.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = lueur
    MATIERES[nom] = m
    return m


def maillage(nom, sommets, faces, mat, lisse=False, biseau=0.0, place=None):
    me = bpy.data.meshes.new(nom)
    me.from_pydata([tuple(s) for s in sommets], [], faces)
    me.validate()
    me.materials.append(mat)
    ob = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(ob)
    if place is not None:
        ob.matrix_world = place
    if lisse:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if biseau:
        mod = ob.modifiers.new('biseau', 'BEVEL')
        mod.width = biseau
        mod.segments = 2
        mod.limit_method = 'ANGLE'
    return ob


def pose(x, y, z, rz=0.0, rx=0.0, ry=0.0):
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')


def boite(place, sx, sy, sz, mat, biseau=0.03):
    """Un pavé posé sur son origine (z de 0 à sz)."""
    x, y = sx / 2, sy / 2
    s = [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0), (-x, -y, sz), (x, -y, sz), (x, y, sz), (-x, y, sz)]
    f = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return maillage('boite', s, f, mat, biseau=biseau, place=place)


def tour_de(place, profil, mat, n=24, lisse=True, onde=None):
    """Une forme de révolution, d'après son profil [(rayon, z), …] ; `onde(a, i)` déforme le rayon."""
    s, f = [], []
    for i, (r, z) in enumerate(profil):
        for k in range(n):
            a = 2 * math.pi * k / n
            q = r * (onde(a, i) if onde else 1)
            s.append((q * math.cos(a), q * math.sin(a), z))
    for i in range(len(profil) - 1):
        for k in range(n):
            a, b = i * n + k, i * n + (k + 1) % n
            f.append((a, b, b + n, a + n))
    f.append(tuple(reversed(range(n))))
    f.append(tuple(range((len(profil) - 1) * n, len(profil) * n)))
    ob = maillage('tour', s, f, mat, lisse=False, place=place)
    if lisse:
        ob.data.polygons.foreach_set('use_smooth', [len(p.vertices) == 4 for p in ob.data.polygons])
        ob.data.set_sharp_from_angle(angle=math.radians(40))
    return ob


def baton(a, b, r1, r2, mat, n=10):
    """Un bâton entre deux points."""
    a, b = Vector(a), Vector(b)
    axe = b - a
    m = Matrix.Translation(a) @ axe.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    return tour_de(m, [(r1, 0), (r2, axe.length)], mat, n=n)


def boule(place, rx, ry, rz, mat, bosses=0.0, graine=0):
    s, f, n, m = [], [], 28, 16
    for i in range(m + 1):
        t = math.pi * i / m
        for k in range(n):
            a = 2 * math.pi * k / n
            v = Vector((math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t)))
            q = 1 + bosses * noise.noise(v * 1.7 + Vector((graine * 7.3, 0, 0)))
            s.append((v.x * rx * q, v.y * ry * q, v.z * rz * q))
    for i in range(m):
        for k in range(n):
            a, b = i * n + k, i * n + (k + 1) % n
            f.append((a, a + n, b + n, b))
    ob = maillage('boule', s, f, mat, lisse=True, place=place)
    return ob


def plaque(place, contour, epaisseur, mat, biseau=0.0):
    """Un contour (x, z) épaissi le long de y."""
    n = len(contour)
    s = [(x, 0, z) for x, z in contour] + [(x, epaisseur, z) for x, z in contour]
    f = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    f += [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    ob = maillage('plaque', s, f, mat, biseau=biseau, place=place)
    import bmesh

    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def tourner_tout(angle):
    """Tourne tout le modèle autour de la verticale (la caméra et la lumière, elles, ne bougent jamais)."""
    r = Matrix.Rotation(angle, 4, 'Z')
    for ob in bpy.context.scene.objects:
        ob.matrix_world = r @ ob.matrix_world


def rendre(chemin, taille, centre_z, unites, trait=1.0, pixels=1024, echantillons=96, ombre=True, sol_z=0.0, aretes=True, ombre_legere=False, bande=None):
    """Rend la scène, fond transparent.

    taille     : largeur du cadre, dans les unités du modèle
    centre_z   : hauteur du modèle au milieu de l'image
    sol_z      : hauteur du sol, qui ne garde que l'ombre portée
    aretes     : tracer aussi les arêtes vives, pas seulement les silhouettes
    unites     : largeur de l'image sur la carte du jeu ; le trait garde ainsi la même épaisseur d'un dessin à l'autre
    """
    sc = bpy.context.scene
    cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    sc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = taille
    cam.data.clip_end = 200
    d = Vector((0, -math.cos(INCLINAISON), math.sin(INCLINAISON)))
    cam.location = Vector((0, 0, centre_z)) + d * 40
    cam.rotation_euler = (math.pi / 2 - INCLINAISON, 0, 0)
    sc.camera = cam

    def soleil(direction, force, couleur, angle):
        s = bpy.data.objects.new('soleil', bpy.data.lights.new('soleil', 'SUN'))
        s.data.energy = force
        s.data.color = rgb(couleur)[:3]
        s.data.angle = math.radians(angle)
        s.rotation_euler = Vector(direction).to_track_quat('-Z', 'Y').to_euler()
        sc.collection.objects.link(s)

    soleil((0.72, 0.42, -1.15), 4.9, '#ffe9c4', 9)  # la lumière chaude, d'en haut à gauche
    soleil((-0.9, 0.5, -0.25), 0.7, '#8fa6e0', 30)  # un reflet froid à droite, qui détache l'ombre du fond sombre
    monde = bpy.data.worlds.new('monde')
    sc.world = monde
    monde.use_nodes = True
    fond = next(x for x in monde.node_tree.nodes if x.type == 'BACKGROUND')
    fond.inputs[0].default_value = rgb('#8c9cc4')
    fond.inputs[1].default_value = 0.7

    if ombre:
        t = taille * 3
        sol = maillage('sol', [(-t, -t, sol_z), (t, -t, sol_z), (t, t, sol_z), (-t, t, sol_z)], [(0, 1, 2, 3)], matiere('sol', '#888888', '#888888'))
        sol.is_shadow_catcher = True

    r = sc.render
    r.engine = 'CYCLES'
    sc.cycles.samples = echantillons
    sc.cycles.use_denoising = True
    sc.cycles.device = 'CPU'
    if os.environ.get('CARTE'):  # CARTE=OPTIX, CUDA ou HIP : le calcul sur la carte graphique
        pref = bpy.context.preferences.addons['cycles'].preferences
        pref.compute_device_type = os.environ['CARTE']
        pref.refresh_devices()
        for d in pref.devices:
            d.use = d.type == os.environ['CARTE']
        print('CARTE', [d.name for d in pref.devices if d.use])
        sc.cycles.device = 'GPU'
    r.film_transparent = True
    r.resolution_x = r.resolution_y = pixels
    r.resolution_percentage = 100
    r.image_settings.file_format = 'PNG'
    if bande:  # ne calcule qu'une bande de l'image, entre ces deux hauteurs (en part, depuis le bas)
        r.use_border, r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = True, 0, 1, *bande
    r.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = 0.38

    if trait:
        r.use_freestyle = True
        fs = bpy.context.view_layer.freestyle_settings
        fs.crease_angle = math.radians(120)
        while fs.linesets:
            fs.linesets.remove(fs.linesets[0])
        for nom, k, ext in (('contour', 1.5, True), ('interieur', 0.7, False)):
            ls = fs.linesets.new(nom)
            ls.select_silhouette = ls.select_border = not ext
            ls.select_crease = aretes and not ext
            ls.select_external_contour = ext
            if ls.linestyle is None:
                ls.linestyle = bpy.data.linestyles.new(nom)
            ls.linestyle.color = rgb('#14131c')[:3]
            ls.linestyle.thickness = trait * k * pixels / unites
            ls.linestyle.alpha = 1.0
            # Pas de petits bouts de trait perdus
            ls.linestyle.use_length_min = True
            ls.linestyle.length_min = (0 if ext else 7) * pixels / unites
        if ombre:
            # Pas de trait autour du sol invisible.
            c = bpy.data.collections.new('sans-trait')
            c.objects.link(sol)
            for ob in sc.objects:
                if ob.get('sans_trait'):
                    c.objects.link(ob)
            for ls in fs.linesets:
                ls.select_by_collection = True
                ls.collection = c
                ls.collection_negation = 'EXCLUSIVE'
    # Deux rendus : l'objet seul, puis avec son ombre, qu'on adoucit avant de la remettre dessous.
    if not ombre:
        r.filepath = chemin
        bpy.ops.render.render(write_still=True)
        return
    r.filepath = chemin[:-4] + '-objet.png'
    sol.hide_render = True
    bpy.ops.render.render(write_still=True)
    r.filepath = chemin[:-4] + '-ombre.png'
    sol.hide_render = False
    r.use_freestyle = False
    sc.cycles.samples = 24
    if ombre_legere:  # pour les films : l'ombre est floue, on la calcule en petit et sans rebonds, puis on l'agrandit
        r.resolution_percentage = 35
        sc.cycles.max_bounces = 0
    bpy.ops.render.render(write_still=True)
    objet, avec = lire(chemin[:-4] + '-objet.png'), lire(chemin[:-4] + '-ombre.png')
    if ombre_legere:
        n, m = objet.shape[0], avec.shape[0]
        u = np.clip((np.arange(n) + 0.5) * m / n - 0.5, 0, m - 1)
        i = np.minimum(u.astype(int), m - 2)
        f = (u - i)[:, None, None]
        avec = avec[i] * (1 - f) + avec[i + 1] * f
        f = (u - i)[None, :, None]
        avec = avec[:, i] * (1 - f) + avec[:, i + 1] * f
    a = objet[..., 3:]
    # Le voile presque invisible que l'ombre laisse partout alourdirait le fichier : on l'enlève.
    o = np.clip((avec[..., 3:] - 0.14) / 0.86, 0, 1) * FORCE_OMBRE
    alpha = a + o * (1 - a)
    couleur = (objet[..., :3] * a + np.array([8, 10, 6]) / 255 * o * (1 - a)) / np.maximum(alpha, 1e-4)
    ecrire(chemin, np.concatenate([couleur, alpha], axis=2))
    for s in ('-objet.png', '-ombre.png'):
        os.remove(chemin[:-4] + s)


FORCE_OMBRE = 0.42


def lire(chemin):
    im = bpy.data.images.load(chemin)
    w, h = im.size
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(h, w, 4)


def ecrire(chemin, a, format='PNG', qualite=90):
    h, w = a.shape[:2]
    im = bpy.data.images.new('sortie', w, h, alpha=True)
    im.pixels.foreach_set(a.astype(np.float32).ravel())
    im.filepath_raw = chemin
    im.file_format = format
    im.save(quality=qualite)


def hasard(graine):
    return random.Random(graine)
