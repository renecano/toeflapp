/** Recorridos completos en un navegador real. Uso: BASE=http://localhost:4173/ npx tsx scripts/e2e.ts <carpeta de playwright> <principiante|experto|simulacro|vistas|juegos> */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { addLessonNotes, cloze, parseHunt, parseItems, parseLessons, parsePairs, parsePlacement, parseRadio, parseSentences, parseSpeaking, parseVerbs, parseVocab } from '../src/content/parse.ts'
const { chromium } = createRequire(process.argv[2] + '/')('playwright')
const rd = (f: string) => readFileSync(new URL(`../src/content/${f}.txt`, import.meta.url), 'utf8')
const items = [...parseItems(rd('reading')), ...parseItems(rd('listening'))], sents = parseSentences(rd('sentences'))
const right = new Map<string, string>()
const lessons = ['lessons0', 'lessons1', 'lessons2', 'lessons3'].flatMap(f => parseLessons(rd(f))); addLessonNotes(lessons, rd('deep-lessons'))
const radio = parseRadio(rd('radio'))
for (const q of [...radio.flatMap(e => e.scenes).flatMap(x => x.qs), ...lessons.flatMap(l => l.qs.map(q => q.twin!)), ...items.flatMap(i => i.qs), ...parsePlacement(rd('placement')).map(p => p.q), ...lessons.flatMap(l => l.qs)]) right.set([...q.opts].sort().join('|'), q.opts[0])
const mode = process.argv[3], U = process.env.BASE ?? 'http://localhost:4173/', out = process.env.OUT ?? '/tmp/t'
const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] })
const errs: string[] = []
const count = { mc: 0, cloze: 0, sent: 0 }
async function page(w = 1280, h = 860, state?: object) {
  const c = await b.newContext({ viewport: { width: w, height: h }, permissions: ['microphone'] }), p = await c.newPage()
  p.on('pageerror', (e: Error) => errs.push(e.message)); p.on('console', (m: { type(): string; text(): string }) => { if (m.type() === 'error') errs.push(m.text()) })
  await p.addInitScript(() => { HTMLMediaElement.prototype.play = function () { setTimeout(() => { this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('ended')) }, 20); return Promise.resolve() } })
  if (state) await p.addInitScript(`localStorage.setItem('onda-corta', ${JSON.stringify(JSON.stringify(state))})`)
  await p.goto(U); return p
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function step(p: any, know: boolean): Promise<boolean> {
  if (await p.locator('.clozebox').count()) {
    if (know) { const t: string = await p.locator('.cloze').innerText(); const it = items.find(i => i.kind === 'cw' && t.startsWith(i.body.slice(0, 25)))!; const g = cloze(it.body).filter(x => 'missing' in x); for (let i = 0; i < g.length; i++) await p.locator('.gap input').nth(i).fill((g[i] as { missing: string }).missing) }
    count.cloze += 10; await p.click('.clozebox .btn'); return true
  }
  if (await p.locator('.build').count()) {
    const s = sents.find(x => x.prompt === '') ?? sents[0]; const says = await p.locator('.says').innerText(), k = sents.find(x => x.prompt === says) ?? s
    for (const c of k.chunks) { const all = p.locator('.pieces button'); const n = await all.count(); for (let i = 0; i < n; i++) { const x = all.nth(i); if ((await x.innerText()).toLowerCase() === c.toLowerCase() && await x.isEnabled()) { await x.click(); break } } }
    count.sent++; await p.click('.build .after .btn'); return true
  }
  if (await p.locator('.opts button').count()) {
    const o: string[] = (await p.locator('.opts button span').allInnerTexts()), a = right.get([...o].sort().join('|'))
    if (!a) throw new Error('sin respuesta: ' + o.join('|'))
    count.mc++
    // Sin saber: falla dos veces, para recorrer la pista y la explicación completa.
    const wrong = o.map((_, i) => i).filter(i => o[i] !== a), go = p.locator('.choice > .after > .btn')
    if (know) await p.locator('.opts button').nth(o.indexOf(a)).click()
    else for (const i of wrong.slice(0, 2)) if (!(await go.count())) { await p.locator('.opts button').nth(i).click(); await p.waitForTimeout(30) }
    await go.click(); return true
  }
  return false
}
const st = (p: { evaluate(f: () => unknown): Promise<unknown> }) => p.evaluate(() => JSON.parse(localStorage.getItem('onda-corta')!)) as Promise<Record<string, never>>
if (mode === 'principiante' || mode === 'experto') {
  const p = await page(); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/start.png` })
  await p.fill('input[autocomplete="given-name"]', 'René'); await p.click('text=Hacer el examen inicial'); await p.click('text=Empezar')
  let n = 0
  for (; n < 70 && !(await p.locator('.placed').count()); n++) { await p.waitForTimeout(60); if (mode === 'principiante') { const k = p.locator('.pick button'); if (await k.count()) await k.click() } else await step(p, true) }
  await p.waitForTimeout(600); await p.screenshot({ path: `${out}/${mode}-fin.png`, fullPage: true })
  await p.click('text=Ver mi programación'); await p.waitForTimeout(500); const t = p.locator('.toast .btn'); if (await t.count()) await t.click()
  await p.screenshot({ path: `${out}/${mode}-casa.png`, fullPage: true }); await p.goto(U + '#/curso'); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/${mode}-curso.png`, fullPage: true })
  const s = await st(p); console.log(mode, 'pasos', n, 'sabidas', (s.known as string[]).length, JSON.stringify(s.skill), JSON.stringify((s.plan as { steps: { id: string }[] }).steps.map(x => x.id)))
}
if (mode === 'simulacro') {
  const p = await page(1280, 860, { v: 1, name: 'René', goal: 6, exam: '', minutes: 30, started: '2026-12-01' })
  await p.goto(U + '#/simulacro'); await p.click('text=Completo')
  for (let n = 0; n < 400; n++) {
    await p.waitForTimeout(35)
    if (await p.locator('text=Ver el resultado').count()) { await p.click('text=Ver el resultado'); break }
    if (await step(p, true)) continue
    if (await p.locator('textarea').count()) { await p.fill('textarea', Array(12).fill('Although the plan is expensive, it helps many students because it saves them time.').join(' ')); await p.click('text=Entregar'); continue }
    for (const x of ['Empezar', 'Estoy listo', 'Ya terminé', 'Terminar']) { const l = p.locator('main, .frame').getByRole('button', { name: x, exact: true }); if (await l.count()) { await l.first().click({ timeout: 1000 }).catch(() => {}); break } }
  }
  await p.waitForTimeout(500); await p.screenshot({ path: `${out}/mock.png` }); console.log('simulacro', JSON.stringify(count), 'lectura+escucha', count.mc + count.cloze, JSON.stringify((await st(p)).mocks))
}
if (mode === 'vistas') {
  const base = { v: 1, name: 'René', goal: 6, exam: '2027-02-20', minutes: 45, started: '2026-12-01' }
  for (const [w, h, theme, tag] of [[1280, 860, 'dia', 'd'], [360, 760, 'noche', 'm']] as const) {
    const p = await page(w, h, { ...base, theme })
    for (const r of ['/', '/juegos', '/juegos/caza', '/juegos/verbos', '/juegos/parejas', '/juegos/oido', '/juegos/dictado', '/radionovela', '/radionovela/1', '/curso', '/leccion/participio', '/practica', '/t/cw', '/t/acad', '/t/daily', '/t/talk', '/t/sentence', '/t/disc', '/t/rep', '/palabras', '/palabras/repaso', '/interferencias', '/simulacro', '/bitacora', '/ajustes']) {
      await p.goto(U + '#' + r); await p.waitForTimeout(250); await p.screenshot({ path: `${out}/${tag}${r.replaceAll('/', '_')}.png` })
      const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) errs.push(`desborde ${tag} ${r} ${o}`)
    }
  }
  const p = await page(1280, 860, base)
  await p.goto(U + '#/palabras/repaso'); while (!(await p.locator('.recall input').count())) await p.click('text=La tengo'); await p.fill('.recall input', 'zzz'); await p.keyboard.press('Enter'); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/palabra-no.png` }); await p.keyboard.press('Enter')
  await p.goto(U + '#/leccion/ser'); await p.click('text=Ponerla a prueba'); for (let i = 0; i < 7; i++) await step(p, i > 1); if (!(await p.locator('.finish').count())) errs.push('la lección no cerró tras repetir lo fallado'); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/leccion-fin.png` })
  const s = await st(p); console.log('errores guardados', Object.keys(s.errors).length, 'lecciones', JSON.stringify(s.lessons))
}
if (mode === 'juegos') {
  const p = await page(1280, 860, { v: 1, name: 'René', goal: 6, exam: '', minutes: 30, started: '2026-12-01' })
  const hunt = parseHunt(rd('hunt')), verbs = parseVerbs(rd('verbs')), words = parseVocab(rd('vocab')).words, lines = new Map(parseSpeaking(rd('speaking')).flatMap(s => s.lines).map(l => [l.id.replace('.', '-'), l.text])), pairs = new Map(parsePairs(rd('games')).flatMap(g => g.pairs).flat().map(x => [x.id, x.text]))
  await p.evaluate(() => { const w = window as unknown as { last: string }; const A = window.Audio; window.Audio = function (u: string) { w.last = u; return new A(u) } as unknown as typeof Audio })
  const last = async () => (await p.evaluate(() => (window as unknown as { last: string }).last)).split('/').pop()!.replace('.mp3', ''), over = async () => !!(await p.locator('.finish').count())
  const play = async (id: string, turn: (n: number) => Promise<void>) => { await p.evaluate(h => { location.hash = h }, `/juegos/${id}`); await p.waitForTimeout(200); let n = 0; for (; n < 80 && !(await over()); n++) { await turn(n); await p.waitForTimeout(30) } console.log(id, 'turnos', n, await p.locator('.score').innerText()); if (!(await over())) errs.push(`${id} no termina`) }
  const next = () => p.locator('.game .after > .btn').click()
  await play('caza', async n => { const t = (await p.locator('.prey button').allInnerTexts()).join(' ').replace(/\s+/g, ' ').trim(), bad = hunt.find(h => h.bad.replaceAll('*', '') === t)
    if (n === 1 || !bad && n === 2) await (bad ? p.click('text=Está limpia') : p.locator('.prey button').first().click()); else if (bad) { const at = bad.bad.slice(0, bad.bad.indexOf('*')).split(' ').filter(Boolean).length; await p.locator('.prey button').nth(at).click() } else await p.click('text=Está limpia'); await next() })
  await play('oido', async n => { const t = pairs.get(await last())!, o = await p.locator('.duel b').allInnerTexts(); await p.locator('.duel button').nth(n === 0 ? 1 - o.indexOf(t) : o.indexOf(t)).click(); await next() })
  await play('dictado', async n => { const t = lines.get(await last())!; if (n === 0) { await p.fill('textarea', 'the'); await p.keyboard.press('Enter') } await p.fill('textarea', t); await p.keyboard.press('Enter'); await p.waitForTimeout(40); await next() })
  await play('parejas', async () => { const a = p.locator('.match > div').first().locator('button:not(:disabled)').first(), t = await a.innerText(); await a.click(); const es = words.filter(x => x.w === t).map(x => x.es); await p.locator('.match > div').nth(1).locator('button', { hasText: es[0] }).first().click() })
  await play('verbos', async n => { const t = await p.locator('.wordbig').innerText(), k = verbs.find(x => x.base === t)!; await p.locator('.forms input').nth(0).fill(n === 0 ? 'x' : k.past.split('/')[0].trim()); await p.locator('.forms input').nth(1).fill(k.part.split('/')[0].trim()); await next(); await next() })
  for (const e of radio) { await p.evaluate(h => { location.hash = h }, `/radionovela/${e.n}`); await p.waitForTimeout(150); let n = 0; for (; n < 60 && !(await over()); n++) { const s = p.locator('.hear .row .btn.main'); if (await s.count()) await s.click(); else await step(p, n !== 1); await p.waitForTimeout(25) } if (!(await over())) errs.push(`episodio ${e.n} no termina`) }
  const s = await st(p); console.log('watts', s.watts, JSON.stringify(s.best), JSON.stringify(s.radio), JSON.stringify(s.today))
}
console.log(mode, 'errores de consola', errs); await b.close(); if (errs.length) process.exit(1)
