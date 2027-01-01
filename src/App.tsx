import { useEffect, useRef, useState } from 'react'
import { addMinutes, streak, useStore } from './lib/store'
import { awardCards, ensurePlan } from './lib/study'
import type { Qsl } from './lib/study'
import { stopAudio } from './lib/sound'
import { useRoute } from './ui/router'
import { QslCard } from './ui/Qsl'
import { Start, Tuning } from './views/Start'
import { Home } from './views/Home'
import { Course, Errors, LessonView, Practice, WordReview, Words } from './views/Learn'
import { Session, isKind } from './views/Session'
import { Exam } from './views/Exam'
import { Game, Games, isGame } from './views/Games'
import { EpisodeView, Radio } from './views/Radio'
import { Inks } from './ui/Art'
import { Log, Settings } from './views/Log'
import { iso } from './lib/store'

const NAV = [['/', 'Cabina'], ['/curso', 'Lecciones'], ['/practica', 'Práctica'], ['/juegos', 'Juegos'], ['/palabras', 'Palabras'], ['/simulacro', 'Simulacro']]
const AREA: Record<string, string> = { leccion: '/curso', t: '/practica', interferencias: '/practica', radionovela: '/juegos' }

export default function App() {
  const s = useStore(), route = useRoute(), [, a = '', b = '', c = ''] = route.split('/')
  const [won, setWon] = useState<Qsl[]>([]), busy = useRef(0)
  useEffect(() => { ensurePlan() })
  useEffect(() => { scrollTo(0, 0); stopAudio() }, [route])
  useEffect(() => { document.documentElement.dataset.theme = s.theme }, [s.theme])
  useEffect(() => { if (s.started) { const q = awardCards(); if (q.length) setWon(w => [...w, ...q]) } }, [s])
  // Cuenta el tiempo real de estudio: pestaña visible, pantalla de trabajo y actividad (o audio) reciente.
  useEffect(() => {
    const on = () => { busy.current = Date.now() }
    for (const e of ['pointerdown', 'keydown', 'scroll', 'timeupdate']) addEventListener(e, on, { capture: true, passive: true })
    const t = setInterval(() => { if (!document.hidden && Date.now() - busy.current < 90000 && /^#\/(leccion|t|palabras\/repaso|juegos\/|radionovela\/|interferencias|simulacro|sintonia)/.test(location.hash)) addMinutes(0.25) }, 15000)
    return () => { clearInterval(t); for (const e of ['pointerdown', 'keydown', 'scroll', 'timeupdate']) removeEventListener(e, on, { capture: true }) }
  }, [])
  if (!s.started) return <><Inks /><Start /></>
  const here = AREA[a] ?? `/${a}`, run = streak(s)
  const view = a === 'sintonia' ? <Tuning /> : a === 'curso' ? <Course /> : a === 'leccion' ? <LessonView key={b} id={b} /> : a === 'practica' ? <Practice /> : a === 't' && isKind(b) ? <Session key={b} kind={b} />
    : a === 'interferencias' ? <Errors /> : a === 'palabras' ? (b ? <WordReview key={c} theme={c || undefined} /> : <Words />) : a === 'juegos' ? (isGame(b) ? <Game key={b} id={b} /> : <Games />) : a === 'radionovela' ? (b ? <EpisodeView key={b} n={+b} /> : <Radio />) : a === 'simulacro' ? <Exam /> : a === 'bitacora' ? <Log /> : a === 'ajustes' ? <Settings /> : <Home />
  return <><Inks />
    <header className="site"><a className="brand" href="#/">Onda Corta</a><nav aria-label="Principal">{NAV.map(([to, t]) => <a key={to} href={`#${to}`} aria-current={here === to ? 'page' : undefined}>{t}</a>)}</nav>
      <span className="run">{s.watts > 0 && <span className="num pow">{s.watts.toLocaleString('es-MX')} W</span>}{run > 0 && <span className="num">{run} {run === 1 ? 'día' : 'días'}</span>}<a href="#/bitacora">Bitácora</a><a href="#/ajustes">Ajustes</a></span></header>
    {view}
    {won.length > 0 && a === '' && <div className="toast" role="status"><div><p><b>Llegó una tarjeta QSL.</b> Te confirmaron desde {won[0].place}.</p><ul className="cards one"><QslCard q={won[0]} date={s.cards[won[0].id] ?? iso()} /></ul><button className="btn main" onClick={() => setWon(won.slice(1))}>Guardarla</button></div></div>}
  </>
}
