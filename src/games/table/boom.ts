import igniteUrl from '@/assets/bomb/ignite.wav'
import clockUrl from '@/assets/bomb/clock.wav'
import blastUrl from '@/assets/bomb/blast.wav'

// Fetch on the ready screen. Decoding starts once the user activates Web Audio.
export function prepareBombSounds() {
  const files = [igniteUrl, clockUrl, blastUrl].map(async url => {
    try {
      const response = await fetch(url)
      if (response.ok) return await response.arrayBuffer()
    } catch { /* Gameplay remains available without audio. */ }
  })
  let ready: Promise<(AudioBuffer | undefined)[]> | undefined
  return (ctx: AudioContext) => ready ??= Promise.all(files.map(async file => {
    const data = await file
    if (data) return ctx.decodeAudioData(data).catch(() => undefined)
  }))
}

// Schedule the two clock strokes at their original pitch. The spacing changes
// independently of the sound, with some variation so the deadline stays hidden.
export function renderFuse(ctx: AudioContext, seconds: number, ignite?: AudioBuffer, clock?: AudioBuffer) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, seconds * rate, rate)
  const track = buffer.getChannelData(0)
  if (ignite) track.set(ignite.getChannelData(0))
  if (!clock) return buffer
  const pair = clock.getChannelData(0)
  const half = Math.floor(pair.length / 2)
  const strokes = [pair.subarray(0, half), pair.subarray(half, 2 * half)]
  const peakSpeedAt = seconds * (.75 + Math.random() * .2)
  let beat = 0
  for (let t = .42; t < seconds;) {
    const urgency = Math.min(1, t / peakSpeedAt)
    const offset = Math.round(t * rate)
    const stroke = strokes[beat++ % 2]!
    const length = Math.min(stroke.length, track.length - offset)
    for (let i = 0; i < length; i++) {
      track[offset + i] = stroke[i]! * (.52 + .26 * urgency) * Math.min(1, (length - i) / 120)
    }
    t += (.84 - .59 * urgency ** 1.5) * (.96 + Math.random() * .08)
  }
  return buffer
}
