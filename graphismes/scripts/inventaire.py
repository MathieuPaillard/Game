"""Les pièces de chaque monstre, dans l'ordre où il est construit : blender -b -P scripts/inventaire.py -- squelette chaman"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bandes as B
from bandes import *
vus = []
init = B.K.__init__
def suivi(self, *a, **k):
    init(self, *a, **k)
    if not vus: vus.append(self.m.copy())
B.K.__init__ = suivi
for nom in sys.argv[sys.argv.index('--') + 1:]:
    vider(); vus.clear(); getattr(B, nom)(); bpy.context.view_layer.update()
    inv = (vus[0] if vus else Matrix()).inverted()
    print('##', nom, len(bpy.context.scene.objects))
    for i, o in enumerate(bpy.context.scene.objects):
        c = [inv @ o.matrix_world @ Vector(q) for q in o.bound_box] if o.type == 'MESH' else [inv @ o.matrix_world.translation]
        r = [(round(min(q[j] for q in c), 2), round(max(q[j] for q in c), 2)) for j in range(3)]
        print(i, (o.data.materials[0].name if o.type == 'MESH' and o.data.materials else o.type), 'x%s..%s y%s..%s z%s..%s' % (*r[0], *r[1], *r[2]))
