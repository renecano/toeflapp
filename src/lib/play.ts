import { dayNo, get, iso, set } from './store'
import type { Day, State } from './store'

/* ---------- Potencia ---------- */
/** Los watts solo suben. Miden trabajo hecho, no nivel de inglés: para eso está el cuadrante. */
export const RANKS = [[0, 'Radio de galena'], [300, 'Radio de pilas'], [900, 'Estación casera'], [2000, 'Antena en la azotea'], [4500, 'Emisora de barrio'], [9000, 'Torre regional'], [18000, 'Onda corta mundial'], [35000, 'Satélite propio']] as const
export function rank(w: number) {
  const i = RANKS.findLastIndex(r => w >= r[0]), next = RANKS[i + 1]
  return { name: RANKS[i][1], next, part: next ? (w - RANKS[i][0]) / (next[0] - RANKS[i][0]) : 1 }
}
const blank = (): Day => ({ d: iso(), right: 0, fixed: 0, combo: 0, games: 0, words: 0, radio: 0, got: [] })
export const day = (s: State) => (s.today?.d === iso() ? s.today : blank())
let run = 0
export const combo = () => run

export type Mission = { id: string; text: string; need: number; of: 'right' | 'fixed' | 'combo' | 'games' | 'words' | 'radio'; go: string }
const POOL: Mission[] = [
  { id: 'r12', text: 'Acierta 12 preguntas a la primera', need: 12, of: 'right', go: '/practica' },
  { id: 'c6', text: 'Encadena 6 aciertos seguidos', need: 6, of: 'combo', go: '/practica' },
  { id: 'g1', text: 'Juega una partida de lo que quieras', need: 1, of: 'games', go: '/juegos' },
  { id: 'w12', text: 'Recuerda 12 palabras', need: 12, of: 'words', go: '/palabras/repaso' },
  { id: 'n2', text: 'Oye 2 escenas de la radionovela', need: 2, of: 'radio', go: '/radionovela' },
  { id: 'f2', text: 'Recupera 2 preguntas que fallaste', need: 2, of: 'fixed', go: '/practica' },
  { id: 'g2', text: 'Juega dos partidas', need: 2, of: 'games', go: '/juegos' },
  { id: 'r25', text: 'Acierta 25 preguntas a la primera', need: 25, of: 'right', go: '/practica' },
]
/** Tres misiones por día; rotan para que no toque siempre lo mismo y nunca repiten el mismo tipo. */
export function missions(n = dayNo()): Mission[] {
  const out: Mission[] = []
  for (let i = 0; out.length < 3; i++) { const m = POOL[(n * 3 + i) % POOL.length]; if (!out.some(x => x.of === m.of)) out.push(m) }
  return out
}
const PRIZE = 40
function bump(w: number, patch: Partial<Record<Mission['of'], number>>) {
  set(s => {
    const t = { ...day(s) }
    for (const [k, v] of Object.entries(patch) as [Mission['of'], number][]) t[k] = k === 'combo' ? Math.max(t.combo, v) : t[k] + v
    const won = missions().filter(m => !t.got.includes(m.id) && t[m.of] >= m.need)
    t.got = [...t.got, ...won.map(m => m.id)]
    return { watts: s.watts + w + won.length * PRIZE, today: t }
  })
}
/** Una respuesta. Solo el primer intento mantiene la cadena; recuperar un error también suma. */
export function score(ok: boolean, again = false) {
  if (!ok) { run = 0; return }
  if (again) return bump(6, { fixed: 1 })
  run++
  bump(10 + Math.min(10, Math.max(0, run - 2) * 2), { right: 1, combo: run })
}
export const scoreWord = () => bump(4, { words: 1 })
export const scoreScene = () => bump(8, { radio: 1 })
/** Cierra una partida. Devuelve si fue récord. */
export function scoreGame(id: string, points: number): boolean {
  const old = get().best[id] ?? 0, rec = points > old
  if (rec) set(s => ({ best: { ...s.best, [id]: points } }))
  bump(Math.min(60, 10 + points * 3), { games: 1 })
  return rec && old > 0
}
