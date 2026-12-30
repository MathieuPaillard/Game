# L'image du jeu, en deux étapes : la première construit le jeu avec tous les outils, la seconde ne garde que ce qui sert
# à le faire tourner. Un seul conteneur suffit : le serveur Node envoie aussi le jeu construit (dist/).

# ---------- Étape 1 : construire le jeu ----------
FROM node:24-alpine AS build
WORKDIR /app
# Les dépendances d'abord : tant qu'elles ne changent pas, Docker réutilise cette étape au lieu de tout réinstaller.
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---------- Étape 2 : le faire tourner ----------
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
# Node lit directement le TypeScript du serveur, et le serveur utilise les règles du jeu (src/game).
COPY --from=build /app/dist dist
COPY server server
COPY src/game src/game

# La base de données vit dans /data, où compose.yaml branche le volume. Le dossier appartient à « node », le compte sans
# droits d'administration sous lequel tourne le serveur : un volume neuf reprend ce propriétaire.
RUN mkdir /data && chown node:node /data
USER node
# 0.0.0.0 : écouter les demandes venues de l'extérieur du conteneur. C'est compose.yaml qui les limite à cet ordinateur.
ENV HOST=0.0.0.0 PORT=3000 DATABASE_FILE=/data/royaume.db
# La base de données intégrée à Node est encore « expérimentale » : on tait cet avertissement, pour toutes les commandes.
ENV NODE_OPTIONS=--disable-warning=ExperimentalWarning
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --start-interval=1s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

# Node directement, sans passer par npm : il reçoit ainsi la demande d'arrêt de Docker, et ferme proprement la base.
CMD ["node", "server/main.ts"]
