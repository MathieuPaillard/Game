"""Les loups animés : essai_loups.py photos|mesure  (Q=heros animés, Q=groupes fixes ; REPOS=1 sans zoom)"""
import os, json
s = open(r'C:/Users/lotha/essai-graphismes/scripts/essai_groupes.py', encoding='utf8').read()
s = s.replace("'armees groupes'", "'heros'")
s = s.replace("exec(compile(s, 'essai', 'exec'))", '''
LOUPS = [(-210, -170, False), (210, -170, True), (-330, 90, True), (330, 90, False), (-130, 230, False), (190, 230, True)]
def preparer(e, X, Y, l):
    m = json.load(open(r'C:/Users/lotha/essai-graphismes/rendus/bande-modele.json')); t = e['updatedAt']
    e['nodes'] = []; vide = {k: 0 for k in e['troops']}
    e['bands'] = [{**m, 'id': 900 + i, 'kind': 'wolves', 'monsters': dict(wolf=5), 'level': 1 + i % 3, 'home': {'x': X + x, 'y': Y + y}, 'still': f, 'since': None if f else t, 'phase': 40 * i} for i, (x, y, f) in enumerate(LOUPS)]
    e['armies'] = [dict(id=801, troops={**vide, 'warrior': 60}, position={'x': X + 20, 'y': Y + 170}, order=None, plan=[], status='idle', load={}, fought=[], escaped=[], hero=None, dragon=False, keys=[], mana={'points': {}, 'at': 0}, war=None, post=None)]
s = s.replace("lieu='plaines'); time.sleep(1)", "lieu='plaines'); p.js(\\"document.documentElement.dataset.motion='full'\\"); print(p.js(\\"[document.querySelectorAll('.film').length, document.documentElement.dataset.motion, [...document.querySelectorAll('.film')].map(f=>f.getAttribute('href').slice(-24)).join()].join(' ')\\")); time.sleep(1)")
s = s.replace("    r = p('Page.addScript", "    json.dump(b, open(r'C:/Users/lotha/essai-graphismes/rendus/sauvegarde-loups.json', 'w')); r = p('Page.addScript")
s = s.replace("p('Emulation.setCPUThrottlingRate', rate=6)", "p.js(\\"document.documentElement.dataset.motion='full'\\"); p('Emulation.setCPUThrottlingRate', rate=6)")
exec(compile(s, 'essai', 'exec'))''')
exec(compile(s, 'essai_groupes', 'exec'))
