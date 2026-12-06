// Les guildes, côté serveur : leurs adresses (listées en haut de app.ts) et ce qu'elles font. Le serveur
// tient les guildes dans sa base (guildStore.ts), avec leur territoire ; ce qui change la cité d'un membre (les
// recherches de sa guilde, l'aide qu'il reçoit, ce qu'il donne au trésor, sa téléportation) passe par sa partie,
// avec les règles du jeu.
//
// Comme pour les ordres, chaque demande lit, change et enregistre d'un seul bloc, sans « await » entre
// les deux : deux demandes arrivées en même temps passent l'une après l'autre.

import type { Context, Hono, MiddlewareHandler } from 'hono'
import {
  GUILD_CASTLE_LEVEL,
  GUILD_COST,
  GUILD_MAX_MEMBERS,
  GUILD_MAX_REQUESTS,
  GUILD_NAME_MAX,
  GUILD_REQUEST_DAYS,
  MAP_SIZE,
} from '../src/game/config.ts'
import { placeKey } from '../src/game/geography.ts'
import {
  can,
  checkDescription,
  checkEmblem,
  checkExclusion,
  checkGuildName,
  checkGuildResearch,
  checkMessage,
  checkRankChange,
  checkTag,
  cleanGuildName,
  cleanTag,
  cleanText,
  contribution,
  formerSuzerainRank,
  getGuildTech,
  getRank,
  giftTotal,
  guildHallHelps,
  guildNameKey,
  guildTechCost,
  guildTechDuration,
  helpCut,
  isGuildTech,
  isRank,
  maxHelps,
  outranks,
  parseGift,
  parseHelpWork,
  sameWork,
} from '../src/game/guilds.ts'
import {
  addResources,
  advance,
  checkCost,
  checkExplored,
  checkGift,
  checkTeleport,
  emptyResources,
  giveResources,
  helpWork,
  scheduleGuild,
  teleportCity,
  workInProgress,
  type GameState,
} from '../src/game/rules.ts'
import { guildLink, linkGuild } from './holy.ts'
import { MAX_STRUCTURE_RADIUS, checkStructure, getStructure, isStructureKind, standing, territoryPlace } from '../src/game/territory.ts'
import type { GuildHelp, GuildMember, GuildPage, GuildSummary } from '../src/game/views.ts'
import type { Store } from './db.ts'
import type { Garrisons } from './garrisons.ts'
import type { Guild, HelpRequest, Member } from './guildStore.ts'
import { field, idParam, pointField, readJson, textField, type Env } from './http.ts'

const DAY = 24 * 60 * 60 * 1000
/** Les messages envoyés avec la page de la guilde, puis à chaque nouvelle lecture. */
const MESSAGES_SENT = 50
/** Un message par seconde au plus, par joueur. */
const MESSAGE_GAP_MS = 1000

/** Une nouvelle partie d'un membre (qui recommence) : elle est reliée à sa guilde, et à ses lieux saints. */
export function withGuild(store: Store, accountId: number, game: GameState, now: number): GameState {
  const member = store.guilds.memberOf(accountId)
  const guild = member && store.guilds.findGuild(member.guildId)
  return guild ? linkGuild(game, guild, store.holy.placesOf(guild.id), now) : game
}

/** Ce que le navigateur voit d'une guilde dans une liste. */
function summary(guild: Guild, members: number): GuildSummary {
  return {
    id: guild.id,
    name: guild.name,
    tag: guild.tag,
    emblem: guild.emblem,
    description: guild.description,
    open: guild.open,
    members,
  }
}

function memberView(member: Member): GuildMember {
  return {
    id: member.accountId,
    name: member.name,
    rank: member.rank,
    contribution: contribution(member.helps, member.donated),
    joinedAt: member.joinedAt,
    seenAt: member.seenAt,
  }
}

function helpView(help: HelpRequest, me: number, max: number): GuildHelp {
  return {
    id: help.id,
    name: help.name,
    mine: help.accountId === me,
    work: help.work,
    startedAt: help.startedAt,
    duration: help.duration,
    endsAt: help.endsAt,
    helps: help.helpers.length,
    max,
    helped: help.helpers.includes(me),
  }
}

