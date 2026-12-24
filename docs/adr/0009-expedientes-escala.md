# ADR 0009 · Expedientes de clientes Escala

## Estado

Aceptado · Pestaña 1 (Control de entrega)

## Contexto

Dirección necesita distinguir en Control de entrega a los clientes del programa Escala y abrir, en su ficha, un expediente de seguimiento: propuesta de entrada, objetivos, histórico y pilares, métricas, debate, checklist, auditoría de Instagram/Meta y datos que faltan.

La carga de cada expediente la hace otra persona a partir de un JSON por cliente. El frontend no aplica migraciones. En producción están aplicadas `0001` a `0010`; en este repositorio solo están versionadas `0001` a `0008`. Esta decisión añade únicamente la migración `0011_expedientes_escala.sql`. No se recrean `0009` ni `0010`.

## Decisión

### Tabla

`public.delivery_client_dossiers` guarda una fila por cliente (`client_id` → `public.delivery_clients(id)` ON DELETE CASCADE). RLS queda activa: lectura para `ceo` y `direccion`, escritura solo para `ceo`, `anon` sin privilegios y `authenticated` con SELECT/INSERT/UPDATE/DELETE, el mismo patrón de las tablas de Control de entrega. `updated_at` lo mantiene el trigger con `internal.set_updated_at()`.

Si la tabla aún no existe, la pestaña sigue funcionando y la ficha muestra que no hay expediente. El orden recomendado es aplicar `0011` y después desplegar el frontend; el frontend tolera el orden inverso.

### Correspondencia con el JSON de carga

Los bloques se guardan tal cual. La correspondencia es:

| Columna | Origen en el JSON |
| --- | --- |
| `schema_version` | `schema_version` |
| `generated_at` | `generado_en` |
| `portfolio_status` | `meta.estado_cartera_actual` |
| `entry_proposal` | `bloque_1_propuesta_y_objetivos.propuesta_unica_diferencial` |
| `goals` | `bloque_1_propuesta_y_objetivos` completo |
| `history_pillars` | `bloque_2_historico_y_pilares_escala` |
| `metrics` | `bloque_3_metricas_protocolo_20dic` |
| `claude_debate` | `bloque_4_debate_claude` |
| `claude_debate_url` | URL del hilo si existe (`hilo_url` o `url_chat_claude`); si no, la del proyecto (`url_proyecto_claude`) |
| `action_checklist` | `bloque_5_checklist_plan_accion` |
| `ig_meta_audit` | `auditoria_ig_meta` |
| `missing_data` | `datos_faltantes` |
| `book_url` | URL del Libro, cuando exista |

### Lectura en la ficha

La UI no consulta Supabase. `loadClientDetail` lee `delivery_client_dossiers` por `client_id` además de los datos que la ficha ya cargaba. El dominio normaliza variantes de claves (`inversion` / `inversion_eur`, `cac_rel` / `cac_relativo` / `cac_relativo_pct`, `meses` / `months`, `weeks` / `semanas`) con funciones puras. `null`, clave ausente, «sin dato» y «SIN_DATO» se muestran como «Sin dato» y en las gráficas son huecos. Un bloque con forma inesperada no oculta el resto de la ficha. Solo se abren enlaces `http` o `https`.

Los nombres de clientes con `program = 'Escala'` se subrayan y destacan en amarillo en tablas, buscador, alertas y cabecera de la ficha, con la leyenda «Cliente de Escala». Si una consulta no trajera `program`, se obtiene de `delivery_clients` sin modificar las vistas existentes.

El mini chat de IA no lee esta tabla y no amplía el contexto que envía a Claude.

## Consecuencias

- El expediente es de solo lectura en el dashboard.
- Los clientes de Acelera conservan el aspecto actual.
- Las cinco pestañas y sus reglas de negocio no cambian.
