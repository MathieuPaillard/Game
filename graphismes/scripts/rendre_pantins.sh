# rendre_pantins.sh "squelette troll" [lettres] : les films de ces monstres, cinq rendus à la fois. SAUTE=2 : une image sur deux
cd /c/Users/lotha/essai-graphismes; B=blender/blender-5.3.1-windows-x64/blender.exe; l=""
for m in $1; do for q in ${2:-m d r a x v}; do for i in 0 1 2 3 4 5 6 7; do [ $q = a ] && [ $i -gt 5 ] && continue; [ $((i % ${SAUTE:-1})) = 0 ] && l="$l $m@$q$i"; done; done; done
for w in 0 1 2 3 4; do (n=0; s=""; for x in $l; do [ $((n % 5)) = $w ] && s="$s $x"; n=$((n+1)); done; $B -b -t 3 --factory-startup -P scripts/pantins.py -- $s </dev/null 2>&1 | grep -A9 "Error\|Traceback" | head -20) & done; wait; echo FINI
