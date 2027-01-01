import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { EPISODES, HUNT, PAIRS, SPEAKING, VERBS, WORDS } from '../content'
import type { PairGroup, Prey, Sound, Verb } from '../content/parse'
import { useStore } from '../lib/store'
import { score, scoreGame } from '../lib/play'
import { choose, shuffle } from '../lib/study'
import { compare } from '../lib/speech'
import { playOnce, sfx } from '../lib/sound'
import { AgainTag, Finish, Frame } from '../ui/bits'
import { Label } from '../ui/Art'
import type { GameId } from '../ui/Art'
import { Grillo } from '../ui/Grillo'
import type { Mood } from '../ui/Grillo'
import { overall } from '../lib/rating'

export const GAMES: [GameId, string, string][] = [
  ['caza', 'Caza la interferencia', 'Toca la palabra que delata al español. Tienes tres vidas.'],
  ['oido', 'Oído fino', 'Ship o sheep. Fifteen o fifty. Un sonido lo cambia todo.'],
  ['dictado', 'Dictado', 'Oye la frase y escríbela. Sin subtítulos.'],
  ['parejas', 'Pares sueltos', 'Une seis palabras con su significado, contra el reloj.'],
  ['verbos', 'Go, went, gone', 'Los irregulares, hasta que salgan solos.'],
]
export const isGame = (x: string): x is GameId => GAMES.some(g => g[0] === x)
const UNIT: Record<GameId, (n: number) => string> = { caza: n => `récord: ${n}`, oido: n => `récord: ${n}`, dictado: n => `récord: ${n}`, parejas: n => `récord: ${n} pts`, verbos: n => `récord: ${n}` }

export function Games() {
  const s = useStore(), heard = Object.values(s.radio).filter((n, i) => n >= (EPISODES[i]?.scenes.length ?? 99)).length
  return <main><h1>Juegos</h1><p className="lead">Partidas de tres minutos para practicar sin que se sienta. Lo que fallas regresa antes de que termine la partida.</p>
    <ul className="labels wide"><Label id="radio" href="#/radionovela" name="La señal de las 3:07" foot={heard ? `${heard} de ${EPISODES.length} episodios` : `${EPISODES.length} episodios`}>Radionovela en inglés. Una emisora en una isla y una voz que llama desde 1979.</Label></ul>
    <ul className="labels five">{GAMES.map(([id, name, d]) => <Label key={id} id={id} href={`#/juegos/${id}`} name={name} foot={s.best[id] ? UNIT[id](s.best[id]) : 'sin jugar'}>{d}</Label>)}</ul></main>
}

export function Game({ id }: { id: GameId }) {
  const [round, setRound] = useState(0), [end, setEnd] = useState<{ pts: number; rec: boolean; say: ReactNode } | null>(null), name = GAMES.find(g => g[0] === id)![1], best = useStore().best[id] ?? 0
  const done = (pts: number, say: ReactNode) => { sfx('fin'); setEnd({ pts, rec: scoreGame(id, pts), say }); scrollTo(0, 0) }
  if (end) return <Frame title={name} back="/juegos"><Finish mood={end.rec ? 'guau' : end.pts ? 'feliz' : 'calma'} big={<><b className="num">{end.pts}</b> {end.pts === 1 ? 'punto' : 'puntos'}{end.rec ? '. Nuevo récord.' : best > end.pts ? `. Tu récord es ${best}.` : ''}</>}>{end.say}
    <p className="row"><button className="btn main" onClick={() => { setEnd(null); setRound(round + 1) }}>Otra partida</button><a className="btn" href="#/juegos">Cambiar de juego</a></p></Finish></Frame>
  const P = { caza: Hunt, oido: Ear, dictado: Dictation, parejas: Match, verbos: Verbs }[id]
  return <Frame title={name} back="/juegos"><P key={round} done={done} /></Frame>
}
interface GP { done: (pts: number, say: ReactNode) => void }
const Say = ({ mood, children }: { mood: Mood; children: ReactNode }) => <div className={`coach ${mood === 'feliz' ? 'good' : mood === 'ups' ? 'bad' : 'nudge'}`}><Grillo mood={mood} size={76} /><div>{children}</div></div>
const Score = ({ left, pts, lives }: { left: number; pts: number; lives?: number }) => <p className="gamebar"><span><b className="num">{pts}</b> {pts === 1 ? 'punto' : 'puntos'}</span><span>{left === 1 ? 'Última' : `Quedan ${left}`}</span>{lives !== undefined && <span className="lives" aria-label={`${lives} vidas`}>{[0, 1, 2].map(i => <i key={i} className={i < lives ? 'on' : ''} />)}</span>}</p>
/** Mete lo fallado unas posiciones más adelante para que vuelva pronto, pero no enseguida. */
const back = <T,>(q: T[], i: number, x: T, gap = 3) => { const r = [...q]; r.splice(Math.min(r.length, i + gap), 0, x); return r }

