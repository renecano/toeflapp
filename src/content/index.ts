import reading from './reading.txt?raw'
import listening from './listening.txt?raw'
import sentences from './sentences.txt?raw'
import writing from './writing.txt?raw'
import speaking from './speaking.txt?raw'
import vocab from './vocab.txt?raw'
import placement from './placement.txt?raw'
import lessons0 from './lessons0.txt?raw'
import lessons3 from './lessons3.txt?raw'
import lessons1 from './lessons1.txt?raw'
import lessons2 from './lessons2.txt?raw'
import deepLessons from './deep-lessons.txt?raw'
import deepItems from './deep-items.txt?raw'
import radio from './radio.txt?raw'
import games from './games.txt?raw'
import hunt from './hunt.txt?raw'
import verbs from './verbs.txt?raw'
import { addItemNotes, addLessonNotes, parseHunt, parseItems, parsePairs, parseRadio, parseVerbs, parseLessons, parsePlacement, parseSentences, parseSpeaking, parseVocab, parseWriting } from './parse'
import type { Item, Kind, Section } from './parse'

export const ITEMS: Item[] = [...parseItems(reading), ...parseItems(listening)]
export const SENTENCES = parseSentences(sentences)
export const WRITING = parseWriting(writing)
export const SPEAKING = parseSpeaking(speaking)
export const { themes: THEMES, words: WORDS } = parseVocab(vocab)
export const LESSONS = [...parseLessons(lessons0), ...parseLessons(lessons1), ...parseLessons(lessons2), ...parseLessons(lessons3)]
export const PROBES = parsePlacement(placement)
addItemNotes(ITEMS, deepItems)
addLessonNotes(LESSONS, deepLessons)
export const EPISODES = parseRadio(radio)
export const PAIRS = parsePairs(games)
export const HUNT = parseHunt(hunt)
export const VERBS = parseVerbs(verbs)
export const itemById = new Map(ITEMS.map(i => [i.id, i]))
export const wordById = new Map(WORDS.map(w => [w.id, w]))

export interface TaskInfo { kind: Kind; section: Section; en: string; es: string; exam: string; secs: number }
/** secs: tiempo orientativo por reactivo, repartido a partir del tiempo de sección que publica ETS. */
export const TASKS: TaskInfo[] = [
  { kind: 'cw', section: 'reading', en: 'Complete the Words', es: 'Completa las letras que faltan en un párrafo', exam: '30 huecos', secs: 150 },
  { kind: 'daily', section: 'reading', en: 'Read in Daily Life', es: 'Avisos, correos, menús y mensajes', exam: '5 a 15 preguntas', secs: 40 },
  { kind: 'acad', section: 'reading', en: 'Read an Academic Passage', es: 'Un texto de unas 200 palabras y cinco preguntas', exam: '5 a 15 preguntas', secs: 60 },
  { kind: 'lcr', section: 'listening', en: 'Listen and Choose a Response', es: 'Oyes una frase y eliges la réplica natural', exam: '15 a 19 preguntas', secs: 20 },
  { kind: 'conv', section: 'listening', en: 'Listen to a Conversation', es: 'Dos personas, una situación y dos preguntas', exam: '10 preguntas', secs: 25 },
  { kind: 'ann', section: 'listening', en: 'Listen to an Announcement', es: 'Avisos de clase y de campus', exam: '6 a 10 preguntas', secs: 25 },
  { kind: 'talk', section: 'listening', en: 'Listen to an Academic Talk', es: 'Una charla breve y cuatro preguntas', exam: '8 a 16 preguntas', secs: 30 },
  { kind: 'sentence', section: 'writing', en: 'Build a Sentence', es: 'Ordena las piezas para contestar', exam: '10 oraciones', secs: 35 },
  { kind: 'email', section: 'writing', en: 'Write an Email', es: 'Un correo con tres puntos que cubrir', exam: '1 correo, 7 min', secs: 420 },
  { kind: 'disc', section: 'writing', en: 'Write for an Academic Discussion', es: 'Tu opinión en un foro de clase', exam: '1 texto, 10 min', secs: 600 },
  { kind: 'rep', section: 'speaking', en: 'Listen and Repeat', es: 'Siete oraciones, cada vez más largas', exam: '7 oraciones', secs: 10 },
  { kind: 'int', section: 'speaking', en: 'Take an Interview', es: 'Cuatro preguntas, 45 segundos cada una', exam: '4 preguntas', secs: 45 },
]
export const taskOf = (k: Kind) => TASKS.find(t => t.kind === k)!
export const SECTION_ES: Record<Section, string> = { reading: 'Reading', listening: 'Listening', writing: 'Writing', speaking: 'Speaking' }
export const SECTIONS: Section[] = ['reading', 'listening', 'writing', 'speaking']
