/**
 * Corrección de textos con IA. La app manda la tarea y el texto; aquí se arma la petición a Vercel AI Gateway,
 * que se autentica con el token OIDC del proyecto: no hay ninguna clave guardada.
 * La app no tiene cuentas, así que cualquiera con el enlace puede llamar a esto. Por eso solo acepta tareas propias,
 * textos cortos y pocas peticiones. El tope real es el crédito gratis de Vercel: si se acaba, responde 503 y la app sigue sin IA.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseWriting } from '../src/content/parse.js'
import { ask, limiter, reply, sameOrigin, tokenOf } from './_gate.js'
import { SCHEMA, clean, messages } from '../src/lib/grader.js'

const MIN = 15, MAX = 4000
const tasks = new Map(parseWriting(readFileSync(join(process.cwd(), 'src/content/writing.txt'), 'utf8')).map(t => [t.id, t]))
const allowed = limiter(8, 25)

export function GET() { return reply(200, { ok: true, tasks: tasks.size }) }

export async function POST(req: Request) {
  if (!sameOrigin(req)) return reply(403, { error: 'origen' })
  if (Number(req.headers.get('content-length') ?? 0) > 20000) return reply(413, { error: 'largo' })
  const body = await req.json().catch(() => null) as { task?: unknown; text?: unknown } | null
  const task = typeof body?.task === 'string' ? tasks.get(body.task) : undefined
  const text = typeof body?.text === 'string' ? body.text.trim() : ''
  if (!task) return reply(400, { error: 'tarea' })
  if (text.length > MAX) return reply(413, { error: 'largo' })
  if (text.split(/\s+/).filter(Boolean).length < MIN) return reply(400, { error: 'corto' })
  const token = tokenOf(req)
  if (!token) return reply(503, { error: 'apagada' })
  if (!allowed(req)) return reply(429, { error: 'limite' })
  return ask('review', token, { messages: messages(task, text), schema: SCHEMA, max: 9000, ms: 100000, clean: x => clean(x, task, text) })
}
