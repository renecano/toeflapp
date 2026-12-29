/** Revisión automática de textos: cuenta, y busca errores típicos de quien piensa en español. No sustituye a un evaluador. */
const RULES: [RegExp, string][] = [
  [/\b(I am|I'm) agree\b/i, '"Agree" ya es un verbo: I agree.'],
  [/\bpeople (is|was|has|thinks|needs|wants)\b/i, '"People" es plural: people are / were / have / think.'],
  [/\bdepends? (of|from)\b/i, 'Depend va con "on": it depends on.'],
  [/\bdiscuss(ed|ing)? about\b/i, 'Discuss no lleva preposición: discuss the plan.'],
  [/(^|[.!?]\s+|\bbecause |\bthink )is (important|necessary|difficult|possible|easy|better|good|hard|true)\b/i, 'Falta el sujeto: it is important, it is necessary...'],
  [/\bexplain(ed|s)? (me|us|you|him|her|them)\b/i, 'Explain something to someone: explain it to me.'],
  [/\bsaid (me|us|him|her|them)\b/i, 'Con persona se usa tell: told me.'],
  [/\bwants? that\b/i, 'Want + persona + to: I want you to come.'],
  [/\b(can|could|should|must|will|would|may|might) to\b/i, 'Después de un modal el verbo va sin "to".'],
  [/\b(didn't|did not|don't|doesn't) (went|saw|had|was|came|took|made|got|did|said|(?!need|feed|succeed|proceed|exceed|bleed|speed|breed)\w+ed)\b/i, 'Tras didn\'t o don\'t, verbo en forma base: didn\'t go.'],
  [/\bmore (easier|better|bigger|faster|cheaper|harder|worse|healthier|happier|smaller|older)\b/i, 'No combines "more" con -er: easier, better.'],
  [/\b(informations|advices|homeworks|equipments|furnitures|knowledges|researches)\b/i, 'Ese sustantivo es incontable: sin -s.'],
  [/\bfor to\b/i, 'La finalidad se expresa solo con "to": to learn, no "for to learn".'],
  [/\b(make|ask) (a )?questions? (to|me)\b|\bmake a question\b/i, 'Se dice ask a question.'],
  [/\b(take|took|taking) a decision\b/i, 'En inglés americano: make a decision.'],
  [/\b(do|did|doing) a mistake/i, 'Se dice make a mistake.'],
  [/\bif (I|you|he|she|it|we|they|people|someone) (would|will)\b/i, 'Tras "if" no van will ni would: if I had, if it rains.'],
  [/\b(differents|others people|anothers|olds|news ideas)\b/i, 'Los adjetivos no tienen plural: different ideas, other people.'],
  [/\bassist(ed)? to\b/i, 'Asistir a = attend: attend the class.'],
  [/(?<!\b(?:do|does|did|will|would|can|could|should|must|may|might|let|lets|make|makes|made|help|helps|and|has|have|is|was) )\b(everyone|everybody|nobody|someone|he|she|it) (have|do|are|need|want|think|don't)\b/i, 'Tercera persona singular: has, does, is, needs, doesn\'t.'],
  [/\blook(ing)? forward to (hear|see|meet|work|receive)\b/i, 'Look forward to + -ing: hearing, seeing.'],
  [/\bsince (one|two|three|four|five|six|ten|\d+) (years?|months?|weeks?|days?)\b/i, 'Con duración se usa "for": for two years.'],
  [/\bthe (life|nature|society) (is|needs|has)\b/i, 'En generalizaciones no va "the": life is, society needs.'],
  [/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|april|june|july|august|september|october|november|december|spanish|english|mexican|american)\b/, 'Días, meses, idiomas y nacionalidades llevan mayúscula.'],
  [/(^|\s)i(\s|'m|'ve|'d|'ll)/, 'El pronombre "I" siempre va en mayúscula.'],
  [/\b(a) (hour|important|example|idea|opportunity|easy|interesting|old|other)\b/, 'Ante sonido vocálico se usa "an".'],
  [/\balthough\b[^.!?]{3,80},\s*but\b/i, 'Although y but no van juntos: elige uno.'],
]
const LINK = ['however', 'although', 'because', 'therefore', 'for example', 'for instance', 'instead', 'while', 'whereas', 'even though', 'in addition', 'as a result', 'on the other hand', 'despite', 'unless', 'since', 'so that', 'that said', 'nevertheless', 'moreover', 'in my opinion', 'unfortunately', 'if']

export interface Report { words: number; sentences: number; avg: number; links: string[]; hits: { found: string; tip: string }[]; score: number }
export function review(text: string, kind: 'email' | 'disc'): Report {
  const words = (text.match(/[A-Za-z0-9'’-]+/g) ?? []).length
  const sentences = Math.max(words ? 1 : 0, (text.match(/[.!?]+(\s|$)/g) ?? []).length)
  const low = ` ${text.toLowerCase()} `
  const links = LINK.filter(l => new RegExp(`\\b${l}\\b`).test(low))
  const hits = RULES.flatMap(([r, tip]) => { const m = r.exec(text); return m ? [{ found: m[0].replace(/^[.!?\s]+/, '').trim(), tip }] : [] })
  const goal = kind === 'email' ? 90 : 100
  let score = words < 15 ? (words ? 1 : 0) : words < goal * 0.45 ? 2 : words < goal * 0.8 ? 3 : 4
  if (score === 4 && links.length >= 3 && !hits.length) score = 5
  if (links.length < 2 && score > 3) score = 3
  if (hits.length / Math.max(1, words / 100) > 3) score = Math.max(1, score - 1)
  return { words, sentences, avg: sentences ? Math.round(words / sentences) : 0, links, hits, score }
}
export const RUBRIC: Record<'email' | 'disc' | 'int' | 'rep', string[]> = {
  email: ['En blanco, en otro idioma o sin relación.', 'Frases sueltas; cuesta entender el propósito.', 'Cubre poco de lo pedido o los errores estorban.', 'Cumple en parte: pocos detalles o tono desigual.', 'Cubre los tres puntos, tono adecuado, errores menores.', 'Detalles concretos, sintaxis variada, tono natural, casi sin errores.'],
  disc: ['En blanco, en otro idioma o sin relación.', 'Ideas inconexas; lenguaje muy limitado.', 'Intenta opinar, pero apenas desarrolla o no se entiende bien.', 'Opinión clara con desarrollo corto o genérico.', 'Buena aportación, explicada y con ejemplo; errores menores.', 'Idea propia bien desarrollada, vocabulario preciso, casi sin errores.'],
  int: ['No contesté.', 'Palabras aisladas.', 'Contesté algo, con muchas pausas.', 'Se entiende, pero corto o con ideas repetidas.', 'Contesté bien, con detalles y pocas pausas.', 'Fluido, con ejemplos, ritmo natural y gramática variada.'],
  rep: ['No dije nada.', 'Una o dos palabras.', 'Perdí buena parte.', 'Dije casi todo, pero cambió el sentido.', 'Cambié alguna palabra menor.', 'Exacta y clara.'],
}
