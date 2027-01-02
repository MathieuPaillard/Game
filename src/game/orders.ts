// Les ordres du joueur : chacun fait d'abord passer le temps jusqu'à maintenant (advance), vérifie qu'il est possible
// (check…), puis s'applique.

import { checkRest, checkSupplies, NO_SUPPLIES, pitchCamp } from './camping.ts'
import {
  DRAGON_HATCH_COST,
  DRAGON_HATCH_SECONDS,
  UNIT_IDS,
  type Army,
  type AttributeId,
  type BuildingId,
  type Family,
  type GearPiece,
  type HeroId,
  type Point,
  type Resources,
  type SlotId,
  type SpellEffect,
  type SpellId,
  type TechId,
  type UnitId,
} from './config.ts'
import type { Dragon, FieldArmy, GameState, Target } from './state.ts'
import { getArmy, getBuilding, getTech, getUnit, SECOND, soloDragon, updateArmy } from './basics.ts'
import {
  addResources,
  checkCast,
  checkClaim,
  checkGift,
  checkResearch,
  checkTraining,
  checkUpgrade,
  feastedDuration,
  getQuest,
  getSpell,
  hastenTrainings,
  hastenWorks,
  researchCost,
  researchDuration,
  trainingCost,
  trainingDuration,
  upgradeCost,
  upgradeDuration,
} from './city.ts'
import { checkHealing, fillBeds, putToBed, speedCare } from './hospital.ts'
import {
  checkAttribute,
  checkEquip,
  checkHatch,
  checkRecruit,
  checkSalvage,
  checkTalent,
  checkUnequip,
  getHero,
  getHeroDef,
  getItemKind,
  noAttributes,
  salvageValue,
  talentRank,
  updateHero,
} from './heroes.ts'
import type { ConditionId } from './state.ts'
import { beginRepair, checkRepair, finishRepairs } from './damage.ts'
import { checkCraft, gearCost, gearDuration } from './forge.ts'
import { checkArrange } from './layout.ts'
import { nextStep } from './armies.ts'
import { afterLeave, armyBattle, leave, switchTarget, targetRef } from './melee.ts'
import {
  checkDismiss,
  checkFinish,
  checkMarch,
  checkOrder,
  checkPlan,
  checkTeleport,
  relocateCity,
  sproutNode,
  wakeSpawns,
} from './world.ts'
import {
  armyPosition,
  checkPostMarch,
  checkPostOrder,
  checkWarMarch,
  checkWarOrder,
  leaving,
  newPosting,
  newWar,
  type PostOrder,
  type WarOrder,
} from './wars.ts'
import { checkConvoy } from './convoys.ts'
import { checkRally, newRally, type RallyOrder } from './rallies.ts'
import { withdraw } from './duels.ts'
import { checkScout, checkSpy, copyScoutTarget, scoutLeaves, type SpyOrder } from './scouts.ts'
import { advance, settle } from './time.ts'

// --- Déplacer la cité ---

/** La cité se téléporte à cette place : elle y prend sa nouvelle place (relocateCity), et use une pierre de passage. */
export function teleportCity(state: GameState, place: Point, now: number): GameState {
  const current = advance(state, now)
  const check = checkTeleport(current)
  if (!check.ok) throw new Error(check.reason)
  return { ...relocateCity(current, place), travelStones: current.travelStones - 1 }
}

// --- Constructions ---

/** Lance l'amélioration d'un bâtiment : retire son coût et ouvre le chantier. */
export function startUpgrade(state: GameState, buildingId: BuildingId, now: number): GameState {
  const current = advance(state, now)
  const check = checkUpgrade(current, buildingId)
  if (!check.ok) throw new Error(check.reason)

  const building = getBuilding(buildingId)
  const targetLevel = current.levels[buildingId] + 1
  return {
    ...current,
    resources: addResources(current.resources, upgradeCost(building, targetLevel), -1),
    constructions: [
      ...current.constructions,
      { building: buildingId, targetLevel, startedAt: now, endsAt: now + upgradeDuration(current, building, targetLevel) },
    ],
  }
}

/** Répare un bâtiment, la garnison, ou tout ce qui est abîmé : retire le prix, et la réparation commence. */
export function startRepair(state: GameState, target: ConditionId | 'all', now: number): GameState {
  const current = advance(state, now)
  const check = checkRepair(current, target)
  if (!check.ok) throw new Error(check.reason)
  return beginRepair(current, target)
}

