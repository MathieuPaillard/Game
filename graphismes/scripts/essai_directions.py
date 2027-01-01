s = open(r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py', encoding='utf8').read().replace('__file__', "r'C:/Users/lotha/essai-graphismes/scripts/essai_carte.py'")
s = s.replace("f'{SP}/dist-{k}'", "r'C:/Users/lotha/essai-graphismes/dist-tablette'")
a = s.index("        for q in (('avant', 'apres')"); b = s.index("    finally:\n        edge.terminate()")
s = s[:a] + """        p('Emulation.setDeviceMetricsOverride', width=1280, height=800, deviceScaleFactor=1, mobile=True); p('Page.navigate', url='http://127.0.0.1:8801/'); time.sleep(5)
        vu = {}
        for i in range(16):
            for k in json.loads(p.js("JSON.stringify([...document.querySelectorAll('.band,.army')].map(b=>{const f=b.querySelector('.film');return f&&f.getBoundingClientRect().width?[(b.ariaLabel.slice(0,30)+b.dataset.target).slice(-40),!!f.closest('g[transform^=scale]'),Object.entries(window.IMAGES).find(e=>e[1]===f.getAttribute('href'))[0].slice(0,17)]:null}).filter(Boolean))")):
                vu.setdefault(k[0], []).append(('G' if k[1] else 'D') + ('dos' if 'dos' in k[2] else 'face'))
            time.sleep(2)
            if i in (1, 4, 7, 11): p.photo(f'essai-dir{i}.png')
        for k, v in vu.items(): print(k[-40:], v)
""" + s[b:]
exec(compile(s, 'essai', 'exec'))
