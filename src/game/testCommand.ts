// Pour les tests qui ne parlent pas du commandement : des armées aussi grandes qu'ils le veulent, avec ou sans héros.
// Un fichier de tests s'en sert en remplaçant les chiffres du jeu pour lui seul :
//
//   vi.mock('./config.ts', async (original) => (await import('./testCommand.ts')).withoutCommandLimit(await original()))
//
// La vraie limite a ses propres tests, dans command.test.ts.

type Config = typeof import('./config.ts')

export function withoutCommandLimit(config: Config) {
  return { ...config, NO_HERO_COMMAND: 1e9, HEROES: config.HEROES.map((hero) => ({ ...hero, command: 1e9 })) }
}
