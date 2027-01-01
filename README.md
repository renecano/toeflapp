# Onda Corta

App web para preparar el TOEFL iBT (formato vigente desde enero de 2026) con explicaciones en español.

- **Examen inicial** adaptativo que decide dónde empiezas y se salta lo que ya dominas.
- **Plan diario** según tu nivel, tu meta, la fecha del examen y los minutos que tienes.
- **46 lecciones**, desde el verbo *to be* hasta C2: gramática con los errores típicos del español, estrategia de cada tarea, pronunciación.
- **Las 12 tareas del examen**, con retroalimentación y explicación.
- **352 palabras** con repaso espaciado y audio.
- **Aprender del error**: el primer fallo da una pista y otro intento; el segundo abre una explicación completa (por qué falla cada opción, dónde está la prueba en el texto, la regla y cómo resolver ese tipo). Lo fallado vuelve en la misma sesión hasta que sale a la primera.
- **Juegos**: Caza la interferencia, Oído fino, Dictado, Pares sueltos y verbos irregulares, con récords, misiones diarias y watts.
- **La señal de las 3:07**: radionovela en inglés, seis episodios con audio, de fácil a muy avanzado.
- **Interferencias**: cada pregunta fallada vuelve hasta que la aciertas dos veces.
- **Simulacros** completos (50, 47, 12 y 11 preguntas, con módulos adaptativos), cortos o por sección.
- **Tarjetas QSL** que se ganan con constancia y enseñan expresiones de distintos países.

El progreso se guarda en `localStorage`; no hay cuentas. El único código de servidor son `api/review.ts` (corrección de textos con IA) y `api/explain.ts` (explicar una pregunta de otra forma). Se puede exportar e importar en Ajustes.

## Desarrollo

```sh
npm install
npm run dev
npm run check   # valida el contenido, compila y construye
```

## Contenido

Todo el temario está en `src/content/*.txt`, en un formato de texto simple que lee `parse.ts`. La primera opción (`+`) es la correcta; la app baraja el orden. Las notas de cada opción equivocada y las preguntas gemelas están en `deep-lessons.txt` y `deep-items.txt`; `npm run content` avisa si falta alguna.

Si cambias un texto con audio, vuelve a generarlo (solo crea los archivos que falten):

```sh
npm run content
pip install kokoro-onnx soundfile   # y descarga kokoro-v1.0.onnx y voices-v1.0.bin
python scripts/audio.py <carpeta-de-los-modelos>
```

Las voces son de [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). Tipografías: Archivo y Literata (OFL).

## Límites

- El nivel y los resultados de los simulacros son estimaciones de la app, no puntajes de ETS.
- La transcripción de voz depende del navegador (Chrome, Edge y Safari). Sin ella, te grabas, te escuchas y te calificas con la rúbrica.
- La revisión inmediata de textos usa reglas: detecta errores típicos, no todos. La corrección con IA es opcional y también puede equivocarse.

## Corrección con IA

`api/review.ts` y `api/explain.ts` llaman a Vercel AI Gateway con el token OIDC del proyecto, sin claves guardadas. Usan modelos del plan gratuito (5 USD de crédito al mes). Si el crédito se acaba, la app sigue funcionando sin esa corrección. **Si algún día se compra crédito, el gasto deja de tener ese tope**: antes hay que poner un presupuesto en AI Gateway, porque la app es pública. Los límites por persona viven en memoria y solo frenan el abuso casual.

TOEFL y TOEFL iBT son marcas registradas de ETS. Este proyecto no está afiliado a ETS.
