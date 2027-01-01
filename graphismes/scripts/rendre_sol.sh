# rendre_sol.sh : quatre rendus à la fois, chacun dans son Blender. ECH et PIXELS règlent la finesse.
cd /c/Users/lotha/essai-graphismes; B=blender/blender-5.3.1-windows-x64/blender.exe
[ $# = 0 ] && set -- "champs butte1 motif_herbe motif_anciennes" "scierie source mare1 motif_marais" "carriere champ butte2 motif_cailloux" "mine mare2 menhirs motif_sousbois motif_roche"
for g in "$@"; do ($B -b -t 4 --factory-startup -P scripts/sol.py -- $g </dev/null 2>&1 | grep -A8 "Error\|Traceback" | head -12) & done; wait