// --- Le plan de la cité ---

/** Pose un bâtiment à cette place de la cité, construit ou non. */
export function arrangeBuilding(state: GameState, id: BuildingId, at: Point, now: number): GameState {
  const current = advance(state, now)
  const check = checkArrange(current, id, at)
  if (!check.ok) throw new Error(check.reason)
  return { ...current, plots: { ...current.plots, [id]: { x: at.x, y: at.y } } }
}

/** Remet chaque bâtiment à sa place de départ. */
export function resetPlots(state: GameState, now: number): GameState {
  return { ...advance(state, now), plots: {} }
}

// --- Recherches ---

/** Lance une recherche : retire son coût, le nouveau niveau s'applique à la fin. */
export function startResearch(state: GameState, techId: TechId, now: number): GameState {
  const current = advance(state, now)
  const check = checkResearch(current, techId)
  if (!check.ok) throw new Error(check.reason)

  const tech = getTech(techId)
  const targetLevel = current.techs[techId] + 1
  return {
    ...current,
    resources: addResources(current.resources, researchCost(tech, targetLevel), -1),
    research: { tech: techId, targetLevel, startedAt: now, endsAt: now + researchDuration(tech, targetLevel) },
  }
}

// --- La Forge ---

/** La Forge se met à l'ouvrage : retire le coût de la pièce, toute la famille en profite à la fin. */
export function startCrafting(state: GameState, family: Family, piece: GearPiece, now: number): GameState {
  const current = advance(state, now)
  const check = checkCraft(current, family, piece)
  if (!check.ok) throw new Error(check.reason)
  const targetLevel = current.gear[family][piece] + 1
  return {
    ...current,
    resources: addResources(current.resources, gearCost(piece, targetLevel), -1),
    crafting: { family, piece, targetLevel, startedAt: now, endsAt: now + gearDuration(targetLevel) },
  }
}

// --- Entraînement des troupes ---

/** Lance un entraînement : retire son coût, les troupes arrivent à la fin. */
export function startTraining(state: GameState, unitId: UnitId, count: number, now: number): GameState {
  const current = advance(state, now)
  const check = checkTraining(current, unitId, count)
  if (!check.ok) throw new Error(check.reason)

  const unit = getUnit(unitId)
  return {
    ...current,
    resources: addResources(current.resources, trainingCost(unit, count), -1),
    trainings: [
      ...current.trainings,
      { unit: unitId, count, startedAt: now, endsAt: now + feastedDuration(current, trainingDuration(current, unit, count), now) },
    ],
  }
}

// --- L'hôpital ---

/** Des blessés choisis par le joueur entrent dans des lits libres : leur guérison coûte une part de leur entraînement, et ils rejoignent la garnison à la fin. */
export function startHealing(state: GameState, troops: Army, now: number): GameState {
  const current = advance(state, now)
  const check = checkHealing(current, troops)
  if (!check.ok) throw new Error(check.reason)
  return putToBed(current, troops, now)
}

/** Règle les soins automatiques : allumés, ils remplissent aussitôt les lits libres, sans toucher à la réserve. */
export function setAutoHealing(state: GameState, on: boolean, reserve: number, now: number): GameState {
  return fillBeds({ ...advance(state, now), autoHealing: { on, reserve } }, now)
}

// --- Les sorts de la Tour des mages ---

/** Lance un sort : il coûte du mana, et agit tout de suite, pour sa durée. */
export function castSpell(state: GameState, spellId: SpellId, now: number): GameState {
  const current = advance(state, now)
  const check = checkCast(current, spellId)
  if (!check.ok) throw new Error(check.reason)
  const spell = getSpell(spellId)
  const endsAt = now + spell.durationSeconds * SECOND
  const cast: GameState = {
    ...current,
    resources: addResources(current.resources, spell.cost, -1),
    spells: spell.durationSeconds > 0 ? [...current.spells, { spell: spellId, endsAt }] : current.spells,
    stats: { ...current.stats, spellsCast: current.stats.spellsCast + 1 },
    // Un sort qui se recharge ne pourra être relancé qu'un moment après sa fin.
    spellsReadyAt: spell.rechargeSeconds
      ? { ...current.spellsReadyAt, [spellId]: endsAt + spell.rechargeSeconds * SECOND }
      : current.spellsReadyAt,
  }
  return castEffect(cast, spell.effect, now)
}

