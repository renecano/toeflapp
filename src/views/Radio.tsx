import { useEffect, useRef, useState } from 'react'
import { EPISODES } from '../content'
import type { Question, Scene } from '../content/parse'
import { set, useStore } from '../lib/store'
import { scoreScene } from '../lib/play'
import { sfx } from '../lib/sound'
import { AgainTag, Choice, Finish, Frame, Pips, Player } from '../ui/bits'
import { Pic } from '../ui/Art'

const WHO: Record<string, string> = { N: '', R: 'Nora', W: 'Walt', C: 'Clara', P: 'Priya', V: 'Voz' }
const LEVEL = ['', 'fácil', 'intermedio', 'avanzado', 'muy avanzado']

export function Radio() {
  const s = useStore(), ok = (n: number) => (s.radio[n] ?? 0) >= EPISODES[n - 1].scenes.length, now = EPISODES.find(e => !ok(e.n))
  return <main><div className="novela"><Pic id="radio" /><div><h1>La señal de las 3:07</h1><p className="lead">Radionovela en inglés, en seis episodios. Empieza con frases sencillas y termina como hablaría un nativo. Oye cada escena antes de leerla.</p></div></div>
    <ol className="guide">{EPISODES.map(e => { const open = e.n === 1 || ok(e.n - 1) || (s.radio[e.n] ?? 0) > 0; return <li key={e.n} className={ok(e.n) ? 'ok' : e === now ? 'now' : ''}><a href={`#/radionovela/${e.n}`}><span className="num at">{e.n}</span><span className="what"><b lang="en">{e.title}</b><small>{open ? e.about : 'Este episodio cuenta cosas que conviene descubrir en orden.'}</small></span><span className="st">{ok(e.n) ? 'escuchado' : e === now ? 'al aire' : LEVEL[e.level]}</span></a></li> })}</ol></main>
}

export function EpisodeView({ n }: { n: number }) {
  const s = useStore(), e = EPISODES[n - 1], [k, setK] = useState(() => { const d = s.radio[n] ?? 0; return e && d < e.scenes.length ? d : 0 })
  if (!e) return <Frame title="Ese episodio no existe" back="/radionovela"><p>Vuelve a la lista y elige otro.</p></Frame>
  const done = () => { scoreScene(); if ((s.radio[n] ?? 0) < k + 1) set(x => ({ radio: { ...x.radio, [n]: k + 1 } })); if (k + 1 === e.scenes.length) sfx('fin'); setK(k + 1); scrollTo(0, 0) }
  if (k >= e.scenes.length) return <Frame title={e.title} back="/radionovela"><Finish mood="guau" big={n === EPISODES.length ? 'Fin de la transmisión.' : 'Fin del episodio.'}><p>{n === EPISODES.length ? 'Seguiste una historia completa en inglés, con ironía, saltos en el tiempo y condicionales invertidos.' : 'Si te quedaste con la duda, el siguiente ya está al aire.'}</p>
    <p className="row">{n < EPISODES.length ? <a className="btn main" href={`#/radionovela/${n + 1}`}>Episodio {n + 1}</a> : <a className="btn main" href="#/">Volver a la cabina</a>}<button className="btn" onClick={() => setK(0)}>Oírlo de nuevo</button></p></Finish></Frame>
  return <Frame title={e.title} sub={`Episodio ${n}`} back="/radionovela" right={<Pips n={e.scenes.length} i={k} />}><SceneView key={e.scenes[k].id} s={e.scenes[k]} onDone={done} /></Frame>
}

function SceneView({ s, onDone }: { s: Scene; onDone: () => void }) {
  const [q, setQ] = useState<{ q: Question; again?: boolean }[]>([]), [i, setI] = useState(-1), [heard, setHeard] = useState(false), [text, setText] = useState(false), ask = useRef<HTMLDivElement>(null)
  const body = s.lines.map(l => l.text).join('\n')
  useEffect(() => { if (i === 0) ask.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }) }, [i])
  const next = (ok: boolean) => { const x = q[i], rest = ok ? q : [...q, { q: { ...x.q }, again: true }]; setQ(rest); if (i + 1 < rest.length) setI(i + 1); else onDone() }
  return <div className="hear">
    <Player id={s.id} onEnd={() => setHeard(true)} />
    {!heard && i < 0 && <p className="tip">Óyela completa una vez, aunque no entiendas todo. Después puedes repetirla o leer el guion.</p>}
    <p className="row"><button className="txt" aria-expanded={text} onClick={() => setText(!text)}>{text ? 'Esconder el guion' : 'Leer el guion'}</button>{i < 0 && <button className="btn main" onClick={() => { setQ(s.qs.map(q => ({ q }))); setI(0) }}>{heard ? 'Seguir' : 'Ya la oí'}</button>}</p>
    {text && <div className="sheet play" lang="en">{s.lines.map((l, k) => <p key={k} className={l.who === 'N' ? 'nar' : ''}>{WHO[l.who] && <b>{WHO[l.who]}</b>}{l.text}</p>)}</div>}
    <div ref={ask}>{i >= 0 && q[i] && <>{q[i].again && <AgainTag />}<Choice key={i} q={q[i].q} ctx={{ body }} again={q[i].again} onNext={next} last={i + 1 === q.length} /></>}</div>
  </div>
}
