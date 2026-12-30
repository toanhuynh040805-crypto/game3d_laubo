// Procedural room noise, rain and short service cues. No recordings.
let ctx,
  master,
  storm,
  enabled = true
export function audioStart() {
  if (!enabled || !window.AudioContext) return
  if (ctx) {
    ctx.resume().catch(() => {})
    return
  }
  ctx = new AudioContext()
  master = ctx.createGain()
  master.gain.value = 0.25
  master.connect(ctx.destination)
  const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
    data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  function bed(freq, vol) {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      g = ctx.createGain()
    src.buffer = buf
    src.loop = true
    filter.type = 'lowpass'
    filter.frequency.value = freq
    g.gain.value = vol
    src.connect(filter).connect(g).connect(master)
    src.start()
    return g
  }
  bed(420, 0.18)
  storm = bed(3400, 0)
}
export function toggle() {
  enabled = !enabled
  if (enabled) audioStart()
  if (master) master.gain.value = enabled ? 0.25 : 0
  return enabled
}
export function ambience(rain, playing) {
  if (!ctx) return
  const gain = enabled && playing && !document.hidden ? 0.25 : 0
  if (master.gain.value !== gain) master.gain.value = gain
  if (storm.gain.value !== (rain ? 0.22 : 0)) storm.gain.value = rain ? 0.22 : 0
}
export function cue(ok) {
  if (!ctx || !enabled) return
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime
  o.frequency.value = ok ? 1120 : 155
  g.gain.setValueAtTime(0.32, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.24)
  o.connect(g).connect(master)
  o.start()
  o.stop(t + 0.25)
}
export function impactSound() {
  if (!ctx || !enabled) return
  const b = ctx.createBuffer(
      1,
      Math.floor(ctx.sampleRate * 0.145),
      ctx.sampleRate,
    ),
    a = b.getChannelData(0)
  for (let i = 0; i < a.length; i++)
    a[i] = (Math.random() * 2 - 1) * Math.exp((-i * 6) / a.length)
  const src = ctx.createBufferSource(),
    f = ctx.createBiquadFilter()
  f.frequency.value = 1900
  src.buffer = b
  src.connect(f).connect(master)
  src.start()
}
