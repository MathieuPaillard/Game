<script setup lang="ts">
import { computed } from 'vue'
import {
  ENCIRCLED_ATTACK_MALUS,
  MORALE_MAX,
  MORALE_SHAKEN,
  MORALE_SHAKEN_MALUS,
  RAGE_MAX,
  REAR_ATTACK_BONUS,
  RESOURCES,
  RESOURCE_IDS,
  SIDE_ATTACK_BONUS,
  REST_STYLES,
} from '../game/config'
import {
  allySurvivors,
  armyBattle,
  checkWithdraw,
  duelOf,
  attackersOf,
  armyCapacity,
  gatherYield,
  encircled,
  fighterOf,
  flankOf,
  frontLine,
  foeSurvivors,
  relativeSlot,
  dragonLevel,
  getEncampment,
  getHero,
  getHeroDef,
  heroResting,
  inGarrison,
  loadSize,
  marchDuration,
  postText,
  targetPosition,
  warGoalText,
  armySize,
  soloDragon,
  checkRest,
  restForecast,
  type FieldArmy,
  type FoeFighter,
  type GameState,
  type Target,
} from '../game/rules'
import { of, plural, playerName, agree } from '../game/words'
import BattleScene from './BattleScene.vue'
import DuelScene from './DuelScene.vue'
import ManaList from './ManaList.vue'
import MarchPlan from './MarchPlan.vue'
import { foeName } from './battleLog'
import { huntersOf } from './duels'
import { formatAmount, formatArmy, formatDuration, formatMonsters } from './format'
import { fightingMana, restingMana, tired } from './mana'
import { useSpeech } from './speech'
import { heroWords, moraleWord } from './stats'
import { temperName, temperNow } from './temper'
import { armyIcon, armyStatusText, bandName, chasers, comradesOf, playersText, reinforcements, outrunText } from './world'

// La fiche d'une armée dehors : où elle en est, et ce qu'elle porte. Pour lui donner un ordre, on
// touche la carte : elle part aussitôt.
const say = useSpeech()

const props = defineProps<{
  state: GameState
  now: number
  army: FieldArmy
  /** On prépare son plan de marche : toucher la carte ajoute une étape. */
  planning: boolean
}>()
const emit = defineEmits<{ order: [target: Target]; planning: [on: boolean]; plan: [steps: Target[]]; group: []; rest: [] }>()

const CITY: Target = { type: 'city' }

/** Le dragon est parti seul : ni troupes, ni héros. */
const solo = computed(() => soloDragon(props.army))
const Elle = computed(() => (solo.value ? 'Il' : 'Elle'))
const own = computed(() => (solo.value ? 'ton dragon' : 'ton armée'))
const status = computed(() => armyStatusText(props.state, props.army))
// Le héros qui la mène, s'il y en a un.
const hero = computed(() => {
  const id = props.army.hero
  const recruited = id === null ? undefined : getHero(props.state, id)
  if (!recruited) return null
  const resting = heroResting(props.state, recruited.id, props.now) && recruited.restUntil !== null
  const def = getHeroDef(recruited.id)
  return { def, words: heroWords(def), level: recruited.level, rest: resting ? recruited.restUntil! - props.now : null }
})
const fighting = computed(() => armyBattle(props.state, props.army.id))
// Les clefs qu'elle porte : celles des grands campements dont elle a vaincu le gardien.
const keys = computed(() => props.army.keys.map(getEncampment))
// Les bandes qui accourent dans sa mêlée, et dans combien de temps.
const helpers = computed(() =>
  reinforcements(props.state, props.army.id).map(({ band, left }) => ({ id: band.id, name: bandName(band), left })),
)
// Les bandes qui la poursuivent (sans celles de sa mêlée, ni les renforts).
const hunters = computed(() =>
  chasers(props.state, props.army.id)
    .filter((band) => !helpers.value.some((helper) => helper.id === band.id))
    .filter((band) => !fighting.value?.battle.foes.some((foe) => foe.band === band.id))
    .map(bandName),
)

// En marche sur la cité d'un autre joueur (ou le poste d'une autre guilde) : quoi, et quand elle arrivera (null : elle
// est arrivée, la bataille se joue).
const war = computed(() => {
  const march = props.army.war
  if (!march) return null
  return {
    goal: warGoalText(march),
    post: march.post !== null,
    rally: march.rally ? of(march.rally.name) : null,
    hunt: march.prey !== undefined,
    left: march.arriveAt > props.now ? march.arriveAt - props.now : null,
  }
})

