// Une nouvelle armée qui se compose dans la cité, avant de partir : un héros libre à sa tête, ses troupes (celles de sa
// dernière sortie, ou autant qu'il peut en mener) et le dragon. TargetCard (un camp, une bande, un gisement, des gardiens) et ArmySender (une cité, un poste)
// la composent de la même façon, et NewArmyPicks la montre.

import { computed, getCurrentScope, onScopeDispose, reactive, ref, shallowReactive, type Ref } from 'vue'
import { DRAGON_SOLO_LEVEL, UNIT_IDS, type Army, type HeroId, type UnitId } from '../game/config'
import {
  armySize,
  checkDragon,
  checkSoloDragon,
  commandLimit,
  dragonLevel,
  emptyArmy,
  fitTroops,
  fullFormation,
  getHeroDef,
  heroArmy,
  heroResting,
  lastFormation,
  NO_SUPPLIES,
  suppliesFor,
  type GameState,
} from '../game/rules'
import { agree } from '../game/words'
import { formatAmount } from './format'
import { restingMana, tired } from './mana'
import { heroWords } from './stats'

// Les formulaires ouverts : celui où l'on a choisi « dragon seul » montre son vol sur la carte (WorldMap).
const forms = shallowReactive(new Set<Ref<boolean>>())
/** S'apprête-t-on à envoyer le dragon seul ? */
export const soloPreview = computed(() => [...forms].some((solo) => solo.value))

/** Un héros fait pour récolter : les talents de son arbre aident à la récolte. */
function gathers(id: HeroId): boolean {
  return getHeroDef(id).tree.talents.some(({ effect }) => effect.kind === 'gatherSpeed' || effect.kind === 'load')
}

/**
 * La nouvelle armée d'une fiche (`props` : la partie et l'heure). Par défaut, un héros libre la mène
 * (un récolteur pour une récolte, `gathering` ; un combattant sinon), avec les troupes de sa dernière sortie, ou, s'il
 * n'en a pas, autant de troupes de la cité que son commandement le permet ; et le dragon pour un combat, s'il est dans
 * son aire et en forme. Le dragon peut aussi partir seul (`solo`), sauf là où il ne le peut jamais (`canSolo` faux : une
 * récolte, une garnison, un ralliement). Ce qui part vraiment est dans `sent`.
 */