/** Ce qu'un sort change dès qu'on le lance. (Le reste se lit dans `state.spells`, tant qu'il agit.) */
function castEffect(state: GameState, effect: SpellEffect, now: number): GameState {
  switch (effect.kind) {
    case 'works':
      // Les chantiers que la corvée achève se terminent aussitôt.
      return settle(hastenWorks(state, effect, now), now)
    case 'training':
      return hastenTrainings(state, now)
    case 'node':
      return sproutNode(state, effect)
    default:
      return state
  }
}

// --- Les objectifs ---

/** Reçoit la récompense de l'objectif atteint : l'objectif suivant devient l'objectif du moment. */
export function claimQuest(state: GameState, questId: string, now: number): GameState {
  const current = advance(state, now)
  const check = checkClaim(current, questId)
  if (!check.ok) throw new Error(check.reason)
  const quest = getQuest(questId)
  // Un œuf de dragon : il attend dans la cité qu'on le couve.
  const egg: Dragon | null =
    quest.gift === 'dragonEgg' && current.dragon === null
      ? { stage: 'egg', hatchAt: null, xp: 0, restUntil: null, nature: null }
      : current.dragon
  return {
    ...current,
    resources: addResources(current.resources, quest.reward),
    travelStones: current.travelStones + (quest.stones ?? 0),
    quests: [...current.quests, questId],
    // L'objectif suivant apparaît : ses compteurs partent d'ici.
    questFrom: { ...current.stats, campsDefeated: { ...current.stats.campsDefeated }, placeVictories: { ...current.stats.placeVictories } },
    dragon: egg,
  }
}

// --- La guilde : les dons au trésor ---

/** Donne ces ressources de la cité, à l'heure `now` (la partie avance d'abord jusque-là). */
export function giveResources(state: GameState, gift: Partial<Resources>, now: number): GameState {
  const current = advance(state, now)
  if (!checkGift(current, gift).ok) return current
  return { ...current, resources: addResources(current.resources, gift, -1) }
}

/** La cité envoie un convoi à un membre de sa guilde : ces ressources quittent ses réserves. */
export function sendConvoy(state: GameState, sent: Partial<Resources>, now: number): GameState {
  const current = advance(state, now)
  if (!checkConvoy(current, sent).ok) return current
  return { ...current, resources: addResources(current.resources, sent, -1) }
}

// --- Le dragon : faire éclore son œuf ---

/** On couve l'œuf dans l'Aire du dragon : il éclora dans DRAGON_HATCH_SECONDS. */
export function hatchEgg(state: GameState, now: number): GameState {
  const current = advance(state, now)
  const check = checkHatch(current)
  if (!check.ok) throw new Error(check.reason)
  return {
    ...current,
    resources: addResources(current.resources, DRAGON_HATCH_COST, -1),
    dragon: { stage: 'hatching', hatchAt: now + DRAGON_HATCH_SECONDS * SECOND, xp: 0, restUntil: null, nature: null },
  }
}

// --- Les héros : leurs attributs ---

/** Place un point d'attribut : il compte aussitôt (pour la prochaine bataille du héros). */
export function raiseAttribute(state: GameState, heroId: HeroId, attribute: AttributeId, now: number): GameState {
  const current = advance(state, now)
  const check = checkAttribute(current, heroId, attribute)
  if (!check.ok) throw new Error(check.reason)
  const hero = getHero(current, heroId)!
  return updateHero(current, { ...hero, attributes: { ...hero.attributes, [attribute]: hero.attributes[attribute] + 1 } })
}

// --- Les héros : l'équipement, le recrutement et les talents ---

/** Un héros prend un objet du coffre ; celui qu'il portait au même emplacement y retourne. */
export function equipItem(state: GameState, itemId: number, heroId: HeroId, now: number): GameState {
  const current = advance(state, now)
  const check = checkEquip(current, itemId, heroId)
  if (!check.ok) throw new Error(check.reason)
  const item = current.items.find((candidate) => candidate.id === itemId)!
  const slot = getItemKind(item.kind).slot
  const hero = getHero(current, heroId)!
  const previous = hero.equipment[slot]
  const items = [...current.items.filter((candidate) => candidate.id !== itemId), ...(previous ? [previous] : [])]
  return updateHero({ ...current, items }, { ...hero, equipment: { ...hero.equipment, [slot]: item } })
}

