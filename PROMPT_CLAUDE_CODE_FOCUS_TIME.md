# PROMPT PARA CLAUDE CODE — FOCUS TIME (aplicar "la piel" + completar flujos)

> **Cómo usar este archivo:** está en la raíz del proyecto y se lo paso a Claude Code como primer mensaje. Es el *brief de arranque*: contiene todo lo necesario para empezar. Si algo aquí choca con el código existente, párate y pregúntame antes de asumir.

---

## ⭐ PRINCIPIO RECTOR (leer primero, aplica a TODO el proyecto)

Este proyecto tiene **dos capas que se tratan de forma opuesta**:

1. **FUNCIONALIDAD = exactamente como está AHORA en el proyecto. Se conserva íntegra, no se cambia.**
   Toda la lógica, comportamiento y datos del esqueleto se mantienen **idénticos**: el state machine de `App.tsx`, los handlers y el flujo de props, `lib/types.ts`, `lib/storage.ts`, `lib/timerStorage.ts`, `lib/scoring.ts`, `lib/audioEngine.ts`, `MuteButton.tsx`, las claves `focustime_*`, la lógica de corazones/penalty/score, el timer, etc. No reescribas ni "mejores" esta capa. Si algo funcional del proyecto actual choca con el diseño, **pregúntame**, no lo cambies por tu cuenta.

2. **DISEÑO = exactamente como está en el FIGMA nuevo. Se reemplaza TODO lo visual del proyecto actual.**
   La única fuente de verdad visual es el archivo de Figma **`B8Yi1HwFBipor3ITvtIn5z`**. **Reemplaza por completo** la capa visual actual del proyecto por lo que dicta Figma — sin dejar nada del look actual: esto incluye el contenido de `src/imports/*` (render viejo de Figma Make), el `theme.css` por defecto de shadcn, colores, tipografías, paddings, tamaños, posiciones y cualquier estilo inline heredado. El objetivo es que **cada pantalla se vea idéntica al frame de Figma correspondiente**, no "parecida".

**En una frase:** la piel entera se rehace desde el Figma nuevo; el motor por debajo sigue siendo el del proyecto actual, intacto. Donde una pantalla actual mezcla lógica y visual en el mismo archivo (p. ej. `MainViewScreen.tsx` importa el render viejo + define coordenadas + cablea handlers), **conserva los handlers/lógica y sustituye el render viejo y sus coordenadas por lo que salga del Figma nuevo**.

---

## 0. Contexto: qué es esto y en qué estado está

FOCUS TIME es una app **web de productividad enfocada en TDAH** (y también para quien no lo tiene), con estética **retro / vaporwave / Windows 95-98 / neobrutalista**. Se despliega como **sitio estático en Netlify desde GitHub**. Por ahora todo se persiste en **localStorage** (sin backend).

El proyecto es un **export de Figma Make** ya convertido a proyecto **Vite estándar**. El "esqueleto" (lógica) está hecho; falta terminar de aplicar "la piel" (el diseño de Figma) y construir las pantallas que aún no existen.

**Stack ya presente (NO cambiar sin aprobación explícita):**

- React `18.3.1` + Vite `6.3.5` + TypeScript
- Tailwind **v4** (`@tailwindcss/vite`) + `tw-animate-css`
- `motion` `12.23` (antes framer-motion) para animaciones
- Radix UI + shadcn/ui (carpeta `src/app/components/ui/`)
- `react-dnd` + `react-dnd-html5-backend` para drag & drop (⚠️ **es react-dnd, NO dnd-kit**)
- `html2canvas`, `canvas-confetti`, `recharts`, `sonner`, `react-router` (instalado pero **no usado**: la navegación es un state machine en `App.tsx`)
- `@mui/material` + `@mui/icons-material` (conviven con Radix; no molestan, se pueden podar después)
- Gestor de paquetes: **pnpm SIEMPRE** (hay `pnpm-workspace.yaml`)

**Arquitectura real que ya existe (respétala, no la reinventes):**

