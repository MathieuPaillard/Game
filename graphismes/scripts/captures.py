"""Avant/après sur la vraie carte : le jeu qui tourne sur cet ordinateur, ouvert dans un Edge à part, avec une partie
sans compte. Les images ne sont échangées que dans la page ouverte : ni le jeu ni ses parties ne sont modifiés."""
import base64, json, os, socket, struct, subprocess, sys, tempfile, time, urllib.request
ICI = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(ICI, '..', 'rendus')
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
URL = 'http://127.0.0.1:3000/'
class Page:
    def __init__(s, port):
        for _ in range(60):
            try:
                t = [x for x in json.load(urllib.request.urlopen(f'http://127.0.0.1:{port}/json')) if x['type'] == 'page']; break
            except OSError: time.sleep(.25)
        s.k = socket.create_connection(('127.0.0.1', port)); s.n = 0; s.b = b''
        chemin = t[0]['webSocketDebuggerUrl'].split(str(port), 1)[1]
        s.k.sendall(f'GET {chemin} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {base64.b64encode(os.urandom(16)).decode()}\r\nSec-WebSocket-Version: 13\r\n\r\n'.encode())
        while b'\r\n\r\n' not in s.b: s.b += s.k.recv(4096)
        s.b = s.b.split(b'\r\n\r\n', 1)[1]
    def lire(s, n):
        while len(s.b) < n: s.b += s.k.recv(1 << 20)
        r, s.b = s.b[:n], s.b[n:]; return r
    def message(s):
        d = b''
        while True:
            h = s.lire(2); n = h[1] & 127
            if n == 126: n = struct.unpack('>H', s.lire(2))[0]
            elif n == 127: n = struct.unpack('>Q', s.lire(8))[0]
            d += s.lire(n)
            if h[0] & 128: return json.loads(d)
    def __call__(s, m, **p):
        s.n += 1; d = json.dumps({'id': s.n, 'method': m, 'params': p}).encode(); q = os.urandom(4)
        L = len(d); h = bytes([129]) + (bytes([128 | L]) if L < 126 else bytes([254]) + struct.pack('>H', L) if L < 65536 else bytes([255]) + struct.pack('>Q', L))
        s.k.sendall(h + q + bytes(c ^ q[i % 4] for i, c in enumerate(d)))
        while True:
            r = s.message()
            if r.get('id') == s.n:
                if 'error' in r: raise RuntimeError(r['error'])
                return r['result']
    def js(s, code):
        r = s('Runtime.evaluate', expression=code, awaitPromise=True, returnByValue=True)
        if 'exceptionDetails' in r: raise RuntimeError(json.dumps(r['exceptionDetails'])[:1500])
        return r['result'].get('value')
    def photo(s, nom):
        open(os.path.join(R, nom), 'wb').write(base64.b64decode(s('Page.captureScreenshot', format='png')['data']))
