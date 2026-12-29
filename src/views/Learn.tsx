import { useMemo, useState } from 'react'
import { LESSONS, SECTIONS, TASKS, THEMES, WORDS, itemById, wordById } from '../content'
import type { Item, Question } from '../content/parse'
import { get, markDone, set, useStore } from '../lib/store'
import { dueErrors, dueWords, learned, logAnswer, reviewWord, wordQueue } from '../lib/study'
import { fmt } from '../lib/rating'
import { playOnce, sfx } from '../lib/sound'
import { Choice, Frame, Pips } from '../ui/bits'
import { ItemTask } from '../ui/tasks'


const TRACKS = [['base', 'Desde cero', 'Lo que sostiene todo lo demás. Si ya lo dominas, la prueba inicial te lo salta.'], ['gramatica', 'Gramática que sí cae', 'Lo que el español te hace decir mal, en el orden en que más puntos cuesta.'], ['reading', 'Reading', ''], ['listening', 'Listening', ''], ['writing', 'Writing', ''], ['speaking', 'Speaking', ''], ['altura', 'Hacia el 6', 'Nivel C1 y C2: lo que distingue una respuesta correcta de una excelente.'], ['estrategia', 'Antes de salir al aire', '']] as const
export function Course() {
  const s = useStore()
  return <main><h1>Lecciones</h1><p className="lead">{Object.keys(s.lessons).length} de {LESSONS.length} completas. Puedes seguir el orden o saltar a lo que te haga falta.</p>
    {TRACKS.map(([id, t, d]) => <section key={id} className="track"><div><h2>{t}</h2>{d && <p>{d}</p>}</div><ol className="guide">
      {LESSONS.filter(l => l.track === id).map(l => { const r = s.lessons[l.id], known = r === undefined && s.known.includes(l.id); return <li key={l.id} className={r !== undefined || known ? 'ok' : ''}><a href={`#/leccion/${l.id}`}><span className="num at">{fmt(l.level)}</span><span className="what"><b>{l.title}</b></span><span className="st">{r !== undefined ? `${r} de ${l.qs.length}` : known ? 'ya la sabías' : `${l.mins} min`}</span></a></li> })}</ol></section>)}
    <p className="tip">El número de la izquierda es el nivel aproximado de cada lección en la escala del examen.</p></main>
}

export function LessonView({ id }: { id: string }) {
  const l = LESSONS.find(x => x.id === id)
  const [quiz, setQuiz] = useState(-1), [ok, setOk] = useState(0)
  if (!l) return <Frame title="No encontré esa lección" back="/curso"><p>Vuelve a la lista y elige otra.</p></Frame>
  const next = (good: boolean) => {
    logAnswer(l.qs[quiz].id, good)
    const total = ok + (good ? 1 : 0); setOk(total)
    if (quiz + 1 === l.qs.length) { set(s => ({ lessons: { ...s.lessons, [l.id]: Math.max(total, s.lessons[l.id] ?? 0) } })); markDone(`leccion:${l.id}`); sfx('fin') }
    setQuiz(quiz + 1)
  }
  if (quiz >= l.qs.length) return <Frame title={l.title} back="/curso"><p className="score"><b className="num">{ok}</b> de {l.qs.length}</p><p>{ok === l.qs.length ? 'Señal limpia. Esta lección ya es tuya.' : 'Las que fallaste pasan a Interferencias y volverán mañana.'}</p><p className="row"><a className="btn main" href="#/">Volver a la programación</a><button className="btn" onClick={() => { setQuiz(-1); setOk(0) }}>Releer la lección</button></p></Frame>
  if (quiz >= 0) return <Frame title={l.title} back="/curso" right={<Pips n={l.qs.length} i={quiz} />}><Choice key={quiz} q={l.qs[quiz]} onNext={next} last={quiz + 1 === l.qs.length} /></Frame>
  return <Frame title={l.title} back="/curso"><article className="lesson"><p className="lead">{l.lead}</p>
    {l.blocks.map((b, i) => b.t === 'h' ? <h2 key={i}>{b.x}</h2> : b.t === 'p' ? <p key={i}>{b.x}</p> : b.t === 'ex' ? <p key={i} className="ex"><span lang="en">{b.en}</span>{b.es && <small>{b.es}</small>}</p>
      : <p key={i} className="fix" lang="en"><s>{b.bad}</s><span>{b.good}</span></p>)}
    <button className="btn main" onClick={() => { setQuiz(0); scrollTo(0, 0) }}>Ponerla a prueba</button></article></Frame>
}

export function Practice() {
  const s = useStore()
  return <main><h1>Práctica</h1><p className="lead">Las doce tareas del examen, sueltas. Elige una o deja que tu punto débil elija por ti.</p>
    {SECTIONS.map(sec => <section key={sec} className="track"><div><h2>{sec[0].toUpperCase() + sec.slice(1)}</h2><p>Tu señal: <b className="num">{s.skill[sec].n ? fmt(s.skill[sec].v) : 'sin medir'}</b></p></div><ol className="guide">
      {TASKS.filter(t => t.section === sec).map(t => <li key={t.kind}><a href={`#/t/${t.kind}`}><span className="what"><b lang="en">{t.en}</b><small>{t.es}</small></span><span className="st">{t.exam}</span></a></li>)}</ol></section>)}
    <section className="track"><div><h2>Repaso</h2></div><ol className="guide"><li><a href="#/interferencias"><span className="what"><b>Interferencias</b><small>Las preguntas que fallaste, hasta que dejen de fallar</small></span><span className="st">{Object.keys(s.errors).length} guardadas</span></a></li></ol></section></main>
}

