<script setup lang="ts">
import { computed } from 'vue'
import { RACES, SPELLS, type SpellId } from '../game/config'
import { checkCast, type GameState } from '../game/rules'
import { drumsText } from './spells'
import { formatDuration } from './format'
import CostList from './CostList.vue'
import { useSpeech } from './speech'

const say = useSpeech()

// Les sorts de la Tour des mages : ceux qu'on peut lancer, ceux qui agissent, ceux à débloquer. D'abord ceux de tous, puis
// ceux du peuple du joueur (ceux des autres ne se montrent pas).
const props = defineProps<{ state: GameState; now: number }>()
const emit = defineEmits<{ cast: [spell: SpellId] }>()

function rechargeLeft(id: SpellId): number | null {
  const ready = props.state.spellsReadyAt[id]
  return ready !== undefined && ready > props.now ? ready - props.now : null
}

const spells = computed(() =>
  SPELLS.filter((spell) => !spell.race || spell.race === props.state.race).map((spell) => {
    const active = props.state.spells.find((s) => s.spell === spell.id)
    const check = checkCast(props.state, spell.id)
    return {
      spell,
      // L'écran avance d'une seconde à la fois : le temps restant ne dépasse jamais la durée du sort.
      left: active ? Math.min(spell.durationSeconds * 1000, Math.max(0, active.endsAt - props.now)) : null,
      // Un sort qui se recharge (la Brume d'oubli) : le temps avant de pouvoir le relancer.
      recharge: rechargeLeft(spell.id),
      gained: active ? drumsText(active) : '',
      ok: check.ok,
      // Pourquoi on ne peut pas le lancer, quand ce n'est pas le prix (qui se montre en rouge) : aucun chantier, par exemple.
      idle: !check.ok && !check.reason.startsWith('Il manque') ? check.reason : null,
      locked: props.state.levels.mageTower < spell.towerLevel,
      cost: spell.cost,
    }
  }),
)
const people = computed(() => RACES.find((race) => race.id === props.state.race)!.name)
// Les bienfaits de quelques dizaines de minutes, les défenses qui veillent pendant tes absences, puis les sorts de ton peuple.
const groups = computed(() => {
  const common = spells.value.filter((item) => !item.spell.race)
  return [
    { key: 'boons', icon: '', title: null, note: '', items: common.filter((item) => !item.spell.absence) },
    {
      key: 'absence',
      icon: '🌙',
      title: 'Pour tes absences',
      note: '· lance-les avant de partir : ils veillent toute la nuit',
      items: common.filter((item) => item.spell.absence),
    },
    {
      key: 'people',
      icon: '✨',
      title: `Sorts des ${people.value}`,
      note: '· aucun autre peuple ne les connaît',
      items: spells.value.filter((item) => item.spell.race),
    },
  ]
})
</script>

<template>
  <section class="plaque" aria-labelledby="spells-title">
    <h3 id="spells-title" class="plaque-name">Sorts</h3>
    <p class="muted">
      Un sort agit tout de suite, pour toute la cité ou pour toutes tes armées, pendant sa durée. Un même sort ne se lance pas deux fois à
      la fois.
    </p>
    <template v-for="group in groups" :key="group.key">
      <h4 v-if="group.title" class="group-title">
        <span aria-hidden="true">{{ group.icon }}</span> {{ group.title }}
        <span class="muted">{{ group.note }}</span>
      </h4>
      <ul class="spell-list">
        <li v-for="item in group.items" :key="item.spell.id" class="spell" :class="{ running: item.left !== null }">
          <span class="spell-icon" aria-hidden="true">{{ item.spell.icon }}</span>
          <div class="spell-text">
            <p>
              <strong>{{ item.spell.name }}</strong>
              <span class="muted">
                ·
                <span class="duration">{{
                  item.spell.durationSeconds > 0 ? formatDuration(item.spell.durationSeconds * 1000) : 'aussitôt'
                }}</span></span
              >
            </p>
            <p class="muted">{{ say(item.spell.description) }}</p>
            <p v-if="item.left !== null" class="left" role="status">Agit encore {{ formatDuration(item.left) }}{{ item.gained }}</p>
            <p v-else-if="item.locked" class="reason">{{ say('Se débloque à la Tour des mages') }} niveau {{ item.spell.towerLevel }}</p>
            <p v-else-if="item.recharge !== null" class="reason">Se recharge : de nouveau prêt dans {{ formatDuration(item.recharge) }}</p>
            <p v-else-if="item.idle" class="reason">{{ item.idle }}</p>
            <CostList v-else :cost="item.cost" :reserves="state.resources" />
          </div>
          <button
            v-if="item.left === null && !item.locked"
            class="btn cast"
            type="button"
            :disabled="!item.ok"
            :aria-label="`Lancer ${item.spell.name}`"
            @click="emit('cast', item.spell.id)"
          >
            Lancer
          </button>
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.group-title {
  margin: 0.4rem 0 0;
  font: 700 1rem/1.3 var(--font-body);
}

.spell-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.spell {
  display: flex;
  align-items: center;
  gap: 0.7rem;
}

.spell-icon {
  flex: none;
  width: 2rem;
  font-size: 1.5rem;
  text-align: center;
}

.spell-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.spell.running .spell-icon {
  filter: drop-shadow(0 0 6px var(--gilt));
}

/* « 8 h » reste sur une ligne : le « h » ne part pas seul à la ligne suivante. */
.duration {
  white-space: nowrap;
}

.left {
  color: var(--gilt);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.cast {
  flex: none;
}
</style>
