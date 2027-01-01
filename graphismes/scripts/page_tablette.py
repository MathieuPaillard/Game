"""La page d'essai de la tablette : le jeu construit, une sauvegarde d'essai remplie de meutes, un compteur d'images."""
import json
R = 'C:/Users/lotha/essai-graphismes/'
b = json.load(open(R + 'rendus/sauvegarde-loups.json')); e = b['state']
# Une bataille près de la cité, pour voir le coup des guerriers : on touche l'armée
m = json.loads(json.dumps(next(x for x in e['bands'] if x['still']))); X, Y = e['city']['x'], e['city']['y']
e['bands'].append({**m, 'id': 950, 'kind': 'trolls', 'monsters': {'troll': 220, 'goblin': 60}, 'level': 5, 'home': {'x': X + 170, 'y': Y + 150}})
for x in e['bands']:
    if x['id'] == 903: x['home'] = {'x': X + 440, 'y': Y - 60}
    if x['id'] == 905: x['home'] = {'x': X + 421, 'y': Y + 215}
a = e['armies'][0]; a['troops'].update(warrior=500, warrior3=60, archer=200); pt = lambda x, y: {'type': 'point', 'x': X + x, 'y': Y + y}
# Un petit tour près de la cité, dans les quatre directions, puis la bataille
for x in e['bands']:
    if x['id'] == 904: x['home'] = {'x': X - 270, 'y': Y + 270}
a.update(position={'x': X - 60, 'y': Y + 110}, order=pt(0, 150), plan=[pt(-50, 190), pt(-110, 150), pt(-50, 110), {'type': 'band', 'band': 950}], status='marching')
h = open(R + 'dist-tablette/index.html', encoding='utf8').read() if False else open('C:/Users/lotha/AppData/Local/Temp/claude/s/065746918283/scratchpad/dist-heros/index.html', encoding='utf8').read()
h = h.replace('<title>Royaume en chantier</title>', '''<title>Essai des loups animés</title>
    <meta name="claude:search" content="Une copie d'essai d'un jeu de stratégie médiéval : une carte avec six meutes de loups dessinées, dont les loups marchent ou respirent sur place. Un petit panneau compte les images par seconde et permet de figer les loups pour comparer, afin de juger la fluidité sur une tablette ou un téléphone." />
    <style>
      #essai { position: fixed; left: 8px; top: 40%; z-index: 9999; width: 132px; padding: 8px; border-radius: 10px; background: #161a2be6; color: #efe6cf; font: 14px/1.35 system-ui, sans-serif; }
      #essai b { display: block; font-size: 26px; line-height: 1.1; font-variant-numeric: tabular-nums; }
      #essai button { width: 100%; min-height: 44px; margin-top: 6px; border: 1px solid #d9ab49; border-radius: 8px; background: #2a3150; color: #efe6cf; font: 600 14px system-ui, sans-serif; }
      .figes .film { animation: none !important; }
    </style>
    <script>
      {
        // Une partie neuve à chaque ouverture, gardée en mémoire seulement : rien n'est enregistré dans l'appareil
        const s = SAUVEGARDE, t = Date.now(), m = new Map()
        Object.assign(s.state, { updatedAt: t, tickedAt: t, nextBandAt: t + 9e6, nextNodeAt: t + 9e6 })
        for (const b of s.state.bands) if (b.since) b.since = t
        m.set('royaume-sauvegarde', JSON.stringify(s)).set('royaume-animations', 'full')
        const store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size } }
        Object.defineProperty(window, 'localStorage', { value: store, configurable: true })
        // Aucun serveur ici
        const vrai = window.fetch
        window.fetch = (u, o) => (String(u.url ?? u).includes('/api/') ? Promise.resolve(new Response('{}', { status: 404 })) : vrai(u, o))
        // Entre tout seul sur la carte
        let essais = 0
        const clic = (r) => { const b = [...document.querySelectorAll('button')].find((x) => r.test(x.textContent)); b?.click(); return !!b }
        const entrer = setInterval(() => { if (document.querySelector('svg.map .film') || ++essais > 40) return clearInterval(entrer); clic(/sans compte/i) || clic(/Alentours/) }, 400)
      }
    </script>'''.replace('SAUVEGARDE', json.dumps(b, ensure_ascii=False).replace('<', '\\u003c')))
h = h.replace('<div id="app"></div>', '''<div id="app"></div>
    <div id="essai"><b id="ips">…</b>images par seconde<br /><span id="pire"></span><button id="figer" type="button">Figer les animations</button></div>
    <script>
      {
        const $ = (i) => document.getElementById(i)
        let n = 0, pire = 0, debut = performance.now(), avant = debut
        const tour = (t) => {
          n++; pire = Math.max(pire, t - avant); avant = t
          if (t - debut >= 1000) { $('ips').textContent = Math.round((n * 1000) / (t - debut)); $('pire').textContent = `pire attente : ${Math.round(pire)} ms`; n = 0; pire = 0; debut = t }
          requestAnimationFrame(tour)
        }
        requestAnimationFrame(tour)
        $('figer').onclick = () => { $('figer').textContent = document.documentElement.classList.toggle('figes') ? 'Relancer les animations' : 'Figer les animations' }
      }
    </script>''')
open(R + 'dist-tablette/index.html', 'w', encoding='utf8').write(h)

# Moins de fichiers à publier : les images dans un seul script, qui en refait des fichiers en mémoire ; les polices latines dans la feuille de style
import base64, glob, os, re, shutil
A = R + 'dist-tablette/assets/'; D = R + 'dist-tablette/'
b64 = lambda f: base64.b64encode(open(f, 'rb').read()).decode()
js = open(glob.glob(A + 'index-*.js')[0], encoding='utf8').read(); css = open(glob.glob(A + 'index-*.css')[0], encoding='utf8').read()
pris = set()
def image(m): pris.add(m[1]); return f'window.IMAGES[{json.dumps(m[1])}]'
js = re.sub(r'(?:""\+)?new URL\([`"\']([\w.-]+\.webp)[`"\'],import\.meta\.url\)\.href', image, js)
print('images', len(pris), 'restent', len(re.findall(r'[\w-]+\.webp', js)) - len(pris), 'url', re.findall(r'.{40}import\.meta.{20}', js)[:2])
open(D + 'images.js', 'w').write('window.IMAGES = {}\nfor (const [nom, b] of Object.entries(' + json.dumps({n: b64(A + n) for n in sorted(pris)}) + ')) {\n  window.IMAGES[nom] = URL.createObjectURL(new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], { type: "image/webp" }))\n}\n')
def police(m):
    n = m[1].strip('./"\'')
    return f'url(data:font/woff2;base64,{b64(A + n)})' if '-latin-' in n and 'ext' not in n else 'url(absent.woff2)'
print('css', set(re.findall(r'url\(([^)]*\.(?!woff2)\w+)\)', css)))
css = re.sub(r'@font-face\{[^}]*url\((?:(?!-latin-\d)[^)])*\.woff2\)[^}]*\}', '', css); css = re.sub(r'url\(([^)]*\.woff2)\)', police, css)
open(D + 'jeu.css', 'w', encoding='utf8').write(css); open(D + 'jeu.js', 'w', encoding='utf8').write(js)
h = re.sub(r'<script type="module".*?</script>', '<script src="./images.js"></script>\n    <script type="module" src="./jeu.js"></script>', h); h = re.sub(r'<link rel="stylesheet"[^>]*>', '<link rel="stylesheet" href="./jeu.css" />', h)
open(D + 'index.html', 'w', encoding='utf8').write(h); shutil.rmtree(A)
