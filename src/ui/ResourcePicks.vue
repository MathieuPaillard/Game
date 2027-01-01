<script setup lang="ts">
import { RESOURCES, RESOURCE_IDS, type ResourceId, type Resources } from '../game/config'
import { formatAmount } from './format'

// Choisir des ressources à donner, dans ce que la cité possède : au trésor de la guilde, ou à un membre.
defineProps<{ resources: Resources }>()
const picked = defineModel<Record<ResourceId, number>>({ required: true })

function pick(id: ResourceId, event: Event) {
  const amount = Math.floor(Number((event.target as HTMLInputElement).value))
  picked.value = { ...picked.value, [id]: amount > 0 ? amount : 0 }
}
</script>

<template>
  <label v-for="id in RESOURCE_IDS" :key="id" class="field">
    <span>
      <span aria-hidden="true">{{ RESOURCES[id].icon }}</span> {{ RESOURCES[id].name }}
      <span class="muted">(tu as {{ formatAmount(Math.floor(resources[id])) }})</span>
    </span>
    <input
      :value="picked[id]"
      type="number"
      min="0"
      :max="Math.floor(resources[id])"
      step="1"
      inputmode="numeric"
      @input="pick(id, $event)"
    />
  </label>
</template>
