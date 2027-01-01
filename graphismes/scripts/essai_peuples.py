"""La cité de chaque peuple dans le vrai jeu (dist-echelle) : essai_peuples.py photos  (RACE=elves|dwarves|orcs|humans)"""
import os
s = open(r'C:/Users/lotha/essai-graphismes/scripts/essai_cite.py', encoding='utf8').read()
s = s.replace("'cite4': 8814, 'heros': 8816, 'avant4': 8818", "'echelle': 8824")
a = s.index("        if mode == 'photos':"); b = s.index("        elif mode == 'fin'")
R = os.environ.get('RACE', 'elves')
s = s[:a] + """        if mode == 'photos':
            cliquer = lambda t: p.js("(b=>{b?.dispatchEvent(new MouseEvent('click',{bubbles:true}));return b?(b.ariaLabel||b.textContent).trim():null})([...document.querySelectorAll('.spot,button')].find(b=>new RegExp(" + __import__('json').dumps(t) + ").test((b.ariaLabel||'')+' '+b.textContent)))")
            RA = os.environ.get('RACE', 'elves')
            for nom, l, h, d, mob in (('large', 1440, 900, 1.5, False), ('tel', 390, 780, 2, True)):
                ouvrir(p, 'echelle', l, h, d, mob)
                if not mob:
                    for _ in range(2): p.js("document.querySelector('[aria-label=Dézoomer]')?.click()"); time.sleep(.25)
                time.sleep(1.8); p.photo(f'peuple-{RA}-{nom}.png')
                print(nom, p.js("[...new Set([...document.querySelectorAll('.building image')].map(i=>i.getAttribute('href').split('/').pop().replace(/-[^-]{8}[.]webp/,'')))].join(' ')"))
                print(p.js("[...document.querySelectorAll('.tag .map-label')].map(x=>x.textContent).join(' | ')"))
                print(p.js("performance.getEntriesByType('resource').filter(r=>/webp/.test(r.name)).filter(r=>/-(elfe|nain|orc)/.test(r.name)).map(r=>r.name.split('/').pop().match(/-(elfe|nain|orc)/)[1]).reduce((o,k)=>(o[k]=(o[k]||0)+1,o),{})"))
                print(cliquer({'elves': '^Cour des', 'dwarves': '^Salle des haches', 'orcs': '^Fosse', 'humans': '^Caserne'}[RA])); time.sleep(.8); p.photo(f'peuple-{RA}-{nom}-panneau.png')
                p.js("document.querySelector('.quest-chip')?.click()"); time.sleep(.6); p.photo(f'peuple-{RA}-{nom}-objectif.png')
""" + s[b:]
s = s.replace("    e['levels'].update(N)", "    e['race'] = os.environ.get('RACE', 'elves'); N['forge'] = 2\n    e['levels'].update(N)")
import sys
exec(compile(s, 'essai', 'exec'))
