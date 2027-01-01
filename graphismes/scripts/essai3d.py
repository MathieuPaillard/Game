"""Ouvre la page dans un Edge à part : photos de contrôle, et mesure de la vitesse sans la limite de l'écran."""
import http.server, os, subprocess, sys, tempfile, threading, time, functools
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'captures.py'), encoding='utf8').read().rsplit('\nmain()', 1)[0]
exec(compile(src, 'captures.py', 'exec'))
from servir import serveur
srv = serveur(8791)
threading.Thread(target=srv.serve_forever, daemon=True).start()
mode = sys.argv[1]
flags = ['--disable-frame-rate-limit', '--disable-gpu-vsync'] if mode == 'mesure' else []
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profil:
    edge = subprocess.Popen([EDGE, '--headless=new', '--use-angle=d3d11', '--enable-gpu', *flags, '--remote-debugging-port=9334', f'--user-data-dir={profil}', '--no-first-run', '--disable-extensions', '--remote-allow-origins=*', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        p = Page(9334); p('Page.enable')
        taille = lambda l, h, d, m=False: p('Emulation.setDeviceMetricsOverride', width=l, height=h, deviceScaleFactor=d, mobile=m)
        taille(1280, 800, 1)
        p('Page.navigate', url='http://127.0.0.1:8791/')
        for _ in range(40):
            time.sleep(.5)
            if p.js("!!window.essai || document.getElementById('etat')?.textContent.startsWith('La 3D')"): break
        print(p.js("document.getElementById('etat')?.textContent || (g=>g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL))(essai.rendu.getContext())"))
        if mode == 'photos':
            for n in ('chateau', 'arbre', 'montagne', 'camp', 'carte'):
                p.js(f"essai.montrer('{n}')"); time.sleep(1.2); p.photo(f'page-{n}.png')
            p.js("essai.montrer('camp');essai.camera.position.set(-6,4,6);essai.tour.update()"); time.sleep(.6); p.photo('page-tourne.png')
            taille(390, 800, 2, True); p.js("essai.montrer('carte')"); time.sleep(1); p.photo('page-tel.png'); p.js('scrollTo(0,1100)'); time.sleep(.5); p.photo('page-tel-texte.png')
            taille(1280,2300,1); p.js('scrollTo(0,0)'); time.sleep(1); p.photo('page-texte.png')
        else:
            taille(1920, 1080, 1); p.js("document.querySelector('.scene').style.cssText='height:1000px;max-height:none;grid-template-columns:1px 1fr'")
            for n in (25, 250, 1000, 3000):
                p.js(f"essai.montrer('carte');essai.planter({n})"); time.sleep(.8)
                print(n, 'sapins', p.js("new Promise(r=>{const d=[];let a=performance.now();const g=essai.rendu.getContext(),px=new Uint8Array(4);const f=()=>{g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);const b=performance.now();d.push(b-a);a=b;if(d.length<150)requestAnimationFrame(f);else{d.sort((x,y)=>x-y);r({median_ms:+d[75].toFixed(2),p95_ms:+d[142].toFixed(2),triangles:essai.rendu.info.render.triangles,dessins:essai.rendu.info.render.calls,taille:essai.rendu.domElement.width+'x'+essai.rendu.domElement.height})}};requestAnimationFrame(f)})"))
            # Les mêmes sapins en images, dans un SVG qu'on fait glisser comme la carte du jeu
            p.js("essai.rendu.setAnimationLoop(null);document.body.innerHTML='<svg id=s width=1901 height=1000 viewBox=\"0 0 1560 820\"></svg>'")
            for n in (25, 250, 1000, 3000):
                p.js("s.innerHTML=Array.from({length:%d},(_,i)=>`<image href='arbre.webp' width='60' height='60' x='${i*97%%1500}' y='${i*61%%760}'/>`).join('')" % n); time.sleep(1)
                print(n, 'images SVG', p.js("new Promise(r=>{const d=[];let a=performance.now(),k=0;const f=()=>{s.setAttribute('viewBox',`${Math.sin(k++/20)*60} 0 1560 820`);const b=performance.now();d.push(b-a);a=b;if(d.length<150)requestAnimationFrame(f);else{d.sort((x,y)=>x-y);r({median_ms:+d[75].toFixed(2),p95_ms:+d[142].toFixed(2)})}};requestAnimationFrame(f)})"))
    finally:
        edge.terminate(); srv.shutdown()
