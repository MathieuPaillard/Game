# rendre_campement.sh : les quatre campements de repos (la boucle et le montage), puis leurs films dans src/ui/images/campement/.
# Lancé depuis graphismes/ ; PY : un Python qui a bpy (le module de Blender), F : combien de rendus à la fois.
PY=${PY:-python3}; l=""
for p in humains elfes nains orcs; do for i in 0 1 2 3 4 5 6 7 c0 c1 c2; do l="$l $p@$i"; done; done
export PIXELS=${PIXELS:-640} ECH=${ECH:-12} OMP_NUM_THREADS=1
echo $l | tr ' ' '\n' | xargs -P${F:-3} -I{} sh -c "$PY scripts/campement.py -- {} 2>&1 | grep -A12 'Error\|Traceback'"
mkdir -p ../src/ui/images/campement
for p in humains elfes nains orcs; do
  $PY scripts/exporter_film.py -- ../src/ui/images/campement campement-$p r 8 repos 240
  $PY scripts/exporter_film.py -- ../src/ui/images/campement campement-$p c 3 montage 240
done
