/** Lectores de los archivos .txt de contenido. Sin dependencias: los usan la app y los scripts. */

export type Section = 'reading' | 'listening' | 'writing' | 'speaking'
export type Kind =
  | 'cw' | 'daily' | 'acad'
  | 'lcr' | 'conv' | 'ann' | 'talk'
  | 'sentence' | 'email' | 'disc'
  | 'rep' | 'int'

/** opts[0] es siempre la correcta; la interfaz las baraja. */
export interface Question { id: string; stem: string; opts: string[]; why: string }
export interface Item {
  id: string; kind: Kind; level: 1 | 2 | 3 | 4; title: string; genre?: string
  body: string; qs: Question[]
}
export interface Sentence {
  id: string; level: 1 | 2 | 3 | 4; prompt: string; chunks: string[]; end: string
  extra: string; note: string; alts: string[]
}
export interface WritingTask {
  id: string; kind: 'email' | 'disc'; level: 1 | 2 | 3 | 4; title: string; prof?: string
  prompt: string; points: string[]; posts: { name: string; text: string }[]; model: string
}
export interface SpeakingSet {
  id: string; kind: 'rep' | 'int'; level: 1 | 2 | 3 | 4; title: string; intro: string
  lines: { id: string; text: string; model?: string }[]
}
export interface Word { id: string; w: string; pos: string; es: string; def: string; ex: string; answer: string; theme: string }
export interface Theme { id: string; title: string }
export type Block =
  | { t: 'h'; x: string } | { t: 'p'; x: string }
  | { t: 'ex'; en: string; es: string }
  | { t: 'fix'; bad: string; good: string }
export interface Lesson {
  id: string; track: 'base' | 'altura' | 'gramatica' | 'reading' | 'listening' | 'writing' | 'speaking' | 'estrategia'
  title: string; level: number; mins: number; lead: string; blocks: Block[]; qs: Question[]
}

export function hash(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  return (h >>> 0).toString(36)
}
const lv = (s: string) => Number(s) as 1 | 2 | 3 | 4
const blocksOf = (raw: string, mark: string) =>
  raw.split(new RegExp(`^(?=${mark} ?)`, 'm')).map(b => b.trim()).filter(b => b.startsWith(mark))

export function parseItems(raw: string): Item[] {
  return blocksOf(raw, '@').map(b => {
    const [head, ...lines] = b.split('\n')
    const [first, ...rest] = head.slice(1).split('|').map(s => s.trim())
    const [kind, level] = first.split(' ')
    const title = rest[rest.length - 1] ?? ''
    const genre = rest.length > 1 ? rest[0] : undefined
    const body: string[] = []
    const qs: Question[] = []
    let q: Question | null = null
    if (kind === 'lcr') { q = { id: '', stem: '', opts: [], why: '' }; qs.push(q) }
    for (const l of lines) {
      if (l.startsWith('Q ')) { q = { id: '', stem: l.slice(2), opts: [], why: '' }; qs.push(q) }
      else if (q && l.startsWith('+ ')) q.opts.unshift(l.slice(2))
      else if (q && l.startsWith('- ')) q.opts.push(l.slice(2))
      else if (q && l.startsWith('! ')) q.why = l.slice(2)
      else body.push(l)
    }
    const text = body.join('\n').trim()
    const id = `${kind}-${hash(text)}`
    qs.forEach((x, i) => { x.id = `${id}.${i}` })
    return { id, kind: kind as Kind, level: lv(level), title, genre, body: text, qs }
  })
}

export function parseSentences(raw: string): Sentence[] {
  return raw.split('\n').filter(l => l && !l.startsWith('#')).map(l => {
    const [level, prompt, pieces, extra, note, alt] = l.split('|').map(s => s.trim())
    const parts = pieces.split('/').map(s => s.trim()).filter(Boolean)
    const chunks: string[] = []
    let end = '.'
    for (const p of parts) {
      if (p === ',') chunks[chunks.length - 1] += ','
      else if (p === '.' || p === '?') end = p
      else chunks.push(p)
    }
    return { id: `bs-${hash(prompt + pieces)}`, level: lv(level), prompt, chunks, end, extra: extra ?? '', note: note ?? '', alts: alt ? [alt] : [] }
  })
}

