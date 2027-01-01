<script setup lang="ts">
import { MONSTER_PICTURES } from './monsterPictures'
import UnitFigure from './UnitFigure.vue'
import { unitPicture } from './unitPictures'
import { computed, ref, watch } from 'vue'
import { MORALE_MAX, RAGE_MAX, UNIT_IDS, type MonsterId, type UnitId } from '../game/config'
import {
  allySurvivors,
  fighterOf,
  foeSurvivors,
  getHeroDef,
  getMonster,
  getUnit,
  type AllyFighter,
  type Battle,
  type FoeFighter,
} from '../game/rules'
import { plural } from '../game/words'
import { foeName } from './battleLog'
import { formatShort } from './format'
import { fightFx } from './melee'

// La scène d'une bataille, dans le panneau : tes troupes face à leur cible, groupe par groupe, avec ce
// qui leur reste de vie ; ton héros (sa vie, sa rage) et le dragon ; le moral des deux camps ; et ce que
// vient de raconter la manche. À chaque manche, les pertes de chaque groupe s'envolent au-dessus de lui.
const props = defineProps<{ battle: Battle; ally: AllyFighter }>()

const target = computed(() => fighterOf(props.battle, props.ally.target) as FoeFighter | undefined)

interface Row {
  key: string
  /** Son image. */
  picture: string
  /** Le côté de l'image d'un monstre, en rem. */
  size?: number
  name: string
  count: number
  of: number
  ratio: number
}

// Tes groupes : chaque troupe envoyée, et ce qu'il en reste.
const ours = computed<(Row & { id: UnitId })[]>(() => {
  const survivors = allySurvivors(props.ally).troops
  return UNIT_IDS.filter((id) => props.ally.sent[id] > 0).map((id) => {
    const unit = getUnit(id)
    const full = props.ally.sent[id] * unit.health * props.ally.healthFactor
    return {
      id,
      key: `ally:${id}`,
      picture: unitPicture(id),
      name: unit.name,
      count: survivors[id],
      of: props.ally.sent[id],
      ratio: full > 0 ? props.ally.health[id] / full : 0,
    }
  })
})
const hero = computed(() => {
  const fighting = props.ally.hero
  if (!fighting) return null
  const def = getHeroDef(fighting.id)
  return {
    icon: def.icon,
    name: def.name,
    ratio: fighting.start > 0 ? fighting.health / fighting.start : 0,
    rage: Math.min(1, fighting.rage / RAGE_MAX),
    ready: fighting.rage >= RAGE_MAX && fighting.health > 0,
    skill: def.active,
  }
})
const dragon = computed(() =>
  props.ally.dragon ? { ratio: props.ally.dragon.start > 0 ? props.ally.dragon.health / props.ally.dragon.start : 0 } : null,
)
// En face : les monstres de sa cible.
const theirs = computed<Row[]>(() => {
  const foe = target.value
  if (!foe) return []
  const left = foeSurvivors(foe)
  return (Object.keys(foe.enemies) as MonsterId[])
    .filter((id) => (foe.enemies[id] ?? 0) > 0)
    .map((id) => {
      const monster = getMonster(id)
      const full = (foe.enemies[id] ?? 0) * monster.health
      return {
        key: `foe:${id}`,
        picture: MONSTER_PICTURES[id].picture.href,
        // Un gros monstre est plus grand qu'un gobelin, comme sur la carte.
        size: MONSTER_PICTURES[id].size / 38,
        name: monster.name,
        count: left[id] ?? 0,
        of: foe.enemies[id] ?? 0,
        ratio: full > 0 ? (foe.health[id] ?? 0) / full : 0,
      }
    })
})

const theirFx = computed(() => (target.value ? fightFx(props.battle, target.value) : null))
const morale = computed(() => ({
  ours: props.ally.army === null ? null : props.ally.morale / MORALE_MAX,
  theirs: target.value ? target.value.morale / MORALE_MAX : null,
}))

// Ce que chaque groupe vient de perdre : on garde sa vie de la manche d'avant.
const previous = new Map<string, number>()
const losses = ref(new Map<string, number>())
watch(
  () => props.battle.round,
  () => {
    const now = new Map<string, number>()
    for (const id of UNIT_IDS) if (props.ally.sent[id] > 0) now.set(`ally:${id}`, props.ally.health[id])
    const foe = target.value
    if (foe) for (const id of Object.keys(foe.health) as MonsterId[]) now.set(`foe:${id}`, foe.health[id] ?? 0)
    const lost = new Map<string, number>()
    for (const [key, health] of now) {
      const before = previous.get(key)
      if (before !== undefined && before - health >= 1) lost.set(key, before - health)
    }
    previous.clear()
    for (const [key, health] of now) previous.set(key, health)
    losses.value = lost
  },
  { immediate: true },
)