/** Un héros rend un objet au coffre (même plein : rien ne se perd). */
export function unequipItem(state: GameState, heroId: HeroId, slot: SlotId, now: number): GameState {
  const current = advance(state, now)
  const check = checkUnequip(current, heroId, slot)
  if (!check.ok) throw new Error(check.reason)
  const hero = getHero(current, heroId)!
  const { [slot]: item, ...equipment } = hero.equipment
  return updateHero({ ...current, items: [...current.items, item!] }, { ...hero, equipment })
}

/** Fond un objet du coffre : il disparaît, et son or rejoint les réserves. */
export function salvageItem(state: GameState, itemId: number, now: number): GameState {
  const current = advance(state, now)
  const check = checkSalvage(current, itemId)
  if (!check.ok) throw new Error(check.reason)
  const item = current.items.find((candidate) => candidate.id === itemId)!
  return {
    ...current,
    items: current.items.filter((candidate) => candidate.id !== itemId),
    resources: addResources(current.resources, salvageValue(item)),
  }
}

/** Recrute un héros : il arrive au niveau 1, avec un point de talent à placer. */
export function recruitHero(state: GameState, heroId: HeroId, now: number): GameState {
  const current = advance(state, now)
  const check = checkRecruit(current, heroId)
  if (!check.ok) throw new Error(check.reason)
  return {
    ...current,
    resources: addResources(current.resources, getHeroDef(heroId).cost, -1),
    heroes: [
      ...current.heroes,
      {
        id: heroId,
        level: 1,
        xp: 0,
        talents: {},
        attributes: noAttributes(),
        restUntil: null,
        equipment: {},
        formation: null,
        trophies: [],
      },
    ],
  }
}

/** Place un point de talent : le talent gagne un rang, et son effet compte aussitôt. */
export function learnTalent(state: GameState, heroId: HeroId, talentId: string, now: number): GameState {
  const current = advance(state, now)
  const check = checkTalent(current, heroId, talentId)
  if (!check.ok) throw new Error(check.reason)
  const hero = getHero(current, heroId)!
  return updateHero(current, { ...hero, talents: { ...hero.talents, [talentId]: talentRank(hero, talentId) + 1 } })
}

// --- Les armées : les envoyer, leur donner des ordres ; le mode d'essai ---

/** Une armée sort de la cité, avec un premier ordre : aller quelque part, attaquer ou récolter. Un héros peut la mener. */
export function startMarch(
  state: GameState,
  target: Target,
  troops: Army,
  now: number,
  hero: HeroId | null = null,
  dragon = false,
  supplies = NO_SUPPLIES,
): GameState {
  const current = advance(state, now)
  const check = checkMarch(current, target, troops, hero, dragon)
  if (!check.ok) throw new Error(check.reason)
  const packed = checkSupplies(current, troops, supplies)
  if (!packed.ok) throw new Error(packed.reason)
  // L'armée peut s'éloigner : bandes, gisements et camps viendront aussi autour d'elle.
  return wakeSpawns(leaving(current, troops, hero, dragon, now, { order: { ...target } }, supplies), now)
}

/**
 * Un nouvel ordre pour une armée dehors. Si elle se bat, elle se tourne vers un autre adversaire de sa
 * mêlée, ou bat en retraite pour partir ailleurs. Son plan de marche est oublié (sauf si elle reste dans la mêlée).
 */
export function orderArmy(state: GameState, armyId: number, target: Target, now: number): GameState {
  const advanced = advance(state, now)
  const check = checkOrder(advanced, armyId, target)
  if (!check.ok) throw new Error(check.reason)

  // Aux prises avec l'armée d'un autre joueur : elle bat en retraite à la fin de la manche, puis part vers ce but.
  if (getArmy(advanced, armyId)?.duel) return withdraw(advanced, armyId, target, now)

  // En marche sur une autre cité, elle renonce à son attaque (le serveur l'oublie) et part d'où elle est ; en garnison
  // (ou en chemin), elle quitte son poste ; dans un ralliement, elle le quitte.
  const marching = getArmy(advanced, armyId)
  const current =
    marching?.war || marching?.post || marching?.rally
      ? wakeSpawns(updateArmy(advanced, { ...marching, war: null, post: null, rally: null, position: armyPosition(marching, now) }), now)
      : advanced
  const fighting = armyBattle(current, armyId)
  const foe = fighting?.battle.foes.find((f) => f.ref === targetRef(target))
  if (fighting && foe) return switchTarget(current, fighting.battle, fighting.ally, foe, now)
  const next = fighting
    ? afterLeave(leave(current, fighting.battle.id, fighting.ally.ref, now, 'retreat'), fighting.battle.id, armyId, now)
    : current
  const army = getArmy(next, armyId)
  if (!army) return next
  return updateArmy(next, { ...army, order: { ...target }, plan: [], status: 'marching', rest: null, outrun: null })
}

