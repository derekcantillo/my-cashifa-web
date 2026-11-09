# my-cashifa-web

Dashboard web de Cashifa (finanzas personales). Consume el backend NestJS en `VITE_API_BASE_URL`,
autenticado con API Key vía header (la key se ingresa en runtime y se guarda en `localStorage`).

Usa **pnpm** (hay `pnpm-lock.yaml`; no uses npm ni yarn).

## Setup

```bash
cp .env.example .env   # VITE_API_BASE_URL y, si hace falta, VITE_API_KEY_HEADER_NAME
pnpm install
pnpm dev
```

La API Key no va en `.env`: la pide la pantalla `/setup` la primera vez y se cambia en
Ajustes → Clave de acceso.

## Scripts

| Script            | Descripción                                |
| ----------------- | ------------------------------------------ |
| `pnpm dev`        | Servidor de desarrollo                     |
| `pnpm build`      | Type-check + build de producción (`dist/`) |
| `pnpm preview`    | Sirve el build localmente                  |
| `pnpm lint`       | ESLint                                     |
| `pnpm lint:fix`   | ESLint con autofix                         |
| `pnpm format`     | Prettier sobre todo el proyecto            |
| `pnpm type-check` | Chequeo de tipos (`tsc -b`)                |
| `pnpm test`       | Tests unitarios (Vitest)                   |
| `pnpm test:watch` | Vitest en modo watch                       |

Antes de cerrar un cambio: `pnpm lint`, `pnpm type-check` y `pnpm test`.
