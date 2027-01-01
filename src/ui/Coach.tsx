import { useEffect, useRef, useState } from 'react'
import { LESSONS } from '../content'
import type { Item, Lesson, Question } from '../content/parse'
import { evidence, ruleFor, wayOf } from '../lib/coach'
import { explainAgain } from '../lib/explain'
import type { Again } from '../lib/explain'
import { combo } from '../lib/play'
import { Grillo } from './Grillo'

export interface Ctx { item?: Pick<Item, 'kind' | 'body'>; lesson?: Lesson; /** La pregunta va de un texto que no es del examen (radionovela). */ body?: string }
const cap = (s: string) => s.length > 90 ? `${s.slice(0, 88).trimEnd()}…` : s
const note = (q: Question, o: string) => q.notes?.[q.opts.indexOf(o) - 1]

export const LessonBody = ({ l, only }: { l: Lesson; only?: Lesson['blocks'] }) => <>{(only ?? l.blocks).map((b, i) => b.t === 'h' ? <h2 key={i}>{b.x}</h2> : b.t === 'p' ? <p key={i}>{b.x}</p> : b.t === 'ex' ? <p key={i} className="ex"><span lang="en">{b.en}</span>{b.es && <small>{b.es}</small>}</p>
  : <p key={i} className="fix" lang="en"><s>{b.bad}</s><span>{b.good}</span></p>)}</>

/** Primer tropiezo: dice por qué esa no es y da una pista, sin regalar la respuesta. */
export function Nudge({ q, picked, ctx }: { q: Question; picked: string; ctx?: Ctx }) {
  const w = wayOf(q, ctx?.item?.kind ?? (ctx?.body ? 'talk' : undefined))
  return <div className="coach nudge"><Grillo mood="piensa" size={84} /><div>
    <p className="lead2">Esa no. Todavía tienes otro intento.</p>
    {note(q, picked) && <p>{note(q, picked)}</p>}
    <p><b>Pista.</b> {w.hint}</p></div></div>
}

const GOOD = ['Recibido.', 'Señal limpia.', 'Fuerte y claro.', 'Así es.', 'Te copio.']
export function Explain({ q, tries, ctx }: { q: Question; tries: string[]; ctx?: Ctx }) {
  const miss = tries.length, solved = miss < 2, body = ctx?.item?.body ?? ctx?.body
  const way = wayOf(q, ctx?.item?.kind ?? (ctx?.body ? 'talk' : undefined)), ev = body ? evidence(q.why, body) : []
  const rest = q.opts.slice(1).filter(o => !tries.includes(o) && note(q, o)), lesson = ctx?.lesson ?? LESSONS.find(l => q.id.startsWith(`l-${l.id}.`)), run = combo()
  const others = rest.length > 0 && <details className="more"><summary>{miss ? 'Por qué tampoco las otras' : 'Por qué no las otras'}</summary><ul className="whys">{rest.map(o => <li key={o}><span lang="en">{cap(o)}</span>{note(q, o)}</li>)}</ul></details>
  if (!miss) return <div className="coach good"><Grillo mood={run >= 5 ? 'guau' : 'feliz'} size={72} /><div>
    <p className="lead2">{run >= 3 ? `${run} seguidas.` : GOOD[q.id.length % GOOD.length]}</p><p>{q.why}</p>{others}</div></div>
  return <div className={`coach ${solved ? 'mid' : 'bad'}`}><Grillo mood={solved ? 'calma' : 'ups'} size={84} /><div>
    <p className="lead2">{solved ? 'Ahora sí. Vamos a dejarlo claro.' : 'Interferencia. Vamos por partes.'}</p>
    <section><h3>Por qué es <span lang="en">“{cap(q.opts[0])}”</span></h3><p>{q.why}</p>
      {ev.length > 0 && <blockquote lang="en">{ev.map((e, i) => <p key={i}>{e.pre}<mark>{e.hit}</mark>{e.post}</p>)}</blockquote>}</section>
    <section><h3>{miss > 1 ? 'Lo que elegiste' : 'Lo que elegiste primero'}</h3><ul className="whys">{tries.map(o => <li key={o}><span lang="en">{cap(o)}</span>{note(q, o) ?? 'No conserva el sentido de la frase.'}</li>)}</ul>{others}</section>
    {lesson && <section><h3>La regla completa</h3><div className="lesson mini-lesson"><LessonBody l={lesson} only={ruleFor(q, lesson)} /></div></section>}
    <section><h3>Cómo resolver las de este tipo: {way.name.toLowerCase()}</h3><ol className="steps">{way.how.map(h => <li key={h}>{h}</li>)}</ol></section>
    {lesson && <details className="more"><summary>Releer toda la lección</summary><div className="lesson mini-lesson"><LessonBody l={lesson} /></div></details>}
    <Other q={q} picked={tries[tries.length - 1]} /></div></div>
}

function Other({ q, picked }: { q: Question; picked: string }) {
  const [st, setSt] = useState<'idle' | 'busy' | Again>('idle'), [err, setErr] = useState(''), live = useRef(true)
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  const go = async () => { setSt('busy'); setErr(''); const r = await explainAgain(q.id, picked); if (!live.current) return; if (typeof r === 'string') { setErr(r); setSt('idle') } else setSt(r) }
  if (typeof st === 'object') return <section aria-live="polite"><h3>Dicho de otra forma</h3><p>{st.simple}</p>{st.picture && <p>{st.picture}</p>}
    <div className="lesson mini-lesson">{st.examples.map(e => <p key={e.en} className="ex"><span lang="en">{e.en}</span><small>{e.es}</small></p>)}</div>{st.trick && <p><b>La próxima vez pregúntate:</b> {st.trick}</p>}<p className="tip">Esta explicación la escribió una IA y puede tener errores. La de arriba está revisada.</p></section>
  return <p aria-live="polite">{st === 'busy' ? <span className="tip">Buscando otra manera de decirlo. Tarda unos segundos.</span> : <button className="txt" onClick={go}>{err ? 'Intentar otra vez' : 'Sigo sin entender, explícamelo de otra forma'}</button>}{err && <span className="warn"> {err}</span>}</p>
}
