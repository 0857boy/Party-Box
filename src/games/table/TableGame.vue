<script setup lang="ts">
import { computed, ref } from 'vue'
import { Trash2 } from '@lucide/vue'
import { gamesRegistry } from '@/app/config/gamesRegistry'
import GameHeader from '@/components/game/GameHeader.vue'
import SetupFlow from '@/components/game/SetupFlow.vue'
import GameButton from '@/components/ui/GameButton.vue'
import PlayerRosterHistory from '@/components/player/PlayerRosterHistory.vue'
import { getSharedPlayerNames, normalizeRosterForGame, rememberPlayerRoster } from '@/stores/playerRosters'
import BombRound from './BombRound.vue'
import SecretRound from './SecretRound.vue'

const props = defineProps<{ game: 'bomb' | 'sync' | 'influence' }>()
const info = gamesRegistry.find(g => g.id === props.game)!
const { minPlayers: min, maxPlayers: max } = info
const names = ref(getSharedPlayerNames(['玩家 1','玩家 2','玩家 3','玩家 4'],min,max))
const playing = ref(false)
const clean = computed(() => names.value.map(n => n.trim()))
const valid = computed(() => clean.value.every(Boolean) && new Set(clean.value.map(n => n.toLowerCase())).size === names.value.length)
const rules = {
  bomb: '說出符合主題的新答案後，直接把手機遞給下一位，不用按螢幕。爆炸後點選手上拿著手機的人，由他開始下一輪。三輪後中招最少的人贏。',
  sync: '全桌選一題，每人偷看一個不重複的數字。數字越大，例子越符合題目。大家自由舉例，不透露數字或數量。一起拖曳名字從小排到大，全對就過關！',
  influence: '主持人和內鬼知道謎底。平民（提問者）和內鬼有 5 分鐘自由提問，主持人只能答是、否或不知道。按「我要猜答案」選名字，口頭猜答，由主持人判定。猜錯可以再猜，超時全員落敗。猜中後全員同時指認，主持人不能被選，平票重投。抓到內鬼，平民與主持人獲勝，否則內鬼獲勝。'
}
function start(){
  if (!valid.value) return
  names.value = clean.value
  rememberPlayerRoster(names.value)
  playing.value = true
}
</script>
<template>
  <div class="game-page">
    <GameHeader :title="info.name" :step="playing ? info.eyebrow : '遊戲設定'" :back="!playing" />
    <div v-if="!playing" class="setup-layout page-container page-container--game">
      <section class="setup-intro"><details class="undercover-rules-details">
        <summary>玩法說明</summary><p>{{ rules[game] }}</p>
      </details></section>
      <SetupFlow :player-count="names.length" :min-players="min" :max-players="max" :steps="['玩家']"
        :summary="info.eyebrow" @submit="start" @remove-player="names.pop()"
        @add-player="names = normalizeRosterForGame(names,names.length+1,max)">
        <template #quick>
          <div class="table-intro"><component :is="info.icon" :size="42"/><strong>{{ info.description }}</strong></div>
          <p class="setup-mode-hint">{{ names.join('、') }}</p>
          <p v-if="!valid" role="alert">請編輯玩家，填入不重複的名字。</p>
        </template>
        <section class="setup-panel">
          <div class="player-inputs">
            <label v-for="(_,i) in names" :key="i" class="player-input">
              <span>{{ i+1 }}</span><input v-model="names[i]" maxlength="18" :aria-label="'玩家 '+(i+1)+' 名稱'"/>
              <button type="button" :disabled="names.length<=min" :aria-label="'移除玩家 '+(i+1)" @click="names.splice(i,1)"><Trash2 :size="18"/></button>
            </label>
          </div>
          <PlayerRosterHistory @select="names=normalizeRosterForGame($event,min,max)" />
        </section>
        <template #action><GameButton type="submit" block :disabled="!valid">開始遊戲</GameButton></template>
      </SetupFlow>
    </div>
    <div v-else class="table-play">
      <BombRound v-if="game==='bomb'" :names="names"/>
      <SecretRound v-else :names="names" :game="game"/>
      <GameButton variant="ghost" size="compact" @click="playing=false">回到設定</GameButton>
    </div>
  </div>
</template>
<style>
.table-play {width:min(92%,590px);margin:0 auto;padding:clamp(12px,4vh,48px) 0 100px;display:grid;grid-template-columns:minmax(0,1fr);gap:16px;text-align:center;overflow-wrap:anywhere}
.table-intro {display:flex;align-items:center;gap:18px;padding:16px 0;font-size:1.1rem;line-height:1.6}
.table-intro svg {color:var(--game-primary);flex:none}
.table-play h1,.table-play p {margin:0}
.table-play p {line-height:1.6;color:var(--game-text-muted)}
.table-board {display:grid;grid-template-columns:minmax(0,1fr);justify-items:center;gap:18px;padding:clamp(20px,5vh,48px) 16px;border-radius:26px;background:radial-gradient(ellipse at top,var(--game-glow),transparent 80%),var(--game-surface);border:1px solid var(--game-card-border)}
.table-board h1 {font-size:clamp(2rem,8vw,3.5rem);line-height:1.25}
.table-play strong {color:var(--game-primary);font-size:1.25rem}
.table-play .pass-device {margin:auto;width:100%}
</style>
