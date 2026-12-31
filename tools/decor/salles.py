"""Les lieux de Kubo : `arene` (chrono), `institut` (leçons), et `flou` (l'accueil vu à travers une vitre, pour les autres écrans).
Lancer avec : blender -b --factory-startup -P salles.py -- <sortie> <lieu> <couche|debout> <échelle> <échantillons>"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun import *
from mathutils import Matrix, Vector, Euler
out, what, wide, scale, samples = args[0], args[1], args[2] == 'couche', float(args[3]), int(args[4])

if what == 'flou':
    src = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/decor', args[2] + '.webp')); w, h = src.size
    a = np.array(src.pixels[:], np.float32).reshape(h, w, -1)[:, :, :3]; k = max(1, round(max(w, h) / 420)); H, W = h // k, w // k
    a = a[:H * k, :W * k].reshape(H, k, W, k, 3).mean((1, 3)); g = np.exp(-np.linspace(-2.4, 2.4, 23) ** 2 / 2); g /= g.sum()
    for ax in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 11, 'edge'), g, 'valid'), ax, a)
    im = bpy.data.images.new('flou', W, H); im.pixels[:] = np.dstack([a, np.ones((H, W), np.float32)]).ravel().tolist()
    im.filepath_raw = out; im.file_format = 'WEBP'; im.save(); sys.exit(0)

W, H = (2200, 1012) if wide else (1000, 2000)
start(int(W * scale), int(H * scale), samples)

def cuboids(name, at, size, turn, mats, which):
    """Beaucoup de boîtes en un seul objet."""
    at, size, turn = np.asarray(at, float), np.asarray(size, float), np.asarray(turn, float); n = len(at)
    c = np.array([(x, y, z) for z in (-.5, .5) for x, y in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))])
    v = c[None] * size[:, None]; ca, sa = np.cos(turn)[:, None], np.sin(turn)[:, None]
    P = np.stack([v[..., 0] * ca - v[..., 1] * sa, v[..., 0] * sa + v[..., 1] * ca, v[..., 2]], -1) + at[:, None]
    f = np.array([(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    o = add(name, P.reshape(-1, 3), (f[None] + 8 * np.arange(n)[:, None, None]).reshape(-1, 4), mats, np.repeat(which, 6), smooth=False)
    b = o.modifiers.new('b', 'BEVEL'); b.width, b.segments = .025, 2; return o

def floating(n, near, far, zs, size, seed):
    r = np.random.default_rng(seed); ms = [mat('cube', c, .12, coat=1) for c in ('#9fd8ff', '#c7e9ff', '#7fc4ff')]
    for i in range(n):
        a = r.uniform(.35, 1.15) * (1 if i % 2 else -1) + math.pi / 2; d = r.uniform(near, far); s = r.uniform(*size)
        box('cube', (d * math.cos(a), d * math.sin(a), r.uniform(*zs)), (s, s, s), ms[i % 3], s * .1, tuple(r.uniform(0, 6, 3)))

def sea_():
    """L'eau de l'accueil : bleue, brillante, à peine ridée."""
    m = mat('mer', '#4aa3d8', .08, coat=.4); n, l = m.node_tree.nodes, m.node_tree.links; b = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    noise, mp, co, bump = n.new('ShaderNodeTexNoise'), n.new('ShaderNodeMapping'), n.new('ShaderNodeTexCoord'), n.new('ShaderNodeBump')
    mp.inputs['Scale'].default_value = (.5, 1.5, 1); noise.inputs['Scale'].default_value, noise.inputs['Detail'].default_value = 1.6, 5
    bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = .16, .3
    l.new(co.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], noise.inputs[0]); l.new(noise.outputs[0], bump.inputs['Height']); l.new(bump.outputs[0], b.inputs['Normal'])
    add('mer', [(-900, -60, -1.2), (900, -60, -1.2), (900, 1500, -1.2), (-900, 1500, -1.2)], [(0, 1, 2, 3)], [m]); return m

if what == 'arene':
    sky('#58a8f0', '#dff1ff', .8)
    white, glass = mat('blanc', '#e4edf8', .3, coat=.35), mat('vitre', '#2f79b4', .06, metal=.35, coat=1)
    floor, pale, deep = mat('sol', '#9cc9f1', .14, coat=.8), mat('anneau', '#dfeaf7', .3, coat=.4), mat('creux', '#5d9fe0', .12, coat=.8)
    cyan, green = mat('lueur', '#6fe0ff', emit=1.9), mat('lueurv', '#7df5c8', emit=1.6)
    # Un grand plateau rond posé sur l'eau, avec ses cercles.
    lathe('plateau', curve([(0, 0), (19, 0), (20.5, .02), (21, -.2), (20.6, -.6), (19, -1.0), (18, -1.6)]), [white])
    for r0, r1, m in ((6.4, 10.2, floor), (11.4, 15.4, deep), (16.4, 18.4, floor)): lathe('zone', [(r0, .012), (r1, .012)], [m])
    for r, w in ((10.8, .32), (15.9, .28)): lathe('cercle', curve([(r - w, .0), (r - w * .8, .07), (r + w * .8, .07), (r + w, .0)]), [pale])
    for r, m in ((6.3, cyan), (11.25, cyan), (18.5, green)): lathe('trait', [(r - .05, .02), (r, .08), (r + .05, .02)], [m])
    lathe('scene', curve([(0, .5), (3.9, .5), (4.2, .46), (4.35, .25), (4.9, .23), (5.3, .16), (5.45, 0)]), [white]); lathe('coeur', [(0, .52), (3.1, .52)], [floor]); lathe('bord', [(3.2, .51), (3.26, .56), (3.32, .51)], [cyan]); lathe('bord', [(4.42, .27), (4.48, .31), (4.54, .27)], [cyan])
    # Deux tribunes en ruban, ouvertes devant et au milieu.
    for r, z, h, lo, hi in ((22.5, .2, 1.5, .12, .40), (22.5, .2, 1.5, .60, .88), (26, 1.6, 2.2, .16, .43), (26, 1.6, 2.2, .57, .84)):
        t = np.linspace(0, 1, 160); a = math.pi * (lo + (hi - lo) * t); k = np.sin(np.pi * t) ** .45
        prof = curve([(0, 0), (.5, .15), (.35, .55), (.6, .95), (1.5, 1.0), (2.6, .9), (2.7, .3), (2.2, 0)], 8)
        P = np.stack([np.stack([(r + pr * k) * np.cos(a), (r + pr * k) * np.sin(a), z - .6 + h * pz * k], -1) for pr, pz in prof], 1).reshape(-1, 3)
        which = np.tile([1 if .16 < (q[1] + q2[1]) / 2 < .56 and q[0] < 1 else 0 for q, q2 in zip(prof, prof[1:])], 159)
        add('tribune', P, grid(160, len(prof), wrap=False), [white, glass], which)
        P = np.stack([(r + .45 * k) * np.cos(a), (r + .45 * k) * np.sin(a), z - .52 + h * 1.02 * k], -1); tube('neon', [tuple(q) for q in P[6:-6]], .05, cyan)
    M = [two('coque', white, glass)]
    city = [((-25, 34), (11, 7), 9, .35, .5), ((26, 36), (12, 7), 10, -.32, 2.4), ((-13, 52), (12, 7), 7, .3, 1.2), ((15, 58), (13, 8), 9, .3, 5.4), ((-40, 66), (17, 10), 22, .3, 4.2), ((42, 72), (18, 10), 24, -.3, .4), ((2, 92), (17, 9), 12, .25, .2)]
    for i, (at, r, h, sk, tu) in enumerate(city): shell(f'coque{i}', (*at, -1.2), r, h, M, [(.24, .10, tu - 1.4, 2), (.5, .10, tu + 4.4, 2), (.74, .055, tu - 1.9, 1)], skew=sk, turn=tu, lean=(.25 * math.cos(tu), 0), nt=360, nv=260)
    for x, y, h, k in ((-7, 80, 40, 1), (9, 88, 46, -1), (-20, 90, 34, -1), (24, 96, 36, 1)):
        t = np.linspace(0, 1, 60); o = lathe('fleche', np.c_[3.4 * (1 - t) ** 2.6 + .05, h * t], [white]); o.location = (x, y, -1.2); o.scale = (1.5, .7, 1); o.rotation_euler = (0, .1 * k, 0)
    water = sea_(); floating(8, 14, 22, (4, 10), (.5, 1.2), 4)
    for m in (white, water, *M): haze(m, 36, 210)
    if wide: camera((0, -21, 7.4), (0, 6, 2.6), 66)
    else: camera((0, -25, 11), (0, 6, 3.6), 74, 'VERTICAL')
    light('SUN', (-30, -14, 40), (0, 10, 0), 2.5, .1, '#fff0d2'); light('AREA', (0, -8, 16), (0, 2, 0), 700, 12, '#dff1ff')
else:
    sky('#6fb4f3', '#eaf6ff', .8)
    white, floor = mat('blanc', '#f2f7fc', .3, coat=.5), mat('sol', '#c4e2f8', .1, coat=1)
    cyan, wood = mat('lueur', '#8ff2ff', emit=2.6), mat('tablette', '#e3eefa', .3, coat=.5)
    lathe('sol', [(0, 0), (22, 0)], [floor])
    for r, w in ((5.4, .3), (9.2, .22)): lathe('cercle', curve([(r - w, 0), (r - w * .8, .05), (r + w * .8, .05), (r + w, 0)]), [white])
    lathe('trait', [(6.05, .02), (6.1, .06), (6.15, .02)], [cyan])
    # Le mur rond : des étagères pleines de livres, coupées par de hautes ouvertures sur le ciel.
    R, tiers, step = 15, 9, 1.75; r = np.random.default_rng(11)
    inside = lambda a: any(abs(a - c) < h for c, h in ((math.pi / 2, .235), (math.pi / 2 - .98, .15), (math.pi / 2 + .98, .15)))
    cols = ['#1f9d7a', '#35c99a', '#2f7fe0', '#5fb2ff', '#f6fafe', '#bfe3ff', '#ffc83a', '#7c6bf0']; prob = np.array([.17, .17, .16, .16, .15, .1, .05, .04])
    at, size, turn, which = [], [], [], []
    for k in range(tiers):
        a = -.35
        while a < math.pi + .35:
            w = r.uniform(.16, .34); h = r.uniform(.85, 1.32)
            if not inside(a) and r.random() > .07: at.append((R * math.cos(a), R * math.sin(a), .62 + k * step + h / 2)); size.append((.9, w * .94, h)); turn.append(a); which.append(r.choice(len(cols), p=prob))
            a += w / R
    cuboids('livres', at, size, turn, [mat('livre', c, .35, coat=.4) for c in cols], which)
    n = 260; ang = np.linspace(-.4, math.pi + .4, n); keep = [a for a in ang if not inside(a)]; da = (ang[1] - ang[0]) * (R + .4) * 1.05
    for k in range(tiers + 1): cuboids('tablette', [(R * math.cos(a), R * math.sin(a), .5 + k * step) for a in keep], [(1.5, da, .16)] * len(keep), keep, [wood], [0] * len(keep))
    cuboids('fond', [((R + .7) * math.cos(a), (R + .7) * math.sin(a), 8.3) for a in keep], [(.2, da * 1.05, 16.6)] * len(keep), keep, [white], [0] * len(keep))
    # Les montants, et le tour des ouvertures.
    post = [c + s * h for c, h in ((math.pi / 2, .235), (math.pi / 2 - .98, .15), (math.pi / 2 + .98, .15)) for s in (-1, 1)]
    for a in [*post, *(math.pi / 2 + s * x for s in (-1, 1) for x in (.53, 1.4))]:
        t = np.linspace(0, 1, 30); tube('montant', [((R - .75 - 5 * u ** 5) * math.cos(a), (R - .75 - 5 * u ** 5) * math.sin(a), 19 * u) for u in t], .2, white)
    # La coupole : des anneaux qui se resserrent autour du jour.
    for i, (rr, z) in enumerate(((14.6, 16.6), (12.6, 18.0), (10.2, 19.1), (7.6, 19.9))): lathe('anneau', curve([(rr - .5, 0), (rr, .3), (rr + .5, 0), (rr, -.3), (rr - .5, 0)]), [white], (0, 0, z)); lathe('fil', [(rr - .56, -.05), (rr - .62, 0), (rr - .56, .05)], [cyan], (0, 0, z))
    # Dehors : la mer et quelques tours.
    sea_()
    out_ = mat('loin', '#eef5fc', .4); haze(out_, 40, 150, '#d6eafc', .8)
    for x, y, a, h in ((-9, 70, 9, 22), (8, 90, 12, 30), (46, 62, 10, 20), (-50, 66, 11, 25), (2, 58, 5, 9)): lathe('tour', curve([(a, 0), (a * .8, h * .12), (a * .45, h * .4), (a * .2, h * .75), (.05, h)]), [out_], (x, y, -1.2))
    floating(7, 7, 11, (6, 13), (.35, .8), 9)
    if wide: camera((0, -12.5, 5.2), (0, 6, 6.2), 78)
    else: camera((0, -13.5, 6.4), (0, 6, 8.2), 80, 'VERTICAL')
    light('SUN', (-10, -20, 40), (0, 4, 0), 1.6, .15, '#fff3df'); light('AREA', (0, 0, 17), (0, 2, 0), 800, 10, '#ffffff'); light('AREA', (0, -10, 9), (0, 10, 6), 700, 8, '#e4f3ff')
render(out)
