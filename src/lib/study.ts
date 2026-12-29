import { ITEMS, LESSONS, SENTENCES, SPEAKING, TASKS, WORDS, WRITING, taskOf } from '../content'
import type { Kind, Lesson, Section } from '../content/parse'
import { dayNo, daysToExam, get, iso, set, streak, totalMinutes } from './store'
import type { State, Step } from './store'
import { half, overall, weakest } from './rating'

/* ---------- Repaso espaciado ---------- */
const GAPS = [0, 1, 3, 7, 16, 35, 80]
export const dueWords = (s: State) => WORDS.filter(w => s.srs[w.id] && s.srs[w.id].due <= dayNo())
export const learned = (s: State) => Object.values(s.srs).filter(x => x.box >= 3).length
export function reviewWord(id: string, ok: boolean) {
  set(s => {
    const c = s.srs[id] ?? { box: 0, due: 0, lapses: 0 }
    const box = ok ? Math.min(GAPS.length - 1, c.box + 1) : Math.min(1, c.box)
    return { srs: { ...s.srs, [id]: { box, due: dayNo() + (ok ? GAPS[box] : 1), lapses: c.lapses + (ok ? 0 : 1) } } }
  })
}
/** Primero lo vencido; luego palabras nuevas, alternando temas para no estudiar una sola familia. */
export function wordQueue(s: State, theme?: string): string[] {
  const due = dueWords(s).filter(w => !theme || w.theme === theme).sort((a, b) => s.srs[a.id].due - s.srs[b.id].due).slice(0, 20)
  const room = Math.max(theme ? 8 : 0, Math.min(8, 18 - due.length))
  const byTheme = new Map<string, string[]>()
  for (const w of WORDS) if (!s.srs[w.id] && (!theme || w.theme === theme)) byTheme.set(w.theme, [...(byTheme.get(w.theme) ?? []), w.id])
  // Con nivel inicial, primero las palabras esenciales; con nivel más alto, al final.
  const basic = byTheme.get('esencial') ?? []
  if (!theme) byTheme.delete('esencial')
  const low = overall(s) < 3.2, fresh: string[] = !theme && low ? basic.slice(0, room) : [], pools = [...byTheme.values()]
  for (let i = 0; fresh.length < room && pools.some(p => p.length > i); i++) for (const p of pools) if (p[i] && fresh.length < room) fresh.push(p[i])
  if (!theme && !low && fresh.length < room) fresh.push(...basic.slice(0, room - fresh.length))
  return [...due.map(w => w.id), ...fresh]
}

/* ---------- Errores ---------- */
export const dueErrors = (s: State) => Object.entries(s.errors).filter(([, e]) => e.due <= dayNo()).map(([id]) => id)
/** Guarda un fallo, o descuenta uno si ya estaba en la lista. Dos aciertos en días distintos lo borran. */
export function logAnswer(qid: string, ok: boolean) {
  set(s => {
    const cur = s.errors[qid], errors = { ...s.errors }
    if (!ok) { errors[qid] = { ok: 0, due: dayNo() + 1 }; return { errors } }
    if (!cur) return {}
    if (cur.ok >= 1) { delete errors[qid]; return { errors, cleared: s.cleared + 1 } }
    errors[qid] = { ok: 1, due: dayNo() + 3 }
    return { errors }
  })
}
export const markSeen = (id: string) => set(s => ({ seen: { ...s.seen, [id]: { n: (s.seen[id]?.n ?? 0) + 1, at: Date.now() } } }))

/* ---------- Selección ---------- */
const TARGET = [0, 2.6, 3.9, 5.1, 5.8]
/** Apunta un poco por encima del nivel actual: lo que ya sale fácil enseña poco. */
export function choose<T extends { id: string; level: number }>(pool: T[], n: number, theta: number, s: State, skip = new Set<string>()): T[] {
  return pool.filter(x => !skip.has(x.id))
    .map(x => ({ x, k: (s.seen[x.id]?.n ?? 0) * 10 + Math.abs(TARGET[x.level] - Math.min(6, theta + 0.4)) + Math.random() * 0.8 }))
    .sort((a, b) => a.k - b.k).slice(0, n).map(o => o.x)
}
const COUNT: Partial<Record<Kind, number>> = { cw: 1, daily: 2, acad: 1, lcr: 8, conv: 3, ann: 3, talk: 1 }
export const pickItems = (k: Kind, n = COUNT[k] ?? 1) => { const s = get(); return choose(ITEMS.filter(i => i.kind === k), n, s.skill[taskOf(k).section].v, s) }
export const pickSentences = (n = 8) => choose(SENTENCES, n, get().skill.writing.v, get())
export const pickWriting = (k: Kind) => choose(WRITING.filter(w => w.kind === k), 1, get().skill.writing.v, get())[0]
export const pickSpeaking = (k: Kind) => choose(SPEAKING.filter(w => w.kind === k), 1, get().skill.speaking.v, get())[0]

export function shuffle<T>(a: T[]): T[] {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] }
  return b
}

