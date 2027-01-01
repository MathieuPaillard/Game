import bpy
p=bpy.context.preferences.addons['cycles'].preferences
for t in ('CUDA','OPTIX','HIP','ONEAPI'):
    try: print('GPU',t,[(d.name,d.type) for d in p.get_devices_for_type(t)])
    except Exception as e: print('GPU',t,e)
