<script setup lang="ts">
import { HEROES, type AttributeId, type HeroId } from '../game/config'
import type { GameState } from '../game/rules'
import HeroCard from './HeroCard.vue'

defineProps<{ state: GameState; now: number }>()
const emit = defineEmits<{
  recruit: [hero: HeroId]
  learn: [hero: HeroId, skill: string]
  raise: [hero: HeroId, attribute: AttributeId]
}>()
</script>

<template>
  <section class="heroes" aria-labelledby="heroes-title">
    <h2 id="heroes-title" class="section-title">Héros</h2>
    <p class="muted">
      Un héros mène une armée : tu le choisis au moment d’envoyer tes troupes, en touchant une cible aux alentours. Il
      se bat en personne, au milieu de ses troupes, et lance sa compétence active quand sa rage est pleine. Il gagne
      de l’expérience pour chaque monstre vaincu, et chaque niveau lui donne un point de compétence et trois points
      d’attributs à placer. Il ne meurt jamais : s’il tombe, ou si son armée tombe, il se repose un moment à la
      cité.
    </p>
    <div class="grid">
      <HeroCard
        v-for="hero in HEROES"
        :key="hero.id"
        :hero="hero"
        :state="state"
        :now="now"
        @recruit="emit('recruit', hero.id)"
        @learn="(skill) => emit('learn', hero.id, skill)"
        @raise="(attribute) => emit('raise', hero.id, attribute)"
      />
    </div>
  </section>
</template>

<style scoped>
.heroes {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
</style>
