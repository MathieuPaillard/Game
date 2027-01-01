<script setup lang="ts">
import { useSpeech } from './speech'

const say = useSpeech()
// Les messages du serveur : une connexion perdue, ou un ordre refusé.
defineProps<{ notice: string | null; offline: boolean }>()
const emit = defineEmits<{ dismiss: [] }>()
</script>

<template>
  <p v-if="offline" class="notice" role="status">
    <span>
      <strong>Connexion perdue.</strong> Le serveur ne répond pas : le jeu réessaie tout seul. En attendant, tes ordres ne peuvent pas
      partir, et le dernier ne lui est peut-être pas parvenu.
    </span>
  </p>
  <p v-if="notice" class="notice" role="alert">
    <span>{{ say(notice) }}</span>
    <button class="btn-quiet" type="button" @click="emit('dismiss')">Fermer</button>
  </p>
</template>

<style scoped>
.notice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.25rem 1rem;
  padding: 0.8rem 1rem;
  background: var(--stone);
  border: 1px solid var(--ember);
  border-radius: var(--radius);
}

.notice strong {
  color: var(--ember);
}
</style>
