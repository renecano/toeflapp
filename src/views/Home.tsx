import { useMemo } from 'react'
import { EPISODES, WORDS } from '../content'
import { dayNo, daysToExam, iso, isoOf, set, streak, useStore } from '../lib/store'
import type { State } from '../lib/store'
import { QSLS, buildPlan, dueErrors, dueWords, phase } from '../lib/study'
import { overall } from '../lib/rating'
import { playOnce } from '../lib/sound'
import { day, missions, rank } from '../lib/play'
import { Dial } from '../ui/Dial'
import { Label, Scene, skyOf } from '../ui/Art'
import { Grillo } from '../ui/Grillo'
import { GAMES } from './Games'
import { QslCard } from '../ui/Qsl'

export function Trace({ s, days = 30 }: { s: State; days?: number }) {
  const n = dayNo(), list = Array.from({ length: days }, (_, i) => { const d = isoOf(n - days + 1 + i); return { d, m: s.days[d]?.min ?? 0 } })
  const top = Math.max(s.minutes, ...list.map(x => x.m)), sum = Math.round(list.reduce((a, x) => a + x.m, 0))
  return <figure className="trace"><svg viewBox={`0 0 ${days * 10} 80`} preserveAspectRatio="none" role="img" aria-label={`${sum} minutos de estudio en ${days} días`}>
    <line x1="0" x2={days * 10} y1="40" y2="40" />
    {list.map((x, i) => { const h = x.m ? Math.max(4, (x.m / top) * 37) : 1; return <rect key={x.d} x={i * 10 + 3} width="4" y={40 - h} height={h * 2} className={x.d === iso() ? 'today' : ''}><title>{`${x.d.split('-').reverse().join('/')}: ${Math.round(x.m)} min`}</title></rect> })}
  </svg><figcaption>{sum ? `${sum} ${sum === 1 ? 'minuto' : 'minutos'} en los últimos ${days} días` : 'Aquí se dibuja tu señal: una barra por cada día de estudio.'}</figcaption></figure>
}

