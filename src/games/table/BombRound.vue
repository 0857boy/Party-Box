<script setup lang="ts">
import { onBeforeUnmount, ref, computed, watch } from 'vue'
import { renderBoom, renderTicks } from './boom'
import { Bomb, Zap } from '@lucide/vue'
import GameButton from '@/components/ui/GameButton.vue'
import { shuffleItems } from '@/engine/wordDeck'
import { useAudioManager } from '@/composables/useAudioManager'
import { useCountdownTimer } from '@/composables/useCountdownTimer'

const props = defineProps<{names:string[]}>()
const topics = '夜市小吃 早餐店會賣的東西 可以加進火鍋的料 有殼的東西 超商冰箱裡的東西 手搖飲配料 遲到的理由 婚禮上看得到的東西 會叫的動物 兩個字的水果 可以穿在身上的東西 洗澡會用到的東西 能坐人的交通工具 紅色的東西 會發出怪聲的東西 上課偷做的事 不想收到的生日禮物 約會不能做的事 冰箱裡的常客 放假最想做的事 停電時用得上的東西 廁所裡的東西 圓形的食物 身上成雙的部位 會飛的東西 KTV必點歌曲 小時候怕的東西 便當配菜 海裡的生物 旅行會忘記帶的東西 讓人睡不著的事 不用插電的玩具'.split(' ')
let deck = shuffleItems(topics)
const topic = ref('')
const hits = ref<number[]>([])
const pending = ref(false)
let blast: AudioBuffer | undefined
const starter = ref(Math.floor(Math.random()*props.names.length))
const scores = computed(()=>props.names.map((name,i)=>({name,hits:hits.value.filter(n=>n===i).length})).sort((a,b)=>a.hits-b.hits))
const {preferences,haptic} = useAudioManager()
let audio: AudioContext | undefined
let output: GainNode | undefined
let ticks: AudioBuffer | undefined
let fuse: AudioBufferSourceNode | undefined
const volume = computed(() => preferences.audio.muted ? 0 : preferences.audio.masterVolume * preferences.audio.sfxVolume)
watch(volume, value => {
  if (output && audio) output.gain.setTargetAtTime(value, audio.currentTime, 0.005)
})
const {running,start} = useCountdownTimer(30, explode)
function ignite(){
  if (running.value || pending.value) return
  if (hits.value.length===3) hits.value=[]
  if (!deck.length) deck=shuffleItems(topics)
  topic.value=deck.pop()!
  const seconds = 18+Math.floor(Math.random()*43)
  try {
    audio ??= new AudioContext()
    void audio.resume().catch(()=>{})
    output ??= audio.createGain()
    output.gain.value = volume.value
    output.connect(audio.destination)
    blast ??= renderBoom(audio)
    ticks ??= renderTicks(audio)
    fuse = audio.createBufferSource()
    fuse.buffer = ticks
    fuse.loop = true
    fuse.connect(output)
    const now = audio.currentTime
    fuse.playbackRate.setValueAtTime(1.1, now)
    fuse.playbackRate.exponentialRampToValueAtTime(2.8, now + seconds * 0.85)
    fuse.start(now)
    fuse.stop(now + seconds)
  } catch { /* visual feedback remains available */ }
  start(seconds)
}
function record(i:number){
  if (!pending.value) return
  hits.value.push(i)
  starter.value=i
  pending.value=false
}
function explode(){
  fuse?.disconnect()
  fuse = undefined
  pending.value=true
  haptic([160,70,220])
  const ctx=audio
  if (!ctx || !blast || !output || !volume.value) return
  const burst=ctx.createBufferSource()
  burst.buffer=blast
  burst.connect(output)
  burst.start()
}
onBeforeUnmount(()=>{void audio?.close()})
</script>
<template>
  <section class="table-board" :class="{burst:pending}">
    <strong>第 {{ hits.length+Number(running || pending || !hits.length) }} / 3 輪</strong>
    <Bomb v-if="!pending" :class="{pulse:running}" :size="76" />
    <Zap v-else :size="76"/>
    <template v-if="running">
      <h1>{{ topic }}</h1>
      <p>說出新答案，直接把手機傳給下一位。</p>
    </template>
    <template v-else-if="pending">
      <h1 role="alert">砰！誰拿著手機？</h1>
      <div class="hit-list">
        <GameButton v-for="(name,i) in names" :key="i" variant="secondary" @click="record(i)">{{ name }}</GameButton>
      </div>
    </template>
    <template v-else>
      <h1>{{ hits.length ? names[starter]+' 中招！' : names[starter]+' 先開始' }}</h1>
      <p v-if="!hits.length">答完直接傳手機，不用按螢幕。爆炸後點選當時拿著手機的人，三輪後中招最少的人贏。</p>
      <strong v-if="hits.length===3">勝出 · {{ scores.filter(s=>s.hits===scores[0]!.hits).map(s=>s.name).join('、') }}</strong>
      <p v-if="hits.length">{{ scores.map(s=>s.name+' × '+s.hits).join('　') }}</p>
      <GameButton block @click="ignite">{{ !hits.length?'點燃引信':hits.length===3?'再玩三輪':'下一輪點火' }}</GameButton>
    </template>
  </section>
</template>
<style scoped>
.hit-list {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%}
.burst {background:radial-gradient(ellipse at top,#aa3020,transparent),var(--game-surface)}
@media(prefers-reduced-motion:no-preference){.pulse{animation:fuse .55s infinite alternate}@keyframes fuse{to{transform:scale(1.13) rotate(8deg);color:#ff8656;filter:drop-shadow(0 0 14px #f64)}}}
</style>
