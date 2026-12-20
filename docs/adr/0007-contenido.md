# ADR 0007 · Pestaña Contenido

## Estado

Aceptado · Pestaña 4 (Contenido)

## Contexto

Dirección necesita ver, en la cuarta pestaña del dashboard, la previsión real de grabación, el calendario de Notion, el ranking de Instagram, las piezas creadas por los bots de contenido y las ideas extraídas de Fathom. El backend live `lwjrvgvdtbvnvlgbknpu` ya tiene aplicada la migración `0009_contenido.sql`, con 163 piezas de calendario, 25 creaciones de `@CONTENIDO` / `@Carruseles` / `@Reels` y 16 ideas de Fathom. `v_content_ig_winners` puede estar vacía mientras Metricool termina de conectarse.

El frontend no reaplica esa migración.

## Decisión

### Lectura y escritura

La UI no consulta Supabase. `loadContenido` lee:

- `v_content_calendar_summary`
- `v_content_calendar_items`
- `v_content_ig_winners`
- `v_content_bot_creations`
- `v_content_fathom_ideas`

Los roles `ceo` y `direccion` pueden actualizar `status` en `content_bot_creations` y `content_fathom_ideas`. La UI aplica el cambio de forma optimista y revierte si RLS o la red fallan.

### Calendario y previsión

El panel superior responde a tres preguntas con las cifras de `v_content_calendar_summary`:

1. Cobertura continua: `continuous_coverage_until` y `continuous_days_covered`.
2. Primer hueco: `first_missing_reel_date`, `last_ready_reel_date` y `reels_to_record_next_30d`.
3. Acción inmediata: próximos reels `pendiente_grabar` y aviso de `carousels_pending_review`.

El semáforo usa `days_until_first_gap`: verde si no hay hueco o faltan más de 14 días, ámbar entre 8 y 14, rojo a 7 días o menos.

La cuadrícula mensual es L–D. Los chips se colorean por tipo (`reel`, `carrusel`, `historia`) y por estado visual (`Programado`, `Enviado editor`, `Falta material`, `Pendiente de revisión`). La vista lista filtra por tipo y estado y enlaza a `notion_url`.

### Ganadores IG

El ranking ordena por `saves + shares` descendente, igual que la vista. Guardados y compartidos son las métricas grandes; comentarios quedan en segundo plano; likes y alcance se muestran de forma discreta. Si la vista tiene 0 filas, la UI declara que Metricool aún no ha sincronizado y no inventa cifras.

### Mini chat

`dashboard-ai-chat` añade al contexto vivo `v_content_calendar_summary`, las últimas 15 filas de `v_content_bot_creations` y las últimas 15 de `v_content_fathom_ideas`.

## Consecuencias

- El hash sigue el formato `inicio/fin/pestaña/subpestaña`, ahora con `contenido` y `calendario|ganadores|creaciones|ideas`.
- Las reglas de previsión, ranking, filtros y transiciones viven en `src/domain/contenido`.
- Conocimientos se implementa en la fase siguiente (`docs/adr/0008-conocimientos.md`).