export function parseWriting(raw: string): WritingTask[] {
  return blocksOf(raw, '@').map(b => {
    const [task, model = ''] = b.split(/^= /m)
    const [head, ...lines] = task.trim().split('\n')
    const [first, title, prof] = head.slice(1).split('|').map(s => s.trim())
    const [kind, level] = first.split(' ')
    const prompt: string[] = [], points: string[] = [], posts: { name: string; text: string }[] = []
    for (const l of lines) {
      if (l.startsWith('* ')) points.push(l.slice(2))
      else if (l.startsWith('- ')) { const i = l.indexOf(':'); posts.push({ name: l.slice(2, i), text: l.slice(i + 1).trim() }) }
      else prompt.push(l)
    }
    return { id: `${kind}-${hash(title)}`, kind: kind as 'email' | 'disc', level: lv(level), title, prof, prompt: prompt.join('\n'), points, posts, model: model.trim() }
  })
}

export function parseSpeaking(raw: string): SpeakingSet[] {
  return blocksOf(raw, '@').map(b => {
    const [head, ...lines] = b.split('\n')
    const [first, title] = head.slice(1).split('|').map(s => s.trim())
    const [kind, level] = first.split(' ')
    const id = `${kind}-${hash(title)}`
    const set: SpeakingSet = { id, kind: kind as 'rep' | 'int', level: lv(level), title, intro: '', lines: [] }
    for (const l of lines.filter(Boolean)) {
      if (kind === 'rep') set.lines.push({ id: `${id}.${set.lines.length}`, text: l })
      else if (l.startsWith('Q ')) set.lines.push({ id: `${id}.${set.lines.length}`, text: l.slice(2) })
      else if (l.startsWith('= ')) set.lines[set.lines.length - 1].model = l.slice(2)
      else set.intro = l
    }
    return set
  })
}

export function parseVocab(raw: string): { themes: Theme[]; words: Word[] } {
  const themes: Theme[] = [], words: Word[] = []
  for (const l of raw.split('\n').filter(Boolean)) {
    const f = l.split('|').map(s => s.trim())
    if (l.startsWith('@')) { themes.push({ id: f[0].slice(1).trim(), title: f[1] }); continue }
    const [w, pos, es, def, ex] = f
    words.push({ id: `w-${hash(w)}`, w, pos, es, def, ex, answer: /\*(.+?)\*/.exec(ex)?.[1] ?? w, theme: themes[themes.length - 1].id })
  }
  return { themes, words }
}

export function parseLessons(raw: string): Lesson[] {
  return raw.split(/^(?=# )/m).map(b => b.trim()).filter(b => b.startsWith('# ')).map(b => {
    const [head, lead, ...lines] = b.split('\n')
    const [id, track, title, level, mins] = head.slice(2).split('|').map(s => s.trim())
    const blocks: Block[] = [], qs: Question[] = []
    for (const l of lines.filter(Boolean)) {
      const x = l.slice(2).trim()
      if (l.startsWith('## ')) blocks.push({ t: 'h', x: l.slice(3) })
      else if (l.startsWith('> ')) { const i = x.indexOf(' = '); blocks.push({ t: 'ex', en: i < 0 ? x : x.slice(0, i), es: i < 0 ? '' : x.slice(i + 3) }) }
      else if (l.startsWith('x ')) { const [bad, good] = x.split(' -> '); blocks.push({ t: 'fix', bad, good }) }
      else if (l.startsWith('? ')) {
        const [main, why] = x.split(' :: ')
        const [stem, ...opts] = main.split(' | ').map(s => s.trim())
        qs.push({ id: `l-${id}.${qs.length}`, stem, opts, why })
      } else blocks.push({ t: 'p', x: l })
    }
    return { id, track: track as Lesson['track'], title, level: Number(level), mins: Number(mins), lead, blocks, qs }
  })
}

/** Complete the Words: a partir de la segunda oración, recorta la segunda mitad de una palabra sí y otra no. */
export type Tok = { text: string } | { shown: string; missing: string; post: string; n: number }
export function cloze(body: string, blanks = 10): Tok[] {
  const cut = body.search(/[.!?] /) + 2
  const out: Tok[] = [{ text: body.slice(0, cut) }]
  let n = 0, turn = false
  for (const raw of body.slice(cut).split(' ')) {
    const m = /^([A-Za-z]+)([^A-Za-z]*)$/.exec(raw)
    const usable = !!m && m[1].length > 1
    if (usable) turn = !turn
    if (usable && !turn && n < blanks) {
      const keep = Math.floor(m[1].length / 2)
      out.push({ shown: m[1].slice(0, keep), missing: m[1].slice(keep), post: m[2] + ' ', n: n++ })
    } else out.push({ text: raw + ' ' })
  }
  return out
}

export interface Probe { lesson: string; q: Question }
export const parsePlacement = (raw: string): Probe[] => raw.split('\n').filter(Boolean).map(l => {
  const [lesson, stem, ...opts] = l.split(' | ').map(s => s.trim())
  return { lesson, q: { id: `p-${lesson}`, stem, opts, why: '' } }
})
