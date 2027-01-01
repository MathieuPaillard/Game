"""Les autres monstres et l'armée au combat dans la vraie carte : essai_monstres.py photos (d'après essai_gobelins.py)."""
g = open(r'C:/Users/lotha/essai-graphismes/scripts/essai_gobelins.py', encoding='utf8').read()
g = g.replace(".band,.band-ghost')", ".band,.band-ghost,.spot.army,.army-ghost')").replace("'gob-{i}.png'", "'mon-{i}.png'").replace("f'gob-", "f'mon-")
i, j = g.index("    e['bands'] = ["), g.index("    e['armies'] = [")
g = g[:i] + """    h = lambda *a, k='goblins', **q: {**g(*a, **q), 'kind': k}
    e['bands'] = [h(901, 250, -130, dict(troll=6)), h(902, 330, 150, dict(wolf=12), still=True), h(903, -330, 150, dict(behemoth=400), still=True), h(904, -260, -130, dict(harpy=30)), h(905, 60, 300, dict(skeleton=90)), h(906, 430, 330, dict(boar=40)), h(907, -60, -230, dict(golem=8)), h(908, -430, 330, dict(mammoth=4))]
""" + g[j:]
g = g.replace('warrior=3)', 'warrior=1)')
exec(compile(g, 'essai', 'exec'))
