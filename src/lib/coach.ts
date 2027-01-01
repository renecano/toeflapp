import type { Block, Kind, Lesson, Question } from '../content/parse'

/** Cómo se ataca cada tipo de pregunta. Se decide por la forma del enunciado. */
export interface Way { name: string; hint: string; how: string[] }
const W: Record<string, Way> = {
  vocab: { name: 'Significado en contexto', hint: 'Pon cada opción en lugar de la palabra y lee la frase completa. Solo una conserva el sentido.', how: ['Tapa la palabra y piensa qué pondrías tú en ese hueco.', 'Cambia la palabra por cada opción y lee la frase entera, con la de antes y la de después.', 'Desconfía del significado más conocido: el examen suele usar el segundo.'] },
  main: { name: 'Idea principal', hint: 'Busca la opción que cubra todos los párrafos. Las demás suelen ser ciertas, pero chicas.', how: ['Resume cada párrafo en tres palabras.', 'Descarta las opciones que solo hablan de un párrafo: son detalles.', 'Descarta también las que prometen más de lo que el texto trata.'] },
  infer: { name: 'Inferencia', hint: 'La respuesta no está escrita, pero sí hay una frase que la sostiene. ¿Cuál es?', how: ['Busca la frase que obliga a pensar eso. Si no la puedes señalar con el dedo, no es la respuesta.', 'Da un solo paso. Si necesitas dos suposiciones, te fuiste lejos.', 'Lo que es cierto en la vida real no cuenta si el texto no lo apoya.'] },
  purpose: { name: 'Para qué lo menciona', hint: 'No preguntan qué dice el ejemplo, sino qué idea apoya. Lee la frase de antes.', how: ['Ubica el ejemplo y lee la frase anterior y la siguiente: ahí está la idea que apoya.', 'Empieza tu respuesta con "para": para mostrar, para contrastar, para matizar.', 'Descarta las opciones que solo repiten palabras del ejemplo.'] },
  tone: { name: 'Actitud', hint: 'Fíjate en los adjetivos, en los "but" y en lo que dice justo después.', how: ['Subraya las palabras que juzgan: simply, awful, tempting, hardly.', 'Un "but", "yet" o "even so" marca el cambio. La opinión va después.', 'Evita los extremos: casi nadie está furioso ni encantado en el TOEFL.'] },
  lcr: { name: 'Elegir una réplica', hint: 'Ignora las palabras que se repiten. ¿Qué quiere la persona: un dato, un favor, desahogarse?', how: ['Atrapa la primera palabra: Where, When, Who y Why piden cosas distintas.', 'Piensa qué quiere la persona: pedir, ofrecer, quejarse, confirmar.', 'Desconfía de la opción que repite una palabra que oíste. Suele ser la trampa.', 'La buena puede no contestar directo: "I\'m not sure it\'s even open".'] },
  detail: { name: 'Detalle', hint: 'Vuelve al lugar exacto. La correcta dice lo mismo con otras palabras.', how: ['Ubica la palabra clave de la pregunta en el texto.', 'Lee esa frase completa y dila con otras palabras.', 'La correcta es esa paráfrasis. Las falsas repiten palabras del texto, pero cambian quién, cuándo o cuánto.'] },
  rule: { name: 'Gramática', hint: 'Busca quién hace la acción y cuándo pasa. Con eso caen al menos dos opciones.', how: ['Encuentra el sujeto y cámbialo por he, she, it, they.', 'Busca la pista de tiempo o de estructura alrededor del hueco.', 'Di la frase completa con tu opción antes de elegirla.'] },
}
export function wayOf(q: Question, kind?: Kind): Way {
  const s = q.stem
  if (kind === 'lcr') return W.lcr
  if (!kind) return W.rule
  if (/closest in meaning|mean (by|when|here|in)|does "?.* mean|does the phrase|does ".*" (refer|suggest)/i.test(s)) return W.vocab
  if (/attitude|opinion|react|think of/i.test(s)) return W.tone
  if (/^Why (does|did) the (author|speaker|professor|man|woman).*(mention|introduce|ask|say|point|compare|discuss|describe)|function of|^Why are .* mentioned/i.test(s)) return W.purpose
  if (/main (idea|point|topic|argument|purpose)|mainly about|question does the speaker/i.test(s)) return W.main
  if (/infer|impl(y|ies|ied)|suggest|probably|most likely/i.test(s)) return W.infer
  return W.detail
}

/** Las oraciones del texto donde están las citas de la explicación, partidas para resaltarlas. */
export function evidence(why: string, body: string): { pre: string; hit: string; post: string }[] {
  const flat = body.replace(/^[NWM]: /gm, ''), low = flat.toLowerCase(), out: { pre: string; hit: string; post: string }[] = [], used = new Set<number>()
  for (const m of why.matchAll(/"([^"]+)"/g)) for (const part of m[1].split(/\.\.\./)) {
    const t = part.trim().replace(/[.,;:?!]$/, '')
    if (t.split(' ').length < 2 && t.length < 6) continue
    const i = low.indexOf(t.toLowerCase())
    if (i < 0) continue
    const before = Math.max(flat.lastIndexOf('. ', i) + 2 * +(flat.lastIndexOf('. ', i) >= 0), flat.lastIndexOf('\n', i) + 1, flat.lastIndexOf('? ', i) + 2 * +(flat.lastIndexOf('? ', i) >= 0), 0)
    if (used.has(before)) continue
    used.add(before)
    const tail = /[.?!](\s|$)|\n/.exec(flat.slice(i + t.length)), end = tail ? i + t.length + tail.index + 1 : flat.length
    out.push({ pre: flat.slice(before, i), hit: flat.slice(i, i + t.length), post: flat.slice(i + t.length, end).trimEnd() })
  }
  return out.slice(0, 3)
}

const STOP = new Set('the and for with que con los las del una por para como este esta pero más cuando hay its has are was you your his her not aquí frase verbo inglés español'.split(' '))
const bag = (x: string) => new Set(x.toLowerCase().match(/[a-záéíóúñ']{3,}/g)?.filter(w => !STOP.has(w)) ?? [])
/** El apartado de la lección que más palabras comparte con la pregunta y su explicación. */
export function ruleFor(q: Question, l: Lesson): Block[] {
  const parts: Block[][] = []
  for (const b of l.blocks) if (b.t === 'h' || !parts.length) parts.push([b]); else parts[parts.length - 1].push(b)
  const strong = bag(`${q.stem} ${q.opts.join(' ')}`), soft = bag(`${q.why} ${(q.notes ?? []).join(' ')}`)
  const val = (p: Block[]) => { const w = bag(p.map(b => b.t === 'ex' ? `${b.en} ${b.es}` : b.t === 'fix' ? `${b.bad} ${b.good}` : b.x).join(' ')); let n = 0; for (const x of w) n += (strong.has(x) ? 1 : 0) + (soft.has(x) ? 1.5 : 0); return n / Math.sqrt(w.size + 12) }
  return parts.sort((a, b) => val(b) - val(a))[0] ?? []
}
