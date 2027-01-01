export type Mood = 'calma' | 'feliz' | 'piensa' | 'ups' | 'guau'
const ANT: Record<Mood, [string, string]> = {
  calma: ['M48 40C42 22 30 12 14 12', 'M72 40c6-18 18-28 34-28'],
  feliz: ['M48 40C46 22 40 10 32 3', 'M72 40c2-18 8-30 16-37'],
  piensa: ['M48 40C40 30 38 18 46 8', 'M72 40c8-10 20-8 22-20 1-8-8-10-10-4'],
  ups: ['M48 40C44 26 24 24 12 38', 'M72 40c4-14 24-16 36-2'],
  guau: ['M48 40C50 24 42 12 44 1', 'M72 40c-2-16 6-28 4-39'],
}
const TIP: Record<Mood, number[]> = { calma: [14, 12, 106, 12], feliz: [32, 3, 88, 3], piensa: [46, 8, 84, 16], ups: [12, 38, 108, 38], guau: [44, 2, 76, 2] }
/** Marconi, el grillo de la emisora. Sus antenas dicen cómo va la recepción. */
export function Grillo({ mood = 'calma', size = 96, className = '' }: { mood?: Mood; size?: number; className?: string }) {
  const t = TIP[mood], eye = mood === 'guau' ? 11.5 : 10, look = mood === 'piensa' ? [3, -4] : mood === 'ups' ? [0, 3] : [1.5, 1]
  return (
    <svg className={`grillo ${mood} ${className}`} width={size} height={size} viewBox="0 -4 120 124" aria-hidden="true">
      <g className="ant" fill="none" stroke="#1d1e4f" strokeWidth="3.4" strokeLinecap="round">{ANT[mood].map(d => <path key={d} d={d} />)}</g>
      <circle cx={t[0]} cy={t[1]} r="4.5" fill="#ff5a3c" /><circle cx={t[2]} cy={t[3]} r="4.5" fill="#ff5a3c" />
      {(mood === 'feliz' || mood === 'guau') && <g fill="none" stroke="#ff5a3c" strokeWidth="2.4" strokeLinecap="round"><path d={`M${t[0] - 9} ${t[1] + 5}a10 10 0 0 1 0-10`} /><path d={`M${t[2] + 9} ${t[3] + 5}a10 10 0 0 0 0-10`} /></g>}
      <path d="M28 112 12 84l13 10 11 18zM92 112l16-28-13 10-11 18z" fill="#0a6f61" />
      <path d="M34 92c0-20 52-20 52 0v24H34z" fill="#16a88f" /><path d="M46 92h28v24H46z" fill="#ffd257" /><path d="M46 99h28M46 107h28" stroke="#1d1e4f" strokeWidth="2" opacity=".55" />
      <path d="M24 60c0-18 16-26 36-26s36 8 36 26-16 27-36 27S24 78 24 60z" fill="#1fbf9f" />
      <path d="M26 54C28 24 92 24 94 54" fill="none" stroke="#1d1e4f" strokeWidth="5" /><rect x="17" y="48" width="14" height="24" rx="6" fill="#ff5a3c" /><rect x="89" y="48" width="14" height="24" rx="6" fill="#ff5a3c" />
      {mood === 'feliz' ? <g fill="none" stroke="#1d1e4f" strokeWidth="4" strokeLinecap="round"><path d="M38 60q7-9 14 0M68 60q7-9 14 0" /></g> : <>
        <circle cx="45" cy="57" r={eye} fill="#fff" /><circle cx="75" cy="57" r={eye} fill="#fff" />
        <g className="pup" fill="#1d1e4f"><circle cx={45 + look[0]} cy={57 + look[1]} r="5" /><circle cx={75 + look[0]} cy={57 + look[1]} r="5" /></g></>}
      <path d={{ calma: 'M52 74q8 6 16 0', feliz: 'M49 71q11 15 22 0z', piensa: 'M54 76h11', ups: 'M50 77q4-5 8-1t12-1', guau: 'M54 76a6 6 0 1 0 12 0 6 6 0 1 0-12 0z' }[mood]} fill={mood === 'feliz' || mood === 'guau' ? '#1d1e4f' : 'none'} stroke="#1d1e4f" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="35" cy="71" r="4.5" fill="#ff9cc2" /><circle cx="85" cy="71" r="4.5" fill="#ff9cc2" />
    </svg>
  )
}
