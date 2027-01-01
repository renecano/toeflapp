/** Explica otra vez una pregunta, de otra manera. Solo acepta preguntas de la app y una de sus opciones: nunca texto libre. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { addItemNotes, addLessonNotes, parseItems, parseLessons, parseRadio } from '../src/content/parse.js'
import type { Question } from '../src/content/parse.js'
import { AGAIN, askAgain, cleanAgain } from '../src/lib/explain.js'
import { ask, limiter, reply, sameOrigin, tokenOf } from './_gate.js'

const rd = (f: string) => readFileSync(join(process.cwd(), `src/content/${f}.txt`), 'utf8')
const items = [...parseItems(rd('reading')), ...parseItems(rd('listening'))], lessons = ['lessons0', 'lessons1', 'lessons2', 'lessons3'].flatMap(f => parseLessons(rd(f)))
addItemNotes(items, rd('deep-items')); addLessonNotes(lessons, rd('deep-lessons'))
const all = new Map<string, { q: Question; body?: string }>()
for (const i of items) for (const q of i.qs) all.set(q.id, { q, body: i.body })
for (const l of lessons) for (const q of l.qs) { all.set(q.id, { q }); if (q.twin) all.set(q.twin.id, { q: q.twin }) }
for (const e of parseRadio(rd('radio'))) for (const s of e.scenes) for (const q of s.qs) all.set(q.id, { q, body: s.lines.map(l => l.text).join('\n') })
const allowed = limiter(15, 60)

export function GET() { return reply(200, { ok: true, questions: all.size }) }

export async function POST(req: Request) {
  if (!sameOrigin(req)) return reply(403, { error: 'origen' })
  if (Number(req.headers.get('content-length') ?? 0) > 2000) return reply(413, { error: 'largo' })
  const b = await req.json().catch(() => null) as { id?: unknown; picked?: unknown } | null
  const x = typeof b?.id === 'string' ? all.get(b.id) : undefined
  if (!x || typeof b?.picked !== 'string' || !x.q.opts.includes(b.picked)) return reply(400, { error: 'pregunta' })
  const token = tokenOf(req)
  if (!token) return reply(503, { error: 'apagada' })
  if (!allowed(req)) return reply(429, { error: 'limite' })
  return ask('explain', token, { messages: askAgain(x.q, b.picked, x.body), schema: AGAIN, max: 4000, ms: 45000, clean: cleanAgain })
}
