# Dashboard de Dirección EVO

Aplicación React + TypeScript + Vite para el control de caja y ventas, lista para Netlify y conectada a Supabase.

## Arranque local

```bash
cp .env.example .env
# Completa VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY
npm install
npm run dev
```

## Calidad

```bash
npm run typecheck
npm test
npm run build
```

## Arquitectura

Ver `docs/adr/0001-arquitectura-dashboard-evo.md`, `docs/adr/0002-cohort-accounting-and-kpi-order.md`, `docs/adr/0003-calls-cac-and-calendar-range.md`, `docs/adr/0004-closers-and-acquisition.md`, `docs/adr/0005-control-de-entrega.md`, `docs/adr/0006-mini-chat-ia-claude.md`, `docs/adr/0007-contenido.md`, `docs/adr/0008-conocimientos.md` y `docs/environment-manifest.md`.

La pestaña Contenido lee el calendario de Notion, la previsión de grabación, el ranking de Instagram, las creaciones de `@CONTENIDO` y las ideas de Fathom. La pestaña Conocimientos lista los libros e informes activos de `v_knowledge_resources`.

El mini chat flotante `IA · Claude` consulta `POST /api/dashboard-ai-chat`. Esa Netlify Function lee Supabase con el JWT del usuario (RLS) y llama a Claude solo en runtime, a través de Netlify AI Gateway o de `ANTHROPIC_API_KEY`.

La ficha de Control de entrega muestra la hoja de métricas en vista mensual (`v_delivery_client_monthly_metrics`) o semanal (`delivery_client_weekly_metrics`), con ticket de referencia de 500 € cuando no consta el ticket real.

Las migraciones ya aplicadas en el proyecto live están en `supabase/migrations/`. El selector de divisa `EUR` / `USD` se guarda en `localStorage` (`evo.caja.currency`). El rango de fechas Lunes–Domingo se refleja en el hash (`inicio/fin/pestaña/subpestaña`).