// Elle se bat contre l'armée d'un autre joueur ; et celles d'autres joueurs qui la poursuivent.
const duel = computed(() => {
  const current = duelOf(props.army)
  if (!current) return null
  const retreat = checkWithdraw(current, props.now)
  return {
    foe: playerName(current.foe),
    attacking: current.attacking,
    dragon: current.foeDragon !== undefined,
    leaving: current.then !== null,
    stuck: retreat.ok ? null : retreat.reason,
  }
})
const pursuers = computed(() =>
  huntersOf(props.state, props.army.id).map((attack) => ({
    id: attack.id,
    name: playerName(attack.attacker),
    dragon: attack.dragon !== undefined,
    left: attack.arriveAt > props.now ? attack.arriveAt - props.now : null,
  })),
)

// En garnison à un poste de sa guilde, ou en chemin (`left` : le temps qu'il lui reste à marcher).
const posting = computed(() => {
  const post = props.army.post
  if (!post) return null
  return { name: postText(post), left: inGarrison(props.army, props.now) ? null : Math.max(0, post.arriveAt - props.now) }
})

// Dans un ralliement de sa guilde : où elle en est, et quand elle arrivera au rassemblement (null : elle y attend le départ).
const rally = computed(() => {
  const current = props.army.rally
  if (!current) return null
  const march = current.arriveAt > props.now ? current.arriveAt - props.now : null
  // Le meneur : on se rassemble à sa cité.
  const mine = current.meet.x === props.state.city.x && current.meet.y === props.state.city.y
  return { ...current, mine, march, departure: Math.max(0, current.leavesAt - props.now) }
})

// Son campement de repos : ce qu'il lui reste à faire ; et si elle peut en monter un ici, ce qu'il donnerait.
const resting = computed(() => {
  const { rest } = props.army
  if (!rest) return null
  const { healed, endsAt } = restForecast(props.state.race, props.army, props.now)
  return { setup: rest.readyAt > props.now ? rest.readyAt - props.now : null, healed, left: Math.max(0, endsAt - props.now) }
})
const restStyle = computed(() => REST_STYLES[props.state.race])
const canRest = computed(() => {
  if (!checkRest(props.state, props.army.id).ok) return null
  const { healed, endsAt } = restForecast(props.state.race, props.army, props.now)
  return { healed, left: endsAt - props.now }
})

// Le temps qu'il lui reste à marcher.
const eta = computed(() => {
  if (props.army.war || props.army.post || props.army.rally) return null
  const order = props.army.order
  if (props.army.status !== 'marching' || !order) return null
  const to = targetPosition(props.state, order, props.now)
  return to ? marchDuration(props.state, props.army.position, to, props.army.hero, solo.value) : null
})

const FLANK_TEXTS = { front: 'de face', side: 'de côté', rear: 'de dos' }
const sidePercent = Math.round(SIDE_ATTACK_BONUS * 100)
const rearPercent = Math.round(REAR_ATTACK_BONUS * 100)
const malusPercent = Math.round(ENCIRCLED_ATTACK_MALUS * 100)
const shakenPercent = Math.round(MORALE_SHAKEN_MALUS * 100)

