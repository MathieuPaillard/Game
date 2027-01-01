# attend la fin du grand calcul, puis refait ce qui a été retouché
cd /c/Users/lotha/essai-graphismes
until grep -q "^behemoth" rendus/final2.txt; do sleep 5; done
bash scripts/rendre_pantins.sh "squelette" "a x"; bash scripts/rendre_pantins.sh loup v; echo "retouches $(date +%T)" >> rendus/final2.txt
