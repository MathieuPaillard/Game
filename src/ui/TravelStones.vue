<script setup lang="ts">
// Les pierres de passage que tient le joueur, avant de déplacer sa cité : « 🌀 2 pierres de passage ». S'il n'en a
// aucune, la fiche peut dire comment en gagner (le contenu de ce composant).
import { TRAVEL_STONE } from '../game/config'

defineProps<{ count: number }>()
</script>

<template>
  <p>
    {{ TRAVEL_STONE.icon }}
    <template v-if="count > 0">{{ count }} {{ (count > 1 ? TRAVEL_STONE.plural : TRAVEL_STONE.name).toLowerCase() }}</template>
    <template v-else>Aucune {{ TRAVEL_STONE.name.toLowerCase() }}<slot> pour l’instant.</slot></template>
  </p>
</template>
