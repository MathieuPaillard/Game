// Ce qui change sur le serveur : un numéro par partie et par guilde, qui augmente à chaque changement. Le cœur du serveur
// (heart.ts) les envoie aux joueurs connectés ; un navigateur qui voit un numéro plus grand que celui de la partie qu'il
// montre sait qu'il doit la relire. Rien n'est enregistré : les numéros partent de l'heure du démarrage, et sont donc
// toujours plus grands que ceux d'avant un redémarrage.

export type Changes = ReturnType<typeof createChanges>

export function createChanges(start = Date.now()) {
  let last = start
  const games = new Map<number, number>()
  const guilds = new Map<number, number>()
  const saves = new Map<number, number>()
  return {
    /** Le numéro de la partie d'un joueur, et celui de sa guilde. */
    game: (accountId: number) => games.get(accountId) ?? start,
    guild: (guildId: number) => guilds.get(guildId) ?? start,
    /** Le numéro de son dernier enregistrement, même d'une simple visite (voir `visited`). */
    save: (accountId: number) => saves.get(accountId) ?? start,

    /** Une partie a changé : un ordre de son joueur, une attaque, une aide de sa guilde… */
    touchGame(accountId: number) {
      games.set(accountId, ++last)
      saves.set(accountId, last)
    },
    /**
     * Une partie a été enregistrée, seulement avancée jusqu'à maintenant. Ce n'est pas une nouvelle pour son joueur : deux
     * onglets de la même partie se feraient sinon relire l'un l'autre sans fin.
     */
    visited(accountId: number) {
      saves.set(accountId, ++last)
    },
    touchGuild(guildId: number) {
      guilds.set(guildId, ++last)
    },
  }
}
