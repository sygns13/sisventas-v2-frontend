# CLAUDE.md — sisventas-v2/frontend

Guía para Claude Code en este repo. Spec: [`../../.specs/14-frontend/`](../../.specs/14-frontend/) (requirements, design, tasks). Stack: ADR-021. Estructura de repos: ADR-018 (`../../.specs/adr/`).

## Qué es

SPA de SisVentas v2 (Angular, PrimeNG). Sin BD ni secretos: todo lo que contiene es público.

## Reglas de oro

- No modificar nada fuera de `sisventas-v2/`. El legado (`Angular-Frontend`, `Java-Backend`, `bd`) es solo lectura.
- Sin secretos en git: `.env`, certificados y llaves están en `.gitignore`; `gitleaks detect` debe salir limpio. No copiar secretos del legado.
- Si una decisión no está en la spec o en una ADR aceptada: detenerse y preguntar.
- Rama principal `master`. Una tarea de `tasks.md` = una rama `tarea/<spec>-<Tn>` = un PR. Commits convencionales. Sin merge sin revisión del usuario.
- Al terminar una tarea: marcar la casilla en `.specs/<spec>/tasks.md`, actualizar `trazabilidad.md`/`preguntas.md` si corresponde y este archivo si cambian comandos o convenciones.