- `src/main.tsx` → `src/app/App.tsx`. `App.tsx` es un **state machine de pantallas** con `useState<Screen>` y un componente `FadeScreen` que hace crossfade por opacidad. **No hay react-router activo.**
- Pantallas implementadas en `src/app/components/screens/`: `MainViewScreen`, `CreatePinboardTypeScreen`, `PinboardEditorScreen`, `TimerScreen`, `OverallScoreScreen`, `RecordsScreen`.
- Cada pantalla **importa su diseño desde `src/imports/<Frame>/index.tsx`** (código generado por Figma Make) y monta *overlays* interactivos encima, con **coordenadas absolutas sobre un canvas de 1440px** y un factor `scale`. Ejemplo real en `MainViewScreen.tsx`: `CANVAS_W = 1440`, `ROOM_AREA`, `BTN_MOODBOARDS`, etc.
- Persistencia: `src/app/lib/storage.ts` (usuario, pinboards, sesiones, records) y `src/app/lib/timerStorage.ts` (sesiones completadas). Claves `focustime_*` en localStorage.
- Modelo de datos: `src/app/lib/types.ts`.
- Scoring: `src/app/lib/scoring.ts` — **ya implementa HP, MP, STR, MOT, WIS, DET y overall + grade**. No lo reescribas; recóncilialo con la spec de stats de abajo.
- Audio: `src/app/lib/audioEngine.ts` + `MuteButton.tsx` — **motor de sonido con Web Audio API, sin archivos de audio**. Mantén ese enfoque (el sonido se sintetiza en código).
- Assets estáticos en `src/assets/` (rooms, stickers, botones png). `vite.config.ts` tiene un **resolver `figma:asset/`** y alias `@ → src`. **No rompas estas convenciones de import.**

**Lo que FALTA construir (no existe todavía):**

- Todo el flujo de **onboarding**: `Landing First View` → `Choose Avatar` (humanos) → selector de **avatares animal/custom** → `skip`. El diseño está en `src/imports/LandingFirstViewMain2-1/` pero no hay pantalla ni wiring. Actualmente `App.tsx` arranca directo en `main-view`.
- Panel de **Settings** en Main View (no diseñado aún; ver §7 y §8: export/import de datos).

---

## 1. Fuente de la verdad visual: SOLO el Figma nuevo (vía figma-cli)

El diseño "oficial" y **único** está en Figma: **archivo `FOCUS TIME` (key `B8Yi1HwFBipor3ITvtIn5z`)**. Yo (Grecia) ya tengo instalado y probado **`silships/figma-cli`** (conecta Claude Code ↔ Figma Desktop, sin API key). Estoy en **Windows**, así que uso el modo **`--safe`** (plugin) — el archivo tiene que estar abierto en Figma Desktop.

**Reglas para el diseño:**

1. **La ÚNICA verdad visual es el Figma nuevo (`B8Yi1HwFBipor3ITvtIn5z`) leído con figma-cli.** No inventes estilos, paddings, colores ni tipografías "a ojo". Extrae cada valor con figma-cli (`inspect <node> --json`, `export png/svg/jsx`, `node tree`, `find`, `canvas info`) o pídeme el screenshot.
2. **La carpeta `src/imports/*` es el diseño VIEJO (Figma Make) y se REEMPLAZA.** No la uses como referencia de estilo ni la conserves como capa visual: regenera/sustituye cada frame a partir del Figma nuevo. Puedes leerla solo para entender qué handlers/overlays estaban enganchados a qué región, pero el look final NO sale de ahí.
3. **El `theme.css` por defecto de shadcn también se reemplaza:** deriva colores, tipografías y radios reales del Figma nuevo (con figma-cli puedes importar tokens vía `DESIGN.md` / `tokens import`, o extraerlos con `inspect --json`).
4. figma-cli usa el **spec de posicionamiento absoluto** (top/right/width/height con constraints). Puedes seguir usando el patrón técnico de overlays sobre canvas (como `BTN_MOODBOARDS` en `MainViewScreen`) para enganchar la interactividad, pero **re-deriva TODAS las coordenadas del Figma nuevo** — no reutilices las viejas.
5. **No quites ni simplifiques nada del diseño de Figma.** Cohesión total, resultado idéntico al frame. Si algo del diseño te parece redundante, pregúntame antes de omitirlo.
4. Comandos útiles de figma-cli para *leer* (no para crear): `figma-cli find "<nombre frame>"`, `figma-cli inspect <id> --json`, `figma-cli node tree <id>`, `figma-cli export png <id>`, `figma-cli export jsx <id>`, `figma-cli canvas info`. El JSX exportado cae directo en React.

---

## 2. IMPORTANTE — Reconciliación de nombres (dicté esto por voz)

