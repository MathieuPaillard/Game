# Guide graphique

## Les images de la grande carte

La cité, les arbres, les montagnes, les camps de monstres, les bandes ennemies, les gisements et le sol de la grande carte ont leurs images, dans `src/ui/images/`. Ce sont des modèles 3D faits par le code dans Blender, puis photographiés : aucun modèle ni aucune texture téléchargés. Pour qu'une nouvelle image aille avec elles :

- caméra sans perspective, inclinée de 25° (comme les socles ovales de la carte) ;
- soleil chaud venant d'en haut à gauche, reflet froid à droite, ombre douce vers la droite ;
- contour sombre (`#14131c`), de la même épaisseur sur la carte d'une image à l'autre ;
- fond transparent, format carré, en WebP : 512 pixels de côté pour la cité, 384 pour un camp, 288 pour un gisement, 256 pour un monstre, 320 pour une mare ou un champ, 256 pour une montagne, une butte ou un bosquet, 192 pour un arbre ou des pierres levées.

Une bande se montre en petit groupe, trois monstres au plus, selon ce qui la compose encore (`src/ui/monsterPictures.ts`, images dans `src/ui/images/bandes/`). Les scènes de combat prennent les mêmes images.

Les quatre **boss** ont leurs images dans `src/ui/images/boss/` : une image fixe (512 pixels) et six films (marche, marche de dos, au repos, attaque, chute, victoire ; cases de 400 pixels), rendus et exportés par `graphismes/scripts/boss.py`.  Leurs gestes tiennent dans le cadre de l'image, sans cases plus larges.

