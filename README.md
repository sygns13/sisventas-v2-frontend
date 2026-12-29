# sisventas-v2 — frontend

SPA de SisVentas v2 (Angular 22, PrimeNG 22): pantallas, login OIDC contra Keycloak, lecturas por GraphQL y comandos por REST.

- Spec: `.specs/14-frontend/` (workspace `SistemaVentas2020`).
- Estructura de repos: ADR-018. Stack: ADR-021.
- Licencia: propietaria, todos los derechos reservados (ver `LICENSE`). PrimeNG 22 es comercial: se usa con la licencia Community de PrimeUI, que se renueva cada año.

## Uso

```
npm ci --ignore-scripts
task verificar                               # lo que corre la CI, sin Docker
task humo                                    # imagen sola: Playwright, axe y Lighthouse
cd ../plataforma && task up:frontend         # https://app.sisventas.localhost
```

Comandos, estructura y convenciones: `CLAUDE.md`.

## Configuración

La imagen es la misma en todos los ambientes: genera `/config.json` y la CSP al arrancar, y no arranca si falta un valor.

| Variable | Uso |
|---|---|
| `SV_IDP_EMISOR` | URL pública del realm, `https://auth.<dominio>/realms/sisventas` |
| `SV_IDP_CLIENTE_ID` | Cliente OIDC público (`sisventas-spa`) |
| `SV_PRIMENG_LICENCIA` | Opcional: clave de PrimeUI. En local, en `plataforma/.env`. Sin ella se ve "Invalid PrimeUI License" |

## Estado

- T2: esqueleto y cadena de calidad. Pendiente: sistema de diseño y *shell* (T3), login (T4).
