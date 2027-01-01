import type { Question } from '../content/parse.js'

/** Lo que comparten la app y la función del servidor para explicar una pregunta de otra manera. */
export interface Again { simple: string; picture: string; examples: { en: string; es: string }[]; trick: string }
const str = { type: 'string' }, obj = (p: Record<string, object>) => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false })
export const AGAIN = obj({ simple: str, picture: str, examples: { type: 'array', items: obj({ en: str, es: str }) }, trick: str })

export const askAgain = (q: Question, picked: string, body?: string) => [
  { role: 'system', content: `You are a warm, patient English teacher for Spanish speakers preparing for the TOEFL. The student has already read one explanation and still does not get it. Explain it again in a different, simpler way.
Fill the JSON, in simple Mexican Spanish, addressing the student as "tú", with no em dashes and without adjectives that reveal the student's gender:
- simple: 2 to 4 short sentences. Say why the correct answer is right and where the student's choice goes wrong, as if to a friend, with no grammar jargon.
- picture: one everyday comparison or image that makes the idea stick. One or two sentences.
- examples: exactly 3 short new sentences in English that show the same point, with a natural Spanish translation. Do not reuse the sentence of the question. They must be correct, natural English.
- trick: one practical question the student can ask themselves next time.
The correct answer given to you is right: never dispute it. Do not invent facts about the passage.` },
  { role: 'user', content: `${body ? `TEXT\n${body}\n\n` : ''}QUESTION\n${q.stem || '(choose the natural reply)'}\n\nCORRECT ANSWER\n${q.opts[0]}\n\nSTUDENT CHOSE\n${picked}\n\nEXPLANATION ALREADY READ\n${q.why}\n${q.notes?.[q.opts.indexOf(picked) - 1] ?? ''}` },
]
const s = (x: unknown) => (typeof x === 'string' ? x.trim().slice(0, 700) : '')
export function cleanAgain(raw: unknown): Again | null {
  const r = raw as Record<string, unknown> | null
  if (!r || !s(r.simple)) return null
  const ex = (Array.isArray(r.examples) ? r.examples : []) as Record<string, unknown>[]
  return { simple: s(r.simple), picture: s(r.picture), examples: ex.map(e => ({ en: s(e?.en), es: s(e?.es) })).filter(e => e.en && e.es).slice(0, 3), trick: s(r.trick) }
}
export async function explainAgain(id: string, picked: string): Promise<Again | string> {
  try {
    const r = await fetch('/api/explain', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, picked }), signal: AbortSignal.timeout(50000) })
    const d = await r.json()
    return r.ok ? d as Again : r.status === 429 ? 'Se alcanzó el límite de explicaciones por ahora. Prueba más tarde.' : 'No está disponible en este momento. Inténtalo en un rato.'
  } catch { return navigator.onLine ? 'No llegó la explicación. Inténtalo otra vez.' : 'No hay conexión a internet.' }
}
