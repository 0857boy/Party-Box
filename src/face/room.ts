import { shallowReactive } from 'vue'

type Profile = { samples: Float32Array[]; pin: string }
const profiles = shallowReactive(new Map<string, Profile>())
export const roomSize = () => profiles.size
export const enrolled = (name: string) => profiles.has(name)
export const checkPin = (name: string, pin: string) => profiles.get(name)?.pin === pin
export function forget(name: string) {
  profiles.get(name)?.samples.forEach(sample => sample.fill(0))
  profiles.delete(name)
}
export function leaveRoom() {
  for (const name of profiles.keys()) forget(name)
}
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', leaveRoom)
  // Restored documents must not resume private turns after profiles were erased.
  window.addEventListener('pageshow', event => { if (event.persisted) window.location.reload() })
}

function distance(a: Float32Array, b: Float32Array) {
  return Math.sqrt(a.reduce((sum, x, i) => sum + (x - b[i]!) ** 2, 0))
}

export function verifier(name: string, pin?: string) {
  const samples: Float32Array[] = []
  let hits = 0
  return (frame: Float32Array | 'missing' | 'multiple') => {
    const reset = (message: string) => {
      hits = 0
      samples.length = 0
      return message
    }
    if (frame === 'multiple') return reset('偵測到多張人臉，請單獨入鏡')
    if (frame === 'missing' || frame.length !== 128 || !frame.every(Number.isFinite)) return reset('請靠近並正對鏡頭')
    let own = Infinity, other = Infinity
    for (const [owner, profile] of profiles) {
      const d = Math.min(...profile.samples.map(s => distance(frame, s)))
      if (owner === name) own = d
      else other = Math.min(other, d)
    }
    if (other < .48 && other <= own) return reset('辨識到其他玩家')
    if (pin && !enrolled(name)) {
      if (other < .54) return reset('與其他玩家太相似，請改用手動')
      if (samples.some(s => distance(frame, s) > .32)) return reset('請保持正面，再試一次')
      samples.push(frame)
      if (samples.length < 3) return '註冊中 · ' + samples.length + ' / 3'
      profiles.set(name, { samples: [...samples], pin })
    } else if (own > .34 || other - own < .08) return reset('無法確認身分')
    else if (++hits < 2) return '正在辨識'
    return true
  }
}
