"""Outils communs aux décors de Kubo. Lancer avec : blender -b --factory-startup -P <fichier> -- <sortie> <largeur> [échantillons]"""
import bpy, sys, math
import numpy as np

args = sys.argv[sys.argv.index('--') + 1:]

def start(w, h, samples, clear=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.render.resolution_x, s.render.resolution_y = w, h
    s.cycles.samples, s.cycles.use_denoising = samples, True
    s.cycles.max_bounces, s.cycles.caustics_reflective, s.cycles.caustics_refractive = 6, False, False
    s.render.film_transparent = clear
    s.view_settings.view_transform = 'Standard'
    s.render.image_settings.file_format = 'WEBP'
    s.render.image_settings.color_mode = 'RGBA' if clear else 'RGB'
    s.render.image_settings.quality = 86
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('ONEAPI', 'OPTIX', 'CUDA', 'HIP'):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            gpu = [d for d in prefs.devices if d.type == kind]
            if gpu:
                for d in prefs.devices: d.use = d.type == kind
                s.cycles.device = 'GPU'
                print('GPU', kind, [d.name for d in gpu])
                break
        except Exception as e: print(kind, e)
    return s

def rgb(hexa, a=1.0):
    c = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c], a)

def mat(name, color, rough=.4, metal=0, emit=0, coat=0, trans=0):
    m = bpy.data.materials.new(name)
    if not m.node_tree: m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = rgb(color)
    b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = rough, metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Transmission Weight'].default_value = trans
    if emit: b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = rgb(color), emit
    return m

def two(name, a, b):
    """Un seul matériau pour les coques : blanc, ou vitre là où l'attribut le dit. Le bord est net, sans dents."""
    m = a.copy(); m.name = name; n, l = m.node_tree.nodes, m.node_tree.links
    out = next(x for x in n if x.type == 'OUTPUT_MATERIAL'); p = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    q = n.new('ShaderNodeBsdfPrincipled'); src = next(x for x in b.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    for i in ('Base Color', 'Roughness', 'Metallic', 'Coat Weight'): q.inputs[i].default_value = src.inputs[i].default_value
    at, rng, mix = n.new('ShaderNodeAttribute'), n.new('ShaderNodeMapRange'), n.new('ShaderNodeMixShader')
    at.attribute_name = 'vitre'; rng.inputs[1].default_value, rng.inputs[2].default_value = .42, .58
    l.new(at.outputs['Fac'], rng.inputs[0]); l.new(rng.outputs[0], mix.inputs[0]); l.new(p.outputs[0], mix.inputs[1]); l.new(q.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], out.inputs[0])
    return m

def haze(m, near, far, color='#cfe6fb', most=.85):
    """Fond la matière dans la brume avec la distance."""
    n, l = m.node_tree.nodes, m.node_tree.links
    out = next(x for x in n if x.type == 'OUTPUT_MATERIAL'); before = out.inputs[0].links[0].from_socket
    cam, rng, mix, em = n.new('ShaderNodeCameraData'), n.new('ShaderNodeMapRange'), n.new('ShaderNodeMixShader'), n.new('ShaderNodeEmission')
    em.inputs[0].default_value = rgb(color)
    for i, v in ((1, near), (2, far), (3, 0), (4, most)): rng.inputs[i].default_value = v
    l.new(cam.outputs['View Distance'], rng.inputs[0]); l.new(rng.outputs[0], mix.inputs[0]); l.new(before, mix.inputs[1]); l.new(em.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], out.inputs[0])

def add(name, verts, faces, mats, which=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.asarray(verts).tolist(), [], np.asarray(faces).tolist())
    for m in mats: me.materials.append(m)
    n = len(me.polygons)
    if which is not None: me.polygons.foreach_set('material_index', np.asarray(which, dtype=np.int32))
    me.polygons.foreach_set('use_smooth', np.full(n, smooth))
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o

def grid(rows, cols, wrap=True):
    c = cols if wrap else cols - 1
    i, j = np.meshgrid(np.arange(rows - 1), np.arange(c), indexing='ij')
    k = (j + 1) % cols
    return np.stack([i * cols + j, i * cols + k, (i + 1) * cols + k, (i + 1) * cols + j], -1).reshape(-1, 4)

def smooth(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)