El brief original lo dicté por voz, así que **varios nombres salieron mal transcritos**. **Antes de programar, construye un "mapa de frames"**: corre figma-cli sobre el archivo real, lista los frames verdaderos, y **emparéjalos por lógica** con los nombres de abajo. Si algo no hace match o es ambiguo, **PÁRATE y pregúntame** — no adivines silenciosamente.

**Glosario voz → real:**

| Lo que dije (voz) | Significa |
|---|---|
| "pinball" / "pinboard" / "mood more" | **pinboard / moodboard** (misma feature; en código es `pinboard`, en UI el botón dice "Moodboard") |
| "mendi" | **Main View** |
| "strange" (STR) | **Strength** |
| "mote strange" / la que dije como motivación | **Motivation** (MOT) — ojo: STR y MOT son stats distintas, las confundí al hablar |
| "wish" | **Wisdom** (WIS) |
| "debt" | **Determination** (DET) = STR + MOT + WIS |
| "HealthPoints / MagicPoints" | **HP / MP** (en `scoring.ts`, MP = "Focus Quality") |
| "mot tracker" | **Mood Tracker** |
| "Efraín" / "firma" / "Sigma" | **frame de Figma** |
| "desktop treinta y dos" | frame **"Desktop 32"** (pantalla "Do you want to see your score?") |
| "Oral score share" / "overall score share" | **Overall Score Share** |
| "lining first view" / "landing first view" | **Landing First View** |
| "if body doubling check" | variante del timer cuando el body-doubling está activado |

**Frames que menciono en el brief (verifica todos contra Figma):** Landing First View · Choose Avatar · (selector de avatares animal/custom) · Main View · Main View With Full Stats · Create Pinboard · Editing Pinboard · Pinboard Created · Notes Design · Add Sticker · Save Pinboard ("are you done with your pinboard?") · Timer Main · Timer Main No Pinboard · Timer In Progress · If Body Doubling Check · Mood Tracker · Motivation Messages · When Timer Is Done · Desktop 32 · Overall Score Main · Overall Score Share · Share Score To Email · (variantes de email: error / "make no sense" / "email sense") · Records.

**Entrega del mapa:** antes de tocar código, dame una tabla `nombre lógico → frame real en Figma (id) → pantalla/componente destino → estado (existe / falta / parcial)`. Eso es el **Fase 0** (§6).

---

## 3. Mapa de flujos y pantallas (la spec funcional)

### Onboarding (FALTA construir)
- **Landing First View**: pantalla de inicio al abrir la app. Dos opciones: **"Choose Avatar"** o **"Skip"**.
- **Skip** → va directo a **Main View** (avatar `default`).
- **Choose Avatar** → selector de **avatares humanos**. Dentro del mismo frame hay opción de "elegir otro tipo de avatar" (→ selector **animal/custom**) o **skip**.
- Elegir cualquier avatar (humano o animal) → guarda `avatarType`/`avatarId` en el `UserProfile` (ya existe en `types.ts`) → **Main View**, mostrando ese avatar.

### Main View (existe, falta pulir piel + features)
Botones superiores (4): **Change Room** (cambia el fondo entre los rooms de `src/assets/rooms/`, ya cableado), **Moodboard** (→ Create Pinboard), **Start Timer** (→ Timer), **Records** (botón amarillo → Records).
- **Sup-izquierda:** barras de estado del usuario + **corazones = vidas**. Malas calificaciones repetidas + interrumpir mucho la sesión → **−1 corazón** (la lógica de "−1 si sesión < 20 min" ya está en `App.tsx` → `onSessionComplete`; extiéndela con lo de mood/interrupciones). Con **0 corazones**: bloquear entrada a la app y mostrar un modal neobrutalista tipo "te quedaste sin corazones; borra el caché del navegador para volver a usarla". Ese es el *penalty*.
- **Inf-izquierda:** ventana de **mini-tutorial** con links a secciones (p.ej. "design your planning focus" → link a "create moodboard"). Los tutoriales se **cierran con la X** (maximizar NO funciona; solo cerrar).
- **Inf-derecha:** **reproductor** de música (lofi / vaporwave / lluvia relajante / ruido blanco).
- **Sup-derecha:** **power-ups ganados** + controles de sonido (mutear SFX y música por separado) + toggle **modo oscuro** + indicador **pinboard created / not created** (cambia cuando guardas un pinboard).
- Estado "lleno" = frame **Main View With Full Stats**; estado inicial = frame **Main View**.

