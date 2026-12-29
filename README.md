# Onda Corta

App web para preparar el TOEFL iBT (formato vigente desde enero de 2026) con explicaciones en español.

- **Examen inicial** adaptativo que decide dónde empiezas y se salta lo que ya dominas.
- **Plan diario** según tu nivel, tu meta, la fecha del examen y los minutos que tienes.
- **46 lecciones**, desde el verbo *to be* hasta C2: gramática con los errores típicos del español, estrategia de cada tarea, pronunciación.
- **Las 12 tareas del examen**, con retroalimentación y explicación.
- **352 palabras** con repaso espaciado y audio.
- **Interferencias**: cada pregunta fallada vuelve hasta que la aciertas dos veces.
- **Simulacros** completos (50, 47, 12 y 11 preguntas, con módulos adaptativos), cortos o por sección.
- **Tarjetas QSL** que se ganan con constancia y enseñan expresiones de distintos países.

El progreso se guarda en `localStorage`; no hay servidor ni cuentas. Se puede exportar e importar en Ajustes.

## Desarrollo

```sh
npm install
npm run dev
npm run check   # valida el contenido, compila y construye
```

## Contenido

Todo el temario está en `src/content/*.txt`, en un formato de texto simple que lee `parse.ts`. La primera opción (`+`) es la correcta; la app baraja el orden.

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
- La revisión de textos es automática y basada en reglas: detecta errores típicos, no todos.

TOEFL y TOEFL iBT son marcas registradas de ETS. Este proyecto no está afiliado a ETS.
