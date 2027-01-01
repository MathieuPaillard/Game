s = open(r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py', encoding='utf8').read().replace('__file__', "r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py'")
s = s.replace("f'{SP}/dist-{k}'", "r'C:/Users/lotha/essai-graphismes/dist-tablette'")
a = s.index("        for q in (('avant', 'apres')"); b = s.index("    finally:\n        edge.terminate()")
s = s[:a] + """        for nom, l, h, d, m in (('tablette', 1280, 800, 1, True), ('tel', 390, 780, 2, True)):
            p('Emulation.setDeviceMetricsOverride', width=l, height=h, deviceScaleFactor=d, mobile=m); p('Page.navigate', url='http://127.0.0.1:8801/'); time.sleep(5)
            lire = lambda: p.js("[document.getElementById('essai').innerText.replace(/\\\\s+/g,' '), document.querySelectorAll('.film').length, document.documentElement.dataset.motion, getComputedStyle(document.querySelector('.film')).transform].join(' | ')")
            print(lire()); time.sleep(.3); print(lire()); p.photo(f'essai-{nom}.png'); p.js("document.getElementById('figer').click()"); time.sleep(1.2); print(lire())
""" + s[b:]
exec(compile(s, 'essai', 'exec'))
