<script setup lang="ts">
import { ref } from 'vue'
import { GripVertical, ChevronUp, ChevronDown } from '@lucide/vue'
const order=defineModel<number[]>({required:true})
defineProps<{names:string[],numbers?:number[]}>()
const list=ref<HTMLElement>()
const active=ref(-1)
function move(from:number,to:number){
  if(from<0 || to<0 || to>=order.value.length || from===to) return
  const items=[...order.value]
  items.splice(to,0,items.splice(from,1)[0]!)
  order.value=items
}
function begin(e:PointerEvent,id:number){
  if(!e.isPrimary || e.button!==0) return
  list.value!.setPointerCapture(e.pointerId)
  active.value=id
}
function drag(e:PointerEvent){
  if(active.value<0 || !e.isPrimary || !list.value) return
  if(e.clientY>window.innerHeight-48) window.scrollBy(0,16)
  if(e.clientY<48) window.scrollBy(0,-16)
  const rows=Array.from(list.value.children)
  const target=rows.findIndex(row=>row.getBoundingClientRect().bottom>=e.clientY)
  move(order.value.indexOf(active.value),target<0?rows.length-1:target)
}
</script>
<template>
  <ol ref="list" @pointermove="drag" @lostpointercapture="active=-1">
    <li v-for="(id,i) in order" :key="id" :class="{active:id===active}">
      <span @pointerdown="!numbers && begin($event,id)"><GripVertical v-if="!numbers" :size="20"/>{{ names[id] }}</span>
      <strong v-if="numbers" :class="{miss:i>0 && numbers[id]!<numbers[order[i-1]!]!}">{{ numbers[id] }}</strong>
      <template v-else>
        <button :aria-label="'上移'+names[id]" :disabled="!i" @click="move(i,i-1)"><ChevronUp/></button>
        <button :aria-label="'下移'+names[id]" :disabled="i===order.length-1" @click="move(i,i+1)"><ChevronDown/></button>
      </template>
    </li>
  </ol>
</template>
<style scoped>
ol{display:grid;gap:6px;margin:0;padding:0}
li,span,button{display:flex;align-items:center}
li{padding:3px 10px;background:var(--game-surface);border:1px solid var(--game-border);border-radius:14px;font-weight:800;font-size:1.15rem}
span{gap:10px;flex:1;text-align:left;min-height:44px;touch-action:none;user-select:none;cursor:grab}
button{justify-content:center;width:44px;height:44px;background:none;color:var(--game-primary);border:none}
button:disabled{opacity:.24}
.active{border-color:var(--game-primary);background:var(--game-surface-secondary)}
li .miss{color:#ff9f69}
</style>
