"""Une planche d'images quelconques : vue.py sortie.png largeur_case colonnes image1 image2 …  (chemins depuis rendus/)"""
import subprocess, os, sys, math
E=r'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'; R='C:/Users/lotha/essai-graphismes/rendus'
out, l, c, *im = sys.argv[1:]; l, c = int(l), int(c)
open(R+'/_v.html','w').write(f"<body style='margin:0;background:#2f4d33;display:grid;grid-template-columns:repeat({c},{l}px)'>"+''.join(f"<img style='width:{l}px' src='{i}'>" for i in im))
subprocess.run([E,'--headless=new','--disable-gpu','--allow-file-access-from-files',f"--user-data-dir={os.environ['TEMP']}/edgep4",'--hide-scrollbars',f'--window-size={l*c},{int(os.environ.get('HAUT', l))*math.ceil(len(im)/c)}','--virtual-time-budget=3000',f'--screenshot={R}/{out}',f'file:///{R}/_v.html'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); os.remove(R+'/_v.html')