/* ---------- Caza la interferencia ---------- */
interface Shot { p: Prey; clean: boolean; again?: boolean }
function Hunt({ done }: GP) {
  const [q, setQ] = useState<Shot[]>(() => shuffle(HUNT).slice(0, 12).map(p => ({ p, clean: Math.random() < 0.28 })))
  const [i, setI] = useState(0), [hit, setHit] = useState<number | null>(null), [pts, setPts] = useState(0), [lives, setLives] = useState(3), [missed, setMissed] = useState<Prey[]>([])
  const s = q[i], toks = useMemo(() => { const out: { t: string; bad: boolean }[] = []; let on = false
    for (const part of (s.clean ? s.p.good : s.p.bad).split('*')) { for (const w of part.split(/(?<=\s)/)) if (w.trim()) out.push({ t: w, bad: on }); else if (w && out.length) out[out.length - 1].t += w; on = !on } return out }, [s])
  const shown = hit !== null, ok = shown && (hit === -1 ? s.clean : !!toks[hit]?.bad)
  const shoot = (k: number) => {
    if (shown) return
    const good = k === -1 ? s.clean : toks[k].bad
    setHit(k); sfx(good ? 'ok' : 'no'); score(good, s.again)
    if (good) { if (!s.again) setPts(pts + 1) } else { setMissed([...missed, s.p]); if (!s.again) setLives(lives - 1); setQ(back(q, i + 1, { p: s.p, clean: false, again: true })) }
  }
  const next = () => {
    setHit(null)
    // Sin vidas ya no salen frases nuevas, pero las falladas se repiten hasta que caen.
    const rest = q.slice(i + 1).filter(x => lives > 0 || x.again)
    if (!rest.length) return done(pts, missed.length ? <><p>Estas te engañaron, y ya las cazaste todas:</p><ul className="whys">{[...new Set(missed)].map(m => <li key={m.id}><span lang="en">{m.good}</span>{m.why}</li>)}</ul></> : <p>Ninguna se te fue. Tu inglés escrito ya suena menos traducido.</p>)
    setQ([...q.slice(0, i + 1), ...rest]); setI(i + 1)
  }
  return <div className="game"><Score left={q.length - i} pts={pts} lives={lives} />
    {s.again && <AgainTag>{lives ? undefined : 'Se acabaron las vidas, pero las que fallaste no se van solas.'}</AgainTag>}
    <p className="prey" lang="en">{toks.map((t, k) => <button key={k} disabled={shown} onClick={() => shoot(k)} className={shown ? (t.bad ? 'found' : k === hit ? 'miss' : '') : ''}>{t.t}</button>)}</p>
    {!shown && <p className="row"><button className="btn" onClick={() => shoot(-1)}>Está limpia</button><span className="tip">O toca la palabra que falla.</span></p>}
    {shown && <div className="after" aria-live="polite"><Say mood={ok ? 'feliz' : 'ups'}><p className="lead2">{ok ? (s.clean ? 'Bien visto: no tenía nada.' : 'Cazada.') : s.clean ? 'Esta estaba limpia.' : hit === -1 ? 'Sí tenía interferencia.' : 'El error estaba en otro lado.'}</p>
      <p className="ex" lang="en">{!s.clean && <><s>{s.p.bad.replaceAll('*', '')}</s><br /></>}<b>{s.p.good}</b></p><p>{s.p.why}</p>{!ok && <p className="tip">Vuelve en un par de turnos.</p>}</Say><button className="btn main" autoFocus onClick={next}>Siguiente</button></div>}
  </div>
}

