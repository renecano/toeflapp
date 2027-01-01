import { useSyncExternalStore } from 'react'
import type { Section } from '../content/parse'
import type { AiReview } from './grader'

export interface Skill { v: number; n: number }
export interface Srs { box: number; due: number; lapses: number }
export interface Step { id: string; go: string; label: string; detail: string; mins: number }
export interface Mock { at: string; full: boolean; scores: Partial<Record<Section, number>> }
/** Lo que cuenta para las misiones del día. */
export interface Day { d: string; right: number; fixed: number; combo: number; games: number; words: number; radio: number; got: string[] }
export interface State {
  v: 1
  name: string; goal: number; exam: string; minutes: number; started: string
  skill: Record<Section, Skill>
  srs: Record<string, Srs>
  lessons: Record<string, number>
  /** Lecciones que la prueba inicial dio por sabidas. */
  known: string[]
  seen: Record<string, { n: number; at: number }>
  errors: Record<string, { ok: number; due: number }>
  cleared: number
  days: Record<string, { min: number; done: string[] }>
  plan: { day: string; steps: Step[] } | null
  mocks: Mock[]
  writings: { task: string; at: string; text: string; score: number; ai?: AiReview }[]
  spoken: number
  cards: Record<string, string>
  watts: number; best: Record<string, number>; today: Day | null
  /** Radionovela: escenas terminadas de cada episodio. */
  radio: Record<string, number>
  sfx: boolean; theme: 'auto' | 'dia' | 'noche'
}

const KEY = 'onda-corta'
const fresh = (): State => ({
  v: 1, name: '', goal: 6, exam: '', minutes: 30, started: '',
  skill: { reading: { v: 3, n: 0 }, listening: { v: 3, n: 0 }, writing: { v: 3, n: 0 }, speaking: { v: 3, n: 0 } },
  srs: {}, lessons: {}, known: [], seen: {}, errors: {}, cleared: 0, days: {}, plan: null, mocks: [], writings: [], spoken: 0, cards: {}, watts: 0, best: {}, today: null, radio: {}, sfx: true, theme: 'auto',
})

function load(): State {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (s?.v === 1) return { ...fresh(), ...s } } catch { /* almacenamiento dañado o bloqueado */ }
  return fresh()
}
let state = load()
const subs = new Set<() => void>()

export const get = () => state
export function set(patch: Partial<State> | ((s: State) => Partial<State>)) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* sin espacio: seguimos en memoria */ }
  subs.forEach(f => f())
}
export const useStore = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, get)
window.addEventListener('storage', e => { if (e.key === KEY) { state = load(); subs.forEach(f => f()) } })

export const exportData = () => JSON.stringify(state)
export function importData(raw: string): boolean {
  try {
    const s = JSON.parse(raw)
    if (s?.v !== 1 || typeof s.skill !== 'object' || typeof s.srs !== 'object' || typeof s.days !== 'object') return false
    set({ ...fresh(), ...s }); return true
  } catch { return false }
}
export const reset = () => set(fresh())

/* Fechas: siempre en la hora local de quien estudia. */
export const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const dayNo = (s = iso()) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5) }
export const isoOf = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10)
export const daysToExam = (s: State) => (s.exam ? dayNo(s.exam) - dayNo() : null)

const today = (s: State) => s.days[iso()] ?? { min: 0, done: [] }
export const addMinutes = (m: number) => set(s => ({ days: { ...s.days, [iso()]: { ...today(s), min: today(s).min + m } } }))
/** Marca un paso del plan de hoy como hecho (los ids son del tipo "leccion:orden" o "t:cw"). */
export const markDone = (id: string) => set(s => {
  const t = today(s)
  return t.done.includes(id) ? {} : { days: { ...s.days, [iso()]: { ...t, done: [...t.done, id] } } }
})

/** Racha con descanso: un día sin estudiar por semana no la rompe. */
export function streak(s: State): number {
  const active = (n: number) => { const d = s.days[isoOf(n)]; return !!d && (d.min >= 3 || d.done.length > 0) }
  let n = dayNo(), count = 0, lastRest = Infinity
  if (!active(n)) n--
  for (; ; n--) {
    if (active(n)) { count++; continue }
    if (count && lastRest - n >= 7 && active(n - 1)) { lastRest = n; continue }
    return count
  }
}
export const totalMinutes = (s: State) => Object.values(s.days).reduce((a, d) => a + d.min, 0)
