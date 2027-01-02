<script setup lang="ts">
import { computed, ref } from 'vue'
import { FORT_HITS, HERO_REST_SECONDS, STARVATION_ATTACK_MALUS, UNIT_IDS, type Army } from '../game/config'
import { bossOf, armySize, foeLoot, getHeroDef, loadSize, postText, type BattleReport, type GameState, type HeroGain } from '../game/rules'
import { describeBattle, foesName, postTitle, reportTitle, soloReport, voiced, wipedOut, woundedNote } from './battleLog'
import { agree, of, playerName, plural } from '../game/words'
import { attributesText, formatAgo, formatAmount, formatArmy, formatDuration, formatMonsters, resourcesText } from './format'
import { damageText } from './damage'
import { playersText } from './world'
import { heroWords } from './stats'
import BossNotes from './BossNotes.vue'
import ItemLine from './ItemLine.vue'
import ScoutReports from './ScoutReports.vue'
import { useRace, useSpeech } from './speech'

const say = useSpeech()
const race = useRace()

// Les derniers rapports de bataille, du plus récent au plus ancien, avec le journal de chaque combat.
// Un siège se raconte du point de vue de la cité : ses défenseurs, ses gardes, ses blessés soignés. Un second onglet
// garde les rapports d'éclaireurs. `scouts` : il s'ouvre sur eux (le dernier rapport venu en est un).
const props = defineProps<{ state: GameState; now: number; scouts?: boolean }>()
const emit = defineEmits<{ boss: [band: number] }>()
const tab = ref<'battles' | 'scouts' | 'bosses'>(props.scouts ? 'scouts' : 'battles')

const malusPercent = Math.round(STARVATION_ATTACK_MALUS * 100)
// Le journal de chaque rapport, dans le même ordre que les rapports.
const stories = computed(() => props.state.reports.map(describeBattle))

/** Ce qu'a gagné le héros : « Ysolde de Valcourt gagne 40 XP et passe au niveau 3 ! », et s'il est blessé. */
function heroText(gain: HeroGain): string {
  const hero = getHeroDef(gain.hero)
  const levelUp = gain.levelsGained > 0 ? ` et passe au niveau ${gain.level} !` : '.'
  const words = heroWords(hero)
  const rest = gain.wounded
    ? ` Blessé${words.e}, ${words.il} se repose ${Math.round(HERO_REST_SECONDS / 60)} minutes avant de se battre de nouveau en personne.`
    : ''
  const boss = gain.trophy && bossOf(gain.trophy)
  const trophy = boss
    ? ` Trophée : ${boss.trophy.icon} ${boss.trophy.name} (${attributesText(boss.trophy.attributes)}), pour toujours.`
    : ''
  return `${hero.icon} ${hero.name} gagne ${formatAmount(gain.xp)} XP${levelUp}${rest}${trophy}`
}

/** Ce qu'a vécu le dragon : « 🐉 Le dragon gagne 120 XP et passe au niveau 2 ! » */
function dragonText(report: BattleReport): string {
  const gain = report.dragon
  if (!gain) return ''
  const levelUp = gain.levelsGained > 0 ? ` et passe au niveau ${gain.level} !` : '.'
  // Il se repose quand il est tombé, ou quand son escorte est tombée : parti avec elle, il ne se bat pas sans elle.
  const fell = report.rounds.some((round) => round.dragonFell)
  const rest = !gain.wounded
    ? ''
    : fell
      ? ' Blessé, il regagne son aire pour se reposer.'
      : ' Resté seul quand son escorte est tombée, il regagne son aire pour se reposer.'
  return `🐉 Le dragon gagne ${formatAmount(gain.xp)} XP${levelUp}${rest}`
}

