"""La vraie carte, avant et après les images : photos, et fluidité au dézoom sur un appareil ralenti.
essai_carte.py photos|mesure   (deux versions construites du jeu : dist-avant et dist-apres)"""
import functools, http.server, os, subprocess, sys, tempfile, threading, time, json
ICI = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(ICI, 'captures.py'), encoding='utf8').read().rsplit('\nmain()', 1)[0], 'captures.py', 'exec'))
SP = r'C:/Users/lotha/AppData/Local/Temp/claude/s/065746918283/scratchpad'
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
    protocol_version = 'HTTP/1.1'
H.extensions_map = {**H.extensions_map, '.js': 'text/javascript', '.webp': 'image/webp'}
PORTS = {'avant': 8801, 'apres': 8802}
for k, v in PORTS.items():
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', v), functools.partial(H, directory=f'{SP}/dist-{k}')).serve_forever, daemon=True).start()
X, Y = 1774, 2662
import math
# Un endroit de chaque terrain, pour juger le sol (rayon depuis le centre de la carte, direction en tours)
LIEUX = dict(plaines=(8816, 445), foret=(11720, 441), collines=(2179, 264), marais=(6408, 256), depart=(1774, 2662), coeur=(8816, 445))
NOEUDS = [('food', -330, 60), ('wood', -190, 270), ('stone', 60, 330), ('gold', 350, 40), ('mana', 260, 280)]
CAMPS_ = [('goblinCamp', -330, -40), ('wolfDen', -330, 260), ('hauntedRuins', 0, 330), ('trollLair', 330, 240), ('wyvernNest', 330, -130)]
def ouvrir(p, quoi, l, h, d, mobile=False, lieu=None):
    X, Y = LIEUX[lieu] if lieu else (1774, 2662)
    url = f'http://127.0.0.1:{PORTS[quoi]}/'
    p('Emulation.setDeviceMetricsOverride', width=l, height=h, deviceScaleFactor=d, mobile=mobile)
    p('Page.navigate', url=url); time.sleep(1.5)
    if not p.js("!!localStorage.getItem('royaume-sauvegarde')"):
        for t in ('sans compte', 'Humains'):
            p.js(f"[...document.querySelectorAll('button')].find(x=>x.textContent.includes('{t}'))?.click()"); time.sleep(1)
    b = json.loads(p.js("localStorage.getItem('royaume-sauvegarde')")); e = b['state']
    e['city'] = {'x': X, 'y': Y}; e['explored'] = '_' * len(e['explored']); e['bands'] = []; e['nodes'] = []
    e['camps'] = [{'id': f'camp-{11 + i}', 'kind': k, 'position': {'x': X + a, 'y': Y + c}, 'growth': 1} for i, (k, a, c) in enumerate(CAMPS_)]
    if lieu:
        e['camps'] = []; e['nodes'] = [{'id': 921 + i, 'resource': k, 'level': i + 1, 'position': {'x': X + a, 'y': Y + c}, 'remaining': 1500} for i, (k, a, c) in enumerate(NOEUDS)]
    r = p('Page.addScriptToEvaluateOnNewDocument', source=f"{{const s={json.dumps(b)},t=Date.now();Object.assign(s.state,{{updatedAt:t,tickedAt:t,nextBandAt:t+9e6,nextNodeAt:t+9e6}});localStorage.setItem('royaume-sauvegarde',JSON.stringify(s))}}")
    p('Page.navigate', url=url); time.sleep(1.5)
    p.js("[...document.querySelectorAll('button')].find(x=>/sans compte/i.test(x.textContent))?.click()"); time.sleep(.8)
    p.js("[...document.querySelectorAll('button')].find(x=>/Alentours/.test(x.textContent))?.click()"); time.sleep(1)
    p('Page.removeScriptToEvaluateOnNewDocument', identifier=r['identifier'])
