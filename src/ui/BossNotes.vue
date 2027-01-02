<script setup lang="ts">
// Le carnet des boss : ceux qu'on a découverts en explorant, le dernier vu d'abord. Ceux qu'on n'a pas trouvés n'y sont pas,
// et rien ne dit combien il y en a.
import { computed } from 'vue'
import { BOSS_PARTS } from '../game/config'
import { regionAt } from '../game/geography'
import { bossOf, distance, getBandKind, knowsBoss, type GameState } from '../game/rules'
import { attributesText, formatAgo, formatAmount } from './format'
import { MONSTER_PICTURES } from './monsterPictures'

const props = defineProps<{ state: GameState; now: number }>()
const emit = defineEmits<{ show: [band: number] }>()

const notes = computed(() =>
  props.state.bossNotes.map((note) => ({
    ...note,
    boss: bossOf(note.kind)!,
    name: getBandKind(note.kind).name,
    picture: MONSTER_PICTURES[note.kind].picture.href,
    region: regionAt(note.place).region.name,
    away: distance(note.place, props.state.city),
    known: knowsBoss(props.state, note.kind),
    here: !note.gone && props.state.bands.some((band) => band.id === note.id),
  })),
)
</script>

<template>
  <p v-if="notes.length === 0" class="muted">
    Ton carnet est vide. On raconte que de grosses créatures rôdent dans le royaume… Envoie tes armées et tes éclaireurs sous la brume pour
    les trouver.
  </p>
  <ol v-else class="notes">
    <li v-for="note in notes" :key="note.id" class="note" :class="{ gone: note.gone }">
      <img :src="note.picture" alt="" width="84" height="84" />
      <div class="text">
        <p>
          <strong>{{ note.name }}</strong> <span class="muted">· niveau {{ note.boss.level }}</span>
        </p>
        <p v-if="note.gone" class="muted">N’est plus là : vaincu. Un autre rôde peut-être ailleurs.</p>
        <template v-else>
          <p>Dernière trace {{ formatAgo(now - note.seenAt) }} : {{ note.region }}, à {{ formatAmount(note.away) }} pas de ta cité.</p>
          <p v-if="note.by" class="muted">🤝 Aperçu par {{ note.by }}, de ta guilde.</p>
          <p v-if="note.life !== null">
            ❤️ <strong>{{ Math.round((note.life / BOSS_PARTS) * 100) }} %</strong> de vie ce jour-là
          </p>
          <p v-else class="muted">❤️ Vie inconnue : il faut qu’un éclaireur aille l’étudier.</p>
        </template>
        <p v-if="note.known" class="muted">
          {{ note.boss.power.icon }} {{ note.boss.power.name }} · trophée {{ note.boss.trophy.icon }} {{ note.boss.trophy.name }} ({{
            attributesText(note.boss.trophy.attributes)
          }})
        </p>
        <button v-if="note.here" class="btn" type="button" @click="emit('show', note.id)">🗺️ Voir sur la carte</button>
      </div>
    </li>
  </ol>
</template>

<style scoped>
.notes {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.note {
  display: flex;
  gap: 0.75rem;
  padding: 0.75rem;
  background: var(--stone);
  border: 1px solid var(--seam);
  border-left: 4px solid var(--ember);
  border-radius: var(--radius);
  font-variant-numeric: tabular-nums;
}

.note img {
  flex: none;
  object-fit: contain;
}

.note.gone {
  border-left-color: var(--seam);
}

.note.gone img {
  filter: grayscale(1);
  opacity: 0.6;
}

.text {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.text .btn {
  align-self: flex-start;
  margin-top: 0.25rem;
}
</style>
