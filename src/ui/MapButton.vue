<script setup lang="ts">
// Un élément d'une carte qu'on touche (un bâtiment, un camp, une armée…) : un bouton, au doigt comme au clavier (Entrée
// ou Espace). Ses classes, sa place et son texte pour les lecteurs d'écran (`aria-label`) se posent sur lui, comme sur un <g>.
const emit = defineEmits<{ press: [] }>()
</script>

<template>
  <g role="button" tabindex="0" @click.stop="emit('press')" @keydown.enter.prevent="emit('press')" @keydown.space.prevent="emit('press')">
    <slot />
  </g>
</template>