/**
 * Le plan de marche d'une armée dehors : ces étapes suivront son ordre en cours, l'une après l'autre (elles remplacent
 * son ancien plan ; aucune étape : elle n'en a plus). Une armée qui attend, ou qui rentrait, part aussitôt pour la première.
 */
export function setPlan(state: GameState, armyId: number, steps: Target[], now: number): GameState {
  const current = advance(state, now)
  const check = checkPlan(current, armyId, steps)
  if (!check.ok) throw new Error(check.reason)
  const army: FieldArmy = { ...getArmy(current, armyId)!, plan: steps.map((step) => ({ ...step })), outrun: null }
  // Au campement, elle finit d'abord de soigner ses blessés.
  if (army.rest) return updateArmy(current, army)
  if (steps.length === 0 || (army.order && army.order.type !== 'city')) return updateArmy(current, army)
  // En pleine bataille, elle partira une fois le combat fini.
  const next = nextStep(current, army)
  return updateArmy(current, army.status === 'fighting' ? { ...next, status: 'fighting' } : next)
}

/** Active ou coupe le mode d'essai. (Le serveur refuse cet ordre : il ne sert qu'aux parties sans compte.) */
export function setTrial(state: GameState, on: boolean, now: number): GameState {
  return { ...advance(state, now), trial: on }
}

/**
 * Le mode d'essai, pour tester sans attendre : les chantiers, la recherche, la Forge, les entraînements, les
 * soins, les réparations et l'éclosion en cours se terminent tout de suite, comme si leur heure était venue. Les sorts,
 * les marches et les batailles, eux, suivent leur cours.
 */
export function finishNow(state: GameState, now: number): GameState {
  const current = advance(state, now)
  const check = checkFinish(current)
  if (!check.ok) throw new Error(check.reason)
  const dragon = current.dragon
  return settle(
    {
      // (Avec les soins automatiques, ceux qui attendent guérissent aussi, tant que les réserves suffisent.)
      ...speedCare(current, now, Infinity),
      constructions: current.constructions.map((works) => ({ ...works, endsAt: now })),
      trainings: current.trainings.map((training) => ({ ...training, endsAt: now })),
      research: current.research && { ...current.research, endsAt: now },
      crafting: current.crafting && { ...current.crafting, endsAt: now },
      conditions: finishRepairs(current),
      dragon: dragon?.stage === 'hatching' ? { ...dragon, hatchAt: now } : dragon,
    },
    now,
  )
}

// --- Les attaques entre joueurs, et les garnisons ---

/**
 * Une nouvelle armée sort de la cité pour marcher sur la cité d'un autre joueur, ou sur le poste d'une autre guilde
 * (le serveur a noté l'attaque : `order`). Attaquer met fin au répit de sa propre cité, s'il durait encore.
 */
export function startWar(
  state: GameState,
  order: WarOrder,
  troops: Army,
  now: number,
  hero: HeroId | null = null,
  dragon = false,
  supplies = NO_SUPPLIES,
): GameState {
  const current = advance(state, now)
  const check = checkWarMarch(current, order.place, troops, hero, dragon)
  if (!check.ok) throw new Error(check.reason)
  const packed = checkSupplies(current, troops, supplies)
  if (!packed.ok) throw new Error(packed.reason)
  const war = newWar(current, order, current.city, hero, now, soloDragon({ troops, dragon }))
  return { ...leaving(current, troops, hero, dragon, now, { war }, supplies), shieldUntil: 0 }
}

