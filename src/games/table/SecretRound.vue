<script setup lang="ts">
import FaceGate from '@/face/FaceGate.vue'
import { computed, ref } from 'vue'
import { shuffleItems } from '@/engine/wordDeck'
import PassDevice from '@/components/game/PassDevice.vue'
import HoldToReveal from '@/components/game/HoldToReveal.vue'
import GameButton from '@/components/ui/GameButton.vue'
import { useCountdownTimer } from '@/composables/useCountdownTimer'
import { MicVocal, VenetianMask, Search } from '@lucide/vue'
import { topics } from './topics'
import OrderList from './OrderList.vue'

const props=defineProps<{game:'sync'|'influence',names:string[]}>()
const sync=props.game==='sync'
const seats=props.names.map((_,i)=>i)
const phase=ref<'choose'|'pass'|'hold'|'secret'|'sort'|'ready'|'ask'|'guess'|'vote'|'result'>('pass')
const cursor=ref(0)
const host=ref(0)
const insider=ref(0)
const accused=ref(-1)
const order=ref<number[]>([])
const numbers=ref<number[]>([])
const words='吹風機 溫泉 珍珠奶茶 聖誕樹 口香糖 爆米花 便利商店 電梯 牙膏 安全帽 摩天輪 口罩 鬧鐘 悠遊卡 水餃 衛生紙 電鍋 發票 垃圾車 蚊子 斑馬線 火鍋 雨傘 飛機 消防車 行李箱 手銬 企鵝 仙人掌 吉他 耳機 章魚 地震 泳池 冰箱 筷子 刮刮樂 金魚 相機 望遠鏡 吸塵器 紅包 洗衣機 雞蛋糕 垃圾桶 滑板 壽司 鑰匙 眼鏡 蠟燭 鳳梨 打火機 電影院 釣魚 牙刷 隧道'.split(' ')
let answers=shuffleItems(words)
let deck=shuffleItems(topics)
const choices=ref<string[]>([])
const topic=ref('')
const icons={主持人:MicVocal,內鬼:VenetianMask,提問者:Search}
const answer=ref('')
const quizSeconds = 300
const guesser = ref(-1)
const missed = ref(false)
const players = computed(() => seats.filter(id => id !== host.value))
const {start,stop,secondsLeft}=useCountdownTimer(quizSeconds,()=>phase.value='result')
const displayTime = computed(() => {
  const remaining = phase.value === 'ready' ? quizSeconds : secondsLeft.value
  return Math.floor(remaining/60) + ':' + String(remaining%60).padStart(2,'0')
})
function deal(){
  cursor.value=0
  phase.value='pass'
  accused.value=-1
  guesser.value=-1
  missed.value=false
  order.value=shuffleItems(seats)
  if(sync){
    phase.value='choose'
    if(deck.length<2) deck=shuffleItems(topics)
    choices.value=deck.splice(0,2)
    numbers.value=shuffleItems(Array.from({length:100},(_,i)=>i+1)).slice(0,seats.length)
  } else {
    if(!answers.length) answers=shuffleItems(words)
    answer.value=answers.pop()!
    host.value=order.value[0]!
    insider.value=order.value[1]!
  }
}
deal()
const role=computed(()=>cursor.value===host.value?'主持人':cursor.value===insider.value?'內鬼':'提問者')
const sorted=computed(()=>order.value.every((id,i,a)=>!i || numbers.value[a[i-1]!]! < numbers.value[id]!))
function next(){
  if(cursor.value+1===seats.length) phase.value=sync?'sort':'ready'
  else {cursor.value++;phase.value='pass'}
}
let deadline=0
function ask(){
  deadline=Date.now()+quizSeconds*1000
  phase.value='ask'
  start()
}
function judge(correct:boolean){
  if (phase.value !== 'guess' || guesser.value < 0) return
  if (Date.now() >= deadline) {
    stop()
    phase.value='result'
  } else if (correct) {
    stop()
    phase.value='vote'
  } else {
    missed.value=true
    guesser.value=-1
    phase.value='ask'
  }
}
const owner = computed(() => ['pass','hold','secret'].includes(phase.value) ? props.names[cursor.value] : undefined)
</script>
<template>
  <FaceGate :key="owner ? cursor : -1" :name="owner" :offer="phase === 'pass'" @unlock="phase='secret'" @lock="phase='pass'">
  <section v-if="phase==='choose'" class="table-board">
    <strong>全桌一起選一題</strong>
    <p>數字越大，例子就要越符合題目。只能舉例，不能說出數字、價格或數量。</p>
    <GameButton v-for="q in choices" :key="q" block variant="secondary" @click="topic=q;phase='pass'">{{ q }}</GameButton>
  </section>
  <PassDevice v-else-if="phase==='pass'" :player-name="names[cursor]!" :current="cursor+1" :total="names.length" @ready="phase='hold'"/>
  <section v-else-if="phase==='hold'" class="table-board">
    <strong>{{ names[cursor] }}</strong><h1>只有你能看</h1>
    <HoldToReveal :label="sync?'按住查看數字':'按住以揭露身份'" @revealed="phase='secret'"/>
  </section>
  <template v-else-if="sync">
    <strong class="question">{{ topic }}</strong>
    <section v-if="phase==='secret'" class="table-board">
      <strong>{{ names[cursor] }} 的秘密數字</strong>
      <h1 class="number">{{ numbers[cursor] }}</h1>
      <p>從 1 到 100，越大越符合題目。想好例子，蓋牌後再說。</p>
      <GameButton block @click="next">記好了，蓋牌</GameButton>
    </section>
    <template v-else>
      <h1>{{ phase==='sort'?'一起從小排到大':sorted?'全員默契過關！':'差一點！' }}</h1>
      <p>{{ phase==='sort'?'自由舉例，不報數。越符合題目排越後面，拖曳名字或按箭頭調整。':'橘色標出比前一張小的數字。' }}</p>
      <OrderList v-model="order" :names="names" :numbers="phase==='result'?numbers:undefined"/>
      <GameButton v-if="phase==='sort'" block @click="phase='result'">鎖定並揭曉</GameButton>
      <GameButton v-else block @click="deal">再來一題</GameButton>
    </template>
  </template>
  <section v-else class="table-board">
    <template v-if="phase==='secret'">
      <div class="identity">
        <small>{{ names[cursor] }}</small>
        <strong><component :is="icons[role]" :size="56" :stroke-width="1.6" aria-hidden="true"/>{{ role }}</strong>
        <span>{{ role==='主持人'?'你負責回答':role==='內鬼'?'你要暗中引導':'你要提問推理' }}</span>
      </div>
      <h1>{{ role==='提問者'?'找出謎底':answer }}</h1>
      <p>{{ role==='主持人'?'記住謎底，只能回答是、否或不確定。':role==='內鬼'?'假裝不知道，用問題把大家帶向謎底，別被發現。':'問是非題來縮小範圍，留意誰總能問到關鍵。' }}</p>
      <GameButton block @click="next">記好了，蓋牌</GameButton>
    </template>
    <template v-else-if="phase==='ready'||phase==='ask'||phase==='guess'">
      <strong>主持人 · {{ names[host] }}</strong>
      <h1>{{ displayTime }}</h1>
      <template v-if="phase==='guess'">
        <strong>誰要猜答案？</strong>
        <p>點選名字，直接說出答案。倒數繼續。</p>
        <div class="suspects">
          <GameButton v-for="i in players" :key="i" :aria-pressed="guesser===i"
            :variant="guesser===i?'primary':'secondary'" @click="guesser=i">{{ names[i] }}</GameButton>
        </div>
        <template v-if="guesser>=0">
          <p>請主持人判定 {{ names[guesser] }} 的答案</p>
          <GameButton block @click="judge(true)">猜對了，進入指認</GameButton>
          <GameButton block variant="secondary" @click="judge(false)">猜錯了，繼續問</GameButton>
        </template>
        <GameButton variant="ghost" @click="guesser=-1;phase='ask'">返回問答</GameButton>
      </template>
      <template v-else>
        <strong v-if="missed" role="status">沒猜中，再試一次！</strong>
        <p>自由問是非題，主持人只答「是」「否」「不知道」。隨時可以猜答案，猜錯可再猜，超時全員落敗。</p>
        <GameButton v-if="phase==='ready'" block @click="ask">開始問答</GameButton>
        <GameButton v-else block @click="missed=false;phase='guess'">我要猜答案</GameButton>
      </template>
    </template>
    <template v-else-if="phase==='vote'">
      <strong>謎底 · {{ answer }}</strong><h1>誰在帶風向？</h1>
      <strong>{{ names[guesser] }} 猜中了！</strong>
      <p>猜中的人也可能是內鬼。回想誰問了關鍵問題，全員倒數三秒同時指人，平票就針對同票者重投。點選最高票者揭曉。</p>
      <div class="suspects">
        <GameButton v-for="i in players" :key="i" variant="secondary" @click="accused=i;phase='result'">{{ names[i] }}</GameButton>
      </div>
    </template>
    <template v-else>
      <strong>謎底 · {{ answer }}</strong>
      <h1>{{ accused<0?'超時，全員落敗':accused===insider?'平民與主持人獲勝！':'內鬼獲勝！' }}</h1>
      <p v-if="accused>=0">大家指認了 {{ names[accused] }}</p>
      <strong>內鬼 · {{ names[insider] }}</strong>
      <GameButton block @click="deal">再來一題</GameButton>
    </template>
  </section>
  </FaceGate>
</template>
<style scoped>
.table-play .question {font-size:1.5rem;line-height:1.4}
.identity {display:grid;justify-items:center;gap:8px}
.identity small {font-size:1rem;color:var(--game-text-muted)}
.identity strong {display:flex;align-items:center;gap:14px;font-size:clamp(2rem,9vw,3rem)}
.identity span {font-size:1.2rem;font-weight:800}
.table-board .number {font-size:clamp(5rem,16vh,9rem)}
.suspects{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%}
</style>
