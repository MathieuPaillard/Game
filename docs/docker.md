# Le jeu dans Docker

Docker construit le jeu, lance son serveur et le relance tout seul. Plus besoin de `npm run dev` ni de `npm run server` pour jouer : une seule adresse, http://localhost:3000.

## Démarrer

Dans un terminal ouvert dans le dossier du projet, Docker étant lancé :

```sh
docker compose up -d --build
```

- `up` crée le conteneur et le démarre ;
- `-d` (« detached ») rend la main : tu peux fermer le terminal ;
- `--build` reconstruit l'image avec le code actuel.

**Si tu as déjà créé un compte avec `npm run server`, lis d'abord « Reprendre les anciens comptes ».**

| Pour… | Commande |
|---|---|
| voir si le jeu tourne (`healthy`) | `docker compose ps` |
| lire les messages du serveur | `docker compose logs -f` (Ctrl+C pour quitter) |
| mettre le jeu à jour après un `git pull` ou un changement du code | `docker compose up -d --build` |
| arrêter le jeu, en gardant les parties | `docker compose down` |
| changer de port, si 3000 est déjà pris (à redonner à chaque `up`) | `JEU_PORT=8080 docker compose up -d` |

## Quand le jeu redémarre-t-il tout seul ?

`restart: unless-stopped` relance le conteneur quand le serveur plante, et quand Docker redémarre. Il ne le relance pas si tu l'as arrêté toi-même.

Il faut donc que Docker démarre avec l'ordinateur :

- **Docker Desktop** (Windows) : Settings > General > « Start Docker Desktop when you sign in to your computer ».
- **Docker installé directement dans WSL** : il ne démarre qu'avec WSL, donc à l'ouverture d'un terminal Ubuntu, et seulement si son service est activé (`sudo systemctl enable docker`).

## Où sont les données ?

Dans un *volume* nommé `royaume_donnees` : un espace que Docker garde à part du conteneur. Reconstruire l'image, supprimer le conteneur ou renommer le dossier du projet n'y touche pas.

**`docker compose down -v` efface le volume, donc tous les comptes et toutes les parties.** Il ne reste alors que les sauvegardes automatiques (plus bas). `docker volume prune -a` le fait aussi quand le conteneur n'existe plus.

C'est un volume et non un dossier de Windows, parce que SQLite a besoin de verrous de fichiers fiables, ce que les dossiers partagés entre Windows et Linux ne garantissent pas.

### Reprendre les anciens comptes

Les comptes créés avec `npm run server` sont dans `data/royaume.db`. Docker ne les voit pas : son volume commence vide. Pour les copier, arrête `npm run server` (Ctrl+C), puis :

```sh
docker compose build
docker compose down
docker compose run --rm -v "$PWD/data:/ancien:ro" jeu sh -c 'rm -f /data/royaume.db* && cp /ancien/royaume.db* /data/'
docker compose up -d
```

La troisième commande **remplace** la base du volume. L'original, dans `data/`, n'est pas modifié. Il faudra se reconnecter dans le navigateur, car l'adresse du jeu a changé.

Les parties jouées **sans compte** ne sont pas sur le serveur, mais dans le navigateur, qui les range par adresse : celle de http://localhost:5173 n'apparaît pas sur http://localhost:3000. Elle n'est pas perdue : `npm run dev` la retrouve.

## Les sauvegardes automatiques

Le serveur copie tout seul sa base dans le dossier `sauvegardes/` du projet : au démarrage, toutes les heures, et à l'arrêt. Il n'y a rien à lancer, ni d'heure à laquelle l'ordinateur doit être allumé. Si rien n'a changé depuis la dernière copie, il n'en fait pas de nouvelle.

Ce dossier est sur ton ordinateur, **hors du volume** : il survit donc à un `docker compose down -v` et à un volume abîmé. Chaque copie est vérifiée avant d'y entrer.

- **Ce qui est gardé** : les 24 dernières copies, puis la dernière de chacun des 14 derniers jours, des 8 dernières semaines et des 12 derniers mois. Seuls comptent les jours où le jeu a tourné : une longue absence n'efface rien. Cela fait 58 fichiers au plus.
- **Vérifier que tout va bien** : `docker compose logs jeu` doit montrer « Sauvegarde faite », et jamais « la sauvegarde automatique a échoué ».

