# rendre_echelle.sh [groupes] : quatre rendus à la fois. ECH et PIXELS règlent la finesse.
cd /c/Users/lotha/essai-graphismes; B=blender/blender-5.3.1-windows-x64/blender.exe; mkdir -p rendus/echelle
[ $# = 0 ] && set -- "guerrier guerrier2 guerrier3 guerrier4 guerrier5 paladin arbaletrier" "archer archer2 archer3 archer4 archer5 runiste pretre" "cavalier cavalier2 cavalier3 cavalier4 cavalier5 chevaucheur" "mage mage2 mage3 mage4 mage5 druide arcaniste chaman_orc"
for g in "$@"; do ($B -b -t 4 --factory-startup -P scripts/echelle.py -- $g </dev/null 2>&1 | grep -A9 "Error\|Traceback" | head -14) & done; wait
