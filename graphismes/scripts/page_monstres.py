"""La page qui montre les huit animations de chaque monstre : on choisit le monstre. Les films restent des fichiers à part."""
import json, os, shutil
B = 'C:/Users/lotha/AppData/Local/Temp/claude/s/065746918283/scratchpad/game3/src/ui/images/bandes/'
O = 'C:/Users/lotha/essai-graphismes/dist-monstres/'
os.makedirs(O + 'films', exist_ok=True)
V, S, L = [.8, 2.6, .72, .9, .8], [1, 3, .84, 1, 1], [1.3, 3.4, .96, 1.2, 1.3]
# fichier, nom, côté, sol, large, haut, rythme, coup
M = [('loup', 'Loup', 89, .719, 1.5, 1.15, V, 'Il se ramasse, bondit et mord.'), ('gobelin', 'Gobelin', 82, .787, 4.6 / 3.1, 1.3 / .98, V, 'Un coup de lance.'), ('squelette', 'Squelette', 87, .754, 1.55, 1.05, V, 'Il bande son arc et lâche sa flèche.'),
     ('chaman', 'Chaman', 89, .769, 1.5, 1.25, S, 'Sa flamme enfle, puis il la jette.'), ('troll', 'Troll', 100, .782, 1.55, 1.3, L, 'Il abat son tronc d’arbre.'), ('sanglier', 'Sanglier', 96, .706, 1.5, 1.15, V, 'Il charge, puis relève ses défenses.'),
     ('vouivre', 'Vouivre', 125, .777, 1.3, 1.1, S, 'Son cou se détend d’un coup.'), ('ours', 'Ours', 100, .708, 1.6, 1.3, S, 'Il se dresse et abat ses griffes.'), ('araignee', 'Araignée', 100, .648, 1.35, 1.25, V, 'Elle se cabre et plante ses crocs.'),
     ('spectre', 'Spectre', 96, .782, 1.5, 1.2, L, 'Il fond sur sa proie, la main tendue.'), ('golem', 'Golem', 105, .752, 1.5, 1.25, L, 'Il écrase tout de ses deux poings.'), ('harpie', 'Harpie', 109, .736, 1.3, 1.15, V, 'Elle s’élève, puis fond serres en avant.'),
     ('liche', 'Liche', 100, .774, 1.5, 1.2, L, 'Elle abaisse son bâton, et sa flamme enfle.'), ('mammouth', 'Mammouth', 125, .737, 1.45, 1.15, L, 'Il charge, défenses en avant.'), ('scorpion', 'Scorpion', 107, .661, 1.35, 1.25, V, 'Son dard passe par-dessus sa tête.'),
     ('vampire', 'Vampire', 100, .754, 1.5, 1.2, S, 'Il ouvre sa cape et griffe.'), ('behemoth', 'Béhémoth', 135, .708, 1.5, 1.2, L, 'Il se dresse et retombe de tout son poids.'), ('chimere', 'Chimère', 123, .732, 1.45, 1.15, S, 'Elle bondit, ses trois têtes en avant.'), ('demon', 'Démon', 128, .761, 1.45, 1.15, S, 'Il abat son épée de feu.')]
for m in M:
    for g in ('marche', 'marche-dos', 'repos', 'attaque', 'mort', 'victoire'):
        if os.path.exists(f'{B}{m[0]}-{g}.webp'): shutil.copyfile(f'{B}{m[0]}-{g}.webp', f'{O}films/{m[0]}-{g}.webp')
s = open('C:/Users/lotha/essai-graphismes/scripts/page_gobelins.py', encoding='utf8').read().split("h = f'''", 1)[1].split("'''\nopen(", 1)[0].replace('{{', '{').replace('}}', '}')
def r(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a)
    s = s.replace(a, b)
G = [('marche', 'Déplacement', 'Quatre directions : de face, de dos, et en miroir.'), ('attaque', 'Attaque', ''), ('mort', 'Mort', 'Il est vaincu : il tombe, puis s’efface.'), ('victoire', 'Victoire', 'Ton armée est battue : il fête ça.'),
     ('fuite', 'Fuite', 'En déroute, il détale dans la poussière.'), ('secours', 'Course au secours', 'Il court vers la bataille des siens.'), ('apparition', 'Apparition', 'Il sort de la poussière.'), ('disparition', 'Disparition', 'Il quitte les environs sans combat.')]
