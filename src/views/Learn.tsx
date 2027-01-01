import { useMemo, useState } from 'react'
import { LESSONS, SECTIONS, TASKS, THEMES, WORDS, itemById, wordById } from '../content'
import type { Item, Question } from '../content/parse'
import { get, markDone, set, useStore } from '../lib/store'
import { dueErrors, dueWords, learned, logAnswer, nextLesson, reviewWord, wordQueue } from '../lib/study'
import { fmt } from '../lib/rating'
import { playOnce, sfx } from '../lib/sound'
import { scoreWord } from '../lib/play'
import { AgainTag, Choice, Finish, Frame, Pips } from '../ui/bits'
import { LessonBody } from '../ui/Coach'
import { Label, Pole } from '../ui/Art'
import { Grillo } from '../ui/Grillo'
import { ItemTask } from '../ui/tasks'


const TRACKS = [['base', 'Desde cero', 'Lo que sostiene todo lo demás. Si ya lo dominas, la prueba inicial te lo salta.'], ['gramatica', 'Gramática que sí cae', 'Lo que el español te hace decir mal, en el orden en que más puntos cuesta.'], ['reading', 'Reading', ''], ['listening', 'Listening', ''], ['writing', 'Writing', ''], ['speaking', 'Speaking', ''], ['altura', 'Hacia el 6', 'Nivel C1 y C2: lo que distingue una respuesta correcta de una excelente.'], ['estrategia', 'Antes de salir al aire', '']] as const
export function Course() {
  const s = useStore(), next = nextLesson(s)
  return <main><h1>Lecciones</h1><p className="lead">La línea lleva {LESSONS.length} postes. En cada lección que dominas se posa un pájaro; si sale perfecta, llega con copete. Llevas {Object.keys(s.lessons).length}.</p>
    {TRACKS.map(([id, t, d]) => { const ls = LESSONS.filter(l => l.track === id); return <section key={id} className="stretch"><h2>{t} <small>{ls.filter(l => l.id in s.lessons || s.known.includes(l.id)).length} de {ls.length}</small></h2>{d && <p>{d}</p>}<ol className="line-up">
      {ls.map((l, i) => { const r = s.lessons[l.id], known = r === undefined && s.known.includes(l.id), st = r !== undefined ? (r === l.qs.length ? 'plena' : 'hecha') : known ? 'sabida' : l.id === next?.id ? 'sigue' : 'pendiente'
        return <li key={l.id} className={st}><a href={`#/leccion/${l.id}`}><Pole state={st} i={i} /><b>{l.title}</b><small>{r !== undefined ? `${r} de ${l.qs.length} a la primera` : known ? 'ya la sabías' : st === 'sigue' ? 'sigue esta' : `${l.mins} min, nivel ${fmt(l.level)}`}</small></a></li> })}</ol></section> })}</main>
}