export function guildRoutes(
  app: Hono<Env>,
  { store, clock, signedIn, garrisons }: { store: Store; clock: () => number; signedIn: MiddlewareHandler<Env>; garrisons: Garrisons },
) {
  const guilds = store.guilds

  /** La partie d'un joueur, changée puis enregistrée telle quelle (null s'il n'a pas de partie). */
  function updateGame(accountId: number, now: number, change: (state: GameState) => GameState): GameState | null {
    const game = store.loadGame(accountId)
    if (!game) return null
    const next = change(game)
    store.saveGame(accountId, next, now)
    return next
  }

  /** La partie du joueur, pour la renvoyer avec la réponse (rien s'il n'en a pas). */
  function gameOf(accountId: number): { game?: GameState } {
    const game = store.loadGame(accountId)
    return game ? { game } : {}
  }

  /**
   * Une recherche de guilde finie : son niveau compte désormais pour la guilde. (Les parties de ses
   * membres l'avaient prévu à son heure, dès son lancement.)
   */
  function settle(guild: Guild, now: number): Guild {
    const research = guild.research
    if (!research || research.endsAt > now) return guild
    const settled: Guild = { ...guild, techs: { ...guild.techs, [research.tech]: research.level }, research: null }
    guilds.saveGuild(settled, guildNameKey(settled.name))
    guilds.addMessage(
      guild.id,
      null,
      `Recherche terminée : ${getGuildTech(research.tech).name}, niveau ${research.level}.`,
      research.endsAt,
    )
    return settled
  }

  /** Un joueur entre dans la guilde : sa cité en profite dès maintenant. Renvoie sa partie. */
  function enter(guild: Guild, accountId: number, name: string, now: number, welcomedBy?: string): GameState | null {
    guilds.addMember(guild.id, accountId, 'recruit', now)
    guilds.deleteRequestsOf(accountId)
    guilds.addMessage(guild.id, null, welcomedBy ? `${welcomedBy} accueille ${name} dans la guilde.` : `${name} rejoint la guilde.`, now)
    return updateGame(accountId, now, (state) => linkGuild(state, guild, store.holy.placesOf(guild.id), now))
  }

  /** Un membre s'en va (départ, exclusion, dissolution) : sa cité perd les recherches de la guilde, et ses garnisons rentrent. */
  function depart(accountId: number, now: number) {
    garrisons.releaseMember(accountId, now)
    guilds.removeMember(accountId)
    guilds.deleteHelpsOf(accountId)
    updateGame(accountId, now, (state) => scheduleGuild(state, now, null))
  }

  function dissolve(guild: Guild, now: number) {
    for (const member of guilds.members(guild.id)) depart(member.accountId, now)
    guilds.deleteGuild(guild.id)
  }

  /** Le joueur qui demande, sa place dans sa guilde, et sa guilde (à jour de ses recherches) ; ou un refus. */
  function myGuild(c: Context<Env>, now: number): { member: Member; guild: Guild } | Response {
    const member = guilds.memberOf(c.get('account').id)
    const guild = member && guilds.findGuild(member.guildId)
    if (!member || !guild) return c.json({ error: 'Tu n’es dans aucune guilde.' }, 409)
    return { member, guild: settle(guild, now) }
  }

  /** Les demandes d'entrée trop anciennes sont oubliées. */
  function forgetOldRequests(now: number) {
    guilds.deleteOldRequests(now - GUILD_REQUEST_DAYS * DAY)
  }

  /** Un membre aide une demande : le travail raccourcit dans la partie de celui qui l'a demandée. Sinon, pourquoi. */
  function giveHelp(help: HelpRequest, helper: number, max: number, now: number): string | null {
    if (help.accountId === helper) return 'Tu ne peux pas t’aider toi-même.'
    if (help.helpers.includes(helper)) return 'Tu as déjà aidé pour ce travail.'
    if (help.helpers.length >= max) return 'Ce travail a reçu toutes les aides possibles.'
    const game = store.loadGame(help.accountId)
    if (!game || !workInProgress(game, help.work, now, help.startedAt)) {
      guilds.deleteHelp(help.id)
      return 'Ce travail est déjà terminé.'
    }
    const next = helpWork(game, help.work, now, helpCut(help.duration))
    store.saveGame(help.accountId, next, now)
    const helpers = [...help.helpers, helper]
    const endsAt = workInProgress(next, help.work, now)?.endsAt ?? now
    if (helpers.length >= max || endsAt <= now) guilds.deleteHelp(help.id)
    else guilds.updateHelp(help.id, helpers, endsAt)
    guilds.addHelps(helper, 1)
    return null
  }

  // --- La page de la guilde ---

  app.get('/api/guild', signedIn, (c) => {
    const now = clock()
    const account = c.get('account')
    forgetOldRequests(now)
    const member = guilds.memberOf(account.id)
    const found = member && guilds.findGuild(member.guildId)
    if (!member || !found) {
      // Sans guilde : les demandes d'entrée qui attendent leur réponse.
      const requests = guilds.requestsOf(account.id).flatMap((request) => {
        const guild = guilds.findGuild(request.guildId)
        return guild ? [{ guild: summary(guild, guilds.countMembers(guild.id)), at: request.createdAt }] : []
      })
      return c.json({ guild: null, requests, now } satisfies GuildPage)
    }
    const guild = settle(found, now)
    const members = guilds.members(guild.id)
    return c.json({
      now,
      guild: { ...summary(guild, members.length), treasury: guild.treasury, techs: guild.techs, research: guild.research },
      me: { id: account.id, rank: member.rank },
      members: members.map(memberView),
      requests: can(member.rank, 'accept')
        ? guilds.requestsFor(guild.id).map((request) => ({ id: request.accountId, name: request.name, at: request.createdAt }))
        : [],
      helps: guilds.helpsFor(guild.id, now).map((help) => helpView(help, account.id, maxHelps(guild.techs, help.hallHelps))),
      messages: guilds.messagesAfter(guild.id, 0, MESSAGES_SENT),
      structures: guilds.structuresOf(guild.id),
    } satisfies GuildPage)
  })

  app.get('/api/guilds', signedIn, (c) => {
    const now = clock()
    const account = c.get('account')
    forgetOldRequests(now)
    const text = cleanText(c.req.query('q') ?? '').slice(0, GUILD_NAME_MAX)
    const requested = new Set(guilds.requestsOf(account.id).map((request) => request.guildId))
    const found = guilds.searchGuilds(text, 20).map((guild) => ({ ...summary(guild, guild.members), requested: requested.has(guild.id) }))
    return c.json({ guilds: found, now })
  })

  // --- Fonder, rejoindre, quitter ---

  app.post('/api/guilds', signedIn, async (c) => {
    const body = await readJson(c)
    const now = clock()
    const account = c.get('account')
    const name = cleanGuildName(textField(body, 'name'))
    const tag = cleanTag(textField(body, 'tag'))
    const emblem = textField(body, 'emblem')
    const description = cleanText(textField(body, 'description'))
    const problem = checkGuildName(name) ?? checkTag(tag) ?? checkEmblem(emblem) ?? checkDescription(description)
    if (problem) return c.json({ error: problem }, 400)
    if (guilds.memberOf(account.id)) return c.json({ error: 'Tu es déjà dans une guilde.' }, 409)
    const saved = store.loadGame(account.id)
    if (!saved) return c.json({ error: 'Choisis d’abord ta race.' }, 409)
    const game = advance(saved, now)
    if (game.levels.castle < GUILD_CASTLE_LEVEL) {
      return c.json({ error: `Il faut le Château niveau ${GUILD_CASTLE_LEVEL} pour fonder une guilde.` }, 409)
    }
    const pay = checkCost(game.resources, GUILD_COST)
    if (!pay.ok) return c.json({ error: `${pay.reason}.` }, 409)
    const nameKey = guildNameKey(name)
    if (guilds.nameTaken(nameKey)) return c.json({ error: 'Ce nom de guilde est déjà pris.' }, 409)
    if (guilds.tagTaken(tag)) return c.json({ error: 'Ce sigle est déjà pris.' }, 409)
    const id = guilds.createGuild({ name, nameKey, tag, emblem, description, open: field(body, 'open') === true }, emptyResources(), now)
    if (id === null) return c.json({ error: 'Ce nom ou ce sigle est déjà pris.' }, 409)
    guilds.addMember(id, account.id, 'suzerain', now)
    guilds.deleteRequestsOf(account.id)
    guilds.addMessage(id, null, `${account.name} fonde la guilde ${name} [${tag}].`, now)
    const paid = { ...game, resources: addResources(game.resources, GUILD_COST, -1) }
    const linked = scheduleGuild(paid, now, { techs: {} })
    store.saveGame(account.id, linked, now)
    return c.json({ game: linked, now }, 201)
  })

  app.post('/api/guilds/:id/join', signedIn, (c) => {
    const now = clock()
    const account = c.get('account')
    const found = guilds.findGuild(idParam(c.req.param('id')) ?? 0)
    if (!found) return c.json({ error: 'Cette guilde n’existe plus.' }, 404)
    if (guilds.memberOf(account.id)) return c.json({ error: 'Tu es déjà dans une guilde.' }, 409)
    const guild = settle(found, now)
    if (guilds.countMembers(guild.id) >= GUILD_MAX_MEMBERS) return c.json({ error: 'Cette guilde est complète.' }, 409)
    if (guild.open) {
      const game = enter(guild, account.id, account.name, now)
      return c.json({ joined: true, ...(game ? { game } : {}), now })
    }
    forgetOldRequests(now)
    const pending = guilds.requestsOf(account.id)
    if (pending.some((request) => request.guildId === guild.id)) {
      return c.json({ error: 'Ta demande attend déjà la réponse de cette guilde.' }, 409)
    }
    if (pending.length >= GUILD_MAX_REQUESTS) {
      return c.json({ error: `Tu as déjà ${GUILD_MAX_REQUESTS} demandes qui attendent leur réponse.` }, 409)
    }
    guilds.addRequest(account.id, guild.id, now)
    return c.json({ joined: false, now })
  })

  app.delete('/api/guilds/:id/join', signedIn, (c) => {
    guilds.deleteRequest(c.get('account').id, idParam(c.req.param('id')) ?? 0)
    return c.body(null, 204)
  })

  app.post('/api/guild/requests/:account', signedIn, async (c) => {
    const body = await readJson(c)
    const now = clock()
    const mine = myGuild(c, now)
    if (mine instanceof Response) return mine
    const { member, guild } = mine
    if (!can(member.rank, 'accept'))
      return c.json({ error: 'Seuls les Chevaliers, les Sénéchaux et le Suzerain répondent aux demandes.' }, 403)
    forgetOldRequests(now)
    const applicant = idParam(c.req.param('account'))
    const request = guilds.requestsFor(guild.id).find((r) => r.accountId === applicant)
    if (!request) return c.json({ error: 'Cette demande n’existe plus.' }, 404)
    if (field(body, 'accept') !== true) {
      guilds.deleteRequest(request.accountId, guild.id)
      return c.json({ now })
    }
    if (guilds.memberOf(request.accountId)) {
      guilds.deleteRequest(request.accountId, guild.id)
      return c.json({ error: `${request.name} a déjà rejoint une autre guilde.` }, 409)
    }
    if (guilds.countMembers(guild.id) >= GUILD_MAX_MEMBERS) return c.json({ error: 'La guilde est complète.' }, 409)
    enter(guild, request.accountId, request.name, now, c.get('account').name)
    return c.json({ now })
  })

  app.post('/api/guild/leave', signedIn, (c) => {
    const now = clock()
    const mine = myGuild(c, now)
    if (mine instanceof Response) return mine
    const { member, guild } = mine
    if (member.rank === 'suzerain') {
      if (guilds.countMembers(guild.id) > 1) {
        return c.json({ error: 'Transmets d’abord ton titre de Suzerain à un autre membre.' }, 409)
      }
      dissolve(guild, now)
    } else {
      depart(member.accountId, now)
      guilds.addMessage(guild.id, null, `${member.name} quitte la guilde.`, now)
    }
    return c.json({ ...gameOf(member.accountId), now })
  })

  // --- Les rangs, l'exclusion, les réglages ---

  app.post('/api/guild/members/:account', signedIn, async (c) => {
    const body = await readJson(c)
    const now = clock()
    const mine = myGuild(c, now)
    if (mine instanceof Response) return mine
    const { member, guild } = mine
    const rank = field(body, 'rank')
    if (!isRank(rank)) return c.json({ error: 'Ce rang n’existe pas.' }, 400)
    const target = guilds.memberOf(idParam(c.req.param('account')) ?? 0)
    if (!target || target.guildId !== guild.id) return c.json({ error: 'Ce joueur n’est pas dans ta guilde.' }, 404)
    if (target.accountId === member.accountId) return c.json({ error: 'Tu ne peux pas changer ton propre rang.' }, 409)
    const seneschals = guilds.members(guild.id).filter((m) => m.rank === 'seneschal').length
    const problem = checkRankChange(member.rank, target.rank, rank, seneschals)
    if (problem) return c.json({ error: problem }, 403)
    if (rank === 'suzerain') {
      guilds.setRank(target.accountId, 'suzerain')
      guilds.setRank(member.accountId, formerSuzerainRank(seneschals, target.rank === 'seneschal'))
      guilds.addMessage(guild.id, null, `${member.name} transmet le titre de Suzerain à ${target.name}.`, now)
    } else {
      guilds.setRank(target.accountId, rank)
      const change = outranks(rank, target.rank) ? 'promotion' : 'rétrogradation'
      guilds.addMessage(guild.id, null, `${target.name} devient ${getRank(rank).name} (${change} par ${member.name}).`, now)
    }
    return c.json({ now })
  })

  app.delete('/api/guild/members/:account', signedIn, (c) => {
    const now = clock()
    const mine = myGuild(c, now)
    if (mine instanceof Response) return mine
    const { member, guild } = mine
    const target = guilds.memberOf(idParam(c.req.param('account')) ?? 0)
    if (!target || target.guildId !== guild.id) return c.json({ error: 'Ce joueur n’est pas dans ta guilde.' }, 404)
    const problem = checkExclusion(member.rank, target.rank)
    if (problem) return c.json({ error: problem }, 403)
    depart(target.accountId, now)
    guilds.addMessage(guild.id, null, `${member.name} exclut ${target.name} de la guilde.`, now)
    return c.json({ now })
  })

  app.post('/api/guild/settings', signedIn, async (c) => {
    const body = await readJson(c)
    const now = clock()
    const mine = myGuild(c, now)
    if (mine instanceof Response) return mine
    const { member, guild } = mine
    const asked = (key: string) => field(body, key) !== undefined
    if (['name', 'tag', 'emblem', 'open'].some(asked) && !can(member.rank, 'settings')) {
      return c.json({ error: 'Seul le Suzerain change le nom, le sigle, le blason et l’ouverture de la guilde.' }, 403)
    }
    if (asked('description') && !can(member.rank, 'describe')) {
      return c.json({ error: 'Seuls les Sénéchaux et le Suzerain changent la description.' }, 403)
    }
    const next: Guild = { ...guild }
    const news: string[] = []
    if (asked('name')) {
      next.name = cleanGuildName(textField(body, 'name'))
      const problem = checkGuildName(next.name)
      if (problem) return c.json({ error: problem }, 400)
      if (guilds.nameTaken(guildNameKey(next.name), guild.id)) return c.json({ error: 'Ce nom de guilde est déjà pris.' }, 409)
      if (next.name !== guild.name) news.push(`La guilde s’appelle désormais ${next.name}.`)
    }
    if (asked('tag')) {
      next.tag = cleanTag(textField(body, 'tag'))
      const problem = checkTag(next.tag)
      if (problem) return c.json({ error: problem }, 400)
      if (guilds.tagTaken(next.tag, guild.id)) return c.json({ error: 'Ce sigle est déjà pris.' }, 409)
      if (next.tag !== guild.tag) news.push(`Le sigle de la guilde devient [${next.tag}].`)
    }
    if (asked('emblem')) {
      next.emblem = textField(body, 'emblem')
      const problem = checkEmblem(next.emblem)
      if (problem) return c.json({ error: problem }, 400)
    }
    if (asked('open')) {
      const open = field(body, 'open')
      if (typeof open !== 'boolean') return c.json({ error: 'Dis si la guilde est ouverte ou sur demande.' }, 400)
      if (open !== guild.open) news.push(open ? 'La guilde est désormais ouverte à tous.' : 'La guilde accueille désormais sur demande.')
      next.open = open
    }
    if (asked('description')) {
      next.description = cleanText(textField(body, 'description'))
      const problem = checkDescription(next.description)
      if (problem) return c.json({ error: problem }, 400)
    }
    guilds.saveGuild(next, guildNameKey(next.name))
    for (const text of news) guilds.addMessage(guild.id, null, `${text} (${member.name})`, now)
    return c.json({ now })
  })

  app.delete('/api/guild', signedIn, (c) => {
    const now = clock()
    const mine = myGuild(c, now)
    if (mine instanceof Response) return mine
    const { member, guild } = mine
    if (!can(member.rank, 'dissolve')) return c.json({ error: 'Seul le Suzerain peut dissoudre la guilde.' }, 403)
    dissolve(guild, now)
    return c.json({ ...gameOf(member.accountId), now })
  })

  // --- La discussion ---

  const lastMessage = new Map<number, number>()

  app.get('/api/guild/messages', signedIn, (c) => {
    const now = clock()
    const mine = myGuild(c, now)
    if (mine instanceof Response) return mine
    const after = Number(c.req.query('after') ?? 0)
    return c.json({ messages: guilds.messagesAfter(mine.guild.id, Number.isSafeInteger(after) ? after : 0, MESSAGES_SENT), now })
  })

  app.post('/api/guild/messages', signedIn, async (c) => {
    const body = await readJson(c)
    const now = clock()
    const mine = myGuild(c, now)
    if (mine instanceof Response) return mine
    const { member, guild } = mine
    const text = cleanText(textField(body, 'text'))
    const problem = checkMessage(text)
    if (problem) return c.json({ error: problem }, 400)
    if (now - (lastMessage.get(member.accountId) ?? -Infinity) < MESSAGE_GAP_MS) {
      return c.json({ error: 'Doucement : un message par seconde au plus.' }, 429)
    }
    lastMessage.set(member.accountId, now)
    // On oublie les envois trop anciens, pour ne pas remplir la mémoire.
    if (lastMessage.size > 10_000) for (const [id, at] of lastMessage) if (now - at >= MESSAGE_GAP_MS) lastMessage.delete(id)
    return c.json({ message: guilds.addMessage(guild.id, member.name, text, now), now }, 201)
  })

  // --- L'entraide ---

  app.post('/api/guild/helps', signedIn, async (c) => {
    const body = await readJson(c)
    const now = clock()
    const mine = myGuild(c, now)
    if (mine instanceof Response) return mine
    const { member, guild } = mine
    const work = parseHelpWork(field(body, 'work'))
    if (!work) return c.json({ error: 'Ce travail n’existe pas.' }, 400)
    const game = store.loadGame(member.accountId)
    const current = game && workInProgress(game, work, now)
    if (!current) return c.json({ error: 'Ce travail est déjà terminé.' }, 409)
    const asked = guilds
      .helpsFor(guild.id, now)
      .some((help) => help.accountId === member.accountId && sameWork(help.work, work) && help.startedAt === current.startedAt)
    if (asked) return c.json({ error: 'Tu as déjà demandé de l’aide pour ce travail.' }, 409)
    // Sa Maison de la guilde lui vaut des aides de plus.
    const hall = guildHallHelps(game.levels.guildHall)
    const id = guilds.addHelp(guild.id, member.accountId, work, current.startedAt, current.endsAt, now, hall)
    return c.json({ id, now }, 201)
  })

  app.post('/api/guild/helps/:id', signedIn, (c) => {
    const now = clock()
    const mine = myGuild(c, now)
    if (mine instanceof Response) return mine
    const { member, guild } = mine
    const help = guilds.findHelp(idParam(c.req.param('id')) ?? 0)
    if (!help || help.guildId !== guild.id) return c.json({ error: 'Cette demande d’aide n’existe plus.' }, 404)
    const problem = giveHelp(help, member.accountId, maxHelps(guild.techs, help.hallHelps), now)
    if (problem) return c.json({ error: problem }, 409)
    return c.json({ now })
  })

  /** Aider toutes les demandes qu'on peut encore aider, d'un coup. */
  app.post('/api/guild/help-all', signedIn, (c) => {
    const now = clock()
    const mine = myGuild(c, now)
    if (mine instanceof Response) return mine
    const { member, guild } = mine
    let helped = 0
    for (const help of guilds.helpsFor(guild.id, now)) {
      const max = maxHelps(guild.techs, help.hallHelps)
      if (help.accountId === member.accountId || help.helpers.includes(member.accountId) || help.helpers.length >= max) continue
      if (giveHelp(help, member.accountId, max, now) === null) helped++
    }
    return c.json({ helped, now })
  })

  // --- Le trésor et les recherches de guilde ---

  app.post('/api/guild/treasury', signedIn, async (c) => {
    const body = await readJson(c)
    const now = clock()
    const mine = myGuild(c, now)
    if (mine instanceof Response) return mine
    const { member, guild } = mine
    const gift = parseGift(field(body, 'resources'))
    if (!gift) return c.json({ error: 'Ce don n’est pas valable.' }, 400)
    const saved = store.loadGame(member.accountId)
    if (!saved) return c.json({ error: 'Choisis d’abord ta race.' }, 409)
    const game = advance(saved, now)
    const check = checkGift(game, gift)
    if (!check.ok) return c.json({ error: `${check.reason}.` }, 409)
    const next = giveResources(game, gift, now)
    store.saveGame(member.accountId, next, now)
    guilds.saveGuild({ ...guild, treasury: addResources(guild.treasury, gift) }, guildNameKey(guild.name))
    guilds.addDonated(member.accountId, giftTotal(gift))
    return c.json({ game: next, now })
  })

  app.post('/api/guild/research', signedIn, async (c) => {
    const body = await readJson(c)
    const now = clock()
    const mine = myGuild(c, now)
    if (mine instanceof Response) return mine
    const { member, guild } = mine
    if (!can(member.rank, 'research')) {
      return c.json({ error: 'Seuls les Sénéchaux et le Suzerain lancent les recherches de guilde.' }, 403)
    }
    const tech = field(body, 'tech')
    if (!isGuildTech(tech)) return c.json({ error: 'Cette recherche n’existe pas.' }, 400)
    const problem = checkGuildResearch(guild.techs, guild.research, guild.treasury, tech)
    if (problem) return c.json({ error: problem }, 409)
    const level = (guild.techs[tech] ?? 0) + 1
    const research = { tech, level, startedAt: now, endsAt: now + guildTechDuration(level) }
    guilds.saveGuild({ ...guild, treasury: addResources(guild.treasury, guildTechCost(level), -1), research }, guildNameKey(guild.name))
    // Chaque cité de la guilde saura, dès maintenant, à quelle heure ce niveau comptera pour elle.
    const link = guildLink({ ...guild.techs, [tech]: level }, store.holy.placesOf(guild.id))
    for (const other of guilds.members(guild.id)) {
      updateGame(other.accountId, now, (state) => scheduleGuild(state, research.endsAt, link))
    }
    guilds.addMessage(guild.id, null, `${member.name} lance la recherche ${getGuildTech(tech).name}, niveau ${level}.`, now)
    return c.json({ now }, 201)
  })

  // --- Le territoire : le fort, les tours, et la téléportation des cités ---

  app.post('/api/guild/structures', signedIn, async (c) => {
    const body = await readJson(c)
    const now = clock()
    const mine = myGuild(c, now)
    if (mine instanceof Response) return mine
    const { member, guild } = mine
    if (!can(member.rank, 'build')) return c.json({ error: 'Seuls les Sénéchaux et le Suzerain bâtissent le territoire.' }, 403)
    const kind = field(body, 'kind')
    const place = pointField(body, MAP_SIZE)
    if (!isStructureKind(kind) || !place) return c.json({ error: 'Ce bâtiment n’est pas valable.' }, 400)
    // On ne bâtit que sur une terre qu'on a explorée.
    const game = store.loadGame(member.accountId)
    const seen = game ? checkExplored(game, place, now) : { ok: false as const, reason: 'Choisis d’abord ta race' }
    if (!seen.ok) return c.json({ error: `${seen.reason}.` }, 409)
    const def = getStructure(kind)
    // Les bâtiments des autres guildes dont le territoire pourrait toucher celui-ci.
    const others = guilds.structuresNear(place, def.radius + MAX_STRUCTURE_RADIUS).filter((other) => other.guild !== guild.id)
    const problem = checkStructure(kind, place, guilds.structuresOf(guild.id), others, guild.treasury, now)
    if (problem) return c.json({ error: problem }, 409)
    guilds.saveGuild({ ...guild, treasury: addResources(guild.treasury, def.cost, -1) }, guildNameKey(guild.name))
    const id = guilds.addStructure(guild.id, kind, place, now, now + def.buildSeconds * 1000)
    guilds.addMessage(guild.id, null, `${member.name} met en chantier : ${def.name}.`, now)
    return c.json({ id, now }, 201)
  })

  app.delete('/api/guild/structures/:id', signedIn, (c) => {
    const now = clock()
    const mine = myGuild(c, now)
    if (mine instanceof Response) return mine
    const { member, guild } = mine
    if (!can(member.rank, 'build')) return c.json({ error: 'Seuls les Sénéchaux et le Suzerain démolissent le territoire.' }, 403)
    const structure = guilds.findStructure(idParam(c.req.param('id')) ?? 0)
    if (!structure || structure.guild !== guild.id) return c.json({ error: 'Ce bâtiment n’existe plus.' }, 404)
    // Sans son fort, le territoire tombe tout entier ; les garnisons des bâtiments démolis rentrent.
    if (structure.kind === 'fort') {
      garrisons.releaseStructures(guild.id, now)
      guilds.deleteStructuresOf(guild.id)
    } else {
      garrisons.releasePost(`structure:${structure.id}`, now)
      guilds.deleteStructure(structure.id)
    }
    const fallen = structure.kind === 'fort' ? 'le fort, et tout le territoire avec lui' : 'une tour'
    guilds.addMessage(guild.id, null, `${member.name} démolit ${fallen}.`, now)
    return c.json({ now })
  })

  app.post('/api/guild/teleport', signedIn, async (c) => {
    const body = await readJson(c)
    const now = clock()
    const mine = myGuild(c, now)
    if (mine instanceof Response) return mine
    const { member, guild } = mine
    const target = pointField(body, MAP_SIZE)
    if (!target) return c.json({ error: 'Cet endroit n’est pas sur la carte.' }, 400)
    const saved = store.loadGame(member.accountId)
    if (!saved) return c.json({ error: 'Choisis d’abord ta race.' }, 409)
    const game = advance(saved, now)
    const check = checkTeleport(game)
    if (!check.ok) return c.json({ error: `${check.reason}.` }, 409)
    const own = guilds.structuresOf(guild.id)
    if (!own.some((structure) => standing(structure, now))) {
      return c.json({ error: 'Le territoire de la guilde n’est pas encore bâti.' }, 409)
    }
    // La place libre du territoire la plus proche de l'endroit choisi (la sienne compte comme prise).
    const taken = store.takenPlaces()
    taken.add(placeKey(game.city))
    const place = territoryPlace(target, own, taken, now)
    if (!place) return c.json({ error: 'Il n’y a plus de place libre sur le territoire de la guilde.' }, 409)
    const next = teleportCity(game, place, now)
    store.saveGame(member.accountId, next, now)
    guilds.addMessage(guild.id, null, `${member.name} installe sa cité sur le territoire de la guilde.`, now)
    return c.json({ game: next, now })
  })
}
