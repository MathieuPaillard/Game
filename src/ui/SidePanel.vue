<script setup lang="ts">
// Le panneau qui s'ouvre à côté de la carte (ou sous elle, quand l'écran est tenu en hauteur) :
// il montre ce qu'on vient de toucher, et ce qu'on peut en faire. Son en-tête dit ce qu'il montre : le nom de ce
// qu'on a touché (et son niveau, et son rôle quand son nom ne le dit pas) quand on le donne, sinon sa sorte (« Bâtiment », « Rapports »…).
defineProps<{ label: string; title?: string; badge?: string; role?: string }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <aside class="panel" :aria-label="title ?? label">
    <header class="panel-head">
      <h2 v-if="title" class="panel-title">
        <span class="panel-name">{{ title }}</span>
        <span v-if="badge" class="panel-badge">{{ badge }}</span>
        <span v-if="role" class="panel-role">{{ role }}</span>
      </h2>
      <p v-else class="eyebrow">{{ label }}</p>
      <button class="panel-close" type="button" aria-label="Fermer le panneau" @click="emit('close')">✕</button>
    </header>
    <div class="panel-body">
      <slot />
    </div>
  </aside>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--night);
  /* Les listes de plaques s'adaptent à la largeur du panneau, pas à celle de l'écran. */
  container: panel / inline-size;
}

.panel-head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.35rem 0.5rem 0.35rem 0.9rem;
  padding-right: max(0.5rem, env(safe-area-inset-right, 0px));
  background: var(--stone-raised);
  border-bottom: 1px solid var(--seam);
}

.panel-title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 0.55rem;
  min-width: 0;
}

.panel-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font: 700 1.35rem/1.15 var(--font-display);
}

.panel-badge {
  flex: none;
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--faded);
}

.panel-role {
  flex-basis: 100%;
  font: 400 0.9rem/1.2 var(--font-body);
  color: var(--faded);
}

.panel-close {
  flex: none;
  width: var(--touch);
  height: var(--touch);
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--parchment);
  font: 700 1.1rem/1 var(--font-body);
  cursor: pointer;
}

.panel-close:hover {
  background: var(--seam);
}

.panel-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  /* Les textes cachés aux yeux (.visually-hidden) restent dans le panneau : sinon, ils allongent l'écran de jeu, qui peut se décaler. */
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding: 0.9rem;
  padding-right: max(0.9rem, env(safe-area-inset-right, 0px));
}

/* La première plaque du panneau est la fiche de ce qu'on a touché : pas besoin de l'encadrer encore. */
.panel-body > :deep(.plaque:first-child) {
  padding: 0;
  background: none;
  border: 0;
}
</style>