def shell(name, at, r, h, mats, bands, skew=0.0, lean=(0, 0), turn=0, p=2.2, wave=.12, nt=480, nv=360):
    """Coque blanche en rubans ; `bands` : (hauteur, ouverture, phase, nombre) des fentes vitrées en forme d'œil."""
    t = np.linspace(0, 2 * np.pi, nt, endpoint=False)[None, :]
    v = np.linspace(0, 1, nv)[:, None]
    rad = (1 - v ** p) ** (1 / 1.7)
    glass = np.zeros((nv, nt)); lip = np.zeros((nv, nt))
    for z, o, ph, k in bands:
        mid = z + .07 * np.sin(t * 1 + ph) + .03 * np.sin(2 * t - ph)
        half = o * np.clip(np.cos(k * (t - ph) / 2) ** 2 - .12, 0, 1)
        d = np.abs(v - mid)
        glass = np.maximum(glass, smooth((half - d) / .012 + .5) * (half > .004))
        lip += .05 * np.exp(-((d - half - .018) / .018) ** 2)
    rad = rad * (1 - .09 * glass) + lip * (1 - glass) * (1 - v)
    bump = 1 + wave * np.sin(t * 2 + turn + v * 2.2) + wave * .5 * np.sin(3 * t - v * 3 + turn)
    x = r[0] * rad * bump * np.cos(t) + lean[0] * v ** 1.6 * h
    y = r[1] * rad * bump * np.sin(t) + lean[1] * v ** 1.6 * h
    z = h * v * (1 + skew * np.cos(t - turn)) + 0 * t
    P = np.stack([x + at[0], y + at[1], z + (at[2] if len(at) > 2 else 0)], -1).reshape(-1, 3)
    o = add(name, P, grid(nv, nt), mats)
    o.data.attributes.new('vitre', 'FLOAT', 'POINT').data.foreach_set('value', glass.reshape(-1).astype(np.float32))
    return o

def lathe(name, profile, mats, at=(0, 0, 0), which=None, nt=256, tilt=0, phase=0, start=None):
    """Tour : `profile` = points (rayon, hauteur). `tilt` : le bord monte d'un côté."""
    pr = np.array(profile, float)
    t = np.linspace(0, 2 * np.pi, nt, endpoint=False)
    r, z = pr[:, 0:1], pr[:, 1:2]
    k = tilt * np.cos(t - phase)[None, :] * (z / max(1e-6, np.abs(pr[:, 1]).max())) if tilt else 0
    P = np.stack([r * np.cos(t)[None, :] + at[0], r * np.sin(t)[None, :] + at[1], z + k + at[2] + 0 * t[None, :]], -1).reshape(-1, 3)
    w = None if which is None else np.repeat(np.asarray(which), nt)
    return add(name, P, grid(len(pr), nt), mats, w)

def curve(points, n=14):
    """Arrondit une ligne brisée (Catmull-Rom)."""
    p = np.array([points[0], *points, points[-1]], float); out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for s in np.linspace(0, 1, n, endpoint=False):
            out.append(.5 * (2 * b + (c - a) * s + (2 * a - 5 * b + 4 * c - d) * s ** 2 + (3 * b - a - 3 * c + d) * s ** 3))
    return np.array([*out, p[-1]])

def tube(name, points, radius, m):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = radius; c.bevel_resolution = 4; c.use_fill_caps = True
    s = c.splines.new('POLY'); s.points.add(len(points) - 1)
    for q, a in zip(s.points, points): q.co = (*a, 1)
    s.use_smooth = True
    o = bpy.data.objects.new(name, c); o.data.materials.append(m); bpy.context.collection.objects.link(o); return o

def box(name, at, size, m, round_=.1, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new('b', 'BEVEL'); b.width, b.segments = round_, 6
    bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    if parent: o.parent = parent
    return o

def light(kind, at, look, power, size=1, color='#ffffff'):
    from mathutils import Vector
    d = bpy.data.lights.new('l', kind); d.energy = power; d.color = rgb(color)[:3]
    if kind == 'AREA': d.size = size
    if kind == 'SUN': d.angle = size
    o = bpy.data.objects.new('l', d); o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o); return o

def camera(at, look, fov, sensor='HORIZONTAL', shift=(0, 0)):
    from mathutils import Vector
    c = bpy.data.cameras.new('c'); c.sensor_fit = sensor; c.angle = math.radians(fov); c.shift_x, c.shift_y = shift; c.clip_end = 2000
    o = bpy.data.objects.new('c', c); o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o); bpy.context.scene.camera = o; return o

def sky(top, low, strength=1):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w
    if not w.node_tree: w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    n.clear()
    out, bg = n.new('ShaderNodeOutputWorld'), n.new('ShaderNodeBackground')
    co, sep, ramp = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeValToRGB')
    noise, mix, m2 = n.new('ShaderNodeTexNoise'), n.new('ShaderNodeMix'), n.new('ShaderNodeMapping')
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = rgb(low), rgb(top)
    ramp.color_ramp.elements[1].position = .45
    m2.inputs['Scale'].default_value = (1.2, 1.2, 6)
    noise.inputs['Scale'].default_value, noise.inputs['Detail'].default_value = 2.2, 7
    cr = n.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position, cr.color_ramp.elements[1].position = .5, .72
    mix.data_type = 'RGBA'; mix.inputs[7].default_value = rgb('#ffffff')
    l.new(co.outputs['Generated'], sep.inputs[0]); l.new(sep.outputs['Z'], ramp.inputs[0])
    l.new(co.outputs['Generated'], m2.inputs[0]); l.new(m2.outputs[0], noise.inputs[0]); l.new(noise.outputs[0], cr.inputs[0])
    l.new(cr.outputs[0], mix.inputs[0]); l.new(ramp.outputs[0], mix.inputs[6]); l.new(mix.outputs[2], bg.inputs[0])
    bg.inputs[1].default_value = strength; l.new(bg.outputs[0], out.inputs[0])

def render(path):
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)
