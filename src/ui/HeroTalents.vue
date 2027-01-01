<script setup lang="ts">
import { computed, ref } from 'vue'
import type { TalentDef } from '../game/config'
import { checkTalent, getHero, talentBarrier, talentPoints, talentRank, talentTrees, type GameState, type Hero } from '../game/rules'
import { plural } from '../game/words'
import { useSpeech } from './speech'
import { talentProgress } from './talents'

// Les trois arbres de talents d'un héros, un par onglet : la racine en haut, deux branches, et un sommet au bout de
// chacune. Toucher un talent montre ce qu'il fait ; un bouton à part (+1) y place un point, pour ne pas le faire par erreur.
const say = useSpeech()
const props = defineProps<{ hero: Hero; state: GameState }>()
const emit = defineEmits<{ learn: [talent: string] }>()

const recruited = computed(() => getHero(props.state, props.hero.id) !== undefined)
const points = computed(() => (recruited.value ? talentPoints(props.hero) : 0))
const trees = computed(() =>
  talentTrees(props.hero.id).map((tree) => ({
    ...tree,
    placed: tree.talents.reduce((sum, talent) => sum + talentRank(props.hero, talent.id), 0),
    size: tree.talents.reduce((sum, talent) => sum + talent.maxRank, 0),
  })),
)
// Son propre arbre d'abord : c'est celui qui le distingue.
const tab = ref(talentTrees(props.hero.id).length - 1)
const tree = computed(() => trees.value[tab.value])
const chosen = ref<string | null>(null)

/** La place d'un talent : son étage depuis la racine, et sa branche (la racine est au milieu, à cheval sur les deux). */
function placeOf(talent: TalentDef): { row: number; column: number | null } {
  const talents = tree.value.talents
  if (talent.after === null) return { row: 1, column: null }
  const parent = talents.find((other) => other.id === talent.after)!
  const above = placeOf(parent)
  const siblings = talents.filter((other) => other.after === parent.id)
  return { row: above.row + 1, column: above.column ?? siblings.indexOf(talent) + 1 }
}

const nodes = computed(() =>
  tree.value.talents.map((talent) => {
    const rank = talentRank(props.hero, talent.id)
    const barrier = talentBarrier(props.hero, talent)
    return { talent, rank, full: rank >= talent.maxRank, barrier, ...placeOf(talent) }
  }),
)
/** Les traits entre les talents, en centièmes de la largeur et en étages. */
const links = computed(() =>
  nodes.value.flatMap((node) => {
    const from = nodes.value.find((other) => other.talent.id === node.talent.after)
    if (!from) return []
    const x = (column: number | null) => (column === null ? 50 : column * 50 - 25)
    return [{ id: node.talent.id, x1: x(from.column), y1: from.row - 0.5, x2: x(node.column), y2: node.row - 0.5, open: from.full }]
  }),
)
/** Le talent montré en détail : celui qu'on a touché, sinon le premier où placer un point, sinon la racine. */
const shown = computed(
  () =>
    nodes.value.find((node) => node.talent.id === chosen.value) ??
    nodes.value.find((node) => !node.full && node.barrier === null) ??
    nodes.value[0],
)
const check = computed(() => checkTalent(props.state, props.hero.id, shown.value.talent.id))

function open(index: number) {
  tab.value = index
  chosen.value = null
}
function learn() {
  // Le talent reste montré : on voit son rang monter, même quand il est complet.
  chosen.value = shown.value.talent.id
  emit('learn', shown.value.talent.id)
}
</script>