uri = lambda n: 'data:image/webp;base64,' + base64.b64encode(open(f'{R}/jeu/{n}-512.webp', 'rb').read()).decode()
IMAGES = {n: uri(n) for n in ('chateau', 'arbre', 'montagne', 'camp')}
ECHANGE = '''(async IM => {
  const carte = document.querySelector('svg.map'), NS = 'http://www.w3.org/2000/svg', compte = {}
  await Promise.all(Object.values(IM).map(u => { const i = new Image(); i.src = u; return i.decode() }))
  const pose = (im, n, x, y, l) => { im.setAttribute('href', IM[n]); im.setAttribute('x', x); im.setAttribute('y', y); im.setAttribute('width', l); im.setAttribute('height', l); compte[n] = (compte[n] || 0) + 1 }
  const est = (im, e) => decodeURIComponent(im.getAttribute('href') || '').includes('>' + e + '<')
  for (const im of [...carte.querySelectorAll('image')]) {
    const s = +im.getAttribute('width') / 1.5, cx = +im.getAttribute('x') + s * .75, cy = +im.getAttribute('y') + s * .75
    if (est(im, '🏰')) { pose(im, 'chateau', cx - 82, cy - 98, 165); im.closest('.city').querySelector('.spot-base').style.display = 'none' }
    else if ((est(im, '🌲') || est(im, '🌳')) && !im.closest('[role=button]')) { const l = s * 1.64; pose(im, 'arbre', cx - l / 2, cy + s * .5 - l * .885, l); const o = im.parentNode.querySelector('.shade'); if (o) o.style.display = 'none' }
    else if (est(im, '👺') && im.closest('.camp')) { pose(im, 'camp', cx - 75, cy - 74, 150); const c = im.closest('.camp'); c.querySelector('.campfire')?.remove(); c.querySelector('.spot-base').style.display = 'none' }
  }
  for (const g of [...carte.querySelectorAll('path.rock')].map(p => p.parentNode)) {
    for (const m of g.querySelector('.rock').getAttribute('d').matchAll(/M([\\d.-]+),([\\d.-]+) ([\\d.-]+),([\\d.-]+) ([\\d.-]+),/g)) {
      const [x0, y, , h, x1] = m.slice(1).map(Number), l = (x1 - x0) * 1.3, im = document.createElementNS(NS, 'image')
      g.appendChild(im); pose(im, 'montagne', (x0 + x1) / 2 - l / 2, y - l * .80, l)
    }
    for (const p of g.querySelectorAll('path')) p.style.display = 'none'
  }
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
  return compte
})(%s)''' % json.dumps(IMAGES)
# Où sont les arbres, les montagnes et les massifs : pour refaire le même morceau de carte en 3D
DECOR = '''(() => { const c = document.querySelector('svg.map'), r = Math.round, a = []
  for (const im of c.querySelectorAll('image')) if (/%F0%9F%8C%B[23]/.test(im.getAttribute('href')) && !im.closest('[role=button]')) { const s = +im.getAttribute('width') / 1.5; a.push([r(+im.getAttribute('x') + s * .75 - 1774), r(+im.getAttribute('y') + s * 1.25 - 2662), r(s)]) }
  const m = [...c.querySelectorAll('path.rock')].flatMap(p => [...p.getAttribute('d').matchAll(/M([\\d.-]+),([\\d.-]+) [\\d.-]+,[\\d.-]+ ([\\d.-]+),/g)].map(q => [r((+q[1] + +q[3]) / 2 - 1774), r(q[2] - 2662), r(q[3] - q[1])]))
  const g = [...c.querySelectorAll('.massif')].map(p => p.getAttribute('points').split(' ').map(q => q.split(',').map((v, i) => r(v - [1774, 2662][i]))))
  return { arbres: a, monts: m, massifs: g } })()'''