/** Pourquoi une victoire dehors n'a pas rapporté tout le butin, ou '' si l'armée a tout emporté. */
function lootLeft(report: BattleReport): string {
  if (report.siege || loadSize(report.loot) >= loadSize(foeLoot(report.foe)) - 0.5) return ''
  if (soloReport(report)) return wipedOut(report) ? 'tombé, il n’a rien emporté' : 'ton dragon n’a pas pu tout emporter'
  return !wipedOut(report) ? 'ton armée n’a pas pu tout emporter' : 'plus personne n’était debout pour l’emporter'
}

/** Les défenseurs tombés pendant un siège : ceux qu'on a relevés ensuite, et ceux perdus pour de bon. */
function fallen(report: BattleReport): Army {
  const army = { ...report.lost }
  for (const id of UNIT_IDS) army[id] += report.siege?.healed[id] ?? 0
  return army
}

/** Des troupes du joueur, avec les noms de son peuple (celles des autres joueurs gardent ceux de tous). */
const ownArmy = (army: Army) => say(formatArmy(army))

/** Qui défendait la cité : « 🛡️ Guerriers 30 + 🧱 16 gardes des Remparts ». */
function defendersText(report: BattleReport): string {
  const troops = ownArmy(report.sent)
  const guards = report.siege?.guards ? `🧱 ${report.siege.guards} ${say('gardes des Remparts')}` : ''
  const golem = report.siege?.golem ? '🗿 le Golem de garde' : ''
  return [troops, guards, golem].filter(Boolean).join(' + ') || 'personne'
}

/** L'autre camp d'une bataille contre un autre joueur : ses troupes, ses gardes, son héros, son dragon. */
function opponentText(report: BattleReport): string {
  const war = report.war
  if (!war) return ''
  // La garnison d'un poste : chacune de ses armées, et son joueur.
  if (war.armies) {
    if (war.armies.length === 0) return 'personne'
    return war.armies
      .map(
        (army) =>
          `${playerName(army.player)} : ${formatArmy(army.troops)}${army.hero ? ` + ${getHeroDef(army.hero).icon}` : ''}${army.dragon ? ' + 🐉' : ''}`,
      )
      .join(' ; ')
  }
  const guards = war.guards ? `🧱 ${war.guards} ${say('gardes des Remparts')}` : ''
  const hero = war.hero ? `${getHeroDef(war.hero).icon} ${getHeroDef(war.hero).name}` : ''
  const dragon = war.dragon ? '🐉 son dragon' : ''
  const golem = war.golem ? '🗿 son Golem de garde' : ''
  return [formatArmy(war.troops), guards, golem, hero, dragon].filter(Boolean).join(' + ') || 'personne'
}

/** Ce qu'est devenu le poste que ton armée a emporté : la tour abattue, le fort entamé ou abattu. */
function fateText(report: BattleReport): string {
  const fate = report.fate
  if (report.foe.type !== 'post' || !fate) return ''
  if (report.foe.post.type === 'place') return 'Sa garnison est chassée : les victoires de ta guilde sur ses gardiens comptent de nouveau.'
  if (fate.fell) {
    return report.foe.post.kind === 'fort'
      ? 'Le fort est tombé, et tout le territoire de sa guilde avec lui.'
      : 'La tour est tombée, avec la terre qu’elle tenait.'
  }
  return fate.counted
    ? `Le fort est entamé : ${plural(fate.hits ?? 0, 'victoire')} sur ${FORT_HITS}.`
    : 'Le fort avait déjà cédé une victoire il y a peu : il n’est pas entamé davantage.'
}

/** Ce que l'autre camp a perdu : ses troupes abattues, et les gardes de ses Remparts. */
function opponentLosses(report: BattleReport): string {
  const war = report.war
  if (!war) return ''
  const guards = war.guardsLost ? `🧱 ${war.guardsLost} ${say('gardes des Remparts')}` : ''
  const golem = war.golem === 'broken' ? '🗿 son Golem de garde' : ''
  const dragon = war.dragonFell ? '🐉 son dragon' : ''
  return [formatArmy(war.lost), guards, golem, dragon].filter(Boolean).join(' + ') || 'aucune'
}
</script>