<template>
  <section class="talents" aria-label="Talents">
    <h4 class="block-title">Talents</h4>
    <p v-if="points > 0" class="points">{{ plural(points, 'point') }} de talent à placer.</p>
    <div class="tabs card-tabs" role="tablist">
      <button
        v-for="(item, index) in trees"
        :key="item.id"
        type="button"
        class="tab"
        role="tab"
        :aria-selected="tab === index"
        :aria-label="`${item.name}, ${item.placed} sur ${item.size}`"
        @click="open(index)"
      >
        <span aria-hidden="true">{{ item.icon }} {{ item.placed }}/{{ item.size }}</span>
      </button>
    </div>
    <p class="tree-name">{{ tree.name }}</p>

    <div class="tree">
      <svg class="links" viewBox="0 0 100 3" preserveAspectRatio="none" aria-hidden="true">
        <line v-for="link in links" :key="link.id" :x1="link.x1" :y1="link.y1" :x2="link.x2" :y2="link.y2" :class="{ open: link.open }" />
      </svg>
      <button
        v-for="node in nodes"
        :key="node.talent.id"
        type="button"
        class="node"
        :class="{ learned: node.rank > 0, full: node.full, locked: node.barrier, chosen: node === shown }"
        :style="{ gridRow: node.row, gridColumn: node.column ?? '1 / -1' }"
        :aria-pressed="node === shown"
        :aria-label="`${node.talent.name}, rang ${node.rank} sur ${node.talent.maxRank}${node.barrier ? ', verrouillé' : ''}`"
        @click="chosen = node.talent.id"
      >
        <span class="node-icon" aria-hidden="true">{{ node.talent.icon }}</span>
        <span class="node-rank" aria-hidden="true">{{ node.barrier ? '🔒' : `${node.rank}/${node.talent.maxRank}` }}</span>
        <span class="node-name" aria-hidden="true">{{ node.talent.name }}</span>
      </button>
    </div>

    <div class="detail" aria-live="polite">
      <div class="detail-text">
        <p>
          <strong>{{ shown.talent.name }}</strong>
          <span class="muted"> · rang {{ shown.rank }} / {{ shown.talent.maxRank }}</span>
        </p>
        <p>{{ say(talentProgress(shown.talent, shown.rank)) }}.</p>
        <p v-if="recruited && !shown.full && !check.ok" class="reason">{{ check.reason }}</p>
      </div>
      <button
        v-if="recruited && check.ok"
        class="btn learn"
        type="button"
        :aria-label="`Placer un point : ${shown.talent.name}`"
        @click="learn"
      >
        +1
      </button>
    </div>
    <p v-if="shown.talent.effect.kind === 'marchSpeed'" class="muted">
      Une armée plus rapide arrive avant les autres : fais-la partir après elles pour attaquer ensemble.
    </p>
  </section>
</template>

<style scoped>
.talents {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.block-title {
  margin: 0;
  font-size: 0.8rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--faded);
}

.points {
  color: var(--gilt);
  font-weight: 700;
}

.tree-name {
  text-align: center;
  font-family: var(--font-display);
  font-size: 1.2rem;
}

.tree {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-auto-rows: 5.3rem;
  justify-items: center;
  align-items: center;
}

.links {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.links line {
  stroke: var(--seam);
  stroke-width: 3px;
  vector-effect: non-scaling-stroke;
}

.links line.open {
  stroke: var(--gilt);
}

.node {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  min-width: 6.5rem;
  max-width: 100%;
  padding: 0.25rem 0.4rem;
  border: 2px solid var(--seam);
  border-radius: var(--radius);
  background: var(--stone);
  color: var(--parchment);
  font: inherit;
  cursor: pointer;
}

.node-icon {
  font-size: 1.5rem;
  line-height: 1.2;
}

.node-name {
  font-size: 0.85rem;
  line-height: 1.1;
}

.node-rank {
  position: absolute;
  top: 0.2rem;
  right: 0.35rem;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--faded);
}

.node.learned {
  border-color: var(--gilt);
}

.node.learned .node-rank {
  color: var(--gilt);
}

.node.full {
  background: color-mix(in srgb, var(--gilt) 22%, var(--stone));
}

.node.locked {
  border-style: dashed;
  color: var(--faded);
}

.node.locked .node-icon {
  filter: grayscale(1);
  opacity: 0.6;
}

.node.chosen {
  outline: 2px solid var(--parchment);
  outline-offset: 2px;
}

/* Le détail reste visible au bas du panneau pendant qu'on parcourt l'arbre : sur un téléphone couché, l'arbre le remplit. */
.detail {
  position: sticky;
  bottom: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--seam);
  border-radius: var(--radius);
  background: var(--stone-raised);
}

.detail-text {
  flex: 1;
  min-width: 0;
  font-size: 0.95rem;
}

.learn {
  flex: none;
  min-width: 3.25rem;
}
</style>
