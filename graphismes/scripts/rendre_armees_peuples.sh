#!/bin/bash
# rendre_armees_peuples.sh [elfe nain orc] : l'image fixe et les six films de l'armée de chaque peuple, un rendu à la fois, puis l'export.
# PY : un Python qui a le module bpy. SAUTE=1 reprend un rendu interrompu.
cd "$(dirname "$0")" || exit 1
PY=${PY:-python3}; export OMP_NUM_THREADS=${OMP_NUM_THREADS:-1}
for p in ${@:-elfe nain orc}; do
  PIXELS=768 ECH=24 $PY armees_peuples.py $p 2>&1 | grep -A9 "Error\|Traceback"
  l=""; for q in m d r a x v; do for i in 0 1 2 3 4 5 6 7; do l="$l $p@$q$i"; done; done
  PIXELS=${PX:-576} ECH=${ECH:-10} $PY armees_peuples.py $l 2>&1 | grep -A9 "Error\|Traceback"
  $PY armees_peuples.py exporter ../../src/ui/images/armees $p 2>&1 | grep "^armee-\|Error"
done; echo FINI
