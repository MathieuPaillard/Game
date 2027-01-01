# rendre_gobelins.sh [m d r a x v] : un film par lettre, quatre à la fois
cd /c/Users/lotha/essai-graphismes; B=blender/blender-5.3.1-windows-x64/blender.exe
[ $# = 0 ] && set -- m d r a x v
une() { $B -b -t 3 --factory-startup -P scripts/gobelins.py -- $1 </dev/null 2>&1 | grep -A9 "Error\|Traceback" | head -14; }
for q in "$@"; do case $q in a) n="0 1 2 3 4 5";; *) n="0 1 2 3 4 5 6 7";; esac; l=""; for i in $n; do l="$l $q$i"; done; une "$l" & while [ $(jobs -r | wc -l) -ge 4 ]; do wait -n; done; done; wait; echo FINI
