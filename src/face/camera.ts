import type { verifier } from './room'

let release: (() => void) | undefined
let pending: Promise<MediaStream> | undefined
let computing = false

export function watchFace(video: HTMLVideoElement, verify: ReturnType<typeof verifier>,
  report: (result: string | true) => void, unavailable: () => void) {
  release?.()
  let stopped = false
  let stream: MediaStream | undefined
  let timer = 0, watchdog = 0, lastTime = -1
  let retryTimer = 0
  const frame = document.createElement('canvas')

  function stop() {
    stopped = true
    clearTimeout(timer)
    clearTimeout(watchdog)
    clearTimeout(retryTimer)
    stream?.getTracks().forEach(track => track.stop())
    video.srcObject = null
    frame.width = 0
    if (release === stop) release = undefined
  }
  release = stop

  function fail() {
    if (stopped) return
    stop()
    unavailable()
  }

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || document.hidden) return fail()
    // A late permission grant belongs only to the request that initiated it.
    if (pending) {
      await pending.catch(() => undefined)
      if (stopped) return
    }
    pending = navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 15 } }
    })
    try { stream = await pending } finally { pending = undefined }
    if (stopped) return stop()
    for (const track of stream.getVideoTracks()) {
      track.onended = track.onmute = fail
    }
    video.muted = true
    video.srcObject = stream
    watchdog = window.setTimeout(fail, 30000)
    const [model] = await Promise.all([import('./model'), video.play()])
    if (stopped) return
    await model.prepare()
    if (stopped) return
    report('正在辨識')
    const ctx = frame.getContext('2d', { willReadFrequently: true })!
    async function tick() {
      if (stopped) return
      if (!computing && video.readyState >= 2 && video.currentTime !== lastTime) {
        lastTime = video.currentTime
        const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight))
        frame.width = Math.round(video.videoWidth * scale)
        frame.height = Math.round(video.videoHeight * scale)
        ctx.drawImage(video, 0, 0, frame.width, frame.height)
        const then = performance.now()
        computing = true
        try {
          const result = await model.scan(frame)
          if (stopped) return
          if (document.hidden) return fail()
          // The first descriptor can compile WebGL shaders for several seconds.
          // Discard stale evidence even during warm-up. Only extend the timer while covered.
          const decision = verify(performance.now() - then > 800 ? 'stale' : result)
          if (decision === 'retry') {
            // A missed detection gets one bounded window. Never extend it on repeats.
            if (!retryTimer) retryTimer = window.setTimeout(() => {
              retryTimer = 0
              report(verify('stale'))
            }, 350)
          } else {
            clearTimeout(retryTimer)
            retryTimer = 0
            clearTimeout(watchdog)
            watchdog = window.setTimeout(fail, decision === true ? 950 : 15000)
            report(decision)
          }
        } finally { computing = false }
      }
      if (!stopped) timer = window.setTimeout(() => tick().catch(fail), retryTimer ? 65 : 145)
    }
    await tick()
  }
  void start().catch(fail)
  return stop
}
