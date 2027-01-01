/** Valida el contenido y escribe scripts/audio-manifest.json para generar el audio. */
import { readFileSync, writeFileSync } from 'node:fs'
import { addItemNotes, addLessonNotes, cloze, hash, parseHunt, parseItems, parseLessons, parsePairs, parsePlacement, parseRadio, parseSentences, parseSpeaking, parseVerbs, parseVocab, parseWriting } from '../src/content/parse.ts'

const rd = (f: string) => readFileSync(new URL(`../src/content/${f}.txt`, import.meta.url), 'utf8')
const items = [...parseItems(rd('reading')), ...parseItems(rd('listening'))]
const sent = parseSentences(rd('sentences')), wr = parseWriting(rd('writing')), sp = parseSpeaking(rd('speaking'))
const { words } = parseVocab(rd('vocab')), lessons = [...parseLessons(rd('lessons0')), ...parseLessons(rd('lessons1')), ...parseLessons(rd('lessons2')), ...parseLessons(rd('lessons3'))]
addItemNotes(items, rd('deep-items')); addLessonNotes(lessons, rd('deep-lessons'))
const radio = parseRadio(rd('radio')), pairs = parsePairs(rd('games')), verbs = parseVerbs(rd('verbs'))
const bad: string[] = []
const need = (ok: unknown, m: string) => { if (!ok) bad.push(m) }

const ids = new Set<string>()
for (const x of [...items, ...sent, ...wr, ...sp, ...words, ...lessons]) { need(!ids.has(x.id), `id repetido ${x.id}`); ids.add(x.id) }
const probes = parsePlacement(rd('placement'))
for (const l of lessons.filter(l => l.track === 'base' || l.track === 'gramatica')) need(probes.filter(p => p.lesson === l.id).length === 1, `sin pregunta de colocación: ${l.id}`)
for (const p of probes) need(p.q.opts.length === 4 && lessons.some(l => l.id === p.lesson), `colocación ${p.lesson}`)
for (const q of [...items, ...lessons].flatMap(i => i.qs)) {
  need(q.notes?.length === 3 && q.notes.every(Boolean), `faltan notas ${q.id}`)
  need(q.opts.length === 4 && new Set(q.opts).size === 4, `opciones ${q.id} ${q.stem}`); need(q.why, `sin explicación ${q.id}`)
}
for (const q of [...lessons.flatMap(l => l.qs.map(q => q.twin!)), ...radio.flatMap(e => e.scenes).flatMap(x => x.qs)]) need(q?.why && q.opts.length === 4 && new Set(q.opts).size === 4, `pregunta incompleta ${q?.id} ${q?.stem}`)
for (const e of radio) for (const x of e.scenes) { need(x.qs.length, `escena sin pregunta ${x.id}`); for (const q of x.qs) need(q.notes?.length === 3, `radionovela sin notas ${q.id}`) }
for (const h of parseHunt(rd('hunt'))) need(/\*.+\*/.test(h.bad) && h.good && h.why, `presa ${h.bad}`)
for (const v of verbs) need(v.base && v.past && v.part && v.es, `verbo ${v.base}`)
for (const g of pairs) for (const p of g.pairs) need(p.every(x => x.text && x.es), `par ${g.id}`)
const want: Record<string, number> = { acad: 5, conv: 2, ann: 2, talk: 4, lcr: 1, cw: 0 }
for (const i of items) {
  if (i.kind in want) need(i.qs.length === want[i.kind], `${i.kind} ${i.title}: ${i.qs.length} preguntas`)
  if (i.kind === 'cw') { const n = cloze(i.body).filter(t => 'missing' in t).length; need(n === 10, `cw ${i.title}: ${n} huecos`) }
}
for (const w of words) need(/\*.+\*/.test(w.ex), `ejemplo sin marca ${w.w}`)
for (const s of sent) need(!s.chunks.includes(s.extra), `pieza repetida: ${s.prompt}`)
for (const w of wr) need(w.model && (w.kind === 'email' ? w.points.length === 3 : w.posts.length === 2), `writing ${w.title}`)
for (const s of sp) need(s.lines.length === (s.kind === 'rep' ? 7 : 4), `speaking ${s.title}`)

const F = ['af_heart', 'af_bella', 'bf_emma', 'af_sarah'], M = ['am_michael', 'am_fenrir', 'bm_george', 'am_puck']
const pick = (a: string[], id: string) => a[parseInt(hash(id), 36) % a.length]
type Seg = { v: string; t: string; s: number }
const out: { f: string; segs: Seg[] }[] = []
for (const i of items) {
  const s = [0, 0.92, 0.98, 1.03, 1.08][i.level]
  if (i.kind === 'lcr') out.push({ f: i.id, segs: [{ v: pick([...F, ...M], i.id), t: i.body, s }] })
  if (i.kind === 'ann' || i.kind === 'talk') out.push({ f: i.id, segs: [{ v: pick([...F, ...M], i.id), t: i.body.replace(/^N: /, ''), s }] })
  if (i.kind === 'conv') out.push({ f: i.id, segs: i.body.split('\n').map(l => ({ v: pick(l[0] === 'W' ? F : M, i.id), t: l.slice(3), s })) })
}
for (const s of sp) for (const l of s.lines) out.push({ f: l.id.replace('.', '-'), segs: [{ v: pick([...F, ...M], s.id), t: l.text, s: s.level >= 3 ? 1 + (s.level - 3) * 0.05 : 0.93 }] })
for (const w of words) out.push({ f: w.id, segs: [{ v: pick([F[0], M[0]], w.id), t: w.w, s: 0.85 }, { v: pick([F[0], M[0]], w.id), t: w.ex.replaceAll('*', ''), s: 0.92 }] })
const CAST: Record<string, string> = { N: 'bf_emma', R: 'af_heart', W: 'am_michael', C: 'bf_isabella', P: 'af_bella', V: 'am_puck' }
for (const e of radio) for (const x of e.scenes) out.push({ f: x.id, segs: x.lines.map(l => ({ v: CAST[l.who], t: l.text, s: [0, 0.88, 0.94, 1, 1.05][e.level] })) })
const said = new Set<string>()
for (const x of pairs.flatMap(g => g.pairs).flat()) if (!said.has(x.id)) { said.add(x.id); out.push({ f: x.id, segs: [{ v: pick([F[0], M[0]], x.id), t: / /.test(x.text) ? x.text : `The word is ${x.text}.`, s: 0.92 }] }) }
writeFileSync(new URL('./audio-manifest.json', import.meta.url), JSON.stringify(out, null, 1))

const n = (k: string) => items.filter(i => i.kind === k).length
console.log({ cw: n('cw'), daily: n('daily'), acad: n('acad'), lcr: n('lcr'), conv: n('conv'), ann: n('ann'), talk: n('talk'), sent: sent.length, writing: wr.length, speaking: sp.length, words: words.length, lessons: lessons.length, episodios: radio.length, pares: said.size, verbos: verbs.length, audio: out.length, preguntas: items.flatMap(i => i.qs).length + lessons.flatMap(l => l.qs).length })
if (bad.length) { console.error(bad.join('\n')); process.exit(1) }
