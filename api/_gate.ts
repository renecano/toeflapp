/* Lo que comparten las funciones del servidor: límites, comprobación de origen y llamada a Vercel AI Gateway. */
const HOUR = 36e5
/** Límites en memoria: cada instancia lleva su cuenta y se reinicia con ella. Frenan el abuso casual, no uno decidido. */
export function limiter(perIp: number, perDay: number) {
  const byIp = new Map<string, number[]>()
  let all: number[] = []
  return (req: Request): boolean => {
    const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim(), now = Date.now(), mine = (byIp.get(ip) ?? []).filter(t => now - t < HOUR)
    all = all.filter(t => now - t < 24 * HOUR)
    if (mine.length >= perIp || all.length >= perDay) return false
    if (byIp.size > 5000) byIp.clear()
    byIp.set(ip, [...mine, now]); all.push(now)
    return true
  }
}
export const reply = (status: number, body: object) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
export function sameOrigin(req: Request) {
  const origin = req.headers.get('origin')
  return !!origin && URL.canParse(origin) && new URL(origin).host === req.headers.get('host')
}
export const tokenOf = (req: Request) => req.headers.get('x-vercel-oidc-token') ?? process.env.VERCEL_OIDC_TOKEN

/* Los dos entran en el plan gratuito. DeepSeek siguió mejor las instrucciones en la prueba; el otro es respaldo. */
const MODEL = 'deepseek/deepseek-v4.1-flash', BACKUP = ['openai/gpt-5-mini']
/** Devuelve la respuesta ya limpia, o la respuesta de error que hay que mandar. */
export async function ask<T extends object>(name: string, token: string, o: { messages: object[]; schema: object; max: number; ms: number; clean: (x: unknown) => T | null }): Promise<Response> {
  try {
    const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST', signal: AbortSignal.timeout(o.ms),
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL, messages: o.messages, max_completion_tokens: o.max, reasoning_effort: 'low',
        response_format: { type: 'json_schema', json_schema: { name, strict: true, schema: o.schema } },
        providerOptions: { gateway: { disallowPromptTraining: true, models: BACKUP } },
      }),
    })
    if (!r.ok) {
      console.error('gateway', r.status, (await r.text()).slice(0, 400)) // nunca se registra el texto de quien estudia
      return r.status === 429 ? reply(429, { error: 'limite' }) : reply(503, { error: 'apagada' })
    }
    const data = await r.json() as { choices?: { message?: { content?: string } }[] }
    const out = o.clean(JSON.parse(data.choices?.[0]?.message?.content ?? 'null'))
    if (!out) { console.error(name, 'respuesta incompleta'); return reply(502, { error: 'fallo' }) }
    return reply(200, out)
  } catch (e) {
    console.error(name, e instanceof Error ? e.name : 'error')
    return reply(502, { error: 'fallo' })
  }
}
