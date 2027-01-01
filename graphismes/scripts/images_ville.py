"""Garnison, héros, enceinte et rivière pour le jeu : blender -b -P scripts/images_ville.py -- <dossier>"""
import os, sys
R = 'C:/Users/lotha/essai-graphismes/'
s = open(R + 'scripts/images_cite.py', encoding='utf8').read()
exec(compile(s[:s.index("image('carte/chateau1")], 'images', 'exec'))
C = R + 'rendus/cite/'
for n, t in (('garnison', 300), ('heros', 300)): ecrire(f'{O}{n}.webp', reduire(fondu(lire(f'{C}{n}.png')), t), 'WEBP', 86)
for n, f in (('palissade', 'palissade'), ('muraille', 'muraille'), ('muraille2', 'muraille-haute')): ecrire(f'{O}{f}.webp', reduire(fondu(lire(f'{C}{n}.png')), 1856)[186:1671], 'WEBP', 76)
a = lire(C + 'riviere.png'); N = len(a); h = lambda l: round(N * l)
u = np.arange(N) / N * 2160; bord = np.clip(np.minimum(u, 2160 - u) / 170, 0, 1); a[..., 3] *= (bord * bord * (3 - 2 * bord))[None, :]
ecrire(O + 'riviere.webp', reduire(a, 2800)[round(2800 * .43):round(2800 * .57)], 'WEBP', 80)
