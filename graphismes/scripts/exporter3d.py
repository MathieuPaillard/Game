"""Exporte les quatre modèles en vraie 3D (GLB), allégés pour s'afficher en direct dans un navigateur.

Les matières de Blender ne s'exportent pas : on « cuit » donc leurs couleurs (avec les creux assombris) dans les sommets.
Les contours et la lumière, eux, sont refaits en direct par la page.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh
import bpy
import modeles as M
from commun import rgb, vider

PAGE = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'page'))
LUEURS = {'fenetre': '#ffdc7a', 'feu1': '#ff7a1c', 'feu2': '#ffbe33', 'feu3': '#fff3b8', 'oeil': '#ffdf50'}


def etiqueter(nom, groupe):
    """Tout ce que crée cette fonction de modeles.py ira dans ce groupe : c'est ce que la page anime."""
    vraie = getattr(M, nom)

    def f(*a, **k):
        avant = set(bpy.data.objects)
        r = vraie(*a, **k)
        for o in set(bpy.data.objects) - avant:
            o['groupe'] = groupe
        return r

    setattr(M, nom, f)


for n in ('gobelin', 'flamme', 'drapeau'):
    etiqueter(n, n)


def groupe(o):
    m = o.data.materials[0].name
    g = o.get('groupe', 'fixe')
    c = sum((o.matrix_world @ v.co for v in o.data.vertices), M.Vector()) / len(o.data.vertices)
    if g == 'gobelin':
        if m == 'oeil':
            return 'gob_yeux'
        return 'gob_tete' if c.z > 1.12 and m not in ('fer', 'bois') else 'gob_corps'
    if g == 'drapeau':
        return 'drapeau' if m == 'or' else 'fixe'
    if g == 'fixe' and (m == 'rouge' or (m == 'noir' and 2.2 < c.z < 2.7 and c.y < 1)):
        return 'banniere'
    return 'lueur' if g == 'fixe' and m in LUEURS else g


for nom in sys.argv[sys.argv.index('--') + 1 :]:
    vider()
    getattr(M, nom)()
    bpy.context.view_layer.update()
    sc = bpy.context.scene
    dg = bpy.context.evaluated_depsgraph_get()
    for o in list(sc.objects):
        if o.type != 'MESH':
            bpy.data.objects.remove(o)
    lots = {}
    for o in list(sc.objects):
        for b in list(o.modifiers):
            if b.type == 'BEVEL':
                if max(o.dimensions) < 0.42:  # les petites pierres : de simples pavés
                    o.modifiers.remove(b)
                else:
                    b.segments = 1
        n = len(o.data.polygons)
        if o.name.startswith(('boule', 'etage')) and n > 100:
            d = o.modifiers.new('allege', 'DECIMATE')
            grand = o.name.startswith('etage') or max(o.dimensions) > 0.6
            d.ratio = 0.22 if o.name.startswith('etage') else 0.5 if grand else 0.14
        lots.setdefault(groupe(o), []).append(o)
    dg.update()
    joints = []
    for g, obs in lots.items():
        for o in obs:
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
            o.modifiers.clear()
            o.data = me
        bpy.ops.object.select_all(action='DESELECT')
        for o in obs:
            o.select_set(True)
        sc.view_layers[0].objects.active = obs[0]
        if len(obs) > 1:
            bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        o.name = o.data.name = g
        # Assez de sommets sur les grandes faces pour y poser des couleurs
        bm = bmesh.new()
        bm.from_mesh(o.data)
        for _ in range(2 if nom != 'montagne' else 1):
            longues = [e for e in bm.edges if e.calc_length() > (0.55 if nom != 'montagne' else 0.7)]
            if longues:
                bmesh.ops.subdivide_edges(bm, edges=longues, cuts=1)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.to_mesh(o.data)
        bm.free()
        att = o.data.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
        o.data.color_attributes.active_color = att
        joints.append(o)
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 16
    for o in joints:
        noms = [m.name for m in o.data.materials]
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        if any(n not in LUEURS for n in noms):
            bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, target='VERTEX_COLORS')
        else:
            a = o.data.color_attributes['Color']
            for p in o.data.polygons:
                for i in p.loop_indices:
                    a.data[i].color = rgb(LUEURS[noms[p.material_index]])
        # Une seule matière par groupe : un seul dessin à demander à la carte graphique
        o.data.materials.clear()
        o.select_set(True)
    bpy.ops.object.select_all(action='SELECT')
    f = os.path.join(PAGE, nom + '.glb')
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_materials='NONE', export_vertex_color='ACTIVE', export_texcoords=False, export_animations=False, export_yup=True, use_selection=True)
    print('GLB', nom, os.path.getsize(f), {o.name: len(o.data.polygons) for o in joints})
