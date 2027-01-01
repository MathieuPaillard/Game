# rendre_armee_gestes.sh [a x v] : les films de l'armée au combat, cinq rendus à la fois
cd /c/Users/lotha/essai-graphismes; l=""; for q in ${1:-a x v}; do for i in 0 1 2 3 4 5 6 7; do l="$l $q$i"; done; done
for w in 0 1 2 3 4; do s=$(echo $l | tr ' ' '\n' | awk "NR%5==$w"); PIXELS=${PX:-620} blender/blender-5.3.1-windows-x64/blender.exe -b -t 3 --factory-startup -P scripts/armee_gestes.py -- $s </dev/null 2>&1 | grep -A9 "Error\|Traceback" & done; wait