Une armée est un groupe de neuf soldats autour de sa bannière, un par peuple (`armee*.webp` pour les humains, `src/ui/images/armees/` pour les trois autres, faits par `graphismes/scripts/armees_peuples.py` au même cadre) ; un insigne dit ce qu'elle fait. De près, elle marche dans quatre directions, bannière au vent, donne l'assaut, fête sa victoire, et tombe si elle est vaincue (`armyFilm`, dans `MapPicture.ts` ; `armyFates.ts` dit ce qui lui est arrivé, et `ArmyGhost.vue` montre celle qui vient de quitter la carte). Chaque monstre a ses films (`MONSTER_FILMS`, dans `monsterPictures.ts`) : quatre gestes dessinés (la marche, de face et de dos, l'attaque, la mort, la victoire) et un film sur place. Un film s'appelle `<monstre>-<geste>.webp` et se charge quand une bande qui le montre s'approche ; la fuite, la course au secours, l'apparition et la disparition reprennent ces films avec un effet (`BandSpot.vue`, `BandGhost.vue`). D'un peu plus loin, un monstre fait les mêmes gestes avec son image entière. Les troupes ont une image par rang (`src/ui/unitPictures.ts`, sans ombre ; `guerrier.webp` au rang I, puis `guerrier2.webp` à `guerrier5.webp`, et de même pour les troupes de base de chaque peuple : `danselame2.webp`…), pour la Caserne, la garnison et les combats. Toutes sont à la même échelle, les pieds à la même hauteur : un cavalier est plus grand qu'un fantassin, un nain plus petit. Leur cadre commun fait 198 × 252 pixels (72 pixels par unité du modèle). Au combat, chaque troupe porte son coup à chaque manche (`UnitFigure.vue`) : son film, `guerrier-attaque.webp` ou `guerrier2-attaque.webp`, a six cases, chacune large d'une image et demie, et ne se charge que si la troupe se bat.

Pendant qu'elle se repose, une armée laisse la place à son campement (`src/ui/images/campement/`, cases de 240 pixels), un par peuple : `campement-humains-montage.webp` a trois cases, une par étape du montage, et `campement-humains-repos.webp` huit, en boucle (le feu, le soigneur et son bandage, le blessé qui respire, la bannière).

Dans la cité, chaque bâtiment a cinq images de 400 pixels, dans `src/ui/images/cite/` : le bâtiment fini (`ferme.webp`), puis les quatre étapes de son chantier (`ferme-0.webp` à `ferme-3.webp`). Une construction passe par les quatre ; une amélioration garde la dernière, le bâtiment entier sous son échafaudage. Chaque image se suffit à elle-même, sans rien de ses voisins, puisque le joueur place ses bâtiments où il veut. Les ouvriers (`ouvrier-cloue.webp`, `ouvrier-porte.webp`) sont les mêmes partout ; `buildingPictures.ts` dit où ils se tiennent.

Chaque peuple a ses propres dessins : ceux des elfes finissent par `-elfe`, ceux des nains par `-nain`, ceux des orcs par `-orc` (`ferme-orc.webp`, puis `ferme-orc-0.webp` à `ferme-orc-3.webp`), et ceux des humains n'ajoutent rien. Un bâtiment a la même taille, le même sol et le même échafaudage chez les quatre, pour que les ouvriers y tiennent. Un joueur ne télécharge que ceux de son peuple. Sur la grande carte, chaque cité a le Château du sien : `chateau.webp`, `chateau-elfe.webp`, `chateau-nain.webp`, `chateau-orc.webp` (512 pixels). Leurs matières : pierre claire, arbres vivants et argent pour les elfes ; granit, bronze et braises pour les nains ; troncs, peaux, os et rouge pour les orcs.

Le même dossier garde le reste de la cité : la garnison et la statue des héros, une de chaque par peuple (300 pixels, `garnison-orc.webp`, `heros-orc.webp`, faites par `graphismes/scripts/ville_peuples.py`), l'enceinte d'une seule pièce (`palissade.webp`, `muraille.webp` dès le niveau 1 des Remparts, `muraille-haute.webp` dès le niveau 10) et la rivière. L'enceinte et la rivière suivent les courbes de `CITY_WALL` et `CITY_RIVER` : si l'on change ces courbes, il faut refaire les images.
- **L'armée d'un ralliement** n'a pas d'image à elle : la carte la compose (`HostFigure.vue`) avec les armées de chaque peuple, de 1 à 10 groupes, autour d'un char de guerre (`armees/ralliement*.webp`, même cadre et mêmes durées que les armées, faites par `graphismes/scripts/ralliement.py`).

Le sol se fait en deux couches :

- ses couleurs : une seule image pour toute la carte, que le jeu calcule au premier affichage (`src/ui/ground.ts`), avec deux teintes par terrain ; c'est là qu'on change la couleur d'un terrain ;
- ses détails : un motif par terrain (`motif_*.webp`, 768 pixels pour 512 unités de la carte), qui se répète sans raccord : ce qui dépasse d'un bord revient par l'autre. Rien n'y attire l'œil, sinon on verrait la répétition. Une petite image de coups de pinceau (`grain.webp`) passe dessous.

Seule l'eau des mares bouge, de près : deux groupes de reflets s'allument tour à tour (`.glint`), par paliers. Ils s'arrêtent avec les animations « Économes » ou « Aucune ».

Les autres images du jeu, encore en émojis, sont décrites ci-dessous.

## Les images à demander à un générateur

Ce guide sert à créer les images du jeu avec un générateur d'images, comme celui de ChatGPT. Le but : que toutes les images aient l'air de venir du même jeu. Les emojis actuels du jeu sont provisoires, ce sont eux que ces images remplaceront, dans les fiches comme sur les cartes de la cité et des alentours.

## Le style

Colle ce bloc au début de chaque demande, mot pour mot :

> Illustration pour un jeu de stratégie médiéval-fantastique, peinte à la main, style aquarelle et encre, contours sombres et nets, couleurs profondes (bleu nuit, or, pierre grise, vert forêt), lumière douce venant du haut à gauche. Un seul sujet, centré, sur fond transparent. Format carré. Pas de texte, pas de cadre, pas de signature.

Ce style est une proposition : l'aquarelle et l'encre vont bien avec le thème sombre et doré du jeu, et ce style reste cohérent d'une image à l'autre. Si tu préfères autre chose (dessin animé, pixel art, réaliste…), on change ce bloc et toutes les images suivent.

## Les règles

- Toujours le même bloc de style, puis la description de l'image, une image par demande.
- Fond transparent, format PNG. Si l'image arrive avec un fond, redemande-la.
- Ne jamais citer un autre jeu, un studio ou un artiste (« dans le style de… ») : notre style doit rester le nôtre.
- Garde une image seulement si elle va avec les précédentes. Sinon, refais-la.
- Commence par les cinq ressources : ce sont les images les plus visibles du jeu.

## Les images à créer

Pour chaque image : le nom du fichier à utiliser, puis ce qu'il faut écrire après le bloc de style.

### Ressources

| Fichier | Description |
|---|---|
| `ressource-nourriture.png` | Icône : une gerbe de blé doré nouée d'une ficelle, avec une miche de pain. |
| `ressource-bois.png` | Icône : trois rondins de bois empilés, écorce brune, coupes claires. |
| `ressource-pierre.png` | Icône : un petit tas de blocs de pierre grise taillés. |
| `ressource-or.png` | Icône : une pile de pièces d'or frappées d'une couronne. |
| `ressource-mana.png` | Icône : un cristal violet lumineux qui flotte, entouré d'étincelles bleues. |

### Bâtiments

| Fichier | Description |
|---|---|
| `batiment-chateau.png` | Bâtiment : un château de pierre à deux tours, bannières bleu nuit et or, sur une petite butte herbeuse. |
| `batiment-ferme.png` | Bâtiment : une ferme en bois au toit de chaume, entourée d'un petit champ de blé. |
| `batiment-scierie.png` | Bâtiment : une scierie en bois avec une roue à eau et des rondins empilés. |
| `batiment-carriere.png` | Bâtiment : une carrière de pierre grise avec une grue en bois et des blocs taillés. |
| `batiment-mine-or.png` | Bâtiment : l'entrée d'une mine creusée dans la roche, étayée de poutres, avec un wagonnet rempli d'or. |
| `batiment-puits-mana.png` | Bâtiment : un puits de pierre ancien d'où s'élève une lumière violette, entouré de runes gravées. |
| `batiment-caserne.png` | Bâtiment : une caserne en pierre et en bois, avec un râtelier d'armes et un mannequin d'entraînement. |
| `batiment-forge.png` | Bâtiment : une forge en pierre, son foyer rougeoyant, une enclume et des armes posées devant. Dans le jeu : `forge.webp` et son chantier, `forge-0.webp` à `forge-3.webp`, dans `src/ui/images/cite/` ; d'ici là, l'émoji ⚒️ la remplace. |
| `batiment-academie.png` | Bâtiment : une bibliothèque de pierre à coupole, avec des parchemins et une longue-vue sur le balcon. |
| `batiment-tour-mages.png` | Bâtiment : une haute tour de pierre bleu nuit, au sommet pointu entouré d'un halo violet et d'étincelles. |
| `batiment-remparts.png` | Bâtiment : une porte fortifiée en pierre grise, entre deux tours crénelées, avec une herse de bois et de fer à demi levée. |
| `batiment-aire-dragon.png` | Bâtiment : un piton rocheux sombre, creusé d'une grande alcôve où rougeoient des braises, avec un nid de branches calcinées. |
| `batiment-hopital.png` | Bâtiment : une longue maison de pierre blanche au toit d'ardoise, une bannière à croix rouge au-dessus de la porte, des lits de paille sous un auvent et des herbes qui sèchent. |
| `batiment-entrepot.png` | Bâtiment : un grand entrepôt de bois et de pierre au toit de tuiles, portes ouvertes sur des sacs de grain, des tonneaux, des rondins et des caisses. |
| `batiment-maison-guilde.png` | Bâtiment : une grande halle de pierre et de bois à colombages, aux portes larges ouvertes, des bannières de couleurs différentes pendues à sa façade, une longue table visible à l'intérieur. |
| `batiment-relais-eclaireurs.png` | Bâtiment : une haute tour de guet en bois sur une butte, une longue-vue de cuivre pointée à son sommet, une petite écurie à son pied avec un cheval sellé, et un poteau couvert de cartes épinglées. |

### Races

| Fichier | Description |
|---|---|
| `race-humains.png` | Portrait en buste : un chevalier humain en armure d'acier, cape bleu nuit, regard déterminé. |
| `race-elfes.png` | Portrait en buste : une archère elfe aux oreilles pointues, tenue vert forêt, arc dans le dos. |
| `race-nains.png` | Portrait en buste : un nain à longue barbe tressée, casque de fer, marteau de forgeron sur l'épaule. |
| `race-orcs.png` | Portrait en buste : un guerrier orc à la peau verte, défenses saillantes, armure de cuir et d'os. |

### Troupes

| Fichier | Description |
|---|---|
| `troupe-guerriers.png` | Personnage en pied : un fantassin en cotte de mailles, avec une lance et un grand bouclier. |
| `troupe-archers.png` | Personnage en pied : un archer en cape à capuche, arc long bandé. |
| `troupe-cavaliers.png` | Personnage en pied : un cavalier en armure sur un cheval de guerre caparaçonné. |
| `troupe-mages.png` | Personnage en pied : un mage en robe bleu nuit, bâton surmonté d'un cristal violet. |
| `troupe-paladins.png` | Personnage en pied : un chevalier humain en armure dorée, grand bouclier frappé d'un soleil, épée levée. |
| `troupe-arbaletriers.png` | Personnage en pied : un nain trapu en armure de fer, une lourde arbalète à manivelle à l'épaule. |
| `troupe-chevaucheurs.png` | Personnage en pied : un orc en armure de cuir, monté sur un grand loup gris aux crocs découverts. |
| `troupe-druides.png` | Personnage en pied : une druide elfe en robe vert forêt, penchée sur un blessé, les mains baignées d'une lueur verte, son bâton noueux couvert de feuilles. |
| `troupe-arcanistes.png` | Personnage en pied : un mage elfe en robe argent et bleu nuit, qui tisse entre ses mains un trait de lumière blanche. |
| `troupe-pretres.png` | Personnage en pied : un prêtre humain en robe blanche à liseré doré, une lanterne à la main, qui bénit un soldat agenouillé. |
| `troupe-chamans.png` | Personnage en pied : un chaman orc couvert de plumes et d'os peints, un bâton à grelots levé, entouré de fumée d'herbes. |
| `troupe-runistes.png` | Personnage en pied : un nain à la barbe tressée, un burin à la main, gravant une rune qui s'illumine sur un bouclier. |

Sur la carte, vu de près, un éclaireur court (`eclaireurs/<peuple>-course.webp` et `-course-dos.webp`, huit cases de 200 pixels, faites par `graphismes/scripts/eclaireurs_course.py`).

Le dragon du joueur a vingt modèles (`src/ui/images/dragons/<nature><âge>.webp`, 320 pixels), et sept films chacun (`-repos`, `-route`, `-route-dos`, `-attaque`, `-souffle`, `-mort`, `-victoire`, en cases de 300 pixels), faits par `graphismes/scripts/dragons.py`. Tous remplissent le même cadre, les pattes à 0,726 de sa hauteur : c'est le jeu qui donne sa taille, selon son niveau (`dragonSize`).

Les troupes de base des Elfes, des Nains et des Orcs, et l'éclaireur de chaque peuple, sont modélisés dans `graphismes/scripts/troupes_peuples.py` (`CADRE=jeu` pour le cadre du jeu), et leurs attaques dans `gestes_peuples.py` (six images, la première au repos), puis recadrés par `exporter_peuples.py` dans `src/ui/images/troupes/` et `src/ui/images/eclaireurs/`.

### Rangs des troupes

Chaque troupe a quatre rangs de plus (II à V), avec leur propre nom. Une image par rang, en ajoutant le numéro du rang au nom du fichier : `troupe-guerriers-2.png` pour les Porte-boucliers, jusqu'à `troupe-guerriers-5.png` pour les Remparts vivants (et de même pour les autres troupes). C'est le même personnage que sa troupe de base, de plus en plus richement équipé : plus de métal, des matières plus rares, puis une lueur au rang V.

| Troupe | Rang II | Rang III | Rang IV | Rang V |
|---|---|---|---|---|
| Guerriers | Porte-boucliers : un grand pavois de bois cerclé de fer. | Lances de fer : une lance à pointe noire, une armure de plates légère. | Gardes d'acier : une armure d'acier complète, un heaume à visière. | Remparts vivants : une armure massive gravée, un bouclier-tour qui luit. |
| Archers | Arcs-longs : un arc plus grand que lui. | Flèches noires : une cape noire, des flèches empennées de noir. | Yeux-de-faucon : un faucon sur l'épaule, un masque de cuir. | Archers de l'aube : un arc doré, une flèche de lumière. |
| Cavaliers | Coursiers : un cheval léger, une lance à fanion. | Lances d'argent : une armure et une lance argentées. | Cuirassiers : une cuirasse lourde, un cheval bardé de fer. | Cavaliers du tonnerre : un cheval noir aux sabots crépitant d'éclairs. |
| Mages | Invocateurs : un cercle de runes à leurs pieds. | Sorciers des braises : une robe rouge, une boule de feu. | Mages de guerre : une robe renforcée de plaques, un bâton-lance. | Maîtres des arcanes : une robe étoilée, un livre qui flotte devant eux. |
| Paladins | Paladins du serment : un tabard blanc frappé d'un soleil. | Lames bénies : une épée lumineuse. | Gardiens sacrés : des ailes dorées sur le heaume. | Champions de lumière : une armure blanche et or, un halo de lumière. |
| Arbalétriers nains | Arbalètes de forge : une arbalète à deux arcs. | Tireurs runiques : des carreaux gravés de runes bleues. | Balistiers : une petite baliste portée sur le dos. | Foudres de la montagne : une arbalète qui crépite d'éclairs. |
| Chevaucheurs de loups | Chevaucheurs sauvages : un loup noir, des peintures de guerre. | Hurleurs : un loup qui hurle, une corne de guerre. | Fléaux des plaines : un loup cuirassé de plaques. | Rois-loups : un loup blanc géant, une couronne d'os. |
| Arcanistes | Tisseurs de lumière : des rubans de lumière entre les mains. | Mages astraux : des constellations autour des mains. | Veilleurs des étoiles : un diadème d'étoiles. | Lumières anciennes : une silhouette baignée de lumière blanche. |
| Prêtres | Chapelains : un livre de prières ouvert. | Prieurs : une robe épaisse, un encensoir. | Hauts-prêtres : une mitre et une crosse dorée. | Saints guérisseurs : une auréole, des mains lumineuses. |
| Druides | Druides des sources : de l'eau claire qui coule de leurs mains. | Gardiens des bosquets : des branches dans les cheveux. | Chantres de la sève : un bâton fleuri, des papillons lumineux. | Druides anciens : une peau d'écorce, une couronne de bois de cerf. |
| Chamans | Diseurs d'os : des osselets à la main. | Voix des ancêtres : des esprits translucides autour d'eux. | Chamans du sang : des peintures rouges, un tambour. | Grands chamans : une immense coiffe de plumes, un totem. |
| Runistes | Graveurs de runes : un marteau et un burin. | Maîtres des runes : un tablier couvert de runes lumineuses. | Sages des profondeurs : une barbe blanche, une lanterne de cristal. | Anciens des runes : des runes qui flottent autour d'eux. |

Et pour les grandes recherches qui ouvrent ces rangs :

| Fichier | Description |
|---|---|
| `recherche-rang.png` | Objet : une médaille dorée ornée d'étoiles, au ruban bleu nuit. |

### Héros

Les héros sont des figurines en pied, sur un socle de pierre (`src/ui/heroPictures.ts`, 384 pixels, sans ombre).

| Fichier | Description |
|---|---|
| `heros-ysolde.png` | Portrait en buste : une capitaine humaine aux cheveux tressés, armure d'acier et cape bleu nuit, un bouclier frappé d'une tour. |
| `heros-durgan.png` | Portrait en buste : un vieux nain à la barbe grise tressée, casque de mineur à lanterne, une pioche sur l'épaule. |
| `heros-faelan.png` | Portrait en buste : un archer elfe aux cheveux argentés, capuche vert forêt, une flèche à pointe d'argent à la main. |
| `heros-garrok.png` | Portrait en buste : un orc colossal à la peau verte, peintures de guerre rouges, deux haches croisées dans le dos. |
| `heros-thalia.png` | Portrait en buste : une magicienne aux yeux lumineux, robe bleu nuit brodée d'argent, une brume violette autour des mains. |

### Carte des alentours

| Fichier | Description |
|---|---|
| `gisement-champs.png` | Élément de carte, vu de trois quarts : un petit champ de blé doré entouré d'une barrière de bois, avec quelques gerbes. |
| `gisement-scierie.png` | Élément de carte, vu de trois quarts : un bosquet de grands pins, des troncs abattus et une scie posée sur des tréteaux. |
| `gisement-carriere.png` | Élément de carte, vu de trois quarts : un rocher gris entaillé de marches, avec des blocs taillés à son pied. |
| `gisement-mine-or.png` | Élément de carte, vu de trois quarts : une colline rocheuse percée d'une galerie étayée, avec des pépites d'or qui brillent dans la roche. |
| `gisement-source-mana.png` | Élément de carte, vu de trois quarts : une source violette et lumineuse qui jaillit entre des pierres levées couvertes de runes. |
| `carte-armee.png` | Élément de carte : un étendard bleu nuit et or, planté au milieu d'un petit groupe de soldats vus de loin. |
| `carte-raid.png` | Élément de carte : un étendard rouge déchiré, au milieu d'une horde de monstres en marche, torches allumées, vue de loin. |
| `lieu-sanctuaire.png` | Élément de carte, vu de trois quarts : un petit sanctuaire en plein air, un cercle de pierres levées autour d'un autel de pierre où brûle une flamme. |
| `lieu-temple.png` | Élément de carte, vu de trois quarts : un temple de pierre blanche à colonnes, coiffé d'un dôme de bronze, sur une terrasse dallée. |
| `lieu-grand-temple.png` | Élément de carte, vu de trois quarts : un grand temple aux toits dorés, avec des escaliers monumentaux et deux statues de gardiens. |
| `lieu-autel.png` | Élément de carte, vu de trois quarts : l'Autel des Anciens, un bloc de pierre veiné d'or, d'où monte une colonne de lumière dorée. |
| `guilde-fort.png` | Élément de carte, vu de trois quarts : un fort carré de pierre grise, à quatre tours crénelées, une grande bannière vierge au sommet (le blason de la guilde s'y posera). |
| `guilde-tour.png` | Élément de carte, vu de trois quarts : une tour de guet élancée en pierre et en bois, coiffée d'un toit pointu, une bannière vierge flottant au vent. |
| `guilde-chantier.png` | Élément de carte, vu de trois quarts : des échafaudages de bois autour de premières pierres, une grue et des outils, pour un fort ou une tour en chantier. |
| `pierre-passage.png` | Objet : une pierre ronde et lisse, bleu nuit, gravée d'une spirale de runes argentées qui luisent doucement. |
| `eclaireur.png` | Élément de carte, vu de trois quarts : un éclaireur à cheval, cape grise au vent, une boussole à la main, au galop. |
| `brume.png` | Texture de carte, sans bord visible (elle se répète) : une brume sombre, gris bleuté, en nuages doux et marbrés, qui couvre les terres inexplorées. |

### Créatures légendaires

| Fichier | Description |
|---|---|
| `dragon.png` | Créature en pied : un jeune dragon aux écailles rouge sombre et or, ailes à demi déployées, une flamme au coin de la gueule. |
| `dragon-oeuf.png` | Objet : un gros œuf écailleux, rouge sombre veiné d'or, posé sur des braises. |

Les monstres et leurs camps viendront ensuite.

## Quand des images sont prêtes

1. Pour avoir un avis avant de faire toute la série, montre-moi une ou deux images ici, dans la conversation.
2. Sur GitHub, ouvre le dépôt et dépose les images dans un dossier `images` (bouton **Add file**, puis **Upload files**), avec exactement les noms de fichiers ci-dessus.
3. Préviens-moi : je les intègre dans le jeu.
