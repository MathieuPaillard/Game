<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { GUILD_MESSAGE_MAX } from '../game/config'
import { guildServer, type GuildMessage } from './api'
import { clockTime, useGuild } from './guild'

// La discussion de la guilde : ses derniers messages (ceux des membres, et ceux du jeu : arrivées, départs,
// recherches), et de quoi écrire. La page de la guilde, relue toutes les quelques secondes, les apporte.
const props = defineProps<{ messages: GuildMessage[] }>()
const guild = useGuild()

const text = ref('')
const sending = ref(false)
const list = ref<HTMLElement | null>(null)

/** Le fil descend jusqu'au dernier message, s'il y était déjà (pour ne pas gêner qui relit plus haut). */
async function followNewest(force = false) {
  const el = list.value
  const atBottom = !el || el.scrollHeight - el.scrollTop - el.clientHeight < 40
  await nextTick()
  if ((force || atBottom) && list.value) list.value.scrollTop = list.value.scrollHeight
}
onMounted(() => followNewest(true))
watch(
  () => props.messages.at(-1)?.id,
  () => followNewest(),
)

async function send() {
  if (!guild || sending.value || text.value.trim() === '') return
  sending.value = true
  const sent = await guild.send((token) => guildServer.say(token, text.value))
  sending.value = false
  if (sent) {
    text.value = ''
    await followNewest(true)
  }
}
</script>

<template>
  <div class="chat">
    <ol ref="list" class="messages" aria-label="Messages de la guilde" aria-live="polite">
      <li v-if="!messages.length" class="muted">Aucun message pour l’instant.</li>
      <li v-for="message in messages" :key="message.id" :class="message.author === null ? 'game-line' : 'player-line'">
        <span class="time">{{ clockTime(message.at) }}</span>
        <template v-if="message.author !== null">
          <strong class="author">{{ message.author }}</strong>
          <span class="text">{{ message.text }}</span>
        </template>
        <span v-else class="text">{{ message.text }}</span>
      </li>
    </ol>
    <form class="write" @submit.prevent="send">
      <input
        v-model="text"
        class="text-input"
        :maxlength="GUILD_MESSAGE_MAX"
        placeholder="Écris à ta guilde…"
        aria-label="Message à ta guilde"
        autocomplete="off"
      />
      <button class="btn" type="submit" :disabled="sending || text.trim() === ''">Envoyer</button>
    </form>
  </div>
</template>

<style scoped>
.chat {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.messages {
  list-style: none;
  margin: 0;
  padding: 0.6rem;
  max-height: 22rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  background: var(--night);
  border: 1px solid var(--seam);
  border-radius: var(--radius);
  overflow-wrap: anywhere;
}

.time {
  margin-right: 0.4rem;
  color: var(--faded);
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
}

.author {
  margin-right: 0.35rem;
  color: var(--gilt);
}

.game-line .text {
  color: var(--faded);
  font-style: italic;
}

.write {
  display: flex;
  gap: 0.5rem;
}

.write .text-input {
  flex: 1;
  min-width: 0;
}
</style>
