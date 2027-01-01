import { useEffect, useRef, useState } from 'react'
import { BANDS, fmt, half } from '../lib/rating'

const pos = (v: number) => 4 + ((v - 1) / 5) * 92
/** El cuadrante: a la izquierda de la aguja la onda es limpia; a la derecha todavía hay estática. */
export function Dial({ value, goal, known, label }: { value: number; goal: number; known: boolean; label?: string }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const [look, setLook] = useState<number | null>(null)
  const shown = look ?? half(value), band = BANDS[String(shown)]
  useEffect(() => {
    const c = cv.current!, g = c.getContext('2d')!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0, last = 0, on = true
    const noise = Array.from({ length: 400 }, () => Math.random() * 2 - 1)
    const draw = (t: number) => {
      const r = devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight
      if (c.width !== Math.round(W * r)) { c.width = W * r; c.height = H * r }
      g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H)
      const cut = (pos(value) / 100) * W
      g.lineWidth = 1.6; g.strokeStyle = '#ffd98a'; g.beginPath()
      for (let x = 0; x <= cut; x += 2) {
        const y = H / 2 + Math.sin(x / 17 - t / 520) * H * 0.26 * (0.55 + 0.45 * Math.sin(x / 90 + t / 2100))
        if (x) g.lineTo(x, y); else g.moveTo(x, y)
      }
      g.stroke()
      g.lineWidth = 1; g.strokeStyle = 'rgba(255,217,138,.42)'; g.beginPath(); g.moveTo(cut, H / 2)
      const k = Math.floor(t / 90)
      for (let x = cut, i = 0; x <= W; x += 3, i++) {
        const far = Math.min(1, (x - cut) / (W * 0.25))
        g.lineTo(x, H / 2 + noise[(i * 7 + k * 31) % 400] * H * (0.08 + 0.32 * far))
      }
      g.stroke()
    }
    const loop = (t: number) => { if (on && t - last > 40) { draw(t); last = t } raf = requestAnimationFrame(loop) }
    const io = new IntersectionObserver(e => { on = e[0].isIntersecting })
    io.observe(c)
    if (still) { draw(0) } else raf = requestAnimationFrame(loop)
    const rs = () => draw(performance.now()); addEventListener('resize', rs)
    return () => { cancelAnimationFrame(raf); io.disconnect(); removeEventListener('resize', rs) }
  }, [value])
  return (
    <section className="dial" aria-label="Tu nivel estimado">
      <div className="case"><span className="grille" aria-hidden="true" />
      <div className="glass">
        <canvas ref={cv} aria-hidden="true" />
        <div className="ticks" aria-hidden="true">
          {Array.from({ length: 51 }, (_, i) => <i key={i} className={i % 10 === 0 ? 'big' : i % 5 === 0 ? 'mid' : ''} style={{ left: `${pos(1 + i / 10)}%` }} />)}
          {[1, 2, 3, 4, 5, 6].map(n => <b key={n} style={{ left: `${pos(n)}%` }}>{n}</b>)}
          {(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const).map((n, i) => <span key={n} style={{ left: `${pos(Math.min(5.7, 1.25 + i))}%` }}>{n}</span>)}
        </div>
        <div className="goal" style={{ left: `${pos(goal)}%` }}><span>meta</span></div>
        <div className="needle" style={{ left: `${pos(look ?? value)}%` }} />
        <input type="range" min="1" max="6" step="0.5" value={shown} aria-label="Explorar la escala de 1 a 6" aria-valuetext={`${fmt(shown)}, ${band.cefr}: ${band.can}`}
          onChange={e => setLook(Number(e.target.value))} onPointerUp={() => setTimeout(() => setLook(null), 3500)} onBlur={() => setLook(null)} />
      </div><span className="knobs" aria-hidden="true"><i style={{ rotate: `${(shown - 3.5) * 52}deg` }} /><i /></span></div>
      <p className="readout">
        <strong>{fmt(shown)}</strong>
        <span><b>{look === null ? label ?? (known ? 'Tu señal hoy' : 'Punto de partida') : 'Así suena un'} {look !== null && fmt(shown)} · {band.cefr}</b> {band.can} <em>Equivale a {band.old} en la escala de 120.</em></span>
      </p>
    </section>
  )
}
