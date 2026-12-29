import { useEffect, useRef, useState } from 'react'
import type { WritingTask } from '../content/parse'
import { askReview } from '../lib/grader'
import type { AiReview } from '../lib/grader'

export function AiNotes({ t, r }: { t?: WritingTask; r: AiReview }) {
  const need = t?.kind === 'email' ? t.points : t ? ['Opinión clara', 'Una razón o un ejemplo concreto', 'Algo que los demás no dijeron'] : []
  return <div className="ainotes">
    <p><b className="num">{r.score} de 5.</b> {r.summary}</p>
    {r.points.length > 0 && <ul className="need">{r.points.map((p, i) => <li key={i} className={p.ok ? 'ok' : ''}><b>{p.ok ? 'Cumplido' : 'Falta'}</b><span>{need[i] && <em lang={t?.kind === 'email' ? 'en' : 'es'}>{need[i]}. </em>}{p.note}</span></li>)}</ul>}
    {r.fixes.length > 0 ? <><h3>Lo que hay que corregir</h3><ul className="hits">{r.fixes.map((f, i) => <li key={i}><span lang="en"><del>{f.quote}</del> <ins>{f.better}</ins></span><br />{f.why}</li>)}</ul></> : <p>No encontró errores que corregir.</p>}
    {r.good && <><h3>Lo que funciona</h3><p>{r.good}</p></>}
    {r.stronger && <><h3>Una frase, un nivel más arriba</h3><p lang="en"><em>{r.stronger.before}</em></p><p lang="en"><b>{r.stronger.after}</b></p><p>{r.stronger.why}</p></>}
    {r.next && <><h3>Practica esto</h3><p>{r.next}</p></>}
  </div>
}

export function AskAi({ t, text, onReview }: { t: WritingTask; text: string; onReview: (r: AiReview) => void }) {
  const [st, setSt] = useState<'idle' | 'busy' | AiReview>('idle'), [err, setErr] = useState(''), live = useRef(true)
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  if (text.trim().split(/\s+/).length < 15) return null
  const go = async () => {
    setSt('busy'); setErr('')
    const r = await askReview(t.id, text)
    if (!live.current) return
    if (typeof r === 'string') { setErr(r); setSt('idle') } else { setSt(r); onReview(r) }
  }
  return <section className="ai" aria-live="polite"><h2>Corrección con IA</h2>
    {typeof st === 'object' ? <><AiNotes t={t} r={st} /><p className="tip">La IA también se equivoca. Si algo no te convence, compáralo con el modelo. No es un puntaje de ETS.</p></>
      : st === 'busy' ? <p className="cue">Leyendo tu texto. Puede tardar hasta un minuto.</p>
        : <><p>Lee tu texto completo, marca los errores con su explicación y revisa si cumpliste lo que pedía la tarea.</p><button className="btn" onClick={go}>{err ? 'Intentar otra vez' : 'Pedir corrección'}</button>{err && <p className="warn">{err}</p>}
          <p className="tip">Al pedirla, tu texto sale de este navegador hacia un servicio de IA. No pongas datos personales reales.</p></>}
  </section>
}
