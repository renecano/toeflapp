/**
 * Corrección de textos con IA. La app manda la tarea y el texto; aquí se arma la petición a Vercel AI Gateway,
 * que se autentica con el token OIDC del proyecto: no hay ninguna clave guardada.
 * La app no tiene cuentas, así que cualquiera con el enlace puede llamar a esto. Por eso solo acepta tareas propias,
 * textos cortos y pocas peticiones. El tope real es el crédito gratis de Vercel: si se acaba, responde 503 y la app sigue sin IA.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseWriting } from '../src/content/parse.js'
import { SCHEMA, clean, messages } from '../src/lib/grader.js'

/* Los dos entran en el plan gratuito. DeepSeek siguió mejor las instrucciones en la prueba; el otro es respaldo. */
const MODEL = 'deepseek/deepseek-v4.1-flash', BACKUP = ['openai/gpt-5-mini']
const MIN = 15, MAX = 4000
const tasks = new Map(parseWriting(readFileSync(join(process.cwd(), 'src/content/writing.txt'), 'utf8')).map(t => [t.id, t]))

/* Límites en memoria: cada instancia lleva su cuenta y se reinicia con ella. Frenan el abuso casual, no uno decidido. */
const HOUR = 36e5, PER_IP = 8, PER_DAY = 25
const byIp = new Map<string, number[]>()
let all: number[] = []
function allowed(ip: string): boolean {
  const now = Date.now(), mine = (byIp.get(ip) ?? []).filter(t => now - t < HOUR)
  all = all.filter(t => now - t < 24 * HOUR)
  if (mine.length >= PER_IP || all.length >= PER_DAY) return false
  if (byIp.size > 5000) byIp.clear()
  byIp.set(ip, [...mine, now]); all.push(now)
  return true
}
const reply = (status: number, body: object) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

export function GET() { return reply(200, { ok: true, tasks: tasks.size }) }

export async function POST(req: Request) {
  const origin = req.headers.get('origin')
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== req.headers.get('host')) return reply(403, { error: 'origen' })
  if (Number(req.headers.get('content-length') ?? 0) > 20000) return reply(413, { error: 'largo' })
  const body = await req.json().catch(() => null) as { task?: unknown; text?: unknown } | null
  const task = typeof body?.task === 'string' ? tasks.get(body.task) : undefined
  const text = typeof body?.text === 'string' ? body.text.trim() : ''
  if (!task) return reply(400, { error: 'tarea' })
  if (text.length > MAX) return reply(413, { error: 'largo' })
  if (text.split(/\s+/).filter(Boolean).length < MIN) return reply(400, { error: 'corto' })
  const token = req.headers.get('x-vercel-oidc-token') ?? process.env.VERCEL_OIDC_TOKEN
  if (!token) return reply(503, { error: 'apagada' })
  if (!allowed((req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim())) return reply(429, { error: 'limite' })
  try {
    const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST', signal: AbortSignal.timeout(100000),
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL, messages: messages(task, text), max_completion_tokens: 9000, reasoning_effort: 'low',
        response_format: { type: 'json_schema', json_schema: { name: 'review', strict: true, schema: SCHEMA } },
        providerOptions: { gateway: { disallowPromptTraining: true, models: BACKUP } },
      }),
    })
    if (!r.ok) {
      console.error('gateway', r.status, (await r.text()).slice(0, 400)) // nunca se registra el texto de quien estudia
      return r.status === 429 ? reply(429, { error: 'limite' }) : reply(503, { error: 'apagada' })
    }
    const data = await r.json() as { choices?: { message?: { content?: string } }[] }
    const out = clean(JSON.parse(data.choices?.[0]?.message?.content ?? 'null'), task, text)
    if (!out) { console.error('respuesta incompleta'); return reply(502, { error: 'fallo' }) }
    return reply(200, out)
  } catch (e) {
    console.error('review', e instanceof Error ? e.name : 'error')
    return reply(502, { error: 'fallo' })
  }
}
