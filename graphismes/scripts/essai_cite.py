"""La cité dessinée dans le vrai jeu (dist-cite4) : essai_cite.py photos|mesure"""
s = open(r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py', encoding='utf8').read().replace('__file__', "r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py'")
import re
s = s.replace("{'avant': 8801, 'apres': 8802}", "{'cite4': 8814, 'heros': 8816, 'avant4': 8818}").replace("    r = p('Page.addScript", "    preparer(e)\n    r = p('Page.addScript")
s = s.replace("/Alentours/.test", "/Cité/.test")
a = s.index("        for q in (('avant', 'apres')"); b = s.index("    finally:\n        edge.terminate()")
s = s[:a] + """        if mode == 'photos':
            for nom, l, h, d, mob, zoom in (('large', 1280, 800, 1.5, False, -2),) if os.environ.get('MURS') else (('large', 1280, 800, 1.5, False, -2), ('pres', 1280, 800, 1.5, False, 2), ('tel', 390, 780, 2, True, 0)):
                ouvrir(p, 'cite4', l, h, d, mob); p.js("document.documentElement.dataset.motion='full'")
                for _ in range(abs(zoom)): p.js(f"document.querySelector('[aria-label={'Zoomer' if zoom > 0 else 'Dézoomer'}]')?.click()"); time.sleep(.25)
                time.sleep(1.6); p.photo(f"cite-{nom}{os.environ.get('MURS', '')}{'siege' if os.environ.get('SIEGE') else ''}.png")
                print(nom, p.js("[document.querySelectorAll('.building').length,document.querySelectorAll('.carrier').length,[...document.querySelectorAll('.building>image')].map(i=>i.getAttribute('href').split('/').pop().replace(/-[^-]{8}\\\\.webp/,'')).join(' ')]"))
        elif mode == 'fin':  # SIEGE=1 : le siège se termine, une photo par demi-seconde quand les monstres tombent
            ouvrir(p, 'cite4', 1280, 800, 1); p.js("document.documentElement.dataset.motion='full'"); k = 0
            for i in range(150):
                if p.js("!!document.querySelector('.aftermath')"): p.photo(f'siege-fin-{k}.png'); k += 1; time.sleep(.3)
                elif k: break
                else: time.sleep(.2)
            print('photos', k, 'reste', p.js("[!!document.querySelector('.siege'),!!document.querySelector('.aftermath')]"))
        elif mode == 'gestes':
            ouvrir(p, 'cite4', 1280, 800, 1.5); p.js("document.documentElement.dataset.motion='full'")
            milieu = lambda nom: p.js(f"(()=>{{const b=[...document.querySelectorAll('.spot')].find(x=>x.getAttribute('aria-label').startsWith('{nom}')).querySelector('.touch').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]}})()")
            sous = "(x,y)=>document.elementFromPoint(x,y)?.closest('[role=button]')?.getAttribute('aria-label')"
            for n in ('Caserne', 'Tour des mages', 'Château', 'Puits', 'Ferme', 'Mine', 'Académie', 'Remparts'): print(n, '->', p.js(f"({sous})(...{milieu(n)})"))
            image = "[...document.querySelectorAll('.spot')].find(x=>x.getAttribute('aria-label').startsWith('Aire'))"
            for i in range(7):
                print(i, p.js(f"[{image}.querySelector('.building>image').getAttribute('href').split('/').pop(),!!{image}.querySelector('.map-puff'),{image}.getAttribute('aria-label')].join(' | ')")); p.photo(f'geste-{i}.png') if i < 5 else None; time.sleep(1)
            p.js("[...document.querySelectorAll('button')].find(x=>/Aménager/.test(x.textContent)).click()"); time.sleep(.5)
            x, y = milieu('Caserne')
            p('Input.dispatchMouseEvent', type='mousePressed', x=x, y=y, button='left', buttons=1, clickCount=1)
            for i in range(1, 9): p('Input.dispatchMouseEvent', type='mouseMoved', x=x - 20 * i, y=y - 6 * i, button='left', buttons=1); time.sleep(.03)
            time.sleep(.3); p.photo('geste-tire.png'); print('avant', [x, y], 'pendant', milieu('Caserne'))
            p('Input.dispatchMouseEvent', type='mouseReleased', x=x - 160, y=y - 48, button='left', buttons=0, clickCount=1); time.sleep(.5); print('apres', milieu('Caserne'))
            for nom, dx, dy, k in (('Scierie', -95, 20, 'mur'), ('Scierie', 130, 30, 'libre'), ('Hôpital', 300, 60, 'dehors')):
                x, y = milieu(nom); p('Input.dispatchMouseEvent', type='mousePressed', x=x, y=y, button='left', buttons=1, clickCount=1)
                for i in range(1, 9): p('Input.dispatchMouseEvent', type='mouseMoved', x=x + dx * i / 8, y=y + dy * i / 8, button='left', buttons=1); time.sleep(.03)
                time.sleep(.3); p.photo(f'geste-{k}.png')
                p('Input.dispatchMouseEvent', type='mouseReleased', x=x + dx, y=y + dy, button='left', buttons=0, clickCount=1); time.sleep(.5)
                print(k, [round(x), round(y)], '->', milieu(nom), p.js("[...document.querySelectorAll('[role=status],[role=alert],.toast')].map(e=>e.textContent.trim()).join(' / ')"))
        else:
            for q in (os.environ.get('Q', 'heros cite4').split()):
                ouvrir(p, q, 1280, 800, 2); p('Emulation.setCPUThrottlingRate', rate=6)
                for mo in ('full', 'light'):
                    p.js(f"document.documentElement.dataset.motion='{mo}'"); time.sleep(.8); print(q, mo, 'repos', p.js(BOUCLE.replace('n%4==0', 'false')))
                print(q, 'zoom', p.js(BOUCLE)); p('Emulation.setCPUThrottlingRate', rate=1)
""" + s[b:]
import socketserver; socketserver.BaseServer.handle_error = lambda *a: None
def preparer(e):
    if mode == 'gestes': e['dragon'] = dict(stage='egg', hatchAt=None, xp=0, restUntil=None, nature=None)
    t = int(time.time() * 1000); N = dict(castle=6, farm=5, sawmill=4, quarry=4, goldMine=3, manaWell=2, barracks=4, academy=0, mageTower=3, walls=3, dragonRoost=0, warehouse=2, hospital=1, guildHall=0, scoutRelay=2)
    if os.environ.get('TOUT'): N = {k: 3 for k in N}
    if os.environ.get('MURS'): N['walls'] = int(os.environ['MURS'])
    e['levels'].update(N); e['constructions'] = [dict(building=b, targetLevel=N[b] + 1, startedAt=t - int(a * 1000), endsAt=t + int(c * 1000)) for b, a, c in (('academy', 300, 400), ('farm', 100, 400), ('castle', 50, 100), (('dragonRoost', 7, 5) if mode == 'gestes' else ('dragonRoost', 100, 900)))]
    if os.environ.get('SIEGE'):  # SIEGE=1 : un siège en cours, préparé par les règles du jeu (rendus/siege.json, photos cite-*siege.png)
        import json; d = json.load(open('C:/Users/lotha/essai-graphismes/rendus/' + ('siegefin' if mode == 'fin' else 'siege') + '.json')); dec = t - 1800000000000 - 4000
        f = lambda v: {k: f(w) for k, w in v.items()} if isinstance(v, dict) else [f(w) for w in v] if isinstance(v, list) else v + dec if isinstance(v, (int, float)) and v > 1.7e12 else v
        d = f(d); e.update(bands=[{**b, 'goal': dict(e['city'])} for b in d['bands']], battles=d['battles'], nextId=max(e['nextId'], d['nextId'])); e['troops'].update(d['troops'])
import time
exec(compile(s, 'essai', 'exec'))