export function useNewArmy(props: { state: GameState; now: number }, gathering = false, canSolo = !gathering) {
  const freeHeroes = computed(() =>
    props.state.heroes
      .filter((recruited) => !heroArmy(props.state, recruited.id))
      .map((recruited) => ({
        id: recruited.id,
        level: recruited.level,
        def: getHeroDef(recruited.id),
        command: commandLimit(props.state, recruited.id),
        words: heroWords(getHeroDef(recruited.id)),
        // Blessé : il commande, sans se battre en personne, jusqu'à ce qu'il soit remis.
        rest: recruited.restUntil !== null && heroResting(props.state, recruited.id, props.now) ? recruited.restUntil - props.now : null,
      })),
  )
  const hero = ref<HeroId | null>((freeHeroes.value.find((h) => gathers(h.id) === gathering) ?? freeHeroes.value[0])?.id ?? null)
  const chosenHero = computed(() => freeHeroes.value.find((h) => h.id === hero.value) ?? null)
  /** Les troupes proposées pour ce héros. */
  const proposal = (id: HeroId | null) => lastFormation(props.state, id) ?? fullFormation(props.state, id)
  const selection = reactive<Army>(proposal(hero.value))
  /** Les troupes qu'elle peut compter au plus, et la composition de la dernière sortie de son héros. */
  const limit = computed(() => commandLimit(props.state, hero.value))
  const last = computed(() => lastFormation(props.state, hero.value))
  // Le dragon, s'il est né.
  const dragon = computed(() => {
    if (props.state.dragon?.stage !== 'grown') return null
    const check = checkDragon(props.state)
    return { level: dragonLevel(props.state), ok: check.ok, reason: check.ok ? null : check.reason }
  })
  const withDragon = ref(!gathering && checkDragon(props.state).ok)
  const takeDragon = computed(() => withDragon.value && dragon.value?.ok === true)
  // Le dragon seul, sans troupes ni héros : peut-il partir ainsi, et sinon pourquoi ? (null : jamais ici, ou pas encore né.)
  const soloChoice = computed(() => {
    if (!canSolo || !dragon.value) return null
    const check = checkSoloDragon(props.state)
    if (dragon.value.level < DRAGON_SOLO_LEVEL) return { ok: false, reason: `À partir du niveau ${DRAGON_SOLO_LEVEL}` }
    return { ok: check.ok, reason: check.ok ? null : check.reason }
  })
  // Ce qu'elle emporte pour soigner ses blessés en route : rien, de quoi en relever la moitié, ou toute l'armée.
  const kit = ref(0)
  const supplies = computed(() => (kit.value === 0 ? { ...NO_SUPPLIES } : suppliesFor(props.state.race, { ...selection }, kit.value)))
  const available = computed(() => UNIT_IDS.filter((id) => props.state.troops[id] > 0))
  // (Sans troupes dans la cité, il ne reste que lui à envoyer.)
  const alone = ref(available.value.length === 0)
  const solo = computed(() => alone.value && soloChoice.value?.ok === true)
  if (getCurrentScope()) {
    forms.add(solo)
    onScopeDispose(() => forms.delete(solo))
  }
  /** Y a-t-il quelqu'un à envoyer : des troupes, ou le dragon seul ? */
  const ready = computed(() => available.value.length > 0 || soloChoice.value?.ok === true)
  /** Les troupes choisies. */
  const sentCount = computed(() => armySize({ ...selection }))
  /** Ce qui part : l'armée choisie, ou le dragon sans personne. */
  const sent = computed(() =>
    solo.value
      ? { troops: emptyArmy(), hero: null, dragon: true, supplies: { ...NO_SUPPLIES } }
      : { troops: { ...selection }, hero: hero.value, dragon: takeDragon.value, supplies: { ...supplies.value } },
  )
  /** Ce qui part, en quelques mots, à côté du bouton. */
  const summary = computed(() =>
    solo.value ? '🐉 Le dragon, seul' : `${formatAmount(sentCount.value)} ${agree(sentCount.value, 'troupe')}`,
  )
  // Ses lanceurs de sorts qui n'ont pas retrouvé tout leur mana.
  const sentMana = computed(() => tired(restingMana({ ...selection }, props.state.garrisonMana, props.now)))

  // Les gestes du formulaire (NewArmyPicks) : le héros à sa tête (ou aucun), le dragon, le nombre d'une troupe.
  // Changer de héros propose la composition du nouveau.
  function chooseHero(id: HeroId | null) {
    if (id === hero.value) return
    hero.value = id
    Object.assign(selection, proposal(id))
  }
  function takeLast() {
    if (last.value) Object.assign(selection, last.value)
  }
  function takeMost() {
    Object.assign(selection, fullFormation(props.state, hero.value))
  }
  /** Trop de troupes pour son commandement : on réduit chaque sorte dans les mêmes proportions. */
  function reduce() {
    Object.assign(selection, fitTroops({ ...selection }, limit.value))
  }
  function chooseKit(share: number) {
    kit.value = share
  }
  function toggleDragon() {
    // Il partait seul : il accompagne de nouveau l'armée.
    withDragon.value = solo.value || !withDragon.value
    alone.value = false
  }
  function toggleSolo() {
    alone.value = !solo.value
  }
  function setCount(unit: UnitId, count: number) {
    selection[unit] = count
  }

  return reactive({
    kit,
    supplies,
    gathering,
    freeHeroes,
    hero,
    chosenHero,
    selection,
    limit,
    last,
    dragon,
    withDragon,
    takeDragon,
    soloChoice,
    solo,
    ready,
    sent,
    summary,
    available,
    sentCount,
    sentMana,
    chooseHero,
    takeLast,
    takeMost,
    reduce,
    toggleDragon,
    toggleSolo,
    chooseKit,
    setCount,
  })
}

export type NewArmy = ReturnType<typeof useNewArmy>
