<script setup lang="ts">
import { computed } from 'vue'
import {
  ASSAULT_RAIDS,
  CONTRACT_DAYS,
  CONTRACT_GOALS,
  CONTRACT_REWARD_HOURS,
  FESTIVAL_REWARD_BOOST,
  RAID_CASTLE_LEVEL,
  TIER_REWARD_HOURS,
  TIER_STONES,
} from '../game/config'
import { DAY, challengesAt, contractsOf, festivalAt, invasionAt, nextFestival, nextInvasion, openContractDays } from '../game/events'
import { challengeProgress, productionReward, type GameState } from '../game/rules'
import { plural } from '../game/words'
import { formatAmount, formatDuration, resourcesText } from './format'
import { CONTRACT_TEXTS, formatDate, rewardTitle } from './events'
import { useSpeech } from './speech'

const say = useSpeech()

// La page des événements : le défi en cours (et celui d'une fête), les contrats du jour, l'invasion,
// le grand assaut de la semaine, et les dernières récompenses reçues.
const props = defineProps<{ state: GameState; now: number }>()

const festival = computed(() => festivalAt(props.now))
const upcomingFestival = computed(() => nextFestival(props.now))

const challenges = computed(() =>
  challengesAt(props.now).map((challenge) => {
    const progress = challengeProgress(props.state, challenge)
    const boost = challenge.festival ? FESTIVAL_REWARD_BOOST : 1
    const tiers = challenge.theme.tiers.map((points, i) => ({
      points,
      reached: i < progress.tiers,
      // Le dernier palier donne aussi une pierre de passage.
      reward: resourcesText(productionReward(props.state, TIER_REWARD_HOURS[i] * boost), TIER_STONES[i] ?? 0),
      hours: TIER_REWARD_HOURS[i] * boost,
    }))
    const top = challenge.theme.tiers[challenge.theme.tiers.length - 1]
    return {
      ...challenge,
      points: progress.points,
      reached: progress.tiers,
      tiers,
      ratio: Math.min(1, progress.points / top),
      marks: challenge.theme.tiers.map((points) => points / top),
    }
  }),
)

const contracts = computed(() =>
  openContractDays(props.now).flatMap((day) =>
    contractsOf(day).map((kind) => {
      const saved = props.state.contracts.find((c) => c.day === day && c.kind === kind)
      return {
        key: `${day}-${kind}`,
        kind,
        ...CONTRACT_TEXTS[kind],
        progress: saved?.progress ?? 0,
        goal: CONTRACT_GOALS[kind],
        done: saved?.done ?? false,
        endsAt: (day + CONTRACT_DAYS) * DAY,
      }
    }),
  ),
)
const contractReward = computed(() => resourcesText(productionReward(props.state, CONTRACT_REWARD_HOURS)))

const invasion = computed(() => invasionAt(props.now))
const upcomingInvasion = computed(() => (invasion.value ? null : nextInvasion(props.now)))

const assault = computed(() => ({
  at: props.state.assaultAt,
  open: props.state.levels.castle >= RAID_CASTLE_LEVEL,
}))

const rewards = computed(() => props.state.eventRewards.slice(0, 8))
</script>

