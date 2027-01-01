import { useEffect, useMemo, useRef, useState } from 'react'
import { cloze } from '../content/parse'
import type { Item, Sentence, SpeakingSet, WritingTask } from '../content/parse'
import { shuffle } from '../lib/study'
import type { Answer } from '../lib/rating'
import { score } from '../lib/play'
import { Grillo } from './Grillo'
import { playOnce, sfx, stopAudio } from '../lib/sound'
import { RUBRIC, review } from '../lib/check'
import { compare, listen } from '../lib/speech'
import type { Take } from '../lib/speech'
import { Choice, Player, Timer } from './bits'
import { AskAi } from './AiReview'
import type { AiReview } from '../lib/grader'

export type Result = Answer & { qid?: string }
interface P { exam?: boolean; onDone: (r: Result[]) => void }

/* ---------- Complete the Words ---------- */
export function ClozeTask({ item, exam, onDone, report }: P & { item: Item; report?: (r: Result[]) => void }) {
  const toks = useMemo(() => cloze(item.body), [item])
  const gaps = toks.filter(t => 'missing' in t)
  const [val, setVal] = useState<string[]>(() => gaps.map(() => '')), [turn, setTurn] = useState(0), [fixed, setFixed] = useState<boolean[]>([]), [first, setFirst] = useState<Result[]>([])
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const good = (n: number) => val[n].toLowerCase() === gaps[n].missing.toLowerCase()
  const res = (): Result[] => gaps.map((_, n) => ({ ok: good(n), level: item.level, guess: 0.08 }))
  useEffect(() => { report?.(res()) }) // en simulacro, conserva lo escrito si se acaba el tiempo
  const all = gaps.every((_, n) => good(n)), done = turn > 0 && fixed.every(Boolean)
  // Vuelta 0: a ciegas. Vuelta 1: pista con la primera letra. Vuelta 2 en adelante: se ve la palabra y hay que escribirla.
  const finish = () => {
    if (exam) return onDone(res())
    if (done) return onDone(first)
    const now = gaps.map((_, n) => good(n))
    if (turn === 0) { setFirst(res()); score(all) } else if (all) score(true, true)
    sfx(all ? 'ok' : 'no'); setFixed(now); setTurn(turn + 1)
    setVal(val.map((v, n) => (now[n] ? v : turn === 0 && gaps[n].missing.length > 1 ? gaps[n].missing[0] : '')))
    const k = now.indexOf(false); if (k >= 0) setTimeout(() => refs.current[k]?.focus(), 30)
  }
  const hits = first.filter(r => r.ok).length, left = fixed.filter(x => !x).length
  return (
    <form className="clozebox" onSubmit={e => { e.preventDefault(); finish() }}>
      <p className="cloze" lang="en">
        {toks.map((t, i) => 'text' in t ? <span key={i}>{t.text}</span> : (
          <span key={i} className={`gap ${turn ? (fixed[t.n] ? 'right' : 'wrong') : ''}`}>{t.shown}
            <input ref={e => { refs.current[t.n] = e }} value={val[t.n]} maxLength={t.missing.length} readOnly={turn > 0 && fixed[t.n]} style={{ width: `calc(${t.missing.length} * var(--cell))` }}
              autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} aria-label={`Hueco ${t.n + 1}: ${t.shown}, faltan ${t.missing.length} letras`}
              onChange={e => { const v = e.target.value.replace(/[^a-z]/gi, ''); setVal(o => o.map((x, k) => (k === t.n ? v : x))); if (v.length === t.missing.length) { let k = t.n + 1; while (turn && fixed[k]) k++; refs.current[k]?.focus() } }}
              onKeyDown={e => { if (e.key === 'Backspace' && !val[t.n]) refs.current[t.n - 1]?.focus() }} />
            {turn > 1 && !fixed[t.n] && <ins>{t.shown}{t.missing}</ins>}{t.post}</span>
        ))}
      </p>
      <div className="after" aria-live="polite">
        {turn > 0 && <div className={`coach ${done ? 'good' : turn > 1 ? 'bad' : 'nudge'}`}><Grillo mood={done ? 'feliz' : turn > 1 ? 'ups' : 'piensa'} size={76} /><div>
          <p className="lead2">{done ? (hits === gaps.length ? 'Los diez a la primera.' : `Completo. A la primera salieron ${hits} de ${gaps.length}.`) : `${hits} de ${gaps.length} a la primera. ${left === 1 ? 'Falta uno.' : `Faltan ${left}.`}`}</p>
          {!done && turn === 1 && <p>Te dejé la primera letra que falta. Pregúntate qué tipo de palabra cabe ahí: verbo, sustantivo o conector. Luego revisa la terminación: plural, pasado, adverbio.</p>}
          {!done && turn > 1 && <p>Ya puedes ver la palabra. Escríbela completa: la mano también aprende. Fíjate en {gaps.filter((_, n) => !fixed[n]).slice(0, 3).map((g, i) => <span key={g.n}>{i > 0 && ', '}<b lang="en">{g.shown}{g.missing}</b></span>)}.</p>}
          {done && hits < gaps.length && <p>Estas te costaron: {gaps.filter((_, n) => !first[n]?.ok).map((g, i) => <span key={g.n}>{i > 0 && ', '}<b lang="en">{g.shown}{g.missing}</b></span>)}. Léelas otra vez dentro del párrafo antes de seguir.</p>}</div></div>}
        <button className="btn main">{exam ? 'Siguiente' : done ? 'Terminar' : turn ? 'Revisar de nuevo' : 'Revisar'}</button>
      </div>
    </form>
  )
}