export function Errors() {
  const s = useStore()
  const [queue, setQueue] = useState<string[] | null>(null), [i, setI] = useState(0), [ok, setOk] = useState(0)
  const all = Object.keys(s.errors), due = dueErrors(s)
  const find = (qid: string): { item?: Item; n: number; q?: Question } => {
    const k = qid.lastIndexOf('.'), base = qid.slice(0, k), n = +qid.slice(k + 1), item = itemById.get(base)
    return item ? { item, n } : { n, q: LESSONS.find(l => `l-${l.id}` === base)?.qs[n] }
  }
  const start = (ids: string[]) => { setQueue(ids.filter(x => { const f = find(x); return f.item?.qs[f.n] || f.q }).slice(0, 10)); setI(0); setOk(0) }
  if (!queue) return <main><h1>Interferencias</h1><p className="lead">Cada pregunta que fallas se guarda aquí. Vuelve al día siguiente y luego a los tres días. Con dos aciertos, desaparece.</p>
    <p className="score"><b className="num">{all.length}</b> guardadas, <b className="num">{due.length}</b> para hoy, <b className="num">{s.cleared}</b> eliminadas</p>
    {all.length === 0 ? <p>No hay ninguna. Aparecerán cuando practiques, y eso es buena señal: se aprende más de un error revisado que de diez aciertos.</p>
      : <p className="row">{due.length > 0 && <button className="btn main" onClick={() => start(due)}>Repasar las de hoy</button>}<button className="btn" onClick={() => start(all)}>Repasar cualquiera</button></p>}</main>
  if (i >= queue.length) return <Frame title="Interferencias" back="/"><p className="score"><b className="num">{ok}</b> de {queue.length}</p><p className="row"><a className="btn main" href="#/">Volver a la programación</a><button className="btn" onClick={() => setQueue(null)}>Ver las que quedan</button></p></Frame>
  const f = find(queue[i])
  const next = (good: boolean) => { logAnswer(queue[i], good); if (good) setOk(ok + 1); if (i + 1 === queue.length) { markDone('interferencias'); sfx('fin') } setI(i + 1); scrollTo(0, 0) }
  return <Frame title="Interferencias" back="/interferencias" right={<Pips n={queue.length} i={i} />}><div key={i}>{f.item ? <ItemTask item={f.item} only={[f.n]} onDone={r => next(r[0].ok)} /> : <Choice q={f.q!} onNext={next} />}</div></Frame>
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
  if (!w) return <Frame title="Palabras" back="/palabras"><p className="score"><b className="num">{ok}</b> recordadas a la primera</p><p>Las que fallaste vuelven mañana. Las demás, cuando estés a punto de olvidarlas.</p><p className="row"><a className="btn main" href="#/">Volver a la programación</a></p></Frame>
  const clean = (x: string) => x.toLowerCase().replace(/[’']/g, "'").replace(/é/g, 'e').trim()
  const next = () => { if (i + 1 === queue.length) { markDone('palabras'); sfx('fin') } setI(i + 1); setVal(''); setSt('ask') }
  const learn = () => { setFresh(f => { const n = new Set(f); n.delete(w.id); return n }); setQueue(a => { const b = [...a]; b.splice(i, 1); b.splice(Math.min(b.length, i + 3), 0, w.id); return b }) }
  const check = () => {
    if (st !== 'ask') return next()
    const good = [w.answer, w.w].some(a => clean(a) === clean(val))
    setSt(good ? 'ok' : 'no'); sfx(good ? 'ok' : 'no'); playOnce(w.id)
    if (!again.has(w.id)) { reviewWord(w.id, good); if (good) setOk(ok + 1) }
    if (!good) { setAgain(new Set(again).add(w.id)); setQueue([...queue, w.id]) }
  }
  return <Frame title="Palabras" back="/palabras" right={<span className="num">{i + 1} / {queue.length}</span>}>
    {isNew ? <div className="card"><p className="wordbig" lang="en">{w.w}</p><p>{w.es} <small>{w.pos}</small></p><p lang="en">{w.def}</p><p className="ex"><span lang="en">{parts.map((x, k) => k % 2 ? <b key={k}>{x}</b> : x)}</span></p>
      <p className="row"><button className="btn" onClick={() => playOnce(w.id)}>Escuchar</button><button className="btn main" onClick={learn}>La tengo</button><button className="txt" onClick={() => { reviewWord(w.id, true); reviewWord(w.id, true); setFresh(f => { const n = new Set(f); n.delete(w.id); return n }); next() }}>Ya la conocía</button></p></div>
      : <form className="card" onSubmit={e => { e.preventDefault(); check() }}><p lang="en">{w.def} <small>{w.pos}</small></p><p>{w.es.replace(/\s*\(no ".*?"\)/, '')}</p>
        <p className="recall" lang="en">{parts[0]}{st === 'ask' ? <input key={w.id + i} autoFocus value={val} onChange={e => setVal(e.target.value)} placeholder={`${w.answer.replace(/^'/, '')[0]}…`} style={{ width: `${Math.max(5, w.answer.length + 2)}ch` }} autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} aria-label="Escribe la palabra que falta" /> : <b className={st}>{w.answer}</b>}{parts.slice(2).join('')}</p>
        <div className="after" aria-live="polite">{st === 'no' && <p className="why"><b>Interferencia.</b> {val ? <>Escribiste <s lang="en">{val}</s>.</> : 'Esta vez no salió.'} La verás otra vez antes de terminar.</p>}{st === 'ok' && <p className="why"><b>Recibido.</b></p>}
          <button className="btn main" autoFocus={st !== 'ask'} key={st}>{st !== 'ask' ? 'Siguiente' : val ? 'Revisar' : 'No me acuerdo'}</button></div></form>}
  </Frame>
}
