import type { Section } from '../content/parse'
import { set } from './store'
import type { State } from './store'

/** Dificultad de cada nivel de contenido expresada en la escala 1-6. */
const DIFF = [0, 2.6, 3.9, 5.1, 5.8]
const chance = (theta: number, level: number, guess: number) => guess + (1 - guess) / (1 + Math.exp(-1.5 * (theta - DIFF[level])))
const clamp = (x: number) => Math.min(6, Math.max(1, x))
export const half = (x: number) => Math.round(clamp(x) * 2) / 2

export interface Answer { ok: boolean; level: number; guess: number }

export function rate(section: Section, answers: Answer[]) {
  set(s => {
    let { v, n } = s.skill[section]
    for (const a of answers) {
      v = clamp(v + Math.max(0.05, 0.5 / Math.sqrt(n + 2)) * ((a.ok ? 1 : 0) - chance(v, a.level, a.guess)))
      n++
    }
    return { skill: { ...s.skill, [section]: { v, n } } }
  })
}
/** Para textos y grabaciones calificados de 0 a 5. */
export const rateScore = (section: Section, score: number) => set(s => {
  const { v, n } = s.skill[section]
  return { skill: { ...s.skill, [section]: { v: clamp(v + 0.25 * (1 + score - v)), n: n + 3 } } }
})

/** Estimación de una sola prueba: máxima probabilidad con un prior suave centrado en 3.5. */
export function estimate(answers: Answer[]): number {
  let best = 1, top = -Infinity
  for (let t = 1; t <= 6.001; t += 0.05) {
    let l = -((t - 3.5) ** 2) / (2 * 1.6 ** 2)
    for (const a of answers) { const p = chance(t, a.level, a.guess); l += Math.log(a.ok ? p : 1 - p) }
    if (l > top) { top = l; best = t }
  }
  return best
}
export const overall = (s: State) => (s.skill.reading.v + s.skill.listening.v + s.skill.writing.v + s.skill.speaking.v) / 4
export const weakest = (s: State) => (Object.entries(s.skill) as [Section, { v: number }][]).sort((a, b) => a[1].v - b[1].v).map(e => e[0])

/** Tabla de equivalencias publicada por ETS (ets.org, Compare Scores). */
export const BANDS: Record<string, { cefr: string; old: string; can: string }> = {
  '1': { cefr: 'A1', old: '0+', can: 'Reconoces palabras sueltas y saludos.' },
  '1.5': { cefr: 'A1', old: '12+', can: 'Entiendes frases muy cortas si te hablan despacio.' },
  '2': { cefr: 'A2', old: '24+', can: 'Resuelves lo básico: pedir, comprar, preguntar una dirección.' },
  '2.5': { cefr: 'A2', old: '34+', can: 'Sigues avisos y mensajes sencillos.' },
  '3': { cefr: 'B1', old: '44+', can: 'Te defiendes en un viaje y cuentas una experiencia.' },
  '3.5': { cefr: 'B1', old: '58+', can: 'Entiendes la idea central de una charla clara.' },
  '4': { cefr: 'B2', old: '72+', can: 'Participas en una clase y defiendes una opinión.' },
  '4.5': { cefr: 'B2', old: '86+', can: 'Lees textos académicos y captas lo que se insinúa.' },
  '5': { cefr: 'C1', old: '95+', can: 'Sigues una clase universitaria sin subtítulos mentales.' },
  '5.5': { cefr: 'C1', old: '107+', can: 'Escribes y discutes con matices y pocos errores.' },
  '6': { cefr: 'C2', old: '114+', can: 'Entiendes prácticamente todo, incluida la ironía.' },
}
export const fmt = (n: number) => n.toFixed(1)