/* ---------- Plan del día ---------- */
export function nextLesson(s: State): Lesson | undefined {
  const pending = LESSONS.filter(l => !(l.id in s.lessons)), left = pending.filter(l => !s.known.includes(l.id))
  const base = left.find(l => l.track === 'base')
  if (base) return base
  if (Object.keys(s.lessons).length % 2 === 0) { const g = left.find(l => l.track === 'gramatica') ?? left.find(l => l.track === 'altura'); if (g) return g }
  for (const sec of weakest(s)) { const l = left.find(x => x.track === sec); if (l) return l }
  return left[0] ?? pending[0]
}
/** Hasta tener base, las tareas más cortas; las charlas y los ensayos vienen después. */
const GENTLE: Kind[] = ['cw', 'daily', 'lcr', 'conv', 'sentence', 'rep']
export function buildPlan(s: State): Step[] {
  const steps: Step[] = [], day = dayNo(), d = daysToExam(s)
  const due = dueWords(s).length, errs = dueErrors(s).length
  steps.push({ id: 'palabras', go: '/palabras/repaso', label: 'Palabras', detail: due ? `${due} por repasar y algunas nuevas` : 'Ocho palabras nuevas', mins: 6 })
  const l = nextLesson(s)
  if (l) steps.push({ id: `leccion:${l.id}`, go: `/leccion/${l.id}`, label: l.title, detail: 'Lección', mins: l.mins })
  if (errs >= 3) steps.push({ id: 'interferencias', go: '/interferencias', label: 'Interferencias', detail: `${Math.min(errs, 10)} preguntas que fallaste`, mins: 5 })
  const order = weakest(s)
  const task = (sec: Section, salt: number) => {
    const soft = s.skill[sec].n > 0 && s.skill[sec].v < 2.8 || LESSONS.some(l => l.track === 'base' && !(l.id in s.lessons) && !s.known.includes(l.id))
    const ks = TASKS.filter(t => t.section === sec && (!soft || GENTLE.includes(t.kind))), t = ks[(day + salt) % ks.length]
    const mins = ({ cw: 3, daily: 4, acad: 7, lcr: 4, conv: 4, ann: 4, talk: 5, sentence: 5, email: 10, disc: 13, rep: 5, int: 7 } as Record<Kind, number>)[t.kind]
    if (!steps.some(x => x.id === `t:${t.kind}`)) steps.push({ id: `t:${t.kind}`, go: `/t/${t.kind}`, label: t.en, detail: t.es, mins })
  }
  if (l?.track === 'base' && s.minutes >= 30) {
    const l2 = nextLesson({ ...s, lessons: { ...s.lessons, [l.id]: 5 } })
    if (l2) steps.push({ id: `leccion:${l2.id}`, go: `/leccion/${l2.id}`, label: l2.title, detail: 'Lección', mins: l2.mins })
  }
  const total = () => steps.reduce((a, x) => a + x.mins, 0)
  for (let i = 0; i < 8 && (i === 0 || total() < s.minutes - 3); i++) task(order[(i + (i > 0 ? day : 0)) % 4], i)
  if ((d !== null && d <= 21 && d > 1 && d % 5 === 0) || new Date().getDay() === 0) steps.push({ id: 'simulacro', go: '/simulacro', label: 'Simulacro corto', detail: 'Las cuatro secciones, con reloj', mins: 30 })
  return steps
}
export function ensurePlan() {
  const s = get()
  if (s.started && s.plan?.day !== iso()) set({ plan: { day: iso(), steps: buildPlan(s) } })
}
export const phase = (s: State) => {
  const d = daysToExam(s)
  if (d === null) return ''
  if (d > 45) return 'Cimientos: gramática, oído y vocabulario'
  if (d > 14) return 'Técnica: cada tarea, con reloj'
  if (d > 1) return 'Simulacros: ritmo de examen y repaso de errores'
  return 'Descanso: hoy no se estudia de noche'
}

