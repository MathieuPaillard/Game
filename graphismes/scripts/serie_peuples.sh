# Toute la série des trois peuples : les bâtiments finis sur la puce graphique, les chantiers sur le processeur.
cd /c/Users/lotha/essai-graphismes
B=blender/blender-5.3.1-windows-x64/blender.exe
N="chateau ferme caserne scierie carriere mine puits academie tour_mages remparts aire entrepot hopital guilde relais"
F=""; C=""
for p in elfe nain orc; do for n in $N; do F="$F ${n}_$p"; for e in 0 1 2 3; do C="$C ${n}_$p:$e"; done; done; done
CARTE=HIP PIXELS=800 ECH=40 $B -b -t 4 --factory-startup -P scripts/peuples.py -- $F forge_nain </dev/null 2>&1 | grep -A12 Traceback &
PIXELS=420 ECH=8 bash scripts/rendre_chantier.sh "$C" &
wait; echo SERIE_FINIE
