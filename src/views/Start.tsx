import { useState } from 'react'
import { ITEMS, LESSONS, PROBES, SENTENCES } from '../content'
import { iso, set, useStore } from '../lib/store'
import { ensurePlan, nextLesson, shuffle } from '../lib/study'
import { estimate, fmt, overall } from '../lib/rating'
import { sfx, stopAudio } from '../lib/sound'
import { Dial } from '../ui/Dial'
import { Scene } from '../ui/Art'
import { Grillo } from '../ui/Grillo'
import type { Item, Probe, Section, Sentence } from '../content/parse'
import { Choice, Frame, Pips } from '../ui/bits'
import { ClozeTask, ItemTask, SentenceTask } from '../ui/tasks'
import type { Result } from '../ui/tasks'
import { go } from '../ui/router'

export function Start() {
  const s = useStore()
  const [f, setF] = useState({ name: s.name, goal: s.goal, exam: s.exam, minutes: s.minutes })
  const begin = (test: boolean) => { set({ ...f, name: f.name.trim(), started: iso() }); ensurePlan(); go(test ? '/sintonia' : '/') }
  return (
    <main className="start">
      <div className="intro"><div className="hello small"><Scene h={9} /><Grillo className="host" mood="calma" size={150} /></div><h1>Onda Corta</h1>
        <p className="big">Entender un idioma se parece a sintonizar una emisora lejana. Al principio todo es estática. Un día, sin aviso, hay una voz.</p>
        <p>Aquí preparas el TOEFL iBT en su formato de 2026: las doce tareas, con explicaciones en español, juegos y una radionovela. Primero, un examen corto ve qué sabes. Si estás empezando, arrancas desde cero; si ya tienes base, te saltas lo que dominas.</p>
        <Dial value={f.goal} goal={f.goal} known label="Tu meta" /></div>
      <form onSubmit={e => { e.preventDefault(); begin(true) }}>
        <label>¿Cómo te llamas?<input required value={f.name} maxLength={30} autoComplete="given-name" onChange={e => setF({ ...f, name: e.target.value })} /></label>
        <label>¿Qué puntaje necesitas? <small>La escala nueva va de 1 a 6. Un 4 equivale a unos 72 puntos de antes; un 5, a 95.</small>
          <select value={f.goal} onChange={e => setF({ ...f, goal: +e.target.value })}>{[3, 3.5, 4, 4.5, 5, 5.5, 6].map(g => <option key={g} value={g}>{fmt(g)}</option>)}</select></label>
        <label>¿Cuándo es tu examen? <small>Déjalo vacío si aún no tienes fecha.</small><input type="date" min={iso()} value={f.exam} onChange={e => setF({ ...f, exam: e.target.value })} /></label>
        <label>¿Cuánto tiempo puedes dedicarle al día?
          <select value={f.minutes} onChange={e => setF({ ...f, minutes: +e.target.value })}>{[15, 30, 45, 60, 90].map(m => <option key={m} value={m}>{m} minutos</option>)}</select></label>
        <button className="btn main">Hacer el examen inicial</button>
        <button type="button" className="txt" disabled={!f.name.trim()} onClick={() => begin(false)}>Entrar sin examen</button>
      </form>
    </main>
  )
}

type Phase = 'gram' | 'oido' | 'lectura' | 'frases'
type Unit = { k: 'probe'; x: Probe } | { k: 'item'; x: Item } | { k: 'sentence'; x: Sentence }
interface Run { phase: Phase; n: number; lvl: number; miss: number; unit: Unit; known: string[]; res: Partial<Record<Section, Result[]>>; used: string[] }
const lvl = (n: number) => Math.min(4, Math.max(1, n)) as 1 | 2 | 3 | 4
const PARTS: [Phase, string][] = [['gram', 'Gramática'], ['oido', 'Oído'], ['lectura', 'Lectura'], ['frases', 'Oraciones']]

