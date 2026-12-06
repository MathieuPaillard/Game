// Les lieux saints, côté serveur. Chaque joueur combat les gardiens dans sa propre partie (les règles comptent ses
// victoires : stats.placeVictories) ; le serveur les additionne pour sa guilde. La première guilde qui a vaincu
// assez de compagnies prend le lieu, et chacune de ses cités en profite ; celle qui le tient le renforce en
// continuant d'y vaincre des gardiens. Le lien entre une partie et sa guilde (ses recherches, ses lieux saints)
// se fait ici aussi : guilds.ts s'en sert.

import { PLACE_REINFORCE_MAX } from '../src/game/config.ts'
import { GEOGRAPHY, type Place } from '../src/game/geography.ts'
import { companiesToTake, placeKind, type PlaceId } from '../src/game/holy.ts'
import { scheduleGuild, type GameState, type GuildLink } from '../src/game/rules.ts'
import { restoreState } from '../src/game/save.ts'
import type { Store } from './db.ts'
import type { Garrisons } from './garrisons.ts'
import type { Guild } from './guildStore.ts'
import type { GuildBadge } from './holyStore.ts'

/** Le lien d'une partie à sa guilde : ses recherches, et les lieux saints qu'elle tient s'il y en a. */
export function guildLink(techs: GuildLink['techs'], places: PlaceId[]): GuildLink {
  return places.length > 0 ? { techs, places: [...places] } : { techs }
}

/**
 * Une partie qui rejoint ou retrouve sa guilde : ses recherches et ses lieux saints comptent tout de suite, et la
 * recherche en cours à sa fin. (Une recherche finie que la guilde n'a pas encore enregistrée compte déjà.)
 */
export function linkGuild(state: GameState, guild: Guild, places: PlaceId[], now: number): GameState {
  const research = guild.research
  const done = research && research.endsAt <= now ? { [research.tech]: research.level } : {}
  let next = scheduleGuild(state, now, guildLink({ ...guild.techs, ...done }, places))
  if (research && research.endsAt > now) {
    next = scheduleGuild(next, research.endsAt, guildLink({ ...guild.techs, [research.tech]: research.level }, places))
  }
  return next
}

/** Ce que le navigateur voit d'un lieu saint : la guilde qui le tient, ce qu'il faut pour le prendre, et la course. */
export interface HolyView {
  id: PlaceId
  holder: (GuildBadge & { takenAt: number }) | null
  /** Les compagnies que les membres de la guilde qui le tient y ont ajoutées. */
  reinforcement: number
  /** Les compagnies qu'une autre guilde doit vaincre pour le prendre : toutes, plus ce renfort. */
  needed: number
  /** Les guildes les plus avancées pour le prendre (et toujours celle du joueur, si elle a commencé). */
  progress: { guild: GuildBadge; victories: number }[]
}

/** Combien de guildes la course d'un lieu saint montre, en plus de celle du joueur. */
const RACE_SHOWN = 5

export function holyPlaces(store: Store, garrisons: Garrisons) {
  /** Les cités des membres d'une guilde apprennent ses lieux saints : ils comptent dès maintenant. */
  function relink(guildId: number, now: number) {
    const guild = store.guilds.findGuild(guildId)
    if (!guild) return
    const places = store.holy.placesOf(guildId)
    for (const member of store.guilds.members(guildId)) {
      const game = restoreState(store.loadGame(member.accountId))
      if (game) store.saveGame(member.accountId, linkGuild(game, guild, places, now), now)
    }
  }

  /**
   * Une guilde prend un lieu saint : la discussion des deux guildes l'annonce, et leurs cités l'apprennent. La garnison
   * de l'ancienne guilde rentre.
   */
  function take(place: Place, guildId: number, now: number) {
    const before = store.holy.holding(place.id)
    store.holy.take(place.id, guildId, now)
    if (before) garrisons.releasePost(`place:${place.id}`, now)
    const winner = store.guilds.findGuild(guildId)
    store.guilds.addMessage(guildId, null, `La guilde prend un lieu saint : ${place.name} !`, now)
    if (before && winner) {
      store.guilds.addMessage(before.guild.id, null, `${winner.name} [${winner.tag}] nous a pris un lieu saint : ${place.name}.`, now)
    }
    relink(guildId, now)
    if (before) relink(before.guild.id, now)
  }

  /**
   * Des compagnies de gardiens de ce lieu, vaincues par des membres de cette guilde. Tant qu'une garnison de la guilde
   * qui le tient le garde, celles des autres guildes ne comptent pas : il faut d'abord vaincre sa garnison.
   */
  function win(place: Place, guildId: number, victories: number, now: number) {
    const holding = store.holy.holding(place.id)
    const companies = placeKind(place).companies
    if (holding && holding.guild.id !== guildId && store.garrisons.guarded(`place:${place.id}`, holding.guild.id, now)) return
    if (holding?.guild.id === guildId) {
      // La guilde qui tient le lieu le renforce : il en faudra autant de plus aux autres, jusqu'au double.
      store.holy.reinforce(place.id, Math.min(companies * (PLACE_REINFORCE_MAX - 1), holding.reinforcement + victories))
      return
    }
    const progress = store.holy.progressOf(place.id, guildId) + victories
    if (progress >= companiesToTake(place, holding?.reinforcement ?? 0)) take(place, guildId, now)
    else store.holy.setProgress(place.id, guildId, progress)
  }

  /**
   * Compte les nouvelles victoires d'un joueur contre des gardiens, d'après sa partie à jour, pour la guilde dont il
   * est membre en ce moment (hors de toute guilde, elles ne comptent pour personne). Une partie recommencée repart
   * de zéro : ce qu'elle avait gagné avant ne compte pas une seconde fois.
   */
  function credit(accountId: number, game: GameState, now: number) {
    const counted = store.holy.credits(accountId)
    const member = store.guilds.memberOf(accountId)
    for (const place of GEOGRAPHY.places) {
      const victories = game.stats.placeVictories[place.id] ?? 0
      const before = counted[place.id] ?? 0
      if (victories === before) continue
      store.holy.setCredit(accountId, place.id, victories)
      if (victories > before && member) win(place, member.guildId, victories - before, now)
    }
  }

  /** Les lieux saints que tient une guilde, ou que des guildes veulent prendre ; `guildId` : celle du joueur. */
  function view(guildId: number | null): HolyView[] {
    const holdings = store.holy.holdings()
    const progress = store.holy.progress()
    return GEOGRAPHY.places.flatMap((place) => {
      const holding = holdings.find((held) => held.place === place.id) ?? null
      const race = progress.filter((entry) => entry.place === place.id)
      if (!holding && race.length === 0) return []
      const shown = race.filter((entry, i) => i < RACE_SHOWN || entry.guild.id === guildId)
      const reinforcement = holding?.reinforcement ?? 0
      return [
        {
          id: place.id,
          holder: holding ? { ...holding.guild, takenAt: holding.takenAt } : null,
          reinforcement,
          needed: companiesToTake(place, reinforcement),
          progress: shown.map((entry) => ({ guild: entry.guild, victories: entry.victories })),
        },
      ]
    })
  }

  return { credit, view }
}