/* ---------- Oído fino ---------- */
interface Duel { g: PairGroup; a: Sound; b: Sound; say: 0 | 1; again?: boolean }
const coin = () => (Math.random() < 0.5 ? 0 : 1)
function Ear({ done }: GP) {
  const [q, setQ] = useState<Duel[]>(() => shuffle(PAIRS.flatMap(g => shuffle(g.pairs).slice(0, 2).map(([a, b]) => ({ g, a, b, say: coin() as 0 | 1 })))).slice(0, 14))
  const [i, setI] = useState(0), [sel, setSel] = useState<0 | 1 | null>(null), [pts, setPts] = useState(0), [bad, setBad] = useState<string[]>([])
  const d = q[i], opts = [d.a, d.b], ok = sel === d.say
  useEffect(() => { playOnce(opts[d.say].id) }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (k: 0 | 1) => { if (sel !== null) return; const good = k === d.say; setSel(k); sfx(good ? 'ok' : 'no'); score(good, d.again)
    if (good) { if (!d.again) setPts(pts + 1) } else { setBad([...bad, d.g.title]); setQ(back(q, i + 1, { ...d, say: coin(), again: true })) } }
  const next = () => { setSel(null); if (i + 1 < q.length) return setI(i + 1); const tip = PAIRS.find(g => g.title === bad[0]); done(pts, tip ? <><p>Lo que más se te escapó fue <b>{tip.title.toLowerCase()}</b>.</p><p>{tip.tip}</p></> : <p>No se te escapó ni un sonido.</p>) }
  return <div className="game"><Score left={q.length - i} pts={pts} />{d.again && <AgainTag>Puede sonar la misma o la otra.</AgainTag>}
    <p className="row"><button className="btn main" onClick={() => playOnce(opts[d.say].id)}>Oír otra vez</button><span className="tip">{d.g.title}</span></p>
    <div className="duel" lang="en">{opts.map((o, k) => <button key={o.id} disabled={sel !== null} onClick={() => pick(k as 0 | 1)} className={sel === null ? '' : k === d.say ? 'right' : k === sel ? 'wrong' : ''}><b>{o.text}</b><small lang="es">{o.es}</small></button>)}</div>
    {sel !== null && <div className="after" aria-live="polite"><Say mood={ok ? 'feliz' : 'ups'}><p className="lead2">{ok ? 'Oído de operador.' : <>Sonó <span lang="en">“{opts[d.say].text}”</span>.</>}</p>{!ok && <p>{d.g.tip}</p>}
      <p className="row tight">Compáralas: {opts.map(o => <button key={o.id} className="btn" lang="en" onClick={() => playOnce(o.id)}>{o.text}</button>)}</p></Say><button className="btn main" onClick={next}>Siguiente</button></div>}
  </div>
}

/* ---------- Dictado ---------- */
const LINES = SPEAKING.filter(s => s.kind === 'rep').flatMap(s => s.lines.map((l, k) => ({ id: l.id, text: l.text, level: Math.min(4, Math.max(1, s.level + (k > 4 ? 1 : 0) - (k < 2 ? 1 : 0))) })))
function Dictation({ done }: GP) {
  const s = useStore(), [q] = useState(() => choose(LINES, 5, overall(s), s).sort((a, b) => a.text.length - b.text.length)), [i, setI] = useState(0), [val, setVal] = useState(''), [tries, setTries] = useState(0), [st, setSt] = useState<'ask' | 'no' | 'ok'>('ask'), [pts, setPts] = useState(0), [slow, setSlow] = useState(false)
  const l = q[i], c = compare(l.text, val), perfect = c.ratio >= 0.999 && val.trim().split(/\s+/).length <= c.words.length + 1, box = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { playOnce(l.id) }, [l])
  const check = () => {
    sfx(perfect ? 'ok' : 'no')
    if (tries === 0) score(perfect); else if (perfect) score(true, true)
    if (perfect) { if (tries < 2) setPts(pts + (tries ? 1 : 2)); return setSt('ok') }
    setTries(tries + 1); setSt('no')
  }
  const next = () => { if (i + 1 === q.length) return done(pts, <p>Dos puntos por cada frase a la primera y uno a la segunda. Escribir lo que oyes te enseña a notar las palabras chicas, las que casi no se pronuncian.</p>); setI(i + 1); setVal(''); setTries(0); setSt('ask') }
  const miss = c.words.filter((_, k) => !c.hit[k])
  return <div className="game"><Score left={q.length - i} pts={pts} />
    <p className="row"><button className="btn main" onClick={() => playOnce(l.id, undefined, slow ? 0.75 : 1)}>Oír la frase</button><button className="txt" aria-pressed={slow} onClick={() => { setSlow(!slow); playOnce(l.id, undefined, slow ? 1 : 0.75) }}>{slow ? 'A velocidad normal' : 'Más lento'}</button></p>
    <form onSubmit={e => { e.preventDefault(); if (st === 'ok') next(); else check() }}>
      <textarea ref={box} className="dict" lang="en" value={val} readOnly={st === 'ok'} spellCheck={false} autoCapitalize="sentences" autoCorrect="off" aria-label="Escribe lo que oíste" placeholder="Escribe lo que oíste" onChange={e => { setVal(e.target.value); if (st === 'no') setSt('ask') }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (st === 'ok') next(); else if (val.trim()) check() } }} />
      <div className="after" aria-live="polite">
        {(st === 'no' || (st === 'ask' && tries > 0)) && <Say mood={tries > 2 ? 'ups' : 'piensa'}><p className="lead2">{miss.length ? (miss.length === 1 ? 'Falta una palabra.' : `Faltan ${miss.length} palabras.`) : 'Sobra alguna palabra.'}</p>
          <p className="gaps" lang="en">{c.words.map((w, k) => c.hit[k] ? <span key={k}>{w} </span> : tries > 2 ? <b key={k}>{w} </b> : <i key={k}>{tries > 1 ? w[0] : ''}{'_'.repeat(Math.max(1, w.replace(/[^a-z']/gi, '').length - (tries > 1 ? 1 : 0)))} </i>)}</p>
          <p>{tries === 1 ? 'Óyela otra vez fijándote solo en los huecos. Suelen ser palabras chicas que se pegan a la de al lado.' : tries === 2 ? 'Te dejé la primera letra de cada una.' : 'Ahí está completa. Escríbela entera mientras la oyes otra vez.'}</p></Say>}
        {st === 'ok' && <Say mood="feliz"><p className="lead2">{tries ? 'Completa.' : 'A la primera.'}</p><p lang="en">{l.text}</p></Say>}
        <button className="btn main" disabled={!val.trim()}>{st === 'ok' ? 'Siguiente' : 'Revisar'}</button></div></form>
  </div>
}

/* ---------- Pares sueltos ---------- */
function Match({ done }: GP) {
  const s = useStore()
  const [ws] = useState(() => { const seen = shuffle(WORDS.filter(w => s.srs[w.id])), rest = shuffle(WORDS.filter(w => !s.srs[w.id])); const out: typeof WORDS = []; for (const w of [...seen.slice(0, 12), ...rest]) if (out.length < 18 && !out.some(x => x.es === w.es)) out.push(w); return shuffle(out) })
  const [b, setB] = useState(0), six = ws.slice(b * 6, b * 6 + 6), [L, R] = useMemo(() => [shuffle(six), shuffle(six)], [b]) // eslint-disable-line react-hooks/exhaustive-deps
  const [a, setA] = useState<string | null>(null), [e, setE] = useState<string | null>(null), [got, setGot] = useState<string[]>([]), [err, setErr] = useState<[string, string] | null>(null), [bad, setBad] = useState<string[]>([]), [t0] = useState(() => Date.now()), [now, setNow] = useState(t0)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t) }, [])
  const secs = Math.floor((now - t0) / 1000)
  const join = (x: string, y: string) => {
    if (x === y) { sfx('ok'); score(!bad.includes(x), bad.includes(x)); const g = [...got, x]; setGot(g); setA(null); setE(null)
      if (g.length === ws.length) { const s2 = Math.round((Date.now() - t0) / 1000), pts = Math.max(1, Math.round(40 - s2 / 5 - bad.length * 2)); return done(pts, <><p>{ws.length} pares en {s2} segundos{bad.length ? ` y ${bad.length} ${bad.length === 1 ? 'tropiezo' : 'tropiezos'}` : ', sin tropiezos'}.</p>{bad.length > 0 && <ul className="whys">{[...new Set(bad)].map(id => { const w = ws.find(z => z.id === id)!; return <li key={id}><span lang="en">{w.w}</span>{w.es}. <em lang="en">{w.ex.replaceAll('*', '')}</em></li> })}</ul>}</>) }
      if (g.length % 6 === 0) setB(b + 1)
    } else { sfx('no'); score(false); setErr([x, y]); setBad([...bad, x]); setTimeout(() => { setErr(null); setA(null); setE(null) }, 650) }
  }
  const cls = (id: string, on: string | null, k: 0 | 1) => got.includes(id) ? 'gone' : err?.[k] === id ? 'wrong' : on === id ? 'sel' : ''
  return <div className="game"><p className="gamebar"><span>Tanda {Math.min(3, b + 1)} de 3</span><span className="num">{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</span></p>
    <div className="match"><div lang="en">{L.map(w => <button key={w.id} disabled={got.includes(w.id) || !!err} className={cls(w.id, a, 0)} onClick={() => { playOnce(w.id); setA(w.id); if (e) join(w.id, e) }}>{w.w}</button>)}</div>
      <div>{R.map(w => <button key={w.id} disabled={got.includes(w.id) || !!err} className={cls(w.id, e, 1)} onClick={() => { setE(w.id); if (a) join(a, w.id) }}>{w.es}</button>)}</div></div></div>
}

/* ---------- Verbos ---------- */
const fits = (want: string, got: string) => want.split('/').some(x => x.trim() === got.trim().toLowerCase())
function Verbs({ done }: GP) {
  const [q, setQ] = useState<{ v: Verb; again?: boolean }[]>(() => shuffle(VERBS).slice(0, 10).map(v => ({ v }))), [i, setI] = useState(0), [a, setA] = useState(''), [b, setB] = useState(''), [st, setSt] = useState<'ask' | 'ok' | 'no'>('ask'), [pts, setPts] = useState(0), [bad, setBad] = useState<Verb[]>([])
  const { v, again } = q[i], f = useRef<HTMLInputElement>(null), g = useRef<HTMLInputElement>(null)
  const check = () => {
    if (st !== 'ask') { setA(''); setB(''); setSt('ask'); if (i + 1 < q.length) { setI(i + 1); return setTimeout(() => f.current?.focus(), 20) } return done(pts, bad.length ? <><p>Escríbelos una vez más en papel:</p><ul className="whys">{[...new Set(bad)].map(x => <li key={x.base}><span lang="en">{x.base}, {x.past}, {x.part}</span>{x.es}</li>)}</ul></> : <p>Diez de diez. Esos ya son tuyos.</p>) }
    if (!b.trim() && document.activeElement !== g.current) return g.current?.focus()
    const ok = fits(v.past, a) && fits(v.part, b)
    setSt(ok ? 'ok' : 'no'); sfx(ok ? 'ok' : 'no'); score(ok, again)
    if (ok) { if (!again) setPts(pts + 1) } else { setBad([...bad, v]); setQ(back(q, i + 1, { v, again: true })) }
  }
  const fam = VERBS.filter(x => x !== v && x.part.slice(-3) === v.part.slice(-3) && x.past.slice(-2) === v.past.slice(-2)).slice(0, 3)
  const cell = (val: string, set: (x: string) => void, want: string, ref: typeof f, label: string, hint: string) => <label>{label}<input ref={ref} lang="en" value={val} readOnly={st !== 'ask'} autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder={hint} className={st === 'ask' ? '' : fits(want, val) ? 'ok' : 'no'} onChange={e => set(e.target.value)} />{st === 'no' && !fits(want, val) && <ins lang="en">{want}</ins>}</label>
  return <div className="game"><Score left={q.length - i} pts={pts} />{again && <AgainTag />}
    <form className="verb" onSubmit={e => { e.preventDefault(); check() }}><p className="wordbig" lang="en">{v.base}</p><p>{v.es}</p>
      <div className="forms">{cell(a, setA, v.past, f, 'Ayer', 'yesterday I…')}{cell(b, setB, v.part, g, 'Con have', 'I have…')}</div>
      <div className="after" aria-live="polite">{st === 'ok' && <Say mood="feliz"><p className="lead2" lang="en">{v.base}, {v.past}, {v.part}</p></Say>}
        {st === 'no' && <Say mood="ups"><p className="lead2" lang="en">{v.base}, {v.past}, {v.part}</p>{fam.length > 0 ? <p>Va en la misma familia que {fam.map((x, k) => <span key={x.base}>{k > 0 && ', '}<b lang="en">{x.base}, {x.past}, {x.part}</b></span>)}. Dilos en voz alta, uno tras otro: el ritmo ayuda a fijarlos.</p> : <p>Este no tiene familia. Dilo tres veces en voz alta, como si fuera una sola palabra.</p>}<p className="tip">Vuelve en un par de turnos.</p></Say>}
        <button className="btn main">{st === 'ask' ? 'Revisar' : 'Siguiente'}</button></div></form></div>
}
