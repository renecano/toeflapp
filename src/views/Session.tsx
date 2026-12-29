import { useState } from 'react'
import { taskOf, TASKS } from '../content'
import type { Item, Kind, Sentence, SpeakingSet, WritingTask } from '../content/parse'
import { iso, markDone, set } from '../lib/store'
import { logAnswer, markSeen, pickItems, pickSentences, pickSpeaking, pickWriting } from '../lib/study'
import { rate, rateScore } from '../lib/rating'
import { sfx } from '../lib/sound'
import { Frame, Pips } from '../ui/bits'
import { ClozeTask, ItemTask, SentenceTask, SpeakingTask, WritingTaskView } from '../ui/tasks'
import type { Result } from '../ui/tasks'
import type { AiReview } from '../lib/grader'

type Unit = { t: 'item'; x: Item } | { t: 'sentence'; x: Sentence } | { t: 'writing'; x: WritingTask } | { t: 'speaking'; x: SpeakingSet }
const load = (k: Kind): Unit[] => k === 'sentence' ? pickSentences().map(x => ({ t: 'sentence', x })) : k === 'email' || k === 'disc' ? [{ t: 'writing', x: pickWriting(k) }]
  : k === 'rep' || k === 'int' ? [{ t: 'speaking', x: pickSpeaking(k) }] : pickItems(k).map(x => ({ t: 'item', x }))

export function saveWriting(id: string, text: string, score: number, ai?: AiReview) {
  if (text.trim()) set(s => ({ writings: [{ task: id, at: iso(), text, score, ...(ai && { ai }) }, ...s.writings].slice(0, 60) }))
}
export function Session({ kind }: { kind: Kind }) {
  const [units, setUnits] = useState(() => load(kind)), [i, setI] = useState(0), [ok, setOk] = useState([0, 0])
  const info = taskOf(kind), u = units[i]
  const step = () => { markSeen(u.x.id); if (i + 1 === units.length) { markDone(`t:${kind}`); sfx('fin') } setI(i + 1); scrollTo(0, 0) }
  const done = (r: Result[]) => { rate(info.section, r); r.forEach(a => a.qid && logAnswer(a.qid, a.ok)); setOk([ok[0] + r.filter(a => a.ok).length, ok[1] + r.length]); step() }
  const again = () => { setUnits(load(kind)); setI(0); setOk([0, 0]) }
  if (!u) {
    const p = ok[1] ? ok[0] / ok[1] : 0
    return <Frame title={info.en}><p className="score">{ok[1] > 0 ? <><b className="num">{ok[0]}</b> de {ok[1]}</> : 'Hecho.'}</p>
      <p>{!ok[1] ? 'Tu señal ya cuenta con esta práctica.' : p >= 0.85 ? 'Señal limpia. La próxima vendrá un poco más difícil.' : p >= 0.55 ? 'Se te oye bien. Lo que fallaste vuelve mañana en Interferencias.' : 'Hubo estática, y para eso es la práctica. Repasa la lección de esta tarea antes de insistir.'}</p>
      <p className="row"><a className="btn main" href="#/">Volver a la programación</a><button className="btn" onClick={again}>Otra ronda</button></p></Frame>
  }
  return <Frame title={info.en} sub={info.es} right={units.length > 1 ? <Pips n={units.length} i={i} /> : undefined}><div key={u.x.id + i} className={`task ${kind}`}>
    {u.t === 'item' && (u.x.kind === 'cw' ? <ClozeTask item={u.x} onDone={done} /> : <ItemTask item={u.x} onDone={done} />)}
    {u.t === 'sentence' && <SentenceTask s={u.x} onDone={done} last={i + 1 === units.length} />}
    {u.t === 'writing' && <WritingTaskView t={u.x} onDone={(n, text, ai) => { saveWriting(u.x.id, text, n, ai); if (text.trim()) rateScore('writing', n); step() }} />}
    {u.t === 'speaking' && <SpeakingTask set={u.x} onDone={a => { rateScore('speaking', a.reduce((x, y) => x + y, 0) / a.length); set(s => ({ spoken: s.spoken + a.length })); step() }} />}
  </div></Frame>
}
export const isKind = (k: string): k is Kind => TASKS.some(t => t.kind === k)