### Crear Pinboard / Moodboard (existe, falta pulir)
- Botón Moodboard → **Create Pinboard** (frame): elegir tipo. Según el tipo se habilitan distintas herramientas de edición:
  - Pinboard normal / "mood board" → **todas** las herramientas.
  - **Notes & To-Do** → solo notas + to-dos.
  - **Manifestation / Vision board** → imágenes + notas (todo).
  - **Mix** → todo.
- → **Editing Pinboard** (frame): añadir **imágenes**, **notas**, **checklist**, **stickers**.
  - **Dos tipos de nota**: (a) **bullet list** y (b) **checklist**. El **checklist es crítico**: es la lista de tareas reales que se envía al timer. Diseño de cada nota en frame **Notes Design**.
  - **Regla clave:** cada pinboard tiene **exactamente UN checklist** (una lista de tareas). Ese checklist alimenta el overall score (si marcaste tareas o no).
  - Cada **imagen** lleva un **"pin" (chincheta) encima**, como en el frame **Pinboard Created**.
  - **Añadir sticker** → modal como frame **Add Sticker**. Los stickers están en `src/assets/` (archivos `sticker (N).png`).
  - Tutoriales del editor (inf-derecha): se **cierran con X** únicamente.
  - **Done** → modal **Save Pinboard** ("are you done with your pinboard? Yes/No").
  - **Descargar pinboard como imagen**: captura **solo el contenido del board** (no toda la pantalla). Fuera de Figma Make ya puedes usar `html2canvas` — pero **verifica fidelidad en navegador**; si hay artefactos, compón manualmente con Canvas API sobre el nodo del board.
  - Al terminar → vuelve automático a **Main View**, se guarda, y el indicador pasa a **pinboard created**.

### Timer (existe, falta pulir)
- Start Timer → **Timer Main**. Si **no hay ningún pinboard guardado** → frame **Timer Main No Pinboard**.
- El timer **selecciona entre los pinboards creados**; según cuál elijas, muestra **su checklist** (recuerda: 1 checklist por pinboard).
- Toggles: **Use Pomodoro** (descansos automáticos cada cierto tiempo) y **Body Doubling** (frame **If Body Doubling Check**). Si están checados, cambian el comportamiento.
- Al darle play → **Timer In Progress**:
  - Muestra el checklist tomado del pinboard elegido; los checks funcionan y repercuten en el score.
  - **Mood Tracker**: cada cierto tiempo o al completar un ítem del checklist, aparece popup (frame **Mood Tracker**) que registra tu estado → afecta el overall score.
  - **Mensajes motivacionales** (frame **Motivation Messages**): recordatorios / mensajes positivos / "toma un descanso" / "primero cosas de salud", en la **parte izquierda**, con **animación tipo mensaje de teléfono** (entran como burbujas). Los **power-ups ganados** también van apareciendo aquí en progreso.
  - **Métricas en vivo (izquierda y header):** deben actualizarse en tiempo real mientras trabajas (corazones, % de mood trackeado, etc.).
  - Botones: **Pause** (pausa real), **Stop** (rojo → **corta** la sesión y **es el que quita vida**), **Done** (termina la sesión correctamente).
  - **Descargar / compartir progreso**: screenshot del progreso actual; "compartir" → a redes.
  - En pausas/descansos (pause manual o pomodoro), al volver pregunta: ¿hiciste las cosas de salud (hidratarte, estirarte, etc.)? y ¿pasaste mucho/poco tiempo en el celular? Eso repercute en el score. **Mentir penaliza**: si la pausa fue larga (ya contabilizada) pero dices "no descansé", eso también penaliza. En Timer In Progress el tiempo de tarea debe ser mayor que el de descanso.
- **Done** → frame **When Timer Is Done** (loading tipo "heap") → frame **Desktop 32** ("Do you want to see your score?").
  - **No** → vuelve a Timer In Progress **en pausa** (hay que darle play para continuar).
  - **Yes** → **Overall Score Main**.

### Overall Score (existe, falta pulir)
- **Overall Score Main**: todas tus analíticas + power-ups ganados. Es el gran factor de motivación.
- **Stats como barras de progreso, coloreadas por nivel:** **verde** (casi llenas), **azul** (medio-altas), **amarillo** (a la mitad), **rojo** (bajas). Ver spec de stats en §4.
- **Reacción del personaje** según el score: alto → muñequito **sonriendo**; bajo → **triste**; muy alto → **sorprendido / con estrellas**. Bien visual.
- **Descargar y compartir** la imagen del overall score.
- Cada overall score se guarda en **Records**.
- Al compartir → frame **Overall Score Share** (permite compartir por correo). Variantes de email: **Share Score To Email**, estado de **error / "make no sense"**, y **email válido ("email sense")** — muestra el frame según lo seleccionado/validado.