/** Lo fallado vuelve dos turnos después con otra frase de la misma regla, y así hasta que sale a la primera. */
interface Turn { q: Question; base: number; again: boolean }
export function LessonView({ id }: { id: string }) {
  const l = LESSONS.find(x => x.id === id)
  const [quiz, setQuiz] = useState(-1), [q, setQ] = useState<Turn[]>([]), [ok, setOk] = useState(0), [extra, setExtra] = useState(0)
  if (!l) return <Frame title="No encontré esa lección" back="/curso"><p>Vuelve a la lista y elige otra.</p></Frame>
  const start = () => { setQ(l.qs.map((x, base) => ({ q: x, base, again: false }))); setQuiz(0); setOk(0); setExtra(0); scrollTo(0, 0) }
  const next = (good: boolean) => {
    const t = q[quiz], rest = [...q], total = ok + (good && !t.again ? 1 : 0)
    if (!t.again) { logAnswer(l.qs[t.base].id, good); setOk(total) }
    if (!good) { const o = l.qs[t.base]; rest.splice(Math.min(rest.length, quiz + 3), 0, { q: t.q === o && o.twin ? o.twin : o, base: t.base, again: true }); setQ(rest); setExtra(extra + 1) }
    if (quiz + 1 === rest.length) { set(s => ({ lessons: { ...s.lessons, [l.id]: Math.max(total, s.lessons[l.id] ?? 0) } })); markDone(`leccion:${l.id}`); sfx('fin') }
    setQuiz(quiz + 1); scrollTo(0, 0)
  }
  if (quiz >= 0 && quiz >= q.length) { const after = nextLesson(get()); return <Frame title={l.title} back="/curso"><Finish mood={ok === l.qs.length ? 'guau' : 'feliz'} big={<><b className="num">{ok}</b> de {l.qs.length} a la primera</>}><p>{ok === l.qs.length ? 'Señal limpia. El pájaro llega con copete.' : `Y las demás también cayeron, con ${extra} ${extra === 1 ? 'vuelta' : 'vueltas'} de más. Mañana te las pregunto otra vez en Interferencias, para ver si se quedaron.`}</p><p className="row">{after && <a className="btn main" href={`#/leccion/${after.id}`}>Siguiente: {after.title}</a>}<a className="btn" href="#/">Volver a la cabina</a><button className="txt" onClick={() => setQuiz(-1)}>Releer la lección</button></p></Finish></Frame> }
  if (quiz >= 0) return <Frame title={l.title} back="/curso" right={<Pips n={q.length} i={quiz} />}>{q[quiz].again && <AgainTag>La misma regla, con otra frase. Se queda hasta que te salga a la primera.</AgainTag>}<Choice key={quiz} q={q[quiz].q} onNext={next} ctx={{ lesson: l }} again={q[quiz].again} last={quiz + 1 === q.length} /></Frame>
  return <Frame title={l.title} back="/curso"><article className="lesson"><p className="lead">{l.lead}</p><LessonBody l={l} /><button className="btn main" onClick={start}>Ponerla a prueba</button></article></Frame>
}

export function Practice() {
  const s = useStore(), errs = Object.keys(s.errors).length
  return <main><h1>Práctica</h1><p className="lead">Las doce tareas del examen. Aquí no corre el reloj: si fallas, hay pista, explicación y otra vuelta.</p>
    {SECTIONS.map(sec => <section key={sec} className="shelf"><h2 lang="en">{sec[0].toUpperCase() + sec.slice(1)} <small lang="es">{s.skill[sec].n ? `tu señal: ${fmt(s.skill[sec].v)}` : 'sin medir'}</small></h2><ul className="labels">
      {TASKS.filter(t => t.section === sec).map(t => <Label key={t.kind} id={t.kind} href={`#/t/${t.kind}`} name={t.en} lang="en" foot={t.exam}>{t.es}</Label>)}</ul></section>)}
    <section className="shelf"><h2>Interferencias</h2><p>{errs ? <><a href="#/interferencias">{errs} {errs === 1 ? 'pregunta que fallaste espera' : 'preguntas que fallaste esperan'}</a> a que las aciertes en dos días distintos.</> : 'Aquí se guardan las preguntas que fallas. Por ahora no hay ninguna.'}</p></section></main>
}

