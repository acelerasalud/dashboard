# ADR 0004 · Eficacia de closers y pestaña Adquisición

## Estado

Aceptado · Control de caja y ventas + Adquisición

## Contexto

Dirección necesita comparar la eficacia de Andrea, Rubén Chumillas y Alex en el mismo rango Lunes–Domingo que el resto de Control de caja y ventas, y abrir la tercera pestaña principal para trabajar leads de ZeroChats y llamadas de Nexus que no compraron.

Las migraciones `0005_closers_performance.sql` y `0006_adquisicion_leads.sql` ya están aplicadas en el proyecto live `lwjrvgvdtbvnvlgbknpu`. El frontend no las reaplica: las copia en `supabase/migrations/` como referencia.

## Decisión

### Eficacia de closers

La subpestaña `8. Closers` lee `get_closers_performance_range(p_start, p_end)`. La RPC devuelve 15 filas (3 closers × `all|vsl|social|webinar|backend`) con llamadas, cierres, `% de cierre`, facturado y recolectado de lo facturado.

- Llamadas: `sales_calls.is_counted_call` en el rango.
- Cierres: ventas de cohorte no atrasadas, distintas de baja y con facturado > 0.
- `% de cierre` = `cierres / llamadas × 100`, o `—` si hay 0 llamadas.
- Facturado y recolectado siguen la norma de cohortes del ADR 0002 y el selector `EUR` / `USD`.

La vista `v_closers_performance_monthly` queda como respaldo mensual. El dominio completa la rejilla, agrupa la parte general y el desglose por embudo.

### Pestaña Adquisición

La pestaña principal `Adquisición` deja de ser “Próximamente”. Lee:

- `v_acquisition_summary` para los KPIs.
- `v_acquisition_zerochats` para leads a llevar a llamada.
- `v_acquisition_call_followups` para llamadas sin compra, con objeción, ángulo y Fathom.

Los roles `ceo` y `direccion` pueden actualizar `status` en `acquisition_zerochats_followups` y `followup_status` en `acquisition_call_followups`. La UI aplica el cambio de forma optimista y revierte si RLS o la red fallan. El dominio valida que el estado destino pertenezca al enumerado de cada tablero.

Los KPIs superiores se recalculan en dominio con las mismas reglas de la vista, para que un cambio de estado se refleje sin recargar.

## Consecuencias

- La UI no consulta Supabase: `loadCajaVentasRange` incorpora la RPC de closers y `loadAdquisicion` / `updateZeroChatsStatus` / `updateCallFollowupStatus` hablan con el puerto de adquisición.
- El hash sigue el formato `inicio/fin/pestaña/subpestaña`, ahora con `closers`, `zerochats` y `llamadas`.
- Las reglas de `% de cierre`, filtros y transiciones viven en `src/domain`.
