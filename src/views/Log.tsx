import { useState } from 'react'
import { SECTIONS, WRITING } from '../content'
import { exportData, importData, iso, reset, set, totalMinutes, useStore } from '../lib/store'
import { QSLS, learned } from '../lib/study'
import { fmt } from '../lib/rating'
import { QslCard } from '../ui/Qsl'
import { Trace } from './Home'
import { MockTable } from './Exam'
import { AiNotes } from '../ui/AiReview'

export function Log() {
  const s = useStore(), h = totalMinutes(s)
  return <main><h1>Bitácora</h1>
    <Trace s={s} days={60} />
    <dl className="mini wide"><div><dt>Tiempo al aire</dt><dd className="num">{h < 60 ? `${Math.round(h)} min` : `${(h / 60).toFixed(1)} h`}</dd></div><div><dt>Palabras fijas</dt><dd className="num">{learned(s)}</dd></div><div><dt>Lecciones</dt><dd className="num">{Object.keys(s.lessons).length}</dd></div><div><dt>Respuestas habladas</dt><dd className="num">{s.spoken}</dd></div></dl>
    <h2>Por sección</h2>
    <ul className="bars">{SECTIONS.map(k => <li key={k}><span>{k[0].toUpperCase() + k.slice(1)}</span><i><b style={{ width: `${((s.skill[k].v - 1) / 5) * 100}%` }} /><u style={{ left: `${((s.goal - 1) / 5) * 100}%` }} /></i><span className="num">{fmt(s.skill[k].v)}</span></li>)}</ul>
    <p className="tip">La marca vertical es tu meta. Son estimaciones de la app a partir de tus respuestas.</p>
    {s.mocks.length > 0 && <><h2>Simulacros</h2><MockTable /></>}
    <h2>Tarjetas QSL</h2><p className="lead">Los radioaficionados se mandan una postal para confirmar que lograron escucharse. Cada estación te enseña algo que se dice en su lugar. Tienes {Object.keys(s.cards).length} de {QSLS.length}.</p>
    <ul className="cards">{QSLS.map(q => <QslCard key={q.id} q={q} date={s.cards[q.id]} />)}</ul>
    {s.writings.length > 0 && <><h2>Lo que has escrito</h2>{s.writings.map((w, i) => <details key={i} className="script"><summary>{WRITING.find(x => x.id === w.task)?.title ?? 'Texto'}, {w.at.split('-').reverse().join('/')}, {w.score} de 5</summary><div lang="en">{w.text.split('\n').map((l, k) => <p key={k}>{l || '\u00a0'}</p>)}</div>{w.ai && <AiNotes t={WRITING.find(x => x.id === w.task)} r={w.ai} />}</details>)}</>}
  </main>
}

export function Settings() {
  const s = useStore(), [msg, setMsg] = useState(''), [sure, setSure] = useState(false)
  const save = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportData()], { type: 'application/json' })); a.download = `onda-corta-${iso()}.json`; a.click(); URL.revokeObjectURL(a.href) }
  return <main className="settings"><h1>Ajustes</h1>
    <label>Nombre<input value={s.name} maxLength={30} onChange={e => set({ name: e.target.value })} /></label>
    <label>Meta<select value={s.goal} onChange={e => set({ goal: +e.target.value })}>{[3, 3.5, 4, 4.5, 5, 5.5, 6].map(g => <option key={g} value={g}>{fmt(g)}</option>)}</select></label>
    <label>Fecha del examen<input type="date" value={s.exam} onChange={e => set({ exam: e.target.value })} /></label>
    <label>Minutos al día<select value={s.minutes} onChange={e => set({ minutes: +e.target.value, plan: null })}>{[15, 30, 45, 60, 90].map(m => <option key={m} value={m}>{m}</option>)}</select></label>
    <label>Apariencia<select value={s.theme} onChange={e => set({ theme: e.target.value as typeof s.theme })}><option value="auto">Según el dispositivo</option><option value="dia">Día</option><option value="noche">Noche</option></select></label>
    <label className="check"><input type="checkbox" checked={s.sfx} onChange={e => set({ sfx: e.target.checked })} /> Señales de sonido al contestar</label>
    <h2>Tu progreso</h2><p>Todo se guarda en este navegador. Si cambias de dispositivo o borras los datos del sitio, se pierde. Descarga una copia de vez en cuando. Tus textos solo salen de aquí si pides la corrección con IA.</p>
    <p className="row"><button className="btn" onClick={save}>Descargar copia</button><label className="btn file">Cargar copia<input type="file" accept="application/json" onChange={async e => { const f = e.target.files?.[0]; if (f) setMsg(importData(await f.text()) ? 'Copia cargada.' : 'Ese archivo no es una copia de Onda Corta.'); e.target.value = '' }} /></label></p><p aria-live="polite">{msg}</p>
    <p className="row"><a className="txt" href="#/sintonia">Repetir el examen inicial</a>{sure ? <><button className="btn danger" onClick={reset}>Sí, borrar todo</button><button className="txt" onClick={() => setSure(false)}>Cancelar</button></> : <button className="txt" onClick={() => setSure(true)}>Borrar mi progreso</button>}</p>
    <p className="tip">TOEFL y TOEFL iBT son marcas registradas de ETS. Esta app no está afiliada a ETS ni aprobada por ella. Todos los textos y preguntas son originales.</p></main>
}
