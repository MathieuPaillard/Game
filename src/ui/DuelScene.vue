<script setup lang="ts">
// La scène d'une rencontre, dans la fiche de l'armée : tes troupes face à celles de l'autre joueur, ce qu'il en reste à
// chaque manche, et ce qu'elle vient de raconter. (BattleScene, contre des monstres, connaît en plus leur vie exacte.)
import { computed } from 'vue'
import { MORALE_MAX, UNIT_IDS } from '../game/config'
import { soloDragon, duelOf, getHeroDef, getUnit, type FieldArmy } from '../game/rules'
import { inWordsOf } from '../game/peoples'
import { plural, playerName } from '../game/words'
import { useRace, useSpeech } from './speech'
import UnitFigure from './UnitFigure.vue'
import { duelView, type DuelSide } from './duels'
import { formatShort } from './format'

const props = defineProps<{ army: FieldArmy; now: number }>()

const say = useSpeech()
const race = useRace()

const duel = computed(() => duelOf(props.army))
const view = computed(() => duelView(props.army, props.now))

/** Le peuple de l'autre joueur : ses troupes ont leurs noms et leurs images à elles. */
const foeRace = computed(() => duel.value?.foeRace ?? 'humans')
const rowsOf = (side: DuelSide, mine: boolean) =>
  UNIT_IDS.filter((id) => side.sent[id] > 0).map((id) => ({
    id,
    name: mine ? say(getUnit(id).name) : inWordsOf(foeRace.value, getUnit(id).name),
    count: side.left[id],
    of: side.sent[id],
    lost: side.fallen[id] ?? 0,
  }))
const sides = computed(() => {
  if (!duel.value || !view.value) return []
  const { ours, theirs } = view.value
  return [
    {
      key: 'ours',
      name: soloDragon(props.army) ? 'Ton dragon' : 'Ton armée',
      race: race(),
      rows: rowsOf(ours, true),
      hero: props.army.hero,
      dragon: props.army.dragon,
    },
    {
      key: 'theirs',
      name: playerName(duel.value.foe),
      race: foeRace.value,
      rows: rowsOf(theirs, false),
      hero: duel.value.foes.hero,
      dragon: duel.value.foes.dragon,
    },
  ]
})
const morale = computed(() => (view.value?.last?.morale ?? MORALE_MAX) / MORALE_MAX)

const events = computed(() => {
  const last = view.value?.last
  if (!last) return []
  const active = props.army.hero === null ? null : getHeroDef(props.army.hero).active
  const list: { key: string; text: string; kind: string }[] = []
  if (last.skill && active) list.push({ key: 'skill', text: `${active.icon} ${active.name} !`, kind: 'skill' })
  if (last.crits) list.push({ key: 'crits', text: `💥 ${plural(last.crits, 'critique')}`, kind: 'crit' })
  if (last.evaded) list.push({ key: 'evaded', text: `💨 ${plural(last.evaded, 'esquivé')}`, kind: 'dodge' })
  if (last.breath) list.push({ key: 'breath', text: '🔥 Cône de flammes', kind: 'crit' })
  if (last.healed) list.push({ key: 'healed', text: `✚ +${formatShort(last.healed)} soignés`, kind: 'heal' })
  if (last.poisoned) list.push({ key: 'poison', text: `☠️ −${formatShort(last.poisoned)} poison`, kind: 'poison' })
  if (last.heroFell) list.push({ key: 'fell', text: '🤕 Ton héros tombe', kind: 'poison' })
  if (last.dragonFell) list.push({ key: 'dragon', text: '🐉 Ton dragon tombe', kind: 'poison' })
  if (last.fled) list.push({ key: 'fled', text: '🏳️ Ils fuient !', kind: 'skill' })
  return list
})
</script>

<template>
  <section v-if="view" class="scene" aria-label="La bataille, manche par manche">
    <div class="sides">
      <template v-for="side in sides" :key="side.key">
        <div v-if="side.key === 'theirs'" class="versus" aria-hidden="true">
          <span :key="`versus-${view.round}`" class="versus-mark">⚔️</span>
          <span class="versus-round">{{ view.round + 1 }}</span>
        </div>
        <div class="side-col" :class="side.key">
          <p class="side-name">{{ side.name }}</p>
          <p v-if="side.hero || side.dragon" class="row-head">
            <span v-if="side.hero">{{ getHeroDef(side.hero).icon }} {{ getHeroDef(side.hero).name }}</span>
            <span v-if="side.dragon">🐉<span class="sr-only"> avec le dragon</span></span>
          </p>
          <ul class="rows">
            <li v-for="row in side.rows" :key="row.id" class="unit-row" :class="{ down: row.count === 0 }">
              <UnitFigure :id="row.id" :race="side.race" class="row-icon unit-picture" :blow="row.count > 0 ? view.round : 0" />
              <div class="row-body">
                <p class="row-head">
                  <span class="row-name">{{ row.name }}</span>
                  <span class="row-count">{{ row.count }}/{{ row.of }}</span>
                </p>
                <span class="bar" :class="{ foe: side.key === 'theirs' }">
                  <span class="fill" :style="{ width: `${(row.count / row.of) * 100}%` }"></span>
                </span>
              </div>
              <span v-if="row.lost" :key="`lost-${view.round}`" class="row-lost">−{{ formatShort(row.lost) }}</span>
            </li>
          </ul>
          <p v-if="side.key === 'ours'" class="morale" :aria-label="`Moral : ${Math.round(morale * 100)} sur 100`">
            Moral <span class="bar morale-bar"><span class="fill" :style="{ width: `${morale * 100}%` }"></span></span>
          </p>
        </div>
      </template>
    </div>

    <ul v-if="events.length" :key="`events-${view.round}`" class="events" aria-live="polite">
      <li v-for="(event, i) in events" :key="event.key" class="event" :class="event.kind" :style="{ animationDelay: `${i * 0.08}s` }">
        {{ event.text }}
      </li>
    </ul>
  </section>
</template>

<style scoped src="./battleScene.css"></style>
