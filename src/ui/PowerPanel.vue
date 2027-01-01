<script setup lang="ts">
// La puissance de la cité : son total, ce qui la compose, et la part que les autres joueurs en verront.
import { computed } from 'vue'
import { cityPower, powerDetail, totalPower, type GameState, type PowerDetail } from '../game/rules'
import { formatAmount } from './format'
import { useSpeech } from './speech'

const say = useSpeech()

const props = defineProps<{ state: GameState }>()

/** Chaque composante : son nom, et ce qui la fait grandir. */
const PARTS: { id: keyof PowerDetail; icon: string; name: string; hint: string }[] = [
  { id: 'buildings', icon: '🏰', name: 'Bâtiments', hint: 'Chaque niveau compte plus que le précédent.' },
  { id: 'research', icon: '📜', name: 'Recherches', hint: 'Chacune compte selon le niveau de l’Académie qu’elle demande.' },
  { id: 'troops', icon: '⚔️', name: 'Troupes', hint: 'Dans la cité et dehors. Les blessés comptent de nouveau une fois soignés.' },
  { id: 'gear', icon: '⚒️', name: 'Armes et armures', hint: 'Les pièces fabriquées à la Forge.' },
  { id: 'heroes', icon: '👑', name: 'Héros', hint: 'Leur niveau, leurs attributs, leurs talents et leur équipement.' },
  { id: 'dragon', icon: '🐉', name: 'Dragon', hint: 'Son niveau, une fois éclos.' },
]

const detail = computed(() => powerDetail(props.state))
const total = computed(() => totalPower(props.state))
const seen = computed(() => cityPower(props.state))
</script>

<template>
  <section class="power" aria-labelledby="power-title">
    <h2 id="power-title" class="section-title total"><span class="sr-only">Puissance : </span>⚡ {{ formatAmount(total) }}</h2>

    <ul class="rows" aria-label="Ce qui la compose">
      <li v-for="part in PARTS" :key="part.id" class="row part">
        <span class="emblem" aria-hidden="true">{{ part.icon }}</span>
        <div class="part-text">
          <p class="part-name">{{ part.name }}</p>
          <p class="muted hint">{{ say(part.hint) }}</p>
        </div>
        <strong class="points">{{ formatAmount(detail[part.id]) }}</strong>
      </li>
    </ul>

    <p class="seen">
      Les autres joueurs ne verront que la puissance de ta cité, <strong>⚡ {{ formatAmount(seen) }}</strong> : tes bâtiments et tes
      recherches. {{ say('Tes troupes, tes héros, ton dragon et ta Forge') }} n’y comptent pas : pour en savoir plus, il leur faut un
      éclaireur.
    </p>
    <p class="muted">C’est un repère de ta progression : elle ne dit pas qui gagnera un combat.</p>
  </section>
</template>

<style scoped>
.power {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.total {
  color: var(--gilt);
}

/* Une composante tient sur une ligne, même sur un téléphone étroit : son texte se replie, son nombre reste au bout. */
.part {
  flex-wrap: nowrap;
}

.part-text {
  flex: 1;
  min-width: 0;
}

.part-name {
  font-weight: 700;
  line-height: 1.2;
}

.hint {
  font-size: 0.85rem;
  line-height: 1.3;
}

.points {
  flex: none;
  font-variant-numeric: tabular-nums;
}

.seen {
  padding: 0.5rem 0.7rem;
  border-left: 3px solid var(--gilt);
  background: var(--stone-raised);
  border-radius: 4px;
}
</style>
