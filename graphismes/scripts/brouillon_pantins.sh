# brouillon_pantins.sh "loup ours" "m2 a2 a3 x2 x6 v2" : des poses clés en petit, trois rendus à la fois, puis une planche
cd /c/Users/lotha/essai-graphismes; B=blender/blender-5.3.1-windows-x64/blender.exe; l=""; n=0
q=${2:-m0 m3 d2 a2 a3 x2 x6 v2}
for m in $1; do for x in $q; do l="$l $m@$x"; done; done
for w in 0 1 2 3 4; do s=$(echo $l | tr ' ' '\n' | awk "NR%5==$w"); PIXELS=${PX:-170} ECH=2 $B -b -t 3 --factory-startup -P scripts/pantins.py -- $s </dev/null 2>&1 | grep -A9 "Error\|Traceback" | head -12 & done; wait
blender/blender-5.3.1-windows-x64/5.3/python/bin/python.exe scripts/vue.py ${3:-v_b.png} 180 $(echo $q | wc -w) $(echo $l | tr ' ' '\n' | sed 's#\(.*\)@\(.*\)#carte/b_\1_\2.png#') </dev/null
