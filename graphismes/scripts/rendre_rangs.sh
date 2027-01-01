# rendre_rangs.sh [groupes] : quatre rendus à la fois. ECH et PIXELS règlent la finesse.
cd /c/Users/lotha/essai-graphismes; B=blender/blender-5.3.1-windows-x64/blender.exe
[ $# = 0 ] && set -- "guerrier2 guerrier3 guerrier4 guerrier5" "archer2 archer3 archer4 archer5" "cavalier2 cavalier3 cavalier4 cavalier5" "mage2 mage3 mage4 mage5"
for g in "$@"; do ($B -b -t 4 --factory-startup -P scripts/rangs.py -- $g </dev/null 2>&1 | grep -A9 "Error\|Traceback" | grep -v "^  *\^\|^  *~" | head -14) & done; wait
