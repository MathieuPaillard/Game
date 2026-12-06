// Une nouvelle armée qui se compose dans la cité, avant de partir : ses troupes (toutes, au départ), un héros libre à
// sa tête et le dragon. TargetCard (un camp, une bande, un gisement, des gardiens) et ArmySender (une cité, un poste)
// la composent de la même façon, et NewArmyPicks la montre.

import { computed, reactive, ref } from 'vue'
import { UNIT_IDS, type Army, type HeroId, type UnitId } from '../game/config'
import { armySize, checkDragon, dragonLevel, getHeroDef, heroArmy, heroResting, type GameState } from '../game/rules'
import { restingMana, tired } from './mana'
import { heroWords } from './stats'

/** Un héros fait pour récolter : ses compétences aident à la récolte. */
function gathers(id: HeroId): boolean {
  return getHeroDef(id).skills.some((skill) => skill.effect.kind === 'gatherSpeed' || skill.effect.kind === 'load')
}

/**
 * La nouvelle armée d'une fiche (`props` : la partie et l'heure). Par défaut, toutes les troupes de la cité partent,
 * menées par un héros libre (un récolteur pour une récolte, `gathering` ; un combattant sinon), avec le dragon pour un
 * combat, s'il est dans son aire et en forme.
 */
export function useNewArmy(props: { state: GameState; now: number }, gathering = false) {
  const freeHeroes = computed(() =>
    props.state.heroes
      .filter((recruited) => !heroArmy(props.state, recruited.id))
      .map((recruited) => ({
        id: recruited.id,
        level: recruited.level,
        def: getHeroDef(recruited.id),
        words: heroWords(getHeroDef(recruited.id)),
        // Blessé : il commande, sans se battre en personne, jusqu'à ce qu'il soit remis.
        rest: recruited.restUntil !== null && heroResting(props.state, recruited.id, props.now) ? recruited.restUntil - props.now : null,
      })),
  )
  const hero = ref<HeroId | null>((freeHeroes.value.find((h) => gathers(h.id) === gathering) ?? freeHeroes.value[0])?.id ?? null)
  const chosenHero = computed(() => freeHeroes.value.find((h) => h.id === hero.value) ?? null)
  const selection = reactive<Army>({ ...props.state.troops })
  // Le dragon, s'il est né.
  const dragon = computed(() => {
    if (props.state.dragon?.stage !== 'grown') return null
    const check = checkDragon(props.state)
    return { level: dragonLevel(props.state), ok: check.ok, reason: check.ok ? null : check.reason }
  })
  const withDragon = ref(!gathering && checkDragon(props.state).ok)
  const takeDragon = computed(() => withDragon.value && dragon.value?.ok === true)
  const available = computed(() => UNIT_IDS.filter((id) => props.state.troops[id] > 0))
  /** Les troupes choisies. */
  const sentCount = computed(() => armySize({ ...selection }))
  // Ses lanceurs de sorts qui n'ont pas retrouvé tout leur mana.
  const sentMana = computed(() => tired(restingMana({ ...selection }, props.state.garrisonMana, props.now)))

  // Les gestes du formulaire (NewArmyPicks) : le héros à sa tête (ou aucun), le dragon, le nombre d'une troupe.
  function chooseHero(id: HeroId | null) {
    hero.value = id
  }
  function toggleDragon() {
    withDragon.value = !withDragon.value
  }
  function setCount(unit: UnitId, count: number) {
    selection[unit] = count
  }

  return reactive({
    gathering,
    freeHeroes,
    hero,
    chosenHero,
    selection,
    dragon,
    withDragon,
    takeDragon,
    available,
    sentCount,
    sentMana,
    chooseHero,
    toggleDragon,
    setCount,
  })
}

export type NewArmy = ReturnType<typeof useNewArmy>
