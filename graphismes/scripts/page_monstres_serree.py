"""La page des monstres en vingt fichiers : les six films de chaque monstre tiennent dans un seul script, chargé quand on le choisit."""
import base64, json, os, re
R = 'C:/Users/lotha/essai-graphismes/'; O = R + 'dist-monstres-v/'; os.makedirs(O, exist_ok=True)
F = {}
for f in sorted(os.listdir(R + 'dist-monstres/films')):
    nom, g = f[:-5].split('-', 1)
    F.setdefault(nom, {})[g] = 'data:image/webp;base64,' + base64.b64encode(open(R + 'dist-monstres/films/' + f, 'rb').read()).decode()
for n, d in F.items(): open(O + n + '.js', 'w').write(f'FILMS.{n}={json.dumps(d)}')
s = open(R + 'dist-monstres/index.html', encoding='utf8').read()
def r(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a); s = s.replace(a, b)
r("for(const g of Object.keys(N))new Image().src=`films/${NOM}-${g}.webp`", "if(!FILMS[NOM]){FILMS[NOM]={};const e=document.createElement('script');e.src=NOM+'.js';document.head.append(e)}")
r("const u=`films/${NOM}-${film}.webp`;if(i.dataset.u!==u){i.dataset.u=u;i.style.backgroundImage=`url(${u})`}", "const v=FILMS[NOM][film],u=v?NOM+film:'';if(i.dataset.u!==u){i.dataset.u=u;i.style.backgroundImage=v?`url(${v})`:'none'}")
r("let D,K,", "const FILMS={};let D,K,"); s = s.replace("const FILMS={};", "window.FILMS={};")
open(O + 'index.html', 'w', encoding='utf8').write(s)