function pickOne<T extends { id: string; level: number }>(pool: T[], level: number, used: string[]): T {
  const free = pool.filter(x => !used.includes(x.id))
  return shuffle(free).sort((a, b) => Math.abs(a.level - level) - Math.abs(b.level - level))[0]
}
/** Sube de nivel cuando aciertas y baja cuando fallas; cada parte se corta en cuanto deja de aportar. */
function advance(r: Run, ans: Result[], skipped: boolean): Run | null {
  const ok = ans.filter(a => a.ok).length / Math.max(1, ans.length) >= 0.6
  const sec: Section = r.phase === 'oido' ? 'listening' : r.phase === 'lectura' ? 'reading' : 'writing'
  const o: Run = { ...r, n: r.n + 1, miss: ok ? 0 : r.miss + 1, res: { ...r.res, [sec]: [...(r.res[sec] ?? []), ...ans] }, used: [...r.used, r.unit.x && 'id' in r.unit.x ? r.unit.x.id : ''] }
  const item = (kind: string, level: number): Unit => ({ k: 'item', x: pickOne(ITEMS.filter(i => i.kind === kind), level, o.used) })
  if (r.phase === 'gram') {
    if (r.unit.k === 'probe' && ok && !skipped) o.known = [...r.known, r.unit.x.lesson]
    if (o.miss < 4 && o.n < PROBES.length) return { ...o, unit: { k: 'probe', x: PROBES[o.n] } }
    const start = lvl(o.known.length < 9 ? 1 : o.known.length < 20 ? 2 : 3)
    return { ...o, phase: 'oido', n: 0, miss: 0, lvl: start, unit: item('lcr', start) }
  }
  o.lvl = lvl(r.lvl + (ok ? 1 : -1))
  if (r.phase === 'oido') {
    if (o.n < 6 && o.miss < 4) return { ...o, unit: item('lcr', o.lvl) }
    if (r.unit.k === 'item' && r.unit.x.kind === 'lcr' && o.miss < 3) return { ...o, unit: item('conv', o.lvl) }
    const start = lvl(o.known.length < 9 ? 1 : o.known.length < 20 ? 2 : 3)
    return { ...o, phase: 'lectura', n: 0, miss: 0, lvl: start, unit: item('daily', start) }
  }
  if (r.phase === 'lectura') {
    if (o.n === 1) return { ...o, unit: item('cw', o.lvl) }
    if (o.n === 2 && o.miss < 2) return { ...o, unit: item('acad', o.lvl) }
    const start = lvl(o.known.length < 11 ? 1 : o.known.length < 20 ? 2 : 3)
    return { ...o, phase: 'frases', n: 0, miss: 0, lvl: start, unit: { k: 'sentence', x: pickOne(SENTENCES, start, o.used) } }
  }
  return o.n < 4 && o.miss < 3 ? { ...o, unit: { k: 'sentence', x: pickOne(SENTENCES, o.lvl, o.used) } } : null
}

