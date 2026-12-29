interface Rec extends EventTarget { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; abort(): void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null }
const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }
const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition
export const canRecognize = !!SR
const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent))

export interface Take { url?: string; text?: string; error?: string }
/** Graba y transcribe a la vez. En móviles el micrófono no se puede compartir, así que `prefer` decide. */
export async function listen(prefer: 'text' | 'audio'): Promise<{ stop: () => Promise<Take> }> {
  const wantText = canRecognize && (!mobile || prefer === 'text')
  const wantAudio = !!navigator.mediaDevices && typeof MediaRecorder !== 'undefined' && (!mobile || !wantText)
  let rec: MediaRecorder | null = null, stream: MediaStream | null = null, sr: Rec | null = null
  let text = '', error = ''
  const parts: Blob[] = []
  if (wantAudio) {
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); rec = new MediaRecorder(stream); rec.ondataavailable = e => parts.push(e.data); rec.start() }
    catch { error = 'mic' }
  }
  if (wantText && SR && error !== 'mic') {
    sr = new SR(); sr.lang = 'en-US'; sr.continuous = true; sr.interimResults = true
    sr.onresult = e => { text = Array.from(e.results).map(r => r[0].transcript).join(' ') }
    sr.onerror = e => { if (e.error === 'not-allowed' && !rec) error = 'mic' }
    try { sr.start() } catch { sr = null }
  }
  return {
    stop: async () => {
      if (sr) { const s = sr; await new Promise<void>(res => { s.onend = () => res(); setTimeout(res, 1500); try { s.stop() } catch { res() } }) }
      let url: string | undefined
      if (rec) { const r = rec; await new Promise<void>(res => { r.onstop = () => res(); r.stop() }); url = URL.createObjectURL(new Blob(parts, { type: r.mimeType })) }
      stream?.getTracks().forEach(t => t.stop())
      return { url, text: text || undefined, error: error || undefined }
    },
  }
}

const NUM: Record<string, string> = { '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine', '10': 'ten', '2nd': 'second', '1000': 'thousands' }
export const norm = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).map(x => NUM[x] ?? x)
/** Compara lo dicho con el modelo (subsecuencia común más larga) y lo lleva a la escala 0-5. */
export function compare(target: string, said: string) {
  const a = norm(target), b = norm(said)
  const T = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) T[i][j] = a[i] === b[j] ? 1 + T[i + 1][j + 1] : Math.max(T[i + 1][j], T[i][j + 1])
  const hit = a.map(() => false)
  for (let i = 0, j = 0; i < a.length && j < b.length;) { if (a[i] === b[j]) { hit[i] = true; i++; j++ } else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++ }
  const r = hit.filter(Boolean).length / a.length
  return { words: target.split(/\s+/), hit, ratio: r, score: r >= 0.99 ? 5 : r >= 0.85 ? 4 : r >= 0.6 ? 3 : r >= 0.3 ? 2 : r > 0 ? 1 : 0 }
}
