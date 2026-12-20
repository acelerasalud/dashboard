# ADR 0006 · Mini chat con IA (Claude)

## Estado

Aceptado · Mini chat flotante del Dashboard de Dirección EVO

## Contexto

Dirección necesita preguntar en lenguaje natural por caja, closers, adquisición y control de entrega sin salir del dashboard. Las respuestas tienen que salir de los datos reales de Supabase, respetar RLS de `ceo` / `direccion` y no exponer claves de IA en el navegador.

## Decisión

### Runtime

El navegador nunca llama a Claude. El frontend envía la pregunta a la Netlify Function `netlify/functions/dashboard-ai-chat.ts`, publicada en `POST /api/dashboard-ai-chat`.

La función instancia `new Anthropic()` sin argumentos. Netlify AI Gateway inyecta `ANTHROPIC_API_KEY` y `ANTHROPIC_BASE_URL` en runtime; si el proyecto define su propia `ANTHROPIC_API_KEY`, esa clave tiene prioridad. El modelo por defecto es `process.env.CLAUDE_MODEL || 'claude-sonnet-4-6'`. La respuesta se emite en streaming con `anthropic.messages.stream(...)` y un `ReadableStream` para no chocar con el timeout de 60 s.

Si en runtime no existen ni `ANTHROPIC_API_KEY` ni `ANTHROPIC_BASE_URL`, la función responde `503` pidiendo activar AI Gateway o configurar la clave.

### Autenticación y RLS

Cada petición exige `Authorization: Bearer <access_token>`. La función crea un cliente de Supabase con la URL y la anon/publishable key, reenvía el JWT del usuario y verifica `supabase.auth.getUser()` antes de consultar nada. Después comprueba que `dashboard_users` tenga un rol activo `ceo` o `direccion`. Nunca se usa la service role key: todas las lecturas pasan por RLS.

### Contexto real

En cada pregunta se cargan en paralelo, con `Promise.allSettled`:

- Caja y ventas: `v_cerrado_cohort_monthly`, `v_funnel_cohort_monthly`, `v_closers_performance_monthly`
- Adquisición: `v_acquisition_summary` y resúmenes de `v_acquisition_zerochats` y `v_acquisition_call_followups`
- Entrega: `v_delivery_global_summary`, `v_delivery_mentor_summary`, campos clave de `v_delivery_clients` y alertas abiertas/en curso de `v_delivery_alerts`
- Contenido: `v_content_calendar_summary` y las últimas creaciones e ideas
- Conocimientos: `v_knowledge_summary` y una selección de `v_knowledge_resources` (destacados, libros, coincidencias con la pregunta e informes recientes)

Si llega `activeContext.clientId` o la pregunta menciona hasta 3 alumnos (match sin mayúsculas ni tildes), se añaden `v_delivery_client_monthly_metrics`, las últimas 12 semanas de `delivery_client_weekly_metrics` y `delivery_client_decisions`.

El prompt de sistema, en español, obliga a citar cifras y fechas exactas y a declarar cuando un dato no está en el contexto.

### UI

`src/components/DashboardAiChat.tsx` muestra un botón flotante `IA · Claude` en el layout autenticado. El panel conserva el historial de la sesión, ofrece chips rápidos y reenvía el `access_token` de Supabase junto con la pestaña y el alumno activos.

## Consecuencias

- Hace falta un deploy de producción para activar AI Gateway, o bien configurar `ANTHROPIC_API_KEY`.
- Las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (o `VITE_SUPABASE_ANON_KEY`) deben estar disponibles también en el runtime de Functions.
- El mini chat no sustituye las pestañas: solo interpreta los datos que RLS permite leer al usuario autenticado.