s = s.replace('Les gobelins animés', 'Les monstres animés')
r('Huit petites scènes animées montrent un groupe de trois gobelins dessinés pour un jeu de stratégie médiéval : déplacement, attaque, mort, victoire, fuite, course au secours, apparition et disparition. Un bouton ralentit le tout pour mieux juger les gestes.', 'On choisit un des dix-neuf monstres dessinés pour un jeu de stratégie médiéval, et huit petites scènes montrent ses gestes : déplacement, attaque, mort, victoire, fuite, course au secours, apparition et disparition. Un bouton ralentit le tout.')
r('Les huit gestes, avec les dessins du jeu. Les quatre derniers reprennent les dessins des premiers, avec un effet en plus.', 'Choisis un monstre pour voir ses huit gestes, avec les dessins du jeu. Les quatre derniers reprennent les dessins des premiers, avec un effet en plus.')
r('<button id="l"', '<div class="n" role="group" aria-label="Monstre">' + ''.join(f'<button type="button" data-m="{i}" aria-pressed="{"true" if i == 0 else "false"}">{m[1]}</button>' for i, m in enumerate(M)) + '</div><button id="l"')
a = s.index("{''.join(f'<figure>"); b = s.index('</div></main>', a)
s = s[:a] + ''.join(f'<figure><div class="s" data-q="{q}"></div><figcaption><b>{t}</b><span{" id=coup" if q == "attaque" else ""}>{x or M[0][7]}</span></figcaption></figure>' for q, t, x in G) + s[b:]
r('{css}\n', '')
r('height:210px', 'height:230px'); s = s.replace('button{margin-top:14px;', '.n{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.n button{margin:0;padding:0 14px;background:#1f2540;border-color:#4a5478}.n button[aria-pressed=true]{background:#d9ab49;color:#1b1a14;border-color:#f0c04e}button{margin-top:14px;')
r("D={marche:.8,'marche-dos':.8,repos:2.6,attaque:.72,mort:.9,victoire:.8},K=116,LARGE=4.6/3.1", "M=" + json.dumps([[m[0], *m[2:7], m[7]] for m in M], ensure_ascii=False))
r("const P=[[-40,-14,.0],[40,-10,.37],[0,12,.74]]", """let D,K,LARGE,SOL,HAUT,NOM,UN,P=[[0,0,0],[0,0,.37],[0,0,.74]]
function choisir(k){const m=M[k],r=m[5];NOM=m[0];UN=m[1]>103;K=m[1]*(UN?1.35:1.25);SOL=m[2];LARGE=m[3];HAUT=.5+(m[2]-.5)*m[4]/m[3];D={marche:r[0],'marche-dos':r[0],repos:r[1],attaque:r[2],mort:r[3],victoire:r[4]};P=UN?[[0,0,0],[0,0,.37],[0,0,.74]]:[[-.36*K,-14,0],[.36*K,-10,.37],[0,12,.74]]
document.querySelectorAll('.n button').forEach((b,i)=>b.setAttribute('aria-pressed',i===k));const c=document.getElementById('coup');if(c)c.textContent=m[6];for(const g of Object.keys(N))new Image().src=`films/${NOM}-${g}.webp`}
choisir(0);document.querySelectorAll('.n button').forEach((b,i)=>b.onclick=()=>choisir(i))""")
r("${w?.756:.787}" if "${w?.756:.787}" in s else "(w?.756:.787)", "(w?HAUT:SOL)")
r("if(i.className!==film)i.className=film;", "const u=`films/${NOM}-${film}.webp`;if(i.dataset.u!==u){i.dataset.u=u;i.style.backgroundImage=`url(${u})`}")
r("m.forEach((d,i)=>pose(d,P[i],...f(i)))", "m.forEach((d,i)=>{d.hidden=UN&&i>0;if(!d.hidden)pose(d,P[i],...f(i));else d.style.display='none'})")
s = s.replace('left:50%;top:150px', 'left:50%;top:165px').replace(',150)', ',165)').replace(',150,', ',165,')
open(O + 'index.html', 'w', encoding='utf8').write(s); print(len(s), len(os.listdir(O + 'films')))