// Au combat : sa cible (et d'où elle la frappe), ceux qui la frappent (et d'où), et si elle est encerclée.
const fight = computed(() => {
  const current = fighting.value
  if (!current) return null
  const { battle, ally } = current
  const target = fighterOf(battle, ally.target) as FoeFighter | undefined
  const flank = target ? flankOf(relativeSlot(battle, ally)) : 'front'
  const attackers = (attackersOf(battle, ally.ref) as FoeFighter[]).map((foe) => ({
    key: foe.ref,
    name: foeName(foe.foe),
    from: FLANK_TEXTS[flankOf(relativeSlot(battle, foe))],
  }))
  return {
    round: battle.round,
    troops: say(formatArmy(allySurvivors(ally).troops)),
    // Son moral, et le poison qui la ronge.
    morale: Math.round(ally.morale),
    shaken: ally.morale < MORALE_SHAKEN,
    poison: ally.poison ? { damage: Math.round(ally.poison.damage), rounds: ally.poison.rounds } : null,
    // Son héros, qui se bat en personne : sa vie, et sa rage.
    hero: ally.hero
      ? {
          health: Math.round(ally.hero.health),
          start: Math.round(ally.hero.start),
          rage: Math.round(ally.hero.rage),
          skill: getHeroDef(ally.hero.id).active,
        }
      : null,
    temper: temperNow(props.state, ally),
    entrenched: ally.entrenched ?? 0,
    inspired: ally.inspired !== null && ally.inspired.until > battle.round ? Math.round(ally.inspired.attack * 100) : 0,
    target: target
      ? { name: foeName(target.foe), monsters: formatMonsters(foeSurvivors(target)), morale: moraleWord(target.morale) }
      : null,
    flank,
    attackers,
    // Ceux qui la frappent, sa cible mise à part : elle riposte contre eux aussi.
    riposte: attackers.some((attacker) => attacker.key !== ally.target),
    // Son premier rang : ceux de ses soldats au corps à corps qui se battent, sur chaque pan au contact.
    front: frontLine(props.state, battle, ally),
    comrades: playersText(comradesOf(props.state, ally.target)),
    encircled: encircled(battle, ally.ref),
    // D'autres adversaires dans la mêlée : on peut s'y tourner.
    others: battle.foes.length > 1,
  }
})

// Le mana de ses lanceurs de sorts : en bataille, celui qui leur reste ; sinon, celui qui remonte.
const mana = computed(() => {
  const current = fighting.value
  if (current) return fightingMana(allySurvivors(current.ally).troops, current.ally.mana)
  return restingMana(props.army.troops, props.army.mana, props.now)
})
const tiredCasters = computed(() => tired(mana.value))

const carried = computed(() => loadSize(props.army.load))
// (La Veine mère charge les armées qui récoltent un peu plus : elles gardent ce surplus, une fois le sort fini.)
const capacity = computed(() => {
  const own = armyCapacity(props.state, props.army)
  return Math.max(carried.value, props.army.status === 'gathering' ? own * gatherYield(props.state) : own)
})
const load = computed(() =>
  RESOURCE_IDS.filter((id) => (props.army.load[id] ?? 0) >= 1).map((id) => ({
    id,
    amount: props.army.load[id] ?? 0,
  })),
)
</script>

