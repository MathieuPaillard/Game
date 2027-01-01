# rendre_troupes.sh [groupes] : quatre rendus à la fois. ECH et PIXELS règlent la finesse.
cd /c/Users/lotha/essai-graphismes; B=blender/blender-5.3.1-windows-x64/blender.exe
[ $# = 0 ] && set -- "guerrier archer cavalier armee" "mage paladin pretre" "arbaletrier runiste chaman_orc" "chevaucheur druide arcaniste"
for g in "$@"; do ($B -b -t 4 --factory-startup -P scripts/troupes.py -- $g </dev/null 2>&1 | grep -A9 "Error\|Traceback" | grep -v "^  *\^\|^  *~" | head -14) & done; wait
