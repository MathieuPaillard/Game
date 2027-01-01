# rendre_films.sh "noms" "images" : répartit les images sur quatre rendus. PIXELS, ECH, DOSSIER comme ailleurs ; ne refait pas ce qui existe déjà après DEPUIS (fichier témoin).
cd /c/Users/lotha/essai-graphismes; B=blender/blender-5.3.1-windows-x64/blender.exe; l=""
for n in $1; do for i in ${2:-0 1 2 3 4 5}; do f=rendus/${DOSSIER:-echelle}/$n@$i.png; [ -n "$DEPUIS" ] && [ $f -nt $DEPUIS ] && continue; l="$l $n@$i"; done; done
for w in 0 1 2 3; do (n=0; s=""; for x in $l; do [ $((n % 4)) = $w ] && s="$s $x"; n=$((n+1)); done; [ -n "$s" ] && $B -b -t 4 --factory-startup -P scripts/gestes.py -- $s </dev/null 2>&1 | grep -A9 "Error\|Traceback" | head -24) & done; wait
