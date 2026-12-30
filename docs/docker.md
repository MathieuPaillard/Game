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

**`docker compose down -v` efface le volume, donc tous les comptes et toutes les parties.** `docker volume prune -a` le fait aussi quand le conteneur n'existe plus.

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

### Sauvegarder

Un volume n'est pas une sauvegarde : il disparaît avec le disque. Pour en faire une copie dans `data/` (que git ignore) :

```sh
mkdir -p data
docker compose stop
docker compose cp jeu:/data/royaume.db data/sauvegarde.db
docker compose start
```

On arrête le serveur pour que la base soit complète dans ce seul fichier. Copie-le ensuite ailleurs que sur cet ordinateur.

Pour restaurer cette sauvegarde (elle **remplace** la base actuelle) :

```sh
docker compose down
docker compose run --rm -v "$PWD/data:/ancien:ro" jeu sh -c 'rm -f /data/royaume.db* && cp /ancien/sauvegarde.db /data/royaume.db'
docker compose up -d
```

## Développer avec Docker

L'image contient une copie du code : un changement ne se voit qu'après `docker compose up -d --build`. Pour voir ses changements aussitôt :

- **sur l'interface** : laisser Docker tourner, et lancer seulement `npm run dev`. Le jeu de http://localhost:5173 parle alors au serveur du conteneur, avec ses vrais comptes ;
- **sur le serveur** : `docker compose stop`, puis `npm run server` comme avant (les deux veulent le port 3000). Ce serveur utilise `data/royaume.db`, pas le volume.

## Ce que Docker apporte à la sécurité, et ce qu'il n'apporte pas

Il limite les dégâts si quelqu'un détournait le serveur : le processus tourne sans droits d'administration, ne peut pas modifier son propre code, ne voit pas les fichiers de l'ordinateur, et sa mémoire est plafonnée. Le jeu ne répond qu'à cet ordinateur (`127.0.0.1` dans `compose.yaml`).

Il ne corrige pas les failles du jeu lui-même, ne chiffre pas les échanges (HTTPS) et ne sauvegarde rien. Les données du volume restent accessibles à un serveur détourné, puisqu'il doit s'en servir. L'image se met à jour seulement quand on la reconstruit : `docker compose build --pull` prend la dernière version de Node.

Avant d'ouvrir le jeu à d'autres joueurs, il faudra un serveur HTTPS devant lui, et régler `TRUST_PROXY` (voir `server/main.ts`) : derrière Docker, tous les visiteurs ont sinon la même adresse, et partagent les mêmes limites.
