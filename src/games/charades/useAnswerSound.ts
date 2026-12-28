import { onBeforeUnmount } from 'vue'
import { preferences } from '@/stores/preferences'
import correct from '@/assets/charades/confirmation_001.wav'
import skip from '@/assets/charades/error_004.wav'
import tick from '@/assets/charades/pluck_001.wav'
import start from '@/assets/charades/start.mp3'

const clips = { tick, start, correct, skip }
type Cue = keyof typeof clips
const levels: Record<Cue, number> = { tick: .55, start: .32, correct: .82, skip: .74 }

export function useAnswerSound() {
  let context: AudioContext | undefined
  const buffers = new Map<Cue, AudioBuffer>()
  // Start fetching on the ready screen. Keep playback in the user-activated context.
  const requests = (Object.keys(clips) as Cue[]).map(async kind => {
    try {
      const response = await fetch(clips[kind])
      if (response.ok) return { kind, data: await response.arrayBuffer() }
    } catch { /* Offline without a populated cache. */ }
  })
  let decoding: Promise<void[]> | undefined

  function prepare() {
    try {
      const ctx = context ??= new AudioContext()
      if (ctx.state !== 'running') void ctx.resume().catch(() => undefined)
      decoding ??= Promise.all(requests.map(async request => {
        const clip = await request
        if (!clip) return
        try { buffers.set(clip.kind, await ctx.decodeAudioData(clip.data)) }
        catch { /* A missing or unsupported clip must not stop the game. */ }
      }))
      // Never let a slow network hold up the countdown.
      return Promise.race([decoding, new Promise<void>(resolve => window.setTimeout(resolve, 300))])
    } catch { /* Web Audio is optional. */ }
  }

  function play(kind: Cue) {
    const audio = preferences.audio
    const volume = audio.masterVolume * audio.sfxVolume
    const buffer = buffers.get(kind)
    if (!context || !buffer || audio.muted || !volume) return
    const source = context.createBufferSource()
    source.buffer = buffer
    const gain = context.createGain()
    gain.gain.value = volume * levels[kind]
    source.connect(gain).connect(context.destination)
    source.start()
  }

  onBeforeUnmount(() => { void context?.close().catch(() => undefined) })
  return { prepare, play }
}