/* ---------- Lectura y escucha de opción múltiple ---------- */
const Sheet = ({ item }: { item: Item }) => {
  if (item.genre === 'Mensaje de texto') return <div className="sheet chat" lang="en">{item.body.split('\n').map((l, i) => { const k = l.indexOf(':'); return <p key={i} className={l.startsWith(item.body.split(':')[0]) ? 'a' : 'b'}><b>{l.slice(0, k)}</b>{l.slice(k + 1)}</p> })}</div>
  return <article className={`sheet ${item.kind}`} lang="en">{item.kind === 'acad' && <h2>{item.title}</h2>}{item.body.split('\n').map((l, i) => <p key={i} className={i === 0 && item.kind === 'daily' ? 'first' : ''}>{l || '\u00a0'}</p>)}</article>
}
export const Transcript = ({ item }: { item: Item }) => (
  <details className="script"><summary>Leer lo que se dijo</summary><div lang="en">{item.body.split('\n').map((l, i) => <p key={i}>{item.kind === 'conv' ? <><b>{l[0] === 'W' ? 'Woman' : 'Man'}</b> {l.slice(3)}</> : l.replace(/^N: /, '')}</p>)}</div></details>
)
export function ItemTask({ item, exam, onDone, only, again }: P & { item: Item; only?: number[]; again?: boolean }) {
  const qs = only ? only.map(i => item.qs[i]) : item.qs
  const [i, setI] = useState(0), [res, setRes] = useState<Result[]>([]), [heard, setHeard] = useState(false)
  const audio = item.kind === 'lcr' || item.kind === 'conv' || item.kind === 'ann' || item.kind === 'talk'
  const next = (ok: boolean) => {
    const r = [...res, { ok, level: item.level, guess: 0.25, qid: qs[i].id }]
    if (i + 1 < qs.length) { setRes(r); setI(i + 1) } else onDone(r)
  }
  const quiz = <>{qs.length > 1 && <p className="count">Pregunta {i + 1} de {qs.length}</p>}<Choice key={qs[i].id} q={qs[i]} exam={exam} onNext={next} ctx={{ item }} again={again} /></>
  if (!audio) return <div className="split"><Sheet item={item} /><div className="ask">{quiz}</div></div>
  return (
    <div className="hear">
      <Player id={item.id} exam={exam} onEnd={() => setHeard(true)} />
      {(heard || !exam) && <div className={heard || item.kind === 'lcr' ? '' : 'wait'}>{quiz}</div>}
      {!heard && item.kind === 'talk' && <p className="tip">Toma notas en papel: tema, dos o tres puntos y las relaciones entre ellos.</p>}
      {!exam && heard && <Transcript item={item} />}
    </div>
  )
}

