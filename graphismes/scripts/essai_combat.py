"""Les attaques dans l'écran de combat : essai_combat.py photos  (dist-heros)"""
import os, json, time
s = open(r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py', encoding='utf8').read().replace('__file__', "r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py'")
s = s.replace("'apres': 8802", "'heros': 8806, 'rangs': 8820, 'cite4': 8814, 'echelle': 8822").replace("'avant': 8801, ", "").replace("e['bands'] = []; e['nodes'] = []", "preparer(e, X, Y)")
s = s.replace("e['camps'] = []; e['nodes'] = [{", "e['camps'] = []; e['nodes'] = [] and [{")
a = s.index("        for q in (('avant', 'apres')"); b = s.index("    finally:\n        edge.terminate()")
s = s[:a] + """        q = os.environ.get('Q', 'heros')
        clic = lambda t: p.js("(b=>{b?.dispatchEvent(new MouseEvent('click',{bubbles:true}));return !!b})([...document.querySelectorAll('button,a,[role=button],svg [tabindex]')].find(b=>new RegExp(" + json.dumps(t) + ",'i').test((b.ariaLabel||'')+' '+b.textContent)))")
        for nom, l, h, d, m in (('ecran', 1280, 900, 2, False), ('tel', 390, 844, 2, True)):
            ouvrir(p, q, l, h, d, m, lieu='plaines')
            p.js("document.documentElement.dataset.motion='full'")
            print(clic('Au combat contre')); time.sleep(1); print(clic('Voir la bataille|Voir le combat|Suivre')); time.sleep(1)
            print(p.js("document.querySelectorAll('.scene .frame').length")); p.js("document.querySelector('.scene')?.scrollIntoView({block:'center'})")
            p.js("window.V=[];const z=setInterval(()=>{const i=document.querySelector('.scene .frame img');V.push(i?getComputedStyle(i).transform.split(',')[4]+(i.className):'-')},60);setTimeout(()=>clearInterval(z),9000)")
            time.sleep(9.3); print(p.js("[...new Set(V)].join(' ; ')")); p.photo(f'combat-{q}-{nom}.png')
            p.js("document.querySelectorAll('.scene .frame img').forEach(i=>{i.style.animation='none';i.style.transform='translateX(-50%)'})"); time.sleep(.2); p.photo(f'combat-{q}-{nom}-coup.png')
""" + s[b:]
import json
def preparer(e, X, Y):
    m = json.load(open(r'C:/Users/lotha/essai-graphismes/rendus/bande-modele.json')); vide = {k: 0 for k in e['troops']}
    e['nodes'] = []
    e['bands'] = [{**m, 'id': 900, 'kind': 'trolls', 'monsters': dict(troll=30, goblin=300), 'level': 5, 'home': {'x': X + 170, 'y': Y + 150}, 'still': True, 'encampment': None, 'since': None, 'chase': None, 'invasion': None, 'raid': False}]
    e['armies'] = [dict(id=804, troops={**vide, 'warrior': 300, 'archer': 90, 'rider3': 30, 'wolfRider5': 9, 'druid4': 8, 'crossbowman2': 20, 'priest4': 6}, position={'x': X + 130, 'y': Y + 130}, order={'type': 'band', 'band': 900}, plan=[], status='marching', load={}, fought=[], escaped=[], hero=None, dragon=False, keys=[], mana={'points': {}, 'at': 0}, war=None, post=None)]
exec(compile(s, 'essai', 'exec'))
