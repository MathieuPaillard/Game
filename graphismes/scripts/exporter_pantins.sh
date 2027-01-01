# exporter_pantins.sh "ours troll" ["a x v"] : leurs films, dans le dossier des images du jeu
cd /c/Users/lotha/essai-graphismes; P=blender/blender-5.3.1-windows-x64/blender.exe; O=C:/Users/lotha/AppData/Local/Temp/claude/s/065746918283/scratchpad/game3/src/ui/images/bandes
f() { $P -b -t 2 --factory-startup -P scripts/exporter_film.py -- $O $1 $2 $3 $4 $5 </dev/null 2>&1 | grep "Error"; }
for m in $1; do for q in ${2:-m d r a x v}; do case $q in m) f $m m 8 marche 192;; d) f $m d 8 marche-dos 192;; r) f $m r 8 repos 192;; a) f $m a 6 attaque 256;; x) f $m x 8 mort 256;; v) f $m v 8 victoire 256;; esac & while [ $(jobs -r | wc -l) -ge 4 ]; do wait -n; done; done; done; wait