export function Home() {
  const s = useStore(), h = new Date().getHours(), d = daysToExam(s), run = streak(s)
  const today = s.days[iso()], steps = s.plan?.steps ?? [], done = (id: string) => today?.done.includes(id) ?? false
  const left = steps.filter(x => !done(x.id)), next = left[0]
  const word = useMemo(() => { const w = WORDS.filter(x => x.theme === 'hablado'); return w[dayNo() % w.length] }, [])
  const t0 = day(s), ms = missions(), rk = rank(s.watts)
  const hello = h < 5 ? 'Sigues despierto a deshoras' : h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'
  const line = !steps.length ? '' : !left.length ? 'La programación de hoy terminó. Lo que sigue lo hace el sueño.' :
    left.length < steps.length ? `Llevas ${steps.length - left.length} de ${steps.length}. Sigue ${next.label}.` :
    d !== null && d > 0 ? `${d === 1 ? 'Falta un día' : `Faltan ${d} días`} para el examen. ${phase(s)}.` : d === 0 ? 'Hoy es el examen. Respira, llega temprano y confía en tu oído.' : `Hoy hay ${steps.reduce((a, x) => a + x.mins, 0)} minutos de programa.`
  const ep = EPISODES.find(e => (s.radio[e.n] ?? 0) < e.scenes.length) ?? EPISODES[0], game = GAMES[dayNo() % GAMES.length]
  let t = 0
  const last = Object.entries(s.cards).sort((a, b) => b[1].localeCompare(a[1]))[0], card = last && QSLS.find(q => q.id === last[0])
  return (
    <main className="home">
      <div className={`hello ${h < 5 || h >= 20 ? 'noche' : ''}`} style={{ background: skyOf(h) }}><Scene h={h} /><Grillo className="host" mood={!left.length && steps.length ? 'feliz' : left.length < steps.length ? 'guau' : h < 5 ? 'piensa' : 'calma'} size={170} /><div><h1>{h < 5 ? `${hello}, ${s.name}`.replace('despierto a deshoras', 'al aire a deshoras') : `${hello}, ${s.name}`}</h1><p>{line}</p></div></div>
      <Dial value={overall(s)} goal={s.goal} known={s.skill.reading.n > 0} />
      {s.skill.reading.n === 0 && <p className="note">Todavía no sabemos por dónde te conviene empezar. <a href="#/sintonia">Haz el examen inicial</a> y el plan se saltará lo que ya dominas.</p>}
      <div className="cols">
        <section><h2>Programación de hoy</h2>
          <ol className="guide">{steps.map(x => { const at = t; t += x.mins; const ok = done(x.id); return (
            <li key={x.id} className={ok ? 'ok' : x === next ? 'now' : ''}><a href={`#${x.go}`}><span className="num at">{String(Math.floor(at / 60)).padStart(2, '0')}:{String(at % 60).padStart(2, '0')}</span>
              <span className="what"><b lang={x.id.startsWith('t:') ? 'en' : undefined}>{x.label}</b><small>{x.detail}</small></span><span className="st">{ok ? 'escuchado' : x === next ? 'al aire' : `${x.mins} min`}</span></a></li>) })}</ol>
          <p className="row">{!left.length && steps.length > 0 ? <a className="txt" href="#/practica">Quiero seguir practicando</a> : next && <a className="btn main" href={`#${next.go}`}>{left.length < steps.length ? 'Continuar' : 'Empezar'}</a>}
            {!today?.done.length && <button className="txt" onClick={() => set({ plan: { day: iso(), steps: buildPlan(s) } })}>Rehacer la programación</button>}</p>
          <h2 className="gap-top">Para descansar sin dejarlo</h2>
          <ul className="labels"><Label id="radio" href={`#/radionovela/${ep.n}`} name={ep.title} lang="en" foot={`episodio ${ep.n}`}>{ep.n === 1 ? 'Una emisora, una isla y una voz que no debería estar ahí.' : 'Sigue la radionovela donde la dejaste.'}</Label><Label id={game[0]} href={`#/juegos/${game[0]}`} name={game[1]} foot="tres minutos">{game[2]}</Label></ul>
        </section>
        <aside>
          <h2>Misiones de hoy</h2>
          <ul className="missions">{ms.map(m => { const v = Math.min(m.need, t0[m.of]), ok = t0.got.includes(m.id); return <li key={m.id} className={ok ? 'ok' : ''}><a href={`#${m.go}`}>{m.text}</a><span className="num">{ok ? '+40 W' : `${v} de ${m.need}`}</span><i style={{ width: `${(v / m.need) * 100}%` }} /></li> })}</ul>
          <h2>{rk.name}</h2><p className="watts"><b className="num">{s.watts.toLocaleString('es-MX')} W</b> <span>{rk.next ? `Te faltan ${(rk.next[0] - s.watts).toLocaleString('es-MX')} para ${rk.next[1]}` : 'Más lejos no llega nadie'}</span><i><u style={{ width: `${rk.part * 100}%` }} /></i></p>
          <h2>{run > 0 ? `${run} ${run === 1 ? 'día' : 'días'} al aire` : 'Tu señal'}</h2>
          <Trace s={s} />
          <p className="tip">Un día de descanso por semana no corta la racha.</p>
          <dl className="mini"><div><dt><a href="#/palabras">Palabras por repasar</a></dt><dd className="num">{dueWords(s).length}</dd></div><div><dt><a href="#/interferencias">Interferencias</a></dt><dd className="num">{dueErrors(s).length}<small> de {Object.keys(s.errors).length}</small></dd></div></dl>
          <div className="word"><h2>Se oye en la calle</h2><p><button className="txt say" lang="en" onClick={() => playOnce(word.id)}>{word.w}</button> {word.es}</p><p lang="en">{word.ex.split('*').map((x, i) => i % 2 ? <b key={i}>{x}</b> : x)}</p></div>
          {card && <><h2>Última tarjeta</h2><ul className="cards one"><QslCard q={card} date={last[1]} /></ul></>}
        </aside>
      </div>
    </main>
  )
}