/* ---------- Build a Sentence ---------- */
export function SentenceTask({ s, exam, onDone, again }: P & { s: Sentence; again?: boolean }) {
  const pool = useMemo(() => shuffle([...s.chunks, ...(s.extra ? [s.extra] : [])]).map((t, i) => ({ t: t === s.chunks[0] && !/^I\b/.test(t) ? t[0].toLowerCase() + t.slice(1) : t, i })), [s])
  const [put, setPut] = useState<number[]>([]), [st, setSt] = useState<'ask' | 'ok' | 'no'>('ask'), [miss, setMiss] = useState(0)
  const words = put.map(i => pool[i].t), said = words.join(' ').toLowerCase(), done = st !== 'ask'
  const ok = [s.chunks.join(' '), ...s.alts].some(a => a.toLowerCase() === said)
  const at = s.chunks.findIndex((c, k) => c.toLowerCase() !== words[k]?.toLowerCase())
  const finish = () => {
    if (exam) return onDone([{ ok, level: s.level, guess: 0.05 }])
    if (st === 'ok') return onDone([{ ok: miss === 0, level: s.level, guess: 0.05 }])
    if (st === 'no') { setPut([]); return setSt('ask') }
    setSt(ok ? 'ok' : 'no'); sfx(ok ? 'ok' : 'no'); if (ok || !miss) score(ok && !miss, again); if (ok && miss) score(true, true)
    if (!ok) setMiss(miss + 1)
  }
  const full = <b lang="en">{s.chunks.join(' ')}{s.end}</b>
  return (
    <div className="build">
      <p className="says" lang="en">{s.prompt}</p>
      <div className={`line ${done ? (ok ? 'right' : 'wrong') : ''}`} lang="en" aria-label="Tu oración">
        {put.map((i, k) => <button key={i} disabled={done} onClick={() => setPut(put.filter(x => x !== i))}>{k === 0 ? pool[i].t[0].toUpperCase() + pool[i].t.slice(1) : pool[i].t}</button>)}
        {put.length === 0 ? <span className="ghost">{miss ? 'Ahora de memoria' : 'Toca las piezas en orden'}</span> : <span>{s.end}</span>}
      </div>
      <div className="pieces" lang="en">{pool.map(p => <button key={p.i} disabled={done || put.includes(p.i)} onClick={() => setPut([...put, p.i])}>{p.t}</button>)}</div>
      {s.extra && !done && <p className="tip">Sobra una pieza.</p>}
      <div className="after" aria-live="polite">
        {st === 'ok' && <div className="coach good"><Grillo mood="feliz" size={72} /><div><p className="lead2">{miss ? 'Ahora sí, y sin ayuda.' : 'Recibido.'}</p><p>{s.note}</p></div></div>}
        {st === 'no' && <div className="coach bad"><Grillo mood="ups" size={84} /><div>
          <p className="lead2">{at > 0 ? <>Ibas bien hasta <span lang="en">“{s.chunks.slice(0, at).join(' ')}”</span>.</> : 'El arranque es lo que falló.'}</p>
          {at >= 0 && <p>Ahí seguía <b lang="en">{s.chunks[at]}</b>{words[at] ? <>, y pusiste <b lang="en">{words[at]}</b></> : ', y dejaste la oración corta'}.{s.extra && words.some(w => w.toLowerCase() === s.extra.toLowerCase()) && <> Además usaste la pieza que sobra, <b lang="en">{s.extra}</b>.</>}</p>}
          <p>La oración completa: {full}</p><p><b>La regla.</b> {s.note}</p>
          <p className="tip">{s.prompt.includes('?') ? 'Busca primero al sujeto, luego su verbo, y deja el lugar y el tiempo para el final.' : 'Busca primero al sujeto y pega a su verbo; lo demás se acomoda alrededor.'} Léela en voz alta una vez y vuelve a armarla.</p></div></div>}
        <button className="btn main" disabled={!put.length && st === 'ask'} onClick={finish}>{exam ? 'Siguiente' : st === 'ok' ? 'Siguiente' : st === 'no' ? 'Armarla de memoria' : 'Revisar'}</button>
      </div>
    </div>
  )
}

/* ---------- Rúbrica ---------- */
export function Rubric({ kind, value, onPick }: { kind: keyof typeof RUBRIC; value: number; onPick: (n: number) => void }) {
  return <fieldset className="rubric"><legend>¿Dónde lo pondrías con honestidad?</legend>{RUBRIC[kind].map((r, n) => <label key={n} className={value === n ? 'on' : ''}><input type="radio" name="rub" checked={value === n} onChange={() => onPick(n)} /><b>{n}</b> {r}</label>)}</fieldset>
}

