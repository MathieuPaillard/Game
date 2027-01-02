# L'atelier des images

Les scripts Blender et Python qui fabriquent les images du jeu (`src/ui/images/`) : les modèles 3D sont entièrement faits par le code. C'est une **copie de sauvegarde** du dossier `essai-graphismes/scripts` du PC, prise le 1er janvier 2027 : si l'on change un script là-bas, il faut le recopier ici.

Le jeu n'en a pas besoin pour tourner. Les règles de dessin (caméra, lumière, tailles) sont dans [docs/graphismes.md](../docs/graphismes.md).

## S'en resservir

Les scripts sont copiés tels quels, avec les chemins du PC d'origine. Pour les relancer sur un autre ordinateur :

1. Recréer un dossier `essai-graphismes`, et y copier `scripts/`.
2. Y installer Blender 5.3.1 (version portable pour Windows), dans `blender/blender-5.3.1-windows-x64/`.
3. Remplacer `C:/Users/lotha/essai-graphismes` et `/c/Users/lotha/essai-graphismes` par le nouveau chemin. Quelques scripts d'export écrivent aussi dans un dossier temporaire (`AppData/Local/Temp/…`) : y mettre à la place le dossier `src/ui/images` du jeu.

Les `.sh` se lancent avec Git Bash. Les rendus (653 Mo) ne sont pas copiés : ils se recalculent.

## Où trouver quoi

| Fichiers | Ce qu'ils dessinent |
|---|---|
| `commun.py` | les outils partagés : matières, formes, caméra, lumière, rendu |
| `modeles.py`, `batiments.py`, `ville.py` | le Château et les bâtiments des humains, l'enceinte, la rivière |
| `peuples.py`, `elfes.py`, `nains.py`, `orcs.py` | les bâtiments des autres peuples |
| `chantier.py` | les chantiers et leurs ouvriers |
| `carte.py`, `sol.py` | les arbres, montagnes, camps, gisements et terrains de la grande carte |
| `bandes.py`, `gobelins.py`, `pantins.py` | les monstres, et leurs gestes |
| `troupes.py`, `rangs.py`, `rangs2.py`, `heros.py` | les troupes à chaque rang, l'armée, les héros |
| `heros_peuples.py` | les onze autres héros des quatre peuples, rendus et exportés d'un coup |
| `activites.py` | ceux qui travaillent devant les bâtiments de la cité, chez chaque peuple ; l'orbe de la Tour, le mannequin et l'œuf (`tout` : rendre et exporter) |
| `dragons.py` | le dragon du joueur : quatre natures, cinq âges, et leurs sept films (`tout` les rend, `exporter` les met dans le jeu) |
| `troupes_peuples.py` | les quatre troupes de base des Elfes, des Nains et des Orcs, et l'éclaireur de chaque peuple ; `gestes_peuples.py` anime leurs attaques, et `exporter_peuples.py` en fait les images du jeu |
| `rangs_elfes.py`, `rangs_nains.py`, `rangs_orcs.py` | ces troupes de base aux rangs II à V et leurs attaques ; `rendre_peuple.py` les rend, puis `exporter_peuples.py` |
| `armees_peuples.py` | l'armée de la grande carte, pour les Elfes, les Nains et les Orcs ; `rendre_armees_peuples.sh` en fait les films du jeu |
| `eclaireurs_course.py` | la course des éclaireurs de chaque peuple, de face et de dos, rendue et exportée d'un coup |
| `boss.py` | les quatre boss de la carte : l'image fixe et six films chacun, puis l'export |
| `ralliement.py` | le char de guerre des armées de ralliement : l'image fixe et trois films, puis l'export |
| `ville_peuples.py` | la garnison et la statue des héros des Elfes, des Nains et des Orcs, rendues et exportées d'un coup |
| `campement.py` | le campement de repos de chaque peuple ; `rendre_campement.sh` en fait les films du jeu |
| `rendre_*.sh`, `exporter*`, `images_*.py` | lancer les rendus, puis en faire les images du jeu |
| `essai_*.py`, `page_*.py`, `planche*.py` | les captures, pages et planches d'essai |