/** Une armée déjà dehors marche sur la cité d'un autre joueur (ou un poste), d'où elle est : elle cesse de récolter, ou quitte sa garnison. */
export function sendToWar(state: GameState, armyId: number, order: WarOrder, now: number): GameState {
  const current = advance(state, now)
  const check = checkWarOrder(current, armyId, order.place)
  if (!check.ok) throw new Error(check.reason)
  const army = getArmy(current, armyId)!
  const from = armyPosition(army, now)
  const war = newWar(current, order, from, army.hero, now, soloDragon(army))
  return {
    ...updateArmy(current, { ...army, position: from, order: null, plan: [], status: 'marching', rest: null, post: null, war }),
    shieldUntil: 0,
  }
}

/** Une nouvelle armée sort de la cité pour tenir garnison à un poste de sa guilde (le serveur a vérifié le poste). */
export function startPosting(
  state: GameState,
  order: PostOrder,
  troops: Army,
  now: number,
  hero: HeroId | null = null,
  dragon = false,
  supplies = NO_SUPPLIES,
): GameState {
  const current = advance(state, now)
  const check = checkPostMarch(current, order.place, troops, hero, dragon)
  if (!check.ok) throw new Error(check.reason)
  const packed = checkSupplies(current, troops, supplies)
  if (!packed.ok) throw new Error(packed.reason)
  return leaving(current, troops, hero, dragon, now, { post: newPosting(current, order, current.city, hero, now) }, supplies)
}

/** Une armée déjà dehors va tenir garnison à un poste de sa guilde, d'où elle est (elle quitte son ancien poste). */
export function sendToPost(state: GameState, armyId: number, order: PostOrder, now: number): GameState {
  const current = advance(state, now)
  const check = checkPostOrder(current, armyId, order)
  if (!check.ok) throw new Error(check.reason)
  const army = getArmy(current, armyId)!
  const from = armyPosition(army, now)
  const post = newPosting(current, order, from, army.hero, now)
  return updateArmy(current, { ...army, position: from, order: null, plan: [], status: 'marching', post })
}

/** Une nouvelle armée sort de la cité pour rejoindre un ralliement de sa guilde (le serveur l'a noté : `order`). */
export function startRally(
  state: GameState,
  order: RallyOrder,
  troops: Army,
  now: number,
  hero: HeroId | null,
  dragon = false,
  supplies = NO_SUPPLIES,
): GameState {
  const current = advance(state, now)
  const check = checkRally(current, order, troops, hero, dragon, now)
  if (!check.ok) throw new Error(check.reason)
  const packed = checkSupplies(current, troops, supplies)
  if (!packed.ok) throw new Error(packed.reason)
  const next = leaving(current, troops, hero, dragon, now, { rally: newRally(current, order, hero, now) }, supplies)
  // Qui part attaquer un autre joueur n'est plus à l'abri lui-même.
  return order.target.type === 'player' ? { ...next, shieldUntil: 0 } : next
}

/** L'armée monte son campement là où elle est, pour soigner ses blessés. */
export function restArmy(state: GameState, armyId: number, now: number): GameState {
  const current = advance(state, now)
  const check = checkRest(current, armyId)
  if (!check.ok) throw new Error(check.reason)
  return pitchCamp(current, armyId, now)
}

// --- Les éclaireurs ---

/** Un éclaireur part explorer cet endroit. */
export function sendScout(state: GameState, place: Point, now: number): GameState {
  const current = advance(state, now)
  const check = checkScout(current, place)
  if (!check.ok) throw new Error(check.reason)
  return scoutLeaves(current, { type: 'point' }, null, place, now)
}

/** Un éclaireur part espionner la cité d'un autre joueur, ou le poste d'une autre guilde (le serveur a noté l'espionnage). */
export function startSpying(state: GameState, order: SpyOrder, now: number): GameState {
  const current = advance(state, now)
  const check = checkSpy(current, order.place)
  if (!check.ok) throw new Error(check.reason)
  return scoutLeaves(current, copyScoutTarget(order.target), order.id, order.place, now)
}

// --- Renvoi de troupes ---

/** Renvoie des troupes chez elles : elles quittent l'armée et ne coûtent plus d'entretien. */
export function dismissTroops(state: GameState, troops: Army, now: number): GameState {
  const current = advance(state, now)
  const check = checkDismiss(current, troops)
  if (!check.ok) throw new Error(check.reason)

  const home = { ...current.troops }
  for (const id of UNIT_IDS) home[id] -= troops[id]
  return { ...current, troops: home }
}
