"""Les bandes dans le jeu : essai_bandes.py  (version construite dans dist-bandes)"""
s = open(r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py', encoding='utf8').read().replace('__file__', "r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py'")
s = s.replace("'apres': 8802", "'apres': 8802, 'bandes': 8803").replace("e['bands'] = []; e['nodes'] = []", "e['bands'] = bandes(e, X, Y); e['nodes'] = []").replace("('avant', 'apres') if", "('bandes',) if")
s = s.replace("e['camps'] = []; e['nodes'] = [{", "e['camps'] = []; e['nodes'] = [] and [{").replace("e['explored'] = '_'", "print(json.dumps(e['bands'][:1])[:900]) if not globals().get('VU') else 0; globals()['VU'] = 1; e['explored'] = '_'")
import os, json
SORTES = [dict(wolf=5), dict(goblin=8, shaman=1), dict(skeleton=10), dict(troll=1, goblin=12), dict(boar=4), dict(wyvern=1, boar=3), dict(bear=5), dict(spider=9), dict(wraith=4), dict(golem=8), dict(harpy=20), dict(lich=6), dict(mammoth=24), dict(scorpion=44), dict(vampire=20), dict(behemoth=40), dict(chimera=54), dict(demon=50)]
NOMS = 'wolves goblins skeletons trolls boars wyverns bears spiders wraiths golems harpies liches mammoths scorpions vampires behemoths chimeras demons'.split()
def bandes(e, X, Y):
    m = e['bands'][0] if e['bands'] else globals()['MODELE']; globals()['MODELE'] = m; r = []
    for i, (n, k) in enumerate(zip(NOMS, SORTES)):
        x, y = X - 450 + 180 * (i % 6), Y - 190 + 200 * (i // 6)
        if abs(x - X) < 100 and i // 6 == 1: x += 30 if x > X else -30
        r.append({**m, 'id': 900 + i, 'kind': n, 'monsters': k, 'level': 1, 'home': {'x': x, 'y': y}, 'still': True, 'encampment': None, 'since': None, 'chase': None, 'invasion': (m.get('invasion') if i % 6 == 0 else None), 'raid': False})
    return r
exec(compile(s, 'essai', 'exec'))
