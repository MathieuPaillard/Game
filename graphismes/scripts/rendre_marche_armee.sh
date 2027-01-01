# Les trois films de l'armée : marche de face (m), de dos (d), sur place (r), et l'image fixe
cd /c/Users/lotha/essai-graphismes; B=blender/blender-5.3.1-windows-x64/blender.exe
for q in m d r; do (PIXELS=576 ECH=28 $B -b -t 4 --factory-startup -P scripts/troupes.py -- $(for i in 0 1 2 3 4 5 6 7; do echo armee@$q$i/8; done) </dev/null 2>&1 | grep -A9 "Error\|Traceback" | head -14) & done; wait
ECH=48 $B -b -t 12 --factory-startup -P scripts/troupes.py -- armee </dev/null 2>&1 | grep -A9 "Error\|Traceback"; echo FINI
