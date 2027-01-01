cd /c/Users/lotha/essai-graphismes
B="blender/blender-5.3.1-windows-x64/blender.exe -b -t 4 --factory-startup -P scripts/ville.py --"
(PIXELS=2000 ECH=12 $B palissade </dev/null) 2>&1 | grep -A12 Traceback &
PIXELS=2000 ECH=12 $B muraille muraille2 </dev/null 2>&1 | grep -A12 Traceback &
PIXELS=3600 ECH=12 $B riviere </dev/null 2>&1 | grep -A12 Traceback &
wait
