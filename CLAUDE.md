# CLAUDE.md — my-cashifa-web

**Cashifa**: frontend web de Cachifa (desktop-first). Consume `my-cachifa-backend` (`VITE_API_BASE_URL`; producción `https://api.derekcantillo.com/api/v1`). Repos hermanos en `my-cachifa/`. Historia por bloque y detalle de cada feature: `docs/history.md` (copia íntegra del CLAUDE.md anterior).

## Comandos (pnpm)
`pnpm dev` · `pnpm build` · `pnpm lint` · `pnpm type-check` · `pnpm test` (vitest). Antes de cerrar: lint + type-check + test. Humo: `pnpm e2e:copy` (Playwright contra una copia desechable de la API; `pnpm e2e` aborta a propósito).

## Stack y estructura
React 18, Vite, TS, Tailwind 4, axios, TanStack Query 5, react-router 7, react-hook-form + zod, zustand, i18next (ES/EN), recharts. Alias `@/*` → `src/*`.
- `src/api/` (cliente axios, un archivo por recurso, `mappers.ts`) · `hooks/` (React Query por recurso) · `features/<área>/{components,lib}` · `components/{ui,layout,charts}` · `store/` · `theme/tokens.css` · `i18n/locales/{es,en}/` · `lib/routes.ts` (rutas en español) · `e2e/`.

## Reglas
- **El backend es la fuente de los cálculos financieros** (`goal.plan`, presupuestos, ledger, calendario de cuotas). La web no los recalcula. Ingresos/gastos en cliente: `getTransactionDirection`, nunca una lista propia de tipos (`TRANSFER` y `FINANCED_PURCHASE` son `moved`).
- Datos solo por hooks de React Query (nada de axios en componentes); Decimal → número en `api/mappers.ts`.
- Todo texto por i18n, claves en **ES y EN a la vez**. Errores de la API por `statusCode` (`lib/apiError.ts`).
- Reglas de presupuesto (Ajustes): vacío = sin regla; vaciar una que existía la borra con `DELETE /budget-rules/:category` (no recalcula presupuestos). Solo se envía lo que cambió.
- API key en `localStorage` (`api/apiKeyStore.ts`), nunca en `.env` ni logs. Moneda COP, zona `America/Bogota`.
- Colores solo con variables CSS (`theme/tokens.css`). Diseño "Tactile Neo-Minimalism": `DESIGN_PRINCIPLES.md`.

## Convenciones
Archivos, código y comentarios en inglés; explicaciones a Derek en español. Commits pequeños, sin `push` salvo que Derek lo pida. Decisiones cerradas no se reabren.

## Estado (2026-11-08)
- Rediseño bloques 0–7, Ajustes, Presupuesto, Mis productos, tarjetas, transferencias y planes de cuotas hechos (detalle en `docs/history.md`).
- **Paso 5 del backend (cuotas): confirmar que esté desplegado** — la web ya lo usa; desplegar el backend antes que esta web.
- Asistente (`features/assistant`): fase 1 "Termómetro" en Inicio y panel CashifAI (Topbar); fase 2a lotes de propuestas: tarjeta de revisión en el panel (aprobar/rechazar por fila, "Aprobar todo", "Aplicar" con confirmación escrita) y `/asistente` con el historial y "Deshacer lote". Memoria en `/asistente/memoria` (`GET/POST/PATCH/DELETE /assistant/memory`): crear, editar, archivar, borrar; las `PROPOSED` (propuesta `CREATE_MEMORY`) se aprueban en su lote; al modelo van las 50 activas más recientes, seudonimizadas. Los 409 de aplicar se distinguen releyendo el lote (`lib/batch.ts`): sigue en revisión y sin filas desactualizadas = falta el respaldo de hoy. Depende de desplegar `/assistant` en el backend. `/assistant` admite 10 req/min: sin refetch al enfocar. Probar contra la copia solo con `ASSISTANT_LLM=fake ANTHROPIC_API_KEY= pnpm e2e:copy`.
- Pendiente: humo de cuotas, Presupuesto y asistente; `DEBTS_IMPLEMENTED = false` hasta fase 2; quitar `DeleteConfirmation` e `inputClassName`.
