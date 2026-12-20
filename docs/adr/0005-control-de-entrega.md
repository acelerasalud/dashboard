# ADR 0005 · Control de entrega

## Estado

Aceptado · Pestaña 1 (Control de entrega)

## Contexto

Dirección necesita ver, en la primera pestaña del dashboard, el estado real de las 107 nutricionistas en activo: quién no ha lanzado, quién está en mercado, quién vende, quién se ha estancado y qué alertas siguen abiertas. El backend live `lwjrvgvdtbvnvlgbknpu` ya tiene la migración `0007_control_entrega.sql` aplicada, con 107 alumnas (Alicia 34, Carol 24, Ferran 49), métricas semanales, decisiones de mentora y alertas.

El frontend no reaplica esa migración: la copia en `supabase/migrations/` como referencia, igual que en los ADR anteriores.

## Decisión

### Lectura y escritura

La UI no consulta Supabase. `loadEntrega` lee:

- `v_delivery_global_summary`
- `v_delivery_mentor_summary` (selector dinámico de mentoras activas)
- `v_delivery_clients`
- `v_delivery_alerts`
- `delivery_metric_benchmarks`

La ficha de cliente carga además `delivery_client_weekly_metrics`, `v_delivery_client_monthly_metrics`, `delivery_client_decisions` y `delivery_audit_requests`. Los roles `ceo` y `direccion` pueden actualizar `delivery_alerts.status` y crear solicitudes en `delivery_audit_requests`.

La tarjeta de métricas de la ficha permite conmutar **Mes por mes** y **Semana por semana**. La vista mensual lee `v_delivery_client_monthly_metrics` (migración `0008_control_entrega_tabla_completa.sql`, ya aplicada en live). El rango de fechas recorta semanas por `week_start` y meses cuyo intervalo solapa el rango. CPLL relativo y CAC relativo usan el ticket del periodo: 500 € cuando `ticket_is_default` es verdadero.

### Separación de `sin_lanzar`

`sin_lanzar` forma parte de las clientas en activo, pero **queda fuera del cómputo de mercado**. Los porcentajes de Vendiendo, Estancados e Inactivos se calculan solo sobre `en_mercado` (`has_launched = true`). El KPI de Sin lanzar se muestra aparte, con esa nota visible.

Los totales de la vista se recalculan en dominio a partir de clientas y alertas para que un cambio de estado de alerta se refleje sin recargar.

### Semáforo de 4 colores

Las 7 métricas oficiales del Protocolo 5 EVO usan:

| Color | Significado |
| --- | --- |
| Azul (`blue`) | Por encima de rangos de forma positiva |
| Verde (`green`) | Dentro de rangos |
| Amarillo (`yellow`) | Dentro de rangos, franja inferior |
| Rojo (`red`) | Fuera de rangos |

La ficha muestra el semáforo persistido en `statuses`. Si falta el color y hay valor, el dominio lo clasifica con los umbrales de `delivery_metric_benchmarks`. Si el alumno no tiene hoja sincronizada, la ficha muestra un vacío explícito y no inventa semanas ni métricas.

### Solicitudes a ENTREGO

El botón «Solicitar auditoría e informe completo a ENTREGO» inserta una fila con `target_bot = 'ENTREGO'` y un `prompt_payload` JSON con el contexto del alumno (estado, Slack, Sheet, última semana, alertas abiertas y decisiones recientes). La ficha lista el historial de solicitudes y permite copiar un prompt listo para pegar en `@ENTREGO`.

Si el alumno no tiene filas de métricas o no tiene `drive_sheet_id`, la tarjeta de métricas muestra el botón **Rastreo de métricas**. Ese botón inserta `target_bot = 'RASTREO_METRICAS'` con un payload `[RASTREO_METRICAS]` (nombre, mentor y canal de Slack) para que Grok Bot localice el Drive y sincronice las métricas, aplicando ticket de 500 € si no consta. El historial de rastreo se muestra aparte del de ENTREGO, y el botón queda bloqueado mientras la última solicitud esté `pendiente` o `enviada`.

## Consecuencias

- El hash sigue el formato `inicio/fin/pestaña/subpestaña`, ahora con `entrega` y `global|mentor|alertas`.
- El buscador global de nutricionistas permanece visible en la cabecera de la pestaña y abre la ficha al elegir un resultado.
- Las reglas de porcentajes, semáforo, búsqueda, rango semanal y payload de auditoría viven en `src/domain/entrega`.
