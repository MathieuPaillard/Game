"""La page qui montre les huit animations des gobelins, avec les mêmes films et les mêmes règles que le jeu."""
import base64
B = 'C:/Users/lotha/AppData/Local/Temp/claude/s/065746918283/scratchpad/game3/src/ui/images/bandes/'
d = {n: 'data:image/webp;base64,' + base64.b64encode(open(f'{B}gobelin-{n}.webp', 'rb').read()).decode() for n in ('marche', 'marche-dos', 'repos', 'attaque', 'mort', 'victoire')}
G = [('marche', 'Déplacement', 'Quatre directions : de face, de dos, et en miroir.'), ('attaque', 'Attaque', 'Un coup de lance à chaque manche.'), ('mort', 'Mort', 'La bande est vaincue : ils tombent, puis s’effacent.'), ('victoire', 'Victoire', 'Ton armée est battue : ils sautent de joie.'),
     ('fuite', 'Fuite', 'En déroute : ils détalent, penchés, dans la poussière.'), ('secours', 'Course au secours', 'Ils courent vers la bataille des leurs.'), ('apparition', 'Apparition', 'Une nouvelle bande sort de la poussière.'), ('disparition', 'Disparition', 'La bande quitte les environs sans combat.')]
css = '\n'.join(f'.{n}{{background-image:url({u})}}' for n, u in d.items())
h = f'''<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Les gobelins animés</title><meta name="claude:search" content="Huit petites scènes animées montrent un groupe de trois gobelins dessinés pour un jeu de stratégie médiéval : déplacement, attaque, mort, victoire, fuite, course au secours, apparition et disparition. Un bouton ralentit le tout pour mieux juger les gestes.">
<style>
*{{box-sizing:border-box}}body{{margin:0;background:#161a2b;color:#efe6cf;font:16px/1.45 system-ui,sans-serif;padding:20px 16px 40px}}main{{max-width:1080px;margin:auto}}h1{{font:700 28px/1.2 Georgia,serif;margin:0 0 6px;text-wrap:balance}}p{{margin:0;color:#c9c0aa}}
.g{{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,235px),1fr));gap:14px;margin-top:20px}}figure{{margin:0;border:1px solid #39415f;border-radius:10px;overflow:hidden;background:#1f2540}}figcaption{{padding:10px 12px 12px}}figcaption b{{display:block;font-size:17px}}figcaption span{{color:#c9c0aa;font-size:14px}}
.s{{position:relative;height:210px;overflow:hidden;background:radial-gradient(#57783f,#3f5d33)}}.b{{position:absolute;left:50%;top:150px}}.m{{position:absolute;overflow:hidden}}.m i{{position:absolute;inset:0;background-size:800% 100%;animation:f8 .8s steps(8) infinite}}
@keyframes f8{{to{{background-position-x:-800%}}}}
{css}
.m i{{background-size:auto 100%}}
button{{margin-top:14px;min-height:44px;padding:0 18px;border:1px solid #d9ab49;border-radius:8px;background:#2a3150;color:#efe6cf;font:600 15px system-ui}}button:focus-visible{{outline:3px solid #f0c04e;outline-offset:2px}}
.c{{position:absolute;border-radius:50%;background:#cfc3a4;opacity:0}}
</style></head><body><main><h1>Les gobelins animés</h1><p>Les huit gestes, avec les dessins du jeu. Les quatre derniers reprennent les dessins des premiers, avec un effet en plus.</p><button id="l" type="button">Ralentir</button><div class="g">{''.join(f'<figure><div class="s" data-q="{q}"></div><figcaption><b>{t}</b><span>{x}</span></figcaption></figure>' for q, t, x in G)}</div></main>
<script>
// Une boucle unique : chaque film avance d'une case à la fois, comme dans le jeu
const N={{marche:8,'marche-dos':8,repos:8,attaque:6,mort:8,victoire:8}},D={{marche:.8,'marche-dos':.8,repos:2.6,attaque:.72,mort:.9,victoire:.8}},K=116,LARGE=4.6/3.1
const P=[[-40,-14,.0],[40,-10,.37],[0,12,.74]]
let v=1,T=0,a=performance.now()
document.getElementById('l').onclick=e=>{{v=v===1?.3:1;e.target.textContent=v===1?'Ralentir':'Vitesse normale'}}
const S=[...document.querySelectorAll('.s')].map(s=>{{const b=document.createElement('div');b.className='b';s.append(b)
const m=P.map(p=>{{const d=document.createElement('div');d.className='m';const i=document.createElement('i');i.style.animation='none';d.append(i);b.append(d);return d}})
const c=[...Array(6)].map(()=>{{const d=document.createElement('div');d.className='c';s.append(d);return d}});return{{q:s.dataset.q,s,b,m,c}}}})
function pose(d,p,film,k){{const w=['attaque','mort','victoire'].includes(film),c=K*(w?LARGE:1),i=d.firstChild;d.style.cssText=`width:${{c}}px;height:${{c}}px;left:${{p[0]-c/2}}px;top:${{p[1]-c*(w?.756:.787)}}px`;if(i.className!==film)i.className=film;i.style.backgroundSize=`${{N[film]*100}}% 100%`;i.style.backgroundPositionX=`${{k*100/(N[film]-1)}}%`}}
const lis=x=>Math.max(0,Math.min(1,x)),boucle=(f,t,o=0,r=1)=>Math.floor((t/(D[f]*r)+o)%1*N[f]),unefois=(f,t,fin)=>t<0?0:t>=D[f]?(fin?N[f]-1:0):Math.floor(t/D[f]*N[f])
function nuage(c,t,x,y){{c.forEach((d,i)=>{{const u=lis((t-i*.05)/.9),r=22*(.4+1.3*u);d.style.cssText=`width:${{2*r}}px;height:${{2*r}}px;left:calc(50% + ${{x+(i-2.5)*16*(1+u)-r}}px);top:${{y-(i%3)*12-16*u-r}}px;opacity:${{u>0&&u<1?.85*Math.min(1,u*5)*(1-u):0}}`}})}}
function trainee(c,t,x,y,g,on){{c.forEach((d,i)=>{{const u=(t/.6+i/6)%1,r=9*(.4+u);d.style.cssText=`width:${{2*r}}px;height:${{2*r}}px;left:calc(50% + ${{x-g*(42+(i%3)*9+18*u)-r}}px);top:${{y+4-12*u-r}}px;opacity:${{on?.7*(1-u):0}}`}})}}
function tour(n){{T+=Math.min(.1,(n-a)/1000)*v;a=n
for(const{{q,b,m,c}}of S){{let x=0,g=1,e=1,o=1,pen=0,f=()=>['repos',0]
if(q==='marche'){{const t=T%12,j=Math.floor(t/3),u=t%3/3,A=[[-60,-18],[50,18],[-50,-18],[60,18]];g=j%2?-1:1;const dos=j===1||j===2;x=g*(-55+110*u);b.style.top=(dos?165-30*u:135+30*u)+'px';const film=dos?'marche-dos':'marche';f=(i)=>[film,boucle(film,T,P[i][2])]}}
if(q==='attaque'){{const t=T%1.9;f=i=>['attaque',unefois('attaque',t-.3-.13*i)]}}
if(q==='mort'){{const t=T%3.6;o=t<2.6?1:lis(1-(t-2.6)/.7);f=i=>t<.5?['attaque',0]:['mort',unefois('mort',t-.5-.13*i,true)]}}
if(q==='victoire')f=i=>['victoire',boucle('victoire',T,P[i][2])]
if(q==='fuite'){{const t=T%2.6;g=-1;pen=7;x=60-260*Math.pow(lis(t/2.4),1.7);o=lis((2.4-t)/.7);f=i=>['marche',boucle('marche',T,P[i][2],.6)];trainee(c,T,x,150,g,o>.5)}}
if(q==='secours'){{const t=T%2.4;pen=7;x=-210+420*t/2.4;f=i=>['marche',boucle('marche',T,P[i][2],.6)];trainee(c,T,x,150,1,true)}}
if(q==='apparition'){{const t=T%3.4,u=lis((t-.5)/.5);e=.3+.7*u+.14*Math.sin(Math.PI*u);o=t>3?lis((3.4-t)/.4):lis(u*3);nuage(c,t-.35,0,150);f=i=>['repos',boucle('repos',T,P[i][2])]}}
if(q==='disparition'){{const t=T%3.2,u=lis((t-1.5)/.5);e=1-.5*u;o=(1-u)*lis(t/.3);nuage(c,t-1.4,0,150);f=i=>['repos',boucle('repos',T,P[i][2])]}}
b.style.transform=`translateX(${{x}}px) scale(${{e*g}},${{e}}) rotate(${{pen}}deg)`;b.style.opacity=o
m.forEach((d,i)=>pose(d,P[i],...f(i)))}}
requestAnimationFrame(tour)}}
requestAnimationFrame(tour)
</script></body></html>'''
open('C:/Users/lotha/essai-graphismes/dist-gobelins/index.html', 'w', encoding='utf8').write(h); print(len(h))
