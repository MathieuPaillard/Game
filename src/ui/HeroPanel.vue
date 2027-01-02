<script setup lang="ts">
import { computed, ref } from 'vue'
import { CHEST_MAX, RARITIES, type AttributeId, type HeroId, type RaceId, type SlotId } from '../game/config'
import { heroesOf, salvageValue, type GameState } from '../game/rules'
import HeroCard from './HeroCard.vue'
import ItemLine from './ItemLine.vue'
import { formatAmount } from './format'

const props = defineProps<{ state: GameState; now: number }>()
const emit = defineEmits<{
  recruit: [hero: HeroId]
  learn: [hero: HeroId, talent: string]
  raise: [hero: HeroId, attribute: AttributeId]
  equip: [hero: HeroId, item: number]
  unequip: [hero: HeroId, slot: SlotId]
  salvage: [item: number]
}>()

const PEOPLES: Record<RaceId, string> = { humans: 'des Humains', elves: 'des Elfes', dwarves: 'des Nains', orcs: 'des Orcs' }
const ofPeople = computed(() => PEOPLES[props.state.race ?? 'humans'])

// Le coffre : les plus rares d'abord, puis les plus hauts niveaux.
const rank = (rarity: string) => RARITIES.findIndex((def) => def.id === rarity)
const chest = computed(() =>
  [...props.state.items]
    .sort((a, b) => rank(b.rarity) - rank(a.rarity) || b.level - a.level || a.id - b.id)
    .map((item) => ({ item, gold: salvageValue(item).gold ?? 0, precious: rank(item.rarity) >= rank('epic') })),
)
// Fondre un objet épique ou légendaire demande un second toucher.
const confirming = ref<number | null>(null)
function salvage(item: number, precious: boolean) {
  if (precious && confirming.value !== item) {
    confirming.value = item
    return
  }
  confirming.value = null
  emit('salvage', item)
}
</script>

<template>
  <section class="heroes" aria-labelledby="heroes-title">
    <h2 id="heroes-title" class="section-title">Héros {{ ofPeople }}</h2>
    <p class="muted">
      Un héros mène une armée : tu le choisis au moment d’envoyer tes troupes, en touchant une cible aux alentours. Il se bat en personne,
      au milieu de ses troupes, et lance sa compétence active quand sa rage est pleine. Il gagne de l’expérience pour chaque monstre vaincu,
      et ses niveaux lui donnent des points à placer. Plus il grandit, plus il peut mener de troupes, et il retient la composition de sa
      dernière sortie. Il ne meurt jamais : s’il tombe, ou si son armée tombe, il se repose un moment à la cité.
    </p>
    <div class="grid">
      <HeroCard
        v-for="hero in heroesOf(state)"
        :key="hero.id"
        :hero="hero"
        :state="state"
        :now="now"
        @recruit="emit('recruit', hero.id)"
        @learn="(talent) => emit('learn', hero.id, talent)"
        @raise="(attribute) => emit('raise', hero.id, attribute)"
        @equip="(item) => emit('equip', hero.id, item)"
        @unequip="(slot) => emit('unequip', hero.id, slot)"
      />
    </div>

    <section class="chest" aria-labelledby="chest-title">
      <h2 id="chest-title" class="section-title">Le coffre · {{ state.items.length }} / {{ CHEST_MAX }}</h2>
      <p class="muted">
        Les monstres vaincus laissent parfois une arme, une armure ou un bijou : il attend ici qu’un héros le prenne, depuis sa fiche. Les
        camps, les chefs des grands campements et les raids du grand assaut laissent les plus beaux. Plein, le coffre fond aussitôt les
        nouveaux objets en or.
      </p>
      <ul v-if="chest.length" class="chest-items">
        <li v-for="entry in chest" :key="entry.item.id">
          <ItemLine :item="entry.item">
            <button
              class="btn btn-small"
              :class="{ 'btn-danger': confirming === entry.item.id }"
              type="button"
              @click="salvage(entry.item.id, entry.precious)"
            >
              <template v-if="confirming === entry.item.id">Vraiment ?</template>
              <template v-else>Fondre <span aria-hidden="true">🪙</span> +{{ formatAmount(entry.gold) }}</template>
            </button>
          </ItemLine>
        </li>
      </ul>
      <p v-else class="muted">Le coffre est vide pour l’instant.</p>
    </section>
  </section>
</template>

<style scoped>
.heroes {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.chest {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.chest-items {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
</style>
