"""Une bande : un monstre ou trois. essai_groupes.py photos|mesure  (Q=armees un monstre, Q=groupes trois)"""
s = open(r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py', encoding='utf8').read().replace('__file__', "r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py'")
s = s.replace("'apres': 8802", "'armees': 8804, 'groupes': 8805, 'heros': 8806").replace("'avant': 8801, ", "").replace("e['bands'] = []; e['nodes'] = []", "preparer(e, X, Y, l)").replace("('avant', 'apres') if", "(os.environ.get('Q', 'armees groupes').split()) if")
s = s.replace("e['camps'] = []; e['nodes'] = [{", "e['camps'] = []; e['nodes'] = [] and [{")
a = s.index("            if mode == 'sol':"); b = s.index("            else:\n                ouvrir(p, q, 1280, 800, 2")
s = s[:a] + """            if mode == 'photos':
                for nom, l, h, d, m in (('ecran', 1280, 800, 1, False), ('tel', 390, 780, 2, True)):
                    ouvrir(p, q, l, h, d, m, lieu='plaines'); time.sleep(1); p.photo(f'groupes-{q}-{nom}.png')
                    for _ in range(2): p.js("document.querySelector('[aria-label=Dézoomer]').click()"); time.sleep(.3)
                    time.sleep(.6); p.photo(f'groupes-{q}-{nom}-mi.png')
""" + s[b:]
import os, json
SORTES = [('wolves', dict(wolf=5)), ('goblins', dict(goblin=8, shaman=1)), ('trolls', dict(troll=1, goblin=12)), ('wyverns', dict(wyvern=1, boar=3)), ('skeletons', dict(skeleton=10, shaman=2)), ('spiders', dict(spider=9)), ('behemoths', dict(behemoth=40)), ('bears', dict(bear=5))]
PLACES = [(-140, -230), (150, -210), (-150, 190), (150, 200), (-440, -60), (440, -30), (-420, 220), (430, 220)]
TEL = [(-260, 170), (170, 190), (-110, 340), (230, 370), (-290, 480), (60, 520), (290, 560), (-140, 660)]
def preparer(e, X, Y, l):
    m = json.load(open(r'C:/Users/lotha/essai-graphismes/rendus/bande-modele.json'))
    e['nodes'] = []; vide = {k: 0 for k in e['troops']}; x, y = (0, 215) if l > 700 else (-20, 190)
    e['armies'] = [dict(id=801, troops={**vide, 'warrior': 60}, position={'x': X + x, 'y': Y + y}, order=None, plan=[], status='idle', load={}, fought=[], escaped=[], hero=None, dragon=False, keys=[], mana={'points': {}, 'at': 0}, war=None, post=None)]
    e['bands'] = [{**m, 'id': 900 + i, 'kind': n, 'monsters': k, 'level': 1 + i % 4, 'home': {'x': X + x, 'y': Y + y}, 'still': True, 'encampment': None, 'since': None, 'chase': None, 'invasion': None, 'raid': False} for i, ((n, k), (x, y)) in enumerate(zip(SORTES, TEL if l < 700 else PLACES))]
exec(compile(s, 'essai', 'exec'))