### Records (existe, falta pulir)
- Botón amarillo de Main View → **Records**: todos los overall scores guardados, con **scroll funcionando** (los diseñé recortados a propósito para que se vea el scroll). **Todos los scrolls de la app deben funcionar.**

---

## 4. Spec de stats (recóncilia con `scoring.ts`, NO reescribas)

`src/app/lib/scoring.ts` ya calcula todo esto en 0-100. Ajusta pesos/umbrales si el diseño lo pide, pero **conserva la interfaz y el enfoque**.

- **HP (Health Points):** balance de salud → dormir, ejercicio, estirarse, hidratarse, y balancear calidad de trabajo con descanso y distracciones.
- **MP (Magic Points / Focus Quality):** qué tan bien balanceaste trabajo, descanso y distracciones.
- **STR (Strength):** manejo de distracciones y descansos.
- **MOT (Motivation):** balance de estados de ánimo (mood).
- **WIS (Wisdom):** completar el checklist que creaste en el pinboard.
- **DET (Determination):** **suma/derivado de STR + MOT + WIS**.
- **Power-ups:** se ganan con esfuerzo considerable; aparecen en Overall Score y en Timer In Progress; algunos ya existen en `types.ts` (`focus-boost`, `heart-refill`, `mood-restore`).
- Colores de barra: verde (alto) → azul (medio-alto) → amarillo (medio) → rojo (bajo).

---

## 5. Reglas de trabajo (mías, obligatorias)

1. **pnpm siempre.** Nunca npm/yarn.
2. **Cambios quirúrgicos.** Solo lo que se pide; **nunca reescrituras totales** salvo que lo pida explícitamente. Cuando trabajes en una sección, **no toques otras**.
3. **Aprobación fase por fase.** Al terminar cada fase, párate, muéstrame el resultado y espera mi OK antes de avanzar.
4. **Prueba en navegador**, no solo `pnpm build`. Levanta `pnpm dev` y verifica visualmente (scrolls, transiciones, wiring).
5. **En la capa FUNCIONAL, no toques ni "mejores" nada** (lógica, handlers, datos, scoring). En la capa VISUAL, al contrario: reemplázala entera para que quede idéntica al Figma nuevo — aquí NO conserves paddings/posiciones/estilos viejos del proyecto actual. La única excepción: si un valor de estilo está enganchado a lógica funcional (p. ej. una coordenada que un handler usa para hit-testing), avísame antes de tocarlo.
6. **No quites nada del diseño.** Cohesión y consistencia total con la estética retro/neobrutalista.
7. **Reconoce errores directo, sin rodeos.** Si algo se rompió o no hace match con Figma, dilo.
8. **Preserva las convenciones existentes:** resolver `figma:asset/`, alias `@`, imports estáticos desde `src/assets/`, motor de audio Web Audio (sin archivos), claves `focustime_*` de localStorage, patrón de overlays sobre canvas 1440 con `scale`.

---

## 6. Plan por fases (con gate de aprobación en cada una)

**Fase 0 — Recon y mapa (SIN tocar código).** Verifica conexión figma-cli (modo `--safe`, Windows). Genera el **mapa de frames** (§2) y la **reconciliación de nombres**. Reporta qué pantallas existen / faltan / están parciales. Lista discrepancias entre el brief, `scoring.ts`/`types.ts` y los frames reales. **Espera mi OK.**

**Fase 1 — Onboarding (pantallas nuevas).** Landing First View → Choose Avatar (humanos) → selector animal/custom → Skip. Wiring en `App.tsx` (nuevos estados de `Screen`), persistencia de avatar en `UserProfile`, transición animada entre pantallas. Que `hasCompletedOnboarding()` decida si mostrar Landing o ir directo a Main View.

**Fase 2 — Main View (piel + features).** Aplicar piel final. Header de stats + corazones. Modal de penalty a 0 corazones. Mini-tutorial cerrable con X. Reproductor de música. Controles de sonido (SFX/música separados). Toggle modo oscuro. Indicador pinboard created/not created. **Panel de Settings con Export/Import de datos** (§8).

