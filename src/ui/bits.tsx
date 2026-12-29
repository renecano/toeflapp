import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Question } from '../content/parse'
import { shuffle } from '../lib/study'
import { audioUrl, sfx } from '../lib/sound'

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, '0')}`

/** Pregunta de opción múltiple. Teclas 1-4 para elegir y Enter para seguir. */
export function Choice({ q, exam, onNext, lang = 'en', last }: { q: Question; exam?: boolean; onNext: (ok: boolean) => void; lang?: string; last?: boolean }) {
  const opts = useMemo(() => shuffle(q.opts), [q])
  const [sel, setSel] = useState<string | null>(null)
  const done = !exam && sel !== null, ok = sel === q.opts[0]
  const pick = (o: string) => { if (done) return; setSel(o); if (!exam) sfx(o === q.opts[0] ? 'ok' : 'no') }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (/^(TEXTAREA|SELECT)$/.test(t.tagName) || (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'radio')) return
      if (/^[1-4]$/.test(e.key) && opts[+e.key - 1]) pick(opts[+e.key - 1])
      if (e.key === 'Enter' && sel !== null && t.tagName !== 'BUTTON' && t.tagName !== 'A') { e.preventDefault(); onNext(ok) }
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  })
  return (
    <div className="choice">
      {q.stem && <p className="stem" lang={lang}>{q.stem}</p>}
      <ol className="opts" lang="en">
        {opts.map((o, i) => (
          <li key={o}><button type="button" aria-pressed={sel === o} onClick={() => pick(o)} disabled={done && sel !== o && o !== q.opts[0]}
            className={[sel === o ? 'sel' : '', done && o === q.opts[0] ? 'right' : '', done && sel === o && !ok ? 'wrong' : ''].join(' ')}>
            <kbd>{i + 1}</kbd><span>{o}</span></button></li>
        ))}
      </ol>
      <div className="after" aria-live="polite">
        {done && <p className="why"><b>{ok ? 'Recibido.' : 'Interferencia.'}</b> {q.why}</p>}
        {sel !== null && <button className="btn main" onClick={() => onNext(ok)}>{last ? 'Terminar' : 'Siguiente'}</button>}
      </div>
    </div>
  )
}

/** Reproductor. En modo examen suena una sola vez, sin controles. */
export function Player({ id, exam, onEnd }: { id: string; exam?: boolean; onEnd?: () => void }) {
  const a = useRef<HTMLAudioElement>(null)
  const [p, setP] = useState({ t: 0, d: 0, on: false }), [slow, setSlow] = useState(false), [err, setErr] = useState(false), [used, setUsed] = useState(false)
  useEffect(() => { if (exam) a.current?.play().catch(() => {}) }, [exam, id])
  const toggle = () => { const x = a.current!; if (x.paused) { setUsed(true); x.play().catch(() => setErr(true)) } else x.pause() }
  return (
    <div className="player">
      <audio ref={a} src={audioUrl(id)} preload="auto" onLoadedMetadata={e => { const d = e.currentTarget.duration; setP(s => ({ ...s, d })) }}
        onTimeUpdate={e => { const t = e.currentTarget.currentTime; setP(s => ({ ...s, t })) }}
        onPlay={() => { setUsed(true); setP(s => ({ ...s, on: true })) }} onPause={() => setP(s => ({ ...s, on: false }))} onEnded={() => onEnd?.()} onError={() => setErr(true)} />
      {(!exam || !used) && <button className="btn main" onClick={toggle}>{p.on ? 'Pausa' : used ? 'Escuchar otra vez' : 'Escuchar'}</button>}
      <div className={`band ${p.on ? 'on' : ''}`} onClick={e => { if (exam || !p.d) return; const r = e.currentTarget.getBoundingClientRect(); a.current!.currentTime = ((e.clientX - r.left) / r.width) * p.d }}>
        <i style={{ left: `${p.d ? (p.t / p.d) * 100 : 0}%` }} />
      </div>
      <span className="num">{clock(p.t)} / {clock(p.d)}</span>
      {!exam && <button className="txt" aria-pressed={slow} onClick={() => { const n = !slow; setSlow(n); a.current!.playbackRate = n ? 0.8 : 1 }}>{slow ? 'Velocidad normal' : 'Más lento'}</button>}
      {err && <p className="warn">El audio no cargó. Revisa tu conexión y vuelve a intentarlo. {exam && <button className="txt" onClick={() => onEnd?.()}>Seguir sin audio</button>}</p>}
    </div>
  )
}

export function Timer({ secs, onEnd, label }: { secs: number; onEnd: () => void; label?: string }) {
  const end = useRef(0), cb = useRef(onEnd), [left, setLeft] = useState(secs)
  useEffect(() => { cb.current = onEnd })
  useEffect(() => {
    end.current = Date.now() + secs * 1000
    const t = setInterval(() => { const l = Math.ceil((end.current - Date.now()) / 1000); setLeft(l); if (l <= 0) { clearInterval(t); cb.current() } }, 250)
    return () => clearInterval(t)
  }, [secs])
  return <span className={`timer num ${left <= 30 ? 'low' : ''}`} role="timer">{label} {clock(Math.max(0, left))}</span>
}

export function Frame({ title, sub, right, back = '/practica', children }: { title: string; sub?: string; right?: ReactNode; back?: string | null; children: ReactNode }) {
  return <div className="frame"><header className="top">{back && <a className="txt" href={`#${back}`}>Salir</a>}<div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{right}</header>{children}</div>
}
export const Pips = ({ n, i }: { n: number; i: number }) => <span className="pips" aria-label={`${Math.min(i + 1, n)} de ${n}`}>{Array.from({ length: n }, (_, k) => <i key={k} className={k < i ? 'past' : k === i ? 'now' : ''} />)}</span>
