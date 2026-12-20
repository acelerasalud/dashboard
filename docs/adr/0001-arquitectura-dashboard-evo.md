# ADR 0001 · Arquitectura del Dashboard de Dirección EVO

## Estado

Aceptado · Fase 1 (Control de caja y ventas)

## Contexto

El dashboard de dirección EVO necesita una aplicación web desplegable en Netlify, conectada al proyecto live de Supabase, con autenticación y lectura de las tablas y vistas de `0001_caja_ventas.sql`. La Fase 1 cubre la pestaña **Control de caja y ventas** con 7 subpestañas. Las otras cuatro pestañas principales quedan preparadas como “Próximamente · siguiente fase”.

## Decisión

Se adopta **Clean Architecture (Opción B escalable)**:

| Capa | Responsabilidad |
| --- | --- |
| `src/domain` | Entidades inmutables, formateo EUR/USD en español, reglas contables puras (ROAS solo sobre cash nuevo, separación cash nuevo/atrasado, progreso 100k) y `Result<T, E>`. Sin React ni Supabase. |
| `src/application` | Casos de uso (`loadCajaVentasMonth`, `resolveAccess`), DTOs planos y puertos de repositorio. |
| `src/infrastructure` | Validación de `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`, cliente Supabase, mappers `toDomain` / `toPersistence` y repositorios. |
| `src/presentation` | UI EVO fiel al HTML de referencia: tokens, KPI, tablas agrupadas, SVG, pills, notas y login. |
| `src/composition` | Inyección de dependencias. |

La UI no consulta Supabase directamente. Los casos de uso dependen de puertos; la composición inyecta los adaptadores.

## Reglas de datos

- Cash atrasado: `original_close_month < month_key`.
- ROAS real: cash nuevo del embudo / inversión Meta. Nunca mezcla cash atrasado.
- Saldos pendientes (`pending_balances`) se muestran separados del potencial de dinero nuevo (`balance_100k_projections`).
- El selector de mes lee `reporting_months` y arranca en el mes más reciente.
- Auth: sesión Supabase + rol en `dashboard_users` (`ceo` / `direccion`). Sin fila activa → acceso pendiente.

## Consecuencias

- Las siguientes fases pueden añadir migraciones y casos de uso sin reescribir Caja y ventas.
- El frontend solo usa la publishable key. RLS y `security_invoker` de las vistas siguen siendo la frontera de seguridad.
- El despliegue en Netlify usa `npm run build` → `dist` y fallback SPA.
