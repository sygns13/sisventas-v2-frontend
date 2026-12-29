# CLAUDE.md — sisventas-v2/frontend

Guía para Claude Code en este repo. Spec: [`../../.specs/14-frontend/`](../../.specs/14-frontend/) (requirements, design, tasks). Stack: ADR-021. Estructura de repos: ADR-018 (`../../.specs/adr/`).

## Qué es

SPA de SisVentas v2 (Angular, PrimeNG). Sin BD ni secretos: todo lo que contiene es público.

## Comandos

Requiere Node 24, `task`, `gitleaks` y Docker. `npm ci --ignore-scripts` (sin scripts de instalación de terceros, igual que la CI y la imagen).

- `task verificar` — lo que corre la CI sin Docker: formato, lint, contratos y código generado, unitarias, build con presupuestos y `gitleaks` del `dist`.
- `task test` — unitarias (Vitest, cobertura ≥ 70 %) y pruebas de `scripts/` y `eslint-rules/`. Una sola: `npx ng test --no-watch --include src/app/core/config/configuracion.spec.ts` (o `--filter '^configuracion'`).
- `task lint`, `npm run formato:corregir`, `task build`.
- `task humo` — construye la imagen y corre Playwright, axe y Lighthouse contra ella (`compose.humo.yaml`, `127.0.0.1:58080`), sin el stack. La primera vez: `npx playwright install chromium`.
- `task visual` — componentes de `/_ui`: capturas y axe en el contenedor de Playwright (también lo corre `task humo`). Tras un cambio visual a propósito: `task visual -- --update-snapshots=all`, y revisar `e2e/capturas/`. En Windows, Playwright directo no compara capturas.
- `task up` — imagen al stack ya levantado; todo junto: `task up:frontend` en `../plataforma`. `task e2e -- -g '<título>'` — e2e contra `https://app.sisventas.localhost`.
- `npm run contratos:sync -- vX.Y.Z` y `npm run codegen` — subir de versión los contratos y regenerar los clientes.
- `npm start` — `ng serve` con `docker/local/config.json`. Keycloak solo acepta `https://app.<dominio>` (R123): el login se prueba por Traefik.

## Arquitectura

- `src/app/core/` (configuración; en T4, auth, interceptores, Apollo y permisos), `shell/` (menú, páginas de sistema), `ui/`, `features/<area>/` con rutas diferidas, `graphql/` (operaciones). *Standalone*, *zoneless*, `strict`, `OnPush`.
- **`ui/`** (sistema de diseño): los colores y fuentes salen solo de las variables `--sv-*` de `src/styles.scss`; `preset.ts` las lleva a PrimeNG. Un componente compartido nuevo se agrega a `/_ui` (`src/app/desarrollo/`, solo en el build de desarrollo) con su captura.
  - Formularios: *reactive forms* tipados; cada control dentro de `<sv-campo>` (etiqueta, ayuda, errores y ARIA). Un 422 se reparte con `aplicarProblema()`.
  - Importes y cantidades: `<sv-campo-numerico>`, `svImporte` y `restarDecimales`; texto decimal, nunca `number`. Un control inválido conserva lo escrito: comprobar `valid` antes de calcular con él.
  - Listados: `sv-buscador` + `sv-tabla-paginada`, con `pagina` como `linkedSignal` de la búsqueda.
- **`shell/`**: `menu.ts` declara ítems, permiso y módulo. Cada ruta del menú muestra "En construcción" hasta que su pantalla se declara antes en `app.routes.ts`. Un `input()` ligado a `data` de una ruta recibe `undefined` si falta, no su valor por defecto.
- `main.ts` lee `/config.json` antes de arrancar Angular (token `CONFIGURACION`). Nada por ambiente se compila; no hay `environment.ts`.
- **Contratos** (`contratos/`, fijados en `contratos.lock` por tag de `../contratos`): `esquema.graphql` sale del supergrafo del Release y `openapi/` del tag. No se editan a mano.
- **Código generado y versionado**; la CI lo regenera y falla si difiere:
  - `X.generated.ts` junto a cada `X.graphql`: tipos y documento, para que cada ruta descargue solo sus operaciones. Una operación que no valida contra el esquema rompe el codegen. Escalares como texto, nunca `number` (ADR-013).
  - `operaciones/operaciones.json`: `{ sha256: documento }` para `graphql-router`. Una operación nueva o cambiada no funciona en producción hasta fijarla allí: `task operaciones:actualizar REF=<commit de este repo>` y su caso en `TestE2E_Operaciones`; el router se despliega antes que el SPA. Nombre obligatorio `Pantalla_Accion`; sin *mutations*. El hash incluye el `__typename` que agrega Apollo: `operaciones.spec.ts` comprueba que sea lo que envía el cliente.
  - `api/<svc>/` (orval): un servicio Angular por tag de OpenAPI; se importa como `@api/<svc>/…`.
- **Reglas ESLint propias** (`eslint-rules/`): `subscribe` en componentes solo tras `pipe(…, takeUntilDestroyed())` (FE-R2) y componentes de hasta 400 líneas (FE-R6). Además, cero `any` (FE-R1) y sin `console` salvo `console.error`.
- **Presupuestos** (`scripts/presupuestos.mjs`): gzip real, inicial ≤ 300 KB y cada ruta ≤ 200 KB (FE-NF1). Los de `angular.json` miden sin comprimir y son solo una red de seguridad.
- **Imagen** (`Dockerfile`, `docker/`): nginx oficial con uid 101, sistema de archivos de solo lectura y `/tmp` en memoria. `arranque.sh` valida las variables y genera `config.json` y `nginx.conf`. Un `add_header` dentro de un `location` anularía las cabeceras del `server`. `/api` y `/graphql` responden 404 aquí: son de otros servicios.
- **CSP**: scripts solo `'self'` (FE-R5); estilos con `'unsafe-inline'` porque PrimeNG los inserta al vuelo. Sin Trusted Types: PrimeNG 22 usa `innerHTML`.
- **PrimeNG 22** pide clave de licencia (`SV_PRIMENG_LICENCIA`). No ocultar ni quitar su aviso.
- Imágenes base y herramientas en `../plataforma/versions.env`. CI: `node.yml@v1` y `secrets.yml@v1` de plataforma.

## Reglas de oro

- No modificar nada fuera de `sisventas-v2/`. El legado (`Angular-Frontend`, `Java-Backend`, `bd`) es solo lectura.
- Sin secretos en git: `.env`, certificados y llaves están en `.gitignore`; `gitleaks detect` debe salir limpio. No copiar secretos del legado.
- Si una decisión no está en la spec o en una ADR aceptada: detenerse y preguntar.
- Rama principal `master`. Una tarea de `tasks.md` = una rama `tarea/<spec>-<Tn>` = un PR. Commits convencionales. Sin merge sin revisión del usuario.
- Al terminar una tarea: marcar la casilla en `.specs/<spec>/tasks.md`, actualizar `trazabilidad.md`/`preguntas.md` si corresponde y este archivo si cambian comandos o convenciones.
