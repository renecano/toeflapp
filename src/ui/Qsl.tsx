import type { Qsl } from '../lib/study'

function Art({ q }: { q: Qsl }) {
  const [, ink, spot] = q.ink
  const p: Record<Qsl['art'], React.ReactNode> = {
    olas: <>{Array.from({ length: 9 }, (_, i) => <path key={i} d={`M-10 ${92 + i * 11} q 20 ${-14 + i} 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0`} fill="none" stroke={ink} strokeWidth={0.8 + i * 0.5} />)}<circle cx="228" cy="52" r="25" fill={spot} /></>,
    cerros: <><circle cx="238" cy="42" r="20" fill={spot} /><path d="M-5 150 70 72l34 38 40-58 62 72 30-30 60 60v40H-5z" fill={ink} /><path d="m144 52 19 22-12 6-10-5-12 6z" fill={q.ink[0]} /></>,
    rayos: <>{Array.from({ length: 15 }, (_, i) => { const a = Math.PI + (i * Math.PI) / 14; return <path key={i} d={`M140 170L${140 + 260 * Math.cos(a - 0.05)} ${170 + 260 * Math.sin(a - 0.05)}L${140 + 260 * Math.cos(a + 0.05)} ${170 + 260 * Math.sin(a + 0.05)}z`} fill={ink} opacity={i % 2 ? 0.9 : 0.35} /> })}<circle cx="140" cy="170" r="52" fill={spot} /></>,
    anillos: <>{Array.from({ length: 10 }, (_, i) => <circle key={i} cx="198" cy="112" r={8 + i * 14} fill="none" stroke={i === 2 ? spot : ink} strokeWidth={i === 2 ? 9 : 1.6} />)}</>,
    red: <>{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M140 60L${i * 27 - 10} 180`} stroke={ink} strokeWidth="1.2" />)}{Array.from({ length: 5 }, (_, i) => <path key={i} d={`M${125 - i * 28} ${76 + i * 21}H${155 + i * 28}`} stroke={i === 2 ? spot : ink} strokeWidth={i === 2 ? 6 : 1.6} />)}<circle cx="140" cy="56" r="7" fill={spot} /></>,
    techos: <>{[0, 1, 2, 3, 4, 5].map(i => { const h = [58, 84, 46, 96, 66, 78][i], x = i * 48 - 4; return <g key={i}><path d={`M${x} 180V${180 - h}l24-22 24 22V180z`} fill={i === 3 ? spot : ink} opacity={i % 2 ? 1 : 0.75} /><path d={`M${x + 18} ${196 - h}h12v14h-12z`} fill={q.ink[0]} /></g> })}</>,
  }
  return <svg viewBox="0 0 280 180" preserveAspectRatio="xMidYMax slice" aria-hidden="true">{p[q.art]}</svg>
}
export function QslCard({ q, date }: { q: Qsl; date?: string }) {
  if (!date) return <li className="qsl off"><b>{q.prefix}</b><span>{q.how}</span></li>
  return (
    <li className="qsl" style={{ background: q.ink[0], color: q.ink[1] }}>
      <Art q={q} /><b>{q.prefix}</b><small>{q.place}</small>
      <div><q lang="en">{q.say}</q><span>{q.means}</span><time>Confirmado el {date.split('-').reverse().join('/')}</time></div>
    </li>
  )
}