**Fase 3 — Create Pinboard + Editing Pinboard.** Tipos de pinboard y herramientas condicionadas. Imágenes con pin, bullet notes, checklist (1 por pinboard), stickers + modal Add Sticker. Modal Save Pinboard. Descarga del board como imagen (solo el board). Tutoriales cerrables con X. Vuelta a Main View + flip del indicador.

**Fase 4 — Timer.** Timer Main / Timer Main No Pinboard. Selección de pinboard → su checklist. Pomodoro + Body Doubling. Mood Tracker popups. Mensajes motivacionales con animación tipo mensaje de teléfono. Power-ups en progreso. Métricas en vivo. Pause / Stop (quita vida) / Done. Descargar/compartir progreso. Preguntas de salud/celular post-descanso + penalización por mentir.

**Fase 5 — Overall Score.** When Timer Is Done (loading) → Desktop 32 → Overall Score Main con barras coloreadas por nivel + reacción del personaje. Descargar/compartir. Overall Score Share + flujo de email (share/error/valid). Guardado en Records.

**Fase 6 — Records + QA final.** Lista de records con scroll. Barrido final: **todos los scrolls**, **todas las transiciones/animaciones** (una animación por cada cambio de pantalla), wiring completo, prueba en navegador, y `pnpm build` limpio para Netlify.

---

## 7. Animaciones y transiciones

Quiero que **cada cambio de pantalla tenga animación**. Ya hay un `FadeScreen` básico (crossfade por opacidad) en `App.tsx`. Mejóralo con `motion` (ya instalado) para transiciones de página consistentes + micro-interacciones acordes al vibe retro/neobrutalista (botones, pins, burbujas de mensaje, aparición de power-ups). Que las animaciones **no bloqueen** la navegación ni tanqueen el rendimiento.

---

## 8. Datos: ahora (local) y futuro (email + export/import)

**Ahora:** todo en localStorage (ya está en `lib/storage.ts` + `lib/timerStorage.ts`). No agregar backend.

**Agregar ya (fácil y de alto valor) — Export/Import en Settings:**
- **Export**: serializa todas las claves `focustime_*` a un `.json` descargable (backup completo).
- **Import**: sube ese `.json` y restaura el estado. Con validación básica de forma.
- Esto da portabilidad de datos sin backend y te cubre el "descargar/importar data" que pediste.

**Diseño para el futuro (dejarlo listo, NO construir aún):**
- **Mantener toda la persistencia detrás de `lib/storage.ts`** como una interfaz única (`load*` / `save*`). Nada fuera de ahí debe tocar `localStorage` directo. Así, migrar a la nube después es un *drop-in*.
- Recomendación de nube cuando quieras "datos asociados al correo": **Supabase** (Postgres + Auth con **magic-link por email** + Row Level Security, free tier generoso, encaja con Netlify estático). Alternativas: Firebase, o Netlify Identity + función serverless. Con la interfaz `storage` abstracta, cambiar localStorage → Supabase no toca la UI.

---

## 9. Notas técnicas / gotchas heredados

- **Ya NO es Figma Make:** los constraints viejos (sin dynamic imports, sin `html2canvas`, `scale` siempre 1, `window.innerWidth < 1440`) **ya no aplican por defecto**. Puedes usar imports dinámicos, `html2canvas` y responsive real. Aun así, **verifica en navegador** antes de dar por buena cualquier captura de imagen.
- Los `src/imports/<Frame>/index.tsx` (render viejo de Figma Make) **se reemplazan** por el Figma nuevo (ver Principio Rector y §1). Además son **pesados** (uno pasa de 1 MB), así que sustituirlos también ayuda al bundle. No los conserves como capa visual.
- MUI + Radix conviven; `react-router` está instalado pero inerte. No los uses como excusa para refactors grandes: si molestan, propónmelo aparte.
- Deploy Netlify: build estático `pnpm build` → carpeta `dist`. Sin variables de entorno mientras sea local.

---

## 10. Primer paso concreto

Arranca por la **Fase 0**: conéctate con figma-cli al archivo `B8Yi1HwFBipor3ITvtIn5z`, genera el mapa de frames + reconciliación de nombres, reporta el estado de cada pantalla, y **espera mi aprobación** antes de escribir código. Si algún nombre no hace match o algo del brief choca con el código existente, pregúntame en vez de asumir.
