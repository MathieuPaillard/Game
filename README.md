# Game
Projet réalisé à l'aide de l'IA pour construire un jeu de A à Z. Web app dans un premier temps. Puis transformer en application mobile android Via ionic. 

#Genre
Jeu Médiéval fantastique avec dragon, mage, magie, sort, guerrier et j'en passe...
Mécaniques de jeu en temps réel : constructions, recherches, armées et combats prennent du temps.
Jeu multijoueur avec quêtes, amélioration de ville. constuction, armées, technologie, livre de sort, créature légendaire...

Les choix de conception sont détaillés dans [docs/conception.md](docs/conception.md).

## Lancer le jeu

### Avec Docker, pour jouer

`docker compose up -d --build`, puis ouvrir http://localhost:3000. Le serveur redémarre tout seul et les parties sont gardées dans un volume : tout est expliqué dans [docs/docker.md](docs/docker.md), avec la façon de jouer depuis un téléphone du même Wi-Fi, de reprendre les comptes déjà créés et de restaurer une des sauvegardes automatiques (dossier `sauvegardes/`).

### Sans Docker, pour développer

1. Installer [Node.js](https://nodejs.org) (version 22.18 ou plus récente).
2. Dans un terminal ouvert dans ce dossier, lancer `npm install` (une seule fois), puis `npm run dev`.
3. Ouvrir l'adresse affichée dans le terminal (en général http://localhost:5173).

Pour jouer avec un compte, il faut aussi le serveur du jeu : dans un second terminal, lancer `npm run server`. Les comptes et les parties sont alors gardés dans `data/royaume.db`.

Ce serveur ne répond qu'à ton propre ordinateur. Pour jouer depuis ton téléphone, sur le même Wi-Fi, le plus simple est de passer par Docker (voir [docs/docker.md](docs/docker.md)). Sans lui : `npm run build`, puis lancer le serveur avec la variable d'environnement `HOST=0.0.0.0` (`HOST=0.0.0.0 npm start` sur Mac et Linux ; dans PowerShell, `$env:HOST="0.0.0.0"; npm start`). À ne faire que sur un réseau de confiance.

Pour lancer les tests (règles du jeu et serveur) : `npm test`.

Pour voir le rythme du début de partie, par exemple après avoir changé des chiffres dans `src/game/config.ts` : `npm run simulation`. Un joueur virtuel suit les objectifs et affiche le temps qu'il lui faut pour chacun.

Version finale, telle qu'un hébergeur la lancera : `npm run build`, puis `npm start` (le jeu et le serveur ensemble, sur http://localhost:3000).

