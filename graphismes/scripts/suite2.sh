cd /c/Users/lotha/essai-graphismes
until grep -q "^retouches" rendus/final2.txt; do sleep 5; done
bash scripts/rendre_pantins.sh "chaman troll" d; bash scripts/rendre_pantins.sh harpie x; bash scripts/rendre_pantins.sh scorpion "m d"
echo "retouches2 $(date +%T)" >> rendus/final2.txt
bash scripts/exporter_pantins.sh "troll chaman squelette loup demon scorpion mammouth chimere behemoth harpie"; echo "export $(date +%T)" >> rendus/final2.txt
