<script setup lang="ts">
// Un fort ou une tour d'une guilde, sur la carte : sa guilde, son chantier ou la terre qu'il tient, et sa garnison.
// Pour les membres de sa guilde : y tenir garnison (une armée y marche, et le défend), y installer sa cité (une pierre
// de passage), et pour ses Sénéchaux et son Suzerain, le démolir. Pour les autres : l'espionner, et l'attaquer (le
// fort, une fois toutes ses tours abattues). Le serveur joue la bataille à l'arrivée de l'armée.
import { computed, ref } from 'vue'
import type { ArmyRequest, GarrisonRequest, SpyRequest, WarRequest } from '../game/actions'
import {
  FORT_HITS,
  FORT_HIT_GAP_SECONDS,
  FORT_REPAIR_SECONDS,
  GARRISON_MAX_ARMIES,
  TRAVEL_STONE,
  type Army,
  type HeroId,
} from '../game/config'
import { can } from '../game/guilds'
import {
  armySize,
  checkPostMarch,
  checkPostOrder,
  checkTeleport,
  checkWarMarch,
  checkWarOrder,
  inGarrison,
  samePost,
  type Check,
  type GameState,
  type Post,
  type PostOrder,
} from '../game/rules'
import { fortHits, fortSheltered, getStructure, inTerritory, standing } from '../game/territory'
import { plural } from '../game/words'
import { guildServer, type MapStructure } from './api'
import ArmySender from './ArmySender.vue'
import SpySection from './SpySection.vue'
import { formatAmount, formatClock, formatDuration } from './format'
import { useGuild } from './guild'

const props = defineProps<{
  state: GameState
  now: number
  structure: MapStructure
  /** Les bâtiments des guildes alentour : les tours qui abritent un fort. */
  structures: MapStructure[]
}>()
const emit = defineEmits<{
  flash: [text: string, good: boolean]
  attack: [request: WarRequest]
  garrison: [request: GarrisonRequest]
  spy: [request: SpyRequest]
}>()
const guild = useGuild()

const def = computed(() => getStructure(props.structure.kind))
const fort = computed(() => props.structure.kind === 'fort')
/** Le joueur, dans la guilde qui l'a bâti : son rang. */
const member = computed(() => {
  const page = guild?.page.value
  return page?.guild && page.guild.id === props.structure.guild ? page.me : null
})
const built = computed(() => standing(props.structure, props.now))
const left = computed(() => Math.max(0, props.structure.endsAt - props.now))
const ratio = computed(() => {
  const total = props.structure.endsAt - props.structure.startedAt
  return total > 0 ? Math.min(1, Math.max(0, (props.now - props.structure.startedAt) / total)) : 1
})
/** Un bâtiment de sa guilde (le serveur ne dit qu'à ses membres qui tient sa garnison). */
const ours = computed(() => member.value !== null || props.structure.defenders !== undefined)
const canDemolish = computed(() => member.value !== null && can(member.value.rank, 'build'))
/** La cité est-elle déjà sur le territoire de sa guilde ? Une pierre ne ferait que la déplacer. */
const settled = computed(() => {
  const page = guild?.page.value
  return member.value !== null && page?.guild ? inTerritory(props.state.city, page.structures, props.now) : false
})
const teleport = computed(() => checkTeleport(props.state))
const stones = computed(() => props.state.travelStones)
/** Démolir demande un second appui. */
const confirming = ref(false)

/** Les membres voient d'abord la garnison ; le bâtiment (s'y installer, le démolir) dans un second onglet. */
const tab = ref<'garrison' | 'building'>('garrison')

// --- La garnison ---

const post = computed<Post>(() => ({ type: 'structure', id: props.structure.id, kind: props.structure.kind }))
const place = computed(() => ({ x: props.structure.x, y: props.structure.y }))
const garrison = computed(() => props.structure.garrison)
const defenders = computed(() => props.structure.defenders ?? [])
/** Tes armées qui y tiennent garnison, ou qui s'y rendent. */
const mine = computed(() =>
  props.state.armies
    .filter((army) => army.post && samePost(army.post.post, post.value))
    .map((army) => ({
      id: army.id,
      size: armySize(army.troops),
      left: inGarrison(army, props.now) ? null : Math.max(0, army.post!.arriveAt - props.now),
    })),
)
/** La garnison est au complet : GARRISON_MAX_ARMIES armées, en chemin comprises. */
const full = computed(() => defenders.value.length >= GARRISON_MAX_ARMIES)

const order = computed<PostOrder>(() => ({
  post: post.value,
  guild: { id: props.structure.guild, name: props.structure.guildName, tag: props.structure.tag },
  place: place.value,
}))
const checkStation = (troops: Army, hero: HeroId | null, dragon: boolean): Check =>
  full.value ? { ok: false, reason: 'La garnison est au complet' } : checkPostMarch(props.state, place.value, troops, hero, dragon)
const checkMove = (army: number): Check =>
  full.value ? { ok: false, reason: 'La garnison est au complet' } : checkPostOrder(props.state, army, order.value)

