# Onda Corta

Web app to prepare for the TOEFL iBT (format in force since January 2026), with explanations in Spanish. **Try it: [onda-corta-toefl.vercel.app](https://onda-corta-toefl.vercel.app)**

- **Adaptive placement test** that decides where you start and skips what you already know.
- **Daily plan** based on your level, goal, exam date and available minutes.
- **46 lessons**, from the verb *to be* up to C2: grammar with the typical mistakes of Spanish speakers, strategy for each task, and pronunciation.
- **All 12 exam tasks**, with feedback and explanations.
- **352 words** with spaced repetition and audio.
- **Learning from mistakes**: the first miss gives a hint and another try; the second opens a full explanation (why each option fails, where the evidence is in the text, the rule, and how to solve that type). Missed questions come back in the same session until you get them right the first time.
- **Games**: Caza la interferencia, Oído fino, Dictado, Pares sueltos and irregular verbs, with records, daily missions and watts.
- **La señal de las 3:07**: a radio drama in English, six episodes with audio, from easy to very advanced.
- **Interferences**: each missed question returns until you get it right twice.
- **Mock exams**: full (50, 47, 12 and 11 questions, with adaptive modules), short or by section.
- **QSL cards** earned through consistency, which teach expressions from different countries.

Progress is stored in `localStorage`; there are no accounts. The only server code is `api/review.ts` (AI feedback on writing) and `api/explain.ts` (explains a question another way). Progress can be exported and imported in Settings.

## Development

```sh
npm install
npm run dev
npm run check   # validates the content, compiles and builds
```

## Content

The whole syllabus is in `src/content/*.txt`, in a plain text format read by `parse.ts`. The first option (`+`) is the correct one; the app shuffles the order. Notes for each wrong option and the twin questions are in `deep-lessons.txt` and `deep-items.txt`; `npm run content` warns if any is missing.

If you change a text that has audio, generate it again (it only creates the missing files):

```sh
npm run content
pip install kokoro-onnx soundfile   # and download kokoro-v1.0.onnx and voices-v1.0.bin
python scripts/audio.py <models-folder>
```

Voices are from [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). Typefaces: Archivo and Literata (OFL).

## Limits

- The level and mock exam results are the app's estimates, not ETS scores.
- Speech transcription depends on the browser (Chrome, Edge and Safari). Without it, you record yourself, listen back and grade yourself with the rubric.
- Instant writing feedback uses rules: it catches typical mistakes, not all of them. AI feedback is optional and can also be wrong.

## AI feedback

`api/review.ts` and `api/explain.ts` call Vercel AI Gateway with the project's OIDC token, with no stored keys. They use models from the free plan (5 USD of credit per month). If the credit runs out, the app keeps working without that feedback. **If credit is ever purchased, spending no longer has that cap**: set a budget in AI Gateway first, because the app is public. Per-person limits live in memory and only slow down casual abuse.

TOEFL and TOEFL iBT are registered trademarks of ETS. This project is not affiliated with ETS.
