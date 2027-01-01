"""La page qui montre les attaques des troupes, avec les films du jeu : page_attaques.py"""
import base64, os
F = 'C:/Users/lotha/essai-graphismes/rendus/films/'; G = 'C:/Users/lotha/AppData/Local/Temp/claude/s/065746918283/scratchpad/game4/src/ui/images/troupes/'
T = [('guerrier', 'Guerriers'), ('archer', 'Archers'), ('cavalier', 'Cavaliers'), ('mage', 'Mages'), ('paladin', 'Gardiens sacrés'), ('pretre', 'Prêtres'), ('arbaletrier', 'Arbalétriers'), ('runiste', 'Runistes'), ('chevaucheur', 'Chevaucheurs de loups'), ('chaman_orc', 'Chamans'), ('druide', 'Druides'), ('arcaniste', 'Arcanistes')]
RG = [('', 'I'), ('2', 'II'), ('3', 'III'), ('4', 'IV'), ('5', 'V')]
def u(n):
    f = next(p for p in (F + n, G + n) if os.path.exists(p)); return 'data:image/webp;base64,' + base64.b64encode(open(f, 'rb').read()).decode()
css = '\n'.join(f'.{n}{{background-image:url({u(n + "-attaque.webp")})}}' for m, _ in T for r, _ in RG for n in [m + r])
h = f'''<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Les attaques des troupes</title>
<style>
*{{box-sizing:border-box}}body{{margin:0;background:#161a2b;color:#efe6cf;font:16px/1.45 system-ui,sans-serif;padding:20px 16px 40px}}main{{max-width:1080px;margin:auto}}h1{{font:700 28px/1.2 Georgia,serif;margin:0 0 6px}}h2{{font:700 20px/1.2 Georgia,serif;margin:28px 0 10px}}p{{margin:0;color:#c9c3b4;max-width:62ch}}
.g{{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:10px}}figure{{margin:0;border:1px solid #39415f;border-radius:10px;overflow:hidden;background:#1f2540}}figcaption{{padding:6px 12px 8px;color:#c9c3b4;font-size:15px}}figcaption b{{display:block}}figcaption span{{color:#c9c3b4;font-size:15px}}
.s{{height:150px;overflow:hidden;display:flex;justify-content:center;align-items:center;background:radial-gradient(#57783f,#3f5d33)}}
.f{{display:block;background-repeat:no-repeat;background-size:600% 100%}}.s .f{{width:165px;height:140px}}
.r{{display:flex;align-items:center;gap:8px;height:48px;margin-bottom:6px;background:#1f2540;border-radius:8px;padding-left:8px;max-width:360px}}.r .f{{width:70.8px;height:60px;margin:-14px -16px 0 0;flex:none}}
{css}
button{{margin-top:14px;min-height:44px;padding:0 18px;border:1px solid #d9ab49;border-radius:8px;background:#2a3150;color:#efe6cf;font:600 15px system-ui}}button:focus-visible{{outline:3px solid #f0c04e;outline-offset:2px}}
</style></head><body><main><h1>Les attaques des troupes</h1><p>Une attaque pour chaque troupe, du rang I au rang V. Chacune frappe une fois par manche.</p><button id="l" type="button">Ralentir</button>
{''.join(f'<h2>{a}</h2><div class="g">' + ''.join(f'<figure><div class="s"><i class="f {n}{r}"></i></div><figcaption>Rang {c}</figcaption></figure>' for r, c in RG) + '</div>' for n, a in T)}
</main><script>
let v=1,t=0,a=performance.now();const F=[...document.querySelectorAll('.f')],B=document.getElementById('l')
B.onclick=()=>{{v=v===1?.25:1;B.textContent=v===1?'Ralentir':'Vitesse normale'}}
function tour(n){{t+=Math.min(.1,(n-a)/1000)*v;a=n;F.forEach((f,i)=>{{const u=(t+(i%3)*.5)%2-.6,c=u<0||u>=.75?0:Math.floor(u/.125);f.style.backgroundPositionX=c*20+'%'}});requestAnimationFrame(tour)}}
requestAnimationFrame(tour)
</script></body></html>'''
os.makedirs('C:/Users/lotha/essai-graphismes/dist-attaques', exist_ok=True); open('C:/Users/lotha/essai-graphismes/dist-attaques/index.html', 'w', encoding='utf8').write(h); print(len(h))