<template>
  <section class="reports-panel" aria-labelledby="reports-title">
    <div class="tabs" role="tablist">
      <button type="button" class="tab" role="tab" :aria-selected="tab === 'battles'" @click="tab = 'battles'">⚔️ Batailles</button>
      <button type="button" class="tab" role="tab" :aria-selected="tab === 'scouts'" @click="tab = 'scouts'">🔭 Éclaireurs</button>
      <button type="button" class="tab" role="tab" :aria-selected="tab === 'bosses'" @click="tab = 'bosses'">💀 Boss</button>
    </div>
    <template v-if="tab === 'scouts'">
      <h2 id="reports-title" class="section-title">Rapports d’éclaireurs</h2>
      <ScoutReports :state="state" :now="now" />
    </template>
    <template v-else-if="tab === 'bosses'">
      <h2 id="reports-title" class="section-title">Carnet des boss</h2>
      <BossNotes :state="state" :now="now" @show="emit('boss', $event)" />
    </template>
    <template v-else>
      <h2 id="reports-title" class="section-title">Rapports de bataille</h2>
      <p v-if="state.reports.length === 0" class="muted">Aucune bataille pour l’instant.</p>
      <ol v-else class="reports">
        <li
          v-for="(report, index) in state.reports"
          :key="`${report.at}-${report.army ?? 'cite'}-${index}`"
          class="report"
          :class="{ siege: report.siege, trap: report.foe.type === 'trap' }"
        >
          <!-- Un piège du grand campement : pas de bataille, seulement des pertes. -->
          <template v-if="report.foe.type === 'trap'">
            <p>
              <strong class="lost">{{ reportTitle(report) }}</strong>
              <span class="muted"> · {{ formatAgo(now - report.at) }}</span>
            </p>
            <p>Ton armée est tombée dans un piège caché du grand campement. Il est désarmé jusqu’au repeuplement.</p>
            <p>Troupes : {{ ownArmy(report.sent) }}</p>
            <p>Pertes : {{ ownArmy(report.lost) || 'aucune' }}</p>
            <p v-if="woundedNote(report)" class="muted">🩹 {{ say(woundedNote(report)) }}</p>
            <p v-if="armySize(report.lost) >= armySize(report.sent)" class="lost">Toute l’armée est tombée.</p>
            <p v-if="report.dragon?.wounded" class="lost">🐉 Resté seul, le dragon regagne son aire pour s’y reposer.</p>
          </template>
          <template v-else>
            <p>
              <strong :class="report.outcome === 'victory' ? 'won' : 'lost'">{{ reportTitle(report) }}</strong>
              · {{ foesName(report) }}
              <template v-if="report.ambush">· <strong class="lost">embuscade</strong></template>
              <span class="muted">· {{ formatAgo(now - report.at) }}</span>
            </p>
            <p v-if="report.war?.missed && report.foe.type === 'post'" class="muted">
              {{ voiced(report, 'Le poste visé n’était plus là : il était tombé, démoli ou repris. Ton armée attend sur place.') }}
            </p>
            <p v-else-if="report.war?.missed && report.field" class="muted">
              {{
                voiced(
                  report,
                  'L’armée visée a échappé à la tienne : hors de vue, rentrée à sa cité ou à l’abri. Ton armée s’est arrêtée là où elle était.',
                )
              }}
            </p>
            <p v-else-if="report.war?.missed" class="muted">
              {{
                voiced(
                  report,
                  'La cité visée n’était plus là : elle avait changé de place, ou n’existait plus. Ton armée rentre sans combattre.',
                )
              }}
            </p>
            <p v-else-if="report.post" class="muted">
              🛡️ Ton armée gardait {{ postText(report.post) }} : {{ plural(report.rounds.length, 'manche') }},
              {{ agree(report.rounds.length, 'jouée') }} d’un coup à l’arrivée de l’assaillant.
            </p>
            <p v-else-if="report.foe.type === 'post'" class="muted">
              {{ postTitle(report.foe) }} :
              <template v-if="report.rounds.length === 0">personne ne le gardait.</template>
              <template v-else>
                {{ plural(report.rounds.length, 'manche') }} contre sa garnison, {{ agree(report.rounds.length, 'jouée') }}
                {{ voiced(report, 'd’un coup à l’arrivée de ton armée.') }}
              </template>
            </p>
            <p v-else-if="report.siege && report.rounds.length === 0" class="muted">
              Personne ne défendait la cité : ni troupes, ni {{ say('gardes sur les Remparts') }}.
            </p>
            <p v-else-if="report.field" class="muted">
              {{ voiced(report, report.field === 'attack' ? 'Ton armée a rattrapé la sienne' : 'Son armée a attaqué la tienne') }} en pleine
              carte : {{ plural(report.rounds.length, 'manche') }}, en {{ formatDuration(report.at - report.startedAt) }}.
            </p>
            <p v-else-if="report.foe.type === 'player'" class="muted">
              {{ report.siege ? 'Aux portes de la cité' : `Aux portes de la cité ${of(playerName(report.foe))}` }} :
              {{ plural(report.rounds.length, 'manche') }}, {{ agree(report.rounds.length, 'jouée') }} d’un coup à l’arrivée
              {{ soloReport(report) ? 'du dragon' : 'de l’armée' }}.
            </p>
            <p v-else class="muted">
              <template v-if="report.siege">Aux portes de la cité : </template>
              {{ plural(report.rounds.length, 'manche') }}, en {{ formatDuration(report.at - report.startedAt) }}.
            </p>
            <template v-if="report.siege">
              <p>Défenseurs : {{ defendersText(report) }}</p>
              <p v-if="armySize(report.siege.healed)">
                Tombés : {{ ownArmy(fallen(report)) }}
                <span class="muted">
                  · relevés après le siège : {{ ownArmy(report.siege.healed) }} · perdus pour de bon :
                  {{ ownArmy(report.lost) || 'aucun' }}
                </span>
              </p>
              <p v-else>Pertes : {{ ownArmy(report.lost) || 'aucune' }}</p>
              <p v-if="woundedNote(report)" class="muted">🩹 {{ say(woundedNote(report)) }}</p>
              <p v-if="report.siege.guardsLost">
                Gardes tombés : {{ report.siege.guardsLost }}
                <span class="muted">· d’autres les remplacent pour le prochain siège</span>
              </p>
              <p v-if="report.siege.golem === 'broken'">
                Le Golem de garde s’est brisé
                <span class="muted">· il se relève pour le prochain siège, tant que le sort agit</span>
              </p>
            </template>
            <p v-else-if="soloReport(report)">Envoyé : 🐉 ton dragon, seul</p>
            <template v-else>
              <p>Envoyés : {{ ownArmy(report.sent) }}</p>
              <p>Pertes : {{ ownArmy(report.lost) || 'aucune' }}</p>
              <p v-if="woundedNote(report)" class="muted">🩹 {{ say(woundedNote(report)) }}</p>
            </template>
            <template v-if="report.war">
              <template v-if="!report.war.missed && (report.foe.type !== 'post' || report.rounds.length > 0)">
                <p>
                  {{
                    report.field
                      ? 'En face'
                      : report.siege || report.post
                        ? 'L’assaillant'
                        : report.foe.type === 'post'
                          ? 'La garnison'
                          : 'Les défenseurs'
                  }}
                  :
                  {{ opponentText(report) }}
                </p>
                <p>Abattus : {{ opponentLosses(report) }}</p>
              </template>
              <p v-if="fateText(report)" :class="report.fate?.fell || report.fate?.counted ? 'won' : 'muted'">{{ fateText(report) }}</p>
              <p v-if="report.field && report.outcome === 'victory'" class="won">
                Pris à l’autre armée : {{ resourcesText(report.loot) || 'rien' }}
              </p>
              <p v-else-if="report.field && (report.outcome === 'defeat' || report.outcome === 'retreat')" class="lost">
                Si {{ soloReport(report) ? 'ton dragon' : 'ton armée' }} transportait quelque chose, c’est resté sur place.
              </p>
              <p v-else-if="!report.siege && !report.post && report.foe.type === 'player' && report.outcome === 'victory'" class="won">
                Pillé : {{ resourcesText(report.loot) || 'rien' }}
                <span class="muted">· {{ soloReport(report) ? 'ton dragon' : 'ton armée' }} le rapporte à la cité</span>
              </p>
            </template>
            <p v-else>Monstres vaincus : {{ formatMonsters(report.enemyLost) || 'aucun' }}</p>
            <p v-if="(report.outcome === 'victory' || resourcesText(report.loot)) && !report.war">
              Butin : {{ resourcesText(report.loot) || 'rien' }}
              <span v-if="report.siege" class="muted">· déjà dans tes réserves</span>
              <span v-else-if="lootLeft(report)" class="muted">· {{ lootLeft(report) }}</span>
            </p>
            <p v-if="report.siege && resourcesText(report.siege.plunder)" class="lost">Pillé : {{ resourcesText(report.siege.plunder) }}</p>
            <p v-if="report.siege && damageText(race(), report.siege.damage)" class="lost">
              Dégâts : {{ damageText(race(), report.siege.damage) }}
            </p>
            <p v-if="report.comrades?.length" class="muted">🤝 Avec {{ playersText(report.comrades) }} : vous avez combattu ensemble.</p>
            <div v-if="report.items?.length" class="found">
              <p class="won"><span aria-hidden="true">🎁</span> Trouvé, envoyé au coffre de la cité :</p>
              <ItemLine v-for="item in report.items" :key="item.id" :item="item" />
            </div>
            <p v-if="report.hero" :class="{ won: report.hero.levelsGained > 0, lost: report.hero.wounded }">{{ heroText(report.hero) }}</p>
            <p v-if="report.dragon" :class="{ won: report.dragon.levelsGained > 0, lost: report.dragon.wounded }">
              {{ dragonText(report) }}
            </p>
            <p v-if="report.starving" class="lost">Tes troupes avaient faim : {{ malusPercent }} % d’attaque en moins.</p>
            <details v-if="report.rounds.length" class="journal">
              <summary>Journal du combat</summary>
              <div class="journal-body">
                <p class="muted">{{ say(stories[index].advantages) }}</p>
                <ol class="rounds">
                  <li v-for="round in stories[index].rounds" :key="round.title">
                    <strong>{{ round.title }}.</strong> {{ say(round.text) }}
                  </li>
                </ol>
                <p>
                  <strong>{{ stories[index].ending }}</strong>
                </p>
              </div>
            </details>
          </template>
        </li>
      </ol>
    </template>
  </section>
</template>

<style scoped>
.found {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.reports-panel {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.reports {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.report {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.9rem 1rem;
  background: var(--stone);
  border: 1px solid var(--seam);
  border-radius: var(--radius);
  font-variant-numeric: tabular-nums;
}

/* Un siège : la bataille s'est jouée aux portes de la cité. */
.report.siege {
  border-left: 4px solid var(--map-wall);
}

/* Un piège du grand campement. */
.report.trap {
  border-left: 4px solid var(--ember);
}

.journal {
  margin-top: 0.4rem;
}

.journal summary {
  width: fit-content;
  padding-block: 0.25rem;
  color: var(--gilt);
  font-weight: 700;
  cursor: pointer;
}

.journal summary:focus-visible {
  outline: 2px solid var(--parchment);
  outline-offset: 2px;
}

.journal-body {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding-top: 0.5rem;
}

.rounds {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.won {
  color: var(--gilt);
}

.lost {
  color: var(--ember);
}
</style>
