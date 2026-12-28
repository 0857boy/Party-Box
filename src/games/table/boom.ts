// Two different mechanical clicks per loop. The audio clock keeps the beat
// independent of UI updates while the phone is being passed around.
export function renderTicks(ctx: AudioContext) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, rate * 2, rate)
  const samples = buffer.getChannelData(0)
  for (const [offset, hz] of [[0, 740], [rate, 550]] as const) {
    for (let i = 0; i < rate * 0.14; i++) {
      const t = i / rate
      const phase = 2 * Math.PI * hz * t
      const click = (Math.random() - 0.5) * Math.exp(-380 * t)
      const ring = Math.sin(phase) * Math.exp(-55*t) + 0.45*Math.sin(2.36*phase)*Math.exp(-95*t)
      samples[offset+i] = Math.min(1, t*1300) * (0.46*ring + 0.55*click)
    }
  }
  return buffer
}

// Render once on ignition so the blast starts immediately, even offline.
export function renderBoom(ctx: AudioContext) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, Math.ceil(rate * 2.2), rate)
  const samples = buffer.getChannelData(0)
  // A short pressure crack, descending thump and slower rolling reflections.
  // Keep a second harmonic in the range small phone speakers reproduce.
  let low = 0
  let mid = 0
  let phase = 0
  const smooth = (hz: number) => 1 - Math.exp(-2 * Math.PI * hz / rate)
  const bass = smooth(145)
  const body = smooth(1250)
  const echoes = [0.049, 0.083, 0.137, 0.219].map(s => Math.round(s * rate))
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate
    const noise = Math.random() * 2 - 1
    low += bass * (noise - low)
    mid += body * (noise - mid)
    phase += 2 * Math.PI * (48 + 146 * Math.exp(-17*t)) / rate
    const punch = Math.sin(phase) + 0.46*Math.sin(2*phase) + 0.22*Math.sin(3*phase)
    const crack = (noise-mid) * Math.exp(-40*t)
    const rumble = low * 3.8 * Math.exp(-2.65*t) + mid * 1.6 * Math.exp(-7*t)
    let reflected = 0
    for (const delay of echoes) if (i >= delay) reflected += samples[i-delay]! * 0.16
    samples[i] = 0.88 * Math.tanh((crack + punch*Math.exp(-6*t) + rumble) * Math.min(1,t*700) + reflected) * Math.min(1,(2.2-t)*8)
  }
  return buffer
}
