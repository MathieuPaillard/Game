import functools, http.server, os, subprocess, tempfile, threading, time
ICI='C:/Users/lotha/essai-graphismes/scripts'
__file__=ICI+'/captures.py'
exec(compile(open(ICI+'/captures.py',encoding='utf8').read().rsplit('\nmain()',1)[0],'captures.py','exec'))
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as pr:
    e=subprocess.Popen([EDGE,'--headless=new','--disable-gpu','--remote-debugging-port=9351',f'--user-data-dir={pr}','--no-first-run','--remote-allow-origins=*','about:blank'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        p=Page(9351); p('Page.enable')
        p('Emulation.setDeviceMetricsOverride',width=1100,height=800,deviceScaleFactor=1,mobile=False); p('Page.navigate',url='file:///C:/Users/lotha/essai-graphismes/dist-gobelins/index.html'); time.sleep(2)
        for i in range(6): p.photo(f'pg-{i}.png'); time.sleep(.45)
        p('Emulation.setDeviceMetricsOverride',width=390,height=844,deviceScaleFactor=1,mobile=True); time.sleep(.5); p.photo('pg-tel.png'); print(p.js('document.documentElement.scrollWidth'))
    finally: e.terminate()
