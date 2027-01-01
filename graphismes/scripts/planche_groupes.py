import subprocess, os
E=r'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'; R=r'C:/Users/lotha/essai-graphismes/rendus'
def page(nom, sfx, w, iw, H):
    b=''.join(f"<div><p>{t}</p><img style='width:{iw}px' src='groupes-{q}-{sfx}.png'></div>" for q,t in (('armees','Un seul monstre (actuel)'),('groupes','Petit groupe (essai)')))
    open(f'{R}/_p.html','w',encoding='utf8').write(f"<meta charset=utf8><style>body{{margin:0;background:#12141c;color:#efe6cf;font:600 26px Segoe UI;display:flex;gap:16px;padding:16px}}p{{margin:0 0 10px}}img{{display:block;border-radius:8px}}</style>{b}")
    subprocess.run([E,'--headless=new','--disable-gpu','--allow-file-access-from-files',f"--user-data-dir={os.environ['TEMP']}/edgep4",'--hide-scrollbars',f'--window-size={w},{H}','--virtual-time-budget=3000',f'--screenshot={R}/groupes/{nom}.png',f'file:///{R}/_p.html'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
page('grand-ecran','ecran',2608,1280,880); page('telephone','tel',1256,604,1290); page('telephone-dezoome','tel-mi',1256,604,1290)
os.remove(f'{R}/_p.html')