# Dézoome et rezoome à la molette, et relève la durée de chaque image affichée
BOUCLE = '''new Promise(fin=>{const c=document.querySelector('svg.map'),b=c.getBoundingClientRect(),d=[];let a=performance.now(),n=0,noeuds=0,im=0;
const f=()=>{const t=performance.now();d.push(t-a);a=t;n++;if(n%4==0)c.dispatchEvent(new WheelEvent('wheel',{deltaY:(n%240<120?1:-1)*60,clientX:b.left+b.width/2,clientY:b.top+b.height/2,bubbles:true,cancelable:true}));
im=Math.max(im,c.querySelectorAll('image').length);if(n<240&&performance.now()-t0<12000)requestAnimationFrame(f);else{const s=d.slice(2).sort((x,y)=>x-y),q=k=>+s[Math.floor(s.length*k)].toFixed(1);fin({median:q(.5),p95:q(.95),pire:q(.999),plus_de_50ms:s.filter(x=>x>50).length,images:n,elements_image_max:im})}};const t0=performance.now();requestAnimationFrame(f)})'''
mode, gpu = sys.argv[1], sys.argv[2:] != ['sans-gpu']
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profil:
    port = 9336 if gpu else 9337
    edge = subprocess.Popen([EDGE, '--headless=new', *(['--use-angle=d3d11', '--enable-gpu'] if gpu else ['--disable-gpu']), f'--remote-debugging-port={port}', f'--user-data-dir={profil}', '--no-first-run', '--disable-extensions', '--remote-allow-origins=*', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        p = Page(port); p('Page.enable')
        for q in (('avant', 'apres') if not os.environ.get('INVERSE') else ('apres', 'avant')):
            if mode == 'sol':
                if q == 'avant' and not os.environ.get('AVANT'): continue
                for lieu in (os.environ.get('OU') or 'plaines foret collines marais depart coeur').split():
                    ouvrir(p, q, 1280, 800, 1, lieu=lieu)
                    if lieu == 'coeur':
                        for pas in [400] * 12 + [-500] * 4:
                            p.js(f"(c=>{{const b=c.getBoundingClientRect();c.dispatchEvent(new WheelEvent('wheel',{{deltaY:{pas},clientX:b.left+b.width/2,clientY:b.top+b.height/2,bubbles:true,cancelable:true}}))}})(document.querySelector('svg.map'))"); time.sleep(.1)
                        time.sleep(.6)
                    p.photo(f'sol-{q}-{lieu}.png'); print(lieu, 'reflets', p.js("[document.querySelectorAll('.glint').length, getComputedStyle(document.querySelector('.glint')||document.body).animationName].join()"))
                    for _ in range(3): p.js("document.querySelector('[aria-label=Dézoomer]').click()"); time.sleep(.25)
                    time.sleep(.5); p.photo(f'sol-{q}-{lieu}-loin.png')
            elif mode == 'photos':
                ouvrir(p, q, 1280, 800, 1.5); p.photo(f'carte-{q}.png')
                for _ in range(2): p.js("document.querySelector('[aria-label=Zoomer]').click()"); time.sleep(.3)
                time.sleep(.6); p.photo(f'carte-{q}-pres.png')
                for _ in range(5): p.js("document.querySelector('[aria-label=Dézoomer]').click()"); time.sleep(.3)
                time.sleep(.6); p.photo(f'carte-{q}-loin.png')
                if q == 'apres': ouvrir(p, q, 390, 780, 2, True); p.photo('carte-apres-tel.png')
            else:
                ouvrir(p, q, 1280, 800, 2, lieu=os.environ.get('OU') or None)  # une tablette
                p('Emulation.setCPUThrottlingRate', rate=6)
                print(q, 'avec' if gpu else 'sans', 'carte graphique, processeur 6 fois plus lent', p.js(BOUCLE.replace('n%4==0', 'false') if os.environ.get('REPOS') else BOUCLE))
                p('Emulation.setCPUThrottlingRate', rate=1)
    finally:
        edge.terminate()