<template>
  <article class="plaque" aria-labelledby="army-title">
    <header class="plaque-head">
      <span class="plaque-icon" aria-hidden="true">{{ solo ? '🐉' : armyIcon(army) }}</span>
      <div>
        <h2 id="army-title" class="plaque-name">{{ solo ? 'Ton dragon' : 'Ton armée' }}</h2>
        <p class="plaque-level">{{ status }}</p>
      </div>
    </header>

    <p v-if="hero">
      Menée par <span aria-hidden="true">{{ hero.def.icon }}</span> <strong>{{ hero.def.name }}</strong> (niveau {{ hero.level }})
    </p>
    <p v-if="hero?.rest != null && !fight" class="muted">
      <span aria-hidden="true">🤕</span> Blessé{{ hero.words.e }}, {{ hero.def.name }} commande sans se battre en personne :
      {{ hero.words.il }} se remet encore {{ formatDuration(hero.rest) }}.
    </p>
    <p v-if="solo">
      Parti seul (niveau {{ dragonLevel(state) }}), il vole tout droit, par-dessus les montagnes. Ta cité n’est plus défendue par lui. S’il
      tombe, il regagne son aire pour un long repos.
    </p>
    <p v-else-if="army.dragon"><span aria-hidden="true">🐉</span> Le dragon l’accompagne (niveau {{ dragonLevel(state) }}).</p>
    <p v-for="key in keys" :key="key.id" class="hint">
      <span aria-hidden="true">🗝️</span> {{ solo ? 'Ton dragon' : 'Ton armée' }} porte la clef de « {{ key.name }} » : mène-{{
        solo ? 'le' : 'la'
      }}
      au seuil de sa porte (<span aria-hidden="true">🔒</span>
      sur la carte) pour l’ouvrir. Si elle tombe ou rentre à la cité, la clef retourne à son gardien.
    </p>
    <p v-if="army.outrun" class="warning" role="status"><span aria-hidden="true">⛏️</span> {{ outrunText(army.outrun) }}</p>
    <p v-if="hunters.length" class="warning" role="status">
      Poursuivi{{ solo ? '' : 'e' }} par : {{ hunters.join(', ') }}.
      {{
        solo
          ? 'Il vole plus vite que ces monstres.'
          : hunters.length > 1
            ? 'Plus rapides que ton armée, ces bandes ne renonceront qu’en s’éloignant trop de leur repaire.'
            : 'Plus rapide que ton armée, cette bande ne renoncera qu’en s’éloignant trop de son repaire.'
      }}
    </p>
    <p v-for="one in pursuers" :key="one.id" class="warning" role="status">
      ⚔️ {{ one.dragon ? 'Le dragon' : 'L’armée' }} {{ of(one.name) }} {{ solo ? 'le' : 'la' }} poursuit<template v-if="one.left !== null">
        : rencontre dans environ <strong>{{ formatDuration(one.left) }}</strong></template
      ><template v-else> et l’a {{ solo ? 'rejoint' : 'rejointe' }}</template
      >. {{ solo ? 'Rentré' : 'Rentrée' }} à la cité, {{ own }} est à l’abri.
    </p>
    <template v-if="duel">
      <p class="warning" role="status">
        ⚔️ {{ duel.attacking ? `${Elle} a rattrapé` : solo ? 'Il est attaqué par' : 'Elle est attaquée par' }}
        {{ duel.dragon ? 'le dragon' : 'l’armée' }} {{ of(duel.foe) }} : une manche toutes les quelques secondes.
      </p>
      <DuelScene :army="army" :now="now" />
      <p v-if="duel.leaving" class="hint">🏳️ {{ Elle }} bat en retraite : départ à la fin de cette manche.</p>
      <p v-else-if="duel.stuck" class="muted">{{ duel.stuck }}.</p>
      <p v-else class="muted">
        Le vainqueur prend ce que l’autre transporte. Tu peux battre en retraite : {{ own }} part à la fin de la manche{{
          solo ? '' : ', avec ses troupes encore debout'
        }}, mais laisse son chargement.
      </p>
    </template>
    <p v-if="eta !== null">Arrivée dans {{ formatDuration(eta) }}.</p>
    <template v-if="war">
      <p v-if="war.hunt" class="warning" role="status">
        ⚔️ {{ Elle }} poursuit <strong>{{ war.goal }}</strong><template v-if="war.left !== null">
          : rencontre dans environ <strong>{{ formatDuration(war.left) }}</strong>. Les bandes {{ solo ? 'le' : 'la' }} laissent
          passer.</template
        ><template v-else> et l’a rejointe : la bataille commence dès qu’elle est libre.</template>
      </p>
      <p v-else-if="war.left !== null" class="warning" role="status">
        ⚔️ {{ solo ? 'Il vole' : 'Elle marche' }}<template v-if="war.rally"> avec le ralliement {{ war.rally }}</template> sur
        <strong>{{ war.goal }}</strong> : arrivée dans <strong>{{ formatDuration(war.left) }}</strong>. Les bandes
        {{ solo ? 'le' : 'la' }} laissent passer.
      </p>
      <p v-else class="warning" role="status">
        ⚔️ {{ solo ? 'Il est arrivé' : 'Elle est arrivée' }} : <strong>{{ war.goal }}</strong>. La bataille se joue sur le serveur, son
        rapport arrive.
      </p>
      <p v-if="war.hunt" class="muted">
        Son chemin suit celui de sa proie. S’il la perd de vue, ou si l’autre armée rentre à sa cité, {{ own }} s’arrête là. D’ici là, tu
        peux {{ solo ? 'le' : 'la' }} rappeler.
      </p>
      <p v-else-if="war.post" class="muted">
        À son arrivée, la bataille se joue d’un coup, contre toute la garnison du poste. En cas de victoire, {{ own }} reste devant. D’ici
        là, tu peux {{ solo ? 'le' : 'la' }} rappeler : l’attaque n’aura pas lieu.
      </p>
      <p v-else class="muted">
        À son arrivée, la bataille se joue d’un coup, contre les troupes de la cité, les gardes de ses Remparts et son dragon. En cas de
        victoire, {{ own }} pille la cité, puis rentre avec son butin. D’ici là, tu peux {{ solo ? 'le' : 'la' }} rappeler : l’attaque
        n’aura pas lieu.
      </p>
    </template>
    <template v-if="posting">
      <p v-if="posting.left !== null" class="hint" role="status">
        🛡️ Elle rejoint la garnison : <strong>{{ posting.name }}</strong>, arrivée dans <strong>{{ formatDuration(posting.left) }}</strong>.
        Les bandes la laissent passer.
      </p>
      <p v-else class="hint" role="status">
        🛡️ Elle tient garnison : <strong>{{ posting.name }}</strong>.
      </p>
      <p class="muted">
        Quand un autre joueur attaque ce poste, elle le défend avec toute la garnison. Elle y reste jusqu’à ce que tu la rappelles ; elle
        rentre aussi si le poste tombe, ou si tu quittes ta guilde.
      </p>
    </template>
    <template v-if="rally">
      <p v-if="rally.started" class="warning" role="status">
        📯 En route avec le ralliement {{ of(rally.leader.name) }} contre <strong>{{ rally.name }}</strong><template
          v-if="rally.march !== null"
        >
          : arrivée dans <strong>{{ formatDuration(rally.march) }}</strong></template
        >.
      </p>
      <p v-else class="hint" role="status">
        📯 Ralliement {{ of(rally.leader.name) }} contre <strong>{{ rally.name }}</strong> : départ dans
        <strong>{{ formatDuration(rally.departure) }}</strong>.
        <template v-if="rally.march !== null">Elle arrive au rassemblement dans {{ formatDuration(rally.march) }}.</template>
        <template v-else>Elle est au rendez-vous.</template>
      </p>
      <p class="muted">
        Les bandes laissent passer les armées ralliées. Toutes attaquent à la même seconde ; la bataille finie, la tienne rentre à ta cité.
        Tu peux la rappeler avant l’arrivée<template v-if="rally.mine && !rally.started">
          : sans ton armée, le ralliement est annulé</template
        >.
      </p>
    </template>
    <MarchPlan
      v-if="!war && !posting && !rally && !duel"
      :state="state"
      :army="army"
      :planning="planning"
      @planning="(on) => emit('planning', on)"
      @plan="(steps) => emit('plan', steps)"
    />
    <p v-if="helpers.length" class="warning" role="status">
      <span aria-hidden="true">📯</span> Renforts ennemis :
      <template v-for="(helper, i) in helpers" :key="helper.id"
        >{{ i > 0 ? ', ' : '' }}<strong>{{ helper.name }}</strong> dans environ {{ formatDuration(helper.left) }}</template
      >. Finis le combat avant, envoie une autre armée, ou bats en retraite.
    </p>
    <BattleScene v-if="fighting" :battle="fighting.battle" :ally="fighting.ally" />
    <div v-if="fight" class="fight">
      <p>
        <strong>Manche {{ fight.round + 1 }}</strong> : une manche toutes les quelques secondes, jusqu’à ce qu’un camp tombe.
      </p>
      <p v-if="!solo">Tes troupes : {{ fight.troops || 'aucune' }}</p>
      <p v-if="!solo" :class="{ warning: fight.shaken }">
        Moral : <strong>{{ fight.morale }}</strong> / {{ MORALE_MAX }} ({{ moraleWord(fight.morale) }})<template v-if="fight.shaken">
          : elle perd {{ shakenPercent }} % de son attaque, et fuira s’il tombe à zéro</template
        >.
      </p>
      <p v-if="fight.hero">
        <span aria-hidden="true">{{ hero?.def.icon }}</span> {{ hero?.def.name }} se bat en personne :
        <template v-if="fight.hero.health > 0">
          {{ formatAmount(fight.hero.health) }} / {{ formatAmount(fight.hero.start) }} de vie, rage <strong>{{ fight.hero.rage }}</strong> /
          {{ RAGE_MAX
          }}<template v-if="fight.hero.rage >= RAGE_MAX">
            : {{ fight.hero.skill.icon }} {{ fight.hero.skill.name }} au début de la prochaine manche</template
          >.
        </template>
        <template v-else>tombé{{ hero?.words.e }}, {{ hero?.words.il }} ne se bat plus.</template>
      </p>
      <p v-else-if="hero" class="muted">{{ hero.def.name }} commande sans se battre en personne.</p>
      <p v-if="fight.inspired > 0" class="hint">
        <span aria-hidden="true">{{ hero?.def.active.icon }}</span> Inspirée : elle frappe {{ fight.inspired }} % plus fort.
      </p>
      <p v-if="fight.poison" class="warning" role="status">
        <span aria-hidden="true">☠️</span> Empoisonnée : elle perd {{ fight.poison.damage }} points de vie par manche, encore
        {{ plural(fight.poison.rounds, 'manche') }}.
      </p>
      <p v-if="fight.target">
        {{ Elle }} frappe {{ fight.target.name }}, {{ FLANK_TEXTS[fight.flank]
        }}<template v-if="fight.flank === 'side'"> (+{{ sidePercent }} % d’attaque)</template
        ><template v-else-if="fight.flank === 'rear'"> (+{{ rearPercent }} % d’attaque)</template> :
        {{ fight.target.monsters || 'plus personne' }} (moral : {{ fight.target.morale }})
      </p>
      <p v-else class="muted">{{ Elle }} attend une place : huit troupes entourent déjà chaque adversaire.</p>
      <p v-if="fight.comrades" class="hint" role="status">
        ⚔️ {{ fight.comrades }} : vous combattez cet adversaire ensemble. Ses coups se partagent entre vous, et son butin aussi.
      </p>
      <p v-if="fight.attackers.length">
        {{ solo ? 'Le' : 'La' }} frappent :
        <template v-for="(attacker, i) in fight.attackers" :key="attacker.key"
          >{{ i > 0 ? ', ' : '' }}{{ attacker.name }} ({{ attacker.from }})</template
        >.<template v-if="fight.riposte && solo"> Il riposte contre chacun.</template
        ><template v-else-if="fight.riposte">
          Elle riposte contre chacun : chaque pan au contact frappe l’ennemi qui lui fait face, et ses archers et ses mages partagent leurs
          coups entre tous, selon leur nombre.</template
        >
      </p>
      <p v-if="!solo">{{ temperName(state.race) }} : {{ fight.temper }}.</p>
      <p v-if="fight.entrenched">{{ restStyle.icon }} {{ restStyle.name }} : +{{ fight.entrenched }} d’armure pour cette bataille.</p>
      <p v-if="fight.front.melee > 0">
        <span aria-hidden="true">🛡️</span> Premier rang :
        <template v-if="fight.front.engaged < fight.front.melee">
          {{ formatAmount(fight.front.engaged) }} de ses {{ formatAmount(fight.front.melee) }} soldats au corps à corps se battent ({{
            formatAmount(fight.front.width)
          }}
          au plus par pan au contact)
          <template v-if="fight.front.second > 0"
            >, et {{ formatAmount(fight.front.second) }} lances du deuxième rang frappent par-dessus</template
          >
          ; les autres attendent leur tour, et remplacent ceux qui tombent.</template
        ><template v-else>
          tous ses soldats au corps à corps se battent ({{ formatAmount(fight.front.width) }} au plus par pan au contact).</template
        >
        Les archers, les mages et le héros frappent tous ; tant que le premier rang tient, le corps à corps ennemi épargne ceux qui sont
        derrière lui.
      </p>
      <p v-if="fight.encircled" class="warning" role="status">
        {{ solo ? 'Encerclé : frappé d’au moins trois côtés, il' : 'Encerclée : frappée d’au moins trois côtés, elle' }} perd
        {{ malusPercent }} % de son attaque.
      </p>
      <p v-if="fight.others" class="hint">Touche un autre adversaire de la mêlée : {{ own }} se tourne vers lui, sans quitter le combat.</p>
    </div>
    <p v-else-if="!duel && !solo">Troupes : {{ say(formatArmy(army.troops)) }}</p>
    <p v-if="armySize(army.wounded) > 0" class="muted">
      🩹 Blessés : {{ say(formatArmy(army.wounded)) }}. {{ resting ? '' : 'Ils la suivent sans se battre, et seront soignés à la cité.' }}
    </p>
    <p v-if="army.supplies.bandages > 0 || army.supplies.rations >= 1" class="muted">
      De quoi soigner : 🩹 {{ formatAmount(army.supplies.bandages) }} bandages · 🍞
      {{ formatAmount(Math.floor(army.supplies.rations)) }} rations.
    </p>
    <p v-if="resting" class="hint" role="status">
      🏕️
      <template v-if="resting.setup !== null">Elle monte son campement : prêt dans {{ formatDuration(resting.setup) }}.</template>
      <template v-else>Au campement, ses blessés se relèvent peu à peu.</template>
      {{ plural(resting.healed, 'blessé') }} {{ agree(resting.healed, 'relevé') }} dans {{ formatDuration(resting.left) }} si rien ne la
      dérange. Un ordre, ou une attaque, lève le campement.
    </p>
    <p v-if="resting || canRest" class="muted">
      <strong>{{ restStyle.icon }} {{ restStyle.name }}</strong> : {{ restStyle.motto.toLowerCase() }}.
    </p>
    <template v-if="mana.length && !duel">
      <p v-if="fighting" class="muted">Le mana de ses lanceurs de sorts (+ un peu à chaque manche) :</p>
      <p v-else-if="tiredCasters.length" class="muted">
        Ses lanceurs de sorts reprennent leur souffle : leur mana remonte hors combat. Une bataille tout de suite les trouverait épuisés.
      </p>
      <ManaList v-if="fighting || tiredCasters.length" :casters="fighting ? mana : tiredCasters" />
    </template>
    <p>
      Charge : {{ formatAmount(carried) }} / {{ formatAmount(capacity) }}
      <template v-if="load.length">
        —
        <span v-for="item in load" :key="item.id" class="load-item">
          <span aria-hidden="true">{{ RESOURCES[item.id].icon }}</span> {{ formatAmount(item.amount) }}
          <span class="sr-only">{{ RESOURCES[item.id].name }}</span>
        </span>
      </template>
    </p>

    <p v-if="army.status === 'fighting' && !duel" class="muted">
      Pendant la bataille, {{ own }} ne reçoit qu’un ordre : battre en retraite. {{ Elle }} quitte alors le combat, sans butin. Les monstres
      se regroupent quelques secondes, puis {{ solo ? 'le' : 'la' }} poursuivent : fuis droit loin d’eux, sans longer leur ronde.
    </p>
    <p v-else-if="solo && !war && !duel && !planning" class="hint">
      Touche la carte : ton dragon y vole aussitôt. Touche un camp ou une bande pour l’attaquer. Seul, il ne récolte pas.
    </p>
    <p v-else-if="!war && !posting && !duel && !planning" class="hint">
      Touche la carte : ton armée y va aussitôt. Touche un camp, une bande ou un gisement pour l’attaquer ou y récolter. Tu peux aussi la
      faire glisser du doigt jusqu’à sa destination.
    </p>

    <div class="plaque-foot actions">
      <button
        v-if="army.status === 'fighting' && !duel?.leaving"
        class="btn btn-danger"
        type="button"
        :disabled="duel?.stuck != null"
        @click="emit('order', CITY)"
      >
        Battre en retraite
      </button>
      <button
        v-else-if="!duel && army.order?.type !== 'city' && (!war || war.left !== null)"
        class="btn"
        type="button"
        @click="emit('order', CITY)"
      >
        {{ war ? 'Renoncer et rentrer' : posting ? 'Quitter la garnison' : rally ? 'Quitter le ralliement' : 'Rentrer à la cité' }}
      </button>
      <button v-if="canRest" class="btn" type="button" @click="emit('rest')">
        🏕️ Soigner ici ({{ plural(canRest.healed, 'blessé') }}, {{ formatDuration(canRest.left) }})
      </button>
      <button v-if="state.armies.length > 1" class="btn-quiet" type="button" @click="emit('group')">Choisir plusieurs armées</button>
    </div>
  </article>
</template>

<style scoped>
.fight {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.7rem 0.9rem;
  border: 1px solid var(--ember);
  border-radius: 6px;
  font-variant-numeric: tabular-nums;
}

.load-item {
  margin-right: 0.6rem;
  font-variant-numeric: tabular-nums;
}

.warning {
  font-size: 0.9rem;
  color: var(--ember);
}

.hint {
  color: var(--gilt);
}

.actions {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}
</style>
