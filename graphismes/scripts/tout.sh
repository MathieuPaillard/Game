cd /c/Users/lotha/essai-graphismes; B=blender/blender-5.3.1-windows-x64/blender.exe
export ECH=64 PIXELS=1024
for g in "loups chateau1 sapin1" "ruines gobelins sapin2 sapin3" "troll feuillu1 feuillu2 mont1" "vouivre feuillu3 mont2 mont3"; do
 ($B -b -t 4 --factory-startup -P scripts/carte.py -- $g </dev/null 2>&1 | grep -i "error\|Traceback" | head -8) & done; wait; ls rendus/carte