export function Errors() {
  const s = useStore()
  const [queue, setQueue] = useState<{ id: string; again?: boolean }[] | null>(null), [i, setI] = useState(0), [ok, setOk] = useState(0)
  const all = Object.keys(s.errors), due = dueErrors(s)
  const find = (qid: string): { item?: Item; n: number; q?: Question } => {
    const k = qid.lastIndexOf('.'), base = qid.slice(0, k), n = +qid.slice(k + 1), item = itemById.get(base)
    return item ? { item, n } : { n, q: LESSONS.find(l => `l-${l.id}` === base)?.qs[n] }
  }
  const start = (ids: string[]) => { setQueue(ids.filter(x => { const f = find(x); return f.item?.qs[f.n] || f.q }).slice(0, 10).map(id => ({ id }))); setI(0); setOk(0) }
  if (!queue) return <main><h1>Interferencias</h1><Finish mood={all.length ? 'piensa' : 'calma'} big={all.length ? <><b className="num">{all.length}</b> guardadas, <b className="num">{due.length}</b> para hoy</> : 'Banda limpia'}>
    <p>{all.length === 0 ? 'Cuando falles una pregunta aparecerá aquí, y eso es buena señal: se aprende más de un error revisado que de diez aciertos.' : 'Cada pregunta que fallas vuelve al día siguiente y luego a los tres días. Con dos aciertos en días distintos, desaparece.'}{s.cleared > 0 && ` Ya eliminaste ${s.cleared}.`}</p>
    {all.length > 0 && <p className="row">{due.length > 0 && <button className="btn main" onClick={() => start(due)}>Repasar las de hoy</button>}<button className="btn" onClick={() => start(all)}>Repasar cualquiera</button></p>}</Finish></main>
  const firsts = queue.filter(x => !x.again).length
  if (i >= queue.length) return <Frame title="Interferencias" back="/"><Finish mood={ok === firsts ? 'guau' : 'feliz'} big={<><b className="num">{ok}</b> de {firsts} a la primera</>}><p>{ok === firsts ? 'Banda limpia por hoy.' : 'Las demás ya las resolviste. Mañana veremos si se quedaron.'}</p><p className="row"><a className="btn main" href="#/">Volver a la cabina</a><button className="btn" onClick={() => setQueue(null)}>Ver las que quedan</button></p></Finish></Frame>
  const { id, again } = queue[i], f = find(id), q = again && f.q?.twin ? f.q.twin : f.q
  const next = (good: boolean) => { if (!again) { logAnswer(id, good); if (good) setOk(ok + 1) } const rest = good ? queue : [...queue, { id, again: true }]; setQueue(rest); if (i + 1 === rest.length) { markDone('interferencias'); sfx('fin') } setI(i + 1); scrollTo(0, 0) }
  return <Frame title="Interferencias" back="/interferencias" right={<Pips n={queue.length} i={i} />}><div key={i}>{again && <AgainTag />}{f.item ? <ItemTask item={f.item} only={[f.n]} again={again} onDone={r => next(r[0].ok)} /> : <Choice q={q!} again={again} onNext={next} />}</div></Frame>
}

export function Words() {
  const s = useStore(), [open, setOpen] = useState<string | null>(null), [q, setQ] = useState('')
  const due = dueWords(s).length, known = learned(s), hit = q.trim().toLowerCase()
  const row = (w: (typeof WORDS)[number]) => <li key={w.id}><button className="txt say" lang="en" onClick={() => playOnce(w.id)} aria-label={`Escuchar ${w.w}`}>{w.w}</button><span><b>{w.es}</b><em lang="en">{w.ex.replaceAll('*', '')}</em></span><i className={`lvl l${Math.min(4, s.srs[w.id]?.box ?? 0)}`} title={s.srs[w.id] ? `Caja ${s.srs[w.id].box} de 6` : 'Sin estudiar'} /></li>
  return <main><h1>Palabras</h1><p className="lead">{WORDS.length} palabras y expresiones elegidas para el examen. Llevas {Object.keys(s.srs).length} vistas y {known} fijas.</p>
    <p className="row"><a className="btn main" href="#/palabras/repaso">{due ? `Repasar ${due}` : 'Aprender palabras nuevas'}</a><input type="search" placeholder="Buscar en inglés o español" aria-label="Buscar palabra" value={q} onChange={e => setQ(e.target.value)} /></p>
    {hit ? <ul className="lex">{WORDS.filter(w => w.w.toLowerCase().includes(hit) || w.es.toLowerCase().includes(hit)).map(row)}</ul> :
      <ol className="guide themes">{THEMES.map(t => { const ws = WORDS.filter(w => w.theme === t.id), n = ws.filter(w => s.srs[w.id]).length; return <li key={t.id}>
        <button className="rowbtn" aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? null : t.id)}><span className="what"><b>{t.title}</b></span><span className="st">{n} de {ws.length}</span></button>
        {open === t.id && <><p><a className="btn" href={`#/palabras/repaso/${t.id}`}>Estudiar este tema</a></p><ul className="lex">{ws.map(row)}</ul></>}</li> })}</ol>}</main>
}

