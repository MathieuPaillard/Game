cd /c/Users/lotha/essai-graphismes; P=blender/blender-5.3.1-windows-x64/blender.exe; O=C:/Users/lotha/AppData/Local/Temp/claude/s/065746918283/scratchpad/game3/src/ui/images/bandes
f() { $P -b --factory-startup -P scripts/exporter_film.py -- $O gobelin $1 $2 $3 $4 </dev/null 2>&1 | grep "taille\|Error"; }
f m 8 marche 192 & f d 8 marche-dos 192 & f r 8 repos 192 & wait; f a 6 attaque 256 & f x 8 mort 256 & f v 8 victoire 256 & wait