/* ---------- Escritura ---------- */
export function WritingPrompt({ t }: { t: WritingTask }) {
  return <div className="sheet" lang="en">
    {t.kind === 'email' ? <><p>{t.prompt}</p><p>Write an email. In your email, do the following:</p><ul>{t.points.map(p => <li key={p}>{p}</li>)}</ul></>
      : <><p className="who">{t.prof}</p><p>{t.prompt}</p>{t.posts.map(p => <div className="post" key={p.name}><b>{p.name}</b><p>{p.text}</p></div>)}</>}
  </div>
}
export function WritingTaskView({ t, exam, onDone }: { t: WritingTask; exam?: boolean; onDone: (score: number, text: string, ai?: AiReview) => void }) {
  const [ai, setAi] = useState<AiReview>()
  const [text, setText] = useState(''), [phase, setPhase] = useState<'ready' | 'write' | 'check'>(exam ? 'write' : 'ready'), [score, setScore] = useState(0)
  const rep = useMemo(() => review(text, t.kind), [text, t])
  const secs = t.kind === 'email' ? 420 : 600
  const stop = () => { if (exam) return onDone(rep.score, text); setScore(rep.score); setPhase('check'); sfx('fin'); scrollTo(0, 0) }
  if (phase === 'check') return (
    <div className="split">
      <div><h2>Tu texto</h2><div className="sheet mine" lang="en">{text ? text.split('\n').map((l, i) => <p key={i}>{l || '\u00a0'}</p>) : <p>No escribiste nada esta vez.</p>}</div>
        <details className="script" open><summary>Una respuesta modelo de nivel 5</summary><div lang="en">{t.model.split('\n').map((l, i) => <p key={i}>{l || '\u00a0'}</p>)}</div></details></div>
      <div className="ask"><h2>Revisión</h2>
        <p className="facts"><span><b className="num">{rep.words}</b> palabras</span><span><b className="num">{rep.sentences}</b> oraciones</span><span><b className="num">{rep.avg}</b> palabras por oración</span></p>
        <p>{rep.links.length ? <>Conectores que usaste: <em lang="en">{rep.links.join(', ')}</em>.</> : 'No detecté conectores. Une al menos dos ideas con although, because o for example.'}</p>
        {rep.hits.length > 0 ? <ul className="hits">{rep.hits.map(h => <li key={h.tip}><mark lang="en">{h.found}</mark> {h.tip}</li>)}</ul> : rep.words > 30 && <p>No encontré errores típicos del español. Eso no significa que no haya otros: compara con el modelo.</p>}
        <AskAi t={t} text={text} onReview={r => { setAi(r); setScore(r.score) }} />
        <Rubric kind={t.kind} value={score} onPick={setScore} />
        <p className="tip">{ai ? `Marqué el ${ai.score} que propuso la IA. Puedes cambiarlo.` : `Marqué un ${rep.score} según extensión, conectores y errores. Es una guía automática; tu lectura cuenta más.`}</p>
        <button className="btn main" onClick={() => onDone(score, text, ai)}>Guardar y terminar</button></div>
    </div>)
  return (
    <div className="split">
      <WritingPrompt t={t} />
      <div className="ask">
        {phase === 'ready' ? <><p>Tendrás {secs / 60} minutos. {t.kind === 'email' ? 'Cubre los tres puntos con detalles concretos.' : 'Da tu opinión, apóyala y añade algo que los demás no dijeron. Escribe al menos 100 palabras.'}</p><button className="btn main" onClick={() => setPhase('write')}>Empezar el reloj</button></>
          : <><textarea lang="en" autoFocus value={text} onChange={e => setText(e.target.value)} spellCheck={false} aria-label="Tu respuesta" placeholder={t.kind === 'email' ? 'Dear ...' : 'I think ...'} />
            <p className="bar"><span className="num">{rep.words} palabras</span><Timer secs={secs} onEnd={stop} label="Quedan" /><button className="btn main" onClick={stop}>Entregar</button></p></>}
      </div>
    </div>
  )
}