/** Repaso con recuerdo activo: se escribe la palabra dentro de su oración. Las nuevas se presentan primero. */
export function WordReview({ theme }: { theme?: string }) {
  const [queue, setQueue] = useState(() => wordQueue(get(), theme)), [i, setI] = useState(0), [val, setVal] = useState(''), [st, setSt] = useState<'ask' | 'ok' | 'no'>('ask'), [ok, setOk] = useState(0)
  const [fresh, setFresh] = useState(() => new Set(queue.filter(x => !get().srs[x]))), [again, setAgain] = useState(() => new Set<string>())
  const w = wordById.get(queue[i]), isNew = !!w && fresh.has(w.id)
  const parts = useMemo(() => w?.ex.split('*') ?? [], [w])
  if (!queue.length) return <Frame title="Palabras" back="/palabras"><p>Hoy no queda nada por repasar aquí. Vuelve mañana: el olvido también necesita su tiempo.</p></Frame>
  if (!w) return <Frame title="Palabras" back="/palabras"><Finish mood="feliz" big={<><b className="num">{ok}</b> recordadas a la primera</>}><p>Las que fallaste vuelven mañana. Las demás, cuando estés a punto de olvidarlas.</p><p className="row"><a className="btn main" href="#/">Volver a la cabina</a><a className="btn" href="#/juegos/parejas">Jugar Pares sueltos</a></p></Finish></Frame>
  const clean = (x: string) => x.toLowerCase().replace(/[’']/g, "'").replace(/é/g, 'e').trim()
  const next = () => { if (i + 1 === queue.length) { markDone('palabras'); sfx('fin') } setI(i + 1); setVal(''); setSt('ask') }
  const learn = () => { setFresh(f => { const n = new Set(f); n.delete(w.id); return n }); setQueue(a => { const b = [...a]; b.splice(i, 1); b.splice(Math.min(b.length, i + 3), 0, w.id); return b }) }
  const check = () => {
    if (st !== 'ask') return next()
    const good = [w.answer, w.w].some(a => clean(a) === clean(val))
    setSt(good ? 'ok' : 'no'); sfx(good ? 'ok' : 'no'); playOnce(w.id)
    if (!again.has(w.id)) { reviewWord(w.id, good); if (good) { setOk(ok + 1); scoreWord() } }
    if (!good) { setAgain(new Set(again).add(w.id)); setQueue([...queue, w.id]) }
  }
  return <Frame title="Palabras" back="/palabras" right={<span className="num">{i + 1} / {queue.length}</span>}>
    {isNew ? <div className="card"><p className="wordbig" lang="en">{w.w}</p><p>{w.es} <small>{w.pos}</small></p><p lang="en">{w.def}</p><p className="ex"><span lang="en">{parts.map((x, k) => k % 2 ? <b key={k}>{x}</b> : x)}</span></p>
      <p className="row"><button className="btn" onClick={() => playOnce(w.id)}>Escuchar</button><button className="btn main" onClick={learn}>La tengo</button><button className="txt" onClick={() => { reviewWord(w.id, true); reviewWord(w.id, true); setFresh(f => { const n = new Set(f); n.delete(w.id); return n }); next() }}>Ya la conocía</button></p></div>
      : <form className="card" onSubmit={e => { e.preventDefault(); check() }}><p lang="en">{w.def} <small>{w.pos}</small></p><p>{w.es.replace(/\s*\(no ".*?"\)/, '')}</p>
        <p className="recall" lang="en">{parts[0]}{st === 'ask' ? <input key={w.id + i} autoFocus value={val} onChange={e => setVal(e.target.value)} placeholder={`${w.answer.replace(/^'/, '')[0]}…`} style={{ width: `${Math.max(5, w.answer.length + 2)}ch` }} autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} aria-label="Escribe la palabra que falta" /> : <b className={st}>{w.answer}</b>}{parts.slice(2).join('')}</p>
        <div className="after" aria-live="polite">{st === 'no' && <div className="coach bad"><Grillo mood="ups" size={76} /><div><p className="lead2"><span lang="en">{w.answer}</span>{val && <>, no <s lang="en">{val}</s></>}</p>
          <p>{w.es}. <span lang="en">{w.def}</span></p><p className="ex" lang="en">{w.ex.replaceAll('*', '')}</p>{w.answer !== w.w && <p>Viene de <b lang="en">{w.w}</b>. En la oración cambia de forma.</p>}<p className="tip">Dila en voz alta con toda la frase. Vuelve antes de terminar.</p></div></div>}{st === 'ok' && <p className="why"><b>Recibido.</b></p>}
          <button className="btn main" autoFocus={st !== 'ask'} key={st}>{st !== 'ask' ? 'Siguiente' : val ? 'Revisar' : 'No me acuerdo'}</button></div></form>}
  </Frame>
}