**Ces copies ne protègent pas d'une panne du disque, d'un vol ou d'un virus** : elles sont sur le même ordinateur que le jeu. De temps en temps, copie le fichier le plus récent sur une clé USB ou dans un espace en ligne privé.

Elles contiennent les comptes des joueurs (les mots de passe y sont chiffrés à sens unique, mais pas les noms ni les parties) : ne les publie pas. Git les ignore, comme Docker quand il construit l'image. Attention, `git clean -fdx` les effacerait, et supprimer le dossier du projet aussi.

### Restaurer une sauvegarde

Arrête le jeu, puis demande la liste des sauvegardes :

```sh
docker compose down
docker compose run --rm jeu node server/restore.ts
```

`run --rm` ouvre un conteneur le temps d'une seule commande, puis le supprime. Chaque ligne donne la date, et le nombre de comptes et de parties. Relance la commande avec le nom choisi, puis redémarre :

```sh
docker compose run --rm jeu node server/restore.ts royaume-2026-12-30T18-55-43-241Z.db
docker compose up -d
```

L'heure du nom est en temps universel (une heure de moins qu'en France l'hiver, deux l'été) ; celle de la liste est l'heure française.

La base actuelle est **remplacée**, mais sauvegardée juste avant : si tu t'es trompé, restaure cette copie, dont la commande donne le nom. Si elle était illisible, elle est mise de côté dans le volume. La commande refuse de travailler tant que le jeu tourne, ou si la sauvegarde choisie est abîmée.

**Après un volume effacé, restaure avant de rejouer** : la nouvelle partie serait remplacée par l'ancienne. Le serveur le rappelle dans ses messages quand il démarre sans aucun compte alors que des sauvegardes existent.

Une sauvegarde rangée ailleurs (sur une clé USB) se remet d'abord dans `sauvegardes/`, sans changer son nom.

### Si la sauvegarde échoue

- **`EACCES: permission denied`** : le jeu tourne sous l'utilisateur numéro 1000, celui du premier compte d'Ubuntu, et le dossier appartient à quelqu'un d'autre. Dans WSL : `sudo chown -R 1000:1000 sauvegardes`, puis `docker compose restart`.
- **`bind source path does not exist`** : le dossier a disparu. `mkdir sauvegardes`, puis `docker compose up -d`.

## Développer avec Docker

L'image contient une copie du code : un changement ne se voit qu'après `docker compose up -d --build`. Pour voir ses changements aussitôt :

- **sur l'interface** : laisser Docker tourner, et lancer seulement `npm run dev`. Le jeu de http://localhost:5173 parle alors au serveur du conteneur, avec ses vrais comptes ;
- **sur le serveur** : `docker compose stop`, puis `npm run server` comme avant (les deux veulent le port 3000). Ce serveur utilise `data/royaume.db`, pas le volume.

## Ce que Docker apporte à la sécurité, et ce qu'il n'apporte pas

Il limite les dégâts si quelqu'un détournait le serveur : le processus tourne sans droits d'administration, ne peut pas modifier son propre code, ne voit pas les fichiers de l'ordinateur (sauf le dossier `sauvegardes/`), et sa mémoire est plafonnée. Le jeu ne répond qu'à cet ordinateur (`127.0.0.1` dans `compose.yaml`).

Il ne corrige pas les failles du jeu lui-même, ne chiffre pas les échanges (HTTPS), et un serveur détourné pourrait aussi lire ou effacer le dossier `sauvegardes/` : une raison de plus d'en garder une copie ailleurs. Les données du volume restent accessibles à un serveur détourné, puisqu'il doit s'en servir. L'image se met à jour seulement quand on la reconstruit : `docker compose build --pull` prend la dernière version de Node.

Avant d'ouvrir le jeu à d'autres joueurs, il faudra un serveur HTTPS devant lui, et régler `TRUST_PROXY` (voir `server/main.ts`) : derrière Docker, tous les visiteurs ont sinon la même adresse, et partagent les mêmes limites.
