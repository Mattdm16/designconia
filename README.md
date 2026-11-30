# DesignConia

Aplicación web asistida por IA para diseño curricular universitario en tres niveles conectados: **Marco educativo institucional** (Macro), **Programa académico** (Meso) y **Microcurrículo de asignatura** (Micro), con trazabilidad completa hasta actividades e instrumentos de evaluación.

## Requisitos

- **Node.js `>= 22.18.0`** (las pruebas unitarias de `lib/` usan ejecución nativa de TypeScript en Node).
- Una clave de API de **DeepSeek**, **OpenAI**, **Anthropic (Claude)**, **Google Gemini**, **Groq**, **OpenRouter** o cualquier endpoint compatible con OpenAI (`AI_API_KEY` / `DEEPSEEK_API_KEY` en `.env.local` o clave propia ingresada en el navegador vía *Proyecto → Configuración → Clave y proveedor de IA*).
- *(Opcional)* Proyecto de **Supabase** para sincronizar proyectos en la nube (ver [`docs/NUBE.md`](docs/NUBE.md)).

## Puesta en marcha

```bash
npm install
cp .env.example .env.local
npm run dev
```

Abre `http://localhost:3000`. Sin variables de Supabase la aplicación funciona 100 % en local sobre `localStorage`.

## Scripts disponibles

- `npm run dev` — servidor de desarrollo Next.js.
- `npm run build` — compilación de producción.
- `npm run typecheck` — verificación estática de TypeScript (`tsc --noEmit`).
- `npm test` — ejecuta las suites de pruebas autónomas en `lib/*.test.ts`.

## Arquitectura breve

- `app/` — layout, estilos globales y rutas API (`/api/chat`, `/api/salud`, `/api/diagnostico`).
- `hooks/` — estado modular del proyecto (`useProyectoStore`), chat SSE (`useChatCurricular`), adjuntos PDF (`useAdjuntosPdf`), clave BYOK (`useClaveIA`), exportación (`useExportacion`) y nube (`useNube`).
- `components/` — barra superior con selector de documento (`BarraSuperior`), chat con deshacer turno IA (`ChatPanel`, `Chat`), fichas por nivel (`components/ficha/*`), vista de documento formal PDF/Word (`DocumentoFinal`, `components/documento/*`) y espacio de gestión (`Proyecto`).
- `lib/` — esquemas y normalizadores (`schema.ts`, `lib/micro/*`, `macro.ts`, `meso.ts`, `proyecto.ts`), persistencia/respaldo/nube (`persistencia.ts`, `respaldo.ts`, `nube.ts`), maquetación y exportación (`documentoFinal.ts`, `maquetadorDocumentoFormal.ts`, `exportarDocumentoFormalPdf.ts`, `exportarWord.ts`, `exportarExpediente.ts`).