function station(request: ArmyRequest) {
  emit('garrison', { post: { structure: props.structure.id }, ...request })
}

// --- L'attaque, pour les autres ---

/** Les tours de sa guilde qu'on voit : tant qu'il en reste une, le fort est à l'abri. */
const sheltered = computed(() => fort.value && fortSheltered(props.structures.filter((other) => other.guild === props.structure.guild)))
const hits = computed(() => (fort.value ? fortHits(props.structure, props.now) : 0))
/** Tes armées qui marchent déjà sur ce bâtiment, et quand elles arriveront. */
const marching = computed(() =>
  props.state.armies
    .filter((army) => army.war?.post && samePost(army.war.post.post, post.value))
    .map((army) => ({ id: army.id, size: armySize(army.troops), left: Math.max(0, army.war!.arriveAt - props.now) })),
)
const blocked = computed(() =>
  sheltered.value ? `Le fort est à l’abri tant qu’une tour de [${props.structure.tag}] tient : abats-les d’abord.` : null,
)
const checkAttack = (troops: Army, hero: HeroId | null, dragon: boolean): Check => checkWarMarch(props.state, place.value, troops, hero, dragon)
const checkCharge = (army: number): Check => checkWarOrder(props.state, army, place.value)

function attack(request: ArmyRequest) {
  emit('attack', { post: { structure: props.structure.id }, ...request })
}

const gap = formatDuration(FORT_HIT_GAP_SECONDS * 1000)
const repair = formatDuration(FORT_REPAIR_SECONDS * 1000)

// --- Le bâtiment ---

async function settle() {
  const done = await guild?.send((token) => guildServer.teleport(token, props.structure))
  if (done) emit('flash', `${TRAVEL_STONE.icon} Ta cité s’installe sur le territoire de la guilde.`, true)
}

async function demolish() {
  if (!confirming.value) {
    confirming.value = true
    return
  }
  confirming.value = false
  const done = await guild?.send((token) => guildServer.demolish(token, props.structure.id))
  if (done) emit('flash', `${def.value.name} : démoli.`, false)
}
</script>

