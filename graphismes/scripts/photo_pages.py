"""photo_pages.py dossier prefixe [js] : photos d'une page locale, ordinateur et téléphone."""
import os, subprocess, sys, tempfile, time
ICI='C:/Users/lotha/essai-graphismes/scripts'
D, PRE = sys.argv[1:3]; JS = sys.argv[3] if len(sys.argv) > 3 else ''
__file__=ICI+'/captures.py'
exec(compile(open(ICI+'/captures.py',encoding='utf8').read().rsplit('\nmain()',1)[0],'captures.py','exec'))
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as pr:
    e=subprocess.Popen([EDGE,'--headless=new','--disable-gpu','--remote-debugging-port=9357',f'--user-data-dir={pr}','--no-first-run','--remote-allow-origins=*','about:blank'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        p=Page(9357); p('Page.enable')
        p('Emulation.setDeviceMetricsOverride',width=1180,height=1750,deviceScaleFactor=1,mobile=False); p('Page.navigate',url=f'file:///C:/Users/lotha/essai-graphismes/{D}/index.html'); time.sleep(3)
        if JS: p.js(JS); time.sleep(1)
        for i in range(3): p.photo(f'{PRE}-{i}.png'); time.sleep(.45)
        p('Emulation.setDeviceMetricsOverride',width=390,height=844,deviceScaleFactor=1,mobile=True); time.sleep(.5); p.photo(f'{PRE}-tel.png'); print(p.js('document.documentElement.scrollWidth'))
    finally: e.terminate()
