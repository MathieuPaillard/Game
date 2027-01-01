"""La même échelle, avant et après : planche_echelle.py sortie.png"""
import subprocess, os, sys
SP='C:/Users/lotha/AppData/Local/Temp/claude/s/065746918283/scratchpad'; R='C:/Users/lotha/essai-graphismes/rendus'
A,B=[f'file:///{SP}/{d}/src/ui/images/troupes/' for d in ('gamerangs','game4')]
L1='guerrier archer mage paladin cavalier chevaucheur arbaletrier runiste druide arcaniste pretre chaman_orc'.split()
rang=lambda d,n,w,h:''.join(f"<img style='width:{w}px;height:{h}px' src='{d}{x}.webp'>" for x in n)
H=f"""<meta charset=utf8><style>body{{margin:0;padding:24px 28px;background:#2f4d33;color:#f3ead2;font:20px Georgia;width:1144px}}h2{{font-size:22px;margin:14px 0 4px}}.l{{display:flex;justify-content:space-between;align-items:flex-end}}.g{{display:grid;grid-template-columns:repeat(8,1fr);justify-items:center}}</style>
<h2>Avant : chaque modèle remplit son carré</h2><div class=l>{rang(A,L1,88,88)}</div>
<h2>Après : tous à la même échelle</h2><div class=l>{rang(B,L1,94,120)}</div>
<h2>Les rangs II à V, à la même échelle</h2><div class=g>{rang(B,[f'{a}{i}' for l in (('guerrier','cavalier'),('archer','mage')) for a in l for i in (2,3,4,5)],126,160)}</div>"""
open(R+'/_v.html','w',encoding='utf8').write(H)
subprocess.run([r'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','--headless=new','--disable-gpu','--allow-file-access-from-files',f"--user-data-dir={os.environ['TEMP']}/edgep4",'--hide-scrollbars','--force-device-scale-factor=1.5','--window-size=1200,730','--virtual-time-budget=3000',f'--screenshot={R}/{sys.argv[1]}',f'file:///{R}/_v.html'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); os.remove(R+'/_v.html')
