# ADR 0008 · Pestaña Conocimientos

## Estado

Aceptado · Pestaña 5 (Conocimientos · Libros e Informes)

## Contexto

Dirección necesita abrir, en la quinta pestaña del dashboard, los libros de estudio y los informes reales de EVO. El backend live `lwjrvgvdtbvnvlgbknpu` ya tiene aplicada la migración `0010_conocimientos.sql`, con 82 enlaces activos: 7 libros en Notion y 75 informes entre Pages de `@Informes` y Manuales EVO.

El frontend no reaplica esa migración.

## Decisión

### Lectura y escritura

La UI no consulta Supabase. `loadConocimientos` lee:

- `v_knowledge_summary`
- `v_knowledge_resources`

Los roles `ceo` y `direccion` pueden insertar en `knowledge_resources` y archivar un enlace con `status = 'archivado'`. No se borra la fila.

### Interfaz

El resumen superior muestra total, libros, informes y la fecha del último recurso. El listado filtra por Todos / Libros / Informes, busca en cliente y permite acotar por plataforma o subcategoría presentes en los datos. Cada fila enlaza con `Abrir ↗`.

### Mini chat

`dashboard-ai-chat` añade `v_knowledge_summary` y una selección de `v_knowledge_resources`: destacados, todos los libros, coincidencias con la pregunta e informes recientes, con título, categoría, fecha y URL.

## Consecuencias

- El hash usa `conocimientos/lista`.
- Las reglas de filtro, URL y etiquetas viven en `src/domain/conocimientos`.