// Le récit de la dernière manche, en quelques étiquettes.
const events = computed(() => {
  if (props.battle.round === 0) return []
  const last = props.ally.rounds[props.ally.rounds.length - 1]
  const list: { key: string; text: string; kind: string }[] = []
  if (last?.skill && hero.value) list.push({ key: 'skill', text: `${hero.value.skill.icon} ${hero.value.skill.name} !`, kind: 'skill' })
  if (last?.crits) list.push({ key: 'crits', text: `💥 ${plural(last.crits, 'critique')}`, kind: 'crit' })
  if (last?.evaded) list.push({ key: 'evaded', text: `💨 ${plural(last.evaded, 'esquivé')}`, kind: 'dodge' })
  if (last?.breath) list.push({ key: 'breath', text: `🔥 Cône : ${plural(last.breath.foes, 'touché')}`, kind: 'crit' })
  if (last?.riposte) list.push({ key: 'riposte', text: `⚔️ Riposte contre ${last.riposte}`, kind: 'riposte' })
  if (last?.front)
    list.push({ key: 'front', text: `🛡️ Au front : ${formatShort(last.front.engaged)} / ${formatShort(last.front.melee)}`, kind: 'front' })
  if (last?.healed) list.push({ key: 'healed', text: `✚ +${formatShort(last.healed)} soignés`, kind: 'heal' })
  if (last?.poisoned) list.push({ key: 'poison', text: `☠️ −${formatShort(last.poisoned)} poison`, kind: 'poison' })
  if (theirFx.value?.stunned) list.push({ key: 'stun', text: '💫 Étourdis', kind: 'skill' })
  if (theirFx.value?.regen) list.push({ key: 'regen', text: `♻️ +${formatShort(theirFx.value.regen)}`, kind: 'regen' })
  if (last?.heroFell) list.push({ key: 'fell', text: '🤕 Ton héros tombe', kind: 'poison' })
  if (last?.fled) list.push({ key: 'fled', text: '🏳️ Ils fuient !', kind: 'skill' })
  return list
})

const percent = (ratio: number) => `${Math.max(0, Math.min(1, ratio)) * 100}%`
</script>

<template>
  <section class="scene" aria-label="La bataille, manche par manche">
    <div class="sides">
      <!-- Ton camp -->
      <div class="side-col ours">
        <p class="side-name">{{ ally.army === null ? 'Ta cité' : 'Ton armée' }}</p>
        <ul class="rows">
          <li v-if="hero" class="unit-row hero-row">
            <span class="row-icon" aria-hidden="true">{{ hero.icon }}</span>
            <div class="row-body">
              <p class="row-head">
                <span class="row-name">{{ hero.name }}</span>
              </p>
              <span class="bar" role="img" :aria-label="`Vie : ${Math.round(hero.ratio * 100)} %`">
                <span class="fill" :style="{ width: percent(hero.ratio) }"></span>
              </span>
              <span class="bar rage" :class="{ ready: hero.ready }" role="img" :aria-label="`Rage : ${Math.round(hero.rage * 100)} %`">
                <span class="fill" :style="{ width: percent(hero.rage) }"></span>
              </span>
            </div>
          </li>
          <li v-for="row in ours" :key="row.key" class="unit-row" :class="{ down: row.count === 0 }">
            <UnitFigure :id="row.id" class="row-icon unit-picture" :blow="row.count > 0 && target ? battle.round : 0" />
            <div class="row-body">
              <p class="row-head">
                <span class="row-name">{{ row.name }}</span>
                <span class="row-count">{{ row.count }}/{{ row.of }}</span>
              </p>
              <span class="bar"><span class="fill" :style="{ width: percent(row.ratio) }"></span></span>
            </div>
            <span v-if="losses.get(row.key)" :key="`lost-${battle.round}`" class="row-lost">
              −{{ formatShort(losses.get(row.key)!) }}
            </span>
          </li>
          <li v-if="dragon" class="unit-row">
            <span class="row-icon" aria-hidden="true">🐉</span>
            <div class="row-body">
              <p class="row-head"><span class="row-name">Le dragon</span></p>
              <span class="bar"><span class="fill" :style="{ width: percent(dragon.ratio) }"></span></span>
            </div>
          </li>
        </ul>
        <p v-if="morale.ours !== null" class="morale" :aria-label="`Moral : ${Math.round(morale.ours * 100)} sur 100`">
          Moral <span class="bar morale-bar"><span class="fill" :style="{ width: percent(morale.ours) }"></span></span>
        </p>
      </div>

      <div class="versus" aria-hidden="true">
        <span :key="`versus-${battle.round}`" class="versus-mark">⚔️</span>
        <span class="versus-round">{{ battle.round + 1 }}</span>
      </div>

      <!-- En face -->
      <div v-if="target" class="side-col theirs">
        <p class="side-name">
          {{ foeName(target.foe) }}<span v-if="theirFx?.stunned" class="state" title="Étourdi"> 💫</span
          ><span v-if="theirFx?.burned" class="state" title="Brûlé"> 🔥</span
          ><span v-if="theirFx?.chilled" class="state" title="Gelé"> ❄️</span>
        </p>
        <ul class="rows">
          <li v-for="row in theirs" :key="row.key" class="unit-row" :class="{ down: row.count === 0 }">
            <span class="row-icon monster-picture"><img :src="row.picture" alt="" :style="{ width: `${row.size}rem` }" /></span>
            <div class="row-body">
              <p class="row-head">
                <span class="row-name">{{ row.name }}</span>
                <span class="row-count">{{ row.count }}/{{ row.of }}</span>
              </p>
              <span class="bar foe"><span class="fill" :style="{ width: percent(row.ratio) }"></span></span>
            </div>
            <span v-if="losses.get(row.key)" :key="`lost-${battle.round}`" class="row-lost">
              −{{ formatShort(losses.get(row.key)!) }}
            </span>
          </li>
        </ul>
        <p v-if="morale.theirs !== null" class="morale" :aria-label="`Moral des monstres : ${Math.round(morale.theirs * 100)} sur 100`">
          Moral <span class="bar morale-bar foe"><span class="fill" :style="{ width: percent(morale.theirs) }"></span></span>
        </p>
      </div>
      <p v-else class="side-col muted">En attente d’une place autour d’un adversaire.</p>
    </div>

    <ul v-if="events.length" :key="`events-${battle.round}`" class="events" aria-live="polite">
      <li v-for="(event, i) in events" :key="event.key" class="event" :class="event.kind" :style="{ animationDelay: `${i * 0.08}s` }">
        {{ event.text }}
      </li>
    </ul>
  </section>
