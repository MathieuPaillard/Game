"""Les gobelins animés dans la vraie carte : essai_gobelins.py photos  (dist-heros)
Une ronde, un combat gagné par l'armée (ils tombent), un autre perdu (ils fêtent), un secours, une bande d'invasion qui s'en va."""
s = open(r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py', encoding='utf8').read().replace('__file__', "r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py'")
s = s.replace("'apres': 8802", "'heros': 8806").replace("'avant': 8801, ", "").replace("e['bands'] = []; e['nodes'] = []", "preparer(e, X, Y)")
s = s.replace("e['camps'] = []; e['nodes'] = [{", "e['camps'] = []; e['nodes'] = [] and [{").replace("nextBandAt:t+9e6", "nextBandAt:t+4e3")
a = s.index("        for q in (('avant', 'apres')"); b = s.index("    finally:\n        edge.terminate()")
s = s[:a] + """        ouvrir(p, 'heros', 1280, 800, 1, False, lieu='plaines')
        p.js("document.documentElement.dataset.motion='full'")
        for _ in range(int(os.environ.get('ZOOM', 0))): p.js("document.querySelector('[aria-label=Zoomer]').click()"); time.sleep(.2)
        p.js('''window.J=[];const t0=performance.now();let av='';setInterval(()=>{const l=[...document.querySelectorAll('.band,.band-ghost')].filter(b=>b.querySelector('image')).map(b=>{
          const f=[...b.querySelectorAll('image')].map(i=>i.getAttribute('href').split('/').pop().replace(/-[^-]{8}\\\\.webp/,'').slice(0,22)+(i.getAttribute('class')||''));
          return (b.dataset.target?JSON.parse(b.dataset.target).band:'FANTOME '+b.firstElementChild.getAttribute('class'))+' '+[...new Set(f)].join('+')+(b.querySelector('.lean')?' COURT':'')+(b.querySelector('.born')?' NAIT':'')+(b.querySelector('g[transform^=scale]')?' G':' D')}).sort();
          for(const x of l)if(!av.includes('|'+x+'|'))J.push(Math.round((performance.now()-t0)/100)/10+'s '+x);av='|'+l.join('|')+'|'},50)''')
        for i in range(int(os.environ.get('N', 30))): time.sleep(.9); p.photo(f'gob-{i}.png')
        print('\\n'.join(p.js('J.slice(0,150)')))
        if os.environ.get('MESURE'):
            p('Emulation.setCPUThrottlingRate', rate=6)
            for mo in ('full', 'light', 'full', 'light'): p.js(f"document.documentElement.dataset.motion='{mo}'"); time.sleep(1); print(mo, p.js(BOUCLE.replace('n%4==0', 'false').replace('n<240', 'n<400')))
""" + s[b:]
import json, time
def preparer(e, X, Y):
    m = json.load(open(r'C:/Users/lotha/essai-graphismes/rendus/bande-modele.json')); vide = {k: 0 for k in e['troops']}; t = int(time.time() * 1000)
    g = lambda i, x, y, n, **k: {**m, 'id': i, 'kind': 'goblins', 'monsters': n, 'level': 1, 'home': {'x': X + x, 'y': Y + y}, 'still': False, 'since': None if k.get('still') else t, **k}
    armee = lambda i, x, y, b, **tr: dict(id=i, troops={**vide, **tr}, position={'x': X + x, 'y': Y + y}, order={'type': 'band', 'band': b}, plan=[], status='marching', load={}, fought=[], escaped=[], hero=None, dragon=False, keys=[], mana={'points': {}, 'at': 0}, war=None, post=None)
    e['nodes'] = []
    e['bands'] = [g(901, 250, -130, dict(goblin=60)), g(902, 330, 150, dict(goblin=220), still=True), g(903, -330, 150, dict(goblin=900), still=True), g(904, -260, -130, dict(goblin=60), invasion=dict(id=1, theme='ashGoblins', endsAt=t + 9000)), g(905, 60, 300, dict(goblin=200, shaman=12)), g(906, 420, 330, dict(goblin=60), since=None, chase=dict(army=811, position={'x': X + 340, 'y': Y + 360}))]
    e['armies'] = [armee(811, 250, 100, 902, warrior=450), armee(812, -250, 100, 903, warrior=3)]
exec(compile(s, 'essai', 'exec'))