export function Tuning() {
  const s = useStore()
  const [run, setRun] = useState<Run | null>(null), [end, setEnd] = useState(false), [step, setStep] = useState(0)
  const done = (ans: Result[], skipped = false) => {
    if (!run) return
    scrollTo(0, 0); setStep(step + 1)
    const next = advance(run, ans, skipped)
    if (next) return setRun(next)
    const sec: Section = 'writing', res = { ...run.res, [sec]: [...(run.res[sec] ?? []), ...ans] }
    const re = estimate(res.reading ?? []), li = estimate(res.listening ?? []), wr = estimate(res.writing ?? [])
    set({ known: run.known, skill: { reading: { v: re, n: 12 }, listening: { v: li, n: 8 }, writing: { v: wr, n: 8 }, speaking: { v: Math.max(1, (re + li + wr) / 3 - 0.3), n: 0 } }, plan: null })
    ensurePlan(); setEnd(true); sfx('fin')
  }
  if (end) {
    const first = nextLesson(s), base = LESSONS.filter(l => l.track === 'base' && !s.known.includes(l.id) && !(l.id in s.lessons)).length, v = overall(s)
    return <Frame title="Ya sabemos por dónde empezar" back={null}>
      <Dial value={v} goal={s.goal} known label="Tu señal hoy" />
      <div className="placed">
        <p>{base >= 5 ? 'Vas a empezar desde los cimientos: verbos, pronombres y preguntas, con vocabulario esencial. Las tareas largas del examen esperan hasta que esa base esté puesta.' : base > 0 ? `Tienes buena parte de la base. Cerramos ${base === 1 ? 'un hueco' : `${base} huecos`} y pasamos a la gramática del examen.` : 'La base ya está. Empiezas directo con lo que el examen pone a prueba.'}</p>
        <p>{s.known.length > 0 ? <>Te saltamos {s.known.length} {s.known.length === 1 ? 'lección que ya dominas' : 'lecciones que ya dominas'}{s.known.length <= 6 ? `: ${s.known.map(k => LESSONS.find(l => l.id === k)!.title).join('; ')}` : ''}. Siguen abiertas en <a href="#/curso">Lecciones</a> por si quieres leerlas.</> : 'No te saltamos ninguna lección: las verás todas, en orden y a tu ritmo.'}</p>
        {first && <p>Tu primera lección: <b>{first.title}</b>.</p>}
        <p className="tip">Es una estimación, y se corrige sola conforme practiques. Puedes repetir el examen desde Ajustes.</p>
        <p className="row"><a className="btn main" href="#/">Ver mi programación</a></p>
      </div></Frame>
  }
  if (!run) return <Frame title="Examen inicial" back="/"><div className="lesson"><p>Sirve para decidir dónde empiezas. Se adapta a ti: si aciertas, sube; si no, baja y termina antes. Dura entre 6 y 20 minutos.</p>
    <p>Lo que ya domines no te lo volveremos a enseñar. Lo que te falte será lo primero del plan, aunque sea desde cero.</p><p>Si no sabes algo, pulsa "No lo sé". Adivinar solo te haría saltarte una lección que necesitas.</p>
    <p className="tip">Vas a escuchar audios: usa audífonos o busca un lugar tranquilo.</p>
    <button className="btn main" onClick={() => setRun({ phase: 'gram', n: 0, lvl: 1, miss: 0, unit: { k: 'probe', x: PROBES[0] }, known: [], res: {}, used: [] })}>Empezar</button></div></Frame>
  const u = run.unit, at = PARTS.findIndex(p => p[0] === run.phase)
  const level = u.k === 'probe' ? lvl(Math.round((LESSONS.find(l => l.id === u.x.lesson)?.level ?? 2) - 1)) : u.x.level
  const skip = () => { stopAudio(); const n = u.k === 'item' ? (u.x.kind === 'cw' ? 10 : u.x.qs.length) : 1; done(Array.from({ length: n }, () => ({ ok: false, level, guess: 0.01 })), true) }
  return <Frame title={PARTS[at][1]} sub={`Parte ${at + 1} de 4`} back="/" right={<Pips n={4} i={at} />}><div key={step}>
    {u.k === 'probe' ? <Choice q={u.x.q} exam onNext={ok => done([{ ok, level, guess: 0.15 }])} /> : u.k === 'sentence' ? <SentenceTask s={u.x} exam onDone={r => done(r)} />
      : u.x.kind === 'cw' ? <ClozeTask item={u.x} exam onDone={r => done(r)} /> : <ItemTask item={u.x} exam onDone={r => done(r)} />}
    <p className="pick"><button className="txt" onClick={skip}>{u.k === 'item' && u.x.kind !== 'lcr' ? 'No lo entiendo, pasar a lo siguiente' : 'No lo sé'}</button></p></div></Frame>
}
