"""Pose un dessin de logo sur son fond bleu et l'enregistre en image carrée. python icone.py <dessin.webp> <sortie.png> [taille]"""
import sys
import numpy as np
from PIL import Image, ImageFilter
art, out, n = Image.open(sys.argv[1]).convert('RGBA'), sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 1024
y, x = np.mgrid[0:1024, 0:1024] / 1023
c = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
def mix(a, b, t): t = np.clip(t, 0, 1)[..., None]; return a * (1 - t) + b * t
# Le ciel de l'app : clair en haut derrière le personnage, bleu franc vers le bas.
d = np.hypot((x - .5) * 1.05, y - .36)
bg = mix(mix(np.broadcast_to(c('#e6f7ff'), (1024, 1024, 3)), c('#6cc0ff'), d / .5), c('#1a63ea'), (d - .42) / .52)
im = Image.fromarray(bg.astype('uint8')).convert('RGBA')
art = art.resize((1024, 1024), Image.LANCZOS)
shade = Image.new('RGBA', im.size, (12, 44, 120, 0)); shade.putalpha(art.getchannel('A').point(lambda v: v * 95 // 255))
im.alpha_composite(shade.filter(ImageFilter.GaussianBlur(26)), (0, 0)); im.alpha_composite(art)
im.convert('RGB').resize((n, n), Image.LANCZOS).save(out, optimize=True)
