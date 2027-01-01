# rendre_peuples.sh "noms" : trois rendus à la fois (PIXELS, ECH)
cd /c/Users/lotha/essai-graphismes
for w in 0 1 2; do l=$(echo $1 | tr ' ' '\n' | awk "NR%3==$w"); [ -n "$l" ] && blender/blender-5.3.1-windows-x64/blender.exe -b -t 5 --factory-startup -P scripts/peuples.py -- $l </dev/null 2>&1 | grep -A12 "Traceback" & done; wait
