<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ScanFace } from '@lucide/vue'
import { checkPin, enrolled, forget, verifier } from './room'
import { watchFace } from './camera'

// Parents key this boundary by turn and supply an owner only during private phases.
const props = defineProps<{ name?: string; offer?: boolean }>()
const emit = defineEmits<{ unlock: []; lock: [] }>()
const owner = props.name?.trim() ?? ''
const mode = ref<'off'|'setup'|'scan'|'pin'|'manual'>(enrolled(owner) ? 'pin' : 'off')
const video = ref<HTMLVideoElement>()
const pin = ref('')
const status = ref('')
const open = ref(false)
let stop: (() => void) | undefined

function lock() {
  if (open.value || mode.value === 'manual') emit('lock')
  open.value = false
}
function pause(message = '') {
  stop?.()
  stop = undefined
  lock()
  pin.value = ''
  status.value = message
  mode.value = enrolled(owner) ? 'pin' : 'off'
}
function scan() {
  const verify = verifier(owner, enrolled(owner) ? undefined : pin.value)
  pin.value = ''
  mode.value = 'scan'
  status.value = '正在開啟鏡頭與載入模型'
  stop = watchFace(video.value!, verify, result => {
    if (result === true) {
      if (!open.value) emit('unlock')
      open.value = true
      status.value = '辨識成功 · 已解鎖'
    } else {
      lock()
      status.value = result
    }
  }, () => pause('鏡頭或模型不可用，請重試或手動查看'))
}
function manual(remove = false) {
  if (!checkPin(owner, pin.value)) {
    pin.value = ''
    status.value = '備用碼不符'
    return
  }
  pin.value = ''
  if (remove) {
    forget(owner)
    pause('已刪除本人的人臉資料')
  } else {
    mode.value = 'manual'
    emit('unlock')
  }
}
function suspend() { if (owner && mode.value !== 'off') pause('已暫停') }
function visibility() { if (document.hidden) suspend() }
onMounted(() => {
  if (!owner) return
  window.addEventListener('pagehide', suspend)
  window.addEventListener('blur', suspend)
  document.addEventListener('visibilitychange', visibility)
  if (enrolled(owner) && !document.hidden) scan()
})
onBeforeUnmount(() => {
  stop?.()
  window.removeEventListener('pagehide', suspend)
  window.removeEventListener('blur', suspend)
  document.removeEventListener('visibilitychange', visibility)
})
</script>

<template>
  <div v-if="owner" class="face" :class="{ compact: open || mode === 'manual' || mode === 'off' }">
    <video ref="video" muted playsinline :class="{ preview: mode === 'scan' && !open }" />
    <template v-if="mode === 'off'">
      <span v-if="status">{{ status }}</span>
      <button v-if="offer" @click="mode='setup'; status=''"><ScanFace :size="19" />人臉快看 · 選用</button>
    </template>
    <template v-else-if="mode === 'manual'">
      <button @click="pause()">手動查看 · 隱藏</button>
    </template>
    <template v-else>
      <strong v-if="!open">{{ mode === 'setup' ? '人臉註冊' : '等待玩家' }} · {{ owner }}</strong>
      <p v-if="mode === 'setup'">請本人單獨入鏡。本分頁各遊戲輪到這個名字時會自動開前鏡頭。只在裝置記憶體比對，不上傳或留存照片。離房或重整即清除。可能誤認，無法防止照片冒充或偷看。</p>
      <span v-else role="status">{{ open ? '' : '已隱藏 · ' }}{{ status }}</span>
      <button v-if="mode === 'scan'" @click="pause()">{{ enrolled(owner) ? '關閉鏡頭 · 改用備用碼' : '取消註冊' }}</button>
      <template v-else>
        <label>{{ mode === 'setup' ? '設定四位數備用碼，鏡頭失效時使用' : '四位數備用碼' }}
          <input v-model="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" />
        </label>
        <template v-if="mode === 'setup'">
          <button :disabled="!/^\d{4}$/.test(pin)" @click="scan">同意並註冊</button>
          <button @click="pause()">取消，沿用手動</button>
        </template>
        <template v-else>
          <button @click="scan">重新辨識</button>
          <button @click="manual()">用備用碼查看</button>
          <button @click="manual(true)">用備用碼停用並刪除</button>
        </template>
      </template>
    </template>
  </div>
  <slot v-if="mode === 'off' || mode === 'manual' || open" />
</template>

<style scoped>
.face {display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:10px;margin:12px auto;width:min(100%,440px);text-align:center;color:var(--game-text-muted);line-height:1.55}
.face:not(.compact) {flex-direction:column;padding:18px;border-radius:22px;border:1px solid var(--game-card-border);background:var(--game-surface)}
.face strong {color:var(--game-text);font-size:1.35rem}
.face button,.face input {display:flex;align-items:center;gap:8px;border:1px solid var(--game-card-border);color:var(--game-primary);background:var(--game-surface);padding:9px 14px;border-radius:14px;min-height:44px;font-weight:700}
.face input {margin:6px auto;width:9em;letter-spacing:.5em;text-align:center}
.face button:disabled {opacity:.45}
.face video {position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
.face video.preview {position:static;width:136px;height:136px;opacity:1;object-fit:cover;transform:scaleX(-1);border-radius:50%}
.face.compact:has(video:only-child) {display:none}
.face.compact + :deep(.pass-device) {min-height:calc(100svh - 210px)}
</style>
