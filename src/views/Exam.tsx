import { useEffect, useRef, useState } from 'react'
import { ITEMS, SECTIONS, SENTENCES, SPEAKING, WRITING } from '../content'
import type { Item, Kind, Section, Sentence, SpeakingSet, WritingTask } from '../content/parse'
import { get, iso, markDone, set, useStore } from '../lib/store'
import { choose, logAnswer, markSeen, shuffle } from '../lib/study'
import { BANDS, estimate, fmt, half, rate, rateScore } from '../lib/rating'
import { sfx } from '../lib/sound'
import { review } from '../lib/check'
import { Frame, Timer } from '../ui/bits'
import { ClozeTask, ItemTask, Rubric, SentenceTask, SpeakingTask, WritingTaskView } from '../ui/tasks'
import type { Result } from '../ui/tasks'
import { AskAi } from '../ui/AiReview'
import type { AiReview } from '../lib/grader'
import { saveWriting } from './Session'

type Unit = { t: 'item'; x: Item } | { t: 'sentence'; x: Sentence } | { t: 'writing'; x: WritingTask } | { t: 'speaking'; x: SpeakingSet }
type Recipe = [Kind, number][]
/** Las cantidades del simulacro completo suman 50, 47, 12 y 11, igual que el examen. */
const FULL = {
  reading: { first: [['cw', 1], ['daily', 5], ['acad', 1]] as Recipe, up: [['cw', 2], ['acad', 2]] as Recipe, low: [['cw', 2], ['daily', 5]] as Recipe, secs: [660, 1140] },
  listening: { first: [['lcr', 8], ['conv', 2], ['ann', 1], ['talk', 1]] as Recipe, up: [['lcr', 7], ['conv', 3], ['ann', 2], ['talk', 3]] as Recipe, low: [['lcr', 11], ['conv', 3], ['ann', 2], ['talk', 2]] as Recipe, secs: [780, 1200] },
}
const SHORT = { reading: [['cw', 1], ['daily', 1], ['acad', 1]] as Recipe, listening: [['lcr', 6], ['conv', 1], ['talk', 1]] as Recipe }
const NAMES: Record<Section, string> = { reading: 'Reading', listening: 'Listening', writing: 'Writing', speaking: 'Speaking' }

function build(r: Recipe, theta: number, used: Set<string>, cap?: number): Unit[] {
  const out: Unit[] = []
  let q = 0
  for (const [k, n] of r) for (const x of choose(ITEMS.filter(i => i.kind === k), k === 'daily' && cap ? 99 : n, theta, get(), used)) {
    // Los textos cotidianos traen 2 o 3 preguntas: se eligen para sumar justo el total del examen.
    if (k === 'daily' && cap && (q + x.qs.length > cap || cap - q - x.qs.length === 1)) continue
    if (k === 'daily') q += x.qs.length
    used.add(x.id); out.push({ t: 'item', x })
  }
  return out
}
interface Stage { sec: Section; name: string; units: Unit[]; secs?: number; branch?: boolean }
type Text = { t: WritingTask; text: string; score: number; ai?: AiReview }

export function Exam() {
  const s = useStore()
  const [cfg, setCfg] = useState<{ full: boolean; secs: Section[] } | null>(null)
  if (cfg) return <Run {...cfg} onExit={() => setCfg(null)} />
  return <main><h1>Simulacro</h1><p className="lead">Con reloj, sin pistas y sin volver atrás. Los audios suenan una sola vez.</p>
    <ol className="guide">
      <li><button className="rowbtn" onClick={() => setCfg({ full: true, secs: SECTIONS })}><span className="what"><b>Completo</b><small>120 preguntas y tareas. Reading y Listening cambian de dificultad según tu primer módulo.</small></span><span className="st">unos 90 min</span></button></li>
      <li><button className="rowbtn" onClick={() => setCfg({ full: false, secs: SECTIONS })}><span className="what"><b>Corto</b><small>Un poco de cada sección, para tomarte el pulso.</small></span><span className="st">unos 30 min</span></button></li>
      {SECTIONS.map(x => <li key={x}><button className="rowbtn" onClick={() => setCfg({ full: true, secs: [x] })}><span className="what"><b>Solo {NAMES[x]}</b></span><span className="st">{{ reading: '30 min', listening: '30 min', writing: '23 min', speaking: '8 min' }[x]}</span></button></li>)}
    </ol>
    {s.mocks.length > 0 && <><h2>Resultados anteriores</h2><MockTable /></>}
    <p className="tip">El resultado es una estimación de la app, no un puntaje de ETS. Antes del examen, haz también las pruebas de práctica oficiales en ets.org.</p></main>
}
export function MockTable() {
  const s = useStore()
  return <div className="scroll"><table><thead><tr><th>Fecha</th><th>Tipo</th>{SECTIONS.map(x => <th key={x}>{NAMES[x]}</th>)}<th>Total</th></tr></thead><tbody>
    {s.mocks.map((m, i) => { const v = Object.values(m.scores); return <tr key={i}><td className="num">{m.at.split('-').reverse().join('/')}</td><td>{v.length < 4 ? 'Sección' : m.full ? 'Completo' : 'Corto'}</td>{SECTIONS.map(x => <td key={x} className="num">{m.scores[x] ? fmt(m.scores[x]!) : ''}</td>)}<td className="num"><b>{v.length === 4 ? fmt(half(v.reduce((a, b) => a + b, 0) / 4)) : ''}</b></td></tr> })}</tbody></table></div>
}