<template>
  <article class="plaque structure">
    <header class="plaque-head">
      <span class="plaque-icon" aria-hidden="true">{{ def.icon }}</span>
      <div>
        <h2 class="plaque-name">{{ def.name }}</h2>
        <p class="plaque-level" :class="{ allied: ours }">
          {{ structure.emblem }} [{{ structure.tag }}] {{ structure.guildName }}<template v-if="ours"> · ta guilde</template>
        </p>
      </div>
    </header>

    <div v-if="ours" class="tabs card-tabs" role="tablist">
      <button type="button" class="tab" role="tab" :aria-selected="tab === 'garrison'" @click="tab = 'garrison'">🛡️ Garnison</button>
      <button type="button" class="tab" role="tab" :aria-selected="tab === 'building'" @click="tab = 'building'">{{ def.icon }} Le bâtiment</button>
    </div>

    <template v-if="!ours || tab === 'building'">
      <p>{{ def.description }}</p>
      <p v-if="built">Il tient la terre à {{ def.radius }} alentour : c’est le territoire de sa guilde.</p>
      <template v-else>
        <p>En chantier : il sera bâti dans {{ formatClock(left) }}. Sa terre ne compte qu’ensuite.</p>
        <div class="progress" role="progressbar" :aria-valuenow="Math.round(ratio * 100)" aria-valuemin="0" aria-valuemax="100">
          <div class="progress-fill" :style="{ width: `${ratio * 100}%` }" />
        </div>
      </template>
    </template>

    <!-- La garnison : pour tous, combien d'armées la tiennent ; pour sa guilde, qui -->
    <template v-if="!ours || tab === 'garrison'">
      <p v-if="garrison.armies > 0" class="garrison">
        🛡️ <strong>{{ plural(garrison.armies, 'armée') }}</strong> en garnison :
        {{ formatAmount(garrison.troops) }} troupes.
      </p>
      <p v-else class="muted">
        🛡️ Personne ne le garde :
        {{ fort ? 'chaque attaque l’entamerait sans combat.' : 'une armée ennemie l’abattrait sans combat.' }}
      </p>
      <p v-if="fort && hits > 0" class="warning">
        Entamé : {{ plural(hits, 'victoire') }} sur {{ FORT_HITS }}. Laissé en paix, il en répare une toutes les
        {{ repair }}.
      </p>
    </template>

    <template v-if="ours && tab === 'garrison'">
      <ul v-if="defenders.length" class="defenders">
        <li v-for="(defender, i) in defenders" :key="i" :class="{ own: defender.mine }">
          {{ defender.name }} · {{ formatAmount(defender.troops) }} troupes<template v-if="defender.arriving"> · en chemin</template>
        </li>
      </ul>
      <p v-for="army in mine" :key="army.id" class="own">
        Ton armée de {{ formatAmount(army.size) }} troupes
        <template v-if="army.left === null">y tient garnison.</template>
        <template v-else>y arrive dans {{ formatDuration(army.left) }}.</template>
      </p>
      <p class="muted">
        Les armées des membres postées ici le défendent ensemble quand un autre joueur l’attaque, chacune avec les bonus
        de sa cité ({{ GARRISON_MAX_ARMIES }} au plus). Vaincue{{ fort ? '' : ' (ou absente)' }}, la garnison laisse
        {{
          fort
            ? `le fort entamé : il ne tombe qu’à la ${FORT_HITS}e victoire, une par ${gap} au plus, et emporte alors tout le territoire`
            : 'la tour tomber aussitôt, avec sa terre'
        }}. Les bandes laissent passer une armée qui rejoint sa garnison ; elle y reste jusqu’à ce que tu la rappelles.
      </p>
      <ArmySender
        :state="state"
        :now="now"
        :place="place"
        verb="Tenir garnison"
        :form-id="`garrison-${structure.id}`"
        :check-new="checkStation"
        :check-army="checkMove"
        @send="station"
      />
    </template>

    <template v-if="ours && tab === 'building'">
      <h3 class="sub-title">Installer ta cité ici</h3>
      <p>
        {{ TRAVEL_STONE.icon }}
        <template v-if="stones > 0">{{ stones }} {{ stones > 1 ? TRAVEL_STONE.plural.toLowerCase() : TRAVEL_STONE.name.toLowerCase() }}</template>
        <template v-else>Aucune {{ TRAVEL_STONE.name.toLowerCase() }} : on en gagne avec certains objectifs, au dernier palier des défis, et parfois sur un camp ou un chef vaincu.</template>
      </p>
      <p class="muted">
        Une pierre téléporte ta cité, une seule fois, à la place libre de ce territoire la plus proche de ce bâtiment. Tes
        armées doivent être rentrées.
      </p>
      <p v-if="settled" class="muted">Ta cité est déjà sur ce territoire : une pierre la déplacerait vers une autre place libre.</p>
      <p v-if="!built" class="muted">Attends que le chantier soit fini.</p>
      <p v-else-if="!teleport.ok" class="muted">{{ teleport.reason }}.</p>
      <p v-if="confirming" class="warning" role="alert">
        {{ structure.kind === 'fort' ? 'Sans son fort, tout le territoire de la guilde tombe, tours comprises.' : 'La tour et sa terre disparaîtront.' }}
        Ses garnisons rentreront. Touche encore pour confirmer.
      </p>
      <div class="action-bar">
        <button v-if="canDemolish" class="btn-quiet" type="button" @click="demolish">
          {{ confirming ? 'Confirmer : démolir' : 'Démolir' }}
        </button>
        <button class="btn" type="button" :disabled="!built || !teleport.ok" @click="settle">
          {{ TRAVEL_STONE.icon }} Installer ma cité ici
        </button>
      </div>
    </template>

    <!-- Les autres guildes : l'attaquer -->
    <template v-if="!ours">
      <p v-for="army in marching" :key="army.id" class="warning" role="status">
        ⚔️ Ton armée de {{ formatAmount(army.size) }} troupes
        <template v-if="army.left > 0">y arrive dans <strong>{{ formatDuration(army.left) }}</strong>.</template>
        <template v-else>est à ses portes : la bataille se joue.</template>
      </p>
      <p class="muted">
        La bataille se joue d’un coup, à l’arrivée de ton armée, contre toute sa garnison : les armées que les membres de
        sa guilde y ont postées l’entourent. Victorieuse (ou si personne ne le garde),
        {{
          fort
            ? `elle entame le fort : il ne tombe qu’à la ${FORT_HITS}e victoire, une par ${gap} au plus, et emporte alors tout le territoire de sa guilde`
            : 'elle abat la tour, et la terre qu’elle tenait'
        }}. Ton armée reste ensuite devant. Les bandes laissent passer une armée qui marche sur un poste.
      </p>
      <SpySection
        :state="state"
        :now="now"
        :place="place"
        :matches="(target) => target.type === 'post' && samePost(target.post, post)"
        @spy="emit('spy', { post: { structure: structure.id } })"
      />
      <p v-if="blocked" class="reason">{{ blocked }}</p>
      <ArmySender
        v-else
        :state="state"
        :now="now"
        :place="place"
        verb="Attaquer"
        :form-id="`attack-structure-${structure.id}`"
        :check-new="checkAttack"
        :check-army="checkCharge"
        @send="attack"
      />
    </template>
  </article>
</template>

<style scoped>
/* Les onglets d'une fiche : sous son en-tête, dans le cours du texte. */
.card-tabs {
  position: static;
  margin: 0;
  border-radius: 6px;
}

/* La fiche remplit le panneau : la barre d'action se pose en bas, et y reste quand il défile. */
.structure {
  flex: 1 0 auto;
}

.allied,
.own {
  color: var(--heal);
}

.warning {
  color: var(--ember);
}

.garrison strong {
  color: var(--gilt);
}

.defenders {
  margin: 0;
  padding-left: 1.2rem;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  font-variant-numeric: tabular-nums;
}

.sub-title {
  font: 700 1rem/1.2 var(--font-body);
}
</style>