/* ---------- Tarjetas QSL ---------- */
export interface Qsl { id: string; prefix: string; place: string; say: string; means: string; how: string; art: 'olas' | 'cerros' | 'rayos' | 'anillos' | 'red' | 'techos'; ink: [string, string, string]; ok: (s: State) => boolean }
const doneTasks = (s: State, id: string) => Object.values(s.days).some(d => d.done.includes(id))
const lessonsIn = (s: State, t: string) => LESSONS.filter(l => l.track === t).every(l => l.id in s.lessons)
export const QSLS: Qsl[] = [
  { id: 'kl7', prefix: 'KL7', place: 'Alaska', say: 'Cheechako', means: 'Así llaman en Alaska a quien acaba de llegar.', how: 'Termina el examen inicial', art: 'cerros', ink: ['#cfdde2', '#17343f', '#c9472f'], ok: s => s.skill.reading.n > 5 },
  { id: 'w1', prefix: 'W1', place: 'Boston', say: 'Wicked good', means: 'Buenísimo. En Nueva Inglaterra, "wicked" es "muy".', how: 'Completa tu primera lección', art: 'techos', ink: ['#ecd9b4', '#5a1f1b', '#2d5f73'], ok: s => Object.keys(s.lessons).length >= 1 },
  { id: 'vo1', prefix: 'VO1', place: "St. John's, Terranova", say: 'Long may your big jib draw', means: 'Que el viento siempre hinche tu vela: buena suerte.', how: 'Tres días al aire', art: 'olas', ink: ['#bcd6d4', '#123a49', '#e0a021'], ok: s => streak(s) >= 3 },
  { id: 'ei', prefix: 'EI', place: 'Dublín', say: "What's the craic?", means: '¿Qué hay de nuevo? "Craic" es la buena conversación.', how: 'Escucha una charla académica', art: 'rayos', ink: ['#d9e4c4', '#1f4a2c', '#d2691e'], ok: s => doneTasks(s, 't:talk') },
  { id: 'vk', prefix: 'VK', place: 'Australia', say: 'No worries', means: 'De nada, no hay problema, todo bien.', how: 'Fija 25 palabras', art: 'rayos', ink: ['#f0cf9a', '#7a2c14', '#1f5a5f'], ok: s => learned(s) >= 25 },
  { id: 'zl', prefix: 'ZL', place: 'Nueva Zelanda', say: 'Sweet as', means: 'Perfecto. La comparación se queda sin terminar a propósito.', how: 'Escribe un correo completo', art: 'cerros', ink: ['#cfe0c8', '#1c3f3a', '#8a3b6b'], ok: s => s.writings.some(w => w.task.startsWith('email')) },
  { id: 'kh6', prefix: 'KH6', place: 'Honolulu', say: 'Talk story', means: 'Platicar sin prisa, contarse la vida.', how: 'Responde una entrevista', art: 'olas', ink: ['#f3c9b0', '#1d4e63', '#b8322a'], ok: s => doneTasks(s, 't:int') },
  { id: 'gm', prefix: 'GM', place: 'Edimburgo', say: 'Lang may yer lum reek', means: 'Que tu chimenea eche humo mucho tiempo: salud y prosperidad.', how: 'Siete días al aire', art: 'techos', ink: ['#d5d3e2', '#2d2a4f', '#c7892b'], ok: s => streak(s) >= 7 },
  { id: 'g', prefix: 'G', place: 'Londres', say: 'Mind the gap', means: 'Cuidado con el hueco entre el tren y el andén.', how: 'Termina un simulacro', art: 'anillos', ink: ['#e6dccb', '#1d2b4d', '#c2302b'], ok: s => s.mocks.length >= 1 },
  { id: 'gw', prefix: 'GW', place: 'Cardiff', say: "I'll do it now, in a minute", means: 'Lo haré... en algún momento.', how: 'Elimina 10 interferencias', art: 'red', ink: ['#cfe3d6', '#174234', '#cf3b2e'], ok: s => s.cleared >= 10 },
  { id: 'zs', prefix: 'ZS', place: 'Ciudad del Cabo', say: 'Just now', means: 'En Sudáfrica significa "más tarde", no "ahora mismo".', how: 'Fija 100 palabras', art: 'cerros', ink: ['#f1d7a8', '#4a2545', '#20746a'], ok: s => learned(s) >= 100 },
  { id: '6y', prefix: '6Y', place: 'Kingston', say: 'Every mickle mek a muckle', means: 'Muchos pocos hacen un mucho.', how: 'Suma 10 horas de estudio', art: 'red', ink: ['#f2dc85', '#1f3b22', '#b5402a'], ok: s => totalMinutes(s) >= 600 },
  { id: 'w5', prefix: 'W5', place: 'Nueva Orleans', say: 'Lagniappe', means: 'El extra que te regala el tendero. El pilón.', how: 'Completa toda la gramática', art: 'anillos', ink: ['#dccbe3', '#3d1f4e', '#2f7a4f'], ok: s => lessonsIn(s, 'gramatica') },
  { id: 've', prefix: 'VE', place: 'Toronto', say: 'Double-double', means: 'Café con dos de crema y dos de azúcar.', how: 'Treinta días al aire', art: 'red', ink: ['#eadfce', '#6b1d1d', '#30586b'], ok: s => streak(s) >= 30 },
  { id: 'w6', prefix: 'W6', place: 'San Francisco', say: 'Hella', means: 'Muy, muchísimo: "hella good".', how: 'Llega a 4.5 en tu señal', art: 'olas', ink: ['#f4c7a1', '#3a2350', '#d5452f'], ok: s => s.skill.reading.n > 40 && half(overall(s)) >= 4.5 },
  { id: 'w0', prefix: 'W0', place: 'Misuri', say: 'Show me', means: 'Demuéstramelo. Es el lema extraoficial del estado.', how: 'Alcanza tu meta en un simulacro completo', art: 'rayos', ink: ['#cddbe8', '#1c2f45', '#e09a1b'], ok: s => s.mocks.some(m => { const v = Object.values(m.scores); return m.full && v.length === 4 && half(v.reduce((a, b) => a + b, 0) / 4) >= s.goal }) },
]
export function awardCards(): Qsl[] {
  const s = get(), got = QSLS.filter(q => !s.cards[q.id] && q.ok(s))
  if (got.length) set({ cards: { ...s.cards, ...Object.fromEntries(got.map(q => [q.id, iso()])) } })
  return got
}