function Run({ full, secs, onExit }: { full: boolean; secs: Section[]; onExit: () => void }) {
  const used = useRef(new Set<string>())
  const [stages, setStages] = useState<Stage[]>(() => secs.flatMap((sec): Stage[] => {
    const th = get().skill[sec].v
    if (sec === 'reading' || sec === 'listening') return full ? [{ sec, name: 'Módulo 1', units: build(FULL[sec].first, 3.9, used.current, 5), secs: FULL[sec].secs[0], branch: true }] : [{ sec, name: '', units: build(SHORT[sec], th, used.current), secs: sec === 'reading' ? 600 : 540 }]
    const w = (k: Kind) => ({ t: 'writing' as const, x: choose(WRITING.filter(x => x.kind === k), 1, th, get())[0] })
    if (sec === 'writing') {
      const n = full ? 10 : 4, bs = [1, 2, 3, 4].flatMap((l, i) => choose(SENTENCES.filter(x => x.level === l), full ? [2, 3, 3, 2][i] : [1, 1, 1, 1][i], th, get())).slice(0, n)
      return [{ sec, name: 'Build a Sentence', units: bs.map(x => ({ t: 'sentence' as const, x })), secs: full ? 360 : 150 }, { sec, name: 'Write an Email', units: [w('email')] }, ...(full ? [{ sec, name: 'Academic Discussion', units: [w('disc')] }] : [])]
    }
    return [{ sec, name: '', units: (['rep', 'int'] as const).map(k => ({ t: 'speaking' as const, x: choose(SPEAKING.filter(x => x.kind === k), 1, th, get())[0] })) }]
  }))
  const [at, setAt] = useState(0), [u, setU] = useState(0), [go, setGo] = useState(false)
  const [res, setRes] = useState<Partial<Record<Section, Result[]>>>({}), [texts, setTexts] = useState<Text[]>([]), [spoken, setSpoken] = useState<number[][]>([])
  const draft = useRef<Result[] | null>(null), mod = useRef<Result[]>([]), saved = useRef(false)
  const [final, setFinal] = useState<Partial<Record<Section, number>> | null>(null)
  const st = stages[at], unit = st?.units[u]
  useEffect(() => { const f = (e: BeforeUnloadEvent) => { if (!saved.current) e.preventDefault() }; addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f) }, [])

  const add = (sec: Section, r: Result[]) => { mod.current = [...mod.current, ...r]; setRes(o => ({ ...o, [sec]: [...(o[sec] ?? []), ...r] })) }
  const closeStage = () => {
    if (st.branch) {
      const right = mod.current.filter(r => r.ok).length / Math.max(1, mod.current.length), up = right >= 0.6, F = FULL[st.sec as 'reading' | 'listening']
      setStages(a => [...a.slice(0, at + 1), { sec: st.sec, name: 'Módulo 2', units: build(up ? F.up : F.low, up ? 5.2 : 2.8, used.current, 10), secs: F.secs[1] }, ...a.slice(at + 1)])
    }
    mod.current = []; draft.current = null; setGo(false); setU(0); setAt(at + 1); scrollTo(0, 0); sfx('fin')
  }
  const advance = () => { markSeen(unit.x.id); draft.current = null; if (u + 1 < st.units.length) { setU(u + 1); scrollTo(0, 0) } else closeStage() }
  const done = (r: Result[]) => { add(st.sec, r); r.forEach(a => a.qid && logAnswer(a.qid, a.ok)); advance() }
  /** Se acabó el tiempo: lo que falta cuenta como fallado, igual que en el examen. */
  const timeout = () => {
    const rest: Result[] = []
    st.units.slice(u).forEach((x, k) => {
      if (x.t === 'item') { if (k === 0 && draft.current) rest.push(...draft.current); else for (let j = 0; j < (x.x.kind === 'cw' ? 10 : x.x.qs.length); j++) rest.push({ ok: false, level: x.x.level, guess: x.x.kind === 'cw' ? 0.08 : 0.25 }) }
      if (x.t === 'sentence') rest.push({ ok: false, level: x.x.level, guess: 0.05 })
    })
    add(st.sec, rest); closeStage()
  }
  const finish = () => {
    const out: Partial<Record<Section, number>> = {}
    for (const k of secs) {
      if (k === 'reading' || k === 'listening') { out[k] = half(estimate(res[k] ?? [])); rate(k, shuffle(res[k] ?? [])) }
      if (k === 'writing') { const b = res.writing ?? [], p = b.filter(r => r.ok).length / Math.max(1, b.length), t = texts.reduce((a, x) => a + x.score / 5, 0) / Math.max(1, texts.length); out.writing = half(1 + 5 * (p * 0.5 + t * 0.5)); rateScore('writing', p * 2.5 + t * 2.5) }
      if (k === 'speaking') { const a = spoken.map(x => x.reduce((c, d) => c + d, 0) / Math.max(1, x.length)), m = a.length ? a.reduce((c, d) => c + d, 0) / a.length : 0; out.speaking = half(1 + m); rateScore('speaking', m) }
    }
    texts.forEach(t => saveWriting(t.t.id, t.text, t.score, t.ai))
    set(s => ({ mocks: [{ at: iso(), full, scores: out }, ...s.mocks], spoken: s.spoken + spoken.flat().length }))
    markDone('simulacro'); saved.current = true; setFinal(out); scrollTo(0, 0)
  }
  const title = st ? NAMES[st.sec] : 'Simulacro'
  if (final) {
    const v = Object.values(final), tot = half(v.reduce((a, b) => a + b, 0) / v.length), low = (Object.entries(final) as [Section, number][]).sort((a, b) => a[1] - b[1])[0]
    return <Frame title="Tu simulacro" back="/"><p className="score"><b className="num">{fmt(tot)}</b> {v.length === 4 ? `estimado, ${BANDS[String(tot)].cefr}` : `en ${NAMES[low[0]]}`}</p>
      <ul className="bars">{secs.map(k => <li key={k}><span>{NAMES[k]}</span><i><b style={{ width: `${((final[k]! - 1) / 5) * 100}%` }} /></i><span className="num">{fmt(final[k]!)}</span></li>)}</ul>
      {v.length === 4 && <p>Lo que más movería tu total ahora es {NAMES[low[0]]}. El plan de mañana ya lo sabe.</p>}
      <p className="tip">Es una estimación de la app con sus propias preguntas, no un puntaje oficial.</p>
      <p className="row"><a className="btn main" href="#/">Volver a la programación</a><a className="btn" href="#/interferencias">Revisar lo que fallé</a></p></Frame>
  }
  if (!st) return <Frame title="Antes del resultado" back={null}>
    {texts.length > 0 && <p>Lee lo que escribiste, compáralo con el modelo y ponle una nota. La que viene marcada es una sugerencia automática.</p>}
    {texts.map((t, k) => <section key={k} className="split"><div><h2>{t.t.title}</h2><div className="sheet mine" lang="en">{t.text ? t.text.split('\n').map((l, i) => <p key={i}>{l || '\u00a0'}</p>) : <p>Sin respuesta.</p>}</div><details className="script"><summary>Respuesta modelo</summary><div lang="en">{t.t.model.split('\n').map((l, i) => <p key={i}>{l || '\u00a0'}</p>)}</div></details></div>
      <div className="ask">{review(t.text, t.t.kind).hits.length > 0 && <ul className="hits">{review(t.text, t.t.kind).hits.map(h => <li key={h.tip}><mark lang="en">{h.found}</mark> {h.tip}</li>)}</ul>}<AskAi t={t.t} text={t.text} onReview={r => setTexts(a => a.map((x, j) => j === k ? { ...x, ai: r, score: r.score } : x))} /><Rubric kind={t.t.kind} value={t.score} onPick={n => setTexts(a => a.map((x, j) => j === k ? { ...x, score: n } : x))} /></div></section>)}
    <button className="btn main" onClick={finish}>Ver el resultado</button></Frame>
  if (!go) return <Frame title={`${title}${st.name ? `: ${st.name}` : ''}`} back={null}>
    <p>{st.name === 'Módulo 2' ? 'La dificultad de este módulo depende de cómo te fue en el anterior. No puedes volver al primero.' : st.sec === 'listening' ? 'Cada audio suena una vez. Ten papel a la mano para tomar notas.' : st.sec === 'speaking' ? 'Busca un lugar donde puedas hablar en voz alta.' : 'Cuando empieces, el reloj no se detiene.'}</p>
    {st.secs && <p>Tienes {Math.round(st.secs / 60 * 10) / 10} minutos.</p>}<p className="row"><button className="btn main" onClick={() => setGo(true)}>Empezar</button><button className="txt" onClick={() => { saved.current = true; onExit() }}>Abandonar el simulacro</button></p></Frame>
  return <Frame title={title} sub={st.name} back={null} right={<span className="examhead">{st.units.length > 1 && <span className="num">{u + 1} / {st.units.length}</span>}{st.secs && <Timer key={at} secs={st.secs} onEnd={timeout} />}</span>}><div key={`${at}-${u}`} className="task">
    {unit.t === 'item' && (unit.x.kind === 'cw' ? <ClozeTask item={unit.x} exam onDone={done} report={r => { draft.current = r }} /> : <ItemTask item={unit.x} exam onDone={done} />)}
    {unit.t === 'sentence' && <SentenceTask s={unit.x} exam onDone={done} />}
    {unit.t === 'writing' && <WritingTaskView t={unit.x} exam onDone={(score, text) => { setTexts(a => [...a, { t: unit.x, text, score }]); advance() }} />}
    {unit.t === 'speaking' && <SpeakingTask set={unit.x} exam onDone={a => { setSpoken(x => [...x, a]); advance() }} />}
  </div></Frame>
}
