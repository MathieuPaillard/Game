"""Les rangs à la Caserne : essai_rangs.py photos  (dist-heros)"""
import os, json, time
s = open(r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py', encoding='utf8').read().replace('__file__', "r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py'")
s = s.replace("'apres': 8802", "'heros': 8806, 'rangs': 8820, 'cite4': 8814, 'echelle': 8822").replace("'avant': 8801, ", "").replace("e['bands'] = []; e['nodes'] = []", "preparer(e)")
s = s.replace("e['camps'] = []; e['nodes'] = [{", "e['camps'] = []; e['nodes'] = [] and [{")
a = s.index("        for q in (('avant', 'apres')"); b = s.index("    finally:\n        edge.terminate()")
s = s[:a] + """        q = os.environ.get('Q', 'heros')
        for nom, l, h, d, m in (('ecran', 1280, 900, 1, False), ('tel', 390, 844, 2, True)):
            ouvrir(p, q, l, h, d, m, lieu='plaines')
            clic = lambda t: p.js("(b=>{b?.dispatchEvent(new MouseEvent('click',{bubbles:true}));return !!b})([...document.querySelectorAll('button,a,[role=button],svg [tabindex]')].find(b=>new RegExp(" + json.dumps(t) + ",'i').test((b.ariaLabel||'')+' '+b.textContent)))")
            print(clic('Cité$')); time.sleep(.8); print(clic('Caserne')); time.sleep(.8)
            print(p.js("document.querySelectorAll('.who-icon').length")); p.js("document.querySelector('.who').click()"); time.sleep(.4)
            p.js("document.querySelector('.troop').scrollIntoView({block:'start'})"); time.sleep(.4); p.photo(f'rangs-{q}-{nom}.png'); p.js("document.querySelector('.who').click()"); time.sleep(.5); p.photo(f'liste-{q}-{nom}.png')
""" + s[b:]
def preparer(e):
    e['nodes'] = []; e['bands'] = []; e['levels'] = {**e['levels'], 'castle': 25, 'barracks': 25, 'library': 25} if 'library' in e['levels'] else {**e['levels'], 'castle': 25, 'barracks': 25}
    e['techs'] = {**e['techs'], **{f'rank{i}': 1 for i in (2, 3, 4, 5)}}
    for l in ('warrior', 'archer', 'rider', 'mage'):
        for i in ('', 2, 3, 4, 5): e['troops'][f'{l}{i}'] = 12
exec(compile(s, 'essai', 'exec'))
