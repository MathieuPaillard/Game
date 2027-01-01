"""Les armées et les troupes dans le jeu : essai_armees.py sol|mesure  (version construite dans dist-armees)"""
s = open(r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py', encoding='utf8').read().replace('__file__', "r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py'")
s = s.replace("'apres': 8802", "'apres': 8802, 'bandes': 8803, 'armees': 8804").replace("e['bands'] = []; e['nodes'] = []", "preparer(e, X, Y)").replace("('avant', 'apres') if", "(os.environ.get('Q') or 'armees',) if")
s = s.replace("e['camps'] = []; e['nodes'] = [{", "e['camps'] = []; e['nodes'] = [NOEUD] + [] and [{")
s = s.replace("p.photo(f'sol-{q}-{lieu}.png');", "menus(p, q, lieu);")
s = s.replace("    b = json.loads(p.js(", "    for _ in range(20):\n        if p.js(\"!!localStorage.getItem('royaume-sauvegarde')\"): break\n        time.sleep(.5)\n    b = json.loads(p.js(", 1)
import os, json
def preparer(e, X, Y):
    M_ = r'C:/Users/lotha/essai-graphismes/rendus/bande-modele.json'
    if e['bands']: json.dump(e['bands'][0], open(M_, 'w'))
    m = json.load(open(M_))
    vide = {k: 0 for k in e['troops']}
    base = 'warrior archer rider mage paladin crossbowman wolfRider druid arcanist priest orcShaman runist'.split()
    e['troops'] = {**vide, **{k: 40 + 7 * i for i, k in enumerate(base)}}
    e['bands'] = [{**m, 'id': 900, 'kind': 'trolls', 'monsters': dict(troll=30, goblin=300), 'level': 5, 'home': {'x': X + 300, 'y': Y + 150}, 'still': True, 'encampment': None, 'since': None, 'chase': None, 'invasion': None, 'raid': False}]
    e['heroes'] = [{'id': h, 'level': 5, 'xp': 0, 'talents': {}, 'attributes': {'strength': 0, 'agility': 0, 'spirit': 0, 'vigor': 0}, 'restUntil': None, 'equipment': {}, 'formation': None} for h in ('ysolde', 'garrok')]
    e['dragon'] = {'stage': 'grown', 'hatchAt': None, 'xp': 100, 'restUntil': None, 'nature': 'ember'}
    e['levels'] = {**e['levels'], 'castle': 8, 'barracks': 8}
    globals()['NOEUD'] = {'id': 921, 'resource': 'wood', 'level': 2, 'position': {'x': X - 250, 'y': Y + 170}, 'remaining': 1500}
    e['nodes'] = [NOEUD]
    def a(i, x, y, statut='idle', ordre=None, heros=None, dragon=False, cles=(), **t):
        return dict(id=800 + i, troops={**vide, **t}, position={'x': X + x, 'y': Y + y}, order=ordre, plan=[], status=statut, load={}, fought=[], escaped=[], hero=heros, dragon=dragon, keys=list(cles), mana={'points': {}, 'at': 0}, war=None, post=None)
    e['armies'] = [a(1, -260, -150, warrior=60, heros='ysolde'), a(2, 0, 190, 'marching', {'type': 'point', 'x': X - 900, 'y': Y + 200}, archer=40),
                   a(3, -250, 170, 'gathering', {'type': 'node', 'node': 921}, warrior=80), a(4, 240, 130, 'marching', {'type': 'band', 'band': 900}, warrior=400, archer=300, paladin=100, druid=80),
                   a(5, 270, -150, warrior=1200, dragon=True, heros='garrok')]
def menus(p, q, lieu):
    if os.environ.get('CARTE'): pass
    for h in ('', '1') if os.environ.get('CARTE') else ():
        time.sleep(1.5); p.photo(f'armees-{lieu}{h}.png')
        if not h: p.js("document.querySelector('[aria-label=Zoomer]').click()")
    p.js("[...document.querySelectorAll('g.army,[class~=army]')].slice(-1)[0]?.dispatchEvent(new MouseEvent('click',{bubbles:true}))")
    time.sleep(1); p.photo(f'armees-{lieu}2.png')
    p.js("document.querySelector('[aria-label=Dézoomer]')?.click()")
    def clic(t):
        r = p.js("(b=>{b?.dispatchEvent(new MouseEvent('click',{bubbles:true}));return !!b})([...document.querySelectorAll('button,a,[role=button],svg [tabindex]')].find(b=>new RegExp(" + json.dumps(t) + ",'i').test((b.ariaLabel||'')+' '+b.textContent)))"); time.sleep(1.2); print(t, r)
    if os.environ.get('CARTE'):
        for i in range(7):
            p.js("document.querySelector('[aria-label=Dézoomer]')?.click()"); time.sleep(.3)
            if i in (2, 6): time.sleep(.6); p.photo(f'armees-loin{i}.png')
        edge.terminate(); os._exit(0)
    clic('Au combat contre'); p.photo('armees-combat0.png')
    clic('Voir la bataille|Voir le combat|Suivre'); p.photo('armees-combat.png')
    clic('Fermer'); clic('Fermer'); clic('^ ?.*Cité$'); p.photo('armees-cite.png'); clic('Caserne'); time.sleep(.5); p.photo('armees-caserne.png')
    print(p.js("[...document.querySelectorAll('button')].map(b=>(b.ariaLabel||b.textContent).trim().slice(0,40)).join(' | ')")[:1500]); edge.terminate(); os._exit(0)
exec(compile(s, 'essai', 'exec'))
