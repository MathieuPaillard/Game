<script setup lang="ts">
import { computed } from 'vue'
import { ATTRIBUTES } from '../game/config'
import { getItemKind, getRarity, itemAttributes, itemName, type Item } from '../game/rules'

// Un objet en une ligne : son icône, son nom à la couleur de sa rareté, sa rareté et son niveau, et ce
// qu'il apporte. Les boutons (équiper, retirer, fondre) viennent de celui qui l'affiche.
const props = defineProps<{ item: Item }>()

const kind = computed(() => getItemKind(props.item.kind))
const rarity = computed(() => getRarity(props.item.rarity))
const name = computed(() => itemName(props.item))
/** « +6 Force, +2 Vigueur ». */
const bonus = computed(() => {
  const points = itemAttributes(props.item)
  return ATTRIBUTES.filter((attribute) => points[attribute.id] > 0)
    .map((attribute) => `+${points[attribute.id]} ${attribute.name}`)
    .join(', ')
})
</script>

<template>
  <div class="item" :class="`rarity-${item.rarity}`">
    <span class="item-icon" aria-hidden="true">{{ kind.icon }}</span>
    <div class="item-text">
      <p>
        <strong class="item-name">{{ name }}</strong>
        <span class="item-tag"> · {{ rarity.name }} · niv. {{ item.level }}</span>
      </p>
      <p class="item-bonus">{{ bonus }}</p>
    </div>
    <slot />
  </div>
</template>

<style scoped>
.item {
  --rarity: var(--rarity-common);
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.35rem 0.5rem;
  border-left: 3px solid var(--rarity);
  border-radius: 4px;
  background: color-mix(in srgb, var(--rarity) 7%, transparent);
}

.rarity-rare {
  --rarity: var(--rarity-rare);
}

.rarity-epic {
  --rarity: var(--rarity-epic);
}

.rarity-legendary {
  --rarity: var(--rarity-legendary);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--rarity) 35%, transparent);
}

.item-icon {
  flex: none;
  width: 1.6rem;
  font-size: 1.25rem;
  text-align: center;
}

.item-text {
  flex: 1;
  min-width: 0;
  font-size: 0.92rem;
}

.item-name {
  color: var(--rarity);
}

.item-tag,
.item-bonus {
  color: var(--faded);
}

.item-bonus {
  font-size: 0.85rem;
}
</style>