<template>
  <section class="events" aria-labelledby="events-title">
    <h2 id="events-title" class="title">Événements</h2>
    <p class="muted">
      Un calendrier commun à tous les joueurs. Chaque palier atteint, chaque contrat rempli, donne aussitôt sa récompense, même pendant ton
      absence.
    </p>

    <p v-if="festival" class="festival" role="status">
      <span aria-hidden="true">{{ festival.def.icon }}</span>
      <strong>{{ festival.def.name }}</strong> ({{ festival.def.holiday }}) : encore {{ formatDuration(festival.endsAt - now) }}. Son défi
      rapporte 50 % de plus, et des envahisseurs à ses couleurs rôdent sur la carte.
    </p>

    <article v-for="challenge in challenges" :key="challenge.id" class="plaque" :class="{ feast: challenge.festival }">
      <header class="plaque-head">
        <span class="plaque-icon" aria-hidden="true">{{ challenge.festival?.icon ?? challenge.theme.icon }}</span>
        <div>
          <h3 class="plaque-name">{{ challenge.festival?.name ?? challenge.theme.name }}</h3>
          <p class="plaque-level">
            {{ challenge.festival ? `Défi de la fête · ${challenge.theme.name}` : 'Défi à paliers' }} · encore
            {{ formatDuration(challenge.endsAt - now) }}
          </p>
        </div>
      </header>
      <p class="muted">{{ challenge.theme.description }}</p>
      <div
        class="track"
        role="meter"
        :aria-valuenow="Math.floor(challenge.points)"
        aria-valuemin="0"
        :aria-label="`Points : ${Math.floor(challenge.points)}`"
      >
        <span class="track-fill" :style="{ width: `${challenge.ratio * 100}%` }"></span>
        <span
          v-for="(mark, i) in challenge.marks"
          :key="i"
          class="track-mark"
          :class="{ reached: i < challenge.reached }"
          :style="{ left: `${mark * 100}%` }"
        ></span>
      </div>
      <p>
        <strong>{{ formatAmount(challenge.points) }} points</strong> · {{ plural(challenge.reached, 'palier') }} sur
        {{ challenge.tiers.length }}
      </p>
      <ol class="tiers">
        <li v-for="(tier, i) in challenge.tiers" :key="i" :class="{ reached: tier.reached }">
          <span class="tier-mark" aria-hidden="true">{{ tier.reached ? '✔' : i + 1 }}</span>
          <span class="tier-points">{{ formatAmount(tier.points) }} pts</span>
          <span class="tier-reward">{{ tier.reward }}</span>
          <span class="muted tier-hours">({{ tier.hours }} h de production)</span>
        </li>
      </ol>
    </article>

    <article class="plaque">
      <header class="plaque-head">
        <span class="plaque-icon" aria-hidden="true">📋</span>
        <div>
          <h3 class="plaque-name">Contrats du jour</h3>
          <p class="plaque-level">Trois par jour · chacun ouvert {{ CONTRACT_DAYS }} jours</p>
        </div>
      </header>
      <p class="muted">
        Les mêmes pour tous. Ce que tu fais remplit les contrats de sa sorte un à un, le plus ancien d’abord. Chaque contrat rempli :
        {{ contractReward }}.
      </p>
      <ul class="contracts">
        <li v-for="contract in contracts" :key="contract.key" :class="{ done: contract.done }">
          <span aria-hidden="true">{{ contract.done ? '✔' : contract.icon }}</span>
          <span class="contract-text">{{ contract.text }}</span>
          <span class="contract-progress">
            {{ contract.done ? 'rempli' : `${formatAmount(contract.progress)} / ${contract.goal}` }}
          </span>
          <span v-if="!contract.done" class="muted contract-left">encore {{ formatDuration(contract.endsAt - now) }}</span>
        </li>
      </ul>
    </article>

    <article class="plaque">
      <header class="plaque-head">
        <span class="plaque-icon" aria-hidden="true">{{ invasion?.theme.icon ?? '🛡️' }}</span>
        <div>
          <h3 class="plaque-name">Invasion de monstres</h3>
          <p v-if="invasion" class="plaque-level">{{ invasion.theme.name }} · encore {{ formatDuration(invasion.endsAt - now) }}</p>
          <p v-else-if="upcomingInvasion" class="plaque-level">
            Prochaine : {{ upcomingInvasion.theme.name }} · dans {{ formatDuration(upcomingInvasion.startsAt - now) }}
          </p>
        </div>
      </header>
      <p class="muted">
        Chaque week-end, et pendant les fêtes, une bande sur deux qui apparaît est un envahisseur (repère
        {{ invasion?.theme.icon ?? upcomingInvasion?.theme.icon }} sur la carte) : deux fois plus de butin, et 2 points pour la Grande
        Chasse. À la fin de l’invasion, ceux qui restent s’en vont.
      </p>
    </article>

    <article class="plaque">
      <header class="plaque-head">
        <span class="plaque-icon" aria-hidden="true">⚔️</span>
        <div>
          <h3 class="plaque-name">Le grand assaut</h3>
          <p class="plaque-level">{{ formatDate(assault.at) }} · dans {{ formatDuration(assault.at - now) }}</p>
        </div>
      </header>
      <p v-if="assault.open" class="muted">
        Chaque samedi, {{ ASSAULT_RAIDS }} raids d’un niveau de plus arrivent ensemble à ta cité, même sous la Brume d’oubli. Chacun
        repoussé (aux portes ou en chemin) rapporte 2 heures de production, en plus de son butin.
      </p>
      <p v-else class="muted">
        Le grand assaut ne vise que les cités qui attirent déjà les raids : {{ say('dès le Château') }} niveau {{ RAID_CASTLE_LEVEL }}.
      </p>
    </article>

    <p v-if="!festival" class="muted">
      Prochaine fête : <span aria-hidden="true">{{ upcomingFestival.def.icon }}</span> {{ upcomingFestival.def.name }} ({{
        upcomingFestival.def.holiday
      }}), {{ formatDate(upcomingFestival.startsAt) }}.
    </p>

    <section v-if="rewards.length" class="rewards" aria-labelledby="rewards-title">
      <h3 id="rewards-title" class="sub-title">Dernières récompenses</h3>
      <ul>
        <li v-for="(reward, i) in rewards" :key="i">
          <span class="reward-title">{{ rewardTitle(reward) }}</span>
          <span class="muted"> · {{ resourcesText(reward.resources, reward.stones) }}</span>
        </li>
      </ul>
    </section>
  </section>
</template>

<style scoped>
.events {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.title {
  font: 700 1.4rem/1.1 var(--font-display);
  margin: 0;
}

.festival {
  padding: 0.6rem 0.8rem;
  border: 1px solid var(--gilt);
  border-radius: var(--radius);
  color: var(--parchment);
}

.festival strong,
.feast .plaque-name {
  color: var(--gilt);
}

.track {
  position: relative;
  height: 0.6rem;
  border-radius: 999px;
  background: var(--stone-raised);
}

.track-fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: inherit;
  background: var(--gilt);
}

.track-mark {
  position: absolute;
  top: -0.2rem;
  width: 0.15rem;
  height: 1rem;
  margin-left: -0.075rem;
  background: var(--faded);
}

.track-mark.reached {
  background: var(--parchment);
}

.tiers,
.contracts,
.rewards ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-variant-numeric: tabular-nums;
}

.tiers li,
.contracts li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.2rem 0.6rem;
}

.tier-mark {
  display: inline-grid;
  place-items: center;
  width: 1.4rem;
  height: 1.4rem;
  border-radius: 50%;
  border: 1px solid var(--seam);
  font-size: 0.8rem;
}

.reached .tier-mark {
  border-color: var(--gilt);
  color: var(--gilt);
}

.tier-points {
  font-weight: 700;
  min-width: 4.5rem;
}

.tier-hours,
.contract-left {
  font-size: 0.85rem;
}

.contract-text {
  flex: 1 1 12rem;
}

.contract-progress {
  font-weight: 700;
}

.done {
  color: var(--faded);
}

.done .contract-progress {
  color: var(--heal);
}

.sub-title {
  font: 700 1rem/1.2 var(--font-body);
  margin: 0 0 0.4rem;
}
</style>