</template>

<style scoped>
.scene {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.6rem;
  border: 1px solid var(--seam);
  border-radius: var(--radius);
  background: linear-gradient(180deg, var(--stone-raised), var(--stone));
}

.sides {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 0.4rem;
  align-items: start;
}

.side-col {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.side-name {
  font-weight: 700;
  font-size: 0.85rem;
  color: var(--parchment);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.theirs .side-name {
  color: var(--ember);
}

.rows {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.unit-row {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.3rem;
}

.unit-row.down {
  opacity: 0.45;
}

.row-icon {
  flex: none;
  width: 1.3rem;
  font-size: 1rem;
  text-align: center;
}

/* Le haut du cadre, vide pour un fantassin, passe sur la ligne du dessus : le texte ne s'écarte pas. */
.unit-picture {
  width: 2.95rem;
  height: 3.75rem;
  margin: -0.95rem -0.1rem -0.1rem -0.4rem;
}

/* Les pieds des monstres sont à la même hauteur ; les plus gros débordent un peu. */
.monster-picture {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  width: 2.6rem;
  height: 2.6rem;
  margin-left: -0.3rem;
}

.monster-picture img {
  flex: none;
}

.row-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.row-head {
  display: flex;
  gap: 0.25rem;
  font-size: 0.75rem;
  line-height: 1.1;
}

.row-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-count {
  flex: none;
  margin-left: auto;
  color: var(--faded);
  font-variant-numeric: tabular-nums;
}

.bar {
  display: block;
  height: 5px;
  border-radius: 3px;
  background: var(--night);
  overflow: hidden;
}

.bar .fill {
  display: block;
  height: 100%;
  background: var(--gilt);
  transition: width 0.8s ease-out;
}

.bar.foe .fill {
  background: var(--ember);
}

.bar.rage .fill {
  background: #e06a3a;
}

.bar.rage.ready .fill {
  background: var(--gilt);
  animation: rage-ready 0.8s ease-in-out infinite alternate;
}

@keyframes rage-ready {
  to {
    opacity: 0.55;
  }
}

.morale {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.75rem;
  color: var(--faded);
}

.morale-bar {
  flex: 1;
}

.morale-bar .fill {
  background: var(--mana);
}

.morale-bar.foe .fill {
  background: var(--faded);
}

.row-lost {
  position: absolute;
  right: 0;
  top: -0.95rem;
  font-weight: 700;
  font-size: 0.75rem;
  color: var(--ember);
  text-shadow: 0 0 3px var(--night);
  pointer-events: none;
  animation: lost-up 1.6s ease-out forwards;
}

.theirs .row-lost {
  color: var(--parchment);
}

@keyframes lost-up {
  0% {
    opacity: 0;
    transform: translateY(4px);
  }
  15%,
  70% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translateY(-14px);
  }
}

.versus {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  padding-top: 1.2rem;
}

.versus-mark {
  font-size: 1.3rem;
  animation: bump 0.5s ease-out;
}

.versus-round {
  min-width: 1.4rem;
  padding: 0.05rem 0.3rem;
  border-radius: 999px;
  background: var(--night);
  color: var(--gilt);
  font-size: 0.75rem;
  font-weight: 700;
  text-align: center;
}

.events {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}

.event {
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  border: 1px solid var(--seam);
  background: var(--night);
  font-size: 0.75rem;
  font-weight: 700;
  animation: event-in 0.45s ease-out both;
}

.event.skill {
  border-color: var(--gilt);
  color: var(--gilt);
}

.event.crit {
  color: var(--gilt);
}

.event.dodge {
  color: var(--mana);
}

.event.heal {
  color: var(--heal);
}

.event.poison {
  color: var(--poison);
}

.event.regen {
  color: var(--regen);
}

@keyframes event-in {
  from {
    opacity: 0;
    transform: translateY(6px) scale(0.9);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.state {
  font-size: 0.8rem;
}
</style>
