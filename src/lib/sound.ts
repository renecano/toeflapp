import { get } from './store'
let ctx: AudioContext | null = null
const ac = () => { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); return ctx }
function tone(at: number, len: number, f = 620, vol = 0.07) {
  const c = ac(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at
  o.frequency.value = f; o.connect(g).connect(c.destination)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.setValueAtTime(vol, t + len - 0.01); g.gain.linearRampToValueAtTime(0, t + len)
  o.start(t); o.stop(t + len)
}
function hiss(len = 0.16, vol = 0.05) {
  const c = ac(), b = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length)
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain()
  f.type = 'bandpass'; f.frequency.value = 1800; g.gain.value = vol; s.buffer = b; s.connect(f).connect(g).connect(c.destination); s.start()
}
/** Acierto: una "R" en morse (recibido). Fallo: un soplo de estática. Fin: "K" (cambio). */
export function sfx(k: 'ok' | 'no' | 'fin' | 'rec') {
  if (!get().sfx) return
  try {
    if (k === 'ok') { tone(0, 0.05); tone(0.09, 0.13); tone(0.26, 0.05) }
    if (k === 'no') hiss()
    if (k === 'fin') { tone(0, 0.15); tone(0.2, 0.05); tone(0.3, 0.15) }
    if (k === 'rec') tone(0, 0.18, 880)
  } catch { /* sin audio disponible */ }
}
export const audioUrl = (id: string) => `/audio/${id.replace('.', '-')}.mp3`
let one: HTMLAudioElement | null = null
export function playOnce(id: string, onEnd?: () => void, speed = 1) {
  one?.pause(); one = new Audio(audioUrl(id)); one.playbackRate = speed; one.onended = () => onEnd?.(); one.onerror = () => onEnd?.()
  one.play().catch(() => onEnd?.())
}
export const stopAudio = () => { if (one) { one.onended = null; one.onerror = null; one.pause() } }
