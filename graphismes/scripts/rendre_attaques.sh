# rendre_attaques.sh [groupes] : quatre rendus à la fois. ECH et PIXELS règlent la finesse.
cd /c/Users/lotha/essai-graphismes; B=blender/blender-5.3.1-windows-x64/blender.exe
[ $# = 0 ] && set -- "loup gobelin squelette chaman troll" "sanglier vouivre ours araignee spectre" "golem harpie liche mammouth demon" "scorpion vampire behemoth chimere"
for g in "$@"; do ($B -b -t 4 --factory-startup -P scripts/attaques.py -- $g </dev/null 2>&1 | grep -A9 "Error\|Traceback" | grep -v "^  *\^\|^  *~" | head -14) & done; wait
