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

## Pruebas de humo (Playwright)

Tres pruebas en `e2e/smoke.e2e.ts`: conectar con la clave y cargar Inicio, abrir Mis
productos y registrar un gasto (y verlo en Gastos). **Corren solo contra una copia
desechable de la API, nunca contra producción.**

```bash
pnpm exec playwright install chromium   # una vez
pnpm e2e:copy                           # o: pnpm e2e:copy -g "Gastos"
```

`pnpm e2e:copy` usa `../my-cachifa-backend/scripts/test-migration-on-copy.sh` (otra ruta con
`CACHIFA_BACKEND_DIR`): copia de solo lectura de la base a un Postgres desechable, API en
`127.0.0.1:3001` con una clave aleatoria, Vite propio en `127.0.0.1:5199` apuntando a esa API,
las pruebas, limpieza y comprobación de que producción no cambió. Necesita Docker y el
backend con sus dependencias instaladas.

Protecciones:

- `playwright.config.ts` aborta antes de abrir nada si `COPY_API_URL` no es la copia
  (loopback, puerto explícito, nunca `:3000` ni `derekcantillo.com`). Por eso `pnpm e2e` solo
  no corre: hay que pasar por `pnpm e2e:copy`.
- En el navegador se bloquea toda request que no vaya al Vite de las pruebas o a la copia, y
  la prueba falla listándolas.
- Resultados, trazas y capturas quedan en `e2e/.results` y `e2e/.report` (en `.gitignore`).
  Reporte: `pnpm exec playwright show-report e2e/.report`.