def main():
    port = 9333
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profil:
        edge = subprocess.Popen([EDGE, '--headless=new', f'--remote-debugging-port={port}', f'--user-data-dir={profil}', '--no-first-run', '--disable-extensions', '--remote-allow-origins=*', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            p = Page(port); p('Page.enable')
            # Une partie neuve, sans compte, dans ce navigateur jetable ; puis une cité au pied des montagnes, sans brume, et un camp gobelin à côté
            p('Page.navigate', url=URL); time.sleep(2)
            for texte in ('Jouer sans compte', 'Jouer les Humains'):
                p.js(f"[...document.querySelectorAll('button')].find(x=>x.textContent.includes('{texte}')).click()"); time.sleep(1.2)
            brut = json.loads(p.js("localStorage.getItem('royaume-sauvegarde')")); e = brut['state']
            X, Y = 1774, 2662
            e['city'] = {'x': X, 'y': Y}; e['explored'] = '_' * len(e['explored']); e['bands'] = []; e['nodes'] = []
            e['camps'] = [{'id': 'camp-11', 'kind': 'goblinCamp', 'position': {'x': X - 330, 'y': Y - 40}, 'growth': 1}]
            maintenant = "const t=Date.now();s.state.updatedAt=t;s.state.tickedAt=t;s.state.nextBandAt=t+9e6;s.state.nextNodeAt=t+9e6;"
            p('Page.addScriptToEvaluateOnNewDocument', source=f"if(location.port==='3000'){{const s={json.dumps(brut)};{maintenant}localStorage.setItem('royaume-sauvegarde',JSON.stringify(s))}}")
            for nom, l, h, d, mobile, zoom in (('ecran', 1280, 720, 2, False, 0), ('zoom', 1280, 720, 2, False, 2), ('telephone', 390, 780, 3, True, 0)):
                p('Emulation.setDeviceMetricsOverride', width=l, height=h, deviceScaleFactor=d, mobile=mobile)
                p('Page.navigate', url=URL); time.sleep(2)
                a = p.js("(async()=>{const w=t=>new Promise(r=>setTimeout(r,t));const b=[...document.querySelectorAll('button')];(b.find(x=>/sans compte/i.test(x.textContent)))?.click();await w(900);const c=[...document.querySelectorAll('button')].find(x=>/Alentours/.test(x.textContent));c?.click();await w(900);return document.body.innerText.slice(0,200)})()")
                for _ in range(zoom):
                    p.js("document.querySelector('[aria-label=Zoomer]').click()"); time.sleep(.25)
                time.sleep(.8)
                if zoom:  # on glisse la carte, pour voir ensemble la cité et le camp
                    ech = float(p.js("document.querySelector('svg.map g[transform]').getAttribute('transform')").split('scale(')[1][:-1])
                    x0, y0, dx = 640, 560, 165 * ech
                    p('Input.dispatchMouseEvent', type='mousePressed', x=x0, y=y0, button='left', buttons=1, clickCount=1)
                    for i in range(1, 11): p('Input.dispatchMouseEvent', type='mouseMoved', x=x0 + dx * i / 10, y=y0, button='left', buttons=1)
                    time.sleep(.3)
                    p('Input.dispatchMouseEvent', type='mouseReleased', x=x0 + dx, y=y0, button='left', buttons=0, clickCount=1)
                    p('Input.dispatchMouseEvent', type='mouseMoved', x=640, y=690); time.sleep(.6)
                etat = p.js("({t:document.querySelector('svg.map g[transform]')?.getAttribute('transform'),v:document.querySelector('.city')?.getAttribute('transform')})")
                if nom == 'ecran': json.dump(p.js(DECOR), open(os.path.join(ICI, '..', 'page', 'carte.json'), 'w'))
                p.photo(f'{nom}-avant.png'); print(nom, etat, p.js(ECHANGE)); p.photo(f'{nom}-apres.png')
            # Les planches avant/après, avec leurs étiquettes
            f = lambda n: 'data:image/png;base64,' + base64.b64encode(open(f'{R}/{n}.png', 'rb').read()).decode()
            p2 = lambda n: p.js("(async()=>{document.documentElement.innerHTML=" + json.dumps('<body style="margin:0;background:#12141c;color:#efe6cf;font:600 26px Segoe UI;display:flex;gap:16px;padding:16px;box-sizing:border-box">' + ''.join(f'<div style="flex:1"><div style="margin:0 0 10px">{t}</div><img style="width:100%;display:block;border-radius:8px" src="{f(n + s)}"></div>' for t, s in (('Avant (émojis)', '-avant'), ('Après (Blender)', '-apres')))) + ";await Promise.all([...document.images].map(i=>i.decode()))})()")
            for nom, l, h in (('ecran', 1840, 578), ('zoom', 1840, 578), ('telephone', 1000, 1040)):
                p('Emulation.setDeviceMetricsOverride', width=l, height=h, deviceScaleFactor=1.4, mobile=False)
                p('Page.navigate', url='about:blank'); time.sleep(.3)
                p2(nom); p.photo(f'avant-apres-{nom}.png')
        finally:
            edge.terminate()
main()