/* ---------- Habla ---------- */
type Turn = { take: Take; score: number }
export function SpeakingTask({ set, exam, onDone }: { set: SpeakingSet; exam?: boolean; onDone: (scores: number[]) => void }) {
  const [i, setI] = useState(-1), [ph, setPh] = useState<'play' | 'rec' | 'saving' | 'back'>('play'), [turns, setTurns] = useState<Turn[]>([])
  const live = useRef<{ stop: () => Promise<Take> } | null>(null), dead = useRef(false)
  const rep = set.kind === 'rep', line = set.lines[i]
  const secs = rep ? Math.min(12, 8 + Math.floor(Math.max(0, i) * 0.7)) : 45
  useEffect(() => { dead.current = false; return () => { dead.current = true; stopAudio(); void live.current?.stop() } }, [])
  const record = async () => {
    const l = await listen(rep ? 'text' : 'audio')
    if (dead.current) { void l.stop(); return }
    live.current = l; sfx('rec'); setPh('rec')
  }
  const start = (n: number) => { setI(n); setPh('play'); playOnce(set.lines[n].id, () => { if (!dead.current) void record() }) }
  const stop = async () => {
    if (ph !== 'rec') return
    setPh('saving')
    const take = (await live.current?.stop()) ?? {}; live.current = null
    if (dead.current) return
    const words = (take.text ?? '').split(/\s+/).filter(Boolean).length
    const score = take.text ? (rep ? compare(line.text, take.text).score : words < 5 ? 1 : words < 25 ? 2 : words < 55 ? 3 : 4) : take.url ? 3 : 0
    const all = [...turns, { take, score }]; setTurns(all)
    if (exam) { if (i + 1 < set.lines.length) start(i + 1); else setPh('back') } else setPh('back')
  }
  const rate = (k: number, n: number) => setTurns(turns.map((t, j) => (j === k ? { ...t, score: n } : t)))
  if (i < 0) return <div className="hear"><p>{rep ? 'Oirás siete oraciones, una por una. Después del tono, repite cada una exactamente como la escuchaste.' : 'Oirás cuatro preguntas. Después del tono tienes 45 segundos para contestar cada una, sin tiempo de preparación.'}</p>
    <p className="tip">El navegador pedirá permiso para usar el micrófono. La grabación se queda en tu dispositivo. La transcripción la hace el servicio de voz de tu navegador, si lo tiene.</p>
    <button className="btn main" onClick={() => start(0)}>Estoy listo</button></div>
  const shown = exam && ph === 'back' ? turns.map((_, k) => k) : ph === 'back' ? [turns.length - 1] : []
  return (
    <div className="hear">
      {!(exam && ph === 'back') && <p className="count">{rep ? 'Oración' : 'Pregunta'} {i + 1} de {set.lines.length}</p>}
      {ph === 'play' && <p className="cue">Escucha</p>}
      {ph === 'rec' && <><p className="cue rec">Habla ahora</p>{!rep && !exam && <p className="stem" lang="en">{line.text}</p>}<Timer key={i} secs={secs} onEnd={stop} label="Quedan" /> <button className="btn" onClick={stop}>Ya terminé</button></>}
      {ph === 'saving' && <p className="cue">Guardando</p>}
      {shown.map(k => <TurnReview key={k} set={set} k={k} turn={turns[k]} onRate={n => rate(k, n)} />)}
      {ph === 'back' && <div className="after">
        {!exam && <button className="btn" onClick={() => { setTurns(turns.slice(0, -1)); start(i) }}>Repetir</button>}
        <button className="btn main" onClick={() => { if (!exam && i + 1 < set.lines.length) start(i + 1); else onDone(turns.map(t => t.score)) }}>{!exam && i + 1 < set.lines.length ? 'Siguiente' : 'Terminar'}</button></div>}
    </div>
  )
}
function TurnReview({ set, k, turn, onRate }: { set: SpeakingSet; k: number; turn: Turn; onRate: (n: number) => void }) {
  const line = set.lines[k], rep = set.kind === 'rep', c = turn.take.text && rep ? compare(line.text, turn.take.text) : null
  return <section className="turn">
    {c ? <p className="stem" lang="en">{c.words.map((w, i) => <span key={i} className={c.hit[i] === false ? 'miss' : ''}>{w} </span>)}</p> : <p className="stem" lang="en">{line.text}</p>}
    {turn.take.error === 'mic' && <p className="warn">No tengo acceso al micrófono. Actívalo en los permisos del sitio, o contesta en voz alta y califícate.</p>}
    {turn.take.text ? <p>Se entendió: <em lang="en">{turn.take.text}</em></p> : !turn.take.error && <p className="tip">Tu navegador no transcribió la voz. Escúchate y compara.</p>}
    <p className="row"><button className="btn" onClick={() => playOnce(line.id)}>Oír el original</button>{turn.take.url && <audio controls src={turn.take.url} aria-label="Tu grabación" />}</p>
    {line.model && <details className="script"><summary>Una respuesta de nivel 5</summary><p lang="en">{line.model}</p></details>}
    {(!c || !rep) && <Rubric1 kind={set.kind} value={turn.score} onPick={onRate} />}
    {c && <p><b className="num">{turn.score} de 5.</b> {RUBRIC.rep[turn.score]}{turn.score < 4 && ' Oye el original fijándote solo en las palabras subrayadas y repítela hasta que salga.'}</p>}
  </section>
}
function Rubric1({ kind, value, onPick }: { kind: 'rep' | 'int'; value: number; onPick: (n: number) => void }) {
  return <div className="rate"><span>Calificación</span>{[0, 1, 2, 3, 4, 5].map(n => <button key={n} aria-pressed={value === n} onClick={() => onPick(n)}>{n}</button>)}<small>{RUBRIC[kind][value]}</small></div>
}
